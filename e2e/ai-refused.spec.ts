import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test } from "@playwright/test";
import { on } from "./graphs-stores";

/*
 * What people get if the AI service turns down the longer request that a story, a tile or a page for a job needs (decisions
 * 0053, 0050 and 0049; lib/ai/plainer.ts): the draft, or the job page, they had before. The service here is a small server
 * of the test's own, asked by the app's own client. No page is opened, and no AI is called.
 */

on("memory"); // graphs-stores answers `server-only`, which the two files below carry.
/* eslint-disable @typescript-eslint/no-require-imports */
const draft = require("../lib/ai/exhbt-draft") as typeof import("../lib/ai/exhbt-draft");
const job = require("../lib/ai/job-match") as typeof import("../lib/ai/job-match");
/* eslint-enable @typescript-eslint/no-require-imports */

type Asked = { output_config: { format: { schema: { properties: Record<string, unknown> } } } };
const DRAFT = { format: "case-study", formatReason: "question-findings", title: "Would a second till cut the queue?", summary: "The wait fell from 11 to 4 minutes.", context: "", whereWhen: "", skills: ["Timing"], gap: "The queue was long.", gapHighlight: "", flow: [{ step: "Timed the queue", detail: "" }], findings: ["The wait fell from 11 to 4 minutes."], charts: [], quote: { text: "", name: "", role: "" }, next: "", aim: "", aimIsHypothesis: false, conclusion: "", references: [], role: "", links: [], numbers: [] };
const MATCH = { picks: [{ ref: "E1", reason: "Cut a queue from 11 to 4 minutes." }], intro: "I cut a queue from 11 to 4 minutes." };
const EXTRAS = ["turn", "result", "missing"];

let service: Server, asked: string[][], say: (extras: string[]) => number;
const kept = ["ANTHROPIC_BASE_URL", "ANTHROPIC_API_KEY", "ANTHROPIC_API_KEYS"].map((k) => [k, process.env[k]] as const);
test.beforeAll(async () => {
  service = createServer((req, res) => {
    let body = "";
    req.on("data", (d: Buffer) => (body += d.toString()));
    req.on("end", () => {
      const fields = Object.keys((JSON.parse(body) as Asked).output_config.format.schema.properties);
      const extras = EXTRAS.filter((x) => fields.includes(x));
      asked.push(extras);
      const status = say(extras);
      const answer = fields.includes("picks") ? MATCH : DRAFT;
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(status === 200 ? { id: "m", type: "message", role: "assistant", model: "test", stop_reason: "end_turn", stop_sequence: null, content: [{ type: "text", text: JSON.stringify(answer) }], usage: { input_tokens: 10, output_tokens: 20 } } : { type: "error", error: { type: status === 400 ? "invalid_request_error" : "api_error", message: "no" } }));
    });
  });
  await new Promise<void>((up) => service.listen(0, "127.0.0.1", up));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(service.address() as AddressInfo).port}`;
  process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEYS = "a-key-for-the-tests-own-server";
});
test.afterAll(async () => {
  for (const [k, v] of kept) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  await new Promise((shut) => service.close(shut));
});
test.beforeEach(() => void (asked = []));

const INPUT = { text: "I timed the queue. The wait fell from 11 to 4 minutes.", layouts: "seven" as const };
const ONCE = { timeout: 20_000, maxRetries: 0 };
const JOB = { company: "Skerrow", roleTitle: "Analyst", description: "You will time queues and cut waits.", candidates: [{ id: "a", title: "Would a second till cut the queue?", context: "", skills: ["Timing"], findings: ["The wait fell from 11 to 4 minutes."], steps: ["Timed the queue"] }] };
const refuseLonger = (extras: string[]) => (extras.length ? 400 : 200);

test("a draft asked for a story and a tile's words is written without them if the longer request is turned down", async () => {
  say = refuseLonger;
  const got = await draft.draftExhbt({ ...INPUT, story: true, tiles: true }, ONCE);
  expect(asked).toEqual([["turn", "result"], []]);
  expect(got.doc.title).toBe(DRAFT.title);
  expect(got.doc.story).toBeFalsy();
  // Either alone does the same.
  for (const one of [{ story: true }, { tiles: true }]) expect((await draft.draftExhbt({ ...INPUT, ...one }, ONCE)).doc.title).toBe(DRAFT.title);
});

test("a page for a job is made without the advert's words if the longer request is turned down", async () => {
  say = refuseLonger;
  const got = await job.matchExhbtsToJob({ ...JOB, tiles: true });
  expect(asked).toEqual([["missing"], []]);
  expect(got.picks.map((p) => [p.exhbtId, p.asks])).toEqual([["a", undefined]]);
});

test("nothing is asked twice when the longer request is taken, when neither is asked for, or when the service itself is down", async () => {
  say = () => 200;
  expect((await draft.draftExhbt({ ...INPUT, story: true }, ONCE)).doc.title).toBe(DRAFT.title);
  expect(asked).toEqual([["turn"]]);
  asked = [];
  say = () => 400;
  await expect(draft.draftExhbt(INPUT, ONCE)).rejects.toMatchObject({ reason: "service", status: 400 });
  expect(asked).toEqual([[]]);
  asked = [];
  say = () => 529;
  await expect(draft.draftExhbt({ ...INPUT, story: true, tiles: true }, ONCE)).rejects.toMatchObject({ reason: "service", status: 529 });
  expect(asked).toEqual([["turn", "result"]]);
});

test("if both are turned down, the person hears that no draft was written, as before", async () => {
  say = () => 400;
  await expect(draft.draftExhbt({ ...INPUT, story: true, tiles: true }, ONCE)).rejects.toMatchObject({ reason: "service", status: 400 });
  expect(asked).toEqual([["turn", "result"], []]);
});
