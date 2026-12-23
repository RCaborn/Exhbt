import { expect, test } from "@playwright/test";
import { tilePage } from "./fixtures/tiles/pages";
test(`tap`, async ({ browser, baseURL, request }) => {
  const u = `tiles-zz-1`;
  await request.post("/dev/portfolio-parity", { data: await tilePage(u, "exhbt2", { power: 4, galaxies: 3 }) });
  const page = await (await browser.newContext({ baseURL, hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })).newPage();
  page.on("console", (m) => m.text().startsWith("ZZ") && console.log(test.info().project.name, m.text()));
  page.on("framenavigated", (f) => console.log("ZZ nav", f.url()));
  await page.goto(`/p/${u}`);
  const graph = page.locator('.hg-tile[data-z="4"] .hg-fig[data-feels]');
  await expect(graph).toBeAttached();
  await graph.evaluate((el) => {
    for (const n of ["pointerenter", "pointerdown", "pointerup", "pointercancel", "pointerleave", "touchstart", "touchend", "mousedown", "focus", "blur", "click"]) window.addEventListener(n, (e) => console.log("ZZ", n, (e as PointerEvent).pointerType ?? "-", (e.target as Element).tagName, e.isTrusted, el.querySelector(".gx-tip")?.hasAttribute("data-on")), true);
  });
  for (let i = 0; i < 3; i++) { await graph.tap({ timeout: 5000 }).catch((e) => console.log("ZZ tap", String(e).slice(0, 200))); await page.waitForTimeout(2500); console.log("ZZ now", page.url(), await page.locator(".gx-tip[data-on]").count()); }
  await page.locator('.hg-tile[data-z="4"] .hg-n').tap({ timeout: 5000 }).catch((e) => console.log("ZZ tap", String(e).slice(0, 200))); await page.waitForTimeout(6000);
  console.log("ZZ end", page.url());
});
