/**
 * Whether the log-in pages offer Google. The server decides, from Supabase's own settings (lib/google-login-server.ts
 * asks, app/(app)/login/GoogleOrEmail.tsx shows the button), so nothing depends on values written into the browser's
 * code at build time. This file reads no settings and no request, and imports nothing, so e2e/google-login.spec.ts
 * tests it directly.
 */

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

/**
 * A keeper for the answer: it asks only when nothing is kept, then keeps the answer for KEEP_ANSWER_MS, or a failure
 * (as no Google) for KEEP_FAILURE_MS. It holds the answer and when it runs out, never a question still being asked: on
 * Cloudflare one request can't wait on something another request started, so each request that finds nothing kept asks
 * for itself.
 */
export function answerKeeper(now: () => number = Date.now) {
  let kept: { offered: boolean; until: number } | undefined;
  return async (ask: () => Promise<boolean | null>): Promise<boolean> => {
    if (kept && now() < kept.until) return kept.offered;
    const answer = await ask();
    kept = { offered: answer === true, until: now() + (answer === null ? KEEP_FAILURE_MS : KEEP_ANSWER_MS) };
    return kept.offered;
  };
}
