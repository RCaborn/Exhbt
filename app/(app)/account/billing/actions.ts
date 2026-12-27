"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { saySender } from "@/lib/affiliates-server";
import { priceEach, type Plan } from "@/lib/entitlements";
import { getCurrentUser, siteOrigin } from "@/lib/auth";
import { LEGAL_UPDATED, PLAN_FACTS_UPDATED } from "@/lib/legal";
import { paymentPageOpen, rememberPaymentPage } from "@/lib/open-payment";
import { affiliatesHere } from "@/lib/pages-here-server";
import { checkoutPriceProblem, publicStripeReason } from "@/lib/payments";
import { paySentence } from "@/lib/plan-facts";
import { isPhase2Enabled } from "@/lib/site";
import { getStore, isSupabaseConfigured, LIVE_SUBSCRIPTION_STATUSES, setPlanForDevelopment } from "@/lib/store";
import { isPaidPlan, isStripeConfigured, paymentsOpen, priceForPlan, stripe, type PaidPlan, type Stripe } from "@/lib/stripe";

const PAGE = "/account/billing";
const orderPage = (plan: PaidPlan) => `${PAGE}/order?plan=${plan}`;

/** Stripe's own sentence, with any key-shaped text removed, or a plain fallback. */
function stripeSaid(e: unknown): string {
  const raw = e instanceof Error ? e.message : "";
  return publicStripeReason(raw) ?? "Something went wrong with Stripe. Nothing was charged.";
}

function errorUrl(reason: string) {
  return `${PAGE}?status=error&reason=${encodeURIComponent(publicStripeReason(reason) ?? "Something went wrong with Stripe. Nothing was charged.")}`;
}

async function signedIn(next = PAGE) {
  if (!isPhase2Enabled()) redirect("/account");
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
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
 * Opens Checkout. Two refusals never stop somebody paying. If it's our word for the button, Stripe's own stands there. If it's a
 * customer Stripe doesn't know, one from its test mode once the live keys are in or one deleted in its dashboard, they pay as a new one.
 */
async function openCheckout(order: Stripe.Checkout.SessionCreateParams, email: string): Promise<Stripe.Checkout.Session> {
  const { sessions } = stripe().checkout;
  for (;;) {
    try {
      return await sessions.create(order);
    } catch (e) {
      const { type, code, param, message } = (e ?? {}) as { type?: string; code?: string; param?: string; message?: string };
      const refused = type === "StripeInvalidRequestError";
      const { submit_type, customer, ...rest } = order;
      if (refused && submit_type && (param ?? message ?? "").includes("submit_type")) {
        console.error("startCheckout: Stripe refused submit_type, so its button says Stripe's own word");
        order = customer ? { ...rest, customer } : rest;
      } else if (refused && customer && code === "resource_missing" && param === "customer") {
        console.error("startCheckout: Stripe doesn't know this customer, so they pay as a new one");
        order = { ...rest, submit_type, customer_email: email };
      } else throw e;
    }
  }
}

/**
 * Sends the person to Stripe Checkout for a paid plan. The webhook records the result. The form on "Check your order"
 * (./order) posts here, with its tick (START_NOW_REQUEST in lib/legal.ts) as `startNow`.
 */
export async function startCheckout(plan: PaidPlan, form: FormData) {
  const user = await signedIn(isPaidPlan(plan) ? orderPage(plan) : PAGE);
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
  // that first (regulation 19(2)(b) of SI 2026/1275): the tick above the button. Without it
  // nothing goes to Stripe, and the order page says why beside the tick. The native box posts "on" when ticked.
  if (!(form instanceof FormData)) {
    // The form always posts its fields, so no form at all is a fault of ours, not a box left unticked.
    console.error("startCheckout: no form data reached the action, so the tick could not be read");
    redirect(errorUrl("Something went wrong on our side, so nothing went to Stripe and nothing was charged. Please try again."));
  }
  if (form.get("startNow") !== "on") redirect(`${orderPage(plan)}&status=agree#start-now`);
  // The record of that request: the plan, its price as the page showed it, and the dates of the terms and of the facts they
  // read there, so that we can say later which words they saw. None of it is sent to Stripe.
  await store.logEvent("start_now_requested", user.id, { plan, price: priceEach(plan), terms: LEGAL_UPDATED.terms, facts: PLAN_FACTS_UPDATED });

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
    const order = { plan, price };
    const open = await paymentPageOpen(store, user.id, order);
    if (open) redirect(open === "paid" ? `${PAGE}?status=success` : open.url);
    const session = await openCheckout({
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
      // The last press has to say that it means paying, or nobody is bound by it (s.257(2) and (5) of the Digital Markets,
      // Competition and Consumers Act 2024): the button says so, and so does the sentence beside it.
      submit_type: "pay",
      custom_text: { submit: { message: paySentence(plan) } },
    }, user.email);
    if (!session.url) redirect(errorUrl("Stripe did not return a checkout page. Nothing was charged."));
    await rememberPaymentPage(store, user.id, order, session.id);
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
