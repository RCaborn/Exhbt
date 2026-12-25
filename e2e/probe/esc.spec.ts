// A throwaway probe: why one press of Escape in Safari's engine once left the view open. Never kept.
import { test } from "@playwright/test";
import { FULL } from "../fixtures/portfolio-pages";
import { tilePage } from "../fixtures/tiles/pages";
import { buildAhead } from "../helpers";
import { fresh } from "../portfolio-editor";
import { bothDrawn, openRefresh, showMe, tryOn, view } from "../refresh-page";
test.describe.configure({ timeout: 200_000 });
test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/account", "/p/nobody"]);
});
for (let i = 0; i < 10; i++)
  test(`Escape after a look is picked, ${i}`, async ({ page }, info) => {
    const f = await tilePage(fresh(FULL, `esc${i}`).username, "classic", { power: 1, galaxies: 1, rota: 1, signs: 1 }, { hung: false });
    await openRefresh(page, { ...f, person: { ...f.person, photo: true } });
    await page.evaluate(() => {
      const log: string[] = ((window as unknown as { __log: string[] }).__log = []);
      const t0 = performance.now();
      const name = (t: EventTarget | null) => (t instanceof Element ? `${t.tagName.toLowerCase()}.${String(t.className).split(" ")[0]}${t.getAttribute("aria-label") ? `[${t.getAttribute("aria-label")}]` : ""}` : String(t));
      for (const ev of ["keydown", "keyup", "cancel", "close", "focusin", "focusout", "popstate", "toggle", "click", "pointerdown"])
        window.addEventListener(ev, (e) => log.push(`${Math.round(performance.now() - t0)} ${ev}${e instanceof KeyboardEvent ? ` ${e.key}` : ""} ${name(e.target)}${ev === "toggle" ? ` ${(e as ToggleEvent).newState}` : ""}`), true);
      window.addEventListener("keydown", (e) => setTimeout(() => log.push(`   prevented ${e.defaultPrevented}`)), true);
    });
    await showMe(page);
    if (i % 2) await tryOn(page, "night2");
    else {
      await view(page).locator('[data-try="night2"]').click();
      await bothDrawn(page, "night2");
    }
    const state = () => page.evaluate(() => ({
      active: document.activeElement?.outerHTML.slice(0, 90),
      layers: [...document.querySelectorAll("[popover], dialog[open], [role=tooltip]")].filter((e) => e.getClientRects().length > 0).map((e) => e.outerHTML.slice(0, 110)),
      log: (window as unknown as { __log: string[] }).__log.slice(-22),
      line: document.querySelector<HTMLInputElement>(".pe-try-pill input")?.value ?? null,
    }));
    const before = await state();
    await page.keyboard.press("Escape");
    let left = 1;
    for (let t = 0; t < 40 && left; t++) {
      await page.waitForTimeout(100);
      left = await view(page).count();
    }
    const after = await state();
    console.log(`### ${info.project.name} ${i}: ${left ? "STILL OPEN" : "closed"}${left ? `\nbefore ${JSON.stringify(before, null, 1)}\nafter ${JSON.stringify(after, null, 1)}` : ` active before: ${before.active}`}`);
  });
