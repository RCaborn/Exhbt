import { FULL } from "./fixtures/portfolio-pages";
import { pressInPlace } from "./page-editor";
import { expect, fresh, openEditor, settle, test } from "./portfolio-editor";

// A scratch look at one fault: what moves the page when the Look menu first opens. Never committed.
const LOOKS = ["exhbt", "notebook-clay", "bloom-rose", null] as const;
for (const [w, h] of [[1440, 900], [1440, 600]] as const)
  for (const look of LOOKS)
    test(`probe ${w}x${h} ${look}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      const f = fresh(FULL, "look-probe");
      if (look) Object.assign(f, { theme: look, portfolioTheme: look });
      await openEditor(page, f);
      await settle(page);
      await page.evaluate(() => {
        const seen: string[] = ((window as never as { seen: string[] }).seen = []);
        const what = (el: Element | null) => (el ? `${el.tagName.toLowerCase()}${el.getAttribute("aria-label") ? `[${el.getAttribute("aria-label")}]` : ""}${el instanceof HTMLInputElement ? `=${el.value}` : ""}` : "none");
        const real = HTMLElement.prototype.focus;
        HTMLElement.prototype.focus = function (o?: FocusOptions) {
          const y = window.scrollY, r = this.getBoundingClientRect(), pop = this.closest("[popover]")?.getBoundingClientRect();
          real.call(this, o);
          seen.push(`${Math.round(performance.now())} focus ${what(this)} ${o?.preventScroll ? "(no scroll)" : ""} at ${Math.round(r.top)}..${Math.round(r.bottom)} in pop ${pop ? `${Math.round(pop.top)}..${Math.round(pop.bottom)}` : "-"} y ${y} -> ${window.scrollY}`);
        };
        let last = "";
        const look = () => {
          const pop = document.querySelector("[data-look-menu]")?.closest("[popover]") as HTMLElement | null;
          const r = pop?.getBoundingClientRect();
          const now = `y ${window.scrollY} pop ${r ? `${Math.round(r.left)},${Math.round(r.top)}..${Math.round(r.bottom)} open ${pop!.matches(":popover-open")} pos ${getComputedStyle(pop!).position}` : "none"} active ${what(document.activeElement)}`;
          if (now !== last) seen.push(`${Math.round(performance.now())} ${(last = now)}`);
          requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
        document.addEventListener("scroll", () => seen.push(`${Math.round(performance.now())} scrolled to ${window.scrollY}`));
      });
      await page.evaluate(() => window.scrollTo({ top: 700, behavior: "instant" }));
      await page.waitForTimeout(300);
      const button = page.locator("[data-bar]").getByRole("button", { name: "Look", exact: true });
      for (const go of ["first", "second"]) {
        await page.evaluate((go) => (window as never as { seen: string[] }).seen.push(`== ${go} press`), go);
        await pressInPlace(page, button);
        await expect(page.locator("[data-look-menu]")).toBeVisible();
        await page.waitForTimeout(900);
        await page.keyboard.press("Escape");
        await page.waitForTimeout(500);
      }
      console.log(`#### ${w}x${h} ${look}\n${(await page.evaluate(() => (window as never as { seen: string[] }).seen)).join("\n")}`);
    });
