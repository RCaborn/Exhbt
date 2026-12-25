import { NextResponse, type NextRequest } from "next/server";
import { isKept, KEPT_SECONDS, REFRESH_COOKIE, refreshTold } from "@/components/portfolio-editor/bar/strip-cookie";
import { getCurrentUser } from "@/lib/auth";
import { themeById } from "@/lib/every-theme";
import { refreshHere } from "@/lib/pages-here-server";
import { readRefresh } from "@/lib/refresh-note";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";
import { afterLater, UPDATES } from "@/lib/updates";

/**
 * Keeps what someone put away under the exhbt editor's bar (bar/strip-cookie.ts) for as long as the cookie policy says.
 * The page writes the cookie itself, so it counts at once, but Safari drops a cookie a page wrote after seven days. One
 * the server sends stays. Signed in only, and it holds that person's id, whatever the request says.
 *
 * A form post with `name`, the cookie's, and for the refresh's `update`, the one they answered (lib/updates.ts). The page
 * reads the cookie, so it is not httpOnly.
 *
 * With `later`, the day they pressed "Not now", the answer is stored with their page too, for their other browsers
 * (decision 0055). It goes by itself: the editor's own save sends the whole page as this window has it, and a window left
 * open would put an old page back. The reply is the note the page has then.
 */
export async function POST(req: NextRequest) {
  const user = isPhase2Enabled() ? await getCurrentUser() : null;
  if (!user) return new NextResponse("Not signed in", { status: 401 });
  const said = await req.formData().catch(() => null);
  const name = said?.get("name");
  if (!isKept(name)) return new NextResponse("Say which cookie", { status: 400 });
  let value = user.id;
  let body: { refresh: unknown } | null = null;
  if (name === REFRESH_COOKIE) {
    const update = UPDATES.find((u) => u.id === said?.get("update"));
    if (!update || !(await refreshHere())) return new NextResponse("Say which cookie", { status: 400 });
    value = refreshTold(update.id, user.id);
    if (said?.has("later")) {
      const note = readRefresh({ on: said.get("later"), said: "later" });
      if (!note) return new NextResponse("Say which day", { status: 400 });
      const has = await getStore().answerRefresh(user.id, ({ note: stored, look }) => afterLater({ note: stored, look: themeById(look)?.id ?? null }, note.on));
      body = { refresh: has ?? null };
    }
  }
  const res = body ? NextResponse.json(body) : new NextResponse(null, { status: 204 });
  res.cookies.set(name, value, { path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: KEPT_SECONDS[name] });
  return res;
}
