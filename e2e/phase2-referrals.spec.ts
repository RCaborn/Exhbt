import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import Stripe from "stripe";
import type { myAffiliate, senderOf } from "../lib/affiliates-server";
import { AFFILIATE_PENCE, BILLING_PERIODS, PRICE_PENCE, PRICES } from "../lib/entitlements";
import type { Referral } from "../lib/store";
import { asItWas } from "./as-it-was";

// Yearly prices, and affiliates (decision 0062) from a link to a sale, on the pages' own server. The rules by themselves are
// e2e/affiliates-rules.spec.ts, and both stores, the founders' list and paying are e2e/affiliates-stores.spec.ts.

const SECRET = "whsec_test"; // must match playwright.config.ts
const PRICE_PREMIUM = "price_test_premium";
const unique = (tag: string) => `${tag}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;

/** What /dev/affiliates says of the person logged in. */
type Dev = { userId: string; said: { ok: boolean; error?: string } | null; row: Referral | null; sender: Awaited<ReturnType<typeof senderOf>>; mine: Awaited<ReturnType<typeof myAffiliate>> };
async function dev(page: Page, query = ""): Promise<Dev> {
  const res = await page.request.get(`/dev/affiliates${query}`);
  expect(res.ok()).toBe(true);
  return (await res.json()) as Dev;
}
/** A browser that has never been here, with the switch on for it. */
async function fresh(page: Page, on = "affiliates") {
  await page.context().clearCookies();
  await page.request.get(`/dev/pages?set=${on}`, { maxRedirects: 0 });
}
/** A page the development server hasn't made yet takes it a while. */
const FIRST = { timeout: 60_000 };
/** Presses a link once the page's script has it: before that it goes where it says, with no name. */
async function press(link: Locator) {
  await expect.poll(() => link.evaluate((el) => Object.keys(el).some((k) => k.startsWith("__reactProps"))), FIRST).toBe(true);
  await link.click();
}
const cookieOf = async (page: Page) => (await page.context().cookies()).find((c) => c.name === "exhbt_ref");
/** Signs in (the stand-in for the emailed link) on the way to `next`. */
const signIn = (page: Page, email: string, next = "/account") => page.request.get(`/auth/dev?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`, { maxRedirects: 0 });
/** Somebody with a link, and its name. */
async function affiliate(page: Page) {
  const name = unique("maya").slice(0, 20), email = `${name}@example.com`;
  await fresh(page);
  await signIn(page, email);
  expect((await dev(page, `?join=${name}`)).said).toEqual({ ok: true });
  return { name, email };
}

const NOW = () => Math.floor(Date.now() / 1000);
/** A signed checkout.session.completed with the subscription expanded, so the webhook needs no call to Stripe. */
function checkoutEvent(opts: { id: string; userId: string; customer: string; sub: string; amount: number; plan?: "premium" | "max" }) {
  const now = NOW();
  return JSON.stringify({
    id: opts.id,
    object: "event",
    type: "checkout.session.completed",
    created: now,
    livemode: false,
    data: {
      object: {
        id: `cs_${opts.id}`,
        object: "checkout.session",
        mode: "subscription",
        client_reference_id: opts.userId,
        payment_status: opts.amount > 0 ? "paid" : "no_payment_required",
        amount_total: opts.amount,
        currency: "gbp",
        subscription: {
          id: opts.sub,
          object: "subscription",
          customer: opts.customer,
          status: "active",
          metadata: { user_id: opts.userId, plan: "premium" },
          items: { object: "list", data: [{ id: "si_ref", price: { id: PRICE_PREMIUM }, current_period_end: now + 365 * 86_400 }] },
        },
      },
    },
  });
}
/** A signed customer.subscription.deleted: Stripe saying the plan has ended. */
function endedEvent(opts: { userId: string; customer: string; sub: string }) {
  const now = NOW();
  return JSON.stringify({
    id: unique("evt_end"),
    object: "event",
    type: "customer.subscription.deleted",
    created: now + 1,
    data: {
      object: {
        id: opts.sub,
        object: "subscription",
        customer: opts.customer,
        status: "canceled",
        metadata: { user_id: opts.userId, plan: "premium" },
        items: { object: "list", data: [{ id: "si_ref", price: { id: PRICE_PREMIUM }, current_period_end: now }] },
      },
    },
  });
}
async function post(request: APIRequestContext, payload: string) {
  const header = Stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET });
  return request.post("/api/stripe/webhook", { data: payload, headers: { "stripe-signature": header, "content-type": "application/json" } });
}

test.describe("Plan prices", () => {
  test("the pricing page, home page and terms price both plans by the year", async ({ page }) => {
    await asItWas(page);
    expect(BILLING_PERIODS.premium).toBe("year");
    expect(BILLING_PERIODS.max).toBe("year");
    await page.goto("/pricing");
    await expect(page.locator("#premium")).toContainText(`${PRICES.premium}a year`);
    await expect(page.locator("#max")).toContainText(`${PRICES.max}a year`);
    await expect(page.getByText(/paid by card through Stripe/)).toBeVisible();

    await page.goto("/");
    await expect(page.getByText("a year", { exact: true })).toHaveCount(2);
    await expect(page.getByText("a month", { exact: true })).toHaveCount(0);

    await page.goto("/legal/terms");
    await expect(page.getByText(/Both are billed once a year, through Stripe/)).toBeVisible();
    // The terms give the address in more than one section now; this is the one under Contact.
    await expect(page.getByText(/Questions about these terms/).getByRole("link", { name: "hello@exhbt.co.uk" })).toBeVisible();
  });

  test("signed in, the billing page prices both plans by the year", async ({ page }) => {
    await page.goto(`/auth/dev?email=${unique("prices")}@example.com&next=/account/billing`);
    await expect(page.getByText(`${PRICES.premium} a year`, { exact: true })).toBeVisible();
    await expect(page.getByText(`${PRICES.max} a year`, { exact: true })).toBeVisible();
  });
});

test.describe("Affiliates (decision 0062)", () => {
  test("switched off, a link isn't there and nothing is saved or counted", async ({ page }) => {
    const { name } = await affiliate(page);
    await fresh(page, "off");
    expect((await page.request.get(`/with/${name}`, { maxRedirects: 0 })).status()).toBe(404);
    expect((await page.request.post("/api/with", { form: { with: name, yes: "1", next: "/" }, maxRedirects: 0 })).status()).toBe(404);
    const email = `${unique("sam")}@example.com`;
    const back = await signIn(page, email, `/account?with=${name}`);
    expect(new URL(back.headers()["location"]!, "http://localhost").search).toBe("");
    expect((await dev(page)).row).toBeNull();
    expect(await cookieOf(page)).toBeUndefined();
  });

  test("a link goes to Home with the name in the address and no cookie, and on through the pages to the account", async ({ page }) => {
    test.setTimeout(240_000);
    const { name, email } = await affiliate(page);
    await fresh(page);
    const res = await page.request.get(`/with/${name.toUpperCase()}`, { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers()).toMatchObject({ "cache-control": "no-store", "x-robots-tag": expect.stringContaining("noindex") });
    // A name nobody has, and words that couldn't be one, go to Home with nothing.
    for (const nobody of ["nobody-has-this", "not%20a%20name!", "a"]) expect((await page.request.get(`/with/${nobody}`, { maxRedirects: 0 })).headers()["location"], nobody).toMatch(/\/$/);

    await page.goto(`/with/${name}`);
    const withName = new RegExp(`[?&]with=${name}(#|$)`);
    await expect(page).toHaveURL(new RegExp(`/\\?with=${name}$`), FIRST);
    expect(await cookieOf(page)).toBeUndefined();
    // From page to page, by the site's own links.
    await press(page.getByRole("banner").getByRole("link", { name: "Pricing" }).first());
    await expect(page).toHaveURL(new RegExp(`/pricing\\?with=${name}$`), FIRST);
    await press(page.getByRole("link", { name: "Log in" }).first());
    await expect(page).toHaveURL(/\/login\?/, FIRST);
    await expect(page).toHaveURL(withName, FIRST);
    await press(page.getByRole("link", { name: /create an account/i }));
    await expect(page).toHaveURL(/\/login\/new\?/, FIRST);
    expect(new URL(page.url()).searchParams.get("next")).toMatch(withName);

    // Through the name on Home, which goes to the start, and the start's own steps.
    for (const on of ["/dev/home?switch=on", "/dev/start?switch=on", "/dev/portfolio-kind?kind=page"]) await page.request.get(on, { maxRedirects: 0 });
    await page.goto(`/?with=${name}`);
    await page.getByRole("textbox", { name: "Your name" }).fill("Sam Wright", FIRST);
    await press(page.locator(".front-name").getByRole("button", { name: "Build your exhbt" }));
    await expect(page).toHaveURL(/\/build/, FIRST);
    await expect(page).toHaveURL(withName, FIRST);
    await expect(page).toHaveURL(/step=/, FIRST);
    expect(await cookieOf(page)).toBeUndefined();

    const sam = `${unique("sam")}@example.com`;
    const back = await signIn(page, sam, `/build?step=make&with=${name}`);
    expect(new URL(back.headers()["location"]!, "http://localhost").search).toBe("?step=make");
    expect(await dev(page)).toMatchObject({ row: { status: "pending", referrerId: `dev-${email}` }, sender: { name, canChange: true } });

    // Somebody else's link later on, and their own, change nothing.
    const other = await affiliate(page);
    await fresh(page);
    await signIn(page, sam, `/account?with=${other.name}`);
    expect((await dev(page)).sender.name).toBe(name);
    await signIn(page, email, `/account?with=${name}`);
    const maya = await dev(page);
    expect(maya.row).toBeNull();
    expect(maya.mine).toMatchObject({ name, counts: { accounts: 1, paid: 0 } });
    expect(maya.mine!.counts.opened).toBeGreaterThan(0);
    expect(maya.mine!.counts.started).toBeGreaterThan(0);
  });

  test("Yes keeps the name for thirty days, No keeps nothing, and either way they stay on their page", async ({ page }) => {
    const { name } = await affiliate(page);
    const answer = (yes: string, over: Record<string, string> = {}, headers?: Record<string, string>) => page.request.post("/api/with", { form: { with: name, yes, next: `/pricing?with=${name}`, ...over }, headers, maxRedirects: 0 });
    const to = (res: Awaited<ReturnType<typeof answer>>) => new URL(res.headers()["location"]!, "http://localhost").href;
    await fresh(page);
    expect(to(await answer("0"))).toMatch(new RegExp(`/pricing\\?with=${name}$`));
    expect(await cookieOf(page)).toBeUndefined();
    // A form on somebody else's page can't press Yes for a visitor.
    expect((await answer("1", {}, { origin: "https://elsewhere.test" })).status()).toBe(403);
    for (const over of [{ with: "nobody-has-this" }, { with: "" }]) await answer("1", over as Record<string, string>);
    expect(await cookieOf(page)).toBeUndefined();
    expect(to(await answer("1", { next: "https://elsewhere.test/" }))).toMatch(new RegExp(`^http://localhost(:\\d+)?/\\?with=${name}$`));
    const kept = (await cookieOf(page))!;
    expect(kept).toMatchObject({ httpOnly: true, sameSite: "Lax" });
    const days = (kept.expires - Date.now() / 1000) / 86_400;
    expect(days).toBeGreaterThan(29);
    expect(days).toBeLessThanOrEqual(30);

    // Another day, with nothing in the address.
    await signIn(page, `${unique("sam")}@example.com`);
    expect((await dev(page)).sender.name).toBe(name);
    expect(await cookieOf(page)).toBeUndefined();
    // Yes, and then No.
    await fresh(page);
    await answer("1");
    expect(await cookieOf(page)).toBeDefined();
    await answer("0");
    expect(await cookieOf(page)).toBeUndefined();
    await signIn(page, `${unique("sam")}@example.com`);
    expect((await dev(page)).row).toBeNull();
  });

  test("a payment earns once however often Stripe sends it, and one at a pound earns nothing", async ({ page }) => {
    const { name, email } = await affiliate(page);
    const buyer = async (amount: number) => {
      await fresh(page);
      const sam = `${unique("sam")}@example.com`;
      await signIn(page, sam, `/account?with=${name}`);
      const event = checkoutEvent({ id: unique("evt"), userId: `dev-${sam}`, customer: unique("cus"), sub: unique("sub"), amount });
      for (let i = 0; i < 2; i++) expect((await post(page.request, event)).status()).toBe(200);
      return { sam, row: (await dev(page)).row };
    };
    expect((await buyer(100)).row).toMatchObject({ status: "pending" });
    const { sam, row } = await buyer(PRICE_PENCE.premium);
    expect(row).toMatchObject({ status: "earned", pence: PRICE_PENCE.premium, reward: AFFILIATE_PENCE, plan: "premium" });
    // Another plan later isn't a first year.
    expect((await post(page.request, checkoutEvent({ id: unique("evt"), userId: `dev-${sam}`, customer: unique("cus"), sub: unique("sub"), amount: PRICE_PENCE.premium }))).status()).toBe(200);
    expect((await dev(page)).row).toEqual(row);
    // A name typed after paying is refused.
    expect((await dev(page, "?sender=")).said).toMatchObject({ ok: false });

    await signIn(page, email);
    expect((await dev(page)).mine).toMatchObject({ counts: { accounts: 2, paid: 1 }, pence: { waiting: AFFILIATE_PENCE, ready: 0 } });
  });

  test("the export has only your own side, and deleting an account with money to come says so first", async ({ page }) => {
    const { name, email } = await affiliate(page);
    await fresh(page);
    const sam = `${unique("sam")}@example.com`;
    await signIn(page, sam, `/account?with=${name}`);
    const customer = unique("cus"), sub = unique("sub");
    await post(page.request, checkoutEvent({ id: unique("evt"), userId: `dev-${sam}`, customer, sub, amount: PRICE_PENCE.premium }));
    const own = (await (await page.request.get("/api/account/export")).json()) as { referralOnYourAccount: Record<string, unknown> | null };
    expect(own.referralOnYourAccount).toMatchObject({ status: "earned" });
    expect(JSON.stringify(own.referralOnYourAccount)).not.toContain(email);

    // The student goes: the sale stays the sender's. (Stripe's word that the plan has ended comes first, as in
    // e2e/account-delete.spec.ts, which covers a live one.)
    expect((await post(page.request, endedEvent({ userId: `dev-${sam}`, customer, sub }))).status()).toBe(200);
    const gone = await page.request.post("/api/account/delete", { form: { confirm: "yes" }, maxRedirects: 0 });
    expect(new URL(gone.headers()["location"]!, "http://localhost").search).toBe("?deleted=1");
    await signIn(page, email);
    expect((await dev(page)).mine).toMatchObject({ pence: { waiting: AFFILIATE_PENCE } });
    const theirs = (await (await page.request.get("/api/account/export")).json()) as { referralsYouMade: Record<string, unknown>[] };
    expect(theirs.referralsYouMade).toEqual([expect.objectContaining({ status: "earned", reward: AFFILIATE_PENCE })]);
    expect(JSON.stringify(theirs)).not.toContain(sam);

    // The sender goes: told once what they would lose, and then it goes on.
    await page.goto("/account");
    const said = page.getByText(`You have £${AFFILIATE_PENCE / 100} to come`);
    await expect(said).toHaveCount(0);
    const pressDelete = async () => {
      await page.getByLabel("I understand this deletes everything.").check();
      await page.getByRole("button", { name: "Delete my account" }).click();
    };
    await pressDelete();
    await expect(page).toHaveURL(/delete=owed#delete$/);
    await expect(said).toBeVisible();
    expect((await dev(page)).mine).toMatchObject({ name });
    await pressDelete();
    await expect(page).toHaveURL(/deleted=1/);
  });

  test("the cookie page and privacy page say referrals are not open yet", async ({ page }) => {
    await page.goto("/legal/cookies");
    await expect(page.getByRole("heading", { name: "Referral cookie (not in use yet)" })).toBeVisible();
    await expect(page.getByText(/we set no referral cookie today/)).toBeVisible();
    await page.goto("/legal/privacy");
    await expect(page.getByText(/Referrals are not open yet/)).toBeVisible();
  });
});
