import { expect, test, type APIRequestContext } from "@playwright/test";
import { answerKeeper, askSupabaseSettings, googleEnabledIn, KEEP_ANSWER_MS, KEEP_FAILURE_MS, SETTINGS_TIMEOUT_MS } from "../lib/google-login";
import { landingAfterSignIn } from "../lib/landing";
import { DEFAULT_PORTFOLIO } from "../lib/portfolio-kind";

// Google log-in starts on the server (app/auth/google/route.ts), and the log-in pages offer it only when Supabase's own
// settings say the Google provider is on (lib/google-login.ts, lib/google-login-server.ts). This server has no Supabase,
// and setting it would switch the whole suite to Supabase, so the rules are tested directly, with a stand-in for
// Supabase's answer, and the server's side through what it does without Supabase.

/** Log in's own landing, which replaces a `next` that leaves the site. */
const LANDING = landingAfterSignIn("log-in", DEFAULT_PORTFOLIO, true);

/** Where Log in says Google didn't log the person in: with `next` kept, or with nothing from the post. */
const failed = (next?: string) => `/login?${new URLSearchParams(next === undefined ? { error: "google" } : { error: "google", next })}`;

/** Posts the Google button's form to /auth/google, with an Origin as a browser sends one, and says where it was sent. */
async function postGoogle(request: APIRequestContext, form: Record<string, string>, origin?: string) {
  const res = await request.post("/auth/google", { form, headers: origin === undefined ? {} : { origin }, maxRedirects: 0 });
  const to = new URL(res.headers()["location"] ?? "", "http://localhost");
  return { status: res.status(), to: to.pathname + to.search };
}

test("Google is offered only when Supabase's settings say external.google is true", () => {
  expect(googleEnabledIn({ external: { google: true, email: true } })).toBe(true);
  const no = [
    { external: { google: false, email: true } },
    { external: {} },
    {},
    { external: { google: "true" } },
    { external: { google: 1 } },
    { external: null },
    { external: "google" },
    { google: true },
    '{"external":{"google":true}}',
    [],
    null,
    undefined,
  ];
  for (const settings of no) expect(googleEnabledIn(settings), JSON.stringify(settings) ?? "undefined").toBe(false);
});

test("the server asks Supabase's public settings with the anon key, and a failure is no answer", async () => {
  const asked: { url: string; apikey: string | null; cache: RequestCache | undefined; signal: unknown }[] = [];
  const answering =
    (status: number, body: string): typeof fetch =>
    async (input, init) => {
      asked.push({ url: String(input), apikey: new Headers(init?.headers).get("apikey"), cache: init?.cache, signal: init?.signal });
      return new Response(body, { status, headers: { "content-type": "application/json" } });
    };
  const on = JSON.stringify({ external: { google: true, email: true } });

  expect(await askSupabaseSettings("https://project.supabase.co/", "anon-key", answering(200, on))).toBe(true);
  expect(asked[0]).toMatchObject({ url: "https://project.supabase.co/auth/v1/settings", apikey: "anon-key", cache: "no-store" });
  expect(asked[0]!.signal).toBeInstanceOf(AbortSignal);
  expect(await askSupabaseSettings("https://project.supabase.co", "anon-key", answering(200, JSON.stringify({ external: { google: false } })))).toBe(false);
  expect(asked[1]!.url).toBe("https://project.supabase.co/auth/v1/settings");

  // An error status, a body that isn't JSON, and no connection are failures, whatever the body says.
  expect(await askSupabaseSettings("https://project.supabase.co", "anon-key", answering(500, on))).toBeNull();
  expect(await askSupabaseSettings("https://project.supabase.co", "anon-key", answering(401, on))).toBeNull();
  expect(await askSupabaseSettings("https://project.supabase.co", "anon-key", answering(200, "<html>"))).toBeNull();
  const unreachable: typeof fetch = async () => {
    throw new TypeError("fetch failed");
  };
  expect(await askSupabaseSettings("https://project.supabase.co", "anon-key", unreachable)).toBeNull();
});

test("no answer from Supabase within 2.5 seconds is a failure", async () => {
  expect(SETTINGS_TIMEOUT_MS).toBe(2500);
  // A stand-in that never answers and gives up only when the request's own signal says to.
  const silent: typeof fetch = (_input, init) => {
    const signal = init?.signal;
    return new Promise<Response>((_resolve, reject) => signal?.addEventListener("abort", () => reject(signal?.reason)));
  };
  const started = Date.now();
  expect(await askSupabaseSettings("https://project.supabase.co", "anon-key", silent)).toBeNull();
  const waited = Date.now() - started;
  expect(waited).toBeGreaterThanOrEqual(SETTINGS_TIMEOUT_MS - 100);
  expect(waited).toBeLessThan(SETTINGS_TIMEOUT_MS + 2000);
});

test("an answer is kept for ten minutes and a failure, as no Google, for one; then the server asks again", async () => {
  expect(KEEP_ANSWER_MS).toBe(10 * 60 * 1000);
  expect(KEEP_FAILURE_MS).toBe(60 * 1000);
  let clock = 0;
  let asks = 0;
  const keep = answerKeeper(() => clock);
  const answer = (value: boolean | null) => async () => {
    asks += 1;
    return value;
  };

  expect(await keep(answer(true))).toBe(true);
  clock += KEEP_ANSWER_MS - 1;
  expect(await keep(answer(false))).toBe(true);
  expect(asks).toBe(1);
  clock += 1;
  // Google switched off in Supabase: the next question after ten minutes says so.
  expect(await keep(answer(false))).toBe(false);
  expect(asks).toBe(2);
  clock += KEEP_ANSWER_MS;
  expect(await keep(answer(null))).toBe(false);
  expect(asks).toBe(3);
  clock += KEEP_FAILURE_MS - 1;
  expect(await keep(answer(true))).toBe(false);
  expect(asks).toBe(3);
  clock += 1;
  expect(await keep(answer(true))).toBe(true);
  expect(asks).toBe(4);
});

test("without Supabase, the button's post goes back to Log in with error=google, next kept when it stays on the site", async ({ request, baseURL }) => {
  // As a browser posts the form: with this site's own Origin.
  const own = new URL(baseURL!).origin;
  expect(await postGoogle(request, { next: "/exhbts" }, own)).toEqual({ status: 303, to: failed("/exhbts") });
  expect(await postGoogle(request, { next: "/roadmap/abc?view=projects" }, own)).toEqual({ status: 303, to: failed("/roadmap/abc?view=projects") });
  // A next that leaves the site is never kept: Log in's own landing instead, as with no next at all.
  for (const next of ["https://evil.example/x", "//evil.example/x", "/\\evil.example"]) {
    expect(await postGoogle(request, { next }, own), next).toEqual({ status: 303, to: failed(LANDING) });
  }
  expect(await postGoogle(request, {}, own)).toEqual({ status: 303, to: failed(LANDING) });
  // A post with no Origin is not another site's page in a browser: treated the same.
  expect(await postGoogle(request, { next: "/exhbts" })).toEqual({ status: 303, to: failed("/exhbts") });
});

test("a post from another site's page is refused: back to Log in with error=google, keeping nothing from it", async ({ request }) => {
  // Another site, this host on another port, and the "null" a sandboxed frame sends.
  for (const origin of ["https://evil.example", "http://localhost:9999", "null"]) {
    expect(await postGoogle(request, { next: "/exhbts" }, origin), origin).toEqual({ status: 303, to: failed() });
  }
});

test("the button is a plain form: pressed, it posts next to /auth/google, with or without the page's script", async ({ page, browser }) => {
  // Log in shows it only when Supabase says Google is on, so it is pressed on its development page (app/dev/google).
  for (const script of [true, false]) {
    const context = script ? page.context() : await browser.newContext({ javaScriptEnabled: false });
    const tab = script ? page : await context.newPage();
    try {
      await tab.goto("/dev/google?next=%2Fexhbts");
      const button = tab.getByRole("button", { name: "Continue with Google" });
      const form = tab.locator("form").filter({ has: button });
      await expect(form).toHaveAttribute("method", "post");
      await expect(form).toHaveAttribute("action", "/auth/google");
      await expect(form.locator("input[type=hidden][name=next]")).toHaveValue("/exhbts");
      await button.click();
      await tab.waitForURL(/\/login\?/);
      const url = new URL(tab.url());
      expect(url.searchParams.get("error"), `script ${script}`).toBe("google");
      expect(url.searchParams.get("next"), `script ${script}`).toBe("/exhbts");
      if (script) await expect(tab.getByRole("alert").filter({ hasText: "Google" })).toHaveText(/^Google didn.t log you in\./);
    } finally {
      if (!script) await context.close();
    }
  }
});

test("without Supabase, neither log-in page shows Google or the divider under it, in the server's page or once loaded", async ({ page }) => {
  for (const path of ["/login", "/login/new"]) {
    // The server decides: its page has no button.
    expect(await (await page.request.get(path)).text(), path).not.toContain("Continue with Google");
    await page.goto(path);
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await expect(page.getByRole("button", { name: "Continue with Google" }), path).toHaveCount(0);
    await expect(page.getByText("or", { exact: true }), path).toHaveCount(0);
  }
});

test("/api/health reports google: false here, where there is no Supabase", async ({ request }) => {
  // It answers 503 here (no database), so read the body and ignore the status.
  const body = (await (await request.get("/api/health")).json()) as { google?: unknown };
  expect(body.google).toBe(false);
});

/**
 * Whether a Set-Cookie line deletes a cookie set as Supabase sets its cookies (for the whole site, on this host only):
 * Path=/, no Domain, and run out (Max-Age=0, or an Expires gone by).
 */
function deletes(setCookie: string): boolean {
  const attributes = setCookie.split(/;\s*/).slice(1);
  const ranOut = attributes.some((a) => /^max-age=0$/i.test(a) || (/^expires=/i.test(a) && Date.parse(a.slice("expires=".length)) <= Date.now()));
  return ranOut && attributes.some((a) => /^path=\/$/i.test(a)) && !attributes.some((a) => /^domain=/i.test(a));
}

test("the callback deletes every code verifier cookie the browser holds, even when Google didn't log the person in", async ({ request }) => {
  // With no code, as when the person turns Google down: that way out needs no Supabase, so it runs on this server.
  const verifiers = [
    "sb-project-auth-token-code-verifier",
    "sb-project-auth-token-flows-code-verifier",
    "sb-project-auth-token-flow-0123456789abcdef0123456789abcdef-code-verifier",
  ];
  // The session's cookie and any other cookie are left alone.
  const cookie = [...verifiers, "sb-project-auth-token", "exhbt_other"].map((name) => `${name}=base64-abc`).join("; ");
  const res = await request.get("/auth/callback?next=%2Fexhbts", { headers: { cookie }, maxRedirects: 0 });
  expect(res.status()).toBe(307);
  const to = new URL(res.headers()["location"] ?? "", "http://localhost");
  expect(to.pathname + to.search).toBe(failed("/exhbts"));
  const lines = res.headersArray().filter(({ name }) => name.toLowerCase() === "set-cookie").map(({ value }) => value);
  expect(lines.map((line) => line.slice(0, line.indexOf("="))).sort()).toEqual([...verifiers].sort());
  for (const line of lines) expect(deletes(line), line).toBe(true);
});
