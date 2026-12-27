import { clockStep, clockText, clockTicks } from "@/lib/graphs/clock";
import { date, dateShow, number, unit as withUnit } from "../text";
import { mean, median, nice, ticks, type Tick } from "../scale";
import type { Box } from "../place";
import type { Graph, Layer, Scene, Shade } from "../scene";
import { near, titleOf } from "@/lib/graphs/forms/kit";
import { r1 } from "../marks";

/**
 * The marks of a graph drawn as it was asked for, worked out from its rows each time it is drawn, so that an edited cell reaches every word and line.
 *
 * The rows are long: one for each number. `name` is the thing compared, `at` its place along the bottom or which of its two numbers it is, `v` the number, and
 * `of` the whole it is a part of. Where `set.how` is "average" or "median" the rows are the readings, and a mark is the middle of those that share a name and a
 * place. A blank keeps its row, with nothing in `v`.
 */
export const SHAPES = ["lines", "dots", "pairs", "sides", "whole", "shares", "cloud", "dates"] as const;
export type Shape = (typeof SHAPES)[number];
export type One = {
  k: number;
  /** Which thing it is, among `names(g)`. */ row: number;
  /** Its place along the bottom: a number, a day, or which of `steps(g)` it is. */ at: number | null;
  v: number | null;
  of: number | null;
  /** The rows of the graph it was worked out from. */ from: number[];
};

export const setting = <T,>(g: Graph, key: string, other: T): T => (g.r.set?.[key] as T | undefined) ?? other;
export const shapeOf = (g: Graph): Shape => setting<Shape>(g, "shape", "dots");
/** "Before", "Year 2", "2021": names that say which of two came first. */
const IN_TIME =
  /^(?:before|after|pre|post|baseline|start|end|first|last|then|now)\b|\b(?:19|20)\d{2}\b|^(?:weeks?|days?|months?|years?|terms?|rounds?|sessions?|visits?)\b/i;
/** Two things side by side, of which neither came first, so that "less" is of the larger and "more" of the smaller. */
export const beside = (g: Graph): boolean =>
  shapeOf(g) === "sides" ||
  // Two rows of a list are side by side as well, unless they are what was there first and what came of it.
  (shapeOf(g) === "dots" && !g.r.set?.inOrder && !names(g).some((n) => IN_TIME.test(n))) ||
  (shapeOf(g) === "pairs" && /%\s+(?:\p{L}+\s+){0,3}(?:than|below|above)\b/iu.test(titleOf(g)));
export const how = (g: Graph): string => setting(g, "how", "");
export const pooled = (g: Graph): boolean => how(g) === "average" || how(g) === "median";
export const names = (g: Graph): string[] => g.col("name")?.levels ?? [];
/** The names across: the steps of a line where they are no numbers, the two sides, the parts of a whole. */
export const steps = (g: Graph): string[] => g.col("at")?.levels ?? [];
export const unitOf = (g: Graph): string | undefined => setting<string>(g, "unit", "") || undefined;
export const isLog = (g: Graph, both = false): boolean => (both ? /^(?:log both|along)$/ : /^log/).test(setting(g, "log", ""));
/** The rows of the picture that are dark, by their place in `names(g)`. */
export const darkRows = (g: Graph): number[] => (g.r.strongs ?? []).map((n) => names(g).indexOf(n)).filter((k) => k >= 0);
/** The names across that are dark: the one of two sides the title is about, or the parts of a whole. */
export const darkSteps = (g: Graph): number[] =>
  setting<string[]>(g, "darkAt", [])
    .map((n) => steps(g).indexOf(n))
    .filter((k) => k >= 0);
/** The parts the title itself gives a number for, by row and step: "Over-55s spend 60% on Brand M; 18\u201324s 48% on Brand K" is of two of sixteen, and they alone are dark. */
export const toldParts = (g: Graph): ReadonlySet<string> => {
  const said = new Set([...g.r.title.matchAll(/\{(F\d+)\}/g)].map((m) => m[1]!));
  return new Set(g.r.facts.flatMap((f) => (said.has(f.id) && /^(?:share|v):/.test(f.key ?? "") ? [f.key!.replace(/^\w+:/, "")] : [])));
};
export const partKey = (g: Graph, m: One): string => `${names(g)[m.row] ?? ""}|${steps(g)[m.at ?? -1] ?? ""}`;
export const shade = (g: Graph, row: number): Exclude<Shade, "ink" | "quiet"> => (darkRows(g).includes(row) ? "strong" : "soft");

export function marksOf(g: Graph): One[] {
  const row = g.col("name")?.v ?? new Array(g.n).fill(0),
    at = g.val("at"),
    v = g.val("v"),
    of = g.val("of");
  if (!pooled(g))
    return Array.from({ length: g.n }, (_, k) => ({ k, row: row[k] ?? 0, at: at[k] ?? null, v: v[k] ?? null, of: of[k] ?? null, from: [k] }));
  const all = new Map<string, One>();
  for (let i = 0; i < g.n; i++) {
    const key = `${row[i]}|${at[i]}`,
      had = all.get(key);
    if (had) had.from.push(i);
    else all.set(key, { k: all.size, row: row[i] ?? 0, at: at[i] ?? null, v: null, of: null, from: [i] });
  }
  for (const m of all.values()) {
    const is = m.from.flatMap((i) => (v[i] === null || v[i] === undefined ? [] : [v[i]!]));
    m.v = !is.length ? null : how(g) === "median" ? median(is) : mean(is);
  }
  return [...all.values()];
}
/** The marks of one thing, in the order they stand along the bottom. */
export const along = (g: Graph, all: readonly One[], row: number): One[] =>
  all.filter((m) => m.row === row && m.at !== null).sort((a, b) => a.at! - b.at!);

/** Whether the numbers are times, and which: "min" for minutes and seconds, "h" for hours and minutes. `along` asks it of a cloud's other scale. */
export const clockOf = (g: Graph, along = false): "min" | "h" | undefined =>
  setting<"min" | "h" | "">(g, along ? "clockAt" : "clock", "") || undefined;
/** Round numbers over a stretch of one of the two scales, as they are printed there. */
export const ticksOn = (g: Graph, lo: number, hi: number, n: number, along = false): Tick[] => {
  const as = clockOf(g, along);
  return as ? clockTicks(lo, hi, n, as) : ticks(lo, hi, n).map((t) => (along ? t : signed(g, t)));
};
/** A percentage or a sum of money keeps its sign on the scale: "£400", "60%". */
const SIGN = /^[%£$€]$/;
export const signed = (g: Graph, t: Tick): Tick => (SIGN.test(unitOf(g) ?? "") && t.text ? { ...t, text: withUnit(t.text, unitOf(g)) } : t);
/** A stretch out to the nearest of those numbers. */
export const niceOn = (g: Graph, lo: number, hi: number, n: number, along = false): [number, number] => {
  if (!clockOf(g, along) || lo === hi) return nice(lo, hi, n);
  const by = clockStep(lo, hi, n);
  return [Math.floor(lo / by + 1e-6) * by, Math.ceil(hi / by - 1e-6) * by];
};
/** A number as the picture prints it, with the figures the write-up uses: "160 J", "0.72", "1.2 \u00d7 10\u207b\u00b3". */
export function show(g: Graph, v: number, bare = false): string {
  const as = clockOf(g);
  if (as) return clockText(v, as, setting(g, "dp", 0) > 4);
  // Of a middle worked out in the thousands nobody reads the tenths.
  const dp = pooled(g) && Math.abs(v) >= 1000 ? 0 : setting(g, "dp", 0);
  return withUnit(plain(v, dp, isLog(g) || setting<string>(g, "upIs", "") === "tens"), bare ? undefined : unitOf(g));
}
/** One mark's number: as the source wrote it where it was copied ("57" beside "57.3"), and by `show` where code worked it out. */
export function said(g: Graph, m: One, bare = false): string {
  if (g.col("v")?.type === "date" && m.v !== null) return date(m.v, dateShow(g.val("v")));
  const own = pooled(g) ? "" : (g.col("v")?.say?.[m.from[0]!] ?? "");
  // Eleven noughts after the point are no number a reader can take in.
  // Money has two figures after the point or none: "£405.80".
  const money = /^[£$€]$/.test(unitOf(g) ?? "") && /\.\d$/.test(own) ? `${own}0` : inPowers(own);
  return own && !(isLog(g) && own.length > 7) ? withUnit(money, bare ? undefined : unitOf(g)) : m.v === null ? "" : show(g, m.v, bare);
}
const RAISED = "\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079";
/** "8.3e-4" is a calculator's way to write 8.3 \u00d7 10\u207b\u2074, and no reader's. */
export const inPowers = (t: string): string =>
  t.replace(
    /^([-\u2212]?\d+(?:\.\d+)?)[eE]([-+\u2212]?)0*(\d{1,3})(?=$|\s|%)/,
    (_, m: string, sign: string, n: string) =>
      `${m}\u00a0\u00d7\u00a010${/[-\u2212]/.test(sign) ? "\u207b" : ""}${[...n].map((d) => RAISED[Number(d)]!).join("")}`,
  );
/** Far apart numbers are written with two figures each, and the very small as a power of ten. */
export function plain(v: number, dp: number, wide = false): string {
  const a = Math.abs(v);
  if (!a || !wide) return number(v, dp);
  if (a < 0.001) return inPowers(v.toExponential(1).replace(/\.0(?=e)/, "")).replace(/^-/, "\u2212");
  const own = Math.max(0, 1 - Math.floor(Math.log10(a)));
  return number(v, Math.min(own, Math.max(dp, own)));
}
/** A place along the bottom in words: "FY2021", "-20", "14 Mar". */
export function place(g: Graph, at: number | null): string {
  const c = g.col("at");
  if (at === null || !c) return "";
  if (c.levels) return c.levels[at] ?? "";
  if (c.type === "date") return date(at, dateShow(c.v ?? []));
  const own = setting<string[]>(g, "stepsSaid", []),
    k = own.length ? (stepIn(g).get(at) ?? -1) : -1,
    as = clockOf(g, true);
  if (as) return clockText(at, as);
  if (own[k] !== undefined) return own[k]!;
  return yearSaid(g, at) ?? number(at, c.dp ?? 0);
}
/** A year is never written "1,580". */
export const yearSaid = (g: Graph, at: number): string | null =>
  Number.isInteger(at) && at >= 1000 && at < 2200 && /\byears?\b/i.test(g.name("at")) ? String(at) : null;

const stepsIn = new WeakMap<Graph, Map<number, number>>();
/** Which step each place is, worked out once for a graph: a picture can hold thousands of marks. */
const stepIn = (g: Graph): Map<number, number> => {
  const had = stepsIn.get(g) ?? new Map(stepValues(g).map((v, i) => [v, i]));
  stepsIn.set(g, had);
  return had;
};
/** Every place along the bottom, from the first to the last. */
export const stepValues = (g: Graph): number[] => [...new Set(g.val("at").filter((v): v is number => v !== null))].sort((a, b) => a - b);

/** The frame of the student's own graph of the same readings, where there is one (first.ts): the plot's width over its height, and what stood at the ends of its scales. */
export const frameOf = (g: Graph): { wide: number; along: [number, number]; up: [number, number] } | null => {
  const wide = setting(g, "wide", 0),
    [along, up] = ["along", "up"].map((k) => setting<number[]>(g, k, []));
  return wide && along!.length === 2 && up!.length === 2 ? { wide, along: along as [number, number], up: up as [number, number] } : null;
};

/** A share of its whole, as a percentage: one already, or a count out of its whole. */
export const share = (g: Graph, m: One): number | null => (m.v === null ? null : setting(g, "pct", false) ? m.v : m.of ? (100 * m.v) / m.of : null);
/** Where the limit stands: both ends the same for a line. */
export const limitOf = (g: Graph): { low: number; high: number; name: string; on: "values" | "across" } | null => {
  const low = setting<number | null>(g, "low", null),
    high = setting<number | null>(g, "high", null);
  return low === null || high === null ? null : { low, high, name: setting(g, "limit", ""), on: setting(g, "limitOn", "values") };
};
/**
 * The averages the finding speaks of, over the records they are averages of (asked-middle.ts), worked out from the rows as they stand. Of pairs there is one for each
 * side, over the rows that have every side. Of lines there is one for each stretch that was averaged. Beside the student's own graph there are none, as that one has none.
 */
export type Mid = { row: number; at: number | null; from: number; to: number; v: number; n: number; /** As the write-up gives it. */ is?: number };
export function midsOf(g: Graph): Mid[] {
  const as = setting<string>(g, "mid", "");
  if (!as || frameOf(g)) return [];
  const per = as === "overall" ? g.val("per") : null,
    middle = as === "median" ? median : mean,
    is1 = setting<number[]>(g, "midIs", []),
    all = marksOf(g).filter((m) => m.v !== null && m.at !== null);
  if (shapeOf(g) === "dots") {
    // Of a list there is one, over all of its rows.
    const v = marksOf(g).flatMap((m) => (m.v === null ? [] : [m.v]));
    return v.length < 2 || pooled(g) ? [] : [{ row: -1, at: null, from: 0, to: 0, v: middle(v), n: v.length, is: is1[0] }];
  }
  if (shapeOf(g) !== "lines") {
    const sides = steps(g).map((_, s) => new Map(all.filter((m) => m.at === s).map((m) => [m.row, m.v!]))),
      every = setting(g, "midAll", false),
      both = names(g).flatMap((_, r) => (sides.every((q) => q.has(r)) ? [r] : [])),
      own = sides.map((q) => (every ? [...q.values()] : both.map((r) => q.get(r)!)));
    return both.length < 2 || sides.length < 2 ? [] : own.map((l, s) => ({ row: -1, at: s, from: s, to: s, v: middle(l), n: l.length, is: is1[s] }));
  }
  const [of, from, to] = [setting<string[]>(g, "midOf", []), setting<number[]>(g, "midFrom", []), setting<number[]>(g, "midTo", [])],
    v = g.val("v"),
    marks = setting(g, "midMarks", false);
  return of
    .flatMap((name, i): Mid[] => {
      const row = names(g).indexOf(name),
        own = all.filter((m) => m.row === row && m.at! >= from[i]! - 1e-9 && m.at! <= to[i]! + 1e-9),
        is =
          marks || !pooled(g)
            ? own.map((m) => m.v!)
            : own.flatMap((m) => m.from.flatMap((k) => (v[k] === null || v[k] === undefined ? [] : [v[k]!])));
      return row < 0 || own.length < 2
        ? []
        : [
            {
              row,
              at: null,
              from: Math.min(...own.map((m) => m.at!)),
              to: Math.max(...own.map((m) => m.at!)),
              v: per ? together(own.flatMap((m) => m.from.map((k) => [v[k] ?? null, per[k] ?? null] as const))) : middle(is),
              n: is.length,
              is: is1[i],
            },
          ];
    })
    .filter((q) => !Number.isNaN(q.v));
}
/** The rate of a whole stretch: all of the one over all of the other. NaN where a row has no number to divide by. */
function together(l: readonly (readonly [number | null, number | null])[]): number {
  const real = l.filter(([v]) => v !== null),
    all = real.reduce((a, [, u]) => a + (u ?? NaN), 0);
  return all ? real.reduce((a, [v, u]) => a + v! * (u ?? NaN), 0) / all : NaN;
}
/** One of those averages as it is printed, with the decimals the write-up gives it: "14.2". One that ends on a five is rounded the way the write-up rounds it, while the rows still give it. */
export const midSaid = (g: Graph, q: Mid, bare = false): string => {
  const dp = setting(g, "midDp", setting(g, "dp", 0)),
    v = q.is !== undefined && Math.abs(q.is - q.v) <= 0.5 * 10 ** -dp + 1e-9 ? q.is : q.v;
  return withUnit(plain(v, dp, isLog(g)), bare ? undefined : unitOf(g));
};
/** How far the second average is from the first, with its sign: "+2.5°". Only where the write-up gives that and neither of the two. */
export const midGap = (g: Graph, mids: readonly Mid[]): string => {
  const [a, b] = mids;
  if (!setting(g, "midGap", false) || !a || !b) return "";
  const v = b.v - a.v,
    said = withUnit(plain(Math.abs(v), setting(g, "midDp", 0)), unitOf(g));
  return v < 0 ? `\u2212${said}` : `+${said}`;
};
/** "average", "median", or "overall" of the rate of a whole stretch. */
export const midWord = (g: Graph): string => setting<string>(g, "mid", "average");
/** The same beside its number: "14.2 on average", "19.1% overall". */
export const midBeside = (g: Graph): string => (midWord(g) === "average" ? "on average" : midWord(g));
/** Which part of its line an average is of: "1 to 5", "Jan to Mar 2025". */
export const midPart = (g: Graph, q: Mid): string =>
  q.at !== null ? (steps(g)[q.at] ?? "") : q.from === q.to ? place(g, q.from) : `${place(g, q.from)} to ${place(g, q.to)}`;
/** Whose average it is, in words: "Before", "Talk partners first, 6 to 10". */
export const midName = (g: Graph, q: Mid): string => [q.row >= 0 ? names(g)[q.row] : "", midPart(g, q)].filter(Boolean).join(", ");
/** The mark the note is joined to, or a reading behind it. Null when that mark isn't here, and then there is no note. */
export function noted(g: Graph, all: readonly One[]): { m: One; reading?: number } | null {
  if (!g.r.note) return null;
  const row = names(g).indexOf(setting(g, "noteRow", "")),
    at = setting<number | null>(g, "noteAt", null),
    reading = setting(g, "noteReading", -1),
    m = reading >= 0 ? all.find((q) => q.from.includes(reading)) : all.find((q) => q.row === row && (at === null || q.at === at));
  // A note on a blank ("still going on") stands at the number its row does have.
  if (m && m.v === null) {
    const beside = all.filter((q) => q.row === m.row && q.v !== null);
    if (["pairs", "sides"].includes(shapeOf(g))) return beside.length ? { m: beside.at(-1)! } : null;
    // On a line it stands in the gap, half way between the readings on each side of it.
    const [a, b] = [
      beside.filter((q) => q.at! < m.at!).sort((p, q) => q.at! - p.at!)[0],
      beside.filter((q) => q.at! > m.at!).sort((p, q) => p.at! - q.at!)[0],
    ];
    return shapeOf(g) === "lines" && m.at !== null && a && b ? { m: { ...m, v: (a.v! + b.v!) / 2 } } : null;
  }
  if (!m || m.v === null) return null;
  return reading < 0 ? { m } : g.val("v")[reading] === null ? null : { m, reading };
}

/**
 * Readings that lie on one another: answers from 1 to 5, or tokens given in whole numbers. Each place then has one dot, its area the number of readings there, so that
 * 118 answers don't look like five. Null where nearly all of them stand by themselves, and beside the student's own graph.
 */
export type Crowd = { /** How many lie on one place, by row, step and value. */ n: ReadonlyMap<string, number>; most: number };
const crowds = new WeakMap<Graph, { is: Crowd | null }>();
export function crowd(g: Graph): Crowd | null {
  const had = crowds.get(g);
  if (had) return had.is;
  let is: Crowd | null = null;
  if (pooled(g) && !frameOf(g)) {
    const n = new Map<string, number>(),
      at = g.val("at"),
      row = g.col("name")?.v ?? [],
      real = g.val("v").flatMap((v, i) => (v === null ? [] : [{ v, i }]));
    for (const q of real) n.set(crowdKey(row[q.i] ?? 0, at[q.i] ?? null, q.v), (n.get(crowdKey(row[q.i] ?? 0, at[q.i] ?? null, q.v)) ?? 0) + 1);
    const most = Math.max(0, ...n.values());
    if (real.length >= 12 && n.size <= real.length * 0.6 && most > 2) is = { n, most };
  }
  crowds.set(g, { is });
  return is;
}
export const crowdKey = (row: number, at: number | null, v: number): string => `${row}|${at ?? ""}|${v}`;
/** Those dots: each spot once, the size of its count, none larger than `rm`. */
export function crowded(
  s: Scene,
  tone: "soft" | "strong",
  spots: readonly { x: number; y: number; n: number }[],
  most: number,
  rm: number,
  r0: number,
): void {
  const by = new Map<number, [number, number][]>(),
    one = Math.min(r0, rm / Math.sqrt(most));
  for (const q of spots) by.set(q.n, [...(by.get(q.n) ?? []), [q.x, q.y]]);
  for (const [n, pts] of by) faint(s, tone, pts, one * Math.sqrt(n));
}

/** Many small faint marks: the readings behind the averages. */
export function faint(s: Scene, tone: "soft" | "strong", pts: [number, number][], r: number): void {
  if (!pts.length) return;
  s.marks("marks", tone, pts, r);
  s.parts.marks.push(`<g class="gx-faded">${s.parts.marks.pop()!}</g>`);
  for (const [x, y] of pts) s.room.dot(x, y);
}

/** The note's words beside its mark, whole and clear of every other mark. Where the picture has no room for them they stand behind the press. */
export function noteAt(s: Scene, g: Graph, to: { x: number; y: number; r: number }, box: Box, far: number, max: number): void {
  // A tile has room for the marks, their names and their numbers.
  if (!s.words || s.tall) return;
  const text = g.words(g.r.note),
    // The narrowest try is seven tenths of the widest, and its longest word has to fit that.
    word = Math.max(...text.split(/\s+/).map((w) => s.m(w, s.tag, "r"))) + 4;
  if (!near(s, "finding", text, to, box, { far, max: Math.max(max, word / 0.7) })) s.asides.push(text);
}
/** An upright line, open wherever words stand on it. */
export function downLine(s: Scene, layer: Layer, at: number, top: number, foot: number, cls: string): void {
  const shut = s.room.held
    .filter((h) => h.kind === "label" && h.x < at + 3 && h.x + h.w > at - 3 && h.y < foot && h.y + h.h > top)
    .sort((a, b) => a.y - b.y);
  let from = top,
    d = "";
  for (const h of shut) {
    if (h.y - 1 > from + 6) d += `M${r1(at)} ${r1(from)}V${r1(h.y - 1)}`;
    from = Math.max(from, h.y + h.h + 1);
  }
  if (foot > from + (from > top ? 6 : 0)) d += `M${r1(at)} ${r1(from)}V${r1(foot)}`;
  if (d) s.line(layer, d, cls);
}
