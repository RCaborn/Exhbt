import { test } from "@playwright/test";
for (const fixed of [true, false]) test(`probe ${fixed}`, async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${baseURL}/dev/home?switch=on&next=/`);
  await page.goto("/dev/themes?set=on");
  await page.goto("/");
  if (!fixed) await page.addStyleTag({ content: ".front-look-page{overflow-anchor:auto !important}" });
  await page.evaluate(() => {
    const w = window as unknown as { log: string[] };
    w.log = [];
    for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "change", "focusin", "scroll"])
      document.addEventListener(t, (e) => w.log.push(`${t}:${(e.target as Element).getAttribute?.("value") ?? (e.target as Element).nodeName}:${Math.round(scrollY)}`), true);
  });
  for (const width of [390, 600]) {
    await page.setViewportSize({ width, height: 844 });
    for (let i = 0; i < 8; i++) {
      const e = await page.locator(".front-dock input").nth(i).check({ timeout: 4000 }).then(() => "ok", () => "FAILED");
      const at = await page.evaluate(() => {
        const w = window as unknown as { log: string[] };
        return w.log.splice(0).join(" ") + ` y${scrollY}`;
      });
      console.log("PROBE", fixed, width, i, e, at);
    }
  }
});
