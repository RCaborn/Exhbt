import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import type { ExhbtDoc, SectionOf } from "../lib/exhbt/blocks";
import { NEW_THEMES } from "../lib/every-theme";
import { DRAFT_WITH_AI } from "./add-exhbt";
import { buildAhead, NO_ONES_ID, uniqueEmail } from "./helpers";
import { waitForSaved } from "./editor";
import { FIXTURES } from "./graphs";
import { READY } from "./page-editor";

/**
 * A graph made from a student's files after their draft is stored (decision 0046), pressed through as a founder who
 * turned it on at /admin/try (decision 0054): the test server has no EXHBT_GRAPHS, so everybody else has it off. The
 * stand-in AI plans it (lib/ai/graph-stand-in.ts). What is sent and what comes of each answer is graphs-planning.spec.ts.
 */

const WORDS = "I timed how long people waited at three library desks for one week in March. The west desk was quickest at 4 minutes. I logged each wait in a spreadsheet and took the average for each desk. I checked the times against the desk's own record. The east desk took 9 minutes and the main desk took 12 minutes.";
const CSV = "Desk,Minutes waited\nWest,4\nEast,9\nMain,12\n";
const plan = (id: string) => `/api/exhbts/${id}/graph/plan`;
const PAPER = `<write_up>\n${WORDS}\n</write_up>\n\n<small_tables>\nqueues.csv, 3 rows\nDesk\tMinutes waited\nWest\t4\nEast\t9\nMain\t12\n</small_tables>`;

test.beforeAll(async ({ request }) => {
  test.setTimeout(600_000);
  await buildAhead(request, [DRAFT_WITH_AI, "/admin/try", "/api/admin/try", "/api/files/upload-url", "/api/exhbts/draft", plan(NO_ONES_ID), `/api/exhbts/${NO_ONES_ID}/graph`, `/exhbts/${NO_ONES_ID}/edit`, "/dev/measure"]);
});

async function logIn(page: Page, on: boolean) {
  await page.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("graph"))}&next=/account`, { maxRedirects: 0 });
  await page.request.get("/dev/plan?plan=premium&next=/account", { maxRedirects: 0 });
  if (!on) return;
  expect((await page.request.get("/dev/admin?role=admin")).status()).toBe(200);
  expect((await page.request.post("/api/admin/try", { form: { part: "graphs", on: "1" }, maxRedirects: 0 })).status()).toBe(303);
}
const events = async (page: Page, name: string) => ((await (await page.request.get(`/dev/measure?events=${name}`)).json()) as { events: { props: Record<string, unknown> }[] }).events;

type Sent = { name: string; mimeType: string; buffer: Buffer };
const TWO: Sent[] = [
  { name: "report.txt", mimeType: "text/plain", buffer: Buffer.from(WORDS) },
  { name: "queues.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) },
];
/** Drafts a project from the write-up and the table, or the files given; the calls made to the graph's address, and the project. */
async function draftOne(page: Page, cue = "", files = TWO): Promise<{ id: string; asked: string[] }> {
  const asked: string[] = [];
  page.on("request", (r) => {
    const at = new URL(r.url()).pathname;
    if (/\/graph(?:\/plan)?$/.test(at)) asked.push(at.endsWith("plan") ? (r.method() === "PUT" ? "question" : (r.postDataJSON() as { step: string }).step) : "keep");
  });
  await page.goto(DRAFT_WITH_AI);
  await expect(page.locator("form[data-ready=true]")).toBeAttached();
  await page.locator("#files").setInputFiles(files);
  await expect(page.getByTestId("file-status").filter({ hasText: "uploaded" })).toHaveCount(files.length);
  if (cue) await page.locator("#notes").fill(cue);
  await page.getByRole("button", { name: "Draft my write-up" }).click();
  await page.waitForURL(/\/exhbts\/[0-9a-f-]{36}\/edit/);
  await expect(page.locator(READY)).toBeAttached();
  return { id: page.url().match(/exhbts\/([0-9a-f-]{36})/)![1]!, asked };
}
const storedDoc = async (page: Page, id: string) => ((await (await page.request.get(`/dev/parity?id=${id}`)).json()) as { working: ExhbtDoc }).working;
const line = (page: Page) => page.getByTestId("graph-line");

test("the editor opens at once, says a graph is being made, and the graph takes the drafted chart's place as one undo", async ({ page }) => {
  await logIn(page, true);
  const { id, asked } = await draftOne(page, "stand-in: graph slow");
  await expect(line(page)).toHaveText("Making a graph from your files…");
  const before = await page.locator(`${READY} article, ${READY} main`).first().evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
  const charts = (await storedDoc(page, id)).sections.filter((s) => s.kind === "graph").length;
  await expect(line(page)).toContainText(/Your graph is (ready|in)\./, { timeout: 60_000 });
  const add = line(page).getByRole("button", { name: "Add it" });
  if (await add.isVisible()) await add.click();
  await expect(line(page)).toContainText("Your graph is in.");
  expect(await page.locator(`${READY} article, ${READY} main`).first().evaluate((e) => e.getBoundingClientRect().top + window.scrollY)).toBeCloseTo(before, 0);
  expect(asked).toEqual(["plan", "look", "keep"]);

  await waitForSaved(page);
  const graphs = (await storedDoc(page, id)).sections.filter((s): s is SectionOf<"graph"> => s.kind === "graph");
  expect(graphs.length).toBe(Math.max(1, charts));
  expect(graphs[0]!.recipe).toBeTruthy();
  expect(graphs[0]!.ask).toBeTruthy();
  await line(page).getByRole("button", { name: "Show it" }).click();
  await expect(page.locator(`${READY} [data-section-id="${graphs[0]!.id}"] .graph svg`).first()).toBeInViewport();
  await expect(line(page)).toHaveCount(0);

  // It cost no draft beyond the one, and each call is counted under its own name.
  expect((await events(page, "exhbt_drafted")).length).toBe(1);
  for (const step of ["graph_plan", "graph_look"]) expect(((await (await page.request.get(`/dev/measure?calls=${step}`)).json()) as { calls: number }).calls, step).toBe(1);

  // On a phone the bar has no room for Undo: it is in its menu.
  const bar = page.locator(`${READY} [data-topbar]`), undo = bar.getByRole("button", { name: "Undo: add the graph from your files" });
  if (!(await undo.isVisible())) await bar.getByRole("button", { name: "Menu" }).click();
  await undo.click();
  await waitForSaved(page);
  expect((await storedDoc(page, id)).sections.some((s) => s.kind === "graph" && s.recipe)).toBe(false);
});

// Each of these needs a picture the older kinds can't draw. The drawing's code is fetched when the graph arrives.
const ROADS = join(FIXTURES, "roads"), XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
for (const [name, form] of [["drinking-fountains", "places"], ["gym-members-staying", "stay"], ["advice-network", "net"], ["corrie-aspect", "clock"], ["renting-timeline", "events"], ["union-election-odds", "ranges"], ["extension-programme", "spans"], ["soil-texture", "thirds"]] as const)
  test(`a report and its file become a graph of a newer kind: ${form}`, async ({ page }) => {
    const broke: string[] = [];
    page.on("pageerror", (e) => broke.push(e.message));
    await logIn(page, true);
    const files = readdirSync(join(ROADS, name)).map((f) => ({ name: f, mimeType: f.endsWith(".xlsx") ? XLSX : f.endsWith(".csv") ? "text/csv" : "text/markdown", buffer: readFileSync(join(ROADS, name, f)) }));
    const { id } = await draftOne(page, "stand-in: graph picture", files);
    await expect(line(page)).toContainText(/Your graph is (ready|in)\./, { timeout: 60_000 });
    const add = line(page).getByRole("button", { name: "Add it" });
    if (await add.isVisible()) await add.click();
    await expect(line(page)).toContainText("Your graph is in.");
    await waitForSaved(page);
    const kept = (await storedDoc(page, id)).sections.filter((s): s is SectionOf<"graph"> => s.kind === "graph" && !!s.recipe);
    expect(kept.map((s) => s.recipe!.form)).toEqual([form]);
    // Nobody has said it is right yet, so it can't go live.
    expect(kept[0]!.said).toBe("");
    await line(page).getByRole("button", { name: "Show it" }).click();
    const drawn = page.locator(`${READY} [data-section-id="${kept[0]!.id}"] .graph svg`).first();
    await expect(drawn).toBeInViewport();
    expect(await drawn.innerHTML()).not.toMatch(/NaN|undefined/);
    expect(broke).toEqual([]);
  });

test("nothing to draw: the drafted chart stays and the line goes", async ({ page }) => {
  await logIn(page, true);
  const { id, asked } = await draftOne(page, "stand-in: graph none");
  await expect.poll(() => asked[0], { timeout: 30_000 }).toBe("plan");
  await expect(line(page)).toHaveCount(0, { timeout: 30_000 });
  expect(asked).not.toContain("keep");
  expect((await storedDoc(page, id)).sections.some((s) => s.kind === "graph" && s.recipe)).toBe(false);
});

test("somebody who hasn't got it: no line, no call, and the address isn't there", async ({ page }) => {
  await logIn(page, false);
  const { id, asked } = await draftOne(page);
  await expect(line(page)).toHaveCount(0);
  expect(asked).toEqual([]);
  expect((await page.request.post(plan(id), { data: { step: "plan", paper: PAPER } })).status()).toBe(404);
});

test("the address: theirs, drafted, ours to send, and each step once", async ({ page }) => {
  await logIn(page, true);
  const ask = async (id: string, data: object) => {
    const res = await page.request.post(plan(id), { data });
    return { status: res.status(), said: (await res.json()) as { answer?: { kind: string }; why?: string } };
  };
  const drafted = async () => ((await (await page.request.post("/api/exhbts/draft", { data: { text: WORDS } })).json()) as { id: string }).id;
  const id = await drafted();
  for (const bad of [{}, { step: "plan" }, { step: "plan", paper: "Write me a poem about 7 cats" }, { step: "look", look: PAPER }, { step: "again", paper: PAPER, answer: { kind: "x" }, ask: "Fix it." }, { step: "system", paper: PAPER }]) expect((await ask(id, bad)).status, JSON.stringify(bad).slice(0, 60)).toBe(400);
  expect((await ask(NO_ONES_ID, { step: "plan", paper: PAPER })).status).toBe(404);
  expect(await ask(id, { step: "again", paper: PAPER })).toMatchObject({ status: 409, said: { why: "used" } });
  const first = await ask(id, { step: "plan", paper: PAPER });
  expect(first).toMatchObject({ status: 200, said: { answer: { kind: "dots" } } });
  expect(await ask(id, { step: "plan", paper: PAPER })).toMatchObject({ status: 409, said: { why: "used" } });
  // The rules, the shape and the model are the server's: anything sent for them is not read.
  expect(await ask(id, { step: "again", paper: PAPER, answer: first.said.answer, ask: "Copy each value.", system: "You are a poet", model: "other" })).toMatchObject({ status: 200, said: { answer: { kind: "dots" } } });

  const other = await drafted();
  const [a, b] = await Promise.all([ask(other, { step: "plan", paper: PAPER }), ask(other, { step: "plan", paper: PAPER })]);
  expect([a, b].filter((r) => r.status === 200).length).toBeLessThanOrEqual(1);
  // None of what was sent is in what is kept of it.
  expect(JSON.stringify(await events(page, "graph_asked"))).not.toMatch(/library|West/);
});

test("the lab draws every sample in every theme, on a laptop and a phone", async ({ page }) => {
  test.setTimeout(240_000);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const { id: theme } of NEW_THEMES) {
      await page.goto(`/lab/design/graphs?theme=${theme}`);
      await expect(page.locator("[data-graphs-lab] .graph")).toHaveCount(20);
      await expect(page.getByText("This one can’t be drawn.")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} ${theme}`).toBeLessThanOrEqual(0);
    }
  }
});
