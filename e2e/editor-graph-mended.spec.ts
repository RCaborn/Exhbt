import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { emptyDoc, text, type ExhbtDoc, type SectionOf } from "../lib/exhbt/blocks";
import { checkGraph, newGraphSection, recipeKept } from "../lib/graph-check";
import { sayRight } from "../lib/graph-recipe";
import type { PlotData, Recipe } from "../lib/graphs/recipe";
import { expect, test } from "./editor-test";
import { FIXTURES } from "./graphs";
import { freshName, openDoc } from "./page-editor";

// The sheet where a student checks a graph, on a laptop and on a phone: the line about a number of the title is on whichever picture is on show and goes with
// the number (e2e/graph-told-shown.spec.ts), a quote from the write-up is whole words (e2e/graph-quotes-whole.spec.ts), and files past the eighth are named
// (e2e/graph-files-picked.spec.ts). EXHBT_SHOTS names a folder for a picture of each, for a person to look at.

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
      await shot(page, `told-first-${size.name}`);
      // The other picture stands under the same title, with its number tied in, and says the same of it.
      await which.check();
      await expect(told).toHaveText([FILE]);
      await shot(page, `told-other-${size.name}`);
      await which.check();
      await expect(told).toHaveText([FILE, LUCK]);

      // A title of their own with no 40 in it: the line that says the title has the file's number goes, and the one about luck stays.
      await open(page, "Words");
      const title = s.getByRole("textbox", { name: "Title" });
      await title.fill("Glass up to a fifth still passes");
      await title.blur();
      await expect(told).toHaveText([LUCK]);
      await shot(page, `told-retitled-${size.name}`);
      // The number back in their own words brings it back.
      await title.fill("A fifth of glass still gives 40 N/mm\u00b2");
      await title.blur();
      await expect(told).toHaveText([FILE, LUCK]);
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
  });
}
