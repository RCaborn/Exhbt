import { conditions } from "@/components/graphs/draw/slice";
import type { Behind, Cell, Copied, Split, Stat } from "./plan";
import type { Material } from "./read-all";
import { has, type Col, type Table } from "./table";
import { cutsIn, saysOut, type Sentence } from "./text";
import { book, squash } from "./num";
import {
  about,
  days,
  inUnit,
  named,
  small,
  statSaid,
  statsOf,
  stretches,
  table as likeness,
  uncounted,
  unnumbered,
  wordsOf,
  type Stretch,
} from "./likeness";
import { agreed, banded, CHANGE, changes, cycled, gathered, lettered, sideChanges, sorter, stacked, type Sorter } from "./reworked";
import { inStretches, ownMeans, several, shapes } from "./shapes";
import { linesSaid, splitCols, type Cut as Split1, type Line } from "./splits";
import { clockIn, clockSaid, clockTables, clockWant, stretchedTimes, timeIn } from "./times";
import type { Clock } from "./written";

/**
 * The measurements behind the numbers a write-up gives.
 *
 * The model copied a few numbers out of the write-up. Somewhere in the student's files may stand the readings they
 * were worked out from: one column, split the way the copied names say, and averaged. This looks for the one way that
 * gives every number back to the places it was written to, and says how unlikely that would be by luck.
 *
 * The odds. A number that comes back is worth as much as it is fine: how many different numbers the averages of that
 * many readings could have been (`worth`). Against it stands everything that was tried. Each way of working the numbers
 * out has a share of one whole, large where the words point to it ("Mean", "ms", "Before") and small where they don't; a
 * way with a hundredth of the whole must be a hundred times less likely to fit by luck. The shares add up to one, so the
 * chance that any way at all fits by luck stays under the level asked for, however many were tried. Ways that give the
 * same numbers (two columns that hold the same answers) are one guess, and their shares are added.
 */

/** Accepted at 100 to 1 against or better, in powers of ten. */
export const SURE = 2;
/** The search gives up after this long, in milliseconds. */
export const MOST_MS = 3000;
/**
 * The same in rows looked at, for a server whose clock stands still while code runs. The least is always done, whatever the
 * clock says, so a busy moment can't lose what a quiet one finds: every match in the tests is made in under a third of it.
 */
export const WORK = { least: 2e6, most: 40e6 };

type Want = {
  v: number;
  /** Half a step of its last place. */ tol: number;
  w: number;
  /** The most a number with this many figures can be worth. */ cap: number;
  bound?: string;
};
type Base = { N: number; sd: number; rms: number; step: number; lo: number; hi: number };
/** How names split a table: a bucket for each row, `k` of them. `free`: which bucket belongs to which name is told by the numbers. */
type Axis = {
  kind: "none" | "levels" | "ranges" | "columns" | "stats";
  w: number;
  named: number;
  k: number;
  code?: Int32Array;
  free?: boolean;
  g?: Sorter;
  at?: number[];
  col?: Col;
  ranges?: [number, number][];
  cols?: Col[];
  stats?: Stat[];
  skip?: Set<number>;
};
/** One column that says which rows to use, and every way of using it: only these, or all but these. */
type Way = { w: number; where: string; k: number; but?: boolean };
type Cut = {
  col?: Col;
  lv: ArrayLike<number> | null;
  L: number;
  ways: Way[];
  /** Rows the write-up leaves out are used too. */ all?: boolean;
  /** Rows that say nothing count as "not that". */ gaps?: boolean;
  /** One row left out by its value: the column it stands in may still be the one measured. */ own?: true;
};
type Num = { c: Col; w: number; words: number; unit: number | null };
/** Answers that count as yes. */
type Yes = { z: Sorter; at: number[]; w: number; said: number };
/** So many of one thing for so many of another. */
type Pair = { a: Num; b: Num; w: number; said: number };
type Frame = {
  t: Table;
  own: boolean;
  /** The person's own table, with nothing added to it but the lines the words draw. */ bare?: boolean;
  w: number;
  /** A table laid out again for the search: only names that agree will do. */ strict?: boolean;
  sorters: Sorter[];
  nums: Num[];
  yes: Yes[];
  pairs: Pair[];
  cuts: Cut[];
  base: Map<Col, Base>;
  /** Each column's rows from least to most. */ order: Map<Col, Int32Array>;
};
type Plan = { f: Frame; r: Axis; c: Axis; /** Its share of the whole, before the measure. */ w: number };
export type Found = Behind & {
  /** How far the words agree, 0 to 1. */ named: number;
  /** What the way costs and what the numbers are worth, in powers of ten. */ cost: number;
  worth: number;
  /** The same for the parts of a whole alone: group sizes bear out the groups, never the answer that was counted. */ parts?: number;
  readings: number;
  from: string;
};
export type Hunt = {
  best: Found | null;
  /** Every way that gave the numbers back, sure or not, best first. */ all: Found[];
  tried: number;
  /** Rows looked at, over and over: how much was done, whatever the machine. */ work: number;
  ms: number;
  stopped: boolean;
};

/** The line a measured column was cut at, where it was made for one. */
const cutOf = (t: Table | undefined, y: string[]): Split1 | undefined => t?.cols.find((c) => c.name === y[0])?.cut;
const log = Math.log10,
  now = () => (typeof performance === "undefined" ? Date.now() : performance.now());
function wantOf(c: Cell | null | undefined, clock?: Clock): Want | null {
  if (!c || !Number.isFinite(c.v)) return null;
  let w = 10 ** -c.dp;
  const a = Math.abs(c.v),
    t = clock && clockWant(c, clock);
  if (t) return { ...t, cap: t.v >= t.w ? Math.floor(log(t.v / t.w) + 1e-9) + 0.8 : 0, ...(c.bound && c.bound !== "~" ? { bound: c.bound } : {}) };
  if (c.bound === "~" && c.dp === 0 && a) while (a % (w * 10) === 0) w *= 10;
  return {
    v: c.v,
    w,
    tol: 0.5 * w * (1 + 1e-9) + 1e-9 * a,
    cap: a >= w ? Math.floor(log(a / w) + 1e-9) + 0.8 : 0,
    ...(c.bound && c.bound !== "~" ? { bound: c.bound } : {}),
  };
}
const hit = (v: number, w: Want) =>
  w.bound === "+" || w.bound === ">" ? v >= w.v - w.tol : w.bound === "<" ? v <= w.v + w.tol : Math.abs(v - w.v) <= w.tol;

/* ---------------- what the words say ---------------- */

type Hints = {
  measure: string;
  /** The copied numbers are lengths of time, "13:08", in minutes or hours. */ clock?: Clock;
  unit?: string;
  words: string;
  part: string;
  whole: string;
  stat: Map<Stat, number>;
  said: Stat | null;
  share: boolean;
  rate: number;
  change: boolean;
  /** The lines a share may be drawn at, from the words. */ lines: Line[];
};
const PRIOR: [Stat, number][] = [
  ["mean", 0.5],
  ["total", 0.14],
  ["median", 0.14],
  ["count", 0.07],
  ["share", 0.05],
  ["highest", 0.03],
  ["lowest", 0.03],
  ["rate", 0.01],
  ["p95", 0.01],
  ["p90", 0.005],
  ["p75", 0.005],
  ["p99", 0.005],
];
const PLACE: Partial<Record<Stat, number>> = { median: 0.5, p75: 0.75, p90: 0.9, p95: 0.95, p99: 0.99 };
const HUNDRED: Record<string, number> = book({ hundred: 100, thousand: 1000, million: 1e6 });
function hintsOf(c: Copied, m: Material): Hints {
  const clock = clockIn(c);
  const measure = [c.measure, c.unit, c.tail].filter(Boolean).join(", "),
    words = [measure, c.title, c.note?.text, c.tested, c.rowIs, c.acrossName, ...c.rows.map((r) => r.name), ...c.across.map((a) => a.name)]
      .filter(Boolean)
      .join(" ; ");
  let said = statSaid(c.measure);
  // "Operation span total" is the name of a score when a column is called ospan_total.
  if (
    said &&
    m.tables.some(
      (t) =>
        t.from.kind !== "doc-table" && t.cols.some((q) => q.num && statSaid(q.name.replace(/_/g, " ")) === said && about(c.measure, q.name) >= 0.4),
    )
  )
    said = null;
  // The sentence the number stands in may name it.
  if (!said) {
    const near = m.sentences
      .filter((s) => c.rows.some((r) => r.cells.some((q) => q && q.text.length > 1 && s.text.includes(q.text))))
      .map((s) => statSaid(s.text))
      .filter((s) => s === "mean" || s === "median");
    if (near.length && near.every((s) => s === near[0])) said = near[0]!;
  }
  const share = c.unit === "%" || /%|\bper ?cent|\bshare\b|\bproportion\b|\baccuracy\b|\brate\b/i.test(measure),
    per = /\b(?:per|every|each|in) (\d{1,3}(?:,\d{3})+|\d{2,})\b/i.exec(measure)?.[1],
    word = /\bper (hundred|thousand|million)\b/i.exec(measure)?.[1]?.toLowerCase(),
    rate = per ? Number(per.replace(/,/g, "")) : word ? HUNDRED[word]! : 0;
  const stat = new Map(PRIOR);
  if (share) stat.set("share", 0.4);
  if (rate) stat.set("rate", 0.6);
  if (said && stat.has(said) && !(share && said === "rate")) stat.set(said, stat.get(said)! + 6);
  const sum = [...stat.values()].reduce((a, b) => a + b, 0);
  for (const [k, v] of stat) stat.set(k, v / sum);
  // Words that name the rows can't also say what is measured: "after Saltmere" in the title is a row.
  const shares = c.kind === "shares" && c.across.length === 2,
    taken = new Set([...c.rows.map((r) => r.name), ...(shares ? [] : c.across.map((a) => a.name))].flatMap((n) => wordsOf(n).words)),
    title = c.title
      .split(/\s+/)
      .filter((w) => !wordsOf(w).words.some((q) => taken.has(q)))
      .join(" ");
  return {
    measure,
    ...(clock ? { clock } : {}),
    unit: shares ? undefined : (clock ?? c.unit),
    words,
    part: shares ? `${c.across[0]!.name} ; ${c.measure} ; ${title}` : `${measure} ; ${title}`,
    whole: shares ? c.across[1]!.name : "",
    stat,
    said,
    share: share || shares,
    rate,
    change: CHANGE.test(`${c.measure} ${c.title}`),
    lines: share || shares ? linesSaid(c, m.sentences) : [],
  };
}
/** How far an answer is what the part is called: "Expert" for "Expert parts", "Under 7 hours". */
function sayLevel(words: string, level: string): number {
  const a = wordsOf(level),
    b = wordsOf(words);
  if (a.nums.length && !a.nums.every((n) => b.nums.includes(n))) return 0;
  const w = a.words.filter((q) => q.length > 1 && !small(q));
  return w.length
    ? w.filter((q) => b.words.some((z) => z === q || (q.length > 3 && z.startsWith(q.slice(0, Math.max(4, q.length - 2)))))).length / w.length
    : a.nums.length && a.nums.length === b.nums.length
      ? 0.6
      : 0;
}
/** "7 hours or more" is every answer from "7 to 8 hours" up. */
function band(words: string, level: string, up: boolean): number {
  const n = wordsOf(level).nums;
  if (!n.length) return 0;
  return words.split(" ; ").some((q) => {
    const s = stretches([q, up ? "under -1" : "over 1000000000"])?.at[0];
    return s && (up ? s.hi === Infinity && s.lo === n[0] : s.lo === -Infinity && s.hi === n[n.length - 1]);
  })
    ? 1
    : 0;
}

/* ---------------- the tables, ready to search ---------------- */

/** How spread a column is, and the grid its numbers stand on: 0.01, or 10 for readings every ten minutes. */
function baseOf(c: Col, on: Uint8Array): Base {
  let N = 0,
    sum = 0,
    sq = 0,
    lo = Infinity,
    hi = -Infinity;
  const some: number[] = [],
    x = c.num!;
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
    if (!on[i] || v !== v) continue;
    N++;
    sum += v;
    sq += v * v;
    if (some.length < 400) some.push(v);
  }
  const mean = N ? sum / N : 0,
    unit = 10 ** -c.dp;
  let step = unit;
  for (const m of [100, 50, 20, 10, 5, 2])
    if (
      some.length > 5 &&
      some.some((v) => v !== 0) &&
      some.every((v) => {
        const q = v / (unit * m);
        return Math.abs(q - Math.round(q)) < 1e-6;
      })
    ) {
      step = unit * m;
      break;
    }
  return { N, sd: N > 1 ? Math.sqrt(Math.max(0, sq / N - mean * mean) * (N / (N - 1))) : 0, rms: N ? Math.sqrt(sq / N) : 0, step, lo, hi };
}
/** 1, 2, 3 and so on down the rows: which patient it is, and never what was measured. */
function counted(c: Col): boolean {
  const x = c.num!;
  if (c.dp || x.length < 8) return false;
  for (let i = 1; i < x.length; i++) if (x[i]! - x[i - 1]! !== 1) return false;
  return true;
}
const quoted = (c: Col, v: number) => (c.type === "date" ? new Date(Math.floor(v) * 864e5).toISOString().slice(0, 10) : String(v));

function framesOf(c: Copied, m: Material, h: Hints): Frame[] {
  // Lengths of time typed as "13:08" are numbers here, and each of several timings side by side a row of its own.
  const times = h.clock ? clockTables(m, h.clock, c, stacked) : null,
    plain = m.tables.filter((t) => t.n >= 4 && !t.summary && t.id !== m.events && t.id !== m.refs),
    usable = times ? [...plain.filter((t) => !times.wide.some((q) => q.id === t.id)), ...times.wide.filter((t) => t.n >= 4)] : plain,
    out: { t: Table; own: boolean; bare?: boolean; w: number; strict?: boolean }[] = [],
    names = [c.rows.map((r) => r.name), c.across.map((a) => a.name)],
    shares = c.kind === "shares";
  const more = (t: Table, w: number, own: boolean, strict?: true) => {
    const extra: Col[] = [];
    for (const q of [
      ...lettered(t),
      ...banded(t),
      ...names.flatMap((n) => gathered(t, n)),
      ...(h.share ? agreed(t) : []),
      ...names.flatMap((n) => cycled(t, n, `${c.acrossName ?? ""} ${c.measure} ${c.title}`, m.sentences)),
      ...(h.change ? sideChanges(t, m.pairs.get(t.id.split("+")[0]!) ?? []) : []),
      ...names.flatMap((n) => inStretches(t, n)),
      ...names.flatMap((n) => stretchedTimes(t, n, `${c.acrossName ?? ""} ${c.rowIs ?? ""} ${c.measure} ${c.title}`, m.sentences)),
    ])
      if (![...t.cols, ...extra].some((o) => o.name.toLowerCase() === q.name.toLowerCase())) extra.push(q);
    const mine = own && !extra.length && !times?.wide.includes(t),
      cuts = h.lines.length
        ? splitCols(t, h.lines).filter(
            (q, i, l) => ![...t.cols, ...extra, ...l.slice(0, i)].some((o) => o.name.toLowerCase() === q.name.toLowerCase()),
          )
        : [];
    out.push({
      t: extra.length || cuts.length ? { ...t, cols: [...t.cols, ...extra, ...cuts] } : t,
      own: mine && !cuts.length,
      ...(mine && cuts.length ? { bare: true } : {}),
      w,
      ...(strict ? { strict } : {}),
    });
  };
  // A table the reader made of two on one sheet gives way to each of them read alone.
  // On a long sheet only the one table of them all is searched: each of the others is a part of it.
  const laid = several(m),
    long = laid.tables.reduce((n, t) => n + t.n, 0) > 1500,
    whole = new Set(
      long
        ? laid.tables.flatMap((t) =>
            t.id.startsWith("blocks ")
              ? t.id
                  .slice(7)
                  .split("+")
                  .map((i) => laid.alone[Number(i)])
              : [],
          )
        : [],
    );
  for (const t of laid.tables) if (t.n >= 4 && !whole.has(t.id)) more(t, 1, false, true);
  const stacks = stacked(usable);
  for (const t of usable)
    if (!long || !laid.mixed.has(t.id))
      more(t, (t.made && !t.turned ? 0.3 : t.from.kind === "doc-table" ? 0.3 : 1) * (laid.mixed.has(t.id) ? 0.03 : 1), true);
  for (const t of stacks) more(t, 1, false);
  for (const t of times?.long ?? []) more(t, t.from.kind === "doc-table" ? 0.3 : 1, false);
  if (h.change) for (const t of [...usable, ...stacks]) for (const q of changes(t)) more(q, 1, false);
  for (const { t, w } of shapes(m, c, h)) out.push({ t, own: false, w, strict: true });
  return out.map(({ t, own, bare, w, strict }): Frame => {
    const sorters =
      t.n > 60_000 ? [] : t.cols.map((q) => (q.type === "date" && q.grain === "time" ? null : sorter(t, q))).filter((q): q is Sorter => !!q);
    const nums = t.cols
      .filter(
        (q) => q.num && (q.type === "number" || q.type === "group" || (q.type === "order" && !q.levels)) && !(t.turned && q.name !== t.turned.value),
      )
      .map((q): Num => {
        const turned =
            CHANGE.test(c.measure) && h.change ? (q.made && /\bchange\b|\bminus\b/.test(q.name) ? 0.3 : CHANGE.test(q.name) ? 0 : -0.15) : 0,
          words = Math.max(about(h.measure, q.name), about(c.rowIs, q.name) * 0.5) + turned,
          u = inUnit(q.unit ?? (h.clock && timeIn(q.name)), h.unit),
          unit = u === null ? 0 : u === 0 ? (h.share ? -0.2 : -0.7) : 0.35;
        return {
          c: q,
          w: 10 ** (2 * Math.max(-0.7, Math.min(1.35, words + unit))) * (counted(q) ? 0.02 : q.type === "order" ? 0.2 : 1),
          words,
          unit: u,
        };
      });
    const yes = h.share ? sorters.filter((s) => s.levels.length <= 12 && s.col.type !== "other" && !s.col.odds).flatMap((z) => yesOf(z, h)) : [],
      pairs: Pair[] = [],
      counts = nums.filter((q) => q.c.type === "number" && !q.c.made && (!shares || q.c.dp === 0));
    if ((shares || h.rate || h.share || h.said === "rate") && counts.length > 1 && counts.length <= 24)
      for (const a of counts)
        for (const b of counts)
          if (a !== b) {
            const sa = about(shares ? c.across[0]!.name : h.measure, a.c.name),
              sb = about(shares ? c.across[1]!.name : h.measure, b.c.name);
            pairs.push({ a, b, w: 10 ** (sa + sb), said: Math.max(sa, sb) });
          }
    const f: Frame = {
      t,
      own,
      ...(bare ? { bare } : {}),
      w,
      ...(strict ? { strict } : {}),
      sorters,
      nums,
      yes,
      pairs,
      cuts: [],
      base: new Map(),
      order: new Map(),
    };
    f.cuts = cutsOf(f, h, m.sentences);
    return f;
  });
}
/** "Agree or strongly agree", "rated 4 or 5": the words name every answer of a band and none of the others. "Agreed" may mean both of the first, and names neither. */
function bandSaid(words: string, levels: string[], at: number[]): number {
  const low = levels.map((l) => l.toLowerCase().trim()),
    nums = low.map((l) => (/^-?\d+(?:\.\d+)?$/.test(l) ? Number(l) : NaN));
  if (nums.every((n) => !Number.isNaN(n)))
    return words.split(" ; ").some((q) => {
      const n = [...new Set(wordsOf(q).nums)].sort((a, b) => a - b),
        mine = at.map((k) => nums[k]!).sort((a, b) => a - b);
      return (
        n.length > 1 &&
        (n.join() === mine.join() ||
          (n.length === 2 && mine.length > 2 && n[0] === mine[0] && n[1] === mine.at(-1) && /\d\s*(?:to|-|\u2013)\s*\d/.test(q)))
      );
    })
      ? 1
      : 0;
  return Math.max(
    ...words
      .toLowerCase()
      .split(" ; ")
      .map((q) => {
        let left = q;
        const said = new Set<number>();
        for (const k of low.map((_, i) => i).sort((a, b) => low[b]!.length - low[a]!.length)) {
          const re = new RegExp(`(?<![a-z])${low[k]!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z])`, "g");
          if (re.test(left)) {
            said.add(k);
            left = left.replace(re, " ");
          }
        }
        if (said.size === at.length && at.every((k) => said.has(k))) return 1;
        if (said.size > 1) return 0;
        const all = (l: string) => l.split(/[^a-z']+/).filter((w) => w.length > 3),
          both = all(low[at[0]!]!).filter(
            (w) => at.every((k) => all(low[k]!).includes(w)) && low.every((l, k) => at.includes(k) || !all(l).includes(w)),
          );
        return both.some((w) => new RegExp(`(?<![a-z])${w}(?:s|d|ed)?(?![a-z])`).test(q)) ? 0.7 : 0;
      }),
  );
}
/** The answers of a column that may count as yes: each on its own, all but one, and those above or below a line on a scale. */
function yesOf(z: Sorter, h: Hints): Yes[] {
  if (z.col.cut) return [{ z, at: [1], said: 1, w: z.col.cut.w }];
  const L = z.levels.length,
    all = z.levels.map((_, i) => i),
    out: Yes[] = [],
    head = about(h.part, z.col.name),
    add = (at: number[], said: number) => out.push({ z, at, said, w: 10 ** (2 * Math.min(1, said)) }),
    yes = z.levels.findIndex((l) => /^(?:yes|y|true|1)$/i.test(l));
  if (L === 2 && yes >= 0 && /^(?:no|n|false|0)$/i.test(z.levels[1 - yes]!)) {
    add([yes], Math.max(head, z.col.tests ? 0.45 : 0.2));
    add([1 - yes], /\b(?:not|no|without|never|failed|missed)\b/i.test(h.part) ? head * 0.8 : 0);
    return out;
  }
  for (const l of all) {
    const s = Math.max(sayLevel(h.part, z.levels[l]!), 0.9 * sayLevel(h.whole, z.levels[l]!));
    add([l], s);
    if (L > 2)
      add(
        all.filter((q) => q !== l),
        /\b(?:not|other|except)\b/i.test(h.part) ? s * 0.8 : 0,
      );
  }
  if (L > 3 && (z.col.ordered || z.nums))
    for (let k = 1; k < L - 1; k++) {
      if (k < L - 2 || L > 3) add(all.slice(k), Math.max(band(h.part, z.levels[k]!, true), bandSaid(h.part, z.levels, all.slice(k))));
      if (k > 0) add(all.slice(0, k + 1), Math.max(band(h.part, z.levels[k]!, false), bandSaid(h.part, z.levels, all.slice(0, k + 1))));
    }
  const seen = new Set<string>();
  return out.filter((y) => {
    const k = y.at.join();
    if (seen.has(k) || y.at.length === L) return false;
    seen.add(k);
    return true;
  });
}

/** The parts of a file a write-up may have worked on, and how likely each is: all of it; one group; all but one; a stretch it names. */
function cutsOf(f: Frame, h: Hints, all: Sentence[]): Cut[] {
  const t = f.t,
    some = t.keep.some((k) => !k),
    out: Cut[] = [{ lv: null, L: 1, ways: [{ w: 0.62, where: "", k: 0 }] }];
  if (some) out.push({ lv: null, L: 1, all: true, ways: [{ w: 0.05, where: "", k: 0 }] });
  const H = wordsOf(h.words),
    sort: [Way, "told" | "less" | "cut" | "other"][] = [],
    where = (c: Col, op: string, v: string | number) => `${c.name} ${op} ${v}`;
  const put = (c: Cut) => {
    if (c.ways.length) out.push(c);
  };
  for (const s of f.sorters) {
    const q = s.col,
      L = s.levels.length;
    if (L > 60 || q.odds || q.cut) continue;
    const n = new Int32Array(L);
    for (let i = 0; i < t.n; i++) if (t.keep[i] && s.lv[i]! >= 0) n[s.lv[i]!]!++;
    const name = wordsOf(q.name),
      sayCol = name.words.some((w) => w.length > 2 && H.words.includes(w)),
      text = q.type === "other" || q.type === "label",
      cut: Cut = { col: q, lv: s.lv, L, ways: [], gaps: text };
    s.levels.forEach((l, k) => {
      const v = s.nums ? quoted(q, s.nums[k]!) : l,
        W = wordsOf(l),
        says =
          h.lines.length && L === 2 && sayCol && /^(?:yes|y|true|1)$/i.test(l) && s.levels.some((x) => /^(?:no|n|false|0)$/i.test(x))
            ? true
            : s.nums
              ? sayCol && H.nums.includes(s.nums[k]!)
              : W.words.length > 0 && W.words.every((w) => w.length > 1 && H.words.includes(w)) && W.nums.every((x) => H.nums.includes(x));
      if (L <= 40 && n[k]! >= 4 && !(text && L > 12)) {
        const w = { w: 1, where: where(q, "=", v), k };
        cut.ways.push(w);
        sort.push([w, says ? "told" : "other"]);
      }
      // All but one set: a warm-up run, readings taken through cloud. In a table laid out again for the search, only where the write-up says so.
      if (n[k]! && n[k]! < t.n * 0.5 && (L <= 12 || (q.type !== "number" && n[k]! <= t.n * 0.12)) && (L > 2 || text)) {
        const outside = saysOut(l) || (!s.nums && l.length > 3 && all.some((x) => x.low.includes(l.toLowerCase()) && saysOut(x.text))),
          w = { w: outside ? 6 : k === 0 || k === L - 1 ? 2 : 1, where: where(q, "!=", v), k, but: true };
        if (outside || !f.strict) {
          cut.ways.push(w);
          sort.push([w, "less"]);
        }
      }
    });
    put(cut);
  }
  // Rows whose own name the write-up leaves out: "I have left W2 out of the averages". As likely as the whole table.
  const outs = all.filter((s) => saysOut(s.text) || /\b(?:left|leave|leaving|take|took|taken|taking)\b[^.;]{1,30}\bout\b/i.test(s.text));
  let sentOut = false;
  if (outs.length)
    for (const q of t.cols)
      if (q.type === "label" && !sentOut) {
        const gone = [...new Set(q.raw)].filter(
          (l) =>
            l.trim().length >= 2 &&
            outs.some((s) => new RegExp(`(?<![A-Za-z0-9])${l.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9])`).test(s.text)),
        );
        if (!gone.length || gone.length > 4 || q.raw.every((r, i) => !gone.includes(r) || !t.keep[i])) continue;
        const set = new Set(gone);
        sentOut = true;
        out[0]!.ways[0]!.w = 0.32;
        put({
          col: q,
          lv: Int8Array.from(q.raw, (r) => (set.has(r) ? 1 : 0)),
          L: 2,
          ways: [{ w: 0.3, where: gone.map((l) => where(q, "!=", l.trim())).join(" and "), k: 0 }],
        });
      }
  // Or a row it names by its value, there or in the two sentences after: "the other was a wholesale order for £1,204.00".
  if (outs.length && !sentOut) {
    const near = [...new Set(outs.flatMap((s) => [0, 1, 2].map((k) => all[all.indexOf(s) + k])))]
        .filter((s) => !!s)
        .flatMap((s) => [...s!.text.matchAll(/([£$€]?)\s?(?<![\d.,])(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*([A-Za-z%\u00b0]{0,6})/g)])
        .map((x) => ({ u: x[1] || x[3]!, v: Number(x[2]!.replace(/,/g, "")), long: x[2]!.replace(/\D/g, "").length })),
      odd: { q: Col; v: number }[] = [];
    for (const q of t.cols)
      if (q.type === "number" && q.num && !q.made)
        for (const x of near)
          if ((q.unit ? inUnit(x.u, q.unit) === 1 : x.long > 2) && !odd.some((o) => o.q === q && o.v === x.v)) {
            let n = 0;
            for (let i = 0; i < t.n; i++) if (t.keep[i] && q.num[i] === x.v) n++;
            if (n === 1 && odd.length < 3) odd.push({ q, v: x.v });
          }
    if (odd.length) out[0]!.ways[0]!.w = 0.42;
    for (const { q, v } of odd)
      put({
        col: q,
        lv: Int8Array.from(q.num!, (x) => (Number.isNaN(x) ? -1 : x === v ? 1 : 0)),
        L: 2,
        own: true,
        ways: [{ w: 0.2 / odd.length, where: where(q, "!=", v), k: 0 }],
      });
  }
  // A stretch or a turning point the write-up names, along a column in the same unit.
  for (const q of t.cols) {
    if (!q.num || q.made || !(q.type === "number" || q.type === "order" || q.type === "date")) continue;
    let lo = Infinity,
      hi = -Infinity;
    for (const v of q.num) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    if (!(hi > lo)) continue;
    const two = (cond: (v: number) => boolean, yes: string, no: string, w: number) => {
      const a: Way = { w, where: yes, k: 1 },
        b: Way = { w, where: no, k: 0 };
      sort.push([a, "cut"]);
      if (no) sort.push([b, "cut"]);
      put({ col: q, lv: Int8Array.from(q.num!, (v) => (Number.isNaN(v) ? -1 : cond(v) ? 1 : 0)), L: 2, ways: no ? [a, b] : [a] });
    };
    if (q.type === "date") {
      for (const k of cutsIn(all, { from: lo, to: hi })
        .filter((k) => k.kind === "date" && k.from > lo && k.from < hi)
        .slice(0, 8)) {
        const a = quoted(q, k.from);
        if (k.to !== undefined) two((v) => v >= k.from && v < k.to! + 1, `${where(q, ">=", a)} and ${where(q, "<=", quoted(q, k.to))}`, "", k.said);
        else two((v) => v >= k.from, where(q, ">=", a), where(q, "<", a), k.said);
      }
      continue;
    }
    const u = q.unit ?? "",
      stem = (squash(q.name).split(/[\s_]/)[0] ?? "")
        .toLowerCase()
        .replace(/[^a-z]/g, "")
        .slice(0, 4),
      near = new Map<number, number>();
    for (const s of all)
      for (const x of s.text.matchAll(/(?<![\d.,])(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*([A-Za-z%\u00b0]{0,6})/g)) {
        const v = Number(x[1]!.replace(/,/g, ""));
        if (v > lo && v < hi && (u ? inUnit(x[2], u) === 1 : stem.length > 2 && new RegExp(`${stem}[a-z]*\\W{0,3}${x[1]}`).test(s.low)))
          near.set(v, (near.get(v) ?? 0) + (/onwards|steady|after|from|before|until|first|last|beyond|exclud/.test(s.low) ? 2 : 1));
      }
    for (const [v, n] of [...near].sort((a, b) => b[1] - a[1]).slice(0, 10)) two((x) => x >= v, where(q, ">=", v), where(q, "<", v), n);
  }
  // Each kind has a share of the whole, given out among its own.
  for (const [kind, share] of [
    ["told", 0.14],
    ["less", 0.07],
    ["cut", 0.07],
    ["other", 0.05],
  ] as const) {
    const own = sort.filter(([, k]) => k === kind),
      sum = own.reduce((a, [w]) => a + w.w, 0);
    for (const [w] of own) w.w = (share * w.w) / sum;
  }
  return out;
}

/* ---------------- how the copied names split a table ---------------- */

const NONE: Axis = { kind: "none", w: 1, named: 0, k: 1 };
function axesOf(f: Frame, names: string[], what: string, unit: string | undefined, h: Hints): Axis[] {
  const k = names.length,
    t = f.t,
    out: Axis[] = [];
  if (k < 2) return [NONE];
  const st = stretches(names),
    stats = statsOf(names);
  if (stats) return [{ kind: "stats", w: 100, named: 1, k, stats }];
  for (const g of f.sorters) {
    const L = g.levels.length;
    if (L < k || g.col.type === "other" || g.col.cut) continue;
    const col = about(what, g.col.name),
      odds = g.col.odds ?? 1,
      n = g.col.odds
        ? g.levels.length === k && names.every((x, i) => x === g.levels[i])
          ? { score: 1, at: names.map((_, i) => i) }
          : null
        : named(names, g.levels, g.col.name);
    if (n && n.score >= 0.5) {
      const to = new Int32Array(L).fill(-1);
      n.at.forEach((l, i) => (to[l] = i));
      const code = new Int32Array(t.n);
      for (let i = 0; i < t.n; i++) code[i] = g.lv[i]! < 0 ? -1 : to[g.lv[i]!]!;
      out.push({ kind: "levels", w: 100 ** n.score * (1 + col) * odds, named: n.score, k, code, g, at: n.at });
    }
    // Codes, or words of the file's own: the numbers will have to say which is which.
    else if (L <= 12 && !st && !g.col.odds)
      out.push({
        kind: "levels",
        w: (1 + 30 * col ** 2) * (L <= 8 ? 1 : 0.4) * (g.col.made && !/set$/.test(g.col.name) ? 0.5 : 1),
        named: col >= 0.6 ? 0.5 : 0,
        k: L,
        code: Int32Array.from(g.lv as ArrayLike<number>),
        free: true,
        g,
      });
  }
  // Stretches of a number column: every one of them must hold something.
  const cut = (q: Col, at: Stretch[], ends: "said" | "lower" | "upper", w: number) => {
    const code = new Int32Array(t.n).fill(-1),
      n = new Int32Array(k),
      lo = new Array<number>(k).fill(Infinity),
      hi = new Array<number>(k).fill(-Infinity);
    let full = 0,
      got = 0;
    // A reading that stands where two stretches meet goes with the words ("over 10"), or with the upper one, or the lower one.
    const low = at.map((s) => at.some((x) => x.hi === s.lo)),
      high = at.map((s) => at.some((x) => x.lo === s.hi)),
      openLo = (j: number) => (low[j] && ends !== "said" ? ends === "upper" : !!at[j]!.openLo),
      openHi = (j: number) =>
        high[j] ? (ends === "said" ? !!at[j]!.openHi || !at.some((x) => x.lo === at[j]!.hi && x.openLo) : ends === "lower") : !!at[j]!.openHi;
    for (let i = 0; i < t.n; i++) {
      const v = q.num![i]!;
      if (Number.isNaN(v)) continue;
      full++;
      for (let j = 0; j < k; j++) {
        const s = at[j]!;
        if ((v > s.lo || (v === s.lo && !openLo(j))) && (v < s.hi || (v === s.hi && !openHi(j)))) {
          code[i] = j;
          n[j]!++;
          got++;
          if (v < lo[j]!) lo[j] = v;
          if (v > hi[j]!) hi[j] = v;
          break;
        }
      }
    }
    if (n.some((v) => !v) || got < full * (h.share ? 0.02 : 0.3)) return;
    const col = Math.max(about(what, q.name), about(names.join(" "), q.name));
    out.push({
      kind: "ranges",
      w: w * (0.1 + col + (got === full ? 0.3 : 0)),
      named: col >= 0.3 || q.made ? 0.9 : 0.6,
      k,
      code,
      col: q,
      ranges: lo.map((v, j) => [v, hi[j]!]),
    });
  };
  for (const q of t.cols) {
    if (!q.num || (q.levels && q.type !== "group")) continue;
    if (q.type === "date") {
      let lo = Infinity,
        hi = -Infinity;
      for (const v of q.num) {
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      const d = hi > lo ? days(names, lo, hi) : null;
      if (d) cut(q, d, "said", 60);
      continue;
    }
    if (st) {
      const u = inUnit(unit, q.unit);
      if (u === 0) continue;
      const s = u && u !== 1 ? st.at.map((x) => ({ ...x, lo: x.lo * u, hi: x.hi * u })) : st.at;
      cut(q, s, "said", 60);
      if (s.some((a) => s.some((b) => a.hi === b.lo))) {
        cut(q, s, "upper", 20);
        cut(q, s, "lower", 20);
      }
    }
  }
  // Each name a column of its own, the rest of the heading the same.
  const yesNo = h.share
      ? f.sorters.filter((s) => s.levels.length === 2 && !s.col.cut && s.levels.some((l) => /^yes$/i.test(l))).map((s) => s.col)
      : [],
    cols = [...f.nums.map((x) => x.c), ...yesNo].filter((q, i, a) => a.indexOf(q) === i),
    kinds = new Map<string, { at: (Col | null)[]; s: number[] }>(),
    heads = new Map(cols.map((q) => [q, unnumbered(q.name)])),
    T = likeness(
      names,
      cols.map((q) => heads.get(q)!),
    );
  cols.forEach((q, l) =>
    names.forEach((_, i) => {
      const s = T[i]![l]!;
      if (s < 0.3) return;
      const N = wordsOf(names[i]!),
        rest = [
          ...new Set(
            wordsOf(heads.get(q)!).words.filter(
              (w) => !N.words.some((z) => z === w || (z.length > 3 && w.length > 2 && (w.startsWith(z) || z.startsWith(w)))),
            ),
          ),
        ]
          .sort()
          .join(" "),
        key = `${q.unit ?? ""}|${yesNo.includes(q) ? "yes" : ""}|${rest}`,
        e = kinds.get(key) ?? kinds.set(key, { at: names.map(() => null), s: names.map(() => 0) }).get(key)!;
      if (s > e.s[i]!) {
        e.at[i] = q;
        e.s[i] = s;
      }
    }),
  );
  for (const e of kinds.values())
    if (e.at.every((q) => !!q) && new Set(e.at).size === k) {
      const s = e.s.reduce((a, b) => a + b, 0) / k;
      if (s >= 0.4) out.push({ kind: "columns", w: 100 ** s, named: s, k, cols: e.at as Col[] });
    }
  // "Resting pulse" and "After stairs": each name its own column in one unit, though the rest of the headings differ.
  if (!out.some((q) => q.kind === "columns"))
    for (const u of new Set(cols.map((q) => q.unit ?? ""))) {
      if (!u) continue;
      const mine = cols.map((_, l) => l).filter((l) => (cols[l]!.unit ?? "") === u && !yesNo.includes(cols[l]!)),
        best = names.map((_, i) => mine.filter((l) => T[i]![l]! >= 0.5).sort((a, b) => T[i]![b]! - T[i]![a]!)[0]);
      if (best.some((l) => l === undefined) || new Set(best).size < k) continue;
      const s = best.reduce<number>((a, l, i) => a + T[i]![l!]!, 0) / k;
      out.push({ kind: "columns", w: 0.3 * 100 ** s, named: s, k, cols: best.map((l) => cols[l!]!) });
    }
  // The names stand in the first row, under one heading over them all.
  const want = names.map((n) => {
    const v = wordsOf(n).nums;
    return v.length === 1 ? v[0]! : NaN;
  });
  if (want.every((v) => !Number.isNaN(v)))
    for (let i = 0; i < Math.min(3, t.n); i++) {
      const at = want.map((v) => t.cols.find((q) => q.num && !q.made && q.num[i] === v) ?? null);
      if (at.some((q) => !q) || new Set(at).size < k) continue;
      const skip = new Set<number>();
      for (let r = 0; r < t.n; r++) if (at.every((q, j) => q!.num![r] === want[j])) skip.add(r);
      out.push({ kind: "columns", w: 80, named: 0.8, k, cols: at as Col[], skip });
      break;
    }
  return out;
}

/* ---------------- worked out, and compared ---------------- */

const quant = (v: Float64Array, a: number, n: number, p: number) => {
  const h = (n - 1) * p,
    i = Math.floor(h),
    x = v[a + i]!;
  return i + 1 < n ? x + (h - i) * (v[a + i + 1]! - x) : x;
};
const WIDE: Partial<Record<Stat, number>> = { median: 1.25, p75: 1.36, p90: 1.7, p95: 2.1, p99: 3.7 };
const ones = (N: number): Base => ({ N, sd: 0, rms: 0, step: 1, lo: 0, hi: 1 });
/** How many different numbers this one could have been, in powers of ten: how spread such averages are, over the finest step that shows. */
function worth(stat: Stat, v: number, n: number, b: Base, k: number, w: Want, q = 0.5): number {
  if (!n || w.bound) return 0;
  const s = Math.abs(k),
    root = Math.sqrt(n);
  let wide: number,
    step = w.w;
  if (stat === "mean") {
    wide = (b.sd * s) / root;
    step = Math.max(step, (b.step * s) / n);
  } else if (stat in WIDE) {
    wide = (WIDE[stat]! * b.sd * s) / root;
    step = Math.max(step, (b.step * s) / (stat === "median" && n % 2 ? 1 : 2));
  } else if (stat === "total") {
    wide = b.rms * s * root;
    step = Math.max(step, b.step * s);
  } else if (stat === "count") wide = Math.sqrt(b.N * q * (1 - q));
  else if (stat === "share") {
    wide = s * Math.sqrt((q * (1 - q)) / n);
    step = Math.max(step, s / n);
  } else if (stat === "rate") wide = (Math.abs(v) * q) / root;
  else {
    wide = b.sd * s;
    step = Math.max(step, b.step * s);
  }
  return Math.max(0, Math.min(w.cap, log(Math.max(1, (3.54 * wide) / step))));
}
type Fit = { r: number[]; c: number[]; miss: number };
/** Which bucket each name is, by the numbers, with at most `slack` of them off. Names that are already placed stay where they are. */
function fit(W: (Want | null)[][], G: Float64Array, k: number, Mr: number, Mc: number, freeR: boolean, freeC: boolean, slack: number): Fit | null {
  const R = W.length,
    C = W[0]!.length,
    ok = (l: number, m: number, w: Want) => hit(G[l * Mc + m]! * k, w);
  // Every number must be somewhere before anything is paired up.
  let none = 0;
  for (let i = 0; i < R; i++)
    for (let j = 0; j < C; j++) {
      const w = W[i]![j];
      if (!w) continue;
      let q = 0;
      while (q < G.length && !hit(G[q]! * k, w)) q++;
      if (q === G.length && ++none > slack) return null;
    }
  const rowsFor = (c: number[]): Fit | null => {
    if (!freeR) {
      let miss = 0;
      for (let i = 0; i < R; i++)
        for (let j = 0; j < C; j++) {
          const w = W[i]![j];
          if (w && !ok(i, c[j]!, w) && ++miss > slack) return null;
        }
      return { r: W.map((_, i) => i), c, miss };
    }
    const can = W.map((row) => {
      const out: { l: number; miss: number }[] = [],
        full = row.reduce((n, w) => n + (w ? 1 : 0), 0);
      for (let l = 0; l < Mr; l++) {
        let miss = 0;
        for (let j = 0; j < C && miss <= slack; j++) if (row[j] && !ok(l, c[j]!, row[j]!)) miss++;
        if (miss <= slack && (miss < full || !full)) out.push({ l, miss });
      }
      return out;
    });
    if (can.some((q) => !q.length)) return null;
    const r = new Array<number>(R).fill(-1),
      used = new Set<number>();
    let miss = 0;
    for (const i of W.map((_, i) => i).sort((a, b) => can[a]!.length - can[b]!.length)) {
      const q = can[i]!.filter((x) => !used.has(x.l)).sort((a, b) => a.miss - b.miss || Math.abs(a.l - i) - Math.abs(b.l - i))[0];
      if (!q) return null;
      r[i] = q.l;
      used.add(q.l);
      miss += q.miss;
      if (miss > slack) return null;
    }
    return { r, c, miss };
  };
  const same = Array.from({ length: C }, (_, j) => j);
  if (!freeC) return rowsFor(same);
  // One row settles the columns, then the others must follow.
  let best: Fit | null = null;
  for (let l = 0; l < (freeR ? Mr : 1); l++) {
    const c = new Array<number>(C).fill(-1),
      used = new Set<number>();
    let off = 0;
    for (const j of same) {
      const w = W[0]![j];
      let at = -1;
      for (let m = 0; m < Mc; m++) if (w && !used.has(m) && ok(l, m, w) && (at < 0 || Math.abs(m - j) < Math.abs(at - j))) at = m;
      if (at < 0) {
        off++;
        continue;
      }
      c[j] = at;
      used.add(at);
    }
    if (off > slack || (off && C === 1)) continue;
    c.forEach((m, j) => {
      if (m < 0)
        for (let q = 0; q < Mc; q++)
          if (!used.has(q)) {
            c[j] = q;
            used.add(q);
            break;
          }
    });
    if (c.some((m) => m < 0)) continue;
    const f = rowsFor(c);
    if (f && (!best || f.miss < best.miss)) best = f;
    if (best && !best.miss) break;
  }
  return best;
}
/** What it costs that the numbers chose which bucket is which. In the file's own order is the likeliest. */
function chosen(k: number, L: number, at: number[]): number {
  if (k === L && at.every((v, i) => v === i)) return log(2);
  let s = log(2);
  for (let i = 0; i < k; i++) s += log(L - i);
  return s;
}

/* ---------------- the hunt ---------------- */

/** Every row as long as the names over it: a place with nothing in it is a gap. */
export const squared = (c: Copied): Copied => {
  const C = Math.max(1, c.across.length);
  return c.rows.every((r) => r.cells.length >= C)
    ? c
    : { ...c, rows: c.rows.map((r) => (r.cells.length >= C ? r : { ...r, cells: Array.from({ length: C }, (_, j) => r.cells[j] ?? null) })) };
};
/** For the tests: hears how the whole is shared out before anything is tried. */
export const spy: { plan?: (share: number, say: string) => void } = {};
const said = (a: Axis) =>
  `${a.kind}${a.free ? " free" : ""} ${a.g?.col.name ?? a.col?.name ?? a.cols?.map((q) => q.name).join("/") ?? ""} (${a.w.toFixed(1)}, ${a.named.toFixed(2)})`;
const SCALES: [number, number][] = [
  [1, 0.05],
  [10, 2],
  [0.1, 2],
  [100, 2],
  [0.01, 2],
  [1000, 1.6],
  [0.001, 1.6],
  [1e6, 2.2],
  [1e-6, 2.2],
  [60, 2],
  [1 / 60, 2],
  [3600, 2.3],
  [1 / 3600, 2.3],
];

export function hunt(asked: Copied, material: Material, most = MOST_MS): Hunt {
  const given = squared(asked);
  const bare = <T extends { name: string }>(l: T[]) => {
      const n = l.map((q) => uncounted(q.name));
      return new Set(n).size < l.length ? l : l.map((q, i) => ({ ...q, name: n[i]! }));
    },
    copied: Copied = { ...given, rows: bare(given.rows), across: bare(given.across) };
  const t0 = now(),
    done: Hunt = { best: null, all: [], tried: 0, work: 0, ms: 0, stopped: false },
    C = Math.max(1, copied.across.length),
    clock = clockIn(copied),
    W = copied.rows.map((r) => Array.from({ length: C }, (_, j) => wantOf(r.cells[j], clock))),
    R = W.length,
    of = W.flat().filter((w) => w && !w.bound).length;
  const late = () => (done.stopped ||= done.work > WORK.most || (done.work > WORK.least && now() - t0 > most)),
    end = () => {
      done.ms = now() - t0;
      return done;
    };
  if (
    of < 2 ||
    !["dots", "pairs", "sides", "lines", "shares"].includes(copied.kind) ||
    (copied.kind === "shares" && copied.across.length !== 2) ||
    copied.rows.some((r) => r.cells.length !== C || r.cells.some((q) => q && !(Number.isFinite(q.v) && q.dp >= 0 && q.dp <= 15)))
  )
    return end();
  const h = hintsOf(copied, material),
    slack = of >= 5 ? 1 : 0,
    shares = copied.kind === "shares" && C === 2,
    need = of <= 3 ? 0.5 : 1.2,
    top = W.flat().reduce((s, w) => s + (w && !w.bound ? w.cap : 0), 0);
  // The parts of one whole: every whole the same number, and the parts add up to it.
  const oneWhole = shares && R > 1 && W.every((r) => r[1] && r[1].v === W[0]![1]?.v),
    addUp = oneWhole && W.reduce((s, r) => s + (r[0]?.v ?? 0), 0) === W[0]![1]!.v;
  const F = framesOf(copied, material, h),
    plans: Plan[] = [],
    stat = (s: Stat) => h.stat.get(s) ?? 1e-3,
    NUMS: Stat[] = ["mean", "total", "median", "highest", "lowest", "p95", "p90", "p75", "p99"],
    sNum = shares ? 0 : NUMS.reduce((a, s) => a + stat(s), 0),
    sYes = shares ? 0.8 : h.share ? stat("share") : 0,
    sPair = shares ? 0.2 : stat("rate"),
    sCount = shares ? 0 : stat("count"),
    sum = (q: { w: number }[]) => q.reduce((a, x) => a + x.w, 0);
  /** All that could be measured in this plan, as one weight. The lines the words draw are weighed on top of it: they pay for every try there is, and what the file answers by itself pays for none of theirs. */
  const mass = (p: Plan, lines = false) => {
    const cols = p.r.kind === "columns" ? p.r.cols! : p.c.kind === "columns" ? p.c.cols! : null;
    if (cols) {
      const n = cols.map((q) => p.f.nums.find((x) => x.c === q)?.w ?? 0),
        y = cols.map((q) => p.f.yes.find((x) => x.z.col === q)?.w ?? 0);
      return (n.every((v) => v > 0) ? sNum * Math.max(...n) : 0) + (y.every((v) => v > 0) ? sYes * Math.max(...y) : 0);
    }
    const own = [p.r.g?.col, p.r.col, p.c.g?.col, p.c.col],
      nums = sum(p.f.nums.filter((q) => !own.includes(q.c)));
    if (p.r.kind === "stats" || p.c.kind === "stats") return nums;
    return (
      (partOf(p.r) ? partsWeight("rows") : 0) +
      (partOf(p.c) ? partsWeight("across") : 0) +
      dull(p) *
        (sNum * nums +
          sYes * sum(p.f.yes.filter((q) => (lines || !q.z.col.cut) && !own.includes(q.z.col))) +
          sPair * sum(p.f.pairs.filter((q) => !own.includes(q.a.c) && !own.includes(q.b.c))) +
          sCount)
    );
  };
  // Shares that add up to 100% down each group, or along it, are nearly always how a group is made up.
  const sums = (side: "rows" | "across") => {
      const a = side === "rows" ? C : R,
        b = side === "rows" ? R : C;
      if (b < 2) return false;
      for (let x = 0; x < a; x++) {
        let s = 0,
          tol = 0;
        for (let y = 0; y < b; y++) {
          const w = side === "rows" ? W[y]![x] : W[x]![y];
          if (!w || w.bound) return false;
          s += w.v;
          tol += w.tol;
        }
        if (![1, 100].some((n) => Math.abs(s - n) <= tol + 1e-9 && s > 0)) return false;
      }
      return true;
    },
    added = { rows: sums("rows"), across: sums("across") };
  const addsUp = (side: "rows" | "across") => added[side],
    partsWeight = (side: "rows" | "across") => (shares || !h.share ? 0 : stat("share") * (added[side] ? 1.5 : 0.1));
  /** The column a side's names are bands or answers of, where they are its own names and none of them is left to the numbers. */
  const partOf = (a: Axis): Col | null =>
    a.kind === "ranges" ? a.col! : a.kind === "levels" && !a.free && a.named >= 0.5 && !a.g!.col.odds ? a.g!.col : null;
  /** Where the names cut a column up and every group adds up to 100%, an average or a total would hardly come to that, least of all by stretches of a number. */
  const dull = (p: Plan): number => {
    if (shares || !h.share) return 1;
    const a = added.rows && partOf(p.r) ? p.r : added.across && partOf(p.c) ? p.c : null;
    return !a ? 1 : a.kind === "ranges" ? 0.02 : 0.2;
  };
  let Z = 0,
    ZL = 0;
  for (const f of F) {
    const rs = axesOf(
        f,
        copied.rows.map((r) => r.name),
        `${copied.rowIs} ${copied.rowsAre} ${copied.title}`,
        undefined,
        h,
      ),
      cs =
        shares || C < 2
          ? [NONE]
          : axesOf(
              f,
              copied.across.map((a) => a.name),
              `${copied.acrossName ?? ""} ${copied.title}`,
              copied.acrossUnit,
              h,
            );
    for (const r of rs)
      for (const c of cs) {
        if ((r.kind === c.kind && (r.kind === "columns" || r.kind === "stats")) || r.k * c.k > 900) continue;
        const a = r.g?.col ?? r.col,
          b = c.g?.col ?? c.col;
        if (a && a === b) continue;
        if (r.kind === "none" && c.kind === "none" && !shares) continue;
        const p: Plan = { f, r, c, w: f.w * r.w * c.w },
          m = p.w * mass(p),
          l = p.w * mass(p, true);
        if (l > 0) {
          plans.push(p);
          Z += m;
          ZL += l;
        }
      }
  }
  for (const p of plans) p.w /= Z || ZL || 1;
  const toll = Z ? log(ZL / Z) : 0;
  if (spy.plan)
    for (const p of [...plans].sort((a, b) => b.w * mass(b, true) - a.w * mass(a, true)))
      spy.plan(
        p.w * mass(p, true),
        `${p.f.t.id} rows ${said(p.r)} across ${said(p.c)} | ${p.f.nums.map((m) => `${m.c.name} ${m.w.toFixed(1)}`).join(", ")}${
          p.f.yes.length
            ? ` | ${[...p.f.yes]
                .sort((a, b) => b.w - a.w)
                .slice(0, 4)
                .map((y) => `${y.z.col.name}=${y.at.map((l) => y.z.levels[l]).join("/")} ${y.w.toFixed(1)}`)
                .join(", ")}`
            : ""
        }`,
      );

  const put = (
    p: Plan,
    cut: Cut,
    way: Way,
    x: { stat: Stat; y: string[]; worth: number; cost: number; hit: number; readings: number; n: number; words: number } & Partial<Behind> & {
        parts?: number;
      },
    ft: Fit,
  ) => {
    const f = p.f,
      split = (a: Axis, at: number[]): Split | undefined =>
        a.kind === "levels"
          ? { kind: "levels", col: a.g!.col.name, levels: (a.free ? at : a.at!).map((l) => a.g!.levels[l]!) }
          : a.kind === "ranges"
            ? { kind: "ranges", col: a.col!.name, ranges: a.ranges! }
            : a.kind === "columns"
              ? { kind: "columns", cols: a.cols!.map((q) => q.name) }
              : a.kind === "stats"
                ? { kind: "stats", stats: a.stats! }
                : undefined;
    const rows = split(p.r, ft.r),
      across = split(p.c, ft.c),
      { words, ...rest } = x,
      named = Math.max(p.r.named, p.c.named, words);
    if (f.strict && Math.max(p.r.named, p.c.named) < 0.45) return;
    done.all.push({
      table: f.t.id,
      ...(rows ? { rows } : {}),
      ...(across ? { across } : {}),
      ...(way.where ? { only: way.where } : {}),
      ...(cut.all ? { whole: true as const } : {}),
      of,
      sure: Math.min(x.worth - x.cost, x.parts ?? Infinity) - (x.hit < of ? log(of) : 0),
      named,
      ...(f.own || (f.bare && !cutOf(f.t, x.y)) ? {} : { made: f.t }),
      from: f.t.from.kind,
      ...rest,
    });
  };

  // An average can't stand outside its own readings, nor a total be more than all of them: which scales are left for each column.
  const holds = new Map<Num, { mid: [number, number][]; adds: [number, number][] }>(),
    base = (f: Frame, q: Col) => f.base.get(q) ?? f.base.set(q, baseOf(q, f.t.keep)).get(q)!;
  const scalesOf = (f: Frame, q: Num, cols?: Col[]) => {
    const old = cols ? null : holds.get(q);
    if (old) return old;
    const bs = (cols ?? [q.c]).map((x) => base(f, x)),
      b = { N: Math.max(...bs.map((x) => x.N)), lo: Math.min(...bs.map((x) => x.lo)), hi: Math.max(...bs.map((x) => x.hi)) },
      u = q.unit,
      s: [number, number][] = u
        ? u === 1
          ? [[1, 0]]
          : [
              [u, 0.05],
              [1, 1.5],
            ]
        : SCALES.map(([k, w]) => [k, k === 100 && h.share ? 0.6 : w]),
      all = h.change ? [...s, ...s.slice(0, 1).map(([k, w]): [number, number] => [-k, w + 0.5])] : s,
      most = b.N * Math.max(Math.abs(b.lo), Math.abs(b.hi));
    const left = (ok: (v: number, tol: number) => boolean) =>
      all.filter(([k]) => {
        let out = 0;
        for (const row of W) for (const w of row) if (w && !w.bound && !ok(w.v / k, w.tol / Math.abs(k)) && ++out > slack) return false;
        return true;
      });
    const got = { mid: left((v, e) => v >= b.lo - e && v <= b.hi + e), adds: left((v, e) => Math.abs(v) <= most + e) };
    if (!cols) holds.set(q, got);
    return got;
  };
  const size = Math.max(0, ...F.map((f) => f.t.n)),
    idx = new Int32Array(size),
    pos = new Int32Array(size),
    at = new Int32Array(size),
    lvl = new Uint8Array(size),
    gaps = new Map<Col, Uint8Array | null>(),
    gapsOf = (q: Col) => {
      if (!gaps.has(q)) {
        const g = Uint8Array.from(q.num!, (v) => (v !== v ? 1 : 0));
        gaps.set(q, g.some((v) => v) ? g : null);
      }
      return gaps.get(q)!;
    };

  /** Whether so many of one for so many of the other could come to these numbers at all. */
  const could = (f: Frame, g: Pair) => {
    const a = base(f, g.a.c),
      b = base(f, g.b.c);
    if (a.lo < 0 || b.lo < 0) return false;
    if (shares) return W.every((r) => (!r[0] || r[0].v <= a.N * a.hi) && (!r[1] || r[1].v <= b.N * b.hi));
    const k = h.rate || (h.share ? 100 : 1);
    return W.every((r) =>
      r.every((w) => !w || w.bound || ((w.v + w.tol) / k >= a.lo / (b.hi || 1) && (b.lo <= 0 || (w.v - w.tol) / k <= a.hi / b.lo))),
    );
  };

  /** One way of splitting a table and one column that says which rows to use, over everything it could be measuring. */
  const look = (p: Plan, cut: Cut) => {
    const { f, r, c } = p,
      t = f.t,
      S = cut.L + 1,
      Lr = r.code ? r.k : 1,
      Lc = c.code ? c.k : 1,
      K = Lr * Lc,
      KS = K * S,
      skip = r.skip ?? c.skip;
    let m = 0;
    at.fill(-1, 0, t.n);
    done.work += 2 * t.n;
    for (let i = 0; i < t.n; i++) {
      if ((!cut.all && !t.keep[i]) || skip?.has(i)) continue;
      const x = r.code ? r.code[i]! : 0,
        y = c.code ? c.code[i]! : 0;
      if (x < 0 || y < 0) continue;
      const s = cut.lv ? cut.lv[i]! : 0,
        j = x * Lc + y;
      at[i] = j;
      lvl[i] = s < 0 ? cut.L : s;
      idx[m] = i;
      pos[m++] = j * S + lvl[i]!;
    }
    if (m < 4 || m * (r.cols ?? c.cols ?? [0]).length < (r.stats || c.stats ? 4 : of)) return;
    const own = [r.g?.col, r.col, c.g?.col, c.col, cut.own ? undefined : cut.col],
      cols = r.kind === "columns" ? r.cols! : c.kind === "columns" ? c.cols! : null,
      stats = r.kind === "stats" ? r.stats! : c.kind === "stats" ? c.stats! : null,
      down = r.kind === "columns" || r.kind === "stats";
    const Mr = r.kind === "none" ? 1 : r.k,
      Mc = shares ? 2 : c.kind === "none" ? 1 : c.k,
      cost0 = -log(p.w),
      lm = log(mass(p)),
      lmL = log(mass(p, true)),
      d0 = -log(dull(p)),
      freed = (ft: Fit) => (r.free ? chosen(R, Lr, ft.r) : 0) + (c.free ? chosen(C, Lc, ft.c) : 0);
    /** One way's own count or sum in each bucket, from the counts by bucket and answer. */
    const take = (a: ArrayLike<number>, way: Way, Q = K) => {
      const out = new Float64Array(Q);
      for (let j = 0; j < Q; j++) {
        if (!way.but) {
          out[j] = a[j * S + way.k]!;
          continue;
        }
        let q = cut.gaps ? a[j * S + cut.L]! : 0;
        for (let l = 0; l < cut.L; l++) if (l !== way.k) q += a[j * S + l]!;
        out[j] = q;
      }
      return out;
    };
    const tally = (x: Float64Array, hole?: Uint8Array) => {
      done.work += m;
      const n = new Int32Array(KS),
        s = new Float64Array(KS);
      for (let q = 0; q < m; q++) {
        const i = idx[q]!,
          v = x[i]!;
        if (v !== v || (hole && hole[i])) continue;
        const j = pos[q]!;
        n[j]!++;
        s[j]! += v;
      }
      return { n, s };
    };
    /** The readings of one way in order, bucket by bucket: dealt out from the whole column's own order, so nothing is sorted twice. */
    const order = (q: Col, n: Float64Array, way: Way, hole?: Uint8Array) => {
      done.work += 2 * t.n;
      const x = q.num!,
        all =
          f.order.get(q) ??
          f.order
            .set(
              q,
              Int32Array.from({ length: t.n }, (_, i) => i)
                .filter((i) => x[i] === x[i])
                .sort((a, b) => x[a]! - x[b]!),
            )
            .get(q)!,
        off = new Int32Array(K + 1);
      for (let j = 0; j < K; j++) off[j + 1] = off[j]! + n[j]!;
      const v = new Float64Array(off[K]!),
        to = off.slice(),
        k = way.k,
        L = cut.L,
        but = !!way.but,
        gaps = !!cut.gaps;
      for (let z = 0; z < all.length; z++) {
        const i = all[z]!,
          j = at[i]!;
        if (j < 0 || (hole && hole[i])) continue;
        const s = lvl[i]!;
        if (but ? s === k || (s === L && !gaps) : s !== k) continue;
        v[to[j]!++] = x[i]!;
      }
      return { off, v, n };
    };
    const place = (o: { off: Int32Array; v: Float64Array; n: Float64Array }, s: Stat) =>
      o.n.map((n, j) => (!n ? NaN : s in PLACE ? quant(o.v, o.off[j]!, n, PLACE[s]!) : s === "highest" ? o.v[o.off[j]! + n - 1]! : o.v[o.off[j]!]!));
    /** Several buckets' numbers side by side, for columns or statistics as one of the axes. */
    const weave = (parts: Float64Array[]) => {
      const v = new Float64Array(Mr * Mc);
      for (let a = 0; a < parts.length; a++) for (let j = 0; j < K; j++) v[down ? a * Mc + j : j * Mc + a] = parts[a]![j]!;
      return v;
    };

    const test = (
      make: () => Float64Array,
      N: Float64Array,
      way: Way,
      x: {
        stat: Stat;
        y: string[];
        words: number;
        cost: number;
        scales: [number, number][];
        value: (l: number, m: number, k: number, w: Want) => number;
        key?: (l: number, m: number) => string;
        /** What the first of each two numbers has to pay for by itself. */ alone?: number;
      } & Partial<Behind>,
    ) => {
      done.tried++;
      done.work += 400;
      const { cost, scales, value, key, alone, ...rest } = x;
      let G: Float64Array | null = null,
        least = -1;
      if (r.free || c.free) for (let q = 0; q < N.length; q++) if (N[q]! > 0 && (least < 0 || N[q]! < N[least]!)) least = q;
      for (const [k, kc] of scales) {
        if (cost + kc > top - need || (got && 10 ** -(cost + kc) < got / 30)) continue;
        // On a long table: whether these numbers could be worth it at all, before anything is added up.
        if (m > 600) {
          const goal = cost + kc + need - 1;
          let can = 0;
          for (let i = 0; i < R && can < goal; i++)
            for (let j = 0; j < C && can < goal; j++) {
              const w = W[i]![j];
              if (w) can += least < 0 ? value(i, j, k, w) : value(Math.floor(least / Mc), shares ? j : least % Mc, k, w);
            }
          if (can < goal) continue;
        }
        G ??= make();
        if (!r.free && !c.free && !slack && W[0]![0] && !hit(G[0]! * k, W[0]![0]!)) continue;
        const ft = fit(W, G, k, Mr, Mc, !!r.free, !!c.free, slack);
        if (!ft) continue;
        let gain = 0,
          hits = 0,
          readings = 0,
          first = 0;
        const seen = new Set<string>(),
          per = new Map<string, number>(),
          v0 = new Set<number>();
        for (let i = 0; i < R; i++)
          for (let j = 0; j < C; j++) {
            const w = W[i]![j];
            if (!w || w.bound) continue;
            const l = ft.r[i]!,
              q = ft.c[j]!;
            if (!hit(G[l * Mc + q]! * k, w)) continue;
            hits++;
            const id = key ? key(l, q) : `${l}|${q}`;
            per.set(stats ? `${down ? q : l}` : id, N[l * Mc + q]!);
            if (seen.has(id)) continue;
            seen.add(id);
            const g = value(l, q, k, w) * (v0.has(w.v) ? 0.5 : 1);
            gain += g;
            if (!j) first += g;
            v0.add(w.v);
          }
        const each = [...per.values()].sort((a, b) => a - b);
        for (const n of each) readings += n;
        if ((each[each.length >> 1] ?? 0) < 2 || readings < 8 || readings < each.length * 2) continue;
        put(
          p,
          cut,
          way,
          {
            ...rest,
            ...(k !== 1 ? { scale: Number(k.toPrecision(12)) } : {}),
            worth: gain,
            cost: cost + kc + freed(ft),
            ...(alone !== undefined ? { parts: first - alone - (r.free ? freed(ft) : 0) } : {}),
            hit: hits,
            readings,
            n: readings,
          } as never,
          ft,
        );
      }
    };
    const ways = cut.ways.map((way) => ({ way, c0: cost0 - log(way.w) })).filter((q) => q.c0 < top - need + 2.6);
    if (!ways.length) return;
    const later: Stat[] = h.said && (h.said in PLACE || h.said === "highest" || h.said === "lowest") ? [h.said] : [];

    if (!shares) {
      /* Numbers: one column, or a family of them. */
      const sets: { cols: Col[]; m?: Num; w: number; both?: boolean }[] = cols
        ? cols.every((q) => q.num)
          ? [{ cols, m: f.nums.find((x) => x.c === cols[0]), w: Math.max(...cols.map((q) => f.nums.find((x) => x.c === q)?.w ?? 0)) / 2 }]
          : []
        : f.nums.filter((x) => !own.includes(x.c)).map((x) => ({ cols: [x.c], m: x, w: x.w }));
      if (
        cols &&
        sets.length &&
        cols.some((q) => {
          for (let i = 0; i < m; i++) if (Number.isNaN(q.num![idx[i]!]!)) return true;
          return false;
        })
      )
        sets.push({ ...sets[0]!, both: true });
      for (const s of sets) {
        const c1 = d0 - log(s.w || 1e-9),
          light = c1 - log(stats ? 1 : Math.max(stat("mean"), stat("median"), stat("total")));
        const on = ways.filter((q) => q.c0 + light < top - need);
        if (!on.length) continue;
        const { mid, adds } = scalesOf(f, s.m!, cols ? s.cols : undefined),
          b0 = s.cols.map((q) => base(f, q));
        if (!mid.length && (stats || !adds.length)) continue;
        const hole = s.both ? Uint8Array.from({ length: t.n }, (_, i) => (s.cols.some((q) => Number.isNaN(q.num![i]!)) ? 1 : 0)) : undefined,
          T = s.cols.map((q) => tally(q.num!, hole)),
          words = s.m && (s.m.words >= 0.4 || s.m.unit) ? 0.5 : 0,
          y = s.cols.map((q) => q.name),
          extra = s.both ? { both: true as const } : {};
        for (const { way, c0 } of on) {
          const n = T.map((q) => take(q.n, way)),
            total = n.reduce((a, q) => a + q.reduce((x, v) => x + v, 0), 0);
          if (total < Math.max(8, of)) continue;
          const N = cols ? weave(n) : stats ? weave(stats.map(() => n[0]!)) : n[0]!,
            bOf = (l: number, q: number) => (cols ? b0[down ? l : q]! : b0[0]!),
            list: [Stat, () => Float64Array][] = [];
          if (stats)
            list.push([
              "mean",
              () => {
                const o = order(s.cols[0]!, n[0]!, way);
                return weave(
                  stats.map((z) =>
                    z === "mean" ? take(T[0]!.s, way).map((v, j) => v / n[0]![j]!) : z === "total" ? take(T[0]!.s, way) : place(o, z),
                  ),
                );
              },
            ]);
          else {
            let sorted: ReturnType<typeof order>[] | null = null;
            const sums = T.map((q) => take(q.s, way)),
              make = (z: Stat) => () => {
                const g =
                  z === "mean"
                    ? sums.map((q, a) => q.map((v, j) => v / n[a]![j]!))
                    : z === "total"
                      ? sums
                      : (sorted ??= s.cols.map((q, a) => order(q, n[a]!, way, hole))).map((o) => place(o, z));
                return cols ? weave(g) : g[0]!;
              };
            for (const z of ["mean", "total", ...(!cut.col ? NUMS.slice(2) : later)] as Stat[]) list.push([z, make(z)]);
          }
          for (const [z, make] of list) {
            const cost = c0 + c1 - (stats ? 0 : log(stat(z))),
              scales = z === "total" ? adds : mid;
            if (cost > top - need || !scales.length) continue;
            test(make, N, way, {
              stat: z,
              y,
              words,
              cost,
              scales,
              ...extra,
              value: (l, q, k, w) => {
                const zz = stats ? stats[down ? l : q]! : z;
                return worth(zz, w.v, N[l * Mc + q]!, bOf(l, q), k, w);
              },
            });
          }
        }
      }
      /* How many rows each group has. */
      if (!cols && !stats && W.every((q) => q.every((w) => !w || (w.w === 1 && w.v >= 0)))) {
        const n = new Int32Array(KS);
        for (let q = 0; q < m; q++) n[pos[q]!]!++;
        for (const { way, c0 } of ways) {
          const cost = c0 + d0 - log(sCount || 1e-9);
          if (cost > top - need) continue;
          const g = take(n, way),
            total = g.reduce((a, v) => a + v, 0);
          test(() => g, g, way, {
            stat: "count",
            y: [],
            words: 0,
            cost,
            scales: [[1, 0]],
            value: (l, q, _k, w) => worth("count", w.v, w.v, ones(total), 1, w, Math.max(0.02, Math.min(0.98, w.v / Math.max(1, total)))),
          });
        }
      }
    }
    /* How much of each group falls in each band, or gives each answer: rows there over all of the group's that have a reading. The last band of a group that adds up to 100% is what the others leave. */
    if (!shares && h.share && !cols && !stats)
      for (const side of ["rows", "across"] as const) {
        const part = side === "rows" ? r : c,
          other = side === "rows" ? c : r,
          q = partOf(part);
        if (!q) continue;
        const w0 = partsWeight(side);
        if (!w0 || ways.every((x) => x.c0 - log(w0) > top - need)) continue;
        const gone = q.num ? gapsOf(q) : null,
          lv = q.num ? null : q.lv!;
        const G = side === "rows" ? Lc : Lr,
          inGroup = (j: number) => (side === "rows" ? j % Lc : Math.floor(j / Lc)),
          inPart = (j: number) => (side === "rows" ? Math.floor(j / Lc) : j % Lc),
          num = new Int32Array(KS),
          den = new Int32Array(G * S);
        done.work += t.n;
        for (let i = 0; i < m; i++) num[pos[i]!]!++;
        for (let i = 0; i < t.n; i++) {
          if ((!cut.all && !t.keep[i]) || skip?.has(i) || (gone && gone[i]) || (lv && lv[i]! < 0)) continue;
          const o = other.code ? other.code[i]! : 0;
          if (o < 0) continue;
          const s = cut.lv ? cut.lv[i]! : 0;
          den[o * S + (s < 0 ? cut.L : s)]!++;
        }
        for (const { way, c0 } of ways) {
          const cost = c0 - log(w0);
          if (cost > top - need) continue;
          const a = take(num, way),
            d = take(den, way, G),
            total = d.reduce((x, v) => x + v, 0);
          if (total < 8 || d.some((v) => !v)) continue;
          const pooled = new Float64Array(part.k);
          for (let j = 0; j < K; j++) pooled[inPart(j)]! += a[j]! / total;
          const last = addsUp(side) ? part.k - 1 : -1;
          test(() => a.map((v, j) => v / d[inGroup(j)]!), a, way, {
            stat: "share",
            y: [q.name],
            bands: side,
            words: 0,
            cost,
            scales: [
              [100, 0.02],
              [1, 1.3],
            ],
            value: (l, x, k, w) => {
              const p = side === "rows" ? l : x;
              return p === last ? 0 : worth("share", w.v, d[side === "rows" ? x : l]!, ones(total), k, w, Math.max(0.02, Math.min(0.98, pooled[p]!)));
            },
          });
        }
      }
    /* Yes or no, or some of a column's answers: as a percentage, or as the part and the whole. */
    if (sYes) {
      const zs = cols ? null : new Map<Sorter, Yes[]>();
      if (zs) for (const y of f.yes) if (!own.includes(y.z.col)) (zs.get(y.z) ?? zs.set(y.z, []).get(y.z)!).push(y);
      const groups: Yes[][] = cols
        ? [cols.map((q) => f.yes.find((y) => y.z.col === q && /^(?:yes|y|true|1)$/i.test(y.z.levels[y.at[0]!]!))!)].filter((q) => q.every(Boolean))
        : [...zs!.values()];
      for (const g of groups) {
        const many = cols ? g : [g[0]!],
          T = many.map(({ z }) => {
            const Q = z.levels.length,
              a = new Int32Array(KS * Q);
            done.work += m;
            for (let q = 0; q < m; q++) {
              const l = z.lv[idx[q]!]!;
              if (l >= 0) a[l * KS + pos[q]!]!++;
            }
            return { a, Q };
          });
        const level = (q: number, l: number, way: Way) => take(T[q]!.a.subarray(l * KS, (l + 1) * KS), way),
          whole = (q: number, way: Way) => {
            const n = new Float64Array(K);
            for (let l = 0; l < T[q]!.Q; l++) {
              const v = level(q, l, way);
              for (let j = 0; j < K; j++) n[j]! += v[j]!;
            }
            return n;
          };
        for (const { way, c0 } of ways) {
          const wholes = many.map((_, q) => whole(q, way)),
            N0 = wholes.reduce((a, n) => a + n.reduce((x, v) => x + v, 0), 0);
          if (N0 < 8) continue;
          for (const y of cols ? [g[0]!] : g) {
            const line = !cols && !!y.z.col.cut,
              own1 = d0 - log(sYes * (cols ? Math.max(...g.map((q) => q.w)) : y.w)),
              cost = c0 + own1 + (line ? toll : 0);
            if (cost > top - need) continue;
            const parts = many.map((_, q) => {
                const n = new Float64Array(K);
                for (const l of cols ? g[q]!.at : y.at) {
                  const v = level(q, l, way);
                  for (let j = 0; j < K; j++) n[j]! += v[j]!;
                }
                return n;
              }),
              Y = parts.reduce((a, n) => a + n.reduce((x, v) => x + v, 0), 0),
              rate = Y / N0;
            if (!Y) continue;
            const names = cols ? cols.map((q) => q.name) : [y.z.col.name],
              yes = y.at.map((l) => y.z.levels[l]!),
              words = y.said >= 0.5 ? 0.5 : 0;
            if (shares) {
              const a = cols ? weave1(parts, wholes) : grid2(parts[0]!, wholes[0]!),
                n2 = Float64Array.from(a, (_, i) => a[i | 1]!),
                val = (l: number, q: number, _k: number, w: Want) =>
                  q
                    ? worth("count", w.v, w.v, ones(N0), 1, w, Math.min(0.9, a[l * 2 + 1]! / N0))
                    : worth("count", w.v, w.v, ones(a[l * 2 + 1]!), 1, w, Math.max(0.02, Math.min(0.98, rate)));
              if (Y < N0)
                test(() => a, n2, way, {
                  stat: "share",
                  y: names,
                  yes,
                  words,
                  cost: cost + (addUp ? 1 : oneWhole ? 0.15 : 0.05),
                  alone: own1 + (line ? lmL : lm),
                  scales: [[1, 0]],
                  value: val,
                  key: (l, q) => `${l}|${q}`,
                });
              // "8 of the 41 expert parts": a share of the yeses themselves, so the whole is one number and the last part is what the others leave.
              if (oneWhole && !cols && Y >= 8) {
                const inAll = level2(y, way),
                  b = grid2(parts[0]!, new Float64Array(K).fill(inAll));
                test(
                  () => b,
                  Float64Array.from(b, (_, i) => (i % 2 ? 0 : b[i]!)),
                  way,
                  {
                    stat: "share",
                    y: names,
                    yes,
                    words,
                    cost: cost + (addUp ? 0.05 : 0.6),
                    alone: c0 - lm,
                    scales: [[1, 0]],
                    ofYes: true,
                    key: (l, q) => (q ? "whole" : `${l}`),
                    value: (l, q, _k, w) =>
                      q
                        ? worth(
                            "count",
                            w.v,
                            w.v,
                            ones(N0),
                            1,
                            w,
                            Math.min(
                              0.9,
                              inAll /
                                Math.max(
                                  inAll + 1,
                                  T[0]!.a.reduce((x, v) => x + v, 0),
                                ),
                            ),
                          )
                        : addUp && l === R - 1
                          ? 0
                          : worth("count", w.v, w.v, ones(inAll), 1, w, 1 / Math.max(2, Lr)),
                  },
                );
              }
            } else
              test(
                () => (cols ? weave(parts.map((q, a) => q.map((v, j) => v / wholes[a]![j]!))) : parts[0]!.map((v, j) => v / wholes[0]![j]!)),
                cols ? weave(wholes) : wholes[0]!,
                way,
                {
                  stat: "share",
                  y: names,
                  yes,
                  words,
                  cost,
                  scales: [
                    [100, 0.05],
                    [1, 1],
                  ],
                  value: (l, q, k, w) =>
                    worth(
                      "share",
                      w.v,
                      cols ? wholes[down ? l : q]![down ? q : l]! : wholes[0]![l * Mc + q]!,
                      ones(N0),
                      k,
                      w,
                      Math.max(0.02, Math.min(0.98, rate)),
                    ),
                },
              );
          }
        }
        function level2(y: Yes, way: Way) {
          let n = 0;
          const { z } = y;
          for (let i = 0; i < t.n; i++) {
            if ((!cut.all && !t.keep[i]) || !y.at.includes(z.lv[i]!)) continue;
            const s = cut.lv ? cut.lv[i]! : 0;
            if (way.but ? s !== way.k && (s >= 0 || cut.gaps) : s === way.k) n++;
          }
          return n;
        }
      }
    }
    /* So many of one thing for so many of another, each added up over the group first. */
    if (sPair && f.pairs.length && !cols && !stats) {
      const T = new Map<string, ReturnType<typeof tally>>(),
        of1 = (q: Col, other: Col) => {
          const g = gapsOf(other),
            key = `${q.name}|${g ? other.name : ""}`;
          return T.get(key) ?? T.set(key, tally(q.num!, g ?? undefined)).get(key)!;
        };
      for (const g of f.pairs) {
        if (own.includes(g.a.c) || own.includes(g.b.c)) continue;
        const c1 = d0 - log(sPair * g.w);
        if (ways.every((q) => q.c0 + c1 > top - need) || !could(f, g)) continue;
        const A = of1(g.a.c, g.b.c),
          B = of1(g.b.c, g.a.c);
        for (const { way, c0 } of ways) {
          if (c0 + c1 > top - need) continue;
          const a = take(A.s, way),
            b = take(B.s, way),
            n = take(A.n, way),
            ba = base(f, g.a.c),
            bb = base(f, g.b.c),
            words = g.said >= 0.4 ? 0.5 : 0,
            y = [g.a.c.name, g.b.c.name];
          if (shares)
            test(() => grid2(a, b), grid2(n, n), way, {
              stat: "share",
              y,
              words,
              cost: c0 + c1,
              alone: c1 + lm,
              scales: [[1, 0]],
              value: (l, q, _k, w) => worth("total", w.v, n[l]!, q ? bb : ba, 1, w),
              key: (l, q) => `${l}|${q}`,
            });
          else
            test(() => a.map((v, j) => (b[j]! > 0 ? v / b[j]! : NaN)), n, way, {
              stat: "rate",
              y,
              words,
              cost: c0 + c1,
              scales: [[h.rate || (h.share ? 100 : 1), 0]],
              value: (l, q, k, w) =>
                worth("rate", w.v, n[l * Mc + q]!, ba, k, w, Math.hypot(ba.sd / Math.max(1e-9, ba.rms), bb.sd / Math.max(1e-9, bb.rms))),
            });
        }
      }
    }
    function grid2(a: Float64Array, b: Float64Array) {
      const v = new Float64Array(a.length * 2);
      for (let j = 0; j < a.length; j++) {
        v[j * 2] = a[j]!;
        v[j * 2 + 1] = b[j]!;
      }
      return v;
    }
    function weave1(a: Float64Array[], b: Float64Array[]) {
      return grid2(
        Float64Array.from(a, (q) => q[0]!),
        Float64Array.from(b, (q) => q[0]!),
      );
    }
  };

  /* The likeliest ways first. Once one is sure, only what could still be likelier is looked at. */
  const hope = (p: Plan) =>
    shares ||
    p.r.kind === "columns" ||
    p.c.kind === "columns" ||
    p.f.yes.length > 0 ||
    p.f.pairs.length > 0 ||
    p.f.nums.some((q) => {
      const s = scalesOf(p.f, q);
      return s.mid.length > 0 || s.adds.length > 0;
    }) ||
    W.every((r) => r.every((w) => !w || (w.w === 1 && w.v >= 0)));
  const jobs = plans
    .filter(hope)
    .flatMap((p) => {
      const m = mass(p, true);
      return p.f.cuts.map((cut) => ({ p, cut, w: p.w * m * Math.max(...cut.ways.map((q) => q.w)) }));
    })
    .sort((a, b) => b.w - a.w);
  let got = 0;
  for (const j of jobs) {
    if (-log(j.w) > top - need || late()) break;
    if (got && j.w < got / 30) break;
    const n = done.all.length;
    look(j.p, j.cut);
    for (let q = n; q < done.all.length; q++) {
      const x = done.all[q]!;
      if (x.hit === of && x.sure >= SURE) got = Math.max(got, 10 ** -x.cost);
    }
  }
  if (R > 1 && !shares && !done.all.some((q) => q.hit === of && q.sure >= SURE) && !late()) each();

  /* Ways that give every number back are one guess: their shares are added. */
  const full = done.all.filter((q) => q.hit === of),
    share = full.reduce((a, q) => a + 10 ** -q.cost, 0),
    rank = (q: Found) =>
      (q.hit < of ? -20 : 0) - q.cost + 0.5 * log(Math.max(1, q.readings / of)) + (q.from === "doc-table" ? -1 : 0) + (cutOf(q.made, q.y) ? 1 : 0);
  // Two judges' columns go by pairs: gender_agreed with role_agreed, not with role_B.
  const kinship = (q: Found) => {
    const a = q.y.flatMap((y) => wordsOf(y).words),
      b = [q.rows, q.across].flatMap((s) => (s && "col" in s ? wordsOf(s.col).words : []));
    return a.some((w) => !small(w) && b.includes(w)) ? 0.2 : 0;
  };
  for (const q of full)
    q.sure = Math.min(q.worth + log(share), q.parts === undefined ? Infinity : q.parts + q.cost + log(share)) + (cutOf(q.made, q.y)?.plain ?? 0);
  done.all.sort((a, b) => rank(b) - rank(a));
  // Every one that could be right is worked out again the plain way, and heard beside the other numbers the write-up prints.
  const ok = (q: Found) => q.sure >= SURE && (of > 3 || q.named >= 0.45),
    checked: { q: Found; by: number }[] = [];
  for (const q of done.all.slice(0, 12)) {
    if (checked.length && rank(q) < rank(checked[0]!.q) - 2) break;
    const s = apart(q, copied, material);
    if (!s || !stands(q, s, W)) {
      q.sure = -9;
      continue;
    }
    const more = q.hit === of ? backed(q, s, copied, material) : 0;
    q.sure += more;
    checked.push({ q, by: rank(q) + more + kinship(q) });
  }
  // Where a likelier way gives every number back too, but not surely enough, the less likely one is no surer: it is that one's rows with some left out.
  const likeliest = Math.max(...checked.filter((x) => x.q.hit === of && (ok(x.q) || !cutOf(x.q.made, x.q.y))).map((x) => x.by));
  done.best = checked.filter((x) => ok(x.q) && (x.q.hit < of || x.by >= likeliest - 0.5)).sort((a, b) => b.by - a.by)[0]?.q ?? null;
  return end();

  /** Each row a part of the file of its own: "all days", "normal weather". */
  function each() {
    if (R > 8) return;
    const names = copied.rows.map((r) => r.name);
    for (const f of F)
      for (const c of C > 1 ? [...new Set(plans.filter((p) => p.f === f).map((p) => p.c))] : [NONE]) {
        if ((C > 1 && !c.code) || c.free) continue;
        const spans = c.g?.col.spans?.on,
          t = f.t,
          sumW = sum(f.nums),
          ways = f.cuts
            .filter(
              (q) =>
                !q.all &&
                !(q.col && (q.col === (c.g?.col ?? c.col) || q.col.name === spans || (q.col.spans?.on && q.col.spans.on === c.g?.col.name))),
            )
            .flatMap((cut) => cut.ways.map((way) => ({ cut, way }))),
          T = likeness(
            names,
            ways.map(({ way }) => way.where.replace(/^.*?(?:=|<|>)\s*/, "") || "all"),
          );
        // A part that goes by another row's own name isn't this one's: right numbers under each other's names are no match.
        const whose = ways.map(({ way }, k) => (way.but ? -1 : names.findIndex((_, i) => T[i]![k]! >= 0.9)));
        for (const m of f.nums) {
          if (late()) return;
          if (m.c === (c.g?.col ?? c.col)) continue;
          const b = baseOf(m.c, t.keep),
            K = C > 1 ? c.k : 1,
            sums = new Map<Cut, { n: Int32Array; s: Float64Array }>();
          const of1 = (cut: Cut) => {
            const old = sums.get(cut);
            if (old) return old;
            done.work += 2 * t.n;
            const S = cut.L + 1,
              n = new Int32Array(K * S),
              s = new Float64Array(K * S),
              x = m.c.num!;
            for (let i = 0; i < t.n; i++) {
              const j = c.code ? c.code[i]! : 0,
                v = x[i]!;
              if (!t.keep[i] || j < 0 || v !== v) continue;
              const l = cut.lv ? cut.lv[i]! : 0,
                at = j * S + (l < 0 ? cut.L : l);
              n[at]!++;
              s[at]! += v;
            }
            const q = { n, s };
            sums.set(cut, q);
            return q;
          };
          const got = ways.map(({ cut, way }) => {
            if (cut.col === m.c) return null;
            const q = of1(cut),
              S = cut.L + 1,
              one = (a: ArrayLike<number>) =>
                Array.from({ length: K }, (_, j) => {
                  if (!way.but) return a[j * S + way.k]!;
                  let v = cut.gaps ? a[j * S + cut.L]! : 0;
                  for (let l = 0; l < cut.L; l++) if (l !== way.k) v += a[j * S + l]!;
                  return v;
                });
            return { n: one(q.n), s: one(q.s) };
          });
          for (const z of ["mean", "total"] as Stat[]) {
            done.tried++;
            const val = (g: { n: number[]; s: number[] }, j: number) => (z === "mean" ? g.s[j]! / g.n[j]! : g.s[j]!),
              price = (i: number, k: number) => -log(ways[k]!.way.w) - 1.5 * T[i]![k]!;
            const at = W.map((row, i) => {
              let best = -1;
              got.forEach((g, k) => {
                if (
                  g &&
                  (whose[k]! < 0 || T[i]![k]! >= 0.9) &&
                  row.every((w, j) => !w || (g.n[j]! > 1 && hit(val(g, j), w))) &&
                  (best < 0 || price(i, k) < price(i, best))
                )
                  best = k;
              });
              return best;
            });
            if (at.some((k) => k < 0) || new Set(at).size < R) continue;
            let gain = 0,
              readings = 0,
              cost =
                -log((f.w * c.w * m.w * stat(z)) / (F.reduce((a, q) => a + q.w * sum(q.nums), 0) || 1) / Math.max(1, sumW ? c.w : 1)) +
                (C > 1 ? 0.5 : 0);
            const seen = new Set<string>();
            W.forEach((row, i) => {
              const g = got[at[i]!]!;
              cost += Math.max(0.3, -log(ways[at[i]!]!.way.w));
              row.forEach((w, j) => {
                if (!w) return;
                const key = `${j}|${g.n[j]}|${g.s[j]}`;
                if (seen.has(key)) return;
                seen.add(key);
                readings += g.n[j]!;
                gain += worth(z, w.v, g.n[j]!, b, 1, w);
              });
            });
            if (readings < of * 2) continue;
            put(
              { f, r: NONE, c, w: 1 },
              { lv: null, L: 1, ways: [] },
              { w: 1, where: "", k: 0 },
              {
                stat: z,
                y: [m.c.name],
                worth: gain,
                cost,
                n: readings,
                hit: of,
                readings,
                words: m.words >= 0.4 || m.unit ? 0.5 : 0,
                each: at.map((k) => ways[k]!.way.where),
              },
              { r: [], c: [], miss: 0 },
            );
          }
        }
      }
  }
}

/* ---------------- the rows behind each number, by the plainest code ---------------- */

export type Apart = {
  t: Table;
  /** For each copied row and name across: its rows of the table, the column read and how it is worked out. */ cells: {
    i: number;
    j: number;
    rows: number[];
    y: Col | null;
    stat: Stat;
    v: number;
  }[];
};
/** Rows a slice keeps, read from its words as the drawing reads them. */
export function sliceOf(t: Table, where: string | undefined): ((i: number) => boolean) | null {
  if (!where) return () => true;
  const cs = conditions(
    where,
    t.cols.map((c) => c.name),
  );
  if (!cs) return null;
  const tests = cs.map((c) => {
    const q = t.cols.find((k) => k.name === c.col);
    if (!q) return null;
    if (q.lv && q.levels) {
      const k = q.levels.findIndex((l) => l.toLowerCase() === c.value.toLowerCase()),
        at = k >= 0 ? k : q.levels.findIndex((l) => Number(l) === Number(c.value));
      return at < 0 ? null : (i: number) => q.lv![i]! >= 0 && (c.op === "=" ? q.lv![i] === at : c.op === "!=" ? q.lv![i] !== at : false);
    }
    if (!q.num)
      return (i: number) => {
        const same = (q.raw[i] ?? "").trim().toLowerCase() === c.value.toLowerCase();
        return c.op === "=" ? same : !same;
      };
    const v = q.type === "date" ? Date.parse(c.value) / 864e5 : Number(c.value);
    if (Number.isNaN(v)) return null;
    return (i: number) => {
      const x = q.type === "date" ? (c.op === "<=" ? Math.floor(q.num![i]!) : q.num![i]!) : q.num![i]!;
      if (Number.isNaN(x)) return false;
      const d = x - v,
        near = Math.abs(d) < 1e-9 * Math.max(1, Math.abs(v));
      return c.op === "="
        ? near
        : c.op === "!="
          ? !near
          : c.op === "<"
            ? d < 0 && !near
            : c.op === "<="
              ? d < 0 || near
              : c.op === ">"
                ? d > 0 && !near
                : d > 0 || near;
    };
  });
  return tests.every((q) => !!q) ? (i) => tests.every((q) => q!(i)) : null;
}
/** Works every copied number out again from the table, row by row, without any of the hunt's shortcuts. */
export function apart(b: Behind, c: Copied, m: Material): Apart | null {
  const t = b.made ?? m.tables.find((q) => q.id === b.table),
    only = t && sliceOf(t, b.only);
  if (!t || !only) return null;
  const C = Math.max(1, c.across.length),
    shares = c.kind === "shares" && C === 2,
    col = (n: string) => t.cols.find((q) => q.name === n) ?? null,
    cells: Apart["cells"] = [];
  const side = (s: Split | undefined, k: number): { on: (i: number) => boolean; y?: Col; stat?: Stat } | null => {
    if (!s) return { on: () => true };
    if (s.kind === "columns") {
      const y = col(s.cols[k]!);
      return y ? { on: () => true, y } : null;
    }
    if (s.kind === "stats") return { on: () => true, stat: s.stats[k]! };
    const q = col(s.col);
    if (!q) return null;
    if (s.kind === "ranges") {
      const [lo, hi] = s.ranges[k]!;
      return { on: (i) => q.num![i]! >= lo && q.num![i]! <= hi };
    }
    const w = sorter(t, q),
      l = w ? w.levels.indexOf(s.levels[k]!) : -1;
    return l < 0 ? null : { on: (i) => w!.lv[i] === l };
  };
  // Columns read from a first row that holds their names: that row, and each time it is said again, isn't a reading.
  const heads = (s: Split | undefined, names: string[]) => {
      if (s?.kind !== "columns") return null;
      const at = s.cols.map(col),
        v = names.map((n) => wordsOf(n).nums[0]);
      return (i: number) => at.length > 1 && at.every((q, k) => q?.num && v[k] !== undefined && q.num[i] === v[k]);
    },
    h1 = heads(
      b.rows,
      c.rows.map((r) => r.name),
    ),
    h2 = heads(
      b.across,
      c.across.map((a) => a.name),
    );
  const base = (i: number) => (b.whole || t.keep[i] === 1) && only(i) && !h1?.(i) && !h2?.(i),
    list = [b.rows, b.across].find((s) => s?.kind === "columns"),
    both = b.both && list?.kind === "columns" ? list.cols.map(col) : null;
  for (let i = 0; i < c.rows.length; i++)
    for (let j = 0; j < C; j++) {
      const r = side(b.rows, i),
        a = shares ? { on: () => true, y: undefined, stat: undefined } : side(b.across, j),
        own = b.each ? sliceOf(t, b.each[i]) : () => true;
      if (!r || !a || !own) return null;
      const y = r.y ?? a.y ?? (b.y.length ? col(shares && b.y.length === 2 && !b.yes ? b.y[j]! : b.y[0]!) : null),
        stat = r.stat ?? a.stat ?? b.stat,
        k = b.scale ?? 1,
        rows: number[] = [];
      for (let q = 0; q < t.n; q++) if (base(q) && own(q) && r.on(q) && a.on(q) && (!both || both.every((z) => z && has(z, q)))) rows.push(q);
      let v = NaN,
        used = rows;
      if (b.bands) {
        const g = b.bands === "rows" ? a : r;
        let n = 0;
        for (let q = 0; q < t.n; q++) if (base(q) && own(q) && g.on(q) && has(y!, q)) n++;
        used = rows.filter((q) => has(y!, q));
        v = (k * used.length) / n;
      } else if (b.yes) {
        const w = sorter(t, y!)!,
          yes = b.yes.map((l) => w.levels.indexOf(l));
        used = rows.filter((q) => w.lv[q]! >= 0);
        const n = used.filter((q) => yes.includes(w.lv[q]!)).length;
        if (shares) {
          const all = b.ofYes ? Array.from({ length: t.n }, (_, q) => q).filter((q) => base(q) && yes.includes(w.lv[q]!)).length : used.length;
          v = j ? all : n;
          if (b.ofYes) used = used.filter((q) => yes.includes(w.lv[q]!));
        } else v = (k * n) / used.length;
      } else if (stat === "count") v = rows.length;
      else if (b.y.length === 2 && list?.kind !== "columns") {
        const p = col(b.y[0]!)!,
          w = col(b.y[1]!)!;
        used = rows.filter((q) => has(p, q) && has(w, q));
        const s = (z: Col) => used.reduce((n, q) => n + z.num![q]!, 0);
        v = shares ? (j ? s(w) : s(p)) : (k * s(p)) / s(w);
      } else {
        used = rows.filter((q) => has(y!, q));
        const x = used.map((q) => y!.num![q]!).sort((p, q) => p - q),
          n = x.length,
          at = (p: number) => {
            const z = (n - 1) * p,
              l = Math.floor(z);
            return l + 1 < n ? x[l]! + (z - l) * (x[l + 1]! - x[l]!) : x[l]!;
          },
          s = x.reduce((p, q) => p + q, 0);
        v =
          k *
          (!n
            ? NaN
            : stat === "mean"
              ? s / n
              : stat === "total"
                ? s
                : stat === "highest"
                  ? x[n - 1]!
                  : stat === "lowest"
                    ? x[0]!
                    : at(PLACE[stat] ?? 0.5));
      }
      cells.push({ i, j, rows: used, y, stat, v });
    }
  return { t, cells };
}
/** The plain working agrees, the numbers are averages of readings that differ, and they aren't the copied numbers over again. */
function stands(q: Found, s: Apart, W: (Want | null)[][]): boolean {
  let off = 0,
    flat = 0,
    all = 0;
  for (const c of s.cells) {
    const w = W[c.i]![c.j];
    if (w && !hit(c.v, w)) off++;
    if (!q.yes && !q.bands && c.y?.num && c.rows.length > 1) {
      all++;
      const v = c.y.num[c.rows[0]!]!;
      if (c.rows.every((i) => c.y!.num![i] === v)) flat++;
    }
  }
  if (off > q.of - q.hit) return false;
  if (all && flat > all / 2) return false;
  if (off) {
    const c = s.cells.find((x) => {
      const w = W[x.i]![x.j];
      return w && !hit(x.v, w);
    })!;
    q.miss = { row: c.i, col: c.j, v: c.v };
  }
  return true;
}

/* ---------------- other numbers the write-up gives beside these ---------------- */

type Beside = "sd" | "n" | "median" | "mean" | "low" | "high" | "end";
const HEADS: [Beside, RegExp][] = [
  ["sd", /\b(?:s\.?d\.?|st(?:andard|\.)? ?dev(?:iation)?s?|stdev|std)\b|\u00b1/i],
  ["median", /\bmedian\b/i],
  ["low", /\b(?:min(?:imum)?|lowest|smallest|shortest|least)\b/i],
  ["high", /\b(?:max(?:imum)?|highest|largest|longest|most)\b/i],
  ["end", /\b(?:fastest|slowest|quickest|best|worst)\b/i],
  ["mean", /\b(?:mean|average)\b/i],
  ["n", /^n$|\bn ?=|\b(?:number of|how many|count)\b|^(?:calls|people|students|participants|readings|runs|sites|responses)$/i],
];
/**
 * A write-up prints its group sizes and spreads next to its averages. When the same readings give those back too, each
 * one counts for the match; one that doesn't come back counts against it. Group sizes only bear out the split, so they
 * can't be worth more than the split cost.
 */
function backed(q: Found, s: Apart, c: Copied, m: Material): number {
  const k = Math.abs(q.scale ?? 1),
    clock = clockIn(c),
    at = new Map(s.cells.map((x) => [`${x.i}|${x.j}`, x])),
    num = (x: string) => {
      const n = /[-\u2212]?\d[\d,]*(?:\.\d+)?/.exec(x)?.[0]?.replace(/,/g, "").replace("\u2212", "-");
      if (!n) return null;
      const v = Number(n),
        dp = n.split(".")[1]?.length ?? 0,
        w = wantOf({ v, dp, text: n })!;
      return { ...w, dp };
    },
    timed = (text: string) => {
      const w = wantOf({ v: 0, dp: 0, text: squash(text) }, clock);
      return w && w.v ? { ...w, dp: 0 } : null;
    };
  let gain = 0,
    sizes = 0;
  const heard = new Set<string>();
  const hear = (i: number, j: number, kind: Beside, text: string) => {
    const x = at.get(`${i}|${j}`),
      w = clock && kind !== "n" ? timed(text) : num(text),
      key = `${i}|${j}|${kind}`;
    if (!x || !w || heard.has(key) || kind === q.stat) return;
    heard.add(key);
    const n = x.rows.length;
    if (kind === "n") {
      if (w.dp) return;
      if (n === w.v) sizes += Math.min(w.cap, log(Math.max(1, 3.54 * Math.sqrt(q.n * 0.25)))) - 0.1;
      else if (!q.bands) sizes -= 0.7;
      return;
    }
    if (q.yes || q.bands || !x.y?.num || n < 3) return;
    const v = x.rows.map((r) => x.y!.num![r]! * k).sort((a, b) => a - b),
      mean = v.reduce((a, b) => a + b, 0) / n,
      ss = v.reduce((a, b) => a + (b - mean) ** 2, 0),
      sd = Math.sqrt(ss / (n - 1)),
      near = (z: number) => Math.abs(z - w.v) <= w.tol;
    const mid = (v[(n - 1) >> 1]! + v[n >> 1]!) / 2,
      ways =
        kind === "sd"
          ? [sd, Math.sqrt(ss / n)]
          : kind === "median"
            ? [mid]
            : kind === "mean"
              ? [mean]
              : kind === "low"
                ? [v[0]!]
                : kind === "high"
                  ? [v[n - 1]!]
                  : [v[0]!, v[n - 1]!],
      wide = kind === "sd" ? sd / Math.sqrt(2 * n) : kind === "mean" || kind === "median" ? (1.25 * sd) / Math.sqrt(n) : sd;
    if (ways.some(near)) gain += Math.max(0, Math.min(w.cap, log(Math.max(1, (3.54 * wide) / w.w))) - 0.15 - (ways.length > 1 ? 0.15 : 0));
    else gain -= 1;
  };
  const kindOf = (x: string): Beside | null => HEADS.find(([, re]) => re.test(x.trim()))?.[0] ?? null,
    holds = (raw: string, cell: Cell) => {
      if (clock) return squash(raw) === squash(cell.text);
      const a = num(raw.replace(/\(.*$/, ""));
      return !!a && Math.abs(a.v - cell.v) < 1e-9 && a.dp === cell.dp;
    },
    after = (raw: string) => /(?:\(|\u00b1|\+\/-)\s*([\d.,]+)/.exec(raw)?.[1];
  // In a table of the write-up: the number's own cell, its row, or the rows under it.
  for (const t of m.tables) {
    if (t.from.kind !== "doc-table") continue;
    const cols = t.cols.filter((x) => !x.made && x.raw.length),
      find = (cell: Cell) => cols.flatMap((x, a) => x.raw.flatMap((r, b) => (holds(r, cell) ? [[a, b] as [number, number]] : [])));
    const spots = c.rows.flatMap((r, i) => r.cells.flatMap((cell, j) => (cell ? find(cell).map(([a, b]) => ({ i, j, a, b })) : []))),
      byCol = (a: number) => new Set(spots.filter((x) => x.a === a).map((x) => x.i * 100 + x.j)).size,
      byRow = (b: number) => new Set(spots.filter((x) => x.b === b).map((x) => x.i * 100 + x.j)).size,
      all = s.cells.length;
    const inCol = cols.map((_, a) => a).sort((a, b) => byCol(b) - byCol(a))[0] ?? -1,
      inRow = Array.from({ length: t.n }, (_, b) => b).sort((a, b) => byRow(b) - byRow(a))[0] ?? -1,
      need = Math.min(2, all);
    const brackets = /\bSD\b|s\.d\.|standard deviation/i.test(`${t.caption ?? ""} ${cols.map((x) => x.name).join(" ")}`);
    if (brackets)
      for (const x of spots)
        if (byCol(x.a) >= need || byRow(x.b) >= need) {
          const v = after(cols[x.a]!.raw[x.b]!);
          if (v) hear(x.i, x.j, "sd", v);
        }
    if (inCol >= 0 && byCol(inCol) >= need)
      for (const x of spots.filter((x) => x.a === inCol))
        cols.forEach((o, a) => {
          const kind = a !== inCol && kindOf(o.name);
          if (kind) hear(x.i, x.j, kind, o.raw[x.b]!);
        });
    const label = cols.find((x) => x.type === "label" || x.type === "group");
    if (label && inRow >= 0 && byRow(inRow) >= need)
      for (const x of spots.filter((x) => x.b === inRow))
        for (let b = 0; b < t.n; b++) {
          const kind = b !== inRow && kindOf(label.raw[b]!);
          if (kind) hear(x.i, x.j, kind, cols[x.a]!.raw[b]!);
        }
    if (q.yes && q.stat === "share") gain += crossed(q, s, t, cols, spots);
  }
  // In a sentence: "450 ms (SD 50, n = 64)".
  for (const w of m.sentences)
    c.rows.forEach((r, i) =>
      r.cells.forEach((cell, j) => {
        if (!cell || cell.text.length < 2) return;
        const p = w.text.indexOf(cell.text);
        if (p < 0) return;
        const near = w.text.slice(p + cell.text.length, p + cell.text.length + 60).split(/[.;](?:\s|$)|\band\b/)[0]!,
          sd = /\(?\bSD\s*(?:=|of|was)?\s*(\d[\d.:]*)/.exec(near)?.[1],
          n = /\bn\s*=\s*(\d+)/i.exec(near)?.[1];
        if (sd) hear(i, j, "sd", sd);
        if (n) hear(i, j, "n", n);
      }),
    );
  // "Out of 37 applications 26 were refused and 11 were let in": the same answers, counted over everything.
  if (q.yes && q.stat === "share" && !q.ofYes) {
    const y = s.t.cols.find((x) => x.name === q.y[0]),
      w = y && sorter(s.t, y),
      only = sliceOf(s.t, q.only),
      part = wordsOf(c.kind === "shares" ? c.across[0]!.name : c.measure).words.filter((x) => !small(x));
    let N = 0,
      Y = 0;
    if (w && only)
      for (let i = 0; i < s.t.n; i++)
        if ((q.whole || s.t.keep[i]) && only(i) && w.lv[i]! >= 0) {
          N++;
          if (q.yes.includes(w.levels[w.lv[i]!]!)) Y++;
        }
    const told =
      Y > 0 &&
      Y < N &&
      m.sentences.some((x) => {
        const z = wordsOf(x.text);
        return z.nums.includes(N) && (z.nums.includes(Y) || z.nums.includes(N - Y)) && (!part.length || part.some((p) => z.words.includes(p)));
      });
    if (told) gain += Math.max(0, log(Math.max(1, 3.54 * Math.sqrt((Y * (N - Y)) / N))) - 0.3);
  }
  // "46 falls in 5,015 bed days": the part and the whole of a rate, said together.
  if (q.stat === "rate" && q.y.length === 2) {
    const [a, b] = q.y.map((n) => s.t.cols.find((x) => x.name === n)?.num);
    if (a && b)
      for (const x of s.cells) {
        const add = (v: Float64Array) => x.rows.reduce((t, i) => t + v[i]!, 0),
          p = add(a),
          w = add(b);
        if (p % 1 || w % 1 || p < 5 || w < 5 || p === w) continue;
        if (
          m.sentences.some((z) => {
            const n = wordsOf(z.text).nums;
            return n.includes(p) && n.includes(w);
          })
        )
          gain += 0.8;
      }
  }
  // Copied from a tally's own row of means: no two numbers had to agree by luck.
  if (
    q.made &&
    ownMeans(
      q.made,
      q.stat,
      s.cells.flatMap((x) => {
        const cell = c.rows[x.i]!.cells[x.j];
        return cell ? [{ rows: x.rows, place: cell.place }] : [];
      }),
    )
  )
    gain += 2;
  return Math.max(0, gain) + (gain >= 0 ? Math.max(0, Math.min(sizes, q.cost * 0.5)) : 0);
}
/** The same count for the column's other answers, where the write-up's table prints them: every role by gender, not only the experts. */
function crossed(q: Found, s: Apart, t: Table, cols: Col[], spots: { i: number; j: number; a: number; b: number }[]): number {
  const y = s.t.cols.find((x) => x.name === q.y[0]),
    g = q.rows?.kind === "levels" ? s.t.cols.find((x) => x.name === (q.rows as { col: string }).col) : null,
    w = y && sorter(s.t, y),
    v = g && sorter(s.t, g),
    label = cols.find((x) => x.type === "label" || x.type === "group"),
    only = sliceOf(s.t, q.only);
  if (!w || !v || !label || !only || q.rows?.kind !== "levels") return 0;
  const count = (l: number, i: number) => {
    const lv = v.levels.indexOf((q.rows as { levels: string[] }).levels[i]!);
    let n = 0;
    for (let r = 0; r < s.t.n; r++) if (s.t.keep[r] && only(r) && w.lv[r] === l && v.lv[r] === lv) n++;
    return n;
  };
  const part = spots.filter((x) => x.j === 0),
    b = part.map((x) => x.b).find((b) => new Set(part.filter((x) => x.b === b).map((x) => x.i)).size >= 2);
  if (b === undefined) return 0;
  let gain = 0;
  const at = named(
    w.levels,
    label.raw.map((r) => r || "-"),
  );
  if (!at) return 0;
  w.levels.forEach((l, k) => {
    const row = at.at[k]!;
    if (q.yes!.includes(l) || row === b) return;
    for (const x of part.filter((x) => x.b === b)) {
      const raw = cols[x.a]!.raw[row]!,
        n = /^\s*(\d+)\b/.exec(raw)?.[1];
      if (n === undefined) continue;
      const c = count(k, x.i),
        all = s.t.n;
      if (Number(n) === c) gain += Math.max(0.1, Math.min(n.length - 0.2, log(Math.max(1, 3.54 * Math.sqrt(Math.max(1, all * 0.1)))))) - 0.1;
      else gain -= 1;
    }
  });
  return Math.max(0, gain);
}

/* ---------------- what the rest of the engine sees ---------------- */

/** One number of five or more that doesn't come back is most often a slip of the pen. The student says which is right. */
export function asks(b: Behind, c: Copied, m: Material): string | null {
  if (!b.miss) return null;
  const row = c.rows[b.miss.row]!,
    cell = row.cells[b.miss.col]!,
    clock = clockIn(c),
    over = c.across.length > 1 ? c.across[b.miss.col]!.name : "",
    unit = c.unit && /^[£$€]$/.test(c.unit) ? [c.unit, ""] : ["", !c.unit ? "" : c.unit === "%" ? "%" : ` ${c.unit}`],
    bare = clock ? cell.text : cell.text.replace(/^[£$€]/, "").replace(/\s*[A-Za-z%\u00b0].*$/, ""),
    what = [row.name, over].filter(Boolean).join(", "),
    t = b.made ?? m.tables.find((q) => q.id === b.table);
  return `Your write-up gives ${unit[0]}${bare}${unit[1]} for ${what}, but ${t?.from.file || "your file"} works out at ${unit[0]}${clock ? clockSaid(b.miss.v, clock, cell.text) : b.miss.v.toFixed(cell.dp)}${unit[1]}. Which is right?`;
}

/** Every reading counts once, however many of the numbers it is in: 88 days, not 88 and then the 74 without the heatwave. */
export function readings(s: Apart): number {
  const seen = new Set<string>();
  for (const c of s.cells) for (const i of c.rows) seen.add(`${c.y && !c.y.levels ? c.y.name : ""}|${i}`);
  return seen.size;
}

/** A number in brackets is a loss in a set of accounts and an aside in a sentence. This reads it as an aside, above zero. */
export function above(c: Copied): Copied {
  return {
    ...c,
    rows: c.rows.map((r) => ({ ...r, cells: r.cells.map((q) => (held(q) ? { ...q!, v: -q!.v, text: q!.text.replace(/[()]/g, "").trim() } : q)) })),
  };
}
const held = (q: Cell | null): boolean => !!q && q.v < 0 && /^\s*[£$€]?\(/.test(q.text);

export function behind(copied: Copied, material: Material): Behind | null {
  const h = hunt(copied, material);
  let q = h.best,
    up = false;
  if ((!q || q.miss) && copied.rows.some((r) => r.cells.some(held))) {
    const z = hunt(above(copied), material, Math.max(50, MOST_MS - h.ms)).best;
    if (z && !z.miss) {
      q = z;
      up = true;
    }
  }
  if (!q) return null;
  const own = apart(q, up ? above(copied) : copied, material);
  if (own) q.n = readings(own);
  const { table, y, yes, stat, rows, across, only, scale, n, hit, of, sure, both, ofYes, bands, whole, each, made, miss } = q,
    cut = cutOf(made, y);
  return {
    table,
    y,
    ...(yes ? { yes } : {}),
    ...(cut ? { cut } : {}),
    stat,
    ...(rows ? { rows } : {}),
    ...(across ? { across } : {}),
    ...(only ? { only } : {}),
    ...(scale !== undefined ? { scale } : {}),
    n,
    hit,
    of,
    sure,
    ...(both ? { both } : {}),
    ...(ofYes ? { ofYes } : {}),
    ...(bands ? { bands } : {}),
    ...(whole ? { whole } : {}),
    ...(each ? { each } : {}),
    ...(made ? { made } : {}),
    ...(miss ? { miss } : {}),
    ...(up ? { above: true } : {}),
  };
}
