import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { rowsOf, standsOn, withCell, withRows, type GraphSection } from "../components/exhbt-editor/figures/graph/edit";
import { rowsCalled } from "../components/graphs/called";
import type { Checked } from "../components/graphs/draw";
import { Graph } from "../components/graphs/draw/scene";
import { numbers } from "../components/graphs/numbers";
import { chartIssues, type Chart } from "../lib/exhbt/charts";
import { checkGraph, newGraphSection } from "../lib/graph-check";
import { twinOf } from "../lib/graph-twin";
import { graphOf, planOf } from "../lib/graphs";
import { FIXTURES, is } from "./graphs";

// A graph may give the rows behind a number a name of their own: "Saturday market" for six stalls, "Team nursing" for
// six months. The plain chart, the numbers table and the editor's "what it stands on" say the same names. No page is opened.

const DAY = [212, 184, 96, 143, 77, 58], FAIR = [198, 260, 141, 205, 133, 119], sum = (v: number[]) => v.reduce((a, b) => a + b, 0), gbp = (v: number) => `£${v.toLocaleString("en-GB")}`;
const STALLS = ["Bread", "Cheese", "Flowers", "Honey", "Candles", "Soap", "Fudge", "Olives", "Plants", "Prints", "Scarves", "Tea"];
/** Two totals in a write-up, and the twelve stalls behind them in a file. */
async function market(): Promise<Checked> {
  const file = (name: string, t: string) => ({ name, bytes: new TextEncoder().encode(t) });
  const { paper } = await planOf([
    file("report.md", `# Is the Saturday market worth it?\n\nI wrote down what twelve stalls took at two markets, in pounds.\n\n| Market | Total takings |\n|---|---|\n| Weekday market | ${gbp(sum(DAY))} |\n| Saturday market | ${gbp(sum(FAIR))} |\n\nThe Saturday market took ${gbp(sum(FAIR))} in total and the weekday market ${gbp(sum(DAY))}.\n`),
    file("takings.csv", ["stall,market,takings", ...STALLS.map((n, i) => `${n},${i < 6 ? "Weekday" : "Saturday"},${[...DAY, ...FAIR][i]}`)].join("\n")),
  ]);
  const g = graphOf(paper.m, paper, {
    kind: "dots", across: [], unit: "", rowIs: "market", rowsAre: "markets", measure: "Total takings, £", strong: [], limit: "", tested: "", why: "",
    rows: [{ name: "Weekday market", values: [gbp(sum(DAY))] }, { name: "Saturday market", values: [gbp(sum(FAIR))] }],
    title: `The Saturday market took ${gbp(sum(FAIR))}, and the weekday one ${gbp(sum(DAY))}`,
  });
  return structuredClone(g.every!) as Checked;
}
const kept = (id: string) => (JSON.parse(readFileSync(join(FIXTURES, "kept", `${id}.json`), "utf8")) as { every: Checked }).every;
const passed = (g: Checked) => {
  const c = checkGraph(g.recipe, g.data);
  if (!c.ok) throw new Error(c.why);
  return c;
};
const sectionOf = (g: Checked): GraphSection => {
  const c = passed(g);
  return newGraphSection("graph-1", c, c.rows && { in: c.rows });
};
const table = (g: Checked) => [...numbers(g).matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]!.replace(/<\/t[hd]>/g, "|").replace(/<[^>]+>/g, ""));
const bars = (c: Chart) => (c.kind === "bar" ? c.rows.map((r) => `${r.label} ${r.value}`) : [c.kind]);

test("a total is checked against its rows, named as the graph names it, and worked out again when a row changes", async () => {
  const g = await market(), f = (q: Checked, name: string) => q.recipe.facts.find((x) => q.recipe.names[x.id] === name)!;
  expect(g.recipe.facts.map((x) => x.kind)).toEqual(["sum", "sum"]);
  passed(g);
  const false1 = structuredClone(g);
  Object.assign(f(false1, "Saturday market"), { value: 1096, text: "£1,096" });
  const wrong = checkGraph(false1.recipe, false1.data);
  expect(wrong.ok ? "" : wrong.why).toContain("the rows don't give that");

  const plain = twinOf(g.recipe, g.data);
  expect(chartIssues(plain, "chart")).toEqual([]);
  expect(plain).toMatchObject({ kind: "bar", yTitle: "Total takings", unit: "£" });
  expect(bars(plain)).toEqual(["Weekday market 770", "Saturday market 1056"]);

  const rows = table(g);
  expect(rows[0]).toBe("Stall|Takings|Group|");
  for (const [i, name] of STALLS.entries()) expect(rows).toContain(`${name}|${gbp([...DAY, ...FAIR][i]!)}|${i < 6 ? "Weekday" : "Saturday"} market|`);
  expect(rows).toContain("Saturday market|Total|£1,056|");
  expect(rows).toContain("Weekday market|Total|£770|");
  expect(rows.join()).not.toMatch(/ to /);

  const s = sectionOf(g), at = standsOn(s.recipe!);
  expect(at.find((q) => q.text === "£1,056")?.what).toBe("Total of 6 stalls in “Saturday market”");
  const e = withCell(s.recipe!, rowsOf(s.recipe)!, "Takings", STALLS.indexOf("Tea"), "129");
  const m = e.ok ? withRows(s, e.recipe, e.rows) : e;
  expect(m.ok ? "" : m.why).toBe("");
  if (m.ok) expect(bars(m.section.chart)).toEqual(["Weekday market 770", "Saturday market 1066"]);
});

test("a stretch of a scale keeps its place beside its name, once", () => {
  const says = (id: string) => ({ plain: bars(twinOf(kept(id).recipe, kept(id).data)), rows: table(kept(id)), on: standsOn(kept(id).recipe, kept(id).data).map((q) => q.what) });
  const harbour = says("31");
  expect(harbour.plain).toEqual(["In the town, chapter 1 to 7 10.1", "Inland, chapter 8 to 17 1.9", "After the return, chapter 18 to 32 23.6"]);
  expect(harbour.rows).toContain("Inland, chapter 8 to 17|Average|1.9|");
  expect(harbour.on.some((t) => t.endsWith("in “Inland”, chapter 8 to 17"))).toBe(true);
  const hands = says("07");
  expect(hands.plain[0]).toMatch(/^Before, week 1 to 10 /);
  expect(hands.plain[1]).toMatch(/^Week 11 to 18 /);
  // The group is a column of its own here, so its name is all there is to say.
  expect(says("08").plain.map((t) => t.replace(/ [\d.]+$/, "")).slice(0, 2)).toEqual(["Before the card", "With the card"]);
});

test("a name that already says its stretch isn't given it twice, and one that wouldn't fit goes without", () => {
  const { recipe, data } = kept("31"), G = (name: string) => new Graph({ ...recipe, names: { ...recipe.names, F9: name } }, data!), x = recipe.x!, on = [{ col: x, op: ">=" as const, value: "1" }, { col: x, op: "<=" as const, value: "7" }];
  const called = (name: string, slice = "Chapter 1 to 7", most?: number) => rowsCalled(G(name), "F9", on, slice, most);
  is("a name and its stretch", called("In the town") === "In the town, chapter 1 to 7", called("In the town"));
  is("said already", called("Chapters 1 to 7") === "Chapters 1 to 7", called("Chapters 1 to 7"));
  is("months in full", called("April to September", "Apr to Sep") === "April to September", called("April to September", "Apr to Sep"));
  is("another stretch isn't said already", called("Chapter 1", "Chapter 1 to 7") === "Chapter 1, chapter 1 to 7", called("Chapter 1", "Chapter 1 to 7"));
  is("too long for a label", called("The chapters set in the town", "Chapter 1 to 7", 40) === "The chapters set in the town", called("The chapters set in the town", "Chapter 1 to 7", 40));
  is("no name of its own", rowsCalled(G("In the town"), "F1000", on, "Chapter 1 to 7") === "Chapter 1 to 7");
});
