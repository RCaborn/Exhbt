import { squash } from "./num";
import { isReading } from "./heads";

/**
 * Two tables on one sheet that aren't one: a second list to the right of the first, with an empty column between them, a heading of its own and another number of rows. Read as
 * one they are a table whose last rows are half empty. Two of the same headings, or two that run down side by side to the same row, are left to be read together.
 */
const at = (r: readonly string[] | undefined, c: number): string => squash(r?.[c] ?? ""),
  /** The rows from the first to the last that hold anything between two columns. */
  held = (rows: readonly string[][], a: number, b: number): number[] =>
    rows.flatMap((r, k) => (Array.from({ length: b - a }, (_, i) => a + i).some((c) => at(r, c)) ? [k] : [])),
  cells = (r: readonly string[] | undefined, a: number, b: number): string[] => Array.from({ length: b - a }, (_, i) => at(r, a + i)),
  full = (l: readonly string[]): number => l.filter(Boolean).length;
export type Piece = { /** Its columns in the sheet, the first and one past the last. */ a: number; b: number; /** Its rows. */ rows: number[] };
/** The heading of a stretch of columns: the first of its rows with two names or more, and what stands under it. */
function begun(rows: readonly string[][], p: Piece): { names: string[]; body: number[] } | null {
  const k = p.rows.findIndex((r) => full(cells(rows[r], p.a, p.b)) > 1);
  if (k < 0 || k > 2) return null;
  const head = cells(rows[p.rows[k]!], p.a, p.b),
    body = p.rows.slice(k + 1);
  if (head.some((s) => s && (isReading(s) || s.length > 40)) || body.length < 2) return null;
  const last = p.rows.at(-1)!;
  // A stretch with holes in it is a column of remarks.
  return last - p.rows[k]! === body.length && body.every((r) => full(cells(rows[r], p.a, p.b)) * 2 > full(head))
    ? { names: head.filter(Boolean).map((s) => s.toLowerCase()), body }
    : null;
}
export function besides(rows: readonly string[][]): Piece[] | null {
  if (rows.length < 5 || rows.length > 2000) return null;
  const wide = Math.max(...rows.map((r) => r.length)),
    empty = Array.from({ length: wide }, (_, c) => rows.every((r) => !at(r, c))),
    out: Piece[] = [];
  for (let c = 0; c < wide; c++) {
    if (empty[c]) continue;
    let b = c;
    while (b < wide && !empty[b]) b++;
    out.push({ a: c, b, rows: held(rows, c, b) });
    c = b;
  }
  if (out.length < 2 || out.length > 4 || out.some((p) => p.b - p.a < 2)) return null;
  const all = out.map((p) => begun(rows, p));
  if (!all.every((q) => q !== null)) return null;
  const sizes = all.map((q) => q.body.length),
    names = all.map((q) => q.names.join("|"));
  return new Set(names).size === names.length &&
    Math.max(...sizes) - Math.min(...sizes) > 2 &&
    all.every((q, i) => q.body.some((r) => cells(rows[r], out[i]!.a, out[i]!.b).some(isReading)))
    ? out
    : null;
}
/** The words over a piece's headings, where one cell stands by itself on its first row. */
export const titled = (rows: readonly string[][]): string | undefined => {
  const l = (rows[0] ?? []).map(squash).filter(Boolean);
  return l.length === 1 && rows.length > 2 && l[0]!.length <= 40 && !isReading(l[0]!) ? l[0] : undefined;
};
/** The same headings typed again after an empty line, with no title over them and other names under them: one table that goes on. Where the names come back, each piece is something of its own. */
function goesOn(rows: readonly string[][], l: readonly Piece[]): boolean {
  const own = l.map((p) => p.rows.map((k) => cells(rows[k], p.a, p.b)));
  if (own.some((q) => full(q[0]!) < 2) || new Set(own.map((q) => q[0]!.join("\t").toLowerCase())).size > 1) return false;
  const names = own.flatMap((q) => [...new Set(q.slice(1).map((r) => r[0]!.toLowerCase()))]);
  return new Set(names).size === names.length;
}
/** Each piece of a sheet by itself, whichever way they lie: its columns, its rows, and what it is called. Null where the sheet is one table, or two that are read together. */
export function parted(rows: readonly string[][], cut: readonly number[]): (Piece & { name: string })[] | null {
  const wide = Math.max(0, ...rows.slice(0, 2000).map((r) => r.length)),
    l: Piece[] =
      cut.length > 1
        ? cut.map((a, k) => ({ a: 0, b: wide, rows: Array.from({ length: (cut[k + 1] ?? rows.length) - a }, (_, i) => a + i) }))
        : (besides(rows) ?? []);
  if (!l.length || (cut.length > 1 && goesOn(rows, l))) return null;
  const names = l.map((p, k) => titled(p.rows.map((r) => cells(rows[r], p.a, p.b))) ?? `table ${k + 1}`);
  return l.map((p, k) => ({ ...p, name: names.indexOf(names[k]!) === k ? names[k]!.slice(0, 24) : `table ${k + 1}` }));
}
