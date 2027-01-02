import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots";
import { COPY_HEADER, copyOf, door, DRAW_EVERY_MS, FRESH_MS, hasCopy, keepable, NO_COPY, nobodysPage, ROBOT } from "../lib/edge-copies";
import { demoExhbts } from "../lib/exhbt";
import { APP_HOST, isPersonsPage, MARKETING_HOST, portfolioHost } from "../lib/hosts";
import { NEW_PAGES } from "../lib/home-switch";
import { GO_PAGES, LANDINGS } from "../lib/landings";
import { LEGAL_UPDATED } from "../lib/legal";
import { marketingSitemapPages } from "../lib/seo";
import { NEW_THEMES } from "../lib/every-theme";
import { PORTFOLIO_KIND_COOKIE } from "../lib/portfolio-kind";
import { TRY_HOME_COOKIE, TRY_OWN_COOKIE, TRY_PLANETS_COOKIE, TRY_START_COOKIE } from "../lib/try-first";

/*
 * Finished copies of the public pages (decision 0064): which requests get one, what goes into it, and the door in front of the
 * site. No browser and no server: this runs lib/edge-copies.ts as the Worker does. scripts/check-pages.mjs asks the built Worker.
 */

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const WWW = `https://${MARKETING_HOST}`, APP = `https://${APP_HOST}`;
const ask = (url: string, headers: Record<string, string> = {}, method = "GET") => new Request(url, { method, headers: { "user-agent": CHROME, ...headers } });
const at = async (url: string, headers?: Record<string, string>, method?: string) => (await copyOf(ask(url, headers, method), "r1"))?.at ?? null;

test.describe("which requests get a copy", () => {
  test("a stranger does, on every page the sitemap names, every new page and every project and look of the example", async () => {
    const paths = [
      ...marketingSitemapPages(true).map((p) => new URL(p.url).pathname),
      "/affiliates/kit",
      ...Object.keys(NEW_PAGES),
      ...GO_PAGES.map((l) => l.path),
      "/go/cv?with=maya",
      ...Object.keys(LEGAL_UPDATED).map((d) => `/legal/${d}`),
      ...demoExhbts.flatMap((e) => NEW_THEMES.map(({ id }) => `/demo/${e.slug}?look=${id}`)),
      ...NEW_THEMES.map(({ id }) => `/demo?look=${id}`),
      "/robots.txt", "/sitemap.xml", "/og/home.png", "/?with=maya", "/pricing?with=leeds-psych-soc",
    ];
    for (const path of paths) expect(await at(WWW + path), path).toContain("/.copies/r1/page/");
    for (const path of ["/login", "/login/new", "/build"]) expect(await at(APP + path), path).toContain("/.copies/r1/page/");
    // Each has its own.
    const all = await Promise.all([...new Set(paths)].map((p) => at(WWW + p)));
    expect(new Set(all).size).toBe(all.length);
  });

  test("nobody we may know something about does, whatever the cookie", async () => {
    const ours = [TRY_HOME_COOKIE, TRY_OWN_COOKIE, TRY_PLANETS_COOKIE, TRY_START_COOKIE, PORTFOLIO_KIND_COOKIE, "exhbt_ref", "exhbt_rm", "exhbt_dev_user", "sb-jbrc-auth-token.0", "drawn"];
    for (const name of ours) {
      expect(await at(`${WWW}/`, { cookie: `${name}=1` }), name).toBeNull();
      expect(await at(`${WWW}/pricing`, { cookie: `__cf_bm=x; ${name}=1` }), name).toBeNull();
    }
    expect(await at(`${WWW}/`, { cookie: "" })).not.toBeNull();
    expect(await at(`${WWW}/`, { cookie: "__cf_bm=abc; cf_clearance=d=e" })).toBe(await at(`${WWW}/`));
  });

  test("a person's own address never does, nor anything that isn't a public page", async () => {
    for (const host of [portfolioHost("maya-clarke"), portfolioHost("alex-mcneil"), "exhbt.co.uk", "exhbt.example.workers.dev", "localhost:3100"]) {
      for (const path of ["/", "/pricing", "/robots.txt", "/legal/privacy", "/a-project"]) expect(hasCopy(host, path), host + path).toBe(false);
    }
    for (const path of ["/new", "/new/pricing", "/go", "/go/nothing", "/go/cv/", "/new/go/cv", "/api/health", "/api/pv", "/unsubscribed", "/portfolio", "/login", "/p/maya", "/demo/", "/demo/a/b", "/legal/privacy/x", "/og/home.svg", "/pricing/"]) {
      expect(await at(WWW + path), path).toBeNull();
    }
    for (const path of ["/", "/portfolio", "/exhbts", "/exhbts/new", "/account", "/account/billing", "/admin", "/login/reset", "/auth/confirm", "/api/exhbts/1/graph", "/affiliates/dashboard", "/build/x"]) {
      expect(await at(APP + path), path).toBeNull();
    }
    for (const method of ["POST", "HEAD", "OPTIONS"]) expect(await at(`${WWW}/`, {}, method), method).toBeNull();
    for (const name of ["authorization", "range", "x-prerender-revalidate"]) expect(await at(`${WWW}/`, { [name]: "bytes=0-1" }), name).toBeNull();
  });

  test("what a link is followed by changes nothing, and anything else in an address goes to the site", async () => {
    const plain = await at(`${WWW}/`);
    for (const words of ["utm_source=tiktok&utm_medium=social", "fbclid=IwAR0abc", "gclid=1&utm_campaign=jan", "igsh=x", "ttclid=y"]) expect(await at(`${WWW}/?${words}`), words).toBe(plain);
    expect(await at(`${WWW}/?utm_source=x&with=maya`)).toBe(await at(`${WWW}/?with=maya`));
    expect(await at(`${WWW}/demo?look=plate`)).not.toBe(await at(`${WWW}/demo`));
    for (const words of ["asked=1", "pass=abc", "preview=waitlist", "look=a&look=b", "look=Plate%20", "with=Maya", "with=<b>", `with=${"a".repeat(31)}`, "q=1", "error=link", "next=/portfolio"]) {
      expect(await at(`${WWW}/?${words}`), words).toBeNull();
      expect(await at(`${APP}/login?${words}`), words).toBeNull();
    }
    // The start counts each visit that comes by somebody's link, as it is drawn.
    for (const path of ["/build?with=maya", "/login/new?with=maya", "/login?with=maya", "/build?look=plate", "/build?step=aim"]) expect(await at(APP + path), path).toBeNull();
    // A landing page's own name changes nothing the start draws, and only a name on our list is taken for one.
    for (const { name } of LANDINGS) expect(await at(`${APP}/build?with=go-${name}&utm_source=x`), name).toBe(await at(`${APP}/build`));
    for (const words of ["with=go-nothing", "with=go-", "with=go-cv&with=maya", "with=go-cv&step=aim"]) expect(await at(`${APP}/build?${words}`), words).toBeNull();
    for (const path of ["/login", "/login/new"]) expect(await at(`${APP}${path}?with=go-cv`), path).toBeNull();
    expect(await at(`${WWW}/start?with=go-start`), "its form has the name in it").not.toBe(await at(`${WWW}/start`));
    expect(await at(`${WWW}/go?utm_source=x`)).toBeNull();
    expect(await at(`${APP}/build?utm_source=tiktok`)).toBe(await at(`${APP}/build`));
  });

  test("the ads page has a copy of each of its two pages, whatever ad somebody came by", async () => {
    const from = (referer: string, words = "") => copyOf(ask(`${WWW}/start${words}`, referer ? { referer } : {}), "r1");
    const plain = (await from(""))!, theirs = (await from("https://maya-clarke.exhbt.co.uk/a-project"))!;
    // Which page it is goes by whether they came from a person's page (adsPageAt), so it is drawn by a request that did or didn't.
    expect(theirs.at).not.toBe(plain.at);
    expect([plain, theirs].map((c) => isPersonsPage(c.ask.headers.get("referer")))).toEqual([false, true]);
    // And nothing of theirs is in it.
    expect(theirs.ask.headers.get("referer")).not.toContain("maya");
    expect((await from("https://alex-mcneil.exhbt.co.uk/"))!.at).toBe(theirs.at);
    for (const words of ["?utm_source=tiktok&utm_campaign=jan&ttclid=x", "?gclid=1&gad_source=1&gad_campaignid=234", "?fbclid=y"]) expect((await from("https://www.google.com/", words))?.at, words).toBe(plain.at);
    expect((await from("", "?with=maya&utm_source=x"))!.at).toBe((await from("", "?with=maya"))!.at);
    // No other page goes by it.
    expect((await copyOf(ask(`${WWW}/pricing`, { referer: "https://maya-clarke.exhbt.co.uk/" }), "r1"))!.at).toBe(await at(`${WWW}/pricing`));
  });

  test("robots and link previews have copies of their own, by Next's list and ours, and people's browsers aren't taken for one", async () => {
    // Next's list, name by name, with the two of its patterns that aren't names written out.
    const names = HTML_LIMITED_BOT_UA_RE.source.split("|").map((n) => (n === "[\\w-]+-Google" ? "AdsBot-Google" : n === "Google-[\\w-]+" ? "Google-InspectionTool" : n));
    expect(names.length).toBeGreaterThan(20);
    for (const n of [...names, "Googlebot/2.1", "GPTBot/1.2", "ClaudeBot/1.0", "TelegramBot (like TwitterBot)", "bingbot/2.0", "WhatsApp/2.24", "facebookexternalhit/1.1"]) {
      expect(ROBOT.test(`Mozilla/5.0 (compatible; ${n})`), n).toBe(true);
      expect(await at(`${WWW}/?utm_source=x`, { "user-agent": `Mozilla/5.0 (compatible; ${n})` }), n).toBe(`${WWW}/.copies/r1/robot/`);
    }
    // Drawn by a request that Next takes for a robot's too, and a person's by one it doesn't.
    const who = async (agent: string) => (await copyOf(ask(`${WWW}/`, { "user-agent": agent }), "r1"))!.ask.headers.get("user-agent")!;
    expect([HTML_LIMITED_BOT_UA_RE.test(await who("Googlebot/2.1")), HTML_LIMITED_BOT_UA_RE.test(await who(CHROME))]).toEqual([true, false]);
    expect(await copyOf(new Request(`${WWW}/`), "r1")).toBeNull();
    const phone = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1";
    const people = [phone, `${phone} DuckDuckGo/7`, `${phone.replace("Safari/604.1", "Instagram 360.0")}`, `${CHROME} Edg/143.0`, `${phone} [LinkedInApp]/9.30`, `${phone.replace("Safari/604.1", "musical_ly_38 TikTok")}`, "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0"];
    for (const who of people) expect(await at(`${WWW}/`, { "user-agent": who }), who).toBe(await at(`${WWW}/`));
    // The start opens another way inside another app.
    for (const who of people) expect((await at(`${APP}/build`, { "user-agent": who })) === null, who).toBe(/Instagram|TikTok|LinkedIn/.test(who));
  });

  test("a part of a page has a copy for each place it's asked from, and a page never gets a part's", async () => {
    const home = await at(`${WWW}/pricing`);
    const tree = encodeURIComponent(JSON.stringify(["", { children: ["__PAGE__", {}] }]));
    const part = await at(`${WWW}/pricing?_rsc=1a2b3`, { rsc: "1", "next-router-state-tree": tree, "next-url": "/" });
    const ahead = await at(`${WWW}/pricing?_rsc=1a2b3`, { rsc: "1", "next-router-state-tree": tree, "next-url": "/", "next-router-prefetch": "1" });
    const elsewhere = await at(`${WWW}/pricing?_rsc=1a2b3`, { rsc: "1", "next-router-state-tree": tree.replace("PAGE", "PAGF"), "next-url": "/" });
    expect(new Set([home, part, ahead, elsewhere]).size).toBe(4);
    expect(part).toMatch(/\/\.copies\/r1\/[0-9a-f]{64}\/pricing\?_rsc=1a2b3$/);
    // Next's own word in the address without its header is an address somebody made up.
    expect(await at(`${WWW}/pricing?_rsc=1a2b3`)).toBeNull();
    expect(await at(`${WWW}/pricing?_rsc=1a2b3&utm_source=x`, { rsc: "1" })).toBeNull();
  });

  test("a deploy starts with no copies, and with no number to tell it by there are none", async () => {
    expect((await copyOf(ask(`${WWW}/`), "r1"))!.at).not.toBe((await copyOf(ask(`${WWW}/`), "r2"))!.at);
    expect(await copyOf(ask(`${WWW}/`), undefined)).toBeNull();
  });

  test("a page that says what Supabase, the database or the calendar told it is kept for minutes, and the rest for a day", async () => {
    const keptFor = async (url: string) => (await copyOf(ask(url), "r1"))!.keptFor / 60;
    for (const url of [`${APP}/login`, `${APP}/login/new`, `${APP}/build`, `${WWW}/?with=maya`, `${WWW}/pricing?utm_source=x&with=maya`, `${WWW}/affiliates/kit`]) expect(await keptFor(url), url).toBe(10);
    for (const url of [`${WWW}/`, `${WWW}/pricing`, `${WWW}/demo?look=plate`, `${WWW}/legal/privacy`, `${WWW}/sitemap.xml`, `${WWW}/affiliates`]) expect(await keptFor(url), url).toBe(24 * 60);
  });

  test("nothing of the visitor's is in what a copy is drawn from", async () => {
    const { ask: drawn } = (await copyOf(
      ask(`${WWW}/?utm_source=<script>&with=maya`, { referer: "https://evil.example/", "accept-language": "cy", "x-forwarded-host": "evil.example", "x-middleware-subrequest": "1", "cf-connecting-ip": "203.0.113.9", "next-url": "/evil", cookie: "__cf_bm=1" }),
      "r1",
    ))!;
    expect(drawn.url).toBe(`${WWW}/?with=maya`);
    expect(Object.fromEntries(drawn.headers)).toEqual({ host: MARKETING_HOST, "x-forwarded-proto": "https", "user-agent": "exhbt-copy", accept: "text/html" });
    const { ask: part } = (await copyOf(ask(`${WWW}/pricing?_rsc=1`, { rsc: "1", "next-url": "/", referer: `${WWW}/` }), "r1"))!;
    expect(Object.fromEntries(part.headers)).toEqual({ host: MARKETING_HOST, "x-forwarded-proto": "https", "user-agent": "exhbt-copy", accept: "*/*", rsc: "1", "next-url": "/" });
  });
});

test.describe("what may be kept", () => {
  const html = new Headers({ "content-type": "text/html; charset=utf-8" }), flight = new Headers({ "content-type": "text/x-component" });
  const page = "<!DOCTYPE html><html><body><h1>Pricing</h1></body></html>";

  test("a whole page, and nothing that failed, redirects, sets a cookie or was cut short", () => {
    expect(keepable(200, html, page)).toBe(true);
    expect(keepable(200, html, `${page}\n`)).toBe(true);
    for (const status of [204, 206, 301, 304, 307, 404, 500, 503]) expect(keepable(status, html, page), String(status)).toBe(false);
    expect(keepable(200, new Headers({ "content-type": "text/html", "set-cookie": "a=b" }), page)).toBe(false);
    expect(keepable(200, html, page.slice(0, -8))).toBe(false);
    expect(keepable(200, html, "")).toBe(false);
    expect(keepable(200, html, page.replace("<h1>", '<template data-dgst="123"></template><h1>'))).toBe(false);
    expect(keepable(200, html, page.replace("<html>", '<html id="__next_error__">'))).toBe(false);
    expect(keepable(200, html, page.replace("</body>", '<script>self.__next_f.push([1,"7:E{\\"digest\\":\\"99\\"}\\n"])</script></body>'))).toBe(false);
  });

  test("not a page that had to leave something out, and each place that may leave something out says so", () => {
    expect(keepable(200, html, page.replace("</body>", `<span hidden="" ${NO_COPY}=""></span></body>`))).toBe(false);
    expect(keepable(200, flight, `0:["$","span",null,{"hidden":true,"${NO_COPY}":""}]\n`)).toBe(false);
    // Google's button on the three pages that may have one, and who sent somebody.
    for (const file of ["app/(app)/login/GoogleOrEmail.tsx", "app/(start)/build/page.tsx", "components/affiliates/SentBy.tsx"]) expect(readFileSync(file, "utf8"), file).toContain("<NoCopy />");
    for (const file of ["app/(app)/login/page.tsx", "app/(app)/login/new/page.tsx"]) expect(readFileSync(file, "utf8"), file).toContain("<GoogleOrEmail ");
  });

  test("a part, a picture and a list for search engines, and no other kind of answer", () => {
    expect(keepable(200, flight, '0:{"b":"x"}\n1:I[1,[],"A"]\n')).toBe(true);
    expect(keepable(200, flight, '0:{"b":"x"}\n1a:E{"digest":"99"}\n')).toBe(false);
    expect(keepable(200, flight, "")).toBe(false);
    for (const type of ["image/png", "text/plain", "application/xml"]) expect(keepable(200, new Headers({ "content-type": type }), "x"), type).toBe(true);
    for (const type of ["application/json", "text/css", ""]) expect(keepable(200, new Headers({ "content-type": type }), "x"), type).toBe(false);
  });
});

test.describe("the door", () => {
  const soon = (ms: number) => new Promise((done) => setTimeout(done, ms));
  /** A site that counts what it draws, a shelf like Cloudflare's, and a clock. */
  function set(draw: (n: number, req: Request) => Response | Promise<Response> = (n) => new Response(`<html><body>drawn ${n}</body></html>`, { headers: { "content-type": "text/html", "cache-control": "private, no-store", vary: "rsc" } })) {
    const shelf = new Map<string, Response>(), later: Promise<unknown>[] = [];
    const s = { drawn: 0, clock: 1_000_000, shelf, env: { CF_VERSION_METADATA: { id: "r1" } } as { CF_VERSION_METADATA?: { id?: string }; EXHBT_COPIES?: string; EXHBT_TRIAL?: string }, asked: [] as Request[] };
    const answer = door(
      { fetch: async (req) => (s.asked.push(req), draw(++s.drawn, req)) },
      () => ({
        match: async (k) => shelf.get(k)?.clone(),
        // As Cloudflare's does: what says it is private isn't taken.
        put: async (k, r) => void (/private|no-store/.test(r.headers.get("cache-control") ?? "") || r.headers.has("vary") ? expect(k, "refused").toBe("") : shelf.set(k, r)),
        delete: async (k) => shelf.delete(k),
      }),
      () => s.clock,
    );
    const get = async (url = `${WWW}/`, headers?: Record<string, string>, method?: string) => {
      const res = await answer(ask(url, headers, method), s.env, { waitUntil: (p) => void later.push(p) });
      const words = await res.text();
      return { words, status: res.status, age: res.headers.get(COPY_HEADER), headers: res.headers };
    };
    return Object.assign(s, { get, settle: async () => void (await Promise.all(later.splice(0))) });
  }

  test("the second visitor gets the first one's page, with the page's own headers", async () => {
    const s = set();
    const first = await s.get();
    await s.settle();
    s.clock += 30_000;
    const second = await s.get(`${WWW}/?utm_source=tiktok`);
    expect([first.words, second.words, s.drawn]).toEqual([first.words, first.words, 1]);
    expect([first.age, second.age]).toEqual([null, "30"]);
    for (const name of ["cache-control", "vary", "content-type"]) expect(second.headers.get(name), name).toBe(first.headers.get(name));
    expect([...second.headers.keys()].filter((h) => h.startsWith("x-copy"))).toEqual([]);
  });

  test("what is drawn for the shelf is asked for by us, the first time and each time after, and a deploy starts again", async () => {
    const s = set(), url = `${WWW}/?utm_source=<script>`, visitor = { referer: "https://evil.example/", "x-forwarded-host": "evil.example", "x-middleware-subrequest": "1", "accept-language": "cy" };
    expect((await s.get(url, visitor)).age).toBeNull();
    await s.settle();
    s.clock += FRESH_MS + 1;
    expect((await s.get(url, visitor)).age).not.toBeNull();
    await s.settle();
    s.env.CF_VERSION_METADATA = { id: "r2" };
    expect((await s.get(url, visitor)).age, "nothing of the last release's").toBeNull();
    await s.settle();
    const ours = Object.fromEntries((await copyOf(ask(`${WWW}/`), "r1"))!.ask.headers);
    expect(s.asked.map((r) => [r.url, Object.fromEntries(r.headers)])).toEqual(Array.from({ length: 3 }, () => [`${WWW}/`, ours]));
  });

  test("the shelf is told how long to keep each, and a copy is new for a minute", async () => {
    const s = set();
    for (const url of [`${WWW}/`, `${APP}/login`]) await s.get(url);
    await s.settle();
    expect([...s.shelf].map(([k, r]) => [new URL(k).host, r.headers.get("cache-control")])).toEqual([[MARKETING_HOST, "public, max-age=86400"], [APP_HOST, "public, max-age=600"]]);
    expect([FRESH_MS, DRAW_EVERY_MS]).toEqual([60_000, 1_000]);
  });

  test("a robot that walks through old copies starts one drawing a second and no more", async () => {
    const s = set(), paths = ["/", "/pricing", "/universities", "/demo", "/legal/privacy", "/legal/terms"];
    for (const path of paths) await s.get(WWW + path);
    await s.settle();
    s.clock += FRESH_MS + 1;
    for (const path of paths) expect((await s.get(WWW + path)).age).not.toBeNull();
    await s.settle();
    expect(s.drawn).toBe(paths.length + 1);
    s.clock += DRAW_EVERY_MS;
    for (const path of paths) await s.get(WWW + path);
    await s.settle();
    expect(s.drawn).toBe(paths.length + 2);
  });

  test("an old copy is handed out at once while one new one is drawn, however many ask", async () => {
    const s = set();
    await s.get();
    await s.settle();
    s.clock += FRESH_MS + 1;
    const crowd = await Promise.all(Array.from({ length: 20 }, () => s.get()));
    expect(new Set(crowd.map((c) => c.words))).toEqual(new Set(["<html><body>drawn 1</body></html>"]));
    await s.settle();
    expect(s.drawn).toBe(2);
    expect((await s.get()).words).toContain("drawn 2");
  });

  test("a crowd at a page that has no copy yet waits for one drawing, even when the first of them has gone", async () => {
    const s = set(async (n) => (await soon(120), new Response(`<html><body>drawn ${n}</body></html>`, { headers: { "content-type": "text/html" } })));
    const crowd = await Promise.all([...Array.from({ length: 60 }, () => s.get()), s.get(`${WWW}/pricing`)]);
    await s.settle();
    expect(s.drawn, "one for each page").toBe(2);
    expect(new Set(crowd.slice(0, 60).map((c) => c.words)).size).toBe(1);
    expect(crowd.slice(0, 60).filter((c) => c.age === null)).toHaveLength(1);
  });

  test("where the first one's page can't be kept, everybody who waited for it is drawn for at once, and nobody waits for them", async () => {
    const s = set(async (n) => (await soon(n === 1 ? 60 : 400), new Response(`<html><body>${n}<i ${NO_COPY}></i></body></html>`, { headers: { "content-type": "text/html" } })));
    const began = performance.now(), crowd = await Promise.all(Array.from({ length: 12 }, () => s.get()));
    // The first drawing, a look or two after it, and each one's own, all side by side.
    expect(performance.now() - began).toBeLessThan(1_500);
    expect(new Set(crowd.map((c) => c.words)).size).toBe(12);
    await s.settle();
    expect([s.drawn, s.shelf.size]).toEqual([12, 0]);
  });

  test("a drawing that never ends holds the others up for three seconds at most, and a shelf that never answers for half of one", async () => {
    const s = set((n) => (n === 1 ? new Promise<Response>(() => {}) : new Response(`<html>${n}</html>`, { headers: { "content-type": "text/html" } })));
    void s.get();
    const began = performance.now();
    expect((await s.get()).words).toBe("<html>2</html>");
    expect(performance.now() - began).toBeLessThan(4_000);
    // One that was cut off long ago holds up nobody.
    const cut = set(() => (cut.drawn === 1 ? new Promise<Response>(() => {}) : new Response("<html></html>", { headers: { "content-type": "text/html" } })));
    void cut.get();
    await expect.poll(() => cut.drawn).toBe(1);
    cut.clock += 6_000;
    const later = performance.now();
    await cut.get();
    expect(performance.now() - later).toBeLessThan(500);
    const never = () => new Promise<never>(() => {});
    const hung = door({ fetch: async () => new Response("drawn") }, () => ({ match: never, put: never, delete: never })), then = performance.now();
    expect(await (await hung(ask(`${WWW}/`), { CF_VERSION_METADATA: { id: "r1" } }, { waitUntil: () => {} })).text()).toBe("drawn");
    expect(performance.now() - then).toBeLessThan(1_500);
  });

  test("while drawing fails the last good copy stays, and once a page has gone its copy goes too", async () => {
    let answer: () => Response = () => new Response("<html><body>good</body></html>", { headers: { "content-type": "text/html" } });
    const s = set(() => answer());
    await s.get();
    await s.settle();
    for (const bad of [() => new Response("", { status: 500 }), () => new Response("<html>half", { headers: { "content-type": "text/html" } }), () => { throw new Error("out of memory"); }]) {
      answer = bad;
      s.clock += FRESH_MS + 1;
      expect((await s.get()).words).toContain("good");
      await s.settle();
      expect((await s.get()).words).toContain("good");
      await s.settle();
    }
    answer = () => new Response("gone", { status: 404, headers: { "content-type": "text/html" } });
    s.clock += FRESH_MS + 1;
    await s.get();
    await s.settle();
    expect((await s.get()).status).toBe(404);
    await s.settle();
    expect(s.shelf.size).toBe(0);
  });

  test("a request with no copy reaches the site as it came, body and all", async () => {
    const s = set();
    await s.get(`${WWW}/`, { cookie: "exhbt-try-home=1", referer: "https://example.com/" });
    await s.get(`${APP}/portfolio`);
    await s.get(`${WWW}/`, {}, "POST");
    expect(s.asked.map((r) => [r.method, r.url, r.headers.get("cookie"), r.headers.get("user-agent")])).toEqual([
      ["GET", `${WWW}/`, "exhbt-try-home=1", CHROME],
      ["GET", `${APP}/portfolio`, null, CHROME],
      ["POST", `${WWW}/`, null, CHROME],
    ]);
    await s.settle();
    expect(s.shelf.size).toBe(0);
  });

  test("switched off, or with a shelf that fails, everybody is drawn for", async () => {
    const s = set();
    await s.get();
    await s.settle();
    s.env.EXHBT_COPIES = "off";
    expect((await s.get()).words).toContain("drawn 2");
    const broken = door({ fetch: async () => new Response("<html></html>", { headers: { "content-type": "text/html" } }) }, () => ({ match: () => Promise.reject(new Error("no")), put: () => Promise.reject(new Error("no")), delete: () => Promise.reject(new Error("no")) }));
    const later: Promise<unknown>[] = [];
    expect((await broken(ask(`${WWW}/`), { CF_VERSION_METADATA: { id: "r1" } }, { waitUntil: (p) => void later.push(p) })).status).toBe(200);
    await Promise.all(later);
  });

  test("the trial's landing page has a copy only while the trial is on, and while it is off each visitor is sent on with the words of their address", async () => {
    let on = true;
    const page = () => new Response("<html><body>the trial</body></html>", { headers: { "content-type": "text/html" } });
    const s = set((_, req) => (on ? page() : new Response(null, { status: 307, headers: { location: `/start${new URL(req.url).search}` } })));
    const url = `${WWW}/go/trial?utm_source=x`;
    const turn = (to: "on" | "off") => void ([on, s.env.EXHBT_TRIAL] = [to === "on", to]);
    turn("on");
    await s.get(url);
    await s.settle();
    expect([(await s.get(url)).age, s.drawn]).toEqual(["0", 1]);
    // Off: the copy is still on the shelf, and nobody gets it.
    turn("off");
    for (let i = 0; i < 2; i++) {
      const res = await s.get(url);
      expect([res.status, res.headers.get("location"), res.age]).toEqual([307, "/start?utm_source=x", null]);
      await s.settle();
    }
    delete s.env.EXHBT_TRIAL;
    expect((await s.get(url)).status).toBe(307);
    // On again: nothing of the way to the ads page was kept.
    turn("on");
    expect((await s.get(url)).words).toContain("the trial");
    // The other landing pages don't go by it.
    turn("off");
    on = true;
    await s.get(`${WWW}/go/cv`);
    await s.settle();
    expect((await s.get(`${WWW}/go/cv`)).age).toBe("0");
  });

  test("a robot after a way in gets two words and no drawing, and no address of ours looks like one of those", async () => {
    const s = set();
    for (const path of ["/wp-login.php", "/.env", "/.env.production", "/api/.env", "/.git/config", "/.aws/credentials", "/.vscode/sftp.json", "/wp-admin/", "/wp-content/x", "/a/b.aspx", "/cgi-bin/x", "/wp-json", "/index.PHP", "/backup.zip", "/site.tar.gz", "/config.yml"]) {
      const res = await s.get(WWW + path);
      expect([res.status, res.words], path).toEqual([404, "Not found"]);
    }
    expect(s.drawn).toBe(0);
    for (const path of ["/", "/wp-content-analysis", "/a-php-project", "/environment", "/demo/small-planets", "/preview.png", "/robots.txt", "/sitemap.xml", "/initials.svg", "/.well-known/security.txt", "/exhbts/1/edit", "/api/health", "/git-basics", "/opened.js"]) expect(nobodysPage(path), path).toBe(false);
  });
});

test("no page is made by the build and kept", () => {
  expect(readFileSync("app/layout.tsx", "utf8")).toContain('export const dynamic = "force-dynamic";');
  const kept = readdirSync("app", { recursive: true, encoding: "utf8" })
    .filter((f) => /(^|\/)(page|layout|not-found)\.tsx$/.test(f))
    .filter((f) => /export const (revalidate|dynamic = "(force-static|error|auto)")/.test(readFileSync(`app/${f}`, "utf8")));
  expect(kept).toEqual([]);
});
