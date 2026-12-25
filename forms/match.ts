import { named } from "../likeness";
import type { Col } from "../table";
import type { Cell, Copied } from "../plan";
import type { Table } from "./types";

/** A copied number and one worked out, to the last figure that was written. */
export const same = (c: Cell | null | undefined, v: number): boolean => !!c && Number.isFinite(c.v) && Math.abs(c.v - v) <= 0.5 * 10 ** -c.dp + 1e-9;
/** The copied table on its side: its columns as rows. */
export const turned = (p: Copied): Copied => ({
  ...p,
  across: p.rows.map((r) => ({ name: r.name })),
  rows: p.across.map((c, j) => ({ name: c.name, cells: p.rows.map((r) => r.cells[j] ?? null) })),
});
/** Columns that sort a table's rows into a few groups. */
export const sorts = (t: Table, most = 12): Col[] =>
  t.cols.filter((c) => !c.made && !!c.levels && !!c.lv && c.levels.length >= 2 && c.levels.length <= most);
/** For each name, the level of the column it stands for, or null where one of them stands for none. */
export const levelsFor = (c: Col, names: string[]): number[] | null => {
  const q = named(names, c.levels!, c.name);
  return q && q.at.length === names.length && new Set(q.at).size === names.length ? q.at : null;
};
/** The answer a yes-or-no column counts: "Yes", "Sealed", "Passed". The first of two that says something happened. */
const YES =
    /^(?:y|yes|true|1|pass(?:ed)?|correct|right|success\w*|done|present|positive|responded|survived|germinated|found|agree\w*|won|win|sealed|completed?|attended|bought|clicked|recovered)\b/i,
  NO = /^(?:n|no|not?\b.*|false|0|fail(?:ed)?|incorrect|wrong|absent|negative|none|died|lost|still .*|un\w+|did ?n.t.*|incomplete|missed)$/i;
/** The levels that count as yes: "Yes", "yes" and "Y" are one answer. Empty where it is no yes-or-no column. */
export function yesOf(levels: readonly string[]): number[] {
  const l = levels.map((q) => q.trim()),
    y = l.map((q) => YES.test(q) && !NO.test(q)),
    n = l.map((q) => NO.test(q));
  if (l.length < 2 || l.length > 6) return [];
  if (l.every((q) => /^\d/.test(q)) && l.join() !== "0,1" && l.join() !== "1,0") return []; // One item or two is a count, and 1 says yes only beside 0.
  if (l.every((_, i) => y[i] !== n[i]) && y.some(Boolean) && n.some(Boolean)) return y.flatMap((q, i) => (q ? [i] : []));
  return l.length !== 2 || (y[0] === y[1] && n[0] === n[1]) ? [] : [y[0] || n[1] ? 0 : 1];
}
