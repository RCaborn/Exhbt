import "server-only";
import { answerKeeper, askSupabaseSettings, type GoogleAnswer } from "./google-login";
import { isSupabaseConfigured } from "./store";

/*
 * The server's side of offering Google (the rules are in lib/google-login.ts). A file of its own, marked server only,
 * because it reads the Worker's settings at run time. The browser never decides: the deploy builds without the public
 * Supabase values, so browser code can't see them.
 */
const keeper = answerKeeper();

/**
 * What this server last heard from Supabase's own settings about the Google provider: "on", "off", or "no answer" (a
 * failure, kept for KEEP_FAILURE_MS). A server with Supabase not set up never asks, and says "no answer" too. The
 * settings are read as supabaseServer() reads them (lib/auth.ts), on each request, so switching Google on or off in
 * Supabase shows within KEEP_ANSWER_MS, with no deploy. A stranger may be handed a copy of the page up to ten minutes
 * older than that (decision 0064). /api/health reports it as `googleAnswer`.
 */
export async function googleLoginAnswer(): Promise<GoogleAnswer> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!isSupabaseConfigured() || !url || !key) return "no answer";
  return keeper.answer(() => askSupabaseSettings(url, key));
}

/**
 * Whether the log-in pages offer Google now: only when Supabase is set up and what this server last heard is "on".
 * Any failure counts as no. /api/health reports it as `google`.
 */
export async function googleLoginOffered(): Promise<boolean> {
  return (await googleLoginAnswer()) === "on";
}

/** Whether Supabase was asked and didn't answer, so a page without the button may be wrong. <NoCopy /> says so on the page. */
export async function googleLoginUnsure(): Promise<boolean> {
  return isSupabaseConfigured() && (await googleLoginAnswer()) === "no answer";
}
