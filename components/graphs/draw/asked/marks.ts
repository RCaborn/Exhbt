import { type Along, clockStep, clockText, clockTicks } from "@/lib/graphs/clock";
import { date, dateShow, number, unit as withUnit, type DateShow } from "../text";
import { dateTicks, mean, median, nice, ticks, type Tick } from "../scale";
import type { Box } from "../place";
import type { Graph, Layer, Scene, Shade } from "../scene";
import { near, titleOf } from "@/lib/graphs/forms/kit";
import { r1 } from "../marks";
import { headingUnit } from "@/lib/graphs/num";
import { written } from "@/lib/graphs/written";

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
/**
 * More lines than can each have a name beside them: the one or two that the finding is about stand out, and the rest are thin and faint, there to compare with. A
 * press on one of those still says whose it is.
 */
export const quietRows = (g: Graph): ReadonlySet<number> => {
  const dark = darkRows(g),
    n = names(g).length;
  return new Set(
    shapeOf(g) === "lines" && !frameOf(g) && n > 8 && dark.length ? Array.from({ length: n }, (_, r) => r).filter((r) => !dark.includes(r)) : [],
  );
};
/** The names across that are dark: the one of two sides the title is about, or the parts of a whole. */
export const darkSteps = (g: Graph): number[] =>
  setting<string[]>(g, "darkAt", [])
    .map((n) => steps(g).indexOf(n))
    .filter((k) => k >= 0);
/** What was there first: "Before", "Pre-test", "Start" beside "End". "Pre-packed" and "Start-ups" aren't. */
const EARLY = /^(?:before|baseline|start|pre)(?![\w-])|^pre-?(?:test|course|treatment|training|intervention)\b/i;
/** Whether the sides came one after the other: both say so, or one of them can be nothing else. "First class" beside "Second class" isn't. */
export const inTime = (g: Graph): boolean =>
  steps(g).every((n) => IN_TIME.test(n)) || steps(g).some((n) => /^(?:before|after|baseline)(?![\w-])/i.test(n));
/** Words before a number that make it what the other is held against: "against 6%", "than 2.3", "a target of 90". */
const HELD = /\b(?:against|than|from|versus|vs\.?|not|below|above|target|label|limit|planned|expected|predicted)\b[^.,;:\d]*$/i;
/**
 * Which of two or three sides is dark. Where the title gives one row's number on two sides, it is the one it says first and holds the other against: "48% of the track,
 * against 6% away from it". Of a before and an after it is what came of it. Of two sides that the title names it is the one that isn't held against the other: "The app
 * read higher than a goniometer", "Women outnumber men". Otherwise it is the side the finding is about, or the last.
 */
export const leadOf = (g: Graph): number => {
  const own = darkSteps(g)[0] ?? steps(g).length - 1;
  if (inTime(g)) {
    const early = steps(g).map((n) => EARLY.test(n));
    return early.length === 2 && early[0] !== early[1] ? (early[0] ? 1 : 0) : own;
  }
  const facts = new Map((g.r.facts ?? []).map((f) => [f.id, f.key ?? ""])),
    told = [...g.r.title.matchAll(/\{(F\d+)\}/g)].flatMap((m) => {
      const [, name, side] = /^v:(.*)\|([^|]*)$/.exec(facts.get(m[1]!) ?? "") ?? [],
        k = side === undefined ? -1 : steps(g).indexOf(side);
      return k < 0 ? [] : [{ name, k, held: HELD.test(g.r.title.slice(0, m.index)) }];
    }),
    [a, b] = told;
  if (a && b && a.name === b.name && a.k !== b.k && a.held !== b.held) return a.held ? b.k : a.k;
  // "The" of "The Fox" is in every other title.
  const words = steps(g).map((n): readonly string[] =>
    (n.toLowerCase().match(/\p{L}{3,}/gu) ?? []).filter((w) => !/^(?:the|and|for|not|are|was|all|own|our)$/.test(w)),
  );
  if (words.length !== 2) return own;
  // Each side by a word that only it has, wherever the title first says it.
  const [p, q] = words.map((l, k) => {
    const at = l.flatMap((w) =>
        words[1 - k]!.includes(w) ? [] : [new RegExp(`(?<!\\p{L})${w}(?!\\p{L})`, "iu").exec(g.r.title)?.index ?? Infinity],
      ),
      first = Math.min(Infinity, ...at);
    return first === Infinity ? null : { k, first, held: HELD.test(g.r.title.slice(0, first)) };
  });
  const chosen = darkSteps(g).length > 0;
  if (p && q) return p.held !== q.held ? (p.held ? q.k : p.k) : chosen ? own : p.first < q.first ? p.k : q.k;
  const one = p ?? q;
  return !one ? own : one.held ? 1 - one.k : chosen ? own : one.k;
};
/** Things whose order is their place in the world or in time: layers by depth, floors, the steps of a process. They stand as the student has them, and never by size. */
const PLACED = /^(?:(?:soil|rock|sediment) )?(?:layer|strat(?:um|a)|horizon|floor|storey|deck|tier|step|stage|phase|chapter|verse|scene)s?$/i;
export const inPlace = (g: Graph): boolean => PLACED.test(g.name("row").trim());
const BOUND =
  /\b(?:under|below|over|above|within|beyond|(?:less|more|fewer|greater|higher|lower) than|at (?:least|most)|up to|no more than|short of)\s*$/i;
/** The parts the title itself gives a number for, by row and step: "Over-55s spend 60% on Brand M; 18\u201324s 48% on Brand K" is of two of sixteen, and they alone are dark. */
export const toldParts = (g: Graph): ReadonlySet<string> => {
  // "A and B under 10%" gives a bound, and is about no part that happens to be 10%.
  const said = new Set([...g.r.title.matchAll(/\{(F\d+)\}/g)].filter((m) => !BOUND.test(g.r.title.slice(0, m.index))).map((m) => m[1]!));
  return new Set(g.r.facts.flatMap((f) => (said.has(f.id) && /^(?:share|v):/.test(f.key ?? "") ? [f.key!.replace(/^\w+:/, "")] : [])));
};
/** The parts whose own number stands in the title, in any of the wholes. One part has one shade in all of them. */
export const toldSteps = (g: Graph): number[] => {
  const told = toldParts(g);
  return steps(g).flatMap((_, k) => (names(g).some((n) => told.has(`${n}|${steps(g)[k]}`)) ? [k] : []));
};
export const partKey = (g: Graph, m: One): string => `${names(g)[m.row] ?? ""}|${steps(g)[m.at ?? -1] ?? ""}`;
export const shade = (g: Graph, row: number): Exclude<Shade, "ink" | "quiet"> => (darkRows(g).includes(row) ? "strong" : "soft");

export function marksOf(g: Graph): readonly One[] {
  const had = marked.get(g);
  if (had) return had;
  const made = markedOut(g);
  marked.set(g, made);
  return made;
}
/** Each graph's marks, worked out once: what a press says is read mark by mark, and a log of 5,000 readings has 5,000 of them. */
const marked = new WeakMap<Graph, readonly One[]>();
function markedOut(g: Graph): One[] {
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
export const clockOf = (g: Graph, along = false): Along | undefined => setting<Along | "">(g, along ? "clockAt" : "clock", "") || undefined;
/** Round numbers over a stretch of one of the two scales, as they are printed there. */
export const ticksOn = (g: Graph, lo: number, hi: number, n: number, along = false): Tick[] => {
  const as = clockOf(g, along);
  // Days are kept as numbers, and "20,140" along the bottom is nobody's day.
  if (along && g.col("at")?.type === "date") return dateTicks(lo, hi, n, dateShow(g.col("at")?.v ?? [lo, hi]));
  return as ? clockTicks(lo, hi, n, as) : ticks(lo, hi, n).map((t) => (along ? t : signed(g, t)));
};
/** A percentage or a sum of money keeps its sign on the scale: "£400", "60%". */
const SIGN = /^[%£$€]$/;
export const signed = (g: Graph, t: Tick): Tick => (SIGN.test(unitOf(g) ?? "") && t.text ? { ...t, text: withUnit(t.text, unitOf(g)) } : t);
/** A stretch out to the nearest of those numbers. */
export const niceOn = (g: Graph, lo: number, hi: number, n: number, along = false): [number, number] => {
  if (!clockOf(g, along) || lo === hi) return nice(lo, hi, n);
  const by = clockStep(lo, hi, n, clockOf(g, along));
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
/** One mark's number as the source has it ("57" beside "57.3"), and by `show` where code worked it out: for the table, and for what a press opens. */
export function exact(g: Graph, m: One, bare = false): string {
  if (g.col("v")?.type === "date" && m.v !== null) return date(m.v, dateShow(g.val("v")));
  const own = ownWords(g, m);
  // Eleven noughts after the point are no number a reader can take in.
  // Money has two figures after the point or none: "£405.80".
  const money = MONEY.test(unitOf(g) ?? "") && /\.\d$/.test(own) ? `${own}0` : inPowers(own);
  return own && !(isLog(g) && own.length > 7) ? withUnit(money, bare ? undefined : unitOf(g)) : m.v === null ? "" : show(g, m.v, bare);
}
const MONEY = /^[£$€]$/,
  ownWords = (g: Graph, m: One): string => (pooled(g) ? "" : (g.col("v")?.say?.[m.from[0]!] ?? ""));
/** One mark's number as the picture prints it: with the same decimals as every other there, where that takes nothing from any of them. */
export function said(g: Graph, m: One, bare = false): string {
  const dp = evenly(g);
  return dp === null || m.v === null ? exact(g, m, bare) : withUnit(number(m.v, dp), bare ? undefined : unitOf(g));
}
const evens = new WeakMap<Graph, { dp: number | null }>();
/**
 * How many decimals every number of the picture has, where the source wrote them unevenly: "16.8" beside "5.859". As many as the write-up mostly gives them. Null where
 * they are even already, and where that would say less or more than the source: two readings would print alike, one would move by a twentieth or land on the limit it is
 * held against, one ends in a half that rounds either way, a title's number is finer ("1.56 seconds" between 15.24 and 16.8), "34" would be "34.00", or "17.7" beside
 * "3.13" would have more figures than any of them has.
 */
function evenly(g: Graph): number | null {
  const had = evens.get(g);
  if (had) return had.dp;
  let dp: number | null = null;
  if (
    !pooled(g) &&
    !isLog(g) &&
    !clockOf(g) &&
    g.col("v")?.type !== "date" &&
    !MONEY.test(unitOf(g) ?? "") &&
    !["cloud", "dates"].includes(shapeOf(g))
  ) {
    const list = marksOf(g).flatMap((m) => (m.v === null ? [] : [{ v: m.v, text: exact(g, m, true) }])),
      after = (t: string): number => (t.split(".")[1] ?? "").length,
      figures = (t: string): number => t.replace(/\D/g, "").replace(/^0+/, "").length,
      most = Math.max(...list.map((q) => figures(q.text))),
      lim = limitOf(g),
      edges = lim ? [lim.low, lim.high] : [],
      d = setting(g, "dp", 0),
      keeps = ({ v, text }: (typeof list)[number]): boolean => {
        const to = Number(v.toFixed(d)),
          more = d - after(text);
        return (
          Math.abs(to - v) <= 0.05 * Math.abs(v) &&
          edges.every((e) => Math.sign(to - e) === Math.sign(v - e)) &&
          !(more === -1 && text.endsWith("5")) &&
          (more <= 0 || (more === 1 && figures(number(v, d)) <= most))
        );
      };
    if (
      new Set(list.map((q) => after(q.text))).size > 1 &&
      list.every((q) => /^\D?[\d,.]+$/.test(q.text) && keeps(q)) &&
      written(titleOf(g)).every((w) => w.dp <= d) &&
      new Set(list.map((q) => number(q.v, d))).size === new Set(list.map((q) => q.v)).size
    )
      dp = d;
  }
  evens.set(g, { dp });
  return dp;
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
const finest = new WeakMap<readonly (number | null)[], DateShow>();
/** How fine a list of days is, looked up once for each: a log of 5,000 readings is asked at every one of them. */
function fineness(v: readonly (number | null)[]): DateShow {
  const show = finest.get(v) ?? dateShow(v);
  finest.set(v, show);
  return show;
}
/** A place along the bottom in words: "FY2021", "-20", "14 Mar". */
export function place(g: Graph, at: number | null): string {
  const c = g.col("at");
  if (at === null || !c) return "";
  if (c.levels) return c.levels[at] ?? "";
  if (c.type === "date") return date(at, c.v ? fineness(c.v) : dateShow([]));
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
const sumOf = (g: Graph, row: number): number => marksOf(g).reduce((a, m) => a + (m.row === row ? (m.v ?? 0) : 0), 0);
/** What a number in front of it counts, up to the first plural: "140 students", "28 Year 9 pupils". "43 bus" and "18 plus" count nothing. */
const THINGS =
    /^\s+(?:year \d{1,2}\s+)?((?:[\p{L}'\u2019-]+\s+){0,3}?(?:(?!\p{L}*(?:ss|us|is)(?!\p{L}))[\p{L}'\u2019-]+s|people|men|women|children|staff|mice|sheep|fish))(?![\p{L}-])/iu,
  /** How long or how far something is: "12 weeks", "10 year olds" and "100 metres" are no number of things, unless the parts are measured in the same. */
  LENGTH = /^(?:second|minute|hour|day|night|week|weekend|fortnight|month|term|year|metre|meter|mile|yard|feet|foot|inch|inche|litre|liter|watt|volt|point)s?$/i;
/**
 * "All trees, 10,705": a whole that says its own number, where its parts on the page come to less. It has that number after "all", in front of what it counts, or at its
 * end after a comma, a colon or an equals sign or in brackets. The one in "Week 12", "Site 14" or "Aged 18 to 24" is part of its name, and a year is no number of trees.
 */
export const wholeSaid = (g: Graph): number | undefined => {
  const sum = sumOf(g, 0),
    name = names(g).length === 1 ? (names(g)[0] ?? "") : "";
  return written(name).find((q) => {
    if (q.unit || (q.v >= 1800 && q.v <= 2100 && !/,/.test(q.text)) || q.v <= sum || sum * 2 <= q.v) return false;
    const [before, after] = [name.slice(0, q.at), name.slice(q.end)],
      things = THINGS.exec(after)?.[1],
      long = !!things?.split(/\s+/).some((w) => LENGTH.test(w) && !new RegExp(`\\b${w.replace(/s$/i, "")}`, "i").test(g.name("v"))),
      counts = (!!things && !long) || /^\s+(?:in total|in all|altogether)(?!\p{L})/iu.test(after);
    if (/^\s*(?:the\s+)?$/i.test(before)) return counts;
    if (/^\s*(?:all|total)(?:\s+of)?(?:\s+the)?\s+$/i.test(before)) return !long;
    return (q.held || /[,:=(]\s*$/.test(before) || /\b(?:sample|survey|class|group|cohort|team|total)\s+of\s+$/i.test(before)) && (counts || /^\s*\)?\s*$/.test(after));
  })?.v;
};
/** What a part's share is a share of: that number, or what the parts add up to. A title with a share of its own has it of the parts. */
export const outOf = (g: Graph, row = 0): number => (/%/.test(titleOf(g)) ? undefined : wholeSaid(g)) ?? sumOf(g, row);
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
/** Words for a reading that isn't in the picture. */
const NOT_HERE =
    /\b(?:left (?:it |them |this |that |one )?(?:out|blank)|leaving (?:it |one )?out|exclud(?:ed|ing)|omitted|discarded|removed|missing|missed|no (?:reading|data|record|answer|result|sample|entry|count)s?|not (?:recorded|taken|read|measured|counted|used|included|available))\b/i,
  /** The ones that are said of other things as well. */ HAPPENS =
    /\b(?:missing|missed|exclud(?:ed|ing)|removed|discarded|no answers?|not (?:recorded|taken|read|measured|counted|used|included|available))\b/i,
  /** What may have become of one, or may only be a thing that happened there. */ LOST =
    /\b(?:spilt|spilled|spoil(?:t|ed)|leak(?:ed|y)?|lost|fail(?:ed|ure)|broke(?:n)?|burst|smashed|contaminated|dropped)\b/i,
  /** What a reading is called by anybody. */ READING =
    /^(?:readings?|values?|data|results?|records?|rows?|samples?|answers?|entr(?:y|ies)|counts?|pages?|points?|numbers?|measurements?|outliers?|days?|weeks?|months?|years?)$/i,
  STAYED = /\b(?:(?:still|kept|left|counted|included|stays?|stayed) in|kept)\b/i;
/**
 * A note about a reading that was left out, spilt or lost, whose place holds only what was kept. A pointer would say it of that mark, so the words stand under the picture
 * with the row and the place they are about. Null where the note is about something that is there, and where the line itself has a gap to point at.
 */
export function goneSaid(g: Graph): string | null {
  const text = g.r.note ? g.words(g.r.note) : "",
    gone = NOT_HERE.test(text);
  if (!(gone || LOST.test(text)) || STAYED.test(text)) return null;
  const all = marksOf(g),
    n = joined(g, all);
  if (!n || all.find((m) => m.k === n.m.k)?.v === null) return null;
  const real = (m: One): number => m.from.filter((i) => g.val("v")[i] !== null).length,
    fewer = pooled(g) && real(n.m) < Math.max(...all.filter((m) => m.row === n.m.row || shapeOf(g) !== "lines").map(real));
  // "Left out of the average" is said of a reading that is here to be seen.
  if (!pooled(g) && /\b(?:out of|excluded from|removed from|not (?:counted|used|included) in)\b/i.test(text)) return null;
  // "Temperature missing" at a score that is here tells of another thing than the score, and "Weir removed" of something that happened there.
  const verb = HAPPENS.exec(text),
    before = verb && /(\p{L}+) (?:(?:was|is|were|are) )?$/iu.exec(text.slice(0, verb.index))?.[1],
    about = before ? [before] : verb ? (text.slice(verb.index + verb[0].length).match(/\p{L}+/gu) ?? []) : [],
    own = `${g.name("v")} ${g.name("row")} ${setting(g, "readingIs", "")}`.toLowerCase();
  if (about.length && !fewer && !about.some((w) => READING.test(w) || (w.length > 2 && own.includes(w.toLowerCase().replace(/s$/, ""))))) return null;
  // The note's own number says which reading it is about, and that one is here.
  if (n.reading !== undefined && (!fewer || written(text).some((w) => Math.abs(w.v - g.val("v")[n.reading!]!) < 1e-9))) return null;
  // "Meter failed" at a line's one reading of that day may be what the reading shows. Behind an average with fewer readings than the others it is why.
  if (!gone && !fewer) return null;
  const where = [names(g).length > 1 ? names(g)[n.m.row] : "", ["lines", "pairs", "sides"].includes(shapeOf(g)) ? stepSaid(g, n.m.at) : ""].filter(
    (w): w is string => !!w && !text.includes(w),
  );
  return `${text.replace(/\.$/, "")}${fewer && where.length ? ` (${where.join(", ")})` : ""}.`;
}
/** A place along the bottom as it is said by itself: "3 hours", "14 March", "20 \u00b0C". */
export function stepSaid(g: Graph, at: number | null): string {
  const said1 = place(g, at);
  return !said1 || g.col("at")?.levels || g.col("at")?.type === "date" || !g.name("at")
    ? said1
    : withUnit(said1.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, ""), headingUnit(g.name("at")).unit);
}
/** The mark the note is joined to, or a reading behind it. Null when that mark isn't here, and then there is no note beside a mark. */
export function noted(g: Graph, all: readonly One[]): { m: One; reading?: number } | null {
  return goneSaid(g) === null ? joined(g, all) : null;
}
function joined(g: Graph, all: readonly One[]): { m: One; reading?: number } | null {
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
  // Its pointer keeps off every other dot wherever there is a place for that.
  if (![to.r + 2, 0].some((wide) => near(s, "finding", text, to, box, { far, max: Math.max(max, word / 0.7), wide }))) s.asides.push(text);
}
/** An upright line, open wherever words stand on it. */
export function downLine(s: Scene, layer: Layer, at: number, top: number, foot: number, cls: string): void {
  const shut = s.room.held
    .filter((h) => h.kind === "label" && h.x < at + 1 && h.x + h.w > at - 1 && h.y < foot && h.y + h.h > top)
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
