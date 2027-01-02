import "server-only";
import type { EndedWhy } from "./email/templates/plan-notices";
import { lastDayToCancel, londonDay } from "./plan-facts";
import { readMove } from "./plan-move";
import { LIVE_SUBSCRIPTION_STATUSES } from "./store";
import { isPaidPlan, planForPrice, type PaidPlan, type Stripe } from "./stripe";

/** What a subscription and its invoices say, as Stripe sends them: for the webhook, the reminders' job and deleting an account. */

const iso = (seconds: number) => new Date(seconds * 1000).toISOString();

/** The plan the subscription's price is for, or null for a price we don't sell. */
export const planOf = (sub: Stripe.Subscription): PaidPlan | null =>
  planForPrice(sub.items?.data?.[0]?.price?.id) ?? (isPaidPlan(sub.metadata?.plan) ? sub.metadata.plan : null);

/** Recent API versions keep the period on each item; older ones on the subscription. */
const period = (sub: Stripe.Subscription, end: "current_period_start" | "current_period_end"): number | null =>
  sub.items?.data?.[0]?.[end] ?? (sub as unknown as { current_period_start?: number; current_period_end?: number })[end] ?? null;

/** When the period it is in began (ISO). */
export function periodStartOf(sub: Stripe.Subscription): string | null {
  const start = period(sub, "current_period_start");
  return start ? iso(start) : null;
}

/** When the period paid for ends (ISO). */
export function periodEndOf(sub: Stripe.Subscription): string | null {
  const end = period(sub, "current_period_end");
  return end ? iso(end) : null;
}

export const isLive = (sub: Stripe.Subscription): boolean => LIVE_SUBSCRIPTION_STATUSES.includes(sub.status);

/** When it is set to end, in seconds, or null while it goes on. Stripe says it in one of two ways, by how it was asked. */
export const setToEnd = (sub: Stripe.Subscription): number | null => sub.cancel_at ?? (sub.cancel_at_period_end ? period(sub, "current_period_end") : null);

/** When the period it is in began, while the days to change their mind about its payment still run. */
function stillReturnable(sub: Stripe.Subscription, now: number): string | null {
  const start = period(sub, "current_period_start");
  return start && londonDay(now) <= lastDayToCancel(londonDay(start * 1000)) ? iso(start) : null;
}

/** What came off the first payment for the plan this one took the place of (decision 0068), while it is that payment they could have back. */
const cameOffOf = (sub: Stripe.Subscription): { cameOff?: number } => {
  const move = readMove(sub.metadata), start = period(sub, "current_period_start");
  return move?.left && start && start === sub.billing_cycle_anchor ? { cameOff: move.left } : {};
};

/** Written on a Premium that ended because Max took its place, for Stripe's own event about it: that one is no news to anybody. */
const MOVED = "Moved to Max: ";
export const movedNote = (to: string): string => `${MOVED}${to}`;
export const wasLeftForMax = (sub: Stripe.Subscription): boolean => Boolean(sub.cancellation_details?.comment?.startsWith(`${MOVED}sub_`));

/** `paidAt`: the last payment, while they can still have it back. `cameOff`: what came off it for Premium, in pence. `owed`: it was turned down instead, and Stripe is still trying. */
export type Ending = { endsAt: string; stopped: boolean; why: EndedWhy; paidAt: string | null; cameOff?: number; owed?: { until: string | null }; once: string };

/**
 * Whether anything was paid for the period, by its last invoice. A subscription that is over no longer says so itself, and its email
 * must not offer money back that never came. An invoice that couldn't be read throws.
 */
export async function withoutUnpaid(ending: Ending, sub: Stripe.Subscription, invoice: (id: string) => Promise<Stripe.Invoice>): Promise<Ending> {
  if (!ending.paidAt || !sub.latest_invoice) return ending;
  const last = typeof sub.latest_invoice === "string" ? await invoice(sub.latest_invoice) : sub.latest_invoice;
  return last.status !== "paid" || last.total === 0 ? { ...ending, paidAt: null } : ending;
}

/**
 * The ending this change made, or null. `before`: what Stripe says each changed field was. Undoing an ending makes none, and
 * doing it again makes another, which Stripe tells apart by the moment it was asked (`canceled_at`).
 */
export function endingMade(sub: Stripe.Subscription, before: Partial<Stripe.Subscription> | undefined, at: number): Ending | null {
  const ends = setToEnd(sub);
  if (ends === null || !isLive(sub) || !before || setToEnd({ ...sub, ...before }) === ends) return null;
  const since = stillReturnable(sub, at * 1000);
  const owed = sub.status === "past_due" ? { owed: { until: since && lastDayToCancel(londonDay(since)) } } : {};
  return { endsAt: iso(ends), stopped: false, why: "asked", paidAt: sub.status === "past_due" ? null : since, ...cameOffOf(sub), ...owed, once: `asked ${sub.canceled_at ?? at}` };
}

/** A subscription that is over. One that ran to the day it was set to end stopped that day, whatever minute Stripe closed it. */
export function endedNow(sub: Stripe.Subscription, at: number, why?: EndedWhy): Ending {
  const over = sub.ended_at ?? at;
  const set = setToEnd(sub);
  const reason = sub.cancellation_details?.reason;
  return {
    endsAt: iso(set !== null && over >= set - 3600 ? set : over),
    stopped: true,
    why: why ?? (reason === "payment_failed" ? "unpaid" : reason && reason !== "cancellation_requested" ? "other" : "asked"),
    paidAt: reason === "payment_failed" ? null : stillReturnable(sub, over * 1000),
    ...cameOffOf(sub),
    once: "stopped",
  };
}

/** When the renewal an invoice is for began, what it came to, and what credit on their account paid of it. Null for any other invoice. */
export function renewalOf(invoice: Stripe.Invoice): { renewedAt: string; pence: number; credit: number } | null {
  if (invoice.billing_reason !== "subscription_cycle") return null;
  const starts = (invoice.lines?.data ?? []).flatMap((l) => l.period?.start ?? []);
  // The new year's line. One for days of the old year can stand beside it, after a change of plan.
  const start = starts.length ? Math.max(...starts) : (invoice.period_end ?? invoice.created);
  const pence = invoice.amount_due ?? 0;
  return { renewedAt: iso(start), pence, credit: Math.max(0, (invoice.total ?? pence) - pence) };
}
