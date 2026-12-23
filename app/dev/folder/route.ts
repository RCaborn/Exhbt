import { NextResponse, type NextRequest } from "next/server";
import { markSteps, numbersLeft } from "@/app/(app)/exhbts/[id]/actions";
import { START_FROM_FOLDER } from "@/lib/add-exhbt";
import { getCurrentUser } from "@/lib/auth";
import { FOLDER_COOKIE, isFolderSwitch } from "@/lib/folder/switch";
import { safeNext } from "@/lib/safe-next";
import { getStore, isSupabaseConfigured } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Development only: stands in for the runtime variable EXHBT_FOLDER, for this browser alone, as /dev/start does for the
 * start's.
 *   /dev/folder?set=off | quiet | on   and &next=/where to go to a page after (else the folder page)
 * and, for the specs, what the drafting page asks the server with no screen, as whoever is signed in:
 *   POST /dev/folder { mark: { id, steps, mine } } | { left: id }   the action's own answer
 *   POST /dev/folder { doc: id }                                    their own project as it is stored, or null
 * Disabled with Supabase or in production.
 */
const notHere = () => isSupabaseConfigured() || process.env.NODE_ENV === "production";

export async function GET(req: NextRequest) {
  if (notHere()) return new NextResponse("Not found", { status: 404 });
  const to = req.nextUrl.searchParams.get("set");
  if (!isFolderSwitch(to)) return new NextResponse("Say set=off, set=quiet or set=on", { status: 400 });
  const res = NextResponse.redirect(new URL(safeNext(req.nextUrl.searchParams.get("next"), START_FROM_FOLDER), req.url), 307);
  res.cookies.set(FOLDER_COOKIE, to, { path: "/", sameSite: "lax" });
  return res;
}

export async function POST(req: NextRequest) {
  if (notHere()) return new NextResponse("Not found", { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { mark?: { id: string; steps: string[]; mine: number[] }; left?: string; doc?: string };
  if (body.mark) return NextResponse.json(await markSteps(body.mark.id, body.mark.steps, body.mark.mine));
  if (body.left !== undefined) return NextResponse.json({ left: await numbersLeft(body.left) });
  const [user, project] = await Promise.all([getCurrentUser(), getStore().getExhbt(body.doc ?? "")]);
  return NextResponse.json({ doc: project && user?.id === project.userId ? project.doc : null });
}
