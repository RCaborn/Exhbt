import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { emptyDoc, publicDoc, text, type ExhbtDoc, type SectionOf } from "../lib/exhbt/blocks";
import { checkGraph, newGraphSection, recipeKept } from "../lib/graph-check";
import { isSaid } from "../lib/graph-recipe";
import type { PlotData, Recipe } from "../lib/graphs/recipe";
import { expect, test } from "./editor-test";
import { FIXTURES } from "./graphs";
import { docNow, freshName, openDoc, waitSaved } from "./page-editor";

// What the engine tells the student alone about a graph it made (`ask.told`, lib/graph-recipe.ts): they read it where they check the
// graph, before they say it is right. How it gets there, and that nobody else gets it, is e2e/graph-told.spec.ts.

type Kept = { show: string } & Record<"every" | "plain", { recipe: Recipe; data?: PlotData } | null>;
type GraphSection = SectionOf<"graph">;
const FIRST = ["Your write-up says 27. The two figures for 1845 are 28 apart, so the title says that. Check which is right.", "Each mark here stands for several readings, and luck can only be tried on the readings themselves. So readers aren\u2019t offered \u201cCould it be luck?\u201d."];
const SECOND = ["Your boxes differ in width. Ours are all one width."];
function pairOf(n: string): GraphSection {
  const k = JSON.parse(readFileSync(join(FIXTURES, "kept", `${n}.json`), "utf8")) as Kept;
  const of = (g: Kept["plain"]) => {
    const c = checkGraph(g!.recipe, g!.data);
    if (!c.ok) throw new Error(c.why);
    return { c, data: c.rows && { in: c.rows } };
  };
  const show = of(k.every), other = of(k.plain);
  return newGraphSection("graph-1", show.c, show.data, { other: recipeKept(other.c, other.data), ask: { questions: [], marked: [], told: FIRST, toldOther: SECOND } });
}
const docOf = (graph: GraphSection): ExhbtDoc => ({
  ...emptyDoc(),
  title: "Does glass weaken concrete?",
  gap: text("Waste glass could replace some sand."),
  flow: [{ step: "Cast the cubes" }, { step: "Cured them" }, { step: "Crushed each one" }],
  sections: [{ id: "findings", kind: "findings", items: [text("Glass weakened it.")] }, graph],
});
const sheet = (page: Page) => page.locator('dialog[data-sheet="chart"]');
const graphIn = (d: ExhbtDoc) => d.sections.find((s) => s.id === "graph-1") as GraphSection;

test("what the making of a graph changed is read before the yes, follows the picture on show, and goes once it is said to be right", async ({ page }) => {
  const doc = docOf(pairOf("03")), { id } = await openDoc(page, freshName("graphtold"), doc);
  await page.getByRole("button", { name: "Check this graph: Graph 1", exact: true }).click();
  const s = sheet(page), told = s.locator("[data-graph-told]");
  await expect(s.locator(".graph")).toBeVisible();
  await expect(told).toHaveText(FIRST);
  // They stand over the list of where the numbers came from, and the button is still in reach.
  const [line, list, right] = [await told.first().boundingBox(), await s.getByRole("region", { name: "Where its numbers came from" }).getByRole("heading").boundingBox(), s.getByRole("button", { name: "Looks right" })];
  expect(line!.y).toBeLessThan(list!.y);
  // No line is cut off or runs out of the sheet.
  for (const p of await told.all()) expect(await p.evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= e.closest("dialog")!.getBoundingClientRect().right)).toBe(true);

  // The other picture of the pair has its own.
  await s.getByRole("group", { name: "What it shows" }).getByRole("radio", { checked: false }).check();
  await expect(told).toHaveText(SECOND);
  await s.getByRole("group", { name: "What it shows" }).getByRole("radio", { checked: false }).check();
  await expect(told).toHaveText(FIRST);

  await right.click();
  await expect(right).toHaveCount(0);
  await expect(told).toHaveCount(0);
  await waitSaved(page, id);
  const now = graphIn(await docNow(page));
  expect(isSaid(now)).toBe(true);
  // What goes live holds none of it.
  expect(JSON.stringify(publicDoc(await docNow(page)))).not.toMatch(/Check which is right|differ in width|told/);
});
