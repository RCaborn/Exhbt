import { FULL } from "./fixtures/portfolio-pages";
import { pressInPlace } from "./page-editor";
import { HOME, call, expect, fresh, openEditor, settle, test } from "./portfolio-editor";

// A scratch look at one fault: what moves the page when the Look menu first opens. Never committed.
for (const how of ["press", "again at 700", "from code", "job links first", "no focus"] as const)
  test(`probe ${how}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openEditor(page, fresh(FULL, "look-probe"));
    await settle(page);
    await page.evaluate((home) => {
      const w = window as never as { seen: string[] };
      const seen: string[] = (w.seen = []);
      const what = (el: Element | null) => (el ? `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}.${String((el as HTMLElement).className ?? "").split(" ").slice(0, 2).join(".")}` : "none");
      const said = (a: unknown[]) => a.map((x) => (x && typeof x === "object" ? Object.entries(x).map(([k, v]) => `${k}:${v instanceof Element ? what(v) : String(v)}`).join(",") : String(x))).join("|");
      const doc = () => `y ${window.scrollY} tall ${document.documentElement.scrollHeight} home ${Math.round(document.querySelector(home)!.getBoundingClientRect().top)}`;
      const wrap = (o: object, k: string) => {
        const was = (o as Record<string, (...a: unknown[]) => unknown>)[k]!;
        (o as Record<string, unknown>)[k] = function (this: unknown, ...a: unknown[]) {
          const b = doc();
          const r = was.apply(this, a);
          seen.push(`${k} on ${this instanceof Element ? what(this) : "window"} ${said(a)} ${b} -> ${doc()} ${new Error().stack!.split("\n").slice(2, 6).map((l) => l.trim().replace(/webpack-internal:\/\/\/\(app-pages-browser\)\//, "").slice(0, 110)).join(" < ")}`);
          return r;
        };
      };
      wrap(Element.prototype, "scrollIntoView");
      wrap(Element.prototype, "scrollTo");
      wrap(Element.prototype, "scrollBy");
      wrap(window, "scrollTo");
      wrap(window, "scrollBy");
      wrap(HTMLElement.prototype, "focus");
      wrap(HTMLElement.prototype, "showPopover");
      new PerformanceObserver((l) => {
        for (const e of l.getEntries() as (PerformanceEntry & { value: number; sources: { node: Node | null; previousRect: DOMRect; currentRect: DOMRect }[] })[])
          seen.push(`SHIFT ${e.value.toFixed(3)} ${e.sources.slice(0, 4).map((s) => `${s.node instanceof Element ? what(s.node) : s.node?.nodeName} ${Math.round(s.previousRect.top)}->${Math.round(s.currentRect.top)}`).join("; ")}`);
      }).observe({ type: "layout-shift" });
      document.addEventListener("focusin", (e) => {
        const el = e.target as HTMLElement;
        const r = el.getBoundingClientRect();
        const up: string[] = [];
        for (let n: HTMLElement | null = el; n && up.length < 7; n = n.parentElement) { const s = getComputedStyle(n); const b = n.getBoundingClientRect(); up.push(`${what(n)} ${s.position} ${Math.round(b.top)}+${Math.round(b.height)}`); }
        seen.push(`focusin ${what(el)} top ${Math.round(r.top)} high ${Math.round(r.height)} ${doc()} inside: ${up.join(" < ")}`);
      });
      let last = "";
      const look = () => {
        const now = doc();
        if (now !== last) seen.push(`frame ${(last = now)}`);
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
      document.addEventListener("scroll", () => seen.push(`scroll event ${doc()}`));
    }, HOME);
    const to700 = () => page.evaluate(() => window.scrollTo({ top: 700, behavior: "instant" }));
    await to700();
    await page.waitForTimeout(300);
    const bar = page.locator("[data-bar]");
    const say = (s: string) => page.evaluate((s) => (window as never as { seen: string[] }).seen.push(`== ${s}`), s);
    const openClose = async (name: "Look" | "Job links", code = false) => {
      await say(`${name}${code ? " from code" : ""}`);
      if (code) await call(page, "open", name === "Look" ? "look" : "job-links");
      else await pressInPlace(page, bar.getByRole("button", { name, exact: true }));
      await expect(page.locator(name === "Look" ? "[data-look-menu]" : "[data-job-links-menu]")).toBeVisible();
      await page.waitForTimeout(700);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(400);
    };
    if (how === "no focus") await page.evaluate(() => { const was = HTMLElement.prototype.focus; HTMLElement.prototype.focus = function () { return was.call(this, { preventScroll: true }); }; });
    if (how === "job links first") await openClose("Job links");
    await openClose("Look", how === "from code");
    if (how === "again at 700") { await to700(); await page.waitForTimeout(200); await openClose("Look"); }
    console.log(`#### ${how}\n${(await page.evaluate(() => (window as never as { seen: string[] }).seen)).join("\n")}`);
  });
