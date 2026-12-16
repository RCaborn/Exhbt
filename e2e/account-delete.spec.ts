import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import Stripe from "stripe";
import { cancelPlans, plansToCancel } from "../lib/account-delete";
import type { SubscriptionRecord } from "../lib/store";

// Deleting an account (app/api/account/delete). A paid plan is cancelled in Stripe before anything is deleted, and
// when it can't be, nothing is deleted. The e2e server has dummy Stripe keys and can't reach Stripe, so here a live
// plan can never be cancelled: the route tests cover that stop and the plain deletion, and the unit tests cover
// cancelPlans with a stand-in for Stripe, which is the only way to see a cancel succeed without calling Stripe.

const SECRET = "whsec_test"; // must match playwright.config.ts
const PRICE_PREMIUM = "price_test_premium";
// The statuses the route passes in (LIVE_SUBSCRIPTION_STATUSES in lib/store.ts).
const LIVE = ["active", "trialing", "past_due"];
const unique = (tag: string) => `${tag}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;

const record = (subscriptionId: string, status: string): SubscriptionRecord => ({
  userId: "dev-unit@example.com",
  plan: "premium",
  status,
  customerId: "cus_unit",
  subscriptionId,
  renewsAt: null,
});

/** A signed subscription event, as Stripe sends it, so the webhook needs no call to Stripe's API. */
function subscriptionEvent(type: string, opts: { userId: string; sub: string; status: string; created: number }) {
  return JSON.stringify({
    id: unique(`evt_${type}`),
    object: "event",
    type,
    created: opts.created,
    data: {
      object: {
        id: opts.sub,
        object: "subscription",
        customer: "cus_delete",
        status: opts.status,
        metadata: { user_id: opts.userId, plan: "premium" },
        items: { object: "list", data: [{ id: "si_delete", price: { id: PRICE_PREMIUM }, current_period_end: opts.created + 365 * 86_400 }] },
      },
    },
  });
}

async function postSigned(request: APIRequestContext, payload: string) {
  const header = Stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET });
  return request.post("/api/stripe/webhook", { data: payload, headers: { "stripe-signature": header, "content-type": "application/json" } });
}

async function signIn(page: Page, email: string) {
  await page.goto(`/auth/dev?email=${encodeURIComponent(email)}&next=/account`);
  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
}

async function deleteAccount(page: Page) {
  const res = await page.request.post("/api/account/delete", { form: { confirm: "yes" }, maxRedirects: 0 });
  expect(res.status()).toBe(303);
  const to = new URL(res.headers()["location"] ?? "", "http://localhost");
  return `${to.pathname}${to.search}${to.hash}`;
}

type Export = { subscriptions: { subscriptionId: string; status: string }[] };
const exported = async (page: Page) => (await (await page.request.get("/api/account/export")).json()) as Export;

test.describe("Deleting an account with a paid plan", () => {
  test("only a Stripe subscription in a live status is cancelled", () => {
    const subs = [
      record("sub_active", "active"),
      record("sub_trial", "trialing"),
      record("sub_late", "past_due"),
      record("sub_over", "canceled"),
      record("sub_expired", "incomplete_expired"),
      // A complimentary plan lives in our table only (decision 0021): there is nothing in Stripe to cancel.
      record("comp_admin", "active"),
    ];
    expect(plansToCancel(subs, LIVE).map((s) => s.subscriptionId)).toEqual(["sub_active", "sub_trial", "sub_late"]);
  });

  test("with nothing to cancel, Stripe is not called, set up or not", async () => {
    for (const stripeReady of [true, false]) {
      const called: string[] = [];
      const result = await cancelPlans([record("sub_over", "canceled"), record("comp_admin", "active")], {
        liveStatuses: LIVE,
        stripeReady,
        cancel: async (id) => called.push(id),
      });
      expect(result).toEqual({ ok: true, cancelled: [] });
      expect(called).toEqual([]);
    }
    expect(await cancelPlans([], { liveStatuses: LIVE, stripeReady: false, cancel: async () => undefined })).toEqual({ ok: true, cancelled: [] });
  });

  test("each live plan is cancelled, and a cancel that fails stops the rest", async () => {
    const called: string[] = [];
    const ok = await cancelPlans([record("sub_one", "active"), record("sub_over", "canceled"), record("sub_two", "past_due")], {
      liveStatuses: LIVE,
      stripeReady: true,
      cancel: async (id) => called.push(id),
    });
    expect(ok).toEqual({ ok: true, cancelled: ["sub_one", "sub_two"] });
    expect(called).toEqual(["sub_one", "sub_two"]);

    const tried: string[] = [];
    const failed = await cancelPlans([record("sub_one", "active"), record("sub_two", "active")], {
      liveStatuses: LIVE,
      stripeReady: true,
      cancel: async (id) => {
        tried.push(id);
        throw Object.assign(new Error("No such subscription: 'sub_one'"), { type: "StripeInvalidRequestError", code: "resource_missing" });
      },
    });
    expect(failed).toEqual({ ok: false, failed: "sub_one", why: "StripeInvalidRequestError (resource_missing): No such subscription: 'sub_one'" });
    expect(tried).toEqual(["sub_one"]);
  });

  test("a live plan with Stripe not set up is a failure, not a skip", async () => {
    const called: string[] = [];
    const result = await cancelPlans([record("sub_one", "active")], { liveStatuses: LIVE, stripeReady: false, cancel: async (id) => called.push(id) });
    expect(result).toMatchObject({ ok: false, failed: "sub_one" });
    expect(called).toEqual([]);
  });

  test("a plan that can't be cancelled stops the deletion, and the account page says what to do", async ({ page, request }) => {
    const email = `${unique("paid")}@example.com`;
    const userId = `dev-${email}`;
    const sub = unique("sub_delete");
    const created = Math.floor(Date.now() / 1000);
    await signIn(page, email);
    expect((await postSigned(request, subscriptionEvent("customer.subscription.updated", { userId, sub, status: "active", created }))).status()).toBe(200);

    // Stripe can't be reached with the e2e server's dummy key, so the cancel fails and nothing is deleted.
    expect(await deleteAccount(page)).toBe("/account?delete=plan#delete");
    expect((await exported(page)).subscriptions).toEqual([expect.objectContaining({ subscriptionId: sub, status: "active" })]);

    await page.goto("/account?delete=plan#delete");
    const notice = page.getByRole("alert").filter({ hasText: "Your account has not been deleted" });
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("We couldn’t cancel your paid plan, so we deleted nothing.");
    await expect(notice.getByRole("link", { name: "Billing" })).toHaveAttribute("href", "/account/billing");
    await expect(notice.getByRole("link", { name: "hello@exhbt.co.uk" })).toHaveAttribute("href", "mailto:hello@exhbt.co.uk");
    await expect(page.getByText("If you pay for a plan, deleting your account cancels it first, so it won’t renew.")).toBeVisible();

    // Once Stripe says the plan has ended, there is nothing to cancel and the deletion goes through.
    const ended = subscriptionEvent("customer.subscription.deleted", { userId, sub, status: "canceled", created: created + 1 });
    expect((await postSigned(request, ended)).status()).toBe(200);
    expect(await deleteAccount(page)).toBe("/?deleted=1");

    // Gone: the same address logs in to an empty account.
    await page.context().clearCookies();
    await signIn(page, email);
    expect((await exported(page)).subscriptions).toEqual([]);
    await expect(page.getByRole("alert").filter({ hasText: "Your account has not been deleted" })).toHaveCount(0);
  });

  test("with no paid plan, the account is deleted as before", async ({ page }) => {
    const email = `${unique("free")}@example.com`;
    await signIn(page, email);
    expect(await deleteAccount(page)).toBe("/?deleted=1");
    // Logged out by the deletion.
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login\?next=%2Faccount|\/login\?next=\/account/);
  });
});

type Left = {
  events: { name: string; userId: string | null; props: Record<string, unknown> }[];
  aiCalls: { userId: string | null; step: string }[];
};

test.describe("What a deleted account leaves in the usage events", () => {
  test("its events stay for the counts, with no user and none of the keys that point back to it", async ({ page }) => {
    const email = `${unique("trace")}@example.com`;
    const userId = `dev-${email}`;
    const tag = unique("z4");
    await signIn(page, email);
    const seeded = await page.request.post("/dev/events", {
      data: {
        tag,
        events: [
          { name: "file_uploaded", mine: true, props: { fileId: "file-mine", kind: "source", bytes: 120, mime: "text/csv" } },
          { name: "exhbt_drafted", mine: true, props: { exhbtId: "exhbt-mine", unverified: 0, files: 1 } },
          // Where the user id or a roadmap stands in for the IP hash (app/(app)/portfolio/actions.ts, lib/ai-failures.ts).
          { name: "username_claimed", mine: true, props: { ipHash: userId, changed: false } },
          { name: "roadmap_failed", mine: true, props: { ipHash: "roadmap:r-mine", roadmapId: "r-mine", reason: "timeout" } },
          // Someone else's event keeps its keys.
          { name: "file_uploaded", props: { fileId: "file-other", kind: "source", bytes: 7, mime: "text/csv" } },
        ],
        aiCalls: [{ step: "exhbt_draft", mine: true }],
      },
    });
    expect(seeded.ok()).toBe(true);

    expect(await deleteAccount(page)).toBe("/?deleted=1");

    const left = (await (await page.request.get(`/dev/events?tag=${tag}`)).json()) as Left;
    expect(left.events).toEqual([
      { name: "file_uploaded", userId: null, props: { kind: "source", bytes: 120, mime: "text/csv", tag }, at: expect.any(String) },
      { name: "exhbt_drafted", userId: null, props: { unverified: 0, files: 1, tag }, at: expect.any(String) },
      { name: "username_claimed", userId: null, props: { changed: false, tag }, at: expect.any(String) },
      { name: "roadmap_failed", userId: null, props: { reason: "timeout", tag }, at: expect.any(String) },
      { name: "file_uploaded", userId: null, props: { fileId: "file-other", kind: "source", bytes: 7, mime: "text/csv", tag }, at: expect.any(String) },
    ]);
    expect(JSON.stringify(left)).not.toContain(email);
    // The AI call stays for the costs, with no user.
    expect(left.aiCalls).toEqual([{ userId: null, step: "exhbt_draft" }]);
  });
});
