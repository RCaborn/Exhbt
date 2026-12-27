import "../lib/graphs/forms/all";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { APIRequestContext, Page } from "@playwright/test";
import type { Checked } from "../components/graphs/draw";
import { emptyDoc, normaliseDoc, text, type ExhbtDoc, type SectionOf } from "../lib/exhbt/blocks";
import { checkGraph, newGraphSection } from "../lib/graph-check";
import { isSaid, publicRecipe, sayRight } from "../lib/graph-recipe";
import { expect, test } from "./editor-test";
import { FIXTURES } from "./graphs";
import { docNow, freshName, openDoc, readStored, waitSaved } from "./page-editor";

// The newer kinds of graph, on pages (lib/graphs/forms). The code of each is fetched by itself, the first time a graph
// of its kind needs it: a reader sees the server's drawing first, and has it still when the code can't be fetched.

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
type GraphSection = SectionOf<"graph">;
const own = JSON.parse(readFileSync(join(FIXTURES, "own.json"), "utf8")) as { id: string; recipe: Checked["recipe"]; data: Checked["data"] }[];
/** A graph as a draft leaves it: waiting for a yes. */
function graphOf(id: string): GraphSection {
  const k = own.find((q) => q.id === id)!, c = checkGraph(k.recipe, k.data);
  if (!c.ok) throw new Error(c.why);
  return newGraphSection("graph-1", c, c.rows && { in: c.rows }, { ask: { questions: [], marked: [] } });
}
const docOf = (graph: GraphSection): ExhbtDoc => ({
  ...emptyDoc(),
  title: "What the numbers showed",
  gap: text("Nobody had counted this before."),
  flow: [{ step: "Collected the rows" }, { step: "Checked each one" }, { step: "Drew what they say" }],
  sections: [{ id: "findings", kind: "findings", items: [text("One stood out from the rest."), text("The others were close together.")] }, graph],
});
const graphIn = (d: ExhbtDoc) => d.sections.find((s) => s.id === "graph-1") as GraphSection;
const now = async (page: Page) => graphIn(await docNow(page));
const sheet = (page: Page) => page.locator('dialog[data-sheet="chart"]');
const main = (page: Page) => page.locator(".graph .gx-plot[data-main]");
const inkOf = (page: Page) => main(page).locator("svg:visible").first().innerHTML();
async function put(request: APIRequestContext, username: string, ids: string[], look = "exhbt2") {
  const r = await request.post("/dev/portfolio-parity", { data: { username, look, plan: "max", person: { name: "Alex McNeil", headline: "Student" }, featured: null, exhbts: ids.map((id) => ({ key: `g${id}`, slug: `g${id}`, doc: docOf(sayRight(graphOf(id))) })) } });
  expect(r.ok(), await r.text()).toBe(true);
}

// One cell of each, by the name its column has in the grid, and what is typed there.
const WALK: readonly (readonly [id: string, kind: string, cell: string, to: string])[] = [
  ["211", "ranges", "Row 1, Odds of voting, times the odds for others, with range", "5.1"],
  ["224", "spans", "Row 5, Actual finish", "2025-01-10"],
  ["226", "build", "Row 2", ""],
  ["222", "clock", "Row 1", ""],
  ["223", "thirds", "Row 1", ""],
  ["229", "placed", "Row 1, First component", ""],
  ["230", "agree", "Row 1", ""],
  ["212", "stay", "Row 1", ""],
];

for (const [id, kind, name, typed] of WALK)
  test(`${kind}: read, said to be right, a row changed, said again, published, and pressed on the page`, async ({ page }) => {
    test.slow();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const at = await openDoc(page, freshName(`own${kind}`), docOf(graphOf(id)));
    await page.getByRole("button", { name: "Check this graph: Graph 1", exact: true }).click();
    const s = sheet(page);
    await expect(s.locator(".graph")).toBeVisible();
    // Something to hold the picture up against, each with what it is.
    const stands = s.getByRole("region", { name: "Where its numbers came from" }).getByRole("listitem");
    expect(await stands.count()).toBeGreaterThan(0);
    if (kind === "ranges") expect((await new AxeBuilder({ page }).withTags(WCAG).include('dialog[data-sheet="chart"]').analyze()).violations).toEqual([]);
    await s.getByRole("button", { name: "Looks right" }).click();
    await expect.poll(async () => isSaid(await now(page))).toBe(true);

    const numbers = s.locator("summary", { hasText: /^Numbers$/ });
    await numbers.click();
    const before = await s.locator(".xe-graph-look .gx-plot").first().innerHTML();
    // The cell named, or the first with a number in it on that row.
    const boxes = s.locator(".xe-graph-grid").getByRole("textbox", typed || name.includes(",") ? { name, exact: true } : { name: new RegExp(`^${name}, `) });
    const values = await boxes.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
    const which = typed ? 0 : values.findIndex((v) => /^-?[\d,]+(?:\.\d+)?$/.test(v)), was = Number(values[which]!.replace(/,/g, "")), dp = /\.(\d+)/.exec(values[which]!)?.[1]!.length ?? 0;
    await boxes.nth(which).fill(typed || (was + 2).toFixed(dp));
    await boxes.nth(which).blur();
    await expect(s.getByRole("alert")).toHaveCount(0);
    await expect.poll(() => s.locator(".xe-graph-look .gx-plot").first().innerHTML()).not.toBe(before);
    await expect.poll(async () => isSaid(await now(page))).toBe(false);
    await s.getByRole("button", { name: "Looks right" }).click();
    await waitSaved(page, at.id);
    const kept = graphIn(normaliseDoc((await readStored(page, at.id)).working));
    expect(kept.recipe?.form).toBe(kind);
    expect(isSaid(kept)).toBe(true);
    await s.getByRole("button", { name: "Done" }).click();

    // Published, it is on the page as it was left, and answers a hand.
    await page.locator("[data-topbar] .xe-publish").click();
    const step = page.locator('dialog[data-sheet="publish"]');
    await step.getByRole("checkbox", { name: "This is my work, and the numbers are true" }).check();
    await step.getByRole("button", { name: "Publish changes", exact: true }).click();
    await expect(step.getByText("Your changes are live on your exhbt.")).toBeVisible();
    // The published copy is the same graph without what is the person's own: their file's name, the sentences quoted from their report.
    await expect.poll(async () => { const p = (await readStored(page, at.id)).published; return p ? graphIn(normaliseDoc(p)).recipe : null; }, { timeout: 20_000 }).toEqual(publicRecipe(kept.recipe!));
    // The editor's own fetching ends first: Safari calls what a new page cuts off an error of the old one's.
    await page.waitForLoadState("networkidle");
    await page.goto(at.url);
    await expect(main(page).locator("svg.gx:visible")).toHaveCount(1);
    expect(errors).toEqual([]);
  });

for (const [id, what, made, why, mended] of [
  ["209", "a row that is still a copy of the one above it", null, /^Row \d+ is still a copy of the row above it\./, null],
  ["226", "a last total typed over, that the steps don't come to", ["Row 10, Budgeted", "9000"], /^The numbers in this graph don't agree with each other yet\./, "44000"],
] as const)
  test(`${what} can't be said to be right, and the reason is in view`, async ({ page }) => {
    await openDoc(page, freshName(`unsaid${id}`), docOf(graphOf(id)));
    await page.getByRole("button", { name: "Check this graph: Graph 1", exact: true }).click();
    const s = sheet(page), grid = s.locator(".xe-graph-grid"), right = s.getByRole("button", { name: "Looks right" });
    await s.locator("summary", { hasText: /^Numbers$/ }).click();
    const cell = made && grid.getByRole("textbox", { name: made[0], exact: true });
    if (cell) {
      await expect(cell).toHaveValue(mended);
      await cell.fill(made[1]);
      await cell.blur();
      await expect(s.locator("[data-unsettled]")).toContainText("Which line needs putting right?");
    } else {
      await s.getByRole("button", { name: "Add a row" }).click();
      await expect(s.locator("[data-told]")).toContainText("Type its own numbers, or remove it.");
    }
    // From the foot of the sheet, where the button is.
    await s.locator("summary", { hasText: "Protect the real numbers" }).scrollIntoViewIfNeeded();
    await right.click();
    await expect(s.getByText(why)).toBeInViewport({ ratio: 1 });
    expect(isSaid(await now(page))).toBe(false);
    if (cell) {
      await cell.fill(mended);
      await cell.blur();
    } else await grid.getByRole("button", { name: /^Remove row/ }).last().click();
    // Put right, it is no longer said to be wrong.
    await expect(s.getByText(why)).toHaveCount(0);
    await right.click();
    await expect.poll(async () => isSaid(await now(page))).toBe(true);
  });

test("what an edit did is said over the rows: a value that can't be is refused beside its cell, and the line that a gap could be chance goes with its numbers", async ({ page }) => {
  const line = "p = 0.31: a gap this size could be chance", k = own.find((q) => q.id === "211")!, c = checkGraph({ ...k.recipe, chance: line }, k.data);
  if (!c.ok) throw new Error(c.why);
  const at = await openDoc(page, freshName("ownsaid"), docOf(newGraphSection("graph-1", c, { in: c.rows! }, { ask: { questions: [], marked: [] } })));
  await page.getByRole("button", { name: "Check this graph: Graph 1", exact: true }).click();
  const s = sheet(page), grid = s.locator(".xe-graph-grid"), cell = grid.getByRole("textbox", { name: "Row 1, Odds of voting, times the odds for others, with range", exact: true });
  await expect(s.locator(".graph [data-doubt]")).toHaveText(`${line}.`);
  await s.locator("summary", { hasText: /^Words$/ }).click();
  await expect(s.getByLabel("Whether it could be chance")).toHaveValue(line);
  await s.locator("summary", { hasText: /^Numbers$/ }).click();
  const was = await cell.inputValue();
  await cell.fill("20");
  await expect(s.getByRole("alert")).toHaveText("The estimate is above its own range.");
  // The box says 20 and the graph doesn't, so a yes takes the person to the box.
  await s.getByRole("button", { name: "Looks right" }).click();
  await expect(cell).toBeFocused();
  await expect(cell).toBeInViewport({ ratio: 1 });
  expect(isSaid(await now(page))).toBe(false);
  await cell.fill("5.1");
  await cell.blur();
  await expect(s.getByRole("alert")).toHaveCount(0);
  await expect(s.locator("[data-told]")).toContainText(line);
  await expect(s.locator(".graph [data-doubt]")).toHaveCount(0);
  await expect(s.getByLabel("Whether it could be chance")).toHaveValue("");
  await cell.fill(was);
  await cell.blur();
  await expect(s.locator(".graph [data-doubt]")).toHaveText(`${line}.`);
  // Typed over by the person it is theirs, and a line can be cleared.
  await s.getByLabel("Whether it could be chance").fill("The gap is small enough to be chance");
  await expect(s.locator(".graph [data-doubt]")).toContainText("small enough to be chance");
  await s.getByLabel("How it was tested").fill("");
  await s.getByLabel("How it was tested").blur();
  await expect(s.getByRole("alert")).toHaveCount(0);
  await waitSaved(page, at.id);
  const kept = graphIn(normaliseDoc((await readStored(page, at.id)).working)).recipe!;
  expect([kept.chance, kept.tested]).toEqual(["The gap is small enough to be chance", undefined]);
});

test("a kind with no other graph of its rows says how to get one, with the button that does it", async ({ page }) => {
  const at = await openDoc(page, freshName("ownother"), docOf(graphOf("211")));
  await page.getByRole("button", { name: "Check this graph: Graph 1", exact: true }).click();
  const s = sheet(page), file = own.find((q) => q.id === "211")!.recipe.from.file;
  // What an edit did is said of the graph it was done to, and goes with it.
  await s.locator("summary", { hasText: /^Numbers$/ }).click();
  await s.locator(".xe-graph-grid").getByRole("textbox", { name: /^Row 1, Odds/ }).fill("5.1");
  await expect(s.locator("[data-told]")).toContainText("p value in that row");
  await waitSaved(page, at.id);
  await expect(s.locator("[data-told]")).toContainText("p value in that row");
  await s.locator("summary", { hasText: /^Another graph$/ }).click();
  await expect(s.getByText(`so to see the others that ${file} can give, use the same file again.`)).toBeVisible();
  await expect(s.getByRole("button", { name: "Use the same file" })).toBeEnabled();
  expect((await new AxeBuilder({ page }).withTags(WCAG).include('dialog[data-sheet="chart"]').analyze()).violations).toEqual([]);
  const rows = [["Factor", "Odds ratio", "95% CI lower", "95% CI upper", "p"], ["Has a mentor", 2.4, 1.5, 3.9, 0.001], ["Lives at home", 0.7, 0.4, 1.2, 0.2], ["Works weekends", 0.5, 0.3, 0.8, 0.01], ["First in family", 1.1, 0.7, 1.8, 0.6]];
  await s.locator("details", { has: page.locator("summary", { hasText: /^Another graph$/ }) }).getByLabel("A file with your numbers").setInputFiles({ name: "regression_output.csv", mimeType: "text/csv", buffer: Buffer.from(rows.map((r) => r.join(",")).join("\n")) });
  const list = s.getByRole("list", { name: "Graphs to choose from" });
  await expect(list.getByRole("listitem").first()).toBeVisible();
  await list.getByRole("listitem").first().getByRole("button").first().click();
  await expect(list).toHaveCount(0);
  await expect(s.locator("[data-told]")).toHaveCount(0);
});

test("a reader presses a graph of each kind once its code has come, and a kind the page hasn't got is never fetched", async ({ page, request }) => {
  test.setTimeout(240_000);
  const ids = WALK.map(([id]) => id);
  await put(request, "ownread", ids);
  for (const [id, kind] of WALK) {
    await page.goto(`/p/ownread/g${id}`);
    // The script's own drawing takes the server's place as it arrives, so nothing is held on to until it has.
    await page.locator(".graph").first().evaluate((e) => e.scrollIntoView({ block: "center" }));
    const tip = page.locator(".graph .gx-tip").first();
    await expect(tip, kind).toBeAttached();
    await main(page).focus();
    await page.keyboard.press("ArrowRight");
    await expect(tip, kind).toHaveAttribute("data-on", "");
    expect((await tip.innerText()).trim().length, kind).toBeGreaterThan(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), kind).toBe(true);
  }
});

test("where the code can't be fetched the server's drawing stays, whole, and pressing it does nothing", async ({ page, request }) => {
  await put(request, "ownblocked", ["211"]);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Every script the page isn't sent with is refused. The page's own words name the ones it is: asked of the browser instead, the
  // list was short by any script whose place in the page hadn't arrived yet, and without one of those the page can't stand.
  const named = (words: string) => decodeURIComponent(words).match(/static\/[^"\\?]+?\.js/g) ?? [];
  const sent = new Set((await (await page.request.get("/p/ownblocked/g211")).text()).match(/static\/[^"\\?]+?\.js/g)!.flatMap(named));
  await page.goto("/p/ownblocked/g211", { waitUntil: "commit" });
  await main(page).waitFor();
  const html = await inkOf(page);
  // Safari tells a page that is left while it still fetches the next ones in advance "due to access control checks", as if it were an error of the page's.
  await page.waitForLoadState("networkidle");
  await page.context().clearCookies();
  let refused = 0;
  await page.route(/\/_next\/static\/.*\.js/, (r) => (sent.has(named(r.request().url())[0]!) ? r.continue() : (refused++, r.abort())));
  await page.reload();
  await main(page).scrollIntoViewIfNeeded();
  await expect.poll(() => refused).toBeGreaterThan(0);
  await main(page).click();
  await page.waitForTimeout(1500);
  expect(await inkOf(page)).toBe(html);
  await expect(page.locator(".graph .gx-tip")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("on a tile, a hand reads the graph once its code has come", async ({ page, request }) => {
  const seed = async (layout: object) => {
    const r = await request.post("/dev/portfolio-parity", { data: { username: "owntile", look: "exhbt2", plan: "max", person: { name: "Alex McNeil" }, featured: null, layout, exhbts: [{ key: "one", slug: "one", doc: docOf(sayRight(graphOf("211"))) }] } });
    expect(r.ok(), await r.text()).toBe(true);
    return (await r.json()).ids.one as string;
  };
  const id = await seed({ v: 1, slots: [] });
  await seed({ v: 1, slots: [], hang: { size: { [id]: 4 }, shows: {} } });
  await page.goto("/p/owntile");
  const drawn = page.locator(".hg svg.gx:visible");
  await expect(drawn).toHaveCount(1);
  await drawn.scrollIntoViewIfNeeded();
  const box = (await drawn.boundingBox())!;
  await expect.poll(async () => {
    for (const x of [0.35, 0.5, 0.62, 0.7]) await page.mouse.move(box.x + box.width * x, box.y + box.height * 0.4);
    return page.locator(".hg [data-on]").count();
  }, { timeout: 15_000 }).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
