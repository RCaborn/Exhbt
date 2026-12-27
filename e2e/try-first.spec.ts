import { createHmac, randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { sign } from "../lib/signed";
import { PASS_SECONDS, startPass, TRY_PARTS, TRY_START_COOKIE } from "../lib/try-first";
import { AS_IT_WAS } from "./as-it-was";
import { buildAhead, uniqueEmail } from "./helpers";

// An admin's pass matters only while the start is off for everyone (decision 0054).
test.use({ storageState: AS_IT_WAS });

/*
 * Trying a new part first (decision 0054): an admin opens the start for their own browser at /admin/try while it is off
 * for everyone, then uses it logged out, as a new student would. The pass itself is e2e/try-first-rules.spec.ts. /dev/admin
 * stands in for the role, as in e2e/admin.spec.ts. The start is off here (as-it-was.ts).
 */

const admin = async (page: Page, on = true) => expect((await page.request.get(`/dev/admin?role=${on ? "admin" : "user"}`)).status()).toBe(200);
const logIn = (page: Page, email = uniqueEmail("try-first")) => page.request.get(`/auth/dev?email=${encodeURIComponent(email)}&next=/account`, { maxRedirects: 0 });
const post = (request: APIRequestContext, form: Record<string, string>) => request.post("/api/admin/try", { form, maxRedirects: 0 });
const cookie = async (page: Page) => (await page.context().cookies()).find((c) => c.name === TRY_START_COOKIE);
const byHand = (page: Page, baseURL: string | undefined, value: string) => page.context().addCookies([{ name: TRY_START_COOKIE, value, url: baseURL! }]);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const healthSays = async (request: APIRequestContext) => ((await (await request.get("/api/health?only=start")).json()) as { start: string }).start;
/** What the start and each of its routes answer this browser. */
const answers = async (request: APIRequestContext) => ({
  page: (await request.get("/build", { maxRedirects: 0 })).status(),
  state: (await request.get("/api/build/state")).status(),
  link: (await request.post("/api/build/link", { data: { names: ["priya-try-first"] } })).status(),
});
const SHUT = { page: 404, state: 404, link: 404 };
const OPEN = { page: 200, state: 200, link: 200 };
/** Open to someone logged out, who has no account to tell them about. */
const OPEN_OUT = { ...OPEN, state: 401 };

test.beforeAll(async ({ request }) => {
  test.setTimeout(300_000);
  await buildAhead(request, ["/admin", "/admin/try", "/build", "/", "/pricing", "/legal/privacy", "/legal/cookies", "/account", "/login", "/api/build/state", "/api/build/link", "/api/admin/try", "/dev/start"]);
});

test("an admin turns it on, logs out and meets it as a new student does, then turns it off", async ({ page }) => {
  const email = uniqueEmail("try-admin");
  await logIn(page, email);
  await admin(page);
  expect(await answers(page.request)).toEqual(SHUT);
  await page.goto("/account");
  await page.getByRole("navigation", { name: "Account settings" }).getByRole("link", { name: "Admin" }).click();
  await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Try what’s next" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Try what’s next" })).toBeVisible();
  await expect(page.getByText("Only you see these, in this browser.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open the start" })).toHaveCount(0);

  await button(page, "Turn on the new start").click();
  await expect(button(page, "Turn off the new start")).toBeVisible();
  await expect(page.getByText("On in this browser", { exact: true })).toBeVisible();
  // It comes back to the part, so the next Tab is the button just pressed.
  await expect(page).toHaveURL(/\/admin\/try#try-start$/);
  await page.keyboard.press("Tab");
  await expect(button(page, "Turn off the new start")).toBeFocused();
  expect(await answers(page.request)).toEqual(OPEN);

  await page.goto("/account");
  await button(page, "Log out").click();
  await page.waitForURL(/\/login/);
  expect((await page.goto("/admin/try"))?.status()).toBe(404);
  expect((await page.goto("/build"))?.status()).toBe(200);
  await expect(page.locator("main[data-start=signed-out]")).toHaveCount(1);
  // Everyone else still has it off, and /api/health says so to this browser too.
  expect(await healthSays(page.request)).toBe("off");

  await logIn(page, email);
  await page.goto("/admin/try");
  await page.getByRole("link", { name: "Open the start" }).click();
  await expect(page.locator("main[data-start=signed-in]")).toHaveCount(1);
  await page.goto("/admin/try");
  await button(page, "Turn off the new start").click();
  await expect(button(page, "Turn on the new start")).toBeVisible();
  await expect(page.getByText("On in this browser")).toHaveCount(0);
  expect(await cookie(page)).toBeUndefined();
  expect(await answers(page.request)).toEqual(SHUT);
});

test("a pass that isn't ours, or is a day old, opens nothing", async ({ page, baseURL }) => {
  const good = await startPass();
  const [body, sig] = good.split(".") as [string, string];
  const later = Buffer.from("try-start.9999999999").toString("base64url");
  const bad = {
    word: "quiet",
    unsigned: "try-start.9999999999",
    "a later day under our signature": `${later}.${sig}`,
    "signed with another secret": `${later}.${createHmac("sha256", "another secret").update("try-start.9999999999").digest("base64url")}`,
    "cut short": good.slice(0, -1),
    "no signature": body,
    "a day old": await startPass(Date.now() - PASS_SECONDS * 1000),
    "ours, for something else": await sign("unsub:try-start.9999999999"),
  };
  for (const [name, value] of Object.entries(bad)) {
    await byHand(page, baseURL, value);
    expect(await answers(page.request), name).toEqual(SHUT);
    expect((await page.request.get(`/build?pass=${encodeURIComponent(value)}`, { maxRedirects: 0 })).status(), `${name}, in a link`).toBe(404);
    expect((await cookie(page))?.value, name).toBe(value);
  }
  await byHand(page, baseURL, good);
  expect(await answers(page.request)).toEqual(OPEN_OUT);
});

test("the emailed link opens the start in another browser, which keeps the pass and drops it from the address", async ({ page, browser, baseURL }) => {
  const pass = await startPass();
  await byHand(page, baseURL, pass);
  const build = randomUUID();
  const emailed = async () => (await (await page.request.post("/dev/start", { data: { email: uniqueEmail("try-mail"), build } })).json()) as { devLink: string };
  const sent = await emailed();
  expect(new URL(sent.devLink, baseURL).searchParams.get("next")).toBe(`/build?step=make&for=${build}&pass=${pass}`);

  const phone = await browser.newContext({ baseURL });
  try {
    const mail = await phone.newPage();
    await mail.goto(sent.devLink);
    // It has none of their answers, so it opens at the first question.
    await expect(mail).toHaveURL(/\/build\?step=name$/);
    await expect(mail.locator("main[data-start=signed-in]")).toHaveCount(1);
    expect(await cookie(mail)).toMatchObject({ value: pass, httpOnly: true, sameSite: "Lax", path: "/" });
    expect(await answers(mail.request)).toEqual(OPEN);
  } finally {
    await phone.close();
  }

  // Once everyone has the start, no link carries a pass.
  await page.request.get("/dev/start?switch=quiet", { maxRedirects: 0 });
  expect(new URL((await emailed()).devLink, baseURL).searchParams.get("next")).toBe(`/build?step=make&for=${build}`);
});

test("only an admin is given a pass: anyone else's request is not found and leaves no cookie", async ({ page, request }) => {
  const out = await post(request, { part: "start", on: "1" });
  expect(out.status()).toBe(404);
  expect(out.headers()["set-cookie"] ?? "").not.toContain(TRY_START_COOKIE);
  expect((await page.goto("/admin/try"))?.status()).toBe(404);

  await logIn(page);
  // Their account page has its links, and none to the panel.
  await page.goto("/account");
  await expect(page.getByRole("navigation", { name: "Account settings" }).getByRole("link", { name: "Billing" })).toBeVisible();
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
  expect((await post(page.request, { part: "start", on: "1" })).status()).toBe(404);
  expect(await cookie(page)).toBeUndefined();
  expect((await page.goto("/admin/try"))?.status()).toBe(404);

  await admin(page);
  const stored = await post(page.request, { part: "start", on: "1" });
  expect(stored.status()).toBe(303);
  expect(new URL(stored.headers()["location"]!, "http://localhost").pathname).toBe("/admin/try");
  const kept = await cookie(page);
  expect(kept).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });
  const left = kept!.expires - Date.now() / 1000;
  expect(left).toBeGreaterThan(PASS_SECONDS - 600);
  expect(left).toBeLessThanOrEqual(PASS_SECONDS + 5);

  // A part or a word it doesn't know changes nothing.
  for (const form of [{ part: "nothing", on: "1" }, { part: "start", on: "yes" }, { part: "start" }, { on: "0" }, { part: "__proto__", on: "0" }] as Record<string, string>[]) {
    expect((await post(page.request, form)).status(), JSON.stringify(form)).toBe(400);
    expect((await cookie(page))?.value).toBe(kept!.value);
  }
  expect((await post(page.request, { part: "start", on: "0" })).status()).toBe(303);
  expect(await cookie(page)).toBeUndefined();
});

test("Home, Pricing, the roadmap and the legal pages are the same with a pass in the browser", async ({ page, baseURL }) => {
  /** The page as it is sent, without its scripts, which a development server writes differently each time. */
  const sent = async (path: string) => {
    const res = await page.request.get(path);
    expect(res.status(), path).toBe(200);
    return (await res.text()).replace(/<script\b[\s\S]*?<\/script>/g, "").replace(/\?v=\d+/g, "");
  };
  const paths = ["/", "/pricing", "/roadmap/new", "/legal/privacy", "/legal/cookies", "/legal/terms"];
  const before: Record<string, string> = {};
  for (const path of paths) before[path] = await sent(path);
  await byHand(page, baseURL, await startPass());
  expect(await answers(page.request)).toEqual(OPEN_OUT);
  for (const path of paths) expect((await sent(path)) === before[path], path).toBe(true);
  expect(await healthSays(page.request)).toBe("off");
});

test("once everyone has it the page says so, and has no button", async ({ page }) => {
  await logIn(page);
  await admin(page);
  await page.request.get("/dev/start?switch=quiet", { maxRedirects: 0 });
  expect(await healthSays(page.request)).toBe("quiet");
  await page.goto("/admin/try");
  const row = page.getByRole("region", { name: "The new start", exact: true });
  await expect(row.getByText("On for everyone", { exact: true })).toBeVisible();
  await expect(row.getByRole("button")).toHaveCount(0);
  await expect(row.getByRole("link", { name: "Open the start" })).toBeVisible();
  // The other parts are still only theirs, until everyone has every one, and come before the one everyone has.
  await expect(page.getByText("Only you see a part you turn on here, in this browser.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 }).last()).toHaveText("The new start");
  for (const part of ["themes?set=on", "folder?set=on", "pages?set=story.tiles.graphs.refresh.opened.affiliates.lines", "home?switch=on", "home?planets=on"]) await page.request.get(`/dev/${part}`, { maxRedirects: 0 });
  await page.goto("/admin/try");
  await expect(page.getByText("On for everyone", { exact: true })).toHaveCount(TRY_PARTS.length);
  await expect(page.getByText(/^Only you see/)).toHaveCount(0);
  await expect(page.locator("#main").getByRole("button")).toHaveCount(0);
});

test("the page fits a small phone, its button is 44 px tall, it passes axe, and it works with no script", async ({ page, browser, baseURL }) => {
  const email = uniqueEmail("try-phone");
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page, email);
  await admin(page);
  await page.goto("/admin/try");
  await expect(page).toHaveTitle(/Try what’s next/);
  for (const next of ["Turn on the new start", "Turn off the new start"]) {
    await expect(button(page, next)).toBeVisible();
    expect((await button(page, next).boundingBox())!.height, next).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), next).toBeLessThanOrEqual(0);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`), next).toEqual([]);
    if (next === "Turn on the new start") await button(page, next).click();
    else expect((await page.getByRole("link", { name: "Open the start" }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }

  const plain = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const theirs = await plain.newPage();
    await logIn(theirs, email);
    await theirs.goto("/admin/try");
    await button(theirs, "Turn on the new start").click();
    await expect(button(theirs, "Turn off the new start")).toBeVisible();
    await theirs.getByRole("link", { name: "Open the start" }).click();
    await expect(theirs.locator("main[data-start]")).toHaveCount(1);
  } finally {
    await plain.close();
  }
});
