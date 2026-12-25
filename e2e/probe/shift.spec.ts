// A throwaway probe: Shift+Tab to a slider in Safari's engine. Never kept.
import { test, type Page } from "@playwright/test";
import { FULL } from "../fixtures/portfolio-pages";
import { tilePage } from "../fixtures/tiles/pages";
import { buildAhead } from "../helpers";
import { fresh, settle } from "../portfolio-editor";
import { bothDrawn, openRefresh, press, showMe, view } from "../refresh-page";
test.describe.configure({ timeout: 240_000 });
test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/account", "/p/nobody", "/api/portfolio/put-away"]);
});
const mine = async (tag: string) => {
  const f = await tilePage(fresh(FULL, tag).username, "classic", { power: 1, galaxies: 1, rota: 1, signs: 1 }, { hung: false });
  return { ...f, person: { ...f.person, photo: true } };
};
const at = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement!;
    return `${a.tagName.toLowerCase()} ${a.getAttribute("aria-label") ?? a.id ?? a.textContent?.trim().slice(0, 30) ?? ""} ${a.getAttribute("type") ?? ""}`;
  });
const PLAIN: Record<string, string> = {
  "a slider before a button": `<button id=a>a</button><input id=s type=range><button id=b>b</button>`,
  "the slider with tabindex 0": `<button id=a>a</button><input id=s type=range tabindex=0><button id=b>b</button>`,
  "a slider in a dialog": `<dialog><button id=a>a</button><input id=s type=range><button id=b>b</button></dialog>`,
  "a slider in a scroller that is a stop": `<section tabindex=0 id=sec style="overflow:auto;height:300px"><button id=a>a</button><input id=s type=range><button id=b>b</button><div style="height:900px"></div></section>`,
  "a text box before a button": `<button id=a>a</button><input id=s type=text><button id=b>b</button>`,
  "a see-through slider": `<button id=a>a</button><div style="position:relative"><input id=s type=range style="opacity:0;position:absolute;inset:0;pointer-events:none"><button id=b>b</button></div>`,
};
test("plain pages", async ({ page }, info) => {
  test.skip(!/safari|desktop/.test(info.project.name));
  await page.goto("/legal/cookies");
  for (const [name, html] of Object.entries(PLAIN))
    for (const how of ["pressed", "focused"]) {
      await page.evaluate((h) => {
        document.body.innerHTML = h;
        document.querySelector("dialog")?.showModal();
      }, html);
      if (how === "pressed") await page.locator("#b").click();
      else await page.locator("#b").focus();
      const said = [await at(page)];
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press("Shift+Tab");
        said.push(await at(page));
      }
      console.log(`### ${info.project.name} | ${name} | ${how}: ${said.join(" > ")}`);
    }
});
test("the view", async ({ page }, info) => {
  test.skip(!/safari|desktop/.test(info.project.name));
  await openRefresh(page, await mine("shifts"));
  await showMe(page);
  await page.evaluate(() => {
    const w = window as unknown as { __log: string[] };
    w.__log = [];
    const name = (n: EventTarget | null) => (n instanceof Element ? `${n.tagName.toLowerCase()} ${n.getAttribute("aria-label") ?? n.textContent?.trim().slice(0, 20) ?? ""}` : String(n));
    for (const ev of ["keydown", "focusin", "focusout", "keyup"]) document.addEventListener(ev, (e) => w.__log.push(`${ev}${e instanceof KeyboardEvent ? ` ${e.shiftKey ? "Shift+" : ""}${e.key}${e.defaultPrevented ? " stopped" : ""}` : ""} ${name(e.target)}${e instanceof FocusEvent ? ` (other: ${name(e.relatedTarget)})` : ""}`));
  });
  const told = async () =>
    page.evaluate(() => {
      const w = window as unknown as { __log: string[] };
      const l = w.__log;
      w.__log = [];
      return l.map((s) => `      ${s}`).join("\n");
    });
  const walk = async (from: string, keys: string[]) => {
    const said = [`-- ${from}: ${await at(page)}`];
    await told();
    for (const k of keys) {
      await page.keyboard.press(k);
      said.push(`   ${k}: ${await at(page)}\n${await told()}`);
    }
    console.log(`### ${info.project.name}\n${said.join("\n")}`);
  };
  await walk("as it opens", ["Shift+Tab", "Shift+Tab", "Shift+Tab"]);
  await press(view(page).locator(".pe-try-pill"), "All now");
  await walk("All now pressed", ["Shift+Tab", "Shift+Tab"]);
  await page.waitForTimeout(800);
  await walk("a moment later", ["Shift+Tab"]);
  await page.keyboard.press("Tab");
  await walk("after Tab", ["Shift+Tab", "Shift+Tab"]);
  await view(page).locator('input[type="range"]').evaluate((el) => (el as HTMLInputElement).setAttribute("tabindex", "0"));
  await press(view(page).locator(".pe-try-pill"), "All now");
  await walk("with tabindex 0 on the slider", ["Shift+Tab"]);
  await view(page).locator('input[type="range"]').evaluate((el) => (el as HTMLInputElement).removeAttribute("autofocus"));
  await press(view(page).locator(".pe-try-pill"), "All now");
  await walk("and no autofocus", ["Shift+Tab"]);
  await view(page).locator('input[type="range"]').evaluate((el) => ((el as HTMLInputElement).style.cssText = "opacity:1;position:static;pointer-events:auto"));
  await press(view(page).locator(".pe-try-pill"), "All now");
  await walk("and drawn like any slider", ["Shift+Tab"]);
});
for (const [i, width] of [390, 320, 390, 320].entries())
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
        const edge = el.getBoundingClientRect().right;
        const r = [...el.querySelectorAll<HTMLElement>("[data-try]")].find((l) => l.getBoundingClientRect().right > edge + 1)!;
        const b = r.getBoundingClientRect();
        return { half: r.dataset.try!, x: (b.left + edge) / 2, y: b.top + 30 };
      });
      await page.touchscreen.tap(x, y);
      await bothDrawn(page, half);
      await page.waitForTimeout(1800);
      const end = await view(page).locator(".pe-try-looks").evaluate((el, h) => {
        const on = el.querySelector<HTMLElement>(`[data-try="${h}"]`)!;
        return { left: el.scrollLeft, wanted: Math.max(0, on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2), most: el.scrollWidth - el.clientWidth, log: (window as unknown as { __log: string[] }).__log };
      }, half);
      const short = Math.abs(end.left - Math.min(end.wanted, end.most)) > 2;
      console.log(`### ${info.project.name} ${i}.${go} at ${width}: ${half} ${short ? "STOPS SHORT" : "there"} ${end.left} of ${end.wanted} (most ${end.most})\n${end.log.join("\n")}`);
      await view(page).locator('[data-try="plate"]').evaluate((l) => l.querySelector("input")!.click());
      await bothDrawn(page, "plate");
      await page.waitForTimeout(900);
    }
  });
