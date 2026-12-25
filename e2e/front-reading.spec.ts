import type { Page } from "@playwright/test";
import { JOB_LINKS_LIVE } from "../lib/entitlements";
import { demoExhbts } from "../lib/exhbt";
import { EXAMPLES, foundTitle } from "../lib/front/example-graphs";
import { expect, test } from "./editor-test";
import { buildAhead, warm } from "./helpers";

/*
 * What is an exhbt? and How to read an exhbt, the new ones (decision 0051): their words, the line from the file to the step,
 * the notes, and where every link goes. Axe and the frame are e2e/front-pass.spec.ts's. The graphs go by EXHBT_GRAPHS, so
 * these run with it on and with it off. With EXHBT_STORY on too the project is told as its story: e2e/front-story.spec.ts.
 */

const WHAT = "/what-is-an-exhbt", HOW = "/how-to-read-an-exhbt";
const WIDTHS = [[1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 640]] as const;
const on = (page: Page) => page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
/** The words a visitor reads down the page, without the pictures' own. */
const words = (page: Page) =>
  page.locator("main").evaluate((m) => {
    const copy = m.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("[aria-hidden], svg, style, script").forEach((e) => e.remove());
    return copy.textContent!.replace(/([a-z.])([A-Z])/g, "$1 $2").split(/\s+/).filter((w) => /\w/.test(w)).length;
  });

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, [WHAT, HOW, "/dev/home", "/demo"]);
  await request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await warm(request, [WHAT, HOW, "/demo"]);
});
test.beforeEach(({ page }) => on(page));

test("What is an exhbt?: all four projects, the file, the promises, the question and two rows", async ({ page }) => {
  await page.goto(WHAT);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("An exhbt is your work, at your own address.");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([...EXAMPLES.map(foundTitle), "Drafted from your file."]);
  await expect(page.locator("mark")).toHaveText("26% more");
  // The one line about what is made up is under each picture of the example.
  await expect(page.getByText("Example. Only the name and degree are real.", { exact: true })).toHaveCount(2);
  await expect(page.locator(".front-vows li")).toHaveText([
    "The AI is told to use only your file, and we flag any number not in it.",
    "Change anything, then confirm it’s accurate and yours.",
    "Nobody else sees it until you publish.",
    "We don’t grade your work, or check yet that it’s original.",
  ]);
  const answer = page.getByText(/^They’re stored in your account/);
  await expect(answer).toBeHidden();
  await page.getByText("What happens to my files?", { exact: true }).click();
  await expect(answer).toBeVisible();
  await expect(answer).toContainText("goes only if you say so.");
  const rows = page.locator(".front-rows a");
  await expect(rows).toHaveText(["Open the example", "What an employer can check"]);
  expect(await rows.evaluateAll((a) => a.map((l) => l.getAttribute("href")))).toEqual(["/demo", HOW]);
  expect(await words(page)).toBeLessThanOrEqual(292);
});

test("the file is a picture: nobody is read it, and a search page leaves it out", async ({ page }) => {
  await page.goto(WHAT);
  const file = page.locator(".front-report");
  await expect(file).toHaveCount(2);
  for (const f of await file.all()) {
    await expect(f).toHaveAttribute("aria-hidden", "true");
    await expect(f).toHaveAttribute("data-nosnippet", "");
  }
  // The caption is about the day-by-day graph, so it is there with that graph alone.
  await expect(page.locator(".front-report-figure")).toHaveCount(process.env.EXHBT_GRAPHS === "on" ? 1 : 0);
  await expect(page.getByText(/^Figure 1/)).toHaveCount(process.env.EXHBT_GRAPHS === "on" ? 1 : 0);
});

for (const [width, height] of [[1440, 900], [1024, 768]] as const) {
  test(`at ${width}, one line runs from the sentence to the step it became`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(WHAT);
    await page.evaluate(() => document.fonts.ready);
    const at = await page.evaluate(() => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect().toJSON() as DOMRect;
      return { said: box(".front-report-page .front-report-said"), step: box(".front-pair .front-steps li:nth-child(3)"), low: box(".front-thread i:first-child"), high: box(".front-thread i:last-child"), file: box(".front-report-page") };
    });
    // It leaves the sentence at its middle, and comes in level with the step's mark.
    expect(Math.abs(at.low.bottom - 1.5 - (at.said.top + at.said.height / 2))).toBeLessThan(2);
    expect(at.low.left - at.said.right).toBeLessThan(6);
    expect(Math.abs(at.high.top + 1.5 - (at.step.top + 14))).toBeLessThan(2);
    expect(Math.abs(at.high.right - at.step.left)).toBeLessThan(6);
    // Its two halves meet between the file and the project.
    expect(Math.abs(at.low.right - at.high.left - 3)).toBeLessThan(1);
    expect(at.high.bottom).toBeGreaterThanOrEqual(at.low.top);
    expect(at.high.left).toBeGreaterThan(at.file.right);
    await expect(page.locator(".front-pair .front-steps li").nth(2)).toHaveText(/34-hour thermal lag$/);
  });
}

test("on a phone the file is its one paragraph, over the project", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(WHAT);
  await expect(page.locator(".front-report-page")).toBeHidden();
  const scrap = page.locator(".front-report-scrap");
  await expect(scrap).toBeVisible();
  await expect(scrap).toContainText("The best fit was 34 hours.");
  await expect(page.locator(".front-thread")).toBeHidden();
});

test("How to read an exhbt: the project with its notes, the ticks and what we don't check", async ({ page }) => {
  await page.goto(HOW);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Read a project in a minute.");
  await expect(page.getByText("Free, with no account.", { exact: true })).toBeVisible();
  const { doc, checkedOn } = demoExhbts.find((e) => e.slug === "power-demand")!;
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([doc.title, foundTitle("power-demand"), "What the ticks mean", "What we don’t check"]);
  await expect(page.locator(".front-note")).toHaveText(["The question it set out to answer.", "What they did, in order.", "The main result, with every value printed."]);
  await expect(page.locator(".front-ticks dt")).toHaveText([`Alex confirmed every number, ${checkedOn}`, "Source attached"]);
  await expect(page.locator(".front-ticks dd")).toHaveText([
    "Alex ticked “This is my work, and the numbers are true”.",
    "There’s a file or a link to open. We don’t check what’s in it.",
  ]);
  // Every tick on a student's page is named here, in the new looks' words and in the earlier ones'.
  await expect(page.locator("#checks")).toContainText("Some pages say “Confirmed by” and “Checked by exhbt” instead.");
  await expect(page.locator(".front-vows li")).toHaveText([
    "We don’t grade the work, and nobody outside confirms the results.",
    "We don’t check who the author is. The name is the one the author gave us.",
    "Our AI may have drafted the words from the author’s files. The author confirms them.",
    ...(JOB_LINKS_LIVE ? ["On a page made for your job, our AI usually matches the projects to your advert. The author can remove a match but can’t reword it."] : []),
  ]);
  await expect(page.locator(".front-rows a")).toHaveAttribute("href", "/demo");
  expect(await words(page)).toBeLessThanOrEqual(346);
});

test("every “Checked by exhbt” lands on the ticks, clear of the header", async ({ page }) => {
  await page.goto("/demo/power-demand");
  await page.locator('a[href$="/how-to-read-an-exhbt#checks"]').first().click();
  await expect(page).toHaveURL(/\/how-to-read-an-exhbt#checks$/);
  const heading = page.getByRole("heading", { name: "What the ticks mean" });
  await expect(heading).toBeInViewport();
  const [bar, h] = [await page.locator(".front-bar").boundingBox(), await heading.boundingBox()];
  expect(h!.y).toBeGreaterThan(bar!.y + bar!.height);
});

test("the notes stand beside their parts on a laptop, and after them on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto(HOW);
  await page.evaluate(() => document.fonts.ready);
  const boxes = () =>
    page.evaluate(() => {
      const box = (e: Element) => e.getBoundingClientRect().toJSON() as DOMRect;
      const parts = [".front-story-question", ".front-steps", ".front-land"].map((s) => box(document.querySelector(s)!));
      return { parts, notes: [...document.querySelectorAll(".front-note")].map(box), sheet: box(document.querySelector(".front-read")!) };
    });
  const wide = await boxes();
  wide.notes.forEach((n, i) => {
    expect(n.left, `note ${i}`).toBeGreaterThan(wide.parts[i]!.right);
    expect(n.right, `note ${i}`).toBeLessThan(wide.sheet.right);
    // Level with its part: neither above its top nor past the next one's.
    expect(n.bottom, `note ${i}`).toBeGreaterThan(wide.parts[i]!.top);
    expect(n.bottom, `note ${i}`).toBeLessThan(wide.parts[i]!.bottom + 30);
    if (i) expect(n.top, `note ${i}`).toBeGreaterThan(wide.notes[i - 1]!.bottom);
  });
  await page.setViewportSize({ width: 390, height: 844 });
  const phone = await boxes();
  phone.notes.forEach((n, i) => expect(n.top, `note ${i}`).toBeGreaterThanOrEqual(phone.parts[i]!.bottom - 1));
  expect(phone.notes[1]!.bottom).toBeLessThan(phone.parts[2]!.top + 1);
});

test("nothing goes sideways at five widths, nor with a reader's own text twice the size", async ({ page }) => {
  test.setTimeout(180_000);
  for (const path of [WHAT, HOW]) {
    for (const [width, height] of WIDTHS) {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      expect(await sideways(page), `${path} ${width}`).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    await page.addStyleTag({ content: "html{font-size:200%}" });
    expect(await sideways(page), `${path} at 200%`).toBeLessThanOrEqual(0);
  }
});

test("with scripts off both pages say it all, and the question opens", async ({ browser, page, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL, storageState: await page.context().storageState(), viewport: { width: 1440, height: 900 } });
  try {
    const still = await context.newPage();
    await still.goto(WHAT);
    await expect(still.locator(".front-tiles > section")).toHaveCount(4);
    // The line from the file to the step is a laptop's: on a phone the two stand one under the other.
    await expect(still.locator(".front-thread i").first()).toBeVisible();
    await still.getByText("What happens to my files?", { exact: true }).click();
    await expect(still.getByText(/^They’re stored in your account/)).toBeVisible();
    await still.goto(HOW);
    await expect(still.locator(".front-note").last()).toBeVisible();
  } finally {
    await context.close();
  }
});
