import { expect, test, type Page } from "@playwright/test";
import { AuthClient } from "@supabase/supabase-js";
import { supabaseBusy } from "../lib/auth-errors";
import { emailLinkHref } from "../lib/auth-links";
import { confirmToken } from "../lib/confirm-link";
import { accountEmail, CONFIRM_SUBJECT } from "../lib/email/templates/account";
import { signInEmail } from "../lib/email/templates/sign-in";
import { ENTITLEMENTS, PLAN_NAMES } from "../lib/entitlements";
import { portfolioHost } from "../lib/hosts";
import { landingAfterSignIn } from "../lib/landing";
import {
  addressToFill,
  EMAILS_TO_ADDRESS,
  emailRefusal,
  inbox,
  LIMITS,
  limitsFor,
  logInRefusal,
  othersThan,
  pairInput,
  signUpRefusal,
  TOO_MANY_EMAILS,
  TOO_MANY_TRIES,
  TRIES_FOR_ACCOUNT,
} from "../lib/login-limits";
import { DEFAULT_PORTFOLIO } from "../lib/portfolio-kind";
import { asItWas } from "./as-it-was";
import { buildRoadmap, waitForResult } from "./helpers";

/**
 * A new address, with a "+" in it as many have. The unique part comes before the "+": the count of emails to an inbox
 * reads sam+1@ and sam+2@ as one (lib/login-limits.ts, inbox), so two tests' addresses must differ before it.
 */
const uniqueEmail = (tag: string) => `${tag}${Date.now()}${Math.floor(Math.random() * 1e4)}+e2e@example.com`;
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

test("the start's own link says to open it in the browser that has the answers, and every other says any device", () => {
  const to = { signInUrl: "https://app.exhbt.co.uk/auth/confirm?token_hash=x", privacyUrl: "https://www.exhbt.co.uk/legal/privacy" };
  const start = signInEmail({ ...to, start: true });
  for (const words of [start.html, start.text]) {
    expect(words).toContain("in the browser you started in");
    expect(words).not.toContain("any device");
  }
  for (const words of [signInEmail(to).html, signInEmail(to).text]) {
    expect(words).toContain("works on any device");
    expect(words).not.toContain("you started in");
  }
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
  await asItWas(page);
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
  await expect(page.getByText("Use your email and password, or we can email you a link.", { exact: true })).toBeVisible();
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

  // A new account's own link, a day late: Log in says the same, and the link it offers is the one that keeps their password.
  const late = stale.replace("type=magiclink", "type=signup").replace("via=roadmap_email", "via=signup");
  expect(await redirectOf(page, late)).toEqual({ status: 307, to: `/login?${new URLSearchParams({ error: "link", next: "/exhbts/new", confirm: "1" })}` });
  await page.goto(late);
  await page.waitForURL(/\/login\?/);
  // Both of the page's, the notice's and the one under the form: an ordinary log-in link would clear that password.
  const offered = page.locator("#main").getByRole("link", { name: "Email me a link", exact: true });
  await expect(offered).toHaveCount(2);
  for (const link of await offered.all()) expect(await link.getAttribute("href")).toBe(emailLinkHref("/exhbts/new", null, true));
  await page.getByRole("alert").getByRole("link", { name: "Email me a link" }).click();
  await page.waitForURL(/\/login\/link\?/);
  await expect(page.locator('input[name="confirm"]')).toHaveValue("1");
  // Not a log-in link, which Supabase also calls "signup" when the address is new to it: nobody chose a password there.
  expect(await redirectOf(page, stale.replace("type=magiclink", "type=signup"))).toEqual({ status: 307, to: `/login?${new URLSearchParams({ error: "link", next: "/exhbts/new" })}` });
  // Nobody else's form has the mark.
  await page.goto("/login/link?next=%2Fexhbts%2Fnew&confirm=yes");
  await expect(page.getByRole("heading", { level: 1, name: "Email me a link" })).toBeVisible();
  await expect(page.locator('input[name="confirm"]')).toHaveCount(0);

  // Logged in in this browser already (the roadmap email's other button, pressed first): it goes on, as the link would have.
  await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("stale"))}&next=/account`);
  await expect(page.getByRole("heading", { level: 1, name: "Account", exact: true })).toBeVisible();
  expect(await redirectOf(page, stale)).toEqual({ status: 307, to: "/exhbts/new" });
  await page.goto(stale);
  await page.waitForURL((url) => url.pathname === "/exhbts/new");
  await expect(page.getByRole("heading", { level: 1, name: "Add a project to your exhbt" })).toBeVisible();
});

test("a link Supabase was too busy to check: Log in says to open it again in a minute, never that it still works, and its notice offers no new link", async ({ page }) => {
  // Where /auth/confirm sends someone logged out when Supabase answers a link with a 429 or a 5xx, or not at all
  // (lib/auth-errors.ts): whether the link works isn't known then. It may still work (a 429 checked nothing), or it may
  // have been used, replaced or run out already. This server has no Supabase, so the page is opened as it sends them.
  await page.goto(`/login?${new URLSearchParams({ error: "busy", next: "/exhbts/new" })}`);
  const notice = page.getByRole("alert").filter({ hasText: "We couldn’t check that link" });
  await expect(notice).toHaveText("We couldn’t check that link just now. Wait a minute, then open it again from your email.");
  // It may already have stopped, so nothing on the page says it still works.
  await expect(page.getByText(/still works/i)).toHaveCount(0);
  // Nothing to press on it: a new link would stop this one if it still works (an account has one working link at a time).
  await expect(notice.getByRole("link")).toHaveCount(0);
  await expect(notice.getByRole("button")).toHaveCount(0);
  await expect(page.getByText(/That link has been used/)).toHaveCount(0);
  // The rest is Log in as always, with next kept: the line under the form still has its Email me a link.
  const emailLinks = page.locator("#main").getByRole("link", { name: "Email me a link", exact: true });
  await expect(emailLinks).toHaveCount(1);
  expect(parts(await emailLinks.getAttribute("href"))).toEqual({ path: "/login/link", next: "/exhbts/new", email: null });

  // A link that no longer works keeps its own words and its notice's Email me a link.
  await page.goto(`/login?${new URLSearchParams({ error: "link", next: "/exhbts/new" })}`);
  await expect(page.getByRole("alert").filter({ hasText: "That link has been used" }).getByRole("link", { name: "Email me a link" })).toHaveCount(1);
  await expect(emailLinks).toHaveCount(2);
  await expect(page.getByText(/We couldn.t check that link/)).toHaveCount(0);
});

test.describe("Supabase busy or out of reach, decided directly", () => {
  test("a 429, a 5xx, or no status is busy; a 4xx, or no error at all, is not", () => {
    expect(supabaseBusy(null)).toBe(false);
    expect(supabaseBusy(undefined)).toBe(false);
    for (const status of [429, 0, undefined, 500, 502, 503, 504, 530]) expect(supabaseBusy({ status }), String(status)).toBe(true);
    for (const status of [400, 401, 403, 404, 409, 422]) expect(supabaseBusy({ status }), String(status)).toBe(false);
  });

  test("auth-js's own errors: a link or a password answered with a 429, a 5xx or nothing is busy; a used link or details that don't match are not", async () => {
    const json = (status: number, code: string) => () =>
      new Response(JSON.stringify({ code, msg: code }), { status, headers: { "content-type": "application/json", "x-supabase-api-version": "2024-01-01" } });
    const answers: [what: string, answer: () => Response, busy: boolean][] = [
      ["a 429, Supabase's limit per network address", json(429, "over_request_rate_limit"), true],
      ["a 429 that isn't JSON (no status comes back)", () => new Response("Too many requests", { status: 429 }), true],
      ["a 503", () => new Response("Service unavailable", { status: 503 }), true],
      ["no answer at all", () => { throw new TypeError("fetch failed"); }, true],
      ["a 403, a link used, replaced or run out", json(403, "otp_expired"), false],
      ["a 400, details that don't match", json(400, "invalid_credentials"), false],
    ];
    for (const [what, answer, busy] of answers) {
      // No network: the client's fetch gives this answer. These are the two calls the decision is asked about: the link
      // landing's (app/auth/confirm/route.ts) and the password log-in's (lib/password-auth.ts, signInWithIdentifier).
      const auth = new AuthClient({ url: "http://auth.invalid/auth/v1", fetch: async () => answer(), persistSession: false, autoRefreshToken: false, detectSessionInUrl: false });
      const link = await auth.verifyOtp({ type: "magiclink", token_hash: "x" });
      const password = await auth.signInWithPassword({ email: "sam@example.com", password: "a-password-1" });
      expect(link.error, what).not.toBeNull();
      expect(password.error, what).not.toBeNull();
      expect(supabaseBusy(link.error), `the link: ${what}`).toBe(busy);
      expect(supabaseBusy(password.error), `the password: ${what}`).toBe(busy);
    }
  });
});

test.describe("The link that confirms a new account, asked for through Supabase's own library", () => {
  /** The library's client over a stand-in for the network, which gives this answer and keeps what it was asked. */
  function asked(answer: () => Response) {
    const calls: { path: string; body: unknown }[] = [];
    const stand = async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ path: new URL(String(url)).pathname, body: JSON.parse(String(init?.body)) });
      return answer();
    };
    return { calls, admin: new AuthClient({ url: "http://auth.invalid/auth/v1", fetch: stand, persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }).admin };
  }
  const json = (status: number, body: object) => () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "x-supabase-api-version": "2024-01-01" } });

  test("it is a sign-up link, the one kind that keeps the password they chose, with that password or, for a new link later, none", async () => {
    for (const password of ["right-password", ""]) {
      const { calls, admin } = asked(json(200, { id: "1", email: "sam@example.com", hashed_token: "the-token", verification_type: "signup" }));
      expect(await confirmToken(admin, "sam@example.com", password)).toBe("the-token");
      expect(calls).toEqual([{ path: "/auth/v1/admin/generate_link", body: { type: "signup", email: "sam@example.com", password } }]);
    }
  });

  test("nothing waiting to be confirmed gives no link, so a log-in link goes instead; Supabase busy is said, not taken for that", async () => {
    for (const [status, code] of [[422, "email_exists"], [400, "validation_failed"], [403, "a_rule_not_made_yet"]] as const) {
      expect(await confirmToken(asked(json(status, { code, msg: code })).admin, "sam@example.com", ""), code).toBeNull();
    }
    const busy = [json(429, { code: "over_request_rate_limit", msg: "slow down" }), () => new Response("Service unavailable", { status: 503 }), () => { throw new TypeError("fetch failed"); }];
    for (const answer of busy) await expect(confirmToken(asked(answer).admin, "sam@example.com", "right-password")).rejects.toThrow();
  });

  test("the email tells somebody who made no account not to open it: opening it would make the other person's password work", () => {
    const mail = accountEmail({ kind: "confirm", url: "https://example.com/x", privacyUrl: "https://example.com/p" });
    expect(mail.subject).toBe(CONFIRM_SUBJECT);
    for (const words of [mail.html, mail.text]) expect(words).toContain("If you didn't create an account, don't open it. Whoever did could then log in with the password they chose.");
  });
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
  for (const path of ["/login?next=%2Faccount", "/login/new?next=%2Faccount&email=x%40example.com", "/login/link?next=%2Faccount", "/login?error=link&next=%2Faccount", "/login?error=busy&next=%2Faccount"]) {
    await page.goto(path);
    await page.waitForURL((url) => url.pathname === "/account");
    await expect(page.getByRole("heading", { level: 1, name: "Account", exact: true })).toBeVisible();
    await expect(page.getByLabel(/password/i)).toHaveCount(0);
  }
});

test("Log out on Account logs this browser out, and Log in shows its form again", async ({ page }) => {
  await asItWas(page);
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
  // The draft's refusals also say why in one word, which the folder import reads (decision 0048).
  const answers: [path: string, method: "post" | "delete", words: string, why?: string][] = [
    ["/api/exhbts/draft", "post", "Log in to add a project.", "session"],
    [`/api/exhbts/${id}/figure`, "post", "Log in first."],
    ["/api/exhbts/figure-pick", "post", "Log in first."],
    ["/api/files/transcribe", "post", "Log in to read files."],
    ["/api/files/upload-url", "post", "Log in to upload files."],
    [`/api/files/${id}`, "delete", "Log in first."],
    [`/api/files/${id}/complete`, "post", "Log in first."],
  ];
  for (const [path, method, words, why] of answers) {
    const res = method === "post" ? await request.post(path, { data: {} }) : await request.delete(path);
    expect(res.status(), path).toBe(401);
    expect(await res.json(), path).toEqual(why ? { error: words, why } : { error: words });
  }
});

test("Choose a password, opened logged out with no link, says logged in, never signed in", async ({ page }) => {
  await page.goto("/login/password");
  await expect(page.getByRole("heading", { level: 1, name: "Choose a password" })).toBeVisible();
  await expect(page.getByText("Open the link from your email, then choose a password. If you're already logged in, this page is where you change it.", { exact: true })).toBeVisible();
  await expect(page.getByText(/signed in/i)).toHaveCount(0);
});

test("a reset says the same thing whether or not the address has an account", async ({ page }) => {
  const email = `missing${Date.now()}+e2e@example.com`;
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
    await expect(page.locator("#main").getByRole("link", { name: "Add a project", exact: true })).toHaveAttribute("href", "/exhbts/new");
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
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();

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
    await asItWas(page);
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
    await expect(elsewhere.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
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
    await page.getByRole("button", { name: "Show my ideas" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();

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
    await page.getByRole("button", { name: "Show my ideas" }).click();
    const noun = ENTITLEMENTS.free.roadmapsPer30Days === 1 ? "roadmap" : "roadmaps";
    await expect(page.getByText(`You've used this month's ${ENTITLEMENTS.free.roadmapsPer30Days} free ${noun}.`)).toBeVisible();
  });
});

/*
 * The limits on log-ins and on the emails the log-in pages send (lib/login-limits.ts): generous per connection, which a
 * room of students on one network shares, and tight per connection and address, or connection and account, so nobody can
 * flood one inbox or guess at one account. First the decisions themselves, then the forms on this server, where the
 * suite's override raises only the per-connection numbers (playwright.config.ts), so the per-address and per-account
 * numbers are the live site's.
 */
test.describe("the log-in and email limits, decided directly", () => {
  test("the live site's numbers, which production keeps whatever the tests' override says", () => {
    expect(LIMITS).toEqual({ emailsPerConnection: 30, emailsPerAddress: 3, triesPerConnection: 60, triesPerAccount: 10 });
    expect(limitsFor({ NODE_ENV: "production", EXHBT_LOGINS_PER_HOUR: "100" })).toEqual(LIMITS);
    expect(limitsFor({ NODE_ENV: "development" })).toEqual(LIMITS);
    expect(limitsFor({ NODE_ENV: "development", EXHBT_LOGINS_PER_HOUR: "nonsense" })).toEqual(LIMITS);
    // Outside production the override raises the per-connection numbers only.
    expect(limitsFor({ NODE_ENV: "development", EXHBT_LOGINS_PER_HOUR: "100" })).toEqual({ ...LIMITS, emailsPerConnection: 100, triesPerConnection: 100 });
  });

  test("per connection: the 30th email in an hour goes and the 31st does not; the 60th log-in try goes and the 61st does not", () => {
    expect(emailRefusal({ connection: 29, pair: 0 }, LIMITS)).toBeNull();
    expect(emailRefusal({ connection: 30, pair: 0 }, LIMITS)).toEqual({ limit: "connection", error: TOO_MANY_EMAILS });
    expect(logInRefusal({ connection: 59, pair: 0 }, LIMITS)).toBeNull();
    expect(logInRefusal({ connection: 60, pair: 0 }, LIMITS)).toEqual({ limit: "connection", error: TOO_MANY_TRIES });
    // The connection's answer comes first: it says nothing about the address or the account.
    expect(emailRefusal({ connection: 30, pair: 3 }, LIMITS)?.limit).toBe("connection");
    expect(logInRefusal({ connection: 60, pair: 10 }, LIMITS)?.limit).toBe("connection");
  });

  test("per connection and address, the fourth email in an hour is refused; per connection and account, the eleventh try", () => {
    expect(emailRefusal({ connection: 2, pair: 2 }, LIMITS)).toBeNull();
    expect(emailRefusal({ connection: 3, pair: 3 }, LIMITS)).toEqual({ limit: "address", error: EMAILS_TO_ADDRESS });
    expect(logInRefusal({ connection: 9, pair: 9 }, LIMITS)).toBeNull();
    expect(logInRefusal({ connection: 10, pair: 10 }, LIMITS)).toEqual({ limit: "account", error: TRIES_FOR_ACCOUNT });
    // The rest of the room on the same connection: other addresses' emails and other accounts' tries don't count here.
    expect(emailRefusal({ connection: 29, pair: 0 }, LIMITS)).toBeNull();
    expect(logInRefusal({ connection: 59, pair: 0 }, LIMITS)).toBeNull();
  });

  test("a pair is the kind, the connection's hash and the inbox, or the name lower-cased, and never a connection's own", () => {
    const connection = "aGFzaC1vZi1hbi1hZGRyZXNz";
    expect(pairInput("email", connection, "  Sam.Okoro+1@Example.COM ")).toBe(`email:${connection}:sam.okoro@example.com`);
    expect(pairInput("login", connection, "SamOkoro")).toBe(`login:${connection}:samokoro`);
    // An address with a "+tag" is its own account, so a log-in try keeps it as typed.
    expect(pairInput("login", connection, " Sam.Okoro+1@Example.COM")).toBe(`login:${connection}:sam.okoro+1@example.com`);
    expect(pairInput("email", connection, "sam@example.com")).not.toBe(pairInput("login", connection, "sam@example.com"));
    expect(pairInput("email", connection, "sam@example.com")).not.toBe(pairInput("email", "YW5vdGhlcg", "sam@example.com"));
    // A connection's own hash is of "ip:" and the network address (callerIpHash in lib/access.ts).
    for (const kind of ["email", "login"] as const) expect(pairInput(kind, connection, "ip:192.0.2.1")).not.toMatch(/^ip:/);
  });

  test("an inbox: a +tag and the case don't make another one, nor on Gmail do dots or googlemail.com", () => {
    for (const address of ["sam@gmail.com", " SAM@Gmail.com ", "sam+1@gmail.com", "sam+roadmap+2@gmail.com", "s.am@gmail.com", "S.a.m+x@googlemail.com"]) {
      expect(inbox(address), address).toBe("sam@gmail.com");
    }
    // Elsewhere a dot is part of the name: only the +tag goes.
    expect(inbox("Sam.Okoro+exhbt@ucl.ac.uk")).toBe("sam.okoro@ucl.ac.uk");
    expect(inbox("sam.okoro@ucl.ac.uk")).not.toBe(inbox("samokoro@ucl.ac.uk"));
    expect(inbox("sam@example.com")).not.toBe(inbox("sam@example.org"));
    // So emails to sam+1@gmail.com and to s.am@googlemail.com from one connection go in one count.
    const connection = "aGFzaC1vZi1hbi1hZGRyZXNz";
    expect(pairInput("email", connection, "sam+1@gmail.com")).toBe(pairInput("email", connection, "s.am@googlemail.com"));
  });

  test("Create account is a log-in try and an email both: the log-in limits answer first, then the email limits", () => {
    const room = { connection: 0, pair: 0 };
    expect(signUpRefusal(room, room, LIMITS)).toBeNull();
    expect(signUpRefusal({ connection: 0, pair: 9 }, { connection: 0, pair: 2 }, LIMITS)).toBeNull();
    expect(signUpRefusal({ connection: 0, pair: 10 }, room, LIMITS)).toEqual({ limit: "account", error: TRIES_FOR_ACCOUNT });
    expect(signUpRefusal(room, { connection: 0, pair: 3 }, LIMITS)).toEqual({ limit: "address", error: EMAILS_TO_ADDRESS });
    expect(signUpRefusal({ connection: 0, pair: 10 }, { connection: 0, pair: 3 }, LIMITS)?.limit).toBe("account");
    expect(signUpRefusal({ connection: 60, pair: 10 }, { connection: 30, pair: 3 }, LIMITS)).toEqual({ limit: "connection", error: TOO_MANY_TRIES });
    expect(signUpRefusal(room, { connection: 30, pair: 3 }, LIMITS)).toEqual({ limit: "connection", error: TOO_MANY_EMAILS });
  });

  test("the second look, after this one is logged, refuses requests sent at the same moment past the limit", () => {
    // Its own rows taken off, and never below nothing (a row the store failed to log).
    expect(othersThan([4, 3])).toEqual([3, 2]);
    expect(othersThan([0, 1])).toEqual([0, 0]);
    // Alone, the third email to an inbox is the third row there once logged, and goes.
    const [fromConnection, toInbox] = othersThan([3, 3]);
    expect(emailRefusal({ connection: fromConnection, pair: toInbox }, LIMITS)).toBeNull();
    // Two sent at the same moment when two have gone: both read 2 at the first look, so both are logged, and one that
    // then sees four rows is refused. The inbox never gets a fourth.
    const [raced, racedInbox] = othersThan([4, 4]);
    expect(emailRefusal({ connection: raced, pair: racedInbox }, LIMITS)).toEqual({ limit: "address", error: EMAILS_TO_ADDRESS });
    // The same for the tenth and an eleventh try for one account.
    const [tenth, tenthForAccount] = othersThan([10, 10]);
    expect(logInRefusal({ connection: tenth, pair: tenthForAccount }, LIMITS)).toBeNull();
    const [eleventh, eleventhForAccount] = othersThan([11, 11]);
    expect(logInRefusal({ connection: eleventh, pair: eleventhForAccount }, LIMITS)?.limit).toBe("account");
  });

  test("the per-account answer's link fills in an email typed, and nothing for a username", () => {
    expect(addressToFill(" Sam.Okoro@Example.com ")).toBe("sam.okoro@example.com");
    expect(addressToFill("samokoro")).toBeNull();
  });

  test("the answers' words, which say Log in, never Sign in", () => {
    expect(EMAILS_TO_ADDRESS).toBe("We've sent a few emails to that address in the last hour. Check your inbox and spam folder, or try again in an hour.");
    expect(TRIES_FOR_ACCOUNT).toBe("Too many tries for this account from this connection. Please try again in an hour, or log in with a link we email you.");
    for (const words of [EMAILS_TO_ADDRESS, TRIES_FOR_ACCOUNT, TOO_MANY_EMAILS, TOO_MANY_TRIES]) expect(words).not.toMatch(/sign[ -]?in/i);
  });
});

test.describe("the limits on the forms", () => {
  // Each sends a dozen or more forms, and the development server compiles each page the first time.
  test.describe.configure({ timeout: 240_000 });

  /** The page has hydrated (the header's marker; one React root holds the form too), so a press runs the form's action. */
  const hydrated = (page: Page) => expect(page.getByRole("banner").locator("[data-menu][data-menu-ready=true]")).toBeAttached();

  /** An address's path and the `next` and `email` it carries, read back. */
  const parts = (href: string | null) => {
    const url = new URL(href ?? "", "http://localhost");
    return { path: url.pathname, next: url.searchParams.get("next"), email: url.searchParams.get("email") };
  };

  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  /** The page's error notice with these words. Matched by its words: Next's route announcer is an alert too. */
  const notice = (page: Page, words: string) => page.getByRole("alert").filter({ hasText: words });

  /** "Email me a link" for this address, from a fresh form that comes back to /account. */
  async function askForLink(page: Page, email: string) {
    await page.goto("/login/link?next=/account");
    await hydrated(page);
    await page.getByLabel("Email address").fill(email);
    await page.getByRole("button", { name: "Email me a link" }).click();
  }

  /** A password reset for this address, from a fresh form. */
  async function askForReset(page: Page, email: string) {
    await page.goto("/login/reset");
    await hydrated(page);
    await page.getByLabel("Email address").fill(email);
    await page.getByRole("button", { name: "Email me a link" }).click();
  }

  /**
   * One press of Log in, waiting for its answer: the action's POST to /login has answered, so the try has run and been
   * counted. "Those details don't match." is on the page from the first wrong try on, so seeing it proves nothing about
   * this one. Each try starts once the button is no longer busy with the last, which is when the page has the last
   * answer: a busy button takes no press (Astryx's Button). The answer's body is not waited for: on `next dev` Playwright
   * now and then never sees it end, though the page has read it and gone idle (seen at this branch's base too).
   */
  async function logInOnce(page: Page, identifier: string, password: string) {
    const button = page.getByRole("button", { name: "Log in" });
    await expect(button).not.toHaveAttribute("aria-busy", "true");
    await page.getByLabel("Email or username").fill(identifier);
    await page.getByLabel("Password").fill(password);
    const answered = page.waitForResponse((r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/login");
    await button.click();
    await answered;
  }

  test("a fourth email to one inbox in an hour is refused and not sent, however its +tag is written; another address on the same connection still gets its email, and Create account for the first is refused the same way", async ({ page }) => {
    const first = uniqueEmail("fourth");
    const other = uniqueEmail("another");
    for (let i = 1; i <= LIMITS.emailsPerAddress; i++) {
      await askForLink(page, first);
      await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
    }
    await askForLink(page, first);
    await expect(notice(page, EMAILS_TO_ADDRESS)).toBeVisible();
    // Not sent: still the form, with nothing to open.
    expect(new URL(page.url()).pathname).toBe("/login/link");
    await expect(page.getByRole("heading", { level: 1, name: "Email me a link" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open the sign-in link" })).toHaveCount(0);

    // The same inbox with another +tag is the same inbox: refused the same way, and not sent.
    const sameInbox = first.replace("+e2e@", "+again@");
    expect(sameInbox).not.toBe(first);
    await askForLink(page, sameInbox);
    await expect(notice(page, EMAILS_TO_ADDRESS)).toBeVisible();
    expect(new URL(page.url()).pathname).toBe("/login/link");
    await expect(page.getByRole("link", { name: "Open the sign-in link" })).toHaveCount(0);

    // Someone else on the same connection still gets theirs.
    await askForLink(page, other);
    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
    await expect(page.getByText(new RegExp(`^We sent a link to ${escape(other)}\\. Open it to log in\\.`))).toBeVisible();

    // On the live site Create account sends the address a confirmation email, so it is refused in the same words, and
    // before anything is made: no account has this password afterwards.
    const password = "fourth-email-password";
    await page.goto("/login/new?next=/account");
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await page.getByLabel("Email address").fill(first);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(notice(page, EMAILS_TO_ADDRESS)).toBeVisible();
    expect(new URL(page.url()).pathname).toBe("/login/new");
    await page.goto("/login?next=/account");
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await logInOnce(page, first, password);
    await expect(page.getByText("Those details don't match.")).toBeVisible();
  });

  test("a reset is refused once three emails have gone to the address in the hour, Create account's included, with the same answer whether or not the address has an account", async ({ page }) => {
    const withAccount = uniqueEmail("resetmine");
    const withNone = uniqueEmail("resetnone");
    // Create account is the address's first email, counted before anything is made or sent: on the live site it sends a
    // confirmation; here it logs in straight away, and counts all the same.
    await createAccount(page, withAccount, "reset-limit-password");
    await page.context().clearCookies();
    const answers: string[] = [];
    const pages: string[] = [];
    for (const [email, sent] of [[withAccount, 1], [withNone, 0]] as const) {
      for (let i = sent + 1; i <= LIMITS.emailsPerAddress; i++) {
        await askForReset(page, email);
        await expect(page.getByText(/If an account uses that address/)).toBeVisible();
      }
      await askForReset(page, email);
      const alert = notice(page, EMAILS_TO_ADDRESS);
      await expect(alert).toBeVisible();
      expect(new URL(page.url()).pathname).toBe("/login/reset");
      await expect(page.getByRole("link", { name: "Open the link" })).toHaveCount(0);
      answers.push((await alert.innerText()).trim());
      // The whole page, not only the notice: nothing on it differs with the account.
      pages.push((await page.locator("#main").innerText()).trim());
    }
    expect(answers[0]).toBe(answers[1]);
    expect(pages[0]).toBe(pages[1]);
  });

  test("ten tries for one account from one connection, Create account's among them, then the next is refused even with the right password and offers Email me a link for that address, and so is Create account; another account still logs in; an unknown username gets the same answer, with no address filled in", async ({ page }) => {
    const email = uniqueEmail("tries");
    const other = uniqueEmail("triesother");
    const password = "ten-tries-password";
    await createAccount(page, email, password);
    await page.context().clearCookies();
    await createAccount(page, other, password);
    await page.context().clearCookies();

    await page.goto("/login?next=/account");
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    // Create account was the account's first try from this connection (on the live site it tries the password when the
    // address is already an account), so nine wrong ones make ten.
    for (let i = 2; i <= LIMITS.triesPerAccount; i++) {
      // Typed in capitals, or with a space, as often as not: it is one account, counted lower-cased and trimmed.
      await logInOnce(page, i % 2 ? email.toUpperCase() : ` ${email}`, `wrong-password-${i}`);
      await expect(page.getByText("Those details don't match.")).toBeVisible();
    }
    await logInOnce(page, email, password);
    const alert = notice(page, TRIES_FOR_ACCOUNT);
    await expect(alert).toBeVisible();
    expect(parts(await alert.getByRole("link", { name: "Email me a link" }).getAttribute("href"))).toEqual({ path: "/login/link", next: "/account", email });
    expect(new URL(page.url()).pathname).toBe("/login");

    // Create account is no way round it: refused in the same words, before anything looks the address up, with the
    // same way to a link (here it would otherwise say the address is already an account).
    await page.goto("/login/new?next=/account");
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(alert).toBeVisible();
    expect(parts(await alert.getByRole("link", { name: "Email me a link" }).getAttribute("href"))).toEqual({ path: "/login/link", next: "/account", email });
    expect(new URL(page.url()).pathname).toBe("/login/new");
    await expect(page.getByText(/already exists/)).toHaveCount(0);

    // Someone else on the same connection logs in to their own account.
    await page.goto("/login?next=/account");
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await logInOnce(page, other, password);
    await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
    await page.waitForLoadState("load");

    // A name with no account behind it: the same tries, the same answer. A username is never turned into an address.
    await page.context().clearCookies();
    const nobody = uniqueName("nobody");
    await page.goto("/login?next=/account");
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    for (let i = 1; i <= LIMITS.triesPerAccount; i++) {
      await logInOnce(page, nobody, `wrong-password-${i}`);
      await expect(page.getByText("Those details don't match.")).toBeVisible();
    }
    await logInOnce(page, nobody, password);
    await expect(alert).toBeVisible();
    expect(parts(await alert.getByRole("link", { name: "Email me a link" }).getAttribute("href"))).toEqual({ path: "/login/link", next: "/account", email: null });
  });
});
