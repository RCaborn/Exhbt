import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { hourOf } from "@/lib/page-counts";
import { getStore, isSupabaseConfigured, memorySnapshot, type AICall, type EventName } from "@/lib/store";

/**
 * Development and tests only (no Supabase, not production): usage events, AI calls and roadmaps' IP hashes as the
 * in-memory store holds them, for e2e/account-delete.spec.ts, e2e/phase2-hardening.spec.ts and e2e/ip-hashes.spec.ts.
 * Everything added carries the tag, so a test finds its own in the store the whole run shares, even after the account
 * and its user id have gone.
 *   POST /dev/events  { tag, events?: [{ name, props?, hoursAgo?, mine? }], aiCalls?: [{ step, mine? }], roadmaps?: [{ ipHash, hoursAgo?, mine? }] }
 *                     adds each, as the signed-in person where `mine` is true (else no one), `hoursAgo` hours back
 *   GET  /dev/events?tag=<tag>  what carries the tag now: events (name, userId, props, at), AI calls (userId, step) and
 *                               roadmaps (ipHash, createdAt)
 *   GET  /dev/events?pages=<ISO time>  every page view and press kept since then, whoever's, for e2e/page-counts.spec.ts
 *   GET  /dev/events?signups=<page>  the new accounts that came by a landing page (landing_signup), for e2e/landings.spec.ts
 */

type Seed = {
  tag?: unknown;
  events?: { name: EventName; props?: Record<string, unknown>; hoursAgo?: number; mine?: boolean }[];
  aiCalls?: { step: AICall["step"]; mine?: boolean }[];
  roadmaps?: { ipHash: string; hoursAgo?: number; mine?: boolean }[];
};

const notHere = () => isSupabaseConfigured() || process.env.NODE_ENV === "production";
const ago = (hours = 0) => new Date(Date.now() - hours * 3_600_000).toISOString();
/** An AI call has no props, so its model carries the tag. */
const seedModel = (tag: string) => `seed-${tag}`;

export async function POST(req: NextRequest) {
  if (notHere()) return new NextResponse("Not found", { status: 404 });
  const body = (await req.json().catch(() => ({}))) as Seed;
  const tag = typeof body.tag === "string" ? body.tag.slice(0, 64) : "";
  if (!tag) return new NextResponse("Say a tag", { status: 400 });
  const user = await getCurrentUser();
  if ([...(body.events ?? []), ...(body.aiCalls ?? []), ...(body.roadmaps ?? [])].some((x) => x.mine) && !user) return new NextResponse("Sign in first", { status: 401 });
  const store = getStore();
  const mem = memorySnapshot()!;
  // Straight into the store's lists, with their times set back: logEvent would stamp them now.
  for (const e of body.events ?? []) mem.events.push({ name: e.name, userId: e.mine ? user!.id : null, props: { ...e.props, tag }, at: ago(e.hoursAgo) });
  for (const c of body.aiCalls ?? []) {
    mem.aiCalls.push({ userId: c.mine ? user!.id : null, step: c.step, model: seedModel(tag), inputTokens: 100, outputTokens: 20, costUsd: 0.001, at: ago() });
  }
  for (const [i, r] of (body.roadmaps ?? []).entries()) {
    const id = await store.createRoadmap({ email: null, input: { targetRole: "Seeded role" } as never, inputHash: `seed-${tag}-${i}`, ipHash: r.ipHash });
    const made = mem.roadmaps.get(id)!;
    made.createdAt = ago(r.hoursAgo);
    if (r.mine) made.userId = user!.id;
  }
  return NextResponse.json({ ok: true });
}

export async function GET(req: NextRequest) {
  if (notHere()) return new NextResponse("Not found", { status: 404 });
  const ask = new URL(req.url).searchParams, landing = ask.get("signups");
  if (landing) {
    getStore();
    return NextResponse.json(memorySnapshot()!.events.filter((e) => e.name === "landing_signup" && e.props.page === landing));
  }
  const since = ask.get("pages");
  if (since) {
    getStore();
    const rows = memorySnapshot()!.events.filter((e) => (e.name === "page_view" || e.name === "page_next") && e.at >= hourOf(since));
    return NextResponse.json(rows.map((e) => ({ name: e.name, userId: e.userId, props: e.props, at: e.at })));
  }
  const tag = new URL(req.url).searchParams.get("tag");
  if (!tag) return new NextResponse("Say tag=<tag>", { status: 400 });
  getStore();
  const mem = memorySnapshot()!;
  return NextResponse.json({
    events: mem.events.filter((e) => e.props.tag === tag).map((e) => ({ name: e.name, userId: e.userId, props: e.props, at: e.at })),
    aiCalls: mem.aiCalls.filter((c) => c.model === seedModel(tag)).map((c) => ({ userId: c.userId, step: c.step })),
    roadmaps: [...mem.roadmaps.values()].filter((r) => r.inputHash.startsWith(`seed-${tag}-`)).map((r) => ({ ipHash: r.ipHash, createdAt: r.createdAt })),
  });
}
