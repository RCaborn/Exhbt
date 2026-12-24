import { expect, test } from "@playwright/test";

/**
 * A page that is ready without React being told is still shown (components/site/Nudge.tsx). /dev/nudge asks for a new page
 * as a link does, and never says when it is here: the state the React inside Next 15 leaves a page in now and then.
 * How often that was, on the real page before the nudge: 11 presses of "Your exhbt" in 204, in Safari's engine.
 */
const words = "[data-words]";

test.beforeEach(async ({ page }) => {
  await page.goto("/dev/nudge");
  await page.waitForLoadState("networkidle");
  await expect(page.locator(words)).toHaveText("The old page");
});

test("a press shows its page with no second press", async ({ page }) => {
  await page.getByRole("button", { name: "At once" }).click();
  await expect(page.locator(words)).toHaveText("The new page", { timeout: 1500 });
});

test("so does one whose page comes with a late answer from the server", async ({ page }) => {
  // Held longer than the last look after the press, so only the answer itself can bring it.
  await page.route("**/api/health?only=editor", async (route) => {
    await new Promise((ok) => setTimeout(ok, 5000));
    await route.continue();
  });
  await page.getByRole("button", { name: "With an answer" }).click();
  await expect(page.locator(words)).toHaveText("The new page", { timeout: 9000 });
});
