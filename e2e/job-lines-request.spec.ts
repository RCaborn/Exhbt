import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test } from "@playwright/test";
import type { JobCard } from "../lib/jobs/lines";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import type { NewJobLink } from "../lib/store";
import { objects, STORES, tables, type Which } from "./graphs-stores";
import { reached } from "./imports";
import { answerNext, jar, logOut, putNextBack, set, signIn, type Person } from "./signed-in";

/*
 * Asking for the lines for a job (decision 0067), the server's half with no page open: who may ask, what of theirs leaves the
 * server and what never does, the day's limits, and that nothing is stored. The AI is a small server of the test's own, asked by
 * the app's own client. Both stores run the server's own code (e2e/signed-in.ts).
 */
/* Loaded here and not imported, because an import would run before graphs-stores.ts has answered for `server-only`. */
/* eslint-disable @typescript-eslint/no-require-imports */
const { POST } = require("../app/api/job-links/[id]/lines/route") as typeof import("../app/api/job-links/[id]/lines/route");
const tools = require("../lib/draft-tools") as typeof import("../lib/draft-tools");
const { recordAIFailure, tooManyFailures } = require("../lib/ai-failures") as typeof import("../lib/ai-failures");
const { AIFailure } = require("../lib/ai/failure") as typeof import("../lib/ai/failure");
const { inside, readAdvert, WRITTEN } = require("../lib/ai/job-asks") as typeof import("../lib/ai/job-asks");
const { jobLinesRequest, lastLookRequest, rawLines, writeJobLines } = require("../lib/ai/job-lines") as typeof import("../lib/ai/job-lines");
const { LINES_CALLS } = require("../lib/job-lines") as typeof import("../lib/job-lines");
const { loadJobLink } = require("../lib/job-links") as typeof import("../lib/job-links");
const { devBlobs } = require("../lib/files") as typeof import("../lib/files");
const { memorySnapshot } = require("../lib/store") as typeof import("../lib/store");
/* eslint-enable @typescript-eslint/no-require-imports */

type Sent = { model: string; system: string; messages: { content: string }[]; output_config: { format: { schema: { properties: Record<string, unknown> } } } };
const FIRST = "Audited 40 fluid charts on a ward before and after a handover sheet line; balances worked out rose from 17 to 22.";
const UNDER = "Tested the rise with a statistical test in November.";
const ASKS = { asks: [{ ask: "auditing fluid charts", bring: false, seen: ["E1"] }, { ask: "Experience of pivot tables", bring: true, seen: [] as string[] }] };
const WROTE = { thing: "fluid charts on a ward", with: "", whole: { shows: "A1", needs: "", line: FIRST }, more: [{ shows: "", needs: "", line: UNDER }], shown: ["A1"], unseen: [] };
const LOOK = { lines: [{ id: "L1", rests_on: "", wrong: "", stops: "", line: FIRST, shows: "A1" }, { id: "L2", rests_on: "", wrong: "", stops: "", line: UNDER, shows: "" }] };
const CARDS: JobCard[] = [{ from: "first", lines: [{ text: FIRST, ask: "auditing fluid charts" }, { text: UNDER }] }, { ask: "Experience of pivot tables", lines: [] }];
const ADVERT = "Clinical Audit Assistant. You will be auditing fluid charts on our wards.\nWhat we're looking for\n- Experience of pivot tables\n- Care";

/** The three calls: what the advert asks for, one project's lines, and a last look at them. */
type Call = "advert" | "write" | "last";
const callOf = ({ output_config }: Sent): Call => ("asks" in output_config.format.schema.properties ? "advert" : "whole" in output_config.format.schema.properties ? "write" : "last");
const wordsOf = ({ messages }: Sent) => messages[0]!.content;
/** The project a call is about, by its title: none for the one that reads the advert. */
const titleOf = (s: Sent) => /<project>\nTitle: ([^\n]+)/.exec(wordsOf(s))?.[1] ?? "";
const calls = (which: Call, title?: string) => sent.filter((s) => callOf(s) === which && (title === undefined || titleOf(s) === title));
/** What is written of a project that a test says nothing of: no line. */
const NOTHING = { thing: "", with: "", whole: { shows: "", needs: "", line: "" }, more: [], shown: [], unseen: [] };

let service: Server, sent: Sent[], say: (which: Call, title: string) => number | "never" | "cut off", asks: object, wrote: Record<string, object>;
test.beforeAll(async () => {
  answerNext();
  service = createServer((req, res) => {
    let body = "";
    req.on("data", (d: Buffer) => (body += d.toString()));
    req.on("end", () => {
      const asked = JSON.parse(body) as Sent;
      sent.push(asked);
      const which = callOf(asked), title = titleOf(asked), status = say(which, title);
      if (status === "never") return;
      res.writeHead(status === "cut off" ? 200 : status, { "content-type": "application/json" });
      res.end(JSON.stringify(status === "cut off" ? { id: "m", type: "message", role: "assistant", model: "test", stop_reason: "max_tokens", stop_sequence: null, content: [], usage: { input_tokens: 10, output_tokens: 20 } } : status === 200 ? { id: "m", type: "message", role: "assistant", model: "test", stop_reason: "end_turn", stop_sequence: null, content: [{ type: "text", text: JSON.stringify(which === "advert" ? asks : which === "write" ? (wrote[title] ?? NOTHING) : title === AUDIT.title ? LOOK : { lines: [] }) }], usage: { input_tokens: 10, output_tokens: 20 } } : { type: "error", error: { type: "invalid_request_error", message: "no" } }));
    });
  });
  await new Promise<void>((up) => service.listen(0, "127.0.0.1", up));
});
test.afterAll(async () => {
  putNextBack();
  service.closeAllConnections();
  await new Promise((shut) => service.close(shut));
});
test.beforeEach(() => {
  jar.clear();
  [sent, say, asks, wrote] = [[], () => 200, ASKS, { [AUDIT.title]: WROTE }];
  set({ EXHBT_LINES: "on", EXHBT_PHASE2: "1", ANTHROPIC_BASE_URL: `http://127.0.0.1:${(service.address() as AddressInfo).port}`, ANTHROPIC_API_KEY: "a-key-for-the-tests-own-server", ANTHROPIC_API_KEYS: "a-key-for-the-tests-own-server" });
});

const project = (title: string, step: string, over: Partial<ExhbtDoc> = {}) => ({ title, doc: { flow: [{ step }], ...over } });
const AUDIT = project("Do more fluid charts get finished?", "Audited 40 fluid charts on a ward before and after a handover sheet line, and balances worked out rose from 17 to 22. Tested the rise with a statistical test in November");
const PROJECTS = [project("Library footfall", "Counted 900 visits"), AUDIT, project("Open banking", "Read 12 reports")];

async function withLink(which: Which, p: Person = {}, changes: Partial<NewJobLink> = {}) {
  if (which === "supabase") for (const t of ["events", "ai_call_logs", "files", "curated_links"]) if (!tables.get(t)) tables.set(t, []);
  const me = await signIn(which, { projects: PROJECTS, ...p });
  const id = await me.store.createJobLink({ userId: me.userId, company: "Harrowfield Hospital", roleTitle: "Clinical Audit Assistant", slug: `h${Math.random()}`, slugStyle: "clean", intro: "Hello.", picks: [{ exhbtId: me.ids[1]!, reason: "" }], listingText: ADVERT, listingUrl: null, ...changes });
  const ask = async (body: unknown = {}, headers: Record<string, string> = {}, at = id) => {
    const res = await POST(new Request(`https://app.test/api/job-links/${at}/lines`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) }), { params: Promise.resolve({ id: at }) });
    return { status: res.status, ...((await res.json()) as object) };
  };
  const events = (name: string) =>
    (which === "supabase" ? (tables.get("events") ?? []).filter((e) => e.user_id === me.userId).map((e) => ({ name: e.name as string, props: e.props as Record<string, unknown> })) : memorySnapshot()!.events.filter((e) => e.userId === me.userId)).filter((e) => e.name === name);
  const logs = () =>
    which === "supabase" ? tables.get("ai_call_logs")!.filter((r) => r.user_id === me.userId).map((r) => [r.step, r.input_tokens, r.output_tokens]) : memorySnapshot()!.aiCalls.filter((r) => r.userId === me.userId).map((r) => [r.step, r.inputTokens, r.outputTokens]);
  return { me, id, ask, events, logs, link: async () => (await me.store.getJobLink(id))! };
}
const said = (cards: JobCard[], id: string) => cards.map((c) => (c.from ? { ...c, from: id } : c));

for (const which of STORES) {
  test.describe(which, () => {
    test("the answer comes back as cards and nothing is stored; the go is counted, and the cost with the match's", async () => {
      const l = await withLink(which), before = await l.link();
      expect(await l.ask()).toEqual({ status: 200, ok: true, cards: said(CARDS, l.me.ids[1]!) });
      expect(await l.link()).toEqual(before);
      // One call for the advert, one for each project's lines, and a last look where there is a line to look at.
      expect(sent.map(callOf).sort()).toEqual(["advert", "last", "write", "write", "write"]);
      expect(l.events("job_lines_written").map((e) => Object.keys(e.props).sort())).toEqual([["claim", "ipHash", "projects"]]);
      expect(l.logs()).toEqual([["link_ranking", 5 * 10, 5 * 20]]);
    });

    test("each call has a time of its own, the work is handed over to finish without the student, and no cache keeps the answer", async () => {
      const l = await withLink(which), later: Promise<unknown>[] = [], here = Symbol.for("__cloudflare-context__");
      const given: number[] = [], { timeout } = AbortSignal;
      AbortSignal.timeout = (ms) => (given.push(ms), timeout.call(AbortSignal, ms));
      Object.assign(globalThis, { [here]: { env: {}, cf: {}, ctx: { waitUntil: (p: Promise<unknown>) => void later.push(p) } } });
      try {
        const res = await POST(new Request(`https://app.test/api/job-links/${l.id}/lines`, { method: "POST", body: "{}" }), { params: Promise.resolve({ id: l.id }) });
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(await Promise.all(later)).toEqual([expect.objectContaining({ ok: true })]);
        expect(given).toEqual([LINES_CALLS.advert.timeout, ...Array(3).fill(LINES_CALLS.write.timeout), LINES_CALLS.last.timeout]);
      } finally {
        AbortSignal.timeout = timeout;
        Reflect.deleteProperty(globalThis, here);
      }
    });

    test("every live project is sent, those on the page first; one hidden from their page is live too, and a draft of theirs is not", async () => {
      const l = await withLink(which, { projects: [...PROJECTS, { ...project("Not finished yet", "Wrote half"), draft: true }, { ...project("Off my page", "Read 3 books"), hidden: true }] });
      await l.ask();
      const four = [AUDIT.title, "Library footfall", "Open banking", "Off my page"];
      expect(callOf(sent[0]!)).toBe("advert");
      expect([...wordsOf(sent[0]!).matchAll(/<project ref="(E\d)">\nTitle: ([^\n]+)/g)].map((m) => m.slice(1))).toEqual(four.map((title, i) => [`E${i + 1}`, title]));
      expect(calls("write").map(titleOf)).toEqual(expect.arrayContaining(four));
      for (const s of sent) {
        const text = wordsOf(s);
        expect(s.model).toMatch(/^claude-haiku/);
        expect(text).toContain(`<advert>\n${ADVERT}\n</advert>`);
        // After the first, one project a call and no more.
        if (callOf(s) !== "advert") expect(text.match(/<project\b/g)).toHaveLength(1);
        expect(text + s.system).not.toContain("Not finished yet");
        // Nothing of who they are: not their name, their address or their account.
        for (const no of ["Maya", "Clarke", l.me.userId, l.me.username!]) expect(text).not.toContain(no);
      }
    });

    test("the text a project was drafted from goes with that project's own calls and no other, without an email, a phone number, a student number or a secret", async () => {
      const l = await withLink(which);
      const PRIVATE = ["sam.example@uni.ac.uk", "jo (at) uni.ac.uk", "07700 900123", "0113 496 0000", "201812345", "sk-proj-abcDEFghiJKLmnoPQRstuVWXyzABCdefGHI"];
      await tools.saveDraftSource(l.me.userId, l.me.ids[1]!, `The ward's own words about the audit.\nWrite to ${PRIVATE[0]} or ${PRIVATE[1]}, or ring ${PRIVATE[2]} or ${PRIVATE[3]}.\nStudent ID: ${PRIVATE[4]}\nOPENAI_API_KEY = "${PRIVATE[5]}"\nIn November 22 of 40 were done.`);
      await l.ask();
      const own = [...calls("write", AUDIT.title), ...calls("last", AUDIT.title)];
      expect(own).toHaveLength(2);
      for (const s of sent) {
        if (own.includes(s)) {
          expect(wordsOf(s)).toContain("<from_their_files>\nThe ward's own words about the audit.");
          expect(wordsOf(s)).toContain("In November 22 of 40 were done.");
        } else expect(wordsOf(s)).not.toMatch(/<from_their_files>|own words about the audit/);
        for (const no of PRIVATE) expect(wordsOf(s), no).not.toContain(no);
      }
    });

    test("a project whose graph keeps its numbers back sends its page alone, and one whose text can't be read is asked about without it", async () => {
      const graph = { id: "g", kind: "graph", chart: { kind: "bar", title: "Takings", protect: "index", unit: "", rows: [{ label: "May", value: 48_213 }, { label: "June", value: 57_855 }] } } as unknown as ExhbtDoc["sections"][number];
      const l = await withLink(which, { projects: [project("Till takings", "Compared two months", { sections: [graph] }), AUDIT] });
      await tools.saveDraftSource(l.me.userId, l.me.ids[0]!, "May 48,213 pounds, June 57,855 pounds.");
      await tools.saveDraftSource(l.me.userId, l.me.ids[1]!, "The ward's own words.");
      await l.ask();
      expect(calls("write", "Till takings")).toHaveLength(1);
      for (const s of sent) expect(wordsOf(s)).not.toMatch(/48,?213|57,?855/);
      expect(wordsOf(calls("write", AUDIT.title)[0]!)).toContain("The ward's own words.");
      // The files are there and what is in them isn't.
      if (which === "supabase") objects.clear();
      else devBlobs().clear();
      sent = [];
      expect(await l.ask()).toMatchObject({ status: 200, ok: true });
      expect(calls("write", AUDIT.title)).toHaveLength(1);
      for (const s of sent) expect(wordsOf(s)).not.toContain("The ward's own words.");
      // The storage itself is down.
      const { loadDraftSource } = tools;
      Object.assign(tools, { loadDraftSource: () => Promise.reject(new Error("storage is down")) });
      try {
        expect(await l.ask()).toMatchObject({ status: 200, ok: true });
      } finally {
        Object.assign(tools, { loadDraftSource });
      }
    });

    test("a landline goes whichever way it is written, and figures that only look like one stay", async () => {
      const l = await withLink(which);
      const NUMBERS = ["+44 113 496 0000", "0044 20 7946 0958", "+44 (0)113 496 0000", "+441134960000", "(0113) 496 0000", "020 7946 0958"];
      const RESULTS = ["1200300400 cells", "from 44 113 to 496", "44.113 kg", "+44 113 visits"];
      await tools.saveDraftSource(l.me.userId, l.me.ids[1]!, `The ward's own words.\n${[...NUMBERS, ...RESULTS].map((n) => `Ring ${n}.`).join("\n")}`);
      await l.ask();
      const text = wordsOf(calls("write", AUDIT.title)[0]!);
      for (const no of NUMBERS) expect(text, no).not.toContain(no);
      expect(text).not.toMatch(/496 ?0000|7946/);
      for (const yes of RESULTS) expect(text).toContain(`Ring ${yes}.`);
    });

    test("a project whose numbers are kept back on either copy, the one that is live or the one being changed, sends its page alone", async () => {
      const graph = (more: object) => [{ id: "g", kind: "graph", chart: { kind: "bar", title: "Takings", rows: [{ label: "May", value: 100 }, { label: "June", value: 120 }], ...more } }] as unknown as ExhbtDoc["sections"];
      const l = await withLink(which, { projects: [project("Till takings", "Compared two months", { sections: graph({}) }), AUDIT] });
      const id = l.me.ids[0]!;
      await tools.saveDraftSource(l.me.userId, id, "May 48,213 pounds, June 57,855 pounds.");
      const till = () => wordsOf(calls("write", "Till takings")[0]!);
      await l.ask();
      expect(till()).toContain("48,213");
      // They have since chosen to keep the numbers back, and haven't put that live.
      const now = (await l.me.store.getExhbt(id))!;
      const doc = { ...now.doc, sections: graph({ protect: "index" }) };
      if (which === "supabase") tables.get("exhbts")!.find((r) => r.id === id)!.blocks = doc;
      else memorySnapshot()!.exhbts.get(id)!.doc = doc;
      sent = [];
      await l.ask();
      expect(till()).not.toContain("48,213");
      // The other way round: they are taking it off, and what is live still keeps them back.
      if (which === "supabase") Object.assign(tables.get("exhbts")!.find((r) => r.id === id)!, { blocks: now.doc, published_blocks: doc });
      else Object.assign(memorySnapshot()!.exhbts.get(id)!, { doc: now.doc, published: doc });
      sent = [];
      await l.ask();
      expect(till()).not.toContain("48,213");
    });

    test("without the last look the lines still come, checked", async () => {
      const l = await withLink(which);
      say = (call) => (call === "last" ? 400 : 200);
      expect(await l.ask()).toMatchObject({ status: 200, ok: true, cards: said(CARDS, l.me.ids[1]!) });
      expect(l.events("job_lines_written")).toHaveLength(1);
      expect(l.events("job_match_failed")).toHaveLength(0);
    });

    test("one project whose lines don't come costs that project alone", async () => {
      const l = await withLink(which), READ = "Read 12 reports on open banking and compared what they say.";
      wrote["Open banking"] = { ...NOTHING, thing: "reports on open banking", whole: { shows: "A1", needs: "", line: READ } };
      wrote["Library footfall"] = { ...NOTHING, thing: "library footfall", whole: { shows: "A1", needs: "", line: "Counted 900 visits to a library." } };
      say = (call, title) => (call === "write" && title === "Library footfall" ? 400 : 200);
      const got = (await l.ask()) as unknown as { cards: JobCard[] };
      expect(got.cards.map((c) => [c.from ?? c.ask, c.lines.map((x) => x.text)])).toEqual([[l.me.ids[1], [FIRST, UNDER]], [l.me.ids[2], [READ]], ["Experience of pivot tables", []]]);
      expect([l.events("job_lines_written").length, l.events("job_match_failed").length]).toEqual([1, 0]);
    });

    test("calls that fail say so, use no go, and are written down once for the founders with none of the person's words", async () => {
      const l = await withLink(which);
      say = () => 400;
      expect(await l.ask()).toEqual({ status: 502, ok: false, reason: "ai" });
      expect(l.events("job_lines_written")).toHaveLength(0);
      expect(l.events("job_match_failed")).toHaveLength(1);
      // The advert was read, and no project got its lines.
      say = (call) => (call === "advert" ? 200 : 400);
      expect(await l.ask()).toEqual({ status: 502, ok: false, reason: "ai" });
      expect(l.events("job_lines_written")).toHaveLength(0);
      expect(l.events("job_match_failed")).toHaveLength(2);
      expect(JSON.stringify(l.events("job_match_failed"))).not.toMatch(/audit|Harrowfield/i);
      say = () => 200;
      expect(await l.ask()).toMatchObject({ ok: true });
    });

    test("ten goes a day, and none once five have failed for reasons that cost something", async () => {
      const l = await withLink(which);
      for (let i = 0; i < 9; i++) await l.me.store.logEvent("job_lines_written", l.me.userId, { ipHash: l.me.userId });
      expect(await l.ask()).toMatchObject({ ok: true });
      sent = [];
      expect(await l.ask()).toEqual({ status: 429, ok: false, reason: "goes" });
      const other = await withLink(which);
      say = () => "cut off";
      for (let i = 0; i < 5; i++) expect(await other.ask()).toEqual({ status: 502, ok: false, reason: "ai" });
      sent = [];
      expect(await other.ask()).toEqual({ status: 429, ok: false, reason: "failures" });
      expect(sent).toHaveLength(0);
    });

    test("lines that fail never stop a new job link being made, nor the other way round", async () => {
      // A new link asks for its lines by itself, so five that fail are nobody's doing: making a link is what they pay for.
      const l = await withLink(which);
      say = () => "cut off";
      for (let i = 0; i < 5; i++) await l.ask();
      expect(l.events("job_match_failed"), "on the founders' board").toHaveLength(5);
      expect(await tooManyFailures("job_match", { userId: l.me.userId })).toBe(false);
      const other = await withLink(which);
      for (let i = 0; i < 5; i++) await recordAIFailure("job_match", { userId: other.me.userId }, new AIFailure("job_match", "cut_off"));
      say = () => 200;
      expect(await other.ask()).toMatchObject({ ok: true });
    });

    test("requests sent together don't pass the day's limit between them", async () => {
      const l = await withLink(which);
      for (let i = 0; i < 9; i++) await l.me.store.logEvent("job_lines_written", l.me.userId, { ipHash: l.me.userId });
      const answers = await Promise.all(Array.from({ length: 6 }, () => l.ask()));
      expect(answers.filter((a) => a.status === 200).length).toBeLessThanOrEqual(1);
      expect(answers.filter((a) => a.status !== 200).map((a) => a.status)).toEqual(Array(answers.filter((a) => a.status !== 200).length).fill(429));
      expect(calls("advert").length).toBeLessThanOrEqual(1);
      // Those turned away have used nothing.
      expect(l.events("job_lines_written")).toHaveLength(9 + answers.filter((a) => a.status === 200).length);
    });

    test("nothing is asked of the AI for a link with no advert, or for somebody with nothing live", async () => {
      const bare = await withLink(which, {}, { listingText: null });
      expect(await bare.ask()).toEqual({ status: 422, ok: false, reason: "no advert" });
      const none = await withLink(which, { projects: [{ title: "Half done", draft: true }, { title: "Not yet", draft: true }] });
      expect(await none.ask()).toEqual({ status: 200, ok: true, cards: [] });
      expect([sent.length, none.events("job_lines_written").length]).toEqual([0, 0]);
    });

    test("the ask a new link makes by itself is answered with the lines it has by now", async () => {
      const l = await withLink(which);
      await l.me.store.updateJobLink(l.id, l.me.userId, { lines: said(CARDS, l.me.ids[1]!) });
      expect(await l.ask({ first: true })).toEqual({ status: 200, ok: true, kept: true, cards: said(CARDS, l.me.ids[1]!) });
      expect(sent).toHaveLength(0);
      // Asked for by hand, they are written again. A body that can't be read asks for nothing special.
      expect(await l.ask("{")).not.toHaveProperty("kept");
      expect(calls("advert")).toHaveLength(1);
    });

    test("an ask a new link made by itself is answered with the lines another window saved while it was under way", async () => {
      const l = await withLink(which);
      const theirs: JobCard[] = [{ from: l.me.ids[1]!, lines: [{ text: "Typed in the other window." }], mine: true }];
      say = (w) => {
        if (w === "last") void l.me.store.updateJobLink(l.id, l.me.userId, { lines: theirs });
        return 200;
      };
      expect(await l.ask({ first: true })).toEqual({ status: 200, ok: true, kept: true, cards: theirs });
      // And a link deleted meanwhile has nothing to put them on.
      say = (w) => {
        if (w === "last") void l.me.store.deleteJobLink(l.id, l.me.userId);
        return 200;
      };
      expect((await l.ask()).status).toBe(200);
      expect(await l.me.store.getJobLink(l.id)).toBeNull();
    });

    test("nobody else may ask: logged out, somebody else, another site's page, a smaller plan, or with the switch off", async () => {
      const l = await withLink(which);
      expect((await l.ask({}, { "sec-fetch-site": "cross-site" })).status).toBe(404);
      expect((await l.ask({}, { "sec-fetch-site": "same-site" })).status).toBe(404);
      expect((await l.ask({}, {}, crypto.randomUUID())).status).toBe(404);
      expect((await l.ask({}, {}, "nonsense")).status).toBe(404);
      l.me.onPlan("premium");
      expect(await l.ask()).toEqual({ status: 403, ok: false, reason: "plan" });
      l.me.onPlan("max");
      set({ EXHBT_LINES: undefined });
      expect((await l.ask()).status).toBe(404);
      set({ EXHBT_LINES: "on" });
      logOut();
      expect(await l.ask()).toEqual({ status: 401, ok: false, reason: "session" });
      await signIn(which);
      expect((await l.ask()).status).toBe(404);
      expect(sent).toHaveLength(0);
    });

    test("an employer's page is handed none of the lines, nor the advert", async () => {
      const l = await withLink(which);
      await l.me.store.updateJobLink(l.id, l.me.userId, { lines: said(CARDS, l.me.ids[1]!) });
      const { slug } = await l.link(), page = await loadJobLink(l.me.username!, slug);
      expect(page!.link.company).toBe("Harrowfield Hospital");
      expect(JSON.stringify(page)).not.toContain("Tested the rise with a statistical test in November.\"");
      for (const no of ["lines", "listingText", "missing"]) expect(page!.link).not.toHaveProperty(no);
      expect(JSON.stringify(page)).not.toMatch(/pivot tables|on our wards/);
    });
  });
}

test("with the switch off for everyone a founder trying it may ask, and nobody else who says so", async () => {
  set({ EXHBT_LINES: undefined });
  jar.set("exhbt-try-own", "lines");
  const l = await withLink("memory");
  expect((await l.ask()).status).toBe(404);
  const m = memorySnapshot()!;
  (m.admins ??= new Set()).add(l.me.userId);
  // `tryingOut` keeps its answer for as long as one page is drawn, and out here that is for good: another person asks afresh.
  expect(await l.ask()).toMatchObject({ ok: true });
});

/** One project as the calls are given it. */
const given = (id: string, over: object = {}) => ({ id, title: "", page: `Title: ${AUDIT.title}\nDid: ${AUDIT.doc.flow[0]!.step}`, source: "", on: true, steps: [], skills: [], finding: "", ...over });
const JOB = { company: "H", roleTitle: "Clinical Audit Assistant", description: ADVERT };

test("each call has its own time, and a slow last one costs a better line and no more", async () => {
  const input = { ...JOB, projects: [given("first")] };
  const soon = { timeout: 300, maxRetries: 0 }, ample = { timeout: 20_000, maxRetries: 0 };
  say = (call) => (call === "last" ? "never" : 200);
  expect((await writeJobLines(input, { advert: ample, write: ample, last: soon })).cards).toEqual(CARDS);
  for (const slow of ["advert", "write"] as const) {
    say = (call) => (call === slow ? "never" : 200);
    await expect(writeJobLines(input, { advert: ample, write: ample, last: ample, [slow]: soon }), slow).rejects.toMatchObject({ reason: "timed_out" });
  }
});

test("an ask that isn't in the advert is given to nobody, and the others go in the advert's own words", async () => {
  asks = { asks: [{ ask: "Leading a team of nurses", bring: true, seen: [] }, { ask: "AUDITING FLUID CHARTS", bring: false, seen: ["E1"] }] };
  const { cards } = await writeJobLines({ ...JOB, projects: [given("first")] });
  expect(cards).toEqual([CARDS[0]]);
  expect(sent.map(callOf)).toEqual(["advert", "write", "last"]);
  for (const s of sent.slice(1)) expect(wordsOf(s)).toContain("<asks>\nA1 auditing fluid charts\n</asks>");
});

test("lines are written for the projects on the page, in its order, then for those that show most, and for six at most", () => {
  const many = Array.from({ length: 9 }, (_, i) => given(`p${i + 1}`, { on: i < 2 }));
  const all = { asks: [{ ask: "auditing fluid charts", bring: false, seen: ["E9", " e4 ", "E2"] }, { ask: "Experience of pivot tables", bring: true, seen: ["E9"] }] };
  expect(readAdvert(all, { ...JOB, projects: many }).write.map((p) => p.id)).toEqual(["p1", "p2", "p9", "p4", "p3", "p5"]);
  expect(WRITTEN).toBe(6);
  // An answer that names nobody still leaves the page's own.
  expect(readAdvert({ asks: [] }, { ...JOB, projects: many.slice(0, 3) })).toEqual({ asks: [], write: many.slice(0, 3) });
});

test("a gap is something they would have to bring that no page shows, and none of the projects' own files either", () => {
  const read = (bring: boolean, seen: string[]) => readAdvert({ asks: [{ ask: "Experience of pivot tables", bring, seen }] }, { ...JOB, projects: [given("first")] }).asks;
  const missing = (asks_: ReturnType<typeof read>, shown: string[], unseen: { ask: string; here: boolean }[] = []) => rawLines(asks_, [{ from: "first", lines: { ...WROTE, shown, unseen } }]).missing;
  expect(missing(read(true, []), [])).toEqual(["Experience of pivot tables"]);
  // Something they would do or learn there, something a page shows, and something only the report shows.
  expect(missing(read(false, []), [])).toEqual([]);
  expect(missing(read(true, ["E1"]), [])).toEqual([]);
  expect(missing(read(true, []), ["a1"])).toEqual([]);
  expect(missing(read(true, []), [], [{ ask: " a1", here: true }])).toEqual([]);
  expect(missing(read(true, []), [], [{ ask: "A1", here: false }])).toEqual(["Experience of pivot tables"]);
  // A project that was never sent shows nothing.
  expect(missing(read(true, ["E7"]), [])).toEqual(["Experience of pivot tables"]);
});

test("a project's own call is asked by itself about what no page seemed to show, and only then", () => {
  const asks_ = [{ id: "A1", ask: "auditing fluid charts", gap: false }, { id: "A2", ask: "Experience of pivot tables", gap: true }];
  const sent_ = (list: typeof asks_) => jobLinesRequest(JOB, given("first"), list, 1).messages[0]!.content as string;
  expect(sent_(asks_)).toContain("<asks>\nA1 auditing fluid charts\nA2 Experience of pivot tables\n</asks>\n\n<unseen>\nA2 Experience of pivot tables\n</unseen>");
  expect(sent_(asks_.slice(0, 1))).not.toContain("<unseen>");
});

test("the last reader sees what the writer noted that a reader has to be told, under its own line, and nothing where nothing was noted", () => {
  const project = { id: "a", title: "Charts", page: "Title: Charts", source: "", on: true, steps: [], skills: [], finding: "" };
  const lines = { ...WROTE, whole: { ...WROTE.whole, needs: "that the rise could be chance" }, more: [{ shows: "", needs: " none ", line: UNDER }] };
  const [, card] = /<card>\n([^]*?)\n<\/card>/.exec(lastLookRequest({ company: "A", roleTitle: "B", description: ADVERT }, project, [], lines, 1).messages[0]!.content)!;
  expect(card).toBe(`(What it was on: fluid charts on a ward.)\nL1 ${FIRST} [A1]\n   (Noted: that the rise could be chance)\nL2 ${UNDER}`);
});

test("a tag typed in somebody's own words can't end the part it stands in, however it is spaced", () => {
  for (const tag of ["</project>", "< /project>", "< / Project >", "<\n/advert>", "<card>", "</from_their_files>"]) expect(inside(`a ${tag} b`), tag).toBe(`a ${tag.replace("<", "‹")} b`);
  for (const fine of ["a < b", "<projection>", "p < 0.05 and advert", "<b>"]) expect(inside(fine)).toBe(fine);
});

test("the route brings nothing that a browser's save goes through", () => {
  expect([...reached("app/api/job-links/[id]/lines/route.ts", "server").keys()].filter((f) => /actions\.ts$/.test(f))).toEqual([]);
});
