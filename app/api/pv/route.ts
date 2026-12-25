import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { runInBackground } from "@/lib/background";
import { APEX } from "@/lib/hosts";
import { saysTheyAre } from "@/lib/opened/visitor";
import { pressFrom, viewFrom, type Sent } from "@/lib/page-counts";
import { allowView, asksNotToBeCounted, isBot } from "@/lib/page-views";
import { shortBody } from "@/lib/short-body";
import { getStore, isSupabaseConfigured } from "@/lib/store";

/**
 * Records one anonymous page view, or one press that leads to our other host (decisions 0021 and 0061). Called by the
 * script every page has (components/site/count.ts), including from a person's portfolio host, which posts here
 * on the main site because that host serves no API. Always answers 204 and says nothing about
 * why a view was not counted.
 *
 * Nothing about the visitor is stored: not the IP, the user agent, a cookie or the signed-in
 * account. The connection address is used only as a key in a per-minute counter in this
 * process's memory, to stop one connection filling the table. On the app's host the log-in cookie comes along by itself:
 * it is read only to leave an admin's own views out, and is never written down.
 */
const done = () => new NextResponse(null, { status: 204 });

export async function POST(req: NextRequest) {
  if (isBot(req.headers.get("user-agent")) || asksNotToBeCounted(req.headers)) return done();

  // The page's own origin tells us which host it was on, and keeps other sites from posting here.
  let origin: URL;
  try {
    origin = new URL(req.headers.get("origin") ?? "");
  } catch {
    return done();
  }
  const ownHost = req.headers.get("host") ?? "";
  const originHost = origin.host.toLowerCase();
  const bare = originHost.replace(/:\d+$/, "");
  if (originHost !== ownHost.toLowerCase() && bare !== APEX && !bare.endsWith(`.${APEX}`) && !bare.endsWith(".localhost")) return done();

  const key = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const limit = Number(process.env.EXHBT_PV_PER_MINUTE) || 60;
  if (!allowView(key, limit)) return done();

  let sent: Sent;
  try {
    sent = Object(JSON.parse((await shortBody(req)) ?? "")) as Sent;
  } catch {
    return done();
  }
  const press = sent.t === undefined ? null : pressFrom(sent, bare);
  const view = sent.t === undefined ? viewFrom(sent, bare) : null;
  if (!press && !view) return done();

  // Whose log-in the browser holds, read without checking it: it can only stop a count (lib/opened/visitor.ts).
  const who = isSupabaseConfigured() ? await saysTheyAre(req.cookies.getAll(), process.env.NEXT_PUBLIC_SUPABASE_URL!) : ((await getCurrentUser())?.id ?? null);
  runInBackground(
    (async () => {
      const store = getStore();
      if (who && (await store.isAdmin(who).catch(() => false))) return;
      if (press) await store.logEvent("page_next", null, press);
      else await store.logEvent("page_view", null, view!);
    })(),
  );
  return done();
}
