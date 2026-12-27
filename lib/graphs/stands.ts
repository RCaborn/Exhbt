import { wordsOf } from "./alike";
import { isGap, squash } from "./num";
import type { Grid } from "./read";
import { cellNumbers, type Clock, type Written } from "./written";

/**
 * Where every number of a table stands: the names at the side of its row, the headings over its column, the
 * name of the block it is in and the titles above, however the sheet was laid out. Two heading rows, joined
 * cells, a name typed once for several rows, two tables side by side, notes beside the numbers. Nothing is
 * tidied and nothing is dropped: a table is read here only to say which names belong to which number.
 */
export type Spot = {
  /** The table, by its place in the list, and the cell in it, counted from 0. */
  g: number;
  r: number;
  c: number;
  raw: string;
  /** The cell's own number first, then any other it holds: 14 and 67% in "14 (67%)". */
  w: Written[];
  /** The words at the side of its row, its own first. */
  side: string[];
  /** The headings over its column, nearest first. */
  heads: string[];
  /** The name typed over the block of rows it stands in. */
  block?: string;
  /** The titles typed over its own part of the sheet, nearest first. */
  titles: string[];
  /** A total or an average of the other rows, or of the other columns. */
  sum: boolean;
  /** It only counts the rows, 1, 2, 3 down the side of a list, or it is a name: week 4, plot 7. */
  index?: boolean;
};

const TOTAL = /^(?:grand |sub ?)?(?:totals?|sum|overall|averages?|mean|median|all|both|everyone|combined)\b/i;
export const isSum = (names: string[]) => names.some((n) => TOTAL.test(n.trim()));
const NOTE = /^[(*†]|^(?:nb|note|source|key)\b|[.!?]$/i;

/** "Table 1. Records meeting each standard": the 1 numbers the table, and names nothing in it. */
const unnumbered = (s: string): string => s.replace(/^\s*(?:table|tab\.|figure|fig\.?|chart|graph)\s*\d+[a-z]?\s*(?:[.:)\u2013-]\s*)?/i, "");
/** A table's cells read once: which are numbers, which are words, which rows are headings. */
export class Sheet {
  readonly R: number;
  readonly C: number;
  readonly num: Written[][][];
  readonly text: boolean[][];
  /** Rows of names over the numbers below them. */
  readonly head: boolean[];
  /** Columns and rows of numbers that are names too: weeks, angles, sites called 1 to 8. */
  readonly nameCols: number[];
  readonly nameRows: number[];
  readonly spots: Spot[] = [];
  /** Its caption, its sheet's name, its file's, and a title over the whole of it: true of every number in it. */
  readonly place: string[];
  private readonly from: number[];
  private readonly rows = new Map<string, Spot[]>();
  private readonly cols = new Map<number, Spot[]>();
  private readonly by = new Map<string, Spot>();
  private readonly parts = new Map<number, boolean[]>();
  /** `names` are the lists of names the numbers go by: a row or a column of numbers that holds most of one list is taken as names. */
  constructor(
    readonly g: Grid,
    readonly index: number,
    names: string[][] = [],
    clock?: Clock,
  ) {
    const cells = g.cells;
    this.R = cells.length;
    this.C = Math.max(0, ...cells.map((r) => r.length));
    this.num = cells.map((r) => Array.from({ length: this.C }, (_, c) => (r[c] ? cellNumbers(r[c]!, g.comma, clock) : [])));
    this.text = cells.map((r, i) => Array.from({ length: this.C }, (_, c) => !!r[c]?.trim() && !this.num[i]![c]!.length && !isGap(r[c]!)));
    this.from = [];
    for (let r = 0; r < this.R; r++) this.from.push(r > 0 && g.at[r]! - g.at[r - 1]! <= 1 ? this.from[r - 1]! : r);
    this.place = [
      g.caption && unnumbered(g.caption),
      g.from.part && g.from.kind === "sheet" ? g.from.part : "",
      g.name.replace(/\.[a-z]{2,5}\b.*$/i, "").replace(/[_-]+/g, " "),
    ].filter((s): s is string => !!s);
    // Codes such as "H10" are told by a bare number only under a heading that starts the same way: Hedge, 10.
    const wanted = names
      .map((l) => {
        const at = l.flatMap((n) => {
          const w = wordsOf(n).filter((q) => q.n !== undefined);
          return w.length === 1 ? [{ n: w[0]!.n!, code: w[0]!.code ? n.trim()[0]!.toLowerCase() : "" }] : [];
        });
        return { n: [...new Set(at.map((x) => x.n))], code: at.every((x) => x.code && x.code === at[0]!.code) ? (at[0]?.code ?? "") : "" };
      })
      .filter((l) => l.n.length > 1);
    // Most of the list is there, and there is little else. The best of the columns is meant, or both when two hold as much.
    const holds = (list: Written[][], title: string[], most: number): number =>
      Math.max(
        0,
        ...wanted.map(({ n: l, code }) => {
          if (code && !title.some((t) => t.trim().toLowerCase().startsWith(code))) return 0;
          const at = list.flatMap((w) => (w.length ? [Math.abs(w[0]!.v)] : [])),
            v = new Set(at),
            n = l.filter((x) => v.has(Math.abs(x))).length;
          return n >= 2 && n >= l.length * 0.6 && at.filter((x) => l.some((y) => Math.abs(y) === x)).length >= at.length * most ? n / l.length : 0;
        }),
      );
    const best = (f: number[]): number[] => {
      const top = Math.max(0, ...f);
      return f.flatMap((x, k) => (x > 0 && x >= top - 1e-9 ? [k] : []));
    };
    this.nameCols = best(
      Array.from({ length: this.C }, (_, c) =>
        holds(
          this.num.map((r) => r[c]!),
          cells.slice(0, 6).map((r) => r[c] ?? ""),
          0.6,
        ),
      ),
    );
    this.nameRows = best(Array.from({ length: this.R }, (_, r) => (r < this.R - 1 ? holds(this.num[r]!, cells[r]!.slice(0, 2), 0.75) : 0)));
    this.head = Array.from({ length: this.R }, () => false);
    for (let r = 0; r < this.R; r++) this.head[r] = this.isHead(r);
    // "None" at the side of a row is its name; under a heading it is a gap.
    for (let c = 0; c < this.C; c++)
      if (
        this.text.some((r, k) => r[c] && !this.head[k]) &&
        !this.g.cells.some((r, k) => !this.head[k] && r.slice(0, c).some((x) => x.trim()) && r[c]?.trim())
      )
        for (let r = 0; r < this.R; r++) if (!this.num[r]![c]!.length && /^[A-Za-z]{2}/.test(this.cell(r, c))) this.text[r]![c] = true;
    // "None, 0.1%, 0.5%" and "18-34, 35-64, 65+": a first column with a word among its numbers holds names.
    for (let c = 0; c < this.C; c++) {
      if (this.nameCols.includes(c) || (c > 0 && this.g.cells.some((r, k) => !this.head[k] && r[c - 1]?.trim() && r[c]?.trim()))) continue;
      let words = 0,
        all = 0;
      for (let r = 0; r < this.R; r++)
        if (!this.head[r] && this.cell(r, c) && this.num[r]!.slice(c + 1).some((w) => w.length)) {
          if (isSum([this.cell(r, c)])) continue;
          all++;
          if (
            (!this.num[r]![c]!.length && /[A-Za-z]{2}/.test(this.cell(r, c))) ||
            /\d\s?[-\u2013]\s?\d|^[<>\u2264\u2265]\s?\d|\d\+$/.test(this.cell(r, c))
          )
            words++;
        }
      if ((words > 0 && words < all && all > 1) || (words > 1 && words === all && this.num.some((r, k) => !this.head[k] && r[c]!.length > 0)))
        this.nameCols.push(c);
    }
    this.lay();
    // A title over every number says whose none of them is.
    const [a, ...rest] = this.spots;
    for (const t of a ? [...a.titles, ...(a.block ? [a.block] : [])] : [])
      if (rest.length && rest.every((p) => p.titles.includes(t) || p.block === t)) {
        this.place.push(t);
        for (const p of this.spots) {
          p.titles = p.titles.filter((x) => x !== t);
          if (p.block === t) delete p.block;
        }
      }
  }
  cell(r: number, c: number): string {
    return squash(this.g.cells[r]?.[c] ?? "");
  }
  spot(r: number, c: number): Spot | undefined {
    return this.by.get(`${r}|${c}`);
  }
  /** The other numbers of its row, in its own table, and of its column. */
  row(s: Spot): Spot[] {
    return this.rows.get(`${s.r}|${this.part(s.r, s.c)[0]}`) ?? [];
  }
  col(s: Spot): Spot[] {
    return this.cols.get(s.c) ?? [];
  }

  private filled(r: number): number[] {
    return this.g.cells[r]!.flatMap((c, i) => (c.trim() ? [i] : []));
  }
  /** Numbers in this column under row r. */
  private under(r: number, c: number): boolean {
    for (let k = r + 1; k < Math.min(this.R, r + 40); k++) if (this.num[k]![c]?.length) return true;
    return false;
  }
  /** Most of what stands under row r in this column, up to the next blank row, is numbers. */
  private mostly(r: number, c: number): boolean {
    let n = 0,
      all = 0;
    for (let k = r + 1; k < this.R && this.from[k] === this.from[r] && k < r + 40; k++)
      if (this.cell(k, c)) {
        all++;
        if (this.num[k]![c]!.length) n++;
      }
    return n > 0 && n >= all * 0.6;
  }
  private isHead(r: number): boolean {
    if (r === this.R - 1) return false;
    if (this.nameRows.includes(r)) return true;
    const f = this.filled(r),
      nums = f.filter((c) => this.num[r]![c]!.length);
    if (!nums.length) return f.some((c) => this.text[r]![c]!) && f.some((c) => [0, 1, 2].some((k) => this.under(r, c + k)));
    // The way a notebook prints a table: the names across with nothing before them, then the name of the rows on a line of its own.
    if (
      !this.cell(r, 0) &&
      f.length > 1 &&
      r + 2 < this.R &&
      this.filled(r + 1).join() === "0" &&
      this.text[r + 1]![0]! &&
      this.cell(r + 2, 0) &&
      this.num[r + 2]!.slice(1).some((w) => w.length)
    )
      return true;
    // "Time on phone, n, 7 hrs+, %": words over columns of numbers, and a name or two that starts with one.
    const top = r === 0 || this.from[r] === r || this.head[r - 1]!,
      over = f.filter((c) => c > 0 && this.text[r]![c]! && this.mostly(r, c));
    if (
      top &&
      over.length >= (r > 0 && this.head[r - 1]! && this.text[r]![0]! ? 2 : 1) &&
      nums.every((c) => this.mostly(r, c)) &&
      over.length >= nums.length / 4
    )
      return true;
    // Years along the top.
    const v = nums.map((c) => this.num[r]![c]![0]!.v),
      years =
        nums.length > 1 &&
        v.every((x, i) => Number.isInteger(x) && x >= 1500 && x <= 2100 && (i === 0 || Math.abs(x - v[i - 1]!) <= 25)) &&
        new Set(v).size === v.length;
    return years && nums.every((c) => this.under(r, c)) && !this.num[r]![0]!.length && top;
  }
  private joined(r: number, c: number) {
    return this.g.merged?.find((m) => r >= m.r0 && r <= m.r1 && c >= m.c0 && c <= m.c1);
  }
  /** The heading that covers a column in a heading row: its own, one joined across it, or the nearest to the left when the cells between are blank. */
  private over(h: number, c: number): string | null {
    const own = this.cell(h, c);
    if (own) return own;
    const m = this.joined(h, c);
    if (m) return this.cell(m.r0, m.c0) || null;
    if (this.g.merged?.length) return null; // the sheet says which cells are joined, and this one isn't
    for (let k = c - 1; k >= 0; k--) if (this.cell(h, k)) return k > 0 || this.filled(h).length === 1 ? this.cell(h, k) : null;
    return null;
  }
  /** The headings over a cell, the name of its block, and the titles above. */
  private above(r: number, c: number): { heads: string[]; block?: string; titles: string[] } {
    const heads: string[] = [],
      titles: string[] = [];
    let block: string | undefined,
      gap = false;
    for (let h = r - 1; h >= 0; h--) {
      if (!this.head[h]) {
        gap = true;
        continue;
      }
      const f = this.filled(h),
        s = this.cell(h, f[0]!);
      if (f.length === 1) {
        if (heads.length) {
          if (gap) break;
          titles.push(s);
          continue;
        }
        if ((f[0]! > c && h > 0) || (f[0]! > 0 && f[0]! < this.part(r, c)[0])) continue; // it stands over another table
        if (!block) {
          if (NOTE.test(s) || s.length > 60) {
            if (!gap) titles.push(s);
          } else {
            block = s;
            gap = false;
          }
        } else if (!gap) titles.push(s);
        continue;
      }
      if (heads.length && gap) break; // the headings of the table above
      const o = this.over(h, c);
      if (o && !heads.includes(o)) {
        heads.push(o);
        gap = false;
      }
    }
    return { heads, ...(block ? { block } : {}), titles: titles.map(unnumbered).filter(Boolean).slice(0, 4) };
  }
  /** Columns with nothing in them, in this stretch of rows, part two tables side by side. */
  private gutter(r: number): boolean[] {
    const a = this.from[r]!,
      had = this.parts.get(a);
    if (had) return had;
    let b = a;
    while (b + 1 < this.R && this.from[b + 1] === a) b++;
    const rows = Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((q) => this.filled(q).length > 1);
    const out = Array.from({ length: this.C }, (_, c) => rows.length > 0 && rows.every((q) => !this.cell(q, c)));
    this.parts.set(a, out);
    return out;
  }
  private part(r: number, c: number): [number, number] {
    const g = this.gutter(r);
    let a = c,
      b = c;
    while (a > 0 && !g[a - 1]) a--;
    while (b + 1 < this.C && !g[b + 1]) b++;
    return [a, b];
  }
  /** The words at the side of a cell: to its left in its own table, a name typed once above, or to its right when there are none. */
  private beside(r: number, c: number): string[] {
    const g = this.gutter(r),
      [a] = this.part(r, c),
      out: string[] = [],
      look = (from: number, to: number) => {
        for (let k = from; k < to; k++) if (this.text[r]![k]) out.push(this.cell(r, k));
      };
    look(a, c);
    for (let k = a; k < c; k++)
      if (this.cell(r, k)) {
        if (this.num[r]![k]!.length && /[A-Za-z]{3}/.test(this.cell(r, k))) out.unshift(this.cell(r, k));
        break;
      } // "More than 3 hours"
    // A blank column may stand between the names and their numbers.
    if (!out.length && a > 0) {
      let b = a;
      while (b > 0 && g[b - 1]) b--;
      let q = b;
      while (q > 0 && !g[q - 1]) q--;
      if (!this.num[r]!.slice(a, c).some((w) => w.length)) look(q, b);
    }
    // A name typed once, over the rows it holds for.
    for (let k = a; k < c && k < a + 2; k++)
      if (!this.cell(r, k)) {
        const m = this.joined(r, k);
        for (let h = r - 1; h >= (m ? m.r0 : this.from[r]!); h--) {
          if (this.head[h]) break;
          const s = this.cell(h, k);
          if (s && this.text[h]![k]) {
            if (!isSum([s])) out.push(s);
            break;
          }
        }
      }
    if (!out.length)
      for (let k = c + 1; k < this.C && !g[k]; k++)
        if (this.text[r]![k] && this.cell(r, k).length < 40) {
          out.push(this.cell(r, k));
          break;
        }
    for (const k of this.nameCols) if (k !== c && this.cell(r, k)) out.push(this.cell(r, k));
    return [...new Set(out)];
  }
  /** Columns that number the rows: 1, 2, 3 and on. */
  private counted(c: number): boolean {
    let last = NaN,
      up = 0,
      all = 0;
    for (let r = 0; r < this.R; r++) {
      const w = this.num[r]![c]!;
      if (!w.length || this.head[r]) continue;
      all++;
      if (w[0]!.v === last + 1 || (all === 1 && (w[0]!.v === 1 || w[0]!.v === 0))) up++;
      last = w[0]!.v;
    }
    return all >= 5 && up >= all * 0.9;
  }
  private lay(): void {
    const index = Array.from({ length: this.C }, (_, c) => this.counted(c));
    for (let r = 0; r < this.R; r++)
      for (let c = 0; c < this.C; c++) {
        const w = this.num[r]![c]!;
        if (!w.length) continue;
        const up = this.above(r, c),
          side = this.beside(r, c),
          s: Spot = {
            g: this.index,
            r,
            c,
            raw: this.cell(r, c),
            w,
            side,
            heads: up.heads,
            ...(up.block ? { block: up.block } : {}),
            titles: up.titles,
            sum: isSum(side.slice(0, 1)) || isSum(up.heads.slice(0, 1)),
            ...(index[c] || this.nameCols.includes(c) || this.nameRows.includes(r) ? { index: true } : {}),
          };
        this.spots.push(s);
        this.by.set(`${r}|${c}`, s);
        const k = `${r}|${this.part(r, c)[0]}`,
          a = this.rows.get(k),
          b = this.cols.get(c);
        if (a) a.push(s);
        else this.rows.set(k, [s]);
        if (b) b.push(s);
        else this.cols.set(c, [s]);
      }
  }
}
