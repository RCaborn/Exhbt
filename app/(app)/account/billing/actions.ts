"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { saySender } from "@/lib/affiliates-server";
import { priceEach, type Plan } from "@/lib/entitlements";
import { getCurrentUser, siteOrigin } from "@/lib/auth";
import { LEGAL_UPDATED } from "@/lib/legal";
import { affiliatesHere } from "@/lib/pages-here-server";
import { checkoutPriceProblem, publicStripeReason } from "@/lib/payments";
import { isPhase2Enabled } from "@/lib/site";
import { getStore, isSupabaseConfigured, LIVE_SUBSCRIPTION_STATUSES, setPlanForDevelopment } from "@/lib/store";
import { isPaidPlan, isStripeConfigured, paymentsOpen, priceForPlan, stripe, type PaidPlan } from "@/lib/stripe";

const PAGE = "/account/billing";

/** Stripe's own sentence, with any key-shaped text removed, or a plain fallback. */
function stripeSaid(e: unknown): string {
  const raw = e instanceof Error ? e.message : "";
  return publicStripeReason(raw) ?? "Something went wrong with Stripe. Nothing was charged.";
}

function errorUrl(reason: string) {
  return `${PAGE}?status=error&reason=${encodeURIComponent(publicStripeReason(reason) ?? "Something went wrong with Stripe. Nothing was charged.")}`;
}

async function signedIn() {
  if (!isPhase2Enabled()) redirect("/account");
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${PAGE}`);
  return user;
}

/** "Did somebody send you?" (decision 0062). What was wrong with the name comes back to the field. Nothing typed takes the sender out. */
export async function saySenderAction(_: string | null, form: FormData): Promise<string | null> {
  const user = await signedIn();
  if (!(await affiliatesHere())) return null;
  const said = await saySender(user.id, form.get("sender"));
  if (!said.ok) return said.error;
  revalidatePath(PAGE);
  return null;
}

/**
 * Sends the person to Stripe Checkout for a paid plan. The webhook records the result. Billing's one form posts here
 * for the plan whose button was pressed, with its tick (START_NOW_REQUEST in lib/legal.ts) as `startNow`.
 */
export async function startCheckout(plan: PaidPlan, form: FormData) {
  const user = await signedIn();
  // The one owner of whether anyone can pay (lib/stripe.ts paymentsOpen): the keys alone are not enough, since the price
  // ids may still be wrangler.jsonc's placeholders, which Stripe cannot sell. Billing draws no plan to choose then.
  if (!(await paymentsOpen())) redirect(`${PAGE}?status=unavailable`);
  if (!isPaidPlan(plan) || !isStripeConfigured()) redirect(`${PAGE}?status=unavailable`);
  const price = priceForPlan(plan);
  if (!price) redirect(`${PAGE}?status=unavailable`);

  const store = getStore();
  const existing = await store.getSubscription(user.id);
  // Already paying: changes go through the portal, so nobody ends up with two subscriptions.
  if (existing && LIVE_SUBSCRIPTION_STATUSES.includes(existing.status)) redirect(`${PAGE}?status=already`);

  // A plan starts as soon as it's paid for, inside the days the buyer has to change their mind, so they must ask for
  // that first (reg 36(1) of the Consumer Contracts Regulations 2013): the tick above the plan buttons. Without it
  // nothing goes to Stripe, and Billing says why beside the tick. The native box posts "on" when ticked.
  if (!(form instanceof FormData)) {
    // Billing's form always posts its fields, so no form at all is a fault of ours, not a box left unticked.
    console.error("startCheckout: no form data reached the action, so the tick could not be read");
    redirect(errorUrl("Something went wrong on our side, so nothing went to Stripe and nothing was charged. Please try again."));
  }
  if (form.get("startNow") !== "on") redirect(`${PAGE}?status=agree#start-now`);
  // The record of that request: the plan, its price as Billing showed it, and the date of the terms it was made under.
  // None of it is sent to Stripe.
  await store.logEvent("start_now_requested", user.id, { plan, price: priceEach(plan), terms: LEGAL_UPDATED.terms });

  const origin = await siteOrigin();
  await store.logEvent("upgrade_clicked", user.id, { plan, from: "billing" });
  try {
    const priceObj = await stripe().prices.retrieve(price);
    const problem = checkoutPriceProblem(plan, {
      active: priceObj.active,
      type: priceObj.type,
      recurring: priceObj.recurring ? { interval: priceObj.recurring.interval } : null,
    });
    if (problem) redirect(errorUrl(problem));
    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      // Reuse the Stripe customer from an earlier subscription, so their history stays in one place.
      ...(existing?.customerId ? { customer: existing.customerId } : { customer_email: user.email }),
      client_reference_id: user.id,
      metadata: { user_id: user.id, plan },
      subscription_data: { metadata: { user_id: user.id, plan } },
      // A new-joiner discount can be a Stripe promotion code later, with no code change.
      allow_promotion_codes: true,
      success_url: `${origin}${PAGE}?status=success`,
      cancel_url: `${origin}${PAGE}?status=cancelled`,
    });
    if (!session.url) redirect(errorUrl("Stripe did not return a checkout page. Nothing was charged."));
    redirect(session.url);
  } catch (e) {
    unstable_rethrow(e);
    // The message only: a Stripe error object can carry the request, and that carries the key.
    console.error("startCheckout failed", e instanceof Error ? e.message : "unknown");
    redirect(errorUrl(stripeSaid(e)));
  }
}

/**
 * Opens the Stripe Billing Portal (card, invoices, cancel). With `change`, it opens straight on
 * the plan-change screen, which is how someone moves between Premium and Max.
 */
export async function openPortal(change = false) {
  const user = await signedIn();
  if (!isStripeConfigured()) redirect(`${PAGE}?status=unavailable`);
  const sub = await getStore().getSubscription(user.id);
  if (!sub?.customerId) redirect(`${PAGE}?status=no-subscription`);
  const origin = await siteOrigin();
  const live = LIVE_SUBSCRIPTION_STATUSES.includes(sub.status);
  try {
    const session = await stripe().billingPortal.sessions.create({
      customer: sub.customerId,
      return_url: `${origin}${PAGE}`,
      ...(change && live
        ? { flow_data: { type: "subscription_update" as const, subscription_update: { subscription: sub.subscriptionId } } }
        : {}),
    });
    redirect(session.url);
  } catch (e) {
    unstable_rethrow(e);
    console.error("openPortal failed", e instanceof Error ? e.message : "unknown");
    redirect(errorUrl(stripeSaid(e)));
  }
}

/** Development only, with the in-memory store: set the plan without Stripe so the flow can be tried. */
export async function setDevelopmentPlan(plan: Plan) {
  const user = await signedIn();
  if (process.env.NODE_ENV === "production" || isSupabaseConfigured()) redirect(PAGE);
  if (plan !== "free" && plan !== "premium" && plan !== "max") redirect(PAGE);
  setPlanForDevelopment(user.id, plan);
  revalidatePath(PAGE);
  redirect(PAGE);
}
