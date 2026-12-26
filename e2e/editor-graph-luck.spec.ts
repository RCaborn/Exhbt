import "../lib/graphs/forms/all";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { emptyDoc, text, type ExhbtDoc, type SectionOf } from "../lib/exhbt/blocks";
import { checkGraph, newGraphSection } from "../lib/graph-check";
import { isSaid, sayRight } from "../lib/graph-recipe";
import { luckWords } from "../components/graphs/luck-words";
import { expect, test } from "./editor-test";
import { GROUPS, PAIRS, POINTS, staged } from "./graphs-depths";
import { docNow, freshName, openDoc, waitReady, waitSaved } from "./page-editor";

/*
 * "Could it be luck?" in the student's own hands (decision 0057): the part of the graph's sheet where they say that every
 * row stands by itself, and the two buttons as a visitor would meet them.
 */

function docOf(id = PAIRS): ExhbtDoc {
  const { recipe, data } = staged[id]!, c = checkGraph(recipe, data);
  if (!c.ok) throw new Error(c.why);
  return {
    ...emptyDoc(),
    title: "Whether one page was quicker",
    gap: text("Nobody had timed it before."),
    flow: [{ step: "Timed each person" }, { step: "Swapped the order" }, { step: "Compared the two" }],
    sections: [{ id: "findings", kind: "findings", items: [text("One page was quicker for most.")] }, sayRight(newGraphSection("graph-1", c, c.rows && { in: c.rows }, { ask: { questions: [], marked: [] } }))],
  };
}
const graphNow = async (page: Page) => (await docNow(page)).sections.find((s) => s.id === "graph-1") as SectionOf<"graph">;
const luckNow = async (page: Page) => (await graphNow(page)).recipe!.luck;
const sheet = (page: Page) => page.locator('dialog[data-sheet="chart"]');
const part = (page: Page, name: string) => sheet(page).locator("summary", { hasText: new RegExp(`^${name.replace("?", "\\?")}$`) });
async function openSheet(page: Page) {
  await page.getByRole("button", { name: "Edit graph: Graph 1", exact: true }).click();
  await expect(sheet(page).locator(".graph").first()).toBeVisible();
}
const tick = (page: Page) => sheet(page).getByRole("checkbox", { name: /^(?:All|Both) of these are true$/ });
const asVisitor = (page: Page) => page.getByRole("button", { name: "See as a visitor" });

test.describe("the student's yes", () => {
  test.slow();

  test("the sheet shows the pile and asks, a tick lets readers ask, and Undo takes it back", async ({ page }) => {
    await openDoc(page, freshName("lucksay"), docOf());
    await asVisitor(page).click();
    await expect(page.getByRole("button", { name: "How it was done" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Could it be luck?" })).toHaveCount(0);
    await asVisitor(page).click();

    await openSheet(page);
    await part(page, "Could it be luck?").click();
    const says = luckWords(staged[PAIRS]!)!, s = sheet(page);
    await expect(s).toContainText(says.found);
    for (const t of says.sure) await expect(s.getByRole("listitem").filter({ hasText: t })).toBeVisible();
    // The box says what it is a yes to, to somebody who only hears it, and it comes before the answer a yes would show off.
    await expect(tick(page)).toHaveAccessibleDescription(`${says.sure.join(" ")} If one of them isn\u2019t true, or you aren\u2019t sure, leave the box empty. You can publish either way.`);
    expect((await tick(page).boundingBox())!.y).toBeLessThan((await s.locator(".graph-pile").boundingBox())!.y);
    await expect(s.locator(".graph-pile .graph-real")).toBeAttached();
    await expect(tick(page)).not.toBeChecked();
    expect((await new AxeBuilder({ page }).include('dialog[data-sheet="chart"]').analyze()).violations.map((v) => v.id)).toEqual([]);
    await tick(page).check();
    await expect.poll(async () => (await luckNow(page))?.apart).toBe(true);
    // The graph itself is as it was, so "You said this is right." stands.
    expect(isSaid(await graphNow(page))).toBe(true);
    await s.getByRole("button", { name: "Undo: let readers ask about luck under graph 1" }).click();
    await expect(tick(page)).not.toBeChecked();
    expect((await luckNow(page))?.apart).toBeUndefined();

    await tick(page).check();
    await s.getByRole("button", { name: "Done" }).click();
    await waitSaved(page);
    await page.reload();
    await waitReady(page);
    await expect.poll(async () => (await luckNow(page))?.apart, { timeout: 30_000 }).toBe(true);

    // The same two buttons a reader gets, and they do the same.
    await asVisitor(page).click();
    const luck = page.getByRole("button", { name: "Could it be luck?" });
    await expect(luck).toBeVisible({ timeout: 30_000 });
    await luck.click();
    await expect(page.getByRole("region", { name: "Could it be luck?" })).toContainText(says.found);
    await page.getByRole("button", { name: "How it was done" }).click();
    await expect(page.getByRole("group", { name: "How it was done" })).toBeVisible();
    // Escape shuts the bar and nothing round it.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("group", { name: "How it was done" })).toHaveCount(0);
    await expect(asVisitor(page)).toHaveAttribute("aria-pressed", "true");
  });

  test("a row taken out takes the yes with it and says so, and never gives it back by itself", async ({ page }) => {
    await openDoc(page, freshName("luckrow"), docOf(POINTS));
    await openSheet(page);
    await part(page, "Could it be luck?").click();
    await tick(page).check();
    await part(page, "Numbers").click();
    await sheet(page).getByRole("button", { name: "Remove row 20", exact: true }).click();
    await expect(sheet(page).locator("[data-told]")).toContainText("Say so again, and readers can ask \u201cCould it be luck?\u201d.");
    await expect(tick(page)).not.toBeChecked();
    expect((await luckNow(page))?.apart).toBeUndefined();
    await tick(page).check();
    await expect.poll(async () => (await luckNow(page))?.apart).toBe(true);
    // The new yes is about the rows as they stand now, so a word changed in the title leaves it alone.
    await part(page, "Words").click();
    const title = sheet(page).getByRole("textbox", { name: "Title", exact: true }), was = await title.inputValue();
    for (const t of [`${was}s`, was]) {
      await title.fill(t);
      await expect.poll(async () => (await graphNow(page)).recipe!.title).toBe(t);
      await expect(tick(page)).toBeChecked();
      expect((await luckNow(page))?.apart).toBe(true);
    }
  });

  test("a title put right after a reload offers the box again, empty, and says so", async ({ page }) => {
    await openDoc(page, freshName("luckback"), docOf(POINTS));
    await openSheet(page);
    await part(page, "Could it be luck?").click();
    await tick(page).check();
    await part(page, "Words").click();
    const title = sheet(page).getByRole("textbox", { name: "Title", exact: true }), was = await title.inputValue();
    await title.fill("Turnout and private renting");
    await expect(tick(page)).toHaveCount(0);
    await expect(sheet(page)).toContainText("because the title doesn\u2019t say which of the two is more or less.");
    await sheet(page).getByRole("button", { name: "Looks right" }).click();
    await sheet(page).getByRole("button", { name: "Done" }).click();
    await waitSaved(page);
    await page.reload();
    await waitReady(page);
    await openSheet(page);
    await part(page, "Could it be luck?").click();
    await expect(tick(page)).toHaveCount(0);
    await part(page, "Words").click();
    await title.fill(was);
    await expect(sheet(page).locator("[data-told]")).toContainText("tick its box once more");
    await expect(tick(page)).not.toBeChecked();
    await tick(page).check();
    await expect.poll(async () => await luckNow(page)).toMatchObject({ shown: true, apart: true });
  });

  test("two groups are asked about with three statements", async ({ page }) => {
    await openDoc(page, freshName("luckthree"), docOf(GROUPS));
    await openSheet(page);
    await part(page, "Could it be luck?").click();
    await expect(tick(page)).toHaveAccessibleName("All of these are true");
    await expect(sheet(page)).toContainText("The numbers for both groups were collected in the same way and over the same time.");
  });

  test("numbers that luck would do as well take the question away, with the reason and nothing to tick", async ({ page }) => {
    await openDoc(page, freshName("luckoff"), docOf());
    await openSheet(page);
    await part(page, "Could it be luck?").click();
    await tick(page).check();
    await part(page, "Numbers").click();
    await sheet(page).getByRole("button", { name: "Show all 32 rows" }).click();
    // Every second person's times change places, so half went each way.
    const time = (row: number) => sheet(page).getByRole("textbox", { name: new RegExp(`^Row ${row}, `) }).last();
    for (let row = 1; row <= 32; row += 4) {
      const [a, b] = [await time(row).inputValue(), await time(row + 1).inputValue()];
      await time(row).fill(b);
      await time(row + 1).fill(a);
    }
    await time(30).blur();
    await expect.poll(async () => (await luckNow(page))?.shown, { timeout: 15_000 }).toBe(false);
    await expect(tick(page)).toHaveCount(0);
    await expect(sheet(page)).toContainText("so readers aren\u2019t offered the question.");
    // New numbers ask for a new yes to the graph itself, and until it is there a visitor has no graph at all.
    await sheet(page).getByRole("button", { name: "Looks right" }).click();
    await sheet(page).getByRole("button", { name: "Done" }).click();
    await asVisitor(page).click();
    await expect(page.getByRole("button", { name: "How it was done" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Could it be luck?" })).toHaveCount(0);
  });

  test("a title typed a word at a time keeps the question when it claims the gap again", async ({ page }) => {
    await openDoc(page, freshName("lucktitle"), docOf());
    await openSheet(page);
    await part(page, "Could it be luck?").click();
    await tick(page).check();
    await part(page, "Words").click();
    const title = sheet(page).getByRole("textbox", { name: "Title", exact: true });
    await title.fill("One-page");
    await expect.poll(async () => (await luckNow(page))?.shown).toBe(false);
    await expect(sheet(page).locator("[data-told]")).toContainText("The graph no longer claims the gap that it was about");
    await title.fill("One-page checkout was faster");
    await expect.poll(async () => await luckNow(page)).toMatchObject({ shown: true, apart: true });
    await expect(tick(page)).toBeChecked();
  });
});
