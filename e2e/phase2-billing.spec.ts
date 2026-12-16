import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import Stripe from "stripe";
import { PLAN_NAMES, PRICES, billingPeriod, priceEach } from "../lib/entitlements";
import { CHANGE_OF_MIND_DAYS, START_NOW_NEEDED, START_NOW_REQUEST } from "../lib/legal";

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
function subscriptionEvent(type: string, userId: string, status: string) {
  const now = Math.floor(Date.now() / 1000);
  return JSON.stringify({
    id: `evt_${type}_${now}`,
    object: "event",
    type,
    created: now,
    data: {
      object: {
        id: "sub_test_billing",
        object: "subscription",
        customer: "cus_test_billing",
        status,
        metadata: { user_id: userId, plan: "premium" },
        items: { object: "list", data: [{ id: "si_test", price: { id: PRICE_PREMIUM }, current_period_end: now + 30 * 86_400 }] },
      },
    },
  });
}

/** A signed invoice event with the subscription expanded, so the webhook needs no call to Stripe. */
function invoiceEvent(type: "invoice.paid" | "invoice.payment_failed", userId: string, status: string, created: number) {
  const sub = {
    id: "sub_test_invoice",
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
        parent: { type: "subscription_details", subscription_details: { subscription: sub, metadata: sub.metadata } },
      },
    },
  });
}

async function postSigned(request: APIRequestContext, payload: string) {
  const header = Stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET });
  return request.post("/api/stripe/webhook", { data: payload, headers: { "stripe-signature": header, "content-type": "application/json" } });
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
    const updated = subscriptionEvent("customer.subscription.updated", userId, "active");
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

    expect((await postSigned(request, subscriptionEvent("customer.subscription.deleted", userId, "canceled"))).status()).toBe(200);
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
    await expect(page.getByRole("heading", { level: 2, name: "Put your portfolio online" })).toBeVisible();
    const preview = page.getByTestId("portfolio-preview");
    await expect(preview).toContainText("your-name.exhbt.co.uk");
    // It comes before "Your plan".
    const headings = await page.getByRole("heading", { level: 2 }).allInnerTexts();
    expect(headings[0]).toBe("Put your portfolio online");
    await page.getByRole("group", { name: "Development: set plan" }).getByRole("button", { name: "Premium", exact: true }).click();
    await expect(page.getByTestId("current-plan")).toHaveText("Premium");
    await expect(page.getByRole("heading", { name: "Put your portfolio online" })).toHaveCount(0);
    await page.goto("/account/billing?status=success");
    await expect(page.getByRole("status").filter({ hasText: `You're on ${PLAN_NAMES.premium}. Next: choose your address, then publish.` })).toBeVisible();
  });

  test("the price, renewal, cancelling and refund words and a required tick come directly above the plan buttons; Choose without the tick starts nothing", async ({ page }) => {
    await signIn(page, `billing-tick-${Date.now()}@example.com`);
    // Hydrated (the header's menu and the form are one React root), so a tick is React's and stays.
    const hydrated = () => expect(page.getByRole("banner").locator("[data-menu][data-menu-ready=true]")).toBeAttached();
    await hydrated();
    const change = page.locator('section[aria-labelledby="change"]');
    const words = change.locator("[data-plan-terms]");
    await expect(words).toHaveText(
      `${PLAN_NAMES.premium} is ${priceEach("premium")} and ${PLAN_NAMES.max} is ${priceEach("max")}, paid through Stripe. ` +
        "Your plan renews automatically until you cancel, and you can cancel here at any time. " +
        `Change your mind within ${CHANGE_OF_MIND_DAYS} days of your first payment and we’ll refund it in full. ` +
        "The terms say how cancelling and refunds work.",
    );
    await expect(words.getByRole("link", { name: "terms", exact: true })).toHaveAttribute("href", "/legal/terms#cancelling");
    const tick = change.getByRole("checkbox", { name: START_NOW_REQUEST });
    await expect(tick).not.toBeChecked();
    await expect(tick).toHaveAttribute("aria-required", "true");
    // The label carries Astryx's "Required" mark after the words, so it is found by what it contains.
    const label = change.locator("label").filter({ hasText: START_NOW_REQUEST });
    const buttons = (["premium", "max"] as const).map((p) => change.getByRole("button", { name: `Choose ${PLAN_NAMES[p]}`, exact: true }));

    // The words, then the tick, then both plan buttons, on a wide window and on a phone, with nothing past the edge.
    for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 664 }]) {
      await page.setViewportSize(size);
      const w = (await words.boundingBox())!;
      const t = (await label.boundingBox())!;
      expect(t.y).toBeGreaterThanOrEqual(w.y + w.height);
      for (const button of buttons) {
        const b = (await button.boundingBox())!;
        expect(b.y).toBeGreaterThanOrEqual(t.y + t.height);
        expect(b.x + b.width).toBeLessThanOrEqual(size.width);
      }
      expect(w.x + w.width).toBeLessThanOrEqual(size.width);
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

  test("no accessibility violations on /account/billing", async ({ page }) => {
    await signIn(page, "billing-a11y@example.com");
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
});
