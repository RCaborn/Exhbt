import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { knewOldNames, NAMES_LIVE, NOTE_ENDS } from "../lib/new-names";
import { FULL } from "./fixtures/portfolio-pages";
import { holdBack } from "./helpers";
import { expect, fresh, HOME, openEditor, settle, test, waitReady } from "./portfolio-editor";

/*
 * The note that tells someone who knew the old names what they are now (decision 0044, lib/new-names.ts). It is drawn in
 * the place of the first-minute strip, by the loading view as well, so it covers nothing and nothing moves. In
 * development it shows only where the address asks for it (?names=1), so it isn't in the way of the editor's other tests.
 */

const made = (at: number) => ({ createdAt: new Date(at).toISOString() });

test("only someone with a project from before that day knew the old names, and nobody is told once the note has ended", () => {
  expect(knewOldNames([made(NAMES_LIVE - 1)], NAMES_LIVE)).toBe(true);
  // As the database writes a time.
  expect(knewOldNames([{ createdAt: "2026-12-10T09:30:00.123456+00:00" }], NAMES_LIVE)).toBe(true);
  expect(knewOldNames([made(NAMES_LIVE + 1), made(NAMES_LIVE - 1)], NAMES_LIVE + 2)).toBe(true);
  expect(knewOldNames([made(NAMES_LIVE), made(NAMES_LIVE + 1)], NAMES_LIVE + 2)).toBe(false);
  expect(knewOldNames([], NAMES_LIVE)).toBe(false);
  expect(knewOldNames([made(NAMES_LIVE - 1)], NOTE_ENDS)).toBe(false);
});

const note = (page: Page) => page.locator("[data-names-note]");
const steps = (page: Page) => page.locator("[data-first-run]");
const top = (page: Page) => page.locator(HOME).first().evaluate((el) => el.getBoundingClientRect().y + scrollY);
const visit = async (page: Page) => {
  await page.goto("/portfolio?names=1");
  await waitReady(page);
  await settle(page);
};

test("the note is there as the page loads, moves nothing, gives way to the steps when it is closed, and does not come back", async ({ page, context }) => {
  // Another account closed it in this browser: this person is still told.
  await context.addCookies([{ name: "exhbt_names_told", value: "someone-else", url: "http://localhost" }]);
  await openEditor(page, fresh(FULL, "names"));
  await expect(note(page)).toHaveCount(0);
  await expect(steps(page)).toHaveCount(1);

  // The editor's own code held back, as a slow connection holds it: the loading view has the note, and the editor puts it in the same place.
  const release = await holdBack(page, /PortfolioEditor/);
  await page.goto("/portfolio?names=1");
  await expect(page.locator('[data-editor="portfolio"][data-loading]').locator(HOME)).toBeVisible();
  await expect(page.locator("[data-first-run-stand-in]")).toContainText("Your whole page is now called your exhbt.");
  await settle(page);
  const before = await top(page);
  await release();
  await waitReady(page);
  await settle(page);
  await expect(note(page)).toBeVisible();
  await expect(note(page)).toContainText("Your links still work.");
  await expect(steps(page)).toHaveCount(0);
  expect(await top(page)).toBe(before);
  await expect(page).toHaveTitle(/./);
  expect((await new AxeBuilder({ page }).include("[data-names-note]").analyze()).violations).toEqual([]);

  // Safari keeps a cookie the page wrote for a week, so the server sends the same one for its whole life.
  const sent = page.waitForResponse("**/api/portfolio/put-away");
  await note(page).getByRole("button", { name: "Close this note" }).click();
  await expect(note(page)).toHaveCount(0);
  await expect(steps(page)).toHaveCount(1);
  expect((await sent).status()).toBe(204);
  expect(await (await sent).headerValue("set-cookie")).toMatch(/^exhbt_names_told=(?!someone-else).+Max-Age=7776000.+SameSite=lax/i);
  const cookie = (await context.cookies()).find((c) => c.name === "exhbt_names_told");
  expect(cookie).toMatchObject({ sameSite: "Lax", path: "/" });
  expect(cookie!.value).not.toBe("someone-else");
  expect(cookie!.expires - Date.now() / 1000).toBeGreaterThan(89 * 24 * 3600);
  await visit(page);
  await expect(note(page)).toHaveCount(0);
  await expect(steps(page)).toHaveCount(1);
});

test("the browser's Back brings back neither the closed note nor the hidden steps", async ({ page }) => {
  await openEditor(page, fresh(FULL, "names-back"));
  await visit(page);
  // To the account page and back inside the app, which draws the page as it was first loaded.
  const awayAndBack = async () => {
    await page.getByRole("banner").getByRole("link", { name: "Account" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
    await page.goBack();
    await waitReady(page);
    await settle(page);
  };
  await note(page).getByRole("button", { name: "Close this note" }).click();
  await expect(steps(page)).toHaveCount(1);
  await awayAndBack();
  await expect(note(page)).toHaveCount(0);
  await steps(page).getByRole("button", { name: "Hide this" }).click();
  await expect(steps(page)).toHaveCount(0);
  await awayAndBack();
  await expect(note(page)).toHaveCount(0);
  await expect(steps(page)).toHaveCount(0);
});

test("the server keeps only its own cookies, and only for someone logged in", async ({ page, request }) => {
  const ask = (by: typeof request, name: string) => by.post("/api/portfolio/put-away", { form: { name } });
  const stranger = await ask(request, "exhbt_names_told");
  expect(stranger.status()).toBe(401);
  expect(stranger.headers()["set-cookie"]).toBeUndefined();
  await openEditor(page, fresh(FULL, "names-route"));
  // The refresh's is one of them only while that is on (e2e/refresh-server.spec.ts).
  for (const name of ["exhbt-portfolio-own", ...(process.env.EXHBT_REFRESH === "on" ? [] : ["exhbt_refresh_told"])]) {
    const other = await ask(page.request, name);
    expect(other.status(), name).toBe(400);
    expect(other.headers()["set-cookie"], name).toBeUndefined();
  }
});

test("someone whose first project came after the new names has nothing to be told, and a visitor's view never has the note", async ({ page }) => {
  await openEditor(page, { ...fresh(FULL, "names-since"), publishedAt: new Date(NAMES_LIVE + 1).toISOString() });
  await visit(page);
  await expect(note(page)).toHaveCount(0);

  await openEditor(page, fresh(FULL, "names-visitor"));
  await visit(page);
  await expect(note(page)).toBeVisible();
  await page.getByTestId("see-as-visitor").click();
  await expect(note(page)).toHaveCount(0);
  await page.getByTestId("see-as-visitor").click();
  await expect(note(page)).toBeVisible();
});

for (const width of [320, 390]) {
  test(`on a ${width}px phone the note is whole, its close button is a full touch across, and the page can't be pushed sideways`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ viewport: { width, height: 700 }, hasTouch: true, isMobile: true, baseURL });
    const page = await context.newPage();
    await openEditor(page, fresh(FULL, `names-phone-${width}`));
    const release = await holdBack(page, /PortfolioEditor/);
    await page.goto("/portfolio?names=1");
    await expect(page.locator('[data-editor="portfolio"][data-loading]').locator(HOME)).toBeVisible();
    await settle(page);
    const before = await top(page);
    await release();
    await waitReady(page);
    await settle(page);
    await expect(note(page)).toBeVisible();
    expect(await top(page)).toBe(before);
    const close = (await note(page).getByRole("button", { name: "Close this note" }).boundingBox())!;
    expect(close.width).toBeGreaterThanOrEqual(40);
    expect(close.height).toBeGreaterThanOrEqual(40);
    const box = (await note(page).boundingBox())!;
    expect(close.x + close.width).toBeLessThanOrEqual(box.x + box.width);
    expect(await note(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await note(page).screenshot({ path: test.info().outputPath("note.png") });
    await context.close();
  });
}
