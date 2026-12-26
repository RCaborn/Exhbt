import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { NextRequest } from "next/server";

const only = require.resolve("server-only");
require.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as unknown as NodeModule;
/* eslint-disable @typescript-eslint/no-require-imports */
const { getStore, isSupabaseConfigured, supabaseAdmin } = require("../lib/store") as typeof import("../lib/store");
const { POST } = require("../app/api/pv/route") as typeof import("../app/api/pv/route");
const flow = require("../lib/page-flow") as typeof import("../lib/page-flow");
/* eslint-enable @typescript-eslint/no-require-imports */

const say = (...a: unknown[]) => console.log("SAY", ...a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))));
const sql = (q: string) => execFileSync("psql", [process.env.DB_URL!, "-Atc", q], { encoding: "utf8" }).trim();
const count = () => Number(sql("select count(*) from events where name in ('page_view','page_next')"));
const person = async (email: string) => (await supabaseAdmin().auth.admin.createUser({ email, email_confirm: true })).data.user!.id;
const b64 = (s: string) => Buffer.from(s).toString("base64url");
/** The app's own log-in cookie, as a browser holds it. */
const cookie = (id: string) => `sb-${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split(".")[0]}-auth-token=base64-${b64(JSON.stringify({ access_token: `x.${b64(JSON.stringify({ sub: id }))}.x` }))}`;
const post = (host: string, what: object, who?: string) =>
  POST(new NextRequest(`https://${host}/api/pv`, { method: "POST", body: JSON.stringify(what), headers: { host, origin: `https://${host}`, "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36", ...(who ? { cookie: cookie(who) } : {}) } }));
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("the counting on a real database", async () => {
  expect(isSupabaseConfigured()).toBe(true);
  const boss = await person("boss@example.com"), student = await person("student@example.com");
  sql(`insert into profiles (id, email, role) values ('${boss}','boss@example.com','exhbt_admin') on conflict (id) do update set role='exhbt_admin'`);
  const s = getStore();
  sql(`insert into events (name, props) values ('page_view', '{"path":"/pricing","referrer":"","is_portfolio":false}')`);
  const began = count();
  const www = "www.exhbt.co.uk", app = "app.exhbt.co.uk";
  expect((await post(www, { p: "/", m: 0, r: "www.linkedin.com", v: "poster-leeds" })).status).toBe(204);
  await post(www, { p: "/pricing", m: 0, f: "/" });
  await post(www, { f: "/pricing", t: "/build" });
  await post(app, { p: "/build", m: 0, r: "www.exhbt.co.uk" });
  await post(app, { p: "/build/heading", m: 0, f: "/build" }, student);
  await post(www, { p: "/no-such-thing", m: 1, f: "/" });
  await expect.poll(count).toBe(began + 6);
  await post(app, { p: "/portfolio", m: 0 }, boss);
  await post(app, { f: "/portfolio", t: "/pricing" }, boss);
  await pause(3000);
  expect(count()).toBe(began + 6);
  say("an admin's view and press left no row; the other six did");
  const kept = sql("select name || ' ' || coalesce(user_id::text,'nobody') || ' ' || props::text from events where name in ('page_view','page_next') order by id");
  for (const l of kept.split("\n")) say(l);
  for (const no of [boss, student, "example.com"]) expect(kept).not.toContain(no);
  const times = sql(`select count(*) || ' of them, ' || count(*) filter (where created_at = date_trunc('hour', created_at)) || ' on the hour' from events where name in ('page_view','page_next')`);
  say("times:", times);
  expect(times).toBe(`${began + 6} of them, ${6} on the hour`);
  expect(kept).toContain('"poster-leeds"');
  const views = await s.adminRows(boss, "pageViews", null), presses = await s.adminRows(boss, "pagePresses", null);
  expect(views.rows).toHaveLength(began + 5);
  expect(views.rows.filter((v) => v.from === null)).toHaveLength(1);
  expect(presses.rows).toMatchObject([{ from: "/pricing", to: "/build" }]);
  const f = flow.sinceItBegan({ views: views.rows, presses: presses.rows });
  say("read back:", views.rows.map(({ at: _, ...v }) => v));
  say("pages:", flow.pagesOf(f));
  say("sites:", flow.sitesThatSent(f.views), "links:", flow.linksPressed(f.views), "missing:", flow.missingPages(f.views), "steps:", flow.startSteps(f).slice(0, 3));
  await expect(s.adminRows(student, "pagePresses", null)).rejects.toThrow("forbidden");
  await expect(s.adminRows(boss, "pagePresses", new Date(Date.now() - 3600_000).toISOString())).resolves.toMatchObject({ rows: [{ to: "/build" }] });
});
