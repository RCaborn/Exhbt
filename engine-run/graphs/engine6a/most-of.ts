import type { Copied } from "./plan";

/**
 * "Weekend visitors bought the most postcards", over a table of who bought what: one row and one column are named, and
 * "most" is about that one place. It is true where the place is the top of its row or the top of its column, by the
 * number or by its share of the row. It is false only where it is neither, since nobody can tell which was meant.
 */
const TOP = /\b(?:the )?(most|biggest|largest|highest|least|fewest|smallest|lowest)\b/gi,
  NOT = /\b(?:not|never|no|neither|nearly|almost|second|third|joint|one of|among|but|except|than|half|of all)\b|n['\u2019]t\b/i;
const stem = (w: string) =>
  w
    .toLowerCase()
    .replace(/ies$/, "y")
    .replace(/(?<=[a-z]{3})s$/, "");
const words = (s: string) => (s.match(/[\p{L}\d]+/gu) ?? []).map(stem);
/** The one name of the list that the title gives in full, or null where it gives none or several. */
function named(list: readonly string[], said: Set<string>): number | null {
  const hit = list.flatMap((n, i) => {
    const w = words(n).filter((q) => q.length > 2);
    return w.length && w.every((q) => said.has(q)) ? [i] : [];
  });
  return hit.length === 1 ? hit[0]! : null;
}
export function mostOf(p: Copied, title = p.title): boolean | null {
  const tops = [...title.matchAll(TOP)];
  if (tops.length !== 1 || NOT.test(title) || p.rows.length < 2 || p.across.length < 2) return null;
  const said = new Set(words(title)),
    i = named(
      p.rows.map((r) => r.name),
      said,
    ),
    j = named(
      p.across.map((a) => a.name),
      said,
    );
  if (i === null || j === null) return null;
  const V = p.rows.map((r) => p.across.map((_, k) => r.cells[k]?.v ?? null));
  if (V.some((r) => r.some((v) => v === null || v < 0))) return null;
  const N = V as number[][],
    low = /least|fewest|smallest|lowest/i.test(tops[0]![1]!),
    top = (v: number, l: number[]) => (low ? v <= Math.min(...l) : v >= Math.max(...l)),
    sum = (l: number[]) => l.reduce((a, b) => a + b, 0) || 1,
    row = N[i]!,
    v = row[j]!;
  return (
    top(v, row) ||
    top(
      v,
      N.map((r) => r[j]!),
    ) ||
    top(
      v / sum(row),
      N.map((r) => r[j]! / sum(r)),
    ) ||
    top(
      v / sum(N.map((r) => r[j]!)),
      row.map((q, k) => q / sum(N.map((r) => r[k]!))),
    )
  );
}
