import "server-only";
import { LOOK_BACK_DAYS } from "./board/look";
import { londonMidnight } from "./board/period";
import type { NoticeDeps } from "./plan-notices";
import { reminded, tellReminder, tryAgain } from "./plan-notices";
import { londonDay, plusDays, REMIND, REMIND_EARLY } from "./plan-facts";
import type { Store, SubscriptionRecord } from "./store";
import type { Stripe } from "./stripe";
import { isLive, periodEndOf, planOf, renewalOf, setToEnd } from "./subscription";

/**
 * The two reminders before each renewal (decision 0066), sent by a job that runs every hour (lib/clock.ts, app/api/plan-reminders).
 * It looks in our own table for plans that renew in one of the two windows (REMIND_EARLY and REMIND, lib/plan-facts.ts), counted
 * in London's days, and then asks Stripe about each: whether it is set to end, what the next payment will be with any discount
 * in it, and what the last renewal came to. Each reminder goes once (lib/plan-notices.ts), so running it again is harmless.
 *
 * One that didn't go in its window goes as soon as it can after it: the job may have stopped, or they had ended the plan and then
 * took that back. Late is a breach of the days we gave (s.259(3)), and none at all is worse for whoever pays.
 */
const LATE_TOO = [
  [false, { from: REMIND.from, to: 1 }],
  [true, { from: REMIND_EARLY.from, to: REMIND.from + 1 }],
] as const;

/** The most plans asked about in one run, and the most looked at to find them. The next run starts further down the list. */
export const A_RUN = 20;
const LOOKED_AT = 100;

type StripeParts = {
  subscriptions: { retrieve(id: string): Promise<Stripe.Subscription> };
  invoices: { createPreview(p: { subscription: string }): Promise<Stripe.Invoice>; list(p: { subscription: string; limit: number }): Promise<{ data: Stripe.Invoice[] }> };
};

/** What a run did. `unknown`: subscriptions Stripe has no record of, such as test ones once the live keys are in. */
export type Run = { inWindow: number; asked: number; sent: number; ending: number; unknown: number; failed: number };

const noon = (day: string) => Date.parse(`${day}T12:00:00Z`);
/** The moments between which a renewal is `to` to `from` days off, both days counted whole. */
function windowOf(now: number, { from, to }: { from: number; to: number }): [string, string] {
  const today = londonDay(now);
  return [new Date(londonMidnight(noon(plusDays(today, to)))).toISOString(), new Date(londonMidnight(noon(plusDays(today, from + 1)))).toISOString()];
}

export async function sendReminders(deps: NoticeDeps & { store: Pick<Store, "subscriptionsRenewing" | "clearOldEvents">; stripe: StripeParts; now?: number }): Promise<Run> {
  const { store, stripe, now = Date.now() } = deps;
  const run: Run = { inWindow: 0, asked: 0, sent: 0, ending: 0, unknown: 0, failed: 0 };
  const due: { sub: SubscriptionRecord; early: boolean }[] = [];
  for (const [early, days] of LATE_TOO)
    for (const sub of await store.subscriptionsRenewing(...windowOf(now, days))) due.push({ sub, early });
  run.inWindow = due.length;

  // Each hour begins somewhere else, so plans that are set to end, or that fail, can't keep the ones behind them waiting.
  const first = due.length ? (Math.floor(now / 3_600_000) * A_RUN) % due.length : 0;
  for (const { sub: ours, early } of [...due.slice(first), ...due.slice(0, first)].slice(0, LOOKED_AT)) {
    if (run.asked >= A_RUN) break;
    const { userId, subscriptionId: subscription } = ours;
    try {
      if (await reminded(store, { userId, subscription, early, renewsAt: ours.renewsAt! })) continue;
      run.asked++;
      const sub = await stripe.subscriptions.retrieve(subscription);
      const [plan, renewsAt, ends] = [planOf(sub), periodEndOf(sub), setToEnd(sub)];
      // It stops before it would renew, or it has stopped, or it renews on another day than we have: nothing to remind them of now.
      if (!isLive(sub) || (ends !== null && renewsAt && ends * 1000 <= Date.parse(renewsAt) + 3_600_000)) {
        run.ending++;
        continue;
      }
      if (!plan || !renewsAt || londonDay(renewsAt) !== londonDay(ours.renewsAt!)) continue;
      const [next, past] = await Promise.all([stripe.invoices.createPreview({ subscription }), stripe.invoices.list({ subscription, limit: 10 })]);
      const last = past.data.filter((i) => i.status !== "void" && i.status !== "draft").map(renewalOf).find((r) => r !== null) ?? null;
      const told = await tellReminder(deps, { userId, plan, subscription, early, renewsAt, began: sub.billing_cycle_anchor ? new Date(sub.billing_cycle_anchor * 1000).toISOString() : undefined, pence: next.amount_due, last: last && { pence: last.pence, at: last.renewedAt } });
      if (told === "sent") run.sent++;
      if (tryAgain(told)) run.failed++;
    } catch (e) {
      // One plan's trouble is its own: the others still get theirs.
      if ((e as { code?: unknown } | null)?.code === "resource_missing") run.unknown++;
      else {
        run.failed++;
        console.error(`[plans] a reminder was not sent: ${e instanceof Error ? e.message : "unknown error"}`);
      }
    }
  }
  console.info(`[plans] reminders: ${Object.entries(run).map(([k, v]) => `${k} ${v}`).join(", ")}`);
  await store.logEvent("plan_reminders_ran", null, run);
  for (const [name, hours] of [["plan_reminders_ran", 48], ["paid_without_account", LOOK_BACK_DAYS * 24]] as const)
    await store.clearOldEvents([name], hours).catch((e) => console.error("[plans] old records not cleared", (e as Error).message));
  return run;
}
