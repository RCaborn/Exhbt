import { NextResponse, type NextRequest } from "next/server";
import { isKept, KEPT_SECONDS } from "@/components/portfolio-editor/bar/strip-cookie";
import { getCurrentUser } from "@/lib/auth";
import { isPhase2Enabled } from "@/lib/site";

/**
 * Keeps what someone put away under the exhbt editor's bar (bar/strip-cookie.ts) for as long as the cookie policy says.
 * The page writes the cookie itself, so it counts at once, but Safari drops a cookie a page wrote after seven days. One
 * the server sends stays. Signed in only, and it holds that person's id, whatever the request says.
 *
 * A form post with `name`, the cookie's. The page reads the cookie, so it is not httpOnly.
 */
export async function POST(req: NextRequest) {
  const user = isPhase2Enabled() ? await getCurrentUser() : null;
  if (!user) return new NextResponse("Not signed in", { status: 401 });
  const name = (await req.formData().catch(() => null))?.get("name");
  if (!isKept(name)) return new NextResponse("Say which cookie", { status: 400 });
  const res = new NextResponse(null, { status: 204 });
  res.cookies.set(name, user.id, { path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: KEPT_SECONDS[name] });
  return res;
}
