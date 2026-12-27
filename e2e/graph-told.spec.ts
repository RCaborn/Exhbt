import "../lib/graphs/forms/all";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { emptyDoc, ExhbtDocSchema, liveDoc, publicDoc, text, type ExhbtDoc } from "../lib/exhbt/blocks";
import { askOf, checkGraph, checkGraphs, newGraphSection, recipeKept } from "../lib/graph-check";
import { graphSteps, toldOf } from "../lib/graph-maker/steps";
import { GraphAskSchema, sayRight, swapPair, toldNow, type GraphAsk } from "../lib/graph-recipe";
import type { AskedPlan } from "../lib/graphs/asked-plan";
import type { InFile } from "../lib/graphs/read";
import { eyeFor, ROAD_PLANS } from "./graph-roads";

// What the engine says to the student alone about a graph it made (Choice.told, lib/graphs/eye.ts): it goes with the graph as `ask.told`, is read where the
// graph is checked, and is nobody else's. No page is opened; the editor's sheet is e2e/editor-graph-told.spec.ts.

const bytes = (s: string) => new TextEncoder().encode(s);
/** A write-up that says 1155 ms where the file's own figure is 1,153.2: the title takes the file's, and the student is told. */
const TURNS: InFile[] = [
  { name: "write-up.md", bytes: bytes("# Turned letters\n\nPeople took 1155 ms at 180 degrees.") },
  { name: "turns.csv", bytes: bytes("Angle,Time (ms)\n0,702.4\n60,760.1\n120,921.8\n180,1153.2\n") },
];
const TITLE = "Upside-down letters took 1155 ms to read";
const PLAN: AskedPlan = {
  ...ROAD_PLANS["drinking-fountains"]!, kind: "lines", finding: TITLE, title: TITLE, measure: "Response time (ms)", acrossName: "Angle, degrees", rows: [], oneIs: "", also: [],
  file: { ...ROAD_PLANS["drinking-fountains"]!.file, table: "turns.csv", y: ["Time (ms)"], x: "Angle", how: "each" },
};

async function made() {
  const steps = graphSteps(), paper = await steps.paper(TURNS);
  const shown = await steps.pictures(PLAN);
  if (!("shown" in shown)) throw new Error(JSON.stringify(shown));
  const took = steps.choose(eyeFor("A", shown.shown.length));
  if (!("graph" in took)) throw new Error(took.cant);
  return { paper, question: shown.question, graph: took.graph };
}
const project = (...sections: ExhbtDoc["sections"]): ExhbtDoc => ({ ...emptyDoc(), title: "Turned letters", gap: text("Do turned letters take longer to read?"), sections });

test("the engine's one text is the lines it was made of, each short enough to keep", () => {
  const a = "Your write-up says 27. The two figures for 1845 are 28 apart, so the title says that. Check which is right.", b = "Your boxes differ in width. Ours are all one width.";
  const luck = "Each mark here stands for several readings, and luck can only be tried on the readings themselves. So readers aren\u2019t offered \u201cCould it be luck?\u201d.";
  expect(toldOf(`${a} ${b} ${luck}`, [a, b])).toEqual([a, b, luck]);
  expect(toldOf(luck, [a, b])).toEqual([luck]);
  expect(toldOf(undefined, [a])).toEqual([]);
  // A line that is too long ends at its last whole sentence, and never in the middle of one.
  const long = `${"A long sentence about a number. ".repeat(14)}`.trim(), cut = toldOf(long, [])[0]!;
  expect(long.length).toBeGreaterThan(400);
  expect(cut.length).toBeLessThanOrEqual(400);
  expect(cut.endsWith("number.")).toBe(true);
  expect(GraphAskSchema.safeParse({ questions: [], marked: [], told: toldOf(`${a} ${b} ${luck}`, [a, b]) }).success).toBe(true);
});

test("a graph the steps make carries what the student is told, and nothing sent to Haiku holds it", async () => {
  const { paper, question, graph } = await made(), told = graph.ask.told ?? [];
  expect(told.length).toBeGreaterThan(0);
  expect(told.join(" ")).toMatch(/1155 ms/);
  expect(told.join(" ")).toMatch(/1,?153 ms/);
  expect(told.some((t) => /Check which is right\.$/.test(t))).toBe(true);
  for (const t of told) expect(t.length).toBeLessThanOrEqual(400);
  // The paper and the question about the pictures were made before, and neither says it.
  for (const sent of [paper ?? "", JSON.stringify(question)]) expect(sent).not.toContain("Check which is right");
  // The graph's own words don't either: it is said beside the graph, to one person.
  expect(JSON.stringify(graph.recipe)).not.toContain("Check which is right");
});

test("one line from a file, which has no name, passes the server's check, and a nameless group among others still doesn't", async () => {
  const { graph } = await made(), rows = graph.rows as { rows: number; cols: { name: string; levels?: string[]; v?: (number | null)[] }[] };
  expect(rows.cols.find((c) => c.name === "name")?.levels).toEqual([""]);
  expect(checkGraph(graph.recipe, rows)).toMatchObject({ ok: true });
  const two = { ...rows, cols: rows.cols.map((c) => (c.name === "name" ? { ...c, levels: ["", "Other"], v: [0, 0, 1, 1] } : c)) };
  expect(checkGraph(graph.recipe, two)).toMatchObject({ ok: false, why: "name has a group with no name." });
  const out = { ...rows, cols: rows.cols.map((c) => (c.name === "name" ? { ...c, v: [0, 0, 0, 1] } : c)) };
  expect(checkGraph(graph.recipe, out)).toMatchObject({ ok: false, why: "name has a group with no name." });
});

test("the server keeps it with the graph for its owner, and no visitor, published copy or rewrite gets it", async () => {
  const { graph } = await made(), c = checkGraph(graph.recipe, graph.rows);
  if (!c.ok) throw new Error(c.why);
  const section = newGraphSection("graph-1", c, c.rows && { in: c.rows }, { ask: graph.ask });
  expect(section.ask?.told).toEqual(graph.ask.told);
  // It is still there after the project is read back and saved again, for as long as nobody has said the graph is right, and afterwards.
  const doc = project({ id: "findings", kind: "findings", items: [text("Turned letters took longer.")] }, section);
  const stored = (await checkGraphs(ExhbtDocSchema.parse(JSON.parse(JSON.stringify(doc))), null, async () => null)).sections.find((s) => s.kind === "graph");
  expect(stored?.kind === "graph" && stored.ask?.told).toEqual(graph.ask.told);
  const yes = project(doc.sections[0]!, sayRight(section));
  for (const out of [publicDoc(doc), publicDoc(yes), liveDoc(yes)]) expect(JSON.stringify(out)).not.toContain("Check which is right");
  expect(JSON.stringify(liveDoc(yes))).not.toContain("\"ask\"");
  // No call to Haiku is sent a graph section's own parts: nothing under lib/ai reads what a graph asks or tells.
  const ai = join(__dirname, "../lib/ai"), files = (readdirSync(ai, { recursive: true }) as string[]).filter((f) => f.endsWith(".ts"));
  expect(files.length).toBeGreaterThan(20);
  for (const f of files) expect(readFileSync(join(ai, f), "utf8"), f).not.toMatch(/graph-recipe|GraphAsk|\bask\??\.(?:told|questions|marked|quotes)/);
});

test("what is told goes with its graph when the pair is swapped, and hidden characters are refused", async () => {
  const { graph } = await made(), c = checkGraph(graph.recipe, graph.rows);
  if (!c.ok) throw new Error(c.why);
  const ask = { questions: [], marked: [], told: ["About the first."], toldOther: ["About the second."] };
  const pair = newGraphSection("graph-1", c, c.rows && { in: c.rows }, { ask, other: recipeKept(c, c.rows && { in: c.rows }) }), swapped = swapPair(pair);
  expect([swapped.ask?.told, swapped.ask?.toldOther]).toEqual([["About the second."], ["About the first."]]);
  expect(swapPair(swapped).ask).toEqual(pair.ask);
  // One with nothing said of the other shows nothing after the swap.
  const one = swapPair({ ...pair, ask: { questions: [], marked: [], told: ["About the first."] } as GraphAsk });
  expect([one.ask?.told, one.ask?.toldOther]).toEqual([undefined, ["About the first."]]);
  // With no other graph there is nothing to say of one.
  expect(newGraphSection("graph-1", c, c.rows && { in: c.rows }, { ask }).ask).toEqual({ questions: [], marked: [], told: ["About the first."] });
  expect(askOf({ questions: [], marked: [], told: ["Is\u202e it?"] })).toEqual({ questions: [], marked: [] });
  expect(askOf({ questions: [], marked: [], told: ["a", "b", "c", "d", "e"] })).toEqual({ questions: [], marked: [] });
});

test("what is told is read until the yes, and goes once a row is changed by hand, when it no longer describes the graph", () => {
  const ask: GraphAsk = { questions: [], marked: [], told: ["Your file gives 1,153 ms, so the title says that.", "Your file gives 1,153 ms, so the title says that.", "Two rows had no number."] };
  expect(toldNow(ask, true, false)).toEqual(["Your file gives 1,153 ms, so the title says that.", "Two rows had no number."]);
  // A row typed over rewrites the title, so a line about the title as it was made would be false.
  expect(toldNow(ask, true, true)).toEqual([]);
  expect(toldNow(ask, false, false)).toEqual([]);
  expect(toldNow(undefined, true, false)).toEqual([]);
  // It is still kept: taking the change back brings it back.
  expect(ask.told).toHaveLength(3);
});
