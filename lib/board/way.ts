import type { Flow, View } from "../page-flow";
import { cameBefore, sinceItBegan } from "../page-flow";
import { STEPS, type Step } from "../start/steps";
import { STEP_NAMES } from "./names";
import { saidAs, type Period } from "./period";
import { list, many, n } from "./say";

/**
 * FROM THE FIRST PAGE TO PAYING (decision 0061): how many came, started, got as far as each step, and stopped there.
 *
 * Views can't be joined into a visit, but the start is a corridor: every move inside it says where it came from. So the
 * views of a step less the moves from it to another part of the start are exactly the visits whose last step it was,
 * however often somebody went back and forward. Those who got to a step are the ones who stopped there or later.
 *
 * Up to the email a dot is a visit. After it a dot is a person, read from the accounts, since somebody who opens the
 * emailed link on another device is a new visit and the same person.
 */

const START = "/build";
const inStart = (page: string): boolean => page === START || page.startsWith(`${START}/`);
/** The steps after which nothing more is asked of them. */
const ENDS: readonly Step[] = ["build", "done"];

/** Where somebody new can arrive. A visit that begins on another page is somebody who has an account already. */
const FRONT = new Set(["/", "/what-is-an-exhbt", "/how-to-read-an-exhbt", "/pricing", "/universities", "/start", "/demo", "/legal/privacy", "/legal/terms", "/legal/cookies", "/:other", START]);
const isFront = (v: View): boolean => !v.isPortfolio && (FRONT.has(v.path) || v.path.startsWith("/demo/"));
/** The first page of each visit that came to us new: from outside, or from a student's page. */
export const arrivals = (views: readonly View[]): View[] => views.filter((v) => (v.from === "" || v.from === "portfolio") && isFront(v));

/** Of those who began: how many got to each step, and how many stopped there. The last is the end, not a stop. */
export type Started = { started: number; steps: { step: Step; got: number; stopped: number }[]; byEmail: number };

export function startedIn(flow: Flow): Started {
  const { views } = sinceItBegan(flow);
  const on = (page: string) => views.filter((v) => v.from === page && inStart(v.path)).length;
  const seen = (page: string) => views.filter((v) => v.path === page).length;
  const last = (page: string) => Math.max(0, seen(page) - on(page));
  // Back from the email or from Google, the start opens again and goes on building: the same visit, and not another start.
  const opened = views.filter((v) => v.from === START && ENDS.some((e) => v.path === `${START}/${e}`)).length;
  const reloaded = views.filter((v) => v.path === START && ENDS.some((e) => v.from === `${START}/${e}`)).length;
  const back = Math.max(0, opened - reloaded);
  // Of those, the ones that look like a new visit from outside. The rest came back from a page we know nothing of ("?").
  const { outside, unknown } = cameBefore({ views, presses: flow.presses }, START);
  const byEmail = Math.min(outside, Math.max(0, back - unknown));

  const stops = STEPS.map((step) => ({ step, stopped: last(`${START}/${step}`) }));
  // The page came up and no question ever did: it stopped before the first.
  stops[0]!.stopped += last(START);
  const email = stops.find((s) => s.step === "account")!;
  email.stopped = Math.max(0, email.stopped - back);
  let left = stops.reduce((sum, s) => sum + s.stopped, 0);
  const started = left;
  const steps = stops.map(({ step, stopped }) => {
    const got = left;
    left -= stopped;
    return { step, got, stopped };
  });
  return { started, steps, byEmail };
}

/** What the accounts say of the people who gave an email: how many finished an exhbt, and of those how many pay and have published. */
export type After = { finished: number; paid: number; published: number; paidAndPublished: number };

export function afterEmail(finished: Iterable<string>, paying: ReadonlySet<string>, published: ReadonlySet<string>): After {
  const people = [...new Set(finished)];
  const paid = people.filter((p) => paying.has(p));
  return { finished: people.length, paid: paid.length, published: people.filter((p) => published.has(p)).length, paidAndPublished: paid.filter((p) => published.has(p)).length };
}

/** One row of the picture. `on` went on, and `stopped` didn't. */
export type WayRow = { id: string; name: string; note: string; of: number; on: number; stopped: number; kind: "came" | "stop" | "end"; worst: boolean };
export type Way = { came: number; started: number; after: After; rows: WayRow[]; worst: Step[]; worstStopped: number };

/** Fewer than this many who started say nothing of where people stop. */
export const FEW = 20;

export function wayOf(flow: Flow, after: After): Way {
  const { started, steps, byEmail } = startedIn(flow);
  // Somebody may start from a page that isn't counted as an arrival, such as the app's own, so those who came are never fewer.
  const came = Math.max(started, arrivals(flow.views).length - byEmail);
  // Whether the email was given is known from the accounts, not from the pages.
  const asked = steps.filter((s) => !ENDS.includes(s.step)).map((s) => (s.step === "account" ? { ...s, stopped: Math.max(0, s.got - after.finished) } : s));
  const worstStopped = Math.max(0, ...asked.map((s) => s.stopped));
  const worst = started >= FEW && worstStopped > 0 ? asked.filter((s) => s.stopped === worstStopped).map((s) => s.step) : [];
  const stopRow = (id: string, name: string, of: number, stopped: number, bad: boolean): WayRow => ({ id, name, of, on: of - stopped, stopped, note: stopped ? `${n(of)}, ${n(stopped)} stopped here` : n(of), kind: "stop", worst: bad });

  const rows: WayRow[] = [{ id: "came", name: "Came to Exhbt", of: came, on: started, stopped: came - started, note: came > started ? `${n(came)}, ${n(came - started)} looked and left` : n(came), kind: "came", worst: false }];
  for (const { step, got, stopped } of asked) {
    if (step === "name") rows.push(stopRow("start", "Started an exhbt", got, stopped, worst.includes(step)));
    else if (stopped > 0) rows.push(stopRow(step, `Got to “${STEP_NAMES[step]}”`, got, stopped, worst.includes(step)));
  }
  // Free pages stay private, so paying comes before publishing. Somebody on a plan we gave can publish without paying.
  const { finished, paid, published, paidAndPublished } = after;
  const given = published - paidAndPublished;
  rows.push({ id: "finished", name: "Gave an email, got their exhbt", of: finished, on: paid + given, stopped: finished - paid - given, note: finished > paid + given ? `${n(finished)}, ${n(finished - paid - given)} stopped here` : n(finished), kind: "stop", worst: false });
  rows.push({ id: "paid", name: "Paid", of: paid, on: paidAndPublished, stopped: paid - paidAndPublished, note: paid > paidAndPublished ? `${n(paid)}, ${n(paid - paidAndPublished)} not published yet` : n(paid), kind: "stop", worst: false });
  rows.push({ id: "published", name: "Published it", of: published, on: 0, stopped: published, note: given ? `${n(published)}, ${n(given)} on a plan we gave` : n(published), kind: "end", worst: false });
  return { came, started, after, rows, worst, worstStopped };
}

/** The board's one sentence. */
export function headline(way: Way, period: Pick<Period, "range" | "began">): string {
  const when = saidAs(period);
  if (way.came === 0 && way.after.finished === 0) return when === "so far" ? "Nobody has come yet" : `Nobody has come ${when}`;
  if (way.started === 0) return `Nobody started ${when}`;
  if (way.started < FEW) return `${n(way.started)} started ${when}. Too few to say where they stop`;
  if (!way.worst.length) return `Of ${n(way.started)} who started, nobody stopped before the end`;
  const at = way.worst.map((s) => `“${STEP_NAMES[s]}”`);
  if (at.length > 2) return `Of ${n(way.started)} who started, ${n(way.worstStopped)} stopped at each of ${at.length} steps`;
  return `Of ${n(way.started)} who started, ${n(way.worstStopped)} stopped at ${at.join(` and ${n(way.worstStopped)} at `)}`;
}

/** The line under it. */
export function underHeadline({ came, after }: Way, period: Pick<Period, "range" | "began">): string {
  if (came === 0 && !after.finished) return "";
  const visits = `${many(came, "visit", "visits")} ${saidAs(period)}.`;
  if (!after.finished) return `${visits} Nobody has finished an exhbt.`;
  const then = [after.paid ? `${n(after.paid)} paid` : "", after.published ? `${n(after.published)} published` : ""].filter(Boolean);
  return `${visits} ${many(after.finished, "person", "people")} finished an exhbt${then.length ? `, and of those ${list(then)}` : " and nobody has paid yet"}.`;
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
