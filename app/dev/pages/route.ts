import { NextResponse, type NextRequest } from "next/server";
import { PAGES_COOKIE } from "@/lib/pages-switch-server";
import { isSupabaseConfigured } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Development only: stands in for the runtime variables EXHBT_STORY and EXHBT_TILES, for this browser alone, as /dev/themes
 * does for the themes'.
 *   /dev/pages?set=story | tiles | story.tiles   on for everyone, as far as this browser is told
 *   /dev/pages?set=off                           as the variables say
 * It sends the browser to /portfolio. Disabled with Supabase or in production.
 */
export async function GET(req: NextRequest) {
  if (isSupabaseConfigured() || process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });
  const set = req.nextUrl.searchParams.get("set") ?? "";
  if (!["story", "tiles", "story.tiles", "off"].includes(set)) return new NextResponse("Say set=story, set=tiles, set=story.tiles or set=off", { status: 400 });
  const res = NextResponse.redirect(new URL("/portfolio", req.url), 307);
  res.cookies.set(PAGES_COOKIE, set, { path: "/", sameSite: "lax" });
  return res;
}
