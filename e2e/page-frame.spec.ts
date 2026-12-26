import { expect, test, type Page } from "@playwright/test";
import { buildRoadmap, uniqueEmail, waitForResult } from "./helpers";

// One content line for the signed-in pages (decision 0033, brief 2b): each page's heading and its content start
// where the header's logo starts, at three widths, in one of two measures; the page does not scroll sideways and
// has one h1.

const enc = encodeURIComponent;
const WIDTHS = [1440, 1024, 390];

async function signIn(page: Page, opts: { admin?: boolean; plan?: string; next?: string } = {}) {
  const email = uniqueEmail("frame");
  await page.goto(`/auth/dev?email=${enc(email)}&next=/exhbts`);
  if (opts.plan) await page.goto(`/dev/plan?plan=${opts.plan}&next=/account`);
  if (opts.admin) await page.goto(`/dev/admin?role=admin&next=/account`);
}

/** The left edge of the first thing inside the page's own content, past the header and the footer. */
async function edges(page: Page) {
  // The logo's own picture, inside the home link: its left edge is the header's.
  const logoLeft = await page.getByRole("link", { name: "Exhbt home" }).first().locator("svg, img").first().evaluate((el) => el.getBoundingClientRect().left);
  return page.evaluate((logoLeft) => {
    const h1 = document.querySelector<HTMLElement>("h1");
    const frame = document.querySelector<HTMLElement>(".page-body");
    const first = frame?.firstElementChild as HTMLElement | null;
    const rect = (el: Element | null | undefined) => (el ? el.getBoundingClientRect() : null);
    const text = (el: HTMLElement | null) => {
      if (!el) return null;
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect().left;
    };
    return {
      logo: logoLeft,
      h1: text(h1),
      first: rect(first)?.left ?? null,
      h1Count: document.querySelectorAll("h1").length,
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
    };
  }, logoLeft);
}

async function check(page: Page, url: string, width: number, label: string) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(url);
  await expect(page.locator("h1")).toHaveCount(1);
  const e = await edges(page);
  expect(e.logo, `${label} @${width}: logo`).not.toBeNull();
  expect(Math.abs((e.h1 ?? -99) - (e.logo ?? 0)), `${label} @${width}: h1 ${e.h1} vs logo ${e.logo}`).toBeLessThanOrEqual(1);
  if (e.first !== null) expect(Math.abs(e.first - (e.logo ?? 0)), `${label} @${width}: content ${e.first} vs logo ${e.logo}`).toBeLessThanOrEqual(1);
  expect(e.scrollW, `${label} @${width}: scrolls sideways`).toBeLessThanOrEqual(e.clientW);
}

test.describe("The page frame", () => {
  test("account, billing, saved ideas and the roadmaps share the header's left edge", async ({ page }) => {
    await signIn(page, { plan: "premium" });
    await buildRoadmap(page, { role: "Junior data analyst" });
    await waitForResult(page);
    for (const w of WIDTHS) {
      await check(page, "/account", w, "account");
      await check(page, "/account/billing", w, "billing");
      await check(page, "/roadmap", w, "roadmaps");
      await check(page, "/roadmap/saved", w, "saved ideas");
    }
  });

  test("admin and its accounts page share it too", async ({ page }) => {
    await signIn(page, { admin: true });
    // Seeded as admin.spec seeds them, so the overview's tables have rows (a wide table must scroll in its own box, not
    // push the page sideways), and one seeded account's own page is checked as well.
    const tag = `pf${Date.now().toString(36)}c`;
    expect((await page.request.get(`/dev/admin?seed=${tag}`)).ok()).toBe(true);
    const account = `/admin/accounts/${enc(`dev-seed-${tag}-3@example.com`)}`;
    for (const w of WIDTHS) {
      await check(page, "/admin?range=all", w, "admin");
      await check(page, "/admin/numbers?range=all", w, "admin numbers");
      await check(page, "/admin/accounts", w, "admin accounts");
      await check(page, account, w, "an admin account");
      await check(page, "/admin/try", w, "try what's next");
    }
  });

  test("a page that fills the window keeps the footer just under it", async ({ page }) => {
    await signIn(page, { plan: "max" });
    for (const [width, height] of [[1440, 900], [820, 1180], [640, 900], [390, 844], [320, 640]]) {
      await page.setViewportSize({ width, height });
      for (const url of ["/exhbts/new", "/roadmap/new"]) {
        await page.goto(url);
        await expect(page.locator("h1")).toHaveCount(1);
        const at = await page.evaluate(() => {
          const head = document.querySelector(".astryx-app-shell-header")!.getBoundingClientRect(), fill = document.querySelector("[class*='--site-head']")!;
          return { said: parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--site-head")) * 16, head: head.height, least: parseFloat(getComputedStyle(fill).minHeight), high: innerHeight };
        });
        expect(Math.abs(at.said - at.head), `${url} @${width}: the header is ${at.head}px high and the page reckons with ${at.said}`).toBeLessThanOrEqual(0.5);
        expect(Math.abs(at.least + at.head - at.high), `${url} @${width}: page and header fill the window`).toBeLessThanOrEqual(0.5);
      }
    }
  });

  test("the two measures are the two widths and nothing else", async ({ page }) => {
    await signIn(page, { plan: "premium" });
    await page.setViewportSize({ width: 1440, height: 900 });
    const width = async (url: string) => {
      await page.goto(url);
      return page.locator("[data-measure] > div").first().evaluate((el) => Math.round(el.getBoundingClientRect().width));
    };
    const form = await width("/account");
    const list = await width("/roadmap/saved");
    expect(form).toBe(44 * 16);
    expect(list).toBe(64 * 16);
  });
});
