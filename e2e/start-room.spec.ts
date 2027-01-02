import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { LIMITS, TOO_MANY_EMAILS } from "../lib/login-limits";
import type { LinkChecked } from "../lib/start-types";
import { on } from "./graphs-stores";

/*
 * A lecture room that starts at once (decision 0045): forty people on one Wi-Fi, which is one network address to us, each from the
 * check of their link to a draft and a roadmap. It opens no page and runs what the start's own requests run, because the suite's server raises
 * the number of emails an hour (EXHBT_LOGINS_PER_HOUR) and of roadmaps a day, and here they are the live site's.
 */

const ROOM = 40;
/** Names looked up before somebody has one they like. */
const LOOKS = 3;

/** The request these run in: whose browser it is, and the room's address. */
const who = { cookies: {} as Record<string, string>, from: "" };
/* eslint-disable @typescript-eslint/no-require-imports */
const request = require("next/headers") as Record<string, unknown>;
const cache = require("next/cache") as Record<string, unknown>;
const { CONNECTION_LIMITS } = require("../lib/connection-limit") as typeof import("../lib/connection-limit");
const link = require("../app/api/build/link/route") as { POST(req: Request): Promise<Response> };
const drafts = require("../app/api/exhbts/draft/route") as { POST(req: Request): Promise<Response> };
const { emailStartLink } = require("../app/(start)/build/server") as { emailStartLink(address: string, buildId: string): Promise<{ ok: boolean; error?: string }> };
const { claimUsername } = require("../app/(app)/portfolio/claim-username") as { claimUsername(name: string): Promise<{ saved?: boolean; error?: string } | undefined> };
const { createRoadmapFor } = require("../lib/roadmap-create") as typeof import("../lib/roadmap-create");
/* eslint-enable @typescript-eslint/no-require-imports */

const real = { headers: request.headers, cookies: request.cookies, revalidatePath: cache.revalidatePath }, was = process.env.EXHBT_START;
test.beforeAll(() => {
  process.env.EXHBT_START = "on";
  request.headers = async () => new Headers({ "x-forwarded-for": who.from, host: "app.test" });
  request.cookies = async () => {
    const jar = new Map(Object.entries(who.cookies).map(([name, value]) => [name, { name, value }]));
    return { get: (n: string) => jar.get(n), has: (n: string) => jar.has(n), getAll: () => [...jar.values()], set: () => {} };
  };
  cache.revalidatePath = () => {};
});
test.afterAll(() => {
  // For a spec that runs after this one in the same process.
  Object.assign(request, { headers: real.headers, cookies: real.cookies });
  cache.revalidatePath = real.revalidatePath;
  if (was === undefined) delete process.env.EXHBT_START;
  else process.env.EXHBT_START = was;
});

const asked = (body: object) => new Request("https://app.test/", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
const ROADMAP = { targetRole: "Data analyst", advert: "", cvText: "", situation: "at_university" as const, situationDetail: "", education: "BSc Data Science, University of Example, 2027.", skills: "" };
const NOTES = "I timed how long people waited at the surgery on Mill Road for four weeks. I logged 212 visits in a spreadsheet. The average wait fell from 23 minutes to 14 minutes after we moved the booking desk.";

test("forty people on one Wi-Fi get from the check of their link to a draft and a roadmap in one hour, and one more is still refused", async () => {
  test.setTimeout(240_000);
  on("memory");
  const room = `room${Date.now().toString(36)}`;
  who.from = `203.0.113.${Math.floor(Math.random() * 255)}`;
  for (let i = 0; i < ROOM; i++) {
    const name = `${room}n${i}`, email = `${name}@example.com`, build = randomUUID();
    who.cookies = {};
    for (let look = LOOKS; look > 0; look--) {
      const res = await link.POST(asked({ names: [look > 1 ? `${name}x${look}` : name] }));
      expect(res.status, `student ${i + 1}, look ${LOOKS - look + 1}`).toBe(200);
      expect(((await res.json()) as LinkChecked).names[0]!.answer).toBe("free");
    }
    expect(await emailStartLink(email, build), `student ${i + 1}`).toMatchObject({ ok: true });
    // They open the link they were sent.
    who.cookies = { exhbt_dev_user: email };
    expect(await claimUsername(name), `student ${i + 1}`).toEqual({ name, saved: true });
    const res = await drafts.POST(asked({ text: NOTES, buildId: build }));
    expect(res.status, `student ${i + 1}: ${res.ok ? "" : await res.text()}`).toBe(200);
    // The other thing an affiliate asks a room to try, before anybody has an account.
    expect(await createRoadmapFor(ROADMAP, null), `student ${i + 1}'s roadmap`).toMatchObject({ ok: true });
  }

  // One more in the room meets each limit, and somebody somewhere else meets none.
  who.cookies = {};
  for (let i = ROOM; i < LIMITS.emailsPerConnection; i++) expect(await emailStartLink(`${room}n${i}@example.com`, randomUUID()), `email ${i + 1}`).toMatchObject({ ok: true });
  expect(await emailStartLink(`${room}last@example.com`, randomUUID())).toEqual({ ok: false, error: TOO_MANY_EMAILS });
  expect((await link.POST(asked({ names: [`${room}last`] }))).status).toBe(429);
  expect(await createRoadmapFor(ROADMAP, null)).toEqual({ ok: false, error: "Too many roadmaps from this connection today. Please try again tomorrow." });
  who.from = "203.0.114.1";
  expect(await emailStartLink(`${room}last@example.com`, randomUUID())).toMatchObject({ ok: true });
  expect((await link.POST(asked({ names: [`${room}last`] }))).status).toBe(200);
  expect(await createRoadmapFor(ROADMAP, null)).toMatchObject({ ok: true });
});

test("the room's numbers, written out here on purpose", () => {
  expect(LIMITS).toMatchObject({ emailsPerConnection: 60, emailsPerAddress: 3 });
  expect(CONNECTION_LIMITS).toEqual({ build_link_checked: { most: 120, hours: 1 }, username_claimed: { most: 40, hours: 24 }, draft_started: { most: 40, hours: 24 }, trial_counted: { most: 200, hours: 24 } });
});
