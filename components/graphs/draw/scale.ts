import { raised } from "@/lib/graphs/raised-words";
import { date, isDay, day, month, number, places, type DateShow } from "./text";

export type Scale = { (v: number): number; back: (px: number) => number; lo: number; hi: number; log: boolean };

export function scale(lo: number, hi: number, a: number, b: number, log = false): Scale {
  const t = log ? Math.log : (v: number) => v,
    u = log ? Math.exp : (v: number) => v;
  const L = t(lo),
    H = t(hi) === L ? L + 1 : t(hi);
  const f = ((v: number) => a + ((t(v) - L) / (H - L)) * (b - a)) as Scale;
  f.back = (px) => u(L + ((px - a) / (b - a)) * (H - L));
  f.lo = lo;
  f.hi = hi;
  f.log = log;
  return f;
}

/** The scale's own ticks with those of the places a title names among them. One of the scale's at the same place gives way. */
export const withPlaces = (T: readonly Tick[], own: readonly { v: number; text: string }[]): Tick[] =>
  own.length && own.length <= 3
    ? [...T.filter((t) => !own.some((a) => Math.abs(a.v - t.v) < 1e-9 || a.text === t.text)), ...own.map((a): Tick => ({ ...a, named: true }))].sort(
        (a, b) => a.v - b.v,
      )
    : [...T];
export type Tick = { v: number; text: string; /** A place the title names: written before the others, and bold. */ named?: true };
const step = (span: number, n: number) => {
  const raw = span / Math.max(1, n),
    p = 10 ** Math.floor(Math.log10(raw)),
    k = raw / p;
  // 2.5, 5, 7.5 is harder to read than 5, 10, 15 or 2, 4, 6, so it is kept for 25, 50, 75 and up.
  return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? (p > 1 ? 2.5 : p < 1 || n < 5 ? 2 : 5) : k <= 5 ? 5 : 10) * p;
};
export function ticks(lo: number, hi: number, n: number, whole = false): Tick[] {
  let s = step(hi - lo, n);
  if (whole) s = Math.max(1, Math.round(s));
  const out: Tick[] = [];
  let dp = places(s);
  while (dp < 4 && Math.abs(s * 10 ** dp - Math.round(s * 10 ** dp)) > 1e-6) dp++;
  for (let i = Math.ceil(lo / s - 1e-6); i * s <= hi + s * 1e-6; i++) out.push({ v: i * s, text: number(i * s, dp) });
  return out;
}
/**
 * Where a scale that leaves out zero starts, printed as the axis prints it. With no number at its start, only that it is above zero.
 * It is the scale that starts there, and the words say so: "Mean net weight starts at 585 g" was read as what the pots weighed.
 */
export function startsAt(lo: number, ts: readonly Tick[], unit: (t: string) => string, scale1 = "The scale"): string {
  const t = ts.find((q) => Math.abs(q.v - lo) <= Math.abs(lo) * 1e-6);
  return t ? `${scale1} starts at ${unit(t.text)}, not zero` : `${scale1} starts above zero`;
}
/** The most marks a scale is given. Nobody reads more, and ends that were never meant, 0 or a number with 300 zeros, would fill the page's memory with them. */
const MOST_TICKS = 100;
export function logTicks(lo: number, hi: number, n: number): Tick[] {
  if (!(lo > 0) || !Number.isFinite(hi)) return [];
  const all = (ks: number[]) => {
    const out: number[] = [];
    const a = Math.floor(Math.log10(lo)),
      b = Math.ceil(Math.log10(hi)),
      by = Math.ceil((b - a + 1) / MOST_TICKS);
    for (let p = a; p <= b; p += by)
      for (const k of ks) {
        const v = k * 10 ** p;
        if (v >= lo * 0.999 && v <= hi * 1.001) out.push(v);
      }
    return out;
  };
  let vs = all([1, 2, 5]);
  if (vs.length > n) vs = all([1, 3]);
  if (vs.length > n) vs = all([1]);
  if (vs.length < 2) return ticks(lo, hi, n);
  return vs.slice(0, MOST_TICKS).map((v) => ({ v, text: number(v, v < 1 ? places(v) : 0) }));
}
/** Powers of ten, from the one under the smallest value to the one over the largest, so each step up is ten times more. */
export const decades = (lo: number, hi: number): [number, number] => {
  const a = Math.floor(Math.log10(lo) + 1e-9),
    b = Math.ceil(Math.log10(hi) - 1e-9);
  return [10 ** a, 10 ** Math.max(b, a + 1)];
};
export function decadeTicks(lo: number, hi: number): Tick[] {
  const out: Tick[] = [];
  if (!(lo > 0) || !Number.isFinite(hi)) return out;
  const a = Math.round(Math.log10(lo)),
    b = Math.round(Math.log10(hi));
  // Thirteen noughts after the point are read by nobody, and past ten steps every second one is enough.
  const far = a < -4 || b > 9,
    by = Math.max(b - a > 9 ? 2 : 1, Math.ceil((b - a + 1) / MOST_TICKS));
  for (let p = a + ((b - a) % by); p <= b; p += by) out.push({ v: 10 ** p, text: far && p ? raised(`10^${p}`) : number(10 ** p, p < 0 ? -p : 0) });
  return out;
}
/** How many times more each step is than the last, when the steps multiply (16, 64, 256): 4 here, and 0 when they don't. */
export function times(steps: readonly number[]): number {
  if (steps.length < 3 || steps[0]! <= 0) return 0;
  const k = steps[1]! / steps[0]!;
  return k >= 1.5 && steps.every((v, i) => !i || Math.abs(v / steps[i - 1]! / k - 1) < 0.02) ? k : 0;
}
/** Whether numbers are drawn by how many times more they are: every one above nothing, and the largest over 100 times the smallest. */
export const wide = (v: readonly number[]) => v.length > 1 && Math.min(...v) > 0 && Math.max(...v) > 100 * Math.min(...v);

const ASKED =
  /\b(?:rat(?:ed?|ings?)|scor(?:ed?|es?)|grad(?:ed?|es)|scale|likert|marks?|marked|stars?|points?|agree\w*|felt|feel\w*|how|satisf\w*|confiden\w*|comfort\w*|importan\w*|lik(?:ed|ing)|liking|ease|pain|mood|stress|trust|enjoy\w*|difficult\w*|quality|clarity)\b/i;
/** Answers are whole numbers: four in five of ten or more. */
const answered = (V: readonly number[]): boolean => V.length >= 10 && V.filter(Number.isInteger).length >= 0.8 * V.length;
/** The scale a measure names for itself, "1 to 7", "1 (very sad) to 10 (very happy)" or "out of 10", where every number is on it. Two answers near its middle look as near each other as they are. */
export function ownEnds(words: string, V: readonly number[]): [number, number] | null {
  const a = [
    ...words.matchAll(/(?<![\d.,/\u00a3$\u20ac])([01])(?:\s?\([^()\d]{1,30}\))?\s?(?:to|-|\u2013|\u2014)\s?(\d{1,3})(?!\d|[.,:/]\d|\/|%)/g),
  ].find(
    (m) =>
      !/(?:weeks?|days?|years?|terms?|rounds?|ages?|aged|lessons?|sessions?|trials?|months?|stages?|levels?|phases?|grades?|sites?|groups?|rooms?|parts?|runs?|from|table|figure)\s*$/i.test(
        words.slice(0, m.index),
      ) &&
      (ASKED.test(words) || /\($/.test(words.slice(0, m.index).trimEnd()) || (/,$/.test(words.slice(0, m.index).trimEnd()) && answered(V))),
  );
  // "5 = no change and 1 = a lot of change": both ends of a scale with what they mean.
  const keyed = a ? [] : [...words.matchAll(/(?<![\d.,])(\d{1,2}) ?(?:=|is|means|being) ?(?=\p{L})/giu)].map((m) => Number(m[1]));
  if (keyed.length === 2 && Math.min(...keyed) <= 1 && Math.max(...keyed) >= 4) {
    const [lo, hi] = [Math.min(...keyed), Math.max(...keyed)];
    return V.length > 0 && V.every((v) => v >= lo && v <= hi) ? [lo, hi] : null;
  }
  const b = a
      ? null
      : /(?:\bout of|\(\s?\/|\s\/)\s?(\d{1,3})(?=\s*(?:$|[),.;]|points?\b|marks?\b|stars?\b|(?:for|in|by|before|after|at|on|per|and)\b))/i.exec(
          words,
        ),
    [lo, hi] = a ? [Number(a[1]), Number(a[2])] : b ? [0, Number(b[1])] : [0, 0];
  return hi >= 4 && hi <= 100 && V.length > 0 && V.every((v) => v >= lo && v <= hi) ? [lo, hi] : null;
}
/** A share of people or things is out of a hundred: 83 of 100 and 58 of 100 are seen as the parts they are, with the rest of the line faint behind them. Small shares keep the room they need. */
export const shareEnds = (words: string, unit: string | undefined, V: readonly number[]): [number, number] | null =>
  unit === "%" &&
  /^(?:the )?(?:share|percentage|proportion)\b/i.test(words.trim()) &&
  V.length > 0 &&
  Math.max(...V) >= 50 &&
  V.every((v) => v >= 0 && v <= 100)
    ? [0, 100]
    : null;
/** Every whole step of a short scale, and the ends and a few between them of a long one. */
export const endTicks = ([lo, hi]: [number, number]): Tick[] =>
  hi - lo <= 10 ? Array.from({ length: hi - lo + 1 }, (_, i) => ({ v: lo + i, text: String(lo + i) })) : ticks(lo, hi, 5);

/** Ends that land on a tick, so no mark sits past the last number. */
export function nice(lo: number, hi: number, n: number): [number, number] {
  if (lo === hi) {
    lo -= Math.abs(lo) * 0.1 || 1;
    hi += Math.abs(hi) * 0.1 || 1;
  }
  const s = step(hi - lo, n);
  return [Math.floor(lo / s + 1e-6) * s, Math.ceil(hi / s - 1e-6) * s];
}

/** Dates: the coarsest calendar step that gives about `n` ticks, each named once. */
export function dateTicks(lo: number, hi: number, n: number, show: DateShow): Tick[] {
  if ((!isDay(lo - 400) && !isDay(lo + 400)) || (!isDay(hi - 400) && !isDay(hi + 400)) || !(hi >= lo)) return [];
  const span = hi - lo,
    out: Tick[] = [],
    utc = (y: number, m: number, d = 1) => Date.UTC(y, m, d) / 864e5;
  const push = (v: number, text: string) => {
    if (v >= lo - 1e-9 && v <= hi + 1e-9) out.push({ v, text });
  };
  // Over a few days a midnight is said by its day, and the hours stand between: "12:00", "4 Mar", "12:00".
  const named = (v: number, secs = false): string =>
    show === "moment" && Math.abs(v - Math.round(v)) < 1e-9
      ? `${day(Math.round(v)).getUTCDate()} ${month(day(Math.round(v)).getUTCMonth())}`
      : clock(v, secs);
  if (show === "moment" && span >= 2 && span < 7) {
    const h = [6, 12].find((k) => (span * 24) / k <= n + 0.5);
    if (h) {
      for (let i = Math.ceil((lo * 24) / h - 1e-6); i * h <= hi * 24 + 1e-6; i++) push((i * h) / 24, named((i * h) / 24));
      return out;
    }
  }
  if ((show === "time" || show === "moment") && span < 2) {
    const mins = span * 1440,
      s = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360].find((k) => mins / k <= n) ?? 720;
    if (mins / s < 1.5) {
      for (const k of [0.25, 0.5])
        if (mins / k <= n * 1.5) {
          for (let i = Math.ceil((lo * 1440) / k); i * k <= hi * 1440; i++) push((i * k) / 1440, clock((i * k) / 1440, true));
          return out;
        }
    }
    for (let i = Math.ceil((lo * 1440) / s - 1e-6); i * s <= hi * 1440 + 1e-6; i++) push((i * s) / 1440, named((i * s) / 1440));
    return out;
  }
  const a = day(lo),
    b = day(hi),
    y0 = a.getUTCFullYear(),
    y1 = b.getUTCFullYear(),
    months = (y1 - y0) * 12 + b.getUTCMonth() - a.getUTCMonth();
  // Six to nine weeks hold the first of one or two months, and a scale with one name on it, or none, says nothing.
  const firsts = Array.from({ length: months + 1 }, (_, k) => utc(y0, a.getUTCMonth() + k)).filter((d) => d >= lo - 1e-9 && d <= hi + 1e-9);
  if (span < 45 || (span < 100 && firsts.length < 3)) {
    const s = [1, 2, 7, 14].find((k) => span / k <= n) ?? (span < 45 ? 14 : 28);
    for (let d = Math.ceil(lo); d <= hi; d += s) {
      const t = day(d);
      push(d, `${t.getUTCDate()} ${month(t.getUTCMonth())}`);
    }
    return out;
  }
  if (show !== "year" && months / 1 <= n * 6) {
    const s = [1, 2, 3, 6].find((k) => months / k <= n) ?? 12;
    if (s < 12 && months < 30) {
      for (let k = 0; k <= months + s; k++) {
        const m = a.getUTCMonth() + k;
        if (m % s) continue;
        const y = y0 + Math.floor(m / 12);
        push(utc(y0, m), m % 12 === 0 ? String(y) : month(m % 12));
      }
      if (out.length > 1) return out;
      out.length = 0;
    }
  }
  const s = [1, 2, 5, 10, 20, 25, 50, 100].find((k) => (y1 - y0) / k <= n) ?? 200;
  for (let y = Math.ceil(y0 / s) * s; y <= y1 + 1; y += s) push(utc(y, 0), String(y));
  return out;
}
/** What a scale of dates leaves out of its own numbers: the year its days and months are in, or the day its hours are. */
export function undated(lo: number, hi: number, ts: readonly Tick[], show: DateShow | null): string {
  if (!show || show === "year" || !ts.length) return "";
  const hours = ts.every((t) => /^\d\d:\d\d/.test(t.text));
  if (!hours && ts.some((t) => /\b\d{4}$/.test(t.text))) return "";
  const [a, b] = [lo, hi].map((d) => (hours ? date(d, "day") : String(day(d).getUTCFullYear())));
  return a === b ? a! : `${a} to ${b}`;
}
/** A scale of dates by its name, where that says more than that they are dates, and by the year where its numbers don't. */
export const datesOf = (name: string, year: string): string =>
  [/^(?:dates?|days?|weeks?|months?|years?|quarters?|time|when)\b(?:\s*\([^)]*\))?$/i.test(name.trim()) ? "" : name, year].filter(Boolean).join(", ");
const clock = (d: number, secs: boolean) => {
  const s = Math.round((d - Math.floor(d)) * 86400),
    p = (k: number) => String(k).padStart(2, "0");
  return `${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}${secs ? `:${p(s % 60)}` : ""}`;
};

export const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b),
    k = s.length >> 1;
  return s.length ? (s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2) : NaN;
};
export const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
