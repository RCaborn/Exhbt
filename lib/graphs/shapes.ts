import { SCALES } from "./cuts";
import { cellNumber, headingUnit, isGap, isUnit, parseDay, plainName, squash, type Grain } from "./num";
import type { Copied } from "./plan";
import type { Grid, RawTable } from "./read";
import { finished } from "./finish";
import type { Material } from "./read-all";
import type { Source } from "./recipe";
import { single } from "./reader";
import { stacked } from "./reworked";
import { toTable, type Col, type Table } from "./table";
import { whenOf } from "./when";

/**
 * The tables students make by hand, read for the search. A spreadsheet typed up by its owner is laid out to be looked at:
 * how many people gave each answer, months across the top, a second table under the first. The readings are all there, and
 * no row is one of them. This finds each table on a sheet and lays it out again with one row for each reading.
 *
 * Nothing here says a table is right. It is offered to the search, which has to get the write-up's own numbers back from it.
 */

/** One table on a sheet: the words over it, its heading rows, its own rows with the name of the part each stands in, and its columns. */
export type Block = { g: Grid; titles: string[]; heads: number[]; rows: { r: number; under: string }[]; cols: number[] };
/** A table made for the search, and how likely it is to be the one beside the file's own. */
export type Shape = { t: Table; w: number };
/** The line that says how a table made here comes from the file's own. */
export const LAID = /^The (?:file|table) (?:counts how many|sets out) /;
/** A table typed into the write-up isn't a file. */
const holder = (g: Grid) => (g.from.kind === "doc-table" ? "The table" : "The file");
/** More people than this in one tally are not drawn one by one, so they aren't laid out. */
const MOST = 5000;

const at = (g: Grid, r: number, c: number) => squash(g.cells[r]?.[c] ?? "");
/** A number with the marks people hang on it: "7*", "12 (a)", "9\u2020". */
const digits = (g: Grid, s: string) => cellNumber(s.replace(/\s*[*\u2020\u2021\u00a7^#]+$/, ""), g.comma);
const steps = (v: number[]) => v.every((x, i) => !i || x > v[i - 1]!) || v.every((x, i) => !i || x < v[i - 1]!);

/* ---------------- the tables on one sheet ---------------- */

/** Whether a row holds the headings: words over numbers, or a scale across the top (1 to 7, or years). */
function heading(g: Grid, cols: number[], r: number, next: number[], first: boolean): boolean {
  const rest = cols.slice(1).filter((c) => at(g, r, c));
  if (!rest.length || !next.length) return false;
  const num = rest.filter((c) => digits(g, at(g, r, c))),
    below = rest.filter((c) => next.slice(0, 4).some((q) => digits(g, at(g, q, c)))).length;
  if (!num.length) return below >= Math.max(1, rest.length * 0.5);
  if (num.length < 3 || digits(g, at(g, r, cols[0]!))) return false;
  const v = num.map((c) => digits(g, at(g, r, c))!.v),
    gap = v[1]! - v[0]!,
    turn = v.indexOf(v[0]!, 1);
  // Goes counted afresh under each heading over them: 1, 2, 3, 1, 2, 3.
  if (turn > 1 && v[0] === 1 && v.length % turn === 0 && v.every((x, i) => x === (i % turn) + 1) && num.length === rest.length) return true;
  return steps(v) && num.length + 4 >= rest.length && (first || v.every((x, i) => !i || Math.abs(x - v[i - 1]! - gap) < 1e-9));
}
/** Tables that stand beside each other: columns with nothing in them between, or the first heading said again. */
function beside(g: Grid, rows: number[]): number[][] {
  const W = Math.max(...rows.map((r) => g.cells[r]!.length)),
    wide = rows.filter((r) => g.cells[r]!.filter((c) => c.trim()).length > 1),
    use = wide.length ? wide : rows,
    runs: number[][] = [];
  let open = false;
  for (let c = 0; c < W; c++) {
    const on = use.some((r) => at(g, r, c));
    if (on && !open) runs.push([]);
    if (on) runs.at(-1)!.push(c);
    open = on;
  }
  const own = (run: number[], c0: number) => {
    const body = use
      .slice(1)
      .map((r) => at(g, r, run[0]!))
      .filter(Boolean);
    return (
      run.length > 1 &&
      (use.some((r) => at(g, r, run[0]!) && at(g, r, run[0]!).toLowerCase() === at(g, r, c0).toLowerCase()) ||
        (body.length > 1 && body.filter((s) => !digits(g, s)).length >= body.length * 0.6) ||
        (body.length > 2 && !!answers(body, g.comma)))
    );
  };
  const out: number[][] = [];
  for (const run of runs)
    if (!out.length || own(run, out.at(-1)![0]!)) out.push(run);
    else out.at(-1)!.push(...run);
  return out.flatMap((run) => {
    const r = use.find((q) => at(g, q, run[0]!)),
      h = r === undefined ? "" : at(g, r, run[0]!).toLowerCase(),
      cut = h && !digits(g, h) ? run.findIndex((c, i) => i > 1 && i < run.length - 1 && at(g, r!, c).toLowerCase() === h) : -1;
    return cut < 0 ? [run] : [run.slice(0, cut), run.slice(cut)];
  });
}
const BLOCKS = new WeakMap<Grid, Block[]>();
export function blocksOf(g: Grid): Block[] {
  const had = BLOCKS.get(g);
  if (had) return had;
  const out = read(g.rest ? { ...g, cells: [...g.cells, ...g.rest.cells], at: [...g.at, ...g.rest.at] } : g);
  BLOCKS.set(g, out);
  return out;
}
function read(g: Grid): Block[] {
  if (g.n > g.cells.length || g.cells.length < 2) return [];
  const out: Block[] = [],
    parts: number[][] = [];
  g.cells.forEach((_, r) => {
    if (r && g.at[r]! - g.at[r - 1]! <= 1) parts.at(-1)!.push(r);
    else parts.push([r]);
  });
  // A title may have a blank row under it. A sentence is a note on the table above.
  let carry: string[] = [];
  for (const rows of parts) {
    const lone = rows.every((r) => g.cells[r]!.filter((c) => c.trim()).length === 1);
    if (lone) {
      const q = rows.map((r) => squash(g.cells[r]!.find((c) => c.trim())!));
      carry = q.filter((x) => x.length <= 70 && !/[.!]$|^(?:\*|notes?\b|source\b)/i.test(x) && !digits(g, x) && !answerOf(x, g.comma));
      if (carry.length === q.length || !out.length) continue;
    }
    const before = carry;
    carry = [];
    for (const cols of beside(g, rows)) {
      let words: string[] = [...before],
        under = "",
        cur: Block | null = null;
      const above = [...out].reverse().find((b) => b.cols[0] === cols[0] || cols.every((c) => b.cols.includes(c))) ?? null;
      rows.forEach((r, i) => {
        const full = cols.filter((c) => at(g, r, c));
        if (!full.length) return;
        const only = full.length === 1 ? at(g, r, full[0]!) : "";
        if (only && !(full[0] === cols[0] && (cur ?? above) && answerOf(only, g.comma))) {
          if (!digits(g, only)) words.push(only);
          return;
        }
        const corner = at(g, r, cols[0]!),
          again = !!cur?.rows.length && !!corner && cur.heads.some((h) => at(g, h, cols[0]!).toLowerCase() === corner.toLowerCase());
        if (!only && (!cur?.rows.length || words.length || again) && heading(g, cols, r, rows.slice(i + 1), !cur && !above)) {
          if (cur && !cur.rows.length && cur.heads.length < 3) cur.heads.push(r);
          else {
            cur = { g, titles: words, heads: [r], rows: [], cols };
            out.push(cur);
            under = "";
          }
          words = [];
          return;
        }
        cur ??= above;
        if (!cur) {
          words = [];
          return;
        }
        if (words.length) {
          under = words.at(-1)!;
          words = [];
        }
        cur.rows.push({ r, under });
      });
    }
  }
  return out.filter((b) => b.rows.length);
}
/** What stands over a column: its own heading, and the ones that stand over several columns, widest first. A row of units goes with the headings above it. */
function headsOf(b: Block): { own: Map<number, string>; over: Map<number, string>[]; name: string[] } {
  const { g } = b,
    unit =
      b.heads.length > 1 &&
      b.cols.slice(1).every((c) => {
        const s = at(g, b.heads.at(-1)!, c);
        return !s || isUnit(s.replace(/^[([](.*)[)\]]$/, "$1"));
      })
        ? b.heads.at(-1)!
        : -1,
    rows = b.heads.filter((r) => r !== unit),
    last = rows.at(-1)!;
  const own = new Map(
    b.cols.map((c) => {
      const s = at(g, last, c),
        u = unit < 0 ? "" : at(g, unit, c).replace(/^[([](.*)[)\]]$/, "$1");
      return [c, s && u ? `${s} (${u})` : s] as const;
    }),
  );
  const over = rows.slice(0, -1).map((r) => {
    const out = new Map<number, string>();
    let now = "",
      to = -1;
    for (const c of b.cols.slice(1)) {
      const s = at(g, r, c);
      if (s) {
        now = s;
        const m = g.merged?.find((q) => r >= q.r0 && r <= q.r1 && c >= q.c0 && c <= q.c1);
        to = m && m.c1 > m.c0 ? m.c1 : g.merged?.length ? c : Infinity;
      }
      out.set(c, c <= to ? now : "");
    }
    return out;
  });
  // A heading that runs down over both rows is the column's own.
  for (const c of b.cols)
    if (!own.get(c)) {
      const s = rows.map((r) => at(g, r, c)).find(Boolean);
      if (s && !over.some((o) => o.get(c) && [...o].some(([d, q]) => d !== c && q === o.get(c)))) own.set(c, s);
    }
  return { own, over, name: rows.slice(0, -1).map((r) => at(g, r, b.cols[0]!)) };
}

/* ---------------- tallies: how many gave each answer ---------------- */

type Answer = {
  /** The answer as a number, where it is one. */ v: number | null;
  /** Where it stands: its number, the start of its band, or its place on a scale of words. */ at: number;
  scale?: number;
  say: string;
};
const lower = (s: string) =>
  s
    .toLowerCase()
    .replace(/\u2019/g, "'")
    .trim();
/** One answer: "4", "7 (extremely important)", "Strongly agree (5)", "Size 6", "10 to 19", "Agree". A week or a year is none. */
export function answerOf(cell: string, comma?: boolean): Answer | null {
  const s = squash(comma ? cell.replace(/(\d),(?=\d)/g, "$1.") : cell);
  if (!s || s.length > 60) return null;
  const scale = SCALES.findIndex((q) => q.includes(lower(s)));
  if (scale >= 0) return { v: null, at: SCALES[scale]!.indexOf(lower(s)), scale, say: s };
  if (whenOf(s) || /^(?:19|20)\d\d$/.test(s)) return null;
  let m = /^[£]?(\d+(?:\.\d+)?)\s*(?:to|-|\u2013|\u2014)\s*[£]?(\d+(?:\.\d+)?)\b\s*[a-z%]{0,12}$/i.exec(s);
  if (m) return Number(m[2]) > Number(m[1]) ? { v: null, at: Number(m[1]), say: s } : null;
  m =
    /^(?:(?:over|more than|above)\s*)?[£]?(\d+(?:\.\d+)?)\s*(?:\+|or (?:more|over|above|older)|and (?:over|above|more))$/i.exec(s) ??
    /^(?:over|more than|above|at least)\s*[£]?(\d+(?:\.\d+)?)\b/i.exec(s);
  if (m) return { v: null, at: Number(m[1]), say: s };
  m = /^(?:under|less than|below|fewer than|up to)\s*[£]?(\d+(?:\.\d+)?)\b/i.exec(s);
  if (m) return { v: null, at: Number(m[1]) - 1e6, say: s };
  m =
    /^(?:(?:score|size|rating|level|grade|mark|points?|answer|option|category|code)\s*)?([-\u2212]?\d+(?:\.\d+)?)\s*(?:\(\D[^)]*\)|[:=\u2013\u2014-]\s*\D.*|(?:stars?|points?|marks?)|[a-z]{3,}(?: [a-z]+){0,6})?$/i.exec(
      s,
    );
  if (m) {
    const v = Number(m[1]!.replace("\u2212", "-"));
    return { v, at: v, say: s };
  }
  m = /^([A-Za-z][A-Za-z' ]*?)\s*(?:\(|=|:|\u2013|-)\s*(\d+)\s*\)?$/.exec(s);
  if (m) return { v: Number(m[2]), at: Number(m[2]), say: s };
  return null;
}
/** Three answers or more, each its own step in one direction. */
function answers(cells: string[], comma?: boolean): Answer[] | null {
  const a = cells.map((s) => answerOf(s, comma));
  if (a.length < 3 || a.some((q) => !q)) return null;
  const q = a as Answer[];
  if (new Set(q.map((x) => x.scale ?? -1)).size > 1 && !q.every((x) => x.v !== null)) return null;
  return steps(q.map((x) => x.at)) ? q : null;
}
const N =
    /^(?:n|base|totals?|grand total|sum|all|overall|count|number|responses?|respondents?|sample(?: size)?|(?:total|number of|no\.? of) [a-z]+(?: [a-z]+)?|n ?=.*)$/i,
  MEAN = /^(?:mean|average|avg\.?)\b/i,
  SD = /^(?:s\.? ?d\.?|st(?:andar)?d?\.? ?dev(?:iation)?\.?|stdev)$/i,
  MID = /^median\b/i;
/** Rows and columns that stand beside the answers and are none. */
const BESIDE =
    /^(?:mode|variance|range|min(?:imum)?|max(?:imum)?|iqr|s\.?e\.?m?\.?|don'?t know|not sure|unsure|no (?:answer|response|reply)|missing|blanks?|prefer not.*|n\/a|not applicable|did(?:n't| not) answer|skipped|refused)$/i,
  SHARE = /%|\bper ?cent|\bproportion|\bcum(?:ulative|\.)?\b|\brank/i;
/** Headings whose steps are time going by, or which one it is: nobody gave them as an answer. */
const NOT_ASKED =
  /^(?:year|month|week|day|date|term|quarter|session|trial|run|round|visit|lap|attempt|period|hour|time|no\.?|number|id|#|ref|person|participant|row|sample|site|plot|room|class|group|team|bus|route)s?(?: (?:no\.?|number|#|id))?$/i;

type Place = { file: string; part?: string; row: number; col: number };
/** How many gave each answer, in each group. */
type Tally = {
  b: Block;
  /** Several sheets or files read as one. */ from?: Source;
  asked: string;
  answers: Answer[];
  /** What tells the groups apart, and each group's place on it. */ by: { name: string; of: string[] }[];
  n: number[][];
  /** The file's own n, mean and SD come back from the counts. */ proved: number;
  mean: (number | null)[];
  /** Where each of those means stands in its file. */ cells: (Place | null)[];
  noun: string;
  notes: string[];
};
type Side = {
  a: Answer[];
  /** Every group: its names, its counts, and what the file works out for it. */ sets: {
    of: string[];
    n: number[];
    total: number | null;
    mean: { v: number; dp: number } | null;
    sd: { v: number; dp: number } | null;
    spare: number;
    /** The cell its own mean stands in. */ cell?: [number, number];
  }[];
};

/** The counts bear out the file's own sums: how many of them, or null where one of them is another number. */
function borne(q: Side): { proved: number; turn: boolean } | null {
  let proved = 0,
    way = 0;
  const words = q.a.every((x) => x.v === null),
    k = q.a.length;
  for (const s of q.sets) {
    const sum = s.n.reduce((x, y) => x + y, 0);
    if (s.total !== null) {
      if (s.total !== sum && s.total !== sum + s.spare) return null;
      proved++;
    }
    if (!s.mean || !sum) continue;
    const val = (turn: boolean) => {
        const v = q.a.map((x, i) => x.v ?? (words ? (turn ? k - i : i + 1) : NaN)),
          m = v.reduce((t, x, i) => t + x * s.n[i]!, 0) / sum;
        return {
          m,
          sd: Math.sqrt(v.reduce((t, x, i) => t + s.n[i]! * (x - m) ** 2, 0) / Math.max(1, sum - 1)),
          sd0: Math.sqrt(v.reduce((t, x, i) => t + s.n[i]! * (x - m) ** 2, 0) / sum),
        };
      },
      near = (x: number, y: { v: number; dp: number }) => Math.abs(x - y.v) <= 0.5 * 10 ** -y.dp + 1e-9,
      one = val(false),
      two = words ? val(true) : one;
    if (!words && q.a.some((x) => x.v === null)) return null;
    const a = near(one.m, s.mean),
      b = near(two.m, s.mean);
    if (!a && !b) return null;
    if (a !== b) {
      if (way && way !== (a ? 1 : 2)) return null;
      way = a ? 1 : 2;
    }
    proved++;
    if (s.sd && (near(one.sd, s.sd) || near(one.sd0, s.sd))) proved++;
  }
  return { proved, turn: way === 2 };
}
const said = (g: Grid, s: string) => {
    const q = digits(g, s);
    return q ? { v: q.v, dp: q.dp } : null;
  },
  whole = (g: Grid, s: string): number | null => {
    if (isGap(s)) return 0;
    const q = digits(g, s);
    return q && !q.unit && q.v >= 0 && q.v % 1 === 0 && !q.dp ? q.v : null;
  };

/** The counts of a block, with its answers down the side or across the top. */
function talliesOf(b: Block): Tally[] {
  if (b.rows.length > 200) return [];
  const { g } = b,
    H = headsOf(b),
    out: Tally[] = [],
    c0 = b.cols[0]!,
    title = [...b.titles].reverse().find((s) => s.length > 2) ?? "";
  const put = (asked: string, q: Side, by: string[], noun: string, notes: string[]) => {
    const total = q.sets.reduce((s, x) => s + x.n.reduce((a, v) => a + v, 0), 0);
    if (
      !q.sets.length ||
      total < 8 ||
      total > MOST ||
      !q.sets.some((x) => x.n.some((v) => v > 1)) ||
      (NOT_ASKED.test(plainName(asked)) && q.a.every((x) => x.v !== null && /^[\d.]+$/.test(x.say)))
    )
      return;
    const ok = borne(q);
    if (!ok) return;
    const a =
      q.a.every((x) => x.v === null) && ok.turn
        ? { answers: [...q.a].reverse(), n: q.sets.map((s) => [...s.n].reverse()) }
        : { answers: q.a, n: q.sets.map((s) => s.n) };
    out.push({
      b,
      asked,
      ...a,
      by: by.map((name, i) => ({ name, of: q.sets.map((s) => s.of[i]!) })),
      proved: ok.proved,
      mean: q.sets.map((s) => s.mean?.v ?? null),
      cells: q.sets.map((s) =>
        s.mean && s.cell ? { file: g.from.file, ...(g.from.part ? { part: g.from.part } : {}), row: g.at[s.cell[0]]!, col: s.cell[1] + 1 } : null,
      ),
      noun,
      notes,
    });
  };
  const left = (names: string[]) => names.map((s) => `The "${s}" row is left out.`);

  /* Answers down the side: one run of them, or the same run again in each part of the table. */
  const label = b.rows.map((q) => at(g, q.r, c0)),
    marks = label.map((s) =>
      N.test(s) || MEAN.test(s) || SD.test(s) || MID.test(s) || BESIDE.test(s) || SHARE.test(s) ? null : answerOf(s, g.comma),
    ),
    runs: number[][] = [];
  marks.forEach((m, i) => {
    if (!m) return;
    const run = runs.at(-1),
      prev = run ? marks[run.at(-1)!]! : null,
      far = run ? b.rows.slice(run.at(-1)! + 1, i).length : 0;
    if (run && prev && !far && b.rows[i]!.under === b.rows[run.at(-1)!]!.under && steps([...run, i].map((k) => marks[k]!.at))) run.push(i);
    else runs.push([i]);
  });
  const good = runs.filter((run) =>
      answers(
        run.map((i) => label[i]!),
        g.comma,
      ),
    ),
    like = good.filter((run) => run.length === good[0]!.length && run.every((i, k) => marks[i]!.at === marks[good[0]![k]!]!.at));
  if (like.length) {
    const a = like[0]!.map((i) => marks[i]!),
      words =
        b.cols[1] !== undefined &&
        like[0]!.every((i) => {
          const s = at(g, b.rows[i]!.r, b.cols[1]!);
          return s && !digits(g, s) && /[a-z]/i.test(s);
        })
          ? b.cols[1]!
          : -1,
      cols = b.cols.slice(words < 0 ? 1 : 2),
      sets: Side["sets"] = [],
      heads: string[][] = [];
    if (words >= 0)
      a.forEach((x, k) => {
        x.say = `${x.say} (${at(g, b.rows[like[0]![k]!]!.r, words)})`;
      });
    const names = like.map((run) => b.rows[run[0]!]!.under),
      counts = cols.map((c) => {
        const h = H.own.get(c) ?? "";
        if (SHARE.test(h) || MEAN.test(h) || SD.test(h) || MID.test(h)) return null;
        const v = like.map((run) => run.map((i) => whole(g, at(g, b.rows[i]!.r, c))));
        return v.every((q) => q.every((x) => x !== null) && q.some((x) => x! > 0)) ? (v as number[][]) : null;
      });
    // A column that adds up the others, runs on as it goes down, or is the answer times the count is worked out from them.
    const real = cols.map((c, k) => k).filter((k) => counts[k]),
      flat = (k: number) => counts[k]!.flat(),
      all = real.filter((k) => {
        const h = `${H.own.get(cols[k]!) ?? ""}`,
          rest = real.filter((j) => j !== k);
        if (
          rest.length &&
          (/^(?:total|all|both|overall|sum|everyone|n)$/i.test(h) ||
            (rest.length > 1 && flat(k).every((v, i) => v === rest.reduce((s, j) => s + flat(j)[i]!, 0))))
        )
          return false;
        return !rest.some((j) => {
          const x = flat(j),
            y = flat(k),
            v = like.flatMap(() => a.map((q) => q.v ?? NaN));
          let run = 0;
          return (
            x.some((n) => n > 0) &&
            (y.every((n, i) => n === x[i]! * v[i]!) || y.every((n, i) => ((run = i % a.length ? run + x[i]! : x[i]!), n === run)))
          );
        });
      });
    const rowOf = (run: number[], re: RegExp) => {
      const from = run.at(-1)! + 1,
        next = like.find((q) => q[0]! > run[0]!)?.[0] ?? b.rows.length;
      for (let i = from; i < next; i++) if (re.test(label[i]!)) return b.rows[i]!.r;
      return -1;
    };
    like.forEach((run, p) =>
      all.forEach((k) => {
        const c = cols[k]!,
          own = H.own.get(c) || "",
          get = (re: RegExp) => {
            const r = rowOf(run, re);
            return r < 0 ? null : said(g, at(g, r, c));
          },
          total = get(N),
          spare = b.rows
            .flatMap((q, i) =>
              i > run.at(-1)! && BESIDE.test(label[i]!) && !/^(?:mode|variance|range|min|max|iqr|s)/i.test(label[i]!)
                ? [whole(g, at(g, q.r, c)) ?? 0]
                : [],
            )
            .reduce((s, v) => s + v, 0);
        sets.push({
          of: [...(like.length > 1 ? [names[p] || `Part ${p + 1}`] : []), ...H.over.map((o) => o.get(c) || own), own],
          n: counts[k]![p]!,
          total: total && !total.dp ? total.v : null,
          mean: get(MEAN),
          sd: get(SD),
          spare,
          ...(rowOf(run, MEAN) >= 0 ? { cell: [rowOf(run, MEAN), c] as [number, number] } : {}),
        });
      }),
    );
    if (sets.length) {
      const wide = sets[0]!.of.map((_, i) => new Set(sets.map((s) => s.of[i])).size > 1),
        by = [...(like.length > 1 ? ["Part"] : []), ...H.over.map((_, i) => H.name[i] || "Group"), "Group"],
        noun = all.length === 1 ? (H.own.get(cols[all[0]!]!) ?? "") : "",
        others = label.filter(
          (s, i) =>
            s && !runs.flat().includes(i) && b.rows[i]!.r > b.rows[like[0]![0]!]!.r && !N.test(s) && !MEAN.test(s) && !SD.test(s) && !MID.test(s),
        );
      void heads;
      for (const s of sets) s.of = s.of.filter((_, i) => wide[i]);
      put(
        H.own.get(c0) || title || "Answer",
        { a, sets },
        by.filter((_, i) => wide[i]),
        noun,
        left([...new Set(others)].slice(0, 3)),
      );
    }
  }

  /* Answers across the top: the longest run of headings that are answers. */
  const heads = b.cols.map((c) => {
    const s = H.own.get(c) ?? "";
    return N.test(s) || MEAN.test(s) || SD.test(s) || MID.test(s) || BESIDE.test(s) || SHARE.test(s) ? null : answerOf(s, g.comma);
  });
  let best: number[] = [],
    run: number[] = [];
  heads.forEach((h, i) => {
    if (h && i && (!run.length || steps([...run, i].map((k) => heads[k]!.at)))) run.push(i);
    else run = h && i ? [i] : [];
    if (run.length > best.length) best = [...run];
  });
  if (
    best.length >= 3 &&
    answers(
      best.map((i) => H.own.get(b.cols[i]!)!),
      g.comma,
    )
  ) {
    const a = best.map((i) => heads[i]!),
      cs = best.map((i) => b.cols[i]!),
      names = b.cols.slice(0, best[0]!),
      after = b.cols.slice(best.at(-1)! + 1),
      sets: Side["sets"] = [],
      get = (r: number, re: RegExp) => {
        const c = after.find((c) => re.test(H.own.get(c) ?? ""));
        return c === undefined ? null : said(g, at(g, r, c));
      },
      seen = names.map(() => ""),
      mc = after.find((c) => MEAN.test(H.own.get(c) ?? ""));
    const list = b.rows.flatMap((q) => {
        const n = cs.map((c) => whole(g, at(g, q.r, c)));
        names.forEach((c, i) => {
          const s = at(g, q.r, c);
          if (s) seen[i] = s;
        });
        return n.every((v) => v !== null) && n.some((v) => v! > 0) ? [{ q, n: n as number[], of: [q.under, ...seen] }] : [];
      }),
      real = list.filter(
        (x) => !(list.length > 1 && x.of.slice(1).some((s) => /^(?:grand )?totals?$|^(?:all|both|overall|sum|everyone|n|%|per ?cent.*)$/i.test(s))),
      ),
      least = b.rows.filter((q) => cs.some((c) => at(g, q.r, c))).length;
    if (real.length && list.length >= least * 0.8) {
      for (const x of real) {
        const total = get(x.q.r, N),
          spare = after
            .filter((c) => BESIDE.test(H.own.get(c) ?? "") && !/^(?:mode|variance|range|min|max|iqr|s)/i.test(H.own.get(c) ?? ""))
            .reduce((s, c) => s + (whole(g, at(g, x.q.r, c)) ?? 0), 0);
        sets.push({
          of: x.of,
          n: x.n,
          total: total && !total.dp ? total.v : null,
          mean: get(x.q.r, MEAN),
          sd: get(x.q.r, SD),
          spare,
          ...(mc === undefined ? {} : { cell: [x.q.r, mc] as [number, number] }),
        });
      }
      const wide = sets[0]!.of.map((_, i) => new Set(sets.map((s) => s.of[i])).size > 1),
        by = ["Part", ...names.map((c, i) => plainName(H.own.get(c) ?? "") || (i ? `Group ${i + 1}` : "Group"))],
        over = H.over.map((o) => o.get(cs[0]!) ?? "").find(Boolean);
      for (const s of sets) s.of = s.of.filter((_, i) => wide[i]);
      put(
        over || title || "Answer",
        { a, sets },
        by.filter((_, i) => wide[i]),
        sets.length === 1 ? at(g, real[0]!.q.r, names[0] ?? -1) : "",
        [],
      );
    }
  }
  return out;
}

const group = (name: string, levels: string[], lv: ArrayLike<number>, more: Partial<Col> = {}): Col => ({
  name,
  short: name,
  type: "group",
  dp: 0,
  raw: Array.from(lv, (k) => levels[k] ?? ""),
  lv: Int16Array.from(lv),
  levels,
  gaps: 0,
  ...more,
});
/** One row for each person or thing that was counted: the answer it gave, and the group it is in. */
function unfold(q: Tally, id: string, back: boolean): Table {
  const taken = new Set<string>(),
    name = (s: string) => {
      const w = s.slice(0, 80).trim() || "Answer";
      let n = w;
      for (let k = 2; taken.has(n.toLowerCase()); k++) n = `${w} ${k}`;
      taken.add(n.toLowerCase());
      return n;
    };
  const who: number[] = [],
    what: number[] = [];
  q.n.forEach((n, g) =>
    n.forEach((v, a) => {
      for (let k = 0; k < v; k++) {
        who.push(g);
        what.push(a);
      }
    }),
  );
  const words = q.answers.every((a) => a.v === null),
    k = q.answers.length,
    unit = headingUnit(q.asked),
    val = q.answers.map((a, i) => a.v ?? (back ? k - i : i + 1)),
    scale = q.answers.some((a) => a.scale === undefined),
    asked = name(q.asked),
    cols: Col[] = [];
  const dp = Math.max(0, ...q.answers.map((a) => (a.v === null ? 0 : (/\.(\d+)/.exec(String(a.v))?.[1]?.length ?? 0)))),
    num = Float64Array.from(what, (a) => val[a]!),
    raw = what.map((a) => String(val[a]));
  if (words)
    cols.push(
      group(
        asked,
        (back ? [...q.answers].reverse() : q.answers).map((a) => a.say),
        what.map((a) => (back ? k - 1 - a : a)),
        { ordered: true },
      ),
    );
  if (!words) {
    const up = val.map((_, a) => a).sort((a, b) => val[a]! - val[b]!);
    cols.push({
      name: asked,
      short: unit.short,
      type: "number",
      ...(unit.unit ? { unit: unit.unit } : {}),
      dp,
      raw,
      num,
      gaps: 0,
      ...(val.every(Number.isFinite) ? { levels: up.map((a) => String(val[a])), lv: Int16Array.from(what, (a) => up.indexOf(a)) } : {}),
    });
  }
  // Words in an order are numbers only for a mean: 1 for one end and 5 for the other.
  else if (!scale) {
    const n = name(`${q.asked}, 1 to ${k}`),
      [lo, hi] = back ? [q.answers.at(-1)!, q.answers[0]!] : [q.answers[0]!, q.answers.at(-1)!];
    cols.push({
      name: n,
      short: q.asked,
      type: "number",
      dp: 0,
      raw,
      num,
      gaps: 0,
      made: `each answer counted from 1 for "${lo.say}" to ${k} for "${hi.say}"`,
    });
  }
  for (const f of q.by) {
    const levels = [...new Set(f.of)];
    cols.push(
      group(
        name(f.name),
        levels,
        who.map((g) => levels.indexOf(f.of[g]!)),
      ),
    );
  }
  const noun = single(q.noun.replace(/^(?:number|no\.?|count) of /i, "").toLowerCase());
  const t: Table = {
    id,
    from: q.from ?? q.b.g.from,
    ...(q.b.titles[0] && !q.from ? { caption: q.b.titles[0].slice(0, 120) } : {}),
    n: who.length,
    cols,
    left: [],
    keep: new Uint8Array(who.length).fill(1),
    notes: [
      ...q.notes,
      `${holder(q.b.g)} counts how many ${words || /\?|\b(?:rat(?:e|ing)|answer|repl|response|scale|agree|import|satisf|confiden|how )/i.test(q.asked) ? "gave each answer" : "there were of each"}. Each mark is one of them.`,
    ],
    rowName: /^[a-z]{3,20}$/.test(noun) ? noun : "answer",
    made: true,
  };
  OWN.set(t, { who, cells: q.cells });
  return t;
}
/** The file's own mean of each group of a tally, by where it stands. */
const OWN = new WeakMap<Table, { who: number[]; cells: (Place | null)[] }>();
/** Every copied number was copied from the tally's own row of means, each from the group it is given for. The counts have given that row back already. */
export function ownMeans(
  t: Table,
  stat: string,
  cells: { rows: number[]; place?: { file: string; part?: string; row?: number; col?: number } }[],
): boolean {
  const o = OWN.get(t);
  if (!o || stat !== "mean" || !cells.length) return false;
  return cells.every(({ rows, place }) => {
    const g = o.who[rows[0] ?? -1],
      at = g === undefined ? null : o.cells[g];
    return (
      !!at &&
      !!place &&
      rows.length === o.who.filter((w) => w === g).length &&
      rows.every((i) => o.who[i] === g) &&
      place.file === at.file &&
      (place.part ?? "") === (at.part ?? "") &&
      place.row === at.row &&
      place.col === at.col
    );
  });
}
/** Tallies of the same answers, one for each group, on sheets or under titles of their own. */
function joined(all: Tally[]): Tally[] {
  const sets = new Map<string, Tally[]>();
  for (const q of all) {
    const k = `${q.answers.map((a) => a.at).join()}|${q.answers[0]!.scale ?? ""}|${q.by.map((f) => `${f.name}:${f.of.join("/")}`).join()}`;
    (sets.get(k) ?? sets.set(k, []).get(k)!).push(q);
  }
  const out: Tally[] = [];
  for (const q of sets.values()) {
    if (q.length < 2 || q.length > 12) continue;
    const seen = new Set<string>();
    for (const nameOf of [
      (t: Tally) => t.b.titles.at(-1) ?? "",
      (t: Tally) => t.b.titles[0] ?? "",
      (t: Tally) => t.asked,
      (t: Tally) => t.b.g.from.part ?? "",
      (t: Tally) => t.b.g.from.file.replace(/\.\w+$/, ""),
      (t: Tally) => (t.by.length ? "" : t.noun),
    ]) {
      const names = q.map(nameOf),
        key = names.join("|");
      if (names.some((s) => !s) || new Set(names).size < names.length || seen.has(key)) continue;
      seen.add(key);
      const near = q[0]!.b.g.from,
        list = (v: (string | undefined)[]) => {
          const w = [...new Set(v.flatMap((x) => (x ? [x] : [])))];
          return w.length > 1 && w.length < 5 ? `${w.slice(0, -1).join(", ")} and ${w.at(-1)}` : w[0];
        },
        one = q.every((t) => t.b.g.from.file === near.file),
        part = one ? list(q.map((t) => t.b.g.from.part)) : undefined;
      out.push({
        ...q[0]!,
        from: { ...near, file: one ? near.file : list(q.map((t) => t.b.g.from.file))!, ...(part ? { part } : {}) },
        n: q.flatMap((t) => t.n),
        mean: q.flatMap((t) => t.mean),
        cells: q.flatMap((t) => t.cells),
        proved: q.reduce((s, t) => s + t.proved, 0),
        notes: [...new Set(q.flatMap((t) => t.notes))],
        noun: q.every((t) => t.noun === q[0]!.noun) ? q[0]!.noun : "",
        by: [
          { name: "Group", of: q.flatMap((t) => t.n.map(() => nameOf(t))) },
          ...q[0]!.by.map((f, i) => ({ name: f.name === "Group" ? "Group 2" : f.name, of: q.flatMap((t) => t.by[i]!.of) })),
        ],
      });
    }
  }
  return out;
}

/* ---------------- tables on their side: months, trials or people across the top ---------------- */

/** Columns that sum up the others, or say something about them. */
const ACROSS_ALL =
  /^(?:(?:grand |sub ?)?totals?|(?:full |whole )?year|annual|year (?:total|to date)|ytd|all(?: year)?|overall|mean|average|avg\.?|median|s\.? ?d\.?|st(?:andar)?d?\.? ?dev(?:iation)?\.?|min(?:imum)?|max(?:imum)?|sum|change|difference|diff\.?|% ?change|range|target|trend|notes?|comments?|rank|units?)\b/i;
type Heads = {
  name: string;
  row: string;
  /** Each heading's place, in order. */ num: number[] | null;
  said: string[];
  type: "order" | "date" | "label";
  grain?: Grain;
};
/** What the headings across the top are: times in their order, goes that are numbered, or names. */
function headsAre(own: string[], corner: string): Heads | null {
  if (new Set(own.map(lower)).size < own.length) return null;
  const day = own.map((s) => parseDay(s));
  if (day.every((d) => d && d.grain === day[0]!.grain)) {
    const n = day.map((d) => d!.d),
      g = day[0]!.grain;
    return steps(n) ? { name: g === "time" ? "Time" : cap(g), row: g === "time" ? "reading" : g, num: n, said: own, type: "date", grain: g } : null;
  }
  const w = own.map(whenOf);
  if (w.every((q) => q && q.kind === w[0]!.kind && q.rest === w[0]!.rest)) {
    let n = w.map((q, i) => (q!.round || q!.loose ? i : q!.at));
    if (w[0]!.kind === "Month" && n.every((v) => v < 12)) {
      const down = n.flatMap((v, i) => (i && v < n[i - 1]! ? [i] : []));
      if (down.length === 1 && n.at(-1)! < n[0]!) n = n.map((v, i) => (i >= down[0]! ? v + 12 : v));
    }
    if (steps(n))
      return {
        name: w[0]!.kind === "Time" ? "Time" : w[0]!.kind,
        row: { Time: "reading", Stage: "stage", Version: "version" }[w[0]!.kind] ?? w[0]!.kind.toLowerCase(),
        num: n,
        said: w.map((q, i) => (q!.kind === "Month" ? q!.said : own[i]!)),
        type: "order",
      };
  }
  const m = own.map((s) => /^(\D*?)[\s#.]*(\d+)$/.exec(s));
  if (m.every((q) => q && lower(q[1]!) === lower(m[0]![1]!)) && steps(m.map((q) => Number(q![2])))) {
    const stem = m[0]![1]!.trim(),
      noun = /^(?:p|pp|ppt|s|subj?|participant|person|student|volunteer)$/i.test(stem)
        ? "person"
        : single(lower(stem)) || lower(stem) || single(lower(corner)) || "reading",
      people = noun === "person";
    return {
      name: people ? "Person" : cap(stem) || "Reading",
      row: /^[a-z]{2,20}$/.test(noun) ? noun : "reading",
      num: people ? null : m.map((q) => Number(q![2])),
      said: own,
      type: people ? "label" : "order",
    };
  }
  return { name: "Name", row: "reading", num: null, said: own, type: "label" };
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
type Turned = { t: Table; w: number; when?: Col };
/** The table turned round: a row for each heading across, a column for each row down the side. */
/** The totals and averages at the end of the rows, which are nobody's reading. */
const goneSaid = (names: string[]) =>
  names.length
    ? ` Its ${names
        .slice(0, 3)
        .map((n) => `"${n}"`)
        .join(", ")
        .replace(/, ([^,]*)$/, " and $1")} ${names.length === 1 ? "column isn't" : "columns aren't"} drawn.`
    : "";
function turnedOf(b: Block, id: string): Turned | null {
  // A table on its side has a row for each thing measured, so never hundreds of them.
  if (b.rows.length > 300) return null;
  const { g } = b,
    H = headsOf(b),
    c0 = b.cols[0]!,
    body = b.rows,
    num = (r: number, c: number) => digits(g, at(g, r, c)),
    wordy = (c: number) => {
      const v = body.map((q) => at(g, q.r, c)).filter(Boolean);
      return v.length > 0 && v.filter((s) => !digits(g, s)).length >= v.length * 0.6;
    };
  if (!wordy(c0) && !(body.length === 1 && at(g, body[0]!.r, c0))) return null;
  const second = b.cols[1]!,
    side = b.cols.length > 5 && wordy(second) && !H.over.some((o) => o.get(second) && o.get(second) === o.get(b.cols[2]!)) ? 2 : 1,
    units =
      side === 2 &&
      body.every((q) => {
        const s = at(g, q.r, second);
        return !s || isUnit(s) || /^(?:%|no\.?|count|score|rate|none|n\/a|-)$/i.test(s) || /\//.test(s);
      });
  let cols = b.cols.slice(side).filter((c) => {
    const h = H.own.get(c) ?? "";
    return h && !ACROSS_ALL.test(h);
  });
  if (cols.length < 4) return null;
  // The last column adds the others up, whatever it is called.
  const last = cols.at(-1)!,
    others = cols.slice(0, -1),
    full = body.filter((q) => cols.every((c) => num(q.r, c))),
    adds = full.filter((q) => {
      const v = others.map((c) => num(q.r, c)!.v),
        z = num(q.r, last)!,
        s = v.reduce((x, y) => x + y, 0);
      return Math.abs(s - z.v) < 1e-6 * Math.max(1, Math.abs(s)) || (z.dp > 0 && Math.abs(s / v.length - z.v) <= 0.5 * 10 ** -z.dp);
    }).length;
  if ((full.length > 1 && adds >= full.length * 0.6) || (full.length === 1 && adds === 1 && others.length > 3)) cols = others;
  const heads = headsAre(
    cols.map((c) => H.own.get(c)!),
    at(g, b.heads.at(-1)!, c0),
  );
  if (!heads) {
    const by = H.over.find((o) => new Set(cols.map((c) => o.get(c))).size > 1);
    if (!by) return null;
  }
  // Each row down the side, under the part of the table it stands in.
  let group = "";
  const lines = body
    .flatMap((q) => {
      const a = at(g, q.r, c0),
        z = side === 2 ? at(g, q.r, second) : "";
      if (side === 2 && !units) {
        if (a) group = a;
        return z ? [{ r: q.r, name: z, part: group }] : [];
      }
      return a ? [{ r: q.r, name: units && z && isUnit(z) ? `${a} (${z})` : a, part: q.under }] : [];
    })
    .filter((q) => {
      const n = cols.filter((c) => at(g, q.r, c)).length;
      return n >= cols.length * 0.5;
    });
  const names = [...new Set(lines.map((q) => lower(q.name)))],
    parts = [...new Set(lines.map((q) => q.part))],
    again = names.length < lines.length && lines.every((q, i) => lines.findIndex((z) => z.part === q.part && lower(z.name) === lower(q.name)) === i);
  if ((names.length < lines.length && !again) || names.length > 40 || !lines.length) return null;
  const P = again ? parts : [""],
    rows = P.flatMap((part) => cols.map((c, k) => ({ part, c, k }))),
    n = rows.length,
    taken = new Set<string>(),
    free = (s: string) => {
      const w = squash(s).slice(0, 80).trim() || "Value";
      let q = w;
      for (let k = 2; taken.has(q.toLowerCase()); k++) q = `${w} ${k}`;
      taken.add(q.toLowerCase());
      return q;
    },
    out: Col[] = [];
  const h =
      heads ??
      headsAre(
        cols.map((_, i) => String(i + 1)),
        "",
      )!,
    name = free(h.name),
    raw = rows.map((q) => h.said[q.k]!),
    when: Col =
      h.type === "label"
        ? { name, short: name, type: "label", dp: 0, raw, gaps: 0 }
        : {
            name,
            short: name,
            type: h.type,
            dp: 0,
            raw,
            num: Float64Array.from(rows, (q) => h.num![q.k]!),
            gaps: 0,
            ...(h.type === "order" ? { levels: h.said, lv: Int16Array.from(rows, (q) => q.k), ordered: true } : { grain: h.grain! }),
          };
  out.push(when);
  H.over.forEach((o, i) => {
    const of = cols.map((c) => o.get(c) ?? ""),
      levels = [...new Set(of.filter(Boolean))];
    if (levels.length < 2) return;
    const lv = rows.map((q) => levels.indexOf(of[q.k]!)),
      runs = of.filter((s, k) => !k || s !== of[k - 1]).length;
    out.push(
      group1(
        free(H.name[i] || "Group"),
        levels,
        lv,
        runs === levels.length && when.num
          ? { spans: { on: name, where: levels.map((l) => `${name} >= ${h.said[of.indexOf(l)]} and ${name} <= ${h.said[of.lastIndexOf(l)]}`) } }
          : {},
      ),
    );
  });
  if (again)
    out.push(
      group1(
        free("Part"),
        parts.map((s) => s || "First part"),
        rows.map((q) => parts.indexOf(q.part)),
      ),
    );
  for (const l of [...new Map(lines.map((q) => [lower(q.name), q.name])).values()]) {
    const cell = (q: (typeof rows)[number]) => {
        const r = lines.find((z) => lower(z.name) === lower(l) && (!again || z.part === q.part));
        return r ? at(g, r.r, q.c) : "";
      },
      s = rows.map(cell),
      v = s.map((x) => (isGap(x) ? null : digits(g, x))),
      got = v.filter(Boolean).length,
      u = headingUnit(l);
    if (got >= s.filter((x) => !isGap(x)).length * 0.6 && got > 1) {
      const own = [...new Set(v.flatMap((x) => (x?.unit ? [x.unit] : [])))];
      out.push({
        name: free(l),
        short: u.short,
        type: "number",
        ...((u.unit ?? (own.length === 1 ? own[0] : undefined)) ? { unit: u.unit ?? own[0] } : {}),
        dp: Math.max(0, ...v.map((x) => x?.dp ?? 0)),
        raw: s,
        num: Float64Array.from(v, (x) => x?.v ?? NaN),
        gaps: n - got,
      });
      continue;
    }
    const levels = [...new Set(s.filter((x) => x && !isGap(x)))];
    if (levels.length > 1 && levels.length <= 8)
      out.push(
        group1(
          free(l),
          levels,
          s.map((x) => levels.indexOf(x)),
        ),
      );
  }
  if (!out.some((c) => c.type === "number")) return null;
  const gone = b.cols
    .slice(side)
    .filter((c) => !cols.includes(c))
    .map((c) => H.own.get(c) || H.over.map((o) => o.get(c)).find(Boolean) || "")
    .filter(Boolean);
  const t: Table = {
    id,
    from: g.from,
    ...(b.titles[0] ? { caption: b.titles[0].slice(0, 120) } : {}),
    n,
    cols: out,
    left: [],
    keep: new Uint8Array(n).fill(1),
    notes: [
      `${holder(g)} sets out ${h.type === "label" ? "its readings across the page" : `${h.name === "Reading" ? "its readings" : `each ${h.row}`} in a column of its own`}.${goneSaid(gone)}`,
    ],
    rowName: n > cols.length ? "reading" : h.row,
    made: true,
  };
  return { t, w: h.type === "label" ? 0.5 : 1, when };
}
const group1 = group;
/** Every number of the table a row of its own: whose row it stands in, what stands over it, and which go it is. For goes under two headings, where the average is over everybody. */
function longOf(b: Block, id: string): Table | null {
  if (b.rows.length > 300) return null;
  const { g } = b,
    H = headsOf(b),
    c0 = b.cols[0]!,
    body = b.rows.filter((q) => at(g, q.r, c0) && !ACROSS_ALL.test(at(g, q.r, c0))),
    cols = b.cols.slice(1).filter((c) => {
      const h = H.own.get(c) ?? "";
      return !ACROSS_ALL.test(h) && (h || H.over.some((o) => o.get(c)));
    }),
    over = H.over.filter((o) => new Set(cols.map((c) => o.get(c) ?? "")).size > 1 && cols.every((c) => o.get(c)));
  if (!over.length || body.length < 2 || cols.length < 4 || new Set(body.map((q) => headingUnit(at(g, q.r, c0)).unit ?? "")).size > 1) return null;
  const cells = body.flatMap((q, i) => cols.map((c, k) => ({ i, k, raw: at(g, q.r, c), v: digits(g, at(g, q.r, c)) }))),
    use = cells.filter((q) => q.v);
  if (use.length < cells.length * 0.7 || use.length > MOST) return null;
  const taken = new Set<string>(),
    free = (s: string) => {
      const w = squash(s).slice(0, 80).trim() || "Value";
      let q = w;
      for (let k = 2; taken.has(q.toLowerCase()); k++) q = `${w} ${k}`;
      taken.add(q.toLowerCase());
      return q;
    },
    side = at(g, b.heads.at(-1)!, c0),
    names = body.map((q) => at(g, q.r, c0)),
    own = cols.map((c) => H.own.get(c) || ""),
    units = [...new Set(use.flatMap((q) => (q.v!.unit ? [q.v!.unit] : [])))],
    what = headingUnit(b.titles.at(-1) ?? "");
  const group2 = (name: string, all: string[], of: number[]) => {
      const levels = [...new Set(all)];
      return group(
        free(name),
        levels,
        of.map((k) => levels.indexOf(all[k]!)),
      );
    },
    out = [
      group2(
        side || "Row",
        names,
        use.map((q) => q.i),
      ),
      ...over.map((o) =>
        group2(
          H.name[H.over.indexOf(o)] || "Group",
          cols.map((c) => o.get(c)!),
          use.map((q) => q.k),
        ),
      ),
      ...(new Set(own).size > 1
        ? [
            group2(
              "Go",
              own,
              use.map((q) => q.k),
            ),
          ]
        : []),
    ];
  out.push({
    name: free("Value"),
    short: "Value",
    type: "number",
    ...((what.unit ?? (units.length === 1 ? units[0] : undefined)) ? { unit: what.unit ?? units[0] } : {}),
    dp: Math.max(0, ...use.map((q) => q.v!.dp)),
    raw: use.map((q) => q.raw),
    num: Float64Array.from(use, (q) => q.v!.v),
    gaps: 0,
  });
  return {
    id,
    from: g.from,
    ...(b.titles[0] ? { caption: b.titles[0].slice(0, 120) } : {}),
    n: use.length,
    cols: out,
    left: [],
    keep: new Uint8Array(use.length).fill(1),
    notes: [
      `${holder(g)} sets out its readings across the page.${goneSaid(
        b.cols
          .slice(1)
          .filter((c) => !cols.includes(c))
          .map((c) => H.own.get(c) ?? "")
          .filter(Boolean),
      )}`,
    ],
    rowName: "reading",
    made: true,
  };
}
/** Where a word stands along the months, weeks or years across the top: "October", "Week 6", "2020". */
function placed(word: string, said: string[]): number {
  const w = lower(word),
    full = whenOf(word);
  return said.findIndex((s) => {
    const q = whenOf(s);
    return (
      lower(s) === w ||
      (!!q &&
        !!full &&
        q.kind === full.kind &&
        (q.at === full.at || (q.kind === "Month" && q.at % 12 === full.at % 12 && (q.at < 12 || full.at < 12))))
    );
  });
}
/** The stretches the copied names mean along what stands across the top: "April to September", "Weeks 1 to 5", "Before October", "First six months". Null unless every name is one. */
function stretchOf(names: string[], said: string[]): number[][] | null {
  const n = said.length,
    NUMS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"],
    stem = /^([A-Za-z]+)\s*\d+$/.exec(said[0] ?? "")?.[1] ?? "",
    spot = (w: string) => {
      const q = placed(w.trim(), said);
      return q >= 0 ? q : /^\d+$/.test(w.trim()) && stem ? placed(`${stem} ${w.trim()}`, said) : -1;
    },
    run = (a: number, b: number) => (a >= 0 && b >= a ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : null);
  const out = names.map((name) => {
    const s = squash(name.replace(/\([^)]*\)/g, " ")),
      inner = /\(([^)]*)\)/.exec(name)?.[1],
      one = (t: string): number[] | null => {
        let m = /^(?:from )?(.+?)\s*(?:\bto\b|\buntil\b|[-\u2013\u2014])\s*(.+)$/i.exec(t);
        if (m) {
          const bare = (w: string) =>
              w
                .replace(/^weeks?\s+/i, "Week ")
                .replace(new RegExp(`^${stem || "week"}s\\s+`, "i"), `${stem || "Week"} `)
                .replace(/\s+(?:19|20)\d\d$/, ""),
            q = run(spot(bare(m[1]!)), spot(bare(m[2]!))) ?? run(spot(m[1]!), spot(m[2]!));
          if (q) return q;
        }
        m = new RegExp(
          `^(first|last|second) (half|\\w+ (?:months?|weeks?|days?|years?|quarters?|terms?${/^[A-Za-z]{3,}$/.test(stem) ? `|${stem}s?` : ""}))\\b`,
          "i",
        ).exec(t);
        if (m) {
          const w = m[2]!.toLowerCase(),
            k = w === "half" ? (n % 2 ? 0 : n / 2) : Number(w.split(" ")[0]) || NUMS.indexOf(w.split(" ")[0]!);
          if (k > 0 && k < n) return /^first/i.test(m[1]!) ? run(0, k - 1) : /^second/i.test(m[1]!) && k * 2 !== n ? null : run(n - k, n - 1);
        }
        m = /^(before|until|up to|after|from|since)\s+(.+?)(?: on(?:wards)?)?$/i.exec(t);
        if (m) {
          const k = spot(m[2]!);
          if (k >= 0)
            return /^before|^until/i.test(m[1]!) ? run(0, k - 1) : /^up to/i.test(m[1]!) ? run(0, k) : run(/^after/i.test(m[1]!) ? k + 1 : k, n - 1);
        }
        return null;
      };
    return one(s) ?? (inner ? one(squash(inner)) : null);
  });
  const all = out.flatMap((q) => q ?? []);
  return out.every((q) => q && q.length > 1) && new Set(all).size === all.length ? (out as number[][]) : null;
}
/** The turned table with one more column, the write-up's own stretches of it, where nothing in the file names them. */
function inParts(q: Turned, c: Copied): Table {
  const { t, when } = q;
  if (!when?.num || !when.raw.length) return t;
  const said = when.levels ?? when.raw;
  for (const names of [c.across.map((a) => a.name), c.rows.map((r) => r.name)]) {
    if (names.length < 2) continue;
    const at = stretchOf(names, said);
    if (!at) continue;
    const lv = Array.from({ length: t.n }, (_, i) => at.findIndex((k) => k.includes(when.lv ? when.lv[i]! : i % said.length)));
    if (names.every((n) => t.cols.some((x) => x.levels?.some((l) => lower(l) === lower(n))))) continue;
    return {
      ...t,
      cols: [
        ...t.cols,
        group("Stretch", names, lv, {
          made: `the write-up's own stretches`,
          spans: { on: when.name, where: at.map((k) => `${when.name} >= ${said[k[0]!]} and ${when.name} <= ${said[k.at(-1)!]}`) },
        }),
      ],
    };
  }
  return t;
}

/** A plain list with a row for each month, week or lesson: the write-up's own stretches of it, "April to September", as a column, where nothing in the file names them. */
export function inStretches(t: Table, names: string[]): Col[] {
  if (names.length < 2 || names.length > 8 || t.n > MOST || t.turned) return [];
  return t.cols.flatMap((x) => {
    if (x.made || (x.type !== "order" && x.type !== "label" && x.type !== "date")) return [];
    const own = x.levels ?? [...new Set(x.raw.filter(Boolean))];
    if (own.length < 4 || own.length > 200) return [];
    const H = x.levels ? null : headsAre(own, x.name);
    if (!x.levels && (!H?.num || H.type === "label")) return [];
    const at = stretchOf(names, own);
    if (!at) return [];
    const lv = Array.from({ length: t.n }, (_, i) => {
        const k = x.levels ? x.lv![i]! : own.indexOf(x.raw[i]!);
        return k < 0 ? -1 : at.findIndex((q) => q.includes(k));
      }),
      gaps = lv.filter((k) => k < 0).length;
    return [
      group("Stretch", names, lv, {
        gaps,
        made: "the write-up's own stretches",
        spans: { on: x.name, where: at.map((k) => `${x.name} >= ${own[k[0]!]} and ${x.name} <= ${own[k.at(-1)!]}`) },
      }),
    ];
  });
}

/** What the search wants to know about the copied numbers before any table is made for them. */
export type Ask = { share: boolean; rate: number };
export function shapes(m: Material, c: Copied, h: Ask): Shape[] {
  const out: Shape[] = [],
    v = c.rows.flatMap((r) => r.cells.flatMap((q) => (q && Number.isFinite(q.v) ? [q.v] : [])));
  if (!v.length || !m.grids?.length) return out;
  const blocks = m.grids
      .filter((g) => g.from.kind !== "notebook" && g.from.kind !== "pdf-figure" && g.from.kind !== "picture")
      .slice(0, 40)
      .flatMap(blocksOf)
      .slice(0, 80),
    typed = (b: Block) => (b.g.from.kind === "doc-table" ? 0.3 : 1),
    lo = Math.min(...v),
    hi = Math.max(...v);
  const own = blocks.flatMap(talliesOf),
    tallies = [...own, ...joined(own)];
  tallies.forEach((q, i) => {
    const words = q.answers.every((a) => a.v === null),
      k = q.answers.length,
      vals = words ? [1, k] : q.answers.map((a) => a.v ?? NaN),
      inside =
        vals.every(Number.isFinite) && !(words && q.answers.some((a) => a.scale === undefined)) && lo >= Math.min(...vals) && hi <= Math.max(...vals);
    if (!inside && !h.share) return;
    const w = (q.proved > 1 ? 3 : 1) * typed(q.b);
    out.push({ t: unfold(q, `tally ${i + 1}`, false), w });
    // Nobody wrote down which end of the scale is 1, unless a mean in the file has said so.
    if (words && inside && !q.mean.some((x) => x !== null)) out.push({ t: unfold(q, `tally ${i + 1} from the other end`, true), w: w * 0.15 });
  });
  blocks.forEach((b, i) => {
    const q = turnedOf(b, `turned ${i + 1}`);
    if (q) out.push({ t: inParts(q, c), w: q.w * typed(b) });
    const l = longOf(b, `long ${i + 1}`);
    // Its one column of numbers stands for a column of the turned table for every row, so it is worth as much as they are together.
    if (l) out.push({ t: l, w: 0.7 * Math.min(l.cols[0]!.levels!.length, 12) * typed(b) });
  });
  return out;
}

/* ---------------- every table on a sheet of its own ---------------- */

/** One table of a sheet as the reader would have it, had it been alone there. The parts it names in rows of their own become a column. */
function rawOf(b: Block): RawTable {
  const { g } = b,
    H = headsOf(b),
    parts = [...new Set(b.rows.map((q) => q.under))],
    parted = parts.length > 1 && parts.every((p) => b.rows.filter((q) => q.under === p).length > 1),
    last = b.heads.at(-1)!,
    joined = (c: number) => {
      const q = g.merged?.find((x) => last >= x.r0 && last <= x.r1 && c > x.c0 && c <= x.c1);
      return q ? at(g, q.r0, q.c0) : "";
    },
    head = b.cols.map((c, i) => [...H.over.map((o) => o.get(c)), H.own.get(c) || joined(c)].filter(Boolean).join(" / ") || `Column ${i + 1}`),
    rows = b.rows.map((q) => b.cols.map((c) => at(g, q.r, c)));
  return {
    from: g.from,
    head: parted ? ["Part", ...head] : head,
    rows: parted ? rows.map((r, i) => [b.rows[i]!.under || b.titles.at(-1) || "First part", ...r]) : rows,
    ...(b.titles.length ? { caption: b.titles.at(-1)!.slice(0, 120) } : {}),
    ...(g.comma ? { comma: true } : {}),
  };
}
/** The notes of several tables as one: a "Mean" row in each of five is five of them. */
function tallied(notes: string[]): string[] {
  const n = new Map<string, number>(),
    out = notes.filter((s) => {
      const m = /^(?:The|(\d+)) ("[^"]+") rows? (?:is|are) left out\.$/.exec(s);
      if (m) n.set(m[2]!, (n.get(m[2]!) ?? 0) + Number(m[1] ?? 1));
      return !m;
    });
  return [...[...n].map(([name, k]) => (k === 1 ? `The ${name} row is left out.` : `${k} ${name} rows are left out.`)), ...new Set(out)];
}
type Laid = {
  tables: Table[];
  /** Each table of a sheet by itself, by the place the joined ones know it by. */ alone: string[];
  /** Tables the reader made of more than one of them: a kit list and the results under it. */ mixed: Set<string>;
};
const LAIDOUT = new WeakMap<Material, Laid>();
/** Where a sheet holds several tables, each one read alone, and those with the same headings read as one, told apart by their titles or sheets. */
export function several(m: Material): Laid {
  const had = LAIDOUT.get(m);
  if (had) return had;
  const out: Laid = { tables: [], alone: [], mixed: new Set() },
    all: { t: Table; title: string; part: string; file: string; own: boolean }[] = [];
  LAIDOUT.set(m, out);
  let k = 0;
  for (const g of (m.grids ?? [])
    .filter((q) => !q.inText && q.from.kind !== "notebook" && q.from.kind !== "pdf-figure" && q.from.kind !== "picture")
    .slice(0, 40)) {
    const blocks = blocksOf(g),
      of = m.tables.filter((t) => !t.made && t.from.file === g.from.file && t.from.part === g.from.part),
      alone = blocks.length < 2 && !(blocks[0] && new Set(blocks[0].rows.map((q) => q.under)).size > 1),
      here: Table[] = [];
    if (alone) {
      const b = blocks[0],
        t = of.length === 1 ? of[0] : undefined;
      if (b && t) all.push({ t, title: b.titles.at(-1) ?? "", part: g.from.part ?? "", file: g.from.file, own: true });
      continue;
    }
    // The reader has already put them together, with a column that says which one each row came from.
    if (
      blocks.length > 1 &&
      of.some((t) =>
        t.cols.some(
          (c) =>
            c.levels &&
            blocks.filter((b) => [b.titles.at(-1), ...b.rows.map((q) => q.under)].some((x) => x && c.levels!.some((l) => lower(l) === lower(x))))
              .length >= Math.max(2, blocks.length * 0.8),
        ),
      )
    )
      continue;
    for (const b of blocks.slice(0, 24)) {
      // Months across the top: its rows are no readings, and the turned table has them.
      if ((turnedOf(b, "")?.w ?? 0) === 1) continue;
      const raw = rawOf(b),
        t = toTable(raw, `block ${++k}`, m.sentences);
      if (!t) continue;
      here.push(t);
      const same = of.find(
        (q) =>
          q.n === t.n &&
          q.cols
            .filter((c) => !c.made)
            .map((c) => c.name.toLowerCase())
            .join("|") === t.cols.map((c) => c.name.toLowerCase()).join("|"),
      );
      if (!same) finished(t, m.sentences);
      all.push({ t: same ?? t, title: b.titles.at(-1) ?? "", part: g.from.part ?? "", file: g.from.file, own: !!same });
    }
    const most = Math.max(0, ...here.map((t) => t.n));
    if (here.length) for (const t of of) if (t.n > most && !here.some((q) => q.n * q.cols.length >= t.n * t.cols.length)) out.mixed.add(t.id);
  }
  out.tables.push(...all.filter((q) => !q.own).map((q) => q.t));
  // The same headings over each: one table, with a column for what tells them apart.
  const use = all.filter((q) => q.t.n >= 3).slice(0, 48);
  out.alone = use.map((q) => q.t.id);
  if (use.some((q) => !q.own) || use.some((q) => q.title))
    for (const s of stacked(use.map((q, i) => ({ ...q.t, id: String(i), from: { ...q.t.from, part: `#${i}` } })))) {
      const of = s.id.split("+").map((i) => use[Number(i)]!),
        mark = s.cols.find((c) => c.made?.startsWith("which "))!,
        tells = (
          [
            ["Group", "title"],
            ["Sheet", "part"],
            ["File", "file"],
          ] as const
        ).filter(([, f]) => of.every((q) => q[f]) && new Set(of.map((q) => q[f])).size > 1);
      if (
        !tells.length ||
        new Set(of.map((q) => tells.map(([, f]) => q[f]).join("|"))).size < of.length ||
        (!tells.some(([, f]) => f === "title") && of.every((q) => q.own))
      )
        continue;
      const names = new Set(s.cols.filter((c) => c !== mark).map((c) => c.name.toLowerCase())),
        from = of[0]!.t.from,
        list = (v: string[]) => {
          const w = [...new Set(v.filter(Boolean))];
          return w.length > 1 && w.length < 5 ? `${w.slice(0, -1).join(", ")} and ${w.at(-1)}` : w[0];
        },
        part = list(of.map((q) => q.part));
      const more = tells.map(([name, f]) => {
        let free = name as string;
        for (let i = 2; names.has(free.toLowerCase()); i++) free = `${name} ${i}`;
        names.add(free.toLowerCase());
        const levels = [...new Set(of.map((q) => q[f]))];
        return group(
          free,
          levels,
          Array.from(mark.lv!, (i) => levels.indexOf(of[i]![f])),
          { made: `which table each row came from` },
        );
      });
      out.tables.push(
        finished(
          {
            ...s,
            id: `blocks ${of.map((_, i) => s.id.split("+")[i]).join("+")}`,
            from: { ...from, file: list(of.map((q) => q.file))!, ...(part ? { part } : {}) },
            cols: [...s.cols.filter((c) => c !== mark), ...more],
            notes: tallied(of.flatMap((q) => q.t.notes)),
          },
          m.sentences,
        ),
      );
    }
  return out;
}
