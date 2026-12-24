import type { WINTER_HOURS } from "./winter-hours";

/** A week of the example's winter, for the graph on Home that can be dragged. Plain functions, for the server and the browser. */

/** How many weeks there are to stand on: one starting each day, the last ending on the last day. */
export const weeksIn = (days: number) => days - 6;
/** The week the page opens on, counting days from 1 October. */
export const FIRST_WEEK = 109;

export type Days = { from: string; calendar: readonly number[]; heat: readonly number[] };
export type Week = { when: string; calendar: string; heat: string };
/** The demand in it, as three lines in a box of 100 by 100. */
export type Lines = { real: string; calendar: string; heat: string };

const DAY = 86_400_000;
const on = (days: Days, n: number) => new Date(Date.parse(`${days.from}T00:00:00Z`) + n * DAY);
const say = (d: Date, month: boolean) => d.toLocaleDateString("en-GB", { day: "numeric", ...(month ? { month: "long" } : {}), timeZone: "UTC" });

/** Its dates and each forecast's average error over its seven days. `start` counts from the first day of the winter. */
export function weekOf(days: Days, start: number): Week {
  const [a, b] = [on(days, start), on(days, start + 6)];
  const mean = (l: readonly number[]) => `${(l.slice(start, start + 7).reduce((x, y) => x + y, 0) / 700).toFixed(1)}%`;
  return { when: `${say(a, a.getUTCMonth() !== b.getUTCMonth())} to ${say(b, true)}`, calendar: mean(days.calendar), heat: mean(days.heat) };
}

type Hours = Pick<typeof WINTER_HOURS, "lowest" | "step"> & Record<keyof Lines, Uint8Array>;
/** The hours as numbers, once. */
export function hoursOf(w: typeof WINTER_HOURS): Hours {
  const read = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  return { lowest: w.lowest, step: w.step, real: read(w.real), calendar: read(w.calendar), heat: read(w.heat) };
}

const HOURS = 168;
export function linesOf(w: Hours, start: number): Lines {
  const week = (l: Uint8Array) => Array.from(l.subarray(start * 24, start * 24 + HOURS), (v) => w.lowest + w.step * v);
  const [real, calendar, heat] = [week(w.real), week(w.calendar), week(w.heat)];
  const all = [...real, ...calendar, ...heat];
  const low = Math.floor(Math.min(...all)) - 0.5, high = Math.max(...all) + 0.5;
  const line = (l: number[]) => `M${l.map((v, i) => `${Math.round((i / (HOURS - 1)) * 1000) / 10} ${Math.round(1000 - ((v - low) / (high - low)) * 1000) / 10}`).join("L")}`;
  return { real: line(real), calendar: line(calendar), heat: line(heat) };
}
