import { expect, test } from "@playwright/test";
import AxeBuilder from "./axe";

// The title of a page comes a moment after the page. axe has to wait for it, and still say so when a page has none.
test("axe waits for a title that comes late, and finds nothing wrong with it", async ({ page }) => {
  await page.setContent('<html lang="en-GB"><main><h1>Late</h1></main><script>setTimeout(() => (document.title = "Late"), 1500)</script></html>');
  expect(await page.title()).toBe("");
  const { violations } = await new AxeBuilder({ page }).withRules(["document-title"]).analyze();
  expect(violations).toEqual([]);
});
