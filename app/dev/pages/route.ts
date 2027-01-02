import { NextResponse, type NextRequest } from "next/server";
import { PAGES_COOKIE } from "@/lib/pages-switch-server";
import { isSupabaseConfigured } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Development only: stands in for the runtime variables EXHBT_STORY, EXHBT_TILES, EXHBT_GRAPHS, EXHBT_REFRESH, EXHBT_OPENED,
 * EXHBT_AFFILIATES, EXHBT_LINES and EXHBT_TRIAL, for this browser alone, as /dev/themes does for the themes'.
 *   /dev/pages?set=story.tiles   any of story, tiles, graphs, refresh, opened, affiliates, lines and trial, joined by full stops: those on for
 *                                everyone, as far as this browser is told, and the rest off
 *   /dev/pages?set=off           all of them off
 * It sends the browser to /portfolio. Disabled with Supabase or in production.
 */
export async function GET(req: NextRequest) {
  if (isSupabaseConfigured() || process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });
  const set = req.nextUrl.searchParams.get("set") ?? "";
  if (set !== "off" && !set.split(".").every((part) => ["story", "tiles", "graphs", "refresh", "opened", "affiliates", "lines", "trial"].includes(part))) return new NextResponse("Say set=off, or any of story, tiles, graphs, refresh, opened, affiliates, lines and trial, joined by full stops", { status: 400 });
  const res = NextResponse.redirect(new URL("/portfolio", req.url), 307);
  res.cookies.set(PAGES_COOKIE, set, { path: "/", sameSite: "lax" });
  return res;
}
