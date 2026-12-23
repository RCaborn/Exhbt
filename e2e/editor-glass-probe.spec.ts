import { FULL } from "./fixtures/portfolio-pages";
import { openTiming } from "./page-editor";
import { fresh, openEditor, test } from "./portfolio-editor";
import { tryWays, watch } from "./zz-watch";

/* A probe for GitHub's WebKit, never to be merged: who scrolls the page when a menu of a stuck bar closes. */
test("the project editor's menu", async ({ page }) => {
  test.setTimeout(240_000);
  await watch(page);
  await page.setViewportSize({ width: 1280, height: 600 });
  await openTiming(page, "gallery", { full: true });
  const bar = page.locator("[data-topbar]");
  await tryWays(page, "project editor", () => bar.getByRole("button", { name: "Menu" }).click(), () => page.keyboard.press("Escape"));
});

test("the portfolio editor's job links", async ({ page }) => {
  test.setTimeout(240_000);
  await watch(page);
  await page.setViewportSize({ width: 1440, height: 600 });
  await openEditor(page, fresh(FULL, "prbar"));
  await tryWays(page, "portfolio editor", () => page.locator("[data-bar]").getByRole("button", { name: "Job links" }).click(), () => page.keyboard.press("Escape"));
});

test("the public pages' row, by keyboard", async ({ page }) => {
  test.setTimeout(240_000);
  await watch(page);
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.goto("/pricing");
  await page.waitForTimeout(1500);
  // Shift+Tab from the first thing in the page into the bar: the bar is always in view, so the page should stay.
  await tryWays(page, "pricing, a link of the bar", async () => page.locator(".site-nav a").nth(2).evaluate((el: HTMLElement) => el.focus()), async () => page.keyboard.press("Tab"));
});
