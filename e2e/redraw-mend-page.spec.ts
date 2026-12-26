import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./editor-test";
import { text, wordCount, type SectionOf } from "../lib/exhbt/blocks";
import { docNow, waitSaved } from "./page-editor";
import { back, openPicture, openRead, press, sheet } from "./redraw-page";

/*
 * "Is this your graph?" on the page (decision 0058): the faults a second reader found in the first build, each tried
 * here so that it can't come back. The ring on ours stands on its mark, a no stops a yes that is on its way, a screen
 * reader hears that the graph was read, the figure's tick is asked before the yes, and a picture of two graphs stays.
 * Their page-less halves are in e2e/redraw-mend.spec.ts.
 */

const SHOTS = process.env.REDRAW_SHOTS;
const SAVE_MS = 90_000;
const shot = async (page: import("@playwright/test").Page, name: string) => {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
};
type Page = import("@playwright/test").Page;

/**
 * Where the picked reading's ring stands on ours, and where its mark stands, both on the screen. The ring is found in the
 * canvas's own pixels (the dark ring over ours), and the mark from the first set's own line as the browser lays it out:
 * `end` 0 is the line's first point, 1 its last. Neither is asked of the code that places the rings.
 */
const ringAndMark = (page: Page, end: 0 | 1) =>
  sheet(page).evaluate((dialog, end) => {
    const canvas = dialog.querySelector<HTMLCanvasElement>(".xe-redraw-pair > canvas")!, ours = dialog.querySelector<HTMLElement>(".xe-redraw-ours")!;
    const c = canvas.getBoundingClientRect(), o = ours.getBoundingClientRect(), k = canvas.width / c.width;
    const d = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
    let n = 0, sx = 0, sy = 0;
    for (let y = 0; y < canvas.height; y++)
      for (let x = 0; x < canvas.width; x++) {
        const i = 4 * (y * canvas.width + x);
        if (d[i + 3]! < 230 || d[i]! > 60 || d[i + 1]! > 60 || d[i + 2]! > 60) continue;
        const px = c.left + (x + 0.5) / k, py = c.top + (y + 0.5) / k;
        if (px < o.left - 12 || px > o.right + 12 || py < o.top - 12 || py > o.bottom + 12) continue;
        n++;
        sx += px;
        sy += py;
      }
    const svg = [...ours.querySelectorAll<SVGSVGElement>(".gx-plot[data-main] > [data-size] svg")].find((s) => s.getBoundingClientRect().width > 0)!;
    const line = svg.querySelector<SVGPathElement>('[data-layer="groups"] path')!;
    // The line's box on the screen, less half its stroke, is the box of its points. A point's place in that box is its place on the screen.
    const box = line.getBoundingClientRect(), geo = line.getBBox(), scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width, pad = Math.max(0, (box.width - geo.width * scale) / 2);
    const p = line.getPointAtLength(end ? line.getTotalLength() : 0);
    return {
      ring: n ? { x: sx / n, y: sy / n } : null,
      mark: { x: box.left + pad + (p.x - geo.x) * scale, y: box.top + pad + (p.y - geo.y) * scale },
      // How far the drawing stands from the top of its own box: the gap the first build left out.
      gap: (svg.getBoundingClientRect().height - svg.viewBox.baseVal.height * scale) / 2,
    };
  }, end);

/** Picks the first set's first reading, then its last, and holds the ring on ours against the mark each time. */
async function ringsOnMarks(page: Page, width: number): Promise<number> {
  const s = sheet(page), readings = s.getByTestId("redraw-readings"), said = s.getByTestId("redraw-read");
  await readings.focus();
  await page.keyboard.press("Home");
  await expect(said).toHaveText(/^V1, Time \(h\) 0\.25, /);
  await page.waitForTimeout(250);
  const first = await ringAndMark(page, 0);
  for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
  await expect(said).toHaveText(/^V1, Time \(h\) 12, /);
  await page.waitForTimeout(250);
  const last = await ringAndMark(page, 1);
  for (const [name, got] of [["first", first], ["last", last]] as const) {
    expect(got.ring, `at ${width} wide the ring of V1's ${name} reading is drawn over ours`).not.toBeNull();
    const off = { x: got.ring!.x - got.mark.x, y: got.ring!.y - got.mark.y };
    expect(Math.abs(off.x), `at ${width} wide the ring of V1's ${name} reading is ${off.x.toFixed(1)} px beside its mark (the drawing stands ${got.gap.toFixed(1)} px inside its box)`).toBeLessThanOrEqual(1);
    expect(Math.abs(off.y), `at ${width} wide the ring of V1's ${name} reading is ${off.y.toFixed(1)} px above or below its mark (the drawing stands ${got.gap.toFixed(1)} px inside its box)`).toBeLessThanOrEqual(1);
  }
  return last.gap;
}
/** The first build was out by as much as the drawing stands inside its own box. A run in which it never does would prove nothing, so each test asks that it did. */
const proves = (gaps: number[]) => expect(Math.max(...gaps), `the drawing stood ${gaps.map((g) => g.toFixed(1)).join(", ")} px inside its box at the widths tried: at one of them it has to stand well inside, or the first build's fault would pass here too`).toBeGreaterThan(3);

test.describe("Is this your graph? What a second reader found", () => {
  test.describe.configure({ timeout: 300_000 });

  test("on a laptop a picked reading's ring stands on its own mark on ours, the sheet says what to do when one is wrong, and a caption that can't be the title is named", async ({ page }) => {
    await openPicture(page, "rmring", { image: (im) => ({ ...im, caption: text("Plasma ibuprofen after a 400 mg tablet") }) });
    await page.setViewportSize({ width: 1360, height: 900 });
    const s = await openRead(page);
    // A screen reader is told that the graph has been read, in a place that was there from the start.
    await expect(s.getByTestId("redraw-heard")).toHaveText(/^Read\. \d+ points to check\.$/);
    await expect(s.getByTestId("redraw-heard")).toHaveAttribute("role", "status");
    await expect(s.locator(".xe-redraw-ask .xe-redraw-say + [data-testid='redraw-wrong']")).toHaveText("If one is wrong, press “No, keep mine” and your picture stays. After a yes you can still go back to it.");
    // The caption has a number the graph doesn't show: ours has another title, and the sheet says so before the yes.
    const note = s.getByTestId("redraw-note");
    await expect(note).toHaveCount(1);
    await expect(note).toHaveText(/^We couldn’t use your caption as its title, so ours is called “[^”]+”\. A title can’t be long, or hold a number that isn’t on the graph\.$/);
    // It names the title as ours prints it, with its number in it and no placeholder for one.
    const named = /“([^”]+)”/.exec(await note.innerText())![1]!;
    expect(named).not.toMatch(/[{}]/);
    await expect(s.locator(".xe-redraw-ours")).toContainText(named);
    // It is said at the top, in sight before anything is scrolled.
    await expect(note).toBeInViewport({ ratio: 1 });
    await expect(s.getByText("Plasma ibuprofen after a 400 mg tablet")).toHaveCount(0);
    const gaps = [await ringsOnMarks(page, 1360)];
    await shot(page, "mend-ring-1360");
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(400);
      gaps.push(await ringsOnMarks(page, width));
    }
    proves(gaps);

    // A page with little room left: the sheet says how many words it would have with ours, before the yes.
    await s.getByRole("button", { name: "No, keep mine" }).click();
    await expect(s).toBeHidden();
    await page.evaluate(() => window.__exhbtEditor!.patchDoc((d) => ({ ...d, context: `${d.context} ${"and one more word here ".repeat(9)}`.trim() })));
    const again = await openRead(page);
    const long = again.getByTestId("redraw-note").nth(1);
    await expect(long).toHaveText(/^With this graph your page would have \d+ words, and 200 is the most\. You can say yes and trim before you publish\.$/);
    const told = Number(/\d+/.exec(await long.innerText())![0]);
    expect(told).toBeGreaterThan(200);
    await again.getByRole("button", { name: "Yes, that’s my graph" }).click();
    await expect(again).toBeHidden({ timeout: SAVE_MS });
    // The number it gave is the number the page then has.
    expect(wordCount(await docNow(page))).toBe(told);
  });

  test("on a phone the ring on ours stands on its mark too", async ({ page }) => {
    await openPicture(page, "rmphone");
    await page.setViewportSize({ width: 390, height: 844 });
    await openRead(page);
    const gaps = [await ringsOnMarks(page, 390)];
    await sheet(page).locator(".xe-redraw-ours").scrollIntoViewIfNeeded();
    await shot(page, "mend-ring-390");
    await page.setViewportSize({ width: 320, height: 568 });
    await page.waitForTimeout(400);
    gaps.push(await ringsOnMarks(page, 320));
    proves(gaps);
  });

  test("Escape, the close button and “No, keep mine” each stop a yes that is on its way, and nothing lands afterwards", async ({ page }) => {
    const { before } = await openPicture(page, "rmstop");
    // The server takes three seconds over every graph it is sent.
    let asked = 0;
    await page.route("**/api/exhbts/*/graph", async (r) => {
      asked++;
      await new Promise((done) => setTimeout(done, 3000));
      await r.continue().catch(() => undefined);
    });
    const kind = () => page.evaluate(() => window.__exhbtEditor!.get().sections.find((x) => x.id === "image-1")?.kind);

    // Escape.
    let s = await openRead(page);
    await s.getByRole("button", { name: "Yes, that’s my graph" }).click();
    await expect(s.locator(".xe-redraw-status")).toHaveText("Putting it on your page.");
    await shot(page, "mend-saving");
    // No is a no while it saves.
    await expect(s.getByRole("button", { name: "No, keep mine" })).toBeEnabled();
    await page.keyboard.press("Escape");
    await expect(s).toBeHidden();
    await page.waitForTimeout(5000);
    expect(await kind()).toBe("image");
    expect(await docNow(page)).toEqual(before);

    // "No, keep mine".
    s = await openRead(page);
    await s.getByRole("button", { name: "Yes, that’s my graph" }).click();
    await expect(s.locator(".xe-redraw-status")).toHaveText("Putting it on your page.");
    await s.getByRole("button", { name: "No, keep mine" }).click();
    await expect(s).toBeHidden();
    await page.waitForTimeout(5000);
    expect(await kind()).toBe("image");

    // The close button, and then another sheet: the answer shuts nothing and changes nothing.
    s = await openRead(page);
    await s.getByRole("button", { name: "Yes, that’s my graph" }).click();
    await expect(s.locator(".xe-redraw-status")).toHaveText("Putting it on your page.");
    await s.getByRole("button", { name: "Close", exact: true }).click();
    await expect(s).toBeHidden();
    await page.locator("[data-topbar] .xe-publish").click();
    const publish = page.locator('dialog[data-sheet="publish"]');
    await expect(publish).toBeVisible();
    await page.waitForTimeout(5000);
    await expect(publish).toBeVisible();
    expect(await kind()).toBe("image");
    expect(await docNow(page)).toEqual(before);
    expect(asked).toBe(3);
    await expect(press(page)).toHaveCount(1);
  });

  test("a figure that isn't ticked as theirs to share is ticked in the sheet before the yes, and a yes that fails gives the focus back", async ({ page }) => {
    const { id } = await openPicture(page, "rmtick", { image: (im) => ({ ...im, picked: { ...im.picked!, shareOk: false } }) });
    const calls: string[] = [];
    page.on("request", (r) => {
      if (r.method() !== "GET" && /\/api\/exhbts\/[^/]+\/graph$/.test(new URL(r.url()).pathname)) calls.push(r.method());
    });
    const s = await openRead(page);
    const yes = s.getByRole("button", { name: "Yes, that’s my graph" }), may = s.getByRole("checkbox", { name: "I may share this figure on my exhbt" });
    await expect(may).not.toBeChecked();
    await yes.click();
    await expect(s.locator(".xe-redraw-status")).toHaveText("Tick that you may share this figure first.");
    expect(calls).toEqual([]);
    await may.check();
    // The server fails once: the picture stays, the sheet says so, and the keyboard is back on yes.
    await page.route("**/api/exhbts/*/graph", (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" }));
    await yes.focus();
    await page.keyboard.press("Enter");
    await expect(s.locator(".xe-redraw-status")).toHaveText("We couldn’t put it on your page just now. Your picture is still there. Try again in a moment.");
    await expect(yes).toBeFocused();
    await page.unroute("**/api/exhbts/*/graph");
    await page.keyboard.press("Enter");
    await expect(s).toBeHidden({ timeout: SAVE_MS });
    await expect(back(page)).toBeFocused();
    const graph = (await docNow(page)).sections.find((x) => x.id === "image-1") as SectionOf<"graph">;
    expect(graph.kind).toBe("graph");
    // The kept picture is ticked, so the graph publishes, and the picture comes back ticked.
    expect(graph.mine?.picked?.shareOk).toBe(true);
    await waitSaved(page, id);
    await page.locator("[data-topbar] .xe-publish").click();
    const publish = page.locator('dialog[data-sheet="publish"]');
    await expect(publish).toBeVisible();
    await expect(publish.getByText(/may share/)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await back(page).click();
    const again = (await docNow(page)).sections.find((x) => x.id === "image-1") as SectionOf<"image">;
    expect(again.kind).toBe("image");
    expect(again.picked?.shareOk).toBe(true);
  });

  test("a picture that holds two graphs says so, once, and stays", async ({ page }) => {
    // One page with two graphs on it, (a) and (b), picked whole.
    const { before } = await openPicture(page, "rmtwo", { report: "../drawn/p27-two", image: (im) => ({ ...im, picked: { ...im.picked!, page: 1, box: undefined } }) });
    await press(page).click();
    const s = sheet(page);
    await expect(s.getByRole("heading", { name: "We can’t read this one" })).toBeVisible({ timeout: 60_000 });
    await expect(s.locator(".xe-redraw-say")).toHaveText("This picture holds more than one graph. We can redraw one at a time, so it stays as your own picture.");
    await expect(s.getByTestId("redraw-heard")).toHaveText("This picture holds more than one graph. We can redraw one at a time, so it stays as your own picture.");
    await expect(s.getByRole("button", { name: "Yes, that’s my graph" })).toHaveCount(0);
    await shot(page, "mend-two");
    await s.getByRole("button", { name: "Keep my picture" }).click();
    await expect(s).toBeHidden();
    expect(await docNow(page)).toEqual(before);
  });
});

/** For a person to look at: run with REDRAW_SHOTS set to a folder. Not a test of anything. */
test.describe("pictures of what was mended", () => {
  test.skip(!SHOTS, "set REDRAW_SHOTS to a folder to take them");
  test.describe.configure({ timeout: 300_000 });

  test("the sheet with its notes and the figure's tick, on a laptop and on a phone", async ({ page }) => {
    await openPicture(page, "rmshots", { image: (im) => ({ ...im, caption: text("Plasma ibuprofen after a 400 mg tablet"), picked: { ...im.picked!, shareOk: false } }) });
    await page.evaluate(() => window.__exhbtEditor!.patchDoc((d) => ({ ...d, context: `${d.context} ${"and one more word here ".repeat(9)}`.trim() })));
    for (const [name, width, height] of [["laptop", 1360, 900], ["phone", 390, 844], ["narrow", 320, 568]] as const) {
      await page.setViewportSize({ width, height });
      const s = await openRead(page);
      await page.waitForTimeout(600);
      await shot(page, `mend-notes-${name}`);
      await s.getByRole("button", { name: "Yes, that’s my graph" }).click();
      await expect(s.locator(".xe-redraw-status")).toHaveText("Tick that you may share this figure first.");
      await s.evaluate((d) => d.scrollTo(0, d.scrollHeight));
      await page.waitForTimeout(300);
      await shot(page, `mend-tick-${name}`);
      await s.evaluate((d) => d.scrollTo(0, Math.max(0, d.scrollHeight / 2 - 200)));
      await page.waitForTimeout(300);
      await shot(page, `mend-middle-${name}`);
      await s.getByRole("button", { name: "No, keep mine" }).click();
      await expect(s).toBeHidden();
    }
  });

  test("a picture of two graphs on a phone, and the publishing sheet over a graph whose picture was never ticked", async ({ page }) => {
    await openPicture(page, "rmshot2", { report: "../drawn/p27-two", image: (im) => ({ ...im, picked: { ...im.picked!, page: 1, box: undefined } }) });
    await page.setViewportSize({ width: 390, height: 844 });
    await press(page).click();
    await expect(sheet(page).getByRole("heading", { name: "We can’t read this one" })).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(500);
    await shot(page, "mend-two-phone");
  });
});
