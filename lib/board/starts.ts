import { LANDINGS } from "../landings";
import { ledTo, pagesOf, sinceItBegan, type Flow } from "../page-flow";
import { nameOf, quoted } from "./names";
import { clearlyMost, wilson } from "./luck";
import { twoFigures, visitsNeeded, type Weeks } from "./weeks";

/**
 * WHICH PAGE GETS PEOPLE STARTED (decision 0061): for each page with a way in, the share of its views that went straight to
 * the start, and how far luck alone could have moved it. A split test of two first pages will be read off this.
 */

/** Pages with a button that leads to the start. A new first page goes in here, and in lib/our-pages.ts. */
export const WAYS_IN: readonly string[] = ["/", ...LANDINGS.map((l) => l.path), "/what-is-an-exhbt", "/how-to-read-an-exhbt", "/pricing", "/universities", "/demo", "/demo/small-planets", "/demo/power-demand", "/demo/galaxy-distances", "/demo/volunteer-rota"];
/** Pages that ask for a job, whose field leads to a roadmap: the start they have. The ads page asks somebody who comes from a student's page. */
const ASKS_A_JOB: readonly string[] = ["/start", "/go/roadmap"];
/** Where a start begins. */
const startsAt = (from: string, page: string): boolean => page === "/build" || page.startsWith("/build/") || (ASKS_A_JOB.includes(from) && page === "/roadmap/new");

export type Starter = { page: string; name: string; started: number; views: number; share: number; lo: number; hi: number; /** New accounts that came by it, for a landing page. */ accounts?: number };

/** Fewer views than this and the range is so wide that it says nothing beside the others. */
export const DRAWN_FROM = 20;
/** The pages to draw, the best first: those with enough views, or whatever there is while fewer than two have. */
export function starters(all: Flow, signups: readonly { page: string }[] = []): Starter[] {
  const flow = sinceItBegan(all);
  const every = pagesOf(flow)
    .filter((p) => WAYS_IN.includes(p.page))
    .map(({ page, views }): Starter => {
      const { next, again } = ledTo(flow, page);
      const shown = Math.max(0, views - again);
      // Two tabs can start twice from one view.
      const started = Math.min(shown, next.filter((x) => startsAt(page, x.page)).reduce((sum, x) => sum + x.n, 0));
      const landing = LANDINGS.find((l) => l.path === page)?.name;
      return { page, ...(landing && { accounts: signups.filter((s) => s.page === landing).length }), name: nameOf(page), started, views: shown, share: shown ? started / shown : 0, ...wilson(started, shown) };
    })
    .filter((s) => s.views > 0);
  const enough = every.filter((s) => s.views >= DRAWN_FROM);
  return (enough.length > 1 ? enough : every).sort((a, b) => b.share - a.share || b.views - a.views || (a.page < b.page ? -1 : 1));
}

export function startsTitle(of: readonly Starter[]): string {
  const best = clearlyMost(of);
  return best ? `${quoted(best.page)} gets the largest share started` : "Which page gets people started? Too early to say";
}

/**
 * What can be said of the new accounts (decision 0069), or null with no landing page to say it of. The ads page is left out: its
 * accounts are only those /go sent there, and its views are everybody's.
 */
export function accountsSaid(of: readonly Starter[]): string | null {
  const go = of.filter((s) => s.accounts !== undefined && s.page !== "/start");
  if (!go.length) return null;
  const best = clearlyMost(go.map((s) => ({ ...s, ...wilson(Math.min(s.accounts!, s.views), s.views) })));
  return best ? `${quoted(best.page)} makes the largest share of its views into new accounts.` : "Too early to say which landing page brings the most new accounts.";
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
