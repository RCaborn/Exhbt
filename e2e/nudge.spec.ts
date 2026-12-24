import { expect, test } from "@playwright/test";

/**
 * A page that is ready without React being told is still shown (components/site/Nudge.tsx). /dev/nudge asks for a new page
 * as a link does, and never says when it is here: the state the React inside Next 15 leaves a page in now and then.
 * Before the nudge that was 3 presses of "Your exhbt" in 84 in Safari's engine, and 33 in 120 in Chrome's when the answer
 * came piece by piece, as it does on a slow line.
 */
const words = "[data-words]";

test.beforeEach(async ({ page }) => {
  await page.goto("/dev/nudge");
  await page.waitForLoadState("networkidle");
  await expect(page.locator(words)).toHaveText("The old page");
});

test("a press shows its page with no second press", { tag: "@safari" }, async ({ page }) => {
  await page.getByRole("button", { name: "At once" }).click();
  await expect(page.locator(words)).toHaveText("The new page", { timeout: 1500 });
});

test("so does one whose page comes with a late answer from the server", { tag: "@safari" }, async ({ page }) => {
  // Held longer than the last look after the press, so only the answer itself can bring it.
  await page.route("**/api/health?only=editor", async (route) => {
    await new Promise((ok) => setTimeout(ok, 5000));
    await route.continue();
  });
  await page.getByRole("button", { name: "With an answer" }).click();
  await expect(page.locator(words)).toHaveText("The new page", { timeout: 9000 });
});

test("and in an older browser, which only takes a list of what to listen for", { tag: "@safari" }, async ({ page }) => {
  await page.addInitScript(() => {
    const listen = PerformanceObserver.prototype.observe;
    PerformanceObserver.prototype.observe = function (what) {
      if (!what?.entryTypes) throw new TypeError("no entryTypes, as Safari 12 says");
      listen.call(this, what);
    };
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.route("**/api/health?only=editor", async (route) => {
    await new Promise((ok) => setTimeout(ok, 5000));
    await route.continue();
  });
  await page.getByRole("button", { name: "With an answer" }).click();
  await expect(page.locator(words)).toHaveText("The new page", { timeout: 9000 });
});

test("with nobody to nudge it the page stays away until the next press, so the tests above prove something", { tag: "@safari" }, async ({ page }) => {
  await page.getByRole("button", { name: "After the last look" }).click();
  await page.waitForTimeout(6000);
  await expect(page.locator(words)).toHaveText("The old page");
  await page.getByRole("heading").click();
  await expect(page.locator(words)).toHaveText("The new page", { timeout: 1500 });
});
