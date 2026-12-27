import { PERSONS_PAGE } from "../page-counts";
import { cameBefore, ledTo, pagesOf, sinceItBegan, type Flow, type PageCount, type PageSum } from "../page-flow";
import { clearlyMost, wilson } from "./luck";
import { nameOf, quoted } from "./names";
import { many, n, share } from "./say";
import { startedIn } from "./way";

/**
 * WHERE THEY GO AND WHERE THEY LEAVE (decision 0061): the pages by views, the share that left from each, and for one page
 * what came before it and what came after.
 */

/** Fewer views than this say nothing of a page: one person more would move its share by three points or more. */
export const ENOUGH = 30;

/**
 * Pages that people are meant to leave from, or that look like leaving and aren't. They are in the list with their numbers,
 * and are never named as the page people leave most from. `why` is said beside the page.
 */
export const LEAVING_IS_FINE: Readonly<Record<string, string>> = {
  "/build/account": "They go to their email or to Google here, and come back to a new page.",
  "/build/build": "This is the end of the start.",
  "/build/done": "This is the end of the start.",
  "/check-email": "They go to their email from here.",
  "/unsubscribed": "They came from an email and are done.",
  portfolio: "People come to read one student’s work.",
  "/:other": "An address of ours with no page behind it.",
};

/**
 * The start's page comes up and its first question with it, so on the list they are one: "The start". What went from one to
 * the other is left out, and the rest is said of the page.
 */
export function foldStart({ views, presses }: Flow): Flow {
  const as = (page: string) => (page === "/build/name" ? "/build" : page);
  return {
    presses: presses.map((p) => ({ ...p, from: as(p.from), to: as(p.to) })),
    views: views.map((v) => ({ ...v, path: as(v.path), from: v.from && as(v.from) })).filter((v) => v.path !== "/build" || v.from !== "/build"),
  };
}

export type PageRow = PageSum & { name: string; share: string; most: boolean; /** Why it is never named, in a few words. */ aside?: string; why?: string };

/** The page where the largest share left, of those with enough views, when luck alone couldn't have put it first. */
export const leaveMost = (pages: readonly PageSum[]): PageSum | null => clearlyMost(pages.filter((p) => p.views >= ENOUGH && !LEAVING_IS_FINE[p.page]).map((p) => ({ ...p, ...wilson(p.left, p.views) })));

/** The dots count somebody who went off to another page and never came back as stopping at a step. Here they went on, so the two numbers differ, and this says why. */
function stepWhy(stopped: number, left: number): string | undefined {
  const more = stopped - left;
  return more > 0 ? `${many(more, "more visit", "more visits")} went to another page and didn’t come back to the start, so the dots above say ${n(stopped)}.` : undefined;
}

export function pageRows(all: Flow): PageRow[] {
  const flow = foldStart(all);
  const pages = pagesOf(flow);
  const most = leaveMost(pages)?.page;
  // Who stopped at the email is worked out from who came back (./way.ts), so its two numbers differ for another reason.
  const stops = new Map(startedIn(all).steps.filter((s) => s.step !== "account").map((s) => [s.step === "name" ? "/build" : `/build/${s.step}`, s.stopped]));
  return pages.map((p) => {
    const fine = LEAVING_IS_FINE[p.page];
    const aside = fine ? "as you’d expect" : p.views < ENOUGH ? "too few views to say" : undefined;
    const why = fine ?? stepWhy(stops.get(p.page) ?? 0, p.left);
    return { ...p, name: nameOf(p.page), share: share(p.left, p.views), most: p.page === most, ...(aside && { aside }), ...(why && { why }) };
  });
}

export function leavingTitle(rows: readonly PageRow[]): string {
  const most = rows.find((r) => r.most);
  return most ? `People leave most from ${quoted(most.page)}` : "Where they go, and where they leave";
}

/** One side of a page's picture: a name, how many, and whether it is the side's dark band. */
export type Band = { id: string; name: string; n: number; left?: true };
export type Around = { page: string; views: number; left: number; again: number; before: Band[]; after: Band[] };

/** The most pages a side names. The rest are one band, so its numbers still add up. */
const NAMED = 5;
function bands(pages: readonly PageCount[]): Band[] {
  const named = pages.length > NAMED + 1 ? pages.slice(0, NAMED) : pages;
  const rest = pages.slice(named.length);
  return [...named.map((p) => ({ id: p.page, name: nameOf(p.page), n: p.n })), ...(rest.length ? [{ id: "rest", name: `${rest.length} other pages`, n: rest.reduce((sum, p) => sum + p.n, 0) }] : [])];
}

/** What came before a page and what came after it. `known` is the page's own sum, where the caller has it. */
export function aroundPage(all: Flow, page: string, known?: PageSum): Around {
  const flow = foldStart(sinceItBegan(all));
  const sum = known ?? pagesOf(flow).find((p) => p.page === page) ?? { page, views: 0, left: 0 };
  const { before, outside, unknown, again } = cameBefore(flow, page);
  const from: Band[] = [...(outside ? [{ id: "outside", name: "From outside", n: outside }] : []), ...bands(before), ...(unknown ? [{ id: "?", name: "Ours, not known which", n: unknown }] : [])];
  const to = bands(ledTo(flow, page).next);
  return { page, views: sum.views, left: sum.left, again, before: from, after: [...(sum.left ? [{ id: "left", name: "Left Exhbt", n: sum.left, left: true as const }] : []), ...to] };
}

/** What is in neither side: moves from the page to itself. Every student's page is one page here, and so is every project, so one can lead to another. */
export function againSaid({ page, again }: Pick<Around, "page" | "again">): string {
  if (!again) return "";
  if (page === PERSONS_PAGE || page.includes(":")) return `${many(again, "view", "views")} came from another page like it, or ${again === 1 ? "was" : "were"} the same page loaded again.`;
  return `${many(again, "view was", "views were")} the same page loaded again.`;
}

/** The sentence over a page's picture. */
export function aroundTitle({ page, views, left, after }: Around): string {
  const next = after.find((b) => !b.left && b.id !== "rest");
  const all = left === views && views > 1;
  const start = `${quoted(page)}: ${all ? `all ${n(views)}` : `${n(left)} of ${n(views)}`} left`;
  return next ? `${start}, ${n(next.n)} went on to ${quoted(next.id)}` : start;
}

/* ---------------- The picture ---------------- */

/** Sixteen of these are 1rem, so the picture grows with the reader's text. */
const TALL = 210;
const GAP = 17;
/** Two lines of small words. */
const ROOM = 36;
export type Ribbon = Band & { /** Where its words stand. */ mid: number; d: string };
export type Drawn = { height: number; bar: { y: number; h: number }; before: Ribbon[]; after: Ribbon[] };

const f1 = (v: number) => +v.toFixed(1);
/** Both sides' ribbons, in a box 100 wide that stretches to whatever room there is. */
export function ribbons({ before, after }: Pick<Around, "before" | "after">): Drawn {
  const total = (side: readonly Band[]) => side.reduce((sum, b) => sum + b.n, 0);
  // Two tabs opened from one page lead to more than it had, so the bar is as tall as its taller side.
  const k = TALL / Math.max(1, total(before), total(after));
  const thick = (b: Band) => Math.max(1.5, b.n * k);
  const step = (b: Band) => Math.max(thick(b) + GAP, ROOM);
  const tall = (side: readonly Band[]) => side.reduce((sum, b) => sum + step(b), 0);
  const bar = Math.max(...[before, after].map((side) => side.reduce((sum, b) => sum + thick(b), 0)), 1.5);
  const height = Math.max(tall(before), tall(after), bar);
  const y0 = (height - bar) / 2;
  const draw = (side: readonly Band[], right: boolean): Ribbon[] => {
    let y = (height - tall(side)) / 2,
      at = y0;
    const [far, near] = right ? [100, 0] : [0, 100];
    return side.map((b) => {
      const t = thick(b),
        top = y + (step(b) - t) / 2,
        d = `M${near} ${f1(at)}C50 ${f1(at)} 50 ${f1(top)} ${far} ${f1(top)}V${f1(top + t)}C50 ${f1(top + t)} 50 ${f1(at + t)} ${near} ${f1(at + t)}Z`;
      y += step(b);
      at += t;
      return { ...b, mid: f1(top + t / 2), d };
    });
  };
  return { height: f1(height), bar: { y: f1(y0), h: f1(bar) }, before: draw(before, false), after: draw(after, true) };
}
