import { EXHBTS_PER_JOB_LINK } from "./entitlements";
import { clipWords, INTRO_MAX_CHARS, INTRO_WORDS, REASON_MAX_CHARS, REASON_WORDS } from "./jobs/rank";
import type { JobLinkPick } from "./store";

/*
 * The rules for changing a job link's page where it sits, in the portfolio editor (decision 0031: a job
 * link is a version of the portfolio for one job). Pure, so the server action, the editor and the tests
 * read one set of rules. They are the rules of the job link's own page (app/(app)/job-links/actions.ts):
 * an exhbt is picked only while it is live on the portfolio, each one once, at most EXHBTS_PER_JOB_LINK,
 * and the intro is held to INTRO_MAX_CHARS.
 */

/** One pick as the editor sends it: the exhbt, and the reason it carries. */
export type WantedPick = { exhbtId: string; reason?: string };

export type PicksVerdict = { ok: true; picks: JobLinkPick[] } | { ok: false; error: string };

/**
 * What the save says to someone the one-page editor is not served to (lib/portfolio-kind-server.ts, the check
 * /portfolio makes to serve it): the save is the editor's own, so it turns them away before reading anything.
 * An editor left open after the switch went back to "steps" shows it after "Not saved.".
 */
export const EDITOR_NOT_SERVED = "The new portfolio editor isn't on for you.";

/** What the save says when a list of picks breaks a rule. A page drawn by the editor never sends one. */
export const PICK_ERRORS = {
  twice: "An exhbt can be picked once.",
  tooMany: `A job link shows at most ${EXHBTS_PER_JOB_LINK} exhbts.`,
  notLive: "Only a live exhbt can be picked. Publish it first.",
} as const;

/**
 * The picks a save may store, in the order asked. A pick already on the link keeps the reason stored with
 * it, whatever is sent; one not on the link must be live (`live`: the exhbts the portfolio shows, as
 * pickableExhbts gives them) and keeps the reason it is sent with, tidied to one line of REASON_WORDS
 * words and at most REASON_MAX_CHARS characters: that is a pick taken out and put back by Undo, with the
 * reason it had. A pick that is no longer live may stay where it is, as on the link's own page (the public
 * page leaves it out).
 */
export function nextJobPicks(stored: readonly JobLinkPick[], wanted: readonly WantedPick[], live: ReadonlySet<string>): PicksVerdict {
  const had = new Map(stored.map((p) => [p.exhbtId, p.reason]));
  const seen = new Set<string>();
  const picks: JobLinkPick[] = [];
  for (const w of wanted) {
    const id = String(w.exhbtId ?? "");
    if (seen.has(id)) return { ok: false, error: PICK_ERRORS.twice };
    seen.add(id);
    const kept = had.get(id);
    if (kept !== undefined) picks.push({ exhbtId: id, reason: kept });
    else if (live.has(id)) picks.push({ exhbtId: id, reason: clipWords(String(w.reason ?? ""), REASON_WORDS).slice(0, REASON_MAX_CHARS).trimEnd() });
    else return { ok: false, error: PICK_ERRORS.notLive };
  }
  if (picks.length > EXHBTS_PER_JOB_LINK) return { ok: false, error: PICK_ERRORS.tooMany };
  return { ok: true, picks };
}

/**
 * The intro as it is stored: paragraphs one blank line apart (the job page draws each as its own), the
 * spaces inside each collapsed, empty ones dropped.
 */
export function cleanJobIntro(raw: string): string {
  return String(raw ?? "")
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n\n");
}

/** Why an intro cannot be saved, or null. The words are the link's own page's ("Keep the intro to about 40 words"). */
export function jobIntroProblem(raw: string): string | null {
  return cleanJobIntro(raw).length > INTRO_MAX_CHARS ? `Keep the intro to about ${INTRO_WORDS} words.` : null;
}
