import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { planEndedEmail } from "../lib/email/templates/plan-notices";
import { PLAN_NAMES, TRIAL_DAYS, TRIAL_PLAN } from "../lib/entitlements";
import { canStartTrial, trialRunning, type PlanTrial, type TrialStanding } from "../lib/trial-rules";
import { lastTrialDay, trialEnd } from "../lib/trial";
import { trialOn } from "../lib/trial-switch";
import * as words from "../lib/trial-words";
import { calls, missing, on, STORES, tables, type Which } from "./graphs-stores";
import { answerNext, jar, putNextBack, set, signIn } from "./signed-in";

/*
 * The free trial's rules (decision 0069), with no page open: who can have one, when it ends, that there is one for each account, and the
 * plan somebody is on before, during and after it, in both stores. What the pages do with it is e2e/trial-pages.spec.ts.
 */
/* eslint-disable @typescript-eslint/no-require-imports -- loaded after graphs-stores.ts has answered for `server-only` */
const { startTrialFor } = require("../lib/trial-server") as typeof import("../lib/trial-server");
const { memorySnapshot, setPlanForDevelopment } = require("../lib/store") as typeof import("../lib/store");
const { CONNECTION_LIMITS } = require("../lib/connection-limit") as typeof import("../lib/connection-limit");
/* eslint-enable @typescript-eslint/no-require-imports */

const DAY = 86_400_000;
const at = (iso: string) => Date.parse(iso);

test.describe("The rule", () => {
  const nobody: TrialStanding = { subscribed: false, paying: false, licensed: false, trial: null };
  const had: PlanTrial = { plan: "premium", startedAt: "2026-12-01T10:00:00.000Z", endsAt: "2026-12-09T00:00:00.000Z" };
  test("one for somebody who has had no plan, licence or trial, and a plain reason for everybody else", () => {
    expect(canStartTrial(nobody)).toEqual({ ok: true });
    for (const [why, standing] of Object.entries({
      "a plan now": { ...nobody, subscribed: true, paying: true },
      "a plan once": { ...nobody, subscribed: true },
      "a licence": { ...nobody, licensed: true },
      "a trial, over": { ...nobody, trial: had },
    }))
      expect(canStartTrial(standing), why).toMatchObject({ ok: false, reason: expect.stringMatching(/\.$/) });
  });
  test("it counts from the moment it starts until the moment it ends, by the clock alone", () => {
    expect([trialRunning(had, at(had.startedAt) - 1), trialRunning(had, at(had.startedAt)), trialRunning(had, at(had.endsAt) - 1), trialRunning(had, at(had.endsAt))]).toEqual([false, true, true, false]);
  });
  test("the switch is on for the word on, and nothing else", () => {
    expect(["on", "off", "", "1", "ON", undefined].map((v) => trialOn(v ?? ""))).toEqual([true, false, false, false, false, false]);
  });
});

test.describe("When it ends", () => {
  test(`at London's midnight, at the end of the ${TRIAL_DAYS}th day after the day it starts`, () => {
    for (const [what, began, ends, last] of [
      ["in winter", "2027-01-02T15:30:00Z", "2027-01-10T00:00:00.000Z", "9 January 2027"],
      ["in summer, when midnight is 23:00 UTC", "2027-07-01T09:00:00Z", "2027-07-08T23:00:00.000Z", "8 July 2027"],
      ["a minute before midnight", "2027-01-02T23:59:00Z", "2027-01-10T00:00:00.000Z", "9 January 2027"],
      ["a minute after it", "2027-01-03T00:01:00Z", "2027-01-11T00:00:00.000Z", "10 January 2027"],
      ["just after midnight in summer, still yesterday in UTC", "2027-06-30T23:30:00Z", "2027-07-08T23:00:00.000Z", "8 July 2027"],
      ["over the clocks going forward (28 March)", "2027-03-25T12:00:00Z", "2027-04-01T23:00:00.000Z", "1 April 2027"],
      ["over the clocks going back (31 October)", "2027-10-28T12:00:00Z", "2027-11-05T00:00:00.000Z", "4 November 2027"],
    ] as const) {
      expect(trialEnd(at(began)), what).toBe(ends);
      expect(lastTrialDay(ends), what).toBe(last);
    }
  });
});

test.describe("The words", () => {
  test("name the plan and the days from lib/entitlements.ts, and promise nothing the trial doesn't do", () => {
    const said = Object.values(words).map((w) => (typeof w === "function" ? (w as (x: string) => string)("9 January 2027") : w));
    expect(words.TRY_IT).toBe(`Try ${PLAN_NAMES[TRIAL_PLAN]} free for ${TRIAL_DAYS} days`);
    for (const s of said) {
      expect(s).not.toMatch(/—|!|'|undefined/);
      expect(s).not.toMatch(/\b(just|simply|unlock|seamless)\b/i);
    }
    // Wherever somebody could send the page to an employer, it says that it stops opening.
    for (const s of [words.offerEnds("x"), words.onTrial("x"), words.trialEnds("x"), words.PRICING_ANSWER, words.DAY_AFTER]) expect(s).toContain("stops opening for other people");
  });
  test("a plan ended while the trial runs on isn't said to leave them on another plan", () => {
    const o = { plan: "premium" as const, endsAt: "2027-01-05T10:00:00.000Z", stopped: true, next: "premium" as const, links: { billingUrl: "https://x.test/b", termsUrl: "https://x.test/t", privacyUrl: "https://x.test/p" } };
    expect(planEndedEmail({ ...o, trial: "9 January 2027" }).text).toContain("You still have your free trial of Premium, which runs to the end of 9 January 2027.");
    expect(planEndedEmail(o).text).toContain("your other plan");
  });
});

test.describe("The table", () => {
  const sql = readFileSync("supabase/migrations/20270102000000_plan_trials.sql", "utf8").replace(/--.*$/gm, "");
  test("one row for a person, read by its owner alone and written by nobody but the server", () => {
    expect(sql).toMatch(/user_id uuid primary key references profiles\(id\) on delete cascade/);
    expect(sql).toMatch(/alter table plan_trials enable row level security/);
    expect(sql.match(/create policy/g)).toHaveLength(1);
    expect(sql).toMatch(/create policy "own plan trial" on plan_trials for select using \(user_id = auth\.uid\(\)\)/);
  });
});

for (const which of STORES)
  test.describe(`In the ${which} store`, () => {
    test.beforeAll(answerNext);
    test.afterAll(putNextBack);
    test.beforeEach(() => {
      jar.clear();
      missing.clear();
      tables.clear();
      const m = memorySnapshot();
      if (m) m.events = [];
      set({ EXHBT_TRIAL: "on" });
    });
    test.afterEach(() => missing.clear());

    const free = () => signIn(which, { plan: "free", projects: [] });
    const now = () => ({ plan: TRIAL_PLAN, startedAt: new Date().toISOString(), endsAt: trialEnd(Date.now()) }) satisfies PlanTrial;
    /** The trial they have, moved back so that it is over. */
    const expire = (userId: string) => {
      const then = new Date(Date.now() - 1000).toISOString(), before = new Date(Date.now() - 9 * DAY).toISOString();
      if (which === "supabase") Object.assign(tables.get("plan_trials")!.find((r) => r.user_id === userId)!, { started_at: before, ends_at: then });
      else Object.assign(memorySnapshot()!.trials.get(userId)!, { startedAt: before, endsAt: then });
    };
    const events = (name: string) => (which === "supabase" ? (tables.get("events") ?? []).filter((e) => e.name === name).map((e) => ({ userId: e.user_id as string | null, props: e.props as Record<string, unknown> })) : memorySnapshot()!.events.filter((e) => e.name === name));
    const buy = (w: Which, userId: string, sub: { id: string; plan: "premium" | "max"; status: string }) =>
      on(w).store.upsertSubscription({ userId, plan: sub.plan, status: sub.status, subscriptionId: sub.id, customerId: "cus_1", renewsAt: null } as never);

    test("pressing it puts them on the plan until its end, and then they're on Free with no help", async () => {
      const me = await free();
      expect(await me.store.planFor(me.userId)).toBe("free");
      const said = await startTrialFor(me.userId);
      expect(said).toEqual({ ok: true, last: lastTrialDay(trialEnd(Date.now())) });
      expect(await me.store.planFor(me.userId)).toBe(TRIAL_PLAN);
      expect(events("trial_started")).toMatchObject([{ userId: me.userId, props: { plan: TRIAL_PLAN, ends: trialEnd(Date.now()) } }]);
      expect(await me.store.getSubscription(me.userId)).toBeNull();
      expire(me.userId);
      expect(await me.store.planFor(me.userId)).toBe("free");
      // Another go gives neither a second nor a longer one.
      expect(await startTrialFor(me.userId)).toMatchObject({ ok: false });
      expect(await me.store.planFor(me.userId)).toBe("free");
      expect(events("trial_started")).toHaveLength(1);
    });

    test("two presses at once give one trial with one end, and a later one doesn't move it", async () => {
      const me = await free();
      const both = await Promise.all([startTrialFor(me.userId), startTrialFor(me.userId)]);
      expect(both[0]).toMatchObject({ ok: true });
      expect(both[1]).toEqual(both[0]);
      expect(events("trial_started")).toHaveLength(1);
      // The press that started nothing isn't counted against the connection.
      expect(events("trial_counted")).toHaveLength(1);
      const first = (await me.store.trialStanding(me.userId))!.trial!;
      const again = await me.store.startTrial(me.userId, { ...now(), endsAt: trialEnd(Date.now() + 30 * DAY) });
      expect(again!.began).toBe(false);
      expect(at(again!.trial.endsAt)).toBe(at(first.endsAt));
    });

    test("a live plan comes before the trial, and the day it stops the trial counts if it is still running", async () => {
      const me = await free();
      if (which === "memory") memorySnapshot()!.plans.delete(me.userId);
      await startTrialFor(me.userId);
      await buy(which, me.userId, { id: "sub_t", plan: "max", status: "active" });
      expect(await me.store.planFor(me.userId)).toBe("max");
      expect(await me.store.trialStanding(me.userId)).toMatchObject({ subscribed: true, paying: true });
      const end = at(trialEnd(Date.now()));
      expect(await me.store.planFor(me.userId, { subscription: "sub_t", at: new Date(end - 1000).toISOString() })).toBe(TRIAL_PLAN);
      expect(await me.store.planFor(me.userId, { subscription: "sub_t", at: new Date(end).toISOString() })).toBe("free");
    });

    test("nobody who has had a plan is given one, a plan we gave or one long over included", async () => {
      for (const [id, status] of [["sub_old", "canceled"], ["comp_friend", "canceled"], ["comp_now", "active"], ["sub_late", "past_due"]] as const) {
        const me = await free();
        if (which === "memory") memorySnapshot()!.plans.delete(me.userId);
        await buy(which, me.userId, { id, plan: "premium", status });
        expect(await startTrialFor(me.userId), id).toMatchObject({ ok: false, reason: "The free trial is for accounts that haven’t had a paid plan." });
        expect((await me.store.trialStanding(me.userId))!.trial, id).toBeNull();
      }
      expect(events("trial_counted")).toHaveLength(0);
    });

    test("a university's licence comes before a trial, and nobody under one is given one", async () => {
      const me = await free();
      await me.store.startTrial(me.userId, now());
      if (which === "supabase") {
        tables.set("institutions", [{ id: "uni", licence_end: null }]);
        Object.assign(tables.get("profiles")!.find((r) => r.id === me.userId)!, { institution_id: "uni", institutions: { licence_end: null } });
      } else setPlanForDevelopment(me.userId, "institutional");
      expect(await me.store.planFor(me.userId)).toBe("institutional");
      expect(await startTrialFor(me.userId)).toMatchObject({ ok: false, reason: expect.stringContaining("licence") });
    });

    test("with the switch off none starts, a running one stops counting, and the database isn't asked", async () => {
      const me = await free();
      await startTrialFor(me.userId);
      set({ EXHBT_TRIAL: undefined });
      calls.length = 0;
      expect(await me.store.planFor(me.userId)).toBe("free");
      expect(await startTrialFor(me.userId)).toEqual({ ok: false, reason: words.TRIAL_OFF });
      expect(calls.filter((c) => c.startsWith("plan_trials"))).toEqual([]);
      set({ EXHBT_TRIAL: "on" });
      expect(await me.store.planFor(me.userId)).toBe(TRIAL_PLAN);
    });

    test("a connection that has started as many as a day allows is told so, and nothing starts", async () => {
      const first = await free();
      await startTrialFor(first.userId);
      const { ipHash } = events("trial_counted")[0]!.props as { ipHash: string };
      const { most } = CONNECTION_LIMITS.trial_counted;
      for (let i = 1; i < most; i++) await first.store.logEvent("trial_counted", null, { ipHash, claim: `c${i}` });
      const me = await free();
      expect(await startTrialFor(me.userId)).toEqual({ ok: false, reason: words.TRIAL_FULL });
      expect(await me.store.planFor(me.userId)).toBe("free");
    });

    test("it is in the download of their data, and goes with the account", async () => {
      const me = await free();
      expect((await me.store.exportUserData(me.userId)).freeTrial).toBeNull();
      await startTrialFor(me.userId);
      expect((await me.store.exportUserData(me.userId)).freeTrial).toMatchObject({ plan: TRIAL_PLAN });
      await me.store.deleteUserData(me.userId);
      expect((await me.store.trialStanding(me.userId))!.trial).toBeNull();
      // What is left for the counts has no person in it.
      expect(events("trial_started")).toMatchObject([{ userId: null }]);
    });

    if (which === "supabase") {
      test("a database without the table has no trials: nobody's page stops, none starts, and the log says which file to apply", async () => {
        const said: string[] = [], was = console.error;
        console.error = (...a: unknown[]) => void said.push(a.join(" "));
        try {
          const me = await free();
          missing.add("plan_trials");
          expect(await me.store.planFor(me.userId)).toBe("free");
          expect(await me.store.trialStanding(me.userId)).toBeNull();
          expect(await me.store.startTrial(me.userId, now())).toBeNull();
          expect(await startTrialFor(me.userId)).toEqual({ ok: false, reason: words.TRIAL_FAILED });
          expect(said.length).toBeGreaterThan(3);
          for (const line of said) expect(line).toContain("20270102000000_plan_trials.sql");
          expect((await me.store.exportUserData(me.userId)).freeTrial ?? null).toBeNull();
        } finally {
          console.error = was;
        }
      });
      test("somebody who pays costs no question about a trial, and somebody on Free costs one", async () => {
        const paid = await signIn(which, { plan: "max", projects: [] }), me = await free();
        calls.length = 0;
        await paid.store.planFor(paid.userId);
        expect(calls.filter((c) => c === "plan_trials select")).toHaveLength(0);
        await me.store.planFor(me.userId);
        expect(calls.filter((c) => c === "plan_trials select")).toHaveLength(1);
        calls.length = 0;
        await me.store.trialStanding(me.userId);
        expect(calls).toEqual(["profiles select"]);
      });
    }
  });
