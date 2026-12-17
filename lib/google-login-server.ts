import "server-only";
import { answerKeeper, askSupabaseSettings } from "./google-login";
import { isSupabaseConfigured } from "./store";

/*
 * The server's side of offering Google (the rules are in lib/google-login.ts). A file of its own, marked server only,
 * because it reads the Worker's settings at run time. The browser never decides: the deploy builds without the public
 * Supabase values, so browser code can't see them.
 */
const keeper = answerKeeper();

/**
 * Whether the log-in pages offer Google now: only when Supabase is set up and its own settings say the Google provider
 * is on. The settings are read as supabaseServer() reads them (lib/auth.ts), on each request, so switching Google on
 * or off in Supabase shows within KEEP_ANSWER_MS, with no deploy. Any failure counts as no. /api/health reports it
 * as `google`.
 */
export async function googleLoginOffered(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!isSupabaseConfigured() || !url || !key) return false;
  return keeper(() => askSupabaseSettings(url, key));
}
