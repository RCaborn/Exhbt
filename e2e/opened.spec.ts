import type { Browser, BrowserContext, Page } from "@playwright/test";
import { W, SEE_OPENED, toldEmployer } from "../lib/opened/words";
import { NEW_THEMES } from "../lib/every-theme";
import { COUNCIL, NORTHFIELD, row, withLinks } from "./fixtures/job-links";
import { buildAhead } from "./helpers";
import { expect, openEditor, rail, seed, test, waitReady } from "./portfolio-editor";

/*
 * Job links that show when they've been opened (decision 0059), as a browser has it: which visits tell us, and what the
 * student is shown. Which of the requests are kept is e2e/opened-server.spec.ts's, and the words e2e/opened-rules.spec.ts's.
 */

declare global {
  interface Window {
    /** What the page has sent, and the tab put away or brought back, for these tests. */
    __sent: string[];
    __hidden: boolean;
  }
}

/** A page that says what it sends, with a clock the test moves. A browser driven by a program sends nothing, so these say they aren't one. */
async function reader(context: BrowserContext, { hidden = false, robot = false, asks = "" } = {}): Promise<Page> {
  const page = await context.newPage();
  await page.addInitScript(
    ([hidden, robot, asks]) => {
      if (!robot) Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false, configurable: true });
      if (asks === "dnt") Object.defineProperty(Navigator.prototype, "doNotTrack", { get: () => "1", configurable: true });
      if (asks === "gpc") Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { get: () => true, configurable: true });
      window.__hidden = hidden as boolean;
      Object.defineProperty(Document.prototype, "visibilityState", { get: () => (window.__hidden ? "hidden" : "visible"), configurable: true });
      window.__sent = [];
      const send = navigator.sendBeacon.bind(navigator);
      navigator.sendBeacon = (url, body) => {
        // Every page counts a view of itself with no name in it (/api/pv); that one is not ours.
        if (!String(url).includes("/api/pv")) window.__sent.push(`${String(url)} ${String(body)}`);
        return send(url, body);
      };
    },
    [hidden, robot, asks] as const,
  );
  await page.clock.install();
  return page;
}
const sent = (page: Page) => page.evaluate(() => window.__sent);
const putAway = (page: Page, hidden: boolean) =>
  page.evaluate((h) => {
    window.__hidden = h;
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);

/** Its page, with its scripts running: `goto` waits for public/opened.js, where it is asked for, and this for React to have taken the page over. */
async function arrive(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("[data-job-page]")).toBeVisible();
  await page.waitForFunction(() => Object.keys(document.querySelector("[data-job-page]")!).some((k) => k.startsWith("__reactFiber")));
}
/** The person moves the mouse over the page, twice: the first may only bring it in. */
async function move(page: Page) {
  await page.mouse.move(200, 200);
  await page.mouse.move(260, 240);
}

/** An admin, whose links are counted while the part is off for everyone, with it on for them. */
async function owner(page: Page, tag: string, { look = null as string | null, on = true } = {}) {
  const f = { ...withLinks(tag), look };
  await openEditor(page, f);
  expect((await page.request.get("/dev/admin?role=admin")).status()).toBe(200);
  if (on) {
    expect((await page.request.get("/dev/pages?set=opened", { maxRedirects: 0 })).status()).toBe(307);
    await page.reload();
    await waitReady(page);
  }
  return { path: `/p/${f.username}/northfield-analyst`, council: `/p/${f.username}/council-data`, username: f.username };
}
/** The fixture made the link a moment before its owner first looked, so where a browser has asked for the page it says only what is known. */
const NOT = /Not opened (yet|today)/;
const someoneElse = (browser: Browser, baseURL: string | undefined) => browser.newContext({ baseURL });

/** What the owner's page says of Northfield's link, read again until it says it. */
async function says(page: Page, words: RegExp) {
  await expect(async () => {
    await page.goto("/job-links/opened");
    await expect(page.getByRole("listitem").filter({ hasText: NORTHFIELD })).toContainText(words, { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
}

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/job-links/opened", `/job-links/${crypto.randomUUID()}`, "/p/nobody/nothing", "/dev/admin", "/dev/pages?set=off", "/dev/plan", "/api/opened"]);
});
test.beforeEach(() => void test.setTimeout(150_000));

test("an employer opens it: two seconds with a hand on the page, once, and the student sees when", async ({ page, browser, baseURL }) => {
  const { path } = await owner(page, "employer");
  await expect(row(page, new RegExp(`^${NORTHFIELD} Live Not opened yet$`))).toBeVisible();
  await rail(page).getByRole("link", { name: SEE_OPENED }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Copy a link, and see here when it’s opened");

  const employer = await someoneElse(browser, baseURL);
  const visitor = await reader(employer);
  await arrive(visitor, path);
  await expect(visitor.locator("[data-counted]")).toHaveText(toldEmployer("Maya"));
  await visitor.clock.runFor(1_500);
  await move(visitor);
  expect(await sent(visitor)).toEqual([]);
  await visitor.clock.runFor(600);
  expect(await sent(visitor)).toEqual([`${new URL("/api/opened", visitor.url()).href} ${JSON.stringify({ p: path })}`]);
  // Once: whatever they do next.
  await move(visitor);
  await visitor.clock.runFor(60_000);
  expect(await sent(visitor)).toHaveLength(1);
  // Nothing is left in their browser.
  expect(await employer.cookies()).toEqual([]);
  expect(await visitor.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);

  await says(page, /Opened today at \d\d:\d\d/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("One of your links was opened");

  // They open it again, within half an hour: one visit.
  await arrive(visitor, path);
  await visitor.clock.runFor(1_000);
  await move(visitor);
  await visitor.clock.runFor(2_500);
  expect(await sent(visitor)).toHaveLength(1);
  await visitor.waitForTimeout(500);
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: NORTHFIELD })).toHaveText(/Opened today at \d\d:\d\d(?!.*(twice|times))/);
  await employer.close();
});

test("the owner's own look at it isn't an opening, while they are logged in", async ({ page, context }) => {
  const { path } = await owner(page, "own");
  const own = await reader(context);
  await arrive(own, path);
  await own.clock.runFor(1_000);
  await move(own);
  await own.clock.runFor(12_000);
  // The page tells us as any page does, and the server leaves it out.
  expect(await sent(own)).toHaveLength(1);
  await own.waitForTimeout(700);
  await says(page, NOT);
});

test("ten seconds without a sign of a person, and time in a tab nobody is looking at isn't counted", async ({ page, browser, baseURL }) => {
  const { path } = await owner(page, "hidden");
  const employer = await someoneElse(browser, baseURL);
  const visitor = await reader(employer, { hidden: true });
  await arrive(visitor, path);
  await visitor.clock.runFor(120_000);
  expect(await sent(visitor)).toEqual([]);
  await putAway(visitor, false);
  await visitor.clock.runFor(6_000);
  await putAway(visitor, true);
  await visitor.clock.runFor(120_000);
  expect(await sent(visitor)).toEqual([]);
  await putAway(visitor, false);
  await visitor.clock.runFor(3_000);
  expect(await sent(visitor)).toEqual([]);
  // Going down the page by a script or a restored place is no sign; the ten seconds are.
  await visitor.evaluate(() => scrollTo(0, 400));
  expect(await sent(visitor)).toEqual([]);
  await visitor.clock.runFor(1_500);
  expect(await sent(visitor)).toHaveLength(1);
  await says(page, /Opened today at/);
  await employer.close();
});

test("a robot, a browser that asks not to be tracked and a press made by a script send nothing", async ({ page, browser, baseURL }) => {
  const { path } = await owner(page, "robot");
  const employer = await someoneElse(browser, baseURL);
  for (const kind of [{ robot: true }, { asks: "dnt" }, { asks: "gpc" }]) {
    const visitor = await reader(employer, kind);
    await arrive(visitor, path);
    await move(visitor);
    await visitor.clock.runFor(60_000);
    expect(await sent(visitor), JSON.stringify(kind)).toEqual([]);
    await visitor.close();
  }
  const scripted = await reader(employer);
  await arrive(scripted, path);
  await scripted.evaluate(() => ["pointerdown", "keydown", "wheel"].forEach((t) => document.body.dispatchEvent(new Event(t, { bubbles: true }))));
  await scripted.clock.runFor(5_000);
  expect(await sent(scripted)).toEqual([]);
  await scripted.close();

  // A robot that runs scripts and hides that it is driven still says what it is.
  const bot = await browser.newContext({ baseURL, userAgent: "Mozilla/5.0 (compatible; bingbot/2.0) Chrome/143.0.0.0 Safari/537.36" });
  const crawler = await reader(bot);
  await arrive(crawler, path);
  await crawler.clock.runFor(60_000);
  expect(await sent(crawler)).toHaveLength(1);
  await crawler.waitForTimeout(700);
  await says(page, NOT);
  await bot.close();
  await employer.close();
});

test("a page that isn't counted has no line, sends nothing and says views as before; the owner's preview is never counted", async ({ page, browser, baseURL }) => {
  const f = withLinks("plain");
  await openEditor(page, f);
  await expect(row(page, new RegExp(`^${NORTHFIELD} Live 0 views$`))).toBeVisible();
  await expect(rail(page).getByRole("link", { name: SEE_OPENED })).toHaveCount(0);
  expect((await page.request.get("/job-links/opened")).status()).toBe(404);
  const employer = await someoneElse(browser, baseURL);
  const visitor = await reader(employer);
  await arrive(visitor, `/p/${f.username}/northfield-analyst`);
  await expect(visitor.locator("[data-counted]")).toHaveCount(0);
  expect(await (await visitor.request.get(`/p/${f.username}/northfield-analyst`)).text()).not.toMatch(/opened\.js|data-counted|can see when this page/);
  await visitor.clock.runFor(1_000);
  await move(visitor);
  await visitor.clock.runFor(60_000);
  expect(await sent(visitor)).toEqual([]);
  await employer.close();
  // Nor the page the owner is drawn in the editor, where it is on for them.
  await page.request.get("/dev/admin?role=admin", { maxRedirects: 0 });
  await page.request.get("/dev/pages?set=opened", { maxRedirects: 0 });
  await page.reload();
  await waitReady(page);
  await row(page, new RegExp(`^${NORTHFIELD}`)).click();
  await expect(page.locator("[data-canvas=job]")).toBeVisible();
  await expect(page.locator("[data-counted]")).toHaveCount(0);
});

test("a link that is turned off, and one whose owner's plan has no job links, can't be opened or counted", async ({ page, browser, baseURL }) => {
  const { path, council, username } = await owner(page, "off");
  const employer = await someoneElse(browser, baseURL);
  const visitor = await reader(employer);
  await arrive(visitor, path);
  // While they have it open, it goes.
  await page.request.get("/dev/plan?plan=premium", { maxRedirects: 0 });
  await visitor.clock.runFor(1_000);
  await move(visitor);
  await visitor.clock.runFor(3_000);
  expect(await sent(visitor)).toHaveLength(1);
  await visitor.waitForTimeout(700);
  for (const p of [path, council]) expect((await visitor.request.get(p)).status(), p).toBe(404);
  await says(page, NOT);
  expect(username).toBeTruthy();
  await employer.close();
});

test("the employer's line is easy to read in every new look and an earlier one, starts where the foot does, and isn't printed", async ({ page, browser, baseURL }) => {
  const f = withLinks("looks");
  await openEditor(page, f);
  const employer = await someoneElse(browser, baseURL);
  const visitor = await employer.newPage();
  for (const look of [...NEW_THEMES.map((t) => t.id), "classic-ochre"]) {
    await seed(page, { ...f, look });
    expect((await page.request.get("/dev/admin?role=admin")).status()).toBe(200);
    for (const width of [390, 1440]) {
      await visitor.setViewportSize({ width, height: 900 });
      await visitor.goto(`/p/${f.username}/northfield-analyst`);
      const line = visitor.locator("[data-counted]");
      await expect(line).toHaveText(toldEmployer("Maya"));
      const { ratio, left, foot } = await line.evaluate((e) => {
        const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const rgba = (c: string) => {
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = c;
          ctx.fillRect(0, 0, 1, 1);
          return [...ctx.getImageData(0, 0, 1, 1).data];
        };
        const light = (c: number[]) => {
          const [r, g, b] = c.slice(0, 3).map((x) => (x / 255 <= 0.04045 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        let on: Element | null = e;
        while (on && rgba(getComputedStyle(on).backgroundColor)[3] !== 255) on = on.parentElement;
        const [a, b] = [light(rgba(getComputedStyle(e).color)), light(on ? rgba(getComputedStyle(on).backgroundColor) : [255, 255, 255])];
        return { ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), left: e.getBoundingClientRect().left, foot: e.previousElementSibling!.getBoundingClientRect().left };
      });
      expect(ratio, `${look} at ${width}`).toBeGreaterThanOrEqual(4.5);
      expect(left, `${look} at ${width}`).toBeCloseTo(foot, 0);
    }
    await visitor.emulateMedia({ media: "print" });
    await expect(visitor.locator("[data-counted]"), look).toBeHidden();
    await visitor.emulateMedia({ media: "screen" });
  }
  await employer.close();
});

test("Copy link is a ring on the day; a link's own page and the menu say it too; a link never copied comes last", async ({ page }) => {
  const { username } = await owner(page, "copied");
  await row(page, new RegExp(`^${COUNCIL}`)).click();
  await page.context().grantPermissions(["clipboard-write"]).catch(() => {});
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => {};
  });
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(async () => {
    await page.goto("/job-links/opened");
    const first = page.getByRole("listitem").filter({ hasText: /·/ }).first();
    await expect(first).toContainText(COUNCIL, { timeout: 2_000 });
    await expect(first).toContainText("You copied it today", { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await expect(page.locator("[data-fortnight]").first().locator("circle")).toHaveCount(1);
  await expect(page.getByText(W.how)).toBeVisible();
  await page.getByRole("link", { name: COUNCIL }).click();
  await expect(page.locator("[data-opened]")).toContainText("You copied it today");
  await expect(page.locator("#main")).not.toContainText("Views are counted without cookies");
  expect(username).toBeTruthy();
});

test("the privacy and cookie pages say what is kept, for how long, and what is not", async ({ page }) => {
  await page.goto("/legal/privacy");
  for (const line of [
    "When somebody opens a job link, we keep the time, so that the person who sent it can see it was opened.",
    "We keep nothing about who opened it: no name, no address and no cookie.",
    "We keep the times for a year, and delete them when the link is deleted.",
  ]) await expect(page.locator("#main, main").first()).toContainText(line);
  await expect(page.locator("body")).not.toContainText("nothing recorded about the visitor");
  await page.goto("/legal/cookies");
  await expect(page.locator("body")).toContainText("your log-in cookie lets us leave out your own visits");
});
