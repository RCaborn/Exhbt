import { NextResponse, type NextRequest } from "next/server";
import { safeNext, supabaseServer } from "@/lib/auth";
import { landingAfterSignIn } from "@/lib/landing";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";
import { recordReferralFromCookie } from "@/lib/referrals";
import { keepRoadmapFor } from "@/lib/roadmap-keep";
import { getStore } from "@/lib/store";

/**
 * Supabase magic-link landing: exchange the code, attach any pending roadmap, continue. Google sign-in lands here too,
 * in the browser that started it, so a roadmap `next` goes back to, made signed out here, goes with the account first
 * (keepRoadmapFor). Today only Google lands here (the emails' links go to /auth/confirm), so a failure goes to Log in
 * as `error=google`, with `next` kept: Log in's notice for a link that no longer works would not be true of it.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"), landingAfterSignIn("log-in", await portfolioKindForEveryone(), isPhase2Enabled()));
  const failed = () => NextResponse.redirect(new URL(`/login?${new URLSearchParams({ error: "google", next })}`, url.origin));
  if (!code) return failed();

  const sb = await supabaseServer();
  const { data, error } = await sb.auth.exchangeCodeForSession(code);
  if (error || !data.user?.email) return failed();

  const store = getStore();
  await keepRoadmapFor(data.user.email, next, data.user.id);
  await store.claimPendingRoadmaps(data.user.email, data.user.id);
  await store.logEvent("signup_completed", data.user.id);
  await recordReferralFromCookie(data.user.id, data.user.created_at ?? null);
  return NextResponse.redirect(new URL(next, url.origin));
}
