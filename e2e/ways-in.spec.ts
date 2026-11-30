import { expect, test, type Locator, type Page } from "@playwright/test";
import { checkEmailHref, emailLinkHref, signUpHref } from "../lib/auth-links";
import { LIMITS } from "../lib/exhbt/blocks";
import { landingAfterSignIn } from "../lib/landing";
import { DEFAULT_PORTFOLIO } from "../lib/portfolio-kind";
import { waitEditor } from "./editor";
import { buildRoadmap, uniqueEmail, waitForResult, waitForStepBuilder } from "./helpers";
import { READY } from "./page-editor";

/*
 * The ways into an account a new person meets (the review of 30 Nov: REVIEW.md findings 5, 7 and 22, plans b3 and b5;
 * REVIEW-challenge.md amendments 7 and 11.2). Each ends on a page that has the person's address filled in where it
 * was given, and comes back to where they started:
 *  - "Build your exhbt", signed out, opens Create an account (app/(app)/exhbts/new/page.tsx);
 *  - after the roadmap's gate, an idea's button opens "Email me a link" with the gate's address (BuildThis), and the
 *    account its link logs in to has the name given at the gate, whose one way past is "Show my projects" (ProjectsGate);
 *  - "Check your email" links back to the form, with the address and the way back kept;
 *  - Create an account's "already exists" offers "Email me a link" for the address, with the way back kept.
 * On the development server a new account is signed in at once. On the live site, an address given at the gate already
 * has an account with only the roadmap email's sign-in link, which Create an account refuses (ProjectsGate says why):
 * so an idea's button asks for a link, not a password, and the last case is the way on for anyone who types one anyway.
 * It runs on the desktop project and, by touch, on the touch project (playwright.config.ts), where every press is a tap.
 */

const PASSWORD = "ways-in-password-1";

/** A tap on a touch screen, a click with a mouse. */
const press = (l: Locator, touch: boolean) => (touch ? l.tap() : l.click());

/** The page has hydrated: the gate has no marker of its own, so this waits for the header's (one React root holds both). */
const hydrated = (page: Page) => expect(page.getByRole("banner").locator("[data-menu][data-menu-ready=true]")).toBeAttached();

/** An address's path and the `next` and `email` it carries, read back, so the test does not depend on how they were encoded. */
function parts(href: string | null) {
  const url = new URL(href ?? "", "http://localhost");
  return { path: url.pathname, next: url.searchParams.get("next"), email: url.searchParams.get("email") };
}

/**
 * Whether a button's words are cut off. An Astryx button keeps to one line, and its label, which clips, ends what does
 * not fit with "…". Only the parts that clip are measured (`measured` says there was one): under a finger Astryx also
 * draws an invisible touch band past the button's edges, which overflows without hiding any words.
 */
const wordsOf = (l: Locator) =>
  l.evaluate((el) => {
    const clipping = [el, ...Array.from(el.querySelectorAll("*"))].filter(
      (n): n is HTMLElement => n instanceof HTMLElement && n.getClientRects().length > 0 && getComputedStyle(n).overflowX !== "visible",
    );
    return { measured: clipping.length > 0, cutOff: clipping.some((n) => n.scrollWidth > n.clientWidth + 1) };
  });

/** On Create an account: the address and the way back it was opened with, and Log in a press away with the same way back. */
async function atSignUp(page: Page, next: string, email: string | null) {
  await page.waitForURL(/\/login\/new\?/);
  expect(parts(page.url())).toEqual({ path: "/login/new", next, email });
  await expect(page.getByRole("heading", { level: 1, name: "Create an account" })).toBeVisible();
  await expect(page.locator("form[data-ready=true]")).toBeAttached();
  await expect(page.getByLabel("Email address")).toHaveValue(email ?? "");
  // The header has a Log in too, to a bare /login; the page's own keeps the way back.
  expect(parts(await page.locator("#main").getByRole("link", { name: "Log in", exact: true }).getAttribute("href"))).toEqual({ path: "/login", next, email: null });
}

/** On "Email me a link": the address and the way back it was opened with, and Log in a press away with the same way back. */
async function atEmailLink(page: Page, next: string, email: string | null) {
  await page.waitForURL(/\/login\/link\?/);
  expect(parts(page.url())).toEqual({ path: "/login/link", next, email });
  await expect(page.getByRole("heading", { level: 1, name: "Email me a link" })).toBeVisible();
  await expect(page.getByLabel("Email address")).toHaveValue(email ?? "");
  expect(parts(await page.locator("#main").getByRole("link", { name: "Back to log in" }).getAttribute("href"))).toEqual({ path: "/login", next, email: null });
}

/** The password twice, then Create account. */
async function createAccount(page: Page, touch: boolean, email?: string) {
  if (email) await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await press(page.getByRole("button", { name: "Create account" }), touch);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

test.describe("the addresses, built directly", () => {
  test("next and the email travel encoded, and only where asked for", () => {
    const next = "/roadmap/00000000-0000-4000-8000-000000000000?view=projects";
    const email = "sam.okoro+1@example.com";
    expect(signUpHref(next, email)).toBe("/login/new?next=%2Froadmap%2F00000000-0000-4000-8000-000000000000%3Fview%3Dprojects&email=sam.okoro%2B1%40example.com");
    expect(parts(signUpHref(next))).toEqual({ path: "/login/new", next, email: null });
    expect(parts(emailLinkHref(next, email))).toEqual({ path: "/login/link", next, email });
    expect(parts(emailLinkHref(next, null))).toEqual({ path: "/login/link", next, email: null });
    // "Check your email" carries the way back for its own links, after Create account as after "Email me a link".
    const check = new URL(checkEmailHref(email, "confirm", next), "http://localhost");
    expect([check.pathname, check.searchParams.get("email"), check.searchParams.get("kind"), check.searchParams.get("next"), check.searchParams.get("dev")]).toEqual(["/check-email", email, "confirm", next, null]);
    expect(new URL(checkEmailHref(email, "link", "/account", "/auth/dev?x=1"), "http://localhost").searchParams.get("dev")).toBe("/auth/dev?x=1");
  });
});

test.describe("Build your exhbt", () => {
  test("signed out it opens Create an account, Log in is a press away, and the new account lands on Add an exhbt", async ({ page, hasTouch }) => {
    await page.goto("/");
    await press(page.getByRole("button", { name: "Build your exhbt" }), hasTouch);
    await atSignUp(page, "/exhbts/new", null);
    await createAccount(page, hasTouch, uniqueEmail("hero"));
    await expect(page).toHaveURL(/\/exhbts\/new$/);
    await expect(page.getByRole("heading", { level: 1, name: "Add an exhbt to your portfolio" })).toBeVisible();
  });
});

test.describe("from a roadmap", () => {
  // Each builds a roadmap and opens four or five pages, which the development server compiles the first time.
  test.describe.configure({ timeout: 180_000 });

  test("after the gate, an idea's button opens Email me a link with the gate's email; its link logs in to the account with the gate's name, back on the ideas, and the idea opens in the editor", async ({ page, hasTouch }) => {
    const email = uniqueEmail("idea");
    await buildRoadmap(page);
    await waitForResult(page);
    const path = new URL(page.url()).pathname;
    await page.goto(`${path}?view=projects`);
    await expect(page.getByRole("heading", { level: 1, name: "Your project ideas" })).toBeVisible();
    await hydrated(page);
    // "Show my projects" is the gate's one way past: nothing on it skips the form.
    await expect(page.locator("#main").getByRole("button", { name: "Create an account" })).toHaveCount(0);
    await expect(page.locator("#main").getByRole("link", { name: "Create an account" })).toHaveCount(0);
    await page.getByLabel("Name").fill("Priya Shah");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await press(page.getByRole("button", { name: "Show my projects" }), hasTouch);
    await expect(page.getByRole("heading", { level: 1, name: "Projects that would prove them" })).toBeVisible();

    // Its name is the whole sentence and the idea. A phone shows the sentence's start, and no words are cut off, here or
    // on a phone 360px wide, the narrowest in common use. (innerText, not normalised: one space between the words.)
    const idea = page.getByRole("link", { name: /^Email me a link to add it as an exhbt: / }).first();
    await expect(idea).toBeVisible();
    const shown = () => idea.evaluate((el) => (el as HTMLElement).innerText.trim());
    const size = page.viewportSize()!;
    expect(await shown()).toBe(size.width < 640 ? "Email me a link to add it" : "Email me a link to add it as an exhbt");
    expect(await wordsOf(idea)).toEqual({ measured: true, cutOff: false });
    await page.setViewportSize({ width: 360, height: 780 });
    await expect.poll(shown).toBe("Email me a link to add it");
    expect(await wordsOf(idea)).toEqual({ measured: true, cutOff: false });
    await page.setViewportSize(size);
    await expect(page.getByText(/Sign in to add/)).toHaveCount(0);
    await expect(page.getByText(/Create an account to add/)).toHaveCount(0);

    // "Email me a link", with the gate's address filled in and the ideas as the way back; sent as it is.
    await press(idea, hasTouch);
    await atEmailLink(page, `${path}?view=projects`, email);
    await press(page.getByRole("button", { name: "Email me a link" }), hasTouch);
    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
    await expect(page.getByText(new RegExp(`^We sent a link to ${escape(email)}\\. Open it to log in\\.`))).toBeVisible();
    // The development server's stand-in for the email's link.
    await press(page.getByRole("link", { name: "Open the sign-in link" }), hasTouch);

    // Back on the ideas, logged in: each idea can now be added.
    await expect(page).toHaveURL(new RegExp(`${path}\\?view=projects$`));
    await expect(page.getByRole("heading", { level: 1, name: "Projects that would prove them" })).toBeVisible();
    await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toHaveCount(0);
    const first = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: /^Add as an exhbt/ }) }).first();
    await expect(first).toBeVisible();
    const title = (await first.getByRole("heading", { level: 2 }).innerText()).trim();

    // Logged in, What next's "Add an exhbt" opens Add an exhbt itself: there is no link to ask for.
    await page.goto(`${path}?view=next`);
    await expect(page.locator("#main").getByRole("link", { name: "Add an exhbt", exact: true })).toHaveAttribute("href", "/exhbts/new");

    // "Add as an exhbt" opens the editor on the idea, under the name typed at the gate.
    await page.goto(`${path}?view=projects`);
    await press(page.getByRole("listitem").filter({ hasText: title }).getByRole("button", { name: /^Add as an exhbt/ }), hasTouch);
    await page.waitForURL(/\/exhbts\/[0-9a-f-]{36}\/edit$/);
    await waitEditor(page);
    await expect(page.locator("#title")).toHaveValue(title.slice(0, LIMITS.titleChars));
    await expect(page.locator(`${READY} article .xp-card .xp-name`).first()).toHaveText("Priya Shah");

    // The account took the name typed at the gate (decision 0004), so nothing falls back to the email's first half.
    await page.goto("/portfolio?step=you");
    await waitForStepBuilder(page);
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Priya Shah");

    // And the gate's "we'll email you a copy" happened: the roadmap email is in the development outbox.
    await page.goto("/dev/emails");
    await expect(page.getByRole("link", { name: new RegExp(`^Your roadmap to .*to ${escape(email)}`) })).toBeVisible();
  });

  test("a roadmap made logged in: its email's Add an exhbt opens Add an exhbt itself, with no link to ask for", async ({ page, hasTouch }) => {
    // Only a roadmap with no account yet (its address given at the gate, logged out) sends the reader to ask for a link.
    const email = uniqueEmail("ownmail");
    await page.goto(`/auth/dev?email=${encodeURIComponent(email)}&next=/roadmap`);
    await buildRoadmap(page);
    await waitForResult(page);
    await page.goto("/dev/emails");
    await press(page.getByRole("link", { name: new RegExp(`^Your roadmap to .*to ${escape(email)}`) }), hasTouch);
    const href = new URL((await page.frameLocator("iframe").getByRole("link", { name: "Add an exhbt" }).getAttribute("href"))!);
    expect(href.pathname + href.search).toBe("/exhbts/new");
  });
});

test.describe("Check your email", () => {
  const next = "/roadmap/00000000-0000-4000-8000-000000000000?view=projects";

  test("after Create account: create it again with the address filled in, or use a different one; next is kept both ways", async ({ page, hasTouch }) => {
    const email = uniqueEmail("check");
    // The live site's page (on a development server a new account is signed in at once), at the address the sign-up
    // action sends it to.
    await page.goto(checkEmailHref(email, "confirm", next));
    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
    await expect(page.getByText(/^Didn.t get it\? Check spam, or create your account again with the same password and we.ll send a new link\.$/)).toBeVisible();
    const again = page.getByRole("link", { name: "create your account again", exact: true });
    expect(parts(await again.getAttribute("href"))).toEqual({ path: "/login/new", next, email });
    expect(parts(await page.getByRole("link", { name: "Use a different address" }).getAttribute("href"))).toEqual({ path: "/login/new", next, email: null });

    await press(again, hasTouch);
    await atSignUp(page, next, email);
  });

  test("a way back that leaves the site is not kept: the links fall back to where a new account lands", async ({ page }) => {
    await page.goto(`/check-email?${new URLSearchParams({ email: "x@example.com", kind: "confirm", next: "//evil.example/x" })}`);
    const landing = landingAfterSignIn("sign-up", DEFAULT_PORTFOLIO, true);
    expect(parts(await page.getByRole("link", { name: "Use a different address" }).getAttribute("href"))).toEqual({ path: "/login/new", next: landing, email: null });
    expect(parts(await page.getByRole("link", { name: "create your account again", exact: true }).getAttribute("href"))).toEqual({ path: "/login/new", next: landing, email: "x@example.com" });
  });

  test("after Email me a link: ask for a new link with the address filled in, or use a different one; next is kept both ways", async ({ page, hasTouch }) => {
    const email = uniqueEmail("checklink");
    await page.goto("/login/link?next=/account");
    await page.getByLabel("Email address").fill(email);
    await press(page.getByRole("button", { name: "Email me a link" }), hasTouch);
    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
    await expect(page.getByText(/We sent a link to .+\. Open it to log in\./)).toBeVisible();
    expect(new URL(page.url()).searchParams.get("next")).toBe("/account");
    const again = page.getByRole("link", { name: "ask for a new link", exact: true });
    expect(parts(await again.getAttribute("href"))).toEqual({ path: "/login/link", next: "/account", email });
    expect(parts(await page.getByRole("link", { name: "Use a different address" }).getAttribute("href"))).toEqual({ path: "/login/link", next: "/account", email: null });

    await press(again, hasTouch);
    await page.waitForURL(/\/login\/link\?/);
    await expect(page.getByRole("heading", { level: 1, name: "Email me a link" })).toBeVisible();
    await expect(page.getByLabel("Email address")).toHaveValue(email);
  });
});

test.describe("Create an account, for an address that is already an account", () => {
  test("the answer offers Email me a link, with the address and the way back kept", async ({ page, hasTouch }) => {
    // On the live site this is also an address given at a roadmap's gate: the roadmap email's link made it an account.
    const email = uniqueEmail("exists");
    await page.goto(signUpHref("/account"));
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await createAccount(page, hasTouch, email);
    // On the account page itself before signing out: until it is there, the sign-up's own redirect is still to come
    // and aborts the next page.goto. Matched exactly: the sign-up page's address carries "/account" in its next, and
    // its heading, "Create an account", holds "Account".
    await page.waitForURL((url) => url.pathname === "/account");
    await expect(page.getByRole("heading", { level: 1, name: "Account", exact: true })).toBeVisible();
    await page.waitForLoadState("load");
    await page.context().clearCookies();

    await page.goto(signUpHref("/exhbts/new", email));
    await atSignUp(page, "/exhbts/new", email);
    await createAccount(page, hasTouch);
    await expect(page.getByText("An account with that email already exists. Log in, or set a password if you have only used a link we emailed you.")).toBeVisible();
    const link = page.locator("#main").getByRole("link", { name: "Email me a link", exact: true });
    expect(parts(await link.getAttribute("href"))).toEqual({ path: "/login/link", next: "/exhbts/new", email });
    await press(link, hasTouch);
    await page.waitForURL(/\/login\/link\?/);
    await expect(page.getByRole("heading", { level: 1, name: "Email me a link" })).toBeVisible();
    await expect(page.getByLabel("Email address")).toHaveValue(email);
  });
});
