import { wordsOf, type Word } from "./alike";
import { rowsOf, type Checked } from "@/components/graphs/draw";
import { formOf, read } from "./forms";
import type { Fault } from "./means";
import { headingUnit, plainName, squash } from "./num";
import type { Material } from "./read-all";
import { same } from "./said";
import { namesRow, placesRow } from "./serial";
import type { Col, Table } from "./table";
import { onlyNames } from "./forms/one-mark";

/**
 * The measure the title is about is in the picture. "Shorter films took more at the door" over a ranking of running times is true and shows nothing: the takings are a column nobody drew. This looks for a clear mismatch only: the title uses the words of a measure the files have and the picture hasn't, and not one word that is on the picture.
 */
/** Words that a heading has and that say nothing of what was measured. */
const VAGUE =
    /^(?:number|total|mean|average|median|value|figure|amount|count|size|level|score|rate|result|reading|measure\w*|percent\w*|share|per|each|time|date|year|month|week|day|hour|minute|second|name|type|group|n|sd|se|error|low\w*|high\w*|upper|small\w*|large\w*|big\w*|before|after|first|last|start|end|new|old|all|other|change|difference|test|data|sample|people|person|participant|student)s?$/i,
  told = (s: string): Word[] => wordsOf(s).filter((w) => !w.small && w.n === undefined && !w.code && w.w.length > 2);
/** The same word and no slip of the pen: "Regent" is a hall and not its rent. */
const surely = (a: Word, b: Word): boolean => same(a, b) && a.w.slice(0, 3) === b.w.slice(0, 3);
const headOf = (c: Col): Word[] =>
  told(`${headingUnit(plainName(c.name).replace(/\([^)]*\)/g, " ")).short} ${c.say ?? ""}`).filter((w) => !VAGUE.test(w.w));
/** Which of the file's columns a column of the picture holds: the same numbers, however it is called there. */
function drawnFrom(g: Checked, C: readonly Col[]): Set<Col> {
  const out = new Set<Col>();
  for (const d of rowsOf(g).cols ?? []) {
    if (d.levels || !d.v) continue;
    const by = 10 ** (d.dp ?? 0),
      v = [...new Set(d.v.filter((x): x is number => x !== null))].slice(0, 60).map((x) => x / by);
    if (v.length < 2) continue;
    for (const c of C) {
      const has = new Set([...c.num!].map((x) => x.toFixed(6)));
      if (v.every((x) => has.has(x.toFixed(6)))) out.add(c);
    }
  }
  return out;
}
/** A column of numbers that says which thing a row is, and measures nothing. */
const thing = (t: Table, c: Col): boolean => namesRow(t, c) || placesRow(t, c) || onlyNames(t, c) || numbered(c);
/** One, two, three down the page, begun again for each thing or not: the rows' own numbers, whatever the heading calls them. */
const numbered = (c: Col): boolean => {
  const v = c.num ? [...c.num] : [];
  return !c.unit && v.length > 3 && v[0] === 1 && v.every((x, i) => x === 1 || x === v[i - 1]! + 1) && new Set(v).size > 1;
};
/** The measures of the files that the title names and the picture leaves out, where it names nothing that is there. */
export function leftUndrawn(g: Checked, title: string, m: Material): string[] {
  const T = told(title),
    cols = m.tables.flatMap((t) => (t.made ? [] : t.cols.filter((c) => !c.made && !!c.num && c.type !== "date" && !thing(t, c))));
  if (T.length < 2 || cols.length < 2) return [];
  const who = new Set(
      m.tables
        .filter((t) => !t.made)
        .flatMap((t) => t.cols.filter((c) => !c.num).flatMap((c) => (c.levels ?? c.raw).slice(0, 2000).map((l) => squash(l ?? "").toLowerCase()))),
    ),
    /* Where a file has a column for each of the things compared, its headings are their names, and a picture of them has those columns on it. */ heads =
      new Set(cols.map((c) => squash(headingUnit(plainName(c.name)).short || c.name).toLowerCase())),
    f = formOf(g.recipe.form),
    q = f ? read(g) : null,
    /* Everything a reader can read off the picture: its names, its groups and its rows, what it counts and what its numbers are of. */ shown = told(
      [
        ...Object.values(g.recipe.names),
        ...g.recipe.y,
        g.recipe.x ?? "",
        g.recipe.by ?? "",
        g.recipe.note ?? "",
        g.recipe.guide?.name ?? "",
        // What a row is called says who, and not what was measured: "Oak burned longest" over the weights of four woods is still about the burning.
        ...(rowsOf(g).cols.flatMap((c) => (c.levels ?? c.text ?? []).slice(0, 80)) ?? []).filter(
          (l) => !who.has(squash(l).toLowerCase()) || heads.has(squash(l).toLowerCase()),
        ),
        ...(f && q ? [f.count(q, false), ...f.facts(q).map((v) => v.says), ...f.table(q).heads] : []),
      ].join(" ; "),
    ),
    from = drawnFrom(g, cols),
    /* "0.2%", "0.4%" and "0.6%" down the side are a column of the file, and so it is on the picture as the names of the rows. */ sides = rowsOf(g)
      .cols.flatMap((c) => (c.levels ? [c.levels.map((l) => /^[^\d-]{0,12}(-?\d[\d,]*(?:\.\d+)?)/.exec(l)?.[1]?.replace(/,/g, ""))] : []))
      .map((l) => l.flatMap((w) => (w === undefined ? [] : [Number(w)])))
      .filter((l) => l.length > 1),
    named = new Set(cols.filter((c) => sides.some((l) => l.every((v) => c.num!.includes(v))))),
    /* What a row is called says who as well: "Small islands had the most birds" has the islands on it, over their areas or over their birds. */ kin =
      told(`${g.recipe.names.row ?? ""} ; ${g.recipe.names.rows ?? ""}`).filter(
        (w) => !cols.some((c) => from.has(c) && headOf(c).some((x) => same(x, w))),
      ),
    on = [...shown.filter((w) => !kin.some((x) => same(x, w))), ...[...from].flatMap(headOf)];
  if (T.some((w) => !VAGUE.test(w.w) && on.some((x) => same(x, w)))) return [];
  // A word that is what a row is called, or a name in the files, a kind of tree or a town, is said of that and not of a measure.
  const names = m.tables
      .flatMap((t) => t.cols.filter((c) => !c.num).flatMap((c) => (c.levels ?? c.raw).slice(0, 60).map((l) => l ?? "")))
      .slice(0, 600),
    /* So is the heading over the things themselves: "Hens on maize grew fastest" is about the growth, though the file numbers its hens in a column called hen. */ N =
      told(
        [
          ...names,
          ...m.tables.flatMap((t) => t.cols.filter((c) => !c.num || thing(t, c)).map((c) => headingUnit(plainName(c.name)).short || c.name)),
        ].join(" ; "),
      );
  return [
    ...new Set(
      cols
        .filter(
          (c) =>
            !from.has(c) &&
            !named.has(c) &&
            headOf(c).some((w) => T.some((t) => surely(t, w) && !kin.some((x) => same(x, t)) && !N.some((x) => same(x, t)))),
        )
        .map((c) => squash(headingUnit(plainName(c.name)).short || c.name)),
    ),
  ];
}
export function measureMissing(g: Checked, title: string, m: Material): Fault | null {
  const l = title ? leftUndrawn(g, title, m) : [];
  return l.length
    ? {
        rule: "M5",
        what: `the title is about ${l.slice(0, 2).join(" and ")}, which the files measure and the picture doesn't draw`,
        ask: `Which numbers of your ${l[0]!.toLowerCase()} show \u201c${squash(title).replace(/[.]$/, "")}\u201d?`,
      }
    : null;
}
