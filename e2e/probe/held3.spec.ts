// A throwaway probe: what the editor waits for with a refresh off, and which stylesheets it asks for with one on and off. Never kept.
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
async function earlier(tag: string, headline?: string): Promise<PortfolioFixture> {
  const f = await tilePage(fresh(FULL, tag).username, "classic", { power: 1, galaxies: 1, rota: 1 }, { hung: false });
  return { ...f, person: { ...f.person, photo: true, ...(headline === undefined ? {} : { headline }) } };
}
const READY = '[data-editor="portfolio"][data-ready="true"]';
const ON = ["/dev/themes?set=on", "/dev/pages?set=story.tiles.refresh"];
const OFF = ["/dev/themes?set=on", "/dev/pages?set=story.tiles"];
const CASES: { name: string; has: string | null; told: string[]; steps: boolean }[] = [
  { name: "refresh off, the Look menu's styles held", has: ".pe-theme-lock", told: OFF, steps: false },
  { name: "refresh off, the swatches' styles held", has: ".theme-swatch", told: OFF, steps: false },
  { name: "refresh off, no steps, nothing held", has: null, told: OFF, steps: false },
  { name: "refresh off, first steps, nothing held", has: null, told: OFF, steps: true },
  { name: "refresh on, card, nothing held", has: null, told: ON, steps: false },
  { name: "refresh on, first steps, nothing held", has: null, told: ON, steps: true },
];
const wait = (page: Page, t0: number, ms: number) => page.locator(READY).waitFor({ state: "attached", timeout: ms }).then(() => `ready at ${Date.now() - t0}`, () => `NOT READY in ${ms} ms`);
for (const [i, { name, has, told, steps }] of CASES.entries())
  test(`${i} ${name}`, async ({ page }) => {
    const asked: string[] = [];
    let t0 = Date.now();
    let free!: () => void;
    const held = new Promise<void>((r) => (free = r));
    await page.route(/\.css(\?|$)/, async (route) => {
      const res = await route.fetch();
      const body = await res.text();
      const mine = has !== null && body.includes(has) && body.length < 20_000;
      const what = [".theme-swatch", ".pe-theme-lock", ".pe-refresh-lines", ".pe-offer-fan", ".pe-try-does", ".pe-first-tick"].filter((c) => body.includes(c)).join(" ");
      asked.push(`${route.request().url().split("/").pop()!.replace(/_app-pages-browser_components_/, "").slice(0, 60)} (${body.length}: ${what}${mine ? " HELD" : ""}) at ${Date.now() - t0}`);
      if (mine) await held;
      await route.fulfill({ response: res, body }).catch(() => {});
    });
    t0 = Date.now();
    await openRefresh(page, await earlier(`heldc${i}`, steps ? "" : undefined), { wait: false, told, steps });
    const first = await wait(page, t0, 15_000);
    const now = await page.evaluate(() => ({
      editors: [...document.querySelectorAll<HTMLElement>("[data-editor]")].map((e) => `${[...e.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `${a.name}=${a.value}`).join(" ")} shown ${e.getClientRects().length > 0}`),
      steps: document.querySelectorAll("[data-first-run]").length,
      card: document.querySelectorAll(".pe-offer").length,
    }));
    await page.waitForTimeout(1500);
    free();
    const then = /NOT/.test(first) ? await wait(page, t0, 15_000) : "";
    console.log(`### ${name}: ${first}; ${then && `let go, ${then}; `}${JSON.stringify(now)}\n   asked: ${asked.join("\n          ")}`);
  });
