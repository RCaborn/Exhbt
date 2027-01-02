import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { TRIAL_PLAN } from "@/lib/entitlements";
import { isSupabaseConfigured, setTrialForDevelopment } from "@/lib/store";
import { trialEnd } from "@/lib/trial";

export const dynamic = "force-dynamic";

const DAY = 86_400_000;

/**
 * Development only: moves the signed-in person's free trial (decision 0069) in time, since nobody can wait a week for a test.
 *   /dev/trial?state=running   one started now, to its full end
 *   /dev/trial?state=ended     one that began nine days ago and is over
 *   /dev/trial?state=none      none, as if they had never had one
 * Then it goes to `next` (Billing if none). Disabled with Supabase or in production.
 */
export async function GET(req: NextRequest) {
  if (isSupabaseConfigured() || process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });
  const state = req.nextUrl.searchParams.get("state");
  if (state !== "running" && state !== "ended" && state !== "none") return new NextResponse("Say state=running, state=ended or state=none", { status: 400 });
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Sign in first", { status: 401 });
  const began = state === "ended" ? Date.now() - 9 * DAY : Date.now();
  setTrialForDevelopment(user.id, state === "none" ? null : { plan: TRIAL_PLAN, startedAt: new Date(began).toISOString(), endsAt: trialEnd(began) });
  return NextResponse.redirect(new URL(safeNext(req.nextUrl.searchParams.get("next"), "/account/billing"), req.url), 307);
}
