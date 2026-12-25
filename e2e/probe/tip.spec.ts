// A throwaway probe: what is under a finger, and under a mouse, once Use has closed the view. Never kept.
import { test } from "@playwright/test";
import { FULL } from "../fixtures/portfolio-pages";
import { tilePage } from "../fixtures/tiles/pages";
import { buildAhead } from "../helpers";
import { atRest } from "../page-editor";
import { expect, fresh, settle } from "../portfolio-editor";
import { bothDrawn, openRefresh, said, showMe, view } from "../refresh-page";
test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/p/nobody", "/api/portfolio/put-away"]);
});
for (const how of ["a finger", "a mouse"])
  test(`Use Night with ${how}`, async ({ page }) => {
    const f = await tilePage(fresh(FULL, "tip").username, "classic", { power: 1, galaxies: 1, rota: 1, signs: 1 }, { hung: false });
    await openRefresh(page, { ...f, person: { ...f.person, photo: true } });
    await showMe(page);
    await atRest(page);
    const night = view(page).locator('[data-try="night2"]');
    await night.scrollIntoViewIfNeeded();
    if (how === "a finger") await night.tap();
    else await night.click();
    await bothDrawn(page, "night2");
    await atRest(page);
    const b = (await view(page).getByRole("button", { name: "Use Night" }).boundingBox())!;
    const at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    if (how === "a finger") await page.touchscreen.tap(at.x, at.y);
    else await page.mouse.click(at.x, at.y);
    await expect(view(page)).toHaveCount(0);
    await expect(said(page, "Your new look is live.")).toBeVisible();
    await settle(page);
    // The handle is put right where the press was, whatever this page's own heights are.
    const under = await page.evaluate(({ x, y }) => {
      const grip = document.querySelector<HTMLElement>('[aria-label^="Drag My work"], [aria-label*="My work"][aria-label*="Drag"], [data-grip]');
      const r = grip?.getBoundingClientRect();
      const e = document.elementFromPoint(x, y);
      return { at: [Math.round(x), Math.round(y)], grip: r ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] : null, under: e?.closest("button")?.getAttribute("aria-label") ?? e?.tagName };
    }, at);
    const tips: string[] = [];
    for (let i = 0; i < 12; i++) {
      tips.push(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[role="tooltip"]')].filter((t) => t.getClientRects().length > 0 && getComputedStyle(t).visibility !== "hidden").map((t) => t.textContent!.slice(0, 40)).join(" / ") || "-"));
      await page.waitForTimeout(250);
    }
    console.log(`### ${test.info().project.name}, ${how}: ${JSON.stringify(under)} tooltips ${JSON.stringify([...new Set(tips)])}`);
  });
