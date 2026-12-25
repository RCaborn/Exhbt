import { createHash } from "node:crypto";
import type { APIRequestContext, Browser, Page, Route } from "@playwright/test";
import { STRIP_COOKIE } from "../components/portfolio-editor/bar/strip-cookie";
import { TRY_OWN_COOKIE } from "../lib/try-first";
import { FULL, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { tilePage } from "./fixtures/tiles/pages";
import { changeWith, expect, fresh, seed, setKind, settle, signIn, stateNow, test, typeIn, waitReady, waitSaved } from "./portfolio-editor";
import { bothDrawn, LOOKS_OUT, offer, openRefresh, press, REFRESH_ON, said, showMe, tell, view } from "./refresh-page";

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
/** The same person, in a browser of their own that has never been here. */
async function another(browser: Browser, f: PortfolioFixture, told = [LOOKS_OUT, REFRESH_ON]): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await setKind(page, "page");
  await tell(page, ...told);
  await page.context().addCookies([{ name: STRIP_COOKIE, value: encodeURIComponent(`dev-${f.username}@example.com`), url: test.info().project.use.baseURL! }]);
  await signIn(page, f.username);
  await waitReady(page);
  await settle(page);
  return page;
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
const menuNow = async (page: Page) => {
  await bar(page).getByRole("button", { name: "Look", exact: true }).click();
  await expect(lines(page)).toBeVisible();
  const words = (await lines(page).innerText()).replace(/\s+/g, " ");
  await page.keyboard.press("Escape");
  return words;
};

/* ---------- An old window: what else goes ---------- */

test("O1. on the phone they hid a project and hid the page from search; Not now in the window left open on the laptop", async ({ page, browser, request }) => {
  const f = await earlierPage("oldhidden");
  const { ids } = await openRefresh(page, f);
  const phone = await another(browser, f);
  await changeWith(phone, { hide: [ids.galaxies!] }, "hid a project");
  await phone.evaluate(() => window.__portfolioEditor!.api.change((s) => ({ ...s, profile: { ...s.profile, hideFromSearch: true } }), "hid your page from search"));
  await waitSaved(phone);
  const title = f.exhbts.find((e) => e.key === "galaxies")!.slug;
  const read = async () => {
    const got = await everything(request, f.username);
    return { showsTheProject: got["page"]!.includes(title), noindex: /name="robots" content="noindex/.test(got["page"]!), robots: got["robots"]!.split("\n").slice(1).join(" ").slice(0, 120), inSitemap: got["sitemap"]!.includes("<loc>") };
  };
  const before = await read();
  await press(offer(page), "Not now");
  await expect(said(page, NOT_NOW)).toBeVisible();
  await waitSaved(page);
  fact("O1", { before, after: await read(), told: await telling(page) });
  await phone.context().close();
});

test("O2. two tabs of one browser, the view open in both: Use in one, Keep mine in the other", async ({ page, request }) => {
  const f = await earlierPage("bothviews", "bloom", { featured: "rota" });
  await openRefresh(page, f);
  await showMe(page);
  const other = await page.context().newPage();
  await other.goto("/portfolio");
  await waitReady(other);
  await settle(other);
  await showMe(other);
  await use(other);
  await waitSaved(other);
  const before = await see(request, f);
  const noticeOverTheView = await page.locator("[data-other-tab]").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e.contains(top); }));
  await press(view(page), "Keep mine");
  await expect(view(page)).toHaveCount(0);
  await waitSaved(page);
  const after = await see(request, f), now = await stored(page.request);
  await other.reload();
  await waitReady(other);
  await settle(other);
  fact("O2", { looks: [themeOf(before), themeOf(after)], noticeCouldBeRead: noticeOverTheView, told: await telling(page), now: brief(now), menuAfter: await menuNow(other) });
  await other.close();
});

test("O3. the same in the laptop's own tab, with nobody else there: Not now changes nothing", async ({ page, request }) => {
  const f = await earlierPage("alone", "bloom", { featured: "rota" });
  await openRefresh(page, f);
  await savedOnce(page, f);
  const before = await everything(request, f.username), was = await stored(page.request);
  await press(offer(page), "Not now");
  await expect(said(page, NOT_NOW)).toBeVisible();
  await waitSaved(page);
  fact("O3", { visitors: differ(before, await everything(request, f.username)), stored: partsApart(was, await stored(page.request)) });
});

/* ---------- What a page stored once already keeps ---------- */

test("P1. a page saved before: Not now, Use, Undo, and Use, reload, Go back: which stored parts are different", async ({ page, request }) => {
  for (const [tag, look, more] of [["pa", "bloom", { featured: "rota" }], ["pb", null, {}], ["pc", "a-look-from-before", { featured: "signs" }]] as const) {
    const f = { ...(await earlierPage(tag, look, more as Partial<PortfolioFixture>)), jobLinks: [{ slug: "zz-job", company: "Moor Bank", roleTitle: "Assistant", intro: "Hello.", picks: [{ exhbt: "power", reason: "It fits." }] }] } as PortfolioFixture;
    await openRefresh(page, f);
    await savedOnce(page, f);
    const before = await everything(request, f.username, ["power"], ["zz-job"]), was = await stored(page.request);
    await showMe(page);
    await use(page);
    await waitSaved(page);
    const used = await stored(page.request);
    await undoOnTheMessage(page).click();
    await expect(said(page, BACK)).toBeVisible();
    await waitSaved(page);
    const undone = await everything(request, f.username, ["power"], ["zz-job"]), now = await stored(page.request);
    await fromTheMenu(page);
    await use(page);
    await waitSaved(page);
    await reload(page);
    await bar(page).getByRole("button", { name: "Look", exact: true }).click();
    await lines(page).getByRole("button", { name: /^Your page before/ }).click();
    await waitSaved(page);
    const back = await everything(request, f.username, ["power"], ["zz-job"]);
    fact(`P1 ${look}`, { note: (used.layout as { refresh?: unknown }).refresh, undone: partsApart(was, now), visitorsAfterUndo: differ(before, undone), goneBack: partsApart(was, await stored(page.request)), visitorsAfterGoBack: differ(before, back), jobPicture: /og:image" content="([^"]+)"/.exec(before["job zz-job"]!)?.[1] });
    if (tag === "pa") {
      const [x, y] = [before["page, as the router asks"]!, (await everything(request, f.username))["page, as the router asks"]!];
      let at = 0;
      while (at < x.length && x[at] === y[at]) at++;
      fact("P1 the router's answer, twice", { x: x.slice(Math.max(0, at - 80), at + 120), y: y.slice(Math.max(0, at - 80), at + 120), sortedSame: x.split("\n").sort().join("\n") === y.split("\n").sort().join("\n") });
    }
    await page.context().clearCookies();
  }
});

test("P2. offline: Use and Undo both, then a word typed and taken out again online", async ({ page, request }) => {
  const f = await earlierPage("offboth", null, { featured: "signs" });
  await openRefresh(page, f);
  await savedOnce(page, f);
  const before = await see(request, f), was = await stored(page.request);
  await showMe(page);
  await page.context().setOffline(true);
  await use(page);
  await expect(undoOnTheMessage(page)).toBeVisible();
  await undoOnTheMessage(page).click();
  await page.waitForTimeout(2000);
  await page.context().setOffline(false);
  await savedOnce(page, f);
  fact("P2", { visitorsPageSame: before === (await see(request, f)), stored: partsApart(was, await stored(page.request)) });
});

test("P3. the fullest page there is room for: no note is kept; what they are told, and what Undo leaves", async ({ page, request }) => {
  const f = await earlierPage("fullest", null, { featured: "signs" });
  await openRefresh(page, f);
  await page.evaluate(() => window.__portfolioEditor!.api.change((s) => ({ ...s, arrangement: { ...s.arrangement, tiles: { ...s.arrangement.tiles, about: { text: "ü".repeat(3950) } } } }), "a long About"));
  await page.waitForTimeout(1500);
  const save = await telling(page);
  if (save.save !== "saved") {
    fact("P3 not taken", save);
    return;
  }
  const before = await see(request, f), was = await stored(page.request);
  await showMe(page);
  await use(page);
  await waitSaved(page);
  const used = await stored(page.request), told = await telling(page);
  await undoOnTheMessage(page).click();
  await waitSaved(page);
  const now = await stored(page.request);
  fact("P3", { bytes: JSON.stringify(was.layout).length, told, note: (used.layout as { refresh?: unknown }).refresh ?? null, looks: [was.look, used.look, now.look], visitorsPageSame: before === (await see(request, f)), stored: partsApart(was, now) });
  await fromTheMenu(page);
  await use(page);
  await waitSaved(page);
  await reload(page);
  fact("P3 next visit", { menu: await menuNow(page), look: (await stored(page.request)).look });
});

/* ---------- An admin, and a session that has ended ---------- */

test("Q1. an admin with their own try only: everyone else's site is as it was; Use, Undo; then no longer an admin", async ({ page, request, baseURL }) => {
  const f = await earlierPage("adminmenu", "mono", { featured: "signs" });
  await seed(page, f);
  await setKind(page, "page");
  await page.context().addCookies([{ name: STRIP_COOKIE, value: encodeURIComponent(`dev-${f.username}@example.com`), url: baseURL! }]);
  await signIn(page, f.username, "/account");
  expect((await page.request.get("/dev/admin?role=admin")).status()).toBe(200);
  await page.context().addCookies([{ name: TRY_OWN_COOKIE, value: "themes.tiles.refresh", url: baseURL! }]);
  await page.goto("/portfolio");
  await waitReady(page);
  await settle(page);
  await savedOnce(page, f);
  const before = await everything(request, f.username), was = await stored(page.request);
  await fromTheMenu(page);
  await use(page);
  await waitSaved(page);
  const used = await everything(request, f.username), told = await telling(page);
  await undoOnTheMessage(page).click();
  await expect(said(page, BACK)).toBeVisible();
  await waitSaved(page);
  fact("Q1 an admin", { health: await (await request.get("/api/health?only=refresh")).text(), told, looks: [themeOf(before["page"]), themeOf(used["page"])], undone: differ(before, await everything(request, f.username)), stored: partsApart(was, await stored(page.request)) });
  // Used, the try turned off: what a visitor gets, and the way back once it is on again.
  await fromTheMenu(page);
  await use(page);
  await waitSaved(page);
  const second = await everything(request, f.username);
  await page.context().addCookies([{ name: TRY_OWN_COOKIE, value: "", url: baseURL! }]);
  await reload(page);
  await savedOnce(page, f);
  const off = await everything(request, f.username);
  await page.context().addCookies([{ name: TRY_OWN_COOKIE, value: "themes.tiles.refresh", url: baseURL! }]);
  await reload(page);
  await bar(page).getByRole("button", { name: "Look", exact: true }).click();
  await lines(page).getByRole("button", { name: /^Your page before/ }).click();
  await waitSaved(page);
  fact("Q1 tried, off, on, back", { whileOff: differ(second, off), back: differ(before, await everything(request, f.username)), stored: partsApart(was, await stored(page.request)) });
  // The role goes under the open view.
  await fromTheMenu(page);
  expect((await page.request.get("/dev/admin?role=user")).status()).toBe(200);
  await use(page);
  await page.waitForTimeout(2500);
  fact("Q1 no longer an admin", { told: await telling(page), visitors: differ(before, await everything(request, f.username)), now: brief(await stored(page.request)) });
});

test("Q2. they were logged out elsewhere before they press Use", async ({ page, request }) => {
  const f = await earlierPage("loggedout");
  await openRefresh(page, f);
  const before = await see(request, f);
  await showMe(page);
  await page.context().clearCookies({ name: "exhbt_dev_user" });
  await use(page);
  await page.waitForTimeout(2500);
  fact("Q2", { told: await telling(page), visitorsPageSame: before === (await see(request, f)) });
});

/* ---------- A second press, and a link at once ---------- */

/** What a press there would land on. */
const under = (page: Page, x: number, y: number) =>
  page.evaluate(([x, y]) => {
    const el = document.elementFromPoint(x!, y!);
    const a = el?.closest("a[href], button");
    return { el: el ? `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)}` : null, link: a ? `${a.tagName.toLowerCase()} ${a.getAttribute("href") ?? ""} ${(a.getAttribute("aria-label") ?? a.textContent ?? "").trim().slice(0, 60)}` : null };
  }, [x, y]);
async function twice(page: Page, x: number, y: number, gap: number) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.up();
  if (gap) await page.waitForTimeout(gap);
  const second = await under(page, x, y);
  await page.mouse.down();
  await page.mouse.up();
  return second;
}
const middle = async (page: Page, of: ReturnType<typeof undoOnTheMessage>) => {
  const b = (await of.boundingBox())!;
  return [b.x + b.width / 2, b.y + b.height / 2] as const;
};

for (const gap of [0, 60, 130, 220])
  test(`R1. Undo on the message pressed twice, ${gap} ms apart`, async ({ page, request }) => {
    const f = await earlierPage(`dbl${gap}`, "bloom", { featured: "rota" });
    await openRefresh(page, f);
    await savedOnce(page, f);
    const before = await see(request, f);
    await showMe(page);
    await use(page);
    await waitSaved(page);
    await page.waitForTimeout(500);
    const [x, y] = await middle(page, undoOnTheMessage(page));
    const second = await twice(page, x, y, gap);
    await page.waitForTimeout(3000);
    const at = new URL(page.url()).pathname;
    fact(`R1 ${gap}`, { x, y, second, at, editorThere: await page.locator('[data-editor="portfolio"]').count(), sheet: await page.evaluate(() => window.__portfolioEditor?.ui().sheet ?? null), visitorsPageSame: before === (await see(request, f)), look: (await stored(page.request)).look, told: await telling(page) });
  });

for (const gap of [0, 130])
  test(`R2. Not now pressed twice, ${gap} ms apart`, async ({ page }) => {
    const f = await earlierPage(`dbn${gap}`, "bloom", { featured: "rota" });
    await openRefresh(page, f);
    await settle(page);
    const [x, y] = await middle(page, offer(page).getByRole("button", { name: "Not now", exact: true }));
    const second = await twice(page, x, y, gap);
    await page.waitForTimeout(3000);
    fact(`R2 ${gap}`, { x, y, second, at: new URL(page.url()).pathname, sheet: await page.evaluate(() => window.__portfolioEditor?.ui().sheet ?? null), told: await telling(page) });
  });

for (const gap of [0, 130])
  test(`R3. Use Plate pressed twice with less motion, ${gap} ms apart`, async ({ page, request }) => {
    const f = await earlierPage(`dbu${gap}`, "bloom", { featured: "rota" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openRefresh(page, f);
    await showMe(page);
    const [x, y] = await middle(page, view(page).getByRole("button", { name: "Use Plate", exact: true }));
    const second = await twice(page, x, y, gap);
    await page.waitForTimeout(3000);
    fact(`R3 ${gap}`, { x, y, second, at: new URL(page.url()).pathname, sheet: await page.evaluate(() => window.__portfolioEditor?.ui().sheet ?? null), told: await telling(page), visitorsLook: themeOf(await see(request, f)) });
  });

for (const [slow, delay] of [[1, 0], [1, 100], [6, 0], [6, 100], [6, 300]] as const)
  test(`R4. a link pressed ${delay} ms after the view has gone, ${slow} times slower`, async ({ page, request }) => {
    const f = await earlierPage(`link${slow}${delay}`);
    await openRefresh(page, f);
    await savedOnce(page, f);
    await showMe(page);
    if (slow > 1) await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: slow });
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
    await press(view(page), "Use Plate");
    await page.waitForTimeout(slow > 1 ? 12_000 : 6000);
    const at = new URL(page.url()).pathname;
    const seen = await page.evaluate(() => (window as unknown as { seen?: unknown }).seen ?? null);
    const editor = await page.evaluate(() => (window.__portfolioEditor ? { waiting: window.__portfolioEditor.waiting(), save: window.__portfolioEditor.save(), look: window.__portfolioEditor.state().arrangement.themeId } : null));
    const visitorsLook = themeOf(await see(request, f));
    await page.goto("/portfolio");
    await waitReady(page);
    await settle(page);
    await page.waitForTimeout(1500);
    fact(`R4 ${slow} ${delay}`, { seen, at, onThePage: await page.locator('[data-editor="portfolio"]').count(), editor, visitorsLook, back: { canvas: (await stateNow(page)).arrangement.themeId, notice: (await page.locator("[data-kept-offer]").innerText().catch(() => "none")).replace(/\s+/g, " ").slice(0, 90), visitorsLook: themeOf(await see(request, f)) } });
  });

test("R5. main's own way: a look picked by hand, and the same link pressed at once", async ({ page, request }) => {
  const f = await earlierPage("byhand");
  await openRefresh(page, f);
  await savedOnce(page, f);
  await page.evaluate(() => {
    window.__portfolioEditor!.api.change((s) => ({ ...s, arrangement: { ...s.arrangement, themeId: "mono" } }), "changed the look to Mono");
    const link = [...document.querySelectorAll<HTMLAnchorElement>("a[href]")].find((a) => new URL(a.href).origin === location.origin && !["/portfolio", "/"].includes(new URL(a.href).pathname) && a.getClientRects().length > 0 && !a.target && !new URL(a.href).pathname.startsWith("/p/"));
    link?.click();
  });
  await page.waitForTimeout(6000);
  fact("R5", { at: new URL(page.url()).pathname, visitorsLook: themeOf(await see(request, f)) });
});
