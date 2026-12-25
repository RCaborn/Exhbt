// A throwaway probe: how long the view takes to open, and a picked look to be drawn. Never kept.
import { test, type Page } from "@playwright/test";
import { FULL } from "../fixtures/portfolio-pages";
import { tilePage } from "../fixtures/tiles/pages";
import { buildAhead } from "../helpers";
import { fresh, settle } from "../portfolio-editor";
import { bothDrawn, offer, openRefresh, view } from "../refresh-page";
test.describe.configure({ timeout: 240_000 });
test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/account", "/p/nobody", "/api/portfolio/put-away"]);
});
const watch = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __m: Record<string, number>; __gaps: number[]; __t0: number };
    w.__m = {};
    w.__gaps = [];
    addEventListener("pointerdown", () => ((w.__m = {}), (w.__gaps = []), (w.__t0 = performance.now())), true);
    const mark = (k: string) => (w.__m[k] ??= Math.round(performance.now() - w.__t0));
    let last = performance.now();
    const beat = () => {
      const now = performance.now();
      if (now - last > 34) w.__gaps.push(Math.round(now - last));
      last = now;
      const v = document.querySelector("[data-refresh-view]");
      if (v?.matches("[open]")) mark("open");
      if (document.querySelector('[data-copy="now"]')) mark("theirs");
      const n = document.querySelector('[data-copy="new"]');
      if (n) mark(`new ${n.getAttribute("data-theme")}`);
      const c = document.querySelector<HTMLInputElement>(".pe-try-looks input:checked");
      if (c) mark(`picked ${c.value}`);
      requestAnimationFrame(beat);
    };
    beat();
  });
const read = (page: Page) => page.evaluate(() => ({ at: (window as unknown as { __m: object }).__m, "longest frames": (window as unknown as { __gaps: number[] }).__gaps.sort((a, b) => b - a).slice(0, 5) }));
for (const slow of [1, 4, 6])
  for (const [w, h] of [[390, 844], [1440, 900]] as const)
    test(`speed ${slow}x at ${w}`, async ({ page, browserName }, info) => {
      test.skip(browserName !== "chromium" && slow > 1);
      await page.setViewportSize({ width: w, height: h });
      const f = await tilePage(fresh(FULL, "speed").username, "classic", { power: 1, galaxies: 1, rota: 1, signs: 1 }, { hung: false });
      await openRefresh(page, { ...f, person: { ...f.person, photo: true } });
      await settle(page);
      await page.waitForTimeout(1500);
      if (slow > 1) await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: slow });
      await watch(page);
      const box = (await offer(page).getByRole("button", { name: "Show me" }).boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await bothDrawn(page);
      await page.waitForTimeout(1200);
      const out = [`show me ${JSON.stringify(await read(page))}`];
      for (const id of ["field", "night2", "drawing", "plate"]) {
        await view(page).locator(`[data-try="${id}"]`).scrollIntoViewIfNeeded();
        const b = (await view(page).locator(`[data-try="${id}"]`).boundingBox())!;
        await page.mouse.click(Math.min(b.x + b.width / 2, w - 30), b.y + b.height / 2);
        await bothDrawn(page, id);
        await page.waitForTimeout(900);
        out.push(`pick ${id} ${JSON.stringify(await read(page))}`);
      }
      console.log(`### ${info.project.name} ${w} wide, ${slow} times slower\n${out.join("\n")}`);
    });
