import "../lib/graphs/forms/all";
import { expect, test } from "@playwright/test";
import { cellIn, gridCols, rowMore, rowOut, rowsOf } from "../components/exhbt-editor/figures/graph/edit";
import { numbers } from "../components/graphs/numbers";
import { fill } from "../components/graphs/draw/text";
import { ExhbtDocSchema, emptyDoc, publicDoc, text, type ExhbtDoc } from "../lib/exhbt/blocks";
import { checkGraph, checkGraphs, newGraphSection } from "../lib/graph-check";
import { graphSteps } from "../lib/graph-maker/steps";
import { sayRight } from "../lib/graph-recipe";
import type { AskedPlan } from "../lib/graphs/asked-plan";
import type { PlotData, Recipe } from "../lib/graphs/recipe";
import { eyeFor, ROAD_PLANS } from "./graph-roads";

// A rate of a whole stretch ("22.5% by weight on days 1 to 3") is all the wrong items over all the items, so the graph's rows carry what each rate was divided
// by, in a column called `per` that nothing draws (lib/graphs/asked-draw.ts, only with set.mid "overall"). The site keeps it and never shows it. No page is opened.

const bytes = (s: string) => new TextEncoder().encode(s);
const KG = [[1, 1, 10], [2, 6, 20], [3, 2, 10], [4, 1, 10], [5, 3, 30], [6, 1, 5], [7, 2, 8], [8, 1, 8]];
const FILES = [
  { name: "write-up.md", bytes: bytes("# Wrong items\n\nBy weight, wrong items fell from 22.5% on days 1 to 3 to 11.1% on days 4 to 6, then rose to 18.8% on days 7 to 8.") },
  { name: "bins.csv", bytes: bytes(`${["day,wrong_kg,all_kg", ...KG.map((r) => r.join(","))].join("\n")}\n`) },
];
const base = ROAD_PLANS["drinking-fountains"]!;
const PLAN: AskedPlan = {
  ...base, kind: "lines", finding: "Wrong items fell from 22.5% on days 1 to 3 to 11.1% on days 4 to 6, by weight.", title: "Wrong items fell from 22.5% to 11.1% by weight", measure: "Wrong items, % of weight", rows: [], oneIs: "", also: [],
  file: { ...base.file, table: "bins.csv", y: ["wrong_kg"], over: "all_kg", times: "100", x: "day", how: "each" },
};
async function section() {
  const steps = graphSteps();
  await steps.paper(FILES);
  const shown = await steps.pictures(PLAN);
  if (!("shown" in shown)) throw new Error(JSON.stringify(shown));
  const took = steps.choose(eyeFor("A", shown.shown.length));
  if (!("graph" in took)) throw new Error(took.cant);
  const c = checkGraph(took.graph.recipe, took.graph.rows);
  if (!c.ok) throw new Error(c.why);
  return newGraphSection("graph-1", c, c.rows && { in: c.rows }, { ask: took.graph.ask });
}
const per = (d: PlotData | undefined) => d?.cols.find((c) => c.name === "per")?.v;
const titled = (r: Recipe) => fill(r.title, r);

test("the server's check keeps the column, through a save and into the published copy", async () => {
  const s = await section(), rows = rowsOf(s.recipe)!;
  expect(s.recipe?.set?.mid).toBe("overall");
  expect(rows.cols.map((c) => c.name)).toEqual(["name", "at", "v", "per"]);
  expect(per(rows)).toEqual(KG.map((r) => r[2]));
  expect(titled(s.recipe!)).toBe("Wrong items fell from 22.5% to 11.1% by weight");
  const doc: ExhbtDoc = { ...emptyDoc(), title: "Wrong items", gap: text("Do people sort their bins?"), sections: [sayRight(s)] };
  const stored = await checkGraphs(ExhbtDocSchema.parse(JSON.parse(JSON.stringify(doc))), null, async () => null);
  for (const d of [stored, publicDoc(stored)]) {
    const g = d.sections.find((q) => q.kind === "graph");
    expect(g?.kind === "graph" && per(rowsOf(g.recipe))).toEqual(KG.map((r) => r[2]));
  }
});

test("neither the row editor nor the table behind See the numbers shows it", async () => {
  const s = await section(), r = s.recipe!, rows = rowsOf(r)!;
  // Two columns to read and type in, each under a name of the graph's own.
  expect(gridCols(r, rows).map((q) => [q.col.name, q.name])).toEqual([["at", "Day"], ["v", "Wrong items, % of weight"]]);
  const table = numbers({ recipe: r, data: rows });
  expect([...table.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map((m) => m[1])).toEqual(["Day", "Wrong items, % of weight"]);
  expect(table).toContain('<th scope="row">Overall, 1 to 3</th><td>22.5%</td>');
  expect(table).toContain('<th scope="row">Overall, 4 to 6</th><td>11.1%</td>');
  expect(table).not.toMatch(/\bper\b|>10<|>30<\/td>/i);
});

test("a row typed over, taken out or added leaves it whole, and the words follow the numbers", async () => {
  const s = await section();
  // Day 2 was 6 of 20 kg. At 50% of the same 20 kg the first stretch is 13 of 40.
  const typed = cellIn(s, "v", 1, "50");
  if (!typed.ok) throw new Error(typed.why);
  expect(per(rowsOf(typed.section.recipe))).toEqual(KG.map((r) => r[2]));
  expect(titled(typed.section.recipe!)).toBe("Wrong items fell from 32.5% to 11.1% by weight");
  expect(typed.told).toContain("32.5%");
  // Without day 2 it is 3 of 20.
  const out = rowOut(s, 1);
  if (!out.ok) throw new Error(out.why);
  expect(per(rowsOf(out.section.recipe))).toEqual(KG.filter((_, i) => i !== 1).map((r) => r[2]));
  expect(titled(out.section.recipe!)).toBe("Wrong items fell from 15.0% to 11.1% by weight");
  // A new row has nothing it was divided by. Outside the stretches the title speaks of, it changes none of them.
  const more = rowMore(s);
  if (!more.ok) throw new Error(more.why);
  expect(per(rowsOf(more.section.recipe))).toEqual([...KG.map((r) => r[2]), null]);
  const day = cellIn(more.section, "at", 8, "9"), rate = day.ok ? cellIn(day.section, "v", 8, "15") : day;
  if (!rate.ok) throw new Error(rate.why);
  expect(titled(rate.section.recipe!)).toBe("Wrong items fell from 22.5% to 11.1% by weight");
  expect(checkGraph(rate.section.recipe, undefined)).toMatchObject({ ok: true });
  // Inside one of them, that stretch's rate can no longer be worked out, so the title gives way and the person is told. No number is made up.
  const inside = cellIn(more.section, "at", 8, "2.5"), there = inside.ok ? cellIn(inside.section, "v", 8, "15") : inside;
  if (!there.ok) throw new Error(there.why);
  expect(there.told).toContain("the numbers no longer show that");
  expect(titled(there.section.recipe!)).not.toMatch(/22\.5|NaN|undefined/);
  expect(checkGraph(there.section.recipe, undefined)).toMatchObject({ ok: true });
});
