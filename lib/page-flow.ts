import type { AdminRowMap } from "./admin-types";
import { PERSONS_PAGE, UNKNOWN_PAGE } from "./page-counts";
import { QUESTIONS, STEPS, type Step } from "./start/steps";

/**
 * WHERE PEOPLE GO AND WHERE THEY LEAVE, worked out from the rows (decision 0061): what came before a page, where it led,
 * how many left from it, and what isn't known. Sums and no words, so the board says them and the tests run them.
 *
 * No row says which visit it belongs to. Everything here adds up single steps, so say "23 views went on to Pricing", never
 * "23 people". A press to our other host and the view it opens are two rows: the press names both pages, and the view says
 * "?". So a press is where a page led and what came before the next, and it is taken off the views that say "?".
 */
export type View = AdminRowMap["pageViews"][number];
export type Press = AdminRowMap["pagePresses"][number];
export type Flow = { views: readonly View[]; presses: readonly Press[] };
/** A page and how many. */
export type PageCount = { page: string; n: number };

/** A page as the rows' `from` names it: every person's own page is one. */
export const pageOf = (v: Pick<View, "path" | "isPortfolio">): string => (v.isPortfolio ? PERSONS_PAGE : v.path);

/** The time of the first view that says where it came from, or null when none does. */
export function countingBegan(views: readonly View[]): string | null {
  let first: string | null = null;
  for (const v of views) if (v.from !== null && (!first || Date.parse(v.at) < Date.parse(first))) first = v.at;
  return first;
}

/** The rows that can be asked where somebody came from and went. Views from before the counting began would all look like people who left. */
export const sinceItBegan = ({ views, presses }: Flow): Flow => ({ views: views.filter((v) => v.from !== null), presses });

/** Most first, then by name, so a tie always comes out the same. */
function tally(pages: Iterable<string>): PageCount[] {
  const n = new Map<string, number>();
  for (const p of pages) n.set(p, (n.get(p) ?? 0) + 1);
  return [...n].map(([page, n]) => ({ page, n })).sort((a, b) => b.n - a.n || (a.page < b.page ? -1 : a.page > b.page ? 1 : 0));
}

/**
 * Where a page led: the views that came from it, and the presses from it to our other host. A page loaded again (`from` is
 * itself) is in `again` and not in `next`.
 */
export function ledTo({ views, presses }: Flow, page: string): { next: PageCount[]; again: number } {
  const on = views.filter((v) => v.from === page).map(pageOf);
  const next = tally([...on.filter((p) => p !== page), ...presses.filter((p) => p.from === page && p.to !== page).map((p) => p.to)]);
  return { next, again: on.filter((p) => p === page).length };
}

/**
 * What came before a page. `outside`: the first page of a visit, from another site or an address typed or kept.
 * `unknown`: one of our pages, but we can't tell which, once the presses that name it are taken off.
 */
export function cameBefore({ views, presses }: Flow, page: string): { before: PageCount[]; outside: number; unknown: number; again: number } {
  const here = views.filter((v) => v.from !== null && pageOf(v) === page);
  const pressed = presses.filter((p) => p.to === page && p.from !== page).map((p) => p.from);
  const known = here.map((v) => v.from!).filter((f) => f && f !== UNKNOWN_PAGE && f !== page);
  const count = (from: string) => here.filter((v) => v.from === from).length;
  return { before: tally([...known, ...pressed]), outside: count(""), unknown: Math.max(0, count(UNKNOWN_PAGE) - pressed.length), again: count(page) };
}

export type PageSum = {
  page: string;
  views: number;
  /** Views that nothing of ours followed: `views` less what came from it and the presses to our other host, never below nought. */
  left: number;
};

/** Every page with its views and how many left from there, the most viewed first. Only rows since the counting began. "Not found" pages are among them. */
export function pagesOf(flow: Flow): PageSum[] {
  const { views, presses } = sinceItBegan(flow);
  const on = new Map<string, number>();
  for (const from of [...views.map((v) => v.from!), ...presses.map((p) => p.from)]) on.set(from, (on.get(from) ?? 0) + 1);
  return tally(views.map(pageOf)).map(({ page, n }) => ({ page, views: n, left: Math.max(0, n - (on.get(page) ?? 0)) }));
}

/** First pages of a visit by the site that sent them, or by the name in our link. "" is neither: typed, kept, or an app that says nothing. Not a visit back from paying or logging in with Google, which is "?". */
export const sitesThatSent = (views: readonly View[]): { site: string; n: number }[] =>
  tally(views.filter((v) => v.from === "" && !v.via).map((v) => v.referrer)).map(({ page, n }) => ({ site: page, n }));
export const linksPressed = (views: readonly View[]): { via: string; n: number }[] => tally(views.filter((v) => v.via).map((v) => v.via)).map(({ page, n }) => ({ via: page, n }));

/** Pages that weren't there, with the pages that led to them ("" is from outside, "?" is ours but not known). */
export function missingPages(views: readonly View[]): { page: string; n: number; from: PageCount[] }[] {
  const gone = views.filter((v) => v.missing);
  return tally(gone.map(pageOf)).map(({ page, n }) => ({ page, n, from: tally(gone.filter((v) => pageOf(v) === page).map((v) => v.from ?? UNKNOWN_PAGE)) }));
}

/**
 * Views of each step of the start, in order: every time its screen was shown, so somebody who went back to it is there twice.
 * `left` is as in pagesOf. Two things look like leaving and aren't, so don't count them as people who gave up: "account",
 * where they go to their email or to Google and come back to a new page, and "build" and "done", which are the end.
 */
export function startSteps(flow: Flow): { step: Step; views: number; left: number }[] {
  const pages = new Map(pagesOf(flow).map((p) => [p.page, p]));
  return STEPS.map((step) => ({ step, views: pages.get(`/build/${step}`)?.views ?? 0, left: pages.get(`/build/${step}`)?.left ?? 0 }));
}

/** The question where the largest share left, of those shown at least `least` times. Null when none was. A tie goes to the earlier one. */
export function whereMostStop(flow: Flow, least = 20): { step: Step; views: number; left: number } | null {
  const asked = startSteps(flow).filter((s) => (QUESTIONS as readonly string[]).includes(s.step) && s.views >= least && s.left > 0);
  return asked.reduce<(typeof asked)[number] | null>((most, s) => (!most || s.left / s.views > most.left / most.views ? s : most), null);
}
