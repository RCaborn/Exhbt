// A throwaway probe: what the browser makes of the first stroke of a finger on the pill. Never kept.
import type { Page } from "@playwright/test";
import { FULL, type PortfolioFixture } from "../fixtures/portfolio-pages";
import { tilePage } from "../fixtures/tiles/pages";
import { buildAhead } from "../helpers";
import { atRest, finger } from "../page-editor";
import { expect, fresh, test } from "../portfolio-editor";
import { lineAt, lineSeenAt, openRefresh, showMe, view } from "../refresh-page";

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/p/nobody"]);
});
async function earlierPage(tag: string): Promise<PortfolioFixture> {
  const f = await tilePage(fresh(FULL, tag).username, "classic", { power: 1, galaxies: 1, rota: 1 }, { hung: false });
  return { ...f, person: { ...f.person, photo: true } };
}
async function listen(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __log: string[] };
    w.__log = [];
    const t0 = performance.now();
    const name = (t: EventTarget | null) => (t instanceof Element ? `${t.tagName.toLowerCase()}.${String((t as HTMLElement).className?.toString?.() ?? "").split(" ").filter((c) => c.startsWith("pe-") || c.startsWith("astryx-")).join(".")}` : String(t));
    for (const on of ["pointerdown", "pointermove", "pointerup", "pointercancel", "gotpointercapture", "lostpointercapture", "touchstart", "touchend", "touchcancel", "click", "scroll", "contextmenu"])
      window.addEventListener(on, (e) => {
        const p = e as PointerEvent;
        w.__log.push(`${Math.round(performance.now() - t0)} ${on} ${name(e.target)} ${p.clientX === undefined ? "" : `${p.clientX.toFixed(0)},${p.clientY.toFixed(0)}`} id ${p.pointerId ?? ""} ${p.pointerType ?? ""} line ${document.querySelector<HTMLElement>(".pe-try-moves")?.style.transform}`);
      }, { capture: true, passive: true });
    const long = new PerformanceObserver((l) => l.getEntries().forEach((x) => w.__log.push(`${Math.round(x.startTime - t0)} LONG TASK ${Math.round(x.duration)}ms`)));
    long.observe({ entryTypes: ["longtask"] });
  });
}
for (const [how, wait] of [["at once", 0], ["at rest", 1], ["at once", 0], ["after a second", 1000], ["at once", 0]] as const)
  test(`finger, ${how} ${Math.random().toString(36).slice(2, 5)}`, async ({ page }) => {
    await openRefresh(page, await earlierPage(`rf-pr${wait}${Math.random().toString(36).slice(2, 5)}`));
    await showMe(page);
    if (wait === 1) await atRest(page);
    else if (wait) await page.waitForTimeout(wait);
    await listen(page);
    const hand = await finger(page);
    const { width } = page.viewportSize()!;
    const box = (await view(page).locator(".pe-try-pill").boundingBox())!;
    const y = box.y + box.height / 2;
    const under = await page.evaluate(([px, py]) => document.elementFromPoint(px!, py!)?.outerHTML.slice(0, 200), [box.x + 30, y]);
    const state = await page.evaluate(() => `opacity ${getComputedStyle(document.querySelector(".pe-try-window")!).opacity}; touch-action ${[...document.querySelectorAll(".pe-try-pill, .pe-try-pill *")].map((e) => getComputedStyle(e).touchAction).join(",")}; toasts ${document.querySelectorAll("[data-astryx-toast], .astryx-toast").length}`);
    await hand.down(box.x + 30, y);
    await hand.slide({ x: box.x + 30, y }, { x: box.x + 30 - width * 0.2, y: y + 9 });
    await hand.up();
    await page.waitForTimeout(450);
    const [value, seen] = [await lineAt(page), await lineSeenAt(page)];
    console.log(`\n===== ${how}: box ${JSON.stringify(box)} of ${width}; under ${under}; ${state}; line ${value}, seen at ${seen}\n${(await page.evaluate(() => (window as unknown as { __log: string[] }).__log)).join("\n")}`);
    expect(value).toBeCloseTo(30, 0);
  });
