import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ENTITLEMENTS, ORIGINALITY_CHECK_LIVE, PLAN_NAMES } from "../lib/entitlements";
import { openBankingDoc } from "../lib/exhbt/sample";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { isPlaceholderPrice, PAYMENTS_DEV_COOKIE, paymentsOpenFor, type PaymentSettings } from "../lib/payments";
import { ADD, ADD_EXHBT, DRAFT_WITH_AI } from "./add-exhbt";
import { signInAs } from "./editor";
import { buildRoadmap, waitForResult } from "./helpers";
import { closePayments, freeEndingAfterAFailedSave, freeEndingWaitsForTheSave, freeEndingWhileClosed, freshEmail, nameCardWithNoName, PAYMENTS_NOT_OPEN, priceLinks } from "./payments-closed";
import { freshName, openDoc } from "./page-editor";
import { setKind, waitReady as waitPortfolioEditor } from "./portfolio-editor";

/*
 * While nobody can pay (lib/stripe.ts paymentsOpen): the live site on 30 Nov 2026, with the Stripe keys not set and the
 * price ids still wrangler.jsonc's placeholders, where every new account is Free and Free cannot publish. No screen
 * offers a price or sends anyone to a Billing page with nothing to buy, and each says what is true: the work is saved,
 * only its owner sees it, payments aren't open yet. The test server's settings are set (playwright.config.ts), so these
 * close payments for one browser with /dev/payments, a development-only cookie (e2e/payments-closed.ts). Also here, as
 * it was found on the same walk through: the editor never shows the front of an email as the person's name.
 */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

// Several tests open the editor, which a development server is slow to serve the first time; one builds a roadmap.
test.describe.configure({ timeout: 240_000 });

async function axe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
}

/** Each in turn: the first is above the second on the page. */
async function above(first: ReturnType<Page["locator"]>, second: ReturnType<Page["locator"]>) {
  const [a, b] = await Promise.all([first.boundingBox(), second.boundingBox()]);
  expect(a && b, "both are drawn").toBeTruthy();
  expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y);
}

test.describe("the rule that decides, run directly, as the live site runs it", () => {
  /** What playwright.config.ts gives the test server: test values, which must read as open. */
  const TEST_SERVER: PaymentSettings = {
    STRIPE_SECRET_KEY: "sk_test_dummy",
    STRIPE_WEBHOOK_SECRET: "whsec_test",
    STRIPE_PRICE_PREMIUM: "price_test_premium",
    STRIPE_PRICE_MAX: "price_test_max",
  };
  /** The stand-ins wrangler.jsonc ships in place of the real price ids until LAUNCH.md's Stripe steps replace them. */
  const PLACEHOLDERS = { STRIPE_PRICE_PREMIUM: "price_REPLACE_WITH_PREMIUM", STRIPE_PRICE_MAX: "price_REPLACE_WITH_MAX" };

  test("with wrangler.jsonc's placeholder price ids payments are closed, with the keys set or not", () => {
    expect(isPlaceholderPrice(PLACEHOLDERS.STRIPE_PRICE_PREMIUM) && isPlaceholderPrice(PLACEHOLDERS.STRIPE_PRICE_MAX)).toBe(true);
    // The live site on 30 Nov 2026: no keys, placeholder ids.
    expect(paymentsOpenFor({ settings: PLACEHOLDERS, production: true })).toBe(false);
    // The keys set before the ids are replaced: still closed, so nothing offers a price nobody can buy.
    expect(paymentsOpenFor({ settings: { STRIPE_SECRET_KEY: "sk_live_x", STRIPE_WEBHOOK_SECRET: "whsec_x", ...PLACEHOLDERS }, production: true })).toBe(false);
  });

  test("open only with both keys and both real price ids; the test server's values read as open", () => {
    expect(paymentsOpenFor({ settings: TEST_SERVER, production: true })).toBe(true);
    expect(paymentsOpenFor({ settings: TEST_SERVER, production: false })).toBe(true);
    for (const missing of Object.keys(TEST_SERVER) as (keyof PaymentSettings)[]) {
      expect(paymentsOpenFor({ settings: { ...TEST_SERVER, [missing]: undefined }, production: true }), `without ${missing}`).toBe(false);
      expect(paymentsOpenFor({ settings: { ...TEST_SERVER, [missing]: "" }, production: true }), `with ${missing} empty`).toBe(false);
    }
    expect(paymentsOpenFor({ settings: { ...TEST_SERVER, STRIPE_PRICE_PREMIUM: "price_REPLACE_WITH_PREMIUM" }, production: true })).toBe(false);
    expect(paymentsOpenFor({ settings: { ...TEST_SERVER, STRIPE_PRICE_MAX: "price_REPLACE_WITH_MAX" }, production: true })).toBe(false);
  });

  test("the development cookie closes payments in development only, and never opens them", () => {
    expect(paymentsOpenFor({ settings: TEST_SERVER, production: false, devCookie: "closed" })).toBe(false);
    // In production it is not read at all (lib/stripe.ts), and the rule ignores it besides.
    expect(paymentsOpenFor({ settings: TEST_SERVER, production: true, devCookie: "closed" })).toBe(true);
    // No value of it opens payments the settings keep closed.
    for (const devCookie of ["open", "1", "true", "closed", ""]) {
      for (const production of [false, true]) expect(paymentsOpenFor({ settings: {}, production, devCookie })).toBe(false);
    }
  });
});

test.describe("the development switch", () => {
  test("/dev/payments sets and clears this browser's cookie and refuses anything else", async ({ page }) => {
    const closed = await page.request.get("/dev/payments?state=closed&next=/exhbts", { maxRedirects: 0 });
    expect(closed.status()).toBe(307);
    expect(closed.headers()["location"]).toMatch(/\/exhbts$/);
    expect((await page.context().cookies()).find((c) => c.name === PAYMENTS_DEV_COOKIE)?.value).toBe("closed");
    expect((await page.request.get("/dev/payments?state=open", { maxRedirects: 0 })).status()).toBe(307);
    expect((await page.context().cookies()).find((c) => c.name === PAYMENTS_DEV_COOKIE)).toBeUndefined();
    expect((await page.request.get("/dev/payments?state=wide", { maxRedirects: 0 })).status()).toBe(400);
    // An address off the site is not followed.
    const away = await page.request.get("/dev/payments?state=open&next=//example.com", { maxRedirects: 0 });
    expect(new URL(away.headers()["location"]!, "http://x").pathname).toBe("/pricing");
  });
});

test.describe("the exhbt editor", () => {
  test("Free's publish step: Saved, only you can see it, payments aren't open yet, back to your exhbts; no price", async ({ page }) => {
    await freeEndingWhileClosed(page);
  });

  test("Free's publish step says Saved only once the server has a change typed just before it opened", async ({ page }) => {
    await freeEndingWaitsForTheSave(page);
  });

  test("after a failed save, Free's publish step says Not saved with Retry, never Saved, until Retry saves it", async ({ page }) => {
    await freeEndingAfterAFailedSave(page);
  });

  test("at the portfolio switch, the finish's Free version has no upgrade, says payments aren't open, and goes back to the portfolio", async ({ page }) => {
    expect((await page.request.get("/dev/portfolio-kind?kind=page", { maxRedirects: 0 })).status()).toBe(307);
    await closePayments(page);
    const { id } = await openDoc(page, freshName("freepage"), openBankingDoc as ExhbtDoc, { plan: "free" });
    await page.getByRole("button", { name: "Review and publish" }).click();
    const finish = page.locator('dialog[data-sheet="publish"] [data-finish="free"]');
    await expect(finish.getByRole("heading", { level: 2, name: "Saved to your portfolio" })).toBeVisible();
    await expect(finish.getByText("Only you can see it.", { exact: true })).toBeVisible();
    await expect(finish.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
    await expect(priceLinks(page)).toHaveCount(0);
    await expect(finish.getByRole("link")).toHaveCount(1);
    await expect(finish.getByRole("link", { name: "Back to your portfolio" })).toHaveAttribute("href", `/portfolio?at=${id}`);
  });

  test("at the portfolio switch, Claim your address on Free gives its reason and that payments aren't open, with no price", async ({ page }) => {
    await setKind(page, "page");
    await closePayments(page);
    await page.goto(`/auth/dev?email=${encodeURIComponent(`${freshName("claimclosed")}@example.com`)}&next=/portfolio`);
    await waitPortfolioEditor(page);
    await page.getByRole("toolbar", { name: "Your portfolio" }).getByRole("button", { name: "Claim your address" }).click();
    const sheet = page.locator('[data-sheet="address"]');
    await expect(sheet.locator('[data-address="blocked"]')).toBeVisible();
    const prompt = sheet.getByTestId("upgrade-prompt");
    await expect(prompt.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
    await expect(prompt.getByRole("link", { name: "Compare plans" })).toHaveAttribute("href", "/pricing");
    await expect(priceLinks(page)).toHaveCount(0);
  });

  test("a new account with no name: the card says Your name, never the front of the email", async ({ page }) => {
    await nameCardWithNoName(page, freshEmail("noname"));
  });

  test("an exhbt made from a roadmap idea, by an account with no name: Your name, never the email", async ({ page }) => {
    const email = freshEmail("ideanoname");
    await nameCardWithNoName(page, email, async () => {
      // Signed in, so the roadmap is theirs and its ideas open with no form (no name is asked for on the way).
      await buildRoadmap(page);
      await page.waitForURL(/\/roadmap\/[0-9a-f-]{36}/);
      await expect(page.getByRole("heading", { level: 1, name: /Your roadmap to/ })).toBeVisible({ timeout: 120_000 });
      await waitForResult(page);
      await page.goto(`${new URL(page.url()).pathname}?view=projects`);
      const add = page.getByRole("button", { name: /^Add as an exhbt/ }).first();
      await expect(add).toBeVisible({ timeout: 120_000 });
      // On Free the star to save an idea is locked: its upgrade note gives the reason and offers no price (components/roadmap/SaveIdea.tsx).
      await page.getByRole("button", { name: /^Save idea: .*\(locked\)$/ }).first().click();
      const note = page.getByTestId("upgrade-prompt");
      await expect(note).toContainText(PLAN_NAMES.premium);
      await expect(note.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
      await expect(priceLinks(page)).toHaveCount(0);
      await add.click();
    });
  });
});

test.describe("adding an exhbt and the list", () => {
  test("the chooser and the upload form say an exhbt stays private, and nothing about paying", async ({ page }) => {
    await signInAs(page, freshName("closedline"), "free");
    await closePayments(page);
    const line = `On ${PLAN_NAMES.free}, an exhbt stays private: only you can see it.`;
    await page.goto(ADD_EXHBT);
    await expect(page.getByRole("heading", ADD.chooserHeading)).toBeVisible();
    await expect(page.locator("[data-free-private]")).toHaveText(line);
    await expect(priceLinks(page)).toHaveCount(0);
    await page.goto(DRAFT_WITH_AI);
    await expect(page.getByRole("heading", { level: 1, name: "Draft it from your files" })).toBeVisible();
    await expect(page.locator("[data-free-private]")).toHaveText(line);
    await expect(priceLinks(page)).toHaveCount(0);
  });

  test("the empty list: the person's own line first, then the plan's note, which offers no price", async ({ page }) => {
    await signInAs(page, freshName("closedempty"), "free");
    await closePayments(page);
    await page.goto("/exhbts");
    const empty = page.getByText("Nothing here yet. Your first exhbt will show here.");
    const note = page.locator('section[aria-labelledby="preview-only"]');
    await expect(empty).toBeVisible();
    await expect(note.getByRole("heading", { level: 2, name: `Preview only on ${PLAN_NAMES.free}` })).toBeVisible();
    await above(empty, note);
    const prompt = note.getByTestId("upgrade-prompt");
    await expect(prompt).toContainText(`Ready to share them? ${PLAN_NAMES.premium} puts them online at your address.`);
    await expect(prompt.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
    await expect(prompt.getByRole("link", { name: "Compare plans" })).toHaveAttribute("href", "/pricing");
    await expect(priceLinks(page)).toHaveCount(0);
    await expect(page.getByRole("link", { name: ADD.listLink })).toBeVisible();
    await axe(page);
  });

  test("the full list: the person's exhbt first, then the plan's notes; the full plan's offer has no price", async ({ page }) => {
    const username = freshName("closedfull");
    expect((await page.request.get(`/dev/portfolio?username=${username}&plan=free&count=1`, { maxRedirects: 0 })).status()).toBe(307);
    await closePayments(page);
    await page.goto(`/auth/dev?email=${username}@example.com&next=/exhbts`);
    const item = page.getByRole("list", { name: "Your exhbts, in portfolio order" }).getByRole("listitem");
    await expect(item).toHaveCount(1);
    const prompt = page.getByTestId("upgrade-prompt");
    await expect(prompt).toContainText(`Your plan holds ${ENTITLEMENTS.free.exhbts} exhbt.`);
    await expect(prompt.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
    await above(item, page.locator('section[aria-labelledby="preview-only"]'));
    await above(item, prompt);
    await expect(priceLinks(page)).toHaveCount(0);
  });
});

test.describe("Billing and pricing", () => {
  test("Billing on Free: no plan to choose, Payments aren't open yet first in Upgrade, and a way back", async ({ page }) => {
    await signInAs(page, freshName("closedbill"), "free");
    await closePayments(page);
    await page.goto("/account/billing");
    await expect(page.getByRole("heading", { level: 1, name: "Billing" })).toBeVisible();
    const online = page.locator('section[aria-labelledby="online"]');
    await expect(online.locator("p").first()).toHaveText("This is your page at the address you would get.");
    await expect(page.getByText("Choose a plan below")).toHaveCount(0);
    const upgrade = page.locator('section[aria-labelledby="change"]');
    await expect(upgrade.getByRole("heading", { level: 2, name: "Upgrade" })).toBeVisible();
    await expect(upgrade.locator("p").first()).toHaveText(`${PAYMENTS_NOT_OPEN} See what each plan includes on the pricing page.`);
    await expect(upgrade.getByRole("link", { name: "Back to your exhbts" })).toHaveAttribute("href", "/exhbts");
    await expect(page.getByRole("button", { name: /^Choose / })).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);
    await upgrade.getByRole("link", { name: "Back to your exhbts" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Your exhbts" })).toBeVisible();
  });

  test("pricing: the plans and prices stay, each paid plan says payments aren't open, nothing goes to Billing, and Free offers to start", async ({ page }) => {
    await closePayments(page);
    await page.goto("/pricing");
    for (const p of ["premium", "max"] as const) {
      const card = page.locator(`section#${p}`);
      await expect(card.getByRole("heading", { level: 2, name: PLAN_NAMES[p], exact: true })).toBeVisible();
      await expect(card.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
      await expect(card.getByRole("link")).toHaveCount(0);
      await expect(card.getByText("Join the waitlist")).toHaveCount(0);
    }
    await expect(page.getByText("Coming soon", { exact: true })).toHaveCount(0);
    await expect(page.getByText(/coming soon/i).filter({ hasNotText: "originality check" })).toHaveCount(0);
    await expect(page.locator('a[href="/account/billing"]')).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);
    // Neither answer about paying is true while it is closed, so neither question is asked.
    await expect(page.getByText("How does paying work?")).toHaveCount(0);
    await expect(page.getByText("When do they open, and what will they cost?")).toHaveCount(0);
    const free = page.locator('section[aria-labelledby="tier-free"]');
    await expect(free.getByRole("link", { name: "Start free" })).toHaveAttribute("href", "/login/new");
    await expect(free.getByRole("link", { name: "Build your roadmap" })).toHaveAttribute("href", "/roadmap/new");
    await axe(page);
    await free.getByRole("link", { name: "Start free" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Create an account" })).toBeVisible();
  });

  test("checkout asks too: Choose pressed once payments have closed goes back to Billing, never to Stripe", async ({ page }) => {
    await signInAs(page, freshName("closedcheckout"), "free");
    await page.goto("/account/billing");
    // Drawn while payments were open: the plans to choose.
    const choose = page.getByRole("button", { name: `Choose ${PLAN_NAMES.premium}` });
    await expect(choose).toBeVisible();
    // Closed without a reload, as if the settings changed under an open page or the action were called directly.
    await closePayments(page);
    await choose.click();
    await page.waitForURL(/\/account\/billing\?status=unavailable$/);
    await expect(page.getByText("Payments aren't open yet.", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Choose / })).toHaveCount(0);
  });

  test("pricing while payments are closed is the same logged in: Start free, never Back to your exhbts", async ({ page }) => {
    // The page never asks who is reading: its header says Log in to everyone, and on www the app's session is never seen.
    const freeCardLinks = async () =>
      page
        .locator('section[aria-labelledby="tier-free"]')
        .getByRole("link")
        .evaluateAll((links) => links.map((a) => `${a.textContent?.trim()} -> ${a.getAttribute("href")}`));
    await closePayments(page);
    await page.goto("/pricing");
    const loggedOut = await freeCardLinks();
    expect(loggedOut).toEqual(["Start free -> /login/new", "Build your roadmap -> /roadmap/new"]);

    await signInAs(page, freshName("closedprice"), "free");
    await page.goto("/pricing");
    await expect(page.getByRole("heading", { level: 1, name: "Pricing" })).toBeVisible();
    expect(await freeCardLinks()).toEqual(loggedOut);
    await expect(page.getByRole("link", { name: "Back to your exhbts" })).toHaveCount(0);
    await expect(page.locator('section[aria-labelledby="tier-free"]').getByRole("link", { name: "Start free" })).toHaveAttribute("href", "/login/new");
    await expect(priceLinks(page)).toHaveCount(0);
  });

  test("the home page's plans: while payments are closed no Choose and nothing to Billing, each paid plan says so; open, they sell as before", async ({ page }) => {
    await closePayments(page);
    await page.goto("/");
    const plans = page.locator('section[aria-labelledby="pricing"]');
    await expect(plans.getByRole("heading", { level: 2, name: "Free to start. Pay to put it online." })).toBeVisible();
    await expect(plans.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toHaveCount(2);
    await expect(plans.getByRole("link", { name: /^Choose / })).toHaveCount(0);
    await expect(plans.locator('a[href="/account/billing"]')).toHaveCount(0);
    await expect(plans.getByText("Join the waitlist")).toHaveCount(0);
    // No plan says Coming soon: the one chip left is the originality check's own line under the plans (lib/entitlements.ts).
    await expect(plans.getByText("Coming soon", { exact: true })).toHaveCount(ORIGINALITY_CHECK_LIVE ? 0 : 1);
    await expect(plans.getByRole("link", { name: "Build your roadmap" })).toHaveAttribute("href", "/roadmap/new");
    await expect(priceLinks(page)).toHaveCount(0);

    expect((await page.request.get("/dev/payments?state=open", { maxRedirects: 0 })).status()).toBe(307);
    await page.goto("/");
    for (const p of ["premium", "max"] as const) {
      await expect(plans.getByRole("link", { name: `Choose ${PLAN_NAMES[p]}` })).toHaveAttribute("href", "/account/billing");
    }
    await expect(plans.getByText(PAYMENTS_NOT_OPEN)).toHaveCount(0);
  });

  test("pricing: the waitlist version is unchanged, and payments open again sell as before", async ({ page }) => {
    await closePayments(page);
    await page.goto("/pricing?preview=waitlist");
    await expect(page.getByText("Coming soon", { exact: true }).first()).toBeVisible();
    await expect(page.locator("section#premium").getByRole("button", { name: "Join the waitlist" })).toBeVisible();
    await expect(page.getByText(PAYMENTS_NOT_OPEN)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Start free" })).toHaveCount(0);

    expect((await page.request.get("/dev/payments?state=open", { maxRedirects: 0 })).status()).toBe(307);
    await page.goto("/pricing");
    await expect(page.locator("section#premium").getByRole("link", { name: `Choose ${PLAN_NAMES.premium}` })).toHaveAttribute("href", "/account/billing");
    await expect(page.getByText(PAYMENTS_NOT_OPEN)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Start free" })).toHaveCount(0);
  });
});
