import { asides, Names, speaksOf, wordsOf } from "./alike";
import type { F } from "./facts";
import { keyIn } from "./key";
import { measured, unitIn } from "./measure";
import { figures, headingUnit, normaliseUnit, squash } from "./num";
import type { Place } from "./plan";
import { spelled } from "./letters";
import type { Grid } from "./read";
import { Sheet, type Spot } from "./stands";
import { sentences, type Sentence } from "./text";
import { whenOf } from "./when";
import { cellNumbers, clocked, written, type Clock, type Written } from "./written";

/**
 * Where each copied number stands in the person's own material. A number is looked for in every table that was
 * sent, in every sentence and among the numbers code worked out, and each place it is found in is judged by the
 * names round it. Its names are the row's and the one across, in either direction, so a table may be turned
 * round, and a table that knows neither can still say which line the other numbers stand on.
 */
export type Asked = {
  rows: { name: string; values: (Written | null)[] }[];
  across: string[];
  measure: string;
  shares?: boolean;
  /** The names across are measures of their own, each with its unit. */ mixed?: boolean;
  /** The numbers are times such as 7:42. */ clock?: Clock;
};
/** How far the names round a number are the two names it was copied under, each from -1 to 1. Below nothing means another's. */
type Fit = { row: number; across: number; all: number };
export type Hit = {
  fit: Fit;
  w: Written;
  place: Place;
  spot?: Spot;
  /** Another number stands where these names point. */
  not?: Spot;
  /** The source gives more places than were copied, or writes a share as a fraction. */
  loose?: boolean;
};
export type Trace = {
  /** Placed: found under its own names. Line: found where the rest of its row or column stands. Unsure: found, and nothing says whose it is. */
  is: "placed" | "line" | "unsure" | "swap" | "nowhere";
  hit?: Hit;
  /** For a swap: the names it stands under, and the number that stands where it was put. */
  under?: string;
  there?: Written;
  /** The cell that number stands in, when its table leaves no doubt that this is its place. */
  own?: Spot;
};

const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
/** The same number, whichever way its sign is written. */
export const equal = (a: Written, b: Written): boolean =>
  near(Math.abs(a.v), Math.abs(b.v)) ||
  (a.bare !== undefined && near(a.bare, b.v)) ||
  (b.bare !== undefined && near(b.bare, a.v)) ||
  (a.bare !== undefined && b.bare !== undefined && near(a.bare, b.bare));
/** Two numbers of one kind: takings and takings, not takings and a count of days. */
const comparable = (a: Written, b: Written): boolean => (a.unit ?? "") === (b.unit ?? "") && Math.abs(a.dp - b.dp) < 2;
/** What sort of thing a unit measures. Money is never a time, and a share is never either. */
const FAMILY: [string, RegExp][] = [
  ["money", /^(?:[£$€](?:m|k|bn)?|p|pence)$/],
  ["share", /^%$/],
  ["time", /^(?:µs|ms|s|secs?|min|mins|h|hr|hrs|hours?|minutes?|seconds?|days?|weeks?|months?|years?)$/],
  ["heat", /^°\s?[CF]$/],
  ["length", /^(?:µm|mm|cm|m|km|miles?|ft)$/],
  ["mass", /^(?:mg|g|kg)$/],
  ["force", /^(?:N|kN)$/],
  ["stress", /^(?:Pa|kPa|MPa|GPa|N\/mm2|N\/mm²)$/],
  ["sound", /^dB/],
  ["volume", /^(?:ml|l|cl)$/],
];
const family = (u?: string): string | null => {
  if (!u) return null;
  const n = normaliseUnit(u);
  return FAMILY.find(([, re]) => re.test(n))?.[0] ?? null;
};
/** A longer number that rounds to the copied one, or the fraction a percentage was made from. */
function looseEqual(a: Written, b: Written): boolean {
  const v = Math.abs(a.v),
    w = Math.abs(b.v),
    half = 0.5 * 10 ** -a.dp;
  if (b.dp > a.dp && figures(a.text) >= 2 && Math.abs(v - w) <= half * (1 + 1e-6)) return true;
  return (
    a.unit === "%" &&
    b.unit !== "%" &&
    w <= 1 &&
    b.dp >= 2 &&
    Math.abs(v - w * 100) <= Math.max(half, 0.5 * 10 ** (2 - b.dp)) * (1 + 1e-6) &&
    b.dp + 1 >= a.dp + 2
  );
}
/** "24 minutes" is in min. */
const inUnit = (u: string | undefined, to: string): boolean => !!u && (normaliseUnit(u) === normaliseUnit(to) || unitIn(u)?.unit === to);
/** The words that lead up to a name in a sentence, and aren't part of it. */
const LED =
  /^(?:(?:and|or|but|then|once|one|two|with|using|used|the|a|an|to|by|for|in|on|we|i|it|they|compared|against|versus|vs|called|is|was|were|are|had|got|tested|tried|made|gave|took|both|either|between|from|of|as|at|my|our|other|group|half|while|where|which|that|this|these|those|each|every|all|have|has)\s+)+/i;
/** What the codes mean, from every key in the write-up, in a heading, in a title or in a small table of its own. */
export function meanings(grids: Grid[], text: string): Map<string, string[]> {
  const out = new Map<string, string[]>(),
    put = (a: string, b: string) => {
      const k = squash(a).toLowerCase(),
        v = squash(b);
      if (k && v && k !== v.toLowerCase() && k.length <= 24 && v.length <= 60) out.set(k, [...new Set([...(out.get(k) ?? []), v])].slice(0, 6));
    };
  const read = (s: string) => {
    const k = keyIn(s);
    if (k) for (const [a, b] of k.to) put(a, b);
    for (const m of s.matchAll(
      /([A-Za-z][\w ]{0,18}?\d{0,3})\s*=\s*((?:[^=,;()\n]|\([^()\n]*\)){2,40}?)(?=\s*(?:[,;)\]]|\((?![^()\n]*\))|$|\s\w+\s*=))/g,
    )) {
      put(m[1]!.replace(/^.*\b(?:and|where|key:?)\s+/i, ""), m[2]!);
    }
  };
  for (const s of text.split(/\n|(?<=[.;])\s/)) if (/=|\b(?:is|means|for|was)\b|\(\s*\d/.test(s) && s.length < 400) read(s);
  // "Once with standard augmentation (model A) and once with brightness changed (model B)".
  for (const s of text.split(/\n|(?<=[.;])\s/))
    if (/\([^()]{0,14}[A-Z\d]\)/.test(s))
      for (const m of s.matchAll(/([^(),;:]{3,120}?)\s*\(((?:[A-Za-z]+ )?(?:[A-Z]{1,3}\d{0,2}|(?<= )\d{1,2}))\)/g)) {
        const words = squash(m[1]!).split(" ").slice(-9).join(" ").replace(LED, "").trim(),
          code = squash(m[2]!);
        if (words.length < 3 || !/[a-z]{3}/i.test(words)) continue;
        put(code, words);
        if (/ [A-Z]$/.test(code)) put(code.slice(-1), words);
      }
  // "Room 14 (French)": what a number or a letter is the name of.
  const named = (s: string) => {
    for (const m of s.matchAll(/(?:^|[^A-Za-z])([A-Z][a-z]{2,}\s(?:[A-Z]|\d{1,3}[a-z]?))\s*\(([A-Za-z][A-Za-z' -]{2,30})\)/g)) put(m[1]!, m[2]!);
  };
  named(text);
  for (const g of grids) {
    if (g.caption) named(g.caption);
    for (const r of g.cells) for (const c of r) if (c.length < 60) named(c);
  }
  for (const g of grids) {
    if (g.caption) read(g.caption);
    for (const r of g.cells) for (const c of r) if (c.includes("=") || /\(\s*\d+\s+[a-z]/i.test(c)) read(c);
    // A sheet that only says what the codes are: "S1  Cliff end".
    const rows = g.cells.filter((r) => r.filter((c) => c.trim()).length > 1);
    if (rows.length < 2 || rows.length > 40) continue;
    const C = Math.max(...rows.map((r) => r.length));
    for (let c = 0; c + 1 < C && c < 2; c++) {
      const a = rows.map((r) => squash(r[c] ?? "")),
        b = rows.map((r) => squash(r[c + 1] ?? "")),
        codes = a.filter((x) => /^[A-Za-z]{0,3}[ -]?\d{0,3}[A-Za-z]?$/.test(x) && x),
        names = b.filter((x) => /[A-Za-z]{3}/.test(x));
      if (codes.length >= rows.length - 1 && names.length >= rows.length - 1 && new Set(a).size === a.length && new Set(b).size >= b.length * 0.8)
        a.forEach((x, i) => {
          if (x && b[i]) put(x, b[i]!);
        });
    }
  }
  return out;
}

type Told = { s: Sentence; w: Written[]; /** The three sentences before it, nearest first, then the heading: whose it may be. */ round: string[] };
/** A line that holds one cell of a table typed down the page, and the lines above it. */
type Lone = { w: Written; text: string; above: string[] };
/** The label sets a name may be read from: beside, over, the block's and titles', and each of the first two with those. */
const KINDS = 5;
export class Tracer {
  readonly sheets: Sheet[];
  private readonly told: Told[];
  private readonly lone: Lone[] = [];
  private readonly rowNames: string[];
  private readonly byRow: Names[];
  private readonly byAcross: Names[];
  private readonly byMeasure: Names[];
  private readonly loneRow: Names;
  private readonly loneAcross: Names;
  /** Every share is out of the same whole: 8 of 41 and 33 of 41. */
  private readonly oneWhole: boolean;
  /** And the parts add up to it. */ private readonly addsUp: boolean;
  private readonly rowDim: boolean;
  private readonly acrossDim: boolean;
  private readonly dims: number;
  /** Two names across that are two times: 1 with the earlier first, -1 with the later first, 0 when they don't say. */
  private readonly inTime: number;
  /** What sort of unit the measure has, when it has one, and the unit itself. */
  private readonly sort: string | null;
  private readonly unit?: string;
  /** Which way a thing's own numbers run in each table: along a row, or down a column. What stands at the side of a row is then no name across. */
  private readonly runs: ("r" | "c" | null)[];
  /** What a name says in brackets, and the codes a key gives it: "Room 14" for the French room. */
  private readonly also2 = new Map<string, string[]>();
  /** What a key in the material says a code stands for. */
  meaning(code: string): string | undefined {
    return this.keys.get(code)?.[0];
  }
  private readonly keys: Map<string, string[]>;
  constructor(
    readonly q: Asked,
    grids: Grid[],
    text: string,
    private readonly facts: F[],
    also = meanings(grids, text),
  ) {
    this.keys = also;
    // "0 = no tutor, 1 = had a tutor": a column of noughts and ones is then a column of names.
    const digits = [...also].filter(([k]) => /^\d{1,3}$/.test(k)),
      coded = (l: string[]) => {
        if (l.length < 2 || digits.length < 2) return [l];
        const c = digits.filter(([, to]) => new Names(l, to).of(to).some((f) => f >= 0.5)).map(([k]) => k);
        return c.length > 1 ? [l, c] : [l];
      };
    this.rowNames = q.rows.map((r) => r.name);
    const lists = [...coded(this.rowNames), ...coded(q.across)];
    this.sheets = grids.map((g, i) => new Sheet(spelled(g), i, lists, q.clock));
    // "p75" is 0.75 in a notebook's own print.
    if ([...this.rowNames, ...q.across].filter((n) => PARTS.test(n)).length > 1) {
      also = new Map(also);
      const of = (p: number): string[] =>
        p === 50
          ? ["p50", "50th percentile", "median", "half"]
          : [
              `p${p}`,
              `${p}th percentile`,
              ...(p > 50 ? [`slowest ${Math.round((100 - p) * 10) / 10}%`, `top ${Math.round((100 - p) * 10) / 10}%`] : []),
            ];
      for (const g of grids)
        for (const r of g.cells)
          for (const c of r) {
            const s = squash(c).toLowerCase(),
              p = /^0?\.\d{1,3}$/.test(s)
                ? Math.round(Number(s) * 1000) / 10
                : s === "median"
                  ? 50
                  : Number(
                      /^p\s?(\d{1,2}(?:\.\d)?)\b/.exec(s)?.[1] ?? /^(\d{1,2}(?:\.\d)?)(?:st|nd|rd|th) (?:percentile|centile)/.exec(s)?.[1] ?? NaN,
                    );
            if (p > 0) also.set(s, [...new Set([...(also.get(s) ?? []), ...of(p)])]);
          }
    }
    // The rows of a table are read as a table.
    this.told = sentences(text)
      .filter((s) => !/\S\s*\|\s*\S.*\|/.test(s.text) && !flat(s.text))
      .map((s, i, all) => ({
        s,
        w: numbersIn(s.text, q.clock),
        round: [...[1, 2, 3].flatMap((k) => (all[i - k] && all[i - k]!.under === s.under ? [all[i - k]!.text] : [])), s.under],
      }));
    const lines = text.split(/\r?\n/).map(squash).filter(Boolean),
      held = grids.filter((g) => g.inText).map((g) => new Set(g.cells.flatMap((r) => r.map((c) => squash(c).toLowerCase()))));
    // The reader made a table of these lines already, and its headings say more.
    const read = (l: string, i: number) =>
      held.some((h) => h.has(l.toLowerCase()) && [1, 2, 3].filter((k) => lines[i - k] && h.has(lines[i - k]!.toLowerCase())).length >= 2);
    lines.forEach((l, i) => {
      if (l.length > 24) return;
      const w = cellNumbers(l, false, q.clock);
      if (w.length && !read(l, i))
        this.lone.push({
          w: w[0]!,
          text: l,
          above: lines
            .slice(Math.max(0, i - 14), i)
            .reverse()
            .filter((x) => x.length < 60),
        });
    });
    // "n" at the head of a column of wholes.
    if (q.shares && q.across[1]) {
      also = new Map(also);
      for (const k of ["n", "total", "out of", "all", "base", "sample"]) also.set(k, [...(also.get(k) ?? []), q.across[1]]);
    }
    const wholes = q.shares ? q.rows.map((r) => r.values[1]) : [];
    this.oneWhole = wholes.length > 1 && wholes.every((w) => !!w && !!wholes[0] && near(w.v, wholes[0].v));
    this.addsUp =
      this.oneWhole &&
      near(
        q.rows.reduce((a, r) => a + (r.values[0]?.v ?? NaN), 0),
        wholes[0]!.v,
      );
    const m = measured(q.measure);
    this.unit = q.shares || q.mixed ? undefined : m.unit;
    this.sort = q.shares || q.mixed ? null : family(m.unit ?? m.tail?.split(" ")[0]);
    this.rowDim = q.rows.length > 1;
    this.acrossDim = q.across.length > 1;
    this.dims = (this.rowDim ? 1 : 0) + (this.acrossDim ? 1 : 0) || 1;
    this.inTime = q.across.length === 2 ? inOrder(q.across) : 0;
    const above = [...new Set(this.lone.flatMap((l) => l.above))];
    this.loneRow = new Names(this.rowNames, above, also);
    this.loneAcross = new Names(q.across, above, also);
    this.runs = this.sheets.map((s) => this.runOf(s));
    for (const names of [this.rowNames, q.across]) {
      if (names.length < 2) continue;
      asides(names).forEach((x, i) => {
        if (x) this.also2.set(names[i]!, [x]);
      });
      for (const [k, to] of also) {
        if (!/\d|\s[a-z]$/.test(k) || k.length < 3) continue;
        const f = to.map((t) => new Names(names, [t]).of([t])),
          top = f.map((l) => Math.max(...l)),
          y = top.indexOf(Math.max(...top)),
          i = f[y]!.indexOf(top[y]!);
        if (top[y]! >= 0.8 && f[y]!.filter((v) => v > top[y]! - 0.2).length === 1 && !names.some((n) => squash(n).toLowerCase() === k))
          this.also2.set(names[i]!, [...(this.also2.get(names[i]!) ?? []), k]);
      }
    }
    const labels = (s: Sheet) => [
      ...new Set([...s.spots.flatMap((p) => [...p.side, ...p.heads, ...p.titles, ...(p.block ? [p.block] : [])]), ...s.place]),
    ];
    this.byRow = this.sheets.map((s) => new Names(this.rowNames, labels(s), also));
    this.byAcross = this.sheets.map((s) => new Names(q.across, labels(s), also));
    this.byMeasure = this.sheets.map((s) => new Names([q.measure], labels(s)));
  }

  /** A label that is a name of the other kind and nothing more: "bright" is the row called Bright light, and says nothing of the column called Brightness added. */
  private readonly other = new Map<Names, Map<string, boolean>>();
  private theirs(n: Names, g: number, l: string): boolean {
    const m =
      !this.rowDim || !this.acrossDim ? undefined : n === this.byRow[g] ? this.byAcross[g] : n === this.byAcross[g] ? this.byRow[g] : undefined;
    if (!m) return false;
    const kept = this.other.get(n) ?? new Map<string, boolean>(),
      had = kept.get(l);
    if (had !== undefined) return had;
    this.other.set(n, kept);
    const a = Math.max(...n.of([l])),
      v = a > 0 && a < 1 && Math.max(...m.of([l])) > a + 0.02 && m.whole(l);
    kept.set(l, v);
    return v;
  }
  private labels(n: Names, p: Spot, k: number): string[] {
    const own = (l: string[]) => (l.some((x) => this.theirs(n, p.g, x)) ? l.filter((x) => !this.theirs(n, p.g, x)) : l);
    // Every number of one thing stands on this row, so what is at the side of it tells the names across nothing. The same turned round.
    const run = this.runs[p.g],
      across = n === this.byAcross[p.g] && this.rowDim,
      blind = across && (run === "r" ? [0, 3] : run === "c" ? [1, 4] : []).includes(k);
    if (blind) return [];
    if (k === 0) return own(p.side);
    if (k === 1) return own(p.heads);
    const over = own([...(p.block ? [p.block] : []), ...p.titles]);
    if (k === 2 || !over.length) return over;
    // The name of a block helps only when it says something of the names.
    return n.of(over).some((x) => x > 0.05) ? [...own(k === 3 ? p.side : p.heads), ...over] : [];
  }
  /** The best each name does anywhere in a table, for each kind of label: a name lays claim only to the line that is most its own. */
  private readonly tops = new Map<Names, number[][]>();
  private best(n: Names, g: number): number[][] {
    const had = this.tops.get(n);
    if (had) return had;
    const out = Array.from({ length: KINDS }, () => n.names.map(() => 0)),
      seen = new Set<string>();
    for (const p of this.sheets[g]!.spots)
      for (let k = 0; k < KINDS; k++) {
        const l = this.labels(n, p, k);
        if (!l.length) continue;
        const key = `${k}|${l.join("\u0001")}`;
        if (seen.has(key)) continue;
        seen.add(key);
        n.of(l).forEach((f, i) => {
          if (f > out[k]![i]!) out[k]![i] = f;
        });
      }
    this.tops.set(n, out);
    return out;
  }
  /** How far a spot's labels are each name's: below nothing when they are more another's, and it has none better. */
  private readonly owned = new Map<Names, Map<Spot, number[]>>();
  private whose(n: Names, p: Spot): number[] {
    const kept = this.owned.get(n) ?? new Map<Spot, number[]>(),
      had = kept.get(p);
    if (had) return had;
    this.owned.set(n, kept);
    const most = this.best(n, p.g),
      best = n.names.map(() => 0),
      clear = n.names.map(() => -1);
    let any = false;
    const look = (labels: string[], k: number) => {
      if (!labels.length) return;
      const f = n.of(labels).map((x, q) => (k < 0 || x >= most[k]![q]! - 0.05 ? x : 0)),
        all = n.of(labels);
      for (let i = 0; i < best.length; i++) {
        const mine = all[i]!;
        let top = mine,
          rest = 0,
          second = -1;
        for (let q = 0; q < f.length; q++)
          if (q !== i) {
            if (f[q]! > rest) {
              second = rest;
              rest = f[q]!;
            } else if (f[q]! > second) second = f[q]!;
          }
        top = Math.max(mine, rest);
        if (top < 0.35) continue;
        any = true;
        const next = mine >= rest ? rest : Math.max(mine, second),
          d = (top - next) * top;
        if (d > clear[i]! + 1e-6) {
          clear[i] = d;
          best[i] = mine >= top - 0.05 ? mine : mine - rest;
        }
      }
    };
    for (let k = 0; k < KINDS; k++) look(this.labels(n, p, k), k);
    /* The sheet's own name is a row's when the sheet holds no other rows by name. */ if (
      !any &&
      n.names.filter((_, i) => most.some((k) => k[i]! >= 0.6)).length < 2
    )
      look(this.sheets[p.g]!.place, -1);
    kept.set(p, best);
    return best;
  }
  private runOf(s: Sheet): "r" | "c" | null {
    let along = 0,
      down = 0,
      all = 0;
    for (const r of this.q.rows) {
      const v = r.values.filter((x, j): x is Written => !!x && !r.values.slice(0, j).some((y) => !!y && equal(x, y)));
      if (v.length < 2) continue;
      all++;
      const lines = (at: "r" | "c") => {
        const by = new Map<number, Set<number>>();
        for (const p of s.spots)
          v.forEach((x, k) => {
            if (p.w.some((w) => equal(x, w))) by.set(p[at], (by.get(p[at]) ?? new Set()).add(k));
          });
        return [...by.values()].some((l) => l.size === v.length);
      };
      if (lines("r")) along++;
      if (lines("c")) down++;
    }
    const need = Math.max(2, all * 0.6);
    return along >= need && down < along / 2 ? "r" : down >= need && along < down / 2 ? "c" : null;
  }
  fit(p: Spot, i: number, j: number): Fit {
    const row = this.rowDim || !this.acrossDim ? this.whose(this.byRow[p.g]!, p)[i]! : 0,
      across = this.acrossDim ? this.whose(this.byAcross[p.g]!, p)[j]! : 0;
    return { row, across, all: (row + across) / this.dims };
  }
  /** One of several readings under the same names: ten rows called "before". */
  repeats(p: Spot, i: number, j: number): boolean {
    if (p.sum) return false;
    const round = (q: Spot) => [...q.side, ...(q.block ? [q.block] : []), ...q.titles],
      mine = round(p).filter((l) => this.speaks(p.g, l, i, j) >= 0.5);
    if (!mine.length) return false;
    return (
      this.sheets[p.g]!.col(p).filter((q) => {
        if (q.r === p.r) return false;
        const o = round(q);
        return mine.every((l) => o.includes(l));
      }).length > 1
    );
  }
  /** How far the words at one side of a number are a row's name. */
  named(g: number, labels: string[], i: number): number {
    return this.byRow[g]!.of(labels)[i] ?? 0;
  }
  /** The same for a name across. */
  across(g: number, labels: string[], j: number): number {
    return this.acrossDim ? (this.byAcross[g]!.of(labels)[j] ?? 0) : 0;
  }
  /** How far one label of a table is a row's name, or a name across. */
  speaks(g: number, label: string, i: number, j: number): number {
    return Math.max(this.byRow[g]!.of([label])[i] ?? 0, this.acrossDim ? (this.byAcross[g]!.of([label])[j] ?? 0) : 0);
  }
  /** How far the headings over it are the measure's. It breaks ties and settles nothing. */
  about(p: Spot): number {
    const n = this.byMeasure[p.g]!;
    return Math.max(n.of(p.heads)[0]!, p.side.length ? n.of(p.side.slice(0, 1))[0]! * 0.8 : 0, p.titles.length ? n.of(p.titles)[0]! * 0.6 : 0);
  }
  private placeOf(p: Spot): Place {
    const g = this.sheets[p.g]!.g;
    return { file: g.from.file, ...(g.from.part ? { part: g.from.part } : {}), row: g.at[p.r]!, col: p.c + 1 };
  }

  /** A number in a unit of another sort than the measure's: 94% isn't a time. */
  private foreign(w: Written, p?: Spot): boolean {
    if (!this.sort) return false;
    const f = family(w.unit) ?? (p?.heads[0] && !/\d/.test(p.heads[0]) ? family(/[([]([^()[\]]{1,8})[)\]]\s*$/.exec(p.heads[0])?.[1]) : null);
    return !!f && f !== this.sort;
  }
  /** Every place in the tables that holds the number. */
  inTables(v: Written, i: number, j: number, loose = false): Hit[] {
    const out: Hit[] = [];
    for (const s of this.sheets)
      for (const p of s.spots) {
        const w = p.w.find((q) => (loose ? looseEqual(v, q) : equal(v, q)));
        if (!w || this.foreign(w, p)) continue;
        const fit = this.fit(p, i, j);
        let not: Spot | undefined,
          top = fit.all + 0.25;
        for (const l of [s.row(p), s.col(p)])
          for (const q of l) {
            if (q === p || q.index || !comparable(q.w[0]!, w)) continue;
            const f = this.fit(q, i, j).all;
            if (f > top && !q.w.some((x) => equal(v, x))) {
              top = f;
              not = q;
            }
          }
        out.push({ fit, w, spot: p, place: this.placeOf(p), ...(not ? { not } : {}), ...(loose ? { loose } : {}) });
      }
    return out;
  }

  /** How much of each name a stretch of words speaks of, and which it names, in the order it names them. */
  private readonly heard = new Map<string, { much: number[]; there: { x: number; at: number }[] }>();
  private hears(text: string, names: string[]): { much: number[]; there: { x: number; at: number }[] } {
    const key = `${names === this.rowNames ? "r" : "a"}${text}`,
      had = this.heard.get(key);
    if (had) return had;
    const much = names.map((n, x) => {
        const rest = names.filter((_, y) => y !== x),
          other =
            this.also2.get(n)?.map((o) =>
              o.length > 2 && /\d$|\s[a-z]$/.test(o)
                ? new RegExp(`(?<![\\w.])${o.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w]|\\.\\d)`, "i").test(text)
                  ? 0.95
                  : 0
                : speaksOf(
                    text,
                    o,
                    rest.flatMap((r) => this.also2.get(r) ?? []),
                  ) * 0.95,
            ) ?? [];
        return Math.max(speaksOf(text, n, rest), ...other);
      }),
      rest = (x: number) => Math.max(0, ...much.filter((_, y) => y !== x));
    const there = names
        .flatMap((n, x) =>
          much[x]! >= (names.length === 1 ? 0.5 : 0.6) || (much[x]! >= 0.35 && much[x]! >= rest(x) + 0.3)
            ? [{ x, at: Math.min(...[n, ...(this.also2.get(n) ?? [])].map((o) => whereSaid(text, o, names))) }]
            : [],
        )
        .sort((a, b) => a.at - b.at),
      out = { much, there };
    this.heard.set(key, out);
    return out;
  }
  /** Whose number it is in a sentence: 1 its own, below nothing for another's, and in between when the sentence doesn't say. */
  private said(t: Told, k: number, names: string[], i: number): number {
    const low = t.s.text,
      w = t.w[k]!,
      { there } = this.hears(low, names);
    // The sentence names nobody: it is about whoever was named last.
    if (!there.length) {
      for (const r of t.round) {
        const m = this.hears(r, names).much,
          top = Math.max(...m);
        if (top < 0.7) continue;
        return m[i]! < top - 0.05 ? -0.4 : m.filter((x) => x >= top - 0.05).length === 1 ? 0.5 : 0.2;
      }
      return 0;
    }
    if (there.length === 1) return there[0]!.x === i ? 0.8 : -0.4;
    // As many names as numbers of its kind: the first number is the first name's, and so on. An aside in brackets isn't one of them.
    const role = (q: number) => (this.q.shares ? partOf(low, t.w, q) : null),
      mine = role(k),
      inside = (q: Written) => (low.slice(0, q.at).match(/\(/g) ?? []).length > (low.slice(0, q.at).match(/\)/g) ?? []).length;
    // Both ends of a change, "from 60% to 69%", are one name's.
    const ends = names === this.rowNames && this.acrossDim && !this.q.shares,
      first = ends && fromTo(low, t.w, k) === 2 ? t.w[k - 1]! : w;
    const like = t.w.filter(
      (q, y) =>
        (mine ? role(y) === mine : sameKind(q, w)) &&
        (inside(w) || !inside(q)) &&
        !(ends && fromTo(low, t.w, y) === 2) &&
        !names.some((n) => wordsOf(n).some((z) => z.n === q.v && !z.small)),
    );
    if (like.length === there.length && new Set(there.map((q) => q.at)).size === there.length) return there[like.indexOf(first)]?.x === i ? 1 : -1;
    // "The oak and the ash both had 14, the willow 5": names joined by "and" share one number.
    const heap: { x: number; at: number }[][] = [];
    for (const q of there) {
      const last = heap.at(-1)?.at(-1);
      if (last && joined(low.slice(last.at, q.at), names[last.x]!) && !t.w.some((z) => z.at >= last.at && z.at < q.at)) heap.at(-1)!.push(q);
      else heap.push([q]);
    }
    if (heap.length < there.length && like.length === heap.length) return heap[like.indexOf(first)]?.some((q) => q.x === i) ? 1 : -1;
    // The nearest name in its own part of the sentence.
    const cut = (a: number, b: number) =>
        /[;,.]|\b(?:and|but|while|against|compared|versus|than|whereas)\b/.test(low.slice(Math.min(a, b), Math.max(a, b))),
      close = there.filter((q) => !cut(q.at, w.at));
    if (close.length === 1) return close[0]!.x === i ? 0.9 : -0.6;
    return there.some((q) => q.x === i) ? 0.45 : -0.2;
  }
  private inSentence(t: Told, k: number, i: number, j: number, v: Written): Fit {
    const A = this.q.across,
      own = this.q.rows[i]!.values,
      mate = this.q.shares ? own[1 - j] : null,
      text = t.s.text;
    let across = 0;
    const row = this.rowDim
      ? this.q.shares && j === 1 && this.oneWhole
        ? 0.8
        : this.said(t, k, this.rowNames, i)
      : this.acrossDim
        ? 0
        : this.said(t, k, this.rowNames, i);
    if (this.acrossDim) {
      const part = this.q.shares ? partOf(text, t.w, k) : null,
        move = !this.q.shares && A.length === 2 ? fromTo(text, t.w, k) : null,
        named = this.hears(text, A).much.some((x) => x >= 0.7);
      // "8 of 18" is a part and its whole, and only with its own partner.
      if (part) {
        const other = t.w[part === 1 ? k + 1 : k - 1];
        across = (part === 1) !== (j === 0) ? -1 : mate && other && !equal(mate, other) ? -0.6 : 1;
      } else if (this.q.shares && mate && !near(mate.v, v.v) && t.w.some((x) => equal(x, mate)))
        across = Math.abs(v.v) < Math.abs(mate.v) === (j === 0) ? 1 : -1;
      else if (move && !named)
        across = this.inTime ? ((move === 1) === (j === (this.inTime > 0 ? 0 : 1)) ? 0.8 : -1) : (move === 1) === (j === 0) ? 0.3 : -0.2;
      else across = this.said(t, k, A, j);
    }
    return { row, across, all: (row + across) / this.dims };
  }
  /** A small whole number turns up in any write-up: "at least 7 hours a night". */
  private chance(v: Written): boolean {
    return !v.unit && v.dp === 0 && Math.abs(v.v) < 20;
  }
  /** The number must be written there at least as finely as it was copied: "three" isn't 3.0. */
  private readonly inIt = (v: Written, w: Written, t: Told) => equal(v, w) && w.dp >= v.dp && !NOT_A_NUMBER.test(t.s.text.slice(0, w.at));
  inWords(v: Written, i: number, j: number): Hit[] {
    // "Gaps of 2, 4 and 8 mm" names the 2 mm row and gives it no number.
    const out: Hit[] = [],
      named = [this.q.rows[i]!.name, ...(this.acrossDim ? [this.q.across[j]!] : [])]
        .flatMap((n) => wordsOf(n))
        .flatMap((x) => (x.n !== undefined && !x.code ? [x.n] : [])),
      itself = named.some((n) => near(n, Math.abs(v.v)));
    for (const t of this.told)
      t.w.forEach((w, k) => {
        if (
          this.inIt(v, w, t) &&
          !this.foreign(w) &&
          !(/* "Two of 18 (11 per cent)" */ (this.q.shares && !v.unit && inUnit(w.unit, "%"))) &&
          !(itself && t.w.filter((q) => equal(q, w)).length < 2)
        )
          out.push({
            fit: this.inSentence(t, k, i, j, v),
            w,
            place: { file: "", quote: t.s.text.length > 160 ? `${t.s.text.slice(0, 159)}…` : t.s.text },
          });
      });
    // A table typed one cell to a line, that the reader made no table of.
    for (const l of this.lone) {
      if (!equal(v, l.w) || this.foreign(l.w)) continue;
      const one = (n: Names, k: number) => {
        for (const a of l.above) {
          const m = n.of([a]),
            top = Math.max(...m);
          if (top >= 0.75) return m[k]! >= top - 0.05 ? 0.7 : -0.5;
        }
        return 0;
      };
      const row = this.rowDim ? one(this.loneRow, i) : 0,
        across = this.acrossDim ? one(this.loneAcross, j) : 0;
      out.push({ fit: { row, across, all: (row + across) / this.dims }, w: l.w, place: { file: "", quote: l.text } });
    }
    return out;
  }
  inFacts(v: Written, i: number, j: number): Hit[] {
    const out: Hit[] = [],
      A = this.q.across;
    for (const f of this.facts) {
      const w: Written = { v: f.value, dp: Math.max(0, (String(f.value).split(".")[1] ?? "").length), text: f.text, at: 0, end: 0 },
        same = near(Math.abs(v.v), Math.abs(f.value));
      if (!same && !looseEqual(v, { ...w, dp: w.dp || 1 })) continue;
      const one = (names: string[], k: number) => {
        const m = this.hears(f.words, names).much,
          top = Math.max(...m);
        return m[k]! >= 0.5 && m[k]! >= top - 0.05 ? m[k]! : top > 0.6 ? -0.5 : 0;
      };
      // A change, or something else measured on the same people, isn't what was copied.
      const off =
        speaksOf(f.words, this.q.measure) < 0.2 ||
        (/^(?:difference|percentage change|ratio)\b/.test(f.words) && !/\b(?:change|difference|gain|gap|rise|fall|drop)\b/i.test(this.q.measure))
          ? 0.45
          : 0.9;
      const row = this.rowDim ? one(this.rowNames, i) : 0,
        across = this.acrossDim ? one(A, j) : 0;
      out.push({
        fit: { row: row * off, across: across * off, all: ((row + across) / this.dims) * off },
        w: { ...w, text: v.text },
        place: { file: "", quote: `${f.text}: ${f.words}` },
        ...(same ? {} : { loose: true }),
      });
    }
    return out;
  }
  /** A number of the same kind that a sentence gives to this row and this name across. When the number in hand stands beside nobody else's name, only a sentence that says so in as many words is `sure` enough to speak against it. When it is one of many readings under these names, a sentence with another number of about that size will do. */
  private ownInWords(v: Written, i: number, j: number, sure: boolean | "like" = false): Written | undefined {
    for (const t of this.told)
      for (const [k, w] of t.w.entries()) {
        if (equal(v, w) || !comparable(v.unit ? v : { ...v, unit: w.unit }, w) || NOT_A_NUMBER.test(t.s.text.slice(0, w.at))) continue;
        const f = this.inSentence(t, k, i, j, w);
        if (
          ((!this.rowDim && this.acrossDim) || f.row >= 0.5) &&
          (!this.acrossDim || f.across >= 0.5) &&
          (sure !== true || this.plainly(t, k, i, j, v)) &&
          (sure !== "like" ||
            ((!this.rowDim || f.row > 0.5) &&
              (this.unit ? inUnit(w.unit, this.unit) : speaksOf([t.s.text, t.round[0] ?? "", t.s.under ?? ""].join(" "), this.q.measure) >= 0.35) &&
              !t.w.some((q) => equal(q, v)) &&
              (/\d/.test(w.text) || Math.abs(v.v) < 20) &&
              Math.abs(w.v) <= Math.abs(v.v) * 5 &&
              Math.abs(w.v) >= Math.abs(v.v) / 5))
        )
          return w;
      }
    return undefined;
  }
  /** The sentence itself names the row and the column, is about this measure, in its unit, and its number is a level and no change. */
  private plainly(t: Told, k: number, i: number, j: number, v: Written): boolean {
    const w = t.w[k]!,
      s = t.s.text,
      before = s.slice(0, w.at),
      after = s.slice(w.end),
      names = [this.q.rows[i]!.name, ...(this.acrossDim ? [this.q.across[j]!] : [])];
    if (
      t.w.some((q) => equal(q, v)) ||
      (!/\d/.test(w.text) && (v.dp > 0 || Math.abs(v.v) >= 20)) ||
      names.some((n) => wordsOf(n).some((x) => x.n !== undefined && near(x.n, Math.abs(w.v)))) ||
      [...this.rowNames, ...this.q.across].some((n) => {
        const l = wordsOf(n).filter((x) => x.n !== undefined && !x.small);
        return l.length === 1 && near(l[0]!.n!, Math.abs(w.v));
      })
    )
      return false;
    if (this.unit && (w.unit || /^(?:%|£|€|\$)$/.test(this.unit)) && !inUnit(w.unit, this.unit)) return false;
    if (
      (/\b(?:by|another|extra|further|only an?|of the|out of)\s*(?:about |around |just |only |over |nearly )?[£$€]?$/i.test(before) &&
        !this.q.shares) ||
      /^\s*(?:%|percent|per cent)?\s*(?:[a-z%°/²³]{1,14}\s+){0,4}?(?:more|less|fewer|higher|lower|faster|slower|quicker|longer|shorter|better|worse|above|below|ahead|behind|apart|times|difference|gap|better)\b/i.test(
        after,
      )
    )
      return false;
    const heard = (l: string[], x: number) => this.hears(s, l).much[x]! >= 0.75,
      like = t.w.filter((q) => sameKind(q, w)).length,
      many =
        Math.max(1, this.rowDim ? this.hears(s, this.rowNames).there.length : 1) *
        Math.max(1, this.acrossDim ? this.hears(s, this.q.across).there.length : 1);
    if (
      (this.rowDim && !heard(this.rowNames, i)) ||
      (this.acrossDim && !heard(this.q.across, j) && !(this.q.shares && partOf(s, t.w, k)) && !fromTo(s, t.w, k))
    )
      return false;
    return (
      (like <= many || !!this.q.shares || !!fromTo(s, t.w, k)) &&
      ((!!this.unit && !!w.unit) || speaksOf([s, t.round[0] ?? "", t.s.under ?? ""].join(" "), this.q.measure) >= 0.35)
    );
  }

  /** The best place each number has in each table, once all() has run: by row, name across and table. */
  readonly found: (Hit | undefined)[][][] = [];
  /** Every copied number, traced. */
  all(): Trace[][] {
    const { rows } = this.q,
      cells = rows.flatMap((r, i) =>
        r.values.flatMap((v, j) =>
          v ? [{ v, i, j, hits: this.inTables(v, i, j), words: this.inWords(v, i, j), facts: this.inFacts(v, i, j) }] : [],
        ),
      );
    type C = (typeof cells)[number];
    // A table that holds most of the numbers can say which of them stand in the wrong place. One that holds a few by chance can't, and nor can a column that counts the rows.
    const in_ = (c: C, g: number) => c.hits.filter((h) => h.spot!.g === g && !h.spot!.index),
      holds = this.sheets.map((_, g) => cells.filter((c) => in_(c, g).length).length),
      trusted = holds.map((n) => cells.length > 1 && n >= Math.max(2, cells.length * 0.5));
    const inG = new Map(cells.map((c) => [c, this.sheets.map((_, g) => (trusted[g] ? in_(c, g) : []))])),
      best = new Map<C, (Hit | undefined)[]>(),
      lines = new Map<C, { c: Set<number>; r: Set<number> }[]>();
    const setLines = (c: C, hits: Hit[][]) =>
      lines.set(
        c,
        hits.map((l) => ({ c: new Set(l.map((h) => h.spot!.c)), r: new Set(l.map((h) => h.spot!.r)) })),
      );
    for (const c of cells) setLines(c, inG.get(c)!);
    const matesOf = new Map(cells.map((c) => [c, cells.filter((o) => o !== c && o.j === c.j)])),
      kinOf = new Map(cells.map((c) => [c, cells.filter((o) => o !== c && o.i === c.i)]));
    /** How much of the rest of its row and column stands on the same line, from 0 to 2. */
    const shared = (c: C, h: Hit, g: number): number => {
      const part = (l: C[]) => {
        if (!l.length) return 0;
        let a = 0,
          b = 0;
        for (const o of l) {
          const x = lines.get(o)![g]!;
          if (x.c.has(h.spot!.c)) a++;
          if (x.r.has(h.spot!.r)) b++;
        }
        return Math.max(a, b) / l.length;
      };
      return part(matesOf.get(c)!) + part(kinOf.get(c)!);
    };
    for (let pass = 0; pass < 2; pass++) {
      for (const c of cells)
        best.set(
          c,
          inG.get(c)!.map((l, g) => {
            if (!l.length) return undefined;
            const score = l.map((h) => h.fit.all * 4 + this.about(h.spot!) + shared(c, h, g) * 1.5);
            return l[score.indexOf(Math.max(...score))];
          }),
        );
      for (const c of cells)
        setLines(
          c,
          best.get(c)!.map((h) => (h ? [h] : [])),
        );
    }
    rows.forEach((r, i) => {
      this.found[i] = r.values.map((_, j) => {
        const c = cells.find((q) => q.i === i && q.j === j);
        return c ? best.get(c)! : [];
      });
    });
    /** A column that counts the rows holds a copied number only when the answer is about that column: places in a race. */
    const counts = (h: Hit, j: number): boolean => {
      const l = cells.filter((o) => o.j === j);
      return l.filter((o) => o.hits.some((x) => x.spot!.g === h.spot!.g && x.spot!.c === h.spot!.c && mine(x))).length > l.length / 2;
    };
    const traits = (p: Spot): string[] => [
      `c${p.c}`,
      `r${p.r}`,
      `h${p.heads[0] ?? ""}`,
      `s${p.side[0] ?? ""}`,
      `t${p.block ?? p.titles[0] ?? ""}`,
      `k${p.sum ? "sum" : "one"}`,
    ];
    /** What the rest of a row, or of a column, has in common in a table. */
    const common = (l: C[], g: number, part = 0.6): string[] => {
      const n = new Map<string, number>();
      for (const o of l) {
        const b = best.get(o)![g];
        if (b && !b.not && b.fit.all >= 0) for (const t of traits(b.spot!)) n.set(t, (n.get(t) ?? 0) + 1);
      }
      const need = Math.max(1, Math.ceil(l.length * part));
      return [...n].filter(([t, k]) => k >= need && t.length > 1).map(([t]) => t);
    };
    const out: Trace[][] = rows.map((r) => r.values.map(() => ({ is: "unsure" as const }))),
      most = (l: Hit[]) => l.reduce<Hit | undefined>((a, b) => (!a || b.fit.all > a.fit.all ? b : a), undefined),
      mine = (h: Hit) => h.fit.row >= 0 && h.fit.across >= 0;
    /** Whether a cell with these traits stands on the line that others share: their column or their row, or their heading in another block. */
    const onLine = (common: string[], t: string[]): boolean => {
      const l = common.filter((x) => /^[cr]\d/.test(x)),
        k = common.find((x) => x[0] === "k");
      return common.length > 0 && (l.length ? l.some((x) => t.includes(x)) && (!k || t.includes(k)) : common.every((x) => t.includes(x)));
    };
    /** Whether a cell is the place of another number of the same row already. */
    const taken = (p: Spot, c: C, g: number): boolean =>
      cells.some((o) => {
        const b = o !== c && o.i === c.i ? best.get(o)![g] : undefined;
        return b?.spot === p && b.fit.all >= 0.4;
      });
    /** Two numbers from two columns, and nothing says which column is meant. */
    const torn = new Set<C>();
    for (const c of cells) {
      const mates = matesOf.get(c)!,
        kin = kinOf.get(c)!,
        T = (t: Trace) => {
          out[c.i]![c.j] = t;
        };
      let own: Hit | undefined,
        score = -1,
        line: Hit | undefined,
        minus = 0,
        there: Spot | undefined,
        wrong: Hit | undefined,
        astray = false,
        backed = 0;
      const accuse = (p: Spot, f: number, h?: Hit, n = 0) => {
        if (f > minus + 0.005 || (f > minus - 0.005 && n > backed)) {
          minus = f;
          there = p;
          wrong = h;
          backed = n;
        }
      };
      for (const [g, s] of this.sheets.entries()) {
        // It knows this column only if the rest of the column is in it.
        const peers = mates.length ? mates : kin;
        if (!trusted[g] || peers.filter((o) => inG.get(o)![g]!.length).length < peers.length * 0.5) continue;
        const here = inG.get(c)![g]!,
          down = common(mates, g),
          along = common(kin, g);
        // One whole for every part is the total of their line.
        if (this.q.shares && c.j === 1 && this.oneWhole) {
          const parts = cells.flatMap((o) => (o.j === 0 && best.get(o)![g] ? [best.get(o)![g]!.spot!] : [])),
            t = here.find(
              (h) =>
                (this.addsUp || h.spot!.sum) && parts.length > 0 && (parts.every((p) => p.c === h.spot!.c) || parts.every((p) => p.r === h.spot!.r)),
            );
          if (t) {
            own = { ...t, fit: { row: 1, across: 1, all: 1 } };
            score = 2;
            continue;
          }
        }
        // Where the rest of its row and the rest of its column cross.
        const lineOf = (l: string[], k: string) => {
          const x = l.find((q) => q[0] === k && /^[cr]\d/.test(q));
          return x ? Number(x.slice(1)) : -1;
        };
        let cross =
          kin.length > 0 && mates.length > 0 && kin.length + mates.length > 2
            ? [s.spot(lineOf(along, "r"), lineOf(down, "c")), s.spot(lineOf(down, "r"), lineOf(along, "c"))].filter(
                (p, k, l): p is Spot => !!p && l.indexOf(p) === k,
              )
            : [];
        if (cross.length > 1) {
          const f = cross.map((p) => this.fit(p, c.i, c.j).all),
            top = Math.max(...f);
          cross = f.filter((x) => x > top - 0.2).length === 1 ? [cross[f.indexOf(top)]!] : [];
        }
        const home = here.find((h) => cross.includes(h.spot!));
        for (const h of here) {
          const t = traits(h.spot!),
            /* the rest of its column says which column, and the rest of its row which row */ on =
              down.length + along.length > 0 && (!down.length || onLine(down, t)) && (!along.length || onLine(along, t)),
            f = h.fit.all + (h === home ? 0.6 : on ? 0.1 : 0);
          if (h.not && h !== home) {
            const e = this.fit(h.not, c.i, c.j).all;
            accuse(h.not, e, h);
            continue;
          }
          if (f > score) {
            score = f;
            own = h;
            astray = h !== home && (!on || cross.length === 1);
          }
          if (h === home || (on && mine(h))) line ??= h;
        }
        if (home) continue;
        if (cross.length === 1 && !taken(cross[0]!, c, g))
          accuse(
            cross[0]!,
            Math.max((kin.length > 1 && mates.length > 1) || kin.length > 2 ? 0.7 : 0.55, this.fit(cross[0]!, c.i, c.j).all),
            here[0],
            kin.length + mates.length,
          );
        // The rest of its column says which line, its own name says where on it, and another number is there.
        const rest = [...mates, ...kin, ...cells.filter((o) => o.i !== c.i && o.j !== c.j)],
          whole = mates.length && kin.length && rest.length > 2 ? common(rest, g) : [];
        const which = mates.length ? down : along;
        for (const x of new Set([...which, ...whole].filter((q) => /^[cr]/.test(q)))) {
          // The averages in a sheet, or the readings they were made from, whichever the others are.
          const on = (p: Spot) => (x[0] === "c" ? p.c : p.r) === Number(x.slice(1)),
            sort = (which.includes(x) ? which : whole).find((q) => q[0] === "k"),
            l = s.spots.filter((p) => on(p) && (!sort || traits(p).includes(sort))),
            f = l.map((p) => this.fit(p, c.i, c.j).all),
            top = Math.max(0, ...f),
            at = l.filter((_, k) => f[k]! >= top - 0.02);
          if (top >= 0.6 && at.length === 1 && !at[0]!.w.some((w) => equal(c.v, w)) && !taken(at[0]!, c, g))
            accuse(
              at[0]!,
              top,
              here[0],
              rest.filter((o) => {
                const b = best.get(o)![g];
                return !!b && on(b.spot!);
              }).length,
            );
        }
        // Two numbers in all, under two headings of one table: the measure says which heading is meant.
        if (rest.length === 1 && own?.spot?.g === g) {
          const p = own.spot,
            o = best.get(rest[0]!)![g]?.spot,
            at =
              o && o.c !== p.c && o.r !== p.r
                ? [s.spot(p.r, o.c), s.spot(o.r, p.c)].filter(
                    (q): q is Spot => !!q && !q.w.some((w) => equal(c.v, w)) && this.fit(q, c.i, c.j).all >= own!.fit.all - 0.05,
                  )
                : [];
          if (at.length === 1) {
            const d = this.about(at[0]!) - this.about(p);
            if (d >= 0.25) accuse(at[0]!, own.fit.all + 0.2, own, 2);
            else if (d > -0.25) torn.add(c);
          }
        }
      }
      // Its own name twice over: once on the line all the others stand on, where there is another number, and once off it.
      const near2 = mates.length ? mates : kin,
        held = (g: number) => near2.filter((o) => inG.get(o)![g]!.length).length / near2.length;
      const good = (g: number) => near2.filter((o) => (best.get(o)![g]?.fit.all ?? -1) >= 0.8).length;
      const strict =
        !!there &&
        !!own?.spot &&
        ((astray && backed > 1) ||
          held(own.spot.g) < held(there.g) - 0.2 ||
          /* The others all stand under these very names in one table, and this one is found under names that are only like them in another. */ (there.g !==
            own.spot.g &&
            own.fit.all < minus - 0.05 &&
            good(there.g) > Math.max(1, good(own.spot.g))));
      const said = most(c.words),
        fact0 = most(c.facts),
        /* A chance likeness among the worked-out numbers is nothing beside a sentence that gives it to somebody else. */ fact =
          said && said.fit.all <= -0.5 && fact0 && fact0.fit.all <= 0.45 ? undefined : fact0,
        other = most(c.hits.filter((h) => !h.not && h !== own && (!h.spot!.index || counts(h, c.j))));
      if ((own && own.fit.all >= 0.4 && score >= minus + (strict ? 0.15 : -0.1)) || (own && line === own && score >= 0.4 && !there)) {
        // Its names say little and only its line speaks for it, so a sentence that gives this row another number outranks it.
        const { not: _, ...h } = own,
          weak = own.fit.all < 0.4,
          theirs = weak ? this.ownInWords(c.v, c.i, c.j, mine(own)) : undefined;
        T(theirs ? { is: "swap", hit: h, there: theirs } : { is: torn.has(c) ? "unsure" : weak ? "line" : "placed", hit: h });
        continue;
      }
      if (there && minus >= 0.5) {
        // The write-up may give a number the table doesn't: only when it says so in as many words.
        if (
          said &&
          said.fit.all >= 0.9 &&
          (c.v.unit || c.v.dp > 0 || Math.abs(c.v.v) >= 100 || (!c.hits.length && !this.chance(c.v))) &&
          !c.hits.some((h) => h.fit.row >= 0.5 || h.fit.across >= 0.5)
        ) {
          T({ is: "unsure", hit: said, there: there.w[0]! });
          continue;
        }
        T({
          is: wrong || c.hits.length || said ? "swap" : "nowhere",
          ...(wrong ? { hit: wrong } : {}),
          ...(wrong?.spot ? { under: differs(wrong.spot, there) } : {}),
          there: there.w[0]!,
          ...(minus >= 0.7 && !(this.q.shares && best.get(cells.find((o) => o.i === c.i && o.j !== c.j)!)?.[there.g]?.spot === there)
            ? { own: there }
            : {}),
        });
        continue;
      }
      const top = most([own, said, fact, other].filter((h): h is Hit => !!h)),
        fine = most([own, said, fact, other].filter((h): h is Hit => !!h && mine(h)));
      if (fine && fine.fit.all >= (!fine.spot && this.chance(c.v) ? 0.6 : 0.4)) {
        /* It is this row's only because the line before spoke of it, and another line gives the row a number of its own. */ const other2 =
          !fine.spot && this.rowDim && fine.fit.row <= 0.5 && fine === said ? this.ownInWords(c.v, c.i, c.j, true) : undefined;
        T(other2 ? { is: "swap", hit: fine, there: other2 } : { is: "placed", hit: fine });
        continue;
      }
      // Found only beside another's name, while its own has a number of its own.
      const theirs = this.ownInWords(c.v, c.i, c.j, !!(top ?? line) && mine((top ?? line)!));
      if (theirs) {
        T({ is: (top ?? line) ? "swap" : "nowhere", ...((top ?? line) ? { hit: (top ?? line)! } : {}), there: theirs });
        continue;
      }
      if (line) {
        T({ is: "line", hit: line });
        continue;
      }
      if (top ?? c.hits[0]) {
        T({ is: "unsure", hit: (fine ?? top ?? c.hits[0])! });
        continue;
      }
      const close = most(this.inTables(c.v, c.i, c.j, true).filter((h) => !h.not && h.fit.all >= 0.4));
      T(close ? { is: "placed", hit: { ...close, w: { ...c.v } } } : { is: "nowhere" });
    }
    // A part is never more than its whole.
    if (this.q.shares)
      for (const [i, r] of rows.entries()) {
        const [p, w] = r.values;
        if (p && w && p.v > w.v + 1e-9) {
          out[i]![0] = { is: "swap", ...(out[i]![0]!.hit ? { hit: out[i]![0]!.hit! } : {}), there: w };
          out[i]![1] = { is: "swap", ...(out[i]![1]!.hit ? { hit: out[i]![1]!.hit! } : {}), there: p };
        }
      }
    // A whole stands on the line of its part.
    if (this.q.shares)
      for (const [i] of rows.entries()) {
        const p = out[i]![0]!.hit?.spot,
          t = out[i]![1],
          w = t?.hit?.spot;
        if (t && t.is !== "swap" && p && w && p.g === w.g && p.r !== w.r && p.c !== w.c && out[i]![0]!.is === "placed")
          out[i]![1] = { is: "swap", hit: t.hit!, under: differs(w, p) };
      }
    // "Group A had the worked example first": the write-up says who A is, and these two rows have it the other way round.
    if (this.rowDim) {
      const at = rows.map((_, i) => {
          const p = out[i]!.find((t) => (t.is === "placed" || t.is === "line") && t.hit?.spot)?.hit!.spot;
          return p
            ? ([...p.side, ...p.heads].find((l) => /^(?:[A-Z][a-z]+ )?[A-Z]{1,2}\d{0,2}$/.test(l) && this.byRow[p.g]!.of([l])[i]! < 0.5) ?? "")
            : "";
        }),
        says = saidOf(
          this.told.map((t) => t.s.text),
          [...new Set(at.filter(Boolean))],
        ),
        much = (i: number, k: number) =>
          speaksOf(
            says.get(at[k]!) ?? "",
            this.rowNames[i]!,
            this.rowNames.filter((_, z) => z !== i),
          );
      if (says.size > 1)
        for (let i = 0; i < rows.length; i++)
          for (let k = i + 1; k < rows.length; k++)
            if (
              at[i] &&
              at[k] &&
              at[i] !== at[k] &&
              says.has(at[i]!) &&
              says.has(at[k]!) &&
              much(i, k) >= 0.5 &&
              much(k, i) >= 0.5 &&
              much(i, k) > much(i, i) + 0.3 &&
              much(k, k) + 0.3 < much(k, i)
            )
              for (const [x, y] of [
                [i, k],
                [k, i],
              ] as const)
                out[x]!.forEach((t, j) => {
                  if (rows[x]!.values[j] && t.hit)
                    out[x]![j] = { is: "swap", hit: t.hit, under: at[x]!, ...(out[y]![j]!.hit ? { there: out[y]![j]!.hit!.w } : {}) };
                });
    }
    // One cell is the row's whose name it is, not a second row's with a word of it.
    for (const c of cells) {
      const t = out[c.i]![c.j]!,
        h = t.hit;
      if (
        t.is === "placed" &&
        h?.spot &&
        cells.some((o) => {
          const q = o.i !== c.i && o.j === c.j ? out[o.i]![o.j]! : null;
          return q?.is === "placed" && q.hit?.spot === h.spot && q.hit!.fit.row >= h.fit.row + 0.2;
        })
      )
        out[c.i]![c.j] = { is: "swap", hit: h, under: h.spot.side.find((x) => x) ?? h.spot.heads[0] ?? "" };
    }
    // The very same place can't be two rows' own.
    for (const c of cells) {
      const t = out[c.i]![c.j]!,
        h = t.hit;
      if (t.is !== "unsure" || !h || h.fit.row >= 0) continue;
      if (
        cells.some((o) => {
          const q = o !== c && o.j === c.j && equal(o.v, c.v) ? out[o.i]![o.j]! : null;
          return !!q?.hit && q.is === "placed" && (h.spot ? q.hit.spot === h.spot : q.hit.place.quote === h.place.quote && q.hit.w.at === h.w.at);
        })
      )
        t.is = "swap";
    }
    // All the others are written with £ and this one isn't, or the write-up gives these names another number: the person looks.
    for (const c of cells) {
      const t = out[c.i]![c.j]!,
        h = t.hit;
      if (t.is !== "placed" || !h || h.loose) continue;
      const l = cells.flatMap((o) => {
        const q = o !== c ? out[o.i]![o.j]! : null;
        return q?.is === "placed" && q.hit && (!h.spot || q.hit.spot?.g === h.spot.g) ? [q.hit.w] : [];
      });
      const bare =
        !this.q.shares &&
        !this.q.mixed &&
        l.length > 1 &&
        !h.w.unit &&
        !!l[0]!.unit &&
        l.every((w) => w.unit === l[0]!.unit) &&
        (!!h.spot || l.every((w) => w.dp !== h.w.dp));
      if (
        bare ||
        (h.spot &&
          (!trusted[h.spot.g] || this.repeats(h.spot, c.i, c.j)) &&
          this.ownInWords(c.v, c.i, c.j, mine(h) && h.fit.all >= 0.75 && trusted[h.spot.g] ? "like" : false))
      )
        t.is = "unsure";
    }
    // Every other thing has its numbers on one line of the table, and this one has them on two.
    if (this.rowDim && this.acrossDim && rows.length > 3)
      for (const which of ["r", "c"] as const) {
        const at = rows.map((_, i) => {
            const l = out[i]!.flatMap((t) => ((t.is === "placed" || t.is === "line") && t.hit?.spot ? [t.hit.spot] : []));
            return l.length > 1 && new Set(l.map((p) => p.g)).size === 1 ? new Set(l.map((p) => p[which])).size === 1 : null;
          }),
          said = at.filter((x) => x !== null);
        if (said.length > 3 && said.filter(Boolean).length === said.length - 1)
          out[at.indexOf(false)]!.forEach((t) => {
            if (t.is === "placed" || t.is === "line") t.is = "unsure";
          });
      }
    // Every other number is where it belongs, so one that is only found in the text can be nobody else's.
    const loose = cells.filter((c) => out[c.i]![c.j]!.is === "unsure");
    if (loose.length === 1 && cells.length > 1) {
      const [c] = loose,
        t = out[c!.i]![c!.j]!,
        u = headingUnit(this.q.measure).unit ?? this.q.measure.split(/[,(]/).slice(-1)[0]!.trim();
      if (
        t.hit?.place.quote &&
        !t.there &&
        mine(t.hit) &&
        (((t.hit.w.unit ?? "") !== "" && normaliseUnit(t.hit.w.unit!) === normaliseUnit(u)) ||
          (!(t.hit.w.unit && headingUnit(this.q.measure).unit) && speaksOf(t.hit.place.quote, this.q.measure) >= 0.4))
      )
        t.is = "line";
    }
    return out;
  }
}
/** What the write-up says of each code where it is what the sentence is about: "Group A had the worked example first and Group B went straight to the questions." */
function saidOf(text: string[], codes: string[]): Map<string, string> {
  const out = new Map<string, string>(),
    KIND =
      "(?:group|class|site|treatment|plot|set|team|condition|version|design|sample|type|batch|method|model|school|zone|tank|pot|bed|form|room|line|route|plan|cohort)",
    bare = codes.map((c) => ({ c, k: c.replace(/^[A-Z][a-z]+ /, "") }));
  for (const s of text) {
    const at = bare
      .flatMap(({ c, k }) =>
        [...s.matchAll(new RegExp(`(^|[,;:]\\s*|\\b(?:and|while|whereas|but)\\s+)(?:the\\s+)?(${KIND}\\s+)?${k}\\b(?=\\s+[a-z(]|,\\s)`, "gi"))]
          .filter((m) => m[0].endsWith(k) && (!!m[2] || k.length > 1))
          .map((m) => ({ c, from: m.index, to: m.index + m[0].length })),
      )
      .sort((a, b) => a.from - b.from);
    at.forEach((x, i) => out.set(x.c, squash(`${out.get(x.c) ?? ""} ${s.slice(x.to, at[i + 1]?.from ?? s.length)}`)));
  }
  return out;
}
/** Nothing but "and" stands between one name and the next. */
const joined = (between: string, name: string): boolean => {
  const own = new Set(wordsOf(name).map((w) => w.w));
  return /^[\s,]*(?:and|or|&|,)\s*$/i.test(
    between
      .replace(/[A-Za-z']+/g, (w) =>
        /^(?:and|or)$/i.test(w) ? w : own.has(wordsOf(w)[0]?.w ?? "") || /^(?:the|a|an|our|my|both|in|for|at|of|with)$/i.test(w) ? "" : w,
      )
      .replace(/\s+/g, " "),
  );
};
/** "3.19, 3.20 and 3.19 s": the unit is said once, after the last, and is all of theirs. */
function unitShared(s: string, l: Written[]): Written[] {
  const out = l.slice(),
    year = (v: number) => Number.isInteger(v) && v >= 1500 && v <= 2100;
  for (let i = out.length - 2; i >= 0; i--) {
    const a = out[i]!,
      b = out[i + 1]!;
    if (
      !a.unit &&
      b.unit &&
      Math.abs(a.dp - b.dp) < 2 &&
      year(a.v) === year(b.v) &&
      /^\s*(?:,\s*(?:and|or)?|and|or|&)\s*$/.test(s.slice(a.end, b.at)) &&
      !/^[\u00a3$\u20ac]/.test(b.unit)
    )
      out[i] = { ...a, unit: b.unit };
  }
  return out;
}
/** The numbers of a sentence, with its times where those are what was copied. */
function numbersIn(s: string, clock?: Clock): Written[] {
  const all = unitShared(s, written(s));
  if (!clock) return all;
  const times = [
    ...s.matchAll(
      /(?<![\d:])\d{1,3}:[0-5]\d(?::[0-5]\d)?(?:\.\d{1,3})?(?![\d:])|\b\d{1,3}\s?(?:h|m)[a-z]{0,6}\s?\d{1,2}(?:\.\d{1,3})?\s?(?:m|s)[a-z]{0,6}\b|\b\d{1,3}\s?h(?:(?:ou)?rs?)?\s?[0-5]\d\b/gi,
    ),
  ].flatMap((m) => {
    const w = clocked(m[0], clock);
    return w ? [{ ...w, at: m.index, end: m.index + m[0].length }] : [];
  });
  return [...all.filter((w) => !times.some((t) => w.at < t.end && t.at < w.end)), ...times].sort((a, b) => a.at - b.at);
}
/** A table that ran together into one line: as many numbers as words. */
function flat(s: string): boolean {
  const w = s.split(/\s+/),
    n = w.filter((x) => /^[(£$€+\u2212-]*\d[\d,.]*%?\)?$/.test(x)).length;
  return n >= 8 && n >= w.length * 0.4;
}
/** The label that tells one cell from another on the same line. */
function differs(a: Spot, b: Spot): string {
  const l = (p: Spot) => [...p.side, ...p.heads, ...(p.block ? [p.block] : []), ...p.titles],
    B = new Set(l(b));
  return l(a).find((x) => !B.has(x)) ?? l(a)[0] ?? "";
}
/** Names that say how far along they stand in a list of times: "p95", "median", "slowest 5%". */
const PARTS = /^p\s?\d{1,2}\b|\(p\s?\d{1,2}\)|percentile|\bmedian\b|^(?:slowest|fastest|top|bottom)\s+\d|^half\b/i;
const EARLY = /\b(?:before|pre|first|old|start|baseline|original|without|bare|untreated|initial)\b/i,
  LATE = /\b(?:after|post|final|last|new|end|follow.?up|with|treated)\b/i;
/** Two names in the order things happened: 1, -1 the other way round, 0 when they don't say. */
export function inOrder(names: string[]): number {
  const [a, b] = names.map((x) => whenOf(x)),
    [x, y] = names as [string, string];
  if (a && b && a.at !== b.at) return a.at < b.at ? 1 : -1;
  const n = names.map((q) => {
    const l = wordsOf(q);
    return /\b(?:week|day|month|year|visit|cycle|round|test|audit|time|wave|trial|session|scheme|design|version|draft)\b/i.test(q)
      ? (l.find((w) => w.n !== undefined)?.n ?? l.find((w) => w.nth)?.nth)
      : undefined;
  });
  if (n[0] !== undefined && n[1] !== undefined && n[0] !== n[1]) return n[0]! < n[1]! ? 1 : -1;
  return EARLY.test(x) && LATE.test(y) && !(LATE.test(x) && EARLY.test(y))
    ? 1
    : EARLY.test(y) && LATE.test(x) && !(LATE.test(y) && EARLY.test(x))
      ? -1
      : 0;
}
/** "Figure 3", "Table 2", "section 4", "page 6". */
const NOT_A_NUMBER = /\b(?:fig(?:ure|\.)?|photo|table|tab\.|section|chapter|part|listing|appendix|eq(?:uation|\.)?|page|pp?\.|step)\s*$/i;
const sameKind = (a: Written, b: Written) => (a.unit === b.unit && a.dp === b.dp) || (!!a.unit && a.unit === b.unit);
/** Where a name is said: the first of the words that are its own, and a number with its unit when the name has one ("20 s rest" isn't the 20 of "10 x 20 m"). */
function whereSaid(text: string, name: string, all: string[]): number {
  const u = name.match(/(\d+(?:\.\d+)?)\s*([A-Za-z%°µ]{1,4})\b/);
  if (u) {
    const at = text.search(new RegExp(`(?<![\\d.])${u[1]!.replace(".", "\\.")}\\s*${u[2]!}(?![A-Za-z])`, "i"));
    if (at >= 0) return at;
  }
  const own = wordsOf(name).filter((w) => !w.small && !all.some((o) => o !== name && wordsOf(o).some((q) => q.w === w.w))),
    list = own.length ? own : wordsOf(name);
  let at = text.length;
  for (const m of text.matchAll(/[A-Za-zµ]+|\d+(?:\.\d+)?/g))
    if (
      list.some((w) =>
        wordsOf(m[0]).some(
          (q) =>
            q.w === w.w ||
            (q.n !== undefined && q.n === w.n) ||
            (q.w.length > 3 && w.w.length > 3 && (q.w.startsWith(w.w.slice(0, 5)) || w.w.startsWith(q.w))),
        ),
      )
    ) {
      at = m.index;
      break;
    }
  return at;
}
/** "8 of 18", "8 out of the 18", "8/18": 1 for the part, 2 for the whole. */
function partOf(text: string, w: Written[], k: number): 1 | 2 | null {
  const joined = (a?: Written, b?: Written) =>
    !!a && !!b && /^\s*(?:(?:\([^)]*\)\s*)?(?:out )?of(?: the| all| our| its| my)?|\/)\s*$/.test(text.slice(a.end, b.at));
  return joined(w[k], w[k + 1]) ? 1 : joined(w[k - 1], w[k]) ? 2 : null;
}
/** "from 1.4% to 3.2%", "was 0.85 s and fell to 0.54 s": 1 for the first, 2 for the second. */
function fromTo(text: string, w: Written[], k: number): 1 | 2 | null {
  const joined = (a?: Written, b?: Written) => {
    if (!a || !b) return false;
    const mid = text.slice(a.end, b.at);
    return (
      /^\s*(?:[a-z ()°%/²³]{0,24}\s)?(?:up |down )?to(?: just| about| only| around)?\s*$/i.test(mid) &&
      (/\bfrom\s*(?:about |around |just )?$|\b(?:rose|fell|went|dropped|up|down|grew|climbed|slipped|cut)\b[^.;]*$/i.test(text.slice(0, a.at)) ||
        /\b(?:rose|fell|went|dropped|up|down|grew|climbed|slipped|cut|rising|falling|dropping)\b/i.test(mid))
    );
  };
  return joined(w[k], w[k + 1]) ? 1 : joined(w[k - 1], w[k]) ? 2 : null;
}
