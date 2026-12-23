import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { isPassPart, isTryPart, passCookie, passFor, TRY_OWN_COOKIE, withPart } from "@/lib/try-first";

const DAYS_30 = 60 * 60 * 24 * 30;

/**
 * An admin turns a new part on or off for themselves, in this browser (lib/try-first.ts; decision 0054). Anyone else gets
 * a 404 and no cookie. The start and the new Home get a pass each, good for a day. For any other part the cookie decides nothing by itself:
 * it counts only while the person signed in is an admin, as /api/portfolio/editor keeps their choice of editor.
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
  // With nothing left to remember a cookie has no time left either, which deletes it.
  if (isPassPart(part)) {
    res.cookies.set(on === "1" ? passCookie(await passFor(part), undefined, part) : passCookie("", 0, part));
    return res;
  }
  const value = withPart(req.cookies.get(TRY_OWN_COOKIE)?.value, part, on === "1");
  res.cookies.set(TRY_OWN_COOKIE, value, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: value ? DAYS_30 : 0 });
  return res;
}
