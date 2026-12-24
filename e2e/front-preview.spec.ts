import { expect, test, type Page } from "@playwright/test";
import { NEW_PAGES } from "../lib/home-switch";
import { passFor, TRY_HOME_COOKIE } from "../lib/try-first";

/*
 * What a founder meets on the live site before the new public pages are on for everyone (decisions 0051 and 0054): the
 * finished pages, with the graph engine's graphs and the eight new themes, while EXHBT_HOME, EXHBT_GRAPHS and EXHBT_THEMES
 * are all off (lib/front/preview.ts). Only a production build is the live site, so these run from
 * playwright.prod.config.ts, whose server has none of the three set. Everywhere else they are skipped.
 */

const ADDRESSES = Object.keys(NEW_PAGES) as (keyof typeof NEW_PAGES)[];
const NEW = /class="front(?:-auth)?"/;
const THEMES = ["Exhbt", "Plate", "Drawing", "Night", "Ledger", "Field", "Logbook", "Gallery"];

test.describe("The new public pages before anyone else has them, with nothing of development's", () => {
  test.skip(!process.env.E2E_PROD, "only a production build is the live site");

  const faults: string[] = [];
  test.beforeEach(({ page }) => {
    faults.length = 0;
    page.on("pageerror", (e) => faults.push(String(e)));
  });
  test.afterEach(() => expect(faults).toEqual([]));

  /** As a founder gets there: the link on /admin/try has a pass in it, and the page puts it away. */
  const enter = async (page: Page, path: string) => {
    await page.goto(`${path}?pass=${encodeURIComponent(await passFor("home"))}`);
    expect(new URL(page.url()).search).toBe("");
  };

  test("a stranger gets today's pages, and the new pages' own addresses aren't there", async ({ page, request }) => {
    for (const path of [...ADDRESSES, "/login", "/login/new"]) {
      const res = await request.get(path);
      expect([res.status(), NEW.test(await res.text())], path).toEqual([200, false]);
    }
    for (const path of ["/new", "/new/pricing", "/dev/home?switch=on", "/dev/front/home"]) expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
    expect(await (await request.get("/api/health?only=home")).json()).toEqual({ home: "off" });
    await page.goto("/");
    await expect(page.locator(".front")).toHaveCount(0);
  });

  test("a founder's pass opens every page finished, with the graphs and the eight themes", async ({ page }) => {
    await enter(page, "/");
    const pass = (await page.context().cookies()).find((c) => c.name === TRY_HOME_COOKIE);
    expect(pass).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });

    // Home: the graph on the first screen, the winter to drag, and the new themes to press.
    await expect(page.locator(".front")).toHaveCount(1);
    await expect(page.locator(".front-plot svg").first()).toBeAttached();
    await expect(page.getByRole("slider", { name: "Week of the winter" })).toBeVisible();
    const looks = page.getByRole("radiogroup", { name: "Look" }).getByRole("radio");
    expect((await looks.evaluateAll((l) => l.map((r) => r.getAttribute("aria-label") ?? (r as HTMLInputElement).labels?.[0]?.textContent ?? ""))).map((n) => n.split(/,| [A-Z][a-z]+ plan/)[0]!.trim())).toEqual(THEMES);

    // The example: every theme in the row, and a graph from the engine in the project.
    await page.goto("/demo");
    await expect(page.getByRole("navigation", { name: "Look", exact: true }).getByRole("link")).toHaveCount(THEMES.length);
    await expect(page.locator(".front svg [class*='gx-']").first()).toBeAttached();

    for (const path of ADDRESSES) {
      const res = await page.goto(path);
      expect([res!.status(), res!.headers()["cache-control"]], path).toEqual([200, "private, no-store"]);
      await expect(page.locator(".front"), path).toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1 }), path).toHaveCount(1);
    }
    for (const path of ["/login", "/login/new"]) {
      await page.goto(path);
      await expect(page.locator(".front-card"), path).toBeVisible();
    }
    // It is this browser's alone: everyone else still has it off.
    expect(await (await page.request.get("/api/health?only=home")).json()).toEqual({ home: "off" });
  });

  test("while the start is off, nothing leads to it", async ({ page }) => {
    await enter(page, "/");
    await expect(page.getByRole("textbox", { name: "Your name" })).toHaveCount(0);
    const build = page.getByRole("main").getByRole("link", { name: "Build your exhbt" });
    expect(await build.count()).toBeGreaterThan(0);
    for (const link of await build.all()) await expect(link).toHaveAttribute("href", /\/portfolio$/);
    expect((await page.request.get("/build", { maxRedirects: 0 })).status()).toBe(404);
  });
});
