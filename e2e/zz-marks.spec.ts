import { expect, test } from "@playwright/test";
import { tilePage } from "./fixtures/tiles/pages";

test("marks", async ({ browser, baseURL, request }) => {
  test.slow();
  for (const look of ["exhbt2", "gallery", "night2"]) {
    const username = `tiles-marks-${look}`;
    const res = await request.post("/dev/portfolio-parity", { data: await tilePage(username, look, { power: 4, planets: 2, act: 2, cache: 2, hands: 2 }, {}) });
    expect(res.status()).toBe(200);
    const context = await browser.newContext({ baseURL: baseURL!, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto(`/p/${username}`);
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const said = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".hg-tile[data-z='2']")].map((tile) => {
          const b = (e: Element | null) => (e ? `${e.getBoundingClientRect().width.toFixed(1)}x${e.getBoundingClientRect().height.toFixed(1)}` : "none");
          const view = [...tile.querySelectorAll<HTMLElement>(".hg-view")].find((v) => v.offsetWidth), svg = view?.querySelector("svg");
          const m = svg?.getScreenCTM();
          const uses = svg ? [...svg.querySelectorAll("use:not(.gx-under)")].map((u) => getComputedStyle(u).strokeWidth) : [];
          return `tile ${b(tile)} words ${b(tile.querySelector(".hg-tx"))} fig ${b(tile.querySelector(".hg-fig"))} svg ${b(svg ?? null)} box ${svg?.getAttribute("viewBox")} scale ${m?.a.toFixed(3)} ${m?.d.toFixed(3)} strokes ${[...new Set(uses)].join(",")} ${tile.querySelector(".hg-h")?.textContent?.slice(0, 50)}`;
        }),
      );
      for (const s of said) console.log(`MARK ${look} ${width} ${s}`);
    }
    await context.close();
  }
});
