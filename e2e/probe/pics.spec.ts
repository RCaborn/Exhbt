// A throwaway: takes pictures of a finished build and prints them into the log. Never kept.
import { test, type Page } from "@playwright/test";
import { FULL, LONG_NAME, SPARSE, type PortfolioFixture } from "../fixtures/portfolio-pages";
import { tilePage } from "../fixtures/tiles/pages";
import { buildAhead, holdBack } from "../helpers";
import { atRest } from "../page-editor";
import { expect, fresh, HOME, settle, waitReady } from "../portfolio-editor";
import { bothDrawn, card, offer, openRefresh, press, said, showMe, tryOn, view } from "../refresh-page";

test.describe.configure({ mode: "parallel" });
test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/p/nobody"]);
});
async function full(tag: string, look = "classic"): Promise<PortfolioFixture> {
  const f = await tilePage(fresh(FULL, tag).username, look, { power: 1, galaxies: 1, rota: 1, signs: 1 }, { hung: false });
  return { ...f, person: { ...f.person, photo: true } };
}
async function pic(page: Page, name: string) {
  const s = (await page.screenshot({ type: "jpeg", quality: 72, scale: "css" })).toString("base64");
  const n = Math.ceil(s.length / 4000);
  let out = "";
  for (let i = 0; i < n; i++) out += `PIC|${test.info().project.name}-${name}|${i}|${n}|${s.slice(i * 4000, (i + 1) * 4000)}\n`;
  process.stdout.write(`\n${out}`);
}
const touch = { hasTouch: true, isMobile: true };
const SIZES = {
  phone: { on: ["desktop"], use: { viewport: { width: 390, height: 844 }, ...touch } },
  narrow: { on: ["desktop"], use: { viewport: { width: 320, height: 568 }, ...touch } },
  wide600: { on: ["desktop"], use: { viewport: { width: 600, height: 960 }, ...touch } },
  tablet: { on: ["desktop", "any-safari"], use: { viewport: { width: 768, height: 1024 }, hasTouch: true } },
  laptop: { on: ["desktop", "any-safari"], use: { viewport: { width: 1440, height: 900 } } },
  iphone: { on: ["any-iphone"], use: {} },
  iphoneside: { on: ["any-iphone"], use: { viewport: { width: 750, height: 342 } } },
} as const;
for (const [name, { on, use }] of Object.entries(SIZES))
  test.describe(name, () => {
    test.use(use as object);
    test(`${name}: every state`, async ({ page }) => {
      test.setTimeout(240_000);
      test.skip(!(on as readonly string[]).includes(test.info().project.name));
      const editor = await holdBack(page, /PortfolioEditor/);
      await openRefresh(page, await full(`pics${name}`), { wait: false });
      await expect(page.locator('[data-editor="portfolio"][data-loading]').locator(HOME)).toBeVisible();
      await settle(page);
      await pic(page, `${name}-0loading`);
      await editor();
      await waitReady(page);
      await expect(offer(page)).toBeVisible();
      await settle(page);
      await pic(page, `${name}-1offer`);
      await showMe(page);
      await atRest(page);
      await pic(page, `${name}-2view`);
      await tryOn(page, "night2");
      await page.locator(".pe-try-view").evaluate((e) => e.scrollTo(0, 900));
      await atRest(page);
      await pic(page, `${name}-3night`);
      await press(view(page), "Use Night");
      await expect(view(page)).toHaveCount(0);
      await expect(said(page, "Your new look is live.")).toBeVisible();
      await settle(page);
      await atRest(page);
      await pic(page, `${name}-4used`);
      if (["laptop", "tablet"].includes(name)) {
        await page.getByRole("toolbar", { name: "Your exhbt" }).getByRole("button", { name: "Look", exact: true }).click();
        await expect(page.locator(".pe-refresh-lines")).toBeVisible();
        await atRest(page);
        await pic(page, `${name}-5menu`);
      }
    });
    for (const [who, f] of [["long", { ...FULL, person: { ...FULL.person, name: LONG_NAME } }], ["sparse", SPARSE]] as const)
      test(`${name}: ${who}`, async ({ page }) => {
        test.setTimeout(240_000);
        test.skip(!["phone", "laptop", "iphone"].includes(name) || !(on as readonly string[]).includes(test.info().project.name));
        await openRefresh(page, { ...fresh(f, `pics${name}${who}`), look: "mono" });
        if ((await offer(page).count()) === 0) await expect(card(page)).toBeVisible();
        await showMe(page);
        await tryOn(page, "drawing");
        await atRest(page);
        await bothDrawn(page, "drawing");
        await pic(page, `${name}-${who}-2view`);
      });
  });
