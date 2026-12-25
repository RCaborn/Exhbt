// A throwaway probe: how much of the pages shows above the dock at each size, and what a finger leaves behind after Use. Never kept.
import { test } from "@playwright/test";
import { FULL } from "../fixtures/portfolio-pages";
import { buildAhead } from "../helpers";
import { atRest } from "../page-editor";
import { fresh } from "../portfolio-editor";
import { bothDrawn, offer, openRefresh, showMe, view } from "../refresh-page";
test.describe.configure({ timeout: 400_000 });
test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/p/nobody"]);
});
test("how much shows", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await openRefresh(page, { ...fresh(FULL, "side"), look: "classic" });
  await page.setViewportSize({ width: 390, height: 844 });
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
    await page.evaluate(() => {
      const s = document.createElement("style");
      s.id = "large";
      s.textContent = ".pe-try-looks .theme-swatch.theme-swatch.theme-swatch { width: 3.75rem !important; height: 4.625rem !important; margin-bottom: 0.4375rem !important; }";
      document.head.append(s);
    });
    await page.waitForTimeout(400);
    console.log(`### ${w}x${h}: ${as} | with the large pictures: ${await measure()}`);
    await page.evaluate(() => document.getElementById("large")!.remove());
  }
});
for (const how of ["tap", "click"] as const)
  test(`what a ${how} on Use leaves on the screen`, async ({ page }, info) => {
    test.skip(!/iphone/.test(info.project.name));
    await openRefresh(page, { ...fresh(FULL, `leaves${how}`), look: "classic" });
    await offer(page).getByRole("button", { name: "Show me" })[how]();
    await bothDrawn(page);
    await atRest(page);
    const ring = await view(page).locator(".pe-try-pill").evaluate((el) => `${getComputedStyle(el).outlineStyle}, focus-visible ${el.querySelector("input")!.matches(":focus-visible")}`);
    await view(page).getByRole("button", { name: "Use Plate" })[how]();
    await page.waitForTimeout(2500);
    const left = await page.evaluate(() => ({
      tips: [...document.querySelectorAll('[role="tooltip"], :popover-open')].filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden").map((e) => `${e.getAttribute("role")} ${(e.textContent ?? "").slice(0, 60)}`),
      hovered: [...document.querySelectorAll(":hover")].at(-1)?.outerHTML.slice(0, 120) ?? null,
      focus: document.activeElement?.outerHTML.slice(0, 100),
      toast: [...document.querySelectorAll(".astryx-toast")].map((t) => t.textContent),
    }));
    console.log(`### ${info.project.name} ${how}: ring as it opened: ${ring}; ${JSON.stringify(left)}`);
  });
