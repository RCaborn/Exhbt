import { isTileShows, isTileSize, type TileShows, type TileSize } from "../tiles/hang";
import { pairsNow, PHRASE_CHARS, PHRASE_WORDS, printed, type Shown } from "./phrase";

/**
 * What a job link stores with a pick besides its reason (decision 0049), in `curated_links.ranking`. All optional:
 * a link made before tiles has none, and its page is drawn as it was. Pure, so both stores and the editor share it.
 */
export type PickExtras = {
  /** The advert's phrase this project shows, a slice of the stored advert, and the project's own step that shows it (lib/jobs/phrase.ts). Written when the link is matched, never by a save. */
  asks?: string;
  by?: string;
  /** The student's answer to that match. Missing until they give one. */
  yes?: boolean;
  /** The size they gave its tile, and what it shows. Missing means its place in the order decides. */
  size?: TileSize;
  shows?: TileShows;
};

/** The longest step a match keeps, in characters: more than any a published project can hold. */
const STEP_CHARS = 200;
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
/** A phrase as it may be stored, or undefined. One that is too long is left out whole, never cut. */
export const readPhrase = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" && v.length <= PHRASE_CHARS && words(v) <= PHRASE_WORDS ? v : undefined);

/** A pick's extras from whatever is stored. A value of another kind, or one a later release wrote, is left out on its own. */
export function readExtras(raw: unknown): PickExtras {
  if (typeof raw !== "object" || raw === null) return {};
  const r = raw as Record<string, unknown>;
  const asks = readPhrase(r.asks);
  return {
    ...(asks === undefined ? {} : { asks }),
    ...(asks !== undefined && typeof r.by === "string" && r.by.trim() !== "" && r.by.length <= STEP_CHARS ? { by: r.by } : {}),
    ...(typeof r.yes === "boolean" ? { yes: r.yes } : {}),
    ...(isTileSize(r.size) ? { size: r.size } : {}),
    ...(isTileShows(r.shows) ? { shows: r.shows } : {}),
  };
}
export const hasExtras = (x: PickExtras): boolean => Object.keys(x).length > 0;

/** What a save may change of a pick: a value sets it, null takes it away, and nothing at all leaves what is stored. */
export type PickEdit = { yes?: boolean | null; size?: TileSize | null; shows?: TileShows | null };

/** A pick's extras after a save. It can answer a match, never write one, so `asks` and `by` are the stored ones whatever is sent. A value this code doesn't know changes nothing. */
export function editExtras(stored: PickExtras, edit: PickEdit): PickExtras {
  const next = { ...stored };
  const sent = readExtras(edit);
  if (edit.yes === null) delete next.yes;
  else if (sent.yes !== undefined && stored.asks !== undefined) next.yes = sent.yes;
  if (edit.size === null) delete next.size;
  else if (sent.size !== undefined) next.size = sent.size;
  if (edit.shows === null) delete next.shows;
  else if (sent.shows !== undefined) next.shows = sent.shows;
  return next;
}

/** What a visitor's page may know of a pick: its tile's size and view, and the match it prints. */
export type PublicPick = { size?: TileSize; shows?: TileShows; match?: { asks: string; by: string | null } };
/**
 * The picks on the page, in its order, as a visitor is sent them: only a match that is printed (`printed`), and no word of
 * one the student cleared or hasn't answered past the first two. `projects` is each one's steps and skills as they stand now.
 */
export function publicPicks(picks: readonly ({ exhbtId: string } & PickExtras)[], projects: Readonly<Record<string, Shown | undefined>>): Record<string, PublicPick> {
  const yes = Object.fromEntries(picks.map((p) => [p.exhbtId, p.yes]));
  const shown = new Map(printed(pairsNow(picks, projects), yes).map((m) => [m.id, { asks: m.asks, by: m.by }]));
  return Object.fromEntries(
    picks.map((p) => {
      const match = shown.get(p.exhbtId);
      return [p.exhbtId, { ...(p.size ? { size: p.size } : {}), ...(p.shows ? { shows: p.shows } : {}), ...(match ? { match } : {}) }];
    }),
  );
}

/** One of the student's matches, for them to check: `on` is whether the page prints it now. */
export type OwnMatch = { id: string; asks: string; by: string | null; on: boolean };
/** Every match the page could print, in its order. The student alone is shown them (components/portfolio-editor/jobs/MatchList.tsx). */
export function ownMatches(picks: readonly ({ exhbtId: string } & PickExtras)[], projects: Readonly<Record<string, Shown | undefined>>): OwnMatch[] {
  const all = pairsNow(picks, projects);
  const on = new Set(printed(all, Object.fromEntries(picks.map((p) => [p.exhbtId, p.yes]))).map((m) => m.id));
  return all.flatMap(({ id, asks, by }) => (asks === null ? [] : [{ id, asks, by, on: on.has(id) }]));
}
