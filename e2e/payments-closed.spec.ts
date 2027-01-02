import AxeBuilder from "./axe";
import { expect, test, type Page } from "@playwright/test";
import { ENTITLEMENTS, ORIGINALITY_CHECK_LIVE, PLAN_NAMES } from "../lib/entitlements";
import { landingAfterSignIn } from "../lib/landing";
import { openBankingDoc } from "../lib/exhbt/sample";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { checkoutPriceProblem, isPlaceholderPrice, PAYMENTS_DEV_COOKIE, paymentsOpenFor, publicStripeReason, type PaymentSettings } from "../lib/payments";
import { DEFAULT_PORTFOLIO } from "../lib/portfolio-kind";
import { asItWas } from "./as-it-was";
import { ADD, ADD_EXHBT, BUILD_IT_YOURSELF, DRAFT_WITH_AI, startBlank } from "./add-exhbt";
import { signInAs } from "./editor";
import { buildRoadmap, hadTheirTrial, waitForResult } from "./helpers";
import {
  closePayments,
  freeEndingAfterAFailedSave,
  freeEndingWaitsForTheSave,
  freeEndingWhileClosed,
  freeFinishAfterAFailedSave,
  freeFinishWaitsForTheSave,
  freshEmail,
  nameCardWithNoName,
  PAYMENTS_NOT_OPEN,
  priceLinks,
  reviewCountsAsTrying,
} from "./payments-closed";
import { fullFixture } from "./fixtures/portfolio-pages";
import { field, freshName, openDoc, READY, seeAsVisitor, waitReady } from "./page-editor";
import { call, fresh, openEditor, READY as PORTFOLIO_READY, setKind, waitReady as waitPortfolioEditor } from "./portfolio-editor";

/*
 * While nobody can pay (lib/stripe.ts paymentsOpen): the live site on 30 Nov 2026, with the Stripe keys not set and the
 * price ids still wrangler.jsonc's placeholders, where every new account is Free and Free cannot publish. No screen
 * offers a price or sends anyone to a Billing page with nothing to buy, and each says what is true: the work is saved,
 * only its owner sees it, payments aren't open yet. The test server's settings are set (playwright.config.ts), so these
 * close payments for one browser with /dev/payments, a development-only cookie (e2e/payments-closed.ts). Also here, as
 * it was found on the same walk through: the editor never shows the front of an email as the person's name.
 */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/** The chooser's line while nobody can pay, which Billing and the list of exhbts say too. */
const FREE_LINE = `On ${PLAN_NAMES.free}, a project stays private: only you can see it.`;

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

  test("Checkout refuses a price that is off, one-off, or on the wrong interval", () => {
    const yearly = { active: true, type: "recurring", recurring: { interval: "year" } };
    const monthly = { active: true, type: "recurring", recurring: { interval: "month" } };
    expect(checkoutPriceProblem("premium", yearly)).toBeNull();
    expect(checkoutPriceProblem("max", yearly)).toBeNull();
    expect(checkoutPriceProblem("premium", { ...yearly, active: false })).toMatch(/switched off/);
    expect(checkoutPriceProblem("premium", { active: true, type: "one_time", recurring: null })).toMatch(/one-off/);
    expect(checkoutPriceProblem("max", monthly)).toMatch(/renews every month\. This plan renews every year/);
    expect(checkoutPriceProblem("premium", monthly)).toMatch(/every month/);
    expect(publicStripeReason("  No such price.\n")).toBe("No such price.");
    expect(publicStripeReason("key sk_test_abc123 whsec_secret")).toBe("key");
    expect(publicStripeReason("")).toBeUndefined();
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

  test("on Free, pressing Review counts as trying: the bar then lists every thing to fix, with the sheet's count, and neither talks about publishing", async ({ page }) => {
    await reviewCountsAsTrying(page);
  });

  test("at the portfolio switch, the finish's Free version has no upgrade, says payments aren't open, and goes back to the portfolio", async ({ page }) => {
    expect((await page.request.get("/dev/portfolio-kind?kind=page", { maxRedirects: 0 })).status()).toBe(307);
    await closePayments(page);
    const { id } = await openDoc(page, freshName("freepage"), openBankingDoc as ExhbtDoc, { plan: "free" });
    // Here the step is the finish's Free version, which reviews nothing, so the button keeps its name (review-name.ts).
    await expect(page.getByRole("button", { name: "Review", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Review and publish" }).click();
    const finish = page.locator('dialog[data-sheet="publish"] [data-finish="free"]');
    await expect(finish.getByRole("heading", { level: 2, name: "Saved to your exhbt" })).toBeVisible();
    await expect(finish.getByText("Only you can see it.", { exact: true })).toBeVisible();
    await expect(finish.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
    await expect(priceLinks(page)).toHaveCount(0);
    await expect(finish.getByRole("link")).toHaveCount(1);
    await expect(finish.getByRole("link", { name: "Back to your exhbt" })).toHaveAttribute("href", `/portfolio?at=${id}`);
  });

  test("at the portfolio switch, the finish's Free version says Saving until the server has a change typed just before it opened, then Saved to your portfolio", async ({ page }) => {
    await freeFinishWaitsForTheSave(page);
  });

  test("at the portfolio switch, after a failed save the finish's Free version says Not saved with Retry, never Saved, until Retry saves it", async ({ page }) => {
    await freeFinishAfterAFailedSave(page);
  });

  test("at the portfolio switch, Claim your address on Free gives its reason and that payments aren't open, with no price", async ({ page }) => {
    await asItWas(page);
    await setKind(page, "page");
    await closePayments(page);
    await page.goto(`/auth/dev?email=${encodeURIComponent(`${freshName("claimclosed")}@example.com`)}&next=/portfolio`);
    await waitPortfolioEditor(page);
    // An address can't be had, so the bar's green button is the next building step and the address is in its menu.
    const bar = page.getByRole("toolbar", { name: "Your exhbt" });
    await expect(bar.getByRole("button", { name: "Claim your address" })).toHaveCount(0);
    await bar.getByRole("button", { name: "More", exact: true }).click();
    await page.getByRole("menuitem", { name: "Claim your address", exact: true }).click();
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

  test("an account with no name ticks the confirmation: You confirmed every number while editing, Every number confirmed in See as a visitor, never a new name for them", async ({ page }) => {
    await page.goto(`/auth/dev?email=${encodeURIComponent(freshEmail("confirmnoname"))}&next=/exhbts`);
    await expect(page.getByRole("heading", { level: 1, name: "Your projects" })).toBeVisible();
    // A paid plan, so the publish step has the tick; still no name and no address.
    await page.goto("/dev/plan?plan=premium&next=/exhbts");
    await expect(page.getByRole("heading", { level: 1, name: "Your projects" })).toBeVisible();
    await startBlank(page);
    await page.waitForURL(ADD.editUrl);
    await waitReady(page);
    const editing = page.locator(`${READY} article[data-exhbt-page]`).first();
    await expect(editing.locator("[data-name-hint]")).toHaveText("Your name");
    const confirmedLine = editing.locator("[data-checks] li").first();
    await expect(confirmedLine).toHaveText("Not confirmed yet");
    await page.getByRole("button", { name: "Review and publish" }).click();
    await page.locator('dialog[data-sheet="publish"]').getByLabel("This is my work, and the numbers are true").check();
    await page.keyboard.press("Escape");
    // A page that holds no number yet is confirmed as the work it is, and never as "every number".
    await expect(confirmedLine).toHaveText("Confirmed by you");
    const visitor = page.locator(`${READY} section[aria-label="Preview"] article`);
    await seeAsVisitor(page, true);
    await expect(visitor.locator("[data-checks] li").first()).toHaveText("Confirmed");
    await seeAsVisitor(page, false);

    await field(page, "title").click();
    await page.keyboard.type("Queues fell by 18%");
    await expect(confirmedLine).toHaveText("You confirmed every number");

    await seeAsVisitor(page, true);
    await expect(visitor.locator("[data-checks] li").first()).toHaveText("Every number confirmed");
    await expect(visitor.locator(".xp-name")).toHaveCount(0);
    await expect(visitor).not.toContainText(/Confirmed by|\S+ confirmed every number/);
    await seeAsVisitor(page, false);
    await expect(page.locator(READY)).not.toContainText("the author");
  });

  test("an exhbt made from a roadmap idea, by an account with no name: Your name, never the email; then the full plan's line under the ideas offers no plan", async ({ page }) => {
    const email = freshEmail("ideanoname");
    let roadmap = "";
    await nameCardWithNoName(page, email, async () => {
      // Signed in, so the roadmap is theirs and its ideas open with no form (no name is asked for on the way).
      await buildRoadmap(page);
      await page.waitForURL(/\/roadmap\/[0-9a-f-]{36}/);
      roadmap = new URL(page.url()).pathname;
      await expect(page.getByRole("heading", { level: 1, name: /Your roadmap to/ })).toBeVisible({ timeout: 120_000 });
      await waitForResult(page);
      await page.goto(`${new URL(page.url()).pathname}?view=projects`);
      const add = page.getByRole("button", { name: /^Add as a project/ }).first();
      await expect(add).toBeVisible({ timeout: 120_000 });
      // On Free the star to save an idea is locked: its upgrade note gives the reason and offers no price (components/roadmap/SaveIdea.tsx).
      await page.getByRole("button", { name: /^Save idea: .*\(locked\)$/ }).first().click();
      const note = page.getByTestId("upgrade-prompt");
      await expect(note).toContainText(PLAN_NAMES.premium);
      await expect(note.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
      await expect(priceLinks(page)).toHaveCount(0);
      await add.click();
    });

    // Beyond the review's list, the same sentence where most Free people meet it: back on the ideas with the plan now
    // full, each idea's line says how to make room, as the list and the chooser do, with no plans to see and no move up.
    const n = ENTITLEMENTS.free.exhbts;
    await page.goto(`${roadmap}?view=projects`);
    await expect(page.getByRole("heading", { level: 1, name: /^(Ideas to close your gaps|Your plan)$/ })).toBeVisible();
    const main = page.locator("#main");
    const line = main.getByText(`Your plan holds ${n} ${n === 1 ? "project" : "projects"}. Delete ${n === 1 ? "it" : "one"} to start another.`, { exact: true });
    await expect(line.first()).toBeVisible();
    await expect(main.getByRole("button", { name: /^Add as a project/ })).toHaveCount(0);
    // One line under each idea: each has its own (locked) star on Free.
    const ideas = await main.getByRole("button", { name: /^Save idea: .*\(locked\)$/ }).count();
    expect(ideas).toBeGreaterThan(0);
    await expect(line).toHaveCount(ideas);
    await expect(main.getByRole("link", { name: "See plans" })).toHaveCount(0);
    await expect(main.getByText(/move to/i)).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);
  });
});

test.describe("the portfolio editor, at the portfolio switch", () => {
  /** A Free person with as many exhbts as Free holds, in the editor, while payments aren't open. */
  async function freeAtItsLimit(page: Page, tag: string, query = "") {
    await setKind(page, "page");
    await closePayments(page);
    const f = fresh(fullFixture("x", null, "free"), tag);
    f.exhbts = f.exhbts.slice(0, ENTITLEMENTS.free.exhbts);
    f.featured = null;
    await openEditor(page, f, { query });
  }
  /** Every link to Billing on the page: while nobody can pay, none (no screen sends anyone there with nothing to buy). */
  const billingLinks = (page: Page) => page.locator('a[href^="/account/billing"]');

  test("Free at its limit: the Add tile says the exhbts are private and how many the plan holds, offers no plan and says nothing of deleting; after a refused start, how to make room", async ({ page }) => {
    await freeAtItsLimit(page, "closedadd");
    const n = ENTITLEMENTS.free.exhbts;
    const add = page.locator(`${PORTFOLIO_READY} [data-owner="add"]`);
    await expect(add).toContainText(FREE_LINE);
    await expect(add.locator("[data-pe-room]")).toHaveText(`${n} of ${n} on ${PLAN_NAMES.free}`);
    await expect(add.getByRole("link", { name: "See plans" })).toHaveCount(0);
    await expect(add.getByText(/move to|delete/i)).toHaveCount(0);
    await expect(billingLinks(page)).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);

    // A start refused (createFromScratch, and the team's Make my own, send people to ?full=1): how to make room, in the
    // alert tone, with no plan offered.
    await page.goto("/portfolio?full=1");
    await waitPortfolioEditor(page);
    const alert = page.locator(`${PORTFOLIO_READY} [data-owner="add"]`).getByRole("alert");
    await expect(alert).toContainText(`Your plan holds ${n} ${n === 1 ? "project" : "projects"}. Delete ${n === 1 ? "it" : "one"} to start another.`);
    await expect(alert.getByText(/move to/i)).toHaveCount(0);
    await expect(billingLinks(page)).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);
  });

  test("a paid plan at its limit: the Add tile says how many the plan holds and how to make room, with no move up", async ({ page }) => {
    await setKind(page, "page");
    await closePayments(page);
    const n = ENTITLEMENTS.premium.exhbts;
    const f = fresh(fullFixture("x", null, "premium"), "closedaddpaid");
    f.exhbts = f.exhbts.slice(0, n);
    f.featured = null;
    await openEditor(page, f);
    const add = page.locator(`${PORTFOLIO_READY} [data-owner="add"]`);
    // A paid plan's exhbts can go live, so no Free line: the full plan's own words, as the list of exhbts says them.
    await expect(add).toContainText(`Your plan holds ${n} projects. Delete one to start another.`);
    await expect(add).not.toContainText(FREE_LINE);
    await expect(add.locator("[data-pe-room]")).toHaveText(`${n} of ${n} on ${PLAN_NAMES.premium}`);
    await expect(add.getByText(/move to/i)).toHaveCount(0);
    await expect(add.getByRole("link", { name: "See plans" })).toHaveCount(0);
    await expect(add.locator('a[href^="/account/billing"]')).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);
  });

  test("See as a visitor on Free: the line says visitors get not found and payments aren't open, with the plans to compare and nothing to buy", async ({ page }) => {
    await freeAtItsLimit(page, "closedvisitor");
    await hadTheirTrial(page);
    await page.reload();
    await waitPortfolioEditor(page);
    await call(page, "seeAsVisitor", true);
    const line = page.locator("[data-canvas=visitor] [data-not-online]");
    await expect(line).toHaveAttribute("data-not-online", "plan");
    await expect(line).toContainText(`Only you can see this page on ${PLAN_NAMES.free}`);
    await expect(line).toContainText(PAYMENTS_NOT_OPEN);
    await expect(line).toContainText(`Visitors get “not found” until you’re on ${PLAN_NAMES.premium} with a project published.`);
    await expect(line).not.toContainText(/for now|once it is online/);
    await expect(line.getByRole("link", { name: "See plans" })).toHaveCount(0);
    await expect(line.getByRole("link", { name: "Compare plans" })).toHaveAttribute("href", "/pricing");
    await expect(billingLinks(page)).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);
  });

  test("a locked look previewed on Free: the line says payments aren't open, with the plans to compare and nothing to buy", async ({ page }) => {
    await freeAtItsLimit(page, "closedlook");
    await page.getByRole("toolbar", { name: "Your exhbt" }).getByRole("button", { name: "Look" }).click();
    const locked = page.locator('[data-look-menu] [data-locked="true"]').first();
    await expect(locked).toBeVisible();
    await locked.getByRole("radio").check();
    const line = page.locator("[data-look-preview]");
    await expect(line).toContainText(/Preview of .+, comes with/);
    await expect(line).toContainText(PAYMENTS_NOT_OPEN);
    await expect(line.getByRole("link", { name: "See plans" })).toHaveCount(0);
    await expect(line.getByRole("link", { name: "Compare plans" })).toHaveAttribute("href", "/pricing");
    await expect(billingLinks(page)).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);
  });

  test("Add a section on Free: the locked sections' footer says payments aren't open, with the plans to compare", async ({ page }) => {
    await freeAtItsLimit(page, "closedsection");
    await page.locator(`${PORTFOLIO_READY} [data-path="arrangement.sections"]`).getByRole("button", { name: "Add a section" }).click();
    const foot = page.locator(".pe-menu-foot");
    await expect(foot).toContainText(PAYMENTS_NOT_OPEN);
    await expect(foot.getByRole("link", { name: "See plans" })).toHaveCount(0);
    await expect(foot.getByRole("link", { name: "Compare plans" })).toHaveAttribute("href", "/pricing");
  });

  // True on Free whether or not a plan can be bought, so the words are the same.
  for (const closed of [true, false]) {
    test(`a new account's first-run strip says only they can see their page, and nothing about employers or a link to send, in the loading view too, with payments ${closed ? "closed" : "open"}`, async ({ page }) => {
      await setKind(page, "page");
      if (closed) await closePayments(page);
      await page.goto(`/auth/dev?email=${encodeURIComponent(freshEmail(closed ? "closedstrip" : "openstrip"))}&next=/portfolio`);
      await waitPortfolioEditor(page);
      const strip = page.locator(`${PORTFOLIO_READY} [data-first-run]`);
      await expect(strip).toContainText(`On ${PLAN_NAMES.free} only you can see it.`);
      await expect(strip).not.toContainText("employers will see");
      await expect(strip.getByRole("button", { name: "See it as an employer would" })).toHaveCount(0);
      await strip.getByRole("button", { name: "Skip to your first project" }).click();
      await expect(strip).toContainText("It stays a draft that only you can see.");
      await expect(strip).not.toContainText("link to send");
      // The loading view, drawn on the server, has the same words, so nothing changes as the editor arrives.
      const html = await (await page.request.get("/portfolio")).text();
      expect(html).toContain("only you can see it");
      expect(html).not.toContain("employers will see");
    });
  }
});

test.describe("adding an exhbt and the list", () => {
  test("the chooser and the upload form say an exhbt stays private, and nothing about paying", async ({ page }) => {
    await signInAs(page, freshName("closedline"), "free");
    await closePayments(page);
    const line = FREE_LINE;
    await page.goto(ADD_EXHBT);
    await expect(page.getByRole("heading", ADD.chooserHeading)).toBeVisible();
    await expect(page.locator("[data-free-private]")).toHaveText(line);
    await expect(priceLinks(page)).toHaveCount(0);
    await page.goto(DRAFT_WITH_AI);
    await expect(page.getByRole("heading", { level: 1, name: "Draft it from your files" })).toBeVisible();
    await expect(page.locator("[data-free-private]")).toHaveText(line);
    await expect(priceLinks(page)).toHaveCount(0);
  });

  test("the empty list: the person's own line and Add an exhbt, and no plan box at all", async ({ page }) => {
    await signInAs(page, freshName("closedempty"), "free");
    await closePayments(page);
    await page.goto("/exhbts");
    const main = page.locator("#main");
    await expect(main.getByText("Nothing here yet. Your first project will show here.")).toBeVisible();
    await expect(page.getByRole("link", { name: ADD.listLink })).toBeVisible();
    // The chooser says the Free line before anyone starts, so nothing here asks about sharing or names a paid plan.
    await expect(page.locator('section[aria-labelledby="preview-only"]')).toHaveCount(0);
    await expect(main.getByText(`Preview only on ${PLAN_NAMES.free}`)).toHaveCount(0);
    await expect(main.getByText(`${PLAN_NAMES.premium} puts them online at your address.`)).toHaveCount(0);
    await expect(main.getByText(new RegExp(`\\b${PLAN_NAMES.premium}\\b`))).toHaveCount(0);
    await expect(page.getByTestId("upgrade-prompt")).toHaveCount(0);
    await expect(page.locator("[data-plan-notes]")).toHaveCount(0);
    await expect(main.getByText(PAYMENTS_NOT_OPEN)).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);
    await axe(page);

    // With payments open, as before: the plan box first, with its upgrade.
    expect((await page.request.get("/dev/payments?state=open", { maxRedirects: 0 })).status()).toBe(307);
    await page.goto("/exhbts");
    const note = page.locator('section[aria-labelledby="preview-only"]');
    await expect(note.getByRole("heading", { level: 2, name: `Preview only on ${PLAN_NAMES.free}` })).toBeVisible();
    await expect(note.getByTestId("upgrade-prompt")).toContainText(`${PLAN_NAMES.premium} puts them online at your address.`);
    await above(note, main.getByText("Nothing here yet. Your first project will show here."));
  });

  test("the full list on Free: the exhbt first, then the Free line alone; no move to Premium, and nothing telling them to delete it", async ({ page }) => {
    const username = freshName("closedfull");
    const n = ENTITLEMENTS.free.exhbts;
    expect((await page.request.get(`/dev/portfolio?username=${username}&plan=free&count=${n}`, { maxRedirects: 0 })).status()).toBe(307);
    await closePayments(page);
    await page.goto(`/auth/dev?email=${username}@example.com&next=/exhbts`);
    const main = page.locator("#main");
    const item = page.getByRole("list", { name: "Your projects, in the order on your exhbt" }).getByRole("listitem");
    await expect(item).toHaveCount(n);
    // One line under the exhbt: the chooser's. How many Free holds is said once, above the list; how to make room is
    // said where another is started (the chooser's full screen, checked below).
    const notes = page.locator("[data-plan-notes]");
    await expect(notes.locator("p")).toHaveText([FREE_LINE]);
    await expect(page.locator("[data-plan-full]")).toHaveCount(0);
    await expect(main.getByText(/Delete (it|one) to start another/)).toHaveCount(0);
    await expect(main.getByText(`${n} of ${n} used on ${PLAN_NAMES.free}`, { exact: true })).toBeVisible();
    await above(item.last(), notes);
    // One line for the plan box, and no offer of a plan that nobody can buy.
    await expect(page.locator('section[aria-labelledby="preview-only"]')).toHaveCount(0);
    await expect(main.getByText(/move to/i)).toHaveCount(0);
    await expect(main.getByText(new RegExp(`\\b${PLAN_NAMES.premium}\\b`))).toHaveCount(0);
    await expect(page.getByTestId("upgrade-prompt")).toHaveCount(0);
    await expect(main.getByText(PAYMENTS_NOT_OPEN)).toHaveCount(0);
    await expect(page.getByRole("link", { name: ADD.listLink })).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);
    await axe(page);

    // With payments open, as before: the plan box first, then the full plan's upgrade.
    expect((await page.request.get("/dev/payments?state=open", { maxRedirects: 0 })).status()).toBe(307);
    await page.goto("/exhbts");
    await expect(page.locator('section[aria-labelledby="preview-only"]')).toBeVisible();
    await expect(page.getByTestId("upgrade-prompt")).toContainText(`move to ${PLAN_NAMES.premium}`);
    await expect(page.locator("[data-plan-notes]")).toHaveCount(0);
    await above(page.locator('section[aria-labelledby="preview-only"]'), item);
  });

  test("a full paid plan, and Free over its count: how many the plan holds and how many to delete, with no move up", async ({ page }) => {
    const paid = freshName("closedfullpaid");
    const holds = ENTITLEMENTS.premium.exhbts;
    expect((await page.request.get(`/dev/portfolio?username=${paid}&plan=premium&count=${holds}`, { maxRedirects: 0 })).status()).toBe(307);
    await closePayments(page);
    await page.goto(`/auth/dev?email=${paid}@example.com&next=/exhbts`);
    await expect(page.getByRole("list", { name: "Your projects, in the order on your exhbt" }).getByRole("listitem")).toHaveCount(holds);
    // A paid plan's exhbts can go live, so there is no Free line; only the full plan's.
    await expect(page.locator("[data-plan-notes] p")).toHaveText([`Your plan holds ${holds} projects. Delete one to start another.`]);
    await expect(page.locator("#main").getByText(new RegExp(`\\b${PLAN_NAMES.max}\\b`))).toHaveCount(0);
    await expect(page.getByTestId("upgrade-prompt")).toHaveCount(0);

    // Free with more than it holds (a move to a smaller plan keeps them all): deleting one would not make room.
    const over = freshName("closedover");
    const have = ENTITLEMENTS.free.exhbts + 2;
    expect((await page.request.get(`/dev/portfolio?username=${over}&plan=free&count=${have}`, { maxRedirects: 0 })).status()).toBe(307);
    await page.goto(`/auth/dev?email=${over}@example.com&next=/exhbts`);
    const n = ENTITLEMENTS.free.exhbts;
    await expect(page.locator("[data-plan-notes] p")).toHaveText([
      FREE_LINE,
      `Your plan holds ${n} ${n === 1 ? "project" : "projects"}. Delete ${have - n + 1} to start another.`,
    ]);
    await expect(page.locator("#main").getByText(new RegExp(`\\b${PLAN_NAMES.premium}\\b`))).toHaveCount(0);
  });
});

test.describe("starting another on a full plan", () => {
  /** The rule's reason for a full Free plan while nobody can pay (lib/payments.ts fullWhileClosed): no move up. */
  const n = ENTITLEMENTS.free.exhbts;
  const MAKE_ROOM = `Your plan holds ${n} ${n === 1 ? "project" : "projects"}. Delete ${n === 1 ? "it" : "one"} to start another.`;

  test("the chooser, the layouts and the upload form say how to make room, with no plan offered and nothing withdrawn", async ({ page }) => {
    const username = freshName("closednoroom");
    expect((await page.request.get(`/dev/portfolio?username=${username}&plan=free&count=${n}`, { maxRedirects: 0 })).status()).toBe(307);
    await closePayments(page);
    await page.goto(`/auth/dev?email=${username}@example.com&next=/exhbts`);
    const main = page.locator("#main");
    for (const address of [ADD_EXHBT, BUILD_IT_YOURSELF]) {
      await page.goto(address);
      await expect(page.getByRole("heading", ADD.chooserHeading)).toBeVisible();
      const prompt = page.getByTestId("upgrade-prompt");
      await expect(prompt).toHaveText(MAKE_ROOM);
      await expect(prompt.getByRole("link")).toHaveCount(0);
      await expect(main.getByText(/move to/i)).toHaveCount(0);
      await expect(main.getByText(PAYMENTS_NOT_OPEN)).toHaveCount(0);
      await expect(priceLinks(page)).toHaveCount(0);
      // Nothing to start here, and the way back is to the list, where an exhbt is deleted.
      await expect(page.locator("[data-way], [data-layout]")).toHaveCount(0);
      await expect(main.getByRole("link", { name: "Your projects", exact: true })).toHaveAttribute("href", "/exhbts");
    }
    await axe(page);
    // The upload form's refusal, the same words (lib/drafting.ts).
    await page.goto(DRAFT_WITH_AI);
    await expect(page.getByRole("alert").filter({ hasText: MAKE_ROOM })).toBeVisible();
    await expect(main.getByText(/move to/i)).toHaveCount(0);
    await expect(main.getByText(PAYMENTS_NOT_OPEN)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Draft my write-up" })).toHaveCount(0);

    // With payments open, as before: the rule's own reason, with its move up.
    expect((await page.request.get("/dev/payments?state=open", { maxRedirects: 0 })).status()).toBe(307);
    await page.goto(ADD_EXHBT);
    await expect(page.getByTestId("upgrade-prompt")).toContainText(`Delete one, or move to ${PLAN_NAMES.premium}`);
  });

  test("a team project's Make my own refused on a full Free plan: the alert says how to make room, with no plan offered", async ({ page }) => {
    const own = freshName("closedteamown");
    const mate = `${freshName("closedteammate")}@example.com`;
    expect((await page.request.get(`/dev/portfolio?username=${own}&plan=premium&count=1`, { maxRedirects: 0 })).status()).toBe(307);
    expect((await page.request.get(`/dev/portfolio?username=${mate.split("@")[0]}&plan=free&count=${n}`, { maxRedirects: 0 })).status()).toBe(307);

    // The owner invites the teammate to their exhbt.
    await page.goto(`/auth/dev?email=${own}@example.com&next=/exhbts`);
    const id = (await page.getByRole("link", { name: /^Edit / }).first().getAttribute("href"))!.match(/\/exhbts\/([0-9a-f-]{36})/)![1];
    await page.goto(`/exhbts/${id}/team`);
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await page.getByLabel("Their email address").fill(mate);
    await page.getByRole("button", { name: "Send invite" }).click();
    await expect(page.locator("#invite-result")).toHaveText(`Invite sent to ${mate}.`);
    await page.goto("/dev/emails");
    await page.getByRole("link", { name: new RegExp(`to ${mate.replace(/[+.]/g, "\\$&")}`) }).first().click();
    const accept = new URL((await page.frameLocator("iframe").getByRole("link", { name: "Accept the invite" }).getAttribute("href"))!);

    // The teammate, on Free with its exhbt, joins: a full plan has no Make my own, and the card says why.
    await page.goto(`/auth/dev?email=${encodeURIComponent(mate)}&next=${encodeURIComponent(accept.pathname + accept.search)}`);
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await page.getByLabel("Your name, as it shows on the project").fill("Dev Patel");
    await page.getByRole("button", { name: "Join the team" }).click();
    await page.waitForURL(/\/exhbts\?joined=1/);
    const team = page.locator("#team-projects");
    await expect(team.getByText("Your plan is full, so you can't make your own version of this yet.")).toBeVisible();

    // Make my own refused (?full=1, app/(app)/team/actions.ts) while payments are closed: how to make room, no plan, and
    // nothing on the page offers a move and withdraws it.
    await closePayments(page);
    await page.goto("/exhbts?full=1");
    const alert = team.getByRole("alert");
    await expect(alert).toHaveText(MAKE_ROOM);
    await expect(alert.getByRole("link")).toHaveCount(0);
    await expect(page.locator("#main").getByText(/move to/i)).toHaveCount(0);
    await expect(page.locator("#main").getByText(PAYMENTS_NOT_OPEN)).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);

    // With payments open, as before.
    expect((await page.request.get("/dev/payments?state=open", { maxRedirects: 0 })).status()).toBe(307);
    await page.goto("/exhbts?full=1");
    await expect(team.getByRole("alert")).toContainText(`move to ${PLAN_NAMES.premium}`);
  });

  test("the saved ideas on a full plan say how to make room, with no plans to see", async ({ page }) => {
    // Saving ideas comes with a paid plan: this one holds its count of exhbts already.
    const username = freshName("closedsaved");
    const holds = ENTITLEMENTS.premium.exhbts;
    expect((await page.request.get(`/dev/portfolio?username=${username}&plan=premium&count=${holds}`, { maxRedirects: 0 })).status()).toBe(307);
    await page.goto(`/auth/dev?email=${username}@example.com&next=/account`);
    await expect(page.getByRole("heading", { level: 1, name: "Account", exact: true })).toBeVisible();
    await buildRoadmap(page);
    await waitForResult(page);
    await page.goto(`${new URL(page.url()).pathname}?view=projects`);
    const save = page.getByRole("button", { name: /^Save idea:/ }).first();
    await expect(save).toBeVisible({ timeout: 120_000 });
    await save.click();
    await expect(page.getByRole("button", { name: /^Saved:/ })).toHaveCount(1);

    await closePayments(page);
    await page.goto("/roadmap/saved");
    const main = page.locator("#main");
    const room = `Your plan holds ${holds} ${holds === 1 ? "project" : "projects"}. Delete ${holds === 1 ? "it" : "one"} to start another.`;
    await expect(main.getByText(room, { exact: true })).toHaveCount(1);
    await expect(main.getByRole("button", { name: /^Add as a project/ })).toHaveCount(0);
    await expect(main.getByRole("link", { name: "See plans" })).toHaveCount(0);
    await expect(main.getByText(/move to/i)).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);

    // With payments open, as before: the rule's own reason, with its move up, and See plans.
    expect((await page.request.get("/dev/payments?state=open", { maxRedirects: 0 })).status()).toBe(307);
    await page.goto("/roadmap/saved");
    await expect(main.getByText(new RegExp(`move to ${PLAN_NAMES.max}`))).toHaveCount(1);
    await expect(main.getByRole("link", { name: "See plans" })).toHaveAttribute("href", "/account/billing");
  });
});

test.describe("Billing and pricing", () => {
  test("Billing on Free: Payments aren't open yet first, then that an exhbt stays private, the pricing page and the way back; nothing sells", async ({ page }) => {
    await signInAs(page, freshName("closedbill"), "free");
    await hadTheirTrial(page);
    await closePayments(page);
    await page.goto("/account/billing");
    await expect(page.getByRole("heading", { level: 1, name: "Billing" })).toBeVisible();
    const top = page.locator("[data-free-closed]");
    // The first thing under the heading, before the plan.
    expect(await page.evaluate(() => document.querySelector(".page-body")?.firstElementChild?.hasAttribute("data-free-closed"))).toBe(true);
    await expect(top.locator("p")).toHaveText([PAYMENTS_NOT_OPEN, `${FREE_LINE} See what each plan includes on the pricing page.`]);
    await above(top, page.getByRole("heading", { level: 2, name: `Your plan: ${PLAN_NAMES.free}` }));
    await expect(top.getByRole("link", { name: "pricing page" })).toHaveAttribute("href", "/pricing");
    const back = top.getByRole("link", { name: "Back to your projects" });
    await expect(back).toHaveAttribute("href", "/exhbts");
    // No page at an address nobody can have yet, no Upgrade, nothing to choose; the closed line once.
    await expect(page.getByRole("heading", { name: "Put your exhbt online" })).toHaveCount(0);
    await expect(page.getByTestId("portfolio-preview")).toHaveCount(0);
    await expect(page.getByText(/publish your page (there|at an address)/)).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Upgrade" })).toHaveCount(0);
    await expect(page.getByText("Choose a plan below")).toHaveCount(0);
    await expect(page.getByText(/^Payments aren['’]t open yet\.$/)).toHaveCount(1);
    await expect(page.getByRole("button", { name: /^Choose / })).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);
    await expect(page.getByTestId("current-plan")).toHaveText(PLAN_NAMES.free);
    await axe(page);

    // On a phone's first screen (shot 078 had a mock page there): all of it, the way back included.
    await page.setViewportSize({ width: 390, height: 664 });
    const box = (await back.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(664);
    await page.setViewportSize({ width: 1440, height: 900 });

    await back.click();
    await expect(page.getByRole("heading", { level: 1, name: "Your projects" })).toBeVisible();

    // With payments open, Billing on Free is as it was: the page at the address this person has, Choose a plan below, Upgrade.
    expect((await page.request.get("/dev/payments?state=open", { maxRedirects: 0 })).status()).toBe(307);
    await page.goto("/account/billing");
    await expect(page.getByRole("heading", { level: 2, name: "Put your exhbt online" })).toBeVisible();
    await expect(page.getByText("Your address is reserved for you. Choose a plan below to publish your page there.")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Upgrade" })).toBeVisible();
    await expect(page.getByRole("link", { name: `Choose ${PLAN_NAMES.premium}` })).toBeVisible();
    await expect(page.locator("[data-free-closed]")).toHaveCount(0);
    await expect(page.getByText(/^Payments aren['’]t open yet/)).toHaveCount(0);
  });

  test("Billing on Free at the portfolio switch: the way back is to the portfolio", async ({ page }) => {
    await setKind(page, "page");
    await closePayments(page);
    await page.goto(`/auth/dev?email=${encodeURIComponent(`${freshName("closedbillpf")}@example.com`)}&next=/account/billing`);
    const top = page.locator("[data-free-closed]");
    await expect(top.locator("p").first()).toHaveText(PAYMENTS_NOT_OPEN);
    await expect(top.getByRole("link", { name: "Back to your exhbt" })).toHaveAttribute("href", "/portfolio");
    await expect(page.getByRole("link", { name: "Back to your projects" })).toHaveCount(0);
  });

  test("pricing: the plans and prices stay, each paid plan says payments aren't open, nothing goes to Billing, and Free offers to start", async ({ page }) => {
    await asItWas(page);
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

  test("checkout asks too: Go to payment pressed once payments have closed goes back to Billing, never to Stripe", async ({ page }) => {
    await signInAs(page, freshName("closedcheckout"), "free");
    await page.goto("/account/billing");
    await page.getByRole("link", { name: `Choose ${PLAN_NAMES.premium}` }).click();
    // Drawn while payments were open: the order, with its way to pay.
    const pay = page.getByRole("button", { name: "Go to payment" });
    await expect(pay).toBeVisible();
    // Closed without a reload, as if the settings changed under an open page or the action were called directly.
    await closePayments(page);
    await pay.click();
    await page.waitForURL(/\/account\/billing\?status=unavailable$/);
    // Said once: the page says it first, so the refusal's own notice adds no second line (either apostrophe).
    const closedLine = page.getByText(/^Payments aren['’]t open yet\.$/);
    await expect(closedLine).toHaveCount(1);
    await expect(closedLine).toBeVisible();
    await expect(page.locator("[data-free-closed]")).toContainText(PAYMENTS_NOT_OPEN);
    await expect(page.getByRole("link", { name: /^Choose / })).toHaveCount(0);

    // On a paid plan with no Stripe subscription, Change plan says it, and the refusal again adds nothing.
    await page.getByRole("group", { name: "Development: set plan" }).getByRole("button", { name: PLAN_NAMES.premium, exact: true }).click();
    await expect(page.getByTestId("current-plan")).toHaveText(PLAN_NAMES.premium);
    await page.goto("/account/billing?status=unavailable");
    await expect(page.locator('section[aria-labelledby="change"]').locator("p").first()).toHaveText(`${PAYMENTS_NOT_OPEN} See what each plan includes on the pricing page.`);
    await expect(page.getByText(/^Payments aren['’]t open yet/)).toHaveCount(1);
    await expect(page.locator("[data-free-closed]")).toHaveCount(0);
  });

  test("pricing while payments are closed is the same logged in: Start free, never Back to your exhbts", async ({ page }) => {
    await asItWas(page);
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
    await expect(page.getByRole("link", { name: "Back to your projects" })).toHaveCount(0);
    await expect(page.locator('section[aria-labelledby="tier-free"]').getByRole("link", { name: "Start free" })).toHaveAttribute("href", "/login/new");
    await expect(priceLinks(page)).toHaveCount(0);

    // Pressed, logged in: Create an account shows no form to someone logged in, so they go straight on to where a new
    // account lands, never to a password field (app/(app)/login/new/page.tsx, merged with this round's other branch).
    await page.locator('section[aria-labelledby="tier-free"]').getByRole("link", { name: "Start free" }).click();
    await page.waitForURL((url) => url.pathname === landingAfterSignIn("sign-up", DEFAULT_PORTFOLIO, true));
    await expect(page.getByRole("heading", { level: 1, name: "Create an account" })).toHaveCount(0);
    await expect(page.getByLabel(/password/i)).toHaveCount(0);
  });

  test("the home page's plans: while payments are closed no Choose and nothing to Billing, each paid plan says so; open, they sell as before", async ({ page }) => {
    await asItWas(page);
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
    await asItWas(page);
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
