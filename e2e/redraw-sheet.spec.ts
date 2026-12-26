import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./editor-test";
import { normaliseDoc, type ExhbtDoc } from "../lib/exhbt/blocks";
import { FIXTURES } from "./graphs";
import { docNow, frame, readStored, waitSaved } from "./page-editor";
import { back, openPicture, openRead, press, ready, sheet } from "./redraw-page";

/*
 * "Is this your graph?" on the page (decision 0058): a graph from the student's own report is read again, drawn in
 * Exhbt's style beside theirs, and takes the picture's place only on their yes. The rules with no page are in
 * e2e/redraw-rules.spec.ts, and the reading of the file in e2e/redraw-road.spec.ts.
 */

const SHOTS = process.env.REDRAW_SHOTS;
/** The development server builds the route that keeps a graph the first time it is asked, which can take a while on a busy machine. */
const SAVE_MS = 90_000;
const shot = async (page: import("@playwright/test").Page, name: string) => {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
};

test.describe("Is this your graph?", () => {
  test.describe.configure({ timeout: 300_000 });

  test("the press opens the sheet on their picture, reads the report with no call to the server, and draws ours beside theirs", async ({ page }) => {
    const { before } = await openPicture(page, "rdopen");
    const calls: string[] = [];
    page.on("request", (r) => {
      if (r.method() !== "GET" && /\/api\//.test(r.url())) calls.push(`${r.method()} ${new URL(r.url()).pathname}`);
    });
    await expect(press(page)).toBeVisible();
    await expect(press(page)).toHaveText("Draw it in our style");
    await press(page).scrollIntoViewIfNeeded();
    await shot(page, "page-before");
    await press(page).click();
    const s = sheet(page);
    await expect(s).toBeVisible();
    // Their own picture is there at once.
    await expect(s.locator('[data-testid="redraw"] img').first()).toBeVisible();
    if (SHOTS) {
      // For a person to look at: the readings on their way across.
      await expect(s.locator('[data-testid="redraw"][data-state="read"]')).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(900);
      await shot(page, "sheet-flying");
    }
    const read = s.locator('[data-testid="redraw"][data-state="read"][data-landed]');
    await expect(read).toBeVisible({ timeout: 60_000 });
    await expect(s.getByRole("heading", { name: "Is this your graph?" })).toBeVisible();
    const say = await s.locator(".xe-redraw-ask .xe-redraw-say").innerText();
    expect(say).toMatch(/^We read the \d+ ringed points off (Figure \d+|your graph)\. Press any of them to check it\.$/);
    const n = Number(/\d+/.exec(say)![0]);
    expect(n).toBeGreaterThan(40);
    // Each name beside its colour, once, as it was read.
    await expect(s.locator(".xe-redraw-names li")).toHaveText(["V1", "V2", "V3", "V4", "V5", "V6"]);
    expect(await s.locator(".xe-redraw-names li > span").count()).toBe(6);
    // Ours is drawn, and every reading had a mark of its own to fly to.
    await expect(s.locator(".xe-redraw-ours .gx-plot svg").first()).toBeAttached();
    await expect(read).toHaveAttribute("data-flies", "");
    await expect(s.getByText("Nothing changes on your page until you say yes.")).toBeVisible();
    await shot(page, "sheet-read");

    // A screen reader hears how many readings there are and steps through them with the arrow keys.
    const readings = s.getByRole("slider", { name: new RegExp(`^${n} readings from `) });
    await readings.focus();
    await page.keyboard.press("ArrowRight");
    const first = await s.getByTestId("redraw-read").innerText();
    expect(first).toMatch(/V\d/);
    await expect(readings).toHaveAttribute("aria-valuetext", first);
    await page.keyboard.press("ArrowRight");
    expect(await s.getByTestId("redraw-read").innerText()).not.toBe(first);
    await shot(page, "sheet-picked");
    // Escape lets go of the reading first, and shuts the sheet next.
    await page.keyboard.press("Escape");
    await expect(s).toBeVisible();
    await expect(s.getByTestId("redraw-read")).toHaveText("Nothing changes on your page until you say yes.");
    await page.keyboard.press("Escape");
    await expect(s).toBeHidden();
    // Nothing was sent anywhere and nothing changed.
    expect(calls).toEqual([]);
    expect(await docNow(page)).toEqual(before);
    await expect(press(page)).toBeFocused();
  });

  test("yes puts ours where the picture was, keeps the picture for its owner, and Undo puts everything back", async ({ page }) => {
    const { before } = await openPicture(page, "rdyes");
    const s = await openRead(page);
    await s.getByRole("button", { name: "Yes, that’s my graph" }).click();
    await expect(s).toBeHidden({ timeout: SAVE_MS });
    const after = await docNow(page), at = before.sections.findIndex((x) => x.id === "image-1"), now = after.sections[at]!;
    expect(now).toMatchObject({ id: "image-1", kind: "graph", mine: before.sections[at] });
    expect(now.kind === "graph" && now.said).toBeTruthy();
    expect(after.sections.map((x) => x.id)).toEqual(before.sections.map((x) => x.id));
    await expect(frame(page, "image-1").locator(".gx-plot svg").first()).toBeAttached();
    await expect(back(page)).toHaveText("Use my picture again");
    await expect(back(page)).toBeFocused();
    await expect(press(page)).toHaveCount(0);
    await back(page).scrollIntoViewIfNeeded();
    await shot(page, "page-after");
    expect(await page.evaluate(() => window.__exhbtEditor!.undoLabel())).toBe("draw your graph in our style");
    await page.evaluate(() => window.__exhbtEditor!.undo());
    expect(await docNow(page)).toEqual(before);
    await expect(press(page)).toBeVisible();
    await expect(frame(page, "image-1").locator("img").first()).toBeVisible();
  });

  test("no, a reload in the middle and a closed sheet each leave the page and the stored project as they were", async ({ page }) => {
    const { id, before } = await openPicture(page, "rdno");
    const stored = async () => normaliseDoc((await readStored(page, id)).working);
    const was = await stored();
    await openRead(page);
    await page.reload();
    await ready(page);
    await expect(sheet(page)).toBeHidden();
    expect(await docNow(page)).toEqual(before);
    expect(await stored()).toEqual(was);
    const s = await openRead(page);
    await s.getByRole("button", { name: "No, keep mine" }).click();
    await expect(s).toBeHidden();
    await expect(press(page)).toBeFocused();
    const again = await openRead(page);
    await again.getByRole("button", { name: "Close" }).click();
    await expect(again).toBeHidden();
    expect(await docNow(page)).toEqual(before);
    expect(await stored()).toEqual(was);
    await expect(frame(page, "image-1").locator("img").first()).toBeVisible();
  });

  test("Use my picture again brings the picture back after a save and a reload, and Undo redraws it", async ({ page }) => {
    const { id, before } = await openPicture(page, "rdback");
    const s = await openRead(page);
    await s.getByRole("button", { name: "Yes, that’s my graph" }).click();
    await expect(s).toBeHidden({ timeout: SAVE_MS });
    await waitSaved(page, id);
    const kept = normaliseDoc((await readStored(page, id)).working).sections.find((x) => x.id === "image-1");
    expect(kept).toMatchObject({ kind: "graph", mine: { kind: "image", fileId: (before.sections.find((x) => x.id === "image-1") as { fileId: string }).fileId } });
    await page.reload();
    await ready(page);
    const drawn = await docNow(page);
    await expect(frame(page, "image-1").locator(".gx-plot svg").first()).toBeAttached();
    await back(page).click();
    expect(await docNow(page)).toEqual(before);
    // The picture itself is there again: its file was kept, and the page has its address.
    const img = frame(page, "image-1").locator("img").first();
    await expect(img).toBeVisible();
    await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(press(page)).toBeVisible();
    expect(await page.evaluate(() => window.__exhbtEditor!.undoLabel())).toBe("use your own picture again");
    await page.evaluate(() => window.__exhbtEditor!.undo());
    expect(await docNow(page)).toEqual(drawn);
    await expect(back(page)).toBeVisible();
  });

  test("another file chosen for the graph after a yes still leaves the way back to the picture", async ({ page }) => {
    const { id, before } = await openPicture(page, "rdother");
    const s = await openRead(page);
    await s.getByRole("button", { name: "Yes, that’s my graph" }).click();
    await expect(s).toBeHidden({ timeout: SAVE_MS });
    await page.getByRole("button", { name: /^Edit graph: / }).first().click();
    const own = page.locator('dialog[data-sheet="chart"]');
    await expect(own.locator(".graph")).toBeVisible();
    await own.locator("summary", { hasText: /^Numbers$/ }).click();
    await own.getByLabel("A file with your numbers").first().setInputFiles({ name: "paint.csv", mimeType: "text/csv", buffer: readFileSync(join(FIXTURES, "files", "paint.csv")) });
    const first = own.getByRole("list", { name: "Graphs to choose from" }).getByRole("listitem").first();
    await expect(first).toBeVisible({ timeout: 30_000 });
    await first.getByRole("button").click();
    await expect.poll(async () => JSON.stringify((await docNow(page)).sections.find((x) => x.id === "image-1"))).toContain("paint.csv");
    const picture = before.sections.find((x) => x.id === "image-1");
    expect((await docNow(page)).sections.find((x) => x.id === "image-1")).toMatchObject({ kind: "graph", mine: picture });
    await waitSaved(page, id);
    await page.reload();
    await ready(page);
    await back(page).click();
    expect((await docNow(page)).sections.find((x) => x.id === "image-1")).toEqual(picture);
  });

  test("a picture with no graph to read says so in plain words and stays as it is", async ({ page }) => {
    // Page 1 of the report holds words and no graph.
    const { before } = await openPicture(page, "rdcant", { image: (im) => ({ ...im, picked: { ...im.picked!, page: 1, box: undefined } }) });
    const calls: string[] = [];
    page.on("request", (r) => {
      if (r.method() !== "GET" && /\/api\//.test(r.url())) calls.push(`${r.method()} ${new URL(r.url()).pathname}`);
    });
    await press(page).click();
    const s = sheet(page);
    await expect(s.getByRole("heading", { name: "We can’t read this one" })).toBeVisible({ timeout: 60_000 });
    const why = await s.locator(".xe-redraw-say").innerText();
    expect(why).toMatch(/ Your picture stays on your page as it is\.$/);
    expect(why.split(/(?<=\.)\s/).length).toBeLessThanOrEqual(3);
    // Nothing half-read: no rings, no graph of ours, no yes.
    await expect(s.locator(".xe-redraw-pair, canvas, .gx-plot")).toHaveCount(0);
    await expect(s.getByRole("button", { name: "Yes, that’s my graph" })).toHaveCount(0);
    await shot(page, "sheet-cant");
    await s.getByRole("button", { name: "Keep my picture" }).click();
    await expect(s).toBeHidden();
    expect(calls).toEqual([]);
    expect(await docNow(page)).toEqual(before);
  });

  test("a save that fails leaves the picture where it is and can be tried again; a graph the server refuses is no redraw", async ({ page }) => {
    const { before } = await openPicture(page, "rdfail");
    let answer = 500;
    await page.route("**/api/exhbts/*/graph", (r) => r.fulfill({ status: answer, contentType: "application/json", body: JSON.stringify({ error: "Title has a number that isn't in the rows." }) }));
    const s = await openRead(page);
    const yes = s.getByRole("button", { name: "Yes, that’s my graph" });
    await yes.click();
    await expect(s.locator(".xe-redraw-status")).toHaveText("We couldn’t put it on your page just now. Your picture is still there. Try again in a moment.");
    await expect(s).toBeVisible();
    await expect(yes).toBeEnabled();
    expect(await docNow(page)).toEqual(before);
    answer = 422;
    await yes.click();
    await expect(s.getByRole("heading", { name: "We can’t read this one" })).toBeVisible();
    await expect(s.locator(".xe-redraw-say")).toHaveText("Our drawing of it didn’t pass our own checks, so it stays as your own picture.");
    await s.getByRole("button", { name: "Keep my picture" }).click();
    expect(await docNow(page)).toEqual(before);
    // The server answers again: the same press works.
    await page.unroute("**/api/exhbts/*/graph");
    const next = await openRead(page);
    await next.getByRole("button", { name: "Yes, that’s my graph" }).click();
    await expect(next).toBeHidden({ timeout: SAVE_MS });
    await expect(back(page)).toBeVisible();
  });

  test("only a graph from a stored PDF offers it, and only to a person who gets the new graphs", async ({ page }) => {
    await openPicture(page, "rdwho");
    await expect(press(page)).toHaveCount(1);
    const change = (fn: string) => page.evaluate((src) => window.__exhbtEditor!.patch("image-1", new Function("s", `return (${src})(s)`) as never), fn);
    // A project drafted before today: its picture was never marked as a graph.
    await change("(s) => ({ ...s, picked: { ...s.picked, kind: undefined } })");
    await expect(press(page)).toHaveCount(0);
    await change("(s) => ({ ...s, picked: { ...s.picked, kind: 'table' } })");
    await expect(press(page)).toHaveCount(0);
    // A picture out of a Word file is not a page of a PDF: until it can be read too, it has no press.
    await change("(s) => ({ ...s, picked: { from: 'report.docx', media: 'word/media/image1.png', kind: 'graph', shareOk: true } })");
    await expect(press(page)).toHaveCount(0);
    // A picture added by hand was never picked from a report.
    await change("(s) => ({ ...s, picked: undefined })");
    await expect(press(page)).toHaveCount(0);
  });

  test("with the new graphs switched off nothing of it is on the page", async ({ page }) => {
    await openPicture(page, "rdoff", { graphs: false });
    await expect(frame(page, "image-1").locator("img").first()).toBeVisible();
    await expect(press(page)).toHaveCount(0);
    await expect(page.getByText("Draw it in our style")).toHaveCount(0);
    // Not even the sheet, shut.
    await expect(page.locator('dialog[data-sheet="redraw"]')).toHaveCount(0);
    await expect(page.getByText("Is this your graph?")).toHaveCount(0);
  });

  test("the published page keeps their picture until they publish, then shows ours, says how it was read, and never holds the kept picture", async ({ page }) => {
    const { id, url, before } = await openPicture(page, "rdpub");
    const fileId = (before.sections.find((x) => x.id === "image-1") as { fileId: string }).fileId;
    const s = await openRead(page);
    await s.getByRole("button", { name: "Yes, that’s my graph" }).click();
    await expect(s).toBeHidden({ timeout: SAVE_MS });
    await waitSaved(page, id);
    const live = async () => normaliseDoc((await readStored(page, id)).published as ExhbtDoc).sections.find((x) => x.id === "image-1");
    expect((await live())?.kind).toBe("image");
    await page.locator("[data-topbar] .xe-publish").click();
    const step = page.locator('dialog[data-sheet="publish"]');
    await step.getByRole("checkbox", { name: "This is my work, and the numbers are true" }).check();
    await step.getByRole("button", { name: "Publish changes", exact: true }).click();
    await expect(step.getByText("Your changes are live on your exhbt.")).toBeVisible();
    await expect.poll(async () => (await live())?.kind, { timeout: 20_000 }).toBe("graph");
    // The published copy holds the graph and nothing of the picture it came from.
    const published = JSON.stringify((await readStored(page, id)).published);
    expect(published).not.toContain(fileId);
    expect(published).not.toContain('"mine"');
    const res = await page.goto(url);
    const html = await res!.text();
    expect(html).not.toContain(fileId);
    // Ours is the one graph of the new kind on the page (the seed's own graph is of the old kind, drawn another way),
    // under the student's own title, and the page says where its numbers come from in the engine's words.
    await expect(page.locator("main").getByRole("heading", { name: "Plasma ibuprofen for each volunteer" })).toBeVisible();
    await expect(page.locator("main svg.gx:visible")).toHaveCount(1);
    await expect(page.locator("main").getByText(/come from figure 1 on page 2 of the report\./)).toHaveCount(1);
    // The student's file is named nowhere on it: people name a report after themselves.
    expect(await page.locator("main").innerText()).not.toMatch(/report\.pdf/i);
    expect(html).not.toMatch(/report\.pdf/i);
    expect(published).not.toMatch(/report\.pdf/i);
    await expect(page.getByText("Use my picture again")).toHaveCount(0);
    await shot(page, "visitor-after");
  });

  test("under reduced motion everything is simply there, and the sheet has no accessibility fault", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPicture(page, "rdcalm");
    await press(page).click();
    const s = sheet(page), read = s.locator('[data-testid="redraw"][data-state="read"]');
    await expect(read).toBeVisible({ timeout: 60_000 });
    // No crossing to wait for: it is landed at first sight.
    expect(await read.getAttribute("data-landed")).toBe("");
    await expect(s.locator(".xe-redraw-names li")).toHaveCount(6);
    const found = await new AxeBuilder({ page }).include('dialog[data-sheet="redraw"]').analyze();
    expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });

  for (const width of [390, 320]) {
    test(`at ${width} wide the sheet fills the screen, nothing runs off its side, and yes and no stay in reach`, async ({ page }) => {
      await openPicture(page, `rdw${width}`);
      await page.setViewportSize({ width, height: width === 390 ? 844 : 568 });
      const s = await openRead(page);
      const box = await s.boundingBox();
      expect(box).toMatchObject({ x: 0, y: 0, width });
      expect(await s.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
      for (const name of ["Yes, that’s my graph", "No, keep mine"]) await expect(s.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
      // Ours stands under theirs, and both are whole within the sheet's width.
      const [theirs, ours] = await Promise.all([s.locator(".xe-redraw-theirs").boundingBox(), s.locator(".xe-redraw-ours").boundingBox()]);
      expect(ours!.y).toBeGreaterThan(theirs!.y + theirs!.height - 1);
      expect(theirs!.x + theirs!.width).toBeLessThanOrEqual(width);
      expect(ours!.x + ours!.width).toBeLessThanOrEqual(width);
      await shot(page, `sheet-${width}`);
      await s.evaluate((d) => d.scrollTo(0, d.scrollHeight));
      await shot(page, `sheet-${width}-foot`);
    });
  }
});

/** For a person to look at, beside the mock-up: run with REDRAW_SHOTS set to a folder. Not a test of anything. */
test.describe("pictures of the sheet in three looks", () => {
  test.skip(!SHOTS, "only when REDRAW_SHOTS names a folder");
  test.describe.configure({ timeout: 420_000 });
  for (const look of ["exhbt", "night", "ledger"]) {
    test(`${look}: laptop, phone and 320`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await openPicture(page, `rdlook${look}`, { look, plan: "max" });
      for (const [name, width, height] of [["laptop", 1280, 800], ["phone", 390, 844], ["narrow", 320, 568]] as const) {
        await page.setViewportSize({ width, height });
        const s = await openRead(page);
        await s.getByRole("slider").focus();
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("ArrowRight");
        await page.waitForTimeout(200);
        await shot(page, `${look}-${name}`);
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await expect(s).toBeHidden();
      }
    });
  }
});
