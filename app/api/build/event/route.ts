import { NextResponse } from "next/server";
import { callerIpHash } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { allowView } from "@/lib/page-views";
import { START_EVENTS_PER_MINUTE, StartEventSchema } from "@/lib/start-events";
import { startOpen } from "@/lib/start-switch-server";
import { getStore } from "@/lib/store";

const answer = (status: number) => new NextResponse(null, { status, headers: { "cache-control": "no-store" } });

/** Counts one step of the start for the person signed in: a StartEvent (lib/start-events.ts), and nothing else. 204 when it is kept. */
export async function POST(req: Request) {
  if (!(await startOpen())) return answer(404);
  const user = await getCurrentUser();
  if (!user) return answer(401);
  // In this process's memory only, as page views are limited (app/api/pv/route.ts).
  if (!allowView(`build:${await callerIpHash()}`, START_EVENTS_PER_MINUTE)) return answer(429);
  const parsed = StartEventSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return answer(400);
  const { name, ...props } = parsed.data;
  await getStore().logEvent(name, user.id, props);
  return answer(204);
}
