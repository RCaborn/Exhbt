import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { runInBackground } from "@/lib/background";
import { recordOpening } from "@/lib/opened/server";
import { isMachine, linkFrom } from "@/lib/opened/visit";
import { saysTheyAre } from "@/lib/opened/visitor";
import { allowView, asksNotToBeCounted } from "@/lib/page-views";
import { isSupabaseConfigured } from "@/lib/store";

/**
 * Somebody has had a job link's page on their screen (decision 0059). The page's own beacon posts here
 * (public/opened.js), to the app's host, because the app's log-in cookie comes along there: a
 * person's address and the app's are one site to a browser, and an owner's own openings are left out. Always answers 204 and
 * never says why one wasn't counted.
 *
 * Nothing about the visitor is stored. The connection address is only a key in a per-minute counter in this process's memory.
 */
const done = () => new NextResponse(null, { status: 204 });
const PER_MINUTE = 10;

/** The body, or null for one longer than ours ever is. No more of it is read than shows that. */
async function shortBody(req: NextRequest): Promise<string | null> {
  const from = req.body?.getReader();
  const read = new TextDecoder();
  let text = "";
  for (;;) {
    const next = await from?.read();
    if (!next || next.done) return text;
    text += read.decode(next.value, { stream: true });
    if (text.length > 1_000) {
      void from!.cancel().catch(() => {});
      return null;
    }
  }
}

export async function POST(req: NextRequest) {
  const h = req.headers;
  if (isMachine(h.get("user-agent")) || h.get("sec-fetch-site") === "cross-site" || asksNotToBeCounted(h)) return done();
  const from = h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!allowView(`opened ${from}`, Number(process.env.EXHBT_OPENED_PER_MINUTE) || PER_MINUTE)) return done();
  let path: unknown;
  try {
    path = (JSON.parse((await shortBody(req)) ?? "") as { p?: unknown }).p;
  } catch {
    return done();
  }
  const link = linkFrom(h.get("origin"), h.get("host"), path);
  if (!link) return done();

  const visitor = isSupabaseConfigured() ? await saysTheyAre(req.cookies.getAll(), process.env.NEXT_PUBLIC_SUPABASE_URL!) : ((await getCurrentUser())?.id ?? null);
  runInBackground(recordOpening(link, visitor));
  return done();
}
