import type { BuilderState } from "@/app/(app)/portfolio/steps";
import { readCards } from "@/lib/jobs/cards";
import type { JobDraft, JobDrafts } from "./runtime";

/*
 * The newest state, kept in this browser when the server may not have it, for the next visits to offer
 * back (Notices.tsx). It is kept:
 *  - when the site was updated under this tab (decision 0031, "Saving": "After a deploy"): the tab's
 *    save action no longer exists, so nothing more can be saved from it;
 *  - as the editor is taken off the page by a link inside the app, when the server has not said it has
 *    the newest state: a save refused or failed is sent again by nobody, a save still on its way may
 *    never land, and newer words waiting behind it are not sent once the editor has gone
 *    (PortfolioEditor.tsx, startVisit). A save that lands with the newest state takes the copy back
 *    (`forgetUnsaved`);
 *  - as the page goes for good (a reload, an address typed, the tab closed: leaving.ts, `pagehide`)
 *    while a save has not answered, since the browser drops a save still on its way.
 * A visit offers it only if the server does not have it already, which a save whose answer was lost
 * with the page may have. It is offered on each visit, for a day, until the person puts it back or leaves
 * it out (`dropUnsaved`), or until a newer change of their own is kept in its place: there is one slot. A
 * visit that only looks, or leaves by a link before choosing, does not take it out.
 *
 * Kept by person: on a shared computer the next person to sign in must never be offered someone else's
 * words. Kept for a day: after that the page has moved on. Storage can be full, off or blocked, so
 * every call is inside try and catch, and losing the copy only loses the offer.
 */

const KEY = "exhbt-portfolio-unsaved";
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Why the state was kept: "stale", the site was updated under the tab and its save action is gone; "left",
 * the page was left (by a link inside the app, or for good: a reload, an address typed, the tab closed)
 * before the server had said it had the newest state.
 */
export type KeptWhy = "stale" | "left";

/** `changed`: of the things a refresh moves, the ones that window had changed (lib/portfolio-changes.ts). A copy from before there was a list has none. */
type Kept = { owner: string; at: number; state: BuilderState; changed?: readonly string[]; why?: KeptWhy };

/** Puts the state by for `owner`. */
export function keepUnsaved(owner: string, state: BuilderState, changed: readonly string[], why: KeptWhy = "stale"): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ owner, at: Date.now(), state, changed, why } satisfies Kept));
  } catch {
    // No storage: the status still says to reload, and the words stay on screen until then.
  }
}

/**
 * Takes out what was kept for `owner` if it is `state`: the server has it after all (a save that landed after the
 * editor had gone, leaving.ts), so there is nothing to offer back. Anything else kept stays.
 */
export function forgetUnsaved(owner: string, state: BuilderState): void {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const kept = JSON.parse(raw) as Partial<Kept> | null;
    if (kept?.owner === owner && JSON.stringify(kept.state) === JSON.stringify(state)) window.localStorage.removeItem(KEY);
  } catch {
    // Storage blocked, or something unreadable kept: the next visit's offer is checked against the server anyway.
  }
}

/**
 * The kept state, if it is this person's and recent; null when there is none. It takes nothing out of the browser,
 * so it is offered again on the next visit until it is put back or left out (`dropUnsaved`), except what is past its
 * day, whoever's it is. Someone else's is never read and never taken out: on a shared computer it stays theirs.
 */
export function readUnsaved(owner: string): Pick<Kept, "state" | "changed"> & { why: KeptWhy } | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const kept = JSON.parse(raw) as Partial<Kept> | null;
    if (kept && typeof kept.at === "number" && Date.now() - kept.at > DAY_MS) {
      window.localStorage.removeItem(KEY);
      return null;
    }
    if (!kept || kept.owner !== owner || typeof kept.at !== "number") return null;
    const s = kept.state;
    // Only something shaped like a state is ever offered back; the server checks every word of it on the save.
    if (!s || typeof s !== "object" || typeof s.profile !== "object" || !s.profile || typeof s.arrangement !== "object" || !s.arrangement || !Array.isArray(s.arrangement.order) || !Array.isArray(s.arrangement.sections)) return null;
    return { state: s, changed: Array.isArray(kept.changed) ? kept.changed : undefined, why: kept.why === "left" ? "left" : "stale" };
  } catch {
    return null;
  }
}

/** Takes out the state kept for `owner`: put back, left out, or nothing to offer (the server has it). Anyone else's stays. */
export function dropUnsaved(owner: string): void {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const kept = JSON.parse(raw) as Partial<Kept> | null;
    if (kept?.owner === owner) window.localStorage.removeItem(KEY);
  } catch {
    // Storage blocked, or something unreadable kept: the next visit's offer is checked against the server anyway.
  }
}

/*
 * The same for the job links' pages (jobs/): the drafts the server has not said it has, kept as the portfolio's state
 * is kept, at the same moments and for the same reasons, by person and for a day, and offered back with it on each
 * visit until they are put back or left out (Notices.tsx; `forgetUnsavedJobs` takes them out). Under a key of their
 * own, so a save of the portfolio that lands, or its own copy being kept, offered or taken out, never takes the job
 * links' pages with it, nor they the portfolio's.
 */

const JOBS_KEY = "exhbt-portfolio-unsaved-jobs";

type KeptJobs = { owner: string; at: number; jobs: JobDrafts; why?: KeptWhy };

/** Puts these job links' drafts by for `owner`, in place of any kept before. Nothing when there are none. */
export function keepUnsavedJobs(owner: string, jobs: JobDrafts, why: KeptWhy = "stale"): void {
  if (Object.keys(jobs).length === 0) return;
  try {
    window.localStorage.setItem(JOBS_KEY, JSON.stringify({ owner, at: Date.now(), jobs, why } satisfies KeptJobs));
  } catch {
    // No storage: the status still says what happened, and the drafts stay on screen until the page goes.
  }
}

/**
 * Takes out the job links' drafts kept for `owner`: the server has every one of them after all (a save that landed after
 * the editor had gone), or they were put back or left out, or none is left to offer. Anyone else's stay.
 */
export function forgetUnsavedJobs(owner: string): void {
  try {
    const raw = window.localStorage.getItem(JOBS_KEY);
    if (!raw) return;
    const kept = JSON.parse(raw) as Partial<KeptJobs> | null;
    if (kept?.owner === owner) window.localStorage.removeItem(JOBS_KEY);
  } catch {
    // Storage blocked, or something unreadable kept: the next visit's offer is checked against the server anyway.
  }
}

/** A job link's draft as it is shaped, and nothing else: the picks, each an exhbt's id and its reason, and the intro. Its lines are read as they are anywhere (readCards). */
const isDraft = (d: unknown): d is JobDraft => {
  if (!d || typeof d !== "object") return false;
  const { picks, intro } = d as Partial<JobDraft>;
  return typeof intro === "string" && Array.isArray(picks) && picks.every((p) => p && typeof p === "object" && typeof p.exhbtId === "string" && typeof p.reason === "string");
};

/**
 * The job links' drafts kept for `owner`, if they are recent; null when there are none. As `readUnsaved`, it takes
 * nothing out of the browser but what is past its day, whoever's it is, so they are offered on each visit until they
 * are put back or left out (`forgetUnsavedJobs`). Only drafts shaped like one are returned; the server checks every
 * pick and word of them on the save.
 */
export function readUnsavedJobs(owner: string): { jobs: JobDrafts; why: KeptWhy } | null {
  try {
    const raw = window.localStorage.getItem(JOBS_KEY);
    if (!raw) return null;
    const kept = JSON.parse(raw) as Partial<KeptJobs> | null;
    if (kept && typeof kept.at === "number" && Date.now() - kept.at > DAY_MS) {
      window.localStorage.removeItem(JOBS_KEY);
      return null;
    }
    if (!kept || kept.owner !== owner || typeof kept.at !== "number") return null;
    if (!kept.jobs || typeof kept.jobs !== "object") return null;
    const jobs = Object.fromEntries(Object.entries(kept.jobs).flatMap(([id, d]) => (isDraft(d) ? [[id, { ...d, lines: readCards(d.lines) }]] : [])));
    return Object.keys(jobs).length ? { jobs, why: kept.why === "left" ? "left" : "stale" } : null;
  } catch {
    return null;
  }
}
