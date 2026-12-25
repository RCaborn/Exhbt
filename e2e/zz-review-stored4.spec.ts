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
  test(`AA. a double press on the message's Undo, ${slow} times slower`, async ({ page, request }) => {
    test.setTimeout(600_000);
    const cdp = await page.context().newCDPSession(page);
    const speed = (rate: number) => cdp.send("Emulation.setCPUThrottlingRate", { rate });
    for (const gap of [0, 40, 80, 120, 180, 260]) {
      const f = await earlierPage(`aa${slow}g${gap}`, "bloom", { featured: "rota" });
      await openRefresh(page, f);
      const before = await see(request, f);
      await showMe(page);
      await use(page);
      await waitSaved(page);
      await page.waitForTimeout(500);
      const b = (await undoOnTheMessage(page).boundingBox())!;
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      await page.evaluate(() => {
        const w = window as unknown as { hits: string[] };
        w.hits = [];
        const t0 = performance.now();
        addEventListener("pointerdown", (e) => {
          const el = e.target as Element;
          const a = el.closest("a[href], button");
          w.hits.push(`${Math.round(performance.now() - t0)}ms ${a ? `${a.tagName.toLowerCase()} ${a.getAttribute("href") ?? ""} ${(a.getAttribute("aria-label") ?? a.textContent ?? "").trim().slice(0, 40)}` : `${el.tagName.toLowerCase()}.${String(el.getAttribute("class")).slice(0, 30)}`}`);
        }, true);
      });
      await page.mouse.move(x, y);
      await speed(slow);
      // Both presses are sent on their own clock, as a finger's are: the second doesn't wait for the page to deal with the first.
      const mouse = (type: "mousePressed" | "mouseReleased", clickCount: number) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount });
      const sent = [mouse("mousePressed", 1), mouse("mouseReleased", 1)];
      await new Promise((r) => setTimeout(r, gap));
      sent.push(mouse("mousePressed", 2), mouse("mouseReleased", 2));
      const hits = page.evaluate(() => (window as unknown as { hits?: string[] }).hits ?? null);
      await Promise.all(sent);
      await page.waitForTimeout(1500);
      await speed(1);
      await page.waitForTimeout(2500);
      const at = new URL(page.url()).pathname.replace(/[0-9a-f-]{36}/, "<id>");
      fact(`AA ${slow} gap ${gap}`, { hits: await page.evaluate(() => (window as unknown as { hits?: string[] }).hits ?? null).catch(() => null), at, visitorsPageSame: before === (await see(request, f)) });
      void hits.catch(() => {});
      await page.context().clearCookies();
    }
  });

test("BB. a reload while they compare, with words typed just before", async ({ page, request }) => {
  const f = await earlierPage("midcompare", "mono", { featured: "signs" });
  await openRefresh(page, f);
  await savedOnce(page, f);
  await showMe(page);
  const before = await see(request, f), was = await stored(page.request);
  await page.reload();
  await waitReady(page);
  await settle(page);
  await page.waitForTimeout(1200);
  fact("BB reloaded", { view: await view(page).count(), offered: await page.getByRole("button", { name: "Show me", exact: true }).count(), notice: await kept(page), visitorsPageSame: before === (await see(request, f)), stored: partsApart(was, await stored(page.request)) });
  await showMe(page);
  await use(page);
  await waitSaved(page);
  await undoOnTheMessage(page).click();
  await waitSaved(page);
  fact("BB used and undone", { visitorsPageSame: before === (await see(request, f)), stored: partsApart(was, await stored(page.request)) });
});

test("CC. the plan ended while the page was open: Not now", async ({ page, request }) => {
  const f = await earlierPage("endedthenlater", "mono", { featured: "signs" });
  await openRefresh(page, f);
  await savedOnce(page, f);
  await page.request.get("/dev/plan?plan=free", { maxRedirects: 0 });
  const before = await see(request, f), was = await stored(page.request);
  await page.getByRole("button", { name: "Not now", exact: true }).click();
  await page.waitForTimeout(2500);
  fact("CC", { told: await telling(page), looks: [themeOf(before), themeOf(await see(request, f))], visitorsPageSame: before === (await see(request, f)), stored: partsApart(was, await stored(page.request)) });
});

test("DD. on Free with Ledger held; the plan comes back in another tab; Use a look, then Undo", async ({ page, request }) => {
  const f = await earlierPage("backthenuse", "ledger", { plan: "free" });
  await openRefresh(page, f);
  await showMe(page);
  await page.request.get("/dev/plan?plan=max", { maxRedirects: 0 });
  const before = await see(request, f), was = await stored(page.request);
  const name = (await view(page).getByRole("button", { name: /^Use / }).innerText()).trim();
  await press(view(page), name);
  await expect(view(page)).toHaveCount(0);
  await waitSaved(page);
  const used = themeOf(await see(request, f));
  await undoOnTheMessage(page).click();
  await waitSaved(page);
  await page.waitForTimeout(500);
  const after = await see(request, f);
  fact("DD", { name, looks: [themeOf(before), used, themeOf(after)], told: await telling(page), visitorsPageSame: before === after, stored: partsApart(was, await stored(page.request)) });
});
