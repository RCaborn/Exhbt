import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/store";
import { THEMES_COOKIE } from "@/lib/themes-switch";

export const dynamic = "force-dynamic";

/** Later than any account, so every one is an existing one. */
const NEVER = "9999-12-31";

/**
 * Development only: stands in for the runtime variable EXHBT_THEMES and for THEMES_FROM, for this browser alone, so each
 * browser test has its own setting and a failed test cannot leave one behind for the next.
 *   /dev/themes?set=on                    the new themes on, and every account an existing one
 *   /dev/themes?set=on&from=2020-01-01    on, and every account a new one (they are all made when the server starts)
 *   /dev/themes?set=off                   off
 * It sets the cookie lib/themes-switch.ts reads in development and sends the browser to /portfolio.
 * Disabled with Supabase or in production, like /dev/portfolio-kind.
 */
export async function GET(req: NextRequest) {
  if (isSupabaseConfigured() || process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });
  const set = req.nextUrl.searchParams.get("set");
  const from = req.nextUrl.searchParams.get("from") ?? "";
  if ((set !== "on" && set !== "off") || (from && !/^\d{4}-\d\d-\d\d$/.test(from))) return new NextResponse("Say set=on or set=off, and from=2020-01-01 for a day", { status: 400 });
  const res = NextResponse.redirect(new URL("/portfolio", req.url), 307);
  res.cookies.set(THEMES_COOKIE, set === "on" ? `on ${from || NEVER}` : "off", { path: "/", sameSite: "lax" });
  return res;
}
