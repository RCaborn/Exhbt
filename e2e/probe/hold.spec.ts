// A throwaway probe: a tap inside the half second the view takes to fade in, and one after it. Never kept.
import { test } from "@playwright/test";
import { FULL } from "../fixtures/portfolio-pages";
import { tilePage } from "../fixtures/tiles/pages";
import { buildAhead } from "../helpers";
import { atRest } from "../page-editor";
import { fresh, settle } from "../portfolio-editor";
import { bothDrawn, offer, openRefresh, view } from "../refresh-page";
test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });
test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/p/nobody", "/api/portfolio/put-away"]);
});
for (const when of ["at once", "at rest"])
  test(`a tap ${when}`, async ({ page }) => {
    const f = await tilePage(fresh(FULL, "hold").username, "classic", { power: 1, galaxies: 1, rota: 1, signs: 1 }, { hung: false });
    await openRefresh(page, { ...f, person: { ...f.person, photo: true } });
    await settle(page);
    await page.evaluate(() => {
      const w = window as unknown as { __open: number; __heard: string[] };
      w.__heard = [];
      const look = () => {
        if (document.querySelector("[data-refresh-view][open]")) w.__open = performance.now();
        else requestAnimationFrame(look);
      };
      look();
      for (const ev of ["touchstart", "click", "change"]) addEventListener(ev, (e) => w.__heard.push(`${ev} on ${(e.target as Element).tagName} ${Math.round(performance.now() - w.__open)} ms after it opened${e.defaultPrevented ? ", stopped" : ""}`), true);
    });
    const show = (await offer(page).getByRole("button", { name: "Show me" }).boundingBox())!;
    await page.touchscreen.tap(show.x + show.width / 2, show.y + show.height / 2);
    await bothDrawn(page);
    if (when === "at rest") await atRest(page);
    const b = (await view(page).locator('[data-try="field"]').boundingBox())!;
    await page.evaluate(() => ((window as unknown as { __heard: string[] }).__heard.length = 0));
    await page.touchscreen.tap(b.x + 20, b.y + 30);
    await page.waitForTimeout(1500);
    const got = await page.evaluate(() => [document.querySelector<HTMLInputElement>(".pe-try-looks input:checked")!.value, ...(window as unknown as { __heard: string[] }).__heard]);
    console.log(`### ${when}: ${got.join(" | ")}`);
  });
