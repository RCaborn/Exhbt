import { expect, test } from "@playwright/test";
import { buildAhead } from "./helpers";

/*
 * The header over the new public pages (components/front/Frame.tsx, decision 0051), by the rules the old one was held to
 * (e2e/shell.spec.ts): its links stand apart and on the screen at every width, and as it stays in view it covers neither
 * the part of a page an address jumps to nor what a keyboard reaches.
 */

const PAGES = ["/", "/pricing", "/what-is-an-exhbt", "/how-to-read-an-exhbt", "/universities", "/demo", "/demo/power-demand", "/login", "/login/new", "/start"];
const BAR = "header.front-bar";

test.beforeAll(async ({ request }) => {
  test.setTimeout(300_000);
  await buildAhead(request, PAGES);
});

test("from the smallest phone to a wide screen its links stand apart and inside the window, and no page goes sideways", async ({ page }) => {
  test.setTimeout(180_000);
  for (const path of PAGES) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    for (const width of [320, 344, 360, 390, 768, 820, 1023, 1024, 1152, 1280, 1366, 1536, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      const { seen, sideways } = await page.evaluate((bar) => {
        const links = [...document.querySelectorAll<HTMLElement>(`${bar} :is(a, button)`)].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest("[popover]"));
        return {
          seen: links.map((e) => ({ name: e.getAttribute("aria-label") ?? e.textContent!.trim(), left: e.getBoundingClientRect().left, right: e.getBoundingClientRect().right })).sort((a, b) => a.left - b.left),
          sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      }, BAR);
      expect(sideways, `${path} at ${width}`).toBe(0);
      // The page our ads lead to has one action, so its header holds the logo and nothing else.
      if (path === "/start") expect(seen, `${path} at ${width}`).toHaveLength(1);
      else expect(seen.length, `${path} at ${width}`).toBeGreaterThan(1);
      for (const [i, link] of seen.entries()) {
        expect(link.left, `${path} at ${width}: ${link.name}`).toBeGreaterThanOrEqual(i ? seen[i - 1]!.right - 0.5 : 0);
        expect(link.right, `${path} at ${width}: ${link.name}`).toBeLessThanOrEqual(width + 0.5);
      }
    }
  }
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }])
  test.describe(`at ${viewport.width}`, () => {
    test.use({ viewport });

    test("an address that jumps to a part of a page stops with the part clear of it", async ({ page }) => {
      for (const path of ["/universities#contact", "/pricing#free", "/pricing#premium", "/pricing#max", "/how-to-read-an-exhbt#checks", "/how-to-read-an-exhbt#not-checked"]) {
        await page.goto(path);
        const to = page.locator(new URL(page.url()).hash);
        await expect(to, path).toBeInViewport();
        await expect.poll(() => to.evaluate((e, bar) => Math.round(e.getBoundingClientRect().top - document.querySelector(bar)!.getBoundingClientRect().bottom), BAR), { message: path }).toBeGreaterThanOrEqual(0);
      }
    });

    test("going back up a page by keyboard, nothing that has the focus is under it", async ({ page }) => {
      test.setTimeout(180_000);
      for (const path of PAGES) {
        await page.goto(path);
        await page.locator("footer").last().getByRole("link").last().focus();
        for (let i = 0; i < 60; i++) {
          await page.keyboard.press("Shift+Tab");
          const at = await page.evaluate(async (bar) => {
            // Where it comes to rest: a page can still be on its way there.
            for (let was = NaN; was !== scrollY; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))) was = scrollY;
            const e = document.activeElement!, head = document.querySelector(bar)!;
            if (e === document.body || head.contains(e)) return "the top";
            const [b, h] = [e.getBoundingClientRect(), head.getBoundingClientRect()];
            return b.width > 1 && getComputedStyle(head).position !== "static" && b.top < h.bottom && b.bottom > 0 ? `“${e.textContent!.trim().slice(0, 40)}”, ${Math.round(b.top)} to ${Math.round(b.bottom)}, is under it, as far down as ${Math.round(h.bottom)}` : null;
          }, BAR);
          if (at === "the top") break;
          expect(at, path).toBeNull();
        }
      }
    });
  });
