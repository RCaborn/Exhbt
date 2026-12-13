import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import Stripe from "stripe";
import { PLAN_NAMES, PRICES, billingPeriod } from "../lib/entitlements";

// Must match the webServer env in playwright.config.ts.
const SECRET = "whsec_test";
const PRICE_PREMIUM = "price_test_premium";
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function signIn(page: Page, email: string) {
  await page.goto(`/auth/dev?email=${encodeURIComponent(email)}&next=/account/billing`);
  await expect(page.getByRole("heading", { level: 1, name: "Billing" })).toBeVisible();
}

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
    await expect(page.getByText(/^Renews on /)).toBeVisible();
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
    await expect(page.getByText(/^Renews on /)).toBeVisible();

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

  test("no accessibility violations on /account/billing", async ({ page }) => {
    await signIn(page, "billing-a11y@example.com");
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
});
