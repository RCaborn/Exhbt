import { expect, test, type Browser, type Page } from "@playwright/test";
import { AS_IT_WAS, asItWas } from "./as-it-was";
import { buildAhead } from "./helpers";
import { settle } from "./page-editor";

/*
 * The frame round every app and marketing page (docs/briefs/appeal/2a-shell.md, step 2): the header drawn by
 * Astryx's TopNav, its phone menu Astryx's MobileNav. These are the six things Astryx's AppShell could have
 * broken, kept as tests on the frame as built:
 *   1. the document scrolls, and nothing in the frame is a scroll container;
 *   2. on a marketing page the site header stays in view as glass and covers nothing a person is sent to (decision
 *      0043); in the app it scrolls away (decision 0031: only an editor's bar sticks);
 *   3. on an exhbt's edit page the editor's bar sits at the top of the window after a scroll;
 *   4. one skip link a keyboard can reach, which lands in the one main landmark;
 *   5. a phone gets the logo and the Menu button in the server's HTML, with no laptop row, and the header's box
 *      does not change as the page hydrates;
 *   6. marketing pages stay static: that one is the build's route table, not a browser test.
 *
 * What the trial of AppShell found (26 Nov 2026), and what components/site/shell.css does about it:
 *   1 held with height="auto". 2 and 3 failed as it came: it pins its header, which then sat over the editor's
 *   bar, so the header is unpinned, and marketing pages pin their own (.site-float). 4 failed: it draws a second skip link and its own main region, so its link is
 *   hidden and #main is the first thing in its main. 5 failed with its own phone mode on: it decides phone or
 *   laptop in a script, and a phone gained an "Open navigation" button on hydration, so mobileNav is off and the
 *   header's CSS switches. 6 held: the marketing pages that were static are static.
 */

const PHONE = { width: 390, height: 844 };

/** The header's box and what in it can be seen, read as soon as the page's HTML is in. */
async function headerNow(page: Page) {
  return page.evaluate(() => {
    const banner = document.querySelector("[role=banner], header")!;
    const b = banner.getBoundingClientRect();
    const seen = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
    };
    const main = banner.querySelector('nav[aria-label="Main"]');
    const menu = [...banner.querySelectorAll("button")].find((el) => el.textContent?.trim() === "Menu");
    const logo = banner.querySelector('a[aria-label="Exhbt home"]');
    return {
      box: [b.x, b.y, b.width, b.height].map((n) => Math.round(n)),
      row: main ? seen(main) : false,
      menu: menu ? seen(menu) : false,
      logo: logo ? seen(logo) : false,
    };
  });
}

/** The bar itself: its box, the blur behind it (its glass is on ::before), its own ground, and whether its ends are round. */
const bar = (page: Page) =>
  page.locator(".site-nav").evaluate((el) => {
    const s = getComputedStyle(el);
    const glass = getComputedStyle(el, "::before");
    const r = el.getBoundingClientRect();
    return {
      box: { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) },
      blur: glass.content === "none" ? "none" : glass.getPropertyValue("backdrop-filter") || glass.getPropertyValue("-webkit-backdrop-filter") || "none",
      // How far the glass runs on past the bar's foot, where it is cut off, so words under its edge are soft.
      past: glass.content === "none" ? 0 : -parseFloat(glass.bottom) - parseFloat(glass.marginBottom),
      ground: s.backgroundColor,
      round: parseFloat(s.borderTopLeftRadius) >= r.height / 2,
    };
  });

async function signedIn(browser: Browser, username: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`/dev/portfolio?username=${username}&plan=premium&count=1`);
  await page.goto(`/auth/dev?email=${username}@example.com&next=/exhbts`);
  await expect(page.getByRole("heading", { level: 1, name: "Your projects" })).toBeVisible();
  return { context, page };
}

const fresh = (tag: string) => `${tag}${Math.random().toString(36).slice(2, 8)}`;

test.describe("the frame", () => {
  // Built first, so the first test into the app isn't timed on how long a cold server takes to build it.
  test.beforeAll(async ({ request }) => {
    test.setTimeout(600_000);
    await buildAhead(request, ["/what-is-an-exhbt", "/login"]);
  });

  test("the document scrolls, and nothing between the page and the window scrolls on its own", async ({ page }) => {
    await page.goto("/what-is-an-exhbt");
    const before = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 1500);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
    const scrollers = await page.evaluate(() => {
      const found: string[] = [];
      for (let el = document.getElementById("main")?.parentElement; el && el !== document.documentElement; el = el.parentElement) {
        const y = getComputedStyle(el).overflowY;
        if (y === "auto" || y === "scroll") found.push(el.tagName + (el.className ? `.${String(el.className).split(" ")[0]}` : ""));
      }
      return found;
    });
    expect(scrollers).toEqual([]);
  });

  test("in the app the site header scrolls away with the page", async ({ page }) => {
    await asItWas(page);
    await page.setViewportSize({ width: 1280, height: 500 });
    await page.goto("/login");
    // The page is short, so it is given room to scroll.
    await page.getByRole("main").evaluate((el) => ((el as HTMLElement).style.minHeight = "2000px"));
    await page.evaluate(() => window.scrollTo(0, 600));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
    expect(await page.getByRole("banner").evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
    expect(await bar(page)).toMatchObject({ blur: "none" });
  });

  for (const [name, size, box, radius, past] of [
    ["a laptop", { width: 1440, height: 900 }, { x: 96, y: 12, width: 1248, height: 60 }, true, 14],
    ["a small laptop", { width: 1024, height: 768 }, { x: 16, y: 12, width: 992, height: 60 }, true, 14],
    ["a phone", PHONE, { x: 0, y: 0, width: 390, height: 60 }, false, 27],
  ] as const)
    test(`on a marketing page the header stays in view as glass, on ${name}`, async ({ page }) => {
      await asItWas(page);
      await page.setViewportSize(size);
      for (const path of ["/what-is-an-exhbt", "/pricing"]) {
        await page.goto(path);
        await page.evaluate(() => window.scrollTo(0, 700));
        await expect.poll(() => page.evaluate(() => window.scrollY), path).toBeGreaterThan(200);
        const b = await bar(page);
        expect(b.box, path).toEqual(box);
        expect(b.blur, path).toBe("blur(9px) saturate(1.7)");
        expect(b.ground, `${path}: nothing of the bar's own over the glass`).toBe("rgba(0, 0, 0, 0)");
        expect(b.past, path).toBe(past);
        expect(b.round, path).toBe(radius);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBe(0);
      }
    });

  test("on the narrowest phones, and zoomed to 400%, the whole logo shows beside Menu and Account", async ({ page }) => {
    await asItWas(page);
    await page.goto(`/auth/dev?email=narrow-${Math.random().toString(36).slice(2, 8)}@example.com&next=/account`);
    for (const path of ["/account", "/pricing"])
      for (const width of [320, 344, 360]) {
        await page.setViewportSize({ width, height: 700 });
        await page.goto(path);
        const right = (part: Element) => part.getBoundingClientRect().right;
        const logo = await page.getByRole("banner").getByRole("link", { name: /exhbt/i }).first().evaluate(right);
        const menu = (await page.getByRole("banner").getByRole("button", { name: "Menu" }).boundingBox())!;
        expect(menu.x, `${path} at ${width}`).toBeGreaterThanOrEqual(logo);
        const ends = await page.getByRole("banner").locator(".site-nav-end").evaluate(right);
        expect(ends, `${path} at ${width}`).toBeLessThanOrEqual(width);
      }
  });

  test("the glass that runs on past the bar and the dock never makes a page scroll sideways", async ({ page }) => {
    for (const path of ["/", "/pricing"]) {
      await page.goto(path);
      for (const width of [1024, 1152, 1280, 1366, 1536]) {
        await page.setViewportSize({ width, height: 800 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${path} at ${width}`).toBe(0);
      }
    }
  });

  test("the header that stays covers neither a heading jumped to nor what a keyboard reaches", async ({ page }) => {
    await asItWas(page);
    for (const size of [{ width: 1440, height: 900 }, PHONE]) {
      await page.setViewportSize(size);
      for (const path of ["/#gaps-example", "/universities#contact", "/pricing#premium"]) {
        await page.goto(path);
        await expect.poll(() => page.evaluate(() => window.scrollY), path).toBeGreaterThan(200);
        const foot = (await bar(page)).box;
        const top = () => page.evaluate(() => document.querySelector(location.hash)!.getBoundingClientRect().top);
        await expect.poll(top, `${path} at ${size.width}`).toBeGreaterThanOrEqual(foot.y + foot.height);
        await expect.poll(top, `${path} at ${size.width}`).toBeLessThan(foot.y + foot.height + 60);
      }
      // The bar's own controls are always in view, so the focus going to one leaves the page where it is.
      const before = await page.evaluate(() => window.scrollY);
      await page.getByRole("banner").getByRole("link", { name: "Log in" }).focus();
      expect(await page.evaluate(() => window.scrollY), `the bar's own link at ${size.width}`).toBe(before);
      // Backwards from the foot of the page, where what is reached comes in at the top.
      await page.goto("/what-is-an-exhbt");
      await page.getByRole("contentinfo").getByRole("link").last().focus();
      for (let i = 0; i < 24; i++) {
        await page.keyboard.press("Shift+Tab");
        const under = await page.evaluate(() => {
          const el = document.activeElement!;
          const nav = document.querySelector(".site-nav")!;
          // The skip link sits over the bar on purpose.
          if (el === document.body || nav.contains(el) || el.matches('[href="#main"]')) return null;
          const r = el.getBoundingClientRect();
          return r.width > 1 && r.top < nav.getBoundingClientRect().bottom && r.bottom > 0 ? el.textContent : null;
        });
        expect(under, `Shift+Tab ${i + 1} at ${size.width}`).toBeNull();
      }
    }
  });

  test("the focus going from one of the bar's own links to another leaves the page where it is", { tag: "@safari" }, async ({ page }) => {
    await asItWas(page);
    await page.goto("/pricing");
    await page.evaluate(() => window.scrollTo({ top: 700, behavior: "instant" }));
    await page.getByRole("banner").getByRole("link", { name: "Pricing" }).focus();
    for (const step of ["the first link", "Tab", "Shift+Tab"]) {
      if (step !== "the first link") await page.keyboard.press(step);
      // Safari scrolls to what has the focus a moment after it moves.
      await settle(page);
      expect(await page.evaluate(() => [document.activeElement!.closest(".site-nav") !== null, window.scrollY]), step).toEqual([true, 700]);
    }
  });

  test("in a window too short to give it room, the marketing header scrolls away", async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 420 });
    await page.goto("/pricing");
    await page.evaluate(() => window.scrollTo(0, 700));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
    expect(await page.getByRole("banner").evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
  });

  test("on an exhbt's edit page the editor's bar sticks to the top and the site header does not", async ({ browser }) => {
    const { context, page } = await signedIn(browser, fresh("shelled"));
    await page.locator('a[href$="/edit"]').first().click();
    await page.waitForURL(/\/exhbts\/[0-9a-f-]{36}\/edit$/);
    const bar = page.locator("[data-editor] [data-topbar]");
    await expect(bar).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 800));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
    await expect.poll(() => bar.evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBe(0);
    expect(await page.getByRole("banner").evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
    await context.close();
  });

  test("one skip link, reached first by Tab, lands in the one main landmark", async ({ page }) => {
    for (const path of ["/pricing", "/login"]) {
      await page.goto(path);
      await expect(page.getByRole("main"), path).toHaveCount(1);
      await expect(page.getByRole("link", { name: /skip to/i }), path).toHaveCount(1);
      await page.keyboard.press("Tab");
      const skip = page.getByRole("link", { name: "Skip to content" });
      await expect(skip, path).toBeFocused();
      await page.keyboard.press("Enter");
      const inMain = await page.evaluate(() => {
        const main = document.querySelector("main, [role=main]");
        return !!main && !!document.activeElement && main.contains(document.activeElement);
      });
      expect(inMain, path).toBe(true);
    }
  });
});

test.describe("the header on a phone, before and after scripts", () => {
  for (const who of ["signed out", "signed in"] as const) {
    test.describe("as it was", () => {
      test.use({ storageState: AS_IT_WAS });
      test(`${who}: the server's HTML has the logo and the Menu button, and no laptop row`, async ({ browser }) => {
        const username = fresh("shellphone");
        let cookies: Awaited<ReturnType<ReturnType<Page["context"]>["cookies"]>> = [];
        if (who === "signed in") {
          const { context } = await signedIn(browser, username);
          cookies = await context.cookies();
          await context.close();
        }
        const path = who === "signed in" ? "/account" : "/pricing";
        const noScript = await browser.newContext({ viewport: PHONE, javaScriptEnabled: false });
        await noScript.addCookies(cookies);
        const bare = await noScript.newPage();
        await bare.goto(path);
        const html = await headerNow(bare);
        expect(html).toMatchObject({ logo: true, menu: true, row: false });
        await noScript.close();

        const withScript = await browser.newContext({ viewport: PHONE });
        await withScript.addCookies(cookies);
        const page = await withScript.newPage();
        await page.goto(path, { waitUntil: "networkidle" });
        expect(await headerNow(page)).toEqual(html);
        await withScript.close();
      });
    });
  }

  test("at 1440 the row is in the server's HTML and the Menu button is not shown", async ({ browser }) => {
    const noScript = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
    const page = await noScript.newPage();
    await page.goto("/pricing");
    expect(await headerNow(page)).toMatchObject({ logo: true, menu: false, row: true });
    await noScript.close();
  });
});
