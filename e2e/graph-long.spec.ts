import type { Page } from "@playwright/test";
import { emptyDoc, type ExhbtDoc, type SectionOf } from "../lib/exhbt/blocks";
import { rowsFileOf } from "../lib/graph-recipe";
import { expect, test } from "./editor-test";
import { project, sectionOf } from "./graphs-reading";
import { freshName, openNew, READY, readStored, seeAsVisitor, waitSaved } from "./page-editor";

// A graph with more than 400 rows keeps them in a file of the project's. A visitor's page reads that file and draws the graph itself, as it does any
// other (graphFiles, lib/graph-store.ts), so nothing in the editor or the publish step speaks of a plain version any more. Here is such a graph where it
// is met on a page: the editor's sheet, the project's page in a newer look and an earlier one, and the person's page. That the publish step and the
// editor hold no word of a plain version, and what a look draws when the file can't be read, is held without a browser (e2e/graph-long-drawn.spec.ts).
// The publish step drawing a long graph with names in it from its file is held in e2e/editor-graph-mended.spec.ts.

const main = (page: Page) => page.locator(".graph .gx-plot[data-main]");
/** The graph the server holds in the working copy. */
const kept = (stored: { working: unknown }) => (stored.working as ExhbtDoc | null)?.sections.find((q) => q.kind === "graph") as SectionOf<"graph"> | undefined;
const FILE = /\/api\/files\/|\/dev\/files\//;

/** 600 requests, each with its own name, half before a change and half after. */
const CSV = `${["Request,Set,Response ms", ...Array.from({ length: 600 }, (_, i) => `r${i + 1},${i < 300 ? "Before" : "After"},${(i < 300 ? 900 : 300) + ((i * 37) % 211)}`)].join("\n")}\n`;

test("a graph with more than 400 rows is the graph itself in the editor's sheet, kept with its rows in a file, with no word of a plain version", async ({ page }) => {
  test.slow();
  const id = await openNew(page, freshName("graphlong"));
  // They are among those who get the new graphs, as anyone who makes one is.
  expect((await page.request.get("/dev/admin?role=admin")).status()).toBe(200);
  expect((await page.request.post("/api/admin/try", { form: { part: "graphs", on: "1" }, maxRedirects: 0 })).status()).toBe(303);
  const short = sectionOf("08");
  await page.evaluate((d) => window.__exhbtEditor!.patchDoc(() => d), { ...emptyDoc(), title: "Did the cache help?", sections: [{ ...short, id: "graph-1" }] } as ExhbtDoc);
  // The server holds the section before another graph is asked for in its place.
  await expect.poll(async () => kept(await readStored(page, id))?.id, { timeout: 20_000 }).toBe("graph-1");
  await page.getByRole("button", { name: /^Edit (?:graph|figures): Graph 1$/ }).click();
  const s = page.locator('dialog[data-sheet="chart"]');
  await expect(s.locator(".graph")).toBeVisible();
  await s.locator("summary", { hasText: /^(?:Numbers|Another graph)$/ }).first().click();
  await s.getByLabel("A file with your numbers").setInputFiles({ name: "requests.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) });
  const first = s.getByRole("list", { name: "Graphs to choose from" }).getByRole("listitem").first();
  await expect(first).toBeVisible({ timeout: 30_000 });
  await first.getByRole("button", { name: /^Use this graph/ }).click();
  await expect(s.getByRole("button", { name: "Looks right" })).toBeVisible({ timeout: 30_000 });
  await expect(s.locator(".graph .gx-plot").first()).toBeVisible();
  await expect(s).not.toContainText(/plain version|more than 400 rows/);
  await s.getByRole("button", { name: "Looks right" }).click();
  await waitSaved(page);
  // Its rows are in a file of their own.
  await expect.poll(async () => { const g = kept(await readStored(page, id)); return !!g?.recipe && !!rowsFileOf(g.recipe); }, { timeout: 20_000 }).toBe(true);
  await expect(s).not.toContainText(/plain version|more than 400 rows/);
  await s.getByRole("button", { name: "Done" }).click();

  // The page behind the sheet has the graph itself, and so has "See as a visitor". Opened again, the editor fetches the rows and draws it once more.
  const card = page.locator(`${READY} article`).locator(".graph .gx-plot[data-main]");
  await expect(card).toBeVisible();
  await seeAsVisitor(page, true);
  await expect(card).toBeVisible();
  await expect(page.locator(`${READY} article [data-ask="how"]`)).toBeVisible({ timeout: 30_000 });
  await seeAsVisitor(page, false);
  await page.reload();
  await expect(card).toBeVisible({ timeout: 60_000 });
});

test("a long graph whose rows can't be fetched is the plain chart in the editor, and the page around it is whole", async ({ page, request }) => {
  const username = freshName("longgone"), section = { ...sectionOf("06"), id: "graph-1" };
  const r = await request.post("/dev/parity", { data: { username, slug: "cache", plan: "max", look: "night2", rowFiles: true, doc: project(section) } });
  expect(r.ok(), await r.text()).toBe(true);
  const { id } = (await r.json()) as { id: string };
  // The one server action this page sends before anything is pressed is the one that asks for the rows.
  await page.route(`**/exhbts/${id}/edit`, (route) => (route.request().method() === "POST" ? route.abort() : route.fallback()));
  await page.goto(`/auth/dev?email=${username}@example.com&next=${encodeURIComponent(`/exhbts/${id}/edit`)}`);
  await expect(page.locator(READY)).toBeAttached({ timeout: 60_000 });
  const frame = page.locator(`${READY} [data-section-id="graph-1"]`);
  await expect(frame).toContainText("1,207", { timeout: 30_000 });
  await expect(frame.locator(".gx-plot")).toHaveCount(0);
  await expect(page.locator(`${READY} h1`)).toBeVisible();
});

for (const look of ["night2", "mono"])
  test(`${look}: a visitor gets the graph itself, fetches its rows at the first touch, and a fetch that fails leaves the drawing as it was`, async ({ page, request }) => {
    test.slow();
    const username = `long-${look}`;
    const r = await request.post("/dev/parity", { data: { username, slug: "cache", plan: "max", look, rowFiles: true, doc: project(sectionOf("06")) } });
    expect(r.ok(), await r.text()).toBe(true);
    const { id, url } = (await r.json()) as { id: string; url: string };
    const kept = (await (await request.get(`/dev/parity?id=${id}`)).json()) as { published: ExhbtDoc };
    const g = kept.published.sections.find((q) => q.kind === "graph") as SectionOf<"graph">;
    expect(rowsFileOf(g.recipe)).toBeTruthy();

    const errors: string[] = [], files: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (q) => FILE.test(q.url()) && files.push(q.url()));
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(url);
      const part = page.locator('[data-part="graph"]');
      await expect(part.locator(".graph")).toHaveCount(1);
      await expect(main(page)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`).toBe(true);
    }
    expect(files, "no rows are fetched until the graph is touched").toEqual([]);

    // The file can't be fetched: the drawing stays, nothing breaks, and the next touch asks again.
    await page.setViewportSize({ width: 1280, height: 844 });
    await page.goto(url);
    await main(page).scrollIntoViewIfNeeded();
    await expect(page.locator(".graph [data-ready]")).toBeAttached();
    await page.route(FILE, (route) => route.abort());
    const box = (await main(page).boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.6);
    await expect.poll(() => files.length).toBe(1);
    await page.waitForTimeout(500);
    await expect(main(page)).toBeVisible();
    await expect(page.locator(".graph .gx-tip[data-on]")).toHaveCount(0);
    expect(errors).toEqual([]);
    await page.unroute(FILE);
    // A touch is the hand coming onto the graph, so it goes off it and comes back.
    await page.mouse.move(0, 0);
    await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.6);
    await expect(page.locator(".graph .gx-tip[data-on]")).toBeVisible();
    expect(files).toHaveLength(2);
    expect(errors).toEqual([]);

    // The person's page has its small drawing, which was made from every row when the graph was saved.
    await page.goto(`/p/${username}`);
    await expect(page.locator(".gs svg").first()).toHaveAttribute("aria-label", /1,207 ms/);
  });
