/**
 * Graphs in a tile, which gives them a height: circles drawn without words, for a tile that writes the names itself,
 * and rows that close up to the height, never touching. Every table here is made up for this file.
 */
import { end, is as check } from "./ok";
import { layout, type Checked } from "../draw";

const is = (what: string, good: boolean, got?: unknown) => check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 700));
const rec = (over: any) => ({ v: 1, table: "T1", names: { row: "thing" }, title: "", minis: [], facts: [], stated: [], from: { kind: "csv", file: "made.csv" }, origin: "ai", misses: [], ...over });
const shares = (groups: string[], of: number[], some: number[]): Checked => ({
  recipe: rec({ form: "shares", x: "Class", y: ["Came back", "People"], names: { row: "class", rows: "classes", Class: "Class", "Came back": "Came back", People: "People" } }),
  data: { rows: groups.length, cols: [{ name: "Class", type: "group", levels: groups, v: groups.map((_, i) => i) }, { name: "Came back", type: "number", dp: 0, v: some }, { name: "People", type: "number", dp: 0, v: of }] },
}) as any;

/* ---- circles, without words ---- */
/** How the circles stand: each group's lines, and how many in each. */
const lines = (g: Checked, w: number, h: number) => {
  const { hits } = layout(g, w, { height: h, words: false, id: "c" }), by = new Map<string, Map<number, number[]>>();
  hits.y.forEach((y: number, i: number) => {
    const name = hits.read(i).rows[0]!.text, rows = by.get(name) ?? new Map();
    const at = Math.round(y * 2) / 2;
    rows.set(at, [...(rows.get(at) ?? []), hits.x[i]!]);
    by.set(name, rows);
  });
  return { hits, groups: [...by].map(([name, rows]) => ({ name, lines: [...rows].sort((a, b) => a[0] - b[0]).map(([y, xs]) => ({ y, n: xs.length })) })) };
};
const TILES = [[510, 340], [640, 260], [440, 280], [360, 420]] as const;
for (const [name, of, some] of [
  ["sixteen in two groups", [16, 16], [9, 4]],
  ["fifty and forty-six", [50, 46], [31, 12]],
  ["three groups of twenty", [20, 20, 20], [17, 9, 3]],
  ["thirty-one and twenty-nine", [31, 29], [20, 8]],
] as const) {
  const groups = of.map((_, i) => ["Autumn class", "Spring class", "Summer class"][i]!), g = shares(groups, [...of], [...some]);
  for (const [w, h] of TILES) {
    const at = `${name}, ${w} by ${h}`, got = lines(g, w, h);
    is(`${at}: a circle to each person`, got.hits.y.length === of.reduce((a, n) => a + n, 0), got.hits.y.length);
    is(`${at}: nobody left alone on a line`, got.groups.every((q) => q.lines.every((l) => l.n > 2 || l.n === q.lines.reduce((a, b) => a + b.n, 0))), got.groups.map((q) => q.lines.map((l) => l.n)));
    is(`${at}: every full line is as long as the next`, got.groups.every((q) => q.lines.slice(0, -1).every((l) => l.n === got.groups[0]!.lines[0]!.n)), got.groups.map((q) => q.lines.map((l) => l.n)));
    const pitch = Math.min(...got.groups.flatMap((q) => q.lines.slice(1).map((l, i) => l.y - q.lines[i]!.y)), Infinity), gap = Math.min(...got.groups.slice(1).map((q, i) => q.lines[0]!.y - got.groups[i]!.lines.at(-1)!.y));
    // Room for a name of 13 pixels, at 1.7 of the drawing's units to a pixel, clear of the circles either side.
    is(`${at}: room for a name over each group`, gap >= 32, { gap, pitch });
  }
}

/* ---- rows that close up to a height ---- */
const table = (n: number, more: any = {}): Checked => ({
  recipe: rec({ form: "marks", small: "names", y: ["Rainfall"], by: "Town", names: { row: "town", rows: "towns", Town: "Town", Rainfall: "Rainfall" }, ...more }),
  data: { rows: n, cols: [{ name: "Town", type: "group", levels: Array.from({ length: n }, (_, i) => `Town ${"ABCDEFGHIJKLMNOPQRSTUVWXYZ"[i]}`), v: Array.from({ length: n }, (_, i) => i) }, { name: "Rainfall", type: "number", dp: 0, unit: "mm", v: Array.from({ length: n }, (_, i) => 420 + ((i * 97) % 260)) }] },
}) as any;
const pitchOf = (g: Checked, w: number, h?: number) => {
  const l = layout(g, w, { height: h, id: "r" }), ys = [...new Set(l.hits.y.map((y: number) => Math.round(y)))].sort((a, b) => a - b);
  return { least: Math.min(...ys.slice(1).map((y, i) => y - ys[i]!)), tall: Math.max(...l.hits.y), sizes: [...l.svg.matchAll(/<text class="([^"]*)"/g)].length };
};
for (const n of [6, 9, 12, 16]) {
  const g = table(n), own = pitchOf(g, 520), low = pitchOf(g, 520, 260);
  is(`${n} rows on a page keep their own room`, own.least >= 17, own);
  is(`${n} rows in 260: never closer than lines of type`, low.least >= 15, low);
  is(`${n} rows in 260: no further apart than on a page`, low.least <= own.least + 1, { own, low });
  // Room for a row's name, its dot and a little air is 17: closer than that they would touch.
  if (n * 17 + 30 <= 260) is(`${n} rows in 260: all of them inside it`, low.tall <= 252, low.tall);
  else is(`${n} rows in 260: as close as they may stand`, low.least <= 18, low);
  is(`${n} rows in 260: the same words as on the page`, low.sizes === own.sizes, { own: own.sizes, low: low.sizes });
}
is("a page's own drawing doesn't change when no height is given", layout(table(9), 520, { id: "r" }).svg === layout(table(9), 520, { id: "r", height: undefined }).svg);
end();
