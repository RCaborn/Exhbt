import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { isTryPart, passCookie, startPass } from "@/lib/try-first";

/**
 * An admin turns a new part on or off for their own browser (lib/try-first.ts; decision 0054). Anyone else gets the plain
 * 404 of a route that was never there, and no cookie.
 *
 * A form post with `part`, one of TRY_PARTS, and `on`, "1" or "0". It answers by sending the browser back to that part on
 * /admin/try, so the next Tab is the button just pressed.
 */
export async function POST(req: NextRequest) {
  if (!(await isAdmin(await getCurrentUser()))) return new NextResponse("Not found", { status: 404 });
  const form = await req.formData().catch(() => null);
  const part = form?.get("part");
  const on = form?.get("on");
  if (!isTryPart(part) || (on !== "1" && on !== "0")) return new NextResponse("Say which part, and on=1 or on=0", { status: 400 });
  const res = NextResponse.redirect(new URL(`/admin/try#try-${part}`, req.url), 303);
  // Turned off, it has no time left, which deletes it.
  res.cookies.set(on === "1" ? passCookie(await startPass()) : passCookie("", 0));
  return res;
}
