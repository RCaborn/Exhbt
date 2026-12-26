import { join } from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { withLinks } from "./fixtures/job-links";
import { go, heading, field } from "./start";
let B = ""; const WWW = "https://www.exhbt.co.uk", APP = "https://app.exhbt.co.uk";
const REPORT = join(__dirname, "fixtures", "report-with-chart.pdf");
let k = 0;
const log: Record<string, unknown[]> = {};
const enc = encodeURIComponent;
test("thirty visits", async ({ browser, request, baseURL }) => {
  test.setTimeout(1_800_000); B = new URL(baseURL!).origin;
  const t0 = Date.now(); const say = (s: string) => console.log(Math.round((Date.now() - t0) / 1000) + "s " + s);
  say("warm");
  const f = withLinks("sceptic"); 
  const s = await request.post(B + "/dev/portfolio-parity", { data: f, timeout: 100_000 }); say("seed " + s.status() + " " + f.username);
  const since = new Date().toISOString();
  async function visit(name: string, n: number, run: (page: Page, sent: (n: number) => Promise<void>, ctx: BrowserContext) => Promise<void>, o: { init?: () => void; two?: boolean } = {}) {
    const ctx = await browser.newContext({ baseURL: B, extraHTTPHeaders: { "x-forwarded-for": "203.0.113." + ++k } });
    for (const p of ["/dev/start?switch=on", "/dev/portfolio-kind?kind=page"]) await ctx.request.get(p, { maxRedirects: 0 });
    if (o.init) await ctx.addInitScript(o.init);
    const got: unknown[] = []; let done = 0;
    ctx.on("request", (r) => { if (r.method() === "POST" && new URL(r.url()).pathname === "/api/pv") got.push(JSON.parse(r.postData() ?? "{}")); });
    ctx.on("requestfinished", (r) => { if (new URL(r.url()).pathname === "/api/pv") done++; });
    if (o.two) {
      const cookie = (await ctx.cookies(B)).map((c) => c.name + "=" + c.value).join("; ");
      await ctx.route(/^https?:\/\/(www|app)\.exhbt\.co\.uk\//, async (route) => {
        const r = route.request(), to = new URL(r.url());
        const res = await route.fetch({ url: B + to.pathname + to.search, headers: { ...r.headers(), host: new URL(B).host, cookie, ...(to.pathname === "/api/pv" && { origin: to.origin }) }, maxRedirects: 0 }).catch(() => null);
        return res ? route.fulfill({ response: res }) : route.abort();
      });
    }
    const page = await ctx.newPage(); ctx.setDefaultTimeout(60_000);
    const from = new Date().toISOString();
    try {
      await run(page, async (n) => { await expect.poll(() => got.length, { timeout: 45_000 }).toBeGreaterThanOrEqual(n); await page.waitForTimeout(150); }, ctx);
      await page.waitForTimeout(500);
    } catch (e) { say("!! " + name + ": " + (e as Error).message.slice(0, 300).replace(/\n/g, " "));  }
    const kept = (await (await request.get(B + "/dev/events?pages=" + enc(from))).json()) as { name: string; at: string; props: object }[]; console.log("ROWS " + JSON.stringify({ name, sent: got, kept: kept.map((r) => ({ n: r.name, at: r.at, ...r.props })) })); say(name + " sent " + got.length + " expected " + n + (got.length === n ? "" : "   <<<<"));
    if (o.two) await ctx.unrouteAll({ behavior: "ignoreErrors" });
    await ctx.close();
  }
  const to = (p: Page, path: string) => p.evaluate((x) => location.assign(x), path);
  const ready = (p: Page) => expect(p.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
  const name = async (p: Page) => { await p.locator("#start-name").fill("Zebedee Quillfeather"); await go(p).click(); await expect(p).toHaveURL(/step=heading/); };
  const head = async (p: Page) => { await p.locator("[data-choice=heading-data]").click(); await go(p).click(); await expect(p).toHaveURL(/step=studying/); };
  const study = async (p: Page) => { await p.locator("#start-subject").fill("Physics"); await p.keyboard.press("Tab"); await p.locator("[data-choice^=year-]").first().click(); await go(p).click(); await expect(p).toHaveURL(/step=work/); };
  const link = async (p: Page) => { await field(p).fill("sc" + Date.now().toString(36) + k); await expect(p.locator("#start-link-said")).toContainText("Nobody has it", { timeout: 20_000 }); await go(p).click(); await expect(p.locator("#start-email")).toBeVisible({ timeout: 20_000 }); };

  await visit("1 Home from Google, away", 1, async (p, n) => { await p.goto("/", { referer: "https://www.google.com/" }); await n(1); });
  for (const i of [2, 3]) await visit(i + " Home, away", 1, async (p, n) => { await p.goto("/"); await n(1); });
  await visit("4 the start as far as the email, loaded again there, away", 9, async (p, n) => { await p.goto("/build"); await ready(p); await name(p); await head(p); await study(p); await p.getByRole("button", { name: /add work later/i }).click(); await expect(p).toHaveURL(/step=link/); await link(p); await n(7); say("url " + p.url()); await p.reload(); await ready(p); await n(9); });
  for (const i of [5, 6]) await visit(i + " Home, Pricing, away", 2, async (p, n) => { await p.goto("/"); await n(1); await p.getByRole("navigation").getByRole("link", { name: "Pricing", exact: true }).first().click(); await n(2); });
  await visit("7 Home, Pricing, Back, away", 3, async (p, n) => { await p.goto("/"); await n(1); await p.getByRole("navigation").getByRole("link", { name: "Pricing", exact: true }).first().click(); await n(2); await p.goBack(); await n(3); });
  await visit("8 poster link, Home, What is, away", 2, async (p, n) => { await p.goto("/?via=poster-leeds"); await n(1); await to(p, "/what-is-an-exhbt"); await n(2); });
  await visit("9 example, away", 1, async (p, n) => { await p.goto("/demo"); await n(1); });
  await visit("10 example, small planets, away", 2, async (p, n) => { await p.goto("/demo"); await n(1); await to(p, "/demo/small-planets"); await n(2); });
  await visit("11 Home, Pricing in a second tab, then the example in the first", 3, async (p, n, c) => { await p.goto("/"); await n(1); const [tab] = await Promise.all([c.waitForEvent("page"), p.evaluate(() => void window.open("/pricing"))]); await n(2); await to(p, "/demo"); await n(3); void tab; });
  await visit("12 Pricing, reload, away", 2, async (p, n) => { await p.goto("/pricing"); await n(1); await p.reload(); await n(2); });
  await visit("13 a page that isn't there, then Home", 2, async (p, n) => { await p.goto("/zebedee-cv"); await n(1); await p.getByRole("link", { name: "Go to the home page" }).click(); await n(2); });
  await visit("14 a page that isn't there, reload", 2, async (p, n) => { await p.goto("/quillfeather"); await n(1); await p.reload(); await n(2); });
  await visit("15 a student's page, one of its projects, Home", 3, async (p, n) => { await p.goto("/p/" + f.username); await n(1); const a = await p.locator('main a[href*="/p/' + f.username + '/"], a[href^="/p/' + f.username + '/"]').first().getAttribute("href"); say("project " + a); await to(p, a!); await n(2); await to(p, "/"); await n(3); });
  await visit("16 a job link", 1, async (p, n) => { await p.goto("/p/" + f.username + "/northfield-analyst", { referer: "https://mail.acme-employer.example/" }); await n(1); say("counted foot: " + (await p.locator("[data-counted]").count())); });
  await visit("17 a student's address with no page", 1, async (p, n) => { const r = await p.goto("/p/nobody-here-yet"); say("status " + r?.status() + " missing mark " + (await p.locator("[data-missing]").count())); await n(1); });
  await visit("18 www Pricing, a press to app, stops at name", 4, async (p, n) => { await p.goto(WWW + "/pricing"); await n(1); await expect(async () => { if (new URL(p.url()).hostname.startsWith("www")) await p.locator('main a[href="/build"]').first().click({ timeout: 3000 }); expect(p.url()).toContain(APP); }).toPass({ timeout: 40_000 }); await ready(p); await n(4); }, { two: true });
  await visit("19 Home, start, stops at heading", 4, async (p, n) => { await p.goto("/"); await n(1); await to(p, "/build"); await ready(p); await n(3); await name(p); await n(4); });
  await visit("20 Home, Pricing, start, stops at work", 7, async (p, n) => { await p.goto("/"); await n(1); await to(p, "/pricing"); await n(2); await to(p, "/build"); await ready(p); await n(4); await name(p); await head(p); await study(p); await n(7); });
  await visit("21 start, back to name, on to studying", 6, async (p, n) => { await p.goto("/build"); await ready(p); await n(2); await name(p); await n(3); await p.goBack(); await n(4); await go(p).click(); await n(5); await head(p); await n(6); });
  await visit("22 start, reload at name, away", 4, async (p, n) => { await p.goto("/build"); await ready(p); await n(2); await p.reload(); await ready(p); await n(4); });
  await visit("23 start to work, looks at Pricing, comes back, away at work", 8, async (p, n) => { await p.goto("/build"); await ready(p); await name(p); await head(p); await study(p); await n(5); await to(p, "/pricing"); await n(6); await to(p, "/build"); await ready(p); await n(7); await p.waitForTimeout(1500); say("url " + p.url()); if (await p.getByText(/welcome back/i).count()) { await go(p).click(); } await n(8); });
  await visit("24 the whole start, work left for later, by the emailed link", 10, async (p, n) => { await p.goto("/build"); await ready(p); await name(p); await head(p); await study(p); await n(5); await p.getByRole("button", { name: /add work later/i }).click(); await expect(p).toHaveURL(/step=link/); await link(p); await n(7); await p.locator("#start-email").fill("later" + Date.now() + "@example.com"); await go(p).click(); const a = p.locator('a[href*="/auth/dev"]'); await expect(a).toBeVisible({ timeout: 30_000 }); await p.goto((await a.getAttribute("href"))!); await expect(p.getByRole("heading", { name: /^Here’s your exhbt/ })).toBeVisible({ timeout: 90_000 }); await n(10); });
  await visit("25 the whole start with a file, by the emailed link", 10, async (p, n) => { await p.goto("/build"); await ready(p); await name(p); await head(p); await study(p); await n(5); await p.locator("input[data-pick=file]").setInputFiles(REPORT); await expect(p.locator(".start-file").first()).toHaveAttribute("data-status", "ready", { timeout: 60_000 }); await go(p).click(); await expect(p).toHaveURL(/step=link/); await link(p); await n(7); await p.locator("#start-email").fill("file" + Date.now() + "@example.com"); await go(p).click(); const a = p.locator('a[href*="/auth/dev"]'); await expect(a).toBeVisible({ timeout: 30_000 }); await p.goto((await a.getAttribute("href"))!); await expect(p.getByRole("heading", { name: /^Here’s your exhbt/ })).toBeVisible({ timeout: 90_000 }); await n(10); });
  await visit("26 Global Privacy Control, Home and Pricing", 0, async (p) => { await p.goto("/"); await p.goto("/pricing"); await p.waitForTimeout(800); }, { init: () => Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { get: () => true }) });
  await visit("27 an admin looks at Pricing", 1, async (p, n, c) => { await c.request.get("/auth/dev?email=adm" + Date.now() + "@example.com&next=/account", { maxRedirects: 0 }); await c.request.get("/dev/admin?role=admin"); await p.goto("/pricing"); await n(1); });
  await visit("28 from a student's page to the ads page", 1, async (p, n) => { await p.goto("/start", { referer: "http://amara.localhost:" + new URL(B).port + "/" }); await n(1); });
  await visit("29 LinkedIn, What is, start, stops at name", 3, async (p, n) => { await p.goto("/what-is-an-exhbt", { referer: "https://www.linkedin.com/" }); await n(1); await to(p, "/build"); await ready(p); await n(3); });
  await visit("30 Universities", 1, async (p, n) => { await p.goto("/universities"); await n(1); });

  const rows = (await (await request.get(B + "/dev/events?pages=" + enc(since))).json()) as object[];
  say("rows " + rows.length);
  // the board
  const ctx = await browser.newContext({ baseURL: B, viewport: { width: 1440, height: 1000 } });
  await ctx.request.get("/auth/dev?email=boss" + Date.now() + "@example.com&next=/account", { maxRedirects: 0 }); await ctx.request.get("/dev/admin?role=admin");
  const p = await ctx.newPage();
  for (const r of ["7d", "today"]) {
    await p.goto("/admin?range=" + r);
    const more = p.getByRole("button", { name: /^Show all \d+$/ }); if (await more.count()) await more.click();
    const parts: string[] = [await p.locator(".board").evaluate((b) => { const c = b.cloneNode(true) as HTMLElement; c.querySelectorAll("[aria-hidden=true], svg").forEach((x) => x.remove()); return [...c.querySelectorAll("h1,h2,h3,p,li,tr,dt,dd,figcaption")].filter((x) => !x.parentElement!.closest("li,tr,figcaption")).map((x) => x.textContent!.replace(/\s+/g, " ").trim()).join("\n"); })];
    if (r === "7d") for (const b of await p.locator(".board-page").all()) { await b.click(); parts.push("--- " + (await b.textContent())!.replace(/\s+/g, " ") + "\n" + (await p.locator(".board-picture").evaluate((x) => [x.querySelector("figcaption")!.textContent, ...[...x.querySelectorAll("tbody tr")].map((t) => "   " + [...(t as HTMLTableRowElement).cells].map((c) => c.textContent).join(" | ")), ...[...x.querySelectorAll(".board-small")].map((s) => "   * " + s.textContent)].join("\n")))); }
    console.log("BOARD " + r + "\n" + parts.join("\n") + "\nEND");
  }
  // who can see it
  const nobody = await browser.newContext({ baseURL: B }); const some = await browser.newContext({ baseURL: B });
  await some.request.get("/auth/dev?email=plain" + Date.now() + "@example.com&next=/account", { maxRedirects: 0 });
  for (const [who, c] of [["nobody", nobody], ["a student", some]] as const) for (const path of ["/admin", "/admin?range=today", "/admin/numbers", "/admin/accounts?show=waiting", "/admin/accounts?show=unconfirmed", "/admin/try"]) for (const h of [{}, { RSC: "1" }, { RSC: "1", "Next-Router-Prefetch": "1" }, { RSC: "1", "Next-Router-State-Tree": enc(JSON.stringify(["", { children: ["(app)", { children: ["admin", { children: ["__PAGE__", {}] }] }] }, null, "refetch"])) }]) {
    const r = await c.request.get(path, { headers: h as Record<string, string>, maxRedirects: 0 }); const b = await r.text();
    const leak = /Needs a look|board-|stopped here|Newest first|example\.com|looked and left|Income a year/.exec(b.replace(/plain\d+@example\.com/g, ""));
    if (r.status() !== 404 || leak) say("SEE " + who + " " + path + " " + Object.keys(h).join("+") + " " + r.status() + " " + (leak ? leak[0] : ""));
  }
  say("doors tried");
  // many
  for (const seed of [1, 2, 3, 4, 5]) await request.post(B + "/dev/board?visits=5000&people=40&seed=" + seed, { timeout: 120_000 });
  const total = ((await (await request.get(B + "/dev/events?pages=2020-01-01", { timeout: 120_000 })).json()) as unknown[]).length;
  for (const r of ["7d", "all"]) { const a = Date.now(); const res = await ctx.request.get("/admin?range=" + r, { timeout: 120_000 }); const b = await res.body(); say("many: " + total + " rows, " + r + " " + res.status() + " " + (Date.now() - a) + " ms, " + b.length + " bytes, h1 " + /<h1[^>]*>(.*?)<\/h1>/.exec(b.toString())?.[1]); }
});
