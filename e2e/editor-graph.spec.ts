import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { DRAFT_WITH_AI } from "./add-exhbt";
import { FOUND_QUESTION } from "../components/exhbt-editor/figures/graph/words";
import { emptyDoc, normaliseDoc, text, type ExhbtDoc, type SectionOf } from "../lib/exhbt/blocks";
import { checkGraph, newGraphSection, recipeKept } from "../lib/graph-check";
import { isSaid, plainLeft, sayRight } from "../lib/graph-recipe";
import type { PlotData, Recipe } from "../lib/graphs/recipe";
import { noteSaving, waitForSave } from "./editor-classic-helpers";
import { expect, pressFocuses, test } from "./editor-test";
import { FIXTURES } from "./graphs";
import { docNow, freshName, openDoc, openNew, readStored, undoLabel, waitSaved } from "./page-editor";

// The sheet of a graph drawn from the person's own rows (decision 0046): they read it, see each number beside the
// place it was copied from, and say it is right; then everything they can change. Run with the switch off, as it
// ships: a project that already holds one of these graphs goes on working.

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
type Kept = { questions: string[]; first?: string; marked?: string[]; show: string } & Record<"every" | "plain", { recipe: Recipe; data?: PlotData } | null>;
type GraphSection = SectionOf<"graph">;
/** A graph from a real write-up, as a draft would leave it: waiting for a yes, with the other of its pair where there is one. */
function graphOf(n: string, ask: { first?: string; questions?: string[] } = {}): GraphSection {
  const k = JSON.parse(readFileSync(join(FIXTURES, "kept", `${n}.json`), "utf8")) as Kept;
  const of = (g: Kept["plain"]) => {
    if (!g) return null;
    const c = checkGraph(g.recipe, g.data);
    if (!c.ok) throw new Error(c.why);
    return { c, data: c.rows && { in: c.rows } };
  };
  const show = of(k.show === "every" ? k.every : k.plain)!, other = of(k.show === "every" ? k.plain : k.every);
  return newGraphSection("graph-1", show.c, show.data, { ...(other ? { other: recipeKept(other.c, other.data) } : {}), ask: { questions: ask.questions ?? k.questions, marked: k.marked ?? [], ...(ask.first ? { first: ask.first } : {}) } });
}
const docOf = (graph: GraphSection): ExhbtDoc => ({
  ...emptyDoc(),
  title: "Which bread stays soft?",
  gap: text("Gluten-free bread goes hard within days."),
  flow: [{ step: "Baked five breads" }, { step: "Kept them three days" }, { step: "Pressed each slice" }],
  sections: [{ id: "findings", kind: "findings", items: [text("One bread stayed softest."), text("The sixth loaf was left out.")] }, graph],
});
const graphIn = (d: ExhbtDoc) => d.sections.find((s) => s.id === "graph-1") as GraphSection;
const now = async (page: Page) => graphIn(await docNow(page));
const kept = async (page: Page, id: string) => graphIn(normaliseDoc((await readStored(page, id)).working));
const sheet = (page: Page) => page.locator('dialog[data-sheet="chart"]');
const open = async (page: Page, name: string) => {
  await page.getByRole("button", { name, exact: true }).click();
  await expect(sheet(page).locator(".graph")).toBeVisible();
};
const part = async (page: Page, name: string) => {
  const s = sheet(page).locator("summary", { hasText: new RegExp(`^${name}$`) });
  await s.click();
  await expect(s.locator("..")).toHaveAttribute("open", "");
};

test("a finished graph is read, checked against where its numbers came from, and said to be right", async ({ page }) => {
  const { id } = await openDoc(page, freshName("graphright"), docOf(graphOf("49", { questions: ["Is day 3 the day you mean?"] })));
  await open(page, "Check this graph: Graph 1");
  const s = sheet(page);
  await expect(s.getByRole("heading", { level: 2 })).toHaveText("Check graph 1");
  await expect(s).toContainText("3% psyllium gave the softest bread after three days");
  await expect(s).toContainText("Is day 3 the day you mean?");
  const rows = s.getByRole("region", { name: "Where its numbers came from" }).getByRole("listitem");
  await expect(rows.first()).toHaveText(/15\.6 N.*Firmness on day 3.*Sheet1 in bread_results\.xlsx, row 3%/);
  await expect(rows).toHaveCount(6);
  expect((await new AxeBuilder({ page }).withTags(WCAG).include('dialog[data-sheet="chart"]').analyze()).violations).toEqual([]);

  // The button is in reach before anything is scrolled, with Done beside it.
  const right = s.getByRole("button", { name: "Looks right" });
  await expect(right).toBeInViewport({ ratio: 1 });
  await right.focus();
  await page.keyboard.press("Enter");
  await expect(right).toHaveCount(0);
  await expect(s.getByText("You said this is right.")).toBeFocused();
  await expect(s).not.toContainText("Is day 3 the day you mean?");
  expect(isSaid(await now(page))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(s).toBeHidden();
  const chip = page.getByRole("button", { name: "Edit graph: Graph 1" });
  if (pressFocuses) await expect(chip).toBeFocused();
  await waitSaved(page, id);
  expect(isSaid(await kept(page, id))).toBe(true);
  // One step back, and it waits again.
  expect(await undoLabel(page)).toBe("say graph 1 is right");
  // On a phone, Undo is in the top bar's menu.
  const undo = page.locator("[data-topbar]").getByRole("button", { name: "Undo: say graph 1 is right" });
  if (!(await undo.isVisible())) await page.locator("[data-topbar]").getByRole("button", { name: "Menu", exact: true }).click();
  await undo.click();
  await expect(page.getByRole("button", { name: "Check this graph: Graph 1" })).toBeVisible();
});

test("the title is typed over but its numbers aren't, and one visit to it is one step back", async ({ page }) => {
  const { id } = await openDoc(page, freshName("graphtitle"), docOf(sayRight(graphOf("97"))));
  await open(page, "Edit graph: Graph 1");
  await part(page, "Words");
  const s = sheet(page), title = s.getByRole("textbox", { name: "Title" }), was = "Depth 6 won 48 of 50 games, more than any other depth";
  await expect(title).toHaveValue(was);
  await expect(s.locator(".xe-graph-chips").first().locator("mark")).toHaveText(["48", "50"]);
  // Inside a number, a key does nothing but say where to change it.
  await title.evaluate((e: HTMLTextAreaElement) => (e.focus(), e.setSelectionRange(13, 13)));
  await page.keyboard.type("9");
  await expect(title).toHaveValue(was);
  await expect(s).toContainText("That number comes from your files. Change it in Numbers.");
  // Words go in round it, one key after another.
  await title.evaluate((e: HTMLTextAreaElement) => e.setSelectionRange(8, 11));
  await page.keyboard.type("took");
  await expect(title).toHaveValue("Depth 6 took 48 of 50 games, more than any other depth");
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" tried");
  await title.blur();
  await expect.poll(async () => (await now(page)).recipe!.title).toBe("Depth 6 took {F1} of {S1} games, more than any other depth tried");
  await expect(s.locator(".xe-graph-look")).toContainText("Depth 6 took 48 of 50 games");
  // Backspace takes all of a number, and it can be put back.
  await title.evaluate((e: HTMLTextAreaElement) => (e.focus(), e.setSelectionRange(15, 15)));
  await page.keyboard.press("Backspace");
  await expect(title).toHaveValue("Depth 6 took  of 50 games, more than any other depth tried");
  await s.getByRole("button", { name: "Put in 48, title" }).click();
  await expect(title).toHaveValue(/^Depth 6 took +48 of 50 games/);
  await title.blur();
  await expect.poll(async () => isSaid(await now(page))).toBe(false);
  await waitSaved(page, id);
  expect((await kept(page, id)).recipe!.title).toContain("{F1} of {S1}");
  // The first visit, the number taken out and the number put back: a step each, and the title is as it was.
  await s.getByRole("button", { name: "Undo: edit graph 1's title" }).click();
  await s.getByRole("button", { name: "Undo: edit graph 1's title" }).click();
  await s.getByRole("button", { name: "Undo: edit graph 1's title" }).click();
  await expect(title).toHaveValue(was);
  await expect.poll(async () => isSaid(await now(page))).toBe(true);
});

test("what is picked out, the graph itself and an axis can be changed, and the yes stands for the first alone", async ({ page }) => {
  await openDoc(page, freshName("graphpick"), docOf(sayRight(graphOf("49"))));
  await open(page, "Edit graph: Graph 1");
  const s = sheet(page), look = () => s.locator(".xe-graph-look .gx-plot").first().innerHTML(), before = await look();
  await part(page, "Pick something out");
  const picks = s.getByRole("group", { name: "One or two, drawn darker" });
  await expect(picks.getByRole("checkbox", { checked: true })).toHaveCount(2);
  await expect(picks.getByRole("checkbox", { name: "4%" })).toBeDisabled();
  for (const n of ["3%", "0% (control)"]) await picks.getByRole("checkbox", { name: n, exact: true }).press("Space");
  await expect.poll(async () => (await now(page)).recipe!.strong).toBe("");
  expect(await look()).not.toBe(before);
  expect(isSaid(await now(page))).toBe(true);
  // Another graph of the same columns.
  await part(page, "Another graph");
  const which = s.getByRole("group", { name: "Which graph" });
  await expect(which.getByRole("radio", { checked: true })).toHaveAccessibleName("A dot for each");
  await which.getByRole("radio", { name: "A line" }).check();
  await expect.poll(async () => (await now(page)).recipe!.small).toBe("run");
  expect(isSaid(await now(page))).toBe(false);
  expect(await undoLabel(page)).toBe("change graph 1");
  await s.getByRole("button", { name: "Undo: change graph 1" }).click();
  await expect.poll(async () => (await now(page)).recipe!.small).toBe("names");
  // An axis by its plain name.
  await part(page, "Words");
  await s.getByRole("textbox", { name: "Measured" }).fill("Force to press it");
  await s.getByRole("textbox", { name: "Measured" }).blur();
  await expect(s.locator(".xe-graph-look")).toContainText("Force to press it");
});

test("a changed number changes the words, a refused one says why, and a protected graph keeps no rows", async ({ page }) => {
  const { id } = await openDoc(page, freshName("graphrows"), docOf(sayRight(graphOf("97"))));
  await open(page, "Edit graph: Graph 1");
  await part(page, "Numbers");
  const s = sheet(page), won = "Games won out of 50 against a test bot", cell = s.getByRole("textbox", { name: `Row 6, ${won}` });
  await cell.fill("lots");
  await expect(s.getByRole("alert")).toHaveText("Type a number.");
  await cell.fill("49");
  await cell.blur();
  await expect(s.locator(".xe-graph-look")).toContainText("Depth 6 won 49 of 50 games");
  expect(isSaid(await now(page))).toBe(false);
  await waitSaved(page, id);
  expect((await kept(page, id)).recipe!.facts[0]).toMatchObject({ value: 49, text: "49" });
  expect((await kept(page, id)).chart).toEqual((await now(page)).chart);
  await s.getByRole("button", { name: "Undo: edit graph 1's numbers" }).click();
  await expect(cell).toHaveValue("48");

  await part(page, "Protect the real numbers");
  await s.getByRole("button", { name: "Show an index from 100" }).click();
  await expect.poll(async () => (await now(page)).recipe).toBeUndefined();
  await waitSaved(page, id);
  expect(JSON.stringify(await kept(page, id))).not.toContain("recipe");
});

test("the pair changes places, and the graph asks to be checked again", async ({ page }) => {
  const { id } = await openDoc(page, freshName("graphpair"), docOf(sayRight(graphOf("11"))));
  await open(page, "Edit graph: Graph 1");
  const s = sheet(page), pair = s.getByRole("group", { name: "What it shows" }), was = await now(page);
  await expect(pair.getByRole("radio", { checked: true })).toHaveAccessibleName("Every reading");
  await pair.getByRole("radio", { name: "The numbers you wrote" }).check();
  await expect.poll(async () => (await now(page)).recipe).toEqual(was.other);
  await expect(s.getByRole("button", { name: "Looks right" })).toBeVisible();
  await waitSaved(page, id);
  expect((await kept(page, id)).other).toEqual(was.recipe);
  await pair.getByRole("radio", { name: "Every reading" }).check();
  await expect.poll(async () => isSaid(await now(page))).toBe(true);
});

test("before the first publish the person is told who can read the rows, and an unchecked graph is named", async ({ page }) => {
  await openNew(page, freshName("graphfirst"));
  const seed = (g: GraphSection) => page.evaluate((d) => window.__exhbtEditor!.patchDoc(() => d), docOf(g));
  await seed(graphOf("49"));
  await page.locator("[data-topbar] .xe-publish").click();
  const step = page.locator('dialog[data-sheet="publish"]'), says = step.locator("[data-publish-graphs]");
  await expect(says).toContainText("“3% psyllium gave the softest bread after three days” stays off your page until you've checked it.");
  await says.getByRole("button", { name: /^Show me/ }).click();
  await sheet(page).getByRole("button", { name: "Looks right" }).click();
  await sheet(page).getByRole("button", { name: "Done" }).click();
  await page.locator("[data-topbar] .xe-publish").click();
  await expect(says).toHaveText(/^Anyone who opens your page can read the names and numbers in this graph\./);
  await expect(says.locator(".graph")).toContainText("0% (control)");
  expect((await new AxeBuilder({ page }).withTags(WCAG).include('dialog[data-sheet="publish"]').analyze()).violations).toEqual([]);
  await says.getByRole("button", { name: /^Protect or change/ }).click();
  await expect(sheet(page).locator("summary", { hasText: "Protect the real numbers" })).toBeVisible();
});

test("a graph that has lost its rows before anyone checked it asks for the same yes", async ({ page }) => {
  const { id } = await openDoc(page, freshName("graphleft"), docOf(plainLeft(graphOf("49"))));
  await page.getByRole("button", { name: "Check this graph: Graph 1" }).click();
  const s = sheet(page);
  await expect(s.getByRole("heading", { level: 2 })).toHaveText("Check graph 1");
  await s.getByRole("button", { name: "Looks right" }).click();
  await expect(s.getByRole("button", { name: "Looks right" })).toHaveCount(0);
  await expect(s.getByRole("button", { name: "Done", exact: true })).toBeFocused();
  await expect(s.getByRole("heading", { level: 2 })).toHaveText("Edit figures: Graph 1");
  expect(isSaid(await now(page))).toBe(true);
  await waitSaved(page, id);
  expect(isSaid(await kept(page, id))).toBe(true);
});

test("a word that couldn't be matched to the files is underlined on the graph, and is dropped once it is typed over", async ({ page }) => {
  await openDoc(page, freshName("graphdoubt"), docOf(graphOf("22")));
  await open(page, "Check this graph: Graph 1");
  const s = sheet(page), lines = s.locator(".xe-graph-doubts i");
  // The axis says the seconds, so the graph has the number alone.
  await expect(s).toContainText("We couldn't match “3.17 s” to your files.");
  await expect(lines).toHaveCount(1);
  // Under 1 when the line starts within 6px of the number and lies within 8px of its foot. The graph is drawn again at its exact width, and the line follows a frame later.
  const off = () => lines.evaluate((i) => {
    const a = i.getBoundingClientRect(), all = [...i.closest(".xe-graph-look")!.querySelectorAll<HTMLElement>(".graph :is(text, tspan, b, span)")].filter((e) => e.textContent!.trim() === "3.17" && e.getBoundingClientRect().width > 1);
    return Math.min(99, ...all.map((e) => { const b = e.getBoundingClientRect(); return Math.max(Math.abs(a.left - b.left) / 6, Math.abs(a.top - b.bottom) / 8); }));
  });
  await expect.poll(off).toBeLessThan(1);
  // A word nothing on the graph says is not asked about.
  await page.evaluate(() => window.__exhbtEditor!.patchDoc((d) => ({ ...d, sections: d.sections.map((x) => (x.kind === "graph" ? { ...x, ask: { ...x.ask!, marked: ["nowhere to be seen"] } } : x)) })));
  await expect(lines).toHaveCount(0);
  await expect(s).not.toContainText("We couldn't match");
});

test("an unmatched word behind a press gets its line once it is open, and none before", async ({ page }) => {
  // "till down all day" is said under "How the data was read" and nowhere else. A gap that could be chance is said in view, so "43 before" gets its line at once.
  await openDoc(page, freshName("graphbehind"), docOf(graphOf("08")));
  await open(page, "Check this graph: Graph 1");
  const s = sheet(page), lines = s.locator(".xe-graph-doubts i"), how = s.locator(".graph summary", { hasText: "How the data was read" });
  await expect(s).toContainText("We couldn't match “43 before” to your files.");
  await expect(lines).not.toHaveCount(0);
  await page.evaluate(() => window.__exhbtEditor!.patchDoc((d) => ({ ...d, sections: d.sections.map((x) => (x.kind === "graph" ? { ...x, ask: { ...x.ask!, marked: ["till down all day"] } } : x)) })));
  await expect(s).toContainText("We couldn't match “till down all day” to your files.");
  await expect(lines).toHaveCount(0);
  await how.click();
  await expect(lines).not.toHaveCount(0);
  await expect.poll(() => lines.first().evaluate((i) => {
    const a = i.getBoundingClientRect(), d = [...i.closest(".xe-graph-look")!.querySelectorAll("details[open]")].find((e) => e.textContent!.includes("till down all day"))!.getBoundingClientRect();
    return a.left >= d.left && a.right <= d.right + 1 && a.top > d.top && a.bottom <= d.bottom + 4;
  })).toBe(true);
  await how.click();
  await expect(lines).toHaveCount(0);
});

test("on a phone the sheet fills the screen, nothing runs off it, and a finger can press everything", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDoc(page, freshName("graphphone"), docOf(graphOf("11")));
  await page.getByRole("button", { name: "Check this graph: Graph 1" }).click();
  const s = sheet(page);
  await expect(s.locator(".graph")).toBeVisible();
  await expect(s.getByRole("button", { name: "Looks right" })).toBeInViewport({ ratio: 1 });
  for (const name of ["Words", "Pick something out", "Numbers"]) await part(page, name);
  const wide = await s.evaluate((d) => ({ box: d.clientWidth, all: d.scrollWidth, window: innerWidth }));
  expect(wide).toEqual({ box: 390, all: 390, window: 390 });
  const small = await s.locator(".xe-graph-parts summary, .xe-graph-pair label, .xe-graph-picks label").evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent));
  expect(small).toEqual([]);
});

test("the classic editor keeps the rows, the pair, the yes and the questions through a save", async ({ page }) => {
  for (const [n, said] of [["11", true], ["49", false]] as const) {
    const graph = said ? sayRight(graphOf(n)) : graphOf(n, { questions: ["Is day 3 the day you mean?"] }), username = freshName(`classic${n}`);
    const res = await page.request.post("/dev/parity", { data: { username, slug: "bread", doc: docOf(graph) } });
    const { id } = (await res.json()) as { id: string };
    await noteSaving(page);
    await page.goto(`/auth/dev?email=${username}@example.com&next=${encodeURIComponent(`/exhbts/${id}/edit?editor=classic`)}`);
    await expect(page.locator("[role=textbox]").first()).toBeVisible();
    await page.locator("#title").fill("Which bread stays softest?");
    await waitForSave(page);
    const after = await readStored(page, id), g = graphIn(normaliseDoc(after.working));
    expect(after.working.title).toBe("Which bread stays softest?");
    expect(g).toEqual(graph);
    if (said) continue;
    // Its plain chart changed there by hand: the person's own chart wins, and the rows behind the old one go.
    await page.locator("#chart-0-title").fill("My own title");
    await waitForSave(page);
    const mine = graphIn(normaliseDoc((await readStored(page, id)).working));
    expect(mine.chart.title).toBe("My own title");
    expect(Object.keys(mine).sort()).toEqual(["chart", "id", "kind"]);
  }
});

test("another file with the same columns keeps the words and works the numbers out again, in one step", async ({ page }) => {
  const { id } = await openDoc(page, freshName("graphfile"), docOf(sayRight(graphOf("97"))));
  await open(page, "Edit graph: Graph 1");
  const s = sheet(page);
  await part(page, "Numbers");
  const csv = `Depth,Games won out of 50 against a test bot\n${[9, 23, 27, 41, 35, 49, 39].map((w, i) => `Depth ${i + 1},${w}`).join("\n")}\n`;
  await s.getByLabel("A file with your numbers").setInputFiles({ name: "second run.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await s.getByRole("button", { name: "Use this graph: The same graph" }).click();
  await expect(s.locator(".xe-graph-look")).toContainText("Depth 6 won 49 of 50 games");
  await expect(s).toContainText("second run.csv");
  expect(isSaid(await now(page))).toBe(false);
  await waitSaved(page, id);
  expect((await kept(page, id)).recipe!.from).toMatchObject({ file: "second run.csv" });
  await s.getByRole("button", { name: /^Undo: use another file/ }).click();
  await expect(s.locator(".xe-graph-look")).toContainText("Depth 6 won 48 of 50 games");
  // A picture of nothing: it says so, and the graph stays.
  await s.getByLabel("A file with your numbers").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("No numbers here.") });
  await expect(s).toContainText("No graph could be made from that file.");
});

test("where no graph could be made it asks one question, and an answer with its numbers gives a graph to choose", async ({ page }) => {
  test.slow();
  await page.request.get(`/auth/dev?email=${freshName("graphnone")}@example.com&next=/account`, { maxRedirects: 0 });
  await page.request.get("/dev/plan?plan=premium&next=/account", { maxRedirects: 0 });
  await page.request.get("/dev/admin?role=admin");
  await page.request.post("/api/admin/try", { form: { part: "graphs", on: "1" }, maxRedirects: 0 });
  await page.goto(DRAFT_WITH_AI);
  await expect(page.locator("form[data-ready=true]")).toBeAttached();
  const words = "I timed how long people waited at three library desks for one week in March. The west desk was quickest at 4 minutes. I logged each wait in a spreadsheet and took the average for each desk. I checked the times against the desk's own record. The east desk took 9 minutes and the main desk took 12 minutes.";
  await page.locator("#files").setInputFiles([
    { name: "report.txt", mimeType: "text/plain", buffer: Buffer.from(words) },
    { name: "queues.csv", mimeType: "text/csv", buffer: Buffer.from("Desk,Minutes waited\nWest,4\nEast,9\nMain,12\n") },
  ]);
  await expect(page.getByTestId("file-status").filter({ hasText: "uploaded" })).toHaveCount(2);
  await page.locator("#notes").fill("stand-in: graph none");
  const planned = page.waitForResponse((r) => r.url().endsWith("/graph/plan"), { timeout: 120_000 });
  await page.getByRole("button", { name: "Draft my write-up" }).click();
  await page.waitForURL(/\/exhbts\/[0-9a-f-]{36}\/edit/);
  await planned;
  await expect(page.locator('[data-editor="page"][data-ready="true"]')).toBeVisible();
  await expect(page.getByTestId("graph-line")).toHaveCount(0, { timeout: 60_000 });
  await page.getByRole("button", { name: "Edit figures: Graph 1" }).click();
  const s = sheet(page), box = s.getByRole("textbox", { name: FOUND_QUESTION });
  await box.fill("People liked it more.");
  await s.getByRole("button", { name: "Draw it" }).click();
  await expect(s).toContainText("There's no graph in that yet.");
  await box.fill("Average waits fell from 11 minutes to 4 minutes after the second till opened.");
  await s.getByRole("button", { name: "Draw it" }).click();
  const choices = s.getByRole("list", { name: "Graphs to choose from" }).getByRole("listitem");
  await expect(choices.first()).toBeVisible();
  expect(await choices.count()).toBeLessThanOrEqual(3);
  expect((await new AxeBuilder({ page }).include(".xe-graph-new").withTags(WCAG).analyze()).violations).toEqual([]);
  await choices.first().getByRole("button", { name: /^Use this graph/ }).click();
  await expect(s.getByRole("heading", { level: 2 })).toHaveText("Check graph 1");
  await expect(s.locator(".xe-graph-look")).toContainText("11");
  await expect(s.getByRole("button", { name: "Looks right" })).toBeVisible();
});
