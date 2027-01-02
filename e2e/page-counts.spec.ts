import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { pressFrom, viewFrom, type Sent } from "../lib/page-counts";
import { warm } from "./helpers";
import { cleanStart, newStart, startReducer, whoOf, type StartAction } from "../lib/start/state";
import { connection, go, open, openOn, ready, switchOn, uniqueLink } from "./start";

/**
 * Page views as a browser sends them and as they are kept (decision 0061). The store is shared by the whole run, so a walk
 * is read from what the browser sent, put through the server's own rule (viewFrom), and the rows are looked for by a site
 * that sent them which only this test has. The rules themselves are in e2e/page-counts-rules.spec.ts.
 */
const HUMAN = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const HOST = "localhost";
/** A site nobody else came from. */
const site = () => `${stamp()}.example`;
const stamp = () => `t${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
type Row = { name: string; userId: string | null; props: Record<string, unknown>; at: string };
const rows = async (request: APIRequestContext, since: string): Promise<Row[]> => (await request.get(`/dev/events?pages=${encodeURIComponent(since)}`)).json();

/** Everything this page sends to /api/pv, in order, as the server would keep it. */
function watch(page: Page) {
  const sent: Sent[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && new URL(r.url()).pathname === "/api/pv") sent.push(JSON.parse(r.postData() ?? "{}") as Sent);
  });
  return { sent, kept: () => sent.map((s) => (s.t === undefined ? viewFrom(s, HOST) : pressFrom(s, HOST))) };
}
const view = (path: string, from = "", more: Record<string, unknown> = {}) => ({ path, is_portfolio: false, from, referrer: "", ...more });

test.beforeAll(async ({ request }) => {
  test.setTimeout(300_000);
  await ready(request);
  await warm(request, ["/roadmap/new", "/login", "/start", "/", "/pricing", "/demo", "/universities", "/nothing-here", "/api/pv", "/dev/events?pages=2999"]);
});

test("Home, Pricing, the example and the start: a row for each, with the one before it, and nothing else", async ({ page, request, isMobile }, info) => {
  test.setTimeout(180_000);
  await page.setExtraHTTPHeaders(connection(info));
  await switchOn(page.context());
  const since = new Date().toISOString();
  const referrer = site();
  const { kept } = watch(page);
  await page.goto("/?via=poster-leeds", { referer: `https://${referrer}/` });
  await expect.poll(() => kept().length).toBe(1);
  const menu = async () => void (isMobile && (await page.getByRole("button", { name: /menu/i }).first().click()));
  await menu();
  await page.getByRole("link", { name: "Pricing", exact: true }).first().click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect.poll(() => kept().length).toBe(2);
  // The example by its address and by the browser's own hand: a full load inside our site.
  await page.evaluate(() => location.assign("/demo"));
  await expect.poll(() => kept().length).toBe(3);
  await page.evaluate(() => location.assign("/build"));
  await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
  await expect.poll(() => kept().length).toBe(5);
  // A name typed there is nobody's business but theirs.
  await page.locator("#start-name").fill("Zebedee Quillfeather");
  await go(page).click();
  await expect(page).toHaveURL(/step=heading$/);
  await expect.poll(() => kept().length).toBe(6);
  // Closing something that was open over a step isn't another showing of it.
  await page.reload();
  await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
  await expect.poll(() => kept().length).toBe(8);
  await page.goBack();
  await expect(page).toHaveURL(/step=name$/);
  await expect.poll(() => kept().length).toBe(9);
  await page.waitForTimeout(500);
  const walk = [
    view("/", "", { referrer, via: "poster-leeds" }),
    view("/pricing", "/"),
    view("/demo", "/pricing"),
    view("/build", "/demo"),
    view("/build/name", "/build"),
    view("/build/heading", "/build/name"),
    view("/build", "/build/heading"),
    view("/build/heading", "/build"),
    view("/build/name", "/build/heading"),
  ];
  expect(kept()).toEqual(walk);

  // And in the store: each of them, under nobody.
  await expect.poll(async () => (await rows(request, since)).filter((r) => r.props.referrer === referrer).length).toBe(1);
  const all = await rows(request, since);
  for (const row of walk) expect(all.map((r) => r.props), JSON.stringify(row)).toContainEqual(row);
  expect(all.filter((r) => r.userId !== null)).toEqual([]);
  // By the hour, so a view's time can't be laid beside the moment an account was made.
  // Ours is known by its site: another test may be putting rows in by hand, at whatever time it likes.
  expect(all.find((r) => r.props.referrer === referrer)!.at).toMatch(/T\d\d:00:00\.000Z$/);
  expect(JSON.stringify(all)).not.toMatch(/zebedee|quillfeather/i);
});

test("the start loaded again says the very step it was on, at every one, and is no new visit", async ({ page }, info) => {
  test.setTimeout(240_000);
  await page.setExtraHTTPHeaders(connection(info));
  await switchOn(page.context());
  const now = new Date();
  const link = uniqueLink("again");
  const next = { do: "next", now } as const;
  const said: StartAction[][] = [[{ do: "name", name: "Zebedee" }, next], [{ do: "heading", heading: "data" }, next], [{ do: "not-studying" }, next], [{ do: "work-later" }, next], [{ do: "link", link, typed: true }, { do: "link-said", link, said: "free" }, next]];
  const { sent, kept } = watch(page);
  // The first question holds nothing yet, so it is only opened.
  for (const [i, step] of ["name", "heading", "studying", "work", "link", "account"].entries()) {
    await page.goto("/icon.svg");
    if (i) await openOn(page, cleanStart(said.slice(0, i).flat().reduce(startReducer, newStart(whoOf(null), crypto.randomUUID())))!);
    else await open(page);
    await expect.poll(() => kept().at(-1), step).toEqual(view(`/build/${step}`, "/build"));
    sent.length = 0;
    // As a phone does by itself when somebody goes to their email and back.
    await page.reload();
    await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
    await expect.poll(kept, step).toEqual([view("/build", `/build/${step}`), view(`/build/${step}`, "/build")]);
  }
});

test("the link in our email brings somebody back, and isn't somebody new", async ({ page }, info) => {
  await page.setExtraHTTPHeaders(connection(info));
  await switchOn(page.context());
  const { kept } = watch(page);
  await page.goto("/build?step=make&for=0b5f6e1e-9d4c-4a43-8e1f-0e8f3f1a2b3c", { referer: "https://mail.google.com/" });
  await expect.poll(() => kept()[0]).toEqual(view("/build", "?"));
});

test("a page that isn't there says so, however somebody comes to it", async ({ page }) => {
  const { kept } = watch(page);
  await page.goto("/amara-okafor-cv");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect.poll(kept).toEqual([view("/:other", "", { missing: true })]);
  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect.poll(kept).toEqual([view("/:other", "", { missing: true }), view("/", "/:other")]);
});

for (const [asks, script] of [
  ["Do Not Track", () => Object.defineProperty(Navigator.prototype, "doNotTrack", { get: () => "1" })],
  ["Global Privacy Control", () => Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { get: () => true })],
] as const) {
  test(`a browser that sends ${asks} counts nothing: no page, no step and no press`, async ({ page }, info) => {
    test.setTimeout(120_000);
    await page.setExtraHTTPHeaders(connection(info));
    await switchOn(page.context());
    await page.addInitScript(script);
    const { sent } = watch(page);
    await page.goto(`/?via=${stamp()}`);
    await page.goto("/pricing");
    await open(page);
    await page.locator("#start-name").fill("Zebedee");
    await go(page).click();
    await expect(page).toHaveURL(/step=heading$/);
    await page.waitForTimeout(800);
    expect(sent).toEqual([]);
  });
}

test("an admin's own look isn't kept, and somebody else's is", async ({ page, request, baseURL }) => {
  test.setTimeout(120_000);
  const since = new Date().toISOString();
  const [mine, theirs, everyones] = [site(), site(), site()];
  const seen = async () => (await rows(request, since)).map((r) => r.props.referrer).filter((v) => [mine, theirs, everyones].includes(String(v)));
  const email = `counts-${stamp()}@example.com`;
  // The page that makes an admin is built before anything is open: built later, it cuts off what the next page is loading.
  await request.get("/dev/admin");
  await page.goto(`/auth/dev?email=${email}&next=/account`);
  await page.goto("/pricing", { referer: `https://${theirs}/` });
  await expect.poll(seen).toEqual([theirs]);
  await page.goto("/dev/admin?role=admin&next=/account");
  // The page of their account may still be sending its own, so theirs is the one with the site.
  const asked = page.waitForRequest((r) => r.url().endsWith("/api/pv") && !!r.postData()?.includes(mine));
  await page.goto("/pricing", { referer: `https://${mine}/` });
  expect(JSON.parse((await asked).postData() ?? "{}")).toMatchObject({ p: "/pricing", r: mine });
  // A press of theirs to the other host isn't either.
  const origin = new URL(baseURL!).origin;
  await page.request.post("/api/pv", { data: JSON.stringify({ f: "/legal/terms", t: "/unsubscribed" }), headers: { origin, "content-type": "text/plain", "user-agent": HUMAN } });
  await request.post("/api/pv", { data: JSON.stringify({ p: "/pricing", r: everyones }), headers: { origin, "content-type": "text/plain", "user-agent": HUMAN } });
  await expect.poll(seen).toEqual([theirs, everyones]);
  const all = await rows(request, since);
  expect(all.filter((r) => r.name === "page_next" && r.props.to === "/unsubscribed")).toEqual([]);
  expect(JSON.stringify(all)).not.toContain(email);
});

test("the route keeps nothing forged, nothing too long and nothing from another site, and always answers 204", async ({ request, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const since = new Date().toISOString();
  const port = new URL(baseURL!).port;
  const post = async (what: string | object, headers: Record<string, string> = {}) => {
    const res = await request.post("/api/pv", { data: typeof what === "string" ? what : JSON.stringify(what), headers: { origin, "content-type": "text/plain", "user-agent": HUMAN, ...headers } });
    expect(res.status()).toBe(204);
    expect(await res.text()).toBe("");
  };
  const no = stamp();
  // Not kept at all.
  await post({ p: "/pricing", v: no }, { origin: "https://example.com" });
  await post({ p: "/pricing", v: no }, { dnt: "1" });
  await post({ p: "/pricing", v: no }, { "sec-gpc": "1" });
  await post({ p: "/pricing", v: no }, { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" });
  await post({ p: "/admin", v: no });
  await post({ p: "/pricing", v: no, x: "a".repeat(1_000) });
  await post(`${JSON.stringify({ p: "/pricing", v: no })}${" ".repeat(200_000)}`);
  for (const junk of ["", "null", "7", '"/pricing"', "[]", "{", "{}", '{"p":7}', '{"t":7,"f":"/"}', '{"t":"/build"}']) await post(junk);
  // Kept, with what was made up taken out of it.
  const yes = [site(), site(), site()] as const;
  await post({ p: `/roadmap/0b5f6e1e-9d4c-4a43-8e1f-0e8f3f1a2b3c?email=amara@example.com&k=${no}`, r: yes[0], v: no, n: "Amara Okafor", u: no });
  await post({ p: "/amara-okafor", r: yes[1], v: "zebedee-quillfeather", m: "Amara" });
  await post({ p: "/my-dissertation", r: yes[2], v: "07700900123" }, { origin: `http://amara.localhost:${port}` });
  await post({ p: "/universities", f: `/roadmap/${no}`, v: no });
  await expect.poll(async () => (await rows(request, since)).filter((r) => (yes as readonly unknown[]).includes(r.props.referrer)).length).toBe(3);
  const all = await rows(request, since);
  const of = (from: string) => all.find((r) => r.props.referrer === from)!.props;
  expect(of(yes[0])).toEqual(view("/roadmap/:id", "", { referrer: yes[0] }));
  expect(of(yes[1])).toEqual(view("/:other", "", { referrer: yes[1] }));
  expect(of(yes[2])).toEqual({ path: "/:page", is_portfolio: true, from: "", referrer: yes[2] });
  expect(all.map((r) => r.props)).toContainEqual(view("/universities", "/roadmap/:id"));
  expect(JSON.stringify(all)).not.toMatch(new RegExp(`${no}|amara|okafor|dissertation|0b5f6e1e|zebedee|07700900123`, "i"));
});

test.describe("on two hosts", () => {
  // The live site's www and app, answered by this server: a browser that believes it is there presses for real.
  const WWW = "https://www.exhbt.co.uk";
  const APP = "https://app.exhbt.co.uk";
  const real = async (page: Page, baseURL: string) => {
    // The start's ways in are open, as they are on the live site. Its switches are cookies of this server's own host, so they are handed on.
    await switchOn(page.context());
    await page.request.get("/dev/portfolio-kind?kind=page", { maxRedirects: 0 });
    const cookie = (await page.context().cookies(baseURL)).map((c) => `${c.name}=${c.value}`).join("; ");
    const sent: { at: string; body: Sent }[] = [];
    const answer = async (route: Parameters<Parameters<Page["route"]>[1]>[0]) => {
      const r = route.request();
      const to = new URL(r.url());
      if (to.pathname === "/api/pv") {
        sent.push({ at: to.host, body: JSON.parse(r.postData() ?? "{}") as Sent });
        return route.fulfill({ status: 204 });
      }
      const res = await route.fetch({ url: `${baseURL}${to.pathname}${to.search}`, headers: { ...r.headers(), host: new URL(baseURL).host, cookie }, maxRedirects: 0, maxRetries: 3 });
      return route.fulfill({ response: res });
    };
    await page.route(/^https?:\/\/(www|app)\.exhbt\.co\.uk\//, answer);
    return sent;
  };

  // A page may still be loading its parts when a test ends.
  test.afterEach(({ page }) => Promise.all(page.context().pages().map((p) => p.unrouteAll({ behavior: "ignoreErrors" }))));

  test("a press that leads to the other host is counted once, with its two pages, and the page it opens says '?'", async ({ page, baseURL }) => {
    test.setTimeout(180_000);
    const sent = await real(page, baseURL!);
    await page.goto(`${WWW}/pricing`);
    await expect.poll(() => sent.length, { timeout: 30_000 }).toBe(1);
    await expect(async () => {
      if (sent.length < 2) await page.locator('a[href^="/login"], a[href="/roadmap/new"], a[href="/build"]').locator("visible=true").first().click({ timeout: 2_000 });
      expect(sent.length).toBeGreaterThanOrEqual(2);
    }).toPass({ timeout: 40_000 });
    const pressed = pressFrom(sent[1]!.body, "www.exhbt.co.uk")!;
    expect(sent[1]!.at).toBe("www.exhbt.co.uk");
    expect(Object.keys(sent[1]!.body).sort()).toEqual(["f", "t"]);
    expect(pressed.from).toBe("/pricing");
    expect(["/login", "/login/new", "/roadmap/new", "/build"]).toContain(pressed.to);
    await expect(page).toHaveURL(new RegExp(`^${APP}`), { timeout: 60_000 });
    await expect.poll(() => sent.length, { timeout: 30_000 }).toBeGreaterThanOrEqual(3);
    expect(viewFrom(sent[2]!.body, "app.exhbt.co.uk")).toMatchObject({ from: "?", referrer: "" });
    expect(sent.filter((s) => s.body.t !== undefined)).toHaveLength(1);
  });

  test("a name typed on the ads page opens the app: a press, and nothing typed there goes with it", async ({ page, baseURL }) => {
    test.setTimeout(180_000);
    const sent = await real(page, baseURL!);
    await page.goto(`${WWW}/start`);
    await expect.poll(() => sent.length, { timeout: 30_000 }).toBe(1);
    await page.locator('main form[action$="/build"] input[type="text"]').fill("Zebedee Quillfeather");
    await page.locator('main form[action$="/build"] button[type="submit"]').click();
    await expect.poll(() => sent.length, { timeout: 60_000 }).toBeGreaterThanOrEqual(2);
    expect(sent[1]!.body).toEqual({ f: "/start", t: "/build" });
    // The live site's www sends /build on to the app (lib/hosts.ts). This server doesn't, so the address stays www's here.
    await expect(page).toHaveURL(/\/build/, { timeout: 60_000 });

    // Somebody sent here by the foot of a person's page is asked for the job.
    // A page of its own, because the start may still be sending its own counts.
    const other = await page.context().newPage();
    const theirs = await real(other, baseURL!);
    await other.goto(`${WWW}/start`, { referer: "https://amara.exhbt.co.uk/" });
    await expect.poll(() => theirs.length, { timeout: 30_000 }).toBe(1);
    expect(viewFrom(theirs[0]!.body, "www.exhbt.co.uk")).toEqual(view("/start", "portfolio"));
    await other.locator('input[name="role"]').first().fill("Marmalade historian");
    await other.locator('form[action="/roadmap/new"] button[type="submit"]').first().click();
    // The browser sends that form by itself. The press is counted all the same, without the job.
    await expect.poll(() => theirs.length, { timeout: 60_000 }).toBeGreaterThanOrEqual(2);
    expect(theirs[1]!.body).toEqual({ f: "/start", t: "/roadmap/new" });
    await expect(other).toHaveURL(/\/roadmap\/new\?role=/, { timeout: 60_000 });
    // The development server answers that page's own scripts with a 404 here, so only a finished build gets as far as counting it.
    if (process.env.E2E_BUILT) await expect.poll(() => theirs.length, { timeout: 60_000 }).toBe(3);
    expect(theirs.slice(2).map((s) => s.body.p)).toEqual(theirs.slice(2).map(() => "/roadmap/new"));
    expect(JSON.stringify([sent, theirs])).not.toMatch(/zebedee|quillfeather|marmalade/i);
  });
});

test("the privacy and cookie pages say what is kept", async ({ page }) => {
  await page.goto("/legal/privacy");
  const counted = page.getByText(/^Page-view counts:/);
  await expect(counted).toContainText("when a page loads we count one view, with the page address (no search terms or personal links), which of our pages you came from, the site that sent you and the name in the link you pressed, if we gave it one.");
  await expect(counted).toContainText("Each step of starting an exhbt is counted as a page, by the step’s name and never with your answers.");
  await expect(counted).toContainText("A press that takes you between www.exhbt.co.uk and app.exhbt.co.uk is counted too, with those two pages.");
  await expect(counted).toContainText("We keep the hour and not the minute. We set no cookie, store no IP address or browser details, and do not tie a view to your account. If you’re logged in, your log-in cookie lets us leave out the Exhbt team’s own views, and nothing of it is kept with the count. We also count how many new accounts came from each of our landing pages, without who. We skip both if your browser sends Do Not Track or Global Privacy Control.");
  await page.goto("/legal/cookies");
  await expect(page.getByText(/^Cloudflare Web Analytics gives us basic visit counts/)).toContainText(
    "We also count page views ourselves: the page, which of our pages you came from, the site that sent you and the name in our link if it has one, with no cookie and no IP address stored. If you’re logged in, your log-in cookie also lets us leave out the Exhbt team’s own page views.",
  );
});
