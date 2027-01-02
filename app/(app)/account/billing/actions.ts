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
import { MOVE_FAILED, OFF_FOR_PREMIUM, paySentence } from "@/lib/plan-facts";
import { moveNote } from "@/lib/plan-move";
import { CARD_ONLY_DAYS, moveFrom, OPEN_S, type MoveNow } from "@/lib/plan-move-server";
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
 * What comes off for Premium, as a coupon for this one page (decision 0068). It can be used once, on one payment, and goes out of date
 * soon after the page has closed.
 */
async function offForPremium({ left }: MoveNow, currency: string): Promise<Stripe.Checkout.SessionCreateParams.Discount[]> {
  if (left === 0) return [];
  const coupon = await stripe().coupons.create({ amount_off: left, currency, duration: "once", max_redemptions: 1, redeem_by: Math.floor(Date.now() / 1000) + OPEN_S + 3600, name: OFF_FOR_PREMIUM });
  return [{ coupon: coupon.id }];
}

/**
 * Opens Checkout. Two refusals never stop somebody paying. If it's our word for the button, Stripe's own stands there. If it's a
 * customer Stripe doesn't know, one from its test mode once the live keys are in or one deleted in its dashboard, they pay as a new one.
 * Everything else in the order goes again as it was, and any other refusal opens nothing: what comes off for Premium (`discounts`) is
 * never left out, because their page has told them the sum without it.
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
  // Already paying: from Premium they can move to Max, which takes its place (decision 0068), so nobody ends up with two subscriptions.
  const found = existing && LIVE_SUBSCRIPTION_STATUSES.includes(existing.status) ? await moveFrom(existing, plan) : null;
  // The order page asks Stripe again, and says so if it still doesn't answer.
  if (found === "away") redirect(`${orderPage(plan)}&status=away`);
  if (typeof found === "string") redirect(`${PAGE}?status=${found}`);
  const move: MoveNow | null = found;

  // A plan starts as soon as it's paid for, inside the days the buyer has to change their mind, so they must ask for
  // that first (regulation 19(2)(b) of SI 2026/1275): the tick above the button. Without it
  // nothing goes to Stripe, and the order page says why beside the tick. The native box posts "on" when ticked.
  if (!(form instanceof FormData)) {
    // The form always posts its fields, so no form at all is a fault of ours, not a box left unticked.
    console.error("startCheckout: no form data reached the action, so the tick could not be read");
    redirect(errorUrl("Something went wrong on our side, so nothing went to Stripe and nothing was charged. Please try again."));
  }
  if (form.get("startNow") !== "on") redirect(`${orderPage(plan)}&status=agree#start-now`);
  // The page showed one sum, and today's is another: midnight has passed, a payment has changed, or Premium has started or ended since.
  // What the form says is only compared.
  if ((form.get("left") ?? "") !== (move ? `${move.left}` : "")) redirect(`${orderPage(plan)}&status=changed`);
  // The record of that request: the plan, its price as the page showed it, and the dates of the terms and of the facts they
  // read there, so that we can say later which words they saw. None of it is sent to Stripe.
  await store.logEvent("start_now_requested", user.id, { plan, price: priceEach(plan), terms: LEGAL_UPDATED.terms, facts: PLAN_FACTS_UPDATED, ...(move && { left: move.left, replaces: move.replaces }) });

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
    const order = { plan, price, ...(move && { left: move.left, replaces: move.replaces }) };
    const back = `${origin}${PAGE}?status=${move ? "moved" : "success"}`;
    const open = await paymentPageOpen(store, user.id, order);
    if (open === "away") redirect(`${orderPage(plan)}&status=away`);
    if (open) redirect(open === "paid" ? back.slice(origin.length) : open.url);
    const note = { user_id: user.id, plan, ...(move && moveNote(move)) };
    const session = await openCheckout({
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      // Reuse the Stripe customer from an earlier subscription, so their history stays in one place.
      ...(existing?.customerId ? { customer: existing.customerId } : { customer_email: user.email }),
      client_reference_id: user.id,
      metadata: note,
      subscription_data: { metadata: note },
      // A new-joiner discount can be a Stripe promotion code later, with no code change. Not in a move: Stripe takes a discount of ours
      // or a code, never both.
      ...(move ? { discounts: await offForPremium(move, priceObj.currency), ...(move.closes && { expires_at: move.closes }), ...(move.days <= CARD_ONLY_DAYS && { allowed_payment_method_types: ["card" as const] }) } : { allow_promotion_codes: true }),
      success_url: back,
      cancel_url: `${origin}${PAGE}?status=cancelled`,
      // The last press has to say that it means paying, or nobody is bound by it (s.257(2) and (5) of the Digital Markets,
      // Competition and Consumers Act 2024): the button says so, and so does the sentence beside it.
      submit_type: "pay",
      custom_text: { submit: { message: paySentence(plan, undefined, move ?? undefined) } },
    }, user.email);
    if (!session.url) redirect(errorUrl("Stripe did not return a checkout page. Nothing was charged."));
    await rememberPaymentPage(store, user.id, order, session.id);
    redirect(session.url);
  } catch (e) {
    unstable_rethrow(e);
    // The message only: a Stripe error object can carry the request, and that carries the key.
    console.error("startCheckout failed", e instanceof Error ? e.message : "unknown");
    redirect(errorUrl(move ? MOVE_FAILED : stripeSaid(e)));
  }
}

/** Opens the Stripe Billing Portal (card, invoices, cancel). Plans aren't changed there: a move to Max is an order of its own. */
export async function openPortal() {
  const user = await signedIn();
  if (!isStripeConfigured()) redirect(`${PAGE}?status=unavailable`);
  const sub = await getStore().getSubscription(user.id);
  if (!sub?.customerId) redirect(`${PAGE}?status=no-subscription`);
  const origin = await siteOrigin();
  try {
    const session = await stripe().billingPortal.sessions.create({
      customer: sub.customerId,
      return_url: `${origin}${PAGE}`,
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
