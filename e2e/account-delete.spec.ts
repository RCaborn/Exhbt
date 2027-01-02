import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import Stripe from "stripe";
import { cancelPlans, plansToCancel } from "../lib/account-delete";
import { CONTACT_EMAIL } from "../lib/business";
import type { SubscriptionRecord } from "../lib/store";

// Deleting an account (app/api/account/delete). A paid plan is cancelled in Stripe before anything is deleted, and
// when it can't be, nothing is deleted. No test calls Stripe: the e2e server cancels through a recorded stand-in
// (EXHBT_STRIPE_CANCEL_TEST in playwright.config.ts, lib/account-delete.ts), which can't cancel a subscription with
// "refuse" in its id, answers as Stripe does for one it has no record of (resource_missing) when the id has "missing"
// in it, and cancels any other. The unit tests cover cancelPlans with stand-ins of their own.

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
/** The subscriptions the stand-in for Stripe has cancelled (app/dev/plan-cancels). */
const cancelled = async (page: Page) => ((await (await page.request.get("/dev/plan-cancels")).json()) as { cancelled: string[] }).cancelled;

/** An exhbt's unsent changes, as the editor keeps them in this browser (components/editor/useAutosave.ts). */
const UNSENT = "exhbt-backup:unsent-exhbt";
const keepUnsent = (page: Page) => page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ doc: { title: "Unsent words" }, at: Date.now() })), UNSENT);
const unsentKept = (page: Page) => page.evaluate((k) => localStorage.getItem(k) !== null, UNSENT);

/**
 * Delete my account, through the form on the account page, once its script is running (data-ready): a press before
 * then is the plain post, which deletes the account and leaves this browser's copies, as a run on a busy machine found.
 */
async function pressDelete(page: Page) {
  await expect(page.locator('form[action="/api/account/delete"][data-ready=true]')).toBeAttached();
  await page.getByLabel("I understand this deletes everything.").check();
  await page.getByRole("button", { name: "Delete my account" }).click();
}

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
    expect(failed).toEqual({ ok: false, failed: "sub_one", why: "StripeInvalidRequestError (resource_missing): No such subscription: 'sub_one'", missing: true });
    expect(tried).toEqual(["sub_one"]);
  });

  test("only Stripe's resource_missing marks a plan as one Stripe has no record of; any other failure may pass on a later try", async () => {
    const failing = (error: unknown) => cancelPlans([record("sub_one", "active")], { liveStatuses: LIVE, stripeReady: true, cancel: async () => Promise.reject(error) });
    expect(await failing(Object.assign(new Error("No such subscription: 'sub_one'"), { type: "StripeInvalidRequestError", code: "resource_missing" }))).toMatchObject({ ok: false, failed: "sub_one", missing: true });
    for (const error of [
      Object.assign(new Error("An error occurred with our connection to Stripe."), { type: "StripeConnectionError" }),
      Object.assign(new Error("Too many requests."), { type: "StripeRateLimitError", code: "rate_limit" }),
      Object.assign(new Error("Invalid API Key provided."), { type: "StripeAuthenticationError" }),
      "resource_missing",
      null,
    ]) {
      expect(await failing(error), String(error)).toMatchObject({ ok: false, failed: "sub_one", missing: false });
    }
  });

  test("a live plan with Stripe not set up is a failure, not a skip", async () => {
    const called: string[] = [];
    const result = await cancelPlans([record("sub_one", "active")], { liveStatuses: LIVE, stripeReady: false, cancel: async (id) => called.push(id) });
    expect(result).toMatchObject({ ok: false, failed: "sub_one", missing: false });
    expect(called).toEqual([]);
  });

  test("a plan that can't be cancelled stops the deletion, keeps this browser's unsent work, and the account page says what to do", async ({ page, request }) => {
    const email = `${unique("paid")}@example.com`;
    const userId = `dev-${email}`;
    // The stand-in for Stripe can't cancel this one.
    const sub = unique("sub_refuse");
    const created = Math.floor(Date.now() / 1000);
    await signIn(page, email);
    expect((await postSigned(request, subscriptionEvent("customer.subscription.updated", { userId, sub, status: "active", created }))).status()).toBe(200);

    // The cancel fails, so nothing is deleted: not the account, not the plan, and not the unsent work kept in this browser.
    await keepUnsent(page);
    await pressDelete(page);
    await page.waitForURL(/\/account\?delete=plan#delete$/);
    expect(await unsentKept(page)).toBe(true);
    expect((await exported(page)).subscriptions).toEqual([expect.objectContaining({ subscriptionId: sub, status: "active" })]);
    expect(await cancelled(page)).not.toContain(sub);

    const notice = page.getByRole("alert").filter({ hasText: "Your account has not been deleted" });
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("We couldn’t cancel your paid plan, so we deleted nothing. Try again in a few minutes.");
    await expect(notice).toContainText(`If it still doesn’t work, email ${CONTACT_EMAIL} and ask us to delete your account.`);
    await expect(notice.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`);
    // Cancelling in Billing first doesn't let a deletion through (a plan cancelled there runs to the end of its period,
    // and the next try asks Stripe again), so the notice doesn't send anyone there.
    await expect(notice.getByRole("link")).toHaveCount(1);
    await expect(notice).not.toContainText("Billing");
    await expect(page.getByText("If you pay for a plan, deleting your account cancels it first, so it won’t renew.")).toBeVisible();

    // Tried again from the notice's own address: refused again, and the page is loaded afresh with the new answer.
    await page.evaluate(() => Object.assign(window, { __beforeTry: true }));
    await pressDelete(page);
    // Read while the page reloads, the old page's answer is "not yet".
    await expect.poll(() => page.evaluate(() => "__beforeTry" in window).catch(() => true)).toBe(false);
    await expect(notice).toBeVisible();
    expect(await unsentKept(page)).toBe(true);

    // Once Stripe says the plan has ended, there is nothing to cancel and the deletion goes through, unsent work and all.
    const ended = subscriptionEvent("customer.subscription.deleted", { userId, sub, status: "canceled", created: created + 1 });
    expect((await postSigned(request, ended)).status()).toBe(200);
    await pressDelete(page);
    await page.waitForURL(/\/\?deleted=1$/);
    expect(await unsentKept(page)).toBe(false);

    // Gone: the same address logs in to an empty account.
    await page.context().clearCookies();
    await signIn(page, email);
    expect((await exported(page)).subscriptions).toEqual([]);
    await expect(page.getByRole("alert").filter({ hasText: "Your account has not been deleted" })).toHaveCount(0);
  });

  test("a plan Stripe has no record of stops the deletion, and the account page asks the person to email us, not to try again", async ({ page, request }) => {
    const email = `${unique("unknown")}@example.com`;
    const userId = `dev-${email}`;
    // The stand-in for Stripe answers this one as Stripe answers for a subscription it has no record of (resource_missing).
    const sub = unique("sub_missing");
    const created = Math.floor(Date.now() / 1000);
    await signIn(page, email);
    expect((await postSigned(request, subscriptionEvent("customer.subscription.updated", { userId, sub, status: "active", created }))).status()).toBe(200);

    // Nothing is deleted: a plan Stripe can't find under this server's keys may still be live under others.
    await keepUnsent(page);
    await pressDelete(page);
    await page.waitForURL(/\/account\?delete=missing#delete$/);
    expect(await unsentKept(page)).toBe(true);
    expect((await exported(page)).subscriptions).toEqual([expect.objectContaining({ subscriptionId: sub, status: "active" })]);
    expect(await cancelled(page)).not.toContain(sub);

    const notice = page.getByRole("alert").filter({ hasText: "Your account has not been deleted" });
    await expect(notice).toBeVisible();
    await expect(notice).toContainText(`We couldn’t find your paid plan with our payment provider, so we deleted nothing. Email ${CONTACT_EMAIL} and we’ll delete your account by hand.`);
    await expect(notice.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`);
    // No later try can help with this one, so the notice asks for none, and it sends nobody to Billing.
    await expect(notice).not.toContainText(/try again/i);
    await expect(notice).not.toContainText("Billing");
    await expect(notice.getByRole("link")).toHaveCount(1);

    // Every try is answered the same way, and the plan and the account stay.
    expect(await deleteAccount(page)).toBe("/account?delete=missing#delete");
    expect((await exported(page)).subscriptions).toEqual([expect.objectContaining({ subscriptionId: sub, status: "active" })]);
    expect(await cancelled(page)).not.toContain(sub);
  });

  test("a live plan is cancelled first, then the account is deleted", async ({ page, request }) => {
    const email = `${unique("live")}@example.com`;
    const userId = `dev-${email}`;
    const sub = unique("sub_live");
    await signIn(page, email);
    const created = Math.floor(Date.now() / 1000);
    expect((await postSigned(request, subscriptionEvent("customer.subscription.updated", { userId, sub, status: "active", created }))).status()).toBe(200);
    expect((await exported(page)).subscriptions).toEqual([expect.objectContaining({ subscriptionId: sub, status: "active" })]);

    expect(await deleteAccount(page)).toBe("/?deleted=1");
    expect(await cancelled(page)).toContain(sub);
    await page.context().clearCookies();
    await signIn(page, email);
    expect((await exported(page)).subscriptions).toEqual([]);
  });

  test("a deletion that doesn't reach the server keeps this browser's unsent work and says so; the next try works", async ({ page }) => {
    const email = `${unique("offline")}@example.com`;
    await signIn(page, email);
    await keepUnsent(page);
    await page.route("**/api/account/delete", (route) => route.abort("internetdisconnected"));
    await pressDelete(page);
    await expect(page.getByRole("alert").filter({ hasText: "reach the server" })).toHaveText("We couldn’t reach the server. Check your connection and try again.");
    expect(await unsentKept(page)).toBe(true);

    await page.unroute("**/api/account/delete");
    await page.getByRole("button", { name: "Delete my account" }).click();
    await page.waitForURL(/\/\?deleted=1$/);
    expect(await unsentKept(page)).toBe(false);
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
          // The plan confirmation's events name the Stripe subscription (lib/plan-notices.ts), and so do the later ones, twice.
          { name: "plan_confirmation_emailed", mine: true, props: { plan: "premium", subscription: "sub_mine", claim: "claim-mine" } },
          { name: "plan_confirmation_failed", mine: true, props: { plan: "max", subscription: "sub_mine_max", reason: "error" } },
          { name: "plan_notice_emailed", mine: true, props: { notice: "reminder", plan: "premium", subscription: "sub_mine", day: "2027-12-01", noticeKey: "sub_mine reminder 2027-12-01", claim: "claim-two" } },
          // Someone else's events keep their keys.
          { name: "file_uploaded", props: { fileId: "file-other", kind: "source", bytes: 7, mime: "text/csv" } },
          { name: "plan_confirmation_emailed", props: { plan: "premium", subscription: "sub_other", claim: "claim-other" } },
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
      { name: "plan_confirmation_emailed", userId: null, props: { plan: "premium", claim: "claim-mine", tag }, at: expect.any(String) },
      { name: "plan_confirmation_failed", userId: null, props: { plan: "max", reason: "error", tag }, at: expect.any(String) },
      { name: "plan_notice_emailed", userId: null, props: { notice: "reminder", plan: "premium", day: "2027-12-01", claim: "claim-two", tag }, at: expect.any(String) },
      { name: "file_uploaded", userId: null, props: { fileId: "file-other", kind: "source", bytes: 7, mime: "text/csv", tag }, at: expect.any(String) },
      { name: "plan_confirmation_emailed", userId: null, props: { plan: "premium", subscription: "sub_other", claim: "claim-other", tag }, at: expect.any(String) },
    ]);
    expect(JSON.stringify(left)).not.toContain(email);
    // The AI call stays for the costs, with no user.
    expect(left.aiCalls).toEqual([{ userId: null, step: "exhbt_draft" }]);
  });
});
