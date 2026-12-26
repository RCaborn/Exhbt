import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { getCurrentUser, safeNext, supabaseServer } from "@/lib/auth";
import { supabaseBusy } from "@/lib/auth-errors";
import { landingAfterSignIn } from "@/lib/landing";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";
import { afterLogIn } from "@/lib/start-landing";
import { recordSender } from "@/lib/affiliates-server";
import { getStore, isSupabaseConfigured } from "@/lib/store";

/**
 * Landing for sign-in links we put in our own emails (see signInLinkFor).
 * Verifies the hashed token, starts the session, attaches the visitor's roadmaps.
 *
 * A link that doesn't verify has been used (a link works once), replaced by a newer one (an account has one working
 * log-in link at a time, so "Email me a link" or the roadmap email's buttons each stop the one before; a sign-up's
 * confirmation is a kind of its own, stopped by a newer one like it, and by the use of either kind), or run out.
 * Someone already logged in in this browser goes on to `next` all the same, as the link would have taken them: the
 * roadmap email's second button after its first, say. Anyone else goes to Log in, with `next` kept, where the notice
 * says what happened and offers a new link. Nothing here looks an address up.
 *
 * When Supabase is busy or out of reach (supabaseBusy: a 429, a 5xx, no answer), whether the link works isn't known:
 * after a 429 nothing was checked, so it is as it was (working, or already used, replaced or run out), and after a 5xx
 * or no answer even that isn't certain. Someone logged in goes on to `next` as before; anyone else goes to Log in with
 * `error=busy`, whose notice says to open the link again in a minute and offers no new one, which would stop this one
 * if it still works.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = (url.searchParams.get("type") ?? "magiclink") as EmailOtpType;
  const landing = landingAfterSignIn("log-in", await portfolioKindForEveryone(), isPhase2Enabled());
  const next = safeNext(url.searchParams.get("next"), landing);

  const user = isSupabaseConfigured() && tokenHash ? await verified(type, tokenHash) : null;
  if (!user || user === "busy") {
    if (await getCurrentUser()) return NextResponse.redirect(new URL(next, url.origin));
    const said = new URLSearchParams({ error: user === "busy" ? "busy" : "link", next });
    // A new account's own link: the next one has to be another of those (confirmLinkFor, lib/auth.ts). Told by `via`,
    // because Supabase calls any link a "signup" one when it is the first to an address it doesn't know.
    if (url.searchParams.get("via") === "signup") said.set("confirm", "1");
    return NextResponse.redirect(new URL(`/login?${said}`, url.origin));
  }

  const store = getStore();
  await store.claimPendingRoadmaps(user.email, user.id);
  const via = url.searchParams.get("via");
  if (via !== "password") {
    const source = via === "signup" || via === "login" ? via : "roadmap_email";
    await store.logEvent("signup_completed", user.id, { via: source });
  }
  const to = await recordSender(user, next);
  return NextResponse.redirect(new URL(await afterLogIn(to, landing, user), url.origin));
}

/**
 * The account the link logs in to, with the session started; "busy" when Supabase was busy or out of reach, so whether
 * the link works isn't known; or null when the link doesn't verify.
 */
async function verified(type: EmailOtpType, tokenHash: string): Promise<{ id: string; email: string; created_at?: string; email_confirmed_at?: string } | "busy" | null> {
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.verifyOtp({ type, token_hash: tokenHash });
  if (supabaseBusy(error)) return "busy";
  const email = data.user?.email;
  return !error && data.user && email ? { id: data.user.id, email, created_at: data.user.created_at, email_confirmed_at: data.user.email_confirmed_at } : null;
}
