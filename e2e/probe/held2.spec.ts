// A throwaway probe: who asks for the parts' stylesheet, and does the editor wait for it, on both kinds of server. Never kept.
import { test } from "@playwright/test";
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
/** What is held: a stylesheet with this in it. */
const CASES: [string, string | null, string[]][] = [
  ["nothing", null, ["/dev/themes?set=on", "/dev/pages?set=story.tiles.refresh"]],
  ["the parts' styles (.pe-refresh-lines)", ".pe-refresh-lines", ["/dev/themes?set=on", "/dev/pages?set=story.tiles.refresh"]],
  ["the view's styles (.pe-try-does)", ".pe-try-does", ["/dev/themes?set=on", "/dev/pages?set=story.tiles.refresh"]],
  ["the offer's styles (.pe-offer-fan)", ".pe-offer-fan", ["/dev/themes?set=on", "/dev/pages?set=story.tiles.refresh"]],
  ["the Look menu's styles, refresh on", ".themes-panel", ["/dev/themes?set=on", "/dev/pages?set=story.tiles.refresh"]],
  ["the Look menu's styles, refresh off", ".themes-panel", ["/dev/themes?set=on", "/dev/pages?set=story.tiles"]],
];
for (const [i, [name, has, told]] of CASES.entries())
  test(`${i} held: ${name}`, async ({ page }) => {
    const asked: string[] = [];
    const t0 = Date.now();
    let free!: () => void;
    const held = new Promise<void>((r) => (free = r));
    const file = (u: string) => u.split("/").pop()!.replace(/_app-pages-browser_components_/, "").slice(0, 70);
    await page.addInitScript(() => {
      const w = window as unknown as { links: string[] };
      w.links = [];
      const note = (how: string, n: unknown) => {
        if (n instanceof HTMLLinkElement && /css/.test(n.href)) w.links.push(`${Math.round(performance.now())} ${how} ${n.rel} ${n.href.split("/").pop()!.slice(-60)} << ${(new Error().stack ?? "").split("\n").slice(3, 8).map((s) => s.trim().replace(/\(?https?:\/\/[^)]*\/([^/)]+)\)?/, "$1").slice(0, 70)).join(" < ")}`);
      };
      for (const m of ["appendChild", "insertBefore"] as const) {
        const was = Node.prototype[m] as (this: Node, ...a: unknown[]) => Node;
        (Node.prototype as unknown as Record<string, unknown>)[m] = function (this: Node, ...a: unknown[]) {
          note(m, a[0]);
          return was.apply(this, a);
        };
      }
    });
    await page.route(/\.css(\?|$)/, async (route) => {
      const res = await route.fetch();
      const body = await res.text();
      const mine = has !== null && body.includes(has);
      asked.push(`${file(route.request().url())} (${body.length}${mine ? ", HELD" : ""}) at ${Date.now() - t0}`);
      if (mine) await held;
      await route.fulfill({ response: res, body }).catch(() => {});
    });
    await openRefresh(page, await earlier(`heldb${i}`), { wait: false, told });
    const wait = (ms: number) => page.locator(READY).waitFor({ state: "attached", timeout: ms }).then(() => `ready at ${Date.now() - t0}`, () => `NOT READY in ${ms} ms`);
    const first = await wait(15_000);
    const now = await page.evaluate(() => ({
      editors: [...document.querySelectorAll<HTMLElement>("[data-editor]")].map((e) => `${[...e.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `${a.name}=${a.value}`).join(" ")} shown ${e.getClientRects().length > 0}`),
      links: [...document.querySelectorAll<HTMLLinkElement>("link")].filter((l) => /css/.test(l.href) && !(l.rel === "stylesheet" && l.sheet)).map((l) => `${l.rel} ${l.href.split("/").pop()} ${l.dataset.precedence ?? ""}`),
      made: (window as unknown as { links: string[] }).links,
    }));
    free();
    const then = /NOT/.test(first) ? await wait(15_000) : "";
    console.log(`### ${name}: ${first}; ${then && `let go, ${then}; `}${JSON.stringify(now.editors)}\n   not in yet: ${JSON.stringify(now.links)}\n   asked: ${asked.join(" | ")}\n   made: ${now.made.join("\n         ")}`);
  });
