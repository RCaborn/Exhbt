import { NextResponse, type NextRequest } from "next/server";
import { recordSale } from "@/lib/affiliates-server";
import { noticeDeps, soldFeatures } from "@/lib/plan-notices-server";
import { tellEnded, tellRenewed, tellStarted, toldItEnds, tryAgain, type NoticeResult } from "@/lib/plan-notices";
import { closePaymentPages } from "@/lib/open-payment";
import { accountGone, getStore, type SubscriptionRecord } from "@/lib/store";
import { isPaidPlan, stripe, verifyWebhook, type PaidPlan, type Stripe } from "@/lib/stripe";
import { readMove, type Move } from "@/lib/plan-move";
import { endedNow, endingMade, isLive, movedNote, periodEndOf, planOf, renewalOf, setToEnd, wasLeftForMax, withoutUnpaid, type Ending } from "@/lib/subscription";

export const dynamic = "force-dynamic";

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
 * - The emails the law asks for go out from here too, once each (lib/plan-notices.ts, decision 0066): a plan has started, has
 * renewed, or has been ended. The plan is saved first. One that couldn't be sent answers 500, so that Stripe sends the event
 * again: by then the plan is saved and the sale recorded, which a repeat leaves as they are, and only the email is tried.
 * - A Max that takes the place of Premium (decision 0068) ends that Premium once the money has come, here and nowhere else, so nobody
 * is left with neither. The email then says so. If Premium can't be ended the answer is 500 too, and Stripe sends the event again.
 * Max's first invoice does the same as it is paid, because money that was turned down and came later has no other event.
 * - A plan paid for once its account has been deleted is ended at once, and the founders are told (endWithoutAccount).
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
        const userId = (await save(sub, session.client_reference_id, event.created))?.userId ?? null;
        // A way of paying that takes days: until the money comes both plans are on, and if it never does they still have Premium.
        const pending = session.payment_status === "unpaid";
        const move = userId && isLive(sub) ? await premiumLeft(readMove(session.metadata), sub, userId, pending) : null;
        const told = await started(sub, userId, event.created, session.amount_total, move && { ...move, pending });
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
        sentOr500(told);
        break;
      }
      case "customer.subscription.updated": {
        const sub = event.data.object;
        const saved = await save(sub, null, event.created);
        const ending = endingMade(sub, event.data.previous_attributes, event.created);
        if (!saved || !ending) break;
        // Something newer has come since, so this one is late or sent again. They may have undone it, or the plan may be over, whose
        // own event tells them. Stripe knows.
        if (!saved.newest) {
          const now = await stripe().subscriptions.retrieve(sub.id);
          if (!isLive(now) || setToEnd(now) === null) break;
        }
        sentOr500(await ended(sub, saved.userId, ending));
        break;
      }
      case "customer.subscription.deleted": {
        const sub = event.data.object;
        const userId = (await save(sub, null, event.created, "canceled"))?.userId;
        // Max has taken its place, and the email about Max said so.
        if (wasLeftForMax(sub)) break;
        // A founder may have sent its money back, so a page still open for a move must not take what was left of it off Max.
        if (userId) await closePaymentPages(getStore(), userId, sub.id);
        const ending = endedNow(sub, event.created);
        // Set to end earlier, and it has: they were told then.
        if (userId && !(await toldItEnds(getStore(), { userId, subscription: sub.id, endsAt: ending.endsAt }))) sentOr500(await ended(sub, userId, ending));
        break;
      }
      case "invoice.paid":
      case "invoice.payment_failed": {
        // Billing creates these invoices itself. An invoice with no subscription is not one of ours.
        const sub = await subscriptionOnInvoice(event.data.object);
        if (!sub) break;
        const userId = (await save(sub, null, event.created))?.userId;
        const renewal = renewalOf(event.data.object);
        const plan = planOf(sub);
        if (userId && event.type === "invoice.paid" && event.data.object.billing_reason === "subscription_create" && isLive(sub)) await premiumLeft(readMove(sub.metadata), sub, userId, false);
        if (userId && plan && renewal && isLive(sub))
          sentOr500(await tellRenewed(noticeDeps(), { userId, plan, subscription: sub.id, ...renewal, failed: event.type === "invoice.payment_failed" }));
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

/** An email the law asks for that didn't go is a failure of the whole event, so that Stripe sends it again. */
function sentOr500(told: NoticeResult | null) {
  if (told && tryAgain(told)) throw new Error("an email about the plan wasn't sent");
}

/** Their order, to keep, when Checkout completes for a live subscription of ours: once for each, and never for a renewal. */
async function started(sub: Stripe.Subscription, userId: string | null, at: number, pence: number | null, move: (Move & { pending: boolean }) | null): Promise<NoticeResult | null> {
  const plan = planOf(sub);
  if (!userId || !plan || !isLive(sub)) return null;
  return tellStarted(noticeDeps(), { userId, plan, subscription: sub.id, startedAt: new Date(at * 1000).toISOString(), renewsAt: periodEndOf(sub), pence, features: await soldFeatures(), move: move ?? undefined });
}

/**
 * Somebody on Premium has bought Max, and what was left of Premium came off the price: once they have paid, Premium ends at once.
 * Stripe gives and takes nothing for it. Gives back the move for the email, or null where there was none, or where the plan named
 * isn't this person's, which stays as it is.
 */
async function premiumLeft(move: Move | null, max: Stripe.Subscription, userId: string, pending: boolean): Promise<Move | null> {
  if (!move) return null;
  const { subscriptions } = stripe();
  // Null: Stripe has no such plan, so there is nothing left to end.
  const look = () =>
    subscriptions.retrieve(move.replaces).catch((e: unknown) => {
      if ((e as { code?: unknown } | null)?.code === "resource_missing") return null;
      throw e;
    });
  const old = await look();
  if (old && userOf(old, null) !== userId) {
    console.error(`[stripe] ${max.id} names a plan of somebody else’s to take the place of, so nothing was ended`);
    return null;
  }
  if (old && isLive(old) && !pending) {
    try {
      await subscriptions.cancel(old.id, { cancellation_details: { comment: movedNote(max.id) } });
    } catch (e) {
      // Ended at this very moment, by this event sent twice or by them.
      const now = await look();
      if (now && isLive(now)) throw e;
    }
  }
  return move;
}

async function ended(sub: Stripe.Subscription, userId: string, ending: Ending): Promise<NoticeResult | null> {
  const plan = planOf(sub);
  if (!plan) return null;
  return tellEnded(noticeDeps(), { userId, plan, subscription: sub.id, ...(await withoutUnpaid(ending, sub, (id) => stripe().invoices.retrieve(id))) });
}

/**
 * Somebody paid for a plan and their account has gone: on a payment page left open in another tab, or as they deleted it. Nobody
 * could use the plan or stop it renewing, so it ends now, and the founders see on /admin that there is money to send back.
 */
async function endWithoutAccount(sub: Stripe.Subscription, plan: PaidPlan) {
  const { subscriptions } = stripe();
  try {
    await subscriptions.cancel(sub.id);
  } catch (e) {
    // Over already: another of Stripe's events about it came first, or deleting the account ended it.
    if (isLive(await subscriptions.retrieve(sub.id))) throw e;
    return;
  }
  console.error(`[stripe] ${sub.id} was paid for once its account had gone, so it is ended: refund it by hand`);
  await getStore().logEvent("paid_without_account", null, { plan, subscription: sub.id });
}

/**
 * Writes a subscription to our table and logs the change. Returns the user it was for and whether this event is the newest we have, or null
 * when the event named no user, one who has deleted their account, or a price we don't sell. An event older than the stored one, or
 * one for a subscription already cancelled, still returns the user: the plan is already right, but whoever sent them still has to get their sale.
 */
async function save(sub: Stripe.Subscription, clientReferenceId: string | null, eventCreated: number, forceStatus?: string): Promise<{ userId: string; newest: boolean } | null> {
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
  let applied: boolean;
  try {
    applied = await store.upsertSubscription(record);
  } catch (e) {
    if (!accountGone(e)) throw e;
    await endWithoutAccount(sub, plan);
    return null;
  }
  if (!applied) {
    console.warn(`[stripe] event older than the one already applied, or for a cancelled subscription, ignored`);
    return { userId, newest: false };
  }
  await store.logEvent("subscription_changed", userId, { plan: record.plan, status: record.status });
  return { userId, newest: true };
}
