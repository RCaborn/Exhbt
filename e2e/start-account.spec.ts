import { expect, test, type Page } from "@playwright/test";
import type { Route } from "@playwright/test";
import { backToBuild } from "../lib/start-types";
import { startBlank } from "./add-exhbt";
import { uniqueEmail } from "./helpers";
import { answers, answersWith, axe, connection, fits, go, heading, kept, LAPTOP, open, openOn, PHONE, problem, put, ready, SIZES, switchOn, uniqueLink, wall } from "./start";

/**
 * The start's account and coming back to it (decision 0045): the emailed link in the same browser and in another,
 * Google, no network, signed out half way, and an account that has a link already. What may be sent before there is an
 * account is e2e/start-quiet-wire.spec.ts.
 */

test.beforeAll(async ({ request }) => {
  test.setTimeout(300_000);
  // A route built for the first time reloads the page that asked for it, which would lose the trip to Google.
  await ready(request, ["/account", "/portfolio", "/auth/google"]);
});
test.beforeEach(async ({ page }, info) => {
  test.setTimeout(150_000);
  await page.setExtraHTTPHeaders(connection(info));
  await switchOn(page.context());
});

const email = (page: Page) => page.locator("#start-email");
const pill = (page: Page) => wall(page).locator(".start-address-pill");
const devLink = (page: Page) => page.getByRole("link", { name: "open the link" });
const eventsOf = async (page: Page, name: string) => (await (await page.request.post("/dev/start", { data: { events: name } })).json()) as { userId: string | null; props: Record<string, unknown> }[];
/** What the server knows of whoever this browser is signed in as. */
const theirs = async (page: Page) => (await (await page.request.get("/api/build/state")).json()) as { username: string | null; name: string; aim: string };
async function send(page: Page, to: string) {
  await email(page).fill(to);
  await go(page).click();
  await expect(heading(page, "Open the link we emailed you")).toBeVisible({ timeout: 30_000 });
}
/** Google can't be set up in development, so the page is told it is, and Google's own part is played by /auth/dev. */
async function withGoogle(page: Page, back: (route: Route) => Promise<void>) {
  await page.route(/\/build(\?|$)/, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const res = await route.fetch({ maxRetries: 3 });
    const body = (await res.text()).replaceAll('\\"google\\":false', '\\"google\\":true');
    await route.fulfill({ response: res, body });
  });
  await page.route("**/auth/google", back);
}

for (const [on, viewport] of SIZES) {
  test.describe(`on ${on}`, () => {
    test.use({ viewport, hasTouch: viewport === PHONE });

    test("the account: what it keeps, an address that isn't one, the email, sending it again and using another", async ({ page }) => {
      const link = uniqueLink("al");
      await openOn(page, answersWith(link));
      await expect(heading(page, `Reserve ${link}.exhbt.co.uk`)).toBeVisible();
      await expect(page).toHaveURL(/step=make$/);
      await expect(page.getByText("A free account reserves your link and keeps your page.")).toBeVisible();
      await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
      await expect(page.locator("[data-agree-line]")).toHaveText("If you already have an account, use the same email. By continuing you agree to the terms. The privacy policy says how we use your data.");
      for (const [name, href] of [["terms", "/legal/terms"], ["privacy policy", "/legal/privacy"]] as const) {
        const a = page.locator("[data-agree-line]").getByRole("link", { name });
        await expect(a).toHaveAttribute("href", href);
        await expect(a).toHaveAttribute("target", "_blank");
      }
      await expect(pill(page)).toHaveText(`${link}.exhbt.co.uk`);
      await fits(page, "the account");
      await axe(page, "the account");

      await email(page).fill("alex");
      await go(page).click();
      await expect(problem(page)).toHaveText("Type an email address, like alex@example.com.");
      await expect(email(page)).toBeFocused();
      await expect(email(page)).toHaveAttribute("aria-invalid", "true");
      await axe(page, "the account, a wrong address");

      const to = uniqueEmail("start-account");
      await send(page, to);
      await expect(page.getByText("Open it on this device, in this browser. Your answers are kept here, and nowhere else.")).toBeVisible();
      await expect(go(page)).toHaveCount(0);
      await fits(page, "the email has gone");
      await axe(page, "the email has gone");
      // The address is nowhere in the browser.
      expect(await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + location.href)).not.toContain(to);

      await page.getByRole("button", { name: "Send it again" }).click();
      await expect(page.getByRole("button", { name: "Sent again" })).toBeVisible();
      await page.getByRole("button", { name: "Use a different email" }).click();
      await expect(email(page)).toHaveValue(to);
      await page.goForward();
      // Forward lands on the account, never on "we emailed you" without an email.
      await expect(heading(page, `Reserve ${link}.exhbt.co.uk`)).toBeVisible();
    });

    test("the emailed link in the same browser keeps the link and the answers, and the tab they left says so", async ({ page, context }) => {
      const link = uniqueLink("al");
      await openOn(page, answersWith(link, "Alex McNeil"));
      const to = uniqueEmail("start-same");
      await send(page, to);
      const href = (await devLink(page).getAttribute("href"))!;
      const back = await context.newPage();
      await back.goto(href);
      await expect(back).toHaveURL(/\/build\?step=(make|done)$/);
      await expect(heading(page, "You’ve carried on in another tab")).toBeVisible();
      await expect.poll(async () => (await theirs(back)).username, { timeout: 30_000 }).toBe(link);
      await expect.poll(async () => (await kept(back))?.state.build.saved).toBe(true);
      expect(await theirs(back)).toMatchObject({ name: "Alex McNeil", aim: "data" });
      await expect(pill(back)).toHaveText(`${link}.exhbt.co.uk`);
      expect((await kept(back))!.owner).toBeTruthy();
      await expect.poll(async () => (await eventsOf(back, "build_account_done")).length).toBeGreaterThan(0);
      const me = (await kept(back))!.owner;
      expect((await eventsOf(back, "build_account_done")).filter((e) => e.userId === me).map((e) => e.props.how)).toEqual(["email"]);
      // A refresh counts nobody twice, and asks nothing again.
      await back.reload();
      await expect(back.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
      await back.waitForTimeout(800);
      expect((await eventsOf(back, "build_account_done")).filter((e) => e.userId === me)).toHaveLength(1);
    });

    test("the emailed link in another browser says where their answers are, and starts nothing", async ({ page, browser, baseURL }) => {
      await openOn(page, answersWith(uniqueLink("al")));
      await send(page, uniqueEmail("start-other"));
      const href = (await devLink(page).getAttribute("href"))!;
      const other = await (await browser.newContext({ baseURL, viewport })).newPage();
      await switchOn(other.context());
      const posted: string[] = [];
      other.on("request", (r) => r.method() === "POST" && !/\/api\/pv$|__nextjs/.test(r.url()) && posted.push(r.url()));
      await other.goto(href);
      await expect(heading(other, "You’re signed in")).toBeVisible({ timeout: 60_000 });
      await expect(other.getByText("Your answers and file stayed in the browser you started in. Go back to it, or start here.")).toBeVisible();
      await expect(pill(other)).toHaveCount(0);
      await fits(other, "signed in elsewhere");
      await axe(other, "signed in elsewhere");
      expect(posted).toEqual([]);
      await go(other).click();
      await expect(heading(other, "What’s your name?")).toBeVisible();
      // The browser they started in has its answers still.
      await page.reload();
      await expect(heading(page, /^Reserve /)).toBeVisible();
      await other.context().close();
    });
  });
}

test.describe("Google", () => {
  test.use({ viewport: PHONE });

  test("it goes there and back, keeps the link and is counted as Google", async ({ page }) => {
    const link = uniqueLink("goo");
    const to = uniqueEmail("start-google");
    let posted = "";
    await withGoogle(page, async (route) => {
      posted = route.request().postData() ?? "";
      // A page that sends them on, as Google's does. Safari's engine can't be answered with a redirect here.
      await route.fulfill({ contentType: "text/html", body: `<script>location.replace(${JSON.stringify(`/auth/dev?email=${encodeURIComponent(to)}&next=${encodeURIComponent(new URLSearchParams(posted).get("next") ?? "")}`)})</script>` });
    });
    const state = answersWith(link);
    await openOn(page, state);
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
    await fits(page, "the account with Google");
    await axe(page, "the account with Google");
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect.poll(async () => (await kept(page).catch(() => null))?.state.build.link, { timeout: 60_000 }).toBe("yours");
    expect(new URLSearchParams(posted).get("next")).toBe(backToBuild(state.build.id));
    expect((await theirs(page)).username).toBe(link);
    const me = (await kept(page))!.owner;
    await expect.poll(async () => (await eventsOf(page, "build_account_done")).filter((e) => e.userId === me).map((e) => e.props.how)).toEqual(["google"]);
  });

  test("when it doesn't work they are back at the account, with the answers and the email to use instead", async ({ page }) => {
    const link = uniqueLink("goo");
    // Development has no Google, so its own route says so, for real.
    await withGoogle(page, (route) => route.continue());
    await openOn(page, answersWith(link));
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect(problem(page)).toHaveText("Google sign-in didn’t work. Try again, or use your email.", { timeout: 60_000 });
    await expect(heading(page, `Reserve ${link}.exhbt.co.uk`)).toBeVisible();
    await expect(page).toHaveURL(/\/build\?step=make$/);
    await axe(page, "Google didn't work");
    // Said once.
    await page.reload();
    await expect(heading(page, `Reserve ${link}.exhbt.co.uk`)).toBeVisible();
    await expect(problem(page)).toHaveText("");
  });

  test("a trip that never starts leaves the button to press again", async ({ page }) => {
    await withGoogle(page, (route) => route.fulfill({ status: 204 }));
    await openOn(page, answersWith(uniqueLink("goo")));
    const google = page.locator(".start-google");
    await google.click();
    await expect(google).toHaveAttribute("aria-busy", "true");
    await expect(google).not.toHaveAttribute("aria-busy", "true", { timeout: 20_000 });
    await expect(google).toBeEnabled();
  });

  test("it isn't offered where the answers can't be kept to come back to", async ({ page }) => {
    await withGoogle(page, (route) => route.continue());
    await page.addInitScript(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if ((window as unknown as { full?: boolean }).full && this === localStorage) throw new DOMException("full", "QuotaExceededError");
        return set.call(this, k, v);
      };
    });
    await openOn(page, answersWith(uniqueLink("goo")));
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
    await page.evaluate(() => void ((window as unknown as { full: boolean }).full = true));
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
    await expect(page).toHaveURL(/\/build\?step=make$/);
    await expect(email(page)).toBeVisible();
  });
});

test.describe("coming back", () => {
  test.use({ viewport: PHONE });

  test("a refresh and the browser's Back, on the account and after the email", async ({ page, request }) => {
    const link = uniqueLink("al");
    // The development server drops a route nobody has asked for in a minute, and making it again can take longer than the page waits.
    await ready(request);
    await openOn(page, answers("Alex McNeil"));
    await page.locator("#start-link").fill(link);
    await expect(page.locator("#start-link-said")).toContainText("Nobody has it yet.");
    await go(page).click();
    await expect(heading(page, `Reserve ${link}.exhbt.co.uk`)).toBeVisible();
    await page.reload();
    await expect(heading(page, `Reserve ${link}.exhbt.co.uk`)).toBeVisible();
    await expect(pill(page)).toHaveText(`${link}.exhbt.co.uk`);
    const to = uniqueEmail("start-back");
    await send(page, to);
    await page.goBack();
    await expect(heading(page, `Reserve ${link}.exhbt.co.uk`)).toBeVisible();
    await expect(email(page)).toHaveValue(to);
    await page.goBack();
    await expect(heading(page, "Pick your link, Alex")).toBeVisible();
    await expect(page.locator("#start-link")).toHaveValue(link);
    await page.goForward();
    await expect(heading(page, `Reserve ${link}.exhbt.co.uk`)).toBeVisible();
    await send(page, to);
    // The sheet's own Back is the same as the browser's.
    await page.getByRole("button", { name: "Back" }).click();
    await expect(heading(page, `Reserve ${link}.exhbt.co.uk`)).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(heading(page, "Pick your link, Alex")).toBeVisible();
    // After a refresh on the email screen the address has gone with the page, so it is asked for again.
    await go(page).click();
    await send(page, to);
    await page.reload();
    await expect(heading(page, `Reserve ${link}.exhbt.co.uk`)).toBeVisible();
    await expect(email(page)).toHaveValue("");
  });

  test("a new visit says welcome back and carries on at the account", async ({ page }) => {
    const link = uniqueLink("al");
    await put(page, answersWith(link), { here: false });
    await open(page);
    await expect(heading(page, "Welcome back, Alex")).toBeVisible();
    await go(page).click();
    await expect(heading(page, `Reserve ${link}.exhbt.co.uk`)).toBeVisible();
  });

  test("an account that has a link already keeps it, and says so once", async ({ page }) => {
    const [had, chose, to] = [uniqueLink("had"), uniqueLink("chose"), uniqueEmail("start-had")];
    await page.goto(`/auth/dev?email=${encodeURIComponent(to)}&next=/account`);
    expect(await (await page.request.post("/dev/start", { data: { claim: had } })).json()).toMatchObject({ saved: true });
    await page.context().clearCookies();
    await switchOn(page.context());
    await openOn(page, answersWith(chose));
    await send(page, to);
    await devLink(page).click();
    await expect(pill(page)).toHaveText(`${had}.exhbt.co.uk`, { timeout: 60_000 });
    await expect(page.getByText(`This account already has ${had}.exhbt.co.uk. We’ve kept it.`).first()).toBeVisible();
    await expect.poll(async () => (await kept(page))?.state.build.saved).toBe(true);
    expect((await theirs(page)).username).toBe(had);
    await expect(page.getByText(chose)).toHaveCount(0);
  });

  test("somebody who has a project already is saved once, and every later visit goes straight to their exhbt", async ({ page }) => {
    const to = uniqueEmail("start-has");
    await page.goto(`/auth/dev?email=${encodeURIComponent(to)}&next=/account`);
    await startBlank(page);
    await page.waitForURL(/\/exhbts\/[^/]+\/edit/, { timeout: 60_000 });
    await page.goto("/account");
    await page.context().clearCookies();
    await switchOn(page.context());
    await openOn(page, answersWith(uniqueLink("has")));
    await send(page, to);
    await devLink(page).click();
    await expect(page).toHaveURL(/\/portfolio/, { timeout: 60_000 });
    // The copy says the build has ended. Left in the middle of it, each visit for a week would save the same answers again.
    expect((await kept(page))?.state).toMatchObject({ step: "done", build: { saved: true, finished: true } });
    const sent: string[] = [];
    page.on("request", (r) => r.method() !== "GET" && /^\/(api\/)?build/.test(new URL(r.url()).pathname) && sent.push(r.url()));
    await page.goto("/build");
    await expect(page).toHaveURL(/\/portfolio/, { timeout: 60_000 });
    expect(sent).toEqual([]);
  });

  test("signed out while it builds: the account again, and it carries on where it was", async ({ page }) => {
    const [link, to] = [uniqueLink("al"), uniqueEmail("start-out")];
    const state = answersWith(link);
    state.step = "build";
    state.build.begun = true;
    await openOn(page, state);
    await expect(heading(page, `Keep ${link}.exhbt.co.uk`)).toBeVisible();
    await expect(page.locator(".start-sheet").getByText("You’ve been signed out. Sign in again and we’ll carry on.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);
    await axe(page, "signed out");
    await send(page, to);
    await devLink(page).click();
    await expect.poll(async () => (await kept(page).catch(() => null))?.state.build.saved, { timeout: 60_000 }).toBe(true);
    expect((await theirs(page)).username).toBe(link);
  });

  test("answers that were here before somebody signed in are asked about, and nothing is put on their account until they say", async ({ page }) => {
    const link = uniqueLink("al");
    const wrote: string[] = [];
    page.on("request", (r) => r.method() !== "GET" && !r.url().endsWith("/api/pv") && wrote.push(new URL(r.url()).pathname));
    // Signed in the ordinary way, and in with somebody else's link. Neither says whose the answers are.
    for (const to of ["/build", "/build?step=make", `/build?step=make&for=${crypto.randomUUID()}`]) {
      await put(page, answersWith(link), { owner: null });
      await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("start-here"))}&next=${encodeURIComponent(to)}`);
      await expect(heading(page, "Are these your answers?"), to).toBeVisible({ timeout: 60_000 });
      await expect(page.locator(".start-sheet")).toContainText("Alex McNeil gave them in this browser before you signed in.");
      await page.waitForTimeout(1_500);
      expect(await theirs(page), to).toMatchObject({ name: "", username: null, aim: "" });
    }
    expect(wrote).toEqual([]);
    await fits(page, "whose answers");
    await axe(page, "whose answers");
    await go(page).click();
    await expect.poll(async () => (await theirs(page)).username, { timeout: 60_000 }).toBe(link);
    await expect(page.getByRole("heading", { name: /^Your exhbt has a start/ })).toBeVisible({ timeout: 60_000 });

    // Not theirs: they go, and the start is empty.
    await put(page, answersWith(uniqueLink("al")), { owner: null });
    await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("start-not"))}&next=${encodeURIComponent("/build")}`);
    await expect(heading(page, "Are these your answers?")).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: "Start again" }).click();
    await page.getByRole("button", { name: "Clear them" }).click();
    await expect(heading(page, "What’s your name?")).toBeVisible({ timeout: 60_000 });
    expect(JSON.stringify(await kept(page))).not.toContain("McNeil");
  });

  test("logged out in another tab, this one lets go of what it was showing", async ({ page, context }) => {
    await page.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("start-out"))}&next=/account`, { maxRedirects: 0 });
    await open(page);
    await page.locator("#start-name").fill("Alex McNeil");
    await expect.poll(async () => (await kept(page))?.state.name).toBe("Alex McNeil");
    const other = await context.newPage();
    await other.goto("/account");
    await other.getByRole("button", { name: /log out/i }).first().click();
    await expect(page.locator("#start-name")).toHaveValue("", { timeout: 60_000 });
    await page.locator("#start-name").fill("Bea Jones");
    await expect.poll(async () => (await kept(page))?.state.name).toBe("Bea Jones");
    expect((await kept(page))?.owner, "nobody is signed in, so it is nobody's yet").toBeNull();
  });

  test("someone else signing in on this browser doesn't get these answers", async ({ page }) => {
    const state = answersWith(uniqueLink("al"));
    await put(page, state, { owner: "somebody-else" });
    await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("start-else"))}&next=${encodeURIComponent("/build?step=make")}`);
    await expect(heading(page, "You’re signed in")).toBeVisible({ timeout: 60_000 });
    expect(JSON.stringify(await kept(page))).not.toContain("McNeil");
  });
});

test.describe("no network", () => {
  test.use({ viewport: PHONE });

  test("offline at the account: it says so, and sends the email by itself once they are back", async ({ page, context }) => {
    await openOn(page, answersWith(uniqueLink("al")));
    await email(page).fill(uniqueEmail("start-off"));
    await context.setOffline(true);
    await go(page).click();
    await expect(problem(page)).toHaveText("You’re offline. We’ll carry on when you’re back.");
    await expect(go(page)).not.toHaveAttribute("aria-busy", "true");
    await context.setOffline(false);
    await expect(heading(page, "Open the link we emailed you")).toBeVisible({ timeout: 30_000 });
  });

  test("an email that couldn't be sent says so, and the address stays to press again", async ({ page }) => {
    await openOn(page, answersWith(uniqueLink("al")));
    let down = true;
    await page.route(/\/build/, (route) => (down && route.request().method() === "POST" ? route.abort() : route.fallback()));
    const to = uniqueEmail("start-down");
    await email(page).fill(to);
    await go(page).click();
    await expect(problem(page)).toHaveText("We couldn’t send the email just now. Your answers are safe in this browser. Try again in a minute.");
    await expect(email(page)).toHaveValue(to);
    await axe(page, "the email didn't go");
    down = false;
    await go(page).click();
    await expect(heading(page, "Open the link we emailed you")).toBeVisible({ timeout: 30_000 });
  });
});

test.describe("other ways of using it", () => {
  test("the keyboard alone", async ({ page }) => {
    await page.setViewportSize(LAPTOP);
    await openOn(page, answersWith(uniqueLink("al")));
    await expect(heading(page, /^Reserve /)).toBeVisible();
    await email(page).focus();
    await page.keyboard.type(uniqueEmail("start-keys"));
    await page.keyboard.press("Enter");
    await expect(heading(page, "Open the link we emailed you")).toBeFocused({ timeout: 30_000 });
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Send it again" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("[aria-live=polite]").filter({ hasText: "Sent again." })).toHaveCount(1);
  });

  for (const [w, h, keys] of [[390, 844, 460], [360, 640, 340]] as const) {
    test(`at ${w} by ${h}, all of it fits, and with the keyboard up the email and the button are above the keys`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await withGoogle(page, (route) => route.continue());
      await openOn(page, answersWith("maximiliana-featherstonehaugh"));
      await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
      await fits(page, `${w} by ${h}`);
      await expect(go(page)).toBeInViewport({ ratio: 1 });
      await email(page).focus();
      await page.setViewportSize({ width: w, height: keys });
      await expect(page.locator(".start[data-typing]")).toBeAttached();
      await expect(email(page)).toBeInViewport({ ratio: 1 });
      await expect(go(page)).toBeInViewport({ ratio: 1 });
      await go(page).click();
      await expect(problem(page)).toBeInViewport({ ratio: 1 });
      await expect(email(page)).toBeInViewport({ ratio: 1 });
    });
  }

  test("a phone on its side has the whole account in view", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await openOn(page, answersWith(uniqueLink("al")));
    await fits(page, "on its side");
    await expect(email(page)).toBeInViewport({ ratio: 1 });
    await expect(go(page)).toBeInViewport({ ratio: 1 });
  });
});
