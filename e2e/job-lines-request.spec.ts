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
const { recordAIFailure } = require("../lib/ai-failures") as typeof import("../lib/ai-failures");
const { AIFailure } = require("../lib/ai/failure") as typeof import("../lib/ai/failure");
const { writeJobLines } = require("../lib/ai/job-lines") as typeof import("../lib/ai/job-lines");
const { loadJobLink } = require("../lib/job-links") as typeof import("../lib/job-links");
const { devBlobs } = require("../lib/files") as typeof import("../lib/files");
const { memorySnapshot } = require("../lib/store") as typeof import("../lib/store");
/* eslint-enable @typescript-eslint/no-require-imports */

type Sent = { model: string; system: string; messages: { content: string }[]; output_config: { format: { schema: { properties: Record<string, unknown> } } } };
const FIRST = "Audited 40 fluid charts on a ward before and after a handover sheet line; balances worked out rose from 17 to 22.";
const UNDER = "Tested the rise with a statistical test in November.";
const ANSWER = {
  asks: [{ id: "A1", ask: "auditing fluid charts" }, { id: "A2", ask: "Experience of pivot tables" }],
  work: [{ ref: "E1", thing: "fluid charts on a ward", with: "", whole: { shows: "A1", needs: "", line: FIRST }, more: [{ shows: "", needs: "", line: UNDER }] }],
  missing: ["A2"],
};
const LOOK = { lines: [{ id: "E1.1", rests_on: "", wrong: "", stops: "", line: FIRST, shows: "A1" }, { id: "E1.2", rests_on: "", wrong: "", stops: "", line: UNDER, shows: "" }] };
const CARDS: JobCard[] = [{ from: "first", lines: [{ text: FIRST, ask: "auditing fluid charts" }, { text: UNDER }] }, { ask: "Experience of pivot tables", lines: [] }];
const ADVERT = "Clinical Audit Assistant. You will be auditing fluid charts on our wards.\nWhat we're looking for\n- Experience of pivot tables\n- Care";

let service: Server, sent: Sent[], say: (which: "first" | "last") => number | "never";
test.beforeAll(async () => {
  answerNext();
  service = createServer((req, res) => {
    let body = "";
    req.on("data", (d: Buffer) => (body += d.toString()));
    req.on("end", () => {
      const asked = JSON.parse(body) as Sent;
      sent.push(asked);
      const which = "work" in asked.output_config.format.schema.properties ? ("first" as const) : ("last" as const), status = say(which);
      if (status === "never") return;
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(status === 200 ? { id: "m", type: "message", role: "assistant", model: "test", stop_reason: "end_turn", stop_sequence: null, content: [{ type: "text", text: JSON.stringify(which === "first" ? ANSWER : LOOK) }], usage: { input_tokens: 10, output_tokens: 20 } } : { type: "error", error: { type: "invalid_request_error", message: "no" } }));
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
  [sent, say] = [[], () => 200];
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
  const logs = () => (which === "supabase" ? tables.get("ai_call_logs")!.filter((r) => r.user_id === me.userId).map((r) => r.step) : memorySnapshot()!.aiCalls.filter((r) => r.userId === me.userId).map((r) => r.step));
  return { me, id, ask, events, logs, link: async () => (await me.store.getJobLink(id))! };
}
const said = (cards: JobCard[], id: string) => cards.map((c) => (c.from ? { ...c, from: id } : c));

for (const which of STORES) {
  test.describe(which, () => {
    test("the answer comes back as cards and nothing is stored; the go is counted, and the cost with the match's", async () => {
      const l = await withLink(which), before = await l.link();
      expect(await l.ask()).toEqual({ status: 200, ok: true, cards: said(CARDS, l.me.ids[1]!) });
      expect(await l.link()).toEqual(before);
      expect(sent).toHaveLength(2);
      expect(l.events("job_lines_written").map((e) => Object.keys(e.props).sort())).toEqual([["claim", "ipHash", "projects"]]);
      expect(l.logs()).toEqual(["link_ranking"]);
    });

    test("every live project is sent, those on the page first; a draft of theirs and one hidden from their page are not", async () => {
      const l = await withLink(which, { projects: [...PROJECTS, { ...project("Not finished yet", "Wrote half"), draft: true }] });
      await l.ask();
      for (const { messages, system, model } of sent) {
        const text = messages[0]!.content;
        expect(model).toMatch(/^claude-haiku/);
        expect(text).toContain(`<advert>\n${ADVERT}\n</advert>`);
        expect([...text.matchAll(/<project ref="(E\d)" on_page="(\w+)">\nTitle: ([^\n]+)/g)].map((m) => m.slice(1))).toEqual([["E1", "yes", AUDIT.title], ["E2", "no", "Library footfall"], ["E3", "no", "Open banking"]]);
        expect(text + system).not.toContain("Not finished yet");
        // Nothing of who they are: not their name, their address or their account.
        for (const no of ["Maya", "Clarke", l.me.userId, l.me.username!]) expect(text).not.toContain(no);
      }
    });

    test("the text a project was drafted from goes too, without an email, a phone number, a student number or a secret", async () => {
      const l = await withLink(which);
      const PRIVATE = ["sam.example@uni.ac.uk", "jo (at) uni.ac.uk", "07700 900123", "0113 496 0000", "201812345", "sk-proj-abcDEFghiJKLmnoPQRstuVWXyzABCdefGHI"];
      await tools.saveDraftSource(l.me.userId, l.me.ids[1]!, `The ward's own words about the audit.\nWrite to ${PRIVATE[0]} or ${PRIVATE[1]}, or ring ${PRIVATE[2]} or ${PRIVATE[3]}.\nStudent ID: ${PRIVATE[4]}\nOPENAI_API_KEY = "${PRIVATE[5]}"\nIn November 22 of 40 were done.`);
      await l.ask();
      for (const { messages } of sent) {
        expect(messages[0]!.content).toContain("<from_their_files>\nThe ward's own words about the audit.");
        expect(messages[0]!.content).toContain("In November 22 of 40 were done.");
        for (const no of PRIVATE) expect(messages[0]!.content, no).not.toContain(no);
      }
    });

    test("a project whose graph keeps its numbers back sends its page alone, and one whose text can't be read is asked about without it", async () => {
      const graph = { id: "g", kind: "graph", chart: { kind: "bar", title: "Takings", protect: "index", unit: "", data: [{ label: "May", value: 100 }, { label: "June", value: 120 }] } } as unknown as ExhbtDoc["sections"][number];
      const l = await withLink(which, { projects: [project("Till takings", "Compared two months", { sections: [graph] }), AUDIT] });
      await tools.saveDraftSource(l.me.userId, l.me.ids[0]!, "May 48,213 pounds, June 57,855 pounds.");
      await tools.saveDraftSource(l.me.userId, l.me.ids[1]!, "The ward's own words.");
      await l.ask();
      expect(sent[0]!.messages[0]!.content).toContain("Till takings");
      expect(sent[0]!.messages[0]!.content).not.toContain("48,213");
      expect(sent[0]!.messages[0]!.content).toContain("The ward's own words.");
      // The files are there and what is in them isn't.
      if (which === "supabase") objects.clear();
      else devBlobs().clear();
      expect(await l.ask()).toMatchObject({ status: 200, ok: true });
      expect(sent[2]!.messages[0]!.content).not.toContain("The ward's own words.");
      // The storage itself is down.
      const { loadDraftSource } = tools;
      Object.assign(tools, { loadDraftSource: () => Promise.reject(new Error("storage is down")) });
      try {
        expect(await l.ask()).toMatchObject({ status: 200, ok: true });
      } finally {
        Object.assign(tools, { loadDraftSource });
      }
    });

    test("without the second look the lines still come, checked", async () => {
      const l = await withLink(which);
      say = (which_) => (which_ === "first" ? 200 : 400);
      expect(await l.ask()).toMatchObject({ status: 200, ok: true, cards: said(CARDS, l.me.ids[1]!) });
      expect(l.events("job_lines_written")).toHaveLength(1);
      expect(l.events("job_match_failed")).toHaveLength(0);
    });

    test("a call that fails says so, uses no go, and is written down for the founders with none of the person's words", async () => {
      const l = await withLink(which);
      say = () => 400;
      expect(await l.ask()).toEqual({ status: 502, ok: false, reason: "ai" });
      expect(l.events("job_lines_written")).toHaveLength(0);
      expect(l.events("job_match_failed")).toHaveLength(1);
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
      for (let i = 0; i < 5; i++) await recordAIFailure("job_match", { userId: other.me.userId }, new AIFailure("job_match", "cut_off"));
      expect(await other.ask()).toEqual({ status: 429, ok: false, reason: "failures" });
      expect(sent).toHaveLength(0);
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
      expect(sent).toHaveLength(2);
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

    test("an employer's page is handed none of the lines", async () => {
      const l = await withLink(which);
      await l.me.store.updateJobLink(l.id, l.me.userId, { lines: said(CARDS, l.me.ids[1]!) });
      const { slug } = await l.link(), page = await loadJobLink(l.me.username!, slug);
      expect(page!.link.company).toBe("Harrowfield Hospital");
      expect(JSON.stringify(page)).not.toContain("Tested the rise with a statistical test in November.\"");
      expect(page!.link).not.toHaveProperty("lines");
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

test("each call has its own time, and a slow second one costs a better line and no more", async () => {
  const input = { company: "H", roleTitle: "Clinical Audit Assistant", description: ADVERT, projects: [{ id: "first", title: "", page: `Did: ${AUDIT.doc.flow[0]!.step}`, source: "", on: true, steps: [], skills: [], finding: "" }] };
  const soon = { timeout: 300, maxRetries: 0 }, ample = { timeout: 20_000, maxRetries: 0 };
  say = (w) => (w === "last" ? "never" : 200);
  expect((await writeJobLines(input, { first: ample, last: soon })).cards).toEqual(CARDS);
  say = () => "never";
  await expect(writeJobLines(input, { first: soon, last: ample })).rejects.toMatchObject({ reason: "timed_out" });
});

test("the route brings nothing that a browser's save goes through", () => {
  expect([...reached("app/api/job-links/[id]/lines/route.ts", "server").keys()].filter((f) => /actions\.ts$/.test(f))).toEqual([]);
});
