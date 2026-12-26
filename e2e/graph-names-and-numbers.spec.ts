import "../lib/graphs/forms/all";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { numbers } from "../components/graphs/numbers";
import { emptyDoc, publicDoc, text, type ExhbtDoc, type Section } from "../lib/exhbt/blocks";
import type { Chart } from "../lib/exhbt/charts";
import { checkRows, notFoundLeft, thingsLeft } from "../lib/exhbt/numbers";
import { tidyName } from "../lib/folder/tidy";
import { detailsOf } from "../lib/graph-maker/private";
import { graphSteps } from "../lib/graph-maker/steps";
import { aboutTitle, asItReads, publicRecipe, titleBears, toldNow } from "../lib/graph-recipe";
import { printed } from "../lib/graphs/eye";
import { planOf } from "../lib/graphs/graph5";
import type { Recipe } from "../lib/graphs/recipe";
import { eyeFor, ROAD_PLANS } from "./graph-roads";

/**
 * People name a data file after themselves, or put a student or candidate number in it. No copy of a graph that leaves with a page holds that name, and no
 * line of one prints it. And what stands on a graph we drew is said to be ours: "we couldn't find it in your files" would be untrue. No page is opened.
 */

const ROADS = join(__dirname, "fixtures/graphs/roads"), NAME = "Anna Bell 40213 gym.csv";
/** The gym's project, its data file called after the person who made it. */
const gym = () =>
  readdirSync(join(ROADS, "gym-members-staying")).map((f) => ({ name: f.endsWith(".csv") ? NAME : f, bytes: new Uint8Array(readFileSync(join(ROADS, "gym-members-staying", f))) }));
async function made() {
  const steps = graphSteps();
  await steps.paper(gym());
  const got = await steps.pictures(ROAD_PLANS["gym-members-staying"]!);
  if (!("shown" in got)) throw new Error(JSON.stringify(got));
  const took = steps.choose(eyeFor("A", got.shown.length));
  if (!("graph" in took)) throw new Error(took.cant);
  return { shown: got.shown, graph: took.graph };
}

test("no copy of a graph that leaves with a page holds the file's name, and it prints the same", async () => {
  const { shown } = await made();
  expect(shown.length).toBeGreaterThan(0);
  for (const { g } of shown) {
    const recipe = { ...(g.recipe as Recipe), from: { ...(g.recipe as Recipe).from, file: NAME } }, rows = g.data, live = publicRecipe(recipe);
    expect(JSON.stringify(live)).not.toMatch(/Anna|Bell|40213/);
    expect(live.from.kind).toBe(recipe.from.kind);
    // Nothing the picture or its table prints has it either, for the person as for anybody else.
    for (const r of [recipe, live]) {
      const said = printed({ recipe: r, data: rows });
      expect(JSON.stringify(said)).not.toMatch(/Anna|40213/);
      expect(said.behind.join(" ")).toContain("Read from the data file.");
      expect(numbers({ recipe: r, data: rows })).toMatch(/ comes? from the data file\.<\/p>$/);
    }
    expect(printed({ recipe: live, data: rows })).toEqual(printed({ recipe, data: rows }));
  }
});

test("a number in a file's name refuses no graph", async () => {
  const { paper } = await planOf(gym()), { shown } = await made(), tells = detailsOf(paper).shown;
  for (const { g } of shown) {
    const named = (file: string) => ({ ...g, recipe: { ...(g.recipe as Recipe), from: { ...(g.recipe as Recipe).from, file } } }) as typeof g;
    expect(tells(named("B1234567_results.xlsx"))).toBe(false);
    // Somebody's address or phone number that the picture itself would print still does.
    for (const title of ["ana.bell@uni.ac.uk stayed longest", "07700 900123 stayed longest"]) expect(tells({ ...g, recipe: { ...(g.recipe as Recipe), title } } as typeof g), title).toBe(true);
  }
});

test("student and candidate numbers come out of a file's name, and dates stay", () => {
  for (const [name, then] of [
    ["40213_dissertation.xlsx", "dissertation.xlsx"],
    ["B1234567_results.xlsx", "results.xlsx"],
    ["results AB1234567.csv", "results.csv"],
    ["survey 40213 final.csv", "survey final.csv"],
    ["rents 010324.csv", "rents 010324.csv"],
    ["202403 counts.csv", "202403 counts.csv"],
    ["240301 counts.csv", "240301 counts.csv"],
    ["essay (2).docx", "essay (2).docx"],
    ["2025-03-01 notes.md", "2025-03-01 notes.md"],
    ["census 2021.csv", "census 2021.csv"],
    ["5000 m times.csv", "5000 m times.csv"],
  ] as const)
    expect(tidyName(name), name).toBe(then);
});

const bar = (title: string, ...values: number[]): Chart => ({ kind: "bar", title, rows: values.map((value, i) => ({ label: `Week ${"abcdefgh"[i]}`, value })) }) as Chart;
const doc = (sections: Section[], more: Partial<ExhbtDoc> = {}): ExhbtDoc => ({ ...emptyDoc(), title: "Who stays longest?", flow: [], checks: {}, sections, ...more });

test("the numbers on a graph we drew are one row, said to be ours, and what the AI wrote beside them still has to be found", async () => {
  const { graph } = await made(), recipe = graph.recipe as Recipe;
  const ours = { id: "graph-1", kind: "graph", chart: bar("Stays, weeks", 702, 35.6), recipe } as unknown as Section;
  const mine = doc([{ id: "findings", kind: "findings", items: [text("Members stayed 41 days longer.")] }, ours], { unverified: ["702", "35.6", "41"] });
  const rows = checkRows(mine, []);
  expect(rows.filter((r) => r.drawn).map((r) => [r.kind, r.path, r.numbers.length])).toEqual([["found", "sections.1.chart", 2]]);
  expect(rows.filter((r) => r.kind === "missing").flatMap((r) => r.numbers)).toEqual(["41"]);
  expect(notFoundLeft(mine, [])).toEqual(["41"]);
  // Every one of them is still looked at by the person before anything goes live (decision 0048).
  expect(thingsLeft(mine).numbers).toBe(3);

  // The AI's own plain graph has nobody's rows behind it, so a number of it we can't find is still said to be missing.
  const plain = doc([{ id: "graph-1", kind: "graph", chart: bar("Stays, weeks", 702, 35.6) } as Section], { unverified: ["702", "35.6"] });
  expect(checkRows(plain, []).some((r) => r.drawn)).toBe(false);
  expect(notFoundLeft(plain, [])).toEqual(["702", "35.6"]);

  // A number that the project says elsewhere first is the AI's there, whatever stands on the graph.
  const both = doc([{ id: "findings", kind: "findings", items: [text("They stayed 702 days.")] }, ours], { unverified: ["702"] });
  expect(notFoundLeft(both, [])).toEqual(["702"]);
});

test("a published project holds no file's name in either of its graphs", async () => {
  const { graph } = await made();
  const s = { id: "graph-1", kind: "graph", chart: bar("Stays, weeks", 1, 2), recipe: { ...(graph.recipe as Recipe), from: { kind: "csv", file: NAME } }, ...(graph.other ? { other: graph.other } : {}) } as unknown as Section;
  const live = publicDoc(doc([s], { unverified: [] }));
  expect(JSON.stringify(live)).not.toMatch(/Anna|Bell|40213/);
});

test("the line that a title's number isn't on the graph goes with the number, and comes back with it", () => {
  const LINE = "The title says 25.1 s. That is in your write-up, and this graph doesn\u2019t show it. Check that the two go together.";
  // It is true of one picture, so it isn't the kind that both of a pair are given.
  expect(aboutTitle(LINE)).toBe(false);
  expect(titleBears(LINE, "The first sprint took 25.1 s")).toBe(true);
  expect(titleBears(LINE, "The first sprint was the quickest")).toBe(false);
  const ask = { told: [LINE, "One row is left out."] } as never;
  expect(toldNow(ask, true, false, asItReads("The first sprint took 25.1 s", { facts: [], stated: [] }))).toEqual([LINE, "One row is left out."]);
  expect(toldNow(ask, true, false, "The first sprint was the quickest")).toEqual(["One row is left out."]);
});
