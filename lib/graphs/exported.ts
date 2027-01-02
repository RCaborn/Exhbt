import { COMMENT, OPENING } from "./preamble";

/**
 * What a logger, a lab machine or a statistics program saves as plain text: rows of readings, a line of headings, and a few notes over them. It is the CSV it would have been
 * under another name, and none of it is the write-up. Its cells stand apart by a semicolon, a tab, a bar, a comma or blanks. Null for a text that a person wrote.
 */
export type Exported = {
  /** The text with one mark between its cells. */ text: string;
  /** That mark. */ by: string;
  /** Its numbers have a decimal comma. */ comma: boolean;
  /** The lines with a comment mark before them: what the columns and their codes mean. */ notes: string[];
};
const WAYS = [";", "\t", "|", ",", " "] as const,
  LOOKED = 2000,
  NUMBER = /^[<>~\u2248]?\s?[-+\u2212]?(?:\d[\d.,]*|[.,]\d+)(?:e[-+]?\d+)?\s?%?$/i,
  WHEN = /^(?:\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}(?:[T ]\d{1,2}:\d{2}(?::\d{2}(?:[.,]\d+)?)?Z?)?|\d{1,2}:\d{2}(?::\d{2}(?:[.,]\d+)?)?)$/,
  DAY = /^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}$/,
  TIME = /^\d{1,2}:\d{2}(?::\d{2}(?:[.,]\d+)?)?$/,
  reading = (c: string) => NUMBER.test(c) || WHEN.test(c),
  cut = (l: string, by: string) => (by === " " ? l.trim().split(/\s+/) : l.split(by).map((c) => c.trim()));
/** A line of a file whose cells aren't parted by semicolons can open with one, as a remark does in an X-ray machine's. */
const remark = (l: string, by?: string) => COMMENT.test(l) || (by !== ";" && /^\s*;+(?:\s|$)/.test(l));
/** Cells with a reading among them. Where commas or blanks part them half have to be readings, because a sentence has both. */
const row = (c: string[], by: string) => {
  const filled = c.filter(Boolean),
    n = filled.filter(reading).length;
  return (
    filled.length > 1 &&
    n > 0 &&
    filled.every((q) => q.length < 41 && q.split(" ").length < 7) &&
    ((by !== "," && by !== " ") || n * 2 >= filled.length)
  );
};
/** The number of cells that most rows have, and how many rows have it. */
function width(lines: readonly string[], by: string): { k: number; n: number } {
  const by1 = new Map<number, number>();
  for (const l of lines) {
    const c = cut(l, by);
    if (row(c, by)) by1.set(c.length, (by1.get(c.length) ?? 0) + 1);
  }
  const [k, n] = [...by1].sort((a, b) => b[1] - a[1])[0] ?? [0, 0];
  return { k, n };
}

/** The mark that most rows' cells stand apart by, how many cells a row has, and how many of the lines are such rows. */
type Apart = { by: string; k: number; n: number; of: number };
function most(text: string, ways: readonly string[]): Apart | null {
  const all = text.split(/\r?\n/, LOOKED).filter((l) => l.trim());
  let best: Apart | null = null;
  for (const by of ways) {
    const lines = all.filter((l) => !remark(l, by)),
      { k, n } = width(lines, by);
    if (k > 1 && n > (best?.n ?? 0)) best = { by, k, n, of: lines.length };
  }
  return best;
}
/** The same for a file whose cells aren't parted by blanks. */
export const apart = (text: string): Apart | null => most(text, WAYS.slice(0, 4));
/** How many lines are rows if this is the mark. */
export const fits = (text: string, by: string): number => most(text, [by])?.n ?? 0;

export function exported(text: string): Exported | null {
  const best = most(text, WAYS);
  if (!best || best.n < 5 || best.n * 2 < best.of || written(text, best)) return null;
  const { by, k } = best,
    notes = text
      .split(/\r?\n/, LOOKED)
      .filter((l) => remark(l, by))
      .slice(0, OPENING)
      .map((l) => l.replace(/^\s*(?:#+|;+|%+|\/\/+|!+|\*{2,})\s*/, "").trim())
      .filter(Boolean),
    out = by === " " ? parted(text, k) : by === ";" ? text : text.replace(/^[^\S\n]*;+(?=\s|$)/gm, "#");
  if (out === null) return null;
  const to = by === " " ? "\t" : by;
  return { text: out, by: to, comma: by === ";" || decimals(out, to), notes };
}
/** Whether a person wrote what stands round the rows: a report is a few long lines with a table between them, and a machine's notes are short. */
function written(text: string, { by, k }: Apart): boolean {
  let rows = 0,
    rest = 0,
    sentences = 0;
  for (const l of text.split(/\r?\n/, LOOKED)) {
    const s = l.trim(),
      c = cut(l, by);
    if (!s || remark(l, by)) continue;
    if (Math.abs(c.length - k) < 2 && row(c, by)) rows += s.length;
    else {
      rest += s.length;
      if (/[.!?]["\u201d)]?$/.test(s) && s.split(/\s+/).length > 11) sentences++;
    }
  }
  return rest > rows || sentences > 2;
}
/** "0,98" in a file that has no "0.98": its comma is a decimal one, and "7,400" beside it is seven and a bit. */
function decimals(text: string, by: string): boolean {
  if (by === ",") return false;
  const cells = text
    .split(/\r?\n/, 600)
    .filter((l) => !remark(l, by))
    .flatMap((l) => cut(l, by));
  return (
    cells.filter((c) => /^[-+\u2212]?\d+,\d+$/.test(c) && !/^[-+\u2212]?[1-9]\d{0,2},\d{3}$/.test(c)).length > 2 &&
    !cells.some((c) => /^[-+\u2212]?\d*\.\d+$/.test(c))
  );
}
/**
 * Columns that only blanks keep apart, with a tab put between them. No name in such a file has a blank in it, or its rows would have more cells: where one row in ten doesn't come out, or the
 * headings don't, the lines are left as they are. A remark after a row is a cell of its own.
 */
function parted(text: string, k: number): string | null {
  const lines = text.split(/\r?\n/),
    tail = /\s+(?:#|!|\/\/)\s*(.*)$/,
    is = (l: string) => {
      const c = cut(l.replace(tail, ""), " ");
      return c.length === k && row(c, " ");
    },
    first = lines.findIndex((l) => !remark(l) && is(l));
  let last = lines.length - 1;
  while (last > first && (!lines[last]!.trim() || remark(lines[last]!) || !is(lines[last]!))) last--;
  const body = lines.slice(first, last + 1),
    full = body.filter((l) => l.trim() && !remark(l)),
    said = body.some((l) => !remark(l) && tail.test(l));
  if (full.filter(is).length * 10 < full.length * 9) return null;
  let h = first - 1;
  while (h >= 0 && !lines[h]!.trim()) h--;
  const over = h < 0 ? "" : lines[h]!.replace(/^\s*(?:#+|;+|%+|\/\/+)\s*/, ""),
    rows = full.map((l) => cut(l.replace(tail, ""), " ")),
    // "2025-04-14 00:00" under one heading is one cell.
    day = rows.every((c) => DAY.test(c[0]!) && TIME.test(c[1] ?? "")),
    heads = [cut(over, " "), over.trim().split(/\s{2,}|\t/)].find((c) => c.length === k || c.length === k - 1),
    joined = !!heads && heads.length === k - 1 && day;
  // A line of headings has names on it, and a remark that happens to have as many words has none of them over a number.
  if (!heads || heads.some(reading)) return h < 0 || remark(lines[h]!) ? put(null) : null;
  // Statistics programs give the names of the rows no heading.
  return put(heads.length === k || joined ? heads : [rows.every((c) => reading(c[0]!)) ? "Row" : "Name", ...heads]);

  function put(names: string[] | null): string {
    return lines
      .map((l, i) => {
        if (i === h && names) return [...names, ...(said ? ["Note"] : [])].join("\t");
        if (i < first || i > last || !l.trim() || remark(l)) return l;
        const c = cut(l.replace(tail, ""), " "),
          cells = joined ? [`${c[0]} ${c[1]}`, ...c.slice(2)] : c;
        return [...cells, ...(said ? [tail.exec(l)?.[1] ?? ""] : [])].join("\t");
      })
      .join("\n");
  }
}
