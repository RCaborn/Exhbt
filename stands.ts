import { isGap, squash } from "./num";
import type { Grid } from "./read";
import { whenOf } from "./when";
import { cellNumbers, type Written } from "./written";

/**
 * Where every number of a table stands: the names at the side of its row and the headings over its column,
 * however the sheet was laid out. Two heading rows, joined cells, a name over a block of rows, a name typed
 * once for several rows, two tables side by side, a title, a note beside the numbers. Nothing is tidied:
 * a table is read here only to say which names belong to which number.
 */
export type Spot = { r: number; c: number; raw: string; w: Written[] };
/** One row's numbers, or one column's. */
export type Row = {
  g: Grid;
  way: "row" | "col";
  spots: Spot[];
  /** Its own names: the words at the side of a row, or the heading over a column. */
  names: string[];
  /** What it stands in: the block's name, the table's title, the sheet. */
  near: string[];
  /** Each spot's names the other way: the headings over it, or the words at its side and over its block. */
  at: string[][];
  /** Rows that add up or average the others: "TOTAL", "mean Flat". */
  sum?: boolean;
};

const TOTAL = /^(?:grand |sub ?)?(?:totals?|sum|overall|averages?|mean|median|all|both|everyone|combined)\b/i;
export const isSum = (names: string[]) => names.some((n) => TOTAL.test(n.trim()));

/** The table's cells read once: which are numbers, which are words, which rows are headings. */
export class Laid {
  readonly R: number; readonly C: number;
  readonly num: Written[][][]; readonly text: boolean[][];
  /** Heading rows: they name what is under them and hold no reading. */
  readonly head: boolean[];
  /** The first row of the stretch each row is in: a stretch ends at a blank row. */
  readonly from: number[];
  constructor(readonly g: Grid) {
    const cells = g.cells; this.R = cells.length; this.C = Math.max(0, ...cells.map((r) => r.length));
    this.num = cells.map((r) => Array.from({ length: this.C }, (_, c) => (r[c] ? cellNumbers(r[c]!, g.comma) : [])));
    this.text = cells.map((r, i) => Array.from({ length: this.C }, (_, c) => !!r[c]?.trim() && !this.num[i]![c]!.length && !isGap(r[c]!)));
    this.from = []; for (let r = 0; r < this.R; r++) this.from.push(r > 0 && g.at[r]! - g.at[r - 1]! <= 1 ? this.from[r - 1]! : r);
    this.head = Array.from({ length: this.R }, () => false); for (let r = 0; r < this.R; r++) this.head[r] = this.isHead(r);
  }
  cell(r: number, c: number): string { return squash(this.g.cells[r]?.[c] ?? ""); }
  private filled(r: number): number[] { return this.g.cells[r]!.flatMap((c, i) => (c.trim() ? [i] : [])); }
  /** Numbers in this column under row r, before the next row of words. */
  private under(r: number, c: number): boolean { for (let k = r + 1; k < Math.min(this.R, r + 40); k++) if (this.num[k]![c]?.length) return true; return false; }
  private isHead(r: number): boolean {
    const f = this.filled(r), nums = f.filter((c) => this.num[r]![c]!.length), words = f.filter((c) => this.text[r]![c]!); if (r === this.R - 1) return false;
    if (!nums.length) return words.length === f.length && f.some((c) => this.under(r, c) || this.under(r, c + 1) || this.under(r, c + 2)) && this.g.cells.slice(r + 1).some((_, k) => this.num[r + 1 + k]!.some((w) => w.length));
    // Names that are numbers: years, or steps going one way, with nothing of its own at the side.
    const v = nums.map((c) => this.num[r]![c]![0]!.v), up = v.every((x, i) => i === 0 || x > v[i - 1]!), down = v.every((x, i) => i === 0 || x < v[i - 1]!), years = v.every((x) => Number.isInteger(x) && x >= 1500 && x <= 2100), first = f[0]!, top = r === 0 || this.from[r] === r || this.head[r - 1]!;
    if (nums.length < 2 || !nums.every((c) => this.under(r, c))) return false; const bare = this.num[r]![0]!.length > 0;
    if (years && !bare) return top || !this.g.cells.slice(this.from[r]!, r).some((_, k) => this.head[this.from[r]! + k]);
    if (!top || !up && !down || bare) return false;
    // The first row under a row of headings is a reading, unless its side is blank as a second heading row's is.
    const over = r > this.from[r]! && this.head[r - 1]! && nums.some((c) => this.text[r - 1]![c]!); return over ? !this.cell(r, 0) && first > 0 && nums.some((c) => this.cell(r - 1, 0) !== "" || this.text[r - 1]![c]!) && !this.fills(r) : r + 1 < this.R && (this.text[r + 1]![0]! || !this.cell(r + 1, 0)) && (this.text[r]![0]! || !this.cell(r, 0));
  }
  /** The blank at the side stands for the name above it, typed once for several rows. */
  private fills(r: number): boolean { return r > 0 && !this.head[r - 1]! && !!this.cell(r - 1, 0); }

  /** The heading cell that covers a column in a heading row: its own, one joined across it, or the nearest to the left when the columns between are blank. */
  over(h: number, c: number): { s: string; from: number; to: number } | null {
    const own = this.cell(h, c); if (own) { const m = this.joined(h, c); return { s: own, from: m?.c0 ?? c, to: m?.c1 ?? c }; }
    const m = this.joined(h, c); if (m) { const s = this.cell(m.r0, m.c0); return s ? { s, from: m.c0, to: m.c1 } : null; }
    if (this.g.merged?.length) return null; // the sheet says which cells are joined, and this one isn't
    for (let k = c - 1; k >= 0; k--) if (this.cell(h, k)) { let to = k; while (to + 1 < this.C && !this.cell(h, to + 1)) to++; return k > 0 || this.filled(h).length === 1 ? { s: this.cell(h, k), from: k, to } : null; }
    return null;
  }
  private joined(r: number, c: number) { return this.g.merged?.find((m) => r >= m.r0 && r <= m.r1 && c >= m.c0 && c <= m.c1); }

  /** The headings over a cell, nearest first; the names of the block it stands in; and the titles above. */
  above(r: number, c: number): { heads: { s: string; from: number; to: number }[]; block?: string; titles: string[] } {
    const heads: { s: string; from: number; to: number }[] = [], titles: string[] = []; let block: string | undefined;
    for (let h = r - 1; h >= 0; h--) {
      if (!this.head[h]) continue;
      const f = this.filled(h), o = this.over(h, c), wide = o ? o.to - o.from + 1 : 0, alone = f.length === 1;
      if (heads.length && !this.head[h + 1]! && h + 1 < r) break; // another table's headings
      if (alone && (f[0] === 0 || wide > 2 && wide >= this.C - 2 || !o)) { const s = this.cell(h, f[0]!); if (!block && !heads.length) block = s; else titles.push(s); continue; }
      if (o) { if (o.s && !heads.some((q) => q.s === o.s)) heads.push(o); }
    }
    return { heads, ...(block ? { block } : {}), titles };
  }
  /** Columns with nothing in them in this stretch of rows part two tables side by side. */
  gutter(r: number): boolean[] {
    const a = this.from[r]!; let b = a; while (b + 1 < this.R && this.from[b + 1] === a) b++;
    const rows = Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((q) => this.filled(q).length > 1);
    return Array.from({ length: this.C }, (_, c) => rows.length > 0 && rows.every((q) => !this.cell(q, c) || !!this.joined(q, c) && this.joined(q, c)!.c0 !== c));
  }
  /** The names at the side of a cell: words to its left in its own table, a name typed once above, or the number a row goes by. */
  side(r: number, c: number, gut = this.gutter(r)): { own: string[]; soft: string[] } {
    let a = c; while (a > 0 && !gut[a - 1]) a--;
    const own: string[] = [], soft: string[] = [], look = (from: number, to: number) => { for (let k = from; k < to; k++) { const s = this.cell(r, k); if (!s) continue; if (this.text[r]![k]) own.push(s); else if (this.num[r]![k]!.length && !soft.length) soft.push(s); } };
    look(a, c);
    // A blank column may stand between the names and their numbers.
    if (!own.length && a > 0) { let b = a; while (b > 0 && gut[b - 1]) b--; let q = b; while (q > 0 && !gut[q - 1]) q--; if (!soft.length || this.text[r]![q]) look(q, b); }
    // A name typed once, over the rows it holds for.
    for (let k = a; k < c && k < a + 2; k++) if (!this.cell(r, k)) { const m = this.joined(r, k); for (let h = r - 1; h >= (m ? m.r0 : this.from[r]!); h--) { if (this.head[h]) break; const s = this.cell(h, k); if (s && !isSum([s])) { (this.text[h]![k] ? own : soft).push(s); break; } } }
    if (!own.length) for (let k = c + 1; k < this.C && !gut[k]; k++) if (this.text[r]![k] && this.cell(r, k).length < 40) { soft.push(this.cell(r, k)); break; }
    return { own, soft };
  }
}

/** Every row and column of a table that holds numbers, with their names on both sides. */
export function rowsOf(g: Grid): Row[] {
  const L = new Laid(g), out: Row[] = [], place = [g.caption, g.from.part && g.from.kind === "sheet" ? g.from.part : "", g.name.replace(/\.[a-z]{2,5}\b.*$/i, "").replace(/[_-]+/g, " ")].filter((s): s is string => !!s);
  const gut = Array.from({ length: L.R }, (_, r) => L.gutter(r)), top = new Map<string, ReturnType<Laid["above"]>>(), over = (r: number, c: number) => { const k = `${r}|${c}`; let v = top.get(k); if (!v) top.set(k, (v = L.above(r, c))); return v; };
  const spot = (r: number, c: number): Spot => ({ r, c, raw: L.cell(r, c), w: L.num[r]![c]! });
  const cols = new Map<number, { s: Spot; names: string[]; block?: string }[]>();
  for (let r = 0; r < L.R; r++) {
    if (L.head[r]) continue;
    // One table's part of the row at a time.
    for (let a = 0; a < L.C; a++) {
      if (gut[r]![a] || a > 0 && !gut[r]![a - 1]) continue; let b = a; while (b + 1 < L.C && !gut[r]![b + 1]) b++;
      const list = Array.from({ length: b - a + 1 }, (_, k) => a + k).filter((c) => L.num[r]![c]!.length); if (!list.length) continue;
      const last = L.side(r, list[list.length - 1]!, gut[r]!), first = L.side(r, list[0]!, gut[r]!), names = [...new Set([...first.own, ...last.own.filter((s) => s.length < 40), ...first.soft, ...last.soft.slice(0, 1)])], up = list.map((c) => over(r, c));
      const block = up.map((u) => u.block).find(Boolean), titles = [...new Set(up.flatMap((u) => u.titles))].slice(0, 4), heads = up.map((u) => u.heads.map((h) => h.s));
      // A heading that covers all of this part names the part, as "Drama studio" over its own Before and After does.
      const all = up[0]!.heads.filter((h) => h.to > h.from && up.every((u) => u.heads.some((q) => q.s === h.s && q.from === h.from))).map((h) => h.s), sum = isSum(names.slice(0, 2));
      out.push({ g, way: "row", spots: list.map((c) => spot(r, c)), names, near: [...(block ? [block] : []), ...all, ...titles, ...place], at: heads.map((h) => h.filter((s) => !all.includes(s))), ...(sum ? { sum } : {}) });
      // "North: Before, After | South: Before, After": each heading over several columns is a row of its own too.
      const parts = new Map<string, number[]>(); up.forEach((u, i) => { const h = u.heads.find((q) => q.to > q.from && !all.includes(q.s)); if (h) parts.set(`${h.from}|${h.s}`, [...(parts.get(`${h.from}|${h.s}`) ?? []), i]); });
      if (parts.size > 1) for (const [k, ix] of parts) if (ix.length > 1) { const s = k.slice(k.indexOf("|") + 1); out.push({ g, way: "row", spots: ix.map((i) => spot(r, list[i]!)), names: [s], near: [...names, ...(block ? [block] : []), ...titles, ...place], at: ix.map((i) => heads[i]!.filter((x) => x !== s)), ...(sum ? { sum } : {}) }); }
      list.forEach((c, i) => { const n = L.side(r, c, gut[r]!); cols.set(c, [...(cols.get(c) ?? []), { s: spot(r, c), names: [...n.own, ...n.soft], ...(block ? { block } : {}) }]); void i; });
      a = b;
    }
  }
  for (const [c, all] of cols) {
    // What stands over every one of its numbers names the column. What stands over some of them names those.
    const put = (part: typeof all, near: string[]) => {
      const heads = part.map((q) => over(q.s.r, c).heads.map((h) => h.s)), common = heads[0]!.filter((h) => heads.every((x) => x.includes(h))), titles = [...new Set(part.flatMap((q) => over(q.s.r, c).titles))].slice(0, 4);
      out.push({ g, way: "col", spots: part.map((q) => q.s), names: common.length ? common : [...new Set(heads.flat())].slice(0, 4), near: [...near, ...titles, ...place], at: part.map((q, i) => [...q.names, ...(q.block ? [q.block] : []), ...heads[i]!.filter((h) => !common.includes(h))]) });
    };
    put(all, []);
    // Under several headings, a stretch at a time: the same column may hold two things.
    const by = new Map<string, typeof all>(); for (const q of all) { const k = `${L.from[q.s.r]}|${over(q.s.r, c).heads.map((h) => h.s).join("|")}|${q.block ?? ""}`; by.set(k, [...(by.get(k) ?? []), q]); }
    if (by.size > 1) for (const part of by.values()) if (part.length > 1 && part.length < all.length) put(part, part[0]!.block ? [part[0]!.block] : []);
  }
  return out;
}
/** A name that is a day, a month or a year, for putting a row of them in order. */
export const isWhen = (s: string) => !!whenOf(s);
