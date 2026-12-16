import { NextResponse, type NextRequest } from "next/server";
import { siteOrigin } from "@/lib/auth";
import { sendEmail } from "@/lib/email/send";
import { planStartedEmail } from "@/lib/email/templates/plan-started";
import { getStore, LIVE_SUBSCRIPTION_STATUSES, type SubscriptionRecord } from "@/lib/store";
import { applyReferralsOnCheckout } from "@/lib/referrals";
import { isPaidPlan, planForPrice, stripe, verifyWebhook, type PaidPlan, type Stripe } from "@/lib/stripe";
import { withinTime } from "@/lib/time-limit";

export const dynamic = "force-dynamic";

/** The longest the plan confirmation email may hold up turning the plan on. */
const CONFIRMATION_TIME_LIMIT_MS = 4_000;

/**
 * Stripe tells us about subscriptions here (docs/phase-2.md section 2). Set up in Stripe as
 * https://app.exhbt.co.uk/api/stripe/webhook with the events below (LAUNCH.md).
 *
 * - Bad or missing signature: 400.
 * - Events we don't use: 200, ignored, so Stripe doesn't retry them.
 * - Repeats are harmless: rows are keyed on the Stripe subscription id.
 * - Order is handled: each row keeps the newest event's time, and an older event arriving late is ignored.
 * A renewal (`invoice.paid`) and a failed card (`invoice.payment_failed`) refresh the same row from
 * the subscription, so access stays right even when the subscription event itself is late.
 * - Checkout's completion sends one email confirming the new plan, just before the plan is turned on (confirmNewPlan).
 * Nothing about amounts or cards is stored or logged.
 */
export async function POST(req: NextRequest) {
  // The signature covers the exact bytes, so read the raw body before anything parses it.
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await verifyWebhook(body, req.headers.get("stripe-signature"));
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        if (session.mode !== "subscription" || !session.subscription) break;
        // The session doesn't carry the subscription's period or price, so fetch it (unless it came expanded).
        const sub =
          typeof session.subscription === "string" ? await stripe().subscriptions.retrieve(session.subscription) : session.subscription;
        await confirmNewPlan(sub, session.client_reference_id);
        const userId = await save(sub, session.client_reference_id, event.created);
        // Referrals (decision 0020; does nothing while they are off). After the plan is saved, so a
        // Stripe failure here makes the webhook retry without losing the subscription. A free first
        // checkout (a 100% code) doesn't count as a payment.
        if (userId) {
          const customer = typeof sub.customer === "string" ? sub.customer : (sub.customer?.id ?? null);
          const paidNow = session.payment_status === "paid" && (session.amount_total ?? 0) > 0;
          await applyReferralsOnCheckout(userId, customer, paidNow);
        }
        break;
      }
      case "customer.subscription.updated":
        await save(event.data.object, null, event.created);
        break;
      case "customer.subscription.deleted":
        await save(event.data.object, null, event.created, "canceled");
        break;
      case "invoice.paid":
      case "invoice.payment_failed": {
        // Billing creates these invoices itself. An invoice with no subscription is not one of ours.
        const sub = await subscriptionOnInvoice(event.data.object);
        if (sub) await save(sub, null, event.created);
        break;
      }
      default:
        break;
    }
  } catch (e) {
    // 500 makes Stripe retry later. The message has no card or amount details.
    console.error(`[stripe] ${event.type} failed: ${e instanceof Error ? e.message : "unknown error"}`);
    return NextResponse.json({ error: "Could not process the event" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}

/**
 * The subscription an invoice was raised for. Current webhook payloads put it on
 * `parent.subscription_details`; older ones put it on `subscription`. A string id is fetched.
 * An expanded subscription is used as sent, so a test can exercise this without calling Stripe.
 */
async function subscriptionOnInvoice(invoice: Stripe.Invoice): Promise<Stripe.Subscription | null> {
  const ref = subscriptionRef(invoice);
  if (!ref) return null;
  return typeof ref === "string" ? stripe().subscriptions.retrieve(ref) : ref;
}

function subscriptionRef(invoice: Stripe.Invoice): string | Stripe.Subscription | null {
  const details = invoice.parent?.type === "subscription_details" ? invoice.parent.subscription_details : null;
  if (details?.subscription) return details.subscription;
  const legacy = (invoice as Stripe.Invoice & { subscription?: string | Stripe.Subscription | null }).subscription;
  return legacy || null;
}

/** Our user the subscription is for: Checkout puts our user id on the session and on the subscription's metadata (billing/actions.ts). */
const userOf = (sub: Stripe.Subscription, clientReferenceId: string | null): string | null => clientReferenceId || sub.metadata?.user_id || null;

/** The plan the subscription's price is for, or null for a price we don't sell. */
const planOf = (sub: Stripe.Subscription): PaidPlan | null =>
  planForPrice(sub.items?.data?.[0]?.price?.id) ?? (isPaidPlan(sub.metadata?.plan) ? sub.metadata.plan : null);

/** When the period paid for ends (ISO). Recent API versions keep the period on each item; older ones on the subscription. */
function periodEndOf(sub: Stripe.Subscription): string | null {
  const end = sub.items?.data?.[0]?.current_period_end ?? (sub as unknown as { current_period_end?: number }).current_period_end ?? null;
  return end ? new Date(end * 1000).toISOString() : null;
}

/**
 * The email confirming a new plan (lib/email/templates/plan-started.ts), which reg 16 of the Consumer Contracts
 * Regulations 2013 asks for before the service starts, so Checkout's completion sends it just before save() turns the
 * plan on. Only for a live subscription, and once per subscription: the claim, keyed on the subscription's id, is
 * taken just before the send and kept if the send fails, so an event Stripe sends again, at the same time or after a
 * 500, never sends a second (a missed email costs less than two). Renewals and other events never send it. It never
 * throws and waits at most CONFIRMATION_TIME_LIMIT_MS, so nothing here can stop the plan: each failure is logged and
 * goes no further.
 */
async function confirmNewPlan(sub: Stripe.Subscription, clientReferenceId: string | null): Promise<void> {
  try {
    const userId = userOf(sub, clientReferenceId);
    const plan = planOf(sub);
    if (!userId || !plan || !LIVE_SUBSCRIPTION_STATUSES.includes(sub.status)) return;
    const store = getStore();
    // Everything that can fail before the send comes before the claim, so a failure there leaves it unclaimed.
    const to = await store.emailFor(userId);
    if (!to) {
      console.error("[stripe] plan confirmation not sent: the account has no email address");
      return;
    }
    const origin = await siteOrigin();
    const content = planStartedEmail({
      plan,
      renewsAt: periodEndOf(sub),
      billingUrl: `${origin}/account/billing`,
      termsUrl: `${origin}/legal/terms#cancelling`,
      privacyUrl: `${origin}/legal/privacy`,
      logoUrl: `${origin}/brand/exhbt-mark.png`,
    });
    if (!(await store.claimEventOnce("plan_confirmation_emailed", userId, { plan, subscription: sub.id }, "subscription"))) return;
    const sent = await withinTime(() => sendEmail({ to, ...content }), CONFIRMATION_TIME_LIMIT_MS);
    if (sent.ok) return;
    const why = sent.reason === "timeout" ? "no answer in time" : sent.error instanceof Error ? sent.error.message : "unknown error";
    console.error(`[stripe] plan confirmation not sent: ${why}`);
  } catch (e) {
    console.error(`[stripe] plan confirmation not sent: ${e instanceof Error ? e.message : "unknown error"}`);
  }
}

/**
 * Writes a subscription to our table and logs the change. Returns the user it was for, or null
 * when the event named no user or a price we don't sell. An event older than the stored one still
 * returns the user: the plan is already right, but a referral on the checkout still needs doing.
 */
async function save(sub: Stripe.Subscription, clientReferenceId: string | null, eventCreated: number, forceStatus?: string): Promise<string | null> {
  const userId = userOf(sub, clientReferenceId);
  if (!userId) {
    console.warn(`[stripe] subscription without our user id, ignored`);
    return null;
  }
  const plan = planOf(sub);
  if (!plan) {
    console.warn(`[stripe] subscription for a price we don't sell, ignored`);
    return null;
  }
  const record: SubscriptionRecord = {
    userId,
    plan,
    status: forceStatus ?? sub.status,
    customerId: typeof sub.customer === "string" ? sub.customer : (sub.customer?.id ?? null),
    subscriptionId: sub.id,
    renewsAt: periodEndOf(sub),
    // When Stripe created the event (seconds), so an older event delivered late can't undo a newer one.
    lastEventAt: new Date(eventCreated * 1000).toISOString(),
  };
  const store = getStore();
  if (!(await store.upsertSubscription(record))) {
    console.warn(`[stripe] event older than the one already applied, ignored`);
    return userId;
  }
  await store.logEvent("subscription_changed", userId, { plan: record.plan, status: record.status });
  return userId;
}
