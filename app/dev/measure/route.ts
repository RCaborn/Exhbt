import { NextResponse, type NextRequest } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod/v4";
import { AIFailure, structuredCall } from "@/lib/ai/call";
import { AI_MODEL } from "@/lib/ai/model";
import { getCurrentUser } from "@/lib/auth";
import { outbox } from "@/lib/email/send";
import type { Plan } from "@/lib/entitlements";
import { afterPublish } from "@/lib/publish-follow-up";
import { emptyDoc, text } from "@/lib/exhbt/blocks";
import { getStore, isSupabaseConfigured, memorySnapshot, setPlanForDevelopment } from "@/lib/store";

/** A service that never answers: no request leaves this machine, and the call ends only when it is stopped. */
const NO_ANSWER: typeof fetch = (_url, init) =>
  new Promise((_, stop) => {
    const signal = init?.signal;
    if (signal?.aborted) return stop(signal.reason);
    signal?.addEventListener("abort", () => stop(signal.reason), { once: true });
  });

/**
 * Development and tests only (no Supabase, not production), for the publish numbers and the first-publish email:
 *   /dev/measure?events=<name>   the signed-in person's events of that name, with their props
 *   /dev/measure?calls=<step>    how many answered AI calls of that step the signed-in person has made
 *   /dev/measure?hold=<minutes>  leaves the signed-in person's place to draft held, as a request cut off that long ago would
 *                                (takeDraftPlace, lib/drafting.ts)
 *   /dev/measure?slow=<ms>       a call through structuredCall to a service that never answers, given that long in all and two
 *                                more tries: the reason it gave up and how long it took
 *   /dev/measure?gate=<plan>&tag=<tag>  runs the after-publish step (the event and the email) for a new person's first exhbt on
 *                                that plan, which the publish action never reaches on Free: how many exhbt_published events
 *                                and first-publish emails came of it
 *   /dev/measure?claim=<tag>     asks for the first-publish claim ten times at once for one new person: how many won
 *   /dev/measure?race=<tag>      one new person with two exhbts, both published, then the after-publish step run for both at
 *                                the same moment with the same list read before (as two tabs would): how many exhbt_published
 *                                events, first-publish claims and emails came of it
 *   /dev/measure?seed=<tag>      five accounts: one with a draft only, one with one exhbt published, one with two published,
 *                                one with an exhbt published then unpublished beside a draft, and one with no exhbt at all;
 *                                returns the addresses
 * The e2e reads N1 and N2 before and after, because the in-memory store is shared by the whole run.
 */
export async function GET(req: NextRequest) {
  if (isSupabaseConfigured() || process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });
  const url = new URL(req.url);
  const store = getStore();

  const name = url.searchParams.get("events");
  if (name) {
    const user = await getCurrentUser();
    if (!user) return new NextResponse("Sign in first", { status: 401 });
    const mine = (memorySnapshot()?.events ?? []).filter((e) => e.name === name && e.userId === user.id);
    return NextResponse.json({ events: mine.map((e) => ({ name: e.name, props: e.props })) });
  }

  const slow = url.searchParams.get("slow");
  if (slow) {
    const began = Date.now();
    const reason = await structuredCall({
      feature: "exhbt_draft",
      client: new Anthropic({ apiKey: "none", fetch: NO_ANSWER }),
      request: { model: AI_MODEL, max_tokens: 100, output_config: { effort: "low", format: { type: "json_schema", schema: {} } }, system: "", messages: [{ role: "user", content: "" }] },
      schema: z.unknown(),
      limits: { timeout: Math.min(5_000, Math.max(50, Number(slow) || 0)), maxRetries: 2 },
    }).then(
      () => "answered",
      (e) => (e instanceof AIFailure ? e.reason : String(e)),
    );
    return NextResponse.json({ reason, ms: Date.now() - began });
  }

  const calls = url.searchParams.get("calls");
  const hold = url.searchParams.get("hold");
  if (calls !== null || hold !== null) {
    const user = await getCurrentUser();
    if (!user) return new NextResponse("Sign in first", { status: 401 });
    const mem = memorySnapshot()!;
    if (calls !== null) return NextResponse.json({ calls: mem.aiCalls.filter((c) => c.userId === user.id && c.step === calls).length });
    mem.events.push({ name: "exhbt_draft_running", userId: user.id, props: { claim: crypto.randomUUID() }, at: new Date(Date.now() - Number(hold) * 60_000).toISOString() });
    return NextResponse.json({ ok: true });
  }

  const gate = url.searchParams.get("gate") as Plan | null;
  if (gate) {
    const clean = (url.searchParams.get("tag") ?? "x").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24) || "x";
    const email = `gate-${gate}-${clean}@example.com`;
    const userId = `dev-${email}`;
    const id = await store.createExhbt(userId, { ...emptyDoc(), title: "Gate check", gap: text("A question") });
    await store.publishExhbt(id, userId, "gate-check", { unchecked: true });
    await afterPublish({ userId, email, exhbtId: id, slug: "gate-check", portfolioBase: "http://localhost/p/gate", plan: gate, before: [], origin: "http://localhost" });
    const events = (memorySnapshot()?.events ?? []).filter((e) => e.userId === userId);
    return NextResponse.json({
      published: events.filter((e) => e.name === "exhbt_published").length,
      claims: events.filter((e) => e.name === "first_publish_emailed").length,
      emails: outbox().filter((m) => m.to === email).length,
    });
  }

  const raceTag = url.searchParams.get("race");
  if (raceTag) {
    const clean = raceTag.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24) || "x";
    const email = `dev-race-${clean}@example.com`;
    const userId = `dev-${email}`;
    const a = await store.createExhbt(userId, { ...emptyDoc(), title: "Race a", gap: text("A question") });
    const b = await store.createExhbt(userId, { ...emptyDoc(), title: "Race b", gap: text("A question") });
    // Both presses read the person's exhbts before either publish lands, so neither sees the other: only the claim can tell them apart.
    const before = await store.listExhbts(userId);
    await store.publishExhbt(a, userId, "race-a", { unchecked: true });
    await store.publishExhbt(b, userId, "race-b", { unchecked: true });
    const base = { userId, email, portfolioBase: "http://localhost/p/race", plan: "premium" as Plan, before, origin: "http://localhost" };
    await Promise.all([afterPublish({ ...base, exhbtId: a, slug: "race-a" }), afterPublish({ ...base, exhbtId: b, slug: "race-b" })]);
    const events = (memorySnapshot()?.events ?? []).filter((e) => e.userId === userId);
    return NextResponse.json({
      published: events.filter((e) => e.name === "exhbt_published").length,
      claims: events.filter((e) => e.name === "first_publish_emailed").length,
      emails: outbox().filter((m) => m.to === email).length,
    });
  }

  const claimTag = url.searchParams.get("claim");
  if (claimTag) {
    const userId = `dev-claim-${claimTag.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24)}@example.com`;
    const results = await Promise.all(Array.from({ length: 10 }, () => store.claimEventOnce("first_publish_emailed", userId)));
    return NextResponse.json({ winners: results.filter(Boolean).length });
  }

  const tag = url.searchParams.get("seed");
  if (!tag) return new NextResponse("Say events=<name>, calls=<step>, hold=<minutes>, slow=<ms>, gate=<plan>&tag=<tag>, race=<tag>, claim=<tag> or seed=<tag>", { status: 400 });
  const clean = tag.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24) || "x";
  const emails = ["none", "one", "two", "gone"].map((k) => `pub-${clean}-${k}@example.com`);
  const [none, one, two, gone] = emails.map((e) => `dev-${e}`) as [string, string, string, string];
  const make = async (userId: string, title: string, publish: boolean) => {
    const id = await store.createExhbt(userId, { ...emptyDoc(), title, gap: text("A question") });
    if (publish) await store.publishExhbt(id, userId, `s-${id.slice(0, 8)}`, { unchecked: true });
    return id;
  };
  await store.logEvent("signup_completed", none, { via: "seed" });
  // An account with no exhbt at all (a plan row is how the in-memory store knows a person exists).
  setPlanForDevelopment(`dev-pub-${clean}-bare@example.com`, "free");
  await make(none, "Draft only", false);
  await make(one, "Published once", true);
  await make(two, "First of two", true);
  await make(two, "Second of two", true);
  // Published, then taken down: it still counts, and so does the person.
  const down = await make(gone, "Taken down", true);
  await store.unpublishExhbt(down, gone);
  await make(gone, "Never published", false);
  return NextResponse.json({ ok: true, emails });
}
