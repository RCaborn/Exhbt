import "server-only";
import { AIFailure } from "./ai/failure";
import { MAX_LINES_MATERIAL, writeJobLines, type LinesLimits } from "./ai/job-lines";
import { anthropicApiKey } from "./ai/model";
import { recordAIFailure, tooManyFailures } from "./ai-failures";
import { loadDraftSource } from "./draft-tools";
import { tidyForSending } from "./folder/tidy";
import { tidied } from "./graph-wire";
import { pickableExhbts } from "./job-links";
import { keepsNumbersBack, lineProject } from "./jobs/line-project";
import type { LineProject } from "./jobs/lines";
import { GOES_A_DAY, type LinesAnswer } from "./jobs/lines-wire";
import { keepStartAndEnd, LEFT_OUT, sharesOf } from "./material";
import { getStore, type ExhbtRecord, type JobLink } from "./store";

/**
 * The lines for a job (decision 0067): what is read for them, the day's limits, and the call. For the route
 * (app/api/job-links/[id]/lines), which has checked whose link it is. Nothing is stored here: the editor puts the answer in with
 * the person's own changes and saves them together, so there is one writer.
 */

/** The most projects read: more than any plan holds live. */
const PROJECTS_READ = 10;

/**
 * How long each call may take in all: the first, which reads the advert, then for every project at once one that writes its lines and
 * one that reads them again (writeJobLines). Measured on 27 Dec 2026 they took 12, 18 and 29 seconds at most. Without the last a
 * project's lines are still checked by code, so it gets one try.
 */
export const LINES_CALLS: LinesLimits = { advert: { timeout: 40_000, maxRetries: 1 }, write: { timeout: 60_000, maxRetries: 1 }, last: { timeout: 50_000, maxRetries: 0 } };

/**
 * What a project was drafted from, as it may leave the server: no email, phone number, student number or secret, whatever was
 * done to it when it was stored. Nothing where the page is all that may be used, because a graph keeps its numbers back on the copy
 * that is live or on the one they are changing, and where the text can't be read just now.
 */
async function sourceOf(userId: string, { id, published, doc }: ExhbtRecord): Promise<string> {
  if (keepsNumbersBack(doc) || (published && keepsNumbersBack(published))) return "";
  const text = await loadDraftSource(userId, id).catch(() => null);
  return text ? tidied(tidyForSending(text, true)).trim() : "";
}

/**
 * Every live project they have, those on this job's page first and in its order. The texts are cut to what is sent of them before
 * anything reads them: the checks go through a text once for every line, and ten long ones took them fourteen seconds.
 */
export async function projectsFor(link: Pick<JobLink, "userId" | "picks">): Promise<LineProject[]> {
  const live = await pickableExhbts(link.userId);
  const on = link.picks.flatMap((p) => live.filter((e) => e.id === p.exhbtId));
  const read = [...on, ...live.filter((e) => !on.includes(e))].slice(0, PROJECTS_READ);
  const sources = await Promise.all(read.map((e) => sourceOf(link.userId, e)));
  const shares = sharesOf(sources.map((s) => s.length), MAX_LINES_MATERIAL);
  return read.map((e, i) => lineProject(e.id, e.published ?? e.doc, keepStartAndEnd(sources[i]!, shares[i]!, LEFT_OUT), on.includes(e)));
}

/** Development and the tests, with no key: an advert that says "stand-in: slow", "stand-in: fail" or "stand-in: unanswered" is answered so, as a draft's notes are (./ai/exhbt-draft.ts). */
async function asStandIn(advert: string): Promise<void> {
  if (anthropicApiKey() || process.env.NODE_ENV === "production") return;
  if (/stand-in: slow/i.test(advert)) await new Promise((done) => setTimeout(done, 2500));
  if (/stand-in: fail/i.test(advert)) throw new AIFailure("job_match", "cut_off", { inputTokens: 5000, outputTokens: 12_000 });
  if (/stand-in: unanswered/i.test(advert)) throw new AIFailure("job_match", "service", { status: 400 });
}

/**
 * What this person's failed calls are counted under: a count of their own, beside the match's. A new link asks for its lines by
 * itself, so five that fail must never be what stops the next link from being made (createJobLink).
 */
const failing = (userId: string) => ({ userId, key: `lines ${userId}` });

/** `first`: the ask a new link's page makes by itself. If another window has saved lines meanwhile, those are the answer. */
export async function linesFor(link: JobLink, first = false): Promise<LinesAnswer> {
  const { userId, company, roleTitle, listingText } = link;
  if (!listingText?.trim()) return { ok: false, reason: "no advert" };
  const store = getStore();
  const goes = () => store.countRecentEvents("job_lines_written", userId, 24);
  if ((await goes()) >= GOES_A_DAY) return { ok: false, reason: "goes" };
  if (await tooManyFailures("job_match", failing(userId))) return { ok: false, reason: "failures" };
  const projects = await projectsFor(link);
  // With nothing live there is nothing to write from, so the AI isn't asked and no go is used.
  if (projects.length === 0) return { ok: true, cards: [] };
  // Counted before the call, and looked at again with this one in it, as the log-in limits are: requests sent together all read the
  // first count before any is logged. Given back when nothing comes.
  const claim = crypto.randomUUID();
  await store.logEvent("job_lines_written", userId, { ipHash: userId, claim, projects: projects.length });
  if ((await goes()) > GOES_A_DAY) {
    await store.returnEvent("job_lines_written", userId, claim);
    return { ok: false, reason: "goes" };
  }
  let result;
  try {
    await asStandIn(listingText);
    result = await writeJobLines({ company, roleTitle, description: listingText, projects }, LINES_CALLS);
  } catch (e) {
    await store.returnEvent("job_lines_written", userId, claim);
    await recordAIFailure("job_match", failing(userId), e);
    return { ok: false, reason: "ai" };
  }
  // The database has no step of its own for these (ai_call_logs), so they are counted with the match the link was made with.
  await store
    .logAICall({ userId, step: "link_ranking", model: result.model, inputTokens: result.inputTokens, outputTokens: result.outputTokens, costUsd: result.costUsd })
    .catch((e: unknown) => console.error("job lines log failed", (e as Error).message));
  const saved = first ? (await store.getJobLink(link.id).catch(() => null))?.lines : undefined;
  return saved ? { ok: true, cards: saved, kept: true } : { ok: true, cards: result.cards };
}
