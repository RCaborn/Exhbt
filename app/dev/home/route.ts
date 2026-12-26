import { NextResponse, type NextRequest } from "next/server";
import { HOME_COOKIE, isHomeSwitch } from "@/lib/home-switch";
import { PLANETS_COOKIE } from "@/lib/planets-switch";
import { safeNext } from "@/lib/safe-next";
import { isSupabaseConfigured } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Development only: stands in for the runtime variable EXHBT_HOME, for this browser alone, as /dev/start does for the start's.
 *   /dev/home?switch=on | off   and &next=/where to go to a page after (else /)
 *   /dev/home?planets=on | off  the same for EXHBT_PLANETS, Home's first screen of planets, with nothing else to wait for
 * Disabled with Supabase or in production.
 */
export async function GET(req: NextRequest) {
  if (isSupabaseConfigured() || process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });
  const planets = req.nextUrl.searchParams.get("planets"), to = planets ?? req.nextUrl.searchParams.get("switch");
  if (!isHomeSwitch(to)) return new NextResponse("Say switch or planets, and on or off", { status: 400 });
  const res = NextResponse.redirect(new URL(safeNext(req.nextUrl.searchParams.get("next"), "/"), req.url), 307);
  res.cookies.set(planets === null ? HOME_COOKIE : PLANETS_COOKIE, to, { path: "/", sameSite: "lax" });
  return res;
}
