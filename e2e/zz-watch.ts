import type { Page } from "@playwright/test";

/** Notes each focus(), scrollIntoView(), scroll and focus change, with who asked and what the root's scroll padding was. */
export const watch = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __log: string[] };
    const log: string[] = [];
    w.__log = log;
    const at = () => Math.round(performance.now());
    const name = (n: unknown) =>
      n instanceof Element ? `${n.tagName.toLowerCase()}${n.id ? "#" + n.id : ""}"${(n.getAttribute("aria-label") ?? n.textContent ?? "").trim().slice(0, 18)}"@${Math.round(n.getBoundingClientRect().top)}` : String(n);
    const pad = () => (document.documentElement ? getComputedStyle(document.documentElement).scrollPaddingTop : "");
    const has = () => document.documentElement.matches(":has(.glass-behind:is(.glass-top, .glass-top-below-lg):focus-within)");
    const by = () => (new Error().stack ?? "").split("\n").slice(2, 6).map((l) => l.trim().replace(/https?:\/\/[^/]+\/_next\/static\/chunks\//, "").slice(0, 70)).join(" < ");
    const f = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function (o?: FocusOptions) {
      const y = window.scrollY;
      f.call(this, o);
      log.push(`${at()} FOCUS(${o ? JSON.stringify(o) : ""}) ${name(this)} y ${y}>${window.scrollY} pad=${pad()} has=${has()} by ${by()}`);
    };
    const s = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (o?: boolean | ScrollIntoViewOptions) {
      const y = window.scrollY;
      s.call(this, o);
      log.push(`${at()} INTOVIEW(${JSON.stringify(o)}) ${name(this)} y ${y}>${window.scrollY} by ${by()}`);
    };
    window.addEventListener("focusin", (e) => log.push(`${at()} focusin ${name(e.target)} y=${window.scrollY} pad=${pad()}`), true);
    window.addEventListener("scroll", (e) => e.target === document && log.push(`${at()} scroll y=${window.scrollY} pad=${pad()} has=${has()} active=${name(document.activeElement)}`), true);
  });

export const WAYS: [string, string][] = [
  ["as it is", ""],
  ["margins shifted", ".glass-behind:is(.glass-top,.glass-top-below-lg) :is(a,button,input){scroll-margin-block:-7rem 7rem!important}"],
  ["no margins", ".glass-behind:is(.glass-top,.glass-top-below-lg) :is(a,button,input){scroll-margin-block:0!important}"],
  ["no room at all", ":root{scroll-padding:0!important}"],
];

/** Scrolls to 700, opens and closes with `open` and `close`, and prints where the page ends and what happened on the way. */
export async function tryWays(page: Page, label: string, open: () => Promise<void>, close: () => Promise<void>) {
  for (const [way, css] of WAYS) {
    const tag = await page.addStyleTag({ content: css || "/* */" });
    for (const round of [1, 2]) {
      await page.evaluate(() => window.scrollTo({ top: 700, behavior: "instant" }));
      await page.waitForTimeout(400);
      await page.evaluate(() => void ((window as unknown as { __log: string[] }).__log.length = 0));
      const from = await page.evaluate(() => window.scrollY);
      await open();
      await page.waitForTimeout(500);
      const mid = await page.evaluate(() => window.scrollY);
      await close();
      await page.waitForTimeout(600);
      const to = await page.evaluate(() => window.scrollY);
      console.log(`[probe] ${label} | ${way} | ${round}: ${from} > ${mid} > ${to}${from === to && mid === from ? "" : "   MOVED"}`);
      if (round === 1) for (const l of await page.evaluate(() => (window as unknown as { __log: string[] }).__log)) console.log("[probe]      ", l);
    }
    await tag.evaluate((el) => (el as HTMLElement).remove());
  }
}
