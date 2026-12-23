import { FULL } from "./fixtures/portfolio-pages";
import { openTiming } from "./page-editor";
import { expect, fresh, openEditor, test } from "./portfolio-editor";
import { tryWays, watch } from "./zz-watch";

/* The same on an iPhone: the public pages' Menu, and both editors' bars. */
for (const path of ["/", "/pricing"])
  test(`the menu on ${path}`, async ({ page }) => {
    test.setTimeout(240_000);
    await watch(page);
    await page.goto(path);
    await page.waitForTimeout(1500);
    const drawer = page.getByRole("dialog");
    await tryWays(
      page,
      `iPhone ${path}`,
      async () => {
        await page.getByRole("button", { name: "Menu", exact: true }).tap();
        await expect(drawer).toBeVisible();
      },
      async () => {
        await page.keyboard.press("Escape");
        await expect(drawer).toBeHidden();
      },
    );
  });

test("the project editor's menu on a phone", async ({ page }) => {
  test.setTimeout(240_000);
  await watch(page);
  await openTiming(page, "gallery", { full: true });
  await tryWays(page, "iPhone project editor", () => page.locator("[data-topbar]").getByRole("button", { name: "Menu" }).tap(), () => page.keyboard.press("Escape"));
});

test("the portfolio editor's More on a phone", async ({ page }) => {
  test.setTimeout(240_000);
  await watch(page);
  await openEditor(page, fresh(FULL, "prmore"));
  await tryWays(page, "iPhone portfolio editor", () => page.locator("[data-bar]").getByRole("button", { name: "More", exact: true }).tap(), () => page.keyboard.press("Escape"));
});
