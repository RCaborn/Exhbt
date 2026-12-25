// A throwaway probe: what the editor's arrival waits for while the refresh's code is held back. Never kept.
import { test, type Page } from "@playwright/test";
import { FULL, type PortfolioFixture } from "../fixtures/portfolio-pages";
import { tilePage } from "../fixtures/tiles/pages";
import { buildAhead } from "../helpers";
import { fresh } from "../portfolio-editor";
import { openRefresh } from "../refresh-page";

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/p/nobody"]);
});
async function earlier(tag: string): Promise<PortfolioFixture> {
  const f = await tilePage(fresh(FULL, tag).username, "classic", { power: 1, galaxies: 1, rota: 1 }, { hung: false });
  return { ...f, person: { ...f.person, photo: true } };
}
const READY = '[data-editor="portfolio"][data-ready="true"]';
const CASES: [string, RegExp | null, boolean][] = [
  ["nothing", null, false],
  ["the editor alone", null, true],
  ["the parts, script and styles, and the editor first", /portfolio-editor_refresh_parts/, true],
  ["the parts, script and styles", /portfolio-editor_refresh_parts/, false],
  ["the parts, script", /portfolio-editor_refresh_parts[^?]*\.js/, true],
  ["the parts, styles", /portfolio-editor_refresh_parts[^?]*\.css/, true],
];
for (const [i, [name, hold, editorToo]] of CASES.entries())
  for (const steps of [false, true])
    test(`${i} held: ${name}, ${steps ? "first steps showing" : "offer showing"}`, async ({ page }: { page: Page }) => {
      const asked: string[] = [];
      const t0 = Date.now();
      let free!: () => void, freeEditor!: () => void;
      const held = new Promise<void>((r) => (free = r));
      const heldEditor = new Promise<void>((r) => (freeEditor = r));
      const file = (u: string) => u.split("/").pop()!.replace(/_app-pages-browser_components_/, "").slice(0, 70);
      if (hold) await page.route(hold, async (route) => { asked.push(`${file(route.request().url())} at ${Date.now() - t0}`); await held; await route.continue().catch(() => {}); });
      if (editorToo) await page.route(/PortfolioEditor/, async (route) => { asked.push(`${file(route.request().url())} at ${Date.now() - t0}`); await heldEditor; await route.continue().catch(() => {}); });
      page.on("console", (m) => /error|warning/.test(m.type()) && asked.push(`CONSOLE ${m.text().slice(0, 120)}`));
      page.on("load", () => asked.push(`load at ${Date.now() - t0}`));
      await openRefresh(page, await earlier(`held${i}${steps ? "s" : ""}`), { wait: false, steps });
      await page.locator('[data-editor="portfolio"][data-loading] [data-portfolio-home], ' + READY).first().waitFor();
      await page.waitForTimeout(1000);
      const t1 = Date.now();
      freeEditor();
      const wait = (ms: number) => page.locator(READY).waitFor({ state: "attached", timeout: ms }).then(() => `ready ${Date.now() - t1} ms after`, () => `NOT READY in ${ms} ms`);
      const first = await wait(12_000);
      const now = await page.evaluate(() => ({ editors: [...document.querySelectorAll("[data-editor]")].map((e) => [...e.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `${a.name}=${a.value}`).join(" ")), links: [...document.querySelectorAll('link[rel="stylesheet"]')].filter((l) => !(l as HTMLLinkElement).sheet).map((l) => (l as HTMLLinkElement).href.split("/").pop()) }));
      free();
      const then = /NOT/.test(first) ? await wait(15_000) : "";
      console.log(`### ${name}, ${steps ? "steps" : "offer"}: editor let go at ${t1 - t0}; ${first}; ${then && `then, all let go, ${then}; `}page ${JSON.stringify(now)}; ${asked.join(" | ")}`);
    });
