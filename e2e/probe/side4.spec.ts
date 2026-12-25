// A throwaway probe. Never kept.
import { test, type Page } from "@playwright/test";
import { FULL } from "../fixtures/portfolio-pages";
import { tilePage } from "../fixtures/tiles/pages";
import { buildAhead } from "../helpers";
import { fresh, settle } from "../portfolio-editor";
import { bothDrawn, openRefresh, press, showMe, view } from "../refresh-page";
test.describe.configure({ timeout: 240_000 });
test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/account", "/p/nobody"]);
});
const mine = async (tag: string) => {
  const f = await tilePage(fresh(FULL, tag).username, "classic", { power: 1, galaxies: 1, rota: 1, signs: 1 }, { hung: false });
  return { ...f, person: { ...f.person, photo: true } };
};
const at = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement!;
    return `${a.tagName.toLowerCase()} ${a.getAttribute("aria-label") ?? a.textContent?.trim().slice(0, 30) ?? ""} ${a.getAttribute("type") ?? ""}`;
  });
test("where Tab goes", async ({ page }, info) => {
  test.skip(/iphone/.test(info.project.name));
  await openRefresh(page, await mine("tabgoes"));
  await showMe(page);
  const said = [`opened: ${await at(page)}`];
  await press(view(page).locator(".pe-try-pill"), "All now");
  said.push(`pressed All now: ${await at(page)}`);
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Shift+Tab");
    said.push(`shift tab: ${await at(page)}`);
  }
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    said.push(`tab: ${await at(page)}`);
  }
  console.log(`### ${info.project.name}\n${said.join("\n")}`);
});
for (const [i, width] of [390, 320, 390, 320, 390, 320].entries())
  test(`the row, ${i} at ${width}`, async ({ page }, info) => {
    test.skip(!/iphone/.test(info.project.name));
    await page.setViewportSize({ width, height: 700 });
    await openRefresh(page, await mine(`rowgoes${i}`));
    await showMe(page);
    await settle(page);
    for (let go = 0; go < 4; go++) {
      const { half, x, y } = await view(page).locator(".pe-try-looks").evaluate((el) => {
        const w = window as unknown as { __log: string[]; __t0: number };
        w.__log = [];
        el.scrollTo({ left: 0, behavior: "instant" });
        w.__t0 = performance.now();
        const now = () => Math.round(performance.now() - w.__t0);
        if (!(el as HTMLElement).dataset.watched) {
          (el as HTMLElement).dataset.watched = "1";
          const real = el.scrollTo.bind(el);
          (el as unknown as { scrollTo: unknown }).scrollTo = (o: ScrollToOptions) => {
            w.__log.push(`${Math.round(performance.now() - w.__t0)} scrollTo ${JSON.stringify(o)} from ${el.scrollLeft}`);
            real(o);
          };
          for (const ev of ["scroll", "scrollend"]) el.addEventListener(ev, () => w.__log.push(`${Math.round(performance.now() - w.__t0)} ${ev} ${el.scrollLeft}`));
          for (const ev of ["focusin", "touchstart", "touchend", "click", "change"]) document.addEventListener(ev, (e) => w.__log.push(`${Math.round(performance.now() - w.__t0)} ${ev} ${(e.target as Element).tagName}`), true);
          let last = performance.now();
          const beat = () => {
            const t = performance.now();
            if (t - last > 60) w.__log.push(`${Math.round(t - w.__t0)} nothing drawn for ${Math.round(t - last)}`);
            last = t;
            requestAnimationFrame(beat);
          };
          beat();
        }
        void now;
        const edge = el.getBoundingClientRect().right;
        const all = [...el.querySelectorAll<HTMLElement>("[data-try]")];
        const r = all.find((l) => l.getBoundingClientRect().right > edge + 1)!;
        const b = r.getBoundingClientRect();
        return { half: r.dataset.try!, x: (b.left + edge) / 2, y: b.top + 30 };
      });
      await page.touchscreen.tap(x, y);
      await bothDrawn(page, half);
      await page.waitForTimeout(1500);
      const end = await view(page).locator(".pe-try-looks").evaluate((el, h) => {
        const on = el.querySelector<HTMLElement>(`[data-try="${h}"]`)!;
        return { left: el.scrollLeft, wanted: Math.max(0, on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2), most: el.scrollWidth - el.clientWidth, log: (window as unknown as { __log: string[] }).__log };
      }, half);
      const short = Math.abs(end.left - Math.min(end.wanted, end.most)) > 2;
      console.log(`### ${info.project.name} ${i}.${go} at ${width}: ${half} ${short ? "STOPS SHORT" : "there"} ${end.left} of ${end.wanted} (most ${end.most})\n${short || go === 0 ? end.log.join("\n") : ""}`);
      // Back to the first look, for another go.
      await view(page).locator('[data-try="plate"]').evaluate((l) => l.querySelector("input")!.click());
      await bothDrawn(page, "plate");
      await page.waitForTimeout(500);
    }
  });
