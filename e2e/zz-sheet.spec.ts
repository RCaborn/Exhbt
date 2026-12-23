import { test } from "@playwright/test";
import { connection, go, open, PHONE, ready, switchOn } from "./start";

test.beforeAll(async ({ request }) => { test.setTimeout(300_000); await ready(request); });
test.beforeEach(async ({ context }, info) => { await context.setExtraHTTPHeaders(connection(info)); await switchOn(context); });
test.use({ viewport: PHONE });
for (let i = 0; i < 8; i++)
  test(`numbers ${i}`, async ({ page }) => {
    const say = async (what: string) => {
      const seen = new Set<string>();
      for (let k = 0; k < 14; k++) {
        const r = await page.evaluate(() => {
          const e = document.querySelector<HTMLElement>(".start-sheet")!, b = e.getBoundingClientRect(), v = window.visualViewport!, m = document.querySelector<HTMLElement>("#main")!, c = getComputedStyle(e);
          return `bottom ${b.bottom} top ${b.top} h ${b.height} | inner ${innerHeight} vv ${v.height}+${v.offsetTop} x${v.scale} | scroll ${scrollY} doc ${document.documentElement.scrollHeight} | main ${m.getBoundingClientRect().height} ${m.getAttribute("style") ?? ""} ${[...m.attributes].filter((a) => a.name.startsWith("data-")).map((a) => a.name + "=" + a.value).join(",")} | ${c.position} ${c.transform} ${c.bottom} ${c.maxHeight} | shape ${e.dataset.shape} | focus ${document.activeElement?.id}`;
        });
        if (!seen.has(r)) console.log(`NUM ${i} ${what} ${k * 80}ms ${r}`);
        seen.add(r);
        await page.waitForTimeout(80);
      }
    };
    await open(page);
    await page.locator("#start-name").fill("Maximiliana Featherstonehaugh-Cholmondeley");
    await page.waitForTimeout(600);
    await go(page).click();
    await page.locator("[data-choice=heading-data]").click();
    await page.waitForTimeout(600);
    await go(page).click();
    await page.locator("#start-subject").fill("Civil and Environmental Engineering");
    await page.locator("#start-place").waitFor();
    await page.locator("[data-choice=year-finished]").click();
    await page.waitForFunction(() => document.activeElement?.id === "start-year");
    await say("year");
  });
