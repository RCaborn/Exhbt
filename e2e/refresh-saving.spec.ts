import type { Locator, Page, Route } from "@playwright/test";
import { themeById } from "../lib/every-theme";
import { FULL, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { tilePage } from "./fixtures/tiles/pages";
import { buildAhead } from "./helpers";
import { expect, fresh, saveState, setKind, settle, stateNow, test, typeIn, waitReady, waitSaved } from "./portfolio-editor";
import { bothDrawn, offer, openRefresh, press, said, sentToVisitor, showMe, view } from "./refresh-page";

/*
 * A refreshed page in more than one window, and saves whose answers never come (decision 0055), in a real browser: what a
 * visitor is sent, and what the student is told. The rules behind it, on both stores, are e2e/refresh-windows.spec.ts.
 */
test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/account", "/portfolio", "/p/nobody", "/api/portfolio/put-away"]);
});

const LIVE = "Your new look is live.";
const BACK = "Your old look is back.";
const NOT_CHANGED = "Your page hasn’t changed.";
const NOT_KNOWN = "We couldn’t check that your page was saved. Press Retry.";

const earlierPage = (tag: string): Promise<PortfolioFixture> => tilePage(fresh(FULL, tag).username, "classic", { power: 1, galaxies: 1, rota: 1, signs: 1 }, { hung: false });
async function use(page: Page) {
  await showMe(page);
  await press(view(page), "Use Plate");
  await expect(view(page)).toHaveCount(0);
}
const undoOnTheMessage = (page: Page): Locator => page.getByRole("region", { name: "Notifications" }).getByRole("button", { name: "Undo", exact: true });
const look = (page: Page) => page.getByRole("toolbar", { name: "Your exhbt" }).getByRole("button", { name: "Look", exact: true });
async function goBackToIt(page: Page) {
  await look(page).click();
  await page.locator(".pe-refresh-lines").getByRole("button", { name: "Go back to it" }).click();
}
/** The same page open in another window of the same browser. */
async function another(page: Page): Promise<Page> {
  const other = await page.context().newPage();
  await other.goto("/portfolio");
  await waitReady(other);
  return other;
}
async function word(page: Page, words: string) {
  await typeIn(page, "profile.headline", words);
  await waitSaved(page);
}
/** From now on a save's answer never comes. `lands`: the server has had it all the same. */
async function loseAnswers(page: Page, lands: boolean) {
  const lose = async (route: Route) => {
    if (!route.request().headers()["next-action"]) return route.fallback();
    if (lands) await route.fetch();
    await route.abort("connectionreset");
  };
  await page.route(/\/portfolio(\?|$)/, lose);
  return () => page.unroute(/\/portfolio(\?|$)/, lose);
}

test("a word typed in another window puts no look on and takes none off, after Use and after going back", async ({ page, request }) => {
  const f = await earlierPage("twowindows");
  await openRefresh(page, f);
  const visitor = () => sentToVisitor(request, `/p/${f.username}`);
  const other = await another(page);

  await page.bringToFront();
  await use(page);
  await expect(said(page, LIVE)).toBeVisible();
  expect(await visitor()).toContain('data-theme="plate"');
  const used = (await stateNow(page)).arrangement;
  await other.bringToFront();
  await word(other, "Typed in the window from before");
  const now = await visitor();
  expect(now).toContain('data-theme="plate"');
  expect(now).toContain("Typed in the window from before");

  // Opened afresh, it has the new look and the way back. The first window still has the new look as well.
  await other.reload();
  await waitReady(other);
  expect((await stateNow(other)).arrangement).toEqual(used);
  await goBackToIt(other);
  await expect(said(other, BACK)).toBeVisible();
  expect(await visitor()).toContain('data-theme="classic"');
  await page.bringToFront();
  await word(page, "Typed in the first window");
  const after = await visitor();
  expect(after).toContain('data-theme="classic"');
  expect(after).toContain("Typed in the first window");
  await other.close();
});

for (const lands of [true, false]) {
  test(`an answer that never comes, of a save that ${lands ? "landed" : "didn't"}: Use, Undo and going back each say nobody knows, and what to press`, async ({ page, request }) => {
    const f = await earlierPage(lands ? "landed" : "notlanded");
    await openRefresh(page, f);
    const visitor = () => sentToVisitor(request, `/p/${f.username}`);
    const before = await visitor();
    /** Does it with the answers lost, then has it known. */
    const unheard = async (act: () => Promise<void>, theme: string, yes: string) => {
      const was = await visitor();
      const heard = await loseAnswers(page, lands);
      await act();
      await expect(said(page, NOT_KNOWN)).toBeVisible();
      await expect(page.getByText(NOT_CHANGED)).toHaveCount(0);
      const sent = await visitor();
      if (lands) expect(sent).toContain(`data-theme="${theme}"`);
      else expect(sent).toBe(was);
      await heard();
      await press(saveState(page), "Retry");
      await expect(said(page, yes)).toBeVisible();
      await waitSaved(page);
      expect(await visitor()).toContain(`data-theme="${theme}"`);
    };
    await unheard(() => use(page), "plate", LIVE);
    await unheard(() => undoOnTheMessage(page).click(), "classic", BACK);
    expect(await visitor()).toBe(before);

    await look(page).click();
    await page.locator(".pe-refresh-lines").getByRole("button", { name: /^New looks/ }).click();
    await bothDrawn(page);
    await press(view(page), "Use Plate");
    await expect(said(page, LIVE)).toBeVisible();
    await page.reload();
    await waitReady(page);
    await unheard(() => goBackToIt(page), "classic", BACK);
    expect(await visitor()).toBe(before);
  });
}

test("words kept in this browser go back on the page, and the look another window has put on since stays", async ({ page, request }) => {
  const f = await earlierPage("keptlook");
  await openRefresh(page, f);
  const other = await another(page);
  // A save that never gets there, then the page is loaded again.
  const heard = await loseAnswers(other, false);
  await other.bringToFront();
  await typeIn(other, "profile.headline", "Kept in this browser");
  await expect(saveState(other)).toHaveAttribute("data-save", "error");
  await page.bringToFront();
  await use(page);
  await expect(said(page, LIVE)).toBeVisible();
  await heard();
  await other.bringToFront();
  other.on("dialog", (d) => void d.accept());
  await other.reload();
  await waitReady(other);
  await other.locator("[data-kept-offer]").getByRole("button", { name: /^Put back/ }).click();
  await expect.poll(async () => (await stateNow(other)).profile.headline).toBe("Kept in this browser");
  await waitSaved(other);
  expect((await stateNow(other)).arrangement.themeId).toBe("plate");
  const now = await sentToVisitor(request, `/p/${f.username}`);
  expect(now).toContain('data-theme="plate"');
  expect(now).toContain("Kept in this browser");
});

test("the old look picked by its name in the Look menu is going back, tiles and all", async ({ page, request }) => {
  const f = await earlierPage("byname");
  await openRefresh(page, f);
  const before = await sentToVisitor(request, `/p/${f.username}`);
  const was = (await stateNow(page)).arrangement;
  await use(page);
  await expect(said(page, LIVE)).toBeVisible();
  await page.reload();
  await waitReady(page);
  await look(page).click();
  const menu = page.locator("[data-themes-menu]");
  await menu.getByText("Earlier looks", { exact: true }).click();
  await menu.locator('[data-look-option="classic"]').getByRole("radio").check();
  await menu.getByRole("button", { name: `Use ${themeById("classic")!.name}`, exact: true }).click();
  await expect.poll(async () => (await stateNow(page)).arrangement).toEqual({ ...was, refresh: { on: expect.any(String), said: "later" } });
  await waitSaved(page);
  expect(await sentToVisitor(request, `/p/${f.username}`)).toBe(before);
});

test("the older step builder saves a word without the look another window has changed since", async ({ page, request }) => {
  const f = await earlierPage("steps");
  await openRefresh(page, f);
  await setKind(page, "steps");
  const steps = await page.context().newPage();
  await steps.goto("/portfolio");
  await expect(steps.getByRole("heading", { level: 1, name: "Build your exhbt" })).toBeVisible();
  await page.bringToFront();
  await expect(offer(page)).toBeVisible();
  await use(page);
  await expect(said(page, LIVE)).toBeVisible();
  await steps.bringToFront();
  await steps.locator("#you-headline").fill("Typed in the steps");
  await expect.poll(() => sentToVisitor(request, `/p/${f.username}`)).toContain("Typed in the steps");
  expect(await sentToVisitor(request, `/p/${f.username}`)).toContain('data-theme="plate"');
  await settle(steps);
});
