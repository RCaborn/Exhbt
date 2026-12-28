import type { AskedPlan } from "./asked-plan";
import { clocked, type Clock } from "./written";
import { squash } from "./num";

/**
 * Lengths of time and times of day as people type them: "1:39" under "(min:sec)", "7:45" under "(h:mm)". Two numbers with a colon between them are either, so the
 * heading, the measure or the write-up has to say which. The numbers are kept in minutes, or in hours, and are printed as they were typed.
 */
const COLON = /^\d{1,3}:[0-5]\d(?::[0-5]\d)?(?:\.\d+)?$/,
  MINUTES = /\bm{1,2}(?:in)?s?\s?:\s?s{1,2}(?:ec)?s?\b|\bmin(?:ute)?s?\s?(?:,|and|&|:|\/)?\s?sec(?:ond)?s?\b/i,
  HOURS =
    /\bh{1,2}(?:(?:ou)?rs?)?\s?:\s?m{1,2}(?:in)?s?\b|\bh(?:ou)?rs?\s?(?:,|and|&|:|\/)?\s?min(?:ute)?s?\b|\bo'?clock\b|\btime of (?:the )?(?:day|night)\b/i,
  /** "1h 20m" and "2m 14s" say it themselves. */ SPOKEN =
    /^\d{1,3}\s?(h|m)[a-z]*\s?\d{1,2}(?:\.\d+)?\s?(?:m|s)?[a-z]*(?:\s?\d{1,2}(?:\.\d+)?\s?s[a-z]*)?$/i,
  SECOND = /\bsec(?:ond)?s?\b|\d\s?s\b/i,
  HOUR = /\bh(?:ou)?rs?\b|\d\s?h\b/i;

/** Whether most of these cells are times with a colon. */
export const colons = (cells: readonly string[]): boolean => {
  const l = cells.map(squash).filter(Boolean);
  return l.length > 0 && l.filter((t) => COLON.test(t) || (SPOKEN.test(t) && !!clocked(t, "min"))).length >= l.length * 0.6;
};
/** Which of the two the times are, from the nearest words that say it: the heading and the measure, then the write-up. Null where nothing does. */
export function clockSaid(cells: readonly string[], near: string, text: string): Clock | null {
  const own = cells.map((t) => SPOKEN.exec(squash(t))?.[1]?.toLowerCase()).find(Boolean);
  if (own) return own === "h" ? "h" : "min";
  for (const words of [near, text]) {
    const [m, h] = [MINUTES.test(words), HOURS.test(words)];
    if (m !== h) return m ? "min" : "h";
    if (words === near) {
      const [a, b] = [SECOND.test(words) || /\bmin(?:ute)?s?\b/i.test(words), HOUR.test(words)];
      if (a !== b) return a ? "min" : "h";
    }
  }
  // "1:02:33" can only be hours, minutes and seconds.
  if (cells.some((t) => /:\d\d:/.test(t))) return "h";
  const [s, h] = [SECOND.test(text), HOUR.test(text)];
  return s === h ? null : s ? "min" : "h";
}
/** The kind of time in a plan's copied values, or the one line on why they can't be read. Undefined where they are no such times. */
export function clockOfRows(p: AskedPlan, cells: readonly string[], headings: string, text: string): Clock | undefined | { cant: string } {
  if (!colons(cells)) return undefined;
  return clockSaid(cells, `${p.measure}. ${headings}`, text) ?? unclear(cells.find((t) => COLON.test(squash(t)))!);
}
export const unclear = (t: string): { cant: string } => ({
  cant: `"${squash(t)}" may be minutes and seconds or hours and minutes, and neither the heading nor the write-up says which. Say it in "measure", such as "minutes and seconds".`,
});
/** The times along the bottom may also be hours of a log that ran on past midnight, counted from the first one: 27.5 is 03:30 of the next day. */
export type Along = Clock | "day";
/** The name of a scale of times, with how they are written where it doesn't say. */
export const timeSaid = (name: string, as: Along): string =>
  as === "day" || (as === "min" ? MINUTES : HOURS).test(name) || !name ? name : `${name}, ${as === "min" ? "min:sec" : "h:min"}`;
/** One time in minutes, or in hours. */
export const timeOf = (t: string, as: Along): number | null => clocked(t, as === "day" ? "h" : as)?.v ?? null;
/** The clock that such times are written by. */
export const plain = (as: Along | undefined): Clock | undefined => (as === "day" ? "h" : as);
/** The place of a time along a log that ran on past midnight. Nothing where the log has that hour on both days, as only one of them can be meant. */
export function placeOf(t: string, as: Along, there: readonly (number | null)[]): number | null {
  const v = timeOf(t, as);
  if (v === null || as !== "day") return v;
  const l = [v, v + 24].flatMap((k) => there.find((n) => n !== null && Math.abs(n - k) < 1e-6) ?? []);
  return l.length === 1 ? l[0]! : null;
}

/** A number of minutes as "1:39", or of hours as "7:45". Parts of a second only where the numbers have them. */
export function clockText(v: number, as: Along, fine = false): string {
  if (as === "day") return clockText(((v % 24) + 24) % 24, "h").padStart(5, "0");
  const small = Math.abs(v) * 60,
    whole = fine ? Math.round(small * 10) / 10 : Math.round(small),
    big = Math.floor(whole / 60 + 1e-9),
    rest = whole - big * 60,
    text = fine && rest % 1 > 1e-6 ? rest.toFixed(1).padStart(4, "0") : String(Math.round(rest)).padStart(2, "0");
  return `${v < 0 && whole ? "\u2212" : ""}${big}:${text}`;
}
/** Steps of a clock, in sixtieths. */
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 180, 300, 600, 900, 1200, 1800, 3600, 7200];
/** Round times over a stretch, at most `n` steps of them. Whole minutes wherever two of them fit. */
export function clockTicks(lo: number, hi: number, n: number, as: Along): { v: number; text: string }[] {
  const by = clockStep(lo, hi, n, as),
    out: { v: number; text: string }[] = [];
  for (let i = Math.ceil(lo / by - 1e-6); i * by <= hi + 1e-6; i++) out.push({ v: i * by, text: clockText(i * by, as) });
  return out;
}
export function clockStep(lo: number, hi: number, n: number, as?: Along): number {
  const span = (hi - lo) * 60,
    // Four hours and six divide a day, and five don't: "16:00", "20:00", "00:00".
    s = (as === "day" ? [...STEPS.filter((k) => k < 240), 240, 360, 720] : STEPS).find((k) => span / k <= n) ?? Math.ceil(span / n / 3600) * 3600;
  return (s < 60 && span >= 120 ? 60 : s) / 60;
}
