import { randomUUID } from "node:crypto";
import { expect, request as playwrightRequest, test, type APIRequestContext } from "@playwright/test";
import { ENTITLEMENTS } from "../lib/entitlements";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import type { FolderSwitch } from "../lib/folder/switch";
import { AS_IT_WAS } from "./as-it-was";
import { buildAhead } from "./helpers";

/**
 * The server's side of what the folder import's parts share (decision 0048): requests only, no browser. First that with
 * the switch off a draft is what it was but for the three mends made for everyone (one draft at a time, two minutes for
 * the AI, a reason on every refusal), then the mends, then what the switch adds.
 */

// Written out here on purpose: a change to lib/ai-failures.ts has to be made twice.
const FAILURES_A_DAY = 5;

const unique = (tag: string) => `${tag}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
const TEXT =
  "I timed how long people waited at the surgery on Mill Road for four weeks. I logged 212 visits in a spreadsheet. The average wait fell from 23 minutes to 14 minutes after we moved the booking desk. I checked the times against the desk's own record.";
/** An answer's fields as they were before the folder import. */
const TODAY = ["format", "formatReason", "id", "unverified"];

const open: APIRequestContext[] = [];
async function someone(baseURL: string, opts: { as?: string; plan?: string; set?: FolderSwitch } = {}) {
  const me = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { "x-forwarded-for": `198.52.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}` } });
  open.push(me);
  if (opts.set) await me.get(`/dev/folder?set=${opts.set}`, { maxRedirects: 0 });
  if (opts.as) await me.get(`/auth/dev?email=${opts.as}@example.com&next=/account`, { maxRedirects: 0 });
  if (opts.plan) await me.get(`/dev/plan?plan=${opts.plan}&next=/account`, { maxRedirects: 0 });
  return me;
}
const draft = (who: APIRequestContext, data: object = {}) => who.post("/api/exhbts/draft", { data: { text: TEXT, ...data } });
type Answer = { id: string; title: string; steps: string[]; toCheck: number; unverified: string[]; home?: unknown };
const drafted = async (who: APIRequestContext, data: object = {}) => {
  const res = await draft(who, data);
  expect(res.status()).toBe(200);
  return (await res.json()) as Answer;
};
const events = async (who: APIRequestContext, name: string) => ((await (await who.get(`/dev/measure?events=${name}`)).json()) as { events: { props: Record<string, unknown> }[] }).events;
const calls = async (who: APIRequestContext) => ((await (await who.get("/dev/measure?calls=exhbt_draft")).json()) as { calls: number }).calls;
const ask = async (who: APIRequestContext, data: object) => (await who.post("/dev/folder", { data })).json();
const stored = async (who: APIRequestContext, id: string) => ((await ask(who, { doc: id })) as { doc: ExhbtDoc }).doc;

test.beforeAll(({ request }) => buildAhead(request, ["/dev/folder", "/dev/measure", "/dev/plan", "/dev/start", "/api/exhbts/draft", "/api/health?only=folder", "/exhbts/new"]));
test.afterEach(async () => {
  await Promise.all(open.splice(0).map((c) => c.dispose()));
});

test.describe("with the switch off", () => {
  test.use({ storageState: AS_IT_WAS });

  test("the folder's address is the chooser, and health says off", async ({ baseURL }) => {
    {
      const me = await someone(baseURL!, { as: unique("off"), set: "off" });
      expect(await (await me.get("/api/health?only=folder")).json()).toEqual({ folder: "off" });
      const page = await (await me.get("/exhbts/new?start=folder")).text();
      expect(page).toMatch(/<title>Add a project/);
      expect(page).not.toMatch(/start=folder["&]|Start from a folder/);
    }
  });

  test("a draft's answer and what is stored are what they were, whatever is sent with it", async ({ baseURL }) => {
    const me = await someone(baseURL!, { as: unique("same"), plan: "premium", set: "off" });
    for (const data of [{}, { buildId: "not even a uuid", from: "folder" }]) {
      const made = await drafted(me, data);
      expect(Object.keys(made).sort()).toEqual(TODAY);
      const doc = await stored(me, made.id);
      expect(doc).not.toHaveProperty("checks");
      expect(doc.unverified).toEqual(made.unverified);
    }
    // The same id twice makes two projects: it is read only when a switch is open.
    const buildId = randomUUID();
    expect((await drafted(me, { buildId })).id).not.toBe((await drafted(me, { buildId })).id);
    for (const e of await events(me, "exhbt_drafted")) expect(Object.keys(e.props).sort()).toEqual(["claim", "exhbtId", "files", "model", "unverified"]);
  });
});

test.describe("the mends, for everyone", () => {
  test("every refusal is a sentence and a reason", async ({ baseURL }) => {
    const why = async (who: APIRequestContext, data: unknown, status: number, extra: object = {}) => {
      const res = await who.post("/api/exhbts/draft", { data });
      const said = await res.json();
      expect([res.status(), said], JSON.stringify(data)).toEqual([status, { error: expect.any(String), why: expect.any(String), ...extra }]);
      return said.why as string;
    };
    const me = await someone(baseURL!, { as: unique("why") });
    expect(await why(await someone(baseURL!), { text: TEXT }, 401)).toBe("session");
    expect(await why(me, { text: "too short" }, 400)).toBe("thin");
    expect(await why(me, { text: TEXT, link: "http://example.com" }, 400)).toBe("input");
    expect(await why(me, { text: 7 }, 400)).toBe("input");
    expect(await why(me, { text: TEXT, into: "nobody's" }, 409)).toBe("input");
    expect(await why(me, { text: TEXT, notes: "stand-in: fail" }, 502)).toBe("ai");
    await drafted(me);
    expect(await why(me, { text: TEXT }, 429, { upgradeTo: "premium" })).toBe("used");
    const name = unique("full");
    const full = await someone(baseURL!);
    await full.get(`/dev/portfolio?username=${name}&plan=premium&count=${ENTITLEMENTS.premium.exhbts}`, { maxRedirects: 0 });
    await full.get(`/auth/dev?email=${name}@example.com&next=/account`, { maxRedirects: 0 });
    expect(await why(full, { text: TEXT }, 403, { upgradeTo: expect.anything() })).toBe("room");
  });

  test("ten at once: the AI is asked once at most, and one draft is used at most", async ({ baseURL }) => {
    const me = await someone(baseURL!, { as: unique("ten") });
    const all = await Promise.all(Array.from({ length: 10 }, () => draft(me, { notes: "stand-in: slow" })));
    const kept = all.filter((r) => r.status() === 200).length;
    expect(kept).toBeLessThanOrEqual(1);
    for (const r of all.filter((x) => x.status() !== 200)) expect(["running", "used"]).toContain(((await r.json()) as { why: string }).why);
    expect(await calls(me)).toBe(kept);
    expect(await events(me, "exhbt_drafted")).toHaveLength(kept);
    // Nothing is left holding the place, and none of it was a failure.
    expect(await events(me, "exhbt_draft_running")).toEqual([]);
    expect(await events(me, "exhbt_draft_failed")).toEqual([]);
  });

  test("a request that was cut off holds the place for three minutes, and as many as the day's failures stop drafting", async ({ baseURL }) => {
    const me = await someone(baseURL!, { as: unique("cut"), plan: "premium" });
    await me.get("/dev/measure?hold=2");
    const waits = await draft(me);
    expect(waits.status()).toBe(409);
    expect(await waits.json()).toMatchObject({ why: "running" });
    // Someone else isn't held by it.
    await drafted(await someone(baseURL!, { as: unique("free") }));

    const later = await someone(baseURL!, { as: unique("later"), plan: "premium" });
    for (let i = 1; i < FAILURES_A_DAY; i++) await later.get(`/dev/measure?hold=${i * 4}`);
    await drafted(later);
    await later.get("/dev/measure?hold=1000");
    const locked = await draft(later);
    expect(locked.status()).toBe(429);
    expect(await locked.json()).toMatchObject({ why: "failures" });
    expect(await calls(later)).toBe(1);
    // A day later they no longer count.
    const old = await someone(baseURL!, { as: unique("old") });
    for (let i = 0; i < FAILURES_A_DAY; i++) await old.get(`/dev/measure?hold=${25 * 60}`);
    await drafted(old);
  });

  test("a call that goes over its time is stopped, whatever tries were left", async ({ baseURL }) => {
    const me = await someone(baseURL!);
    const { reason, ms } = (await (await me.get("/dev/measure?slow=600")).json()) as { reason: string; ms: number };
    expect(reason).toBe("timed_out");
    expect(ms).toBeLessThan(5_000);
  });

  test("a draft that took too long uses nothing up and counts towards the day's failures", async ({ baseURL }) => {
    const me = await someone(baseURL!, { as: unique("slow") });
    for (let i = 0; i < FAILURES_A_DAY; i++) expect(await (await draft(me, { notes: "stand-in: too long" })).json()).toMatchObject({ why: "ai" });
    expect((await events(me, "exhbt_draft_failed")).map((e) => e.props.reason)).toEqual(Array(FAILURES_A_DAY).fill("timed_out"));
    expect(await events(me, "exhbt_drafted")).toEqual([]);
    expect(await (await draft(me)).json()).toMatchObject({ why: "failures" });
  });
});

test.describe("with the switch open", () => {
  test("health says which, and a word that isn't one is refused", async ({ baseURL }) => {
    for (const set of ["quiet", "on"] as const) expect(await (await (await someone(baseURL!, { set })).get("/api/health?only=folder")).json()).toEqual({ folder: set });
    expect((await (await someone(baseURL!)).get("/dev/folder?set=maybe")).status()).toBe(400);
  });

  test("quiet: only the folder page's drafts have more to check. On: every new draft", async ({ baseURL }) => {
    for (const [set, from, has] of [["quiet", undefined, false], ["quiet", "folder", true], ["on", undefined, true], ["on", "folder", true]] as const) {
      const me = await someone(baseURL!, { as: unique("checks"), set });
      const made = await drafted(me, from ? { from, buildId: randomUUID() } : {});
      expect(Object.keys(made).sort(), `${set} ${from}`).toEqual([...TODAY, "steps", "title", "toCheck"].sort());
      const doc = await stored(me, made.id);
      expect([made.title, made.steps, made.toCheck]).toEqual([doc.title, doc.flow.map((s) => s.step), doc.unverified!.length]);
      expect(made.steps.length).toBeGreaterThan(1);
      // Every number is in the files, so none is said not to be, and with checks each one waits all the same.
      expect(made.unverified).toEqual([]);
      expect(doc.checks).toEqual(has ? {} : undefined);
      expect(made.toCheck > 0).toBe(has);
      expect((await events(me, "exhbt_drafted"))[0]!.props.from).toBe(from);
    }
    const me = await someone(baseURL!, { as: unique("flag"), set: "on", plan: "premium" });
    const buildId = randomUUID();
    const flagged = await drafted(me, { notes: "stand-in: add a figure to check", buildId });
    // The answer names only the one we couldn't find, first or asked for again; the count is of all that wait.
    expect(flagged.unverified).toHaveLength(1);
    expect(flagged.toCheck).toBeGreaterThan(1);
    expect(await drafted(me, { buildId })).toEqual(flagged);
    expect((await stored(me, flagged.id)).checks).toEqual({});
    // Nothing listed still has to be read.
    const plain = await someone(baseURL!, { as: unique("plain"), set: "on" });
    const { id, toCheck } = await drafted(plain, { text: TEXT.replace(/\d+/g, "many") });
    expect([toCheck, (await stored(plain, id)).checks]).toEqual([0, { read: true }]);
  });

  test("the same id again finds the project, with only this switch open", async ({ baseURL }) => {
    const me = await someone(baseURL!, { as: unique("again"), set: "quiet" });
    const buildId = randomUUID();
    const first = await drafted(me, { buildId, from: "folder" });
    const again = await drafted(me, { buildId, from: "folder", text: "" });
    expect(again).toEqual(first);
    expect(await calls(me)).toBe(1);
    // Somebody else's id says nothing about them.
    const other = await someone(baseURL!, { as: unique("other"), set: "quiet" });
    expect(await (await draft(other, { buildId, from: "folder", text: "" })).json()).toEqual({ error: expect.any(String), why: "thin" });
    expect(await (await draft(other, { buildId: "x", from: "folder" })).json()).toMatchObject({ why: "input" });
  });

  test("marks and the count: theirs alone, and refused when the steps have changed", async ({ baseURL }) => {
    const me = await someone(baseURL!, { as: unique("marks"), set: "on" });
    const { id, steps, toCheck } = await drafted(me, { notes: "stand-in: add a figure to check" });
    expect(await ask(me, { left: id })).toEqual({ left: toCheck });
    expect(await ask(me, { mark: { id, steps, mine: [1] } })).toEqual({ ok: true });
    const marked = await stored(me, id);
    expect(marked.flow.map((s) => s.mine ?? false)).toEqual(steps.map((_, i) => i === 1));
    const at = expect.any(Number);
    expect(marked.checks).toEqual({ we: true, marked: at });
    expect(await ask(me, { mark: { id, steps, mine: [] } })).toEqual({ ok: true });
    expect((await stored(me, id)).checks).toEqual({ marked: at });

    const changed = "These steps have changed. Open the project to mark yours.";
    expect(await ask(me, { mark: { id, steps: steps.slice(1), mine: [0] } })).toEqual({ ok: false, error: changed });
    expect(await ask(me, { mark: { id, steps: steps.map((s) => `${s}.`), mine: [0] } })).toEqual({ ok: false, error: changed });

    const lost = { ok: false, error: "We couldn’t save that. Try again." };
    for (const who of [await someone(baseURL!, { as: unique("nosy"), set: "on" }), await someone(baseURL!, { set: "on" })]) {
      expect(await ask(who, { left: id })).toEqual({ left: null });
      expect(await ask(who, { mark: { id, steps, mine: [0] } })).toEqual(lost);
      expect(await ask(who, { doc: id })).toEqual({ doc: null });
    }
    expect(await ask(me, { mark: { id, steps, mine: ["0"] } })).toEqual(lost);
    expect((await stored(me, id)).flow.some((s) => s.mine)).toBe(false);
  });
});
