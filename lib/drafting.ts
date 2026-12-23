import "server-only";
import type { CallLimits } from "./ai/call";
import { FAILURES_PER_DAY } from "./ai-failures";
import { DRAFT_AI_MS, DRAFT_RUNS_SECONDS } from "./draft-wire";
import { PLAN_NAMES, type Plan } from "./entitlements";
import { getPlan, limitsFor, nextPlan, roomToStart } from "./plan";
import { getStore } from "./store";

/**
 * Whether someone may ask for another AI draft, shared by /exhbts/new (to show it) and
 * /api/exhbts/draft (to enforce it). Figures come from lib/entitlements.ts.
 */

/** The rolling window for draftsPer30Days. */
export const DRAFT_WINDOW_HOURS = 30 * 24;

export type DraftAllowance = {
  /** AI drafts in the window, and how many are left. */
  perPeriod: number;
  left: number;
  /** How many more projects their plan has a place for. */
  placesLeft: number;
  /** Size caps, in MB, for the upload hints. */
  uploadMbPerFile: number;
  storageMbTotal: number;
};

/** `upgradeTo`: the plan that would lift the limit, for the upgrade offer; none on the top plan. */
export type DraftVerdict = ({ ok: true } | { ok: false; reason: string; status: number; upgradeTo?: Plan }) & DraftAllowance;

/**
 * `counted`: the id of a draft just saved and logged, for the re-check after saving
 * (app/api/exhbts/draft). It is left out of both counts, so the question is still "was there
 * room for it?" and not "is there room for one more?".
 *
 * `into`: drafting into an exhbt that already exists (a teammate's own exhbt, decision 0013).
 * It was counted against the plan when it was made, so it is left out of the exhbt count; the
 * drafts allowance applies as usual.
 */
export async function draftVerdict(userId: string, counted?: string, into?: string): Promise<DraftVerdict> {
  const store = getStore();
  const plan = await getPlan(userId);
  const e = limitsFor(plan);
  const [used, all] = await Promise.all([
    store.countRecentEventsForUser("exhbt_drafted", userId, DRAFT_WINDOW_HOURS),
    store.listExhbts(userId),
  ]);
  const existing = all.filter((x) => x.id !== counted && x.id !== into);
  const usedBefore = counted ? Math.max(0, used - 1) : used;
  const allowance: DraftAllowance = {
    perPeriod: e.draftsPer30Days,
    left: Math.max(0, e.draftsPer30Days - usedBefore),
    placesLeft: Math.max(0, e.exhbts - existing.length),
    uploadMbPerFile: e.uploadMbPerFile,
    storageMbTotal: e.storageMbTotal,
  };
  if (!e.drafting) return { ok: false, status: 403, reason: `AI drafting isn't part of the ${PLAN_NAMES[plan]} plan.`, ...allowance };
  if (allowance.left === 0) {
    const n = e.draftsPer30Days;
    const upgradeTo = nextPlan(plan);
    return {
      ok: false,
      status: 429,
      reason: `You've used your ${n} AI ${n === 1 ? "draft" : "drafts"} for the last 30 days. ${
        upgradeTo ? `${PLAN_NAMES[upgradeTo]} includes ${limitsFor(upgradeTo).draftsPer30Days}, or wait` : "Wait"
      } until one frees up.`,
      upgradeTo,
      ...allowance,
    };
  }
  // While nobody can pay, the reason says how to make room and offers no plan (roomToStart, lib/plan.ts).
  const room = await roomToStart(plan, existing);
  if (!room.ok) return { ok: false, status: 403, reason: room.reason, upgradeTo: room.upgradeTo, ...allowance };
  return { ok: true, ...allowance };
}

/** The AI's limits for a draft: two minutes in all, with the SDK's own two more tries inside them. */
export const DRAFT_CALL: CallLimits = { timeout: DRAFT_AI_MS, maxRetries: 2 };

/**
 * Takes this person's one place to draft, so that requests which overlap can't each pay for the AI before the plan
 * refuses all but one. Give it back with `leaveDraftPlace` however the request ends.
 *
 * Each request writes its row before it counts, so two can never both see themselves alone. Two that start in the same
 * instant can both be told to wait, and nothing is used up by that. A request that was cut off leaves its row behind: the
 * person waits DRAFT_RUNS_SECONDS, and as many left in a day as the day's limit on failed calls (lib/ai-failures.ts)
 * stops drafting until they age out, since the AI may have been paid each time.
 */
export async function takeDraftPlace(userId: string): Promise<{ claim: string } | "running" | "failures"> {
  const store = getStore();
  const claim = crypto.randomUUID();
  await store.logEvent("exhbt_draft_running", userId, { claim });
  try {
    const running = await store.countRecentEventsForUser("exhbt_draft_running", userId, DRAFT_RUNS_SECONDS / 3600);
    const cutOff = (await store.countRecentEventsForUser("exhbt_draft_running", userId, 24)) - running;
    // 1 is this request alone. 0 means its row wasn't written, so nothing would hold a second one back: refused too.
    if (running === 1 && cutOff < FAILURES_PER_DAY) return { claim };
    await leaveDraftPlace(userId, claim);
    return running === 1 ? "failures" : "running";
  } catch (e) {
    await leaveDraftPlace(userId, claim);
    throw e;
  }
}

export const leaveDraftPlace = (userId: string, claim: string): Promise<void> => getStore().returnEvent("exhbt_draft_running", userId, claim);

/** The cap on drafts from one connection counts accounts: one that has drafted in the last day is neither asked nor counted. */
export const draftedToday = async (userId: string): Promise<boolean> => (await getStore().countRecentEventsForUser("exhbt_drafted", userId, 24)) > 0;
