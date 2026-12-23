import { test } from "@playwright/test";
test("probe", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${baseURL}/dev/home?switch=on&next=/`);
  await page.goto("/dev/themes?set=on");
  await page.goto("/");
  void context;
  for (const width of [320, 360, 387, 390, 600]) {
    await page.setViewportSize({ width, height: 844 });
    for (let i = 0; i < 8; i++) {
      const r = page.locator(".front-dock input").nth(i);
      const t = Date.now();
      const e = await r.check({ timeout: 4000 }).then(() => "ok", (x: Error) => String(x).slice(0, 80));
      const at = await page.evaluate((n) => {
        const l = [...document.querySelectorAll<HTMLInputElement>(".front-dock input")], b = l[n]!.getBoundingClientRect();
        const over = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        return JSON.stringify({ on: l.findIndex((x) => x.checked), box: [b.left, b.top, b.width, b.height].map(Math.round), over: over?.outerHTML.slice(0, 90), y: scrollY });
      }, i);
      console.log("PROBE", width, i, Date.now() - t, e, at);
    }
  }
});
