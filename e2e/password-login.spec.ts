import { expect, test, type Page } from "@playwright/test";
import { signInEmail } from "../lib/email/templates/sign-in";
import { ENTITLEMENTS, PLAN_NAMES } from "../lib/entitlements";
import { portfolioHost } from "../lib/hosts";
import { landingAfterSignIn } from "../lib/landing";
import { DEFAULT_PORTFOLIO } from "../lib/portfolio-kind";
import { buildRoadmap, waitForResult } from "./helpers";

const uniqueEmail = (tag: string) => `${tag}+${Date.now()}${Math.floor(Math.random() * 1e4)}@example.com`;
const uniqueName = (tag: string) => `${tag}${Date.now().toString(36)}${Math.floor(Math.random() * 1e3)}`.slice(0, 24);

async function createAccount(page: Page, email: string, password: string, next = "/account") {
  await page.goto(`/login/new?next=${encodeURIComponent(next)}`);
  await expect(page.locator("form[data-ready=true]")).toBeAttached();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
  await page.waitForLoadState("load");
}

test("the sign-up page starts with an email given in the address (from the roadmap gate)", async ({ page }) => {
  await page.goto("/login/new?email=gate.person%40example.com");
  await expect(page.locator("form[data-ready=true]")).toBeAttached();
  await expect(page.getByLabel("Email address")).toHaveValue("gate.person@example.com");
});

test("rejects a short or mismatched password, then signs in with the email", async ({ page }) => {
  const email = uniqueEmail("pw");
  const password = "correct-horse";
  await page.goto("/login/new?next=/account");
  await expect(page.locator("form[data-ready=true]")).toBeAttached();
  await expect(page.getByRole("button", { name: "Email me a link" })).toHaveCount(0);

  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.getByLabel("Confirm password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();

  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill("different-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Those passwords don't match.")).toBeVisible();

  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await page.waitForLoadState("load");

  await page.context().clearCookies();
  await page.goto("/login?next=/account");
  await expect(page.getByRole("heading", { level: 1, name: "Log in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
  await page.getByLabel("Email or username").fill(email);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Those details don't match.")).toBeVisible();

  await page.getByLabel("Email or username").fill("nosuchname");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Those details don't match.")).toBeVisible();

  await page.getByLabel("Email or username").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
});

test("a claimed username signs in, including the previous name while it redirects", async ({ page }) => {
  const email = uniqueEmail("un");
  const password = "username-password";
  const first = uniqueName("a");
  const second = uniqueName("b");
  await createAccount(page, email, password);

  // A username is a paid feature (decision 0016), and it's claimed in the builder's Publish step.
  await page.goto(`/dev/plan?plan=premium&next=${encodeURIComponent("/portfolio?step=publish")}`);
  await page.getByRole("textbox", { name: "Username" }).fill(first);
  await expect(page.locator("#username-status")).toHaveText("Available.");
  await page.getByRole("button", { name: "Claim username" }).click();
  await expect(page.getByRole("link", { name: portfolioHost(first) })).toBeVisible();

  await page.getByRole("textbox", { name: "Username" }).fill(second);
  await expect(page.locator("#username-status")).toHaveText("Available.");
  await page.getByRole("button", { name: "Change username" }).click();
  await expect(page.getByRole("link", { name: portfolioHost(second) })).toBeVisible();

  await page.context().clearCookies();
  await page.goto("/login?next=/account");
  await page.getByLabel("Email or username").fill(first);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();

  await page.context().clearCookies();
  await page.goto("/login?next=/account");
  await page.getByLabel("Email or username").fill(second.toUpperCase());
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
});

test("sets a new password from the one-time link, and the old one stops working", async ({ page }) => {
  const email = uniqueEmail("rs");
  const first = "first-password";
  const second = "second-password";
  await createAccount(page, email, first);
  await page.context().clearCookies();

  await page.goto("/login/reset");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText(/If an account uses that address/)).toBeVisible();
  await page.getByRole("link", { name: "Open the link" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Choose a password" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  // The form must be hydrated before the first submit. A submit before that is a plain POST that
  // re-renders the page with empty fields, so the second submit below would send an empty password.
  await expect(page.locator("form[data-ready=true]")).toBeAttached();

  await page.getByLabel("New password").fill(second);
  await page.getByLabel("Confirm password").fill("not-the-same");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText("Those passwords don't match.")).toBeVisible();

  await page.getByLabel("Confirm password").fill(second);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
  await page.waitForLoadState("load");

  await page.context().clearCookies();
  await page.goto("/login?next=/account");
  await page.getByLabel("Email or username").fill(email);
  await page.getByLabel("Password").fill(first);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Those details don't match.")).toBeVisible();

  await page.getByLabel("Password").fill(second);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
});

test("the email link still logs in, as a fallback beside the password", async ({ page }) => {
  const email = uniqueEmail("ml");
  await page.goto("/login?next=/account");
  await page.getByRole("link", { name: "Email me a link" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Email me a link" })).toBeVisible();

  await page.getByLabel("Email address").fill("not-an-email");
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();

  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
  await expect(page.getByText(/We sent a link to .+\. Open it to log in\./)).toBeVisible();
  await page.getByRole("link", { name: "Open the sign-in link" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  // The account page says Logged in, as the forms say Log in.
  await expect(page.getByText(`Logged in as ${email}. Plan: ${PLAN_NAMES.free}.`)).toBeVisible();
  await expect(page.getByText(/Signed in as/)).toHaveCount(0);
});

test("the email that Email me a link sends says Log in, never Sign in", () => {
  // The development server shows its link on Check your email instead of sending this (lib/auth.ts sendMagicLink), so
  // the outbox never holds it: the words are read from the email itself, as the live site sends it.
  const mail = signInEmail({ signInUrl: "https://app.exhbt.co.uk/auth/confirm?token_hash=x", privacyUrl: "https://www.exhbt.co.uk/legal/privacy" });
  expect(mail.subject).toBe("Your link to log in to Exhbt");
  expect(mail.html).toContain(">Log in to Exhbt</td>");
  expect(mail.html).toContain(">Log in</a>");
  expect(mail.text.split("\n")[0]).toBe("Log in to Exhbt");
  for (const words of [mail.subject, mail.html, mail.text]) expect(words).not.toMatch(/sign[ -]?in/i);
});

/** An address's path and the `next` and `email` it carries, read back. */
function parts(href: string | null) {
  const url = new URL(href ?? "", "http://localhost");
  return { path: url.pathname, next: url.searchParams.get("next"), email: url.searchParams.get("email") };
}

/** Where a redirect goes, read from the response itself (no redirect followed). */
async function redirectOf(page: Page, path: string) {
  const res = await page.request.get(path, { maxRedirects: 0 });
  const to = new URL(res.headers()["location"] ?? "", "http://localhost");
  return { status: res.status(), to: to.pathname + to.search };
}

test("a link that no longer works says so on Log in, in words true without a password, and offers a new link with next kept", async ({ page }) => {
  // Where /auth/confirm sends a link from one of our emails that doesn't verify, with no session in the browser.
  await page.goto(`/login?${new URLSearchParams({ error: "link", next: "/exhbts/new" })}`);
  const notice = page.getByRole("alert").filter({ hasText: "That link has been used" });
  // A newer email may hold a link that works (an account has one at a time), so the notice points there before it
  // offers a new one, which would stop that one too.
  await expect(notice).toHaveText(
    /^That link has been used, replaced by a newer one, or run out\. If we’ve emailed you since, use the link in the newest email; if not, we can email you a new one\./,
  );
  await expect(notice).not.toContainText("We can email you a new one.");
  await expect(page.getByText(/That didn.t log you in|with your password/)).toHaveCount(0);
  // The page's own line names both ways in, a password and a link, so it is true for someone with no password too.
  await expect(page.getByText("Use your email and password, or we can email you a link. New here? Create an account first.", { exact: true })).toBeVisible();
  const again = notice.getByRole("link", { name: "Email me a link" });
  expect(parts(await again.getAttribute("href"))).toEqual({ path: "/login/link", next: "/exhbts/new", email: null });
  await again.click();
  await page.waitForURL(/\/login\/link\?/);
  await expect(page.getByRole("heading", { level: 1, name: "Email me a link" })).toBeVisible();
  expect(new URL(page.url()).searchParams.get("next")).toBe("/exhbts/new");
});

test("a Google log-in that didn't finish has its own notice, with next kept, and offers a link", async ({ page }) => {
  // /auth/callback is where Google comes back to; with no code it is a failed one.
  expect(await redirectOf(page, "/auth/callback?next=%2Fexhbts")).toEqual({ status: 307, to: `/login?${new URLSearchParams({ error: "google", next: "/exhbts" })}` });
  await page.goto("/auth/callback?next=%2Fexhbts");
  await page.waitForURL(/\/login\?/);
  const notice = page.getByRole("alert").filter({ hasText: "Google" });
  await expect(notice).toHaveText(/^Google didn.t log you in\. Try again, or we can email you a link\./);
  // Not the words for an email's link, which this was not.
  await expect(page.getByText(/That link has been used/)).toHaveCount(0);
  expect(parts(await notice.getByRole("link", { name: "Email me a link" }).getAttribute("href"))).toEqual({ path: "/login/link", next: "/exhbts", email: null });
  // Any other error value says nothing.
  await page.goto("/login?error=constructor");
  await expect(page.getByRole("heading", { level: 1, name: "Log in" })).toBeVisible();
  await expect(page.locator("#main").getByRole("alert")).toHaveCount(0);
});

test("a link from our emails that doesn't verify: logged in, it goes on to next; logged out, Log in says so, with next kept", async ({ page }) => {
  // Used, replaced by a newer one, or run out: on this server no /auth/confirm token verifies (it has no Supabase),
  // which is what such a link does on the live site.
  const stale = `/auth/confirm?${new URLSearchParams({ token_hash: "used-or-replaced", type: "magiclink", next: "/exhbts/new", via: "roadmap_email" })}`;
  expect(await redirectOf(page, stale)).toEqual({ status: 307, to: `/login?${new URLSearchParams({ error: "link", next: "/exhbts/new" })}` });
  await page.goto(stale);
  await page.waitForURL(/\/login\?/);
  await expect(page.getByRole("alert").filter({ hasText: "That link has been used, replaced by a newer one, or run out." })).toBeVisible();
  expect(parts(await page.getByRole("alert").getByRole("link", { name: "Email me a link" }).getAttribute("href"))).toEqual({ path: "/login/link", next: "/exhbts/new", email: null });

  // Logged in in this browser already (the roadmap email's other button, pressed first): it goes on, as the link would have.
  await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("stale"))}&next=/account`);
  await expect(page.getByRole("heading", { level: 1, name: "Account", exact: true })).toBeVisible();
  expect(await redirectOf(page, stale)).toEqual({ status: 307, to: "/exhbts/new" });
  await page.goto(stale);
  await page.waitForURL((url) => url.pathname === "/exhbts/new");
  await expect(page.getByRole("heading", { level: 1, name: "Add an exhbt to your portfolio" })).toBeVisible();
});

test("logged in, Log in, Create an account and Email me a link show no form: each goes straight on to next, or its own landing", async ({ page }) => {
  await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("in"))}&next=/account`);
  await expect(page.getByRole("heading", { level: 1, name: "Account", exact: true })).toBeVisible();
  const logIn = landingAfterSignIn("log-in", DEFAULT_PORTFOLIO, true);
  const signUp = landingAfterSignIn("sign-up", DEFAULT_PORTFOLIO, true);
  for (const [path, landing] of [["/login", logIn], ["/login/new", signUp], ["/login/link", logIn]] as const) {
    expect(await redirectOf(page, `${path}?next=%2Fexhbts%2Fnew`), path).toEqual({ status: 307, to: "/exhbts/new" });
    expect(await redirectOf(page, path), path).toEqual({ status: 307, to: landing });
    // A next that leaves the site is never followed: the page's own landing instead.
    expect(await redirectOf(page, `${path}?next=${encodeURIComponent("//evil.example/x")}`), path).toEqual({ status: 307, to: landing });
  }
  // In the browser: pricing's "Start free", or the header's "Log in" on the marketing host, which can't see the app's
  // session, lead here; the person goes on, and no password field is ever drawn.
  for (const path of ["/login?next=%2Faccount", "/login/new?next=%2Faccount&email=x%40example.com", "/login/link?next=%2Faccount", "/login?error=link&next=%2Faccount"]) {
    await page.goto(path);
    await page.waitForURL((url) => url.pathname === "/account");
    await expect(page.getByRole("heading", { level: 1, name: "Account", exact: true })).toBeVisible();
    await expect(page.getByLabel(/password/i)).toHaveCount(0);
  }
});

test("Log out on Account logs this browser out, and Log in shows its form again", async ({ page }) => {
  // Log in never shows its form to someone logged in, so changing account starts with Log out.
  const email = uniqueEmail("out");
  await createAccount(page, email, "log-out-password");
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  await page.waitForURL((url) => url.pathname === "/login");
  await expect(page.getByRole("heading", { level: 1, name: "Log in" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login\?next=(%2F|\/)account$/);
  // And back in with the password.
  await page.getByLabel("Email or username").fill(email);
  await page.getByLabel("Password").fill("log-out-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Account", exact: true })).toBeVisible();
});

test("Log out takes the account's roadmaps off this browser: one it owns goes to Log in, one nobody owns stays, and the owner opens theirs again", async ({ page }) => {
  // Two roadmaps built here: each adds a slow AI round trip on this server.
  test.setTimeout(240_000);
  // Made logged out, with no address given: nobody owns it, so this browser's cookie is the only way in, before and after.
  await buildRoadmap(page);
  await waitForResult(page);
  const nobodys = new URL(page.url()).pathname;

  const email = uniqueEmail("outmap");
  await page.goto(`/auth/dev?email=${encodeURIComponent(email)}&next=/account`);
  await expect(page.getByRole("heading", { level: 1, name: "Account", exact: true })).toBeVisible();
  await buildRoadmap(page);
  await waitForResult(page);
  const theirs = new URL(page.url()).pathname;
  expect(theirs).not.toBe(nobodys);

  await page.goto("/account");
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  await page.waitForURL((url) => url.pathname === "/login");
  // A shared computer: the next person can't open the owner's roadmap, with its address and its buttons that email them.
  expect(await redirectOf(page, theirs)).toEqual({ status: 307, to: `/login?next=${theirs}` });
  await page.goto(`${theirs}?view=next`);
  await page.waitForURL((url) => url.pathname === "/login");
  await expect(page.getByRole("heading", { level: 1, name: "Log in" })).toBeVisible();
  await expect(page.getByText(email)).toHaveCount(0);
  // The roadmap nobody owns is this browser's, as it was before anyone logged in.
  expect((await page.request.get(nobodys, { maxRedirects: 0 })).status()).toBe(200);

  // Its owner, logged in again, opens theirs as before.
  await page.goto(`/auth/dev?email=${encodeURIComponent(email)}&next=${encodeURIComponent(theirs)}`);
  await page.waitForURL((url) => url.pathname === theirs);
  await expect(page.getByRole("heading", { level: 1, name: /Your roadmap to/ })).toBeVisible();
});

test("logged out, the API's answers say Log in, never Sign in", async ({ request }) => {
  const id = "00000000-0000-4000-8000-000000000000";
  const answers: [path: string, method: "post" | "delete", words: string][] = [
    ["/api/exhbts/draft", "post", "Log in to add an exhbt."],
    [`/api/exhbts/${id}/figure`, "post", "Log in first."],
    ["/api/exhbts/figure-pick", "post", "Log in first."],
    ["/api/files/transcribe", "post", "Log in to read files."],
    ["/api/files/upload-url", "post", "Log in to upload files."],
    [`/api/files/${id}`, "delete", "Log in first."],
    [`/api/files/${id}/complete`, "post", "Log in first."],
  ];
  for (const [path, method, words] of answers) {
    const res = method === "post" ? await request.post(path, { data: {} }) : await request.delete(path);
    expect(res.status(), path).toBe(401);
    expect(await res.json(), path).toEqual({ error: words });
  }
});

test("Choose a password, opened logged out with no link, says logged in, never signed in", async ({ page }) => {
  await page.goto("/login/password");
  await expect(page.getByRole("heading", { level: 1, name: "Choose a password" })).toBeVisible();
  await expect(page.getByText("Open the link from your email, then choose a password. If you're already logged in, this page is where you change it.", { exact: true })).toBeVisible();
  await expect(page.getByText(/signed in/i)).toHaveCount(0);
});

test("a reset says the same thing whether or not the address has an account", async ({ page }) => {
  const email = `missing+${Date.now()}@example.com`;
  await page.goto("/login/reset");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText(/If an account uses that address/)).toBeVisible();
  await expect(page.getByText(email)).toHaveCount(0);
});

/*
 * Signing up, or asking for the email link, on the way back to a roadmap whose project-ideas gate has no address yet
 * (lib/roadmap-keep.ts). The roadmap was made signed out, so only this browser's cookie opens it. With Supabase the
 * address is confirmed by a link that works on any device; here an account is signed in straight away, and the email
 * link opens wherever it is pasted. Either way the roadmap must go with the account, not stay behind.
 * The gate's "Create an account" link has gone (components/roadmap/ProjectsGate.tsx says why). Before the gate is sent,
 * What next's "Log in" still leads to a sign-up, or to the email link: the first case goes that way, as a person does;
 * the others open the sign-up or the link form with the ideas as the way back.
 */
test.describe("signing up from the roadmap gate", () => {
  // Each builds a roadmap or two and signs in from more than one browser.
  test.describe.configure({ timeout: 180_000 });
  const PASSWORD = "gate-password-1";

  /**
   * The page has hydrated, so a typed value is kept: the gate's fields are controlled, and the gate has no marker of its
   * own, so this waits for the header's (one React root holds both).
   */
  const hydrated = (page: Page) => expect(page.getByRole("banner").locator("[data-menu][data-menu-ready=true]")).toBeAttached();

  /** Builds a roadmap signed out and opens its gate. Gives back the roadmap's path and the job it is for. */
  async function atGate(page: Page, tag: string) {
    const role = `Junior data analyst ${tag}${Date.now().toString(36)}`;
    await buildRoadmap(page, { role });
    await waitForResult(page);
    const path = new URL(page.url()).pathname;
    await page.goto(`${path}?view=projects`);
    await expect(page.getByRole("heading", { level: 1, name: "Your project ideas" })).toBeVisible();
    await hydrated(page);
    return { path, role };
  }

  /**
   * From the gate to a sign-up the way a person goes, before the gate has an address: the What next view, its "Log in",
   * then Log in's "Create an account". Each keeps the way back, the roadmap itself (no view, no address). Then this
   * address and the password twice.
   */
  async function signUpFromWhatNext(page: Page, path: string, email: string) {
    await page.getByRole("navigation", { name: "Roadmap sections" }).getByRole("link", { name: "What next" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "What next" })).toBeVisible();
    // Not past the gate, so What next's Add an exhbt is the plain one (it opens Create an account itself).
    await expect(page.locator("#main").getByRole("link", { name: "Add an exhbt", exact: true })).toHaveAttribute("href", "/exhbts/new");
    await page.locator("#main").getByRole("link", { name: "Log in", exact: true }).click();
    await page.waitForURL(/\/login\?next=/);
    expect(new URL(page.url()).searchParams.get("next")).toBe(path);
    const create = page.locator("#main").getByRole("link", { name: "Create an account", exact: true });
    const to = new URL((await create.getAttribute("href"))!, "http://localhost");
    expect([to.pathname, to.searchParams.get("next"), to.searchParams.get("email")]).toEqual(["/login/new", path, null]);
    await create.click();
    await page.waitForURL(/\/login\/new\?/);
    expect(new URL(page.url()).searchParams.get("next")).toBe(path);
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
  }

  async function logIn(page: Page, email: string, next: string) {
    await page.goto(`/login?next=${encodeURIComponent(next)}`);
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await page.getByLabel("Email or username").fill(email);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();
  }

  const listed = (page: Page, role: string) => page.getByRole("list", { name: "Your roadmaps" }).getByRole("link", { name: role, exact: true });

  test("the roadmap goes with the new account: another browser signed in as it opens the roadmap and lists it; one someone owns is never handed on", async ({ page, browser }) => {
    const { path, role } = await atGate(page, "keep");
    const email = uniqueEmail("gatekeep");
    await signUpFromWhatNext(page, path, email);
    // Back on the roadmap, logged in: it is the account's, so its ideas are open.
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole("heading", { level: 1, name: /Your roadmap to/ })).toBeVisible();
    await page.goto(`${path}?view=projects`);
    await expect(page.getByRole("heading", { level: 1, name: "Projects that would prove them" })).toBeVisible();

    // Another browser, none of this one's cookies: logged in as the new account, the roadmap opens and is listed.
    const other = await browser.newContext();
    const elsewhere = await other.newPage();
    await logIn(elsewhere, email, path);
    await expect(elsewhere.getByRole("heading", { level: 1, name: /Your roadmap to/ })).toBeVisible();
    await elsewhere.goto("/roadmap");
    await expect(listed(elsewhere, role)).toBeVisible();
    // Opening the ideas this way is logged as the gate logs it: the account's events, as the admin page lists them.
    await elsewhere.goto(`/dev/admin?role=admin&next=${encodeURIComponent(`/admin/accounts/${encodeURIComponent(`dev-${email}`)}`)}`);
    await expect(elsewhere.getByRole("table", { name: "Events" }).getByRole("cell", { name: "projects unlocked", exact: true })).toBeVisible();

    // Signed out in the first browser, which still holds the roadmap, someone else signs up from it. It is owned, so it stays.
    await page.context().clearCookies({ name: "exhbt_dev_user" });
    const someoneElse = uniqueEmail("gateother");
    await page.goto(`/login/new?next=${encodeURIComponent(`${path}?view=projects`)}&email=${encodeURIComponent(someoneElse)}`);
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(new RegExp(`${path}\\?view=projects$`));
    const third = await browser.newContext();
    const theirs = await third.newPage();
    await logIn(theirs, someoneElse, path);
    await expect(theirs).toHaveURL(new RegExp(`${path}$`));
    await expect(theirs.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    await theirs.goto("/roadmap");
    await expect(theirs).toHaveURL(/\/roadmap\/new$/);
    await third.close();
    // Its owner sees nothing new: the same one roadmap, still theirs.
    await elsewhere.goto("/roadmap");
    await expect(elsewhere.getByRole("list", { name: "Your roadmaps" }).getByRole("listitem")).toHaveCount(1);
    await expect(listed(elsewhere, role)).toBeVisible();
    await other.close();
  });

  test("the email link asked for from there opens the roadmap in another browser", async ({ page, browser }) => {
    const { path, role } = await atGate(page, "link");
    await page.goto(`/login/new?next=${encodeURIComponent(`${path}?view=projects`)}`);
    await page.waitForURL(/\/login\/new\?/);
    // The page's own "Already have an account? Log in", which keeps the way back; the header's goes to a bare /login.
    await page.locator("#main").getByRole("link", { name: "Log in" }).click();
    await page.waitForURL(/\/login\?next=/);
    await page.locator("#main").getByRole("link", { name: "Email me a link" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Email me a link" })).toBeVisible();
    const email = uniqueEmail("gatelink");
    await page.getByLabel("Email address").fill(email);
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
    const link = (await page.getByRole("link", { name: "Open the sign-in link" }).getAttribute("href"))!;

    // Opened in another browser, as a link from an email is: it signs in and opens the roadmap, ideas and all.
    const other = await browser.newContext();
    const elsewhere = await other.newPage();
    await elsewhere.goto(link);
    await expect(elsewhere).toHaveURL(new RegExp(`${path}\\?view=projects$`));
    await expect(elsewhere.getByRole("heading", { level: 1, name: "Projects that would prove them" })).toBeVisible();
    await elsewhere.goto("/roadmap");
    await expect(listed(elsewhere, role)).toBeVisible();
    await other.close();
  });

  test("an address that has used this month's roadmap gets no second one this way: the gate still says so", async ({ page }) => {
    const email = uniqueEmail("gatelimit");
    // This month's one free roadmap, its ideas opened at the gate with this address.
    await atGate(page, "first");
    await page.getByLabel("Name").fill("Test Person");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Show my projects" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Projects that would prove them" })).toBeVisible();

    // A second one, and from its gate the email link for the same address.
    const { path } = await atGate(page, "second");
    await page.goto(`/login/link?next=${encodeURIComponent(`${path}?view=projects`)}`);
    await page.getByLabel("Email address").fill(email);
    await page.getByRole("button", { name: "Email me a link" }).click();
    await page.getByRole("link", { name: "Open the sign-in link" }).click();
    // Signed in, back at the second roadmap's gate: its ideas are not opened by signing in.
    await expect(page).toHaveURL(new RegExp(`${path}\\?view=projects$`));
    await expect(page.getByRole("heading", { level: 1, name: "Your project ideas" })).toBeVisible();
    await hydrated(page);
    await page.getByLabel("Name").fill("Test Person");
    await page.getByRole("button", { name: "Show my projects" }).click();
    const noun = ENTITLEMENTS.free.roadmapsPer30Days === 1 ? "roadmap" : "roadmaps";
    await expect(page.getByText(`You've used this month's ${ENTITLEMENTS.free.roadmapsPer30Days} free ${noun}.`)).toBeVisible();
  });
});
