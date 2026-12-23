import { sparseFixture } from "./fixtures/portfolio-pages";
import { HOME, expect, fresh, openEditor, settle, test, waitReady } from "./portfolio-editor";

// Scratch: does the page move as the loading view gives way, on a built copy? Every frame is looked at.
for (const n of [1]) {
  test(`where the home page stands, frame by frame ${n}`, async ({ page }) => {
    const f = fresh(sparseFixture("x", null), "standin");
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    const asked: string[] = [];
    page.on("request", (r) => void (r.resourceType() === "script" && console.log(`STANDIN script ${decodeURIComponent(r.url().split("/_next/")[1] ?? r.url())}`)));
    await page.route(/PortfolioEditor/, async (route) => {
      asked.push(route.request().url().split("/").pop()!.slice(0, 90));
      await held;
      await route.continue();
    });
    await page.addInitScript((home) => {
      const w = window as unknown as { seen: string[] };
      w.seen = [];
      let last = "", el: Element | null = null, copies = 0;
      const look = () => {
        const all = document.querySelectorAll(home), e = all[0] ?? null;
        if (e !== el) { el = e; if (e) copies++; }
        const r = e?.getBoundingClientRect();
        const parts = [...document.querySelectorAll(`${home} :is(h1, h2, p, dl, header, [data-intro], [data-section], [data-avatar], [data-card], footer)`)].map((x) => `${x.tagName}${x.getAttribute("data-section") ?? ""}:${Math.round(x.getBoundingClientRect().height)}`).join(" ");
        const now = `parts=${parts} fonts=${document.fonts.status} n=${all.length} copy=${copies} top=${r ? r.y + scrollY : "-"} h=${r ? Math.round(r.height) : "-"} loading=${document.querySelector("[data-loading]") ? 1 : 0} ready=${document.querySelector("[data-ready=true]") ? 1 : 0}`;
        if (now !== last) { last = now; w.seen.push(`${Math.round(performance.now())}ms ${now}`); }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }, HOME);
    await openEditor(page, f, { wait: false });
    await expect(page.locator('[data-editor="portfolio"][data-loading]').locator(HOME)).toBeVisible();
    await settle(page);
    const one = await page.evaluate((home) => { const e = document.querySelector(home)!; return [e.isConnected, e.getBoundingClientRect().y + scrollY]; }, HOME);
    const two = await page.locator(HOME).evaluate((e) => [e.isConnected, e.getBoundingClientRect().y + window.scrollY]);
    await page.waitForTimeout(1500);
    const three = await page.locator(HOME).evaluate((e) => [e.isConnected, e.getBoundingClientRect().y + window.scrollY]);
    release();
    await waitReady(page);
    await settle(page);
    const four = await page.locator(HOME).evaluate((e) => [e.isConnected, e.getBoundingClientRect().y + window.scrollY]);
    console.log(`STANDIN ${n} held=${JSON.stringify(asked)} one=${one} two=${two} three=${three} four=${four}`);
    for (const l of await page.evaluate(() => (window as unknown as { seen: string[] }).seen)) console.log(`STANDIN ${n}   ${l}`);
  });
}
