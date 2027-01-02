import type { Verdict } from "./plan-rules";

/*
 * Who can have the free trial (decision 0069), as pure rules. In a file of their own, so that the rules visitors' pages are built from
 * (lib/plan-rules.ts, held by scripts/check-protected.mjs) stay exactly as they were signed off.
 */

/** A free trial somebody has started (decision 0069): its plan, and the moments it began and ends (ISO). */
export type PlanTrial = { plan: "premium" | "max"; startedAt: string; endsAt: string };
/**
 * What decides whether somebody can have one. `subscribed`: they have, or have ever had, a subscription, one we gave them included;
 * `paying`: one counts now. `licensed`: a university's licence covers them today. `trial`: the one they've had, over or not.
 */
export type TrialStanding = { subscribed: boolean; paying: boolean; licensed: boolean; trial: PlanTrial | null };

/** Whether a trial counts at a moment. It ends by the clock, so nothing has to run for somebody to be back on Free. */
export const trialRunning = ({ startedAt, endsAt }: PlanTrial, at: number = Date.now()): boolean => Date.parse(startedAt) <= at && at < Date.parse(endsAt);

/** One for each account, ever, and only for somebody who has had no plan of any other kind. */
export function canStartTrial({ subscribed, licensed, trial }: TrialStanding): Verdict {
  if (licensed) return { ok: false, reason: "Your university’s licence covers you already, so there’s no trial to start." };
  if (subscribed) return { ok: false, reason: "The free trial is for accounts that haven’t had a paid plan." };
  if (trial) return { ok: false, reason: "This account has had its free trial." };
  return { ok: true };
}
