import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { NEW_THEMES } from "../lib/every-theme";
import { demoExhbts } from "../lib/exhbt";
import { NEW_PAGES } from "../lib/home-switch";
import { LEGAL_UPDATED, legalUpdatedLabel } from "../lib/legal";
import { liveParts } from "./live-vars";
import { HOME, signUpToEditor } from "./portfolio-editor";

/*
 * What everyone gets on the live site: the parts wrangler.jsonc turns on, pinned here so that turning one on or off is done
 * twice, and then a finished build with exactly those settings and none of development's (the second server in
 * playwright.prod.config.ts). Every other spec turns a part on for its own browser.
 */

test("the live site has the start, the themes, the folder, stories, tiles, the new Home, opened job links and Refresh your page on, and new graphs, the planets and affiliates off", () => {
  expect(liveParts()).toEqual({ EXHBT_START: "on", EXHBT_THEMES: "on", EXHBT_FOLDER: "on", EXHBT_STORY: "on", EXHBT_TILES: "on", EXHBT_HOME: "on", EXHBT_OPENED: "on", EXHBT_REFRESH: "on" });
});

test.describe("The site as everyone gets it, with nothing of development's", () => {
  test.skip(!process.env.E2E_PROD, "only a production build has the live site's settings");

  const faults: string[] = [];
  test.beforeEach(({ page }) => {
    faults.length = 0;
    page.on("pageerror", (e) => faults.push(String(e)));
  });
  test.afterEach(() => expect(faults).toEqual([]));

  const words = async (page: Page, path: string) => {
    await page.goto(path);
    return (await page.locator("#main").innerText()).replace(/\s+/g, " ");
  };

  test("the health page says what is on", async ({ request }) => {
    for (const [part, says] of Object.entries({ start: "on", themes: "on", folder: "on", story: "on", tiles: "on", home: "on", graphs: "off", refresh: "on", opened: "on", affiliates: "off", planets: "off", portfolio: "page", editor: "page" })) {
      expect(await (await request.get(`/api/health?only=${part}`)).json(), part).toEqual({ [part]: says });
    }
  });

  test("a stranger gets the new pages, with today's charts and none of the new graphs", async ({ page, request }) => {
    test.setTimeout(240_000);
    for (const path of Object.keys(NEW_PAGES)) {
      const res = await page.goto(path);
      expect(res!.status(), path).toBe(200);
      await expect(page.locator(".front"), path).toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1 }), path).toHaveCount(1);
      // The engine's graphs and the story that runs into one wait for EXHBT_GRAPHS (lib/front/preview.ts).
      await expect(page.locator("[class*='gx-']"), path).toHaveCount(0);
      await expect(page.locator("[data-story]"), path).toHaveCount(0);
      await expect(page.getByText("Essays too."), path).toHaveCount(0);
    }
    for (const path of ["/login", "/login/new"]) {
      await page.goto(path);
      await expect(page.locator(".front-card"), path).toBeVisible();
    }
    await page.goto("/");
    await expect(page.getByRole("radiogroup", { name: "Look" }).getByRole("radio")).toHaveCount(NEW_THEMES.length);
    await expect(page.locator(".front-steps li").first()).toBeVisible();
    // The new pages' own addresses, and what development and the design lab have, aren't there.
    for (const path of ["/new", "/new/pricing", "/dev/home?switch=off", "/dev/front/home", "/admin/try"]) {
      expect([404, 307], path).toContain((await request.get(path, { maxRedirects: 0 })).status());
    }
  });

  test("the build keeps no page, so each one is drawn with the live site's settings", async ({ page, request }) => {
    // Next would make a kept page again on the live site for everyone who asks, and leave some of the Worker's memory behind each
    // time (decision 0064). It would also hold what the build saw, which had no switches set: a page that read a cookie once a
    // switch was on answered 500 for a day. Files are fine: robots.txt, the sitemap and the icons.
    const { routes, dynamicRoutes } = JSON.parse(readFileSync(".next/prerender-manifest.json", "utf8")) as { routes: Record<string, unknown>; dynamicRoutes: Record<string, unknown> };
    expect([...Object.keys(routes), ...Object.keys(dynamicRoutes)].filter((path) => !/\.(txt|xml|svg|png)$/.test(path))).toEqual([]);
    for (const path of Object.keys(LEGAL_UPDATED)) expect((await request.get(`/legal/${path}`, { maxRedirects: 0 })).status(), path).toBe(200);
    expect((await request.get("/there-is-no-such-page")).status()).toBe(404);
    for (const { slug } of demoExhbts) {
      const res = await page.goto(`/demo/${slug}?look=night2`);
      expect([res!.status(), res!.headers()["x-nextjs-cache"]], slug).toEqual([200, undefined]);
      await expect(page.locator(".front-example-page"), slug).toHaveAttribute("data-theme", "night2");
      // Told as its story, with today's bars: new graphs are off.
      await expect(page.locator("article [data-story]"), slug).toHaveCount(1);
      await expect(page.locator("article [data-part=story] [data-chart]"), slug).toHaveCount(1);
      await expect(page.locator("[class*='gx-']"), slug).toHaveCount(0);
      await expect(page.locator(".front-example-bar").getByRole("link", { name: "Get your own" }), slug).toHaveAttribute("href", /\/build$/);
    }
  });

  test("a name typed on Home opens the start with it", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("textbox", { name: "Your name" }).fill("Priya Shah");
    await page.locator(".front-name").getByRole("button", { name: "Build your exhbt" }).click();
    await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/build\?step=[a-z-]+$/);
    await expect(page.locator(".start")).toContainText("Priya Shah");
  });

  test("a new account's page starts on the new Exhbt, with the eight looks and no earlier ones, and can start from a folder", async ({ page }) => {
    await signUpToEditor(page, "live");
    await expect(page.locator(HOME).first()).toHaveAttribute("data-theme", "exhbt2");
    await page.getByRole("toolbar", { name: "Your exhbt" }).getByRole("button", { name: "Look" }).click();
    const menu = page.locator("[data-themes-menu]");
    await expect(menu.locator(".pe-theme")).toHaveCount(NEW_THEMES.length);
    await expect(menu.locator(".pe-earlier")).toHaveCount(0);
    await page.goto("/exhbts/new");
    await expect(page.locator('[data-way="folder"]')).toBeVisible();
    expect((await page.goto("/exhbts/new?start=folder"))!.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Start from a folder");
  });

  test("the privacy and cookie pages say what the start and the folder keep and send, from the day they went on", async ({ page }) => {
    test.setTimeout(240_000);
    const said: [path: string, lines: string[]][] = [
      ["/legal/privacy", ["If you start by building your exhbt: your name, the job or industry you want", "If you start from a folder, your browser sorts its files on your device.", "you check every one before you publish", `Last updated ${legalUpdatedLabel("privacy", true)}.`]],
      ["/legal/cookies", ["keeps your answers and the files you chose in this browser for up to 7 days", `Last updated ${legalUpdatedLabel("cookies", true)}.`]],
    ];
    for (const [path, lines] of said) {
      // These are kept too: the first to ask gets the copy the build made, and it is made again within a minute.
      await expect.poll(() => words(page, path), { message: path, timeout: 80_000, intervals: [2_000] }).toContain(lines[0]);
      const now = await words(page, path);
      for (const line of lines) expect(now, path).toContain(line);
    }
  });
});
