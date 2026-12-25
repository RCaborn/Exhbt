import { isLive } from "./live-page";
import type { CustomiseState } from "./portfolio-customise";
import { themeAmong, type PortfolioTheme } from "./portfolio-themes";
import type { RefreshNote, UsedNote } from "./refresh-note";
import { isNewAccount, THEMES_FROM } from "./themes-switch";
import type { Hang } from "./tiles/hang";

/**
 * "Refresh your page" (decision 0055): the updates there have been, who is offered one, and what Use, Undo, "Go back to
 * it" and "Not now" each make of the page. Plain data in and plain data out, so the server, the editor, its loading view
 * and the tests run the same rules (e2e/refresh-rules.spec.ts).
 *
 * Nothing here saves. The editor puts what it is given through its own `change`, so the look, the tiles, the star and the
 * note (lib/refresh-note.ts) are one change of the page, saved together and undone together.
 */

/** What an update can bring to a page. Graphs and stories join in a later release: nothing offers them yet (`gives`). */
export type Part = "looks" | "tiles" | "graphs" | "story";
export type Update = {
  /** Its own name, kept in the cookie for "Not now" (components/portfolio-editor/bar/strip-cookie.ts). */
  id: string;
  /** The day it came out for everyone, from midnight, UTC. An account made on or after it has it already. */
  from: string;
  parts: readonly Part[];
};
/** Every update, the newest first. One a release, however many parts it has. */
export const UPDATES: readonly [Update, ...Update[]] = [{ id: "looks", from: THEMES_FROM, parts: ["looks", "tiles"] }];

/** Whether a look is one of the earlier ones. Every other look a page can be in is new (lib/every-theme.ts). */
const isEarlier = (look: string): boolean => themeAmong([], look) !== undefined;

/** Whether a part has something for this page. Tile sizes come with a new look, so they are never offered by themselves. */
const gives = (part: Part, page: { earlier: boolean; looks: number }): boolean => part === "looks" && page.earlier && page.looks > 0;

/* ---------- Who is offered it ---------- */

/** What the server knows as it reads the page (app/(app)/portfolio/load.ts). */
export type OfferFacts = {
  /** The page is in an earlier look. */
  earlier: boolean;
  /** How many of the new looks they can have: offered to them, and in their plan (`looksFor`). */
  looks: number;
  /** How many projects are on the page. */
  projects: number;
  /** When the account was made. Null for one older than every update. */
  made: string | null;
  /** The day of their last answer (the note's `on`), or null when they have never given one. */
  answered: string | null;
};

/** The update to offer: the newest that has something this page hasn't got, is newer than the account and hasn't been answered. Null when there is none. */
export function updateFor(p: OfferFacts, updates: readonly Update[] = UPDATES): Update | null {
  if (p.projects === 0) return null;
  return updates.find((u) => !isNewAccount(p.made, u.from) && !(p.answered && p.answered >= u.from) && u.parts.some((part) => gives(part, p))) ?? null;
}

/** What the offer gives way to, besides the first steps, the note about the new names and the visitor's view, which take its place in bar/FirstRun.tsx: one thing at a time under the bar. */
export type Around = {
  /** "Your last changes were not saved" is showing. */
  unsaved?: boolean;
  /** They are trying a look on. */
  trying?: boolean;
  /** They are on the page of a job link. */
  job?: boolean;
  /** They have pressed Use or "Not now" since the page was opened, so Undo doesn't bring the offer back. */
  answered?: boolean;
};

/** The offer to draw now, of the one the server made (`PortfolioData.refresh`), or null. The loading view and the editor both ask, so they agree. */
export function offerNow(offer: Update | null | undefined, page: CustomiseState, around: Around = {}): Update | null {
  if (!offer || Object.values(around).some(Boolean)) return null;
  // Since the page was read they may have picked a new look by hand, or answered.
  if (page.refresh && page.refresh.on >= offer.from) return null;
  return offer.parts.some((part) => gives(part, { earlier: isEarlier(page.themeId), looks: 1 })) ? offer : null;
}

/** The new looks they can put on: of the ones this page was sent, those their plan has. */
export const looksFor = (given: readonly PortfolioTheme[], locks: Readonly<Record<string, unknown>>): PortfolioTheme[] => given.filter((t) => t.set === "new" && !locks[t.look]);

/** The order a refresh shows them in: the first three are nothing like each other. */
const FRONT = ["plate", "night2", "gallery", "field", "drawing", "exhbt2", "ledger2", "logbook"];
/** These looks, the one to show first at the front: on the offer, in the Look menu and as the view opens. */
export const frontFirst = (looks: readonly PortfolioTheme[]): PortfolioTheme[] => {
  const place = (t: PortfolioTheme) => (FRONT.includes(t.id) ? FRONT.indexOf(t.id) : FRONT.length);
  return [...looks].sort((a, b) => place(a) - place(b));
};

/* ---------- What each answer makes of the page ---------- */

type Page = { arrangement: CustomiseState };
const arranged = <S extends Page>(s: S, now: Partial<CustomiseState>): S => ({ ...s, arrangement: { ...s.arrangement, ...now } });

/** Today by the reader's own calendar, "2026-12-24". While that calendar is still behind the newest update's day it is that day, or their answer wouldn't count. */
export function today(now = new Date()): string {
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  return day < UPDATES[0].from ? UPDATES[0].from : day;
}

/** A hang's sizes as the note keeps them: a digit each, in the order of the projects' ids. */
const sizesIn = (hang: Hang): string => Object.keys(hang.size).sort().map((id) => hang.size[id]).join("");

/** What hanging the projects changed, for the note, when they weren't hung before: the sizes they were given and the star it took off. */
function hungBy(was: CustomiseState, now: CustomiseState): Pick<UsedNote, "hung" | "star"> {
  if (was.hang || !now.hang) return {};
  const id = now.featured ? null : was.featured;
  // One made since the page was opened isn't in its order yet: it is drawn last.
  const before = id && was.order.includes(id) ? was.order.slice(0, was.order.indexOf(id)) : was.order;
  return { hung: sizesIn(now.hang), ...(id ? { star: { id, past: before.map((k) => (was.hidden.includes(k) ? 0 : 1)).join("") } } : {}) };
}

/**
 * The page once they press Use. `worn` is the page in the look they chose, its projects hung if they weren't
 * (`wear`, components/portfolio-editor/tiles/first.ts). This writes the way back on it.
 *
 * A second look used on top of a refresh keeps the first one's way back, so "Go back to it" is still the page from
 * before any of it.
 */
export function afterUse<S extends Page>(was: S, worn: S, on: string): S {
  const a = was.arrangement;
  const to = worn.arrangement.themeId;
  if (to === a.themeId) return was;
  const first = a.refresh?.said === "used" && !isEarlier(a.themeId) && a.refresh.on >= UPDATES[0].from && a.refresh.from !== to ? a.refresh : null;
  const note: UsedNote = first ? { ...first, to } : { on, said: "used", from: a.themeId, to, ...(a.hang ? { hang: a.hang } : {}) };
  return arranged(worn, { refresh: { ...note, ...hungBy(a, worn.arrangement) } });
}

/**
 * The page with its star back, and that project back in its place. The places it was brought past are closed up again,
 * whatever has been hidden since. A star they have given another project since stays, and so does an order of their own.
 */
export function starBack(a: CustomiseState, { id, past }: NonNullable<UsedNote["star"]>): Partial<CustomiseState> {
  if (a.featured || !a.order.includes(id)) return {};
  const star = a.hidden.includes(id) ? {} : { featured: id };
  // The places the refresh moved something in: the ones on the page then, up to its own.
  const places = [...past, "1"].flatMap((on, i) => (on === "1" && i < a.order.length ? [i] : []));
  // They have put another project first since: that order is theirs.
  if (a.order[places[0]!] !== id) return star;
  const order = [...a.order];
  places.forEach((at, i) => (order[at] = i + 1 < places.length ? a.order[places[i + 1]!]! : id));
  return { ...star, order };
}

/** What takes a page back to `look`. The tiles come down only while they are the ones the refresh hung: sizes pulled by hand since are kept. */
function back(a: CustomiseState, look: string, note: UsedNote | null): Partial<CustomiseState> {
  const asHung = a.hang && note?.hung !== undefined && sizesIn(a.hang) === note.hung && Object.keys(a.hang.shows).length === 0;
  return { themeId: look, ...(asHung ? { hang: note.hang ?? null } : {}), ...(note?.star ? starBack(a, note.star) : {}) };
}

/** The page once they press Undo on the message: as it was before that Use, note and all, with every word typed since still there. */
export function afterUndo<S extends Page>(now: S, was: S): S {
  const { refresh } = now.arrangement;
  const { themeId, hang } = was.arrangement;
  // A page that was hung already had nothing hung by this Use, whatever the note says of the first one.
  return arranged(now, { ...back(now.arrangement, themeId, refresh?.said === "used" && !hang ? refresh : null), refresh: was.arrangement.refresh ?? null });
}

/** The page once they press "Go back to it" in the Look menu, on any later day. It counts as their answer to that update, so it isn't offered again. */
export function goBack<S extends Page>(s: S): S {
  const { refresh } = s.arrangement;
  return refresh?.said === "used" ? arranged(s, { ...back(s.arrangement, refresh.from, refresh), refresh: { on: refresh.on, said: "later" } }) : s;
}

/** The day "Your page before …" names in the Look menu, or null when it isn't there: nothing was refreshed, or they are back in an earlier look. */
export const dayBefore = ({ refresh, themeId }: CustomiseState): string | null => (refresh?.said === "used" && !isEarlier(themeId) ? refresh.on : null);

/**
 * The note once they press "Not now", with what is stored of their page now. A page in a new look keeps its way back,
 * which is safe while nothing is offered to one. Once graphs or stories join (`gives`), it will be offered an update too,
 * and its note will need room for a second answer.
 */
export const afterLater = ({ note, look }: Answered, on: string): RefreshNote => (note?.said === "used" && look !== null && !isEarlier(look) ? note : { on, said: "later" });
/** What an answer by itself is given of the page as it is stored (`answerRefresh`, lib/store.ts). */
export type Answered = { note: RefreshNote | undefined; look: string | null };

/* ---------- What is true for this person ---------- */

/** Who sees the page change, which is what the words may say (components/portfolio-editor/refresh/words.ts). Without `live` nothing says "live", "visitors" or "your link". */
export type Reach = { live: boolean; jobs: boolean };
/** `jobLinks`: the plan has job links. `on`: how many of theirs are on. */
export const reachOf = (p: Parameters<typeof isLive>[0] & { jobLinks: boolean; on: number }): Reach => ({ live: isLive(p), jobs: p.jobLinks && Boolean(p.username) && p.published.length > 0 && p.on > 0 });

/** A note's day as people write it: "24 December", and the year once it isn't this one. */
export const dayInWords = (on: string, now = new Date()): string =>
  new Date(`${on}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC", ...(on.startsWith(`${now.getFullYear()}-`) ? {} : { year: "numeric" }) });
