import AxeBuilder from "@axe-core/playwright";
import { devices, expect, test } from "@playwright/test";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const PIXEL_7 = (({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }) => ({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }))(devices["Pixel 7"]);

const noSideScroll = (page: import("@playwright/test").Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/**
 * Whether a button's words are cut off, measured as e2e/ways-in.spec.ts measures them. An Astryx button keeps to one
 * line, and its label, which clips, ends what does not fit with "…", so a button can end before Log in with its words
 * cut. Only the parts that clip are measured (`measured` says there was one).
 */
const wordsOf = (l: import("@playwright/test").Locator) =>
  l.evaluate((el) => {
    const clipping = [el, ...Array.from(el.querySelectorAll("*"))].filter(
      (n): n is HTMLElement => n instanceof HTMLElement && n.getClientRects().length > 0 && getComputedStyle(n).overflowX !== "visible",
    );
    return { measured: clipping.length > 0, cutOff: clipping.some((n) => n.scrollWidth > n.clientWidth + 1) };
  });

test.describe("Landing: header and footer", () => {
  test("the header's button in the nav says what live's hero says, and there is no second one", async ({ page }) => {
    await page.goto("/");
    const header = page.getByRole("banner");
    // Decision 0033 (job 6a): one action on Home, and the header repeats it, as live gives it (the portfolio switch at
    // page; components/site/SiteHeader.tsx). The roadmap is a beat of the page.
    await expect(header.getByRole("link", { name: "Build your roadmap" })).toHaveCount(0);
    await expect(header.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Start your portfolio" })).toHaveAttribute("href", "/portfolio");
    await expect(header.getByRole("link", { name: "Build your exhbt" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "Log in" })).toBeVisible();
    await expect(header.getByRole("link", { name: "What is an exhbt?" })).toBeVisible();
    await expect(header.getByRole("link", { name: /For employers/ })).toHaveCount(0);
    await expect(header.getByRole("link", { name: /For universities/ })).toHaveCount(0);
  });

  test("at 1024px, the narrowest width with the whole header, the button fits beside Log in with none of its words cut, and no sideways scroll", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/");
    const header = page.getByRole("banner");
    const button = header.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Start your portfolio" });
    const logIn = header.getByRole("link", { name: "Log in" });
    await expect(button).toBeVisible();
    await expect(logIn).toBeVisible();
    const b = (await button.boundingBox())!;
    const l = (await logIn.boundingBox())!;
    expect(b.x + b.width, "the button ends before Log in starts").toBeLessThanOrEqual(l.x);
    expect(l.x + l.width).toBeLessThanOrEqual(1024);
    expect(await wordsOf(button), "the button's label is whole, not ended with …").toEqual({ measured: true, cutOff: false });
    expect(await noSideScroll(page)).toBe(true);
  });

  test("the page you're on is marked in the nav", async ({ page }) => {
    await page.goto("/what-is-an-exhbt");
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "What is an exhbt?" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Pricing" })).not.toHaveAttribute("aria-current", "page");
  });

  test("the footer has universities and the employer guide, and no quick start", async ({ page }) => {
    await page.goto("/pricing");
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "For universities" })).toHaveAttribute("href", "/universities");
    await expect(footer.getByRole("link", { name: "How to read an exhbt" })).toHaveAttribute("href", "/how-to-read-an-exhbt");
    await expect(footer.getByRole("link", { name: /For employers|Quick start/ })).toHaveCount(0);
  });
});

test.describe("Landing: pages", () => {
  test("what is an exhbt renders, with its example and its address", async ({ page }) => {
    await page.goto("/what-is-an-exhbt");
    await expect(page.getByRole("heading", { level: 1, name: "What is an exhbt?" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "How you make one" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Your address" })).toBeVisible();
    await expect(page.getByRole("article").first()).toBeVisible();
    await expect(page.getByRole("list", { name: "Methodology" }).first()).toBeVisible();
  });

  test("what is an exhbt passes axe", async ({ page }) => {
    await page.goto("/what-is-an-exhbt");
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });

  test("home passes axe, and says what's coming soon", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("website of your own");
    await expect(page.getByText("Coming soon", { exact: true }).first()).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });

  test("the sitemap lists the marketing pages", async ({ request }) => {
    const body = await (await request.get("/sitemap.xml")).text();
    for (const path of ["/what-is-an-exhbt", "/pricing", "/universities", "/how-to-read-an-exhbt"]) expect(body).toContain(path);
  });
});

test.describe("Landing: phone", () => {
  test.use(PIXEL_7);

  test("no sideways scroll on home or what is an exhbt", async ({ page }) => {
    for (const path of ["/", "/what-is-an-exhbt", "/pricing"]) {
      await page.goto(path);
      expect(await noSideScroll(page), path).toBe(true);
    }
  });

  test("the menu has the header's button, and not the roadmap button", async ({ page }) => {
    await page.goto("/");
    const header = page.getByRole("banner");
    // The Menu button works once the page has hydrated (it has never opened without scripts); wait for that.
    await expect(header.locator("[data-menu][data-menu-ready=true]")).toBeAttached();
    await header.getByRole("button", { name: "Menu" }).click();
    const menu = header.getByRole("navigation", { name: "Main menu" });
    await expect(menu.getByRole("link", { name: "What is an exhbt?" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Build your roadmap" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "Start your portfolio" })).toBeVisible();
    await expect(menu.getByRole("link", { name: /For employers|For universities/ })).toHaveCount(0);
    expect(await noSideScroll(page)).toBe(true);
  });
});
