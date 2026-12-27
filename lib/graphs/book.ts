import { plainName, squash } from "./num";
import type { Grid } from "./read";
import type { Table } from "./table";

/**
 * A codebook: a sheet, or a few lines, that says what the codes of each column are, "AttnChk | 2 = passed; anything else = failed". It is read by the
 * column's own name, so that a 2 in one column never takes its word from another.
 */
export type Book = Map<string, { to: Map<string, string>; rest?: string; says: string }>;
const CODE = /(?:^|[;,|(]\s*|\s)(-?\d{1,4}|[A-Za-z]{1,3}|blank|anything else|any other|otherwise)\s*(?:=|:|\u2192)\s*/gi;
const HELD = new WeakMap<Table, Book>();
const key = (s: string): string =>
  plainName(s)
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/[^a-z0-9]/g, "");
/** The codes of a line and their words: "1 = plain page; 2 = page with a badge". */
export function codesSaid(s: string): { to: Map<string, string>; rest?: string } {
  const at = [...s.matchAll(CODE)],
    to = new Map<string, string>();
  let rest: string | undefined;
  at.forEach((m, k) => {
    const w = squash(s.slice(m.index + m[0].length, at[k + 1]?.index ?? s.length))
      .replace(/^[;,\s]+|[;,.\s]+$/g, "")
      .replace(/^(["'\u201c])(.*)(["'\u201d])$/, "$2");
    if (!w || w.length > 90) return;
    const c = m[1]!.toLowerCase();
    if (/^(?:any|other)/.test(c)) rest = w;
    else if (c !== "blank" && !to.has(c)) to.set(c, w);
  });
  return { to, ...(rest ? { rest } : {}) };
}
export function readBooks(tables: readonly Table[], grids: readonly Grid[]): void {
  for (const t of tables) {
    const out: Book = new Map();
    for (const g of grids) {
      if (g.n > 80) continue;
      for (const r of g.cells) {
        const cells = r.map(squash).filter(Boolean);
        if (cells.length < 2 || !cells.slice(1).some((c) => /[=:\u2192]/.test(c))) continue;
        const k = key(cells[0]!),
          run = /^(.*?[a-z])[\s_.-]*(\d{1,2})\s*(?:-|\u2013|to|\u2026|\.\.+)\s*(?:.*?[a-z][\s_.-]*)?(\d{1,2})$/i.exec(cells[0]!);
        for (const c of t.cols) {
          const n = key(c.name),
            no = run && new RegExp(`^${key(run[1]!)}0?(\\d{1,2})$`).exec(n)?.[1];
          if (n !== k && !(no && Number(no) >= Number(run![2]) && Number(no) <= Number(run![3]))) continue;
          const had = out.get(c.name),
            line = cells.slice(1).join(" | "),
            q = codesSaid(cells.slice(1).find((x) => codesSaid(x).to.size) ?? "");
          if (had) {
            for (const [a, b] of q.to) if (!had.to.has(a)) had.to.set(a, b);
            had.says += ` | ${line}`;
            if (q.rest) had.rest ??= q.rest;
          } else out.set(c.name, { ...q, says: line });
        }
      }
    }
    if (out.size) HELD.set(t, out);
  }
}
export const bookOf = (t: Table): Book => HELD.get(t) ?? new Map();
/** What a level of a column is, by the codebook: "plain page" for 1. */
export const meaningOf = (t: Table, col: string, code: string): string | undefined => HELD.get(t)?.get(col)?.to.get(code.trim().toLowerCase());
