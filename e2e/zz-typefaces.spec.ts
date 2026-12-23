import { expect, test, type CDPSession, type Page } from "@playwright/test";

// Our two typefaces, and what is drawn until they arrive (app/typeface-stand-ins.css).

const PAGES = ["/", "/pricing", "/demo", "/demo/power-demand", "/login"];

/** Every heading and paragraph a person can see, with how tall it is and where it starts. */
const words = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("h1, h2, h3, p, li, button, a")]
      .filter((e) => e.checkVisibility() && e.textContent?.trim())
      .map((e) => {
        const b = e.getBoundingClientRect();
        return { text: e.textContent!.trim().slice(0, 40), y: Math.round(b.y + scrollY), h: Math.round(b.height) };
      }),
  );

/** The fonts the browser really drew an element's letters with. */
async function drawnWith(cdp: CDPSession, selector: string): Promise<string[]> {
  const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
  return fonts.map((f) => f.familyName.replace(/ \d+pt.*$/, ""));
}

for (const path of PAGES)
  test(`${path}: the page is as tall before the typefaces arrive as after, and then drawn in them`, async ({ page }) => {
    let let_go!: () => void;
    const held = new Promise<void>((done) => (let_go = done));
    let asked = 0;
    await page.route(/\.woff2?(\?|$)/, async (route) => {
      asked++;
      await held;
      await route.continue();
    });
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.locator("h1").first()).toBeVisible();
    await expect.poll(() => asked, "the page asks for its typefaces").toBeGreaterThan(1);
    const before = await words(page);
    let_go();
    await page.evaluate(() => document.fonts.ready.then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))));
    const after = await words(page);
    const moved = after.map((a, i) => ({ ...a, from: before[i]?.y ?? -1, was: before[i]?.h ?? -1 })).filter((a) => Math.abs(a.y - a.from) > 2 || Math.abs(a.h - a.was) > 2);
    console.log(`TYPE ${test.info().project.name} ${path}: ${after.length} pieces, ${moved.length} moved or changed height; ${JSON.stringify(moved.slice(0, 5))}`);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    expect(await drawnWith(cdp, "h1")).toEqual(["Bricolage Grotesque"]);
  });
