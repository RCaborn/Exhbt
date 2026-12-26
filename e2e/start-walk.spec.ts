import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { uniqueEmail } from "./helpers";
import { connection, field, go, heading, kept, open, PHONE, ready, SIZES, switchOn, uniqueLink, wall } from "./start";

/**
 * The whole start as a new person meets it (decision 0045): from an empty /build, signed out, to their own exhbt, with
 * nothing put in for them. Whatever goes wrong on the page is written to the console, so one line there fails it.
 */

const REPORT = join(__dirname, "fixtures", "report-with-chart.pdf");
const done = (page: Page) => page.getByRole("heading", { name: /^Here’s your exhbt/ });

/** Everything the page complained of. Safari also notes, as an error, that it doesn't know a setting an Android phone's keyboard needs. */
function listen(page: Page) {
  const heard: string[] = [];
  page.on("pageerror", (e) => heard.push(`PAGE ERROR ${e.name}: ${e.message} | ${e.stack}`));
  page.on("requestfailed", (r) => console.log("FAILED", r.method(), r.url(), r.failure()?.errorText));
  const SAFARI = 'Viewport argument key "interactive-widget" not recognized and ignored.';
  page.on("console", (m) => m.type() === "error" && m.text() !== SAFARI && heard.push(`${m.text()} ${m.location().url}`));
  return heard;
}

/** From an empty page to the link in the email. */
async function emailed(page: Page, link: string) {
  await open(page);
  await page.locator("#start-name").fill("Alex McNeil");
  await go(page).click();
  await expect(heading(page, "Where are you heading?")).toBeVisible();
  await page.locator("[data-choice=heading-data]").click();
  await go(page).click();
  await expect(heading(page, "What are you studying?")).toBeVisible();
  await page.locator("#start-subject").fill("Physics");
  await page.keyboard.press("Tab");
  await page.locator("[data-choice^=year-]").first().click();
  await go(page).click();
  await expect(heading(page, "Add one piece of work")).toBeVisible();
  await page.locator("input[data-pick=file]").setInputFiles(REPORT);
  await expect(page.locator(".start-file").first()).toHaveAttribute("data-status", "ready", { timeout: 60_000 });
  await go(page).click();
  await expect(heading(page, /link/i)).toBeVisible();
  await field(page).fill(link);
  await expect(page.locator("#start-link-said")).toContainText("Nobody has it", { timeout: 20_000 });
  await go(page).click();
  await page.locator("#start-email").fill(uniqueEmail("walk"));
  await go(page).click();
  const there = page.locator('a[href*="/auth/dev"]');
  await expect(there).toBeVisible({ timeout: 30_000 });
  return (await there.getAttribute("href"))!;
}
/** From an empty page to their exhbt being built, by the emailed link. */
const walk = async (page: Page, link: string) => page.goto(await emailed(page, link));

test.beforeAll(async ({ request }) => {
  test.setTimeout(420_000);
  await ready(request, ["/api/exhbts/draft", "/api/files/upload-url", "/auth/dev", "/portfolio"]);
});
test.beforeEach(async ({ context }, info) => {
  test.setTimeout(240_000);
  await context.setExtraHTTPHeaders(connection(info));
  await switchOn(context);
});

for (const [on, viewport] of SIZES)
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`nothing goes wrong from an empty page to their exhbt, on ${on}${reducedMotion === "reduce" ? ", with less motion" : ""}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion });
      const heard = listen(page);
      // Slow enough to see the numbers in their file marked while it is written.
      await page.route("**/api/exhbts/draft", (route) => route.continue({ postData: JSON.stringify({ ...(route.request().postDataJSON() as object), notes: "stand-in: slow" }) }));
      const link = uniqueLink("walk");
      await walk(page, link);
      // The numbers are marked as the build opens, on both.
      await expect(page.locator(".start-leaf > i").first()).toBeAttached({ timeout: 30_000 });
      await expect(done(page)).toBeVisible({ timeout: 90_000 });
      await expect(wall(page)).toContainText(`${link}.exhbt.co.uk`);
      await go(page).click();
      await expect(page.getByText("Only you can see it for now.")).toBeVisible();
      await go(page).click();
      await expect(page).toHaveURL(/\/portfolio/, { timeout: 60_000 });
      await expect(page.getByText("Alex McNeil").first()).toBeAttached({ timeout: 60_000 });
      expect(heard).toEqual([]);
    });
  }

test("the link opens a new tab, and the one they left says so until the end, then leads to their exhbt", async ({ page, context }) => {
  await page.setViewportSize(PHONE);
  const href = await emailed(page, uniqueLink("left"));
  const tab = await context.newPage();
  await tab.setViewportSize(PHONE);
  await tab.goto(href);
  await expect(heading(page, "You’ve carried on in another tab")).toBeVisible({ timeout: 30_000 });
  await expect(done(tab)).toBeVisible({ timeout: 90_000 });
  await go(tab).click();
  await expect(tab.getByText("Only you can see it for now.")).toBeVisible();
  await go(tab).click();
  await expect(tab).toHaveURL(/\/portfolio/, { timeout: 60_000 });
  // The start's own address leads to their exhbt from now on. The page there is slow to come, so that anything the start
  // would write on the way out is written: nothing is.
  await context.route("**/portfolio", async (route) => {
    await new Promise((r) => setTimeout(r, 1_000));
    await route.continue();
  });
  for (const path of ["/build", "/build?step=name"]) {
    await tab.goto(path);
    await expect(tab).toHaveURL(/\/portfolio/, { timeout: 60_000 });
    expect(await kept(tab)).toBeNull();
  }
  // The answers have gone from the browser, and from the tab they left, which asks nobody their name again.
  await expect(wall(page)).not.toContainText("Alex McNeil");
  await expect(heading(page, "You’ve carried on in another tab")).toBeVisible();
  await go(page).click();
  await expect(page).toHaveURL(/\/portfolio/, { timeout: 60_000 });
  await expect(page.getByText("Alex McNeil").first()).toBeAttached({ timeout: 60_000 });
});

test("cut off in the middle of the build, it says so, carries on, and nothing else goes wrong", async ({ page, context }) => {
  await page.setViewportSize(PHONE);
  const heard = listen(page);
  let held: (() => void) | null = null;
  await page.route("**/api/exhbts/draft", async (route) => {
    if (held) return route.continue();
    // The first try is cut with the connection.
    await new Promise<void>((r) => (held = r));
    await route.abort("internetdisconnected");
  });
  await walk(page, uniqueLink("cut"));
  await expect.poll(() => !!held, { timeout: 90_000 }).toBe(true);
  await context.setOffline(true);
  held!();
  await expect(page.getByText("You’re offline. We’ll carry on when you’re back.").first()).toBeVisible({ timeout: 20_000 });
  await context.setOffline(false);
  await expect(done(page)).toBeVisible({ timeout: 90_000 });
  // The browser writes a line of its own for each request that couldn't leave. Safari's words for it are the second, and cut off, it counts its own memory (blob:) too.
  expect(heard.filter((line) => !/^Failed to load resource: (?:net::ERR_INTERNET_DISCONNECTED|WebKit encountered an internal error (?:blob:|http:\/\/localhost))/.test(line))).toEqual([]);
});
