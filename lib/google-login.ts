/**
 * Whether the log-in pages offer Google. The server decides, from Supabase's own settings (lib/google-login-server.ts
 * asks, app/(app)/login/GoogleOrEmail.tsx shows the button), so nothing depends on values written into the browser's
 * code at build time. Also the start of a Google log-in and the cookies that hold its one-time code, below. This file
 * reads no settings and no request, and imports nothing at run time (only types), so e2e/google-login.spec.ts tests
 * it directly.
 */
import type { CookieOptions } from "@supabase/ssr";
import type { OAuthResponse, SignInWithOAuthCredentials } from "@supabase/supabase-js";

/** How long one server keeps Supabase's answer: ten minutes after an answer, one minute after a failure. */
export const KEEP_ANSWER_MS = 10 * 60 * 1000;
export const KEEP_FAILURE_MS = 60 * 1000;
/** How long the server waits for Supabase's settings. No answer by then counts as no Google. */
export const SETTINGS_TIMEOUT_MS = 2500;

/**
 * Whether Supabase's public settings (GET /auth/v1/settings) say the Google provider is on: only when `external.google`
 * is exactly true. Anything else (no `external`, the string "true", null, not an object) means no.
 */
export function googleEnabledIn(settings: unknown): boolean {
  if (typeof settings !== "object" || settings === null) return false;
  const external: unknown = (settings as { external?: unknown }).external;
  return typeof external === "object" && external !== null && (external as { google?: unknown }).google === true;
}

/**
 * Asks Supabase's public settings whether Google is on, with the anon key as `apikey`, waiting at most
 * SETTINGS_TIMEOUT_MS. True or false is Supabase's answer; null is a failure: no answer in time, no connection, an
 * error status, or a body that isn't JSON. `get` is the fetch to use, the global one unless a test passes a stand-in.
 */
export async function askSupabaseSettings(supabaseUrl: string, anonKey: string, get: typeof fetch = fetch): Promise<boolean | null> {
  try {
    const res = await get(`${supabaseUrl.replace(/\/+$/, "")}/auth/v1/settings`, {
      headers: { apikey: anonKey },
      cache: "no-store",
      signal: AbortSignal.timeout(SETTINGS_TIMEOUT_MS),
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      return null;
    }
    return googleEnabledIn(await res.json());
  } catch {
    return null;
  }
}

/** What a server last heard from Supabase's settings about Google: "no answer" is a failure, as askSupabaseSettings says. */
export type GoogleAnswer = "on" | "off" | "no answer";

/**
 * A keeper for the answer: it asks only when nothing is kept, then keeps the answer for KEEP_ANSWER_MS, or a failure
 * (as no Google) for KEEP_FAILURE_MS. It holds the answer and when it runs out, never a question still being asked: on
 * Cloudflare one request can't wait on something another request started, so each request that finds nothing kept asks
 * for itself. Called, it says whether Google is offered; its `answer` says what it heard, from the same kept answer.
 */
export function answerKeeper(now: () => number = Date.now) {
  let kept: { answer: GoogleAnswer; until: number } | undefined;
  const answer = async (ask: () => Promise<boolean | null>): Promise<GoogleAnswer> => {
    if (kept && now() < kept.until) return kept.answer;
    const heard = await ask();
    kept = { answer: heard === null ? "no answer" : heard ? "on" : "off", until: now() + (heard === null ? KEEP_FAILURE_MS : KEEP_ANSWER_MS) };
    return kept.answer;
  };
  return Object.assign(async (ask: () => Promise<boolean | null>): Promise<boolean> => (await answer(ask)) === "on", { answer });
}

/** The part of Supabase's server client (supabaseServer in lib/auth.ts) that starts a log-in. */
type OAuthStarter = { auth: { signInWithOAuth(credentials: SignInWithOAuthCredentials): Promise<OAuthResponse> } };

/**
 * Starts a Google log-in with Supabase's server client, as app/auth/google/route.ts does once Google is offered: Google
 * is to send the person back to /auth/callback on `origin`, the request's own, with `next` kept. Supabase's client
 * writes the code verifier cookies through its cookie methods and makes no network call. Returns the address to send
 * the browser to (Supabase's /authorize, which sends it on to Google), or null when Supabase gives an error or no address.
 * skipBrowserRedirect: Supabase's client only gives the address, and the route answers with it.
 */
export async function startGoogleLogin(client: OAuthStarter, origin: string, next: string): Promise<string | null> {
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`, skipBrowserRedirect: true },
  });
  return error || !data.url ? null : data.url;
}

/*
 * The cookies that hold a Google log-in's one-time code (Supabase's PKCE code verifiers). /auth/google sets them as the
 * log-in starts and /auth/callback reads one when Google sends the person back. Their names start "sb-" and end
 * "-code-verifier": the one the callback reads, one for each log-in started, and the list of those. Supabase gives each
 * 400 days and, at the callback, deletes only the one it read, and only when the log-in works. The cookie policy says
 * they hold a one-time code while Google logs you in, so here they last an hour at most, and /auth/callback deletes
 * them all whether Google logged the person in or not.
 */

/** The longest a code verifier cookie lasts, in seconds: an hour, far longer than logging in at Google takes. */
export const CODE_VERIFIER_MAX_AGE = 60 * 60;

/** Whether a cookie is one of Supabase's code verifiers. */
export function isCodeVerifierCookie(name: string): boolean {
  return name.startsWith("sb-") && name.endsWith("-code-verifier");
}

/**
 * The cookie methods of Supabase's server client (supabaseServer in lib/auth.ts), over a cookie store: Next's cookies(),
 * or a test's stand-in. Each cookie is set as Supabase asks, except that a code verifier lasts CODE_VERIFIER_MAX_AGE at
 * most. Supabase deletes a cookie by setting it with maxAge 0, which stays 0.
 */
export function supabaseCookies(store: {
  getAll(): { name: string; value: string }[];
  set(name: string, value: string, options: CookieOptions): unknown;
}) {
  return {
    getAll: () => store.getAll(),
    setAll: (list: { name: string; value: string; options: CookieOptions }[]) => {
      try {
        for (const { name, value, options } of list) {
          const capped = isCodeVerifierCookie(name) ? { ...options, maxAge: Math.min(options.maxAge ?? CODE_VERIFIER_MAX_AGE, CODE_VERIFIER_MAX_AGE) } : options;
          store.set(name, value, capped);
        }
      } catch {
        // Called from a Server Component: the middleware refreshes the session instead.
      }
    },
  };
}

/** Deletes every code verifier cookie in a cookie store. /auth/callback calls it on every way out. */
export function forgetCodeVerifiers(store: { getAll(): { name: string }[]; delete(name: string): unknown }): void {
  for (const { name } of store.getAll()) if (isCodeVerifierCookie(name)) store.delete(name);
}
