import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { PAYMENTS_DEV_COOKIE } from "@/lib/payments";
import { isSupabaseConfigured } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Development only: closes payments for this browser alone, as the live site is while the Stripe settings are missing
 * or placeholders (lib/stripe.ts paymentsOpen), so the tests can see that site though the test server's settings are
 * set. Each browser test has its own setting, and a failed test cannot leave one behind for the next.
 *   /dev/payments?state=closed   as if nobody could pay
 *   /dev/payments?state=open     back to what the settings say (it cannot open payments the settings keep closed)
 * Then it goes to `next` (the pricing page if none). The app's layout reads the setting when a page is loaded, so a test
 * sets it with a full page load before the pages it looks at. Disabled with Supabase or in production, like
 * /dev/portfolio-kind; and lib/stripe.ts never reads the cookie in production.
 */
export async function GET(req: NextRequest) {
  if (isSupabaseConfigured() || process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });
  const state = req.nextUrl.searchParams.get("state");
  if (state !== "closed" && state !== "open") return new NextResponse("Say state=closed or state=open", { status: 400 });
  const res = NextResponse.redirect(new URL(safeNext(req.nextUrl.searchParams.get("next"), "/pricing"), req.url), 307);
  if (state === "closed") res.cookies.set(PAYMENTS_DEV_COOKIE, "closed", { path: "/", sameSite: "lax" });
  else res.cookies.delete(PAYMENTS_DEV_COOKIE);
  return res;
}
