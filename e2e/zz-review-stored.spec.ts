import { createHash } from "node:crypto";
import type { APIRequestContext, Browser, Page, Route } from "@playwright/test";
import { REFRESH_COOKIE, STRIP_COOKIE } from "../components/portfolio-editor/bar/strip-cookie";
import { TRY_OWN_COOKIE } from "../lib/try-first";
import { withLinks } from "./fixtures/job-links";
import { FULL, PORTFOLIO_PAGES, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { tileId, tilePage } from "./fixtures/tiles/pages";
import { expect, fresh, saveState, seed, setKind, settle, signIn, stateNow, test, textbox, typeIn, undoLabel, waitReady, waitSaved } from "./portfolio-editor";
import { bothDrawn, copy, LOOKS_OUT, offer, openRefresh, press, REFRESH_ON, said, showMe, tell, view } from "./refresh-page";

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
const themeOf = (html: string | undefined) => /data-theme="([^"]+)"/.exec(html ?? "")?.[1] ?? /data-look="([^"]+)"/.exec(html ?? "")?.[1] ?? null;
/** What is stored, as its owner's own copy of their data gives it. */
async function stored(by: APIRequestContext) {
  const d = (await (await by.get("/api/account/export")).json()) as { profile: Record<string, unknown>; exhbts: Record<string, unknown>[]; curatedLinks: Record<string, unknown>[] };
  const { themeId, layout, featuredExhbtId, name, headline, bio } = d.profile;
  return { look: themeId, layout, star: featuredExhbtId, words: { name, headline, bio }, order: d.exhbts.map((e) => [e.id, e.hiddenOnPortfolio]), links: d.curatedLinks };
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

/* ---------- An old tab or another device ---------- */

test.describe("two places at once", () => {
  for (const how of ["Not now", "Keep mine", "the cross", "Escape", "Back"] as const)
    test(`A. the phone has newer words; ${how} on the laptop, opened before`, async ({ page, browser, request }) => {
      const f = await earlierPage("oldtab");
      await openRefresh(page, f);
      await expect(offer(page)).toBeVisible();
      const phone = await another(browser, f);
      await typeIn(phone, "profile.headline", "Newer words from the phone");
      await waitSaved(phone);
      const before = await see(request, f), was = await stored(phone.request);
      if (how !== "Not now") await showMe(page);
      if (how === "Not now") await press(offer(page), "Not now");
      if (how === "Keep mine") await press(view(page), "Keep mine");
      if (how === "the cross") await press(view(page), "Close and keep mine");
      if (how === "Escape") await page.keyboard.press("Escape");
      if (how === "Back") await page.goBack();
      await expect(said(page, NOT_NOW)).toBeVisible();
      await waitSaved(page);
      const after = await see(request, f), now = await stored(phone.request);
      fact(`A ${how}`, { visitorsPageSame: before === after, visitorsHadNewWords: before.includes("Newer words from the phone"), visitorsHaveNewWords: after.includes("Newer words from the phone"), was: brief(was), now: brief(now), told: await telling(page) });
      await phone.context().close();
    });

  test("A2. the phone has used a new look and typed; Not now on the laptop, opened before", async ({ page, browser, request }) => {
    const f = await earlierPage("oldtabused", "bloom", { featured: "rota" });
    await openRefresh(page, f);
    const phone = await another(browser, f);
    await showMe(phone);
    await use(phone);
    await waitSaved(phone);
    await typeIn(phone, "profile.headline", "Newer words from the phone");
    await waitSaved(phone);
    const before = await see(request, f), was = await stored(phone.request);
    await press(offer(page), "Not now");
    await expect(said(page, NOT_NOW)).toBeVisible();
    await waitSaved(page);
    const after = await see(request, f), now = await stored(phone.request);
    await phone.reload();
    await waitReady(phone);
    await settle(phone);
    await bar(phone).getByRole("button", { name: "Look", exact: true }).click();
    await expect(lines(phone)).toBeVisible();
    fact("A2", { visitorsLook: [themeOf(before), themeOf(after)], newWords: [before.includes("Newer words from the phone"), after.includes("Newer words from the phone")], was: brief(was), now: brief(now), phoneLater: { offered: await phone.locator(".pe-offer").count(), menu: (await lines(phone).innerText()).replace(/\s+/g, " ") } });
    await phone.context().close();
  });

  test("A3. two tabs of one browser: the other tab has newer words, and this one says so", async ({ page, request }) => {
    const f = await earlierPage("twotabs");
    await openRefresh(page, f);
    const other = await page.context().newPage();
    await other.goto("/portfolio");
    await waitReady(other);
    await settle(other);
    await typeIn(other, "profile.headline", "Newer words from the other tab");
    await waitSaved(other);
    const before = await see(request, f);
    const notice = await page.locator("[data-other-tab]").innerText().catch(() => "none");
    await press(offer(page), "Not now");
    await expect(said(page, NOT_NOW)).toBeVisible();
    await waitSaved(page);
    const after = await see(request, f);
    fact("A3", { notice: notice.replace(/\s+/g, " "), newWords: [before.includes("Newer words from the other tab"), after.includes("Newer words from the other tab")], visitorsPageSame: before === after });
    await other.close();
  });

  test("A4. someone with job links comes back to the old tab: it asks for the page again first", async ({ page, browser, request }) => {
    const f = { ...withLinks("oldjobs"), look: "classic" };
    await openRefresh(page, f);
    const show = (v: "hidden" | "visible") =>
      page.evaluate((s) => {
        Object.defineProperty(document, "visibilityState", { value: s, configurable: true });
        Object.defineProperty(document, "hidden", { value: s === "hidden", configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      }, v);
    await show("hidden");
    const phone = await another(browser, f);
    await typeIn(phone, "profile.headline", "Newer words from the phone");
    await waitSaved(phone);
    const before = await see(request, f);
    await page.waitForTimeout(2500);
    await show("visible");
    await page.waitForTimeout(4000);
    const stillOffered = await offer(page).count();
    const oldWords = (await stateNow(page)).profile.headline;
    if (stillOffered) {
      await press(offer(page), "Not now");
      await expect(said(page, NOT_NOW)).toBeVisible();
      await waitSaved(page);
    }
    const after = await see(request, f);
    fact("A4", { stillOffered, laptopShows: oldWords, newWords: [before.includes("Newer words from the phone"), after.includes("Newer words from the phone")] });
    await phone.context().close();
  });

  test("A5. Use in the old tab, then Undo: the phone's words", async ({ page, browser, request }) => {
    const f = await earlierPage("olduse");
    await openRefresh(page, f);
    await showMe(page);
    const phone = await another(browser, f);
    await typeIn(phone, "profile.headline", "Newer words from the phone");
    await waitSaved(phone);
    const before = await see(request, f);
    await use(page);
    await waitSaved(page);
    const used = await see(request, f);
    await undoOnTheMessage(page).click();
    await expect(said(page, BACK)).toBeVisible();
    await waitSaved(page);
    const after = await see(request, f);
    fact("A5", { newWords: [before, used, after].map((h) => h.includes("Newer words from the phone")), looks: [before, used, after].map(themeOf), backAsItWas: before === after });
    await phone.context().close();
  });

  test("A6. the phone used a look; a word typed in the old tab, as on main", async ({ page, browser, request }) => {
    const f = await earlierPage("oldtyped", "bloom", { featured: "rota" });
    await openRefresh(page, f);
    const phone = await another(browser, f);
    await showMe(phone);
    await use(phone);
    await waitSaved(phone);
    const before = await see(request, f);
    await typeIn(page, "profile.headline", "Typed in the old tab");
    await waitSaved(page);
    const after = await see(request, f), now = await stored(page.request);
    fact("A6", { looks: [before, after].map(themeOf), now: brief(now) });
    await phone.context().close();
  });
});

/* ---------- What is allowed changes under an open tab ---------- */

test.describe("the plan, or the switch, changes under an open tab", () => {
  test("B. the new looks are switched off between Show me and Use", async ({ page, request }) => {
    const f = await earlierPage("looksoff");
    await openRefresh(page, f);
    const before = await see(request, f);
    await showMe(page);
    await tell(page, "/dev/themes?set=off");
    await use(page);
    await page.waitForTimeout(2500);
    const told = await telling(page);
    const after = await see(request, f), now = await stored(page.request);
    fact("B used", { told, visitorsLook: [themeOf(before), themeOf(after)], visitorsPageSame: before === after, now: brief(now), canvas: (await stateNow(page)).arrangement.themeId });
    await undoOnTheMessage(page).click();
    await expect(said(page, BACK)).toBeVisible();
    await waitSaved(page);
    fact("B undone", { told: await telling(page), visitorsPageSame: before === (await see(request, f)), now: brief(await stored(page.request)) });
  });

  test("B2. an admin's own try ends between Show me and Use", async ({ page, request, baseURL }) => {
    const f = await earlierPage("adminoff");
    await seed(page, f);
    await setKind(page, "page");
    await page.context().addCookies([{ name: STRIP_COOKIE, value: encodeURIComponent(`dev-${f.username}@example.com`), url: baseURL! }]);
    await signIn(page, f.username, "/account");
    expect((await page.request.get("/dev/admin?role=admin")).status()).toBe(200);
    await page.context().addCookies([{ name: TRY_OWN_COOKIE, value: "themes.tiles.refresh", url: baseURL! }]);
    await page.goto("/portfolio");
    await waitReady(page);
    await settle(page);
    const before = await see(request, f);
    fact("B2 offered to an admin", { offered: await offer(page).count(), health: await (await request.get("/api/health?only=refresh")).text(), themes: await (await request.get("/api/health?only=themes")).text() });
    await showMe(page);
    await use(page);
    await waitSaved(page);
    const used = await see(request, f);
    await undoOnTheMessage(page).click();
    await waitSaved(page);
    fact("B2 an admin", { looks: [before, used].map(themeOf), backAsItWas: before === (await see(request, f)) });
    await fromTheMenu(page);
    expect((await page.request.get("/dev/admin?role=user")).status()).toBe(200);
    await use(page);
    await page.waitForTimeout(2500);
    fact("B2 no longer an admin", { told: await telling(page), visitorsPageSame: before === (await see(request, f)), now: brief(await stored(page.request)) });
  });

  test("C. the plan ends between Show me and Use", async ({ page, request }) => {
    const f = await earlierPage("planends", "exhbt");
    await openRefresh(page, f);
    await showMe(page);
    await page.request.get("/dev/plan?plan=free", { maxRedirects: 0 });
    const before = await stored(page.request);
    await use(page);
    await page.waitForTimeout(2500);
    fact("C used", { told: await telling(page), now: brief(await stored(page.request)) });
    await typeIn(page, "profile.headline", "Typed after Use");
    await page.waitForTimeout(2500);
    fact("C typed after", { told: await telling(page), now: brief(await stored(page.request)) });
    await bar(page).getByRole("button", { name: /^Undo/ }).click();
    await page.waitForTimeout(500);
    if ((await stateNow(page)).arrangement.themeId === "plate") await bar(page).getByRole("button", { name: /^Undo/ }).click();
    await page.waitForTimeout(2500);
    const now = await stored(page.request);
    fact("C undone", { told: await telling(page), now: brief(now), layoutSame: JSON.stringify(now.layout) === JSON.stringify(before.layout) });
    void request;
  });

  test("E. the plan ends between Use and Undo", async ({ page }) => {
    const f = await earlierPage("planendslater", "notebook");
    await openRefresh(page, f);
    await showMe(page);
    await use(page);
    await waitSaved(page);
    await said(page, "Your new look is live.").hover();
    await page.request.get("/dev/plan?plan=free", { maxRedirects: 0 });
    await undoOnTheMessage(page).click();
    await page.waitForTimeout(2500);
    fact("E undone", { told: await telling(page), canvas: (await stateNow(page)).arrangement.themeId, now: brief(await stored(page.request)) });
    await typeIn(page, "profile.headline", "Typed after Undo");
    await page.waitForTimeout(2500);
    fact("E typed after", { told: await telling(page), now: brief(await stored(page.request)) });
    await page.reload();
    await waitReady(page);
    await settle(page);
    await page.waitForTimeout(500);
    const notice = await page.locator("[data-kept-offer]").innerText().catch(() => "none");
    fact("E reloaded", { notice: notice.replace(/\s+/g, " "), canvas: (await stateNow(page)).arrangement.themeId });
    if (notice !== "none") {
      await page.locator("[data-kept-offer]").getByRole("button", { name: "Put back your last changes" }).click();
      await page.waitForTimeout(2500);
      fact("E put back", { told: await telling(page), now: brief(await stored(page.request)) });
    }
    await page.request.get("/dev/plan?plan=max", { maxRedirects: 0 });
    await page.reload();
    await waitReady(page);
    await settle(page);
    await page.waitForTimeout(500);
    fact("E the plan back, reloaded", { canvas: (await stateNow(page)).arrangement.themeId, now: brief(await stored(page.request)), notice: (await page.locator("[data-kept-offer]").count()) > 0 });
  });

  test("D. the plan comes back between the offer and Not now, with a look held", async ({ page, request }) => {
    const f = await earlierPage("planback", "ledger", { plan: "free" });
    await openRefresh(page, f);
    await expect(offer(page)).toBeVisible();
    await page.request.get("/dev/plan?plan=max", { maxRedirects: 0 });
    const before = await see(request, f);
    await press(offer(page), "Not now");
    await expect(said(page, NOT_NOW)).toBeVisible();
    await waitSaved(page);
    const after = await see(request, f);
    fact("D", { looks: [before, after].map(themeOf), visitorsPageSame: before === after, now: brief(await stored(page.request)) });
  });
});

/* ---------- The network, a reload, a word on its way ---------- */

test.describe("while a save is on its way, or can't go", () => {
  test("N1. offline as Use is pressed, then online: try again, then Undo", async ({ page, request }) => {
    const f = await earlierPage("offline", "mono", { featured: "signs" });
    await openRefresh(page, f);
    const before = await see(request, f), was = await stored(page.request);
    await showMe(page);
    await page.context().setOffline(true);
    await use(page);
    await page.waitForTimeout(2500);
    const offline = await telling(page);
    await page.waitForTimeout(3000);
    fact("N1 offline", { told: offline, later: await telling(page), visitorsPageSame: before === (await see(request, f)) });
    await page.context().setOffline(false);
    const again = page.locator('[data-editor="portfolio"]').getByRole("button", { name: /try again|retry/i }).first();
    if (await again.count()) await again.click();
    await waitSaved(page);
    const used = await see(request, f);
    fact("N1 online", { told: await telling(page), looks: [before, used].map(themeOf) });
    await bar(page).getByRole("button", { name: /^Undo/ }).click();
    await waitSaved(page);
    fact("N1 undone", { visitorsPageSame: before === (await see(request, f)), storedSame: JSON.stringify(was) === JSON.stringify(await stored(page.request)) });
  });

  test("N2. offline: Use and Undo both, then a word online", async ({ page, request }) => {
    const f = await earlierPage("offlineboth", null);
    await openRefresh(page, f);
    const before = await see(request, f), was = await stored(page.request);
    await showMe(page);
    await page.context().setOffline(true);
    await use(page);
    await expect(undoOnTheMessage(page)).toBeVisible();
    await undoOnTheMessage(page).click();
    await page.waitForTimeout(2000);
    const told = await telling(page);
    await page.context().setOffline(false);
    await typeIn(page, "profile.headline", "Online again");
    await waitSaved(page);
    const now = await stored(page.request);
    fact("N2", { told, looks: [was.look, now.look], refresh: (now.layout as { refresh?: unknown }).refresh ?? null, hang: Boolean((now.layout as { hang?: unknown }).hang), visitorsPageSameButTheWord: before.split(f.person.headline!).join("Online again") === (await see(request, f)) });
  });

  test("N3. Use, then a reload before its save has gone: put back, then Go back to it", async ({ page, request }) => {
    const f = await earlierPage("reloaded", "studio", { featured: "galaxies" });
    await openRefresh(page, f);
    const before = await see(request, f), was = await stored(page.request);
    await showMe(page);
    const saves = await holdSaves(page);
    await use(page);
    await expect.poll(() => saves.held.length).toBeGreaterThan(0);
    await page.reload();
    await waitReady(page);
    await settle(page);
    await saves.release();
    const notice = await page.locator("[data-kept-offer]").innerText().catch(() => "none");
    fact("N3 reloaded", { notice: notice.replace(/\s+/g, " "), canvas: (await stateNow(page)).arrangement.themeId, offered: await offer(page).count(), visitorsPageSame: before === (await see(request, f)) });
    await page.locator("[data-kept-offer]").getByRole("button", { name: "Put back your last changes" }).click();
    await waitSaved(page);
    const used = await see(request, f);
    await bar(page).getByRole("button", { name: "Look", exact: true }).click();
    await expect(lines(page)).toBeVisible();
    const menu = (await lines(page).innerText()).replace(/\s+/g, " ");
    await lines(page).getByRole("button", { name: /^Your page before/ }).click();
    await waitSaved(page);
    const after = await see(request, f), now = await stored(page.request);
    fact("N3 put back, then gone back", { look: themeOf(used), menu, visitorsPageSame: before === after, look2: [was.look, now.look], star: was.star === now.star, order: JSON.stringify(was.order) === JSON.stringify(now.order) });
  });

  test("N4. Use, then a reload before its save has gone: left out", async ({ page, request }) => {
    const f = await earlierPage("leftout");
    await openRefresh(page, f);
    const before = await see(request, f);
    await showMe(page);
    const saves = await holdSaves(page);
    await use(page);
    await expect.poll(() => saves.held.length).toBeGreaterThan(0);
    await page.reload();
    await waitReady(page);
    await settle(page);
    await saves.release();
    await page.locator("[data-kept-offer]").getByRole("button", { name: "Leave them out" }).click();
    await page.reload();
    await waitReady(page);
    await settle(page);
    const cookie = (await page.context().cookies()).some((c) => c.name === REFRESH_COOKIE);
    fact("N4", { visitorsPageSame: before === (await see(request, f)), now: brief(await stored(page.request)), offeredAgain: await offer(page).count(), cookieSaysAnswered: cookie });
  });

  test("N5. words typed just before Show me, while the save is held after Use, and after Undo", async ({ page, request }) => {
    const f = await earlierPage("words", "night", { featured: "signs" });
    await openRefresh(page, f);
    const was = await stored(page.request);
    await typeIn(page, "profile.headline", ", one", { append: true });
    await press(offer(page), "Show me");
    await bothDrawn(page);
    const inTheCopy = [await copy(page, "now").getByText(`${f.person.headline}, one`).count(), await copy(page, "new").getByText(`${f.person.headline}, one`).count()];
    await waitSaved(page);
    const saves = await holdSaves(page);
    await use(page);
    await textbox(page, "profile.headline").focus();
    await page.keyboard.press("End");
    await page.keyboard.type(", two");
    await page.waitForTimeout(1200);
    await page.keyboard.type(", three");
    await saves.release();
    await waitSaved(page);
    const used = await stored(page.request);
    await expect(undoOnTheMessage(page)).toBeVisible();
    await undoOnTheMessage(page).click();
    await expect(said(page, BACK)).toBeVisible();
    await waitSaved(page);
    const now = await stored(page.request);
    const html = await see(request, f);
    fact("N5", { inTheCopy, used: brief(used), now: brief(now), visitors: [themeOf(html), html.includes(`${f.person.headline}, one, two, three`)], sameButTheWords: JSON.stringify({ ...was, words: { ...was.words, headline: now.words.headline } }) === JSON.stringify(now) });
  });

  test("N6. a link pressed the moment the view closes, the save still to go", async ({ page, request }) => {
    const f = await earlierPage("linkpressed");
    await openRefresh(page, f);
    await showMe(page);
    const to = await page.evaluate(() => {
      const link = [...document.querySelectorAll<HTMLAnchorElement>("a[href]")].find((a) => new URL(a.href).origin === location.origin && !["/portfolio", "/"].includes(new URL(a.href).pathname) && a.getClientRects().length > 0 && !a.target && !new URL(a.href).pathname.startsWith("/p/"));
      if (!link) return null;
      const seen = new MutationObserver(() => {
        if (document.querySelector("[data-refresh-view]")) return;
        seen.disconnect();
        link.click();
      });
      seen.observe(document.body, { childList: true, subtree: true });
      return new URL(link.href).pathname;
    });
    await press(view(page), "Use Plate");
    if (to) await page.waitForURL((u) => u.pathname === to, { timeout: 20_000 }).catch(() => {});
    await page.waitForTimeout(3000);
    const at = new URL(page.url()).pathname;
    const html = await see(request, f);
    fact("N6", { to, at, visitorsLook: themeOf(html), now: brief(await stored(page.request)) });
    await page.goto("/portfolio");
    await waitReady(page);
    fact("N6 back", { canvas: (await stateNow(page)).arrangement.themeId, notice: await page.locator("[data-kept-offer]").count() });
  });

  test("N7. Undo pressed twice at once, and the keyboard's Undo after it", async ({ page, request }) => {
    const f = await earlierPage("twice", "bloom", { featured: "rota" });
    await openRefresh(page, f);
    const before = await see(request, f), was = await stored(page.request);
    await showMe(page);
    await use(page);
    await waitSaved(page);
    await undoOnTheMessage(page).dblclick().catch(() => {});
    await expect(said(page, BACK)).toBeVisible();
    await waitSaved(page);
    const once = { visitors: before === (await see(request, f)), stored: JSON.stringify(was) === JSON.stringify(await stored(page.request)), label: await undoLabel(page) };
    await page.locator("#pe-heading").focus();
    await page.keyboard.press("ControlOrMeta+z");
    await page.waitForTimeout(1500);
    await waitSaved(page);
    fact("N7", { once, afterTheKeys: { visitors: before === (await see(request, f)), stored: JSON.stringify(was) === JSON.stringify(await stored(page.request)) } });
  });

  test("N8. a day later, the sizes pulled by hand: Go back to it", async ({ page, request }) => {
    const f = await earlierPage("daylater", "notebook", { featured: "rota", jobLinks: [{ slug: "tiles-job", company: "Larkhill Energy", roleTitle: "Analyst", intro: "Hello.", picks: [{ exhbt: "power", reason: "It fits." }, { exhbt: "signs", reason: "" }], matched: ["power", "signs"] } as never, { slug: "plain-job", company: "Moor Bank", roleTitle: "Assistant", intro: "", picks: [{ exhbt: "rota", reason: "It fits." }] }] });
    const { ids } = await openRefresh(page, f);
    const [slugs, jobs] = [["power", "signs"], ["tiles-job", "plain-job"]];
    const before = await everything(request, f.username, slugs, jobs), twice = await everything(request, f.username, slugs, jobs);
    const steady = Object.keys(before).filter((k) => before[k] === twice[k]);
    const was = await stored(page.request);
    await showMe(page);
    await use(page);
    await waitSaved(page);
    const used = await everything(request, f.username, slugs, jobs);
    await page.reload();
    await waitReady(page);
    await settle(page);
    await page.evaluate((all) => {
      window.__portfolioEditor!.api.change((s) => ({ ...s, arrangement: { ...s.arrangement, hang: { size: { [all.power!]: 4, [all.galaxies!]: 1, [all.rota!]: 3, [all.signs!]: 1 }, shows: { [all.power!]: "words" } } } }), "pulled the tiles about");
    }, ids);
    await waitSaved(page);
    const pulled = await everything(request, f.username, slugs, jobs);
    await page.reload();
    await waitReady(page);
    await settle(page);
    await bar(page).getByRole("button", { name: "Look", exact: true }).click();
    await lines(page).getByRole("button", { name: /^Your page before/ }).click();
    await expect(said(page, BACK)).toBeVisible();
    await waitSaved(page);
    const after = await everything(request, f.username, slugs, jobs), now = await stored(page.request);
    fact("N8", { statuses: statuses(before), notSteady: Object.keys(before).filter((k) => !steady.includes(k)), usedChanged: differ(before, used, steady), pulledChanged: differ(used, pulled, steady), afterGoBackStillDifferent: differ(before, after, steady), look: [was.look, now.look], star: was.star === now.star, order: JSON.stringify(was.order) === JSON.stringify(now.order), hangStays: Boolean((now.layout as { hang?: unknown }).hang) });
    // And the bar's Undo of going back, then Undo of nothing more.
    await bar(page).getByRole("button", { name: /^Undo/ }).click();
    await waitSaved(page);
    fact("N8 the bar's Undo of it", { visitorsAsWhenPulled: differ(pulled, await everything(request, f.username, slugs, jobs), steady) });
  });
});

/* ---------- Every kind of page, to the byte ---------- */

type Kind = { name: string; f: PortfolioFixture };
const JOBS = (f: PortfolioFixture) => {
  const live = f.exhbts.filter((e) => !e.draft).map((e) => e.key);
  return [
    { slug: "zz-reasons", company: "Larkhill Energy", roleTitle: "Analyst", intro: "Hello.", picks: live.slice(0, 3).map((exhbt, i) => ({ exhbt, reason: i ? "" : "It fits." })) },
    { slug: "zz-tiles", company: "Moor Bank", roleTitle: "Assistant", intro: "Hello.", picks: live.slice(0, 2).map((exhbt, i) => ({ exhbt, reason: "It fits.", ...(i ? {} : { size: 3 }) })), matched: live.slice(0, 2) },
    { slug: "zz-off", company: "Weir Media", roleTitle: "Runner", intro: "", picks: live.slice(0, 1).map((exhbt) => ({ exhbt, reason: "" })), status: "off" },
  ] as never;
};
const seenKinds = new Set<string>();
const KINDS: Kind[] = PORTFOLIO_PAGES.filter((p) => p.view !== "owner" && !seenKinds.has(p.fixture.username) && seenKinds.add(p.fixture.username)).map((p) => ({ name: p.name, f: p.fixture }));
const base = PORTFOLIO_PAGES[0]!.fixture;
KINDS.push(
  { name: "a look withdrawn since", f: { ...base, look: "sunrise-of-old" } },
  { name: "tiles there already", f: { ...base, look: "classic", layout: { ...(base.layout as object), hang: { size: {}, shows: {} } } } },
  { name: "on Premium", f: { ...base, look: "classic-ochre", plan: "premium" } },
  { name: "out of search, with an aim and a draft", f: { ...base, look: "mono", person: { ...base.person, hideFromSearch: true }, layout: { ...(base.layout as object), aim: "zz-secret-aim" }, exhbts: base.exhbts.map((e, i) => ({ ...e, draft: i === 1, hidden: i === 2 })) } },
);

for (const [i, { name, f: made }] of KINDS.entries())
  test(`K. to the byte: ${name}`, async ({ page, request }) => {
    const f: PortfolioFixture = { ...fresh(made, `kind${i}`) };
    if (f.plan === "max") f.jobLinks = [...(f.jobLinks ?? []), ...(JOBS(f) as never[])];
    const slugs = f.exhbts.filter((e) => !e.draft).slice(0, 2).map((e) => e.slug);
    const jobs = (f.jobLinks ?? []).map((l) => l.slug);
    const all = () => everything(request, f.username, slugs, jobs);
    await openRefresh(page, f);
    await settle(page);
    const before = await all(), twice = await all();
    const steady = Object.keys(before).filter((k) => before[k] === twice[k]);
    const offered = await offer(page).count();
    if (offered) {
      await press(offer(page), "Not now");
      await expect(said(page, NOT_NOW)).toBeVisible();
      await waitSaved(page);
    }
    const later = await all(), was = await stored(page.request);
    await fromTheMenu(page);
    const looking = await all();
    await use(page);
    await waitSaved(page);
    const used = await all();
    await undoOnTheMessage(page).click();
    await expect(said(page, BACK)).toBeVisible();
    await waitSaved(page);
    const undone = await all(), nowStored = await stored(page.request);
    await fromTheMenu(page);
    await use(page);
    await waitSaved(page);
    const second = await all();
    await page.reload();
    await waitReady(page);
    await settle(page);
    await bar(page).getByRole("button", { name: "Look", exact: true }).click();
    await lines(page).getByRole("button", { name: /^Your page before/ }).click();
    await expect(said(page, BACK)).toBeVisible();
    await waitSaved(page);
    const back = await all();
    const marks = [...Object.entries(used), ...Object.entries(second), ...Object.entries(later)].filter(([, v]) => /zz-secret-aim|"refresh"|\\"refresh\\"|"said"|\\"said\\"|"hung"|\\"hung\\"/.test(v)).map(([k]) => k);
    fact(`K ${name}`, {
      offered,
      odd: Object.entries(statuses(before)).filter(([, s]) => s !== "200"),
      notSteady: Object.keys(before).filter((k) => !steady.includes(k)),
      afterNotNow: differ(before, later, steady),
      whileLooking: differ(before, looking, steady),
      changedByUse: differ(before, used, steady),
      afterUndo: differ(before, undone, steady),
      afterGoBack: differ(before, back, steady),
      storedSameAfterUndo: JSON.stringify(was) === JSON.stringify(nowStored),
      noteSeen: marks,
    });
    const bad = differ(before, undone, steady)[0] ?? differ(before, later, steady)[0] ?? differ(before, back, steady)[0];
    if (bad) {
      const [x, y] = [before[bad]!, (differ(before, undone, steady)[0] ? undone : differ(before, later, steady)[0] ? later : back)[bad]!];
      let at = 0;
      while (x[at] === y[at]) at++;
      fact(`K ${name} first difference in ${bad}`, { was: x.slice(Math.max(0, at - 120), at + 160), now: y.slice(Math.max(0, at - 120), at + 160), lengths: [x.length, y.length] });
    }
  });

/* ---------- The note, and an address that changed ---------- */

test("S. a page with every part of a note stored, and the same page with none, are the same to the byte everywhere", async ({ page, request }) => {
  const f = { ...fresh(base, "marked"), look: "classic" };
  f.jobLinks = JOBS(f);
  const slugs = f.exhbts.map((e) => e.slug), jobs = (f.jobLinks ?? []).map((l) => l.slug);
  await seed(page, f);
  const without = await everything(request, f.username, slugs, jobs), twice = await everything(request, f.username, slugs, jobs);
  const steady = Object.keys(without).filter((k) => without[k] === twice[k]);
  const id = tileId(f.username, "queue");
  await seed(page, { ...f, layout: { ...(f.layout as object), aim: "zz-secret-aim", refresh: { on: "2026-12-24", said: "used", from: "zz-secret-look", to: "classic", hang: { size: { [id]: 3 }, shows: { [id]: "quote" } }, hung: "32144", star: { id: "zz-secret-star", at: 3 } } } });
  const withNote = await everything(request, f.username, slugs, jobs);
  await setKind(page, "page");
  await tell(page, LOOKS_OUT, REFRESH_ON);
  await signIn(page, f.username);
  await waitReady(page);
  fact("S", { asked: Object.keys(without).length, statuses: statuses(without), notSteady: Object.keys(without).filter((k) => !steady.includes(k)), different: differ(without, withNote, steady), marked: Object.entries(withNote).filter(([, v]) => /zz-secret|"hung"|32144/.test(v)).map(([k]) => k), ownerHasIt: (await stateNow(page)).arrangement.refresh, ownersCopy: (await stored(page.request)).layout });
});

test("U. an address changed between Use and Undo", async ({ page, request }) => {
  const f = await earlierPage("moved", "bloom", { featured: "rota" });
  await openRefresh(page, f);
  const before = await everything(request, f.username);
  await showMe(page);
  await use(page);
  await waitSaved(page);
  await said(page, "Your new look is live.").hover();
  const name = `${f.username}-b`;
  const claimed = await (await page.request.post("/dev/start", { data: { claim: name } })).json();
  const oldAddress = await everything(request, f.username);
  await undoOnTheMessage(page).click();
  await expect(said(page, BACK)).toBeVisible();
  await waitSaved(page);
  const after = await everything(request, name);
  const renamed = Object.fromEntries(Object.entries(after).map(([k, v]) => [k, v.split(name).join(f.username)]));
  fact("U", { claimed, oldAddress: statuses(oldAddress), different: differ(before, renamed).filter((k) => !/picture/.test(k)), oldAddressAfter: statuses(await everything(request, f.username)), now: brief(await stored(page.request)) });
});

test("V. the switch is off again: what was used stays, and the note is kept", async ({ page, request }) => {
  const f = await earlierPage("offagain", "studio", { featured: "rota" });
  await openRefresh(page, f);
  const before = await see(request, f);
  await showMe(page);
  await use(page);
  await waitSaved(page);
  const used = await see(request, f);
  await tell(page, "/dev/pages?set=off");
  await page.reload();
  await waitReady(page);
  await settle(page);
  await typeIn(page, "profile.headline", "Typed with it off");
  await waitSaved(page);
  await typeIn(page, "profile.headline", f.person.headline!);
  await waitSaved(page);
  const off = brief(await stored(page.request)), same = used === (await see(request, f));
  await tell(page, REFRESH_ON);
  await page.reload();
  await waitReady(page);
  await settle(page);
  await bar(page).getByRole("button", { name: "Look", exact: true }).click();
  await lines(page).getByRole("button", { name: /^Your page before/ }).click();
  await waitSaved(page);
  fact("V", { off, visitorsSameWhileOff: same, backAsItWas: before === (await see(request, f)) });
});
