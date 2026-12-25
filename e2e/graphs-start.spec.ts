import { expect, test, type Page } from "@playwright/test";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { cleanStart, newStart, startReducer, whoOf, type StartAction } from "../lib/start/state";
import { waitForSaved } from "./editor";
import { NO_ONES_ID, uniqueEmail } from "./helpers";
import { READY } from "./page-editor";
import { connection, go, heading, openOn, ready, switchOn, uniqueLink } from "./start";

/**
 * A graph from the files somebody brought to the start at /build (decision 0046). It says nothing on the start's screens and holds
 * nothing up. The start is left by a full page load, so the graph goes on on the next page, and no call is made twice.
 */

const WORDS = "I timed how long people waited at three library desks for one week in March. The west desk was quickest at 4 minutes. I logged each wait in a spreadsheet and took the average for each desk. I checked the times against the desk's own record. The east desk took 9 minutes and the main desk took 12 minutes.";
const files = (cue = "") => [
  { name: "report.txt", mimeType: "text/plain", buffer: Buffer.from(`${WORDS}\n\n${cue}\n`) },
  { name: "queues.csv", mimeType: "text/csv", buffer: Buffer.from("Desk,Minutes waited\nWest,4\nEast,9\nMain,12\n") },
];

test.beforeAll(async ({ request }) => {
  test.setTimeout(420_000);
  await ready(request, ["/api/exhbts/draft", "/api/files/upload-url", "/auth/dev", "/admin/try", "/api/admin/try", `/api/exhbts/${NO_ONES_ID}/graph/plan`, `/api/exhbts/${NO_ONES_ID}/graph`, `/exhbts/${NO_ONES_ID}/edit`, "/dev/measure", "/account"]);
});
test.beforeEach(async ({ context }, info) => {
  test.setTimeout(240_000);
  await context.setExtraHTTPHeaders(connection(info));
  await switchOn(context);
  await context.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("graph-start"))}&next=/account`, { maxRedirects: 0 });
});
async function turnOn(page: Page) {
  expect((await page.request.get("/dev/admin?role=admin")).status()).toBe(200);
  expect((await page.request.post("/api/admin/try", { form: { part: "graphs", on: "1" }, maxRedirects: 0 })).status()).toBe(303);
}

type Said = { step: string; status: number };
/** Takes the start as far as a stored draft, and gives the project's id and what was asked for its graph, with each answer. */
async function build(page: Page, cue?: string): Promise<{ id: string; said: Said[]; asked: string[] }> {
  const said: Said[] = [], asked: string[] = [], now = () => new Date();
  const step = (r: { url(): string; method(): string; postDataJSON(): unknown }) => (/\/graph(?:\/plan)?$/.test(new URL(r.url()).pathname) ? (r.method() === "PUT" ? "question" : ((r.postDataJSON() as { step?: string }).step ?? "keep")) : null);
  const t0 = Date.now(), log = (...a: unknown[]) => console.log("LOG", ((Date.now() - t0) / 1000).toFixed(2), ...a);
  page.on("console", (m) => /graph|IndexedDB/i.test(m.text()) && log(m.type(), m.text().slice(0, 200)));
  page.on("requestfailed", (r) => step(r) && log("failed", step(r), r.failure()?.errorText));
  page.on("response", async (r) => step(r.request()) && log("answer", step(r.request()), r.status(), (await r.text().catch(() => "?")).slice(0, 80)));
  page.on("framenavigated", (f) => log("at", f.url()));
  page.on("request", (r) => step(r) && log("asked", step(r)));
  page.on("request", (r) => {
    const s = step(r);
    if (s) asked.push(s);
  });
  page.on("response", (r) => {
    const s = step(r.request());
    if (s) said.push({ step: s, status: r.status() });
  });
  const did: StartAction[] = [{ do: "name", name: "Alex McNeil" }, { do: "next", now: now() }, { do: "heading", heading: "data" }, { do: "next", now: now() }, { do: "not-studying" }];
  await openOn(page, cleanStart(did.reduce(startReducer, newStart(whoOf(null), crypto.randomUUID())))!);
  await page.locator("input[data-pick=file]").setInputFiles(files(cue));
  await expect(page.locator(".start-file[data-status=ready]")).toHaveCount(2);
  await go(page).click();
  await expect(heading(page, /link/i)).toBeVisible();
  await page.locator("#start-link").fill(uniqueLink("graph"));
  await expect(page.locator("#start-link-said")).toContainText(/Nobody has it|Carry on/);
  const drafted = page.waitForResponse((r) => r.url().endsWith("/api/exhbts/draft") && r.request().method() === "POST" && r.ok(), { timeout: 120_000 });
  await go(page).click();
  return { id: ((await (await drafted).json()) as { id: string }).id, said, asked };
}
const waits = (page: Page) => page.evaluate(() => localStorage.getItem("exhbt-graph-waiting"));
const calls = async (page: Page, step: string) => ((await (await page.request.get(`/dev/measure?calls=${step}`)).json()) as { calls: number }).calls;
const line = (page: Page) => page.getByTestId("graph-line");
/** Opens the project's editor and lets the graph in. */
async function takeIn(page: Page, id: string) {
  await page.goto(`/exhbts/${id}/edit`);
  await expect(page.locator(READY)).toBeAttached({ timeout: 60_000 });
  await expect(line(page)).toContainText(/Your graph is (ready|in)\./, { timeout: 60_000 });
  const add = line(page).getByRole("button", { name: "Add it" });
  if (await add.isVisible()) await add.click();
  await expect(line(page)).toContainText("Your graph is in.");
  await waitForSaved(page);
  const { working } = (await (await page.request.get(`/dev/parity?id=${id}`)).json()) as { working: ExhbtDoc };
  expect(working.sections.filter((s) => s.kind === "graph" && s.recipe)).toHaveLength(1);
  // It is taken in once: nothing waits for the next page.
  await expect.poll(() => waits(page)).toBeNull();
}

test("made while they look at their page, with no word of it there, and in the project when they open it", async ({ page }) => {
  await turnOn(page);
  const { id, said, asked } = await build(page);
  await expect.poll(() => said, { timeout: 120_000 }).toEqual(["plan", "eye", "keep"].map((step) => ({ step, status: 200 })));
  await expect(page.getByRole("heading", { name: /^Here’s your exhbt/ })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator("body")).not.toContainText(/making a graph|your graph is/i);
  await takeIn(page, id);
  expect(asked).toEqual(["plan", "eye", "keep"]);
});

test("left while the plan is on its way: the next page goes on, and each call is paid for once", async ({ page }) => {
  await turnOn(page);
  const { id, asked } = await build(page, "stand-in: graph slow");
  await expect.poll(() => asked, { timeout: 60_000 }).toEqual(["plan"]);
  await expect.poll(() => waits(page)).toBe("1");
  // Not the project's editor: any page of the app goes on with it.
  await page.goto("/account");
  await expect.poll(() => asked, { timeout: 120_000 }).toContain("keep");
  expect([...new Set(asked)]).toEqual(["plan", "eye", "keep"]);
  for (const step of ["graph_plan", "graph_eye"]) expect(await calls(page, step), step).toBe(1);
  await takeIn(page, id);
  for (const step of ["graph_plan", "graph_eye"]) expect(await calls(page, step), step).toBe(1);
});

test("left while its picture is being looked at: the same picture is made again and the answer that was paid for is used", async ({ page }) => {
  await turnOn(page);
  const { id, asked } = await build(page, "stand-in: graph slow");
  await expect.poll(() => asked, { timeout: 90_000 }).toContain("eye");
  await page.goto(`/exhbts/${id}/edit`);
  await takeIn(page, id);
  for (const step of ["graph_plan", "graph_eye"]) expect(await calls(page, step), step).toBe(1);
});

test("a connection lost while the plan is on its way: the answer that was paid for is asked for again", async ({ page }) => {
  await turnOn(page);
  let lost = 0;
  await page.route(/\/graph\/plan$/, async (route) => {
    if (lost++) return route.continue();
    // The server has it, and its answer never arrives.
    await route.fetch();
    await route.abort("connectionreset");
  });
  const { asked } = await build(page);
  await expect.poll(() => asked, { timeout: 120_000 }).toEqual(["plan", "plan", "eye", "keep"]);
  for (const step of ["graph_plan", "graph_eye"]) expect(await calls(page, step), step).toBe(1);
});

test("nothing to draw: nothing is left waiting, and nothing is said", async ({ page }) => {
  await turnOn(page);
  const { asked } = await build(page, "stand-in: graph none");
  await expect.poll(() => asked, { timeout: 90_000 }).toEqual(["plan", "question"]);
  await expect.poll(() => waits(page)).toBeNull();
});

test("logging out takes a graph that is waiting with it", async ({ page }) => {
  await turnOn(page);
  const { said } = await build(page);
  await expect.poll(() => said.map((s) => s.step), { timeout: 120_000 }).toContain("keep");
  await expect.poll(() => waits(page)).toBe("1");
  await page.goto("/account");
  await page.getByRole("button", { name: "Log out" }).first().click();
  await expect.poll(() => waits(page).catch(() => "going"), { timeout: 30_000 }).toBeNull();
  expect(await page.evaluate(() => new Promise((done) => {
    const open = indexedDB.open("exhbt-graph", 1);
    open.onsuccess = () => {
      const all = open.result.transaction("one").objectStore("one").count();
      all.onsuccess = () => done(all.result);
    };
  }))).toBe(0);
});

test("somebody who hasn't got the new graphs: the draft doesn't mention them, and no call is made", async ({ page }) => {
  const drafted = page.waitForResponse((r) => r.url().endsWith("/api/exhbts/draft") && r.request().method() === "POST" && r.ok(), { timeout: 180_000 });
  const { asked } = await build(page);
  expect(await (await drafted).json()).not.toHaveProperty("graphs");
  await expect(page.getByRole("heading", { name: /^Here’s your exhbt/ })).toBeVisible({ timeout: 60_000 });
  expect(asked).toEqual([]);
  expect(await waits(page)).toBeNull();
});
