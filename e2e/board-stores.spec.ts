import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import type * as Admin from "../lib/admin-supabase";
import type * as Store from "../lib/store";

// The admin board's reads from the live kind of database (decision 0061): the real client over a stand-in for its answers,
// so what is asked for and what is made of it are both seen. The in-memory store is read by e2e/board.spec.ts.

/** The module is server-only, so that marker is answered before it is loaded, as e2e/graphs-stores.ts does. */
const marker = require.resolve("server-only");
require.cache[marker] = { id: marker, filename: marker, loaded: true, exports: {}, children: [], paths: [] } as unknown as NodeJS.Module;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { sbAdminAccounts, sbAdminRows } = require("../lib/admin-supabase") as typeof Admin;

function database(answers: Record<string, unknown[]>) {
  const asked: URL[] = [];
  const fetch = async (at: RequestInfo | URL) => {
    const url = new URL(String(at instanceof Request ? at.url : at));
    asked.push(url);
    const rows = answers[url.pathname.split("/").at(-1)!] ?? [];
    return new Response(JSON.stringify(rows), { headers: { "content-type": "application/json", "content-range": `0-${Math.max(0, rows.length - 1)}/${rows.length}` } });
  };
  return { db: createClient("http://database.invalid", "key", { global: { fetch } }), asked };
}

test("the look each account chose and its last answer to a new one, and nobody's name with them", async () => {
  const { db, asked } = database({ profiles: [{ portfolio_theme: "plate", said: "used" }, { portfolio_theme: null, said: null }, { portfolio_theme: "plate", said: "something else" }] });
  const { rows } = await sbAdminRows(db as never, "looks", null);
  expect(rows).toEqual([{ themeId: "plate", refresh: "used" }, { themeId: null, refresh: null }, { themeId: "plate", refresh: null }]);
  expect(asked[0]!.searchParams.get("select")).toBe("portfolio_theme,said:portfolio_layout->refresh->>said");
});

test("a project's layout comes without the project, and whether a build ended in one without the rest of the event", async () => {
  const { db, asked } = database({
    exhbts: [{ id: "x", user_id: "a", status: "draft", created_at: "2026-12-20T10:00:00Z", published_at: null, format: "essay" }],
    events: [{ name: "build_done", user_id: "a", created_at: "2026-12-20T10:00:00Z", cached: null, project: "true", reason: null, tin: null, tout: null }, { name: "build_done", user_id: "b", created_at: "2026-12-20T10:00:00Z", cached: null, project: "false", reason: null, tin: null, tout: null }],
  });
  expect((await sbAdminRows(db as never, "exhbts", null)).rows).toEqual([{ id: "x", userId: "a", status: "draft", createdAt: "2026-12-20T10:00:00Z", publishedAt: null, format: "essay" }]);
  expect((await sbAdminRows(db as never, "events", null)).rows.map((e) => e.project)).toEqual([true, false]);
  const selects = asked.map((u) => u.searchParams.get("select")!);
  expect(selects[0]).toContain("format:blocks->>format");
  expect(selects[0]!.split(",")).not.toContain("blocks");
  expect(selects[1]).toContain("project:props->>project");
  expect(selects[1]!.split(",")).not.toContain("props");
});

test("Stripe's numbers for a plan and for whoever pays come with it, and no more of the event it is on", async () => {
  const at = "2027-02-01T10:00:00Z";
  const { db, asked } = database({
    subscriptions: [{ user_id: "a", plan: "max", status: "active", provider_subscription_id: "sub_1", provider_customer_id: "cus_1", created_at: at }],
    events: [{ name: "paid_without_account", user_id: null, created_at: at, cached: null, project: null, reason: null, subscription: "sub_2", tin: null, tout: null }],
  });
  expect((await sbAdminRows(db as never, "subscriptions", null)).rows).toEqual([{ userId: "a", plan: "max", status: "active", subscriptionId: "sub_1", customerId: "cus_1", createdAt: at }]);
  expect((await sbAdminRows(db as never, "events", null)).rows).toMatchObject([{ name: "paid_without_account", userId: null, subscription: "sub_2" }]);
  const [plans, events] = asked.map((u) => u.searchParams.get("select")!.split(","));
  expect(plans).toContain("provider_customer_id");
  expect(events).toContain("subscription:props->>subscription");
  expect(events).not.toContain("props");
});

test("the people in a list are asked for by id, and the last thing each did is their newest act", async () => {
  const at = (d: number) => `2026-12-${d}T10:00:00Z`;
  const { db, asked } = database({
    profiles: [{ id: "a", email: "a@example.com", created_at: at(18), username: null, institution_id: null, institutions: null }],
    exhbts: [{ user_id: "a", updated_at: at(20), status: "draft" }, { user_id: "a", updated_at: at(19), status: "published" }],
    // Newest first, as asked for. The first is ours, not theirs.
    events: [{ user_id: "a", created_at: at(22), name: "build_draft_held" }, { user_id: "a", created_at: at(21), name: "job_link_created" }, { user_id: "a", created_at: at(18), name: "signup_completed" }],
  });
  const { rows } = await sbAdminAccounts(db as never, { q: "ignored", page: 1, pageSize: 25, ids: ["a", "b"] }, ["active"]);
  expect(rows).toMatchObject([{ id: "a", exhbts: 2, published: 1, lastEvent: "job_link_created", lastActive: at(22) }]);
  expect(asked[0]!.searchParams.get("id")).toBe("in.(a,b)");
  expect(asked[0]!.searchParams.get("or")).toBeNull();
});

test("a view and a press are written with the hour, and anything else with the database's own time", async () => {
  const [url, key, real] = [process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, globalThis.fetch];
  const wrote: { name: string; created_at?: string }[] = [];
  // A spec before this one in the same process may have loaded the store over its own stand-in (e2e/graphs-stores.ts), so it is loaded again here over the real client.
  const at = require.resolve("../lib/store"), before = require.cache[at];
  delete require.cache[at];
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://database.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "key";
  globalThis.fetch = async (_, init) => {
    wrote.push(JSON.parse(String(init!.body)));
    return new Response(null, { status: 201 });
  };
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const store = (require(at) as typeof Store).getStore();
    await store.logEvent("page_view", null, { path: "/" });
    await store.logEvent("page_next", null, { from: "/", to: "/build" });
    await store.logEvent("signup_completed", "a");
  } finally {
    if (before) require.cache[at] = before;
    else delete require.cache[at];
    globalThis.fetch = real;
    if (url === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = url;
    if (key === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = key;
  }
  expect(wrote.map((w) => w.name)).toEqual(["page_view", "page_next", "signup_completed"]);
  for (const w of wrote.slice(0, 2)) expect(w.created_at, w.name).toMatch(/^\d{4}-\d\d-\d\dT\d\d:00:00\.000Z$/);
  expect(wrote[2]).not.toHaveProperty("created_at");
});
