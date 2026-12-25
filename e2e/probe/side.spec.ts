// A throwaway probe: how much of the pages shows above the dock at each size. Never kept.
import { test } from "@playwright/test";
import { FULL } from "../fixtures/portfolio-pages";
import { buildAhead } from "../helpers";
import { atRest } from "../page-editor";
import { fresh } from "../portfolio-editor";
import { openRefresh, showMe, view } from "../refresh-page";
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/p/nobody"]);
});
test("how much shows", async ({ page }) => {
  await openRefresh(page, { ...fresh(FULL, "side"), look: "classic" });
  await showMe(page);
  await atRest(page);
  const measure = () => view(page).evaluate((v) => {
    const [bar, pill, dock] = [".pe-try-bar", ".pe-try-pill", ".pe-try-dock"].map((s) => v.querySelector(s)!.getBoundingClientRect());
    return `shows ${((dock!.top - bar!.bottom) / (innerHeight - bar!.bottom)).toFixed(3)}; dock ${Math.round(dock!.height)} high; pill to bar ${Math.round(pill!.top - bar!.bottom)}, to dock ${Math.round(dock!.top - pill!.bottom)}`;
  });
  for (const [w, h] of [[390, 844], [320, 568], [844, 390], [667, 375], [568, 320], [320, 460]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(400);
    const as = await measure();
    const tag = await page.addStyleTag({ content: ".pe-try-looks .theme-swatch.theme-swatch.theme-swatch { width: 3.75rem !important; height: 4.625rem !important; margin-bottom: 0.4375rem !important; }" });
    await page.waitForTimeout(400);
    console.log(`### ${w}x${h}: ${as} | with the large pictures: ${await measure()}`);
    await tag.evaluate((e) => (e as Element).remove());
  }
});
