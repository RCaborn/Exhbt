import { combineChunks, stringFromBase64URL } from "@supabase/ssr";

/**
 * Who this browser says is logged in, read from the app's own log-in cookie without asking Supabase (decision 0059).
 * ONLY to leave an owner's openings out: nothing here is checked, so it never lets anybody see or do anything.
 *
 * Asking would be worse at this one job. A log-in is renewed every hour, so an owner who comes back after lunch holds an old
 * one: Supabase would renew it in an answer to a page that may already be closed, and if it couldn't be reached the owner would
 * be counted as somebody else. An old log-in still says whose browser it is, and logging out takes the cookie away.
 */
export async function saysTheyAre(cookies: readonly { name: string; value: string }[], supabaseUrl: string): Promise<string | null> {
  try {
    const key = `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`;
    const kept = await combineChunks(key, (name) => cookies.find((c) => c.name === name)?.value ?? null);
    if (!kept) return null;
    const session = JSON.parse(kept.startsWith("base64-") ? stringFromBase64URL(kept.slice("base64-".length)) : kept) as { access_token: string };
    const { sub } = JSON.parse(stringFromBase64URL(session.access_token.split(".")[1]!)) as { sub?: unknown };
    return typeof sub === "string" ? sub : null;
  } catch {
    return null;
  }
}
