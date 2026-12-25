// A throwaway: what becomes of the messages after Undo, moment by moment. Never kept.
import { test, type Page } from "@playwright/test";
import { FULL } from "./fixtures/portfolio-pages";
import { tilePage } from "./fixtures/tiles/pages";
import { buildAhead } from "./helpers";
import { expect, fresh, waitSaved } from "./portfolio-editor";
import { openRefresh, press, showMe, view } from "./refresh-page";

test.describe.configure({ mode: "parallel" });
test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/p/nobody"]);
});
async function watch(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { log: string[]; t0: number };
    w.log = [];
    w.t0 = performance.now();
    const at = () => Math.round(performance.now() - w.t0);
    let was = "";
    const rows = () =>
      [...document.querySelectorAll<HTMLElement>("[data-toast-id]")]
        .map((r) => {
          const c = r.querySelector<HTMLElement>(".astryx-toast");
          return `${r.dataset.toastId} "${(c?.innerText || c?.textContent || "").replace(/\s+/g, " ").trim()}" inline=${c?.style.visibility || "-"} seen=${c ? getComputedStyle(c).visibility : "-"} rows=${getComputedStyle(r).gridTemplateRows} h=${Math.round(r.getBoundingClientRect().height)} op=${c ? getComputedStyle(c).opacity : "-"}`;
        })
        .join(" || ");
    const look = () => {
      const now = rows();
      const short = now.replace(/ rows=\S+| h=\S+| op=\S+/g, "");
      if (short !== was) w.log.push(`${at()} ROWS ${now || "none"}`);
      was = short;
      if (at() < 9000) requestAnimationFrame(look);
    };
    look();
    for (const on of ["transitionrun", "transitionstart", "transitionend", "transitioncancel"])
      addEventListener(on, (e) => {
        const el = e.target as HTMLElement;
        if (el.matches?.("[data-toast-id]")) w.log.push(`${at()} ${on} ${el.dataset.toastId} ${(e as TransitionEvent).propertyName}`);
      }, true);
    const real = window.fetch;
    window.fetch = async (...a) => {
      const head = new Headers((a[1] as RequestInit | undefined)?.headers);
      const mine = head.has("next-action");
      if (mine) w.log.push(`${at()} save sent`);
      const r = await real(...a);
      if (mine) w.log.push(`${at()} save answered ${r.status}`);
      return r;
    };
  });
}
for (const [name, wait, key] of [["at once", 0, false], ["after a moment", 1500, false], ["by the keyboard", 1500, true], ["after five seconds", 5000, false]] as const)
  test(name, async ({ page }) => {
    test.setTimeout(120_000);
    page.on("pageerror", (e) => console.log("PAGE ERROR", test.info().project.name, name, e.message.slice(0, 200)));
    page.on("console", (m) => m.type() === "error" && console.log("CONSOLE", test.info().project.name, name, m.text().slice(0, 200)));
    const f = await tilePage(fresh(FULL, `toast${wait}${key ? "k" : ""}`).username, "bloom", { power: 1, galaxies: 1, rota: 1, signs: 1 }, { hung: false });
    await openRefresh(page, { ...f, person: { ...f.person, photo: true } });
    await showMe(page);
    await press(view(page), "Use Plate");
    await expect(view(page)).toHaveCount(0);
    await expect(page.locator(".astryx-toast").filter({ hasText: "live" }).filter({ visible: true })).toBeVisible();
    if (wait) await waitSaved(page);
    await page.waitForTimeout(wait);
    const undo = page.locator(".astryx-toast").getByRole("button", { name: "Undo", exact: true });
    if (key) await undo.focus();
    await watch(page);
    if (key) await page.keyboard.press("Enter");
    else await undo.click();
    await page.waitForTimeout(6000);
    const log = await page.evaluate(() => (window as unknown as { log: string[] }).log);
    const ed = await page.evaluate(() => ({ waiting: window.__portfolioEditor!.waiting(), ui: window.__portfolioEditor!.ui().sheet, save: document.querySelector("[data-save]")?.getAttribute("data-save"), look: window.__portfolioEditor!.state().arrangement.themeId }));
    console.log(`TIMELINE ${test.info().project.name} ${name} ${JSON.stringify(ed)}\n${log.map((l) => `   ${l}`).join("\n")}`);
  });
