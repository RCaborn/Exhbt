import "server-only";
import { cancelStandInOn } from "./account-delete";
import { whatIsLeft, type Move } from "./plan-move";
import { isSupabaseConfigured, type SubscriptionRecord } from "./store";
import { stripe, type PaidPlan, type Stripe } from "./stripe";
import { isLive, periodEndOf, periodStartOf, planOf } from "./subscription";

/**
 * MOVING FROM PREMIUM TO MAX (decision 0068): what Stripe says of the Premium somebody has, as the sum that comes off Max. Asked for
 * the page they check, and again when they press its button. The sum is lib/plan-move.ts's.
 */

/**
 * Why somebody who pays already can't order this plan now. "already": it isn't a step up. "unpaid": their last payment for Premium
 * hasn't come. "soon": Premium's year is over within the hour. "away": Stripe didn't say.
 */
export type NoMove = "already" | "unpaid" | "soon" | "away";
/** `closes`: when Stripe's page has to close, in seconds, where that is sooner than the day it stays open: as Premium's year ends. */
export type MoveNow = Move & { closes: number | null };

/** Stripe leaves a page open for a day at most and half an hour at least. The rest is for getting there. */
export const OPEN_S = 24 * 3600, LEAST_S = 35 * 60;
/**
 * With this many days of Premium left, or fewer, Max is paid for by card, which is through at once or not at all. Another way can take
 * days, and Stripe can go on trying it for two months. Paid for after Premium had renewed, that whole year of Premium would be lost.
 */
export const CARD_ONLY_DAYS = 60;

export async function moveFrom(has: SubscriptionRecord, plan: PaidPlan): Promise<MoveNow | NoMove> {
  // A plan we gave (comp_) was never paid for, so there is no year to take off and nothing at Stripe to end.
  if (plan !== "max" || has.plan !== "premium" || !has.subscriptionId.startsWith("sub_")) return "already";
  let sub: Stripe.Subscription;
  try {
    sub = await atStripe(has.subscriptionId);
  } catch (e) {
    console.error("[plans] what is left of Premium couldn't be asked for:", e instanceof Error ? e.message : "unknown");
    return "away";
  }
  const [from, to, bill] = [periodStartOf(sub), periodEndOf(sub), sub.latest_invoice];
  // It has ended, and Stripe's word about that is on its way to us.
  if (!isLive(sub) || !from || !to) return "away";
  if (planOf(sub) !== "premium") return "already";
  if (sub.status === "past_due" || !bill || typeof bill === "string" || bill.status !== "paid") return "unpaid";
  const now = Date.now(), ends = Date.parse(to) / 1000, seconds = ends - now / 1000;
  // Paid for after Premium had renewed, the sum would be short of a whole year of it. So the page closes as this year ends.
  if (seconds < LEAST_S) return "soon";
  return { replaces: has.subscriptionId, ...whatIsLeft({ paid: bill.total, from, to, now }), closes: seconds < OPEN_S ? ends : null };
}

const atStripe = (id: string): Promise<Stripe.Subscription> =>
  cancelStandInOn(isSupabaseConfigured()) ? standIn(id) : stripe().subscriptions.retrieve(id, { expand: ["latest_invoice"] }, { timeout: 10_000, maxNetworkRetries: 1 });

/* Tests only, as lib/account-delete.ts has it: a subscription that /dev/plan-move made, and any other is Stripe not answering. */
const dev = globalThis as unknown as { __exhbtStripePlans?: Map<string, Stripe.Subscription> };
export const standInPlans = () => (dev.__exhbtStripePlans ??= new Map());
async function standIn(id: string): Promise<Stripe.Subscription> {
  const sub = standInPlans().get(id);
  if (!sub) throw new Error(`The stand-in for Stripe doesn't answer for ${id}.`);
  return sub;
}
