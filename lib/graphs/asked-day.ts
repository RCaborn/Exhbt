import type { Col, Table } from "./table";
import { parseDay, squash } from "./num";

/**
 * A date in one column and a time of day in the next are one moment, as most loggers and charts of a patient write them. Drawn by the time alone, 22:06 and 23:05
 * stood as far apart as 14:17 and 18:12, and the next morning began at the left again.
 */
const TIME = /^(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:\s?[ap]\.?m\.?)?$/i,
  gap = (c: Col, i: number): boolean => !squash(c.raw[i] ?? "");
/** A column of times of day. Lengths of time look the same, so the caller says that nothing calls them so. */
export const timesOfDay = (c: Col | undefined): c is Col => {
  const l = c && !c.num ? c.raw.map(squash).filter(Boolean) : [];
  return l.length > 2 && l.every((s) => TIME.test(s));
};
const days = (c: Col | undefined): c is Col => !!c && c.type === "date" && c.grain === "day" && !!c.num,
  only = <T,>(l: T[]): T | undefined => (l.length === 1 ? l[0] : undefined);
/** Hours since midnight. */
export const hoursOf = (s: string): number => {
  const d = parseDay(`2000-01-01 ${squash(s)}`) ?? parseDay(`01/01/2000 ${squash(s)}`);
  return d ? (d.d % 1) * 24 : NaN;
};

/**
 * The moment each row stands at, where the plan asks for the time alone or the day alone and the file has both. Nothing where the days are what is compared: the same
 * hours come back day after day, and each day is a line of its own.
 */
export function momentsIn(t: Table, x: Col | undefined, by: Col | undefined): { x: Col; by?: Col; day: Col } | null {
  const T = timesOfDay(x) ? x : days(x) ? only(t.cols.filter(timesOfDay)) : undefined,
    D = timesOfDay(x) ? (days(by) ? by : only(t.cols.filter((c) => days(c) && !c.made))) : days(x) ? x : undefined;
  if (!T || !D || new Set([...D.num!].filter((v) => !Number.isNaN(v))).size < 2) return null;
  const split = by === D ? undefined : by,
    rows = D.raw.map((_, i) => i).filter((i) => !gap(D, i) && !gap(T, i)),
    at = new Map(rows.map((i) => [i, parseDay(`${squash(D.raw[i]!)} ${squash(T.raw[i]!)}`)?.d ?? NaN])),
    // Whether the month comes first in "03/04/2025" was settled for the whole column.
    moment = (i: number): number => {
      const v = at.get(i) ?? NaN;
      return Number.isNaN(v) ? NaN : Math.floor(v) === D.num![i]! ? v : D.num![i]! + (v % 1);
    },
    group = (i: number): string => `${D.num![i]}|${split ? squash(split.raw[i] ?? "") : ""}`;
  if (rows.some((i) => Number.isNaN(moment(i)))) return null;
  const met = new Map<string, number>();
  let back = 0;
  for (const i of rows) {
    const had = met.get(group(i));
    if (had !== undefined && moment(i) < had) back++;
    met.set(group(i), moment(i));
  }
  // A log runs forwards within each day. Times that jump about are lengths, or the rows are in another order.
  if (back > rows.length * 0.05 || met.size === rows.length) return null;
  if (by === D) {
    const on = new Map<string, Set<number>>();
    for (const i of rows) on.set(squash(T.raw[i]!), (on.get(squash(T.raw[i]!)) ?? new Set()).add(D.num![i]!));
    if ([...on.values()].filter((s) => s.size > 1).length >= on.size / 2) return null;
  }
  const { lv: _l, levels: _s, unit: _u, ...rest } = x!;
  return {
    x: {
      ...rest,
      name: "Date and time",
      short: "Date and time",
      type: "date",
      grain: "time",
      dp: 4,
      raw: D.raw.map((d, i) => (gap(D, i) || gap(T, i) ? "" : `${squash(d)} ${squash(T.raw[i]!)}`)),
      num: Float64Array.from(D.raw, (_, i) => (gap(D, i) || gap(T, i) ? NaN : moment(i))),
      gaps: D.raw.length - rows.length,
    },
    ...(split ? { by: split } : {}),
    day: D,
  };
}

/**
 * One log that runs on into the next day, with only the time beside each reading: 14:00 to 23:00, then 01:00 to 14:00. Along a line by the time alone the second morning
 * would stand before the first afternoon. Hours that come back day after day are a day like any other, and an average of them says so.
 */
export function pastMidnight(c: Col): boolean {
  const h = c.raw.map((s) => (squash(s) ? hoursOf(s) : NaN)).filter((v) => !Number.isNaN(v)),
    falls = h.flatMap((v, i) => (i && v < h[i - 1]! ? [[h[i - 1]!, v]] : [])),
    times = new Map<number, number>();
  for (const v of h) times.set(v, (times.get(v) ?? 0) + 1);
  return (
    falls.length > 0 &&
    falls.length <= Math.max(1, h.length * 0.1) &&
    falls.every(([a, b]) => a! - b! > 8) &&
    [...times.values()].filter((n) => n > 1).length * 2 < times.size
  );
}
/** The hours of such a log, counted from its first midnight: 23:00, 24:00 and 25:00. Nothing where it runs past more than one, as the same hours come back. */
export function nightOf(c: Col): Float64Array | null {
  const h = c.raw.map((s) => (squash(s) ? hoursOf(s) : NaN));
  let last = NaN,
    on = 0;
  const out = Float64Array.from(h, (v) => {
    if (Number.isNaN(v)) return NaN;
    if (v < last) on += 24;
    last = v;
    // A time is a whole minute, and a part of a day isn't exactly one.
    return Math.round((v + on) * 1e4) / 1e4;
  });
  return on === 24 && pastMidnight(c) ? out : null;
}
/** Whether a day, counted from 1970, is the one that words without a year speak of: "10 November", and at "02:00" where they give an hour. */
export function dayFits(v: number, said: string): boolean {
  const t = new Date(Math.round(v * 1440) * 60_000);
  // Asked of every date in a log: most are told apart by the day alone.
  if (!said.includes(`${t.getUTCDate()}`)) return false;
  const month = t.toLocaleString("en-GB", { month: "short", timeZone: "UTC" }).slice(0, 3),
    day = new RegExp(`(?<!\\d|:)0?${t.getUTCDate()}(?:st|nd|rd|th)?(?: of)? ${month}|${month}[a-z]* 0?${t.getUTCDate()}(?!\\d|:)`, "i").test(said),
    hour = /(?<!\d)(\d{1,2}):(\d{2})/.exec(said);
  return day && (!hour || (Number(hour[1]) === t.getUTCHours() && Number(hour[2]) === t.getUTCMinutes()));
}
