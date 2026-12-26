import "../lib/graphs/forms/all";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Checked } from "../components/graphs/draw";
import { numbers } from "../components/graphs/numbers";
import { canEditRows, cellIn, cellText, gridCols, lessOf, otherGraphs, remade, rowMore, rowOut, rowsOf, type GraphSection } from "../components/exhbt-editor/figures/graph/edit";
import { graphsFrom } from "../components/exhbt-editor/figures/graph/from-files";
import { emptyDoc, publicDoc, type SectionOf } from "../lib/exhbt/blocks";
import { asRead, byHand, less, markOfRows } from "../lib/graph-as-read";
import { checkGraph, checkGraphs, newGraphSection, RECIPE_LIMITS } from "../lib/graph-check";
import { graphSteps } from "../lib/graph-maker/steps";
import { isSaid, readRecipe, sayRight } from "../lib/graph-recipe";
import type { PlotData, Recipe } from "../lib/graphs/recipe";
import { eyeFor, ROAD_PLANS } from "./graph-roads";
import { FIXTURES, is } from "./graphs";

// "Time for 10 swings comes from pendulum_runs.csv" is read by anyone who presses "See the numbers", and by a screen reader. It has to stop
// being said of numbers somebody typed over, and it must never be said of rows nobody touched. No page is opened.

// True of a number, a name and a row more or less: a row called something else has changed, and no number in it has.
const HAND = ", and some of the rows were changed by hand since.";
const sentenceOf = (r: Recipe, d?: PlotData) => /<p>([^<]*)<\/p>$/.exec(numbers({ recipe: r, data: d ?? rowsOf(r) } as Checked).replace(/<\/div>$/, ""))?.[1] ?? "";
const line = (s: GraphSection) => sentenceOf(s.recipe!);
const sectionOf = (g: { recipe: Recipe; rows?: PlotData }): GraphSection => {
  const c = checkGraph(JSON.parse(JSON.stringify(g.recipe)), g.rows);
  if (!c.ok) throw new Error(c.why);
  return newGraphSection("graph-1", c, c.rows && { in: c.rows }) as GraphSection;
};
const put = <T extends { ok: boolean }>(m: T): Extract<T, { ok: true }> => {
  if (!m.ok) throw new Error((m as unknown as { why: string }).why);
  return m as Extract<T, { ok: true }>;
};
/** Every graph kept from a real write-up and one of each newer kind, as if each had just come out of its file. */
const kept = readdirSync(join(FIXTURES, "kept")).filter((f) => f.endsWith(".json")).flatMap((f) => { const k = JSON.parse(readFileSync(join(FIXTURES, "kept", f), "utf8")) as { id: string; every?: Checked; plain?: Checked }; return [k.every, k.plain].flatMap((g, i) => (g ? [{ id: `${k.id} ${i ? "plain" : "every"}`, g }] : [])); });
const own = (JSON.parse(readFileSync(join(FIXTURES, "own.json"), "utf8")) as (Checked & { id: string })[]).map((g) => ({ id: g.id, g }));
const fresh = [...kept, ...own].flatMap(({ id, g }) => (g.data ? [{ id, s: sectionOf({ recipe: asRead(g.recipe, g.data), rows: g.data }), g }] : []));
const swings = (rows: (string | number)[][]) => ({ name: "pendulum_runs.csv", bytes: new TextEncoder().encode([["Length (cm)", "Time for 10 swings (s)"], ...rows].map((r) => r.join(",")).join("\n")) });
const RUNS = [[20, 9.1], [40, 12.7], [60, 15.6], [80, 18.1], [100, 20.2], [120, 22.0]];

test("a graph fresh from a file says where its numbers come from, whatever columns it lets go of", () => {
  expect(fresh.length).toBeGreaterThan(60);
  for (const { id, s } of fresh) {
    is(`${id}: nothing was changed`, !line(s).includes("by hand") && line(s).endsWith("."), line(s));
    is(`${id}: the mark is of the rows it keeps`, s.recipe!.asRead === markOfRows(rowsOf(s.recipe)!));
  }
});

test("a number typed over is said on the page, and one put back leaves no trace, on every kind of graph", () => {
  test.setTimeout(240_000);
  let tried = 0;
  for (const { id, s } of fresh) {
    if (!canEditRows(s.recipe)) continue;
    const rows = rowsOf(s.recipe)!;
    for (const { col } of gridCols(s.recipe!, rows)) {
      if (!col.v || col.levels || col.type === "date") continue;
      const i = col.v.findIndex((v) => v !== null), was = cellText(col, i);
      // One more decimal than the column has, so every number of it is kept another way.
      for (const to of [(Number(was) + 10 ** -(col.dp ?? 0)).toFixed(col.dp ?? 0), `${was}${was.includes(".") ? "4" : ".4"}`]) {
        const m = cellIn(s, col.name, i, to);
        if (!m.ok) continue;
        tried++;
        is(`${id} ${col.name}: ${was} to ${to} is said`, line(m.section).endsWith(HAND), line(m.section));
        const back = cellIn(m.section, col.name, i, was);
        is(`${id} ${col.name}: and back again isn't`, back.ok && !line(back.section).includes("by hand"), back.ok ? line(back.section) : back.why);
      }
    }
  }
  expect(tried).toBeGreaterThan(60);
});

test("a row added or taken out counts as a change, and one added and taken out again doesn't", () => {
  for (const { id, s } of fresh.filter(({ s }) => canEditRows(s.recipe))) {
    const more = rowMore(s), out = rowOut(s, 0), n = rowsOf(s.recipe)!.rows;
    if (out.ok) is(`${id}: a row less`, line(out.section).endsWith(HAND), line(out.section));
    if (!more.ok) continue;
    // An empty row is on no graph, so a page says nothing of it until something is typed in.
    const now = rowsOf(more.section.recipe)!, empty = now.cols.every((c) => (c.v ? c.v[n] === null : !c.text?.[n]));
    is(`${id}: a row more${empty ? ", with nothing in it" : ""}`, line(more.section).endsWith(HAND) === !empty, line(more.section));
    const back = rowOut(more.section, n);
    is(`${id}: and out again`, back.ok && !line(back.section).includes("by hand"));
  }
});

test("every road into the editor marks its rows: a new graph, one from another file, another graph of the same rows, and the AI's", async () => {
  const first = await graphsFrom([swings(RUNS)]);
  expect(first.choices.length).toBeGreaterThan(0);
  for (const c of first.choices) expect(c.recipe.asRead).toBe(markOfRows(c.rows!));
  const s = sectionOf(first.choices[0]!), t = rowsOf(s.recipe)!.cols.find((c) => /swings/.test(c.name))!.name;
  expect(line(s)).toMatch(/ from pendulum_runs\.csv\.$/);
  const typed = put(cellIn(s, t, 2, "15.9")).section;
  expect(line(typed)).toMatch(new RegExp(` from pendulum_runs\\.csv${HAND.replace(".", "\\.")}$`));
  // Another file, over rows that had been typed over: they are the new file's now.
  const again = await graphsFrom([swings(RUNS.map(([a, b]) => [a!, b! + 1]))], typed), same = again.choices[0]!;
  expect(same.id).toBe("same");
  expect(line(sectionOf(same))).not.toContain("by hand");
  // Another graph of the same rows may draw fewer of the columns.
  for (const { id, s: q } of fresh.slice(0, 40)) for (const o of otherGraphs(q)) {
    const m = put(remade(q, o.recipe));
    is(`${id} as ${o.name}: untouched rows stay so`, !byHand(m.section.recipe!, rowsOf(m.section.recipe)!));
  }
  for (const o of otherGraphs(typed)) expect(line(put(remade(typed, o.recipe)).section), o.name).toContain("by hand");
  // The road a draft takes, with a plan for this project and an eye that takes the special picture of it.
  const dir = join(FIXTURES, "roads", "falls-screening"), steps = graphSteps();
  await steps.paper(readdirSync(dir).map((name) => ({ name, bytes: new Uint8Array(readFileSync(join(dir, name))) })));
  const seen = await steps.pictures(ROAD_PLANS["falls-screening"]);
  if (!("shown" in seen)) throw new Error("nothing was drawn");
  const made = steps.choose(eyeFor("B", seen.shown.length));
  if (!("graph" in made)) throw new Error("no graph");
  const g = made.graph as unknown as { recipe: Recipe; rows: PlotData; other?: Recipe; otherRows?: PlotData };
  expect(g.recipe.asRead).toBe(markOfRows(g.rows));
  expect(g.other!.asRead).toBe(markOfRows(g.otherRows!));
});

test("the last figure of a long number is part of its mark, and so is the row an empty cell is in", () => {
  const num = (v: (number | null)[]): PlotData => ({ rows: v.length, cols: [{ name: "a", type: "number", v, dp: 0 } as PlotData["cols"][number]] });
  expect(markOfRows(num([1234567890, 2]))).not.toBe(markOfRows(num([1234567891, 2])));
  expect(markOfRows(num([1, null, 2]))).not.toBe(markOfRows(num([1, 2, null])));
  expect(markOfRows(num([1, 2, null]))).toBe(markOfRows(num([1, 2])));
});

test("columns a graph doesn't draw can go without a trace, and a number typed over before or after they went still shows", () => {
  const num = (name: string, v: number[]): PlotData["cols"][number] => ({ name, type: "number", v, dp: 0 }) as PlotData["cols"][number];
  const was: PlotData = { rows: 3, cols: [num("a", [1, 2, 3]), num("b", [4, 5, 6]), num("c", [7, 8, 9])] }, cut = (d: PlotData): PlotData => ({ ...d, cols: d.cols.slice(0, 2) });
  const mark = markOfRows(was), typed: PlotData = { ...was, cols: [num("a", [1, 2, 4]), ...was.cols.slice(1)] };
  expect(less(mark, was, cut(was))).toBe(markOfRows(cut(was)));
  // Typed over, the column let go, and the number put back.
  expect(less(mark, typed, cut(typed))).not.toBe(markOfRows(cut(typed)));
  expect(less(mark, typed, cut(typed))).toBe(markOfRows(cut(was)));
  // Two numbers that changed places are a change, and so is a number moved to the next column.
  for (const other of [[num("a", [2, 1, 3]), ...was.cols.slice(1)], [num("a", [4, 5, 6]), num("b", [1, 2, 3]), was.cols[2]!], [num("d", [1, 2, 3]), ...was.cols.slice(1)]]) expect(markOfRows({ rows: 3, cols: other })).not.toBe(mark);
});

test("the server keeps the mark through a save, the yes and publishing, and refuses one that isn't one", async () => {
  const { s, g } = fresh.find((q) => q.id === "211")!, doc = (x: GraphSection) => ({ ...emptyDoc(), sections: [x] });
  const save = async (x: GraphSection, had?: GraphSection) => (await checkGraphs(doc(x), had && doc(had), async () => null)).sections[0] as GraphSection;
  const typed = put(cellIn(s, "est", 0, "4.5")).section, held = await save(sayRight(typed), s);
  expect(held.recipe!.asRead).toBe(s.recipe!.asRead);
  expect(isSaid(held)).toBe(true);
  expect(line(held)).toContain("by hand");
  const seen = publicDoc(doc(held)).sections[0] as SectionOf<"graph">;
  expect(sentenceOf(seen.recipe!)).toContain("by hand");
  // The words may be as long as they ever were: the mark takes none of their room.
  const room = RECIPE_LIMITS.recipeChars - JSON.stringify({ ...g.recipe, data: undefined, sketch: undefined }).length - ',"misses":[]'.length;
  const long = { ...g.recipe, misses: Array.from({ length: Math.floor(room / 303) }, () => "x".repeat(300)) }, short = (r: Recipe) => checkGraph(r, g.data).ok;
  expect(short(long) && short(asRead(long, g.data))).toBe(true);
  expect(JSON.stringify(asRead(long, g.data)).length).toBeLessThan(RECIPE_LIMITS.recipeChars + 60);
  for (const bad of ["", "xyz", "0123456", "<b>12345", 7]) expect(readRecipe({ ...g.recipe, asRead: bad })).toBeUndefined();
});

test("a graph made before the mark was kept says what it has always said", () => {
  for (const { id, g } of [...kept, ...own].filter((q) => q.g.data)) {
    const s = sectionOf({ recipe: g.recipe, rows: g.data });
    is(`${id}: no mark`, s.recipe!.asRead === undefined);
    is(`${id}: same line`, line(s) === line(sectionOf({ recipe: asRead(g.recipe, g.data), rows: g.data })) && line(s).endsWith("."));
  }
  const { g } = own.find((q) => q.id === "211")!, typed = put(cellIn(sectionOf({ recipe: lessOf(g.recipe, ["asRead"]), rows: g.data }), "est", 0, "4.5"));
  expect(line(typed.section)).not.toContain("by hand");
});
