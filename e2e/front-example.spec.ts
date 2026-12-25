import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { NEW_THEMES } from "../lib/every-theme";
import { demoExhbts } from "../lib/exhbt";
import { EXAMPLES, foundTitle } from "../lib/front/example-graphs";
import { PORTFOLIO_THEMES } from "../lib/portfolio-themes";
import { expect, test } from "./editor-test";
import { buildAhead, warm } from "./helpers";

/*
 * The new example at /demo (decision 0051): the black bar, Alex's page, the row of looks and the four projects. The themes
 * go by a cookie here. The graphs go by EXHBT_GRAPHS, so these run with it on and with it off.
 */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const WIDTHS = [[1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 640]] as const;
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const looks = (page: Page) => page.getByRole("navigation", { name: "Look", exact: true });
const alex = (page: Page) => page.locator("[data-portfolio-home]");
/** The earlier looks as the row has them: one of each, in its first colour. */
const EARLIER = PORTFOLIO_THEMES.filter((t, i, all) => all.findIndex((o) => o.look === t.look) === i);
async function open(page: Page, themes: "on" | "off", path = "/demo") {
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await page.request.get(`/dev/themes?set=${themes}`, { maxRedirects: 0 });
  await page.goto(path);
}

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/demo", "/demo/small-planets", "/dev/home", "/dev/themes"]);
  await request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await request.get("/dev/themes?set=on", { maxRedirects: 0 });
  await warm(request, ["/demo", ...NEW_THEMES.map((t) => `/demo?look=${t.id}`)]);
});

for (const themes of ["on", "off"] as const) {
  test(`themes ${themes}: what is real, Alex's page, and four projects that open`, async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, themes);
    await expect(page).toHaveTitle(/Exhbt/);
    const about = page.getByRole("complementary", { name: "About this example" });
    await expect(about.getByRole("paragraph")).toHaveText("Example exhbt. Alex McNeil and the physics degree are real. Everything else is made up to show what an employer sees. The address is only an example.");
    // White on ink, whatever a paragraph's own colour is.
    await expect(about.getByRole("paragraph")).toHaveCSS("color", "rgb(255, 255, 255)");
    await expect(about.getByRole("link", { name: "Get your own" })).toHaveAttribute("href", /\/(build|portfolio|exhbts\/new)$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Alex McNeil");
    const titles = alex(page).getByRole("heading", { level: 3 });
    expect((await titles.allTextContents()).sort()).toEqual(EXAMPLES.map(foundTitle).sort());
    for (const { slug, doc } of demoExhbts.filter((e) => EXAMPLES.some((k) => k === e.slug))) {
      await expect(alex(page).locator(`a[href="/demo/${slug}"]`), slug).toHaveCount(1);
      await expect(alex(page).getByText(doc.context, { exact: true }), slug).toBeVisible();
    }
    // One foot on the page, the site's.
    await expect(page.getByRole("contentinfo")).toHaveCount(1);
    await expect(page.getByText("On a live page, this is where an employer writes to Alex.")).toHaveCount(themes === "on" ? 1 : 0);
    for (const { slug, doc } of demoExhbts.filter((e) => EXAMPLES.some((k) => k === e.slug))) {
      await page.goto("/demo");
      await alex(page).locator(`a[href="/demo/${slug}"]`).click();
      await expect(page).toHaveURL(new RegExp(`/demo/${slug}$`));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(doc.title);
      // Its page is e2e/front-example-project.spec.ts's.
      await expect(page.locator(".front-example-page")).toHaveAttribute("data-theme", themes === "on" ? NEW_THEMES[0]!.id : EARLIER[0]!.id);
    }
  });
}

test("each new look dresses the page where it is, and its address opens in it", async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, "on");
  const row = looks(page);
  await expect(row.getByRole("link")).toHaveCount(8);
  await expect(alex(page)).toHaveAttribute("data-theme", NEW_THEMES[0]!.id);
  await expect(row.getByRole("status")).toHaveText("Exhbt Free");
  await page.evaluate(() => {
    Object.assign(window, { stayed: true });
    scrollTo(0, 300);
  });
  for (const t of [...NEW_THEMES.slice(1), NEW_THEMES[0]!]) {
    const link = row.getByRole("link", { name: new RegExp(`^${t.name}, `) });
    await link.click();
    await expect(alex(page), t.id).toHaveAttribute("data-theme", t.id);
    await expect(link).toHaveAttribute("aria-current", "true");
    await expect(row.locator("[aria-current]")).toHaveCount(1);
    await expect(row.getByRole("status")).toContainText(t.name);
    expect(new URL(page.url()).search).toBe(t === NEW_THEMES[0] ? "" : `?look=${t.id}`);
    expect(await page.evaluate(() => [scrollY, (window as { stayed?: boolean }).stayed])).toEqual([300, true]);
  }
  await page.goto("/demo?look=gallery");
  await expect(alex(page)).toHaveAttribute("data-theme", "gallery");
  // The search page's address for all of them is the one.
  expect(new URL((await page.locator('link[rel="canonical"]').getAttribute("href"))!).pathname).toBe("/demo");
  expect(new URL((await page.locator('link[rel="canonical"]').getAttribute("href"))!).search).toBe("");
});

test("today's eight looks, while the new themes are off: a graph is on the page in every one", async ({ page }) => {
  test.setTimeout(180_000);
  expect(EARLIER).toHaveLength(8);
  for (const t of EARLIER) {
    await open(page, "off", `/demo?look=${t.id}`);
    await expect(alex(page), t.id).toHaveAttribute("data-theme", t.id);
    const listed = t.treatment.work !== "cards";
    await expect(alex(page).locator("[data-key-figure]"), t.id).toHaveCount(listed ? 1 : 4);
    // Where a tick is on the page, so is the line that says it is made up.
    await expect(page.locator("[data-checks-note]"), t.id).toHaveCount(listed ? 1 : 0);
    if (!listed) await expect(alex(page).getByText(/checked/i), t.id).toHaveCount(0);
    expect(await sideways(page), t.id).toBeLessThanOrEqual(0);
  }
});

test("a look nobody is offered is the first one", async ({ page }) => {
  for (const look of ["nothing", "night", "", "__proto__", "exhbt&look=gallery"]) {
    await open(page, "on", `/demo?look=${look}`);
    await expect(alex(page), look).toHaveAttribute("data-theme", NEW_THEMES[0]!.id);
  }
  // A new theme's address, once they are off.
  await open(page, "off", "/demo?look=gallery");
  await expect(alex(page)).toHaveAttribute("data-theme", EARLIER[0]!.id);
});

test("by keys alone: Tab reaches the row before Alex's page, and Enter chooses", async ({ page }) => {
  await open(page, "on");
  await page.getByRole("link", { name: "Get your own" }).focus();
  await page.keyboard.press("Tab");
  await expect(looks(page).getByRole("link").first()).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const third = looks(page).getByRole("link").nth(2);
  await expect(third).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(alex(page)).toHaveAttribute("data-theme", NEW_THEMES[2]!.id);
  // It keeps its place in the row, so the next Tab is the next look.
  await expect(third).toBeFocused();
});

test("with scripts off every look is a link that opens", async ({ browser, page, baseURL }) => {
  await open(page, "on");
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL, storageState: await page.context().storageState() });
  try {
    const still = await context.newPage();
    await still.goto("/demo");
    await looks(still).getByRole("link", { name: /^Night, / }).click();
    await expect(still).toHaveURL(/\?look=/);
    await expect(alex(still)).toHaveAttribute("data-theme", NEW_THEMES.find((t) => t.name === "Night")!.id);
  } finally {
    await context.close();
  }
});

for (const [width, height] of [[1440, 900], [390, 844]] as const) {
  test(`at ${width}, axe finds nothing in any look, nothing goes sideways, and the row covers nothing at the foot`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const t of NEW_THEMES) {
      await open(page, "on", t === NEW_THEMES[0] ? "/demo" : `/demo?look=${t.id}`);
      await expect(page).toHaveTitle(/Exhbt/);
      await page.evaluate(() => document.fonts.ready);
      expect(await sideways(page), t.id).toBeLessThanOrEqual(0);
      const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`), t.id).toEqual([]);
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      const [row, last] = [await looks(page).boundingBox(), await page.locator(".front-example-end").boundingBox()];
      expect(row!.y, t.id).toBeGreaterThanOrEqual(last!.y + last!.height - 40);
    }
  });
}

test("the row stays in view down the page, is a finger wide, and isn't printed", async ({ page }) => {
  for (const [width, height] of WIDTHS) {
    await page.setViewportSize({ width, height });
    await open(page, "on");
    await page.evaluate(() => document.fonts.ready);
    expect(await sideways(page), String(width)).toBeLessThanOrEqual(0);
    for (const y of [0, 500]) {
      await page.evaluate((to) => scrollTo(0, to), y);
      await expect(looks(page), `${width} at ${y}`).toBeInViewport({ ratio: 1 });
    }
    for (const box of await looks(page).getByRole("link").evaluateAll((l) => l.map((a) => a.getBoundingClientRect().toJSON() as DOMRect))) {
      expect(Math.min(box.width, box.height), String(width)).toBeGreaterThanOrEqual(44);
      expect(box.left, String(width)).toBeGreaterThanOrEqual(0);
      expect(box.right, String(width)).toBeLessThanOrEqual(width);
    }
  }
  await page.emulateMedia({ media: "print" });
  await expect(looks(page)).toBeHidden();
  await expect(page.getByText(/^Example exhbt\. Alex McNeil/)).toBeVisible();
});
