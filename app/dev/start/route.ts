import { NextResponse, type NextRequest } from "next/server";
import { claimUsername } from "@/app/(app)/portfolio/claim-username";
import { emailStartLink } from "@/app/(start)/build/email-link";
import { saveStart } from "@/app/(start)/build/save-start";
import { safeNext } from "@/lib/safe-next";
import { isStartSwitch, START_COOKIE } from "@/lib/start-switch";
import { isSupabaseConfigured, memorySnapshot } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Development only: stands in for the runtime variable EXHBT_START, for this browser alone, as /dev/portfolio-kind does
 * for the portfolio's.
 *   /dev/start?switch=off | quiet | on   and &next=/where to go to a page after (else /build)
 * and, for the specs, what the start's server actions do, with no screen, as whoever is signed in:
 *   POST /dev/start { save: { name?, aim?, studyLine? } } | { email } | { claim }   the action's own answer
 *   POST /dev/start { events: "build_link_checked" }   every event of that name the store holds: { userId, props }
 * Disabled with Supabase or in production.
 */
const notHere = () => isSupabaseConfigured() || process.env.NODE_ENV === "production";

export async function GET(req: NextRequest) {
  if (notHere()) return new NextResponse("Not found", { status: 404 });
  const to = req.nextUrl.searchParams.get("switch");
  if (!isStartSwitch(to)) return new NextResponse("Say switch=off, switch=quiet or switch=on", { status: 400 });
  const res = NextResponse.redirect(new URL(safeNext(req.nextUrl.searchParams.get("next"), "/build"), req.url), 307);
  res.cookies.set(START_COOKIE, to, { path: "/", sameSite: "lax" });
  return res;
}

export async function POST(req: NextRequest) {
  if (notHere()) return new NextResponse("Not found", { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { save?: unknown; email?: string; claim?: string; events?: string };
  if (body.events !== undefined) {
    return NextResponse.json(memorySnapshot()!.events.filter((e) => e.name === body.events).map(({ userId, props }) => ({ userId, props })));
  }
  if (body.save !== undefined) return NextResponse.json(await saveStart(body.save));
  if (body.email !== undefined) return NextResponse.json(await emailStartLink(body.email));
  const form = new FormData();
  form.set("username", body.claim ?? "");
  return NextResponse.json(await claimUsername(form));
}
