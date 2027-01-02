import AxeBuilder from "./axe";
import { expect, test, type Page } from "@playwright/test";
import { nameShown } from "../lib/affiliates";
import { CONTACT_EMAIL } from "../lib/business";
import { PLAN_NAMES } from "../lib/entitlements";
import { CHANGE_OF_MIND_DAYS, START_NOW_NEEDED, START_NOW_REQUEST } from "../lib/legal";
import { fullDetails, keyFacts, londonDay, plusYear } from "../lib/plan-facts";
import { affiliate, FIRST, fresh, unique } from "./affiliates";
import { buildAhead, uniqueEmail } from "./helpers";

/*
 * "Check your order" (decision 0066), the last page of ours before somebody pays. The words by themselves are
 * e2e/plan-law-words.spec.ts, and what the button sends to Stripe is e2e/plan-law-sending.spec.ts: no ticked press is made here,
 * because it would go on to Stripe.
 */
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
/** What the server's switches say each plan has (playwright.config.ts gives this process the same). */
const SOLD = { newThemes: process.env.EXHBT_THEMES === "on", opened: process.env.EXHBT_OPENED === "on" };
const ORDER = "/account/billing/order";
const SIZES = [{ width: 390, height: 664 }, { width: 1440, height: 900 }];

const signIn = (page: Page, next: string, email = uniqueEmail("order")) => page.goto(`/auth/dev?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`);
const eventsOf = async (page: Page, name: string) => ((await (await page.request.get(`/dev/measure?events=${name}`)).json()) as { events: unknown[] }).events;
const pay = (page: Page) => page.getByRole("button", { name: "Go to payment", exact: true });
const tick = (page: Page) => page.getByRole("checkbox", { name: START_NOW_REQUEST });
/** The page's scripts have taken over, so a tick stays. */
const hydrated = (page: Page) => expect(page.getByRole("banner").locator("[data-menu][data-menu-ready=true]")).toBeAttached();

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/account/billing", ORDER, "/login", "/dev/payments?state=open", "/dev/plan?plan=free"]);
});
test.beforeEach(() => void test.setTimeout(120_000));

test("section 256: from Billing, each plan's button leads to its key facts, together, alone in their card, with nothing to press to read them", async ({ page }) => {
  await signIn(page, "/account/billing");
  for (const plan of ["premium", "max"] as const) {
    await page.goto("/account/billing");
    await page.getByRole("link", { name: `Choose ${PLAN_NAMES[plan]}`, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${ORDER}\\?plan=${plan}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check your order");
    await expect(page).toHaveTitle(/^Check your order/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByRole("heading", { level: 2, name: PLAN_NAMES[plan], exact: true })).toBeVisible();
    const facts = page.locator("[data-key-facts]");
    expect(await facts.locator("dt").allTextContents()).toEqual(keyFacts(plan).map((f) => f.name));
    expect(await facts.locator("dd").allTextContents()).toEqual(keyFacts(plan).map((f) => f.said));
    // The card holds the plan's name and the facts, and nothing else.
    expect(await page.locator('section[aria-labelledby="plan"]').evaluate((s) => [...s.children].map((c) => c.tagName))).toEqual(["H2", "DL"]);
    // The full details are open below, every word of them.
    const details = page.locator("[data-full-details]");
    const want = fullDetails(plan, { day: londonDay(new Date()), renews: londonDay(plusYear(new Date().toISOString())), features: SOLD });
    expect(await details.getByRole("heading", { level: 3 }).allTextContents()).toEqual(want.map((d) => d.name));
    expect(await details.locator("li, p").allTextContents()).toEqual(want.flatMap((d) => d.said));
    for (const words of [...(await facts.locator("dt, dd").all()), ...(await details.locator("li, p").all())]) await expect(words).toBeVisible();
    await expect(page.locator("#main details, #main [aria-expanded]")).toHaveCount(0);
  }
  await page.getByRole("link", { name: "Billing", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Billing" })).toBeVisible();
});

test("the facts, the tick, the terms, the one button, how they pay and then the details, in that order, at both widths", async ({ page }) => {
  await signIn(page, `${ORDER}?plan=premium`);
  await hydrated(page);
  // The tick speaks of changing your mind, never of cancelling, and its words are the ones the law was read against.
  expect(START_NOW_REQUEST).toContain(`If I change my mind within ${CHANGE_OF_MIND_DAYS} days, I can still get a full refund.`);
  expect(START_NOW_REQUEST).not.toMatch(/cancel/i);
  await expect(tick(page)).not.toBeChecked();
  await expect(tick(page)).toHaveAttribute("aria-required", "true");
  const agree = page.locator("[data-plan-agree]");
  await expect(agree).toHaveText("By paying you agree to the terms, which say how cancelling and refunds work. The privacy policy says how we use your data.");
  await expect(agree.getByRole("link", { name: "terms", exact: true })).toHaveAttribute("href", "/legal/terms#cancelling");
  await expect(agree.getByRole("link", { name: "privacy policy", exact: true })).toHaveAttribute("href", "/legal/privacy");
  const label = page.locator("label").filter({ hasText: START_NOW_REQUEST });
  await expect(label.locator("[data-plan-agree]")).toHaveCount(0);
  const how = page.locator("[data-plan-pay]");
  await expect(how).toHaveText("You pay on Stripe’s page, by card or another way it shows there. There’s no limit on where you can use Exhbt.");
  await expect(page.locator("#main").getByRole("button")).toHaveCount(1);
  await expect(page.locator("[data-key-facts]").getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    let below = 0;
    for (const part of [page.locator("[data-key-facts]"), label, agree, pay(page), how, page.locator("[data-full-details]")]) {
      const b = (await part.boundingBox())!;
      expect(b.y).toBeGreaterThanOrEqual(below - 1);
      expect(b.x + b.width).toBeLessThanOrEqual(size.width);
      below = b.y + b.height;
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
    // One column on a phone, two from 640.
    const [name, said] = [(await page.locator("dt").first().boundingBox())!, (await page.locator("dd").first().boundingBox())!];
    expect(said.x > name.x, `two columns at ${size.width}`).toBe(size.width >= 640);
    expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
  }
  // Ticked, the form carries what the action asks for.
  const startNow = () => page.locator("form").filter({ has: tick(page) }).evaluate((f) => new FormData(f as HTMLFormElement).get("startNow"));
  await tick(page).check();
  expect(await startNow()).toBe("on");
  await tick(page).uncheck();
  expect(await startNow()).toBeNull();
});

test("without the tick nothing starts: the page says why beside it, in view, with the plan kept", async ({ page }) => {
  await signIn(page, `${ORDER}?plan=max`);
  const refusal = page.getByRole("alert").filter({ hasText: START_NOW_NEEDED });
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.goto(`${ORDER}?plan=max`);
    await hydrated(page);
    await expect(refusal).toHaveCount(0);
    await pay(page).click();
    await page.waitForURL(/\/account\/billing\/order\?plan=max&status=agree(#start-now)?$/);
    await expect(refusal).toBeInViewport({ ratio: 1 });
    await expect(page.locator("label").filter({ hasText: START_NOW_REQUEST })).toBeInViewport({ ratio: 1 });
    await expect(page.getByText(START_NOW_NEEDED)).toHaveCount(1);
    await expect(tick(page)).not.toBeChecked();
    await expect(page.getByRole("heading", { level: 2, name: PLAN_NAMES.max, exact: true })).toBeVisible();
  }
  expect(await eventsOf(page, "start_now_requested")).toEqual([]);
});

test("with no JavaScript the button still posts the form, so the page says why and not that something went wrong", async ({ browser }) => {
  const off = await browser.newContext({ javaScriptEnabled: false });
  const page = await off.newPage();
  await signIn(page, `${ORDER}?plan=premium`);
  await pay(page).click();
  await page.waitForURL(/\/account\/billing\/order\?plan=premium&status=agree(#start-now)?$/);
  await expect(page.getByRole("alert").filter({ hasText: START_NOW_NEEDED })).toBeVisible();
  await expect(page.getByText(/Something went wrong/)).toHaveCount(0);
  await expect(tick(page)).not.toBeChecked();
  expect(await eventsOf(page, "start_now_requested")).toEqual([]);
  await off.close();
});

test("whoever can't order is sent to where they can do something about it", async ({ page }) => {
  const to = async (path: string) => (await page.request.get(path, { maxRedirects: 0 })).headers()["location"]!.replace(/^https?:\/\/[^/]+/, "");
  // Logged out: to the log-in, and back to the order, with whoever sent them.
  const back = encodeURIComponent(`${ORDER}?plan=premium`);
  expect(await to(`${ORDER}?plan=premium`)).toBe(`/login?next=${back}`);
  expect(await to(`${ORDER}?plan=premium&with=maya`)).toBe(`/login?next=${back}&with=maya`);
  expect(await to(`${ORDER}?plan=${encodeURIComponent("//evil.example")}`)).toBe(`/login?next=${encodeURIComponent("/account/billing")}`);

  await signIn(page, "/account/billing");
  for (const wrong of ["", "?plan=gold", "?plan=free"]) {
    await page.goto(`${ORDER}${wrong}`);
    await expect(page).toHaveURL(/\/account\/billing\?status=choose$/);
    await expect(page.getByText("Choose a plan first.")).toBeVisible();
  }
  // Payments closed: Billing says so, once.
  await page.request.get("/dev/payments?state=closed", { maxRedirects: 0 });
  await page.goto(`${ORDER}?plan=premium`);
  await expect(page).toHaveURL(/\/account\/billing\?status=unavailable$/);
  await expect(page.getByText(/^Payments aren['’]t open yet\.$/)).toHaveCount(1);
  await page.request.get("/dev/payments?state=open", { maxRedirects: 0 });
});

test("somebody who already pays is told so on Billing, and can't order twice", async ({ page, request }) => {
  const { default: Stripe } = await import("stripe");
  const email = uniqueEmail("already"), now = Math.floor(Date.now() / 1000);
  const sub = { id: `sub_${unique("order")}`, object: "subscription", customer: "cus_order", status: "active", metadata: { user_id: `dev-${email}`, plan: "max" }, items: { data: [{ price: { id: "price_test_max" }, current_period_end: now + 300 * 86_400 }] } };
  const payload = JSON.stringify({ id: "evt_order", object: "event", type: "customer.subscription.updated", created: now, data: { object: sub } });
  const res = await request.post("/api/stripe/webhook", { data: payload, headers: { "stripe-signature": Stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_test" }), "content-type": "application/json" } });
  expect(res.status()).toBe(200);
  await signIn(page, "/account", email);
  // From Premium to Max is an order of its own (e2e/plan-move.spec.ts). Nothing else is.
  for (const plan of ["premium", "max"]) {
    await page.goto(`${ORDER}?plan=${plan}`);
    await expect(page).toHaveURL(/\/account\/billing\?status=already$/);
    await expect(page.getByText("You already have a paid plan. What you can change is under “Change or cancel” below.")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Change or cancel" })).toBeVisible();
  }
});

test("logging in for an order brings them back to it, and a sender is asked about on Billing and not here", async ({ page }) => {
  const { name } = await affiliate(page);
  await fresh(page);
  await page.goto(`${ORDER}?plan=max&with=${name}`);
  await expect(page).toHaveURL(/\/login\?/, FIRST);
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/login\/new\?/, FIRST);
  await page.getByLabel("Email address").fill(`${unique("order")}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill("a-long-password-9");
  await page.getByLabel(/again|Confirm/i).fill("a-long-password-9");
  await page.getByRole("button", { name: /Create (an )?account/ }).click();
  await expect(page).toHaveURL(/\/account\/billing\/order\?plan=max$/, FIRST);
  await expect(page.locator(".sender")).toHaveCount(0);
  await page.goto("/account/billing");
  await expect(page.locator(".sender")).toContainText(`Sent by ${nameShown(name)}`, FIRST);
});

test("Billing holds the choice and no more: the price's words, the tick and the terms have moved to the order", async ({ page }) => {
  await signIn(page, "/account/billing");
  const main = page.locator("#main");
  await expect(main.getByRole("checkbox")).toHaveCount(0);
  await expect(main.getByText(/renews automatically|By choosing a plan/)).toHaveCount(0);
  for (const plan of ["premium", "max"] as const) {
    const card = main.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3, name: PLAN_NAMES[plan], exact: true }) });
    await expect(card.getByRole("link", { name: `Choose ${PLAN_NAMES[plan]}` })).toHaveAttribute("href", `${ORDER}?plan=${plan}`);
  }
});

test("a stranger can't start the job that sends the reminders, with or without a header", async ({ request }) => {
  for (const headers of [{}, { "x-exhbt-clock": "1" }, { "x-exhbt-clock": "undefined" }] as Record<string, string>[])
    for (const res of [await request.post("/api/plan-reminders", { headers }), await request.get("/api/plan-reminders", { headers })]) {
      expect(res.status()).toBe(404);
      expect(await res.text()).toBe("Not found");
    }
});
