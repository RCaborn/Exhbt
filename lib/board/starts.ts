import { ledTo, pagesOf, sinceItBegan, type Flow } from "../page-flow";
import { nameOf, quoted } from "./names";
import { clearlyMost, wilson } from "./luck";
import { twoFigures, visitsNeeded, type Weeks } from "./weeks";

/**
 * WHICH PAGE GETS PEOPLE STARTED (decision 0061): for each page with a way in, the share of its views that went straight to
 * the start, and how far luck alone could have moved it. A split test of two first pages will be read off this.
 */

/** Pages with a button that leads to the start. A new first page goes in here, and in lib/our-pages.ts. */
export const WAYS_IN: readonly string[] = ["/", "/start", "/what-is-an-exhbt", "/how-to-read-an-exhbt", "/pricing", "/universities", "/demo", "/demo/small-planets", "/demo/power-demand", "/demo/galaxy-distances", "/demo/volunteer-rota"];
/** Where a start begins. The ads page asks somebody who comes from a student's page for a job, and its field leads to a roadmap: the start it has for them. */
const startsAt = (from: string, page: string): boolean => page === "/build" || page.startsWith("/build/") || (from === "/start" && page === "/roadmap/new");

export type Starter = { page: string; name: string; started: number; views: number; share: number; lo: number; hi: number };

/** Fewer views than this and the range is so wide that it says nothing beside the others. */
export const DRAWN_FROM = 20;
/** The pages to draw, the best first: those with enough views, or whatever there is while fewer than two have. */
export function starters(all: Flow): Starter[] {
  const flow = sinceItBegan(all);
  const every = pagesOf(flow)
    .filter((p) => WAYS_IN.includes(p.page))
    .map(({ page, views }): Starter => {
      const { next, again } = ledTo(flow, page);
      const shown = Math.max(0, views - again);
      // Two tabs can start twice from one view.
      const started = Math.min(shown, next.filter((x) => startsAt(page, x.page)).reduce((sum, x) => sum + x.n, 0));
      return { page, name: nameOf(page), started, views: shown, share: shown ? started / shown : 0, ...wilson(started, shown) };
    })
    .filter((s) => s.views > 0);
  const enough = every.filter((s) => s.views >= DRAWN_FROM);
  return (enough.length > 1 ? enough : every).sort((a, b) => b.share - a.share || b.views - a.views || (a.page < b.page ? -1 : 1));
}

export function startsTitle(of: readonly Starter[]): string {
  const best = clearlyMost(of);
  return best ? `${quoted(best.page)} gets the largest share started` : "Which page gets people started? Too early to say";
}

/** The end of the axis: the next round step past the furthest range. */
export function axisEnd(of: readonly Starter[]): { end: number; ticks: number[] } {
  const far = Math.max(0.05, ...of.map((s) => s.hi));
  const step = [0.02, 0.05, 0.1, 0.2, 0.25].find((s) => far / s <= 5) ?? 0.25;
  const count = Math.min(Math.round(1 / step), Math.ceil(far / step - 1e-9));
  return { end: +(count * step).toFixed(4), ticks: Array.from({ length: count + 1 }, (_, i) => +(i * step).toFixed(4)) };
}

/* ---------------- How long a split test takes ---------------- */

/**
 * What the slider starts at and runs between, or null while there is no rate to work from. `visits` came to one of our pages
 * first and `started` of them went on to start, however many pages they saw on the way: a split test shares out visits.
 */
export function weeksOf({ visits, started }: { visits: number; started: number }, days: number): Weeks | null {
  const needed = visits ? visitsNeeded(started / visits) : null;
  if (!needed) return null;
  // Two figures: the days so far are never a whole week, so a rate to the visit would only look exact.
  const real = Math.max(1, twoFigures((visits * 7) / Math.max(1, days)));
  return { needed, week: real, max: Math.max(1500, real * 4) };
}
