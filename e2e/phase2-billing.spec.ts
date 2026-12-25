import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import Stripe from "stripe";
import { claimOnce, CLAIM_TRIES, type ClaimRows } from "../lib/claim-once";
import { planStartedEmail } from "../lib/email/templates/plan-started";
import { PLAN_NAMES, PRICE_CURRENCY, PRICE_PENCE, PRICES, billingPeriod, priceEach } from "../lib/entitlements";
import { CONTACT_EMAIL } from "../lib/business";
import { CHANGE_OF_MIND_DAYS, START_NOW_NEEDED, START_NOW_REQUEST } from "../lib/legal";
import { priceAgreement } from "../lib/payments";
import { withinTime } from "../lib/time-limit";

// Must match the webServer env in playwright.config.ts.
const SECRET = "whsec_test";
const PRICE_PREMIUM = "price_test_premium";
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function signIn(page: Page, email: string) {
  await page.goto(`/auth/dev?email=${encodeURIComponent(email)}&next=/account/billing`);
  await expect(page.getByRole("heading", { level: 1, name: "Billing" })).toBeVisible();
}

/** Billing's line under "Your plan" for a live subscription that isn't behind on a payment (audit L21). */
const PAID_UP_TO = /^Paid up to \d{1,2} [A-Z][a-z]+ \d{4}\. It renews then unless you['’]ve cancelled\.$/;

/** The signed-in person's events of one name, with their props (app/dev/measure). */
const eventsOf = async (page: Page, name: string): Promise<{ props: Record<string, unknown> }[]> =>
  ((await (await page.request.get(`/dev/measure?events=${name}`)).json()) as { events: { props: Record<string, unknown> }[] }).events;

/** A hand-built subscription event, so the webhook needs no call to Stripe's API. */
function subscriptionEvent(type: string, userId: string, status: string, sub = "sub_test_billing") {
  const now = Math.floor(Date.now() / 1000);
  return JSON.stringify({
    id: `evt_${type}_${now}`,
    object: "event",
    type,
    created: now,
    data: {
      object: {
        id: sub,
        object: "subscription",
        customer: "cus_test_billing",
        status,
        metadata: { user_id: userId, plan: "premium" },
        items: { object: "list", data: [{ id: "si_test", price: { id: PRICE_PREMIUM }, current_period_end: now + 30 * 86_400 }] },
      },
    },
  });
}

/**
 * A signed invoice event with the subscription expanded, so the webhook needs no call to Stripe. `sub` names another
 * subscription, and `reason` is Stripe's billing_reason (subscription_create for a new one's first invoice).
 */
function invoiceEvent(
  type: "invoice.paid" | "invoice.payment_failed",
  userId: string,
  status: string,
  created: number,
  more: { sub?: string; reason?: string } = {},
) {
  const sub = {
    id: more.sub ?? "sub_test_invoice",
    object: "subscription",
    customer: "cus_test_invoice",
    status,
    metadata: { user_id: userId, plan: "premium" },
    items: { object: "list", data: [{ id: "si_invoice", price: { id: PRICE_PREMIUM }, current_period_end: created + 365 * 86_400 }] },
  };
  return JSON.stringify({
    id: `evt_${type}_${created}`,
    object: "event",
    type,
    created,
    data: {
      object: {
        id: `in_${type}_${created}`,
        object: "invoice",
        billing_reason: more.reason,
        parent: { type: "subscription_details", subscription_details: { subscription: sub, metadata: sub.metadata } },
      },
    },
  });
}

async function postSigned(request: APIRequestContext, payload: string) {
  const header = Stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET });
  return request.post("/api/stripe/webhook", { data: payload, headers: { "stripe-signature": header, "content-type": "application/json" } });
}

/** A checkout.session.completed for a new Premium subscription, expanded, so the webhook needs no call to Stripe. */
function checkoutCompleted(opts: { userId: string; sub: string; created: number; status?: string }) {
  return JSON.stringify({
    id: `evt_checkout_${opts.sub}`,
    object: "event",
    type: "checkout.session.completed",
    created: opts.created,
    data: {
      object: {
        id: `cs_${opts.sub}`,
        object: "checkout.session",
        mode: "subscription",
        client_reference_id: opts.userId,
        payment_status: "paid",
        amount_total: 900,
        subscription: {
          id: opts.sub,
          object: "subscription",
          customer: `cus_${opts.sub}`,
          status: opts.status ?? "active",
          metadata: { user_id: opts.userId, plan: "premium" },
          items: { object: "list", data: [{ id: `si_${opts.sub}`, price: { id: PRICE_PREMIUM }, current_period_end: opts.created + 365 * 86_400 }] },
        },
      },
    },
  });
}

/** A new account's address and development id (app/auth/dev), and a subscription id of its own. */
function newBuyer(tag: string) {
  const n = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  const email = `${tag}-${n}@example.com`;
  return { email, userId: `dev-${email}`, sub: `sub_${tag}_${n}` };
}

/** The plan confirmations in the development outbox sent to this address. */
async function confirmations(page: Page, to: string) {
  await page.goto("/dev/emails");
  return page.getByRole("link", { name: new RegExp(`^Your (${PLAN_NAMES.premium}|${PLAN_NAMES.max}) plan has started.*to ${to.replace(/[+.]/g, "\\$&")}`) });
}

test.describe("Billing (Phase 2)", () => {
  test("the webhook rejects a bad signature", async ({ request }) => {
    const payload = subscriptionEvent("customer.subscription.updated", "dev-billing@example.com", "active");
    const wrong = Stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_wrong" });
    const res = await request.post("/api/stripe/webhook", { data: payload, headers: { "stripe-signature": wrong } });
    expect(res.status()).toBe(400);
    const none = await request.post("/api/stripe/webhook", { data: payload });
    expect(none.status()).toBe(400);
  });

  test("a signed subscription event sets the plan, and a deletion returns it to Free", async ({ page, request }) => {
    const userId = "dev-billing@example.com";
    // Its own subscription each go: a cancelled one never comes back, so a second try needs another.
    const sub = `sub_test_${Date.now()}`;
    const updated = subscriptionEvent("customer.subscription.updated", userId, "active", sub);
    expect((await postSigned(request, updated)).status()).toBe(200);
    // Repeats are harmless.
    expect((await postSigned(request, updated)).status()).toBe(200);
    // Events we don't use are accepted and ignored. An invoice with no subscription is one of those.
    const other = JSON.stringify({ id: "evt_other", object: "event", type: "customer.created", data: { object: {} } });
    expect((await postSigned(request, other)).status()).toBe(200);
    const bareInvoice = JSON.stringify({
      id: "evt_invoice_bare",
      object: "event",
      type: "invoice.paid",
      created: Math.floor(Date.now() / 1000),
      data: { object: { id: "in_bare", object: "invoice", parent: null } },
    });
    expect((await postSigned(request, bareInvoice)).status()).toBe(200);

    await signIn(page, "billing@example.com");
    await expect(page.getByTestId("current-plan")).toHaveText("Premium");
    // Changed on purpose (L21): "Renews on <date>" stayed after a cancel in Stripe's page, so Billing says what stays true.
    await expect(page.getByText(PAID_UP_TO)).toBeVisible();
    await expect(page.getByText(/Renews on/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Manage billing" })).toBeVisible();

    expect((await postSigned(request, subscriptionEvent("customer.subscription.deleted", userId, "canceled", sub))).status()).toBe(200);
    await page.reload();
    await expect(page.getByTestId("current-plan")).toHaveText("Free");
    await expect(page.getByRole("button", { name: "Choose Premium" })).toBeVisible();
  });

  test("invoice.paid sets the plan, and invoice.payment_failed keeps it while the card fails", async ({ page, request }) => {
    const userId = "dev-invoice@example.com";
    const paidAt = Math.floor(Date.now() / 1000);
    expect((await postSigned(request, invoiceEvent("invoice.paid", userId, "active", paidAt))).status()).toBe(200);

    await signIn(page, "invoice@example.com");
    await expect(page.getByTestId("current-plan")).toHaveText("Premium");
    // Changed on purpose (L21), as above.
    await expect(page.getByText(PAID_UP_TO)).toBeVisible();

    expect((await postSigned(request, invoiceEvent("invoice.payment_failed", userId, "past_due", paidAt + 1))).status()).toBe(200);
    await page.reload();
    await expect(page.getByTestId("current-plan")).toHaveText("Premium");
    await expect(page.getByText("Your last payment didn't go through.")).toBeVisible();
  });

  test("on Free in development: both plans with prices, and the development plan row", async ({ page }) => {
    await signIn(page, "billing-dev@example.com");
    await expect(page.getByTestId("current-plan")).toHaveText("Free");
    await expect(page.getByRole("button", { name: "Choose Premium" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Choose Max" })).toBeVisible();
    for (const p of ["premium", "max"] as const) {
      await expect(page.getByText(`${PRICES[p]} a ${billingPeriod(p)}`, { exact: true })).toBeVisible();
    }
    const dev = page.getByRole("group", { name: "Development: set plan" });
    await expect(dev).toBeVisible();
    await dev.getByRole("button", { name: "Premium", exact: true }).click();
    await expect(page.getByTestId("current-plan")).toHaveText("Premium");
  });

  test("Free opens on putting the portfolio online, with their own page at the address; paid and back from Stripe says what is next", async ({ page }) => {
    await signIn(page, "billing-online@example.com");
    await expect(page.getByRole("heading", { level: 2, name: "Put your exhbt online" })).toBeVisible();
    const preview = page.getByTestId("portfolio-preview");
    await expect(preview.getByText("name.exhbt.co.uk", { exact: true })).toBeVisible();
    // It comes before "Your plan".
    const headings = await page.getByRole("heading", { level: 2 }).allInnerTexts();
    expect(headings[0]).toBe("Put your exhbt online");
    await page.getByRole("group", { name: "Development: set plan" }).getByRole("button", { name: "Premium", exact: true }).click();
    await expect(page.getByTestId("current-plan")).toHaveText("Premium");
    await expect(page.getByRole("heading", { name: "Put your exhbt online" })).toHaveCount(0);
    await page.goto("/account/billing?status=success");
    await expect(page.getByRole("status").filter({ hasText: `You're on ${PLAN_NAMES.premium}. Next: choose your address, then publish.` })).toBeVisible();
  });

  test("the price, renewal, cancelling and refund words, a required tick and the line about the terms come directly above the plan buttons; Choose without the tick starts nothing", async ({ page }) => {
    await signIn(page, `billing-tick-${Date.now()}@example.com`);
    // Hydrated (the header's menu and the form are one React root), so a tick is React's and stays.
    const hydrated = () => expect(page.getByRole("banner").locator("[data-menu][data-menu-ready=true]")).toBeAttached();
    await hydrated();
    const change = page.locator('section[aria-labelledby="change"]');
    const words = change.locator("[data-plan-terms]");
    // Changed on purpose: the refund is asked for by email, which the words now say, and the terms link moved to the
    // line about agreeing to them (below).
    await expect(words).toHaveText(
      `${PLAN_NAMES.premium} is ${priceEach("premium")} and ${PLAN_NAMES.max} is ${priceEach("max")}, paid through Stripe. ` +
        "Your plan renews automatically until you cancel, and you can cancel here at any time. " +
        `If you change your mind within ${CHANGE_OF_MIND_DAYS} days of your first payment, email ${CONTACT_EMAIL} and we’ll refund it in full.`,
    );
    await expect(words.getByRole("link", { name: CONTACT_EMAIL, exact: true })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`);
    // The tick speaks of changing your mind, never of cancelling: the cancel here refunds nothing.
    expect(START_NOW_REQUEST).toContain(`If I change my mind within ${CHANGE_OF_MIND_DAYS} days, I can still get a full refund.`);
    expect(START_NOW_REQUEST).not.toMatch(/cancel/i);
    const tick = change.getByRole("checkbox", { name: START_NOW_REQUEST });
    await expect(tick).not.toBeChecked();
    await expect(tick).toHaveAttribute("aria-required", "true");
    // The label carries Astryx's "Required" mark after the words, so it is found by what it contains.
    const label = change.locator("label").filter({ hasText: START_NOW_REQUEST });
    // Choosing a plan is agreeing to the terms, for everyone, whenever they made their account; the privacy policy beside it.
    const agree = change.locator("[data-plan-agree]");
    await expect(agree).toHaveText("By choosing a plan you agree to the terms, which say how cancelling and refunds work. The privacy policy says how we use your data.");
    await expect(agree.getByRole("link", { name: "terms", exact: true })).toHaveAttribute("href", "/legal/terms#cancelling");
    await expect(agree.getByRole("link", { name: "privacy policy", exact: true })).toHaveAttribute("href", "/legal/privacy");
    await expect(label.locator("[data-plan-agree]")).toHaveCount(0);
    const buttons = (["premium", "max"] as const).map((p) => change.getByRole("button", { name: `Choose ${PLAN_NAMES[p]}`, exact: true }));

    // The words, then the tick, then the line about the terms, then both plan buttons, on a wide window and on a phone,
    // with nothing past the edge.
    for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 664 }]) {
      await page.setViewportSize(size);
      const w = (await words.boundingBox())!;
      const t = (await label.boundingBox())!;
      const a = (await agree.boundingBox())!;
      expect(t.y).toBeGreaterThanOrEqual(w.y + w.height);
      expect(a.y).toBeGreaterThanOrEqual(t.y + t.height);
      for (const button of buttons) {
        const b = (await button.boundingBox())!;
        expect(b.y).toBeGreaterThanOrEqual(a.y + a.height);
        expect(b.x + b.width).toBeLessThanOrEqual(size.width);
      }
      expect(w.x + w.width).toBeLessThanOrEqual(size.width);
      expect(a.x + a.width).toBeLessThanOrEqual(size.width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    // Ticked, the form carries what the action asks for (startCheckout reads startNow). A ticked press is not made
    // here: it would go on to Stripe.
    const form = change.locator("form").filter({ has: page.getByRole("checkbox", { name: START_NOW_REQUEST }) });
    const startNow = () => form.evaluate((f) => new FormData(f as HTMLFormElement).get("startNow"));
    await tick.check();
    expect(await startNow()).toBe("on");
    await tick.uncheck();
    expect(await startNow()).toBeNull();

    // Unticked, Choose goes back to Billing, which says why beside the tick, in view with the tick on a wide window and
    // on a phone (the page is taller than either), and nothing is recorded or charged.
    const refusal = change.getByRole("alert").filter({ hasText: START_NOW_NEEDED });
    for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 664 }]) {
      await page.setViewportSize(size);
      await page.goto("/account/billing");
      await hydrated();
      await expect(refusal).toHaveCount(0);
      await buttons[0]!.click();
      await page.waitForURL(/\/account\/billing\?status=agree(#start-now)?$/);
      await expect(refusal).toBeVisible();
      await expect(refusal).toBeInViewport({ ratio: 1 });
      await expect(label).toBeInViewport({ ratio: 1 });
      await expect(page.getByText(START_NOW_NEEDED)).toHaveCount(1);
      await expect(tick).not.toBeChecked();
      for (const button of buttons) await expect(button).toBeVisible();
    }
    expect(await eventsOf(page, "start_now_requested")).toEqual([]);
  });

  test("with no JavaScript, Choose without the tick still posts the form, so Billing says why beside the tick and not that something went wrong; nothing is recorded or charged", async ({ browser }) => {
    // startCheckout tells a form without the tick (the reason beside it) from no form at all (a fault of ours, the error
    // line). A plain form post, with no script to send it, carries the form too.
    const off = await browser.newContext({ javaScriptEnabled: false });
    const page = await off.newPage();
    await signIn(page, `billing-noscript-${Date.now()}@example.com`);
    const change = page.locator('section[aria-labelledby="change"]');
    await change.getByRole("button", { name: `Choose ${PLAN_NAMES.premium}`, exact: true }).click();
    await page.waitForURL(/\/account\/billing\?status=agree(#start-now)?$/);
    await expect(change.getByRole("alert").filter({ hasText: START_NOW_NEEDED })).toBeVisible();
    await expect(page.getByText(START_NOW_NEEDED)).toHaveCount(1);
    await expect(page.getByText(/Something went wrong/)).toHaveCount(0);
    await expect(change.getByRole("checkbox", { name: START_NOW_REQUEST })).not.toBeChecked();
    expect(await eventsOf(page, "start_now_requested")).toEqual([]);
    await off.close();
  });

  test("Checkout's completion emails one confirmation of the new plan, and the plan is on; the event again, twice at once and later, and the plan's invoices send no second", async ({ page, request }) => {
    const { email, userId, sub } = newBuyer("confirm");
    const created = Math.floor(Date.now() / 1000);
    const completed = checkoutCompleted({ userId, sub, created });
    // Stripe can send an event more than once, even at the same moment.
    const twice = await Promise.all([postSigned(request, completed), postSigned(request, completed)]);
    expect(twice.map((r) => r.status())).toEqual([200, 200]);
    expect((await postSigned(request, completed)).status()).toBe(200);
    // The plan's first invoice and a renewal come through the same webhook and send nothing more.
    for (const reason of ["subscription_create", "subscription_cycle"]) {
      expect((await postSigned(request, invoiceEvent("invoice.paid", userId, "active", created + 1, { sub, reason }))).status()).toBe(200);
    }
    const mails = await confirmations(page, email);
    await expect(mails).toHaveCount(1);

    // What it says is the template's for this plan and the date it renews, with links to this site.
    const origin = new URL(page.url()).origin;
    const want = planStartedEmail({
      plan: "premium",
      renewsAt: new Date((created + 365 * 86_400) * 1000).toISOString(),
      billingUrl: `${origin}/account/billing`,
      termsUrl: `${origin}/legal/terms#cancelling`,
      privacyUrl: `${origin}/legal/privacy`,
      logoUrl: `${origin}/brand/exhbt-mark.png`,
    });
    await mails.click();
    const preview = page.getByRole("region", { name: "Email preview" });
    await expect(preview.getByText(`To: ${email}`)).toBeVisible();
    await expect(preview.getByText(`Subject: ${want.subject}`)).toBeVisible();
    await expect(preview.locator("pre")).toHaveText(want.text);
    const mail = page.frameLocator(`iframe[title="Preview: ${want.subject}"]`);
    await expect(mail.getByRole("link", { name: "Open Billing" })).toHaveAttribute("href", `${origin}/account/billing`);
    await expect(mail.getByRole("link", { name: "terms", exact: true })).toHaveAttribute("href", `${origin}/legal/terms#cancelling`);
    await expect(mail.getByRole("link", { name: "privacy policy", exact: true })).toHaveAttribute("href", `${origin}/legal/privacy`);
    await expect(mail.getByRole("link", { name: CONTACT_EMAIL, exact: true })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`);

    // One claim, for this subscription, and the plan is on.
    await signIn(page, email);
    await expect(page.getByTestId("current-plan")).toHaveText(PLAN_NAMES.premium);
    await expect(page.getByText(PAID_UP_TO)).toBeVisible();
    expect((await eventsOf(page, "plan_confirmation_emailed")).map((e) => [e.props.plan, e.props.subscription])).toEqual([["premium", sub]]);
    // It went, so nothing records it as missed.
    expect(await eventsOf(page, "plan_confirmation_failed")).toEqual([]);
  });

  test("no confirmation without a live plan from Checkout: not for a subscription that isn't live yet, nor for a renewal or a first invoice on its own", async ({ page, request }) => {
    const created = Math.floor(Date.now() / 1000);
    // Checkout completes but the subscription isn't live: nothing is confirmed and the plan stays Free.
    const waiting = newBuyer("confirm-incomplete");
    expect((await postSigned(request, checkoutCompleted({ ...waiting, created, status: "incomplete" }))).status()).toBe(200);
    await expect(await confirmations(page, waiting.email)).toHaveCount(0);
    await signIn(page, waiting.email);
    await expect(page.getByTestId("current-plan")).toHaveText(PLAN_NAMES.free);
    // Not due yet is not missed: no record of a confirmation that wasn't sent.
    expect(await eventsOf(page, "plan_confirmation_failed")).toEqual([]);

    // Invoices never send it, whatever they were raised for: the plan is on all the same.
    for (const reason of ["subscription_cycle", "subscription_create"]) {
      const buyer = newBuyer(`confirm-${reason.replace("subscription_", "")}`);
      expect((await postSigned(request, invoiceEvent("invoice.paid", buyer.userId, "active", created, { sub: buyer.sub, reason }))).status()).toBe(200);
      await expect(await confirmations(page, buyer.email)).toHaveCount(0);
      await signIn(page, buyer.email);
      await expect(page.getByTestId("current-plan")).toHaveText(PLAN_NAMES.premium);
    }
  });

  test("a confirmation that isn't sent is recorded with why and its claim given back, so the event, if it comes again, sends it; one that went is never sent twice", async ({ request }) => {
    // app/dev/plan-confirmation runs lib/plan-confirmation.ts, as the webhook does, with a sender that works, fails or
    // never answers.
    const tag = `c${Date.now()}${Math.floor(Math.random() * 1e4)}`;
    type Run = { result: string; emailed: Record<string, unknown>[]; failed: Record<string, unknown>[]; emails: number };
    const run = async (t: string, send: "works" | "fails" | "hangs", more = "") => {
      const res = await request.get(`/dev/plan-confirmation?tag=${t}&send=${send}${more}`);
      expect(res.status()).toBe(200);
      return (await res.json()) as Run;
    };
    const sub = `sub_dev_${tag}`;
    const emailed = [{ plan: "premium", subscription: sub }];
    const failed = (reason: string, subscription = sub) => ({ plan: "premium", subscription, reason });
    // The sender fails: nothing is kept as emailed, and the record says which plan and subscription, and why.
    expect(await run(tag, "fails")).toEqual({ result: "error", emailed: [], failed: [failed("error")], emails: 0 });
    // No answer in time: the same, since it may not have gone.
    expect(await run(tag, "hangs")).toEqual({ result: "timeout", emailed: [], failed: [failed("error"), failed("timeout")], emails: 0 });
    // The same event again with a sender that works: sent once, and kept as emailed.
    expect(await run(tag, "works")).toEqual({ result: "sent", emailed, failed: [failed("error"), failed("timeout")], emails: 1 });
    // And again: it went, so nothing more.
    expect(await run(tag, "works")).toEqual({ result: "already", emailed, failed: [failed("error"), failed("timeout")], emails: 1 });
    // An account with no email address: nothing to send to, so nothing is claimed, and the record says so.
    expect(await run(`${tag}n`, "works", "&address=none")).toEqual({
      result: "no address",
      emailed: [],
      failed: [failed("no address", `${sub}n`)],
      emails: 0,
    });
  });

  test("the claim on the database: two that back off together look again, and one of them wins; never two, in any order", async () => {
    /** One events table as the database shows it to every caller. Each step takes `hops` turns of the event loop. */
    const table = (hops: () => number = () => 1) => {
      const rows = new Set<number>();
      let next = 1;
      const turns = async (n: number) => {
        for (let i = 0; i < n; i++) await new Promise<void>((resolve) => setImmediate(resolve));
      };
      const caller = (pauseTurns: () => number): ClaimRows => ({
        add: async () => {
          await turns(hops());
          const id = next++;
          rows.add(id);
          return id;
        },
        ids: async (limit) => {
          await turns(hops());
          return [...rows].slice(0, limit);
        },
        remove: async (id) => {
          await turns(hops());
          rows.delete(id);
        },
        pause: () => turns(pauseTurns()),
      });
      return { rows, caller };
    };
    // Two at the same moment, step for step: each sees the other's row and backs off, which before gave no winner. Each
    // looks again, finds no row, and tries again; the one whose pause ends first wins, and the other then sees its row.
    const parted = table();
    expect(await Promise.all([claimOnce(parted.caller(() => 1)), claimOnce(parted.caller(() => 30))])).toEqual([true, false]);
    expect(parted.rows.size).toBe(1);
    // Two that meet on every try give up after CLAIM_TRIES: nobody, never two, and no row left behind.
    const met = table();
    expect(await Promise.all([claimOnce(met.caller(() => 1)), claimOnce(met.caller(() => 1))])).toEqual([false, false]);
    expect(met.rows.size).toBe(0);
    expect(CLAIM_TRIES).toBe(3);
    // A claim already held: a later caller backs off and leaves the winner's row alone.
    const held = table();
    expect(await claimOnce(held.caller(() => 1))).toBe(true);
    expect(await claimOnce(held.caller(() => 1))).toBe(false);
    expect(held.rows.size).toBe(1);
    // A write or a read that fails gives up at once.
    expect(await claimOnce({ ...held.caller(() => 1), add: async () => null })).toBe(false);
    expect(await claimOnce({ ...table().caller(() => 1), ids: async () => null })).toBe(false);
    // Three callers at once, each step taking a random number of turns and each pause a random length, many times over:
    // never more than one winner, and the winner's row is the only one left.
    const random = (most: number) => () => Math.floor(Math.random() * (most + 1));
    for (let round = 0; round < 200; round++) {
      const t = table(random(3));
      const won = (await Promise.all([1, 2, 3].map(() => claimOnce(t.caller(random(12)))))).filter(Boolean).length;
      expect(won).toBeLessThanOrEqual(1);
      expect(t.rows.size).toBe(won);
    }
  });

  test("the confirmation says the plan, its price and period, that it renews until cancelled and how to cancel, the refund and how to ask, and links the terms and privacy", () => {
    const urls = { billingUrl: "https://app.test/account/billing", termsUrl: "https://app.test/legal/terms#cancelling", privacyUrl: "https://app.test/legal/privacy" };
    const premium = planStartedEmail({ plan: "premium", renewsAt: "2027-12-16T09:00:00.000Z", ...urls });
    expect(premium.subject).toBe(`Your ${PLAN_NAMES.premium} plan has started`);
    expect(premium.text.split("\n")).toEqual([
      `Your ${PLAN_NAMES.premium} plan has started`,
      "",
      `${PLAN_NAMES.premium} is ${priceEach("premium")}, paid through Stripe. Your plan is on now. It renews automatically every ${billingPeriod("premium")} until you cancel. The next renewal is on 16 December 2027.`,
      "",
      `You can cancel at any time from Billing. Your plan stays on until the end of the period you've paid for, and then your account goes back to ${PLAN_NAMES.free}.`,
      `Billing: ${urls.billingUrl}`,
      "",
      `If you change your mind, tell us within ${CHANGE_OF_MIND_DAYS} days of this first payment and we'll refund what you paid in full. ` +
        `The same goes each time it renews: tell us within ${CHANGE_OF_MIND_DAYS} days of the renewal and we'll refund the renewal in full. ` +
        // Changed on purpose: "cancel" is Billing's cancel, which refunds nothing, so the refund line says "changed your mind".
        `To ask, email ${CONTACT_EMAIL}. Any message that says clearly you've changed your mind will do.`,
      "",
      `The terms say how cancelling and refunds work: ${urls.termsUrl}`,
      `The privacy policy says how we use your data: ${urls.privacyUrl}`,
      "",
      "You're getting this because you started a paid plan on Exhbt. Keep it as your record of what you bought.",
    ]);
    // Max is yearly as well (Rory, 25 Dec 2026), so each renewal can be refunded too. No date when Stripe gave none.
    const max = planStartedEmail({ plan: "max", renewsAt: null, ...urls });
    expect(max.subject).toBe(`Your ${PLAN_NAMES.max} plan has started`);
    expect(max.text).toContain(
      `${PLAN_NAMES.max} is ${priceEach("max")}, paid through Stripe. Your plan is on now. It renews automatically every ${billingPeriod("max")} until you cancel.\n`,
    );
    expect(max.text).not.toContain("next renewal");
    expect(max.text).toContain(`The same goes each time it renews: tell us within ${CHANGE_OF_MIND_DAYS} days of the renewal and we'll refund the renewal in full.`);
    // The HTML says the same, with each address escaped.
    const odd = planStartedEmail({ plan: "premium", renewsAt: null, ...urls, billingUrl: 'https://app.test/account/billing?a=1&b="<2>"' });
    expect(odd.html).toContain('href="https://app.test/account/billing?a=1&amp;b=&quot;&lt;2&gt;&quot;"');
    expect(odd.html).not.toContain("<2>");
    for (const [href, label] of [[urls.termsUrl, "terms"], [urls.privacyUrl, "privacy policy"], [`mailto:${CONTACT_EMAIL}`, CONTACT_EMAIL]]) {
      expect(premium.html).toContain(`<a href="${href}" style="color:#0e0f12">${label}</a>`);
    }
  });

  test("the confirmation's time limit: a send that answers, throws, rejects or never answers comes back without throwing, in time", async () => {
    expect(await withinTime(async () => 7, 1_000)).toEqual({ ok: true, value: 7 });
    expect(
      await withinTime(() => {
        throw new Error("no");
      }, 1_000),
    ).toMatchObject({ ok: false, reason: "error" });
    expect(await withinTime(() => Promise.reject(new Error("no")), 1_000)).toMatchObject({ ok: false, reason: "error" });
    const started = Date.now();
    expect(await withinTime(() => new Promise<never>(() => {}), 200)).toEqual({ ok: false, reason: "timeout" });
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("each paid plan's printed price is the amount Stripe should charge, and the health check's comparison says which part of a Stripe price is off", () => {
    const printed = (pence: number) => `£${pence % 100 === 0 ? pence / 100 : (pence / 100).toFixed(2)}`;
    for (const p of ["premium", "max"] as const) expect(PRICES[p]).toBe(printed(PRICE_PENCE[p]));
    // PRICES prints pounds.
    expect(PRICE_CURRENCY).toBe("gbp");

    const right = { premium: { unitAmount: PRICE_PENCE.premium, currency: "gbp", interval: billingPeriod("premium"), intervalCount: 1 } };
    const all = { amount: true, currency: true, interval: true };
    expect(priceAgreement("premium", right.premium)).toEqual(all);
    expect(priceAgreement("premium", { ...right.premium, currency: "GBP" })).toEqual(all);
    expect(priceAgreement("premium", { ...right.premium, unitAmount: PRICE_PENCE.premium + 1 })).toEqual({ ...all, amount: false });
    expect(priceAgreement("premium", { ...right.premium, currency: "eur" })).toEqual({ ...all, currency: false });
    for (const p of ["premium", "max"] as const) {
      const wrong = billingPeriod(p) === "year" ? "month" : "year";
      expect(priceAgreement(p, { unitAmount: PRICE_PENCE[p], currency: "gbp", interval: wrong, intervalCount: 1 })).toEqual({ ...all, interval: false });
    }
    expect(priceAgreement("premium", { ...right.premium, intervalCount: 2 })).toEqual({ ...all, interval: false });
    expect(priceAgreement("max", { unitAmount: PRICE_PENCE.max, currency: "gbp", interval: billingPeriod("max"), intervalCount: 1 })).toEqual(all);
    // One plan's right price is wrong for the other. Both are billed by the year, so only the amount is off.
    expect(priceAgreement("max", right.premium)).toEqual({ ...all, amount: false });
    // A price with no fixed amount or no period (tiered, or one-off) agrees on neither.
    expect(priceAgreement("max", { unitAmount: null, currency: "gbp", interval: null, intervalCount: null })).toEqual({ amount: false, currency: true, interval: false });
  });

  test("no accessibility violations on /account/billing", async ({ page }) => {
    await signIn(page, "billing-a11y@example.com");
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
});

test.describe("The upgrade click (app/api/events/upgrade)", () => {
  test("records where a click came from only when the route's list has it, and other for anything else; each goes to pricing", async ({ request }) => {
    // A new person, so the clicks read back are only this test's (app/dev/measure reads the signed-in person's events).
    const email = `upgrade-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}@example.com`;
    expect((await request.get(`/auth/dev?email=${encodeURIComponent(email)}&next=/account`, { maxRedirects: 0 })).status()).toBe(307);

    const sent = [
      "?from=roadmap",
      "", // no from at all
      "?from=",
      "?from=Roadmap",
      // Billing records its own clicks, so one typed here can't pass for them.
      "?from=billing",
      `?from=${encodeURIComponent("<b>anything a visitor types</b>")}`,
    ];
    for (const query of sent) {
      const res = await request.get(`/api/events/upgrade${query}`, { maxRedirects: 0 });
      expect(res.status()).toBe(303);
      expect(new URL(res.headers()["location"] ?? "", "http://localhost").pathname).toBe("/pricing");
    }

    const seen = (await (await request.get("/dev/measure?events=upgrade_clicked")).json()) as { events: { props: Record<string, unknown> }[] };
    expect(seen.events.map((e) => e.props)).toEqual([
      { from: "roadmap" },
      { from: "other" },
      { from: "other" },
      { from: "other" },
      { from: "other" },
      { from: "other" },
    ]);
  });
});
