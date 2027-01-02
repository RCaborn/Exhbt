import "server-only";
import type { SessionUser } from "./auth";
import { FAILURE_EVENT } from "./ai-failures";
import { CONNECTION_LIMITS, connectionFull } from "./connection-limit";
import { DRAFT_WINDOW_HOURS, draftedToday, draftVerdict } from "./drafting";
import { canClaimLink } from "./link-rules";
import { getPlan, limitsFor, roomToStart } from "./plan";
import type { DraftRoom, StartAccount } from "./start-types";
import { getStore } from "./store";
import { trialHere } from "./trial-server";

export const DRAFTS_FROM_CONNECTION = "That’s today’s limit for new drafts from this connection.";

/** The start's facts about the person signed in, for /build and GET /api/build/state. Only ever their own. */
export async function startAccount(user: SessionUser): Promise<StartAccount> {
  const store = getStore();
  const [profile, plan, projects, stored, trial] = await Promise.all([
    store.getOwnPortfolioProfile(user.id),
    getPlan(user.id),
    store.listExhbts(user.id),
    store.storageBytesUsed(user.id),
    trialHere(user.id),
  ]);
  const room = await roomToStart(plan, projects);
  const link = canClaimLink(plan, profile.username, true);
  const newest = projects.reduce<(typeof projects)[number] | null>((a, b) => (a && a.updatedAt >= b.updatedAt ? a : b), null);
  const limits = limitsFor(plan);
  const MB = 1024 * 1024;
  return {
    id: user.id,
    name: profile.name ?? "",
    studies: (profile.layout.tiles.education?.lines ?? []).filter((l) => l.trim()),
    aim: profile.aim,
    hasPhoto: Boolean(profile.photoFileId),
    username: profile.username,
    plan,
    trial: trial.offered,
    link: link.ok ? { ok: true } : { ok: false, reason: link.reason },
    projects: projects.length,
    newest: newest && { id: newest.id, title: newest.doc.title.trim() || "Untitled project", at: newest.updatedAt },
    room: room.ok ? { ok: true } : { ok: false, reason: room.reason },
    draft: await draftRoom(user.id, plan === "free"),
    storageLeftBytes: Math.max(0, limits.storageMbTotal * MB - stored),
    perFileBytes: limits.uploadMbPerFile * MB,
  };
}

/**
 * Whether the draft they start now counts towards the connection's own limit: on Free, an account's first of the day. So a
 * folder of several projects counts once. One that failed after the AI answered stays counted, and Try again is the same
 * person at the same work, so it doesn't take the place of somebody else on the same Wi-Fi. Tries that come to nothing
 * have a limit of their own (tooManyFailures).
 */
export const countsOnConnection = async (userId: string, free: boolean): Promise<boolean> =>
  free && !(await draftedToday(userId)) && (await getStore().countRecentEvents(FAILURE_EVENT.exhbt_draft, userId, CONNECTION_LIMITS.draft_started.hours)) === 0;

/** Whether the AI can write a draft for them now, asked before a file is uploaded for it. */
async function draftRoom(userId: string, free: boolean): Promise<DraftRoom> {
  const verdict = await draftVerdict(userId);
  if (verdict.ok) {
    if (!(await countsOnConnection(userId, free)) || !(await connectionFull("draft_started"))) return { ok: true };
    return { ok: false, why: "connection", reason: `${DRAFTS_FROM_CONNECTION} Try again tomorrow.`, freeAt: null };
  }
  // With no place left either, a file can't be kept for later, so that is what they are told.
  if (verdict.status === 429 && verdict.placesLeft > 0) {
    // The one whose going leaves room: with n used of a limit of k, the (n - k + 1)th oldest.
    const times = await getStore().recentEventTimes("exhbt_drafted", userId, DRAFT_WINDOW_HOURS);
    const oldest = times[times.length - verdict.perPeriod];
    const freeAt = oldest ? new Date(Date.parse(oldest) + DRAFT_WINDOW_HOURS * 3_600_000).toISOString() : null;
    return { ok: false, why: "used", reason: verdict.reason, freeAt };
  }
  return { ok: false, why: "room", reason: verdict.reason, freeAt: null };
}
