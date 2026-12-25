import { createHmac } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { NEW_PAGES } from "../lib/home-switch";
import { PASS_SECONDS, passFor, TRY_HOME_COOKIE } from "../lib/try-first";
import { AS_IT_WAS } from "./as-it-was";
import { expect, test, type APIRequestContext, type Page } from "./editor-test";
import { buildAhead, uniqueEmail, warm } from "./helpers";

// An admin's pass matters only while the new pages are off for everyone (decision 0054).
test.use({ storageState: AS_IT_WAS });

/*
 * Who gets the new Home and public pages (decision 0051), and what they stand in: the switch, a founder's pass, the header,
 * the menu and the foot. The rules with no page open are e2e/front-rules.spec.ts. It is off for
 * everyone here (as-it-was.ts), as a pass means nothing once it is on.
 */

const ADDRESSES = Object.keys(NEW_PAGES) as (keyof typeof NEW_PAGES)[];
const SIGN_IN = ["/login", "/login/new"];
/** One project of the example, for the four: a new page too (newPageAt, lib/home-switch.ts). */
const PROJECT = "/demo/small-planets";
/** Each address that has a new page. */
const EVERY = [...ADDRESSES, PROJECT, ...SIGN_IN];
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const NEW = /class="front(?:-auth)?"/;
const byHand = (page: Page, baseURL: string | undefined, value: string) => page.context().addCookies([{ name: TRY_HOME_COOKIE, value, url: baseURL! }]);
const get = (request: APIRequestContext, path: string) => request.get(path, { maxRedirects: 0 });
/** The page as it is sent, without its scripts, which a development server writes differently each time. */
const plain = (html: string) => html.replace(/<script\b[\s\S]*?<\/script>/g, "").replace(/\?v=\d+/g, "");

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, [...EVERY, "/admin/try", "/dev/home", "/dev/front/how", "/dev/front/what", "/api/admin/try", "/api/health?only=home", "/nothing-here"]);
  await request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await warm(request, EVERY);
});

test("a stranger, a made-up pass, an old one and the start's own all get today's pages, tag for tag", async ({ page, baseURL }) => {
  test.setTimeout(240_000);
  const today: Record<string, string> = {};
  for (const path of EVERY) {
    today[path] = plain(await (await get(page.request, path)).text());
    expect(today[path], path).not.toMatch(NEW);
  }
  const [body, sig] = (await passFor("home")).split(".") as [string, string];
  const later = Buffer.from("try-home.9999999999").toString("base64url");
  const bad = {
    "made up": "on",
    "a later day under our signature": `${later}.${sig}`,
    "another secret's": `${later}.${createHmac("sha256", "another secret").update("try-home.9999999999").digest("base64url")}`,
    "no signature": body,
    "a day old": await passFor("home", Date.now() - PASS_SECONDS * 1000),
    "the start's": await passFor("start"),
  };
  for (const [name, value] of Object.entries(bad)) {
    await byHand(page, baseURL, value);
    for (const path of EVERY) expect(plain(await (await get(page.request, path)).text()) === today[path], `${name}, ${path}`).toBe(true);
    const link = await get(page.request, `/pricing?pass=${encodeURIComponent(value)}`);
    expect([link.status(), link.headers()["set-cookie"], NEW.test(await link.text())], `${name}, in a link`).toEqual([200, undefined, false]);
  }
});

test("with the switch off, no page is sent the new pages' stylesheet", async ({ page }) => {
  for (const path of EVERY) {
    const html = await (await get(page.request, path)).text();
    const sheets = [...html.matchAll(/<link[^>]+href="([^"]+\.css[^"]*)"/g)].map((m) => m[1]!.replace(/&amp;/g, "&"));
    expect(sheets.length, path).toBeGreaterThan(0);
    for (const sheet of new Set(sheets)) expect(await (await page.request.get(sheet)).text(), `${path} ${sheet}`).not.toContain(".front-card");
  }
});

test("with a good pass every address is the new page, kept by nobody else, and the public one is its canonical", async ({ page, baseURL }) => {
  await byHand(page, baseURL, await passFor("home"));
  for (const path of [...ADDRESSES, PROJECT]) {
    const res = await page.goto(path);
    expect(res!.status(), path).toBe(200);
    // The development server writes a page's own over it.
    expect(res!.headers()["cache-control"], path).toBe(process.env.E2E_BUILT ? "private, no-store" : "no-store, must-revalidate");
    await expect(page.locator(".front"), path).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 }), path).toHaveCount(1);
    expect(new URL(page.url()).pathname).toBe(path);
    const canonical = page.locator('link[rel="canonical"]');
    if (path === "/start") await expect(canonical).toHaveCount(0);
    else expect(new URL((await canonical.getAttribute("href"))!).pathname, path).toBe(path);
    await expect(page.locator('script[type="application/ld+json"]'), path).toHaveCount(path === "/start" ? 0 : 1);
    await expect(page.getByRole("contentinfo"), path).toHaveCount(1);
  }
  for (const path of SIGN_IN) {
    await page.goto(path);
    await expect(page.locator(".front-card"), path).toBeVisible();
    // The stylesheet is there: the card has its own corners.
    await expect(page.locator(".front-card"), path).toHaveCSS("border-top-left-radius", /^(26|32)px$/);
  }
  // Everyone else still has it off, and /api/health says so to this browser too.
  expect(await (await page.request.get("/api/health?only=home")).json()).toEqual({ home: "off" });
  // An address nobody has under one of them is the 404 it always was.
  expect((await get(page.request, "/demo/nothing")).status()).toBe(404);
});

test("pressing a link goes from one new page to the next, and Back comes back", async ({ page, baseURL, isMobile }) => {
  test.skip(Boolean(isMobile), "The links are in the menu on a phone, and the test below presses them there.");
  await byHand(page, baseURL, await passFor("home"));
  await page.goto("/");
  // One document all the way: a full load would lose this.
  await page.evaluate(() => Object.assign(window, { stayed: true }));
  const h1 = page.getByRole("heading", { level: 1 });
  const steps = [
    ["Main", "What is an exhbt?", "/what-is-an-exhbt", "An exhbt is your work, at your own address."],
    ["Main", "Pricing", "/pricing", /^Free to build\. £\d+ a year to publish\.$/],
    ["Footer", "How to read an exhbt", "/how-to-read-an-exhbt", "Read a project in a minute."],
    ["Footer", "For universities", "/universities", "An exhbt for every student."],
  ] as const;
  for (const [nav, name, path, title] of steps) {
    await page.getByRole("navigation", { name: nav, exact: true }).getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(h1).toHaveText(title);
    await expect(page.locator(".front")).toHaveCount(1);
  }
  await expect(page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "For universities" })).toHaveAttribute("aria-current", "page");
  for (const [, , path, title] of [...steps].reverse().slice(1)) {
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(h1).toHaveText(title);
  }
  await page.goBack();
  await expect(h1).toHaveText("Turn coursework into a page for employers.");
  expect(await page.evaluate(() => (window as { stayed?: boolean }).stayed)).toBe(true);
  // Out to a page of today's and back.
  await page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/legal\/privacy$/);
  await expect(page.locator(".front")).toHaveCount(0);
  await page.goBack();
  await expect(h1).toHaveText("Turn coursework into a page for employers.");
});

test("no new page sends more script than today's", async ({ page }) => {
  test.skip(!process.env.E2E_BUILT, "The development server sends every page the same tools of its own. A finished build tells.");
  const sizes = new Map<string, number>();
  const weigh = async (path: string) => {
    const html = await (await get(page.request, path)).text();
    let all = 0;
    for (const src of new Set([...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]!.replace(/&amp;/g, "&")))) {
      if (!sizes.has(src)) sizes.set(src, (await (await page.request.get(src)).body()).length);
      all += sizes.get(src)!;
    }
    return all;
  };
  const weights: Record<string, [number, number]> = {};
  for (const path of EVERY) {
    await page.request.get("/dev/home?switch=off", { maxRedirects: 0 });
    const today = await weigh(path);
    await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
    weights[path] = [today, await weigh(path)];
  }
  // The two reading pages with their project told as a story, which this server's own switches keep off their public addresses.
  await page.request.get("/dev/home?switch=off", { maxRedirects: 0 });
  for (const [told, path] of [["/dev/front/how", "/how-to-read-an-exhbt"], ["/dev/front/what", "/what-is-an-exhbt"]] as const) weights[told] = [weights[path]![0], await weigh(told)];
  console.log("script, today's and the new page's, in bytes", JSON.stringify(weights));
  for (const [path, [today, now]] of Object.entries(weights)) {
    expect(today, path).toBeGreaterThan(0);
    // 200 bytes: the build writes a small file for each layout, and the new pages' one is 25 bytes longer than today's.
    // A project of the example also has the row of looks, which the older page never had: the looks' rounds and the names of their typefaces, 3,003 bytes.
    expect(now, path).toBeLessThanOrEqual(today + (path === PROJECT ? 3_200 : 200));
  }
});

test("nobody can type a new page's own address, with the switch on or off", async ({ page, baseURL }) => {
  const missing = await (await get(page.request, "/nothing-here")).text();
  for (const on of [false, true]) {
    if (on) await byHand(page, baseURL, await passFor("home"));
    for (const path of [...Object.values(NEW_PAGES), `/new${PROJECT}`, `/new${PROJECT}/graph`, "/new/planets", "/new/nothing", "/%6eew", "/n%65w/pricing"]) {
      const res = await get(page.request, path);
      expect(res.status(), path).toBe(404);
      const html = await res.text();
      expect(html, path).toContain("Page not found");
      expect(html, path).not.toMatch(NEW);
      expect(plain(html) === plain(missing), path).toBe(true);
    }
  }
});

test("a link with the pass in it opens the new pages, keeps the pass and drops it from the address", async ({ page }) => {
  const pass = await passFor("home");
  const res = await get(page.request, `/pricing?utm_source=mail&pass=${encodeURIComponent(pass)}`);
  expect(res.status()).toBe(303);
  expect(res.headers()["cache-control"]).toBe("private, no-store");
  const to = new URL(res.headers()["location"]!, "http://localhost");
  expect(to.pathname + to.search).toBe("/pricing?utm_source=mail");
  await page.context().clearCookies();
  await page.goto(`/?pass=${encodeURIComponent(pass)}`);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Turn coursework into a page for employers.");
  const kept = (await page.context().cookies()).find((c) => c.name === TRY_HOME_COOKIE);
  expect(kept).toMatchObject({ value: pass, httpOnly: true, sameSite: "Lax", path: "/" });
});

test("an admin turns it on at /admin/try, opens it from there, meets it logged out, and turns it off", async ({ page }) => {
  await page.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("try-home"))}&next=/account`, { maxRedirects: 0 });
  await page.request.get("/dev/admin?role=admin");
  await page.goto("/admin/try");
  const row = page.getByRole("region", { name: "The new Home", exact: true });
  await row.getByRole("button", { name: "Turn on the new Home" }).click();
  await expect(row.getByText("On in this browser", { exact: true })).toBeVisible();
  // One part's switch is that part's alone.
  await expect(page.getByRole("button", { name: "Turn on the new start" })).toBeVisible();
  expect((await get(page.request, "/build")).status()).toBe(404);
  const link = row.getByRole("link", { name: "Open the new Home" });
  expect(new URL((await link.getAttribute("href"))!, "http://localhost").searchParams.get("pass")).toBe((await page.context().cookies()).find((c) => c.name === TRY_HOME_COOKIE)!.value);
  await link.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".front")).toHaveCount(1);
  await page.goto("/account");
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  await page.waitForURL(/\/login/);
  await page.goto("/login");
  await expect(page.locator(".front-card")).toBeVisible();

  await page.request.get("/dev/admin?role=admin");
  await page.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("try-home-off"))}&next=/account`, { maxRedirects: 0 });
  await page.request.get("/dev/admin?role=admin");
  await page.goto("/admin/try");
  await row.getByRole("button", { name: "Turn off the new Home" }).click();
  await expect(row.getByRole("button", { name: "Turn on the new Home" })).toBeVisible();
  expect((await page.context().cookies()).some((c) => c.name === TRY_HOME_COOKIE)).toBe(false);
  await page.goto("/");
  await expect(page.locator(".front")).toHaveCount(0);
});

test("on for everyone: /api/health says so, and the new pages stay out of the sitemap", async ({ page }) => {
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
  expect(await (await page.request.get("/api/health?only=home")).json()).toEqual({ home: "on" });
  await page.goto("/");
  await expect(page.locator(".front")).toHaveCount(1);
  expect(await (await page.request.get("/sitemap.xml")).text()).not.toContain("/new");
});

for (const [width, height] of [[1440, 900], [768, 1024], [390, 844], [320, 640]] as const) {
  test(`the frame at ${width}: nothing sideways, axe finds nothing, and every link in it goes somewhere`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
    const links = new Set<string>();
    for (const path of EVERY) {
      await page.goto(path);
      await expect(page, path).toHaveTitle(/Exhbt/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
      const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`), path).toEqual([]);
      for (const href of await page.locator(".front a[href^='/']").evaluateAll((a) => a.map((l) => l.getAttribute("href")!))) links.add(href);
    }
    for (const href of links) expect((await page.request.get(href)).status(), href).toBe(200);
  });
}

test("the ads page leads to the start while its ways in are open, and asks for the job until then", async ({ page }) => {
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await page.goto("/start?utm_source=ad");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What job do you want?");
  await expect(page.locator('input[name="utm_source"]')).toHaveValue("ad");
  await expect(page.getByRole("banner").getByRole("link")).toHaveCount(1);
  await page.request.get("/dev/start?switch=on", { maxRedirects: 0 });
  // The start ends in the one-page editor, so its ways in open only with that.
  await page.request.get("/dev/portfolio-kind?kind=page", { maxRedirects: 0 });
  await page.goto("/start");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Make a website from your coursework.");
  await expect(page.locator('.front[data-ground="mint"]')).toHaveCount(1);
  // The button sends the name typed beside it, so it is a form's. It opens the start with no script too.
  await expect(page.locator("main form")).toHaveAttribute("action", /\/build$/);
  await expect(page.locator("main form").getByRole("button", { name: "Build your exhbt" })).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations.map((v) => v.id)).toEqual([]);
  // "Build your own roadmap", at the foot of a person's page, leads here too, and that is what they get.
  await page.goto("/start", { referer: "https://somebody.exhbt.co.uk/" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What job do you want?");
  await expect(page.locator("main form")).toHaveAttribute("action", /\/roadmap\/new$/);
  await page.goto("/start", { referer: "https://www.google.com/" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Make a website from your coursework.");
});

test("the demo's button is the site's one action, and leads to the start while its ways in are open", async ({ page }) => {
  await page.request.get("/dev/start?switch=on", { maxRedirects: 0 });
  await page.request.get("/dev/portfolio-kind?kind=page", { maxRedirects: 0 });
  await page.goto(PROJECT);
  await expect(page.getByRole("link", { name: "Build your exhbt", exact: true }).first()).toHaveAttribute("href", "/build");
  await expect(page.getByRole("link", { name: "Start your exhbt", exact: true })).toHaveCount(0);
  await page.request.get("/dev/start?switch=off", { maxRedirects: 0 });
  await page.goto("/demo/small-planets");
  await expect(page.getByRole("link", { name: "Start your exhbt", exact: true }).first()).toHaveAttribute("href", "/portfolio");
});

test("the phone menu opens and closes by finger and by key, and works with no script", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Menu", exact: true });
  const button = page.getByRole("button", { name: "Menu", exact: true });
  await expect(menu).toBeHidden();
  const box = (await button.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  await button.click();
  await expect(menu).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();
  await menu.getByRole("link", { name: "For universities" }).click();
  await expect(page).toHaveURL(/\/universities$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("An exhbt for every student.");
  await expect(menu).toBeHidden();

  const quiet = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    const theirs = await quiet.newPage();
    await theirs.request.get("/dev/home?switch=on", { maxRedirects: 0 });
    await theirs.goto("/pricing");
    await theirs.getByRole("button", { name: "Menu", exact: true }).click();
    await theirs.getByRole("navigation", { name: "Menu", exact: true }).getByRole("link", { name: "What is an exhbt?" }).click();
    await expect(theirs.getByRole("heading", { level: 1 })).toHaveText("An exhbt is your work, at your own address.");
  } finally {
    await quiet.close();
  }
});

test("the browser finds nothing to complain of on the shared parts, or on Log in and Sign up in the new frame", async ({ page }) => {
  const said: string[] = [];
  page.on("console", (m) => m.type() === "error" && said.push(m.text().slice(0, 200)));
  page.on("pageerror", (e) => said.push(e.message));
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await page.goto("/dev/front");
  await expect(page.locator("details").first()).toBeVisible();
  // Safari calls it an error when a page is left while it still fetches the pages behind its links.
  await page.waitForLoadState("networkidle");
  for (const path of SIGN_IN) {
    await page.goto(path);
    await expect(page.locator(".front-card form[data-ready=true]")).toBeVisible();
    await page.waitForLoadState("networkidle");
    // Pressed empty, the form answers, so the page is alive.
    await page.locator(".front-card form button[type=submit]").last().click();
    await expect(page.locator(".front-card :is([role=alert], [aria-invalid=true])").first()).toBeVisible();
    // Each label is joined to its own field.
    for (const label of await page.locator(".front-card label").all()) await expect(page.locator(`[id="${await label.getAttribute("for")}"]`)).toHaveCount(1);
  }
  expect(said).toEqual([]);
});
