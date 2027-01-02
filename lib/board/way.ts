import { GO_PAGES } from "../landings";
import { sinceItBegan, type Flow, type View } from "../page-flow";
import { STEPS, type Step } from "../start/steps";
import { clearlyMost, wilson } from "./luck";
import { STEP_NAMES } from "./names";
import { saidAs, type Period } from "./period";
import { list, many, n } from "./say";

/**
 * FROM THE FIRST PAGE TO PAYING (decision 0061): how many came, started, got as far as each step, and stopped there.
 *
 * Views can't be joined into a visit, but the start is a corridor: every move inside it says where it came from. So the
 * views of a step less the moves from it to another part of the start are the visits whose last step it was, however often
 * somebody went back and forward. Those who got to a step are the ones who stopped there or later. Somebody who left and
 * came back to answers they had already given is taken off the step they had stopped at: it is the same start.
 *
 * Up to the email a dot is a visit. After it a dot is a person, read from the accounts. The two are never taken from each
 * other: the accounts hold people whose visits aren't counted, such as those who ask not to be tracked.
 */

const START = "/build";
const inStart = (page: string): boolean => page === START || page.startsWith(`${START}/`);
/** The steps after which nothing more is asked of them. */
const ENDS: readonly Step[] = ["build", "done"];

/** Where somebody new can arrive. A visit that begins on another page is somebody who has an account already. */
const FRONT = new Set(["/", "/what-is-an-exhbt", "/how-to-read-an-exhbt", "/pricing", "/universities", "/start", ...GO_PAGES.map((l): string => l.path), "/demo", "/legal/privacy", "/legal/terms", "/legal/cookies", "/:other", START]);
const isFront = (v: View): boolean => !v.isPortfolio && (FRONT.has(v.path) || v.path.startsWith("/demo/"));
/** The first page of each visit that came to us new: from outside, or from a student's page. */
export const arrivals = (views: readonly View[]): View[] => views.filter((v) => (v.from === "" || v.from === "portfolio") && isFront(v));

/** Visits that came new to a page of ours that isn't the start, and how many of them went on to start: what a split test of first pages shares out. */
export function landed(flow: Flow): { visits: number; started: number } {
  const came = arrivals(flow.views);
  const straight = came.filter((v) => v.path === START).length;
  const visits = came.length - straight;
  return { visits, started: Math.min(visits, Math.max(0, startedIn(flow).started - straight)) };
}

/** Of those who began: how many got to each step, and how many stopped there. The last is the end, not a stop. */
export type Started = { started: number; steps: { step: Step; got: number; stopped: number }[] };

/** The steps no start opens on without an answer from before. "heading" isn't one: a name typed on Home opens the start there. */
const HAS_ANSWERS: readonly Step[] = ["studying", "work", "link", "account"];

export function startedIn(flow: Flow): Started {
  const { views } = sinceItBegan(flow);
  const seen = new Map<string, number>(),
    moved = new Map<string, number>(),
    on = new Map<string, number>();
  const add = (to: Map<string, number>, k: string) => to.set(k, (to.get(k) ?? 0) + 1);
  for (const v of views) {
    if (v.isPortfolio || !inStart(v.path)) continue;
    add(seen, v.path);
    add(on, v.from!);
    add(moved, `${v.from} ${v.path}`);
  }
  const last = (page: string) => Math.max(0, (seen.get(page) ?? 0) - (on.get(page) ?? 0));
  const at = (step: Step) => `${START}/${step}`;
  /** Times the start opened on a step, and times it was loaded again there. */
  const opened = (step: Step) => moved.get(`${START} ${at(step)}`) ?? 0;
  const again = (step: Step) => moved.get(`${at(step)} ${START}`) ?? 0;
  // Back from the email or from Google, the start opens again and goes on building: the same visit, and not another start.
  const back = Math.max(0, ENDS.reduce((sum, e) => sum + opened(e) - again(e), 0) - Math.max(0, again("account") - opened("account")));

  const stops = STEPS.map((step) => {
    const before = HAS_ANSWERS.includes(step) ? Math.max(0, opened(step) - again(step)) : 0;
    return { step, stopped: Math.max(0, last(at(step)) - before - (step === "account" ? back : 0)) };
  });
  // The page came up and no question ever did: it stopped before the first.
  stops[0]!.stopped += last(START);
  let left = stops.reduce((sum, s) => sum + s.stopped, 0);
  const started = left;
  const steps = stops.map(({ step, stopped }) => {
    const got = left;
    left -= stopped;
    return { step, got, stopped };
  });
  return { started, steps };
}

/** What the accounts say of the people who gave an email: how many got their exhbt, and of those how many have no project in it, pay, and have published. */
export type After = { finished: number; empty: number; paid: number; published: number; paidAndPublished: number };

export function afterEmail(finished: Iterable<string>, has: { paying: ReadonlySet<string>; published: ReadonlySet<string>; projects: ReadonlySet<string> }): After {
  const people = [...new Set(finished)];
  const paid = people.filter((p) => has.paying.has(p));
  return {
    finished: people.length,
    empty: people.filter((p) => !has.projects.has(p)).length,
    paid: paid.length,
    published: people.filter((p) => has.published.has(p)).length,
    paidAndPublished: paid.filter((p) => has.published.has(p)).length,
  };
}

/** One row of the picture. `on` went on, and `stopped` didn't. */
export type WayRow = { id: string; name: string; note: string; of: number; on: number; stopped: number; kind: "came" | "stop" | "end"; worst: boolean };
/** `stops`: the steps that lost somebody, the most first. `worst`: the first of them, when luck alone couldn't have put it there. `uncounted`: more people got their exhbt than were seen going on from the email. */
export type Way = { came: number; started: number; after: After; rows: WayRow[]; stops: { step: Step; stopped: number }[]; worst: Step | null; uncounted: boolean };

/** Fewer than this many who started say nothing of where people stop. */
export const FEW = 20;

export function wayOf(flow: Flow, after: After): Way {
  const { started, steps } = startedIn(flow);
  // Somebody may start from a page that isn't counted as an arrival, such as the app's own, so those who came are never fewer.
  const came = Math.max(started, arrivals(flow.views).length);
  const asked = steps.filter((s) => !ENDS.includes(s.step));
  const wentOn = steps.find((s) => s.step === "build")!.got;
  const stops = asked.filter((s) => s.stopped > 0).sort((a, b) => b.stopped - a.stopped);
  const worst = started < FEW ? null : (clearlyMost(asked.map((s) => ({ step: s.step, ...wilson(s.stopped, started) })))?.step ?? null);
  const stopRow = (id: string, name: string, of: number, stopped: number, bad: boolean): WayRow => ({ id, name, of, on: of - stopped, stopped, note: stopped ? `${n(of)}, ${n(stopped)} stopped here` : n(of), kind: "stop", worst: bad });

  const rows: WayRow[] = [{ id: "came", name: "Came to Exhbt", of: came, on: started, stopped: came - started, note: came > started ? `${n(came)}, ${n(came - started)} looked and left` : n(came), kind: "came", worst: false }];
  for (const { step, got, stopped } of asked) {
    if (step === "name") rows.push(stopRow("start", "Started an exhbt", got, stopped, step === worst));
    else if (stopped > 0) rows.push(stopRow(step, `Got to “${STEP_NAMES[step]}”`, got, stopped, step === worst));
  }
  // Free pages stay private, so paying comes before publishing. Somebody on a plan we gave can publish without paying.
  const { finished, empty, paid, published, paidAndPublished } = after;
  const given = published - paidAndPublished;
  const ended = finished - paid - given;
  rows.push({ id: "finished", name: "Gave an email, got their exhbt", of: finished, on: paid + given, stopped: ended, note: [n(finished), ended && `${n(ended)} stopped here`, empty && `${n(empty)} with no project`].filter(Boolean).join(", "), kind: "stop", worst: false });
  rows.push({ id: "paid", name: "Paid", of: paid, on: paidAndPublished, stopped: paid - paidAndPublished, note: paid > paidAndPublished ? `${n(paid)}, ${n(paid - paidAndPublished)} not published yet` : n(paid), kind: "stop", worst: false });
  rows.push({ id: "published", name: "Published it", of: published, on: 0, stopped: published, note: given ? `${n(published)}, ${n(given)} on a plan we gave` : n(published), kind: "end", worst: false });
  return { came, started, after, rows, stops, worst, uncounted: finished > wentOn };
}

/** The board's one sentence. */
export function headline(way: Way, period: Pick<Period, "range" | "began">): string {
  const when = saidAs(period);
  if (way.came === 0 && way.after.finished === 0) return when === "so far" ? "Nobody has come yet" : `Nobody has come ${when}`;
  if (way.started === 0) return `Nobody started ${when}`;
  if (way.started < FEW) return `${many(way.started, "person", "people")} started ${when}. Too few to say where they stop`;
  const of = `Of ${n(way.started)} who started`;
  const [first, second] = way.stops;
  if (!first) return `${of}, nobody stopped before the end`;
  if (way.worst) return `${of}, ${n(first.stopped)} stopped at “${STEP_NAMES[first.step]}”`;
  if (!second) return `${of}, only ${n(first.stopped)} stopped, at “${STEP_NAMES[first.step]}”`;
  const level = way.stops.filter((s) => s.stopped === first.stopped).length;
  if (level > 2) return `${of}, ${n(first.stopped)} stopped at each of ${level} steps`;
  return `${of}, ${n(first.stopped)} stopped at “${STEP_NAMES[first.step]}” and ${n(second.stopped)} at “${STEP_NAMES[second.step]}”. Too close to call`;
}

/** The line under it. */
export function underHeadline({ came, after }: Way, period: Pick<Period, "range" | "began">): string {
  if (came === 0 && !after.finished) return "";
  const visits = `${many(came, "visit", "visits")} ${saidAs(period)}.`;
  if (!after.finished) return `${visits} Nobody has got their exhbt yet.`;
  const then = [after.paid ? `${n(after.paid)} paid` : "", after.published ? `${n(after.published)} published` : ""].filter(Boolean);
  return `${visits} ${many(after.finished, "person", "people")} got their exhbt${then.length ? `, and of those ${list(then)}` : " and nobody has paid yet"}.`;
}

/** The most dots a row of the picture draws. */
export const MOST_DOTS = 1500;
/** How many each dot stands for: 1, or 10, 100 and so on when one each would be too many. */
export function dotStandsFor(most: number): number {
  let unit = 1;
  while (most / unit > MOST_DOTS) unit *= 10;
  return unit;
}
/** A row's dots: those that went on, then those that stopped. A few are never drawn as none. */
export function dotsOf(row: Pick<WayRow, "of" | "on" | "stopped">, unit: number): { on: number; stopped: number } {
  const dots = (v: number) => (v > 0 ? Math.max(1, Math.round(v / unit)) : 0);
  return { on: dots(row.on), stopped: dots(row.stopped) };
}
export const dotNote = (unit: number): string => (unit === 1 ? "One dot is one visit until the email, and one person after it." : `One dot is ${n(unit)} visits until the email, and ${n(unit)} people after it.`);

/** The lines of dots, `per` to a line, as an SVG path: each line is a dashed stroke whose dashes have no length and round ends. */
export function dotLines(from: number, count: number, per: number, pitch: number): string {
  let d = "";
  for (let i = from; i < from + count; ) {
    const col = i % per,
      row = Math.floor(i / per),
      take = Math.min(per - col, from + count - i);
    d += `M${+(col * pitch + pitch / 2).toFixed(2)} ${+(row * pitch + pitch / 2).toFixed(2)}h${+((take - 1) * pitch + 0.01).toFixed(2)}`;
    i += take;
  }
  return d;
}
