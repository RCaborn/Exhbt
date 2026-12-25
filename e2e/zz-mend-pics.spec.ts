// A throwaway: photographs every state on a finished build and prints them into the log. Never kept.
import { test, type Page, type Route } from "@playwright/test";
import { withLinks } from "./fixtures/job-links";
import { FULL, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { tilePage } from "./fixtures/tiles/pages";
import { buildAhead } from "./helpers";
import { atRest } from "./page-editor";
import { expect, fresh, saveState, settle, stateNow, typeIn, waitReady, waitSaved } from "./portfolio-editor";
import { bothDrawn, line, offer, openRefresh, press, showMe, tryOn, view } from "./refresh-page";

test.describe.configure({ mode: "parallel" });
test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/p/nobody"]);
});
async function full(tag: string, look: string | null = "classic", more: Partial<PortfolioFixture> = {}): Promise<PortfolioFixture> {
  const f = await tilePage(fresh(FULL, tag).username, look ?? "exhbt", { power: 1, galaxies: 1, rota: 1, signs: 1 }, { hung: false });
  return { ...f, look, ...more, person: { ...f.person, photo: true } };
}
const print = (name: string, s: string) => {
  const n = Math.ceil(s.length / 4000);
  let out = "";
  for (let i = 0; i < n; i++) out += `PIC|${test.info().project.name}-${name}|${i}|${n}|${s.slice(i * 4000, (i + 1) * 4000)}\n`;
  process.stdout.write(`\n${out}`);
};
const pic = async (page: Page, name: string) => print(name, (await page.screenshot({ type: "jpeg", quality: 74, scale: "css" })).toString("base64"));
const says = async (page: Page, where: string) => console.log("SAYS", test.info().project.name, test.info().title, where, JSON.stringify(await page.locator(".astryx-toast").evaluateAll((all) => all.filter((e) => getComputedStyle(e).visibility !== "hidden").map((e) => (e as HTMLElement).innerText.replace(/\s+/g, " ").trim()))));
async function step(name: string, does: () => Promise<unknown>) {
  try {
    await does();
  } catch (e) {
    console.log("STEP FAILED", test.info().project.name, name, (e as Error).message.slice(0, 300));
  }
}
const toast = (page: Page) => page.locator(".astryx-toast").filter({ visible: true }).first();
const bar = (page: Page) => page.getByRole("toolbar", { name: "Your exhbt" });
const lines = (page: Page) => page.locator(".pe-refresh-lines");
async function look(page: Page, narrow: boolean) {
  if (narrow) {
    await bar(page).getByRole("button", { name: "More", exact: true }).click();
    await page.getByRole("menuitem", { name: "Look", exact: true }).or(page.getByRole("dialog", { name: "More" }).getByRole("button", { name: "Look", exact: true })).click();
  } else await bar(page).getByRole("button", { name: "Look", exact: true }).click();
  await expect(lines(page)).toBeVisible();
  await atRest(page);
}
const refuse = (route: Route) => (route.request().headers()["next-action"] ? route.abort("internetdisconnected") : route.fallback());
const touch = { hasTouch: true, isMobile: true };
const SIZES = {
  phone: { on: ["desktop", "any-iphone"], narrow: true, use: { viewport: { width: 390, height: 844 }, ...touch } },
  tablet: { on: ["desktop", "any-safari"], narrow: false, use: { viewport: { width: 820, height: 1180 }, hasTouch: true } },
  laptop: { on: ["desktop", "any-safari"], narrow: false, use: { viewport: { width: 1440, height: 900 } } },
} as const;
for (const [name, { on, use, narrow }] of Object.entries(SIZES))
  test.describe(name, () => {
    test.use(use as object);
    test.beforeEach(() => test.skip(!(on as readonly string[]).includes(test.info().project.name)));
    test(`${name} walk`, async ({ page }) => {
      test.setTimeout(300_000);
      await openRefresh(page, await full(`pics${name}`));
      await expect(offer(page)).toBeVisible();
      await settle(page);
      await pic(page, `${name}-01-offer`);
      await showMe(page);
      await atRest(page);
      await pic(page, `${name}-02-try-plate`);
      for (const id of ["night2", "gallery", "ledger2"])
        await step(id, async () => {
          await tryOn(page, id);
          await atRest(page);
          await page.waitForTimeout(500);
          await pic(page, `${name}-03-try-${id}`);
        });
      await tryOn(page, "plate");
      await line(page).press("Home");
      await atRest(page);
      await pic(page, `${name}-04-all-new`);
      await line(page).press("End");
      await atRest(page);
      await pic(page, `${name}-05-all-now`);
      await line(page).press("Home");
      await page.locator(".pe-try-view").evaluate((e) => e.scrollTo(0, e.scrollHeight));
      await page.waitForTimeout(400);
      await pic(page, `${name}-06-foot`);
      await press(view(page), "Use Plate");
      await expect(view(page)).toHaveCount(0);
      await expect(toast(page)).toBeVisible();
      await atRest(page);
      await pic(page, `${name}-07-used`);
      await says(page, "used");
      await waitSaved(page);
      await press(page.locator(".astryx-toast"), "Undo");
      await expect(toast(page)).toContainText("look is back");
      await atRest(page);
      await pic(page, `${name}-08-undone`);
      await says(page, "undone");
      await look(page, narrow);
      await pic(page, `${name}-09-menu-before`);
      await lines(page).getByRole("button", { name: /^New looks/ }).click();
      await bothDrawn(page);
      await page.route(/\/portfolio(\?|$)/, refuse);
      await press(view(page), "Use Plate");
      await expect(view(page)).toHaveCount(0);
      await expect(toast(page)).toBeVisible();
      await atRest(page);
      await pic(page, `${name}-10-not-taken`);
      await says(page, "not taken");
      await page.unroute(/\/portfolio(\?|$)/, refuse);
      await press(saveState(page), "Retry");
      await waitSaved(page);
      await atRest(page);
      await pic(page, `${name}-11-then-taken`);
      await says(page, "then taken");
      await page.reload();
      await waitReady(page);
      await look(page, narrow);
      await pic(page, `${name}-12-menu-after`);
      await lines(page).getByRole("button", { name: /Go back to it/ }).click();
      await expect(toast(page)).toBeVisible();
      await atRest(page);
      await pic(page, `${name}-13-gone-back`);
      await says(page, "gone back");
    });
    test(`${name} others`, async ({ page }) => {
      test.setTimeout(300_000);
      await step("not now", async () => {
        await openRefresh(page, await full(`picsnot${name}`, "bloom"));
        await press(offer(page), "Not now");
        await expect(toast(page)).toBeVisible();
        await atRest(page);
        await pic(page, `${name}-14-not-now`);
        await says(page, "not now");
      });
      await step("free", async () => {
        await page.context().clearCookies();
        await openRefresh(page, await full(`picsfree${name}`, null, { plan: "free" }));
        await atRest(page);
        await pic(page, `${name}-15-free-offer`);
        await press(offer(page), "Show me");
        await bothDrawn(page, "exhbt2");
        await atRest(page);
        await pic(page, `${name}-16-free-try`);
        await press(view(page), "Use Exhbt");
        await expect(toast(page)).toBeVisible();
        await atRest(page);
        await pic(page, `${name}-17-free-used`);
        await says(page, "free used");
      });
      await step("job pages", async () => {
        await page.context().clearCookies();
        await openRefresh(page, { ...withLinks(`picsjobs${name}`), look: "studio" });
        await showMe(page);
        await atRest(page);
        await pic(page, `${name}-18-job-pages`);
      });
      await step("changes kept", async () => {
        await page.context().clearCookies();
        const { userId } = await openRefresh(page, await full(`picskept${name}`));
        const state = await stateNow(page);
        const kept = { owner: userId, at: Date.now(), state: { ...state, profile: { ...state.profile, headline: "Kept in this browser" } }, why: "left" };
        await page.evaluate((v) => localStorage.setItem("exhbt-portfolio-unsaved", v), JSON.stringify(kept));
        await page.reload();
        await waitReady(page);
        await atRest(page);
        await pic(page, `${name}-19-kept-changes`);
      });
    });
  });
test("laptop odd", async ({ page }) => {
  test.skip(!["desktop", "any-safari"].includes(test.info().project.name));
  test.setTimeout(300_000);
  await openRefresh(page, await full("picsodd", "night"));
  await showMe(page);
  await tryOn(page, "gallery");
  await step("tooltip", async () => {
    await view(page).getByRole("button", { name: "Close and keep mine" }).hover();
    await page.waitForTimeout(1200);
    print("laptop-20-tooltip", (await page.screenshot({ type: "jpeg", quality: 90, clip: { x: 1040, y: 0, width: 400, height: 150 } })).toString("base64"));
    await page.mouse.move(700, 300);
  });
  await step("ring", async () => {
    await line(page).focus();
    for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement!.matches(".pe-try-view"))); i++) await page.keyboard.press("Shift+Tab");
    await page.waitForTimeout(500);
    await pic(page, "laptop-21-ring");
  });
  await press(view(page), "Keep mine");
  await expect(view(page)).toHaveCount(0);
  for (const [width, height] of [[750, 342], [320, 454], [720, 450]] as const)
    await step(`${width}`, async () => {
      await page.setViewportSize({ width, height });
      await settle(page);
      await look(page, true);
      await pic(page, `short-22-look-${width}x${height}`);
      await page.keyboard.press("Escape");
      await expect(page.locator("[data-look-menu]")).toHaveCount(0);
    });
  for (const width of [320, 360, 402, 412, 480])
    await step(`row ${width}`, async () => {
      await page.setViewportSize({ width, height: 780 });
      await settle(page);
      if ((await view(page).count()) === 0) {
        await look(page, true);
        await lines(page).getByRole("button", { name: /^New looks/ }).click();
        await bothDrawn(page);
      }
      await atRest(page);
      await pic(page, `row-23-${width}`);
      console.log("SAYS row", width, JSON.stringify(await page.locator(".pe-try-looks").evaluate((el) => { el.scrollTo({ left: 0, behavior: "instant" }); const { right } = el.getBoundingClientRect(); const all = [...el.querySelectorAll("[data-try]")].map((l) => l.getBoundingClientRect()); const s = all.filter((x) => x.left < right - 0.5).at(-1)!; return { look: Math.round(all[0]!.width), whole: all.filter((x) => x.right <= right + 1).length, cut: Math.round(((right - s.left) / s.width) * 100) }; })));
    });
  void typeIn;
});
