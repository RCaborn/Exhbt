import { createHash } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import {
  answerKeeper,
  askSupabaseSettings,
  CODE_VERIFIER_MAX_AGE,
  forgetCodeVerifiers,
  googleEnabledIn,
  isCodeVerifierCookie,
  KEEP_ANSWER_MS,
  KEEP_FAILURE_MS,
  SETTINGS_TIMEOUT_MS,
  startGoogleLogin,
  supabaseCookies,
} from "../lib/google-login";
import { landingAfterSignIn } from "../lib/landing";
import { DEFAULT_PORTFOLIO } from "../lib/portfolio-kind";

// Google log-in starts on the server (app/auth/google/route.ts), and the log-in pages offer it only when Supabase's own
// settings say the Google provider is on (lib/google-login.ts, lib/google-login-server.ts). This server has no Supabase,
// and setting it would switch the whole suite to Supabase, so the rules are tested directly, with a stand-in for
// Supabase's answer, and the server's side through what it does without Supabase. The start and the return that work
// on the live site are run through Supabase's own libraries, as the routes call them, with a stand-in for the network.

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

test("what the keeper last heard is on, off or no answer, from the same kept answer as the button, asked no more often", async () => {
  let clock = 0;
  let asks = 0;
  const keep = answerKeeper(() => clock);
  const answer = (value: boolean | null) => async () => {
    asks += 1;
    return value;
  };

  expect(await keep.answer(answer(true))).toBe("on");
  // The button reads the same kept answer, so neither asks again.
  expect(await keep(answer(false))).toBe(true);
  expect(await keep.answer(answer(false))).toBe("on");
  expect(asks).toBe(1);
  clock += KEEP_ANSWER_MS;
  expect(await keep.answer(answer(false))).toBe("off");
  expect(await keep(answer(true))).toBe(false);
  expect(asks).toBe(2);
  clock += KEEP_ANSWER_MS;
  // A failure is no answer, and no Google, for a minute.
  expect(await keep.answer(answer(null))).toBe("no answer");
  expect(await keep(answer(true))).toBe(false);
  expect(asks).toBe(3);
  clock += KEEP_FAILURE_MS - 1;
  expect(await keep.answer(answer(true))).toBe("no answer");
  expect(asks).toBe(3);
  clock += 1;
  expect(await keep(answer(true))).toBe(true);
  expect(await keep.answer(answer(null))).toBe("on");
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

test("/api/health reports google: false and googleAnswer: no answer here, where there is no Supabase", async ({ request }) => {
  // It answers 503 here (no database), so read the body and ignore the status.
  const body = (await (await request.get("/api/health")).json()) as { google?: unknown; googleAnswer?: unknown };
  expect(body.google).toBe(false);
  // This server never asks Supabase: it has none.
  expect(body.googleAnswer).toBe("no answer");
});

/** A browser's cookies, standing in for Next's cookies(): setting a cookie with maxAge 0, or deleting it, takes it away. */
function cookieJar() {
  const jar = new Map<string, { value: string; options: CookieOptions }>();
  const store = {
    getAll: () => [...jar].map(([name, { value }]) => ({ name, value })),
    set: (name: string, value: string, options: CookieOptions) => {
      if (options.maxAge === 0) jar.delete(name);
      else jar.set(name, { value, options });
    },
    delete: (name: string) => {
      jar.delete(name);
    },
  };
  return { jar, store };
}

test("Google's start and return work through Supabase's own libraries as the routes call them, with no network", async () => {
  // What the live log-in rests on, from @supabase/ssr and Supabase's auth library: the start writes the code verifier
  // cookies through setAll before it answers, makes no network call, and leaves the address Google comes back to as it
  // is; the callback's exchange, which passes no flow id, reads the verifier the start wrote. A stand-in answers only
  // Supabase's token call; any other call fails, and every call is recorded.
  const SUPABASE = "https://project.supabase.co";
  const TOKEN = `${SUPABASE}/auth/v1/token?grant_type=pkce`;
  const calls: string[] = [];
  let refuse = false;
  const sent: string[] = [];
  const offline: typeof fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    calls.push(`${init?.method ?? "GET"} ${url}`);
    if (url !== TOKEN) throw new TypeError(`no network here: ${url}`);
    const { code_verifier } = JSON.parse(String(init?.body)) as { code_verifier: string };
    sent.push(createHash("sha256").update(code_verifier).digest("base64url"));
    const now = Math.floor(Date.now() / 1000);
    const user = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "a@example.com", app_metadata: { provider: "google" }, user_metadata: {}, created_at: new Date().toISOString() };
    const body = refuse
      ? { code: 400, error_code: "flow_state_expired", msg: "invalid flow state, flow state has expired" }
      : { access_token: "header.payload.signature", token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "refresh-token", user };
    return new Response(JSON.stringify(body), { status: refuse ? 400 : 200, headers: { "content-type": "application/json" } });
  };
  // As supabaseServer() in lib/auth.ts builds it, over the stand-in for the request's cookies.
  const client = (store: ReturnType<typeof cookieJar>["store"]) =>
    createServerClient(SUPABASE, "anon-key", { global: { fetch: offline }, cookies: supabaseCookies(store) });
  const redirectTo = `http://localhost:3000/auth/callback?next=${encodeURIComponent("/roadmap/abc?view=projects")}`;

  for (const works of [true, false]) {
    const { jar, store } = cookieJar();
    calls.length = 0;
    sent.length = 0;
    refuse = !works;

    // The start, as app/auth/google/route.ts makes it.
    const { data: started, error: startError } = await client(store).auth.signInWithOAuth({ provider: "google", options: { redirectTo, skipBrowserRedirect: true } });
    expect(startError).toBeNull();
    expect(calls, "the start makes no network call").toEqual([]);
    const to = new URL(started.url!);
    expect(to.origin + to.pathname).toBe(`${SUPABASE}/auth/v1/authorize`);
    expect(to.searchParams.get("provider")).toBe("google");
    // As given, with no flow id added: Supabase checks the whole address against its list of redirect URLs.
    expect(to.searchParams.get("redirect_to")).toBe(redirectTo);
    expect(to.searchParams.get("code_challenge_method")).toBe("s256");
    // Supabase's /authorize must send the browser on to Google, not answer with JSON.
    expect(to.searchParams.has("skip_http_redirect")).toBe(false);

    // The verifiers are in the cookies before the start answers: the one the callback reads, this log-in's own, and the
    // list of log-ins. Each is for the whole site, on this host only, and lasts an hour at most.
    const names = [...jar.keys()];
    expect(names).toHaveLength(3);
    expect(names.every(isCodeVerifierCookie)).toBe(true);
    expect(names).toContain("sb-project-auth-token-code-verifier");
    expect(names).toContain("sb-project-auth-token-flows-code-verifier");
    expect(names.filter((name) => /^sb-project-auth-token-flow-[\w-]+-code-verifier$/.test(name))).toHaveLength(1);
    for (const [name, { options }] of jar) {
      expect(options.maxAge, name).toBeGreaterThan(0);
      expect(options.maxAge, name).toBeLessThanOrEqual(CODE_VERIFIER_MAX_AGE);
      expect(options, name).toMatchObject({ path: "/", sameSite: "lax" });
      expect(options.domain, name).toBeUndefined();
    }

    // Google sends the person back with a code: the exchange, as app/auth/callback/route.ts makes it, over the cookies
    // the browser sends back. It sends the verifier the start made the challenge from, whatever Supabase answers.
    const { data, error } = await client(store).auth.exchangeCodeForSession("code-1");
    expect(calls).toEqual([`POST ${TOKEN}`]);
    expect(sent, "the verifier sent matches the start's challenge").toEqual([to.searchParams.get("code_challenge")]);
    forgetCodeVerifiers(store);
    if (works) {
      expect(error).toBeNull();
      expect(data.user?.email).toBe("a@example.com");
      // Only the session is left, with the 400 days Supabase gives it.
      expect([...jar.keys()]).toEqual(["sb-project-auth-token"]);
      expect(jar.get("sb-project-auth-token")?.options.maxAge).toBe(400 * 24 * 60 * 60);
    } else {
      expect(error).not.toBeNull();
      expect(data.user).toBeNull();
      expect([...jar.keys()]).toEqual([]);
    }
  }
});

test("the start the route makes once Supabase says Google is on: the settings are the only network call, the browser goes to Supabase's /authorize with the callback on the request's own host, and the code verifier lasts an hour", async () => {
  // The live path, which this server (no Supabase) can't take: the gate as googleLoginOffered in
  // lib/google-login-server.ts asks it (its keeper's answer from Supabase's settings, which must be "on"), then the start
  // as app/auth/google/route.ts makes it (startGoogleLogin over Supabase's server client, as supabaseServer() in
  // lib/auth.ts builds it), over a stand-in for the request's cookies. The stand-in network answers the settings call
  // as Supabase does with Google on; any other call fails.
  const SUPABASE = "https://project.supabase.co";
  const SETTINGS = `${SUPABASE}/auth/v1/settings`;
  const calls: string[] = [];
  const network: typeof fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    calls.push(`${init?.method ?? "GET"} ${url}`);
    if (url !== SETTINGS) throw new TypeError(`no network here: ${url}`);
    return new Response(JSON.stringify({ external: { google: true, email: true } }), { status: 200, headers: { "content-type": "application/json" } });
  };

  const keeper = answerKeeper();
  expect(await keeper.answer(() => askSupabaseSettings(SUPABASE, "anon-key", network))).toBe("on");

  const { jar, store } = cookieJar();
  const client = createServerClient(SUPABASE, "anon-key", { global: { fetch: network }, cookies: supabaseCookies(store) });
  const url = await startGoogleLogin(client, "https://app.exhbt.co.uk", "/roadmap/abc?view=projects");
  expect(calls, "the settings, and nothing for the start").toEqual([`GET ${SETTINGS}`]);

  const to = new URL(url!);
  expect(to.origin + to.pathname).toBe(`${SUPABASE}/auth/v1/authorize`);
  expect(to.searchParams.get("provider")).toBe("google");
  expect(to.searchParams.get("redirect_to")).toBe("https://app.exhbt.co.uk/auth/callback?next=%2Froadmap%2Fabc%3Fview%3Dprojects");
  // The verifier the callback reads: an hour exactly, not Supabase's 400 days.
  expect(CODE_VERIFIER_MAX_AGE).toBe(3600);
  expect(jar.get("sb-project-auth-token-code-verifier")?.options.maxAge).toBe(3600);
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
