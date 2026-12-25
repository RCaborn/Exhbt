import AxeBuilder from "@axe-core/playwright";
import { devices, expect, test } from "@playwright/test";
import { asItWas } from "./as-it-was";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const PIXEL_7 = (({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }) => ({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }))(devices["Pixel 7"]);

const noSideScroll = (page: import("@playwright/test").Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test.describe("Landing: header and footer", () => {
  test("the header is the two pages and Log in, with no build button", async ({ page }) => {
    await page.goto("/");
    const header = page.getByRole("banner");
    // Decision 0037: the header is wayfinding. Home's hero owns the action.
    const nav = header.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link", { name: "What is an exhbt?" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Pricing" })).toBeVisible();
    await expect(nav.getByRole("link")).toHaveCount(2);
    await expect(header.getByRole("link", { name: "Build your exhbt" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "Build your roadmap" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "Log in" })).toBeVisible();
    await expect(header.getByRole("link", { name: /For employers/ })).toHaveCount(0);
    await expect(header.getByRole("link", { name: /For universities/ })).toHaveCount(0);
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
  test("what is an exhbt is the anatomy, without the address or a start button", async ({ page }) => {
    await asItWas(page);
    await page.goto("/what-is-an-exhbt");
    await expect(page.getByRole("heading", { level: 1, name: "What is an exhbt?" })).toBeVisible();
    // At 1440 the opening line is the larger one, as on Home (globals.css, .display-hero).
    await expect(page.getByRole("heading", { level: 1, name: "What is an exhbt?" })).toHaveCSS("font-size", "96px");
    await expect(page.getByRole("heading", { name: "The same parts, every time" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "How it proves a skill" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "How you add a project" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Your address" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Start with the free roadmap." })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Build your roadmap" })).toHaveAttribute("href", "/roadmap/new");
    await expect(page.getByRole("link", { name: "Add a project" })).toHaveCount(0);
    await expect(page.locator("[data-portfolio-home]")).toHaveCount(0);
    await expect(page.getByRole("article").first()).toBeVisible();
    await expect(page.getByRole("list", { name: "Methodology" }).first()).toBeVisible();
  });

  test("what is an exhbt passes axe", async ({ page }) => {
    await page.goto("/what-is-an-exhbt");
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });

  test("home passes axe, and says what's coming soon", async ({ page }) => {
    await asItWas(page);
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

  test("the menu has the two pages, and no build button", async ({ page }) => {
    await asItWas(page);
    await page.goto("/");
    const header = page.getByRole("banner");
    // The Menu button works once the page has hydrated (it has never opened without scripts); wait for that.
    await expect(header.locator("[data-menu][data-menu-ready=true]")).toBeAttached();
    await header.getByRole("button", { name: "Menu" }).click();
    const menu = header.getByRole("navigation", { name: "Main menu" });
    await expect(menu.getByRole("link", { name: "What is an exhbt?" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Pricing" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Build your roadmap" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "Build your exhbt" })).toHaveCount(0);
    await expect(menu.getByRole("link", { name: /For employers|For universities/ })).toHaveCount(0);
    expect(await noSideScroll(page)).toBe(true);
  });
});
