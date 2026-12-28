import { isAll, isRest, type Numbers } from "./asked-numbers";
import { type AskedPlan, bare, type Cant, isCant, listed } from "./asked-plan";
import { fromFile, rowsAre } from "./asked-file";
import { leftInView } from "./left-said";
import { fromRows } from "./asked-rows";
import { against } from "./asked-axes";
import { has } from "./col";
import { mean, median } from "@/components/graphs/draw/scale";
import { number } from "@/components/graphs/draw/text";
import { measured } from "./measure";
import { isUnit, squash } from "./num";
import type { Paper } from "./paper";
import type { Grid } from "./read";
import type { Source } from "./recipe";
import type { Made } from "./stages-made";
import type { Col, Table } from "./table";
import { meanings } from "./traced";
import { cellNumbers, type Written, written } from "./written";

/**
 * Numbers that a plan types and no source prints: "5.02" for the average of three jars on day 1. Haiku worked them out in its head, so they are looked for as code would
 * work them out: under the row's name and the place's name, one way for all of them. Where that gives every one to its own decimals they are the file's, and the graph is
 * drawn with the readings behind them. Where it doesn't, the graph is refused as before.
 *
 * How sure is that? Take numbers that have nothing to do with a file. One typed as 5.02, in a set that runs from 3.72 to 6.04, falls on what a column happens to give once
 * in 232 tries, the steps between the smallest and the largest. The first of them sets where the scale lies, so of m different numbers m - 1 are such a test, and their
 * chances multiply. Every way that is tried is another chance to be fooled, so the ways count against it. A match stands only where all of that together leaves less than
 * one chance in ten thousand (SURE): four different numbers of three figures do it after a hundred ways, and "6" and "2" never do, whatever the file says.
 */
export type Proven = { n: Numbers; made: Made };
const SURE = 4;

/* ---------------- 1. the file as names and numbers ---------------- */

/** A column, or what is worked out from one or several of them, row by row. */
type Given = {
  name: string;
  /** What it is called, for the notes. */ say: string;
  at: (i: number) => number[];
  also?: string;
  made?: Made;
  unit?: string;
  /** These are compass bearings, which are averaged round the circle. */ round?: boolean;
};
/** A column that names rows: what each of its values may be called. */
type Key = { say: string; col: Col; of: string[]; kinds: string[]; letters?: true };
type View = { t: Table; keys: Key[]; Y: { c: Col; nums: (i: number) => number[] }[]; rows: number[] };

/** The tables that numbers can be worked out from. A file whose cells hold lists of readings, "[2058, 2222, 2141]", is one as well. */
function views(paper: Paper): View[] {
  const all = [...paper.m.tables.filter((t) => !t.made && t.n > 1)].sort((a, b) => Number(!!a.joined) - Number(!!b.joined));
  return [...all.map(viewOf), ...paper.grids.flatMap((g) => listsIn(g) ?? [])];
}
function viewOf(t: Table): View {
  const rows = Array.from({ length: t.n }, (_, i) => i),
    cols = t.cols.filter((c) => !c.made && !c.errorOf && c.raw.length),
    keys = cols.flatMap((c): Key[] => {
      const of = c.raw.map((r) => squash(r)),
        kinds = [...new Set(of.filter(Boolean))];
      if (!kinds.length || kinds.length > 400) return [];
      const key: Key = { say: heading(c), col: c, of, kinds },
        // "A1", "A2" and "A3" are three jars of A.
        first = of.map((s) => /^(\p{L}{1,12})[\s_-]?\d{1,3}(?!\d)/u.exec(s)?.[1] ?? ""),
        letters = [...new Set(first.filter(Boolean))];
      return letters.length > 1 && letters.length < kinds.length && of.every((s, i) => !s || first[i])
        ? [key, { say: `first letter of \u201c${heading(c)}\u201d`, col: c, of: first, kinds: letters, letters: true }]
        : [key];
    });
  return {
    t,
    keys,
    rows,
    Y: cols.flatMap((c) => (c.num && c.type !== "date" && !counting(c) ? [{ c, nums: (i: number) => (has(c, i) ? [c.num![i]!] : []) }] : [])),
  };
}
/** The row numbers of a list are nothing measured. */
const counting = (c: Col): boolean => c.raw.length > 5 && c.num!.every((v, i) => i === 0 || v === c.num![i - 1]! + 1);
function listsIn(g: Grid): View | null {
  const LIST = /^\[\s*-?\d[\d.eE+\s,-]*\]$/,
    [head, ...cells] = g.cells;
  if (!head || cells.length < 2 || !cells.some((r) => r.some((c) => LIST.test(squash(c))))) return null;
  const cols = head.map(
      (name, k): Col => ({ name: squash(name), short: squash(name), type: "label", dp: 0, raw: cells.map((r) => squash(r[k] ?? "")), gaps: 0 }),
    ),
    lists = cols.filter((c) => c.raw.some((r) => LIST.test(r)) && c.raw.every((r) => !r || LIST.test(r))),
    t = { id: "", from: g.from, n: cells.length, cols, left: [], keep: new Uint8Array(cells.length).fill(1), notes: [], rowName: "row" } as Table;
  return {
    ...viewOf(t),
    Y: lists.map((c) => ({ c, nums: (i) => (c.raw[i] ? c.raw[i]!.slice(1, -1).split(",").map(Number).filter(Number.isFinite) : []) })),
  };
}
const heading = (c: Col): string => squash(c.say ?? c.name).replace(/_/g, " ");

/* ---------------- 2. names ---------------- */

const LESS = new Set(
  "the and for with from per each all our its this that one two mean means average averages median medians total totals sum number".split(" "),
);
type Words = { w: string[]; n: string[] };
/** "Day 1" is the word day and the number 1, and so is "D1". */
function wordsIn(s: string): Words {
  const t = squash(s).replace(/(\d),(?=\d{3}(?!\d))/g, "$1"),
    n = (t.match(/(?<![\d.])\d+(?:\.\d+)?/g) ?? []).map((q) => String(Number(q))),
    w = (t.match(/\p{L}+/gu) ?? []).filter((q) => q.length > 1 || /\p{Lu}/u.test(q)).map((q) => q.toLowerCase());
  return { w: w.filter((q) => !LESS.has(q)), n };
}
const stem = (w: string): string => (w.length > 3 ? w.replace(/(?:ies|es|s|y)$/, "") : w);
/** How many of a value's words are the name's, each word of the name used once: "W London" is "West London", and "Batch B" no "Batch A". */
function shared(name: readonly string[], value: readonly string[]): number {
  const free = [...name],
    left = [...value];
  for (const same of [
    (n: string, v: string) => stem(n) === stem(v),
    (n: string, v: string) => Math.min(n.length, v.length) > 3 && (stem(n).startsWith(stem(v)) || stem(v).startsWith(stem(n))),
    (n: string, v: string) => v.length < 3 && n.length > 2 && n.startsWith(v),
  ])
    for (const v of [...left]) {
      const k = free.findIndex((n) => same(n, v));
      if (k < 0) continue;
      free.splice(k, 1);
      left.splice(left.indexOf(v), 1);
    }
  return value.length - left.length;
}
/** How surely one of a value's names is the name a plan gives: 0 where they have nothing in common, or where their numbers differ. */
function fit(name: string, says: readonly string[]): number {
  const a = wordsIn(name);
  return Math.max(
    0,
    ...says.map((s) => {
      if (bare(s) === bare(name)) return 3;
      const b = wordsIn(s);
      if (b.n.length && a.n.length && b.n.join(" ") !== a.n.join(" ")) return 0;
      const both = shared(a.w, b.w),
        few = Math.min(a.w.length, b.w.length);
      // A bare number is "Week 3" or "0.5 m" where nothing else has that number.
      if (!few) return b.n.length && a.n.length ? 1.5 : 0;
      const part = both / few;
      return part < 0.6 ? 0 : part + both / (a.w.length + b.w.length - both) + (b.n.length && a.n.length ? 0.5 : 0);
    }),
  );
}
const REST = /^(?:(?:all|the)\s+)*(?:others?|rest|remaining|remainder|everything else|something else|all else)\b/i;
/** "Aged 20 to 39", "50 or over", "under 20". */
function band(s: string): [number, number] | null {
  const t = squash(s),
    two = /(\d+(?:\.\d+)?)\s*(?:-|\u2013|to|and)\s*(\d+(?:\.\d+)?)/.exec(t),
    one = /(\d+(?:\.\d+)?)/.exec(t);
  if (two) return [Number(two[1]), Number(two[2])];
  if (!one) return null;
  if (/\+|\bor (?:over|more|older|above)|\band (?:over|above)|\bplus\b/i.test(t)) return [Number(one[1]), Infinity];
  return /\b(?:under|below|less than|younger than)\b/i.test(t) ? [0, Number(one[1]) - 1] : null;
}
/**
 * Which of a list of things each name means, by what those are called. Every name has to be plainly one of them, and no two the same one. "Other 20 codes" is all the
 * things that no other name means, and "Aged 20 to 39" the two bands of ten years that it covers.
 */
function meantBy(names: readonly string[], things: readonly { says: readonly string[] }[]): number[][] | null {
  const rest = names.findIndex((n) => REST.test(n) || isRest(n)),
    plain = (leave: number): number[][] | null => {
      const got = names.map((n, k) => {
        if (k === leave) return -1;
        const s = things.map((t) => fit(n, t.says)),
          top = Math.max(...s);
        return top > 0 && s.filter((q) => q > top - 1e-9).length === 1 ? s.indexOf(top) : -1;
      });
      if (got.some((g, k) => g < 0 && k !== leave) || new Set(got).size < got.length) return null;
      if (leave < 0) return got.map((g) => [g]);
      const free = things.map((_, i) => i).filter((i) => !got.includes(i)),
        said = Number(/\d+/.exec(names[leave]!)?.[0] ?? free.length);
      return free.length > 1 && said === free.length ? got.map((g, k) => (k === leave ? free : [g])) : null;
    };
  return (rest >= 0 ? plain(rest) : null) ?? plain(-1);
}
/** What the codes of a file stand for: its own key, and "at 1.5% (A), 2.5% (B) and 3.5% (C) salt" in the write-up. */
function callings(paper: Paper): (code: string) => string[] {
  const to = meanings(paper.grids, paper.text),
    // "at 1.5% (A), 2.5% (B) and 3.5% (C) salt": what stands in front of each short thing in brackets.
    before = new Map<string, string[]>();
  for (const m of paper.text.matchAll(/\(\s*(\p{L}[\p{L}\p{N}]{0,3})\s*\)/gu)) {
    const said = squash(
      paper.text
        .slice(Math.max(0, m.index - 80), m.index)
        .split(/[(),;:\n]|\.(?!\d)|\b(?:and|or|at|with|of|is|was|were|had|has)\b/i)
        .at(-1)!,
    );
    if (said.length > 1) before.set(m[1]!, [...(before.get(m[1]!) ?? []), said]);
  }
  return (code) => [code, ...(to.get(code.toLowerCase()) ?? []), ...(before.get(code) ?? [])];
}

/* ---------------- 3. one way for all of them ---------------- */

type How = "each" | "average" | "median" | "sum" | "count" | "smallest" | "largest";
const DONE: Record<How, (l: readonly number[], rows: number) => number> = {
  each: (l) => (l.length === 1 ? l[0]! : NaN),
  average: (l) => mean([...l]),
  median: (l) => median([...l]),
  sum: (l) => l.reduce((a, b) => a + b, 0),
  count: (_, rows) => rows,
  smallest: (l) => Math.min(...l),
  largest: (l) => Math.max(...l),
};
/** The cells to prove, by row and place, and the names they stand under. */
type Block = { rows: readonly string[]; across: readonly string[]; want: readonly (readonly (Written | null)[])[] };
const called = (b: Block, i: number, j: number): string => [b.rows[i], b.across[j]].filter(Boolean).join(", ");
type Way = {
  view: View;
  how: How;
  /** The rows of the file behind each cell, and the numbers they hold. */
  cells: (readonly number[] | null)[][];
  note: string[];
  /** Which rows of the file count. */ kept: readonly number[];
  /** How many were left out. */ left: number;
  /** The columns that name the cells. */ by: readonly (Col | undefined)[];
  /** The same numbers without some more of the rows. */ without: (gone: ReadonlySet<number>) => number[][];
  made: Made;
};
/** Rows that may have been left out: by the person's own word, or as the one value of one column. */
type Leave = { gone: ReadonlySet<number>; note: string; col?: Col };

const near = (v: number, w: Written): boolean => Math.abs(v - w.v) <= 0.5000001 * 10 ** -w.dp;
/** How far a match of all these numbers is from chance, in tens: 4 is one in ten thousand. */
function weight(want: readonly (Written | null)[]): number {
  const all = want.filter((w): w is Written => !!w),
    kinds = [...new Set(all.map((w) => w.v))],
    step = 10 ** -Math.max(...all.map((w) => w.dp)),
    span = (Math.max(...kinds) - Math.min(...kinds)) / step;
  return kinds.length > 1 && span > 1 ? (kinds.length - 1) * Math.log10(span) : 0;
}

/** Everything a cell's numbers can be read from, one entry for each way: a column, two or more of them added up, or one divided by another. */
function measuresOf(v: View, text: string): Given[] {
  const Y = v.Y,
    one = Y.map(({ c, nums }): Given => ({ name: c.name, say: `\u201c${heading(c)}\u201d`, at: nums, unit: c.unit, round: isBearing(c, text) })),
    same = (l: typeof Y): boolean => new Set(l.map(({ c }) => c.unit ?? "")).size === 1,
    added = (l: typeof Y): Given => ({
      name: l.map(({ c }) => c.name).join("+"),
      say: listed(
        l.map(({ c }) => `\u201c${heading(c)}\u201d`),
        8,
      ),
      also: "added up",
      made: "sum",
      unit: l[0]!.c.unit,
      at: (i) => {
        const n = l.flatMap(({ nums }) => nums(i));
        return n.length ? [n.reduce((a, b) => a + b, 0)] : [];
      },
    }),
    whole = (l: typeof Y) => l.every(({ c }) => c.num && c.raw.every((_, i) => !has(c, i) || c.num![i]! >= 0)),
    sums: Given[] = [];
  if (Y.length <= 14)
    for (let a = 0; a < Y.length; a++)
      for (let b = a + 1; b < Y.length; b++) {
        if (same([Y[a]!, Y[b]!]) && whole([Y[a]!, Y[b]!])) sums.push(added([Y[a]!, Y[b]!]));
        const run = Y.slice(a, b + 1);
        if (b > a + 1 && b < a + 9 && same(run) && whole(run)) sums.push(added(run));
      }
  const bases: Given[] = Y.map(({ c, nums }) => ({ name: c.name, say: `\u201c${heading(c)}\u201d`, at: nums })),
    // "Grid line A", "Grid line B" and "Grid line C" are three goes at one reading.
    goes = new Map<string, typeof Y>();
  for (const y of Y) {
    const k = y.c.name
      .replace(/\([^)]*\)/g, " ")
      .replace(/(?<!\p{L})\p{Lu}(?!\p{L})|\d+(?:\.\d+)?/gu, "#")
      .toLowerCase();
    if (k.includes("#")) goes.set(k, [...(goes.get(k) ?? []), y]);
  }
  for (const l of goes.values())
    if (l.length > 1 && l.length < 13)
      bases.push({
        name: l.map(({ c }) => c.name).join("|"),
        say: listed(
          l.map(({ c }) => `\u201c${heading(c)}\u201d`),
          3,
        ),
        ...(same(l) ? { unit: l[0]!.c.unit } : {}),
        at: (i) => l.flatMap(({ nums }) => nums(i)),
      });
  const rates = bases.flatMap((b) =>
    Y.length > 12
      ? []
      : Y.filter(({ c }) => !b.name.split("|").includes(c.name)).flatMap(({ c, nums }) =>
          [1, 100].map(
            (times): Given => ({
              name: `${b.name}/${c.name}`,
              say: b.say,
              also: `divided by \u201c${heading(c)}\u201d${times === 1 ? "" : ", times 100"}`,
              made: "rate",
              at: (i) => {
                const u = nums(i)[0];
                return u ? b.at(i).map((x) => (x / u) * times) : [];
              },
            }),
          ),
        ),
  );
  return [...one, ...bases.slice(Y.length), ...sums, ...rates];
}

const MEAN = /\b(?:means?|averages?)\b/i,
  MEDIAN = /\bmedians?\b/i;
/**
 * Which sums the plan's own word for the numbers allows. "Mean pH" is no median, however near the two lie, "total" no average, and nothing is the largest reading unless
 * the measure says so, for nobody could tell from the picture.
 */
function howsFor(measure: string): readonly How[] {
  const m = MEAN.test(measure),
    d = MEDIAN.test(measure);
  if (m !== d) return m ? ["average"] : ["median"];
  if (/\b(?:largest|highest|greatest|longest|peak|max(?:imum)?)\b/i.test(measure)) return ["each", "largest"];
  if (/\b(?:smallest|lowest|shortest|min(?:imum)?)\b/i.test(measure)) return ["each", "smallest"];
  // A share is no count of rows, and neither is anything with a unit.
  if (PART_OF.test(measure) || isUnit(unitSaid(measure) ?? "")) return ["each", "average", "median", "sum"];
  return /\b(?:totals?|sums?|altogether|number of|how many|counts?)\b/i.test(measure)
    ? ["each", "sum", "count"]
    : ["each", "average", "median", "sum", "count"];
}

const IN_TOTAL =
    /\b(?:totals?|sums?|takings|revenue|turnover|sold|raised|collected|altogether|together|combined|number|count\p{L}*|how many|how much|all|both|whole)\b/iu,
  PART_OF = /%|\bper\s?cent|\bpercentage|\bshares?\b|\bproportion|\bout of\b/i,
  EACH_OF = /\bper\b|\/|\brat(?:es?|ios?)\b|\bfor (?:each|every)\b|\b(?:density|speed|pace|yield|factor|relative|times)\b/i;
/** Two units that code knows, and that aren't the same: a column in mm under a measure in cm. */
const clash = (a?: string, b?: string): boolean => !!a && !!b && isUnit(a) && isUnit(b) && against(a, b) !== 1;
const unitSaid = (measure: string): string | undefined => measure.split(/\.\s+/).flatMap((t) => measured(t).unit ?? [])[0];
/** "ht" is height, "wt" weight and "temp" temperature. */
const cutShort = (v: string, n: string): boolean =>
  v.length < 5 && v[0] === n[0] && [...v].reduce((at, q) => (at < 0 ? at : n.indexOf(q, at) < 0 ? -1 : n.indexOf(q, at) + 1), 0) > 0;
/**
 * Whether the plan's measure can be these numbers. Widths are no heights, however well they fit: where the measure has a word of another column's heading, and this column
 * has a word that the measure lacks, it is the other column that is meant. Numbers in mm are none in cm. One column divided by another is a rate or a share only under a
 * measure that says so, and two columns added up need a word for it too.
 */
function named(g: Given, v: View, measure: string): boolean {
  const said = wordsIn(measure).w,
    of = (c: Col) => wordsIn(`${c.short} ${c.alias ?? ""} ${c.say ?? ""}`.replace(/_/g, " ")).w,
    // One letter is short for too many words, and "Swatch B" is no "Swatch A".
    is = (w: string) => (w.length > 1 ? said.filter((q) => shared([q], [w]) || cutShort(w, q)) : said.filter((q) => q === w)),
    used = g.name.split(/[|+/]/),
    own = v.Y.filter(({ c }) => used.includes(c.name)).flatMap(({ c }) => of(c)),
    mine = new Set(own.flatMap(is));
  if (g.made !== "rate" && clash(unitSaid(measure), g.unit)) return false;
  if (g.made === "rate" && !(g.also!.endsWith("100") ? PART_OF : new RegExp(`${EACH_OF.source}|${PART_OF.source}`, "i")).test(measure)) return false;
  if (g.made === "sum" && !IN_TOTAL.test(measure)) return false;
  // "FY2023" is no column of 2021.
  const years = wordsIn(measure).n,
    dated = (c: Col) => wordsIn(c.name).n.filter((q) => years.includes(q)).length;
  if (used.length === 1 && v.Y.some(({ c }) => c.name !== g.name && dated(c) > 0) && !v.Y.some(({ c }) => c.name === g.name && dated(c) > 0))
    return false;
  return (
    (own.length > 0 && own.every((w) => is(w).length > 0)) ||
    !v.Y.some(
      ({ c }) =>
        !used.includes(c.name) &&
        of(c)
          .flatMap(is)
          .some((q) => !mine.has(q)),
    )
  );
}

/** The rows that each name of an axis stands for in a view, by a column of names; or the measured columns, where each name is a column of its own. */
type Axis = { key?: Key; rows?: number[][]; ys?: number[]; note?: string };
function axesOf(v: View, names: readonly string[], says: (code: string) => string[], measure: string): Axis[] {
  if (names.length === 1) return oneName(v, names[0]!, says, measure);
  const out: Axis[] = [],
    before = names.map((n) => wordsIn(n).w);
  for (const k of v.keys) {
    if (k.kinds.length < names.length) continue;
    // "Day 1" is the 1 under "day", and not the 1 under "oven".
    const heads = (c: Col) => before.every((w) => w.length > 0 && shared(w, wordsIn(heading(c)).w) > 0);
    if (k.kinds.every((q) => !wordsIn(q).w.length) && !heads(k.col) && v.t.cols.some((c) => c !== k.col && heads(c))) continue;
    const things = k.kinds.map((q) => ({ says: says(q) })),
      to = meantBy(names, things) ?? bands(names, k.kinds);
    if (!to) continue;
    const of = new Map<string, number[]>(k.kinds.map((q) => [q, []]));
    k.of.forEach((q, i) => of.get(q)?.push(i));
    const codes = to.every((l) => l.length === 1) && to.some((l, j) => !fit(names[j]!, [k.kinds[l[0]!]!])),
      rest = to.findIndex((l) => l.length > 1);
    out.push({
      key: k,
      rows: to.map((l) => l.flatMap((q) => of.get(k.kinds[q]!)!).sort((a, b) => a - b)),
      ...(codes
        ? { note: `In the file ${listed(to.map((l, j) => `\u201c${k.kinds[l[0]!]!}\u201d is ${names[j]!}`))}.` }
        : rest >= 0 && REST.test(names[rest]!)
          ? { note: `\u201c${names[rest]!}\u201d is every other ${k.say}, taken together.` }
          : {}),
    });
  }
  const to = meantBy(
    names,
    v.Y.map(({ c }) => ({ says: [c.name, heading(c), ...(c.alias ? [c.alias] : []), ...says(c.name).slice(1)] })),
  );
  if (to?.every((l) => l.length === 1)) out.push({ ys: to.map((l) => l[0]!) });
  return out;
}
/**
 * One name alone: "Novices" is the rows of the novices where a column has them, and never everybody. "All runners", or a name that no column has, is every row, and in
 * that second case the note says so.
 */
function oneName(v: View, name: string, says: (code: string) => string[], measure: string): Axis[] {
  if (!name || isAll(name)) return [{ rows: [v.rows] }];
  const own1 = wordsIn(name).w,
    // "M" may be men, and is nothing in "Requests we could not meet".
    long = (q: string) => says(q).filter((s) => own1.length < 2 || wordsIn(s).w.some((w) => w.length > 2));
  const own = v.keys.flatMap((k): Axis[] => {
    const to = k.letters
      ? null
      : meantBy(
          [name],
          k.kinds.map((q) => ({ says: long(q) })),
        );
    if (!to) return [];
    const q = k.kinds[to[0]![0]!]!;
    return [{ rows: [k.of.flatMap((o, i) => (o === q ? [i] : []))], note: `\u201c${name}\u201d is the rows where ${k.say} is \u201c${q}\u201d.` }];
  });
  if (own.length) return own;
  // A row called by what is measured is nobody's name.
  return [{ rows: [v.rows], ...(shared(wordsIn(measure).w, own1) ? {} : { note: `\u201c${name}\u201d is every row of the file.` }) }];
}
/** Names that are bands of a number, each covering whole bands of the file's: "Aged 20 to 39" is "20-29" and "30-39". */
function bands(names: readonly string[], kinds: readonly string[]): number[][] | null {
  const own = kinds.map(band),
    to = names.map((n) => {
      const b = band(n);
      return b ? own.flatMap((o, i) => (o && o[0] >= b[0] && o[1] <= b[1] ? [i] : [])) : [];
    });
  const whole = to.every((l, j) => {
    const b = band(names[j]!);
    return !!b && l.length && Math.min(...l.map((i) => own[i]![0])) === b[0] && Math.max(...l.map((i) => own[i]![1])) === b[1];
  });
  // "n/s" among ten bands of ages is nobody's band.
  return whole && own.filter(Boolean).length * 3 >= own.length * 2 && new Set(to.flat()).size === to.flat().length ? to : null;
}

/** One view with what it has under the names of a block, which is the same whatever rows are left out. */
type Look = { v: View; R: Axis[]; A: Axis[]; G: Given[]; only: Leave[] };
/** "Average height in strong wind" is of the rows with "strong" under "wind", and of no others. Every name on an axis may say it too. */
function onlyThose(v: View, said: readonly string[]): Leave[] {
  return v.keys.flatMap((k) => {
    if (k.letters || k.kinds.length < 2 || k.kinds.length > 13) return [];
    const own = k.kinds.filter((q) => said.some((t) => saysWord(q, t)));
    if (own.length !== 1) return [];
    return [
      {
        gone: new Set(k.of.flatMap((q, i) => (q === own[0] ? [] : [i]))),
        note: `Only the rows where \u201c${k.say}\u201d is \u201c${own[0]}\u201d count.`,
        col: k.col,
      },
    ];
  });
}
/** Every way of getting a block out of one view, and the first that gives all of its numbers. `tried` counts them, whether they fit or not. */
function waysIn({ v, R, A, G, only }: Look, b: Block, measure: string, left: Leave, tried: { n: number; near?: string }, text: string): Way[] {
  const hows = howsFor(measure),
    out: Way[] = [],
    asked = b.want.flatMap((l, i) => l.flatMap((w, j): [number, number, Written][] => (w ? [[i, j, w]] : [])));
  for (const r of R)
    for (const a of A) {
      if ((r.ys && a.ys) || (r.key && r.key.col === a.key?.col) || (left.col && [r.key?.col, a.key?.col].includes(left.col))) continue;
      // What the measure says of the rows holds in every way, but where an axis has that column already.
      const mine = only.filter((l) => ![r.key?.col, a.key?.col].includes(l.col)),
        leave: Leave = mine.length
          ? { gone: new Set([left, ...mine].flatMap((l) => [...l.gone])), note: [left, ...mine].flatMap((l) => l.note || []).join(" ") }
          : left,
        stay = (l: readonly number[]) => (leave.gone.size ? l.filter((i) => !leave.gone.has(i)) : l);
      if ((r.ys ?? a.ys)?.some((k) => clash(unitSaid(measure), v.Y[k]!.c.unit))) continue;
      const at = b.rows.map((_, i) =>
          b.across.map((_, j) => {
            const x = r.rows?.[r.ys ? 0 : i] ?? v.rows,
              y = a.rows?.[a.ys ? 0 : j] ?? v.rows;
            if (x === v.rows || y === v.rows) return stay(x === v.rows ? y : x);
            const in1 = new Set(y);
            return stay(x.filter((q) => in1.has(q)));
          }),
        ),
        columns = r.ys ?? a.ys,
        ways: (Given | null)[] = columns ? [{ name: "", say: "", at: () => [] }] : [...G, null];
      for (const g of ways) {
        const used = g?.name.split(/[|+/]/) ?? [],
          turns = columns ? columns.every((k) => isBearing(v.Y[k]!.c, text)) : g?.round;
        if (used.includes(r.key?.col.name ?? "\n") || used.includes(a.key?.col.name ?? "\n")) continue;
        const read = (i: number, j: number): readonly number[] => {
            const f = columns ? v.Y[columns[r.ys ? i : j]!]!.nums : g?.at,
              rows = at[i]![j]!;
            return f ? rows.flatMap(f) : rows;
          },
          cells = at.map((l) => l.map((): readonly number[] | null => null));
        for (const how of hows) {
          // With no column to measure there are only rows to count.
          if ((how === "count") !== !g) continue;
          tried.n++;
          let hit = 0,
            miss = 0,
            off = "";
          for (const [i, j, w] of asked) {
            if (miss > (left.gone.size ? 0 : 1)) break;
            const c = (cells[i]![j] ??= read(i, j)),
              is = c.length ? (turns && how === "average" ? roundMean(c) : DONE[how](c, c.length)) : NaN;
            if (near(is, w)) hit++;
            else {
              miss++;
              off = Number.isNaN(is) ? "" : `${w.text}, given for ${called(b, i, j)}, should be ${number(is, w.dp)}`;
            }
          }
          if (miss === 1 && hit > 3 && off && !left.gone.size) tried.near ??= off;
          if (miss) continue;
          const single = !!g && asked.every(([i, j]) => cells[i]![j]!.length === 1);
          // A lone reading is itself, and no average of the file's, though the column may hold averages.
          if (single && how !== "each" && hows.length > 1) continue;
          const did = single && how !== "count" ? "each" : how;
          const made: Made = g?.made ?? (how === "smallest" || how === "largest" ? "each" : single && how !== "count" ? "each" : how);
          out.push({
            view: v,
            how: did,
            cells,
            kept: at.flat(2),
            left: leave.gone.size,
            by: [r.key?.col, a.key?.col],
            without: (gone) =>
              at.map((l, i) =>
                l.map((rows, j) => {
                  const f = columns ? v.Y[columns[r.ys ? i : j]!]!.nums : g?.at,
                    stays = rows.filter((q) => !gone.has(q)),
                    c = f ? stays.flatMap(f) : stays;
                  return c.length ? (turns && how === "average" ? roundMean(c) : DONE[how](c, c.length)) : NaN;
                }),
              ),
            made,
            note: noteOf(v, did, g, columns, [r, a], leave),
          });
        }
      }
    }
  return out;
}
const SAID: Record<How, string> = {
  each: "",
  average: "average",
  median: "median",
  sum: "total",
  count: "number",
  smallest: "smallest",
  largest: "largest",
};
/** How they were worked out, in words for the press on the picture. */
function noteOf(v: View, how: How, g: Given | null, columns: readonly number[] | undefined, axes: readonly Axis[], leave: Leave): string[] {
  const keys = axes.flatMap((a) => (a.key ? [`\u201c${a.key.letters ? heading(a.key.col) : a.key.say}\u201d`] : [])),
    by = keys.length ? `, for each ${keys.join(" and ")}` : "",
    of = columns ? "one column of the file" : (g?.say ?? ""),
    said =
      how === "count"
        ? "how many rows the file has"
        : how === "each"
          ? columns
            ? "a cell of the file"
            : `${of}${g?.made === "sum" ? " added up," : g?.made === "rate" ? ` ${g.also},` : ""} in one row of the file`
          : g?.made === "sum"
            ? how === "sum"
              ? `${of} added up over the rows of the file`
              : `the ${SAID[how]} of ${of} added up`
            : `the ${SAID[how]} of ${of}${columns ? "" : " in the file"}${g?.made === "rate" ? `, each ${g.also}` : ""}`;
  return [
    `Each number is ${said}${how === "each" ? "" : by}.`,
    ...axes.flatMap((a) => (a.note ? [a.note] : [])),
    ...(leave.note ? [leave.note] : []),
  ];
}

/** "A2 redo" under "A2" is the same jar measured again, and an average of three jars has three readings. Both ways are tried, this one first. */
function secondGoes(v: View): Leave[] {
  return v.keys.flatMap((k) => {
    const rows = k.letters ? k.col.raw.flatMap((r, i) => (k.col.raw.some((q) => squash(q) && squash(r).startsWith(`${squash(q)} `)) ? [i] : [])) : [];
    return rows.length
      ? [{ gone: new Set(rows), note: `Left out: ${listed(rows.map((i) => `\u201c${squash(k.col.raw[i]!)}\u201d`))}, measured a second time.` }]
      : [];
  });
}
/** Rows to try without: those the person says they left out, all together or one by one, and then the one value of any one column. */
function leavesOf(v: View, text: string): Leave[] {
  const left = [...new Set(v.t.left.map((l) => l.row))],
    of = (rows: readonly number[]): Leave => ({
      gone: new Set(rows),
      note: `${number(rows.length)} ${rows.length === 1 ? "row is" : "rows are"} left out, as the write-up says.`,
    });
  return [
    ...(left.length ? [of(left)] : []),
    ...(left.length > 1 && left.length < 7 ? left.map((r) => of([r])) : []),
    ...oneValue(v.t).filter((l) => !ofAPart(l, text)),
  ];
}
/** One value of one column, or the rows with nothing in it, where less than half of the rows have it. */
export function oneValue(t: Table): (Leave & { col: Col; value: string })[] {
  return t.cols.flatMap((c) => {
    if (c.made || !c.raw.length || c.type === "date") return [];
    const of = new Map<string, number[]>();
    c.raw.forEach((r, i) => (of.get(squash(r)) ?? of.set(squash(r), []).get(squash(r))!).push(i));
    if (of.size < 2 || of.size > 13) return [];
    return [...of].flatMap(([value, rows]) =>
      rows.length * 2 < t.n
        ? [
            {
              gone: new Set(rows),
              col: c,
              value,
              note: `Left out: ${number(rows.length)} ${rows.length === 1 ? "row" : "rows"} ${value ? `where \u201c${heading(c)}\u201d is \u201c${value}\u201d` : `with nothing under \u201c${heading(c)}\u201d`}.`,
            },
          ]
        : [],
    );
  });
}

/** The one way that gives every number of a block, or null; `near` is the line on the only number that fails, where all the others are borne out. */
function wayOf(
  b: Block,
  all: readonly View[],
  says: (code: string) => string[],
  measure: string,
  text: string,
  title: string,
): Way | { near: string } | null {
  const w = weight(b.want.flat()),
    tried: { n: number; near?: string } = { n: 0 },
    sure = () => w - Math.log10(Math.max(1, tried.n)) >= SURE;
  if (w < SURE) return null;
  const looks = all.flatMap((v): Look[] => {
    const R = axesOf(v, b.rows, says, measure),
      A = R.length ? axesOf(v, b.across, says, measure) : [],
      only = A.length ? onlyThose(v, [measure, title, ...[b.rows, b.across].flatMap((l) => inAll(l) ?? [])]) : [];
    return A.length ? [{ v, R, A, G: measuresOf(v, text).filter((g) => named(g, v, measure)), only }] : [];
  });
  for (const look of looks)
    for (const leave of [...secondGoes(look.v), { gone: new Set<number>(), note: "" }]) {
      const got = waysIn(look, b, measure, leave, tried, text);
      if (got.length && sure()) return got[0]!;
    }
  for (const look of looks) {
    // After so many ways no match could count as sure any more.
    const got = leavesOf(look.v, text).flatMap((l) => (sure() ? waysIn(look, b, measure, l, tried, text).slice(0, 1) : [])),
      kinds = new Set(got.map((g) => g.kept.join()));
    // Two different sets of rows that both do it leave nobody sure which of them was left out.
    if (got.length && kinds.size === 1 && sure()) return got[0]!;
  }
  return tried.near && sure() ? { near: tried.near } : null;
}

/* ---------------- 4. parts of a whole, and steps of a log ---------------- */

/**
 * A screening log has a column for each step, "dup", "ti", "ab" and "ft", with what became of each record there. The parts of such a whole are one value of one column
 * each. They are proven where no row of the file is in two of them, together they are all of its rows, and each stands under the name of its own step.
 */
function stepsOf(names: readonly string[], want: readonly (Written | null)[], v: View): { note: string } | null {
  if (names.length < 3 || want.some((w) => !w || w.dp) || want.reduce((a, w) => a + w!.v, 0) !== v.t.n) return null;
  const sets = v.keys
      .filter((k) => !k.letters && k.kinds.length < 13)
      .flatMap((k) => k.kinds.map((q) => ({ k, q, rows: new Set(k.of.flatMap((o, i) => (o === q ? [i] : []))) }))),
    said = names.map((n, j) => {
      const l = sets.filter((s) => s.rows.size === want[j]!.v),
        own = l.filter((s) => heads(s.k.col.name, n));
      return { l: own.length ? own : l, own: !!own.length };
    });
  // One of them may be what comes out at the end, "Included", which no column is called by.
  if (said.some((s) => !s.l.length) || said.filter((s) => !s.own).length > 1) return null;
  const fits: (typeof sets)[] = [];
  const go = (j: number, got: typeof sets, used: ReadonlySet<number>): void => {
    if (fits.length > 1) return;
    if (j === names.length) {
      fits.push(got);
      return;
    }
    for (const s of said[j]!.l) if (![...s.rows].some((r) => used.has(r))) go(j + 1, [...got, s], new Set([...used, ...s.rows]));
  };
  go(0, [], new Set());
  if (fits.length !== 1) return null;
  return {
    note: `Each number is how many rows of the file have one value: ${listed(
      fits[0]!.map((s, j) => `${names[j]!} is \u201c${s.q}\u201d under \u201c${heading(s.k.col)}\u201d`),
      8,
    )}.`,
  };
}
/** Whether a short heading is a name cut short: "ti" of "Out at title", "ft" of "Out at full text", "dup" of "Duplicates removed". */
function heads(head: string, name: string): boolean {
  const h = head.toLowerCase().replace(/[^a-z]/g, ""),
    w = name.toLowerCase().match(/[a-z]+/g) ?? [];
  return (
    h.length > 1 &&
    (w.some((q) => q.length > 2 && (q.startsWith(h) || h.startsWith(stem(q)))) ||
      w.some(
        (_, i) =>
          w
            .slice(i, i + h.length)
            .map((q) => q[0])
            .join("") === h,
      ))
  );
}

/** A part of each group and the group itself, both out of one file: how many gave one answer, or what the bands that a name covers come to. */
function sharesOf(b: Block, partName: string, all: readonly View[], says: (code: string) => string[]): { note: string[] } | null {
  const w = weight(b.want.flat());
  let tried = 0,
    got: { note: string[] } | null = null;
  if (w < SURE || b.want.some((r) => !r[0] || !r[1])) return null;
  for (const v of all)
    for (const r of axesOf(v, b.rows, says, partName)) {
      if (!r.key || !r.rows) continue;
      for (const k of v.keys) {
        if (k.col === r.key.col || k.letters) continue;
        const one = k.kinds.map((q) => fit(partName, says(q))),
          top = Math.max(...one),
          // The answer that the part is called by, or the bands it covers.
          part = bands([partName], k.kinds)?.[0] ?? (top > 0 && one.filter((q) => q === top).length === 1 ? [one.indexOf(top)] : null);
        if (!part) continue;
        const kinds = new Set(part.map((q) => k.kinds[q]!));
        for (const y of [null, ...v.Y]) {
          if (y && (y.c === k.col || y.c === r.key.col)) continue;
          const of = (l: readonly number[]): number => (y ? l.reduce((a, i) => a + (y.nums(i)[0] ?? 0), 0) : l.length);
          // Those who gave no answer may be counted in the whole or not.
          const none = k.of.some((q) => !q) ? [""] : [];
          for (const out of [null, ...none, ...k.kinds.filter((q) => !kinds.has(q))]) {
            tried++;
            const held = r.rows.map((l) => (out === null ? l : l.filter((i) => k.of[i] && k.of[i] !== out)));
            if (!held.every((l, i) => near(of(l), b.want[i]![1]!) && near(of(l.filter((q) => kinds.has(k.of[q]!))), b.want[i]![0]!))) continue;
            got ??= {
              note: [
                `Each part is ${y ? `\u201c${heading(y.c)}\u201d in the file` : "how many rows of the file there are"} where \u201c${k.say}\u201d is ${listed(
                  [...kinds].map((q) => `\u201c${q}\u201d`),
                  8,
                )}${y && kinds.size > 1 ? ", added up" : ""}, for each \u201c${r.key.say}\u201d.`,
                ...(out === null
                  ? []
                  : [
                      `Left out of the whole: rows with ${[...(none.length ? ["nothing"] : []), ...(out ? [`\u201c${out}\u201d`] : [])].join(" or ")} under \u201c${k.say}\u201d.`,
                    ]),
              ],
            };
          }
        }
      }
    }
  return got && w - Math.log10(Math.max(1, tried)) >= SURE ? got : null;
}

/* ---------------- 5. the join with the plan ---------------- */

/** More readings than this behind the averages, and the averages stand alone. */
const READINGS = 600;
const typed = (raw: string): Written | null => (squash(raw) ? (cellNumbers(raw)[0] ?? written(raw)[0] ?? null) : null);

/**
 * The numbers of a plan that typed some which no source prints, with how they were worked out; or the reason it can't be drawn, which names the one number that fails where
 * all the others are borne out. Null where nothing is proven, and the plan is refused as it was.
 */
export function workedOut(p: AskedPlan, paper: Paper, cant: string): { n: Numbers; made?: Made; dp?: number } | Cant | null {
  if (!/ is nowhere in the source\./.test(cant) || p.kind === "dates") return null;
  const across =
      p.kind === "dots" ? [""] : p.kind === "shares" && !p.across.length ? ["Part", "Whole"] : p.across.length ? p.across.map(squash) : [""],
    rows = p.rows.map((r) => squash(r.name)),
    want = p.rows.map((r) => across.map((_, j) => typed(r.values[j] ?? ""))),
    all = views(paper),
    says = callings(paper),
    measure = `${p.measure}. ${across.join(". ")}`;
  if (new Set(rows.map(bare)).size < rows.length || new Set(across.map(bare)).size < across.length) return null;
  /** The plan again, with these cells in the source as a table that code has made. */
  const with1 = (cells: (i: number, j: number) => boolean, from: Source): Numbers | null => {
    const grid: Grid = {
        name: "",
        from,
        cells: [
          ["", ...across.map((a) => a || squash(p.measure))],
          ...p.rows.map((r, i) => [rows[i]!, ...across.map((_, j) => (cells(i, j) ? squash(r.values[j] ?? "") : ""))]),
        ],
        at: rows.map((_, i) => i + 1),
        n: rows.length + 1,
      },
      // The proven table stands for the file it was worked out from, where "Oven 1" is a row that has a 1.
      whence = JSON.stringify(from),
      n = fromRows(p, { ...paper, grids: [grid, ...paper.grids.filter((g) => from.kind === "typed" || JSON.stringify(g.from) !== whence)] });
    return isCant(n) ? null : n;
  };
  const file: Source = { kind: "typed", file: "" },
    untold = (w: Way): boolean => w.how === "sum" && !IN_TOTAL.test(p.measure) && w.cells.flat().some((c) => (c?.length ?? 0) > 1);
  if (p.kind === "shares") {
    const got = sharesOf({ rows, across, want }, across[0]!, all, says),
      n = got && with1(() => true, file);
    return n ? { n: { ...n, notes: got.note }, made: "share" } : null;
  }
  const b: Block = { rows, across, want },
    way = p.kind === "cloud" ? null : wayOf(b, all, says, measure, paper.text, p.title);
  if (way && "near" in way) return { cant: `${way.near}, as the file has it. Every other number is worked out from the file.` };
  if (way) {
    if (untold(way) && p.kind !== "whole")
      return { cant: `Each number is a total of the file's rows, and the measure "${squash(p.measure)}" doesn't say so. Call it a total.` };
    const n = with1(() => true, way.view.t.from),
      late = way.left && countsAll(p, [way.view.t.n], way.kept.length);
    if (late) return late;
    const theirs = way.how === "each" ? null : theirsWithout(way, b, paper.text);
    if (theirs) return theirs;
    if (!n) return null;
    n.notes = [
      ...(way.left
        ? leftInView({
            of: way.view.t.n,
            rows: way.left,
            blank: 0,
            noun: rowsAre(p.file.rowIs, way.view.t, [{ is: way.view.t.cols[0]!.raw.map((_, i) => ({ i, k: 0, row: 0, at: 0 })) }], paper.text)
              .readingIs,
          })
        : []),
      ...way.note,
    ];
    n.from = way.view.t.from;
    const dp = n.dp,
      of = (k: number) => way.cells[Math.floor(k / across.length)]![k % across.length] ?? null,
      total = way.cells.flat().reduce((a, c) => a + (c?.length ?? 0), 0),
      prints = n.v.every((v, k) => v === null || number(DONE[way.how](of(k)!, 0), dp) === number(v, dp));
    if ((way.how !== "average" && way.how !== "median") || p.kind === "whole" || total > READINGS || !prints) return { n, made: way.made, dp };
    // Every reading stands behind its average, as it does where a plan names the file.
    const each = n.v.flatMap((v, k) => (v === null ? [{ k, v: null }] : of(k)!.map((q): { k: number; v: number | null } => ({ k, v: q })))),
      { said: _, ...bare1 } = n;
    return {
      n: {
        ...bare1,
        row: each.map((e) => n.row[e.k]!),
        ...(n.at ? { at: { ...n.at, v: each.map((e) => n.at!.v[e.k]!) } } : {}),
        v: each.map((e) => e.v),
        dp: Math.max(dp, ...each.map((e) => (e.v === null ? 0 : figuresIn(e.v)))),
        how: way.how,
      },
      made: way.made,
      dp,
    };
  }
  // One row of parts, or a list of them: what is left of the whole, or the steps of a log.
  const flat =
    rows.length === 1 && across.length > 2
      ? { names: across, want: want[0]!, side: 1 }
      : across.length === 1
        ? { names: rows, want: want.map((r) => r[0]!), side: 0 }
        : null;
  if (flat && p.kind !== "lines") {
    for (const v of all) {
      const s = stepsOf(flat.names, flat.want, v),
        n = s && with1(() => true, v.t.from);
      if (n) return { n: { ...n, notes: [s.note], from: v.t.from }, made: "count" };
    }
  }
  // Each of several measures in its own way: a gain copied from the table beside how many children there were in both groups.
  if (across.length < 2) return null;
  const ways = across.map((a, j) => {
      const w = wayOf(
        { rows, across: [""], want: want.map((r) => [r[j]!]) },
        all,
        says,
        p.kind === "cloud" ? a : `${a}. ${p.measure}`,
        paper.text,
        p.title,
      );
      return w && !("near" in w) && !untold({ ...w, how: IN_TOTAL.test(a) ? "each" : w.how }) ? w : null;
    }),
    // An average beside a median would be two measures under one name.
    mixed = p.kind !== "cloud" && new Set(ways.flatMap((w) => (w ? [w.how] : []))).size > 1,
    n = ways.some(Boolean) && !mixed ? with1((_, j) => !!ways[j], file) : null;
  if (!n) return null;
  return {
    n: {
      ...n,
      notes: [
        ...n.notes,
        ...ways.flatMap((w, j) =>
          w && !(w.how === "each" && w.made === "each") ? w.note.map((t) => t.replace(/^Each number is/, `\u201c${across[j]}\u201d is`)) : [],
        ),
      ],
    },
  };
}
const figuresIn = (v: number): number => Math.min(6, (String(Number(v.toFixed(6))).split(".")[1] ?? "").length);

/* ---------------- 6. the rows that the write-up counts ---------------- */

const OUT =
  /\b(?:not|never|weren.t|wasn.t|aren.t)\s+(?:\p{L}+\s+){0,2}(?:scored|counted|included|used|kept|measured|marked|analysed|analyzed)\b|\b(?:left|leave|leaving|taken|took|threw|thrown|struck)\s+(?:\p{L}+\s+){0,3}out\b|\b(?:exclud|remov|ignor|omit|discard|skipp|delet)\p{L}*|\b(?:was|were|been|be|i|we|have|had) dropped\b|\bapart from\b/iu;
type Cell = { name: string; step: string; v: number };
/** What the picture says of each thing: its count, its average, its share in percent. */
function cellsOf(n: Numbers, share: boolean): Cell[] {
  const own = new Map<string, number[]>();
  n.v.forEach((v, i) => {
    const of = n.of?.[i],
      is = v === null ? null : share && !n.pct ? (of ? (v / of) * 100 : null) : v,
      k = `${n.row[i]}|${n.at?.steps ? n.at.v[i] : ""}`;
    if (is !== null) own.set(k, [...(own.get(k) ?? []), is]);
  });
  return [...own].map(([k, l]) => {
    const [r, a] = k.split("|");
    return { name: n.names[Number(r)]!, step: a ? n.at!.steps![Number(a)]! : "", v: n.how === "median" ? median(l) : mean(l) };
  });
}
/** The numbers that the write-up has beside the names of each cell, and which of a set of cells those bear out. */
function besideOf(now: readonly Cell[], text: string, share: boolean, adds: boolean) {
  const prints = (v: number, w: Written) => 0.5 * 10 ** -w.dp <= 0.06 * Math.abs(w.v) && number(v, w.dp) === number(w.v, w.dp),
    sentences = text
      .split(/(?<=[.!?])\s+(?=[\p{Lu}\d(])|\n+/u)
      .map((s) => ({ s, words: wordsIn(s).w, w: written(s).filter((w) => !share || w.unit === "%") })),
    all = sentences.flatMap((s) => s.w),
    names = (words: readonly string[], name: string): boolean => {
      const own = wordsIn(name).w;
      return own.length > 0 && shared(words, own) * 2 > own.length;
    },
    beside = now.map((c) =>
      sentences.filter((s) => names(s.words, c.name) && (!c.step || names(s.words, c.step) || s.w.length >= now.length)).flatMap((s) => s.w),
    ),
    right = (l: readonly Cell[]): boolean[] => [
      ...l.map((c, k) => beside[k]!.some((w) => prints(c.v, w))),
      ...(adds && l.length > 1
        ? [
            all.some(
              (w) =>
                w.v >= 10 &&
                prints(
                  l.reduce((a, q) => a + q.v, 0),
                  w,
                ),
            ),
          ]
        : []),
    ];
  return { sentences, all, beside, right, prints };
}
/**
 * Averages that a plan typed may be the file's to the last decimal, and still not the student's: the write-up has 15.6 for madder, without the four that boiled over. Then
 * the plan is refused, and the reason says which rows the write-up is without.
 */
function theirsWithout(way: Way, b: Block, text: string): Cant | null {
  const cells = (v: (i: number, j: number) => number): Cell[] => b.rows.flatMap((r, i) => b.across.map((a, j) => ({ name: r, step: a, v: v(i, j) }))),
    now = way.without(new Set()),
    { beside, right } = besideOf(
      cells((i, j) => now[i]![j]!),
      text,
      false,
      way.how === "sum" || way.how === "count",
    ),
    before = right(cells((i, j) => now[i]![j]!));
  if (!beside.some((l) => l.length) || before.every(Boolean)) return null;
  for (const leave of oneValue(way.view.t)) {
    if (way.by.includes(leave.col) || ofAPart(leave, text)) continue;
    const then = way.without(leave.gone),
      after = right(cells((i, j) => then[i]![j]!)),
      won = after.filter((ok, k) => ok && !before[k]).length;
    if (before.some((ok, k) => ok && !after[k]) || won < (saysOut(leave, text) ? 1 : 3)) continue;
    if (beside.length <= 6 && beside.some((l, k) => l.length && !after[k])) continue;
    return {
      cant: `The write-up has other numbers for these, and they are without the ${leave.note.replace(/^Left out: |\.$/g, "")}. Leave those out as well.`,
    };
  }
  // Every one of them beside another number of the same size, and not one the same: somebody worked them out in another way.
  const near1 = (v: number, l: readonly Written[]) =>
      l.some((w) => Math.abs(w.v - v) <= 0.2 * Math.abs(v) && 0.5 * 10 ** -w.dp <= 0.06 * Math.abs(w.v)),
    all = cells((i, j) => now[i]![j]!);
  return !before.some(Boolean) && all.length > 2 && all.every((c, k) => near1(c.v, beside[k]!))
    ? { cant: `The write-up has other numbers for these. Copy those, or say in "file" what code must work out.` }
    : null;
}
/**
 * The plan counts or averages every row of the file, and the write-up has other numbers for the same things: 9% of the trees without a rot hole, and not 8%, for it never
 * counted the dead ones. Leaving out the rows with one value of one other column may give the write-up's numbers, and where it's the only one that does, those are the
 * rows the person left out. A number of the write-up that was wrong has to come right, and none that was right may go wrong. Where the write-up doesn't say in words that
 * those rows are out, the numbers have to be past chance by themselves, as above: one that was near the old number comes right by luck once in the steps that lie within a
 * fifth of it. If none or several do that, nothing is changed.
 */
export function asWritten(p: AskedPlan, paper: Paper, n0: Numbers, text: string): { file: AskedPlan["file"]; n: Numbers } | Cant | null {
  const share = p.kind === "shares" || !!n0.of,
    adds = !share && ["count", "sum"].includes(p.file.how || (p.file.y.length ? "" : "count")),
    t = paper.m.tables.find((q) => q.id === squash(p.file.table));
  if (!t || t.n > 20_000 || n0.days || n0.clock || p.kind === "cloud" || (!share && !adds && !["average", "median"].includes(p.file.how)))
    return null;
  if (n0.at && !n0.at.steps) return null;
  const now = cellsOf(n0, share),
    { sentences, all, beside, right, prints } = besideOf(now, text, share, adds),
    before = right(now);
  if (!beside.some((l) => l.length) || before.every(Boolean)) return null;
  const mine = new Set([...p.file.y, p.file.x, p.file.by, p.file.over, ...p.file.leaveOut.map((l) => l.column)].filter(Boolean).map(bare)),
    ways = oneValue(t).filter(({ col }) => ![col.name, col.alias ?? "", heading(col)].some((h) => mine.has(bare(h)))),
    found = new Map<string, { file: AskedPlan["file"]; n: Numbers; sure: () => boolean }>();
  for (const leave of ways) {
    const file = { ...p.file, leaveOut: [...p.file.leaveOut, { column: leave.col.name, values: [leave.value] }] },
      n = fromFile({ ...p, file }, paper);
    if (isCant(n)) continue;
    const then = cellsOf(n, share);
    if (then.length !== now.length || then.some((c, k) => bare(c.name) !== bare(now[k]!.name) || c.step !== now[k]!.step)) continue;
    const after = right(then),
      won = after.filter((ok, k) => ok && !before[k]).length;
    if (!won || before.some((ok, k) => ok && !after[k])) continue;
    // Of a few things every one that the write-up gives a number has to have it.
    if (now.length <= 6 && beside.some((l, k) => l.length && !after[k])) continue;
    // "In the open, 72% of the orchids on chalk flowered" is a number for the open ones, and doesn't say that the shaded ones don't count.
    const from = sentences.flatMap((s, k) =>
      s.w.some((w) => then.some((c, q) => after[q] && !before[q] && prints(c.v, w))) ? [`${sentences[k - 1]?.s ?? ""} ${s.s}`] : [],
    );
    if (keptIn(leave, from.join(" ")) || ofAPart(leave, text)) continue;
    const sure = (): boolean => {
      if (saysOut(leave, text)) return true;
      const sizes = after.flatMap((ok, k) => (ok && !before[k] ? [then[k]?.v ?? then.reduce((a, c) => a + c.v, 0)] : [])),
        said = (v: number) => Math.max(0, ...[...all].filter((w) => prints(v, w)).map((w) => w.dp)),
        luck = sizes.reduce((a, v) => a + Math.log10(Math.max(1, 0.4 * Math.abs(v) * 10 ** said(v))), 0) - Math.log10(ways.length);
      return luck >= SURE;
    };
    found.set([...leave.gone].join(), { file, n, sure });
  }
  if (found.size !== 1) return null;
  const [got] = [...found.values()];
  if (!got!.sure()) return null;
  const rows = (n: Numbers): number =>
      n.of && !n.pct ? n.of.reduce<number>((a, q) => a + (q ?? 0), 0) : adds ? n.v.reduce<number>((a, q) => a + (q ?? 0), 0) : n.v.length,
    late = countsAll(p, [t.n, rows(n0)], rows(got!.n));
  if (late) return late;
  return { file: got!.file, n: { ...got!.n, notes: [...got!.n.notes, "That gives the write-up's own numbers."] } };
}
/** The words that every one of several names has: "Delta, strong wind" and "Box, strong wind". */
function inAll(names: readonly string[]): string | null {
  if (names.length < 2) return names[0] ?? null;
  const [a, ...rest] = names.map((n) => wordsIn(n).w);
  return a!.filter((w) => rest.every((l) => l.includes(w))).join(" ") || null;
}
/** Whether a sentence has all the words of a value, or a year that is one. */
function saysWord(value: string, text: string): boolean {
  const { w, n } = wordsIn(text),
    own = wordsIn(value),
    long = own.w.filter((q) => q.length > 2);
  return long.length ? long.every((q) => w.some((x) => stem(x) === stem(q))) : !own.w.length && own.n.some((q) => q.length > 3 && n.includes(q));
}
/** The words that leave rows out leave the others in, and "with the burr grinder" is one of those others. */
const keptIn = (leave: { col: Col; value: string }, text: string): boolean =>
  [...new Set(leave.col.raw.map((r) => squash(r)))].some((v) => !!v && v !== leave.value && saysWord(v, text));
/** The write-up tells the kept rows apart by their own name, and never says that the others are out: its numbers are of a part, and the picture is of all. */
const ofAPart = (leave: { gone: ReadonlySet<number>; col: Col; value: string }, text: string): boolean =>
  !saysOut(leave, text) && keptIn(leave, text);
/** "Of 74 orchids" over a picture of the 52 that the write-up counts. */
function countsAll(p: AskedPlan, all: readonly number[], now: number): Cant | null {
  for (const said of [p.title, p.measure, p.note.text])
    for (const w of written(said))
      if (w.v > 9 && w.v !== now && all.includes(w.v))
        return {
          cant: `"${squash(said)}" says ${w.text}, and that counts the rows that the write-up leaves out. Without them there are ${number(now, 0)}.`,
        };
  return null;
}
/** "Dead trees (7 of them) are listed in the file but were not scored": a sentence that leaves something out, and names the value or how many rows have it. */
function saysOut(leave: { gone: ReadonlySet<number>; col: Col; value: string }, text: string): boolean {
  const own = wordsIn(leave.value).w;
  return text.split(/(?<=[.!?])\s+(?=[\p{Lu}\d(])|\n+/u).some((s) => {
    if (!OUT.test(s)) return false;
    const words = wordsIn(s).w;
    return own.some((w) => w.length > 2 && shared(words, [w]) > 0) || written(s).some((w) => w.v === leave.gone.size && w.v > 1);
  });
}

/* ---------------- 7. averages of bearings ---------------- */

/** The middle of directions, 0 to 360: 350 and 10 make 0. `same` is 1 where they all point one way, and 0 where they point everywhere. */
function middleBearing(sin: number, cos: number): { is: number; same: number } {
  return { is: ((Math.atan2(sin, cos) * 180) / Math.PI + 360) % 360, same: Math.hypot(sin, cos) };
}
const TURN = Math.PI / 180,
  roundMean = (l: readonly number[]): number => middleBearing(mean(l.map((d) => Math.sin(d * TURN))), mean(l.map((d) => Math.cos(d * TURN)))).is;
/**
 * A column of compass bearings: called one, measured in degrees or in a write-up that speaks of a compass, and running past 180 without leaving the circle. "Aspect ratio"
 * and "Direction" with a 1 and a 2 are none.
 */
function isBearing(c: Col, text: string, measure = ""): boolean {
  const name = `${c.name} ${c.alias ?? ""}`.replace(/(\p{Ll})(?=\p{Lu})/gu, "$1 ").replace(/[_.]/g, " "),
    // "wind_deg" and "WD" are bearings where the plan's one measure is a wind direction.
    told = /\b(?:bearings?|azimuths?|aspects?|(?:wind|wave|swell|current|compass) directions?)\b/i.test(measure);
  if (
    !c.num ||
    c.type === "date" ||
    !(told || /\b(?:brgs?|bearings?|azimuths?|azi|aspects?|headings?|(?:wind|wave|swell)?(?:directions?|dir))\b/i.test(name)) ||
    /\b(?:ratio|chang\p{L}*|turn\p{L}*|errors?|diff\p{L}*|off|range|spread|speed|sd|rate)\b/iu.test(`${name} ${measure}`)
  )
    return false;
  const v = [...c.num].filter((q) => !Number.isNaN(q));
  return (
    v.length > 1 &&
    v.every((q) => q >= 0 && q <= 360) &&
    v.some((q) => q > 180) &&
    (/\bdeg(?:rees?)?\b|\u00b0/i.test(`${name} ${c.unit ?? ""} ${told ? measure : ""}`) ||
      /\b(?:compass|bearings?|azimuths?|degrees? (?:from|clockwise)|(?:north|south)[- ]?(?:east|west))/i.test(text))
  );
}
/**
 * The average of bearings goes round the circle. 350 and 10 are both nearly north, and their average is north and not 180. The file's column is read twice, once for how
 * far east each bearing points and once for how far north, and the two averages together are the way they point. Where the bearings point everywhere that is no way at
 * all: the share they have in common is under a quarter, or no more than so few bearings have by chance (Rayleigh's test, one in twenty).
 */
export function roundTheCompass(p: AskedPlan, paper: Paper, n: Numbers, text: string): Numbers | Cant | null {
  const t = paper.m.tables.find((q) => q.id === squash(p.file.table)),
    called1 = (c: Col, said: string) => [c.name, c.alias ?? "", heading(c)].some((h) => h && bare(h) === bare(said)),
    cols = p.file.y.map((y) => t?.cols.find((c) => called1(c, y))),
    how = n.how ?? p.file.how;
  if (!t || !cols.length || (how !== "average" && how !== "median") || p.kind === "cloud" || squash(p.file.over)) return null;
  if (!cols.every((c) => c && isBearing(c, text, cols.length === 1 ? p.measure : ""))) return null;
  if (how === "median") return { cant: "Bearings go round a circle, so they have no middle one to be a median. Ask for their average." };
  if (p.file.leaveOut.some((l) => cols.some((c) => called1(c!, l.column)) && l.values.some((v) => /\d/.test(v))))
    return { cant: "Bearings can't be left out by their own numbers here. Leave rows out by another column." };
  const read = (f: (d: number) => number): Numbers | Cant => {
      const turned: Table = { ...t, cols: t.cols.map((c) => (cols.includes(c) ? { ...c, num: Float64Array.from(c.num!, (d) => f(d * TURN)) } : c)) };
      return fromFile(p, { ...paper, m: { ...paper.m, tables: paper.m.tables.map((q) => (q === t ? turned : q)) } });
    },
    east = read(Math.sin),
    north = read(Math.cos);
  if (isCant(east) || isCant(north) || east.v.length !== n.v.length || north.v.length !== n.v.length) return null;
  const cells = new Map<string, number[]>();
  n.v.forEach((v, i) => {
    const k = `${n.row[i]}|${n.at?.v[i] ?? ""}`;
    cells.set(k, [...(cells.get(k) ?? []), ...(v === null ? [] : [i])]);
    if (v === null && !cells.get(k)!.length) cells.set(k, []);
  });
  const all = [...cells].map(([k, l]) => ({ first: n.row.findIndex((r, i) => `${r}|${n.at?.v[i] ?? ""}` === k), l })),
    of = (m: Numbers, l: readonly number[]) => mean(l.map((i) => m.v[i]!)),
    v = all.map(({ l }) => (l.length ? middleBearing(of(east, l), of(north, l)) : null)),
    lost = v.findIndex((q, k) => q !== null && (q.same < 0.25 || (all[k]!.l.length > 4 && all[k]!.l.length * q.same ** 2 < 3)));
  if (lost >= 0) {
    const i = all[lost]!.first,
      whose = [n.names[n.row[i]!], n.at?.steps ? n.at.steps[n.at.v[i]!] : n.at ? String(n.at.v[i]) : ""].filter(Boolean).join(", ");
    return {
      cant: `The bearings of ${whose} point all round the compass, so their average is no direction. Ask for how many of them point each way.`,
    };
  }
  const { how: _, readingIs: _1, said: _2, per: _3, of: _4, ...rest } = n,
    keep = <Q,>(l: readonly Q[]): Q[] => all.map(({ first }) => l[first]!);
  return {
    ...rest,
    row: keep(n.row),
    ...(n.at ? { at: { ...n.at, v: keep(n.at.v) } } : {}),
    v: v.map((q) => q && q.is),
    dp: 1,
    notes: [...n.notes, "Bearings are averaged round the circle: 350\u00b0 and 10\u00b0 make 0\u00b0, and not 180\u00b0."],
  };
}

/* ---------------- 8. "up to" ---------------- */

const MOST =
    /\b(?:up to|at (?:the )?most|no more than|never (?:more|higher|further|longer) than|never (?:above|over)|as (?:high|much|many|far|long) as|a maximum of|at worst)\s+(?:about |around |nearly |almost )?$/i,
  LEAST =
    /\b(?:at least|no less than|never (?:less|lower|fewer|shorter) than|never (?:below|under)|as (?:low|little|few|short) as|a minimum of|at best)\s+(?:about |around |nearly |almost |just |only )?$/i,
  /** "Scores went up to 5.2" says where they got to, and no more. */ GOT_TO =
    /\b(?:go|goes|went|gone|going|came|comes|come|moved|moves|climb\p{L}*|r[io]s\p{L}*|crept|shot|jump\p{L}*|brought|back|from [\d.]+\S*)\s+up to\s+(?:about |around |nearly |almost )?$/iu,
  FURTHEST = /\b(?:largest|biggest|greatest|highest|widest|longest|furthest|farthest|worst|maximum)\b/i,
  NEAREST = /\b(?:smallest|lowest|least|shortest|narrowest|minimum)\b/i,
  /** Words that "an average of 1.8 \u00b0C" can follow. "Delays up to" is none. */ TAKES =
    /\b(?:by|is|are|was|were|ran|took|takes?|grew|gained|lost|fell|rose|cost|held|gave|sold|spent|slept|came|read|(?!(?:bed|red|shed|need|seed|weed|feed|speed)s?\b)\p{L}+ed)\s*$/iu,
  LONE = /\b(?:single|individual|any one|one-off|on its own)\b/i;
/** Whether a unit in the title is the one that the picture is in. */
const unitHere = (u: string, p: AskedPlan, n: Numbers): boolean => {
  const own = [n.unit, n.column, unitSaid(p.measure)].filter((q): q is string => !!q);
  return own.some((q) => q === u || against(q, u) === 1) || (!own.length && ` ${bare(p.measure)} `.includes(` ${bare(u).replace(/s$/, "")}`));
};
/**
 * "Up to 1.8 \u00b0C below" says that no reading went further, and an average of readings that go to 3.6 can't say it. The largest single reading is asked of the readings
 * behind the picture, or else of a sentence of the write-up that gives it as one. Where the title names what the average is of, "up to" can go: "in week 6 the camera read
 * an average of 1.8 \u00b0C below" is true. Anywhere else the title is refused, with the reading it would have to say.
 */
export function upTo(p: AskedPlan, n: Numbers, text: string): { title: string } | Cant | null {
  const { title } = p;
  if (n.days || n.clock || MEAN.test(title) || MEDIAN.test(title)) return null;
  for (const w of written(title)) {
    const before = title.slice(0, w.at).replace(/[-\u2212\u00a3$\u20ac~+]$/, ""),
      // "Went up to 1.8 \u00b0C below" and "came up to 5 minutes late" say how far, and not where to.
      by = /^\S*\s+(?:\p{L}+\s+)?(?:late|early|below|above|under|over|more|less|fewer|apart|behind|ahead|off|out|\p{L}{3,}er)\b/iu.test(
        title.slice(w.at),
      ),
      most = MOST.test(before) && (by || !GOT_TO.test(before)),
      way = most ? MOST.exec(before)! : LEAST.exec(before);
    if (!way) continue;
    const cells = new Map<string, number[]>();
    n.v.forEach((v, i) => {
      const k = `${n.row[i]}|${n.at?.v[i] ?? ""}`;
      if (v !== null) cells.set(k, [...(cells.get(k) ?? []), v]);
    });
    const step = 10 ** -w.dp,
      is = (l: readonly number[]) => (n.how === "median" ? median([...l]) : mean([...l])),
      same = (v: number) => near(Math.abs(v), { ...w, v: Math.abs(w.v) }),
      mine = [...cells].filter(([, l]) => same(is(l))),
      sign = mine.some(([, l]) => is(l) < 0) ? -1 : 1,
      past = (v: number) => (most ? v * sign > Math.abs(w.v) + 0.5 * step + 1e-9 : v * sign < Math.abs(w.v) - 0.5 * step - 1e-9),
      unit = w.unit ?? "",
      full = (v: string) =>
        unit === "%" || unit === "\u00b0" ? `${v}${unit}` : /^[\u00a3$\u20ac]$/.test(unit) ? `${unit}${v}` : `${v}${unit ? ` ${unit}` : ""}`;
    // "At least 8 hours" of sleep is no score of 8, and "8 hours or more" is a name.
    const inName = [...n.names, ...(n.at?.steps ?? [])].some((q) => written(q).some((x) => x.v === w.v));
    // "Up to 40 people" beside a measure in minutes.
    const things =
      !w.unit &&
      !!(n.unit ?? n.column ?? unitSaid(p.measure)) &&
      /^\S*\s+(?!(?:on|in|at|for|by|when|and|or|to|with|after|before|under|over|below|above)\b)\p{L}/u.test(title.slice(w.at));
    if (!mine.length || inName || things || (w.unit && !unitHere(w.unit, p, n))) continue;
    let far: string | null = null;
    const names1 = (k: string): string[] => {
        const [r, a] = k.split("|");
        return [n.names.length > 1 ? n.names[Number(r)]! : "", n.at?.steps && n.at.steps.length > 1 ? n.at.steps[Number(a)]! : ""].filter(Boolean);
      },
      named1 = (k: string): boolean =>
        (!n.at || !!n.at.steps) && names1(k).length > 0 && names1(k).every((q) => ` ${bare(title)} `.includes(` ${bare(q)} `));
    if (n.how) {
      // Only its own readings speak for the one that the title names.
      const whose = mine.filter(([k]) => named1(k)),
        readings = n.v
          .filter((v, i): v is number => v !== null && past(v) && (!whose.length || whose.some(([k]) => k === `${n.row[i]}|${n.at?.v[i] ?? ""}`)))
          .map((v) => v * sign);
      if (readings.length) far = number(most ? Math.max(...readings) : Math.min(...readings), Math.max(w.dp, 0));
    } else if (unit)
      for (const s of text.split(/(?<=[.!?])\s+(?=[\p{Lu}\d(])|\n+/u)) {
        if (!(most ? FURTHEST : NEAREST).test(s) || !LONE.test(s)) continue;
        const one = written(s).find((q) => q.unit === unit && past(q.v) && (sign > 0 || q.v < 0));
        if (one) far = number(Math.abs(one.v), one.dp);
      }
    if (!far) continue;
    const lonely = mine.length === 1 && (names1(mine[0]![0]).length ? named1(mine[0]![0]) : !n.at || !!n.at.steps);
    if (n.how && lonely && /^up to/i.test(way[0]) && TAKES.test(before.slice(0, way.index)))
      return { title: `${title.slice(0, way.index)}${n.how === "median" ? "a median" : "an average"} of ${title.slice(way.index + way[0].length)}` };
    const it = full(number(Math.abs(w.v), w.dp)),
      kind = n.how === "median" ? "a median" : n.how ? "an average" : "",
      say = `say whose ${n.how ?? "number"} ${it} is`;
    return {
      cant: `The title says "${squash(way[0])} ${it}", and ${kind ? `that is ${kind}` : "that is not the furthest"}: single readings go to ${full(far)}. ${
        written(text).some((q) => number(Math.abs(q.v), q.dp) === far) ? `Say ${full(far)}, or ${say}` : `S${say.slice(1)}`
      }.`,
    };
  }
  return null;
}
