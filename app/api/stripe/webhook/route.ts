import { NextResponse, type NextRequest } from "next/server";
import { siteOrigin } from "@/lib/auth";
import { sendEmail } from "@/lib/email/send";
import { confirmNewPlan } from "@/lib/plan-confirmation";
import { getStore, LIVE_SUBSCRIPTION_STATUSES, type SubscriptionRecord } from "@/lib/store";
import { recordSale } from "@/lib/affiliates-server";
import { isPaidPlan, planForPrice, stripe, verifyWebhook, type PaidPlan, type Stripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";

/** The longest the plan confirmation email may hold up the rest of Checkout's completion (saving the plan). */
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
 * - Checkout's completion sends one email confirming the new plan (confirmCheckout, lib/plan-confirmation.ts).
 * Nothing about cards is stored or logged, and an amount only where somebody sent the student (recordSale, lib/affiliates-server.ts).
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
      // The second is for a way of paying that takes days to clear: the first came with nothing paid yet.
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object;
        if (session.mode !== "subscription" || !session.subscription) break;
        // The session doesn't carry the subscription's period or price, so fetch it (unless it came expanded).
        const sub =
          typeof session.subscription === "string" ? await stripe().subscriptions.retrieve(session.subscription) : session.subscription;
        await confirmCheckout(sub, session.client_reference_id);
        const userId = await save(sub, session.client_reference_id, event.created);
        // Whoever sent them (decision 0062; does nothing while the switch is off). After the plan is saved, so a failure
        // here makes Stripe send the event again without losing the subscription.
        const bought = session.metadata?.plan;
        const plan = isPaidPlan(bought) ? bought : planOf(sub);
        if (userId && plan)
          await recordSale({
            userId,
            livemode: event.livemode,
            paid: session.payment_status === "paid",
            pence: session.amount_total ?? 0,
            currency: session.currency,
            plan,
            customerId: customerOf(sub),
            subscriptionId: sub.id,
            at: new Date(event.created * 1000),
          });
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

const customerOf = (sub: Stripe.Subscription): string | null => (typeof sub.customer === "string" ? sub.customer : (sub.customer?.id ?? null));

/** The plan the subscription's price is for, or null for a price we don't sell. */
const planOf = (sub: Stripe.Subscription): PaidPlan | null =>
  planForPrice(sub.items?.data?.[0]?.price?.id) ?? (isPaidPlan(sub.metadata?.plan) ? sub.metadata.plan : null);

/** When the period paid for ends (ISO). Recent API versions keep the period on each item; older ones on the subscription. */
function periodEndOf(sub: Stripe.Subscription): string | null {
  const end = sub.items?.data?.[0]?.current_period_end ?? (sub as unknown as { current_period_end?: number }).current_period_end ?? null;
  return end ? new Date(end * 1000).toISOString() : null;
}

/**
 * The email confirming a new plan, when Checkout completes, for a live subscription of ours (lib/plan-confirmation.ts:
 * once per subscription, a plan_confirmation_failed record for one that isn't sent, and the claim given back so the
 * event, if it comes again, tries again). Renewals and other events never send it. It never throws and waits at most
 * CONFIRMATION_TIME_LIMIT_MS for the send, so nothing here can stop the plan being saved.
 */
async function confirmCheckout(sub: Stripe.Subscription, clientReferenceId: string | null): Promise<void> {
  try {
    const userId = userOf(sub, clientReferenceId);
    const plan = planOf(sub);
    if (!userId || !plan || !LIVE_SUBSCRIPTION_STATUSES.includes(sub.status)) return;
    await confirmNewPlan(
      { store: getStore(), send: sendEmail, origin: siteOrigin, limitMs: CONFIRMATION_TIME_LIMIT_MS },
      { userId, plan, subscription: sub.id, renewsAt: periodEndOf(sub) },
    );
  } catch (e) {
    // confirmNewPlan catches its own failures; this is for anything before it.
    console.error(`[stripe] plan confirmation not sent: ${e instanceof Error ? e.message : "unknown error"}`);
  }
}

/**
 * Writes a subscription to our table and logs the change. Returns the user it was for, or null
 * when the event named no user or a price we don't sell. An event older than the stored one, or
 * one for a subscription already cancelled, still returns the user: the plan is already right, but whoever sent them still has to get their sale.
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
    customerId: customerOf(sub),
    subscriptionId: sub.id,
    renewsAt: periodEndOf(sub),
    // When Stripe created the event (seconds), so an older event delivered late can't undo a newer one.
    lastEventAt: new Date(eventCreated * 1000).toISOString(),
  };
  const store = getStore();
  if (!(await store.upsertSubscription(record))) {
    console.warn(`[stripe] event older than the one already applied, or for a cancelled subscription, ignored`);
    return userId;
  }
  await store.logEvent("subscription_changed", userId, { plan: record.plan, status: record.status });
  return userId;
}
