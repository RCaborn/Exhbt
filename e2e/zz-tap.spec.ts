import { expect, test } from "@playwright/test";
import { tilePage } from "./fixtures/tiles/pages";
for (const n of [1, 2]) test(`tap ${n}`, async ({ browser, baseURL, request }) => {
  const u = `tiles-zz-${n}`;
  await request.post("/dev/portfolio-parity", { data: await tilePage(u, "exhbt2", { power: 4, galaxies: 3 }) });
  const page = await (await browser.newContext({ baseURL, hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })).newPage();
  await page.goto(`/p/${u}`);
  const graph = page.locator('.hg-tile[data-z="4"] .hg-fig[data-feels]');
  await expect(graph).toBeAttached();
  await graph.evaluate((el) => {
    const w = window as unknown as { log: string[] }; w.log = [];
    for (const n of ["pointerover", "pointerenter", "pointerdown", "pointermove", "pointerup", "pointercancel", "pointerleave", "touchstart", "touchend", "mousemove", "mousedown", "focus", "blur", "click"]) { el.addEventListener(n, (e) => w.log.push(`${n}:${(e as PointerEvent).pointerType ?? "-"}:${(e as PointerEvent).buttons ?? "-"}:${Math.round((e as PointerEvent).clientX ?? 0)},${Math.round((e as PointerEvent).clientY ?? 0)}:${el.querySelector(".gx-tip")?.hasAttribute("data-on")}`)); }
    document.addEventListener("pointerdown", (e) => w.log.push("doc down " + (e.target as Element).tagName + "." + (e.target as Element).className));
  });
  for (let i = 0; i < 3; i++) { await graph.tap(); await page.waitForTimeout(1200); await page.evaluate(() => (window as unknown as { log: string[] }).log.push("| " + document.querySelector(".gx-tip")?.hasAttribute("data-on"))); }
  await page.locator('.hg-tile[data-z="4"] .hg-n').tap(); await page.waitForTimeout(3000);
  const at = page.url(); const log = at.endsWith("power") ? [] : await page.evaluate(() => (window as unknown as { log: string[] }).log);
  console.log("ZZTAP", test.info().project.name, at, JSON.stringify(log));
  const a = await page.evaluate(() => (window as unknown as { log?: string[] }).log ?? []);
  expect(a, JSON.stringify(a)).toEqual(["zz"]);
});
