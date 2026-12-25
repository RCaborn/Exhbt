import { rowsOf, type Checked } from "@/components/graphs/draw";
import { figure } from "@/components/graphs/draw/figure";
import type { Fault } from "./means";
import { markIs, onlyNames } from "./forms/one-mark";
import { kept } from "./forms/kit";
import { squash } from "./num";
import type { Material } from "./read-all";
import type { Table } from "./table";

/**
 * What one mark is, counted. "200 pupils, one dot each" over a file of 40 pupils and 200 answers is false, whichever form says it: a dot there is an answer. The sentence
 * over a picture is read, and its noun is held against the file: where a column has that noun's names and there are far fewer of them than there are marks, it is the wrong one.
 */
const EACH = [
  /(?<![\d.,])(\d[\d,]*) ([a-z][a-z' \u2019-]{2,40}?)(?: from \d[\d,]* [a-z ]+)?, (?:one|a) (?:dot|mark|dash|stroke|line|square|bar) each\b/i,
  /\b(?:one|each) (?:dot|mark|dash|stroke|square|bar) (?:is one|is a|is an|per|for each|a) ([a-z][a-z' -]{2,30}?)(?=[.,;]|$)/i,
];
export const saidOnce = (g: Checked): { n: number | null; noun: string } | null => {
  const t = figure(g, [720])
    .html.replace(/<svg[\s\S]*?<\/svg>/g, " ")
    .replace(/<[^>]+>/g, " \n ")
    .replace(/&#39;|&rsquo;/g, "\u2019");
  const a = EACH[0]!.exec(t);
  if (a) return { n: Number(a[1]!.replace(/,/g, "")), noun: a[2]! };
  const b = EACH[1]!.exec(t);
  return b ? { n: null, noun: b[1]! } : null;
};
/** The noun a picture ought to use for its marks, where the one it uses is contradicted by the file. */
export function wrongMark(g: Checked, m: Material, text: string): { said: string; row: string; rows: string } | null {
  const s = saidOnce(g);
  if (!s || /\baverages?|means?|medians?\b/i.test(s.noun)) return null;
  const said = squash(s.noun).replace(/^(?:fitted|different) /i, ""),
    n = s.n ?? rowsOf(g).rows,
    t: Table | undefined = m.tables.find((q) => q.id === g.recipe.table) ?? m.tables.find((q) => kept(q).length === n);
  if (!t || n === null) return null;
  // Three goes at each of ten knots are thirty goes: a short run of numbers or letters is counted again in each of them, and names nobody.
  const c = t.cols.find((q) => !q.made && one(squash(q.name.replace(/_+/g, " ")).replace(/\s(?:id|code|no|number|name)$/i, ""), said)),
    ids = new Set(c ? kept(t).map((i) => squash(c.raw[i] ?? "")) : []);
  // Only a column of that noun with fewer names than there are marks says that the noun is wrong. A file without one says nothing about it.
  if (!c || ids.size > n * 0.6) return null;
  if (ids.size <= 6 && [...ids].every((q) => /^(?:\d{1,2}|[a-z])$/i.test(q))) return null;
  const is = markIs(t, text, said.split(" ").at(-1)!);
  // Only where the marks are as many as the rows: a picture of one mark for each thing has its things already.
  return is && Math.abs(kept(t).length - n) <= Math.max(2, n * 0.1) && !one(is.row, said) ? { said, ...is } : null;
}
const one = (a: string, b: string) => {
  const w = (q: string) =>
    q
      .toLowerCase()
      .split(" ")
      .at(-1)!
      .replace(/ies$/, "y")
      .replace(/(?<=ch|sh|x|ss)es$|(?<=[^s])s$/, "");
  return w(a) === w(b);
};
/** The same picture with its marks called what they are, where the noun is one that the recipe gives. */
export function rightlyCounted(g: Checked, m: Material, text: string): Checked {
  const w = wrongMark(g, m, text);
  if (!w || !g.recipe.names.row) return g;
  const next = { ...g, recipe: { ...g.recipe, names: { ...g.recipe.names, row: w.row, rows: w.rows } } };
  return wrongMark(next, m, text) ? g : next;
}
/** A number that only names something, a match, a shirt or a year of birth, drawn up the side or as a size: longer than another says nothing there. Along the line it is only an order. */
export function onlyNamesSized(g: Checked, m: Material): Fault | null {
  const r = g.recipe,
    t = m.tables.find((q) => q.id === r.table);
  if (!t) return copiedNames(g, m);
  for (const y of r.y) {
    const c = t.cols.find((q) => q.name === y);
    if (!c || !onlyNames(t, c) || r.y.length > 1) continue;
    return { rule: "M2", what: `${squash(c.name)} only names each row, and it is drawn as though it were an amount` };
  }
  return null;
}
/** The same for rows an answer copied: their one measure is a column of the file that only names its rows, under that column's own heading. */
function copiedNames(g: Checked, m: Material): Fault | null {
  const r = g.recipe,
    v = rowsOf(g).cols.find((c) => c.name === r.y[0])?.v;
  if (r.y.length !== 1 || !v || r.y[0] === undefined) return null;
  const said = squash([r.names[r.y[0]] ?? "", r.names.scale ?? "", r.names.measure ?? "", r.y[0]].join(" ")).toLowerCase(),
    n = v.filter((x): x is number => x !== null);
  for (const t of m.tables)
    for (const c of t.cols)
      if (c.num && said.includes(squash(c.name).toLowerCase()) && n.every((x) => c.num!.includes(x)) && onlyNames(t, c))
        return { rule: "M2", what: `${squash(c.name)} only names each row, and it is drawn as though it were an amount` };
  return null;
}
