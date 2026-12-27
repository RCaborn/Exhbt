import { EXHBTS_PER_JOB_LINK } from "./entitlements";
import { INTRO_MAX_CHARS, INTRO_SAVE_WORDS } from "./jobs/limits";
import { readCards } from "./jobs/cards";
import type { JobCard } from "./jobs/lines";
import { editExtras, hasExtras, readExtras, readPhrase, type PickEdit, type PickExtras } from "./jobs/pick";
import type { JobLinkPick } from "./store";

/*
 * The rules for changing a job link's page where it sits, in the portfolio editor (decision 0031: a job
 * link is a version of the portfolio for one job). Pure, so the server action, the editor and the tests
 * read one set of rules. They are the rules of the job link's own page (app/(app)/job-links/actions.ts):
 * an exhbt is picked only while it is live on the portfolio, each one once, at most EXHBTS_PER_JOB_LINK,
 * a pick's reason is the link's own and never one a request sends, and the intro is held to INTRO_MAX_CHARS.
 */

/**
 * One pick as a save asks for it: the exhbt, and what the student may set on it (PickEdit). Its reason and its match are the
 * link's own (nextJobPicks), so none is read from the request.
 */
export type WantedPick = { exhbtId: string } & PickEdit;

export type PicksVerdict = { ok: true; picks: JobLinkPick[] } | { ok: false; error: string };

/**
 * What the save says to someone the one-page editor is not served to (lib/portfolio-kind-server.ts, the check
 * /portfolio makes to serve it): the save is the editor's own, so it turns them away before the link, or anything
 * of it, is read (who is signed in, and whether they are an admin, are read first: the check needs both). An editor
 * left open after the switch went back to "steps" shows it after "Not saved.", with no Retry, which would be turned
 * away the same (components/portfolio-editor/ui/SaveStatus.tsx): a reload gives them the step builder.
 */
export const EDITOR_NOT_SERVED = "The new editor for your exhbt isn't on for you. Reload the page.";

/** What the save says when a list of picks breaks a rule. A page drawn by the editor never sends one. */
export const PICK_ERRORS = {
  twice: "A project can be picked once.",
  tooMany: `A job link shows at most ${EXHBTS_PER_JOB_LINK} projects.`,
  notLive: "Only a live project can be picked. Publish it first.",
} as const;

/**
 * The reason a link has for an exhbt (JobLink's `reasons`), or "" when it has none: what the exhbt gets when it is
 * picked on that link, by the editor's save, the link's own page or the editor's menu. Only the link's own reasons
 * are read, so a reason never crosses from one link to another.
 */
export function keptReason(reasons: Readonly<Record<string, string>>, exhbtId: string): string {
  const reason = Object.prototype.hasOwnProperty.call(reasons, exhbtId) ? reasons[exhbtId] : undefined;
  return typeof reason === "string" ? reason : "";
}

/**
 * The reasons a link has once its picks are `picks`: `before`, with each pick's reason set, and taken away for a pick
 * that has none. A pick taken out keeps its reason here, so it comes back with it. None is ever empty. The memory
 * store keeps this as it is; the Supabase store keeps it in `ranking` (rankingOf), and both give the same reasons back.
 */
export function reasonsAfter(before: Readonly<Record<string, string>>, picks: readonly JobLinkPick[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [exhbtId, reason] of Object.entries(before)) if (typeof reason === "string" && reason !== "") out[exhbtId] = reason;
  for (const p of picks) {
    if (p.reason) out[p.exhbtId] = p.reason;
    else delete out[p.exhbtId];
  }
  return out;
}

/** The match, answer, size and view a link keeps for exhbts it no longer shows, by id (JobLink's `kept`), as `reasonsAfter` keeps reasons. */
type Kept = Readonly<Record<string, PickExtras>>;
const ownOf = (kept: Kept | undefined, id: string): PickExtras => (kept && Object.prototype.hasOwnProperty.call(kept, id) ? kept[id]! : {});

/**
 * What a link keeps for the exhbts taken out of it, once its picks are `picks`: what it kept before and what the picks
 * before had, for each that isn't picked now. A pick holds its own, so it is never here. Undefined when there is none,
 * so a link without tiles stays as it was.
 */
export function keptAfter(before: { picks: readonly JobLinkPick[]; kept?: Kept }, picks: readonly JobLinkPick[]): Record<string, PickExtras> | undefined {
  const now = new Set(picks.map((p) => p.exhbtId));
  const all: [string, PickExtras][] = [...Object.entries(before.kept ?? {}), ...before.picks.map((p): [string, PickExtras] => [p.exhbtId, readExtras(p)])];
  const out = all.filter(([id, x]) => !now.has(id) && hasExtras(x));
  return out.length ? Object.fromEntries(out) : undefined;
}

/**
 * An exhbt picked on a link again, or for the first time: with whatever that link has for it, and nothing from any other.
 * `picks` are the link's as the editor loaded them, so one taken out and put back before a reload comes back whole too.
 */
export function pickAgain(link: { reasons: Readonly<Record<string, string>>; kept?: Kept; picks?: readonly JobLinkPick[] }, exhbtId: string): JobLinkPick {
  const was = link.picks?.find((p) => p.exhbtId === exhbtId);
  return { exhbtId, reason: keptReason(link.reasons, exhbtId), ...(was ? readExtras(was) : ownOf(link.kept, exhbtId)) };
}

/** A pick as a store keeps it: nothing on it that this code can't read. */
export const cleanPick = (p: JobLinkPick): JobLinkPick => ({ exhbtId: p.exhbtId, reason: p.reason, ...readExtras(p) });

/**
 * The last entry of a `ranking`: the order the projects were matched in, on a link whose page is one of tiles (decision
 * 0049), what no project shows, and the lines for the job (0067). It has no id, so code that reads the picks passes over it.
 */
type Last = { matched?: string[]; missing?: string; lines?: JobCard[] };
/** The most ids `matched` keeps, and the longest of them: more than any link is made with. */
const readMatched = (v: unknown): string[] | undefined => (Array.isArray(v) ? v.filter((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 64).slice(0, EXHBTS_PER_JOB_LINK) : undefined);

/**
 * A link's `ranking` as the Supabase store writes it (curated_links.ranking, jsonb): the picks in order, each with its
 * reason and its extras, then what the link keeps for each exhbt that is not picked, then `matched`, `missing` and `lines` when there is any.
 * `exhbt_ids` holds the picks alone, in the same order, so the database's own limit on them still holds, and a reader
 * that looks up only the picks' reasons (the code before the reasons were kept) still finds each one.
 */
export function rankingOf(picks: readonly JobLinkPick[], reasons: Readonly<Record<string, string>>, { kept, missing, matched, lines }: { kept?: Kept; missing?: string; matched?: string[]; lines?: JobCard[] } = {}): (JobLinkPick | Last)[] {
  const picked = new Set(picks.map((p) => p.exhbtId));
  const out = new Set([...Object.keys(reasons).filter((id) => keptReason(reasons, id) !== ""), ...Object.keys(kept ?? {})]);
  const gone = readPhrase(missing);
  const order = readMatched(matched);
  const cards = readCards(lines);
  return [
    ...picks.map(cleanPick),
    ...[...out].filter((id) => !picked.has(id)).map((id) => ({ exhbtId: id, reason: keptReason(reasons, id), ...readExtras(ownOf(kept, id)) })),
    ...(gone || order || cards ? [{ ...(order ? { matched: order } : {}), ...(gone ? { missing: gone } : {}), ...(cards ? { lines: cards } : {}) }] : []),
  ];
}

/** A stored `ranking` read back against the picks the row holds: each pick whole, what is kept for the others, the order they were matched in, what is missing, and the lines for the job. Reads a row of any age. */
export function linkOfRanking(ids: readonly string[], ranking: unknown): { picks: JobLinkPick[]; kept?: Record<string, PickExtras>; matched?: string[]; missing?: string; lines?: JobCard[] } {
  const all = Array.isArray(ranking) ? ranking.filter((e): e is Record<string, unknown> => typeof e === "object" && e !== null) : [];
  const byId = new Map(all.flatMap((e) => (typeof e.exhbtId === "string" ? [[e.exhbtId, e] as const] : [])));
  const picks = ids.map((exhbtId): JobLinkPick => {
    const reason = byId.get(exhbtId)?.reason;
    return { exhbtId, reason: typeof reason === "string" ? reason : "", ...readExtras(byId.get(exhbtId)) };
  });
  const kept = keptAfter({ picks: [], kept: Object.fromEntries([...byId].map(([id, e]) => [id, readExtras(e)])) }, picks);
  const last = all.filter((e) => !("exhbtId" in e));
  const missing = readPhrase(last.find((e) => "missing" in e)?.missing);
  const matched = readMatched(last.find((e) => "matched" in e)?.matched);
  const lines = readCards(last.find((e) => "lines" in e)?.lines);
  return { picks, ...(kept ? { kept } : {}), ...(matched ? { matched } : {}), ...(missing ? { missing } : {}), ...(lines ? { lines } : {}) };
}

/** The reasons a stored `ranking` holds, by exhbt: each entry whose id and reason are strings and whose reason is not empty. Anything else is passed over. */
export function reasonsOfRanking(ranking: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!Array.isArray(ranking)) return out;
  for (const e of ranking) {
    if (e && typeof e === "object" && typeof e.exhbtId === "string" && typeof e.reason === "string" && e.reason !== "") out[e.exhbtId] = e.reason;
  }
  return out;
}

/**
 * The picks a save may store, in the order asked. A pick's reason is never read from the request: one already on the
 * link keeps the reason stored with it; one not on it must be live (`live`: the exhbts the portfolio shows, as
 * pickableExhbts gives them) and gets the reason the link has for it (`reasons`: a pick taken out and put back, by
 * Undo or from the menu), else none. A pick that is no longer live may stay where it is, as on the link's own page
 * (the public page leaves it out). Its match, answer, size and view come with it the same way (`kept`, for one that was
 * taken out), changed only as the save asks: an answer, a size or a view set or taken away, never a match written.
 */
export function nextJobPicks(
  stored: readonly JobLinkPick[],
  reasons: Readonly<Record<string, string>>,
  wanted: readonly WantedPick[],
  live: ReadonlySet<string>,
  kept?: Kept,
): PicksVerdict {
  const had = new Map(stored.map((p) => [p.exhbtId, p]));
  const seen = new Set<string>();
  const picks: JobLinkPick[] = [];
  for (const w of wanted) {
    const id = String(w.exhbtId ?? "");
    if (seen.has(id)) return { ok: false, error: PICK_ERRORS.twice };
    seen.add(id);
    const pick = had.get(id) ?? (live.has(id) ? pickAgain({ reasons, kept }, id) : null);
    if (!pick) return { ok: false, error: PICK_ERRORS.notLive };
    picks.push({ exhbtId: id, reason: pick.reason, ...editExtras(readExtras(pick), w) });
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
  return cleanJobIntro(raw).length > INTRO_MAX_CHARS ? `Keep the intro to about ${INTRO_SAVE_WORDS} words.` : null;
}
