import { hangFor, readHang, type Hang, type TileSize } from "./tiles/hang";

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
  /** If they weren't, the size the refresh gave each. While the page's own are still these, nobody has pulled one since. */
  hung?: Record<string, TileSize>;
  /**
   * The project that had the star, and the ones it was brought past to be first on the page, in their order, drafts among
   * them. By their ids and not their places, so it finds its way back whatever has been deleted, published or taken down.
   */
  star?: { id: string; past: string[] };
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const fits = (v: unknown, shape: RegExp): v is string => typeof v === "string" && shape.test(v);

/** Whether it is a day there is, written "2026-12-24". */
function isDay(v: unknown): v is string {
  if (!fits(v, /^\d{4}-\d{2}-\d{2}$/)) return false;
  const at = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === v;
}
const isId = (v: unknown): v is string => fits(v, /^\S{1,64}$/);
/** The most projects a note names: every one a plan allows, with room to spare. */
const MOST = 40;
const readHung = (v: unknown) => (isObject(v) ? readHang({ size: v })?.size : undefined);
function readStar(v: unknown): UsedNote["star"] {
  if (!isObject(v)) return undefined;
  const { id, past } = v;
  return isId(id) && Array.isArray(past) && past.length <= MOST && past.every(isId) ? { id, past } : undefined;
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
export function withRefresh<L extends object>(layout: L, note: RefreshNote | undefined): L {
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
  /** That look is a new one, as a refresh puts on. */
  refreshed: boolean;
  /** This save stores another look in its place. */
  leaves: boolean;
  /** Whether a stored look can have been drawn as this one, on the plan they have or on another. */
  drawnAs: (stored: string | null, look: string) => boolean;
  /** Whether it is a look they could choose today. */
  theirs: (look: string) => boolean;
  /** Their own projects. */
  ids: Iterable<string>;
};

/**
 * The note a save stores. One that sends none keeps the stored one, as the aim and the hang do: the window hasn't changed
 * it, or knows of none (a tab opened before there was one, or with the switch off). `null` takes it away, as Undo does.
 *
 * The look to go back to is the server's to say, never the window's. A window knows a look only as it was drawn when the
 * page was opened, and the plan or the look may have changed since. So `from` is put right here, and going back restores
 * what was stored: a look their plan no longer has, or none chosen at all.
 */
export function nextRefresh(sent: RefreshNote | null | undefined, saving: Saving): RefreshNote | undefined {
  const { stored, ids } = saving;
  if (sent === undefined) return stored;
  if (sent === null) return undefined;
  if (sent.said === "later") return sent;
  const from = wayBack(sent, saving);
  if (from === null) return stored;
  const own = new Set(ids);
  const { hang, star, ...rest } = sent;
  const past = star?.past.filter((id) => own.has(id)).slice(-MOST);
  return { ...rest, from, ...(hang ? { hang: hangFor(hang, own) } : {}), ...(star && past && own.has(star.id) ? { star: { id: star.id, past } } : {}) };
}

/** The look a refresh leads back to, as it is stored ("" for none chosen), or null when nothing here can say. */
function wayBack({ on, from, to }: UsedNote, { stored, look, refreshed, leaves, drawnAs, theirs }: Saving): string | null {
  const used = stored?.said === "used" ? stored : null;
  // The note the page has already, brought along by a save of something else.
  if (used && used.on === on && used.to === to && drawnAs(used.from, from)) return used.from;
  // What is stored now is what was there, unless that is a refresh's own look with another put on top. Then it leads where it did.
  if (leaves) return used && refreshed && !drawnAs(look, from) ? used.from : (look ?? "");
  if (used) return used.from;
  // The look was stored and its note never was. The window is taken at its word only for a look they could choose for themselves.
  return theirs(from) ? from : null;
}
