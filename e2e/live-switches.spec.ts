import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { NEW_THEMES } from "../lib/every-theme";
import { demoExhbts } from "../lib/exhbt";
import { NEW_PAGES } from "../lib/home-switch";
import { legalUpdatedLabel } from "../lib/legal";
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
      // Two of these are kept, and this server's copy was made by the build, which had none of the switches. It is made again
      // within a minute. The live site keeps none: it draws each page as it is asked for.
      await expect.poll(async () => /class=\\?"gx[-" ]/.test(await (await request.get(path)).text()), { timeout: 80_000, intervals: [2_000] }).toBe(false);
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

  test("every page the build made once and keeps can be made again with the live site's settings", async ({ page, request }) => {
    // The build has no switches set, so a page can be fine there and read a cookie once a switch is on: Next then answers 500.
    // The live site keeps no copies, so everyone who asked got that. This server would go on handing out the build's copy, so
    // each page is made again here the way Next itself asks for it, with the build's own token.
    const { routes, preview } = JSON.parse(readFileSync(".next/prerender-manifest.json", "utf8")) as { routes: Record<string, { initialRevalidateSeconds: number | false }>; preview: { previewModeId: string } };
    const kept = Object.keys(routes).filter((r) => typeof routes[r]!.initialRevalidateSeconds === "number");
    expect(kept).toEqual(expect.arrayContaining(["/demo/small-planets", "/legal/privacy"]));
    const answers: Record<string, string> = {};
    for (const path of kept) {
      const res = await request.get(path, { headers: { "x-prerender-revalidate": preview.previewModeId }, maxRedirects: 0 });
      answers[path] = `${res.status()} ${res.headers()["x-nextjs-cache"]}`;
      // Asked for this way it is the kept page itself, whatever the new Home's switch says, and its button follows the live one.
      if (path === "/demo/small-planets") expect(await res.text()).toMatch(/ data-demo-note[\s\S]{0,1500}? href="[^"]*\/build"[\s\S]{0,500}?>Build your exhbt</);
    }
    expect(answers).toEqual(Object.fromEntries(kept.map((path) => [path, "200 REVALIDATED"])));
    // The example's kept pages are the ones from before the new Home. While it is on, the address answers with the new one, drawn for each request.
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
