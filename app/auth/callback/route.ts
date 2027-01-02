import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext, supabaseServer } from "@/lib/auth";
import { forgetCodeVerifiers } from "@/lib/google-login";
import { landingAfterSignIn } from "@/lib/landing";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";
import { afterLogIn, googleFailedPath } from "@/lib/start-landing";
import { recordSender } from "@/lib/affiliates-server";
import { keepRoadmapFor } from "@/lib/roadmap-keep";
import { getStore } from "@/lib/store";

/**
 * Supabase magic-link landing: exchange the code, attach any pending roadmap, continue. Google sign-in lands here too,
 * in the browser that started it, so a roadmap `next` goes back to, made signed out here, goes with the account first
 * (keepRoadmapFor). Today only Google lands here (the emails' links go to /auth/confirm), so a failure goes to Log in
 * as `error=google`, with `next` kept: Log in's notice for a link that no longer works would not be true of it.
 *
 * On every way out, with a code or without one (the person turned Google down) and whether the exchange worked or not,
 * it deletes the cookies that held the log-in's one-time code (forgetCodeVerifiers in lib/google-login.ts): Supabase
 * deletes only the one it read, and only when the log-in works.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const landing = landingAfterSignIn("log-in", await portfolioKindForEveryone(), isPhase2Enabled());
  const next = safeNext(url.searchParams.get("next"), landing);
  const user = await loggedIn(url.searchParams.get("code"));
  forgetCodeVerifiers(await cookies());
  if (!user) return NextResponse.redirect(new URL(await googleFailedPath(next), url.origin));

  const store = getStore();
  await keepRoadmapFor(user.email, next, user.id);
  await store.claimPendingRoadmaps(user.email, user.id);
  await store.logEvent("signup_completed", user.id);
  const to = await recordSender(user, next);
  return NextResponse.redirect(new URL(await afterLogIn(to, landing, user), url.origin));
}

/** The account the code logs in to, with the session started; null with no code or when the exchange fails. */
async function loggedIn(code: string | null): Promise<{ id: string; email: string; created_at?: string; email_confirmed_at?: string } | null> {
  if (!code) return null;
  const { data, error } = await (await supabaseServer()).auth.exchangeCodeForSession(code);
  const email = data.user?.email;
  return !error && data.user && email ? { id: data.user.id, email, created_at: data.user.created_at, email_confirmed_at: data.user.email_confirmed_at } : null;
}
