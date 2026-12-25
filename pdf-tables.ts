import type { Grid, Merge, RawTable } from "./read";
import { squash } from "./num";
import { RING, raised } from "./raised";
import { isLost, isNumberish, lineOver } from "./text-tables";

/**
 * The tables of a PDF, read by where their words stand on the page.
 *
 *  1. the pieces of text become words, and the words lines (`wordsOf`, `linesOf`)
 *  2. a grid of ruled lines is read cell by cell (`gridTables`)
 *  3. elsewhere a table is a run of lines whose cells leave the same gaps open all the way down (`openTables`)
 *  4. the lines over the first row of numbers are its headings (`headingOf`), and a cell that wrapped joins its row (`rowsOf`)
 *  5. what looks like a table and isn't one is left out: contents, marking grids, answer scales, the marks along a graph (`isTable`)
 *  6. a table that goes on over the page is put together again (`joined`)
 *
 * Places are in points, `x` along the line and `y` down the page, whichever way the page or the text was turned.
 * When it isn't sure, it says nothing: a wrong number is worse than a missing table.
 */
export type Word = {
  s: string;
  x0: number;
  x1: number;
  y: number;
  fs: number;
  font: string;
  /** The piece of text it came in. */ i: number;
  /** A space stood before it. */ sp: boolean;
  mono: boolean;
};
export type Line = { y: number; fs: number; words: Word[] };
type Seg = { s: string; x0: number; x1: number; words: Word[] };
/** A straight line drawn on the page: `at` across it, from `a` to `b` along it. */
type Rule = { at: number; a: number; b: number };
type Box = { x0: number; x1: number; y0: number; y1: number };
type Drawn = { h: Rule[]; v: Rule[]; bands: Box[]; slopes: { x: number; y: number }[] };
type Item = { str?: string; transform?: number[]; width?: number; hasEOL?: boolean; fontName?: string };
type Page = {
  getTextContent(): Promise<{ items: unknown[] }>;
  getOperatorList(): Promise<{ fnArray: ArrayLike<number>; argsArray: ArrayLike<unknown> }>;
  getViewport?(o: { scale: number }): { width: number; height: number; transform: number[] };
};
export type Pdf = { numPages: number; getPage(n: number): Promise<unknown>; getMetadata?(): Promise<unknown> };
type Ops = Record<string, number>;

/** One table with its headings on top, before it is known which of the engine's shapes it takes. */
export type Found = {
  /** The heading rows and then the rows. */ cells: string[][];
  heads: number;
  merged: Merge[];
  caption?: string;
  /** What the sentence over it says its numbers are. */ over?: string;
  box: Box;
  /** Where each column stands. */ cols: { x0: number; x1: number }[];
  ruled: boolean;
  /** The pieces of text it is made of, page by page. */ parts: { page: number; took: Set<number> }[];
  /** Nothing but the page's own number or running title stands over it, or under it. */ first: boolean;
  last: boolean;
  /** It is told apart from the rest by its style or a line: its headings are sure. */ sure: boolean;
  mono: boolean;
  /** Its headings stand so close that they can't be told apart, and a guess would put a number under the wrong one. */ doubt?: boolean;
  /** Rows at its top that are its own only if the table of the page before goes on here. */ loose?: number;
};

const CAPTION = /^\s*(?:table|tab\.)\s*(?:[A-Z]{0,2}[.-]?\d+(?:[.-]\d+){0,3}[a-z]?|[IVX]{1,5}|[A-Z])(?=$|[\s:.)|\u2013-])\s*[:.)|\u2013-]*\s*/i;
const OTHER = /^\s*(?:fig(?:ure|\.)?|photo|plate|chart|box|listing|appendix)\s*[A-Z]?\d/i;
const NOTE =
  /^\s*(?:\(?\s*(?:(?:notes?|sources?|key|n\.?b|abbreviations?)\s*[:.]|note that\b|sources? (?:is|are|was|were)\b|(?:adapted|taken|data) from\b)|[*\u2020\u2021\u00a7]|p\s*[<=]|n\s*=)/i;
const MOST_WORDS = 12_000;

/* ---------------- numbers ---------------- */

/** Mostly digits: a number with its sign, unit, spread, range or stars, a date, a clock time. */
export function numy(s: string): boolean {
  if (s.length > 40 || !/\d/.test(s)) return false;
  if (isNumberish(s)) return true;
  const letters = s.replace(/[^A-Za-z]/g, "").length,
    first = s.search(/[A-Za-z]/),
    digit = s.search(/\d/);
  return letters === 0 || (letters <= 6 && digit < first && (letters <= 3 || /\d\s?[A-Za-z%\u00b0\u00b5/]+[)*\d\u00b2\u00b3]*$/.test(s)));
}
const isValue = (s: string) => numy(s) || isLost(s);
const isYear = (s: string) => /^(?:19|20)\d\d(?:\s?[-/\u2013]\s?(?:\d\d|(?:19|20)\d\d))?$/.test(s.trim());

/* ---------------- words ---------------- */

/** About how wide a letter is, to say where in a piece each of its words stands. */
const wide = (c: string) =>
  /[il.,:;|!'j]/.test(c) ? 0.25 : /[\s/()\-frtI]/.test(c) ? 0.31 : /[mwMW@%]/.test(c) ? 0.85 : /[A-Z\u2014=+\u00b1<>\u2212]/.test(c) ? 0.65 : 0.55;

/** The typefaces whose letters are all as wide as each other, as a program's own print is. */
function evenFonts(items: readonly unknown[]): Set<string> {
  const n = new Map<string, [number, number]>();
  for (const it of items as Item[]) {
    if (!it.str || !it.transform || it.str.trim().length < 3) continue;
    const fs = Math.hypot(it.transform[2]!, it.transform[3]!) || Math.hypot(it.transform[0]!, it.transform[1]!),
      g = n.get(it.fontName ?? "") ?? [0, 0];
    g[Math.abs((it.width ?? 0) / it.str.length / fs - 0.6) < 0.012 ? 0 : 1] += it.str.length;
    n.set(it.fontName ?? "", g);
  }
  return new Set([...n].filter(([, [a, b]]) => a >= 12 && b < a * 0.1).map(([f]) => f));
}
/** The words of a page by the way they run: 0 along the page, 1 a quarter turn, and so on. Text at any other angle is a stamp across the page. */
export function wordsOf(items: readonly unknown[]): Word[][] {
  const out: Word[][] = [[], [], [], []],
    even = evenFonts(items);
  let space = true,
    n = 0;
  for (const [i, raw] of items.entries()) {
    const it = raw as Item;
    if (typeof it.str !== "string" || !it.transform) continue;
    if (!it.str.trim()) {
      space = true;
      continue;
    }
    const [a, b, c, d, e, f] = it.transform as [number, number, number, number, number, number],
      along = Math.hypot(a, b),
      fs = Math.hypot(c, d) || along;
    if (!along || fs < 1 || ++n > MOST_WORDS) continue;
    const turn = Math.round((Math.atan2(b, a) / Math.PI) * 2),
      off = Math.abs(Math.atan2(b, a) - (turn * Math.PI) / 2);
    if (off > 0.03) continue;
    const way = (turn + 4) % 4,
      ux = [1, 0, -1, 0][way]!,
      uy = [0, 1, 0, -1][way]!,
      x = e * ux + f * uy,
      y = e * uy - f * ux,
      s = it.str
        .replace(/[\u00a0\u2000-\u200a\u202f]/g, " ")
        .replace(/\u2217/g, "*")
        .replace(/\u00ad(?=\S)|[\u200b\ufeff]/g, ""),
      whole = [...s].reduce((q, ch) => q + wide(ch), 0) || 1,
      w = it.width ?? 0;
    const mono = even.has(it.fontName ?? "");
    let at = 0;
    for (const m of s.matchAll(/\s+|\S+/g)) {
      const width = ([...m[0]].reduce((q, ch) => q + wide(ch), 0) / whole) * w,
        x0 = mono ? x + (m.index / s.length) * w : x + at,
        x1 = mono ? x0 + (m[0].length / s.length) * w : x0 + width;
      at += width;
      if (!m[0].trim()) {
        space = true;
        continue;
      }
      out[way]!.push({ s: m[0], x0, x1, y, fs, font: it.fontName ?? "", i, sp: space, mono });
      space = false;
    }
    if (it.hasEOL) space = true;
  }
  return out;
}

/** The elements whose isotopes are written with a raised number before them: "\u00b9\u2074C". */
const ISOTOPE =
  /^(?:[2-4]H|[36]He|[67]Li|1[01]B|\d\d\d?(?:[BCNOFPSKIUYV]|Al|Am|Ar|Ba|Br|Ca|Cd|Cl|Co|Cr|Cs|Cu|Fe|Ga|Hg|In|Ir|Kr|Lu|Mg|Mn|Mo|Na|Nd|Ni|Pb|Po|Pu|Ra|Rb|Rn|Se|Si|Sm|Sr|Tc|Th|Tl|Xe|Zn))(?![a-z])/;
/** Small raised and lowered pieces join the word they stand by, and a word drawn in several pieces becomes one. */
export function linesOf(words: Word[]): Line[] {
  if (!words.length) return [];
  const step = 6,
    rows = new Map<number, Word[]>();
  for (const w of words) {
    const k = Math.floor(w.y / step),
      row = rows.get(k);
    if (row) row.push(w);
    else rows.set(k, [w]);
  }
  const gone = new Set<Word>(),
    sizes = [...words].map((w) => w.fs).sort((a, b) => a - b),
    big = sizes[Math.floor(sizes.length * 0.9)]!;
  for (const w of [...words].sort((a, b) => a.x0 - b.x0)) {
    if (w.s.length > 6) continue;
    // One program sets a power hardly smaller than the word it belongs to. It touches the word, and no two lines stand so close.
    const slight = w.fs > big * 0.86;
    let base: Word | null = null;
    if (slight && words.length > 5000) continue;
    if (slight && !/^(?:[-+\u2212\u2013]?\d{0,2}[-+\u2212\u2013]?|\d{3})$/.test(w.s)) continue;
    let ring: Word | null = null;
    for (let k = Math.floor((w.y - big) / step); k <= Math.floor((w.y + big) / step) && !base; k++)
      for (const b of rows.get(k) ?? []) {
        if (b === w || gone.has(b) || b.fs < w.fs * (slight || ISOTOPE.test(w.s + b.s) ? 1 : 1.18)) continue;
        const gap = w.x0 - b.x1,
          up = (b.y - w.y) / b.fs;
        if (slight && (gap > 0.06 * b.fs || Math.abs(up) < 0.15 || Math.abs(up) > 0.65 || !/[A-Za-z)\]\u00b5]\d?$|^10$/.test(b.s))) continue;
        // The ring of "25 \u00b0C" stands with the letter after it, where there is a space before it.
        if (
          up > 0.1 &&
          up < 0.8 &&
          b.x0 - w.x1 > -0.2 * b.fs &&
          b.x0 - w.x1 < 0.15 * b.fs &&
          (RING.test(w.s) ? /^[CF]\b/.test(b.s) : /^\d{1,3}$/.test(w.s) && ISOTOPE.test(w.s + b.s))
        ) {
          ring = b;
          continue;
        }
        if (slight && w.s.length > 2 && /^\d+$/.test(w.s)) continue;
        if (gap > -0.2 * b.fs && gap < 0.22 * b.fs && up > -0.45 && up < 0.8 && b.x0 < w.x0) {
          base = b;
          break;
        }
      }
    if (ring && !base) {
      const b = ring as Word;
      b.s = `${raised("", w.s) ?? w.s}${b.s}`;
      b.x0 = w.x0;
      b.sp ||= w.sp;
      gone.add(w);
      took.set(b, [...(took.get(b) ?? []), w.i]);
      continue;
    }
    if (!base) continue;
    const up = (base.y - w.y) / base.fs,
      s = up > 0.1 ? raised(base.s, w.s) : w.s;
    base.s += s ?? "";
    base.x1 = Math.max(base.x1, w.x1);
    gone.add(w);
    took.set(base, [...(took.get(base) ?? []), w.i]);
  }
  const left = words.filter((w) => !gone.has(w)).sort((a, b) => a.y - b.y || a.x0 - b.x0),
    lines: Line[] = [];
  for (const w of left) {
    const l = lines.at(-1);
    if (l && w.y - l.y <= 0.24 * Math.min(l.fs, w.fs)) {
      l.words.push(w);
      l.fs = Math.max(l.fs, w.fs);
    } else lines.push({ y: w.y, fs: w.fs, words: [w] });
  }
  for (const l of lines) {
    l.words.sort((a, b) => a.x0 - b.x0);
    const out: Word[] = [];
    for (const w of l.words) {
      const p = out.at(-1);
      if (p && p.s === w.s && Math.abs(p.x0 - w.x0) < 0.12 * w.fs) {
        took.set(p, [...(took.get(p) ?? []), w.i]); // drawn twice to look bold
        continue;
      }
      if (p && !w.sp && w.x0 - p.x1 < 0.13 * w.fs && w.x0 - p.x1 > -0.4 * w.fs) {
        p.s += w.s;
        p.x1 = Math.max(p.x1, w.x1);
        took.set(p, [...(took.get(p) ?? []), w.i, ...(took.get(w) ?? [])]);
        continue;
      }
      out.push(w);
    }
    l.words = out;
  }
  return lines;
}
/** The other pieces of text a word was put together from. */
const took = new WeakMap<Word, number[]>();
const piecesOf = (words: readonly Word[]) => words.flatMap((w) => [w.i, ...(took.get(w) ?? [])]);

/** What the words say. A soft hyphen stands only where a word was cut at the end of a line, so the word is whole again. */
const say = (words: readonly Word[]) =>
  squash(words.map((w) => w.s).join(" "))
    .replace(/\u00ad ?(?=\S)/g, "")
    .replace(/\u207b (?=[\u00b9\u00b2\u00b3\u2070-\u2079])/g, "\u207b");
/** The least room between two cells: wider than any space inside one. A line of running text set to both edges has wide spaces of its own. */
function room(l: Line): number {
  if (l.words[0]!.mono) return 1.05 * l.fs;
  if (l.words.length < 7 || !isProseLine(l)) return 0.5 * l.fs;
  const g = l.words
    .slice(1)
    .map((w, k) => w.x0 - l.words[k]!.x1)
    .sort((a, b) => a - b);
  return Math.max(0.78 * l.fs, 1.9 * g[g.length >> 2]!);
}
export function segsOf(l: Line): Seg[] {
  const out: Seg[] = [],
    least = room(l);
  for (const w of l.words) {
    const s = out.at(-1),
      p = s?.words.at(-1);
    if (s && p && w.x0 - p.x1 < least) {
      s.words.push(w);
      s.x1 = Math.max(s.x1, w.x1);
    } else out.push({ s: "", x0: w.x0, x1: w.x1, words: [w] });
  }
  for (const s of out) s.s = say(s.words);
  return out;
}

/* ---------------- what is drawn ---------------- */

type M = [number, number, number, number, number, number];
const times = (m: M, n: number[]): M => [
  m[0] * n[0]! + m[2] * n[1]!,
  m[1] * n[0]! + m[3] * n[1]!,
  m[0] * n[2]! + m[2] * n[3]!,
  m[1] * n[2]! + m[3] * n[3]!,
  m[0] * n[4]! + m[2] * n[5]! + m[4],
  m[1] * n[4]! + m[3] * n[5]! + m[5],
];
/** The ruled lines and the filled bands of a page, from its drawing commands, for text that runs the given way. A path is packed as 0 move x y, 1 line x y, 2 curve (six numbers), 3 curve (four), 4 close. */
export function drawnOf(ops: { fnArray: ArrayLike<number>; argsArray: ArrayLike<unknown> }, OPS: Ops, way: number): Drawn {
  const out: Drawn = { h: [], v: [], bands: [], slopes: [] },
    strokes = new Set(["stroke", "closeStroke", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke"].map((k) => OPS[k])),
    fills = new Set(["fill", "eoFill", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke"].map((k) => OPS[k])),
    ux = [1, 0, -1, 0][way]!,
    uy = [0, 1, 0, -1][way]!;
  let m: M = [1, 0, 0, 1, 0, 0],
    white = false,
    shapes = 0;
  const stack: { m: M; white: boolean }[] = [];
  const turn = (x: number, y: number) => {
    const e = m[0] * x + m[2] * y + m[4],
      f = m[1] * x + m[3] * y + m[5];
    return { x: e * ux + f * uy, y: e * uy - f * ux };
  };
  const add = (p: { x: number; y: number }, q: { x: number; y: number }) => {
    const w = Math.abs(p.x - q.x),
      h = Math.abs(p.y - q.y);
    if (h < 0.6 && w > 3) out.h.push({ at: (p.y + q.y) / 2, a: Math.min(p.x, q.x), b: Math.max(p.x, q.x) });
    else if (w < 0.6 && h > 3) out.v.push({ at: (p.x + q.x) / 2, a: Math.min(p.y, q.y), b: Math.max(p.y, q.y) });
    else if (w > 1.5 && h > 1.5 && out.slopes.length < 4000) out.slopes.push({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  };
  for (let i = 0; i < ops.fnArray.length; i++) {
    const f = ops.fnArray[i]!,
      a = ops.argsArray[i] as unknown[];
    if (f === OPS.save) stack.push({ m, white });
    else if (f === OPS.restore || f === OPS.paintFormXObjectEnd) {
      const g = stack.pop();
      if (g) ({ m, white } = g);
    } else if (f === OPS.transform) m = times(m, a as number[]);
    else if (f === OPS.paintFormXObjectBegin) {
      stack.push({ m, white });
      if (a?.[0]) m = times(m, a[0] as number[]);
    } else if (f === OPS.setFillRGBColor)
      white = typeof a[0] === "string" ? /^#f[c-f]f[c-f]f[c-f]$/i.test(a[0]) : [a[0], a[1], a[2]].every((q) => Number(q) >= 252);
    else if (f === OPS.constructPath) {
      const [paint, data] = a as [number, unknown[] | undefined],
        d = data?.[0] as ArrayLike<number> | undefined,
        st = strokes.has(paint),
        fi = fills.has(paint);
      if (!d || typeof d.length !== "number" || (!st && !fi) || ++shapes > 40_000) continue;
      let subs: { x: number; y: number }[] = [],
        curved = false;
      const flush = (closed: boolean) => {
        if (subs.length > 1) {
          const xs = subs.map((p) => p.x),
            ys = subs.map((p) => p.y),
            b = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) },
            square =
              !curved && subs.length <= 6 && subs.every((p, k) => !k || Math.abs(p.x - subs[k - 1]!.x) < 0.3 || Math.abs(p.y - subs[k - 1]!.y) < 0.3);
          if (fi && square) {
            if (!(white && !st)) {
              if (b.y1 - b.y0 < 2.6 && b.x1 - b.x0 > 3) out.h.push({ at: (b.y0 + b.y1) / 2, a: b.x0, b: b.x1 });
              else if (b.x1 - b.x0 < 2.6 && b.y1 - b.y0 > 3) out.v.push({ at: (b.x0 + b.x1) / 2, a: b.y0, b: b.y1 });
              else if (b.y1 - b.y0 > 5 && b.x1 - b.x0 > 8) out.bands.push(b);
            }
          } else if (fi && out.slopes.length < 4000) out.slopes.push({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });
          if (st) {
            if (curved) out.slopes.push({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });
            else {
              for (let k = 1; k < subs.length && k < 400; k++) add(subs[k - 1]!, subs[k]!);
              if (closed) add(subs.at(-1)!, subs[0]!);
            }
          }
        }
        subs = [];
        curved = false;
      };
      for (let k = 0; k < d.length; ) {
        const op = d[k++]!;
        if (op === 0) {
          flush(false);
          subs = [turn(d[k]!, d[k + 1]!)];
          k += 2;
        } else if (op === 1) {
          subs.push(turn(d[k]!, d[k + 1]!));
          k += 2;
        } else if (op === 2) {
          subs.push(turn(d[k + 4]!, d[k + 5]!));
          curved = true;
          k += 6;
        } else if (op === 3) {
          subs.push(turn(d[k + 2]!, d[k + 3]!));
          curved = true;
          k += 4;
        } else if (op === 4) flush(true);
        else break;
      }
      flush(false);
    }
  }
  // More lines than any table has are the hatching of a drawing.
  const few = (l: Rule[]) => (l.length > 12_000 ? [] : oneLine(l)).slice(0, 2000);
  out.h = few(out.h);
  out.v = few(out.v);

  return out;
}
/** Pieces of one ruled line, drawn cell by cell, become the whole line. */
function oneLine(l: Rule[]): Rule[] {
  const out: Rule[] = [];
  for (const r of [...l].sort((p, q) => p.at - q.at || p.a - q.a)) {
    let into: Rule | null = null;
    for (let k = out.length - 1; k >= 0 && r.at - out[k]!.at < 1.2; k--)
      if (r.a <= out[k]!.b + 1.6 && r.b >= out[k]!.a - 1.6) {
        into = out[k]!;
        break;
      }
    if (into) {
      into.a = Math.min(into.a, r.a);
      into.b = Math.max(into.b, r.b);
    } else out.push({ ...r });
  }
  return out;
}

/* ---------------- columns, headings and rows ---------------- */

type Col = { x0: number; x1: number };
/** The strips no word stands in. */
function gutters(words: readonly { x0: number; x1: number }[]): Col[] {
  const s = [...words].sort((a, b) => a.x0 - b.x0),
    out: Col[] = [];
  let end = s[0]?.x1 ?? 0;
  for (const w of s) {
    if (w.x0 > end) out.push({ x0: end, x1: w.x0 });
    end = Math.max(end, w.x1);
  }
  return out;
}
/** Where any of these words stands, as few stretches as will say it. */
function covered(words: readonly Col[]): Col[] {
  const out: Col[] = [];
  for (const w of [...words].sort((a, b) => a.x0 - b.x0)) {
    const p = out.at(-1);
    if (p && w.x0 <= p.x1) p.x1 = Math.max(p.x1, w.x1);
    else out.push({ x0: w.x0, x1: w.x1 });
  }
  return out;
}
/** Which column a place belongs to: the one it stands in, else the nearest. */
function colAt(cols: readonly Col[], x: number): number {
  let best = 0,
    far = Infinity;
  for (const [c, q] of cols.entries()) {
    const d = x < q.x0 ? q.x0 - x : x > q.x1 ? x - q.x1 : 0;
    if (d < far) {
      far = d;
      best = c;
    }
  }
  return best;
}
/** The words of a line under each column. */
function under(l: Line, cols: readonly Col[]): Word[][] {
  const out: Word[][] = cols.map(() => []);
  let was = -1,
    end = 0;
  for (const w of l.words) {
    let c = colAt(cols, (w.x0 + w.x1) / 2);
    // The rest of a long cell runs on past its column's end, up to where the next column starts.
    if (was >= 0 && c === was + 1 && w.x1 <= cols[c]!.x0 && w.x0 - end < 1.2 * l.fs) c = was;
    out[c]!.push(w);
    was = c;
    end = w.x1;
  }
  return out;
}
const bold = (font: string, plain: string) => font !== plain;
/** The font most of these words are set in. */
function fontOf(words: readonly Word[]): string {
  const n = new Map<string, number>();
  for (const w of words) n.set(w.font, (n.get(w.font) ?? 0) + w.s.length);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}
/** What a hyphen joins to the word after it: "self-esteem", "part-time". */
const HALVES =
  /^(?:self|part|full|non|well|follow|long|short|high|low|pre|post|semi|multi|cross|co|one|two|three|four|five|six|ten|first|second|third|mid|on|off|in|up|out|over|under|anti|inter|cost|risk|evidence|nurse|peer|client|person|student|user|real|end|face|year|time)$/;
/** Lines of one cell put together again. A word broken at the line's end is whole again where the document has it whole elsewhere. */
function wrapped(lines: readonly string[], known: Set<string>): string {
  let out = "";
  for (const l of lines.filter(Boolean)) {
    if (!out) {
      out = l;
      continue;
    }
    if (out.endsWith("\u00ad")) {
      out = out.slice(0, -1) + l;
      continue;
    }
    if (/^[)\],.;:%]/.test(l) || /\d-$/.test(out)) {
      out += l;
      continue;
    }
    const a = /([A-Za-z]+)([-\u2010]?)$/.exec(out),
      b = /^[a-z]+/.exec(l);
    if (a && b) {
      const one = (a[1]! + b[0]).toLowerCase();
      if (a[2]) {
        // In a document that cuts its words at the end of a line, half a word that stands nowhere else is half a word.
        const half = a[1]!.toLowerCase(),
          cut = known.has(one) || (known.has("-") && !known.has(half) && !HALVES.test(half));
        out = cut ? out.slice(0, -1) + l : out + l;
        continue;
      }
      if (known.has(one) && !(known.has(a[1]!.toLowerCase()) && known.has(b[0]))) {
        out += l;
        continue;
      }
    }
    out += /[/\u2013]$/.test(out) && !/\s[/\u2013]$/.test(out) ? l : ` ${l}`;
  }
  return squash(out).replace(/\u00ad/g, "");
}

/** A line of a table with its words under its columns. */
type Laid = { y: number; fs: number; cells: Word[][]; text: string[] };
const laid = (l: Line, cols: readonly Col[]): Laid => {
  const cells = under(l, cols);
  return { y: l.y, fs: l.fs, cells, text: cells.map(say) };
};

/**
 * The lines of a table's body as its rows. A line is a row of its own when it holds numbers; one without them is the rest of the row it stands
 * closer to, or, standing as far from both, the rest of the row over it when that row's cell was full, and otherwise the name of a group of rows.
 */
export function rowsOf(lines: Laid[], cols: readonly Col[], values: readonly boolean[], rules: readonly number[], known: Set<string>): string[][] {
  const n = lines.length;
  if (!n) return [];
  const filled = (l: Laid) => l.text.flatMap((t, c) => (t ? [c] : [])),
    data = lines.map((l) => l.text.some((t, c) => values[c] && t && isValue(t) && !/^[(\u00b1[]/.test(t)) || (!values.some(Boolean) && !!l.text[0]));
  // Money going out is written in brackets. A row of it has a name of its own, and in such a table no line of brackets stands without one, as spreads do.
  const inBrackets = lines.map(
    (l) => l.text.some((t, c) => c > 0 && t) && l.text.every((t, c) => !c || !t || (values[c] && /^\([\u00a3$\u20ac]?\d[\d,.]*%?\)$/.test(t))),
  );
  if (!lines.some((l, k) => inBrackets[k] && !l.text[0])) lines.forEach((l, k) => (data[k] ||= inBrackets[k]! && /^[A-Z\d]/.test(l.text[0]!)));
  const between = (a: number, b: number) => rules.some((y) => y > a && y < b);
  const gaps: number[] = [];
  let last = -1;
  for (let k = 0; k < n; k++)
    if (data[k]) {
      if (last === k - 1 && last >= 0) gaps.push(lines[k]!.y - lines[last]!.y);
      last = k;
    }
  gaps.sort((a, b) => a - b);
  const all = lines.slice(1).map((l, k) => l.y - lines[k]!.y),
    pitch = gaps.length ? gaps[gaps.length >> 1]! : Math.max(...all, 0),
    ruled = rules.length >= Math.max(2, data.filter(Boolean).length * 0.75),
    plain = fontOf(lines.flatMap((l) => (l.text.length > 1 ? (l.cells[0] ?? []) : [])));
  const own = new Array<number>(n).fill(-1); // the line each one belongs to
  // Numbers whose cells wrapped stand half a line from those that didn't. Two rows are never that close.
  for (let k = 0; k < n; k++) if (data[k]) own[k] = k && data[k - 1] && lines[k]!.y - lines[k - 1]!.y < 0.86 * lines[k]!.fs ? own[k - 1]! : k;
  // A bracketed spread under its number, with no name of its own, is that number's.
  for (let k = 1; k < n; k++) {
    const f = filled(lines[k]!);
    if (data[k] || !f.length || lines[k]!.text[0] || !f.every((c) => values[c] && /^[(\u00b1[]/.test(lines[k]!.text[c]!))) continue;
    if (own[k - 1]! >= 0) own[k] = own[k - 1]!;
  }
  for (let k = 0; k < n; k++) {
    if (own[k]! >= 0) continue;
    const l = lines[k]!,
      up = k ? l.y - lines[k - 1]!.y : Infinity,
      down = k < n - 1 ? lines[k + 1]!.y - l.y : Infinity,
      f = filled(l),
      a = k && own[k - 1]! >= 0 && !between(lines[k - 1]!.y, l.y) ? own[k - 1]! : -1;
    let b = -1;
    for (let q = k + 1; q < n && q <= k + 3 && b < 0; q++) {
      if (between(lines[q - 1]!.y, lines[q]!.y)) break;
      if (data[q]) b = q;
      else if (lines[q]!.y - lines[q - 1]!.y > pitch * 0.93) break;
    }
    if (ruled) {
      own[k] = a >= 0 ? a : b >= 0 ? b : k;
      continue;
    }
    const slack = 0.08 * l.fs,
      touch = 0.92 * l.fs; // lines this close stand beside each other, as a name of two lines does beside its numbers
    if (a >= 0 && up < touch && up <= down) {
      own[k] = a;
      continue;
    }
    if (b >= 0 && down < touch) {
      own[k] = b;
      continue;
    }
    if (a >= 0 && up < pitch * 0.9 && up <= down - slack) own[k] = a;
    else if (b >= 0 && down < pitch * 0.9 && down <= up - slack) own[k] = b;
    else if (a >= 0) {
      const over = lines[k - 1]!,
        c = f[0]!,
        w = l.cells[c]?.[0],
        end = over.cells[c]?.at(-1),
        styled = plain && l.cells[0]?.length ? bold(l.cells[0][0]!.font, plain) : false,
        more =
          f.some((q) => q > 0) ||
          /^[a-z(&,/]/.test(l.text[0]!) ||
          /(?:[,&/(-]|\b(?:and|or|of|the|in|for|with|to|per|a|by))$/.test(over.text[c] ?? "");
      const full =
        !!w && !!end && !styled && f.length === 1 && c === 0 && end.x1 + 0.25 * l.fs + (w.x1 - w.x0) > cols[c]!.x1 + 0.1 * l.fs && up < 1.45 * l.fs;
      own[k] = (more && up <= pitch * 1.05) || (full && (up < pitch * 0.97 || data.filter(Boolean).length < 2)) ? a : k;
    } else own[k] = k;
  }
  const out: string[][] = [];
  for (let k = 0; k < n; k++) {
    if (own[k] !== k) continue;
    const mine = lines.filter((_, q) => own[q] === k);
    out.push(
      cols.map((_, c) =>
        wrapped(
          mine.map((l) => l.text[c]!),
          known,
        ),
      ),
    );
  }
  return out;
}

/**
 * The pieces of a line, parted at every wide gap, and at a narrower one where it lies between two of the columns and is wider than the line's own spaces.
 * Words inside one column stay together, however far a justified cell spreads them.
 */
function cutAt(l: Line, cols: readonly Col[]): Seg[] {
  const out: Seg[] = [],
    least = room(l),
    slim = (l.words[0]!.mono ? 0.9 : 0.4) * l.fs,
    both = (p: Word, w: Word) => cols.some((c) => p.x0 < c.x1 && p.x1 > c.x0 && w.x0 < c.x1 && w.x1 > c.x0);
  for (const w of l.words) {
    const s = out.at(-1),
      p = s?.words.at(-1),
      gap = p ? w.x0 - p.x1 : Infinity,
      parted =
        p &&
        cols.some(
          (c, i) =>
            i > 0 && cols[i - 1]!.x1 - 0.5 * l.fs < w.x0 && c.x0 + 0.5 * l.fs > p.x1 && Math.min(c.x0, w.x0) > Math.max(cols[i - 1]!.x1, p.x1),
        ),
      together = p && gap < 1.2 * l.fs && both(p, w);
    if (s && p && (together || gap < (parted ? Math.min(slim, least) : least))) {
      s.words.push(w);
      s.x1 = Math.max(s.x1, w.x1);
    } else out.push({ s: "", x0: w.x0, x1: w.x1, words: [w] });
  }
  for (const s of out) s.s = say(s.words);
  return out;
}

/** Words that all stand inside one column, none far from the next. */
const within = (l: Line, x0: number, x1: number) =>
  l.words[0]!.x0 >= x0 - 0.5 * l.fs && l.words.at(-1)!.x1 <= x1 - 0.3 * l.fs && l.words.every((w, k) => !k || w.x0 - l.words[k - 1]!.x1 < 1.2 * l.fs);
const joined = (l: readonly Seg[]): Seg => ({ s: l.map((q) => q.s).join(" "), x0: l[0]!.x0, x1: l.at(-1)!.x1, words: l.flatMap((q) => q.words) });

/** The headings over the columns: which columns each piece covers, and the rows they make. */
export function headingOf(
  lines: Line[],
  cols: Col[],
  rules: readonly Rule[],
  known: Set<string>,
): { rows: string[][]; merged: Merge[]; doubt: boolean } {
  type Piece = { s: string; a: number; b: number; line: number; x0: number; x1: number };
  const all: Piece[] = [],
    n = cols.length;
  const mid = (q: Col) => (q.x0 + q.x1) / 2,
    runBox = (a: number, b: number): Col => ({ x0: cols[a]!.x0, x1: cols[b]!.x1 });
  const lineSegs = lines.map((l) => cutAt(l, cols));
  /** The headings under this line, where the same few come again and again: "mean", "s.d.", "mean", "s.d.". Each run of them has one heading over it. */
  const repeated = (k: number): (readonly [number, number])[] | null => {
    const label = cols.map(() => "");
    for (const s of lineSegs.slice(k + 1).flat()) {
      const c = colAt(cols, (s.x0 + s.x1) / 2);
      label[c] = `${label[c]!} ${s.s.toLowerCase()}`.trim();
    }
    for (let p = Math.floor(n / 2); p > 1; p--)
      for (let a = 0; a + 2 * p <= n; a++) {
        let q = a + p;
        while (q + p <= n && label.slice(q, q + p).every((t, i) => t && t === label[a + i])) q += p;
        if (q > a + p && new Set(label.slice(a, a + p)).size > 1)
          return Array.from({ length: (q - a) / p }, (_, i) => [a + i * p, a + i * p + p - 1] as const);
      }
    return null;
  };
  for (const [k, segs] of lineSegs.entries()) {
    const l = lines[k]!,
      next = lines[k + 1],
      m = segs.length;
    const twice = repeated(k);
    const own = segs.map((s) => {
      if (twice) {
        const over = segs.filter((q) => q.x1 > cols[twice[0]![0]]!.x0 - 2 && q.x0 < cols[twice.at(-1)![1]]!.x1 + 2),
          t = twice[over.indexOf(s)];
        if (t && over.length === twice.length && over.every((q, i) => q.x1 > cols[twice[i]![0]]!.x0 - 2 && q.x0 < cols[twice[i]![1]]!.x1 + 2))
          return t;
      }
      // One heading in the middle of columns that are only numbered, "(1)", "(2)", "(3)", or years, stands over all of them.
      const rest = segs.filter((q) => q.x1 > cols[Math.min(1, n - 1)]!.x0 - 2);
      if (n > 3 && rest.length === 1 && rest[0] === s && Math.abs((s.x0 + s.x1) / 2 - (cols[1]!.x0 + cols[n - 1]!.x1) / 2) < 1.2 * l.fs) {
        const last = lineSegs.at(-1)!.filter((q) => q.x1 > cols[1]!.x0 - 2);
        if (
          k < lineSegs.length - 1 &&
          last.length === n - 1 &&
          last.every((q) => /^(?:\(?(?:\d{1,2}|[ivx]{1,4}|[a-h])\)|\d{1,2}|(?:19|20)\d\d)$/i.test(q.s))
        )
          return [1, n - 1] as const;
      }
      // A rule under a heading that covers some of the columns says which.
      const r =
        next &&
        rules.find((q) => q.at > l.y && q.at < next.y && q.a <= s.x0 + 2 && q.b >= s.x1 - 2 && q.b - q.a < (cols[n - 1]!.x1 - cols[0]!.x0) * 0.9);
      if (!r) return null;
      const in1 = cols.flatMap((c, i) => (mid(c) > r.a - 1 && mid(c) < r.b + 1 ? [i] : []));
      return in1.length > 1 && segs.filter((q) => q.x0 >= r.a - 2 && q.x1 <= r.b + 2).length === 1 ? ([in1[0]!, in1.at(-1)!] as const) : null;
    });
    // As many headings as columns, each nearest its own: words at the left of a cell whose numbers stand at the right are often far from them.
    if (m === n && own.every((q) => !q) && segs.every((s, i) => colAt(cols, (s.x0 + s.x1) / 2) === i)) {
      segs.forEach((s, i) => all.push({ s: s.s, a: i, b: i, line: k, x0: s.x0, x1: s.x1 }));
      continue;
    }
    const below = lineSegs.slice(k + 1).flat(),
      covered = (c: number) => below.some((q) => q.x1 > cols[c]!.x0 - 2 && q.x0 < cols[c]!.x1 + 2);
    // The cheapest way to lay the pieces over the columns, left to right.
    const cost = (s: Seg, a: number, b: number): number => {
      const q = runBox(a, b),
        fs = s.words[0]!.fs,
        wideness = (s.x1 - s.x0 + (q.x1 - q.x0)) / 2;
      const miss = Math.min(Math.abs((s.x0 + s.x1) / 2 - mid(q)), Math.abs(s.x0 - q.x0), Math.abs(s.x1 - q.x1));
      if (Math.max(s.x0 - q.x1, q.x0 - s.x1) > 1.5 * fs) return Infinity;
      if (b > a) {
        for (let c = a; c <= b; c++) if (!covered(c)) return Infinity;
        // A heading over several columns stands over the middle of them, or starts where the first does.
        if (miss > Math.max(0.8 * fs, 0.06 * wideness)) return Infinity;
      }
      return miss + (b > a ? 0.9 * fs : 0);
    };
    const best: (number | undefined)[][] = Array.from({ length: m + 1 }, () => new Array<number | undefined>(n + 1)),
      from: ([number, number, number, number] | undefined)[][] = Array.from({ length: m + 1 }, () => new Array(n + 1));
    for (let c = 0; c <= n; c++) best[0]![c] = 0;
    for (let i = 1; i <= m; i++)
      for (let c = 1; c <= n; c++) {
        const skip = best[i]![c - 1];
        if (skip !== undefined) {
          best[i]![c] = skip;
          from[i]![c] = from[i]![c - 1];
        }
        for (let g = 1; g <= Math.min(4, i); g++) {
          // Pieces close together may be one heading that a justified cell spread out.
          if (g > 1 && (own[i - g] || own[i - 1] || segs[i - g + 1]!.x0 - segs[i - g]!.x1 > 3.2 * l.fs)) break;
          const one = g > 1 ? joined(segs.slice(i - g, i)) : segs[i - 1]!,
            loose = one.x1 - one.x0 - segs.slice(i - g, i).reduce((q, z) => q + z.x1 - z.x0, 0);
          for (let a = 0; a < c; a++) {
            const was = best[i - g]![a],
              fixed = own[i - 1];
            if (was === undefined || (fixed && (fixed[0] !== a || fixed[1] !== c - 1))) continue;
            const v = was + (fixed ? 0 : cost(one, a, c - 1)) + 0.6 * loose;
            if (v < (best[i]![c] ?? Infinity)) {
              best[i]![c] = v;
              from[i]![c] = [a, c - 1, a, g];
            }
          }
        }
      }
    if (best[m]?.[n] === undefined) {
      // No way to lay them in order: each word goes to the column it stands over.
      under(l, cols).forEach((w, c) => {
        if (w.length) all.push({ s: say(w), a: c, b: c, line: k, x0: w[0]!.x0, x1: w.at(-1)!.x1 });
      });
      continue;
    }
    for (let i = m, c = n; i > 0; ) {
      const f = from[i]![c]!,
        one = joined(segs.slice(i - f[3], i));
      all.push({ s: one.s, a: f[0], b: f[1], line: k, x0: one.x0, x1: one.x1 });
      c = f[2];
      i -= f[3];
    }
  }
  // One heading over a set of columns, though its words were too narrow to show it: the headings under it repeat ("mean", "s.d.", "mean", "s.d.").
  const levels: Piece[][] = [];
  for (const p of all.filter((q) => q.b > q.a).sort((p, q) => p.line - q.line || p.a - q.a)) {
    const at = levels.findIndex((l) => l.some((q) => q.a === p.a && q.b === p.b && q.line < p.line) || !l.some((q) => q.a <= p.b && q.b >= p.a));
    if (at < 0) levels.push([p]);
    else {
      const same = levels[at]!.find((q) => q.a === p.a && q.b === p.b);
      if (same) same.s = wrapped([same.s, p.s], known);
      else levels[at]!.push(p);
    }
  }
  const rows: string[][] = [],
    merged: Merge[] = [];
  for (const [r, l] of levels.entries()) {
    const row = new Array<string>(n).fill("");
    for (const p of l) {
      row[p.a] = p.s;
      merged.push({ r0: r, c0: p.a, r1: r, c1: p.b });
    }
    rows.push(row);
  }
  const own = cols.map((_, c) =>
    wrapped(
      all
        .filter((p) => p.a === c && p.b === c)
        .sort((p, q) => p.line - q.line)
        .map((p) => p.s),
      known,
    ),
  );
  if (own.some(Boolean) || !rows.length) rows.push(own);
  const doubt = all.some((p) => p.a === p.b && cols.some((q, c) => c !== p.a && p.x0 < mid(q) - 1 && p.x1 > mid(q) + 1 && !own[c]));
  return { rows, merged, doubt };
}

/** How many of the first rows are headings: words over numbers, years over numbers, or a row set apart by its type, its colour or the line under it. */
export function headCount(cells: string[][], merged: readonly Merge[], apart: (r: number) => boolean): number {
  const n = cells.length,
    k = cells[0]?.length ?? 0;
  if (n < 2) return 0;
  const body = cells.slice(Math.min(n - 1, n < 4 ? 2 : 1)),
    values = Array.from({ length: k }, (_, c) => {
      const col = body.map((r) => r[c]!).filter((s) => s && !isLost(s));
      return col.length > 0 && col.filter(numy).length >= col.length * 0.6;
    });
  let h = 0;
  // Things set against each other, each a row and a column: "1", "2", "3" over the columns and "1. Sleep", "2. Mood" beside the rows.
  if (k > 2 && !cells[0]![0] && cells[0]!.slice(1).every((s, i) => s.replace(/\.$/, "") === String(i + 1)) && cells.slice(1).every((r) => r[0]))
    return 1;
  while (h < Math.min(4, n - 1)) {
    const r = cells[h]!,
      at = r.flatMap((s, c) => (s && values[c] && (c > 0 || !values.slice(1).some(Boolean)) ? [c] : [])),
      words = at.filter((c) => !isValue(r[c]!)),
      rest = cells.slice(h + 1);
    const spans = merged.some((m) => m.r0 === h && m.c1 > m.c0 && r[m.c0]);
    // One cell across the whole table, under headings, is the name of the rows that follow.
    if (h > 0 && merged.some((m) => m.r0 === h && m.c0 === 0 && m.c1 === k - 1)) break;
    if (words.length && words.length >= at.length / 2) h++;
    else if (spans && at.every((c) => !isValue(r[c]!))) h++;
    else if (at.length && h === 0) {
      const years = at.every((c) => isYear(r[c]!)) && at.some((c) => !rest.every((q) => !q[c] || isYear(q[c]!))),
        lettered =
          at.every((c) => /[A-Za-z%]$/.test(r[c]!)) && at.every((c) => rest.filter((q) => /[A-Za-z%]$/.test(q[c]!)).length <= rest.length * 0.2),
        bare = !r[0] && !values[0] && at.length === k - 1 && new Set(at.map((c) => r[c])).size === at.length && rest.every((q) => q[0]);
      if (!years && !lettered && !(apart(h) && !apart(h + 1)) && !bare) break;
      h++;
    } else if (!at.length && !values.some(Boolean) && h === 0) h++;
    else if (h === 0 && r.filter(Boolean).length >= 2 && !at.length) h++;
    else break;
  }
  return h;
}

/* ---------------- tables with a grid drawn round their cells ---------------- */

type Sheet = { page: number; drawn: Drawn; known: Set<string> };
const near = (l: number[], tol: number): number[] => {
  const out: number[][] = [];
  for (const v of [...l].sort((a, b) => a - b)) {
    const g = out.at(-1);
    if (g && v - g.at(-1)! <= tol) g.push(v);
    else out.push([v]);
  }
  return out.map((g) => g.reduce((a, b) => a + b, 0) / g.length);
};
/** Sets of ruled lines that touch each other. */
function frames(d: Drawn): { h: Rule[]; v: Rule[] }[] {
  if (d.v.length < 2 || d.h.length < 2 || d.v.length >= 2000 || d.h.length >= 2000) return [];
  const up = d.v.map((_, i) => i),
    top = (i: number): number => {
      while (up[i] !== i) i = up[i] = up[up[i]!]!;
      return i;
    };
  const of = d.h.map((h) => {
    let one = -1;
    d.v.forEach((v, i) => {
      if (v.at < h.a - 3 || v.at > h.b + 3 || h.at < v.a - 3 || h.at > v.b + 3) return;
      if (one < 0) one = top(i);
      else up[top(i)] = one = top(one);
    });
    return one;
  });
  const sets = new Map<number, { h: Rule[]; v: Rule[] }>();
  d.v.forEach((v, i) => {
    const k = top(i);
    if (!sets.has(k)) sets.set(k, { h: [], v: [] });
    sets.get(k)!.v.push(v);
  });
  of.forEach((k, i) => {
    if (k >= 0) sets.get(top(k))?.h.push(d.h[i]!);
  });
  return [...sets.values()].filter((s) => s.h.length > 1 && s.v.length > 1);
}
function gridTables(lines: Line[], at: Sheet): Found[] {
  const out: Found[] = [];
  for (const f of frames(at.drawn)) {
    const xs = near(
        f.v.map((r) => r.at),
        3.2,
      ),
      ys = near(
        f.h.map((r) => r.at),
        3.2,
      );
    if (xs.length < 3 || ys.length < 2 || xs.length > 41 || ys.length > 400) continue;
    const C = xs.length - 1,
      R = ys.length - 1,
      box = { x0: xs[0]!, x1: xs[C]!, y0: ys[0]!, y1: ys[R]! };
    const inside = lines
      .map((l) => ({
        ...l,
        words: l.words.filter(
          (w) => (w.x0 + w.x1) / 2 > box.x0 && (w.x0 + w.x1) / 2 < box.x1 && l.y - 0.3 * l.fs > box.y0 && l.y - 0.3 * l.fs < box.y1,
        ),
      }))
      .filter((l) => l.words.length);
    if (!inside.length) continue;
    // A wall stands between two cells where a line runs past the middle of them. Cells with no wall between are one.
    const root = Array.from({ length: R * C }, (_, i) => i),
      top = (i: number): number => {
        while (root[i] !== i) i = root[i] = root[root[i]!]!;
        return i;
      },
      join = (a: number, b: number) => {
        const [p, q] = [top(a), top(b)];
        root[Math.max(p, q)] = Math.min(p, q);
      };
    for (let r = 0; r < R; r++)
      for (let c = 0; c < C; c++) {
        const my = (ys[r]! + ys[r + 1]!) / 2,
          mx = (xs[c]! + xs[c + 1]!) / 2;
        if (c + 1 < C && !f.v.some((v) => Math.abs(v.at - xs[c + 1]!) < 3.3 && v.a <= my && v.b >= my)) join(r * C + c, r * C + c + 1);
        if (r + 1 < R && !f.h.some((h) => Math.abs(h.at - ys[r + 1]!) < 3.3 && h.a <= mx && h.b >= mx)) join(r * C + c, (r + 1) * C + c);
      }
    const bandOf = (y: number) => {
        let r = 0;
        while (r + 1 < R && ys[r + 1]! < y) r++;
        return r;
      },
      colOf = (x: number) => {
        let c = 0;
        while (c + 1 < C && xs[c + 1]! < x) c++;
        return c;
      };
    // A band of headings in white on a dark colour is often drawn with no walls. Where every piece stands inside one column, the walls are there all the same.
    for (let r = 0; r < R; r++)
      for (let c = 0; c + 1 < C; c++) {
        const k = r * C + c,
          group = root.flatMap((_, i) => (top(i) === k ? [i] : []));
        if (top(k) !== k || group.length < 2 || group.some((i) => Math.floor(i / C) !== r)) continue;
        const pieces = inside
            .filter((l) => bandOf(l.y - 0.3 * l.fs) === r)
            .flatMap((l) => segsOf(l))
            .filter((s) => s.x1 > xs[c]! && s.x0 < xs[c + group.length]!),
          held = pieces.map((s) => group.find((i) => s.x0 > xs[i % C]! - 1 && s.x1 < xs[(i % C) + 1]! + 1));
        if (held.every((i) => i !== undefined) && new Set(held).size > Math.max(1, group.length / 2)) for (const i of group) root[i] = i;
      }
    const lots = new Map<number, Map<Line, Word[]>>(); // each cell's words, line by line
    for (const l of inside)
      for (const w of l.words) {
        const k = top(bandOf(l.y - 0.3 * l.fs) * C + colOf((w.x0 + w.x1) / 2)),
          m = lots.get(k) ?? new Map<Line, Word[]>();
        lots.set(k, m);
        m.set(l, [...(m.get(l) ?? []), w]);
      }
    const spanOf = (k: number) => {
      let r1 = Math.floor(k / C),
        c1 = k % C;
      for (let i = k; i < R * C; i++)
        if (top(i) === k) {
          r1 = Math.max(r1, Math.floor(i / C));
          c1 = Math.max(c1, i % C);
        }
      return { r0: Math.floor(k / C), c0: k % C, r1, c1 };
    };
    const spans = [...new Set(root.map((_, i) => top(i)))].map((k) => ({ k, ...spanOf(k) }));
    // Lines of several numbers in one cell: walls were drawn round the headings alone, and the columns under them are told by their gaps.
    if ([...lots.values()].some((m) => [...m].filter(([l, w]) => segsOf({ ...l, words: w }).filter(valueSeg).length > 1).length > 1)) continue;
    let cells: string[][] = [];
    const merged: Merge[] = [],
      start: number[] = [],
      font: string[] = [];
    let split = false;
    for (let r = 0; r < R; r++) {
      const mine = spans.filter((s) => s.r0 === r);
      start[r] = cells.length;
      // Several rows of numbers between two lines are several rows.
      const tall = mine.filter((s) => s.r1 === r && s.c1 === s.c0),
        deep = tall.map((s) => [...(lots.get(s.k)?.values() ?? [])].map(say).filter((t) => numy(t) && !/^[(\u00b1[]/.test(t)).length).filter(Boolean),
        many = deep.length > 1 || R < 4 ? Math.min(...(deep.length ? deep : [0])) : 0;
      if (many > 1 && tall.length === C) {
        const cols = Array.from({ length: C }, (_, c) => ({ x0: xs[c]! + 1, x1: xs[c + 1]! - 1 })),
          ls = inside.filter((l) => bandOf(l.y - 0.3 * l.fs) === r).map((l) => laid(l, cols)),
          values = cols.map((_, c) => {
            const v = ls.map((l) => l.text[c]!).filter(Boolean);
            return v.length > 0 && v.filter(isValue).length >= v.length * 0.6;
          });
        const rows = rowsOf(ls, cols, values, [], at.known);
        cells.push(...rows);
        rows.forEach(() => font.push(fontOf(ls.flatMap((l) => l.cells.flat()))));
        split = true;
        continue;
      }
      const row = new Array<string>(C).fill(""),
        words: Word[] = [];
      for (const s of mine) {
        const got = [...(lots.get(s.k)?.entries() ?? [])].sort((a, b) => a[0].y - b[0].y).map((q) => q[1]);
        row[s.c0] = wrapped(got.map(say), at.known);
        words.push(...got.flat());
        if (s.r1 > s.r0 || s.c1 > s.c0) merged.push({ r0: s.r0, c0: s.c0, r1: s.r1, c1: s.c1 });
      }
      cells.push(row);
      font.push(fontOf(words));
    }
    // A row that holds nothing because every cell of it was joined to the one over it isn't a row.
    const keep = cells.map((r) => r.some(Boolean)),
      to = cells.map((_, i) => keep.slice(0, i).filter(Boolean).length);
    cells = cells.filter((_, i) => keep[i]);
    const kept = split
      ? []
      : merged.flatMap((m) => {
          const rs = keep.flatMap((q, i) => (q && i >= m.r0 && i <= m.r1 ? [to[i]!] : []));
          return rs.length && (rs.length > 1 || m.c1 > m.c0) ? [{ r0: rs[0]!, r1: rs.at(-1)!, c0: m.c0, c1: m.c1 }] : [];
        });
    const fonts = font.filter((_, i) => keep[i]),
      plain = fonts.at(-1) ?? "";
    // Columns nothing stands in are the gaps between boxes.
    const full = cells[0]
      ? cells[0].map((_, c) => xs[c + 1]! - xs[c]! > 14 || cells.some((r) => r[c]) || kept.some((m) => m.c0 < c && m.c1 >= c && cells[m.r0]?.[m.c0]))
      : [];
    if (full.filter(Boolean).length < 2) continue;
    const place = full.map((_, c) => full.slice(0, c).filter(Boolean).length),
      cols = full.flatMap((q, c) => (q ? [{ x0: xs[c]!, x1: xs[c + 1]! }] : []));
    cells = cells.map((r) => r.filter((_, c) => full[c]));
    const joinedCells = kept.map((m) => ({ ...m, c0: place[m.c0]!, c1: Math.min(cols.length - 1, place[m.c1]! - (full[m.c1] ? 0 : 1)) }));
    const words = inside.flatMap((l) => l.words);
    let caption: string | undefined;
    // A title in a cell as wide as the table.
    if (
      cells.length > 2 &&
      cells[0]!.filter(Boolean).length === 1 &&
      joinedCells.some((m) => m.r0 === 0 && m.r1 === 0 && m.c0 === 0 && m.c1 === cols.length - 1)
    ) {
      caption = cells[0]![0]!;
      cells.shift();
      fonts.shift();
      for (const m of joinedCells) {
        m.r0--;
        m.r1--;
      }
    }
    const own = joinedCells.filter((m) => m.r0 >= 0 && m.c1 >= m.c0 && (m.c1 > m.c0 || m.r1 > m.r0)),
      styled = (r: number) => fonts[r] !== plain,
      heads = headCount(cells, own, styled);
    out.push({
      cells,
      heads,
      merged: own,
      ...(caption ? { caption } : {}),
      box,
      cols,
      ruled: true,
      parts: [{ page: at.page, took: new Set(piecesOf(words)) }],
      first: false,
      last: false,
      sure: heads > 0,
      mono: words.filter((w) => w.mono).length > words.length * 0.6,
    });
  }
  return out;
}

/* ---------------- tables told by their columns alone ---------------- */

const valueSeg = (s: Seg) => numy(s.s) || (s.words.length > 1 && s.words.every((w) => numy(w.s)));
const isData = (segs: Seg[]) => segs.length > 1 && segs.slice(1).some(valueSeg);
/** A line of running text: many words, and most of them small letters. */
const isProse = (s: string) => {
  const w = s.split(" ");
  return w.length >= 7 && w.filter((q) => /^[a-z]{2,}[,.;]?$/.test(q)).length >= w.length * 0.5;
};
/** Numbers so close that they came as one piece of text, under two headings that stand apart: two columns, if every row has a space there. */
function parted(lines: Line[], segs: Seg[][], rows: readonly number[], i: number, from: number, cols: Col[]): void {
  if (rows.length < 2) return;
  for (let k = i - 1; k >= Math.max(from, i - 4); k--) {
    const l = lines[k]!;
    if (CAPTION.test(say(l.words)) || lines[k + 1]!.y - l.y > 2.6 * l.fs) return;
    for (const [q, b] of segs[k]!.entries()) {
      const a = segs[k]![q - 1],
        c = a ? cols.findIndex((z, n) => n > 0 && (a.x0 >= z.x0 - l.fs || cols[n - 1]!.x1 < a.x0) && a.x1 > z.x0 && b.x0 < z.x1) : -1;
      if (!a || c < 0) continue;
      const cuts = rows.flatMap((r) => {
        const w = lines[r]!.words.filter((z) => z.x1 > cols[c]!.x0 && z.x0 < cols[c]!.x1),
          at = w.findIndex((z, n) => n > 0 && z.x0 > a.x1 - 0.5 * l.fs && w[n - 1]!.x1 < b.x0 + 0.5 * l.fs && Math.abs(z.x0 - b.x0) < 1.2 * l.fs);
        return at > 0 && numy(say(w.slice(0, at))) ? [[w[at - 1]!.x1, w[at]!.x0, say(w.slice(at))] as const] : [];
      });
      // Numbers beside numbers, or numbers set to the right of their cell against words set to the left of the next: words that differ from row to row are no unit.
      const words = !cuts.some((z) => numy(z[2]));
      if (
        cuts.length < rows.length ||
        (words ? new Set(cuts.map((z) => z[2])).size < 3 : a.x0 < cols[c]!.x0 - l.fs || !cuts.every((z) => numy(z[2])))
      )
        continue;
      const x1 = Math.max(...cuts.map((z) => z[0])),
        x0 = Math.min(...cuts.map((z) => z[1]));
      if (x1 < x0) cols.splice(c, 1, { x0: cols[c]!.x0, x1 }, { x0, x1: cols[c]!.x1 });
      // Where one piece of text holds both, its words' places are only about right.
      else if (words && x1 - x0 < 0.6 * l.fs)
        cols.splice(c, 1, { x0: cols[c]!.x0, x1: (x0 + x1) / 2 - 0.1 }, { x0: (x0 + x1) / 2 + 0.1, x1: cols[c]!.x1 });
    }
  }
}
/** The names whose wide spaces are only the ones that set them to both edges. */
const justified = new WeakSet<Seg>();
const spreadOut = (l: readonly Seg[]): Seg => {
  const s = joined(l);
  justified.add(s);
  return s;
};
/** Words that fill their cell from edge to edge, as another line of the table does, and go on in the line under them: one name, however wide its spaces. */
function filled(lines: Line[], segs: Seg[][]): void {
  const lead = segs.map((s) => {
      const k = s.findIndex(valueSeg);
      return k > 0 ? s.slice(0, k) : k < 0 ? s : [];
    }),
    same = (a: Seg[], b: Seg[]) => !!a.length && !!b.length && Math.abs(a[0]!.x0 - b[0]!.x0) < 0.7 && Math.abs(a.at(-1)!.x1 - b.at(-1)!.x1) < 0.7;
  for (const [k, a] of lead.entries()) {
    const l = lines[k]!,
      next = lines[k + 1],
      rest = lead[k + 1];
    if (a.length < 2 || a.length === segs[k]!.length || !next || !rest?.length || rest.length !== segs[k + 1]!.length) continue;
    if (next.y - l.y > 1.5 * l.fs || Math.abs(rest[0]!.x0 - a[0]!.x0) > 0.7 || rest.at(-1)!.x1 > a.at(-1)!.x1 + 0.7) continue;
    const g = a.slice(1).map((q, i) => q.x0 - a[i]!.x1);
    if (Math.max(...g) > 4 * l.fs || Math.max(...g) - Math.min(...g) > 0.2 * l.fs) continue;
    if (lead.some((b, j) => j !== k && Math.abs(j - k) < 30 && same(a, b))) segs[k] = [spreadOut(a), ...segs[k]!.slice(a.length)];
  }
}
/** A name set to both edges of its cell has wide spaces, all alike, and a wider one before the first number. Its words are one name. */
function spread(s: Seg[], fs: number): Seg[] {
  const k = s.findIndex(valueSeg);
  if (k < 3) return s;
  const g = s.slice(1, k).map((q, i) => q.x0 - s[i]!.x1),
    most = Math.max(...g);
  return most < 1.6 * fs && most - Math.min(...g) < 0.25 * most && s[k]!.x0 - s[k - 1]!.x1 > 1.6 * most
    ? [spreadOut(s.slice(0, k)), ...s.slice(k)]
    : s;
}
/** Cells that wrap are often set level with the middle of their row: their lines stand half a line over and under the numbers. Such a line's words count with the row's, so their column is seen. */
function besides(lines: Line[], segs: Seg[][]): void {
  const data = segs.map(isData);
  for (let k = 0; k < lines.length; k++) {
    if (!data[k]) continue;
    const near1 = (a: number, b: number) => lines[b]!.y - lines[a]!.y < 0.86 * lines[a]!.fs,
      more: Seg[] = [];
    if (k && !data[k - 1] && near1(k - 1, k)) more.push(...segs[k - 1]!);
    if (k + 1 < lines.length && !data[k + 1] && near1(k, k + 1)) more.push(...segs[k + 1]!);
    for (const s of more) {
      if (isProse(s.s) && s.s.length > 70) continue;
      const by = segs[k]!.filter((q) => q.x0 < s.x1 + 2 && q.x1 > s.x0 - 2);
      if (by.length) continue;
      justified.add(s);
      segs[k] = [...segs[k]!, s].sort((p, q) => p.x0 - q.x0);
    }
  }
}
/** A line of numbers that belongs to the headings: "2023" and "2024" over "H1", "H2", the rest of "May (n = 20)", or the "1" and "2" of "Year 1", "Year 2" over the line under the headings. */
function isHead(lines: Line[], segs: Seg[][], i: number, h: readonly Rule[]): boolean {
  const l = lines[i]!,
    s = segs[i]!,
    next = segs[i + 1],
    meets = (a: Seg, b: Seg) => a.x0 < b.x1 + 2 && a.x1 > b.x0 - 2,
    close = (a: number, b: number, most: number) => !!lines[a] && !!lines[b] && lines[b]!.y - lines[a]!.y < most * lines[a]!.fs;
  // Words, and then numbers under two of them or more.
  if (next && next.length > 1 && !next.some(valueSeg) && close(i, i + 1, 2.4) && close(i + 1, i + 2, 2.6) && isData(segs[i + 2]!)) {
    const under1 = segs[i + 2]!.filter(valueSeg),
      over1 = next.filter((q) => under1.some((z) => meets(q, z)));
    if (over1.length > 1 && s.filter(valueSeg).length <= over1.length) return true;
  }
  // Columns that are only numbered: "(1)", "(2)", "(3)", over rows with names.
  if (s.length > 1 && s.every((q, k) => q.s === `(${k + 1})`) && next && close(i, i + 1, 3) && isData(next) && next[0]!.x0 < s[0]!.x0 - l.fs)
    return true;
  // The line over this one, and the one over that where a heading of one line stands level with the middle of those of two.
  let up = segs[i - 1];
  if (!up || !close(i - 1, i, 1.6) || CAPTION.test(say(lines[i - 1]!.words)) || isData(up)) return false;
  if (segs[i - 2] && close(i - 2, i, 1.6) && !CAPTION.test(say(lines[i - 2]!.words)) && !isData(segs[i - 2]!)) up = [...up, ...segs[i - 2]!];
  // A bracket opened in the line over it is closed in this one.
  const shut = s.filter((q) => /^[^()]{0,40}\)/.test(q.s) && up.some((z) => meets(q, z) && z.s.lastIndexOf("(") > z.s.lastIndexOf(")")));
  if (shut.length && up.length > 1) return true;
  // The only line ruled under these numbers parts them from the rows, whose names start further left.
  const ruled = (a: number, b: number) =>
    !!lines[b] && h.some((r) => r.at > lines[a]!.y && r.at < lines[b]!.y && r.a < s[0]!.x0 && r.b > s.at(-1)!.x1 - 2 && r.b - r.a > 60);
  return (
    s.length > 1 &&
    s.every((q) => /^(?:\d{1,2}|(?:19|20)\d\d)$/.test(q.s) && up.some((z) => meets(q, z))) &&
    ruled(i, i + 1) &&
    !ruled(i - 1, i) &&
    !ruled(i + 1, i + 2) &&
    !!next &&
    isData(next) &&
    next[0]!.x0 < s[0]!.x0 - l.fs
  );
}
function openTables(lines: Line[], at: Sheet): Found[] {
  const out: Found[] = [],
    segs = lines.map((l) => spread(segsOf(l), l.fs)),
    { h, bands } = at.drawn;
  let from = 0;
  filled(lines, segs);
  besides(lines, segs);
  for (let i = 0; i < lines.length; i++) {
    if (!isData(segs[i]!) || CAPTION.test(say(lines[i]!.words)) || isHead(lines, segs, i, h)) continue;
    const fs = lines[i]!.fs,
      rows = [i];
    const words: Word[] = segs[i]!.flatMap((s) => s.words);
    // A name spread to both edges, or set beside the numbers, stands on its whole stretch and not on its words alone.
    const stretch = (k: number) => segs[k]!.flatMap((s): readonly Col[] => (justified.has(s) ? [s] : s.words));
    let cover = covered(stretch(i)),
      holes: (Col & { soft: boolean })[] = [];
    // A gap between two words that a justified name could have opened is soft: another row may show that the two are one cell.
    const gapsOf = (k: number) =>
      segs[k]!.slice(1).map((s, q) => {
        const p = segs[k]![q]!;
        return { x0: p.x1, x1: s.x0, soft: s.x0 - p.x1 < 1.6 * fs && !valueSeg(p) && !valueSeg(s) };
      });
    holes = gapsOf(i);
    const least = (lines[i]!.words[0]!.mono ? 1 : 0.42) * fs;
    let last = i,
      pitch = 0;
    for (let j = i + 1; j < lines.length; j++) {
      const l = lines[j]!,
        text = say(l.words),
        dy = l.y - lines[j - 1]!.y;
      if (dy > Math.max(3.4 * fs, 2.3 * pitch) || CAPTION.test(text) || OTHER.test(text) || Math.abs(l.fs - fs) > 0.25 * fs || j - last > 5) break;
      const left = gutters(cover).find((q) => q.x1 - q.x0 >= least);
      if (segs[j]!.length > 1 && left && within(l, cover[0]!.x0, left.x1)) segs[j] = [joined(segs[j]!)];
      if (segs[j]!.length < 2) {
        // A line across the columns is running text. One that stays inside a column is the rest of a cell, or the name of a group of rows.
        const one = segs[j]![0]!,
          across = gutters(cover).some((q) => q.x1 - q.x0 >= least && one.x0 < q.x0 && one.x1 > q.x1);
        if ((across && isProse(text)) || NOTE.test(text)) break;
        if (one.x0 > cover.at(-1)!.x1) break;
        continue;
      }
      let shut = false;
      const mineToo = segs[j]!.flatMap((s) => s.words),
        all = covered([...cover, ...stretch(j)]),
        g = strips(all, () => [...rows, j].map((q) => segs[q]!), least),
        mine = [...holes, ...gapsOf(j)].filter((q) => {
          const open = g.some(
            (z) => z.x0 < q.x1 && z.x1 > q.x0 && Math.min(z.x1, q.x1) - Math.max(z.x0, q.x0) >= Math.min(least, z.x1 - z.x0) * 0.95,
          );
          if (!open && !q.soft) shut = true;
          return open;
        });
      if (shut) break;
      // Words over what have been columns of numbers so far are the headings of another table.
      if (rows.length > 1 && !isData(segs[j]!)) {
        const cols = colsOf(
            words,
            rows.map((r) => segs[r]!),
            least,
          ),
          values = valuesOf(rows.map((r) => laid(lines[r]!, cols))),
          mineAt = laid(l, cols).text;
        const over = mineAt.filter((t, c) => values[c] && t && !isValue(t)).length,
          num = values.filter(Boolean).length;
        if (num > 1 && over >= Math.max(2, num / 2)) break;
      }
      cover = all;
      words.push(...mineToo);

      holes = mine.length > 600 ? holes : mine;
      if (last === j - 1) pitch = Math.max(pitch, dy);
      rows.push(j);
      last = j;
    }
    const cols = colsOf(
      words,
      rows.map((r) => segs[r]!),
      least,
    );
    // Names that stand beside the numbers and never on a line with them, as a name of two lines does with its numbers half way down.
    const beside = lines.slice(Math.max(from, i - 2), last + 3).flatMap((l, k, a) => {
      const s = segsOf(l),
        q = s[0]!;
      return s.length === 1 &&
        q.x1 < cols[0]!.x0 - least &&
        !isProse(q.s) &&
        !CAPTION.test(q.s) &&
        !NOTE.test(q.s) &&
        [a[k - 1], a[k + 1]].some((z) => z && Math.abs(z.y - l.y) < 0.95 * fs && z.words[0]!.x0 >= cols[0]!.x0 - 1)
        ? [q]
        : [];
    });
    if (beside.length && rows.every((r) => valueSeg(segs[r]![0]!)))
      cols.unshift({ x0: Math.min(...beside.map((q) => q.x0)), x1: Math.max(...beside.map((q) => q.x1)) });
    parted(lines, segs, rows, i, from, cols);
    if (cols.length < 2) continue;
    const top = lines[rows[0]!]!,
      x0 = cols[0]!.x0,
      x1 = cols.at(-1)!.x1,
      wideRule = (r: Rule) => Math.min(r.b, x1) - Math.max(r.a, x0) > (x1 - x0) * 0.6,
      full = near(
        h.filter(wideRule).map((r) => r.at),
        2.5,
      );
    const { heads, lead, loose } = over(lines, segs, i, from, cols, full, pitch);
    const rules = h.filter((r) => r.b - r.a > 6 && r.a > x0 - 8 && r.b < x1 + 30),
      headWords = heads.map((k) => lines[k]!);
    // The columns are as wide as the headings that stand over one of them alone.
    const made = heads.length ? headingOf(headWords, cols, rules, at.known) : { rows: [] as string[][], merged: [] as Merge[], doubt: false };
    pitch ||= Math.min(...rows.slice(1).map((r, k) => lines[r]!.y - lines[rows[k]!]!.y), 4 * fs) * (rows.length > 1 ? 1 : 0);
    // Headings that ran together over the first row of numbers.
    const above = lines[(lead[0] ?? i) - 1],
      run = above && (lead[0] ?? i) - 1 >= from ? say(above.words) : "",
      doubt =
        made.doubt ||
        // More headings than columns: two columns ran together, and which number is whose can't be told.
        (heads.length > 0 && segsOf(lines[heads.at(-1)!]!).filter((z, k, a) => !k || z.x0 - a[k - 1]!.x1 > 1.5 * fs).length > cols.length) ||
        (!heads.length &&
          !!run &&
          !CAPTION.test(run) &&
          !isProse(run) &&
          !/[.:;!?]$/.test(run) &&
          lines[lead[0] ?? i]!.y - above!.y < 1.7 * fs &&
          (cols.filter((c) => above!.words[0]!.x0 < c.x1 && above!.words.at(-1)!.x1 > c.x0).length > 2 ||
            (segsOf(above!).length > 1 && segsOf(above!).some((s) => cols.some((c, k) => k > 0 && s.x1 > c.x0 && s.x0 < cols[k - 1]!.x1))))) ||
        // A heading past the last column stands over cells still to be filled in: a form.
        (!heads.length &&
          !!run &&
          !CAPTION.test(run) &&
          !isProse(run) &&
          lines[lead[0] ?? i]!.y - above!.y < 2.2 * fs &&
          segsOf(above!).length > cols.length &&
          segsOf(above!).at(-1)!.x0 > x1 + fs) ||
        // A number printed over the end of the word before it: which column it stands in can't be told.
        rows.some((k) =>
          lines[k]!.words.some((w, q, a) => q > 0 && a[q - 1]!.x1 - w.x0 > 0.35 * fs && isValue(w.s) && /[A-Za-z]{3}/.test(a[q - 1]!.s)),
        );
    // The end: what wrapped off the last row still belongs to it.
    let end = last;
    for (let j = last + 1; j < lines.length && j <= last + 8; j++) {
      const l = lines[j]!,
        text = say(l.words),
        up = l.y - lines[j - 1]!.y,
        a = l.words[0]!.x0,
        b = l.words.at(-1)!.x1,
        c = colAt(cols, (a + b) / 2);
      if (full.some((y) => y > lines[j - 1]!.y && y < l.y - 0.2 * l.fs) || NOTE.test(text) || CAPTION.test(text) || Math.abs(l.fs - fs) > 0.06 * fs)
        break;
      if (a < cols[c]!.x0 - 0.3 * fs || b > Math.max(cols[c]!.x1 + 0.6 * fs, (cols[c + 1]?.x0 ?? 0) - 0.3 * fs)) break;
      // The name of a group left at the foot of the page, its rows on the next.
      const left = j === lines.length - 1 && c === 0 && up <= 1.2 * pitch && !isProse(text) && !/[.!?:;]$/.test(text);
      if (!left && (up > (pitch ? 1.75 : 1.4) * l.fs || (pitch && up > pitch * 0.93 && !/^[a-z(]/.test(text)))) break;
      end = j;
    }
    const inner = [...lead.map((k) => lines[k]!), ...lines.slice(i, end + 1)].map((l) => laid(l, cols)),
      values = valuesOf(rows.map((r) => laid(lines[r]!, cols))),
      edges = near(
        bands
          .filter((b) => Math.min(b.x1, x1) - Math.max(b.x0, x0) > (x1 - x0) * 0.6 && b.y1 - b.y0 < 80 && b.y1 > top.y - fs)
          .flatMap((b) => [b.y0, b.y1]),
        1.5,
      );
    const body = rowsOf(
      inner,
      cols,
      values,
      near(
        [...full, ...edges].filter((y) => y > lines[lead[0] ?? i]!.y && y < lines[end]!.y),
        2.5,
      ),
      at.known,
    );
    const cells = [...made.rows, ...body],
      plain = fontOf(inner.slice(1).flatMap((l) => l.cells.flat())),
      line = full.filter((y) => y > top.y && y < lines[end]!.y);
    const firstApart = fontOf(top.words) !== plain || (line.length === 1 && rows.length > 2 && line[0]! < lines[rows[1]!]!.y);
    const more = made.rows.length ? 0 : headCount(cells, [], (r) => r === 0 && firstApart);
    const used = [...heads, ...lead]
      .map((k) => lines[k]!)
      .concat(lines.slice(i, end + 1))
      .flatMap((l) => l.words);
    out.push({
      cells,
      heads: made.rows.length + more,
      merged: made.merged,
      box: { x0, x1, y0: (headWords[0] ?? top).y - fs, y1: lines[end]!.y + 0.3 * fs },
      cols,
      ruled: full.length > 1,
      parts: [{ page: at.page, took: new Set(piecesOf(used)) }],
      first: false,
      last: false,
      sure: made.rows.length > 0,
      mono: used.filter((w) => w.mono).length > used.length * 0.6,
      ...(doubt ? { doubt } : {}),
      ...(loose ? { loose } : {}),
    });
    i = end;
    from = end + 1;
  }
  return out;
}
/**
 * What stands over the first row of numbers: the lines of the headings, and the lines that belong to the rows under them, which are the first half of a
 * name that wrapped or the name of the first group of rows.
 */
function over(
  lines: Line[],
  segs: Seg[][],
  i: number,
  from: number,
  cols: Col[],
  rules: readonly number[],
  pitch: number,
): { heads: number[]; lead: number[]; loose?: number } {
  const got: number[] = [],
    first = cols[0]!,
    x1 = cols.at(-1)!.x1,
    inFirst = (s: Seg) =>
      s.x1 <= Math.max(first.x1 + 0.6 * s.words[0]!.fs, cols[1]!.x0 - 0.3 * s.words[0]!.fs) && s.x0 >= first.x0 - 0.6 * s.words[0]!.fs;
  let begun = false;
  for (let k = i - 1; k >= from && got.length < 10; k--) {
    const l = lines[k]!,
      next = lines[k + 1]!,
      s = (segs[k] = within(l, first.x0, cols[1]!.x0) ? [joined(cutAt(l, cols))] : cutAt(l, cols)),
      text = say(l.words),
      gap = next.y - l.y,
      ruled = rules.some((y) => y > l.y && y < next.y - 0.4 * next.fs),
      // Rows set wide apart have their headings as far from each other, though only one row stands on this page to show it.
      alike = s.length > 1 && begun && k + 2 <= i && gap < 2.6 * l.fs ? 1.05 * (lines[k + 2]!.y - next.y) : 0;
    if (CAPTION.test(text) || OTHER.test(text) || /^[\u2022\u25cf]/.test(text)) break;
    if (
      gap > Math.max((begun ? 1.95 : 3) * Math.max(l.fs, next.fs), s.length > 1 ? 1.15 * pitch : 0, alike) ||
      Math.abs(l.fs - next.fs) > 0.2 * next.fs
    )
      break;
    if (s.length === 1) {
      if (!inFirst(s[0]!) && (isProse(text) || (/[a-z]{2}[.:;!?]$/.test(text) && l.words.length > 2))) break;
      if (begun && (ruled || gap > 1.45 * l.fs) && inFirst(s[0]!)) break;
      if (/[a-z]{3}[.!?]$/.test(text) && begun) break;
    } else if (!fits(s, cols, l.fs)) break;
    else begun = true;
    begun ||= s[0]!.x0 > first.x1;
    got.unshift(k);
  }
  // A line that stands beside the first row, half a line over it, holds the first words of a cell that wrapped.
  const at = got.findLastIndex((k) => (segs[k]!.length > 1 || segs[k]![0]!.x0 > first.x1) && lines[i]!.y - lines[k]!.y >= 0.86 * lines[k]!.fs);
  if (at < 0) {
    const lead = got.filter((k) => inFirst(segs[k]![0]!) && lines[i]!.y - lines[k]!.y < 0.95 * lines[k]!.fs);
    // At the top of a page, the name of a group whose rows follow, if the table before goes on here.
    if (!lead.length && got.length === 1 && got[0] === 0 && inFirst(segs[0]![0]!) && !/[.!?:;]$/.test(say(lines[0]!.words)))
      return { heads: [], lead: got, loose: 1 };
    return { heads: [], lead };
  }
  let end = at;
  // The name of the first column on a line of its own under the others, over the line that parts the headings from the rows.
  if (
    end + 2 === got.length &&
    segs[got[end + 1]!]!.length === 1 &&
    rules.some((y) => y > lines[got[end + 1]!]!.y && y < lines[i]!.y) &&
    !rules.some((y) => y > lines[got[0]!]!.y && y < lines[got[end + 1]!]!.y) &&
    !got.slice(0, end + 1).some((k) => segs[k]![0]!.x0 < first.x1)
  )
    end++;
  while (end + 1 < got.length) {
    const a = lines[got[end]!]!,
      b = lines[got[end + 1]!]!,
      c = lines[got[end + 1]! + 1]!;
    if (b.y - a.y > 1.4 * b.fs || c.y - b.y < b.y - a.y + 0.1 * b.fs || rules.some((y) => y > a.y && y < b.y)) break;
    end++;
  }
  const heads = got.slice(0, end + 1);
  while (heads.length > 1) {
    const l = lines[heads[0]!]!,
      next = lines[heads[1]!]!,
      s = segs[heads[0]!]!;
    if (s.length > 1) break;
    const q = s[0]!,
      alone =
        q.x0 > first.x1 &&
        (cols.filter((c) => c.x1 > q.x0 && c.x0 < q.x1).length <= 1 || Math.abs((q.x0 + q.x1) / 2 - (cols[1]!.x0 + x1) / 2) < 2 * l.fs),
      wraps = inFirst(q) && next.y - l.y < 1.45 * l.fs && next.words[0]!.x0 < first.x1 && next.words[0]!.font === l.words[0]!.font;
    if (alone || wraps) break;
    heads.shift();
  }
  return { heads, lead: got.slice(end + 1) };
}
/** Each piece stands over the columns, and none lies between two of them reaching for neither. */
const fits = (s: Seg[], cols: readonly Col[], fs: number) =>
  s.filter((q) => cols.some((c) => q.x1 > c.x0 - 1.5 * fs && q.x0 < c.x1 + 1.5 * fs)).length >= s.length * 0.75 && !s.some((q) => isProse(q.s));
/** A column of numbers, by what its cells hold. */
const valuesOf = (rows: readonly Laid[]) =>
  (rows[0]?.text ?? []).map((_, c) => {
    const v = rows.map((r) => r.text[c]!).filter((s) => s && !isLost(s));
    return v.length > 0 && v.filter(numy).length >= v.length * 0.6;
  });
/** The strips wide enough to part two columns, and the narrow ones where a long name of one row all but reaches a wide number of another, if every row has room there. */
function strips(words: readonly Col[], rows: () => readonly Seg[][], least: number): Col[] {
  return gutters(words).filter(
    (q) =>
      q.x1 - q.x0 >= least ||
      (q.x1 - q.x0 > 0.3 &&
        rows().every((r) =>
          r.every(
            (s, k) =>
              !(s.x0 < q.x0 + 0.01 && s.x1 > q.x1 - 0.01) &&
              (k === 0 || r[k - 1]!.x1 > q.x0 + 0.01 || s.x0 < q.x1 - 0.01 || s.x0 - r[k - 1]!.x1 >= least),
          ),
        )),
  );
}
/** The columns: what stands between the strips left open. A strip that never showed as wide as the room between two cells counts only between numbers. */
function colsOf(words: readonly Word[], rows: readonly Seg[][], least: number): Col[] {
  const g = strips(words, () => rows, least),
    holes = rows.flatMap((r) => r.slice(1).map((s, k) => ({ x0: r[k]!.x1, x1: s.x0 })));
  const open = g.filter((q) => {
    if (holes.some((z) => z.x0 < q.x1 && z.x1 > q.x0)) return !rows.some((r) => r.some((s) => justified.has(s) && s.x0 < q.x0 && s.x1 > q.x1));
    const mid = (q.x0 + q.x1) / 2,
      by = rows
        .flatMap((r) => r.filter((s) => s.x0 < mid && s.x1 > mid))
        .map((s) => [s.words.filter((w) => w.x1 <= mid).at(-1), s.words.find((w) => w.x0 >= mid)] as const);
    return by.length > 1 && by.every(([a, b]) => a && b && numy(a.s) && numy(b.s) && !/^[(\u00b1[-]/.test(b.s));
  });
  const x0 = Math.min(...words.map((w) => w.x0)),
    x1 = Math.max(...words.map((w) => w.x1)),
    out: Col[] = [];
  let a = x0;
  for (const q of open) {
    out.push({ x0: a, x1: q.x0 });
    a = q.x1;
  }
  out.push({ x0: a, x1 });
  return out;
}

/* ---------------- a page in two columns ---------------- */

/** Two tables side by side: each with its own words over it, or its own ruled lines. */
function beside(lines: Line[], h: readonly Rule[]): Line[][] {
  const at: { x: number; k: number }[] = [];
  for (const [k, l] of lines.entries()) {
    const s = segsOf(l),
      q = s.findIndex((z, n) => n > 0 && CAPTION.test(z.s) && /^\S+\s+\S+\s*\S/.test(z.s));
    if (q > 0 && at.length < 12) at.push({ x: s[q]!.x0 - 0.5 * l.fs, k });
  }
  // A gap that stands out from the others in its line.
  for (const [k, l] of lines.entries()) {
    const s = segsOf(l);
    if (s.length < 4 || at.length >= 12) continue;
    const g = s.slice(1).map((q, n) => q.x0 - s[n]!.x1),
      n = g.indexOf(Math.max(...g)) + 1;
    if (n > 1 && n < s.length - 1 && g[n - 1]! > 4 * l.fs) at.push({ x: s[n]!.x0 - 0.5 * l.fs, k });
  }
  // Two ruled lines at one height with a gap between them, and no third: more are the lines under a table's own headings.
  if (h.length <= 400)
    for (const r of h) {
      const row = h.filter((q) => Math.abs(q.at - r.at) < 1.5),
        q = row.find((z) => z.a > r.b + 4);
      if (!q || row.length > 2) continue;
      const k = lines.findIndex((l) => l.y > r.at),
        x = (r.b + q.a) / 2;
      if (k > 0 && at.length < 24 && !at.some((z) => Math.abs(z.x - x) < 2 && z.k === k)) at.push({ x, k });
    }
  for (const { x, k } of at) {
    const apart = (l: Line) => {
        const p = l.words.findLast((w) => w.x0 < x),
          q = l.words.find((w) => w.x0 >= x);
        return !p || !q || (p.x1 < x && q.x0 - p.x1 > 0.7 * l.fs);
      },
      near1 = (a: number, b: number) => !!lines[a] && !!lines[b] && lines[b]!.y - lines[a]!.y < 3.2 * lines[a]!.fs;
    let a = k,
      b = k;
    if (!apart(lines[k]!)) continue;
    while (a > 0 && near1(a - 1, a) && apart(lines[a - 1]!)) a--;
    while (b + 1 < lines.length && near1(b, b + 1) && apart(lines[b + 1]!)) b++;
    const y0 = lines[a]!.y - lines[a]!.fs,
      y1 = lines[b]!.y + lines[b]!.fs,
      side = (left: boolean) =>
        lines
          .slice(a, b + 1)
          .map((l) => ({ ...l, words: l.words.filter((w) => w.x0 < x === left) }))
          .filter((l) => l.words.length),
      two = [side(true), side(false)],
      here = h.filter((r) => r.at > y0 && r.at < y1);
    if (here.some((r) => r.a < x - 6 && r.b > x + 6)) continue;
    // Each half is a table of its own, with its first column and its own headings.
    if (!two.every((s) => s.filter((l) => isData(segsOf(l))).length > 1)) continue;
    const words = two.map((s) => s.filter((l) => segsOf(l).length > 1).flatMap((l) => l.words)),
      named = two.every((s) => s.some((l) => CAPTION.test(say(l.words)))),
      own = two.every((_, n) =>
        here.some((r) => r.a < Math.min(...words[n]!.map((w) => w.x0)) + 6 && r.b > Math.max(...words[n]!.map((w) => w.x1)) - 6),
      );
    // Or a strip between them at least twice as wide as any inside them, with names, headings and numbers on both sides of it.
    const strip = (l: readonly Word[]) => Math.max(0, ...gutters(l).map((q) => q.x1 - q.x0)),
      wide1 = Math.min(...words[1]!.map((w) => w.x0)) - Math.max(...words[0]!.map((w) => w.x1)),
      each = two.every((s) => {
        const m = s.map((l) => segsOf(l)).filter((q) => q.length > 1);
        return (
          m.length > 2 &&
          m[0]!.length > 2 &&
          !m[0]!.some(valueSeg) &&
          m.slice(1).every((q) => !valueSeg(q[0]!) && q.slice(1).filter(valueSeg).length > 1)
        );
      });
    if (!named && !own && !(each && wide1 > 4 * lines[k]!.fs && wide1 > 2 * Math.max(...words.map(strip)))) continue;
    return [lines.slice(0, a), ...two, ...beside(lines.slice(b + 1), h)].filter((l) => l.length);
  }
  return [lines];
}
/** Lines of a page set in two columns are read a column at a time. The rest of the page stays as it is. */
export function zones(lines: Line[], h: readonly Rule[]): Line[][] {
  const words = lines.flatMap((l) => l.words);
  if (lines.length < 12) return [lines];
  const x0 = Math.min(...words.map((w) => w.x0)),
    x1 = Math.max(...words.map((w) => w.x1)),
    wide1 = x1 - x0,
    at = new Array<number>(Math.floor(wide1 / 3) + 1).fill(0),
    a = Math.ceil(at.length * 0.3),
    b = Math.floor(at.length * 0.7);
  // The strip between the two columns is where the fewest words stand.
  for (const w of words) for (let k = Math.max(a, Math.ceil((w.x0 - x0 + 1) / 3)); k <= b && x0 + k * 3 < w.x1 - 1; k++) at[k]!++;
  const few = Math.min(...at.slice(a, b + 1));
  let best = [0, 0];
  for (let k = a, run = 0; k <= b; k++) {
    run = at[k] === few ? run + 1 : 0;
    if (run > best[1]!) best = [k - (run - 1) / 2, run];
  }
  if (few > lines.length * 0.3 || best[1]! * 3 < 5) return [lines];
  const x = x0 + best[0]! * 3;
  const out: Line[][] = [],
    crosses = (l: Line) =>
      l.words.some((w) => w.x0 < x - 1 && w.x1 > x + 1) ||
      l.words.some((w, k) => k > 0 && w.x1 > x + 1 && l.words[k - 1]!.x0 < x - 1 && w.x0 - l.words[k - 1]!.x1 < 0.7 * l.fs);
  let i = 0;
  while (i < lines.length) {
    let j = i;
    const over = crosses(lines[i]!);
    while (j < lines.length && crosses(lines[j]!) === over) j++;
    const run = lines.slice(i, j);
    i = j;
    const side = (left: boolean) => run.map((l) => ({ ...l, words: l.words.filter((w) => w.x1 <= x + 1 === left) })).filter((l) => l.words.length),
      prose = (l: Line[], wide2: number) =>
        l.filter((q) => q.words.length >= 4 && isProseLine(q) && q.words.at(-1)!.x1 - q.words[0]!.x0 > 0.6 * wide2).length;
    const L = over ? [] : side(true),
      Rr = over ? [] : side(false),
      p = prose(L, x - x0),
      q = prose(Rr, x1 - x);
    const spanned = h.some((r) => r.a < x - 12 && r.b > x + 12 && r.at > run[0]!.y - 20 && r.at < run.at(-1)!.y + 20);
    const lettered = (l: Line[]) => l.filter((z) => /[A-Za-z]{2}/.test(segsOf(z)[0]!.s)).length >= l.length * 0.6;
    if (!over && ((p >= 4 && q >= 4) || (!spanned && p + q >= 8 && Math.min(L.length, Rr.length) >= 3 && lettered(L) && lettered(Rr)))) {
      // A table as wide as the page inside the two columns, marked off by its own lines.
      const ys = h.filter((r) => r.a < x - 12 && r.b > x + 12 && r.at > run[0]!.y && r.at < run.at(-1)!.y).map((r) => r.at),
        [a, b] = ys.length > 1 ? [Math.min(...ys), Math.max(...ys)] : [Infinity, -Infinity],
        mid = run.filter((l) => l.y > a && l.y < b);
      out.push(
        L.filter((l) => !(l.y > a && l.y < b)),
        Rr.filter((l) => !(l.y > a && l.y < b)),
        ...(mid.length ? [mid] : []),
      );
    } else if (out.at(-1) && whole.has(out.at(-1)!)) out.at(-1)!.push(...run);
    else {
      whole.add(run);
      out.push(run);
    }
  }
  return out;
}
const whole = new WeakSet<Line[]>();
const isProseLine = (l: Line) => l.words.filter((w) => /^[a-z]{2,}[,.;)]?$/.test(w.s)).length >= l.words.length * 0.4;

/* ---------------- what isn't a table ---------------- */

const COVER =
    /^(?:student|candidate|module|unit|course|programme|supervisor|tutor|lecturer|word ?count|submission|date (?:of|due|submitted)|due|deadline|centre|academic year|name|title|declaration|signature|signed|email|department|faculty|school|level|assignment|version|author)\b/i,
  MARKS = /\b(?:marks?|grades?|weighting|max(?:imum)?|awarded|points|score) ?(?:available|awarded|allocated|possible|out of|\(?%?\)?)?$/i,
  CRITERIA = /^(?:criteri(?:on|a)|assessment|marking|section|question|component|learning outcomes?)\b/i;
/** Whether these cells are readings and not something else laid out in columns. */
export function isTable(t: Found): boolean {
  const { cells, heads } = t,
    head = cells.slice(0, heads),
    body = cells.slice(heads).filter((r) => r.some(Boolean)),
    k = cells[0]?.length ?? 0,
    rows = body.filter((r) => r.filter(Boolean).length > 1);
  if (k < 2 || k > 40 || rows.length < 2 || t.doubt) return false;
  const col = (c: number) => body.map((r) => r[c]!).filter((s) => s && !isLost(s)),
    value = Array.from({ length: k }, (_, c) => {
      const v = col(c);
      return v.length > 1 && v.filter(numy).length >= v.length * 0.6;
    }),
    names = Array.from({ length: k }, (_, c) =>
      cells
        .slice(0, heads)
        .map((r) => r[c]!)
        .join(" ")
        .trim(),
    ),
    readings = value.flatMap((v, c) => (v && c > 0 ? [c] : [])),
    longest = Math.max(...body.flat().map((s) => s.length));
  if (!readings.length) {
    // Words beside years are a line of events. Words alone are a list of answers, where the same few come again and again.
    if (
      t.ruled &&
      heads &&
      rows.length > 2 &&
      col(0).length === body.length &&
      col(0).every((s) => isYear(s) || (numy(s) && /(?:19|20)\d\d/.test(s)))
    )
      return true;
    if (!t.ruled || !heads || longest > 60 || rows.length < 5) return false;
    return Array.from({ length: k }, (_, c) => c).some((c) => {
      const v = col(c).map((s) => s.toLowerCase().replace(/\s*[(,;:].*$/, ""));
      return c > 0 && v.length >= 5 && new Set(v).size > 1 && new Set(v).size <= v.length / 2 && v.every((s) => s.length <= 24);
    });
  }
  const label = !value[0];
  // Contents: names against pages that only go up.
  const lastCol = col(k - 1),
    pages = lastCol.map(Number);
  if (
    label &&
    readings.length === 1 &&
    lastCol.length > 2 &&
    pages.every((p, i) => Number.isInteger(p) && p > 0 && (!i || p >= pages[i - 1]!)) &&
    (body.some((r) => /\.{4,}|(?:\. ){4,}|\u2026{2,}/.test(r.join(" "))) ||
      body.filter((r) =>
        /^(?:\d+(?:\.\d+)*\.?\s|chapter|appendix|appendices|introduction|references|bibliography|abstract|conclusions?|figure|table|discussion|method|results)/i.test(
          r[0]!,
        ),
      ).length >=
        body.length * 0.5 ||
      /\b(?:page|pg)\b/i.test(names[k - 1]!))
  )
    return false;
  if (body.filter((r) => /\.{5,}|(?:\. ){5,}/.test(r.join(" "))).length > body.length / 2) return false;
  // A cover sheet.
  if (label && body.filter((r) => COVER.test(r[0]!)).length >= Math.max(2, body.length * 0.4) && k <= 4 && readings.length === 1) return false;
  // A marking grid: what is marked, out of how much, and long words or blanks beside it.
  if (names.some((s) => CRITERIA.test(s)) && readings.every((c) => MARKS.test(names[c]!)) && (longest > 60 || readings.length < k - 1)) return false;
  // The answers a questionnaire offers, the same on every line.
  if (readings.every((c) => new Set(col(c)).size === 1) && readings.length > 1 && rows.length > 1) return false;
  // Numbered lines: equations with "(3)" at the end, a list of sources, a program.
  if (
    readings.length === 1 &&
    col(readings[0]!).every((s, i) => new RegExp(`^[(\\[]?(?:\\d+\\.)?${i + 1}[)\\]]?$`).test(s) || /^\(\d+(?:\.\d+)*[a-z]?\)$/.test(s)) &&
    col(readings[0]!).some((s) => /[()[\]]/.test(s))
  )
    return false;
  const text = body.map((r) => r.join(" "));
  if (
    text.filter((s) => /[;{}]\s*$|^\s*(?:#|\/\/|import |def |for |if |return\b|library\()|<-|\w\(.*\)\s*$|==|\+=/.test(s) && /[=({;<#]/.test(s))
      .length >
      text.length * 0.3 &&
    !t.ruled
  )
    return false;
  if (text.filter((s) => /\s=\s/.test(s)).length > text.length * 0.5) return false;
  // Matrices set in an equation, whose tall brackets are drawn in pieces, and lines numbered down the side.
  if (cells.some((r) => r.some((s) => /[\uf8e0-\uf8ff\u239b-\u23ad]/.test(s)))) return false;
  if (!heads && !t.caption && !t.ruled) {
    if (body.some((r) => r.some((s) => /(?:^|\s)=(?:\s|$)/.test(s)))) return false;
    if (readings.length === 1 && [1, 5].some((by) => col(readings[0]!).every((s, i) => s === String((i + 1) * by)))) return false;
  }
  if (!heads) {
    // Numbers with nothing over them are the marks along a graph, or a matrix.
    if (!label || (!t.caption && rows.length < 3)) return false;
    if (longest > 60) return false;
  }
  // Marks along an axis: evenly spaced, row upon row.
  const flat = rows.map((r) => r.filter(numy).map((s) => Number(s.replace(/\u2212/g, "-").replace(/,/g, "")))),
    even = flat.filter(
      (r) => r.length > 2 && r.every((v, i) => Number.isFinite(v) && (i < 2 || Math.abs(v - 2 * r[i - 1]! + r[i - 2]!) < 1e-6)) && r[1] !== r[0],
    ).length;
  if (even >= rows.length * 0.8 && !t.ruled && even > 1 && !t.caption) return false;
  // Whether each number column holds one number to a cell.
  const doubled = readings.filter((c) => {
    const v = col(c),
      two = v.filter((s) => {
        const w = s.split(" ");
        return w.length > 1 && w.every((q) => numy(q) && /^[^([]*\d/.test(q)) && !/^\D?\d{1,3}(?: \d{3})+(?:[.,]\d+)?%?$/.test(s);
      }).length;
    return two > 0;
  });
  if (doubled.length) return false;
  // Running text that happened to line up.
  if (!t.ruled && body.filter((r) => r.some((s) => isProse(s) && s.length > 70)).length > body.length * 0.4) return false;
  if (!head.length) return true;
  return names.filter((s) => s.length > 120).length === 0;
}

/* ---------------- a whole document ---------------- */

const digits = (s: string) => s.replace(/\d+/g, "#").toLowerCase();
/** Running titles and page numbers: at the top or the foot of the page, and the same on another page but for the number. */
function furniture(pages: { lines: Line[]; way: number }[][]): Set<Line> {
  const out = new Set<Line>(),
    seen = new Map<string, { l: Line; p: number }[]>();
  pages.forEach((ways, p) => {
    for (const { lines, way } of ways) {
      // Headings that stand close over rows of numbers, each over a cell of them, are a table's own, said again at the top of every page it runs to.
      const own = lines.slice(0, 3).findIndex((l, k) => {
          const s = segsOf(l),
            n = lines
              .slice(k + 1, k + 4)
              .findIndex((q, j) => isData(segsOf(q)) && lines.slice(k, k + j + 1).every((z, i) => lines[k + i + 1]!.y - z.y < 2.2 * z.fs)),
            under = n < 0 ? [] : segsOf(lines[k + 1 + n]!);
          return s.length > 1 && !isData(s) && s.every((q) => under.some((z) => q.x0 < z.x1 + l.fs && q.x1 > z.x0 - l.fs));
        }),
        edge = [...lines.slice(0, own < 0 ? 3 : own), ...lines.slice(-3)];
      for (const l of new Set(edge)) {
        const s = say(l.words);
        if (/^(?:page\s*)?[-\u2013\s]*\d{1,3}[-\u2013\s]*(?:(?:of|\/)\s*\d{1,3})?$|^page \d+\b/i.test(s) && (l === lines[0] || l === lines.at(-1)))
          out.add(l);
        const k = `${way}|${Math.round(l.y / 4)}|${digits(s)}`;
        seen.set(k, [...(seen.get(k) ?? []), { l, p }]);
      }
    }
  });
  for (const g of seen.values())
    if (new Set(g.map((q) => q.p)).size > 1 && !g.some((q) => segsOf(q.l).filter(valueSeg).length > 1)) for (const q of g) out.add(q.l);
  return out;
}
const OVER_PAGE = /^\s*[([]?(?:table )?cont(?:inue[sd]|['\u2019]d|\.)? (?:on|over|to)\b.{0,30}$/i;
const CONTINUED = /\b(?:cont(?:inued|['\u2019]?d|\.)?)\b/i;
/** The words over a table, or under it, that name it. */
function captionOf(t: Found, lines: Line[], taken: Set<Line>): { text: string; lines: Line[] } | null {
  const mid = (t.box.x0 + t.box.x1) / 2,
    by = (l: Line) => l.words.at(-1)!.x1 > t.box.x0 - 6 && l.words[0]!.x0 < t.box.x1 + 6 && (l.words[0]!.x0 < mid || l.words.length < 12),
    over = lines.filter((l) => l.y < t.box.y0 + 0.7 * l.fs && by(l)).slice(-6),
    beneath = lines.filter((l) => l.y > t.box.y1 && by(l)).slice(0, 4);
  const at = over.findLastIndex((l) => CAPTION.test(say(l.words)) && !taken.has(l)),
    under1 = beneath.findIndex((l) => CAPTION.test(say(l.words)) && !taken.has(l));
  const run = (l: Line[], k: number, most: number): Line[] => {
    const got = [l[k]!];
    for (let q = k + 1; q < l.length && got.length < most; q++) {
      const p = l[q - 1]!;
      if (l[q]!.y - p.y > 1.7 * p.fs || (got.length > 1 && Math.abs(l[q]!.fs - p.fs) > 0.5) || t.parts[0]!.took.has(l[q]!.words[0]!.i)) break;
      got.push(l[q]!);
    }
    return got;
  };
  const up = at >= 0 ? run(over, at, over.length) : null,
    reach = up && at + up.length === over.length,
    down = under1 >= 0 && under1 <= 1 ? run(beneath, under1, 3) : null;
  const a = up && reach ? t.box.y0 - up.at(-1)!.y : up ? 40 + t.box.y0 - up.at(-1)!.y : Infinity,
    b = down ? down[0]!.y - down[0]!.fs - t.box.y1 : Infinity;
  if (a === Infinity && b === Infinity) return null;
  const pick = a <= b + 4 ? up! : down!;
  if (pick === down) {
    // Under a table, the caption ends where its sentence does.
    const k = pick.findIndex((l) => /[.!?]$/.test(say(l.words)) || l.words.at(-1)!.x1 < t.box.x1 - 60);
    if (k >= 0) pick.length = k + 1;
  }
  return { text: say(pick.flatMap((l) => l.words)).slice(0, 300), lines: pick };
}
/** Two parts of one table: the first ends its page, the second starts the next, and their columns stand in the same places. */
function goesOn(a: Found, b: Found): boolean {
  if (b.parts[0]!.page !== a.parts.at(-1)!.page + 1 || !a.last || !b.first || a.cols.length !== b.cols.length) return false;
  const c = b.caption,
    no = (s?: string) =>
      CAPTION.exec(s ?? "")?.[0]
        .replace(/[^\dA-Za-z.]/g, "")
        .replace(/\.$/, "")
        .toLowerCase();
  if (c && !CONTINUED.test(c) && no(c) !== no(a.caption)) return false;
  const top = (t: Found) =>
    t.cells
      .slice(0, t.heads)
      .map((r) => r.join("|"))
      .join("||");
  if (b.heads && a.heads) return top(a) === top(b);
  const shift = b.cols[0]!.x0 - a.cols[0]!.x0;
  return b.cols.every((q, i) => {
    const p = a.cols[i]!;
    return Math.min(Math.abs(q.x0 - shift - p.x0), Math.abs(q.x1 - shift - p.x1), Math.abs((q.x0 + q.x1 - p.x0 - p.x1) / 2 - shift)) < 9;
  });
}

const count = (r: readonly string[]) => r.filter(Boolean).length;
function cutOff(end: readonly string[], more: readonly string[][]): boolean {
  const first = more[0]!;
  if (
    count(first) > count(end) / 2 ||
    first.some((s, c) => s && !end[c]) ||
    count(first) >= Math.max(...(more.length > 1 ? more.slice(1) : [end]).map(count))
  )
    return false;
  return /^[a-z(&,/]/.test(first.find(Boolean) ?? "") || (count(first) > 1 && !first.some((s) => numy(s) && !/^[-+\u2212\u2013(\u00b1]/.test(s)));
}

export type PdfText = {
  /** The words of the whole file, line by line. */ text: string;
  /** The same without the tables that were read. */ rest: string;
  tables: { raw: RawTable; grid: Grid }[];
};
const MOST_TABLES = 24,
  MOST_CELLS = 200;
/** The words a document holds, by which one cut at the end of a line is known again. "-" stands among them where the document cuts its words so. */
function wordsKnown(items: Item[][], cuts: boolean): Set<string> {
  const text = items.flat().map((i) => (i.str ?? "").toLowerCase()),
    halfAt = (s: string) => /[a-z]{2,40}[-\u2010]\s?$/.exec(s.slice(-50)),
    out = new Set(text.flatMap((s) => s.slice(0, s.length - (halfAt(s)?.[0].length ?? 0)).match(/[a-z]{3,}/g) ?? [])),
    cut = items.flatMap((l) =>
      l.flatMap((i, k) => {
        const a = halfAt((i.str ?? "").toLowerCase()),
          b = a && /^\s*([a-z]{2,40})/.exec((l.slice(k + 1, k + 9).find((q) => q.str?.trim())?.str ?? "").slice(0, 60).toLowerCase());
        return a && b ? [[a[0].replace(/[^a-z]/g, ""), b[1]!] as const] : [];
      }),
    );
  if (cuts || cut.some(([a, b]) => out.has(a + b) && !out.has(a))) out.add("-");
  return out;
}
/** Where a graph stands on its page, in fractions of it from the top left: its own words are no table. */
export type InGraph = { page: number; box: readonly [number, number, number, number] };
/** The pieces of text that stand inside a graph. */
function lettering(items: Item[], page: Page, p: number, graphs: readonly InGraph[]): Set<number> {
  const here = graphs.filter((g) => g.page === p),
    out = new Set<number>();
  if (!here.length || !page.getViewport) return out;
  const v = page.getViewport({ scale: 1 }),
    m = v.transform;
  items.forEach((it, i) => {
    const t = it.transform;
    if (!t || !it.str?.trim()) return;
    const k = (it.width ?? 0) / 2 / (Math.hypot(t[0]!, t[1]!) || 1),
      [x, y] = [t[4]! + t[0]! * k, t[5]! + t[1]! * k],
      a = (m[0]! * x + m[2]! * y + m[4]!) / v.width,
      b = (m[1]! * x + m[3]! * y + m[5]!) / v.height;
    if (here.some(({ box: q }) => a > q[0] - 0.003 && a < q[2] + 0.003 && b > q[1] - 0.003 && b < q[3] + 0.003)) out.add(i);
  });
  return out;
}
/** Everything a PDF says: its words, and its tables. */
export async function readPages(pdf: Pdf, OPS: Ops, file: string, graphs: readonly InGraph[] = []): Promise<PdfText> {
  const items: Item[][] = [],
    pages: { lines: Line[]; way: number }[][] = [],
    held: Page[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = (await pdf.getPage(p)) as Page,
      got = (await page.getTextContent()).items.filter((i) => typeof (i as Item).str === "string") as Item[];
    items.push(got);
    held.push(page);
    pages.push(wordsOf(got).flatMap((w, way) => (w.length ? [{ lines: linesOf(w), way }] : [])));
  }
  const by = (await pdf.getMetadata?.().catch(() => null)) as { info?: { Creator?: string; Producer?: string } } | null | undefined,
    known = wordsKnown(items, /\bTeX|TeX\b|typst/i.test(`${by?.info?.Creator} ${by?.info?.Producer}`)),
    apart = furniture(pages),
    found: Found[] = [];
  for (const [p, ways] of pages.entries()) {
    let list: { fnArray: ArrayLike<number>; argsArray: ArrayLike<unknown> } | null = null;
    for (const { lines: all, way } of ways) {
      const lines = all.filter((l) => !apart.has(l));
      if (!lines.some((l) => segsOf(l).length > 1)) continue;
      list ??= await held[p]!.getOperatorList();
      found.push(...pageTables(lines, { page: p + 1, drawn: drawnOf(list, OPS, way), known }));
    }
  }
  for (const t of found) {
    const before = (pages[t.parts[0]!.page - 2]?.[0]?.lines ?? []).filter((l) => !apart.has(l));
    if (t.first && !t.heads) stranded(t, before, known);
    if (t.first && !t.caption) t.caption = hanging(before);
  }
  const whole: Found[] = [];
  for (const t of found) {
    const a = whole.at(-1);
    if (a && goesOn(a, t)) {
      const more = t.cells.slice(a.heads ? t.heads : 0),
        end = a.cells.at(-1)!;
      // A row the page break cut in two: the rest of it stands first on the next page, with most of its cells empty.
      if (more.length && cutOff(end, more)) a.cells[a.cells.length - 1] = end.map((s, c) => wrapped([s, more[0]![c]!], known));
      a.cells.push(...(a.cells.at(-1) === end ? more : more.slice(1)));
      a.parts.push(...t.parts);
      a.last = t.last;
    } else {
      if (t.loose) t.cells.splice(t.heads, t.loose);
      whole.push(t);
    }
  }
  const tables: PdfText["tables"] = [],
    lettered = items.map((l, p) => lettering(l, held[p]!, p + 1, graphs)),
    gone = lettered.map((s) => new Set(s)),
    parts = new Set<string>();
  for (const t of whole) {
    // What was looked at and left alone (a calendar, a scale to ring, headings that ran together) isn't read again line by line, where less is known of it.
    const rows = t.cells.slice(t.heads).filter((q) => q.filter(Boolean).length > 1).length;
    if (t.doubt || (rows > 2 && (t.heads > 0 || t.cols.length > 3 || (t.cols.length > 2 && t.cells.every((r) => r.every(numy)))) && !isTable(t)))
      for (const q of t.parts) q.took.forEach((i) => gone[q.page - 1]!.add(i));
    if (!isTable(t) || tables.length >= MOST_TABLES) continue;
    if (t.parts.every((q) => q.took.size > 0 && [...q.took].every((i) => lettered[q.page - 1]!.has(i)))) continue;
    for (const q of t.parts) q.took.forEach((i) => gone[q.page - 1]!.add(i));
    const made = shaped(t, file, parts);
    tables.push(made);
  }
  const ends = items.map((l) => lineEnds(l, known)),
    lines = (l: Item[], p: number, out: Set<number>) =>
      l
        .map((i, k) => (out.has(k) ? "" : i.str!) + (i.hasEOL ? (out.has(k) ? "\n" : (ends[p]!.get(k) ?? "\n")) : ""))
        .join("")
        .replace(/-\u0000/g, "");
  return {
    text: items.map((l, p) => lines(l, p, new Set())).join("\n\n"),
    rest: items.map((l, p) => lines(l, p, gone[p]!)).join("\n\n"),
    tables,
  };
}
/** What stands between two lines of a page where it isn't a new line: a space, where a sentence ran on because its next word had no room, and nothing where a word was cut in two. */
function lineEnds(items: Item[], known: Set<string>): Map<number, string> {
  type Run = { x0: number; x1: number; y: number; fs: number; s: string; end: number; gaps: boolean; first: number };
  const runs: Run[] = [];
  let run: Run | null = null;
  items.forEach((it, k) => {
    const t = it.transform;
    if (it.str?.trim() && t && Math.abs(t[1]!) < 0.03 * Math.abs(t[0]!)) {
      const x0 = t[4]!,
        x1 = x0 + (it.width ?? 0),
        fs = Math.hypot(t[2]!, t[3]!);
      if (!run)
        run = {
          x0,
          x1,
          y: t[5]!,
          fs,
          s: "",
          end: -1,
          gaps: false,
          first: ((it.width ?? 0) / it.str.length) * (it.str.trim().split(/\s/)[0]!.length + 1),
        };
      else {
        run.gaps ||= x0 - run.x1 > 1.6 * fs;
        run.x1 = Math.max(run.x1, x1);
      }
      run.s += it.str;
    } else if (run && it.str) run.s += it.str;
    if (it.hasEOL && run) {
      run.end = k;
      runs.push(run);
      run = null;
    }
  });
  if (run) runs.push(run);
  const steps = runs
      .slice(1)
      .flatMap((b, k) => (runs[k]!.y - b.y > 0.8 * b.fs && runs[k]!.y - b.y < 3 * b.fs ? [runs[k]!.y - b.y] : []))
      .sort((a, b) => a - b),
    lead = steps[steps.length >> 1] ?? 0,
    out = new Map<number, string>();
  for (let k = 0; k + 1 < runs.length; k++) {
    const a = runs[k]!,
      b = runs[k + 1]!,
      dy = a.y - b.y;
    if (a.gaps || b.gaps || dy < 0.8 * a.fs || dy > lead * 1.08 || Math.abs(a.fs - b.fs) > 0.4 || Math.abs(a.x0 - b.x0) > 3.2 * a.fs) continue;
    if (
      a.s.trim().split(/\s+/).length < 5 ||
      /^\s*(?:[\u2022\u25cf\u25aa*\u2013-]|\(?\d{1,2}[.)]\s|\(?[a-z][.)]\s)/.test(b.s) ||
      CAPTION.test(b.s) ||
      OTHER.test(b.s)
    )
      continue;
    const right = Math.max(...runs.slice(Math.max(0, k - 12), k + 13).flatMap((q) => (Math.abs(q.x0 - b.x0) < 3.2 * a.fs && !q.gaps ? [q.x1] : [])));
    if (a.x1 + b.first < right - 0.1 * a.fs) continue;
    const cut = /([A-Za-z]{2,})[-\u2010\u00ad]$/.exec(a.s.trimEnd()),
      next = /^\s*([a-z]+)/.exec(b.s)?.[1];
    out.set(a.end, cut && next && known.has((cut[1]! + next).toLowerCase()) ? "\u0000" : cut ? "" : " ");
  }
  return out;
}
/** The tables of one page, each with the words that name it. */
function pageTables(lines: Line[], at: Sheet): Found[] {
  const got = gridTables(lines, at),
    inGrid = new Set(got.flatMap((t) => [...t.parts[0]!.took])),
    free = lines.map((l) => ({ ...l, words: l.words.filter((w) => !inGrid.has(w.i)) })).filter((l) => l.words.length);
  const split = zones(free, at.drawn.h).flatMap((z) => beside(z, at.drawn.h));
  for (const z of split) if (z.length) got.push(...openTables(z, at));
  got.sort((a, b) => a.box.y0 - b.box.y0 || a.box.x0 - b.box.x0);
  const taken = new Set<Line>(),
    inTables = new Set(got.flatMap((t) => [...t.parts[0]!.took])),
    outside = split
      .flat()
      .filter((l) => !l.words.every((w) => inTables.has(w.i)))
      .sort((a, b) => a.y - b.y);
  return got.filter((t) => {
    // A graph's own lettering stands among its curves.
    const slopes = at.drawn.slopes.filter((q) => q.x > t.box.x0 && q.x < t.box.x1 && q.y > t.box.y0 && q.y < t.box.y1).length;
    if (slopes > 12 && slopes > t.cells.length) return false;
    const c = captionOf(t, outside, taken);
    if (c) {
      c.lines.forEach((l) => taken.add(l));
      t.caption = c.text;
    } else if (!t.caption) t.over = overIt(t, outside);
    const mine = new Set(c?.lines ?? []);
    t.first = !outside.some((l) => l.y < t.box.y0 && !mine.has(l)) && !got.some((q) => q !== t && q.box.y1 <= t.box.y0);
    t.last =
      !outside.some((l) => l.y > t.box.y1 && !mine.has(l) && !NOTE.test(say(l.words)) && !OVER_PAGE.test(say(l.words))) &&
      !got.some((q) => q !== t && q.box.y0 >= t.box.y1);
    return t.cells.length > t.heads + 1 || t.first || t.last;
  });
}
/** The headings left behind at the foot of the page before, with the words that name the table over them. */
function stranded(t: Found, before: Line[], known: Set<string>): void {
  const l = before.slice(-6),
    k = l.findLastIndex((q) => CAPTION.test(say(q.words))),
    own = l.slice(k + 1);
  if (k < 0 || !own.length || own.some((q) => isData(segsOf(q)) || !fits(cutAt(q, t.cols), t.cols, q.fs))) return;
  if (!own.some((q) => cutAt(q, t.cols).length > 1)) return;
  const made = headingOf(own, t.cols, [], known);
  if (made.doubt) return;
  t.cells = [...made.rows, ...t.cells];
  t.heads = made.rows.length;
  t.merged = made.merged;
  delete t.loose;
  t.caption ??= say(l[k]!.words);
  t.parts.unshift({ page: t.parts[0]!.page - 1, took: new Set(piecesOf(own.flatMap((q) => q.words))) });
}
/** The caption left behind at the foot of the page before. */
function hanging(before: Line[]): string | undefined {
  const l = before.slice(-4),
    k = l.findLastIndex((q) => CAPTION.test(say(q.words)));
  return k < 0 || l.slice(k).some((q, i, a) => segsOf(q).length > 2 || (i > 0 && q.y - a[i - 1]!.y > 1.7 * q.fs))
    ? undefined
    : say(l.slice(k).flatMap((q) => q.words));
}
/**
 * A Word file's words without its tables, which are read cell by cell, and the words that name each of them. The tables come as they stand in the
 * page mammoth makes of the file, and in the bare words every paragraph of a cell is a line.
 */
export function outOfText(text: string, tables: readonly string[]): { rest: string; captions: (string | undefined)[] } {
  const lines = text.split("\n"),
    bare = (s: string) => s.replace(/\s+/g, ""),
    thin = lines.map(bare),
    captions: (string | undefined)[] = [],
    taken = new Set<number>();
  let from = 0;
  for (const t of tables) {
    const want = bare(t);
    let at = -1,
      end = -1;
    for (let i = from; i < lines.length && want && end < 0; i++) {
      if (!thin[i] || !want.startsWith(thin[i]!)) continue;
      let got = 0,
        k = i;
      while (k < lines.length && got < want.length && want.startsWith(thin[k]!, got)) got += thin[k++]!.length;
      if (got === want.length) [at, end] = [i, k];
    }
    if (end < 0) {
      captions.push(undefined);
      continue;
    }
    const said = (step: 1 | -1, k: number, most: number) => {
      const out: number[] = [];
      for (; k >= 0 && k < lines.length && out.length < most; k += step) if (thin[k]) out.push(k);
      return out;
    };
    const over = said(-1, at - 1, 3),
      named = over.find((k) => CAPTION.test(lines[k]!) && !taken.has(k)) ?? said(1, end, 1).find((k) => CAPTION.test(lines[k]!));
    if (named !== undefined) taken.add(named);
    captions.push(named !== undefined ? squash(lines[named]!).slice(0, 300) : over[0] !== undefined ? lineOver(lines[over[0]]!) : undefined);
    for (let k = at; k < end; k++) lines[k] = "";
    from = end;
  }
  return { rest: lines.join("\n"), captions };
}
/** "table 3" out of "Table 3. Mean pain score". */
export const numberOf = (caption?: string): string | undefined =>
  CAPTION.exec(caption ?? "")?.[0]
    .trim()
    .replace(/[\s:.)|\u2013-]+$/, "")
    .toLowerCase();
/** The sentence that stands over a table with no caption: "Temperature in \u00b0C at noon on the first of each month." */
function overIt(t: Found, lines: Line[]): string | undefined {
  const over = lines.filter((l) => l.y < t.box.y0 + 0.7 * l.fs && l.words.at(-1)!.x1 > t.box.x0 && l.words[0]!.x0 < t.box.x1).slice(-5);
  let k = over.length - 1;
  if (k < 0 || t.box.y0 - over[k]!.y > 4 * over[k]!.fs) return undefined;
  while (k > 0 && over[k]!.y - over[k - 1]!.y < 1.5 * over[k]!.fs) k--;
  return lineOver(say(over.slice(k).flatMap((l) => l.words)));
}
/** A table as the rest of the engine holds one, and its cells as the person sees them. */
function shaped(t: Found, file: string, parts: Set<string>): { raw: RawTable; grid: Grid } {
  const caption = t.caption ?? t.over,
    no = numberOf(caption),
    page = t.parts[0]!.page;
  let part = no ?? `page ${page}`;
  for (let k = 2; parts.has(part); k++) part = no ? `${no} on page ${page}${k > 2 ? `, ${k - 1}` : ""}` : `page ${page}, table ${k}`;
  parts.add(part);
  const from: RawTable["from"] = { kind: "doc-table", file, part },
    width = t.cells[0]!.length,
    top = t.cells
      .slice(0, t.heads)
      .map((r, i) =>
        r.map(
          (s, c) =>
            s || (t.merged.find((m) => m.r0 === i && c > m.c0 && c <= m.c1) ? r[t.merged.find((m) => m.r0 === i && c > m.c0 && c <= m.c1)!.c0]! : ""),
        ),
      ),
    head = Array.from({ length: width }, (_, c) =>
      t.heads ? [...new Set(top.map((r) => r[c]!).filter(Boolean))].join(" / ") : c ? `Column ${c + 1}` : "",
    );
  return {
    raw: { from, head, rows: t.cells.slice(t.heads), ...(caption ? { caption } : {}) },
    grid: {
      name: `${file}, ${part}`,
      from,
      cells: t.cells.slice(0, MOST_CELLS),
      at: t.cells.slice(0, MOST_CELLS).map((_, i) => i + 1),
      n: t.cells.length,
      ...(t.merged.length ? { merged: t.merged } : {}),
      ...(caption ? { caption } : {}),
    },
  };
}
