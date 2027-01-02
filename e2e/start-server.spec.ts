import { randomUUID } from "node:crypto";
import { expect, request as playwrightRequest, test, type APIRequestContext } from "@playwright/test";
import { ENTITLEMENTS } from "../lib/entitlements";
import { NOT_FREE } from "../lib/hosts";
import { canClaimLink, FREE_KEEPS_ONE } from "../lib/link-rules";
import { canClaimUsername } from "../lib/plan-rules";
import { hmac } from "../lib/signed";
import { StartEventSchema } from "../lib/start-events";
import type { LinkChecked, StartDraft, StartState } from "../lib/start-types";
import { AS_IT_WAS } from "./as-it-was";
import { buildAhead } from "./helpers";

/**
 * The server side of the start at /build (decision 0045), as somebody attacking it would use it: no browser, only
 * requests. Each test is its own connection (its own address in x-forwarded-for), since the limits are by connection.
 */

// The limits, written out here on purpose: a change to lib/connection-limit.ts has to be made twice.
const CHECKS_AN_HOUR = 120;
const CLAIMS_A_DAY = 40;
const DRAFTS_A_DAY = 40;

let n = 0;
const address = () => `198.51.${Math.floor(Math.random() * 255)}.${++n}`;
const unique = (tag: string) => `${tag}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;

const TEXT =
  "I timed how long people waited at the surgery on Mill Road for four weeks. I logged 212 visits in a spreadsheet. The average wait fell from 23 minutes to 14 minutes after we moved the booking desk. I checked the times against the desk's own record.";

const open: APIRequestContext[] = [];
/** Somebody with their own cookies: the switch as asked, signed in when given a name, on Free unless a plan is said. */
async function someone(baseURL: string, opts: { from?: string; as?: string; plan?: string; to?: "off" | "quiet" | "on" } = {}) {
  const me = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { "x-forwarded-for": opts.from ?? address() } });
  open.push(me);
  await me.get(`/dev/start?switch=${opts.to ?? "quiet"}`, { maxRedirects: 0 });
  if (opts.as) await me.get(`/auth/dev?email=${opts.as}@example.com&next=/account`, { maxRedirects: 0 });
  if (opts.plan) await me.get(`/dev/plan?plan=${opts.plan}&next=/account`, { maxRedirects: 0 });
  return me;
}
/** As if a connection had been counted this often already: so many late yesterday, within the day, and some before that. */
async function counted(who: APIRequestContext, from: string, name: "username_claimed" | "draft_started", times: number) {
  const ipHash = await hmac(`ip:${from}`);
  const events = [...Array.from({ length: times }, () => 23), 25, 25, 25].map((hoursAgo) => ({ name, hoursAgo, props: { ipHash } }));
  expect((await who.post("/dev/events", { data: { tag: unique("room"), events } })).status()).toBe(200);
}
const check = (who: APIRequestContext, names: unknown) => who.post("/api/build/link", { data: { names } });
const answers = async (who: APIRequestContext, names: string[]) => Object.fromEntries(((await (await check(who, names)).json()) as LinkChecked).names.map((a) => [a.name, a.answer]));
const claim = async (who: APIRequestContext, name: string) => (await (await who.post("/dev/start", { data: { claim: name } })).json()) as { saved?: boolean; error?: string; why?: string };
const save = async (who: APIRequestContext, answers: object) => (await who.post("/dev/start", { data: { save: answers } })).json();
const state = async (who: APIRequestContext, build?: string) => (await (await who.get(`/api/build/state${build ? `?build=${build}` : ""}`)).json()) as StartState;
const draft = (who: APIRequestContext, data: object) => who.post("/api/exhbts/draft", { data: { text: TEXT, ...data } });
const eventsOf = async (who: APIRequestContext, name: string) => (await (await who.post("/dev/start", { data: { events: name } })).json()) as { userId: string | null; props: Record<string, unknown> }[];

test.beforeAll(({ request }) => buildAhead(request, ["/dev/start", "/api/build/link", "/api/build/state", "/api/build/event", "/api/exhbts/draft", "/api/username/check?name=ahead", "/dev/intro", "/dev/plan", "/dev/portfolio", "/p/nobody-here"]));
test.afterEach(async () => {
  await Promise.all(open.splice(0).map((c) => c.dispose()));
});

test.describe("checking links", () => {
  test("a name held, kept back, protected or not a link at all all read the same", async ({ baseURL }) => {
    const held = unique("held");
    expect(await claim(await someone(baseURL!, { as: held }), held)).toEqual({ name: held, saved: true });
    const stranger = await someone(baseURL!);
    expect(await answers(stranger, [held, "admin", "google", "a"])).toEqual({ [held]: "not-free", admin: "not-free", google: "not-free", a: "not-free" });
    const free = unique("free");
    // Trimmed, in lower case, each once.
    expect(await (await check(stranger, [` ${free.toUpperCase()} `, free])).json()).toEqual({ names: [{ name: free, answer: "free" }] });
    // Its owner is told it is theirs.
    const owner = await someone(baseURL!, { as: held });
    expect(await answers(owner, [held, "admin"])).toEqual({ [held]: "yours", admin: "not-free" });
  });

  test("a request that isn't one to four short names is refused and not counted", async ({ baseURL }) => {
    const me = await someone(baseURL!);
    for (const names of [undefined, "priya", [], ["a1", "b1", "c1", "d1", "e1"], [7], ["x".repeat(61)]]) expect((await check(me, names)).status(), JSON.stringify(names)).toBe(400);
    for (let i = 0; i < CHECKS_AN_HOUR; i++) expect((await check(me, [unique("ok")])).status()).toBe(200);
  });

  test("a script asking for every name is stopped, one by one or all at once, whoever it signs in as", async ({ baseURL }) => {
    const from = address();
    const me = await someone(baseURL!, { from });
    const burst = await Promise.all(Array.from({ length: CHECKS_AN_HOUR + 15 }, () => check(me, [unique("burst")])));
    expect(burst.filter((r) => r.status() === 200).length).toBeLessThanOrEqual(CHECKS_AN_HOUR);
    // What is left of the hour's allowance, then no more.
    for (let i = 0; i < CHECKS_AN_HOUR && (await check(me, [unique("more")])).status() === 200; i++);
    expect((await check(me, [unique("over")])).status()).toBe(429);
    // An account doesn't start it again, here or through the editor's own check.
    const signedIn = await someone(baseURL!, { from, as: unique("again") });
    expect((await check(signedIn, [unique("over")])).status()).toBe(429);
    expect(await (await signedIn.get(`/api/username/check?name=${unique("over")}`)).json()).toMatchObject({ ok: false });
    // Another connection is untouched.
    expect((await check(await someone(baseURL!), [unique("fine")])).status()).toBe(200);
  });

  test("what is kept of a check is a count, never a name", async ({ baseURL }) => {
    const me = await someone(baseURL!);
    const typed = unique("secretname");
    await check(me, [typed]);
    const kept = await eventsOf(me, "build_link_checked");
    expect(kept.length).toBeGreaterThan(0);
    for (const e of kept) {
      expect(e.userId).toBeNull();
      expect(Object.keys(e.props).sort()).toEqual(["claim", "ipHash"]);
    }
    expect(JSON.stringify(kept)).not.toContain(typed);
  });
});

test.describe("one link on Free", () => {
  test("the rule: while the start is open, a first name and no second; otherwise as it is today", () => {
    expect(canClaimLink("free", null, true)).toEqual({ ok: true });
    expect(canClaimLink("free", "priya", true)).toEqual({ ok: false, reason: FREE_KEEPS_ONE, upgradeTo: "premium" });
    expect(canClaimLink("free", null, false)).toEqual(canClaimUsername("free"));
    expect(canClaimLink("free", "priya", false)).toEqual(canClaimUsername("free"));
    for (const plan of ["premium", "max"] as const) expect(canClaimLink(plan, "priya", true)).toEqual({ ok: true });
  });

  test("off: Free is refused in all the places that ask, as today", async ({ baseURL }) => {
    const me = await someone(baseURL!, { as: unique("off"), to: "off" });
    const today = `An address for your exhbt comes with Premium.`;
    expect(await claim(me, unique("no"))).toMatchObject({ error: today, upgradeTo: "premium" });
    expect(await claim(me, unique("no"))).not.toHaveProperty("why");
    expect(await (await me.get(`/api/username/check?name=${unique("no")}`)).json()).toEqual({ ok: false, reason: today });
  });

  test("open: they claim one, can't change it, and no page shows at it", async ({ baseURL }) => {
    const mine = unique("mine");
    const me = await someone(baseURL!, { as: mine });
    expect(await (await me.get(`/api/username/check?name=${mine}`)).json()).toEqual({ ok: true });
    expect(await claim(me, mine)).toEqual({ name: mine, saved: true });
    // Asking again for the one they have is fine; another is refused, in the claim and in the check.
    expect(await claim(me, mine)).toEqual({ name: mine, saved: true });
    expect(await claim(me, unique("other"))).toMatchObject({ error: FREE_KEEPS_ONE, why: "has-one" });
    expect(await (await me.get(`/api/username/check?name=${unique("other")}`)).json()).toEqual({ ok: false, reason: FREE_KEEPS_ONE });
    const now = await state(me);
    expect(now.username).toBe(mine);
    expect(now.link).toEqual({ ok: false, reason: FREE_KEEPS_ONE });
    const other = await someone(baseURL!, { as: unique("res") });
    expect((await other.get(`/p/${mine}`)).status()).toBe(404);
    // Kept back is kept back.
    expect(await claim(other, "google")).toMatchObject({ why: "taken" });
  });

  test("somebody on Free can't tell a name that is held from one we keep back, and can't ask for ever", async ({ baseURL }) => {
    const held = unique("held");
    expect(await claim(await someone(baseURL!, { as: held }), held)).toMatchObject({ saved: true });
    const me = await someone(baseURL!, { as: unique("nosy") });
    const words = async (name: string) => [(await claim(me, name)).error, ((await (await me.get(`/api/username/check?name=${name}`)).json()) as { reason?: string }).reason];
    for (const name of [held, "admin", "google"]) expect(await words(name), name).toEqual([NOT_FREE, NOT_FREE]);
    // A wrong shape is said plainly: it gives nothing away.
    expect((await words("a_b"))[0]).toContain("letters");
    let said: { why?: string } = {};
    for (let i = 0; i < 12 && said.why !== "limit"; i++) said = await claim(me, held);
    expect(said.why).toBe("limit");
    // Another person on the same day isn't held by it, and somebody paying is told which it is, as before.
    const paid = await someone(baseURL!, { as: unique("paid"), plan: "premium" });
    expect((await claim(paid, "admin")).error).toContain("isn’t available");
    expect((await claim(paid, held)).error).toContain("taken");
  });

  test("two tabs asking for two names end with one", async ({ baseURL }) => {
    const as = unique("tabs");
    const me = await someone(baseURL!, { as });
    const names = [unique("taba"), unique("tabb")];
    const both = await Promise.all(names.map((name) => claim(me, name)));
    expect(both.filter((b) => b.saved)).toHaveLength(1);
    expect(both.find((b) => !b.saved)).toMatchObject({ why: "has-one" });
    expect((await state(me)).username).toBe(names[both.findIndex((b) => b.saved)]);
  });

  test("two people racing for one name: one has it", async ({ baseURL }) => {
    const name = unique("race");
    const people = await Promise.all([1, 2].map(() => someone(baseURL!, { as: unique("racer") })));
    const both = await Promise.all(people.map((p) => claim(p, name)));
    expect(both.filter((b) => b.saved)).toHaveLength(1);
    expect(both.find((b) => !b.saved)).toMatchObject({ why: "taken" });
    const has = await Promise.all(people.map(async (p) => (await state(p)).username));
    expect(has.filter((u) => u === name)).toHaveLength(1);
    expect(has.filter((u) => u === null)).toHaveLength(1);
  });

  test("one connection takes a lecture's worth of names a day and no more, and a claim that got nothing isn't counted", async ({ baseURL }) => {
    const from = address();
    const first = unique("taken");
    expect(await claim(await someone(baseURL!, { as: first }), first)).toMatchObject({ saved: true });
    await counted(await someone(baseURL!, { from }), from, "username_claimed", CLAIMS_A_DAY - 2);
    for (let i = 0; i < 2; i++) {
      const me = await someone(baseURL!, { from, as: unique("many") });
      expect(await claim(me, first)).toMatchObject({ why: "taken" });
      expect(await claim(me, unique("many"))).toMatchObject({ saved: true });
    }
    const over = await someone(baseURL!, { from, as: unique("many") });
    expect(await claim(over, unique("many"))).toMatchObject({ why: "limit" });
    expect((await state(over)).username).toBeNull();
    // Somebody paying on the same network isn't held by it.
    const paid = await someone(baseURL!, { from, as: unique("paid"), plan: "premium" });
    expect(await claim(paid, unique("paid"))).toMatchObject({ saved: true });
  });
});

test.describe("what the server says about an account", () => {
  test("nobody signed out is told anything, and what is said holds no email", async ({ baseURL }) => {
    const out = await someone(baseURL!);
    const none = await out.get("/api/build/state");
    expect(none.status()).toBe(401);
    expect(await none.json()).toEqual({ error: "Not signed in" });

    const as = unique("state");
    const me = await someone(baseURL!, { as });
    const res = await me.get("/api/build/state");
    expect(res.headers()["cache-control"]).toBe("no-store");
    const said = (await res.json()) as StartState;
    expect(said).toMatchObject({ name: "", studies: [], aim: "", hasPhoto: false, username: null, plan: "free", link: { ok: true }, projects: 0, newest: null, room: { ok: true }, draft: { ok: true }, build: null });
    expect(Object.keys(said).sort()).toEqual(["aim", "build", "draft", "hasPhoto", "id", "link", "name", "newest", "perFileBytes", "plan", "projects", "room", "storageLeftBytes", "studies", "trial", "username"]);
    expect({ ...said, id: "" }).not.toEqual(expect.objectContaining({ email: expect.anything() }));
    // In development the id is the email with "dev-" before it; nowhere else may the address be.
    expect(JSON.stringify({ ...said, id: "" })).not.toContain("@example.com");
  });

  test("the answers go only where the account is empty, and its studies read back", async ({ baseURL }) => {
    const me = await someone(baseURL!, { as: unique("save") });
    expect(await save(me, { name: "Priya Shah", aim: "Museum archivist", studyLine: "Physics, University of Leeds, 2027" })).toEqual({ ok: true, wrote: { name: true, aim: true, studies: true, about: false } });
    expect(await state(me)).toMatchObject({ name: "Priya Shah", aim: "Museum archivist", studies: ["Physics, University of Leeds, 2027"] });
    expect(await save(me, { name: "Somebody Else", aim: "Law", studyLine: "Law, York, 2020" })).toEqual({ ok: true, wrote: { name: false, aim: false, studies: false, about: false } });
    expect(await state(me)).toMatchObject({ name: "Priya Shah", aim: "Museum archivist", studies: ["Physics, University of Leeds, 2027"] });
    expect(await save(me, { name: "x".repeat(400) })).toMatchObject({ ok: false });
    expect(await save(await someone(baseURL!), { name: "Nobody" })).toMatchObject({ ok: false });
  });

  test("the job or industry they want is on no page a visitor can open", async ({ baseURL }) => {
    const name = unique("aim");
    const seeder = await someone(baseURL!, { as: name });
    await seeder.get(`/dev/portfolio?username=${name}&plan=premium&count=1`, { maxRedirects: 0 });
    const aim = `Zookeeping ${unique("x")}`;
    expect(await save(seeder, { aim, studyLine: "Zoology, University of Leeds, 2027" })).toMatchObject({ ok: true, wrote: { aim: true } });
    expect((await state(seeder)).aim).toBe(aim);
    const visitor = await someone(baseURL!);
    const page = await visitor.get(`/p/${name}`);
    expect(page.status()).toBe(200);
    expect(await page.text()).not.toContain(aim);
  });

  test("an intro reads their studies from their page when they have no roadmap, and only while the start is open", async ({ baseURL }) => {
    const as = unique("intro");
    const me = await someone(baseURL!, { as });
    await save(me, { studyLine: "Oceanography, University of Leeds, 2027" });
    const ask = async (who: APIRequestContext) => (await who.post("/dev/intro", { data: { aim: "Marine survey" } })).json();
    expect(JSON.stringify(await ask(me))).toContain("Oceanography");
    const off = await someone(baseURL!, { as, to: "off" });
    expect(JSON.stringify(await ask(off))).not.toContain("Oceanography");
  });

  test("the emailed link comes back to the start, and an address that isn't one is refused", async ({ baseURL }) => {
    const me = await someone(baseURL!);
    const build = crypto.randomUUID();
    const ask = async (email: string, id = build) => (await me.post("/dev/start", { data: { email, build: id } })).json();
    const sent = (await ask(`${unique("mail")}@example.com`)) as { ok: boolean; devLink?: string };
    expect(sent.ok).toBe(true);
    expect(new URL(sent.devLink!, "http://localhost").searchParams.get("next")).toBe(`/build?step=make&for=${build}`);
    expect(await ask(`${unique("mail")}@example.com`, "no&next=//elsewhere")).toMatchObject({ ok: false });
    expect(await ask("not an address")).toMatchObject({ ok: false });
  });
});

test.describe("a draft with a buildId", () => {
  test.describe("as it was", () => {
    test.use({ storageState: AS_IT_WAS });
    test("asked again it answers with the project it made, and spends nothing more", async ({ baseURL }) => {
      const me = await someone(baseURL!, { as: unique("twice") });
      const buildId = randomUUID();
      expect((await state(me, buildId)).build).toEqual({ state: "none" });
      const first = await draft(me, { buildId });
      expect(first.status()).toBe(200);
      const made = (await first.json()) as StartDraft;
      expect(Object.keys(made).sort()).toEqual(["format", "formatReason", "home", "id", "numbers", "unverified", "work"]);
      expect(made.home).toMatchObject({ id: made.id, checked: false });
      expect(made.numbers.flagged).toBe(made.unverified.length);
      expect(made.numbers.found).toBeGreaterThanOrEqual(made.numbers.flagged);
      // How many wait for the person: today, the ones that weren't found.
      expect(made.numbers.toCheck).toBe(made.unverified.length);

      // With nothing but the id: the answer was lost, and Free's one project and one draft are both used by it.
      const again = await me.post("/api/exhbts/draft", { data: { buildId } });
      expect(again.status()).toBe(200);
      expect(await again.json()).toEqual(made);
      const now = await state(me, buildId);
      expect(now).toMatchObject({ projects: 1, newest: { id: made.id }, build: { state: "done", id: made.id }, draft: { ok: false } });
      expect((await eventsOf(me, "exhbt_drafted")).filter((e) => e.props.buildId === buildId)).toHaveLength(1);
      expect((await eventsOf(me, "build_draft_held")).filter((e) => e.props.buildId === buildId)).toHaveLength(0);
    });
  });

  test("two tabs at once write it once", async ({ baseURL }) => {
    const me = await someone(baseURL!, { as: unique("both"), plan: "premium" });
    const buildId = randomUUID();
    const both = await Promise.all([1, 2].map(() => draft(me, { buildId, notes: "stand-in: slow" })));
    expect(both.map((r) => r.status()).sort()).toEqual([200, 409]);
    expect(await both.find((r) => r.status() === 409)!.json()).toMatchObject({ why: "writing" });
    expect((await state(me, buildId)).projects).toBe(1);
  });

  test("another draft of theirs is running: told so, and it can be asked again", async ({ baseURL }) => {
    const me = await someone(baseURL!, { as: unique("other"), plan: "premium" });
    const [first, second] = [randomUUID(), randomUUID()];
    const both = await Promise.all([first, second].map((buildId) => draft(me, { buildId, notes: "stand-in: slow" })));
    expect(both.map((r) => r.status()).sort()).toEqual([200, 409]);
    const waits = both.findIndex((r) => r.status() === 409);
    expect(await both[waits]!.json()).toMatchObject({ why: "running" });
    expect((await draft(me, { buildId: [first, second][waits] })).status()).toBe(200);
    expect((await state(me)).projects).toBe(2);
  });

  test("while it is being written the state says so", async ({ baseURL }) => {
    const me = await someone(baseURL!, { as: unique("busy") });
    const buildId = randomUUID();
    const going = draft(me, { buildId, notes: "stand-in: slow" });
    await expect.poll(async () => (await state(me, buildId)).build?.state, { intervals: [100] }).toBe("writing");
    expect((await going).status()).toBe(200);
    expect((await state(me, buildId)).build?.state).toBe("done");
  });

  test("somebody else's buildId finds nothing of theirs and makes your own", async ({ baseURL }) => {
    const buildId = randomUUID();
    const theirs = (await (await draft(await someone(baseURL!, { as: unique("owner") }), { buildId })).json()) as StartDraft;
    const me = await someone(baseURL!, { as: unique("thief") });
    expect((await state(me, buildId)).build).toEqual({ state: "none" });
    expect((await me.post("/api/exhbts/draft", { data: { buildId } })).status()).toBe(400);
    const mine = (await (await draft(me, { buildId })).json()) as StartDraft;
    expect(mine.id).not.toBe(theirs.id);
    expect((await state(me, buildId)).build).toEqual({ state: "done", id: mine.id });
  });

  test("a failed draft is told apart, uses nothing up, and can be tried again with the same id", async ({ baseURL }) => {
    const me = await someone(baseURL!, { as: unique("fails") });
    const buildId = randomUUID();
    const failed = await draft(me, { buildId, notes: "stand-in: fail" });
    expect(failed.status()).toBe(502);
    expect(await failed.json()).toMatchObject({ why: "ai" });
    expect(await state(me, buildId)).toMatchObject({ projects: 0, draft: { ok: true }, build: { state: "none" } });
    expect((await draft(me, { buildId })).status()).toBe(200);
  });

  test("a buildId that isn't a UUID, signed out, and nothing to write from", async ({ baseURL }) => {
    const me = await someone(baseURL!, { as: unique("shape") });
    for (const buildId of ["x", 7, null, "", { a: 1 }]) expect((await draft(me, { buildId })).status(), JSON.stringify(buildId)).toBe(400);
    expect(await (await draft(me, { buildId: randomUUID(), text: "too short" })).json()).toMatchObject({ why: "thin" });
    expect((await draft(await someone(baseURL!), { buildId: randomUUID() })).status()).toBe(401);
  });

  test("one connection begins a lecture's worth of drafts a day and no more, and the state says why before a file is sent", async ({ baseURL }) => {
    const from = address();
    await counted(await someone(baseURL!, { from }), from, "draft_started", DRAFTS_A_DAY - 2);
    for (let i = 0; i < 2; i++) expect((await draft(await someone(baseURL!, { from, as: unique("farm") }), { buildId: randomUUID() })).status()).toBe(200);
    const me = await someone(baseURL!, { from, as: unique("farm") });
    expect((await state(me)).draft).toMatchObject({ ok: false, why: "connection" });
    const over = await draft(me, { buildId: randomUUID() });
    expect(over.status()).toBe(429);
    expect(await over.json()).toMatchObject({ why: "connection" });
    expect((await state(me)).projects).toBe(0);
    // Somebody paying on the same network isn't held by it.
    const paid = await someone(baseURL!, { from, as: unique("paid"), plan: "premium" });
    expect((await state(paid)).draft).toEqual({ ok: true });
    expect((await draft(paid, { buildId: randomUUID() })).status()).toBe(200);
  });

  test("the month's draft used: when one frees up is said", async ({ baseURL }) => {
    const me = await someone(baseURL!, { as: unique("used") });
    await me.post("/dev/events", { data: { tag: unique("used"), events: Array.from({ length: ENTITLEMENTS.free.draftsPer30Days }, () => ({ name: "exhbt_drafted", mine: true, hoursAgo: 24 })) } });
    const said = (await state(me)).draft;
    expect(said).toMatchObject({ ok: false, why: "used" });
    const days = (Date.parse((said as { freeAt: string }).freeAt) - Date.now()) / 86_400_000;
    expect(Math.round(days)).toBe(29);
    expect(await (await draft(me, { buildId: randomUUID() })).json()).toMatchObject({ why: "used" });
  });

  test.describe("as it was", () => {
    test.use({ storageState: AS_IT_WAS });
    test("without one, or with the switch off, the answer is the one it was", async ({ baseURL }) => {
      const today = ["format", "formatReason", "id", "unverified"];
      const plain = await draft(await someone(baseURL!, { as: unique("plain") }), {});
      expect(plain.status()).toBe(200);
      expect(Object.keys((await plain.json()) as object).sort()).toEqual(today);
      const off = await someone(baseURL!, { as: unique("plainoff"), to: "off" });
      const ignored = await draft(off, { buildId: "not even a uuid" });
      expect(ignored.status()).toBe(200);
      expect(Object.keys((await ignored.json()) as object).sort()).toEqual(today);
      const refused = (await (await draft(off, { text: "short" })).json()) as object;
      // Every refusal says why, whatever the switches say (decision 0048).
      expect(refused).toEqual({ error: expect.any(String), why: "thin" });
    });
  });
});

test.describe("counting what people do", () => {
  test("fixed words and whole numbers only", () => {
    const ok = (e: unknown) => StartEventSchema.safeParse(e).success;
    expect(ok({ name: "build_started", files: 2 })).toBe(true);
    expect(ok({ name: "build_next", to: "photo" })).toBe(true);
    for (const e of [{ name: "build_started", files: 2, link: "priya" }, { name: "build_next", to: "priya@example.com" }, { name: "build_failed", step: "Museum archivist" }, { name: "username_claimed" }, { name: "build_done", project: true, seconds: 1.5, flagged: 0 }, null]) {
      expect(ok(e), JSON.stringify(e)).toBe(false);
    }
  });

  test("signed in, a listed event is kept; signed out, or anything else, nothing is", async ({ baseURL }) => {
    const send = (who: APIRequestContext, data: object) => who.post("/api/build/event", { data });
    const as = unique("events");
    const me = await someone(baseURL!, { as });
    expect((await send(me, { name: "build_next", to: "photo" })).status()).toBe(204);
    expect((await send(me, { name: "build_next", to: "photo", note: "hello" })).status()).toBe(400);
    expect((await send(await someone(baseURL!), { name: "build_next", to: "photo" })).status()).toBe(401);
    const mine = (await eventsOf(me, "build_next")).filter((e) => e.userId?.includes(as));
    expect(mine.map((e) => e.props)).toEqual([{ to: "photo" }]);
    expect((await eventsOf(me, "build_next")).filter((e) => e.userId === null)).toEqual([]);
  });
});
