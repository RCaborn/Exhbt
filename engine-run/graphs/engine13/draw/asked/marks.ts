import { clockStep, clockText, clockTicks } from "../../clock";
import { date, dateShow, number, unit as withUnit } from "../text";
import { mean, median, nice, ticks, type Tick } from "../scale";
import type { Box } from "../place";
import type { Graph, Layer, Scene, Shade } from "../scene";
import { near } from "../../forms/kit";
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

export const setting = <T>(g: Graph, key: string, other: T): T => (g.r.set?.[key] as T | undefined) ?? other;
export const shapeOf = (g: Graph): Shape => setting<Shape>(g, "shape", "dots");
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
/** A number as the picture prints it, with the figures the write-up uses: "160 J", "0.72", "1.2e−3". */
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
  const money = /^[£$€]$/.test(unitOf(g) ?? "") && /\.\d$/.test(own) ? `${own}0` : own;
  return own && !(isLog(g) && own.length > 7) ? withUnit(money, bare ? undefined : unitOf(g)) : m.v === null ? "" : show(g, m.v, bare);
}
/** Far apart numbers are written with two figures each, and the very small as a calculator writes them. */
export function plain(v: number, dp: number, wide = false): string {
  const a = Math.abs(v);
  if (!a || !wide) return number(v, dp);
  if (a < 0.001)
    return v
      .toExponential(1)
      .replace(/-/g, "\u2212")
      .replace(/\.0(?=e)/, "");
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
