import { expect, test } from "@playwright/test";
import { PLAN_NAMES, planFeatures, planLines } from "../lib/entitlements";
import { NOT_FREE, usernameClaimProblem } from "../lib/hosts";
import { jobLinkState, reservedFor } from "../lib/link-rules";
import { nameState } from "../lib/link-suggest";
import { on, STORES, tables } from "./graphs-stores";

/*
 * The rules behind a reserved address (decision 0045) that need no page: when a plan is over for good, whose username a
 * teammate's page may print, and the words. What each screen says and what a stranger gets is e2e/reserved-links.spec.ts.
 */

for (const which of STORES)
  test(`${which}: once Stripe has cancelled a subscription no late message opens the address again, and buying again does`, async () => {
    const { store } = on(which);
    tables.set("subscriptions", []);
    const userId = `late-${which}`;
    // A plan needs its account, as in the live database.
    tables.set("profiles", [...(tables.get("profiles") ?? []), { id: userId }]);
    const sent = (subscriptionId: string, status: string, second: number) =>
      store.upsertSubscription({ userId, plan: "premium", status, customerId: "cus_late", subscriptionId, renewsAt: null, lastEventAt: new Date(Date.UTC(2026, 11, 24, 12, 0, second)).toISOString() });
    const now = async () => (await store.getSubscription(userId))?.status;
    const [first, second] = [`sub_a_${which}`, `sub_b_${which}`];

    expect(await sent(first, "active", 10)).toBe(true);
    expect(await sent(first, "past_due", 5), "older than what is stored").toBe(false);
    expect(await sent(first, "past_due", 20)).toBe(true);
    expect(await sent(first, "canceled", 30)).toBe(true);
    // The same second, and later: neither brings it back.
    expect(await sent(first, "active", 30)).toBe(false);
    expect(await sent(first, "past_due", 40)).toBe(false);
    expect(await now()).toBe("canceled");
    // Coming back is a new subscription at Stripe.
    expect(await sent(second, "active", 50)).toBe(true);
    expect(await now()).toBe("active");
  });

test("a teammate with no name is \"Teammate\" on somebody else's page while their address is only reserved", async () => {
  const { store, teamFor } = on("memory");
  await store.claimUsername("mate-free", "mate-reserved");
  await store.addMember({ exhbtId: "root-1", userId: "mate-free", role: "Design" });
  const [mate] = await teamFor({ id: "root-1", userId: "owner-1", teamOf: null });
  expect(mate).toMatchObject({ name: "Teammate", role: "Design", href: null });
});

test("Free's list says the address is reserved while Free can have one, and no paid plan's list changes", () => {
  const line = "Your address reserved for you";
  expect(planFeatures("free", { reserves: true })).toContain(line);
  expect(planLines("free", { reserves: true })).toContain(line);
  expect(planFeatures("free")).not.toContain(line);
  for (const plan of ["premium", "max"] as const) expect(planFeatures(plan, { reserves: true })).toEqual(planFeatures(plan));
});

test("a job link is live only where the plan opens it", () => {
  expect([jobLinkState(true, true), jobLinkState(true, false), jobLinkState(false, true), jobLinkState(false, false)]).toEqual(["Live", "Not open", "Off", "Off"]);
});

test("\"reserved\" is said of a person's own address, and never of a name they are refused", () => {
  expect(reservedFor("alex")).toBe(`alex.exhbt.co.uk is reserved for you. Nobody else can take it, and nothing opens at it until you’re on ${PLAN_NAMES.premium}.`);
  for (const name of ["admin", "hmrc", "name"]) expect(usernameClaimProblem(name), name).toBe(NOT_FREE);
  for (const typed of ["admin", "hmrc"]) expect(nameState(typed, 60).why, typed).not.toMatch(/reserved|kept/);
});
