import type { PortfolioLayout } from "./portfolio-layout";
import { hangFor, readHang, type Hang } from "./tiles/hang";

/**
 * The note a page keeps of its owner's last answer to a refresh (decision 0055): put away, or used. Stored as `refresh`
 * in `profiles.portfolio_layout`, beside the rest of the arrangement (lib/portfolio-layout.ts). Only its owner's editor
 * is given it: no visitor's page and no job link's page. Pure, so the stores, the save, the editor and the tests read one
 * definition. What a refresh does to a page is lib/updates.ts.
 *
 *   { "on": "2026-12-24", "said": "later" }
 *   { "on": "2026-12-24", "said": "used", "from": "classic", "to": "plate" }
 *
 * It is read and kept whether the switch is on or off, so turning that off costs nobody their way back.
 */
export type RefreshNote = { on: string; said: "later" } | UsedNote;
export type UsedNote = {
  /** The day they pressed Use, by their own calendar. */
  on: string;
  said: "used";
  /** The look the page was in, as it was stored: "" when they had never chosen one. */
  from: string;
  /** The look the refresh put it in. */
  to: string;
  /** How their projects were hung, if they were. A refresh leaves that as it is. */
  hang?: Hang;
  /** If they weren't, the sizes the refresh gave them: a digit each, in the order of the projects' ids. While the page's own are still these, nobody has pulled one since. */
  hung?: string;
  /** The project that had the star, and its place on the page. Hanging the projects takes the star off and puts that one first. */
  star?: { id: string; at: number };
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const fits = (v: unknown, shape: RegExp): v is string => typeof v === "string" && shape.test(v);

/** Whether it is a day there is, written "2026-12-24". */
function isDay(v: unknown): v is string {
  if (!fits(v, /^\d{4}-\d{2}-\d{2}$/)) return false;
  const at = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === v;
}
const readHung = (v: unknown) => (fits(v, /^[1-4]{0,40}$/) ? v : undefined);
function readStar(v: unknown): UsedNote["star"] {
  if (!isObject(v)) return undefined;
  const { id, at } = v;
  return fits(id, /^\S{1,64}$/) && typeof at === "number" && Number.isInteger(at) && at >= 0 && at <= 40 ? { id, at } : undefined;
}

/**
 * Whatever is stored or sent, as a note, or undefined when any part of it is damaged: half a way back is none. It never
 * throws. A look is read by its shape alone, because one that has been taken off the list since is no damage. It is drawn
 * as every stored look is (themeFor, lib/every-theme.ts).
 */
export function readRefresh(raw: unknown): RefreshNote | undefined {
  if (!isObject(raw)) return undefined;
  const { on, said, from, to } = raw;
  if (!isDay(on)) return undefined;
  if (said === "later") return { on, said };
  if (said !== "used" || !fits(from, /^[a-z0-9-]{0,40}$/) || !fits(to, /^[a-z0-9-]{1,40}$/)) return undefined;
  const hang = readHang(raw.hang);
  const hung = readHung(raw.hung);
  const star = readStar(raw.star);
  if ((raw.hang !== undefined && !hang) || (raw.hung !== undefined && hung === undefined) || (raw.star !== undefined && !star)) return undefined;
  return { on, said, from, to, ...(hang ? { hang } : {}), ...(hung !== undefined ? { hung } : {}), ...(star ? { star } : {}) };
}

/**
 * How long the arrangement may be with a note on it, in bytes of JSON. The database holds 16 KB of it, by its own count,
 * which comes to a third more than the JSON at most (e2e/refresh-rules.spec.ts measures it).
 */
const ROOM = 12_000;

/** The layout to store with this note; undefined stores none. A page too full to take one goes without, so a note never costs anyone a word. */
export function withRefresh(layout: PortfolioLayout, note: RefreshNote | undefined): PortfolioLayout {
  if (!note) return layout;
  const both = { ...layout, refresh: note };
  return new TextEncoder().encode(JSON.stringify(both)).length > ROOM ? layout : both;
}

/** What a save knows as it stores a note. */
export type Saving = {
  /** The note that is stored now. */
  stored: RefreshNote | undefined;
  /** The look that is stored now, or null when they have never chosen one. */
  look: string | null;
  /** The look the page is in once this is saved. */
  next: string;
  /** The look a stored one is drawn as, on the plan they have. */
  drawn: (look: string | null) => string;
  /** Their own projects. */
  ids: Iterable<string>;
};

/**
 * The note a save stores. One that sends none (a tab opened before there was one, or with the switch off) keeps the
 * stored one, as the aim and the hang do. `null` takes it away, which is what Undo does.
 *
 * The editor knows a look only as it is drawn, so `from` is put right here. Then going back restores what was stored: a
 * look their plan no longer has, or none chosen at all.
 */
export function nextRefresh(sent: RefreshNote | null | undefined, { stored, look, next, drawn, ids }: Saving): RefreshNote | undefined {
  if (sent === undefined) return stored;
  if (sent === null) return undefined;
  if (sent.said === "later") return sent;
  const own = new Set(ids);
  const { hang, star, ...rest } = sent;
  const note: UsedNote = { ...rest, ...(hang ? { hang: hangFor(hang, own) } : {}), ...(star && own.has(star.id) ? { star } : {}) };
  // This save takes the page out of that look, so what is stored now is what was there.
  if (drawn(look) === note.from && next !== note.from) return { ...note, from: look ?? "" };
  if (stored?.said === "used" && drawn(stored.from) === note.from) return { ...note, from: stored.from };
  // The page is still in that look, so the new one was refused (saveState) and nothing was refreshed.
  return next === note.from ? stored : note;
}
