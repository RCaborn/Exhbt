import "server-only";
import { cache } from "react";
import { countFromConnection, giveBack } from "./connection-limit";
import { TRIAL_PLAN } from "./entitlements";
import { canStartTrial, trialRunning, type PlanTrial } from "./trial-rules";
import { getStore } from "./store";
import { lastTrialDay, trialEnd } from "./trial";
import { trialSwitch } from "./trial-switch-server";
import { TRIAL_FAILED, TRIAL_FULL, TRIAL_OFF } from "./trial-words";

/** What a page shows somebody of the free trial: whether they can start one, and the last day of the one they're on. */
export type TrialHere = { offered: boolean; last: string | null };
const NONE: TrialHere = { offered: false, last: null };

/**
 * Read once for each request, however many parts of the page ask. Nothing is asked of the database while the switch is off. A fault
 * here offers nothing and is logged: the page somebody came for is drawn all the same. `last` is null for somebody who pays,
 * since their plan is the one that counts.
 */
export const trialHere = cache(async (userId: string | undefined): Promise<TrialHere> => {
  if (!userId || !(await trialSwitch())) return NONE;
  try {
    const standing = await getStore().trialStanding(userId);
    if (!standing) return NONE;
    const { paying, licensed, trial } = standing;
    return { offered: canStartTrial(standing).ok, last: trial && !paying && !licensed && trialRunning(trial) ? lastTrialDay(trial.endsAt) : null };
  } catch (e) {
    console.error("The free trial couldn't be read, so none is offered.", e);
    return NONE;
  }
});

export type TrialAnswer = { ok: true; last: string } | { ok: false; reason: string };

/**
 * Starts somebody's free trial, and the only way one starts. Everything is asked again here, whatever their page showed. Pressing twice
 * is no fault: they're told of the one they have.
 */
export async function startTrialFor(userId: string): Promise<TrialAnswer> {
  if (!(await trialSwitch())) return { ok: false, reason: TRIAL_OFF };
  const store = getStore();
  try {
    const standing = await store.trialStanding(userId);
    if (!standing) return { ok: false, reason: TRIAL_FAILED };
    const { trial, paying, licensed } = standing;
    if (trial && !paying && !licensed && trialRunning(trial)) return { ok: true, last: lastTrialDay(trial.endsAt) };
    const may = canStartTrial(standing);
    if (!may.ok) return { ok: false, reason: may.reason };
    const claim = await countFromConnection("trial_counted");
    if (!claim) return { ok: false, reason: TRIAL_FULL };
    const now = Date.now();
    const asked: PlanTrial = { plan: TRIAL_PLAN, startedAt: new Date(now).toISOString(), endsAt: trialEnd(now) };
    let made: Awaited<ReturnType<typeof store.startTrial>> = null;
    try {
      made = await store.startTrial(userId, asked);
    } finally {
      if (!made?.began) await giveBack("trial_counted", claim);
    }
    if (!made) return { ok: false, reason: TRIAL_FAILED };
    if (made.began) await store.logEvent("trial_started", userId, { plan: asked.plan, ends: asked.endsAt });
    return { ok: true, last: lastTrialDay(made.trial.endsAt) };
  } catch (e) {
    console.error("A free trial couldn't be started.", e);
    return { ok: false, reason: TRIAL_FAILED };
  }
}
