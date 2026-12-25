import { createHash } from "node:crypto";
import type { APIRequestContext, Page, Route } from "@playwright/test";
import { FULL, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { tilePage } from "./fixtures/tiles/pages";
import { expect, fresh, settle, stateNow, test, typeIn, waitReady, waitSaved } from "./portfolio-editor";
import { bothDrawn, openRefresh, press, said, showMe, tell, view } from "./refresh-page";

/* A reviewer's own look at what is stored and what a visitor gets. Not part of the site's tests. It prints what it saw. */
test.describe.configure({ mode: "parallel" });
test.setTimeout(240_000);

const port = () => new URL(test.info().project.use.baseURL!).port;
const fact = (what: string, v: unknown) => console.log(`FACT ${what} ${JSON.stringify(v)}`);
type Got = Record<string, string>;
/** Every address a visitor can ask for, each answer whole. */
async function everything(by: APIRequestContext, username: string, projects: string[] = [], jobs: string[] = []): Promise<Got> {
  const out: Got = {};
  const host = { host: `${username}.localhost:${port()}` };
  const get = async (name: string, path: string, headers: Record<string, string> = {}) => {
    const r = await by.get(path, { headers, maxRedirects: 0 });
    const body = await r.body();
    const type = r.headers()["content-type"] ?? "";
    const text = /html|xml|text|svg|json|component/.test(type);
    out[name] = `${r.status()} ${type} ${r.headers()["location"] ?? ""}\n${text ? body.toString("utf8") : `picture ${body.length} ${createHash("sha256").update(body).digest("hex")}`}`;
  };
  await get("page", `/p/${username}`);
  await get("page, own address", "/", host);
  await get("page, as the router asks", `/p/${username}`, { RSC: "1" });
  await get("link picture", "/preview.png", host);
  await get("sitemap", "/sitemap.xml", host);
  await get("robots", "/robots.txt", host);
  await get("tab icon", "/initials.svg", host);
  for (const [i, s] of projects.entries()) {
    await get(`project ${s}`, `/${s}`, host);
    if (i === 0) await get(`project ${s} picture`, `/${s}/preview.png`, host);
  }
  for (const s of jobs) {
    await get(`job ${s}`, `/${s}`, host);
    await get(`job ${s} as the router asks`, `/${s}`, { ...host, RSC: "1" });
    await get(`job ${s} picture`, `/${s}/preview.png`, host);
  }
  return out;
}
const differ = (a: Got, b: Got, among = Object.keys(a)) => among.filter((k) => a[k] !== b[k]);
const statuses = (a: Got) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v.slice(0, 3)]));
const themeOf = (html: string | undefined) => /data-look="[^"]*"[^>]*? data-theme="([^"]+)"/.exec(html ?? "")?.[1] ?? null;
/** What is stored, as its owner's own copy of their data gives it. */
async function stored(by: APIRequestContext) {
  const d = (await (await by.get("/api/account/export")).json()) as { profile: Record<string, unknown>; exhbts: Record<string, unknown>[]; curatedLinks: Record<string, unknown>[] };
  const { themeId, layout, featuredExhbtId, name, headline, bio } = d.profile;
  return { look: themeId, layout, star: featuredExhbtId, words: { name, headline, bio }, order: d.exhbts.map((e) => [e.id, e.hiddenOnPortfolio]), links: d.curatedLinks.map((l) => ({ ...l, viewCount: 0 })) };
}
const brief = (s: Awaited<ReturnType<typeof stored>>) => ({ look: s.look, headline: s.words.headline, star: s.star ? "a star" : null, refresh: (s.layout as { refresh?: unknown })?.refresh ?? null, hang: Boolean((s.layout as { hang?: unknown })?.hang) });

async function earlierPage(tag: string, look: string | null = "classic", more: Partial<PortfolioFixture> = {}): Promise<PortfolioFixture> {
  const f = await tilePage(fresh(FULL, tag).username, "classic", { power: 1, galaxies: 1, rota: 1, signs: 1 }, { hung: false });
  return { ...f, look, ...more, person: { ...f.person, photo: true } };
}
const bar = (page: Page) => page.getByRole("toolbar", { name: "Your exhbt" });
const lines = (page: Page) => page.locator(".pe-refresh-lines");
async function fromTheMenu(page: Page, look = "plate") {
  await bar(page).getByRole("button", { name: "Look", exact: true }).click();
  await lines(page).getByRole("button", { name: /^(New looks|A new look)/ }).click();
  await bothDrawn(page, look);
}
async function use(page: Page, name = "Plate") {
  await press(view(page), `Use ${name}`);
  await expect(view(page)).toHaveCount(0);
}
const undoOnTheMessage = (page: Page) => page.getByRole("region", { name: "Notifications" }).getByRole("button", { name: "Undo", exact: true });
const BACK = "Your page is back as it was.";
const NOT_NOW = "It’s under Look when you want it.";
/** What the editor is telling them now: its message, and the line in the bar that says whether it is saved. */
async function telling(page: Page) {
  const messages = await page.locator(".astryx-toast").evaluateAll((all) => all.filter((e) => getComputedStyle(e).visibility !== "hidden").map((e) => (e as HTMLElement).innerText.replace(/\s+/g, " ").trim()));
  const save = page.locator('[data-editor="portfolio"] [data-save]').first();
  return { messages, status: (await save.innerText().catch(() => "")).replace(/\s+/g, " ").trim(), save: await save.getAttribute("data-save").catch(() => null) };
}
async function holdSaves(page: Page) {
  const held: Route[] = [];
  let open = false;
  await page.route(/\/portfolio(\?|$)/, (route) => {
    if (open || !route.request().headers()["next-action"]) return route.fallback();
    held.push(route);
  });
  return {
    held,
    release: async () => {
      open = true;
      for (const r of held.splice(0)) await r.continue().catch(() => {});
    },
  };
}
const see = async (by: APIRequestContext, f: PortfolioFixture) => {
  const html = (await everything(by, f.username))["page"]!;
  return html;
};


/** Which parts of the stored rows differ, with both values. */
const partsApart = (a: unknown, b: unknown, at = ""): string[] => {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  const obj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
  if (!obj(a) || !obj(b)) return [`${at}: ${JSON.stringify(a)?.slice(0, 120)} -> ${JSON.stringify(b)?.slice(0, 120)}`];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => partsApart(a[k], b[k], at ? `${at}.${k}` : k));
};
const reload = async (page: Page) => {
  await page.reload();
  await waitReady(page);
  await settle(page);
  await page.waitForTimeout(700);
};
/** One ordinary change and its undoing, so the page is stored the way every save stores it. */
async function savedOnce(page: Page, f: PortfolioFixture) {
  await typeIn(page, "profile.headline", "x");
  await waitSaved(page);
  await typeIn(page, "profile.headline", f.person.headline!);
  await waitSaved(page);
}

const kept = async (page: Page) => ((await page.locator("[data-kept-offer]").count()) ? (await page.locator("[data-kept-offer]").innerText()).replace(/\s+/g, " ").slice(0, 60) : "none");
/** The projects' names in the order a visitor meets them. */
const titlesIn = (html: string, f: PortfolioFixture) => f.exhbts.map((e) => [html.indexOf(`/${e.slug}"`), e.key] as const).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0]).map(([, k]) => k);

for (const slow of [1, 4, 6])
  test(`W. a link pressed as the view goes, ${slow} times slower`, async ({ page, request }) => {
    test.setTimeout(600_000);
    const cdp = await page.context().newCDPSession(page);
    const speed = (rate: number) => cdp.send("Emulation.setCPUThrottlingRate", { rate });
    for (const calm of [false, true])
      for (const delay of [0, 40, 90, 160, 300]) {
        await page.emulateMedia({ reducedMotion: calm ? "reduce" : "no-preference" });
        const f = await earlierPage(`w${slow}${calm ? "c" : "m"}${delay}`);
        await openRefresh(page, f);
        await savedOnce(page, f);
        await showMe(page);
        await page.evaluate((wait) => {
          const w = window as unknown as { seen: Record<string, number | string> };
          const t0 = performance.now();
          const seen: Record<string, number | string> = (w.seen = {});
          const note = (k: string) => (seen[k] ??= Math.round(performance.now() - t0));
          addEventListener("popstate", () => note("popstate"));
          const watch = new MutationObserver(() => {
            if (document.querySelector("[data-refresh-view]")) return;
            watch.disconnect();
            note("viewGone");
            const go = () => {
              const link = [...document.querySelectorAll<HTMLAnchorElement>("a[href]")].find((a) => new URL(a.href).origin === location.origin && !["/portfolio", "/"].includes(new URL(a.href).pathname) && a.getClientRects().length > 0 && !a.target && !new URL(a.href).pathname.startsWith("/p/"));
              note("pressed");
              seen.to = link ? new URL(link.href).pathname : "none";
              link?.click();
            };
            if (wait) setTimeout(go, wait);
            else go();
          });
          watch.observe(document.body, { childList: true, subtree: true });
        }, delay);
        await speed(slow);
        await press(view(page), "Use Plate");
        await page.waitForURL((u) => u.pathname !== "/portfolio", { timeout: slow > 1 ? 12_000 : 7000 }).catch(() => {});
        const at = new URL(page.url()).pathname;
        const seen = await page.evaluate(() => (window as unknown as { seen?: unknown }).seen ?? null);
        const editor = await page.evaluate(() => (window.__portfolioEditor && document.querySelector('[data-editor="portfolio"]') ? { waiting: window.__portfolioEditor.waiting(), save: window.__portfolioEditor.save().status.kind } : null));
        await speed(1);
        await page.waitForTimeout(1500);
        const visitorsLook = themeOf(await see(request, f));
        await page.goto("/portfolio");
        await waitReady(page);
        await settle(page);
        await page.waitForTimeout(1500);
        fact(`W ${slow} ${calm ? "less motion" : "motion"} ${delay}`, { seen, at, editor, visitorsLook, later: { canvas: (await stateNow(page)).arrangement.themeId, notice: await kept(page), visitorsLook: themeOf(await see(request, f)) } });
        await page.context().clearCookies();
      }
  });

test("X. the message's Undo pressed twice with no time between, five times", async ({ page, request }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`error ${e.message.slice(0, 160)}`));
  page.on("console", (m) => m.type() === "error" && problems.push(`console ${m.text().slice(0, 160)}`));
  for (let i = 0; i < 5; i++) {
    const f = await earlierPage(`x${i}`, "bloom", { featured: "rota" });
    await openRefresh(page, f);
    const before = await see(request, f);
    await showMe(page);
    await use(page);
    await waitSaved(page);
    await page.evaluate(() => {
      const w = window as unknown as { hits: string[] };
      w.hits = [];
      addEventListener("click", (e) => {
        const el = e.target as Element;
        const a = el.closest("a[href], button");
        w.hits.push(`${el.tagName.toLowerCase()}.${String(el.getAttribute("class")).slice(0, 40)} in ${a ? `${a.tagName.toLowerCase()} ${a.getAttribute("href") ?? ""} ${(a.getAttribute("aria-label") ?? a.textContent ?? "").trim().slice(0, 50)}` : "nothing"}`);
      }, true);
    });
    await undoOnTheMessage(page).dblclick().catch((e: Error) => problems.push(e.message.slice(0, 100)));
    await page.waitForTimeout(3000);
    const editor = await page.locator('[data-editor="portfolio"]').count();
    fact(`X ${i}`, { hits: await page.evaluate(() => (window as unknown as { hits?: string[] }).hits ?? null), at: new URL(page.url()).pathname, editor, ui: await page.evaluate(() => window.__portfolioEditor?.ui() ?? null).then((u) => u && { sheet: u.sheet, visitor: u.visitor, job: u.job }), saveLine: await page.locator('[data-editor="portfolio"] [data-save]').count(), problems: problems.splice(0), visitorsPageSame: before === (await see(request, f)) });
    await page.context().clearCookies();
  }
});

test("Y. the new looks go off between Show me and Use, on a page with a star", async ({ page, request }) => {
  const f = await earlierPage("starlost", "mono", { featured: "signs" });
  await openRefresh(page, f);
  await savedOnce(page, f);
  const before = await see(request, f), was = await stored(page.request);
  await showMe(page);
  await tell(page, "/dev/themes?set=off");
  await use(page);
  await page.waitForTimeout(2500);
  const told = await telling(page), after = await see(request, f), now = await stored(page.request);
  await page.reload();
  await waitReady(page);
  await settle(page);
  await bar(page).getByRole("button", { name: "Look", exact: true }).click();
  await page.waitForTimeout(500);
  fact("Y", { told, looks: [themeOf(before), themeOf(after)], order: [titlesIn(before, f), titlesIn(after, f)], stored: partsApart(was, now), wayBack: await page.getByRole("button", { name: /^Your page before/ }).count() });
});

test("Z1. the network goes between Use and Undo, and the tab is closed", async ({ page, request }) => {
  const f = await earlierPage("closed", "studio", { featured: "galaxies" });
  await openRefresh(page, f);
  await savedOnce(page, f);
  const before = await see(request, f);
  await showMe(page);
  await use(page);
  await waitSaved(page);
  await said(page, "Your new look is live.").hover();
  await page.context().setOffline(true);
  await undoOnTheMessage(page).click();
  await expect(said(page, BACK)).toBeVisible();
  await page.waitForTimeout(3000);
  const told = await telling(page);
  const context = page.context();
  await page.close();
  await context.setOffline(false);
  const meanwhile = await see(request, f);
  const again = await context.newPage();
  await again.goto("/portfolio");
  await waitReady(again);
  await settle(again);
  await again.waitForTimeout(1500);
  const notice = await kept(again);
  fact("Z1", { told, looks: [before, meanwhile].map(themeOf), notice, canvas: (await stateNow(again)).arrangement.themeId });
  if (notice !== "none") {
    await again.locator("[data-kept-offer]").getByRole("button", { name: "Put back your last changes" }).click();
    await waitSaved(again);
  }
  fact("Z1 put back", { visitorsPageSame: before === (await see(request, f)), now: brief(await stored(again.request)) });
});

test("Z2. Undo while the save of Use is still on its way", async ({ page, request }) => {
  const f = await earlierPage("undoheld", null, { featured: "signs" });
  await openRefresh(page, f);
  await savedOnce(page, f);
  const before = await see(request, f), was = await stored(page.request);
  await showMe(page);
  const saves = await holdSaves(page);
  await use(page);
  await expect.poll(() => saves.held.length).toBeGreaterThan(0);
  await expect(undoOnTheMessage(page)).toBeVisible();
  const first = await telling(page);
  await undoOnTheMessage(page).click();
  await page.waitForTimeout(1200);
  const second = await telling(page), mid = themeOf(await see(request, f));
  await saves.release();
  await waitSaved(page);
  fact("Z2", { first, second, mid, visitorsPageSame: before === (await see(request, f)), stored: partsApart(was, await stored(page.request)) });
});
