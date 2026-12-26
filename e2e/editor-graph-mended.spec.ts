import "../lib/graphs/forms/all";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { emptyDoc, text, type ExhbtDoc, type SectionOf } from "../lib/exhbt/blocks";
import { checkGraph, newGraphSection, recipeKept } from "../lib/graph-check";
import { graphSteps } from "../lib/graph-maker/steps";
import { rowsFileOf, sayRight } from "../lib/graph-recipe";
import { isForm, type PlotData, type Recipe } from "../lib/graphs/recipe";
import { expect, test } from "./editor-test";
import { eyeFor, ROAD_PLANS } from "./graph-roads";
import { FIXTURES } from "./graphs";
import { freshName, openDoc, openNew, readStored } from "./page-editor";

// The sheet where a student checks a graph, on a laptop and on a phone: the line about a number of the title is on whichever picture is on show and goes with
// the number (e2e/graph-told-shown.spec.ts), a quote from the write-up is whole words (e2e/graph-quotes-whole.spec.ts), and files past the eighth are named
// (e2e/graph-files-picked.spec.ts). A pair as the engine makes it is kept through the server and swapped by name (e2e/graph-pair-places.spec.ts). And the publish step, which draws a long graph of a newer kind from its rows file. EXHBT_SHOTS names a folder for a
// picture of each, for a person to look at.

type Kept = { show: string } & Record<"every" | "plain", { recipe: Recipe; data?: PlotData } | null>;
type GraphSection = SectionOf<"graph">;
const SIZES = [{ name: "laptop", width: 1280, height: 800 }, { name: "phone", width: 390, height: 844 }] as const;
const FILE = "Your write-up says 41 N/mm\u00b2. Your file gives 40 N/mm\u00b2, so the title says that. Check which is right.";
const LUCK = "Each mark here stands for several readings, and luck can only be tried on the readings themselves. So readers aren\u2019t offered \u201cCould it be luck?\u201d.";
const kept = (n: string) => JSON.parse(readFileSync(join(FIXTURES, "kept", `${n}.json`), "utf8")) as Kept;
const checked = (g: Kept["plain"]) => {
  const c = checkGraph(g!.recipe, g!.data);
  if (!c.ok) throw new Error(c.why);
  return { c, data: c.rows && { in: c.rows } };
};
const docOf = (title: string, graph: GraphSection): ExhbtDoc => ({ ...emptyDoc(), title, gap: text("Nobody had measured it."), sections: [{ id: "findings", kind: "findings", items: [text("It held.")] }, graph] });
const sheet = (page: Page) => page.locator('dialog[data-sheet="chart"]');
const shot = async (page: Page, name: string) => {
  if (process.env.EXHBT_SHOTS) await page.screenshot({ path: join(process.env.EXHBT_SHOTS, `${name}.png`) });
};
const open = async (page: Page, name: string) => {
  const s = sheet(page).locator("summary", { hasText: new RegExp(`^${name}$`) });
  await s.click();
  await expect(s.locator("..")).toHaveAttribute("open", "");
};
/** The gym's road (e2e/fixtures/graphs/roads) with 600 members in its file: the fuller picture of the pair, of a newer kind, with more rows than a recipe holds. */
async function longGraph() {
  const dir = join(FIXTURES, "roads", "gym-members-staying"), [head, ...rows] = readFileSync(join(dir, "members.csv"), "utf8").trim().split("\n");
  const members = `${[head, ...Array.from({ length: 600 }, (_, i) => [`M${String(i + 1).padStart(3, "0")}`, ...rows[i % rows.length]!.split(",").slice(1)].join(","))].join("\n")}\n`;
  const steps = graphSteps();
  await steps.paper([{ name: "report.md", bytes: new Uint8Array(readFileSync(join(dir, "report.md"))) }, { name: "members.csv", bytes: new TextEncoder().encode(members) }]);
  const made = await steps.pictures(ROAD_PLANS["gym-members-staying"]);
  if (!("shown" in made)) throw new Error(JSON.stringify(made));
  const took = steps.choose(eyeFor("B", made.shown.length));
  if (!("graph" in took)) throw new Error(took.cant);
  return took.graph;
}
const GYM = "Your write-up says 35.7. Your file gives 35.6, so the title says that. Check which is right.";
/** The gym's road once more, with a write-up and a plan that say 35.7 weeks where the file's own average is 35.6: the pair as the engine makes it, lines and all. */
async function gymPair() {
  const dir = join(FIXTURES, "roads", "gym-members-staying"), title = "Members on the free induction stayed 35.7 weeks on average";
  const report = `${readFileSync(join(dir, "report.md"), "utf8")}\n\n${title}.\n`;
  const steps = graphSteps();
  await steps.paper([{ name: "report.md", bytes: new TextEncoder().encode(report) }, { name: "members.csv", bytes: new Uint8Array(readFileSync(join(dir, "members.csv"))) }]);
  const made = await steps.pictures({ ...ROAD_PLANS["gym-members-staying"]!, title, finding: title });
  if (!("shown" in made)) throw new Error(JSON.stringify(made));
  const took = steps.choose(eyeFor("B", made.shown.length));
  if (!("graph" in took)) throw new Error(took.cant);
  return took.graph;
}
/** A new project of someone who gets the new graphs, with this graph kept as the start keeps one: through the server, into the section "graph-1". */
async function keptByServer(page: Page, name: string, title: string, graph: Awaited<ReturnType<typeof gymPair>>): Promise<GraphSection> {
  const id = await openNew(page, freshName(name));
  expect((await page.request.get("/dev/admin?role=admin")).status()).toBe(200);
  expect((await page.request.post("/api/admin/try", { form: { part: "graphs", on: "1" }, maxRedirects: 0 })).status()).toBe(303);
  const short = checked(kept("08").plain), place = { ...sayRight(newGraphSection("graph-1", short.c, short.data, { ask: { questions: [], marked: [] } })), id: "graph-1" };
  await page.evaluate((d) => window.__exhbtEditor!.patchDoc(() => d), { ...emptyDoc(), title, sections: [place] } as ExhbtDoc);
  const stored = async () => ((await readStored(page, id)).working as ExhbtDoc | null)?.sections.find((q) => q.kind === "graph") as GraphSection | undefined;
  await expect.poll(async () => (await stored())?.id, { timeout: 20_000 }).toBe("graph-1");
  const res = await page.request.post(`/api/exhbts/${id}/graph`, { data: { sectionId: "graph-1", ...graph } });
  expect(res.ok(), await res.text()).toBe(true);
  const { section } = (await res.json()) as { section: GraphSection };
  // The editor takes the section the server gives back.
  await page.evaluate((g) => window.__exhbtEditor!.patchDoc((d) => ({ ...d, sections: d.sections.map((q) => (q.id === "graph-1" ? g : q)) })), section);
  return section;
}
/** Nothing in the sheet runs out of it sideways. */
const inside = (page: Page) => sheet(page).evaluate((d) => [...d.querySelectorAll("[data-graph-told], .xe-graph-list li, [data-left-out]")].every((e) => e.getBoundingClientRect().right <= d.getBoundingClientRect().right + 1 && e.scrollWidth <= e.clientWidth + 1));

for (const size of SIZES) {
  test.describe(`on a ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("the line about the title's number is on both pictures of a pair, and goes when the title is written without the number", async ({ page }) => {
      const k = kept("03"), show = checked(k.every), other = checked(k.plain);
      const pair = newGraphSection("graph-1", show.c, show.data, { other: recipeKept(other.c, other.data), ask: { questions: [], marked: [], told: [FILE, LUCK], toldOther: [FILE] } });
      await openDoc(page, freshName("toldtitle"), docOf("Does glass weaken concrete?", pair));
      await page.getByRole("button", { name: "Check this graph: Graph 1", exact: true }).click();
      const s = sheet(page), told = s.locator("[data-graph-told]"), which = s.getByRole("group", { name: "What it shows" }).getByRole("radio", { checked: false });
      await expect(s.locator(".graph")).toBeVisible();
      await expect(told).toHaveText([FILE, LUCK]);
      expect(await inside(page)).toBe(true);
      // The open sheet doesn't make the page under it wider than the window.
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      // The other picture stands under the same title, with its number tied in, and says the same of it.
      await which.check();
      await expect(told).toHaveText([FILE]);
      await which.check();
      await expect(told).toHaveText([FILE, LUCK]);

      // A title of their own with no 40 in it: the line that says the title has the file's number goes, and the one about luck stays.
      await open(page, "Words");
      const title = s.getByRole("textbox", { name: "Title" });
      await title.fill("Glass up to a fifth still passes");
      await title.blur();
      await expect(told).toHaveText([LUCK]);
      // The number back in their own words brings it back.
      await title.fill("A fifth of glass still gives 40 N/mm\u00b2");
      await title.blur();
      await expect(told).toHaveText([FILE, LUCK]);
    });

    test("a pair as the engine makes it, kept by the server: the line about the title's number is on both pictures and goes with the number", async ({ page }) => {
      test.slow();
      const section = await keptByServer(page, "toldreal", "Which offer keeps members?", await gymPair());
      // The server keeps the lines for the student, one for each picture.
      expect(section.ask?.told).toEqual([GYM]);
      expect(section.ask?.toldOther).toEqual([GYM]);
      await page.getByRole("button", { name: "Check this graph: Graph 1", exact: true }).click();
      const s = sheet(page), told = s.locator("[data-graph-told]").filter({ hasText: "so the title says that" });
      const which = s.getByRole("group", { name: "What it shows" }).getByRole("radio", { checked: false });
      await expect(s.locator(".graph .gx-plot").first()).toBeVisible({ timeout: 30_000 });
      // The fuller picture opens, under the title with the file's number, and says what was changed.
      await expect(s.locator(".graph .gx-title").first()).toHaveText("Members on the free induction stayed 35.6 weeks on average");
      await expect(told).toHaveText([GYM]);
      expect(await inside(page)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      await told.first().scrollIntoViewIfNeeded();
      await shot(page, `told-first-${size.name}`);
      // The other picture is picked by its name, and the one pressed is the one picked: each name keeps its place.
      const names = s.getByRole("group", { name: "What it shows" }).locator("label");
      await expect(names).toHaveText(["Who was left", "A dot for each"]);
      await expect(s.getByRole("radio", { name: "Who was left" })).toBeChecked();
      await which.check();
      await expect(names).toHaveText(["Who was left", "A dot for each"]);
      await expect(s.getByRole("radio", { name: "A dot for each" })).toBeChecked();
      await expect(told).toHaveText([GYM]);
      await told.first().scrollIntoViewIfNeeded();
      await shot(page, `told-other-${size.name}`);
      await which.check();
      await expect(s.getByRole("radio", { name: "Who was left" })).toBeChecked();
      await expect(told).toHaveText([GYM]);

      await open(page, "Words");
      const title = s.getByRole("textbox", { name: "Title" });
      await title.fill("Members on the free induction stayed longer");
      await title.blur();
      await expect(told).toHaveCount(0);
      await s.locator(".graph").first().scrollIntoViewIfNeeded();
      await shot(page, `told-retitled-${size.name}`);
      await title.fill("On the free induction members stayed 35.6 weeks");
      await title.blur();
      await expect(told).toHaveText([GYM]);

      // The numbers behind the graph open under it. A table wider than the sheet scrolls in its own box and pushes nothing else sideways.
      const see = s.getByRole("button", { name: "See the numbers" }).first(), numbers = s.locator(`[id="${await see.getAttribute("aria-controls")}"]`);
      await see.click();
      await expect(numbers.locator("table").first()).toBeVisible();
      expect(await numbers.evaluate((e) => getComputedStyle(e).overflowX === "auto" && e.getBoundingClientRect().right <= e.closest("dialog")!.getBoundingClientRect().right + 1)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      await numbers.scrollIntoViewIfNeeded();
      await shot(page, `numbers-${size.name}`);
    });

    test("a quote from the write-up reads as whole words in the list of where the numbers came from", async ({ page }) => {
      const g = checked(kept("09").plain);
      await openDoc(page, freshName("quotes"), docOf("Why the schools Act came in 1882", newGraphSection("graph-1", g.c, g.data, { ask: { questions: [], marked: [] } })));
      await page.getByRole("button", { name: "Check this graph: Graph 1", exact: true }).click();
      const s = sheet(page), quotes = s.getByRole("region", { name: "Where its numbers came from" }).locator("q");
      await expect(s.locator(".graph")).toBeVisible();
      const said = await quotes.allTextContents();
      expect(said.length).toBeGreaterThan(0);
      // The engine kept "ues that the money problem …" and "d made a law necessary …": neither is shown from the middle of its first word.
      for (const q of said) expect(q).toMatch(/^(?:\u2026 |[\p{Lu}\d])/u);
      expect(said.some((q) => q.startsWith("\u2026 "))).toBe(true);
      expect(await inside(page)).toBe(true);
      await s.getByRole("region", { name: "Where its numbers came from" }).scrollIntoViewIfNeeded();
      await shot(page, `quotes-${size.name}`);
    });

    test("nine files picked at once: eight are read and the ninth is named", async ({ page }) => {
      const k = kept("97"), g = checked(k.show === "every" ? k.every : k.plain);
      await openDoc(page, freshName("ninefiles"), docOf("Which depth wins?", sayRight(newGraphSection("graph-1", g.c, g.data, { ask: { questions: [], marked: [] } }))));
      await page.getByRole("button", { name: "Edit graph: Graph 1", exact: true }).click();
      const s = sheet(page);
      await expect(s.locator(".graph")).toBeVisible();
      await open(page, "Numbers");
      const day = (d: number) => ({ name: `day ${d}.csv`, mimeType: "text/csv", buffer: Buffer.from(`Shop,Takings\n${Array.from({ length: 12 }, (_, i) => `S${i + 1},${400 + ((i * 37 + d * 11) % 23) * 6 + d * 15}`).join("\n")}\n`) });
      await s.getByLabel("A file with your numbers").setInputFiles(Array.from({ length: 9 }, (_, i) => day(i + 1)));
      await expect(s.locator("[data-left-out]")).toHaveText("Up to eight files are read together, so day 9.csv was left out.");
      await expect(s.getByRole("list", { name: "Graphs to choose from" }).getByRole("listitem").first()).toBeVisible({ timeout: 30_000 });
      expect(await inside(page)).toBe(true);
      await s.locator("[data-left-out]").scrollIntoViewIfNeeded();
      await shot(page, `nine-files-${size.name}`);
      // Eight or fewer the next time: nothing is said.
      await s.getByLabel("A file with your numbers").setInputFiles([day(1), day(2)]);
      await expect(s.locator("[data-left-out]")).toHaveCount(0);
    });

    test("the publish step draws a long graph of a newer kind from its rows file, and says who can read it", async ({ page }) => {
      test.slow();
      const graph = await longGraph();
      expect(isForm((graph.recipe as Recipe).form)).toBe(false);
      const section = await keptByServer(page, "longpublish", "Which offer keeps members?", graph);
      expect(rowsFileOf(section.recipe!), "its rows are in a file of their own").toBeTruthy();
      await page.getByRole("button", { name: "Check this graph: Graph 1", exact: true }).click();
      const s = sheet(page);
      await expect(s.locator(".graph .gx-plot").first()).toBeVisible({ timeout: 30_000 });
      await shot(page, `long-sheet-${size.name}`);
      await s.getByRole("button", { name: "Looks right" }).click();
      await s.getByRole("button", { name: "Done" }).click();

      await page.locator("[data-topbar] .xe-publish").click();
      const says = page.locator('dialog[data-sheet="publish"] [data-publish-graphs]');
      await expect(says).toContainText("Anyone who opens your page can read the names and numbers in this graph.");
      // The drawing itself, from the rows the step fetched, and no sentence in its place.
      await expect(says.locator(".graph .gx-plot").first()).toBeVisible({ timeout: 30_000 });
      await expect(says).not.toContainText(/can't be shown|plain version|more than 400 rows/);
      expect(await says.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
      await says.scrollIntoViewIfNeeded();
      await shot(page, `long-publish-${size.name}`);
    });
  });
}
