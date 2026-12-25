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
    const place = () => page.evaluate(() => {
      const grips = [...document.querySelectorAll<HTMLElement>('[data-editor="portfolio"] button')].filter((b) => /^Drag /.test(b.getAttribute("aria-label") ?? "")).map((b) => ({ is: b.getAttribute("aria-label"), r: b.getBoundingClientRect() })).filter(({ r }) => r.width > 0);
      return grips.map(({ is, r }) => ({ is, x: r.x, y: r.y, w: r.width, h: r.height }));
    });
    const b = (await view(page).getByRole("button", { name: "Use Night" }).boundingBox())!;
    // In the new look the handle can be somewhere else, so it is found by putting the look on, reading its place and taking it back.
    const press = async (x: number, y: number) => (how === "a finger" ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    await press(b.x + 12, b.y + b.height / 2);
    await expect(view(page)).toHaveCount(0);
    await expect(said(page, "Your new look is live.")).toBeVisible();
    await settle(page);
    const grip = (await place()).map((g) => ({ ...g, l: Math.max(g.x, b.x + 4), r: Math.min(g.x + g.w, b.x + b.width - 4), t: Math.max(g.y, b.y + 3), u: Math.min(g.y + g.h, b.y + b.height - 3) })).find((g) => g.r > g.l && g.u > g.t);
    if (!grip) throw new Error(`no handle under the button: ${JSON.stringify(await place())} ${JSON.stringify(b)}`);
    const at = { x: (grip.l + grip.r) / 2, y: (grip.t + grip.u) / 2 };
    await page.getByRole("button", { name: "Undo", exact: true }).last().click();
    await expect(said(page, "Your page is back as it was.")).toBeVisible();
    await page.mouse.move(2, 300);
    // The offer has been answered, so the second time is from the Look menu, behind the three dots.
    await page.getByRole("toolbar", { name: "Your exhbt" }).getByRole("button", { name: "More", exact: true }).tap();
    await page.getByRole("menuitem", { name: "Look", exact: true }).or(page.getByRole("dialog", { name: "More" }).getByRole("button", { name: "Look", exact: true })).tap();
    await atRest(page);
    await page.locator(".pe-refresh-lines").getByRole("button").first().tap();
    await bothDrawn(page);
    await atRest(page);
    const again = view(page).locator('[data-try="night2"]');
    await again.scrollIntoViewIfNeeded();
    if (how === "a finger") await again.tap();
    else await again.click();
    await bothDrawn(page, "night2");
    await atRest(page);
    await press(at.x, at.y);
    await expect(view(page)).toHaveCount(0);
    await expect(said(page, "Your new look is live.")).toBeVisible();
    const under = await page.evaluate(({ x, y }) => {
      const all = document.elementsFromPoint(x, y).map((e) => e.closest("button")?.getAttribute("aria-label")).filter(Boolean);
      return [...new Set(all)];
    }, at);
    const tips: string[] = [];
    for (let i = 0; i < 12; i++) {
      tips.push(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[role="tooltip"]')].filter((t) => t.getClientRects().length > 0 && getComputedStyle(t).visibility !== "hidden").map((t) => t.textContent!.slice(0, 40)).join(" / ") || "-"));
      await page.waitForTimeout(250);
    }
    console.log(`### ${test.info().project.name}, ${how}: pressed ${Math.round(at.x)},${Math.round(at.y)}; under it ${JSON.stringify(under)}; tooltips ${JSON.stringify([...new Set(tips)])}`);
  });
