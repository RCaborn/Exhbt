import { cameBefore, ledTo, pagesOf, sinceItBegan, type Flow, type PageCount, type PageSum } from "../page-flow";
import { nameOf, quoted } from "./names";
import { list, n, share } from "./say";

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
  "/start": "People who come from a student’s page are asked for a job here, and going on from that form isn’t counted.",
  "/check-email": "They go to their email from here.",
  "/unsubscribed": "They came from an email and are done.",
  portfolio: "People come to read one student’s work.",
  "/:other": "An address of ours with no page behind it.",
};

export type PageRow = PageSum & { name: string; share: string; most: boolean; why?: string };

/** The page, or pages, where the largest share left, of those with enough views. A tie names them all. */
export function leaveMost(pages: readonly PageSum[]): PageSum[] {
  const asked = pages.filter((p) => p.views >= ENOUGH && p.left > 0 && !LEAVING_IS_FINE[p.page]);
  const most = Math.max(0, ...asked.map((p) => p.left / p.views));
  return asked.filter((p) => p.left / p.views === most);
}

export function pageRows(flow: Flow): PageRow[] {
  const pages = pagesOf(flow);
  const most = new Set(leaveMost(pages).map((p) => p.page));
  return pages.map((p) => ({ ...p, name: nameOf(p.page), share: share(p.left, p.views), most: most.has(p.page), ...(LEAVING_IS_FINE[p.page] && { why: LEAVING_IS_FINE[p.page] }) }));
}

export function leavingTitle(rows: readonly PageRow[]): string {
  const most = rows.filter((r) => r.most);
  return most.length > 0 && most.length < 4 ? `People leave most from ${list(most.map((r) => quoted(r.page)))}` : "Where they go, and where they leave";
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
  const flow = sinceItBegan(all);
  const sum = known ?? pagesOf(flow).find((p) => p.page === page) ?? { page, views: 0, left: 0 };
  const { before, outside, unknown, again } = cameBefore(flow, page);
  const from: Band[] = [...(outside ? [{ id: "outside", name: "From outside", n: outside }] : []), ...bands(before), ...(unknown ? [{ id: "?", name: "Ours, not known which", n: unknown }] : [])];
  const to = bands(ledTo(flow, page).next);
  return { page, views: sum.views, left: sum.left, again, before: from, after: [...(sum.left ? [{ id: "left", name: "Left Exhbt", n: sum.left, left: true as const }] : []), ...to] };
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
