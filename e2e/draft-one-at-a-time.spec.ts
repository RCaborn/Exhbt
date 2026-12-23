import { randomUUID } from "node:crypto";
import { expect, request as playwrightRequest, test, type APIRequestContext } from "@playwright/test";
import { ENTITLEMENTS } from "../lib/entitlements";
import { emptyDoc } from "../lib/exhbt/blocks";
import { buildAhead, NO_ONES_ID } from "./helpers";

/**
 * One draft at a time, and what can go wrong while one is written (decision 0048, "The server"): two tabs, a second press,
 * an answer lost on the way, an account deleted, a plan that changed. Requests only. The rest of the server's list (ten at
 * once, a request cut off, a call that goes over its time, a reason on every refusal, somebody else's project) is in
 * folder-server.spec.ts.
 */

const unique = (tag: string) => `${tag}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
const TEXT =
  "I timed how long people waited at the surgery on Mill Road for four weeks. I logged 212 visits in a spreadsheet. The average wait fell from 23 minutes to 14 minutes after we moved the booking desk. I checked the times against the desk's own record.";
/** The stand-in takes two seconds, so the test can do something meanwhile. */
const SLOW = "stand-in: slow";
/** Long enough for the request to have the person's place, and far from the end of the stand-in's two seconds. */
const under = () => new Promise((done) => setTimeout(done, 700));

const open: APIRequestContext[] = [];
type Who = { me: APIRequestContext; name: string };
async function someone(baseURL: string, tag: string, plan?: string): Promise<Who> {
  const name = unique(tag);
  const me = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { "x-forwarded-for": `198.53.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}` } });
  open.push(me);
  await me.get("/dev/folder?set=on", { maxRedirects: 0 });
  await logIn({ me, name });
  if (plan) await setPlan(me, plan);
  return { me, name };
}
const logIn = ({ me, name }: Who) => me.get(`/auth/dev?email=${name}@example.com&next=/account`, { maxRedirects: 0 });
const setPlan = (me: APIRequestContext, plan: string) => me.get(`/dev/plan?plan=${plan}&next=/account`, { maxRedirects: 0 });
const draft = async (me: APIRequestContext, data: object = {}) => {
  const res = await me.post("/api/exhbts/draft", { data: { text: TEXT, ...data } });
  return { status: res.status(), said: (await res.json()) as { id?: string; why?: string; error?: string; upgradeTo?: string | null } };
};
const events = async (me: APIRequestContext, name: string) => ((await (await me.get(`/dev/measure?events=${name}`)).json()) as { events: { props: Record<string, unknown> }[] }).events;
const calls = async (me: APIRequestContext) => ((await (await me.get("/dev/measure?calls=exhbt_draft")).json()) as { calls: number }).calls;

test.beforeAll(async ({ request }) => {
  test.setTimeout(600_000);
  await buildAhead(request, ["/dev/folder", "/dev/measure", "/dev/plan", "/dev/publish-check", "/api/exhbts/draft", "/api/account/delete", `/exhbts/${NO_ONES_ID}/edit`]);
});
test.afterEach(async () => {
  await Promise.all(open.splice(0).map((c) => c.dispose()));
});

test("the same id sent again while the first is written: one call to the AI, and the project for the next to ask", async ({ baseURL }) => {
  const { me } = await someone(baseURL!, "twice", "premium");
  const buildId = randomUUID();
  const first = draft(me, { buildId, from: "folder", notes: SLOW });
  await under();
  expect(await draft(me, { buildId, from: "folder" })).toMatchObject({ status: 409, said: { why: "writing" } });
  // Another tab's own draft has to wait too, and says so in other words.
  expect(await draft(me, { buildId: randomUUID(), from: "folder" })).toMatchObject({ status: 409, said: { why: "running" } });
  const made = await first;
  expect(made.status).toBe(200);
  expect((await draft(me, { buildId, from: "folder" })).said).toEqual(made.said);
  expect([await calls(me), (await events(me, "exhbt_drafted")).length]).toEqual([1, 1]);
  // Somebody else with the same id gets nothing of it: theirs is a new one.
  const other = await someone(baseURL!, "other");
  expect((await draft(other.me, { buildId, from: "folder" })).said.id).not.toBe(made.said.id);
});

test("an account deleted while the AI writes keeps nothing of the draft", async ({ baseURL }) => {
  const who = await someone(baseURL!, "gone");
  const writing = draft(who.me, { notes: SLOW, buildId: randomUUID(), from: "folder" });
  await under();
  const deleted = await who.me.post("/api/account/delete", { form: { confirm: "yes" }, maxRedirects: 0 });
  expect(deleted.headers().location).toContain("deleted=1");
  expect(await writing).toEqual({ status: 401, said: { error: "Log in to add a project.", why: "session" } });
  // The same address signs up again: a new person, with every draft of their plan and nothing of the old one's.
  await logIn(who);
  for (const name of ["exhbt_drafted", "exhbt_draft_running", "exhbt_draft_failed", "build_draft_held"]) expect(await events(who.me, name), name).toEqual([]);
  expect(await calls(who.me)).toBe(0);
  expect((await draft(who.me)).status).toBe(200);
});

test("a plan that ends while the AI writes: the draft is given back, and says which plan would have kept it", async ({ baseURL }) => {
  const { me } = await someone(baseURL!, "plan", "premium");
  for (let i = 0; i < ENTITLEMENTS.free.draftsPer30Days; i++) expect((await draft(me)).status).toBe(200);
  const before = (await events(me, "exhbt_drafted")).length;
  const writing = draft(me, { notes: SLOW });
  await under();
  await setPlan(me, "free");
  const { status, said } = await writing;
  expect([status, said.why, said.upgradeTo]).toEqual([expect.any(Number), expect.stringMatching(/^(used|room)$/), "premium"]);
  expect(status).toBeGreaterThan(400);
  expect((await events(me, "exhbt_drafted")).length).toBe(before);
  // The AI had answered, so it counts towards the day's limit on calls that came to nothing.
  expect((await events(me, "exhbt_draft_failed")).map((e) => e.props.reason)).toEqual(["crossed"]);
});

test("a project made by hand while the AI writes takes the last room: the draft is given back", async ({ baseURL }) => {
  const { me, name } = await someone(baseURL!, "room");
  const writing = draft(me, { notes: SLOW });
  await under();
  for (let i = 0; i < ENTITLEMENTS.free.exhbts; i++) expect((await me.post("/dev/publish-check", { data: { username: name, doc: { ...emptyDoc(), title: "By hand" } } })).status()).toBe(200);
  expect((await writing).said.why).toBe("room");
  expect(await events(me, "exhbt_drafted")).toEqual([]);
  expect(await events(me, "exhbt_draft_running")).toEqual([]);
});
