/**
 * What the app's own database client sends, for e2e/storable.spec.ts, which runs this in a process of its own with
 * made-up settings. `fetch` is stood in for, so nothing leaves it. Prints the bodies of two writes.
 */
const row = { id: "l", user_id: "u", collection_slug: "lloyds", company: "Lloyds", role_title: "Analyst", status: "live", intro: "The intro they have", ranking: [], pinned_exhbt_ids: [], view_count: 0, created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z" };
const sent: unknown[] = [];
globalThis.fetch = (async (_: unknown, init: RequestInit = {}) => {
  const reads = (init.method ?? "GET") === "GET";
  if (!reads) sent.push(JSON.parse(String(init.body)));
  return new Response(JSON.stringify(reads ? row : [row]), { headers: { "content-type": "application/json" } });
}) as typeof fetch;

const { getStore, supabaseAdmin } = await import("../../lib/store");
await supabaseAdmin().from("profiles").update({ headline: "Clinic data 📈".slice(0, -1), about: { lines: ["a\u0000b"] } }).eq("id", "x");
await getStore().updateJobLink("l", "u", { status: "off", intro: undefined });
console.log(JSON.stringify(sent));
