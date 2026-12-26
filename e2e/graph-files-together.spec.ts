import "../lib/graphs/forms/all";
import { expect, test } from "@playwright/test";
import { fromSeveral, placeOf, standsOn } from "../components/exhbt-editor/figures/graph/edit";
import { graphsFrom } from "../components/exhbt-editor/figures/graph/from-files";
import { numbers } from "../components/graphs/numbers";
import { checkGraph } from "../lib/graph-check";
import { graphSteps } from "../lib/graph-maker/steps";
import type { AskedPlan } from "../lib/graphs/asked-plan";
import { printed } from "../lib/graphs/eye";
import type { InFile } from "../lib/graphs/read";
import type { PlotData, Recipe } from "../lib/graphs/recipe";
import { eyeFor, ROAD_PLANS } from "./graph-roads";

// Files or sheets with the same columns are read as one table (lib/graphs/stacked.ts), and the graph then says it came from "before.csv and after.csv", or from
// the sheets “Before” and “After” of one file. Every place of the site that prints where a graph's rows came from says that as a person would. No page is opened.

const bytes = (s: string) => new TextEncoder().encode(s);
const scores = (first: number, from: number) => `${["Pupil,Score", ...Array.from({ length: 12 }, (_, i) => `P${first + i},${from + ((i * 7) % 23)}`)].join("\n")}\n`;
const FILES: InFile[] = [
  { name: "write-up.md", bytes: bytes("# Scores\n\nPupils scored more after the scheme than before it.") },
  { name: "before.csv", bytes: bytes(scores(1, 40)) },
  { name: "after.csv", bytes: bytes(scores(1, 46)) },
];
const TITLE = "Scores rose after the scheme";
const base = ROAD_PLANS["drinking-fountains"]!;

async function made(): Promise<{ recipe: Recipe; rows: PlotData }> {
  const steps = graphSteps(), paper = (await steps.paper(FILES)) ?? "";
  // The paper offers the two files as one table too, and says how its rows are told apart.
  const table = /Table (T\d+), 24 rows, from before\.csv and after\.csv/.exec(paper)?.[1];
  expect(table, paper.slice(0, 1200)).toBeTruthy();
  const plan: AskedPlan = { ...base, kind: "dots", finding: TITLE, title: TITLE, measure: "Average score", rows: [], oneIs: "pupil", also: [], file: { ...base.file, table: table!, y: ["Score"], x: "file", how: "average" } };
  const shown = await steps.pictures(plan);
  if (!("shown" in shown)) throw new Error(JSON.stringify(shown));
  const took = steps.choose(eyeFor("A", shown.shown.length));
  if (!("graph" in took)) throw new Error(took.cant);
  return { recipe: took.graph.recipe as Recipe, rows: took.graph.rows as PlotData };
}

test("a graph of two files read as one passes the server's check and says where it came from in plain words", async () => {
  const { recipe, rows } = await made();
  expect(recipe.from).toEqual({ kind: "csv", file: "before.csv and after.csv" });
  expect(checkGraph(recipe, rows)).toMatchObject({ ok: true });
  expect(placeOf(recipe.from)).toBe("before.csv and after.csv");
  expect(fromSeveral(recipe.from)).toBe(true);
  // Under the graph, behind "How the data was read" and under "See the numbers".
  expect(printed({ recipe, data: rows }).behind.join(" ")).toContain("Read from before.csv and after.csv.");
  expect(numbers({ recipe, data: rows })).toMatch(/<p>[^<]* comes? from before\.csv and after\.csv\.<\/p>$/);
  // Where the editor lists the numbers a graph stands on, each has the place too.
  const stand = standsOn(recipe, rows);
  expect(stand.length).toBeGreaterThan(0);
  for (const q of stand) expect(q.from).toContain("before.csv and after.csv");
});

test("several files are told from one whose name has an and in it", () => {
  const csv = (file: string) => ({ kind: "csv" as const, file });
  for (const f of ["before.csv and after.csv", "a.csv, b.csv and c.csv", "site 1.xlsx and 4 more", "Before the scheme.csv and After the scheme.csv"]) expect(fromSeveral(csv(f)), f).toBe(true);
  for (const f of ["salt and pepper.csv", "results.csv", "before and after", "", "Tom, Dick and Harry.csv"]) expect(fromSeveral(csv(f)), f).toBe(false);
  // Sheets read together are in one file, which can be used again by itself.
  expect(fromSeveral({ kind: "sheet", file: "visits.xlsx", part: "\u201cBefore\u201d and \u201cAfter\u201d" })).toBe(false);
});

test("sheets read together are named once each, and a graph kept with their bare names still tells them apart", async () => {
  const { recipe, rows } = await made(), said = (part: string) => /<p>([^<]*)<\/p>$/.exec(numbers({ recipe: { ...recipe, from: { kind: "sheet", file: "visits.xlsx", part } }, data: rows }))?.[1] ?? "";
  expect(said("\u201cBefore\u201d and \u201cAfter\u201d")).toMatch(/ from the sheets “Before” and “After” of visits\.xlsx\.$/);
  expect(said("\u201cSite A\u201d, \u201cSite B\u201d and \u201cSite C\u201d")).toMatch(/ from the sheets “Site A”, “Site B” and “Site C” of visits\.xlsx\.$/);
  expect(said("\u201cSite A\u201d and 3 more")).toMatch(/ from the sheets “Site A” and 3 more of visits\.xlsx\.$/);
  // As graphs were kept before the engine marked the names. One sheet whose own name has an "and" in it is read as two here, as it was before: only the
  // engine can end that, by marking a single name as well.
  expect(said("3H and 3W")).toMatch(/ from the sheets “3H” and “3W” of visits\.xlsx\.$/);
  expect(said("Sheet1")).toMatch(/ from the sheet “Sheet1” of visits\.xlsx\.$/);
  // No mark is doubled, whatever the sheets are called.
  for (const part of ["\u201cBefore\u201d and \u201cAfter\u201d", "Before and after"]) expect(said(part)).not.toMatch(/““|””/);
  expect(placeOf({ kind: "sheet", file: "visits.xlsx", part: "\u201cBefore\u201d and \u201cAfter\u201d" })).toBe("“Before” and “After” in visits.xlsx");
});

test("the same files picked again in the editor give graphs of the one table", async () => {
  const got = await graphsFrom(FILES.slice(1));
  expect(got.choices.length).toBeGreaterThan(0);
  expect(got.choices.some((c) => c.recipe.from.file === "before.csv and after.csv")).toBe(true);
  for (const c of got.choices) expect(checkGraph(c.recipe, c.rows), c.name).toMatchObject({ ok: true });
});
