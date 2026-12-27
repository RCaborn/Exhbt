import type { Page } from "@playwright/test";

/**
 * A slow phone line: the page is drawn and its script comes only when the answer is called. Until then somebody can type, press
 * and open what they see, and what they did has to count. Go to the page with `{ waitUntil: "domcontentloaded" }`, because the
 * browser's own "loaded" waits for the scripts.
 */
export async function scriptsLate(page: Page): Promise<() => Promise<void>> {
  const at = "**/_next/static/**/*.js*";
  let come!: () => void;
  const until = new Promise<void>((done) => (come = done));
  await page.route(at, async (route) => {
    await until;
    await route.continue().catch(() => {}); // The page may have gone.
  });
  return async () => {
    come();
    await page.waitForLoadState("load");
    await page.unroute(at);
  };
}
