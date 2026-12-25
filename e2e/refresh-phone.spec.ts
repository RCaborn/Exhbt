import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { FULL, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { tilePage } from "./fixtures/tiles/pages";
import { buildAhead, holdBack, withoutFinish } from "./helpers";
import { atRest, finger } from "./page-editor";
import { expect, fresh, inWords, lowContrast, settle, stateNow, test, valueAt, waitReady, waitSaved } from "./portfolio-editor";
import { bothDrawn, card, copy, line, lineAt, offer, openRefresh, pressPicture, said, showMe, view, waitingOn } from "./refresh-page";

/*
 * "Refresh your page" on a phone (decision 0055), on the touch project (a Pixel 7) and the iPhone: the line under a finger, what
 * there is to tap, and Look behind the three dots. The rest of it is e2e/refresh.spec.ts, with a mouse and the keyboard.
 */

test.skip(({ isMobile }) => !isMobile, "a phone's spec: the touch and iphone projects");

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/p/nobody", "/api/portfolio/put-away"]);
});

/** A page in an earlier look, with a photo and three projects. */
async function earlierPage(tag: string, look = "classic"): Promise<PortfolioFixture> {
  const f = await tilePage(fresh(FULL, tag).username, look, { power: 1, galaxies: 1, rota: 1 }, { hung: false });
  return { ...f, person: { ...f.person, photo: true } };
}

const bar = (page: Page) => page.getByRole("toolbar", { name: "Your exhbt" });
const pages = (page: Page) => view(page).locator(".pe-try-view");
const scrolled = (page: Page) => pages(page).evaluate((el) => Math.round(el.scrollTop));
const lines = (page: Page) => page.locator(".pe-refresh-lines");
/** The Look sheet, which a narrow window has behind the three dots. */
async function openLook(page: Page) {
  await bar(page).getByRole("button", { name: "More", exact: true }).tap();
  await page
    .getByRole("menuitem", { name: "Look", exact: true })
    .or(page.getByRole("dialog", { name: "More" }).getByRole("button", { name: "Look", exact: true }))
    .tap();
  await expect(page.getByRole("dialog", { name: "Your look" })).toBeVisible();
  await expect(lines(page)).toBeVisible();
  await atRest(page);
}

test("a finger moves the line by its pill and by the line itself, and an upright drag on either scrolls both pages", async ({ page }) => {
  await openRefresh(page, await earlierPage("rf-finger"));
  await showMe(page);
  // Astryx keeps a finger off a dialog until it has faded in, so a tap meant for the page behind does nothing to it.
  await atRest(page);
  const hand = await finger(page);
  const { width } = page.viewportSize()!;
  const box = (await view(page).locator(".pe-try-pill").boundingBox())!;
  const pillY = box.y + box.height / 2;
  type Spot = { x: number; y: number };
  /** One stroke. Safari's engine has no finger here that moves a pointer, so there it is the mouse. */
  const stroke = async (from: Spot, to: Spot) => {
    if (hand.native) {
      await hand.down(from.x, from.y);
      await hand.slide(from, to);
      return hand.up();
    }
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.up();
  };
  // By the pill, starting on a name, so the end of the stroke is no press on it. A hand is never quite level.
  await stroke({ x: box.x + 30, y: pillY }, { x: box.x + 30 - width * 0.2, y: pillY + 9 });
  await page.waitForTimeout(450);
  expect(await lineAt(page)).toBeCloseTo(30, 0);
  // By the line, clear of the pill.
  await stroke({ x: width * 0.3 + 12, y: 130 }, { x: width * 0.6 + 12, y: 139 });
  expect(await lineAt(page)).toBeCloseTo(60, 0);
  expect(await scrolled(page)).toBe(0);

  if (!hand.native) return;
  const [on, tops] = [width * 0.6, () => view(page).evaluate((v) => ["now", "new"].map((c) => Math.round(v.querySelector(`[data-copy="${c}"]`)!.getBoundingClientRect().top)))];
  await stroke({ x: on, y: pillY }, { x: on + 5, y: pillY - 240 });
  await expect.poll(() => scrolled(page), { message: "up, on the pill" }).toBeGreaterThan(150);
  const [a, b] = await tops();
  expect(a, "both pages, by as much").toBe(b);
  await stroke({ x: on, y: 130 }, { x: on + 5, y: 700 });
  await expect.poll(() => scrolled(page), { message: "down, on the line" }).toBe(0);
  expect(await lineAt(page), "and the line stayed").toBeCloseTo(60, 0);
});

test("by taps: the two ends of the line, a look, Use, and Undo on the message", async ({ page }) => {
  await openRefresh(page, await earlierPage("rf-taps"));
  const was = await stateNow(page);
  await offer(page).getByRole("button", { name: "Show me" }).tap();
  await bothDrawn(page);
  await expect(view(page).locator(".pe-try-does > p")).toHaveText("Anyone with your link will see it.");
  const pill = view(page).locator(".pe-try-pill");
  await pill.getByRole("button", { name: "All now", exact: true }).tap();
  await expect.poll(() => lineAt(page)).toBe(100);
  // Trying another look on brings the line back, as with it out of sight there would be nothing to see.
  await view(page).locator('[data-try="night2"]').tap();
  await bothDrawn(page, "night2");
  await expect.poll(() => lineAt(page)).toBe(50);
  await pill.getByRole("button", { name: "All Night", exact: true }).tap();
  await expect.poll(() => lineAt(page)).toBe(0);
  await expect(line(page)).toHaveAccessibleName("Compare your page now with Night");
  await view(page).getByRole("button", { name: "Use Night" }).tap();
  await expect(view(page)).toHaveCount(0);
  await expect(said(page, "Your new look is live.")).toBeVisible();
  expect(await valueAt(page, "arrangement.themeId")).toBe("night2");
  await waitSaved(page);
  const undo = page.getByRole("region", { name: "Notifications" }).getByRole("button", { name: "Undo", exact: true });
  expect((await undo.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);
  await undo.tap();
  await expect(said(page, "Your old look is back.")).toBeVisible();
  expect(await stateNow(page)).toEqual(was);
  await waitSaved(page);
});

test("a tap on the offer before any of our code is here is heard, and done once it can be", async ({ page }) => {
  await openRefresh(page, await earlierPage("rf-early"));
  const come = await holdBack(page, /\/_next\/static\/.*\.js/);
  await page.goto("/portfolio", { waitUntil: "commit" });
  await expect(page.locator("[data-first-run-stand-in] .pe-offer")).toBeVisible();
  await pressPicture(page, "show", "tap");
  expect(await waitingOn(page)).toEqual(["show"]);
  await come();
  await bothDrawn(page);
});

test("Not now says where it went, and it is there: behind the three dots, in Look. The browser\u2019s Back closes it", async ({ page }) => {
  await openRefresh(page, await earlierPage("rf-dots"));
  await offer(page).getByRole("button", { name: "Not now" }).tap();
  await expect(card(page)).toHaveCount(0);
  await expect(said(page, "The new looks are behind the three dots when you want them.")).toBeVisible();
  // The server has the answer, and so has the page.
  await expect.poll(() => valueAt(page, "arrangement.refresh.said")).toBe("later");
  const was = await stateNow(page);
  await openLook(page);
  await lines(page).getByRole("button", { name: /^New looks/ }).tap();
  await bothDrawn(page);
  await expect(page.getByRole("dialog", { name: "Your look" })).toHaveCount(0);
  await page.goBack();
  await expect(view(page)).toHaveCount(0);
  await waitReady(page);
  expect(new URL(page.url()).pathname).toBe("/portfolio");
  expect(await stateNow(page)).toEqual(was);
});

test("at 390, at 320 and on its side nothing is out of the window or behind the dock, a thumb can hit all of it, and the looks go along", async ({ page }) => {
  await openRefresh(page, await earlierPage("rf-widths"));
  /** What is under 44px tall or wide of these, or reaches out of the window, by name. */
  const wrong = (sel: string, within = "body") =>
    page.locator(within).evaluate(
      (root, s) =>
        [...root.querySelectorAll<HTMLElement>(s)]
          .filter((e) => e.getClientRects().length > 0)
          .map((e) => ({ is: (e.getAttribute("aria-label") ?? e.textContent ?? "").trim(), r: e.getBoundingClientRect() }))
          .filter(({ r }) => Math.min(r.width, r.height) < 43.5 || r.left < -0.5 || r.right > innerWidth + 0.5)
          .map(({ is, r }) => `${is}: ${Math.round(r.width)} by ${Math.round(r.height)} at ${Math.round(r.left)}`),
      sel,
    );
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 700 });
    await settle(page);
    expect(await wrong(".pe-offer, .pe-offer button"), `the offer at ${width}`).toEqual([]);
  }
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 700 });
    if (width === 390) await showMe(page);
    await settle(page);
    // No finger is heard until it has faded in (Astryx's dialogs), so a tap meant for what was there before does nothing.
    await atRest(page);
    expect(await wrong(".pe-try-bar, .pe-try-bar button, .pe-try-pill, .pe-try-pill button, .pe-try-dock, .pe-try-does button"), `the view at ${width}`).toEqual([]);
    expect(await pages(page).evaluate((el) => el.scrollWidth - el.clientWidth), `the pages at ${width}`).toBeLessThanOrEqual(0);
    const row = view(page).locator(".pe-try-looks");
    expect(await row.evaluate((el) => el.scrollWidth - el.clientWidth), `more looks than fit at ${width}`).toBeGreaterThan(20);
    expect(await row.evaluate((el) => Math.min(...[...el.children].filter((c) => c.matches("label")).map((c) => c.getBoundingClientRect().width))), "each look is as wide as a thumb").toBeGreaterThanOrEqual(43.5);
    // A tap on what shows of a look at the row's edge brings the row along, so the look after it can be seen and tapped as well.
    const { half, next, x, y } = await row.evaluate((el) => {
      el.scrollTo({ left: 0, behavior: "instant" });
      const edge = el.getBoundingClientRect().right;
      const all = [...el.querySelectorAll<HTMLElement>("[data-try]")];
      const at = all.findIndex((l) => l.getBoundingClientRect().right > edge + 1);
      const r = all[at]!.getBoundingClientRect();
      return { half: all[at]!.dataset.try!, next: all[at + 1]!.dataset.try!, x: (r.left + edge) / 2, y: r.top + 30 };
    });
    await expect(row.locator(`[data-try="${next}"]`)).not.toBeInViewport();
    await page.touchscreen.tap(x, y);
    await bothDrawn(page, half);
    await expect(row.locator(`[data-try="${half}"]`)).toBeInViewport({ ratio: 0.99 });
    await expect(row.locator(`[data-try="${next}"]`)).toBeInViewport({ ratio: 0.99 });
  }
  // On its side, and with a browser's own bars taking half a small phone: the pill stays clear of the dock, with this much of the pages to see.
  for (const [width, height, shows] of [
    [667, 375, 0.62],
    [568, 320, 0.55],
    [320, 460, 0.4],
  ] as const) {
    await page.setViewportSize({ width, height });
    await settle(page);
    expect(await wrong(".pe-try-bar, .pe-try-bar button, .pe-try-pill, .pe-try-pill button, .pe-try-dock, .pe-try-does button"), `the view at ${width} by ${height}`).toEqual([]);
    const [bar, pill, dock] = await view(page).evaluate((v) => [".pe-try-bar", ".pe-try-pill", ".pe-try-dock"].map((s) => v.querySelector(s)!.getBoundingClientRect().toJSON() as DOMRect));
    expect(pill!.top - bar!.bottom, `the pill is clear of the bar at ${width} by ${height}`).toBeGreaterThan(8);
    expect(dock!.top - pill!.bottom, `and of the dock at ${width} by ${height}`).toBeGreaterThan(8);
    expect((dock!.top - bar!.bottom) / (height - bar!.bottom), `how much of the pages shows at ${width} by ${height}`).toBeGreaterThan(shows);
    expect(dock!.bottom, `the dock is in the window at ${width} by ${height}`).toBeLessThanOrEqual(height);
  }
});

test("axe finds nothing at 320, in any of its states", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await openRefresh(page, await earlierPage("rf-axe", "studio"));
  await withoutFinish(page);
  // An iPhone's editor asks for no zoom, on purpose, and Safari lets a person zoom all the same (components/exhbt-editor/phone/noZoom.ts).
  const asked = (await page.evaluate(() => /iPhone/.test(navigator.userAgent))) ? ["meta-viewport"] : [];
  const check = async (where: string, topLayer?: string) => {
    await atRest(page);
    const axe = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]);
    const { violations } = await axe.disableRules(topLayer ? [...asked, "color-contrast"] : asked).analyze();
    expect(inWords(violations), where).toEqual([]);
    // axe can't see the top layer (e2e/portfolio-bar.spec.ts), so there the contrast is measured on its own surface.
    if (topLayer) expect(await lowContrast(page, topLayer), `${where}: contrast`).toEqual([]);
  };
  await check("the offer");
  await showMe(page);
  await check("the view");
  await view(page).getByRole("button", { name: "Use Plate" }).tap();
  await expect(said(page, "Your new look is live.")).toBeVisible();
  await check("the message with Undo");
  await openLook(page);
  await expect(lines(page).getByRole("listitem")).toHaveCount(2);
  await check("the Look sheet", ".pe-refresh-lines");
  await expect(copy(page, "now")).toHaveCount(0);
});
