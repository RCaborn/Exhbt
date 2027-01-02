import { expect, test, type Browser, type Page } from "@playwright/test";
import Stripe from "stripe";
import { PLAN_NAMES, priceEach, TRIAL_PLAN } from "../lib/entitlements";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { openBankingDoc } from "../lib/exhbt/sample";
import { LEGAL_UPDATED } from "../lib/legal";
import { PAYMENTS_NOT_OPEN } from "../lib/payments";
import { lastTrialDay, trialEnd } from "../lib/trial";
import { BUY_ON_TRIAL, NO_CARD, offerEnds, onTrial, PRICING_ANSWER, PRICING_TITLE, PRIVACY, START_IT, TERMS, trialEnds, trialStarted, TRY_IT } from "../lib/trial-words";
import AxeBuilder from "./axe";
import { closePayments } from "./payments-closed";
import { docNow, freshName, openNew, readStored, typeIn, waitSaved } from "./page-editor";
import * as pe from "./portfolio-editor";

/*
 * The free trial on the pages (decision 0069): where it is offered, what starting it does to the page it was started from, the public
 * page it puts online and what becomes of that when it ends, and Billing before, during and after. The rules, the dates and the two
 * stores are e2e/trial.spec.ts. The test server has the trial on, as the live site has.
 */
const last = () => lastTrialDay(trialEnd(Date.now()));
const trialTo = async (page: Page, state: "running" | "ended" | "none") => {
  const res = await page.request.get(`/dev/trial?state=${state}`, { maxRedirects: 0 });
  expect(res.status(), await res.text()).toBe(307);
};
const signIn = (page: Page, name: string, next: string) => page.goto(`/auth/dev?email=${name}@example.com&next=${encodeURIComponent(next)}`);
const tryIt = (page: Page) => page.getByRole("button", { name: TRY_IT, exact: true });
/** What somebody with no account gets at an address. */
async function stranger(browser: Browser, path: string): Promise<{ status: number; words: string }> {
  const context = await browser.newContext();
  const page = await context.newPage();
  const res = await page.goto(path);
  const words = await page.locator("body").innerText();
  await context.close();
  return { status: res!.status(), words };
}
const noFaults = async (page: Page, within: string) => expect((await new AxeBuilder({ page }).include(within).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations).toEqual([]);

test.describe("From the project editor to a page that is online, and the end of it", () => {
  for (const closed of [false, true])
    test(`words typed a moment before are kept, the sheet publishes, and the page opens until the trial ends, with payments ${closed ? "closed" : "open"}`, async ({ page, browser }) => {
      test.setTimeout(180_000);
      if (closed) await closePayments(page);
      await pe.setKind(page, "page");
      const name = freshName("trial");
      const id = await openNew(page, name, "free");
      await page.evaluate((d) => window.__exhbtEditor!.patchDoc(() => d), openBankingDoc as ExhbtDoc);
      await typeIn(page, "title", "Who switched bank, and why");
      await page.locator("[data-topbar] .xe-publish").click();

      const sheet = page.locator('dialog[data-sheet="publish"]');
      await expect(sheet.getByText(NO_CARD)).toBeVisible();
      // The trial is the green button, and the paid one beside it isn't.
      await expect(tryIt(page)).toHaveAttribute("data-variant", "primary");
      if (closed) await expect(sheet.getByRole("link", { name: /^Upgrade/ })).toHaveCount(0);
      else await expect(sheet.getByRole("link", { name: `Upgrade to ${PLAN_NAMES.premium} (${priceEach("premium")})` })).toHaveAttribute("data-variant", "secondary");
      await page.evaluate(() => ((window as unknown as { same: boolean }).same = true));
      await tryIt(page).click();

      // The same sheet, now one that publishes, says what happened, and has the keyboard's place.
      await expect(sheet.getByText(trialStarted(last()))).toBeVisible();
      await expect(sheet.locator("[data-trial-started]")).toBeFocused();
      await expect(tryIt(page)).toHaveCount(0);
      await expect(page.locator("[data-topbar]")).not.toContainText("Preview only");
      // Nothing was loaded anew, and every word is still there.
      expect(await page.evaluate(() => (window as unknown as { same?: boolean }).same)).toBe(true);
      expect((await docNow(page)).title).toBe("Who switched bank, and why");
      await waitSaved(page, id);
      expect((await readStored(page, id)).working.title).toBe("Who switched bank, and why");

      await sheet.getByRole("checkbox").last().check();
      await sheet.getByRole("button", { name: "Publish", exact: true }).click();
      await page.waitForURL(/\/portfolio\?at=/);
      await expect(page.locator("[data-trial-line]")).toContainText(trialEnds(last()));
      await expect(page.locator("[data-trial-line]").getByRole("link", { name: "Go to Billing" })).toHaveAttribute("href", "/account/billing");

      const open = await stranger(browser, `/p/${name}`);
      expect(open.status).toBe(200);
      expect(open.words).toContain("Who switched bank, and why");

      // Nine days on: nothing ran, and nobody did anything.
      await trialTo(page, "ended");
      const shut = await stranger(browser, `/p/${name}`);
      expect(shut.status).toBe(404);
      expect(shut.words).not.toContain("Who switched bank, and why");
      await page.goto("/portfolio");
      await pe.waitReady(page);
      await expect(page.locator("[data-trial-line]")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Who switched bank, and why" }).first()).toBeVisible();
      expect((await readStored(page, id)).published?.title).toBe("Who switched bank, and why");
      await expect(tryIt(page)).toHaveCount(0);

      // On a plan again, it is back with nothing to publish.
      await page.request.get("/dev/plan?plan=premium");
      expect((await stranger(browser, `/p/${name}`)).status).toBe(200);
    });

  test("the classic editor carries on too, with its words", async ({ page }) => {
    const name = freshName("trialclassic");
    const id = await openNew(page, name, "free");
    await page.goto(`/exhbts/${id}/edit?editor=classic`);
    await expect(page.locator('[data-editor="classic"] > [data-ready=true]')).toBeAttached();
    const title = page.getByLabel("Title", { exact: false }).first();
    await title.fill("Typed just before");
    await tryIt(page).click();
    await expect(tryIt(page)).toHaveCount(0);
    await expect(page.getByTestId("upgrade-prompt")).toHaveCount(0);
    await expect(title).toHaveValue("Typed just before");
    await expect.poll(async () => (await readStored(page, id)).working.title).toBe("Typed just before");
    await expect(page.getByRole("button", { name: "Publish", exact: true }).first()).toBeVisible();
  });

  test("with the older way of arranging a page and payments closed, the review offers it", async ({ page }) => {
    await closePayments(page);
    await openNew(page, freshName("trialsteps"), "free");
    await page.getByRole("button", { name: "Review", exact: true }).click();
    const sheet = page.locator('dialog[data-sheet="publish"]');
    await expect(sheet.getByText(PAYMENTS_NOT_OPEN)).toBeVisible();
    await tryIt(page).click();
    await expect(sheet.getByText(trialStarted(last()))).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Publish", exact: true })).toBeVisible();
  });
});

test.describe("From the page itself", () => {
  test("the one-page editor sends what was typed, then opens again on the plan with the trial's line over it", async ({ page }) => {
    await pe.setKind(page, "page");
    const name = freshName("trialpage");
    await openNew(page, name, "free");
    await page.goto("/portfolio");
    await pe.waitReady(page);
    await pe.typeIn(page, "profile.headline", "Economist in the making");
    await pe.call(page, "seeAsVisitor", true);
    const banner = page.locator('[data-not-online="plan"]');
    await expect(banner.getByText(NO_CARD)).toBeVisible();
    await noFaults(page, '[data-not-online="plan"]');
    await tryIt(page).click();
    await expect(page.locator("[data-trial-line]")).toContainText(trialEnds(last()));
    await pe.waitReady(page);
    expect((await pe.stateNow(page)).profile.headline).toBe("Economist in the making");
    await noFaults(page, "[data-trial-line]");
  });

  test("the step builder does the same", async ({ page }) => {
    await openNew(page, freshName("trialbuilder"), "free");
    await page.goto("/portfolio?step=publish");
    await expect(tryIt(page).first()).toBeEnabled();
    await expect(page.locator('[data-ready="true"]').first()).toBeAttached();
    await tryIt(page).first().click();
    await expect(page.locator("[data-trial-line]")).toContainText(trialEnds(last()));
    await expect(tryIt(page)).toHaveCount(0);
  });
});

test.describe("Billing", () => {
  const plan = (page: Page) => page.getByTestId("current-plan");
  const choose = (page: Page, p: "premium" | "max") => page.getByRole("link", { name: `Choose ${PLAN_NAMES[p]}` });

  test("offers it first, starts it, still sells during it, and offers no second", async ({ page }) => {
    await signIn(page, freshName("trialbill"), "/account/billing");
    const card = page.locator("[data-trial-card]");
    await expect(card.getByRole("heading", { level: 2, name: TRY_IT })).toBeVisible();
    await expect(card).toContainText(offerEnds(last()));
    expect((await card.boundingBox())!.y).toBeLessThan((await choose(page, "premium").boundingBox())!.y);
    await expect(choose(page, "premium")).toHaveAttribute("data-variant", "secondary");
    await noFaults(page, "#main");

    await page.getByRole("button", { name: START_IT }).click();
    await expect(plan(page)).toHaveText(PLAN_NAMES[TRIAL_PLAN]);
    await expect(page.locator("[data-on-trial]")).toHaveText(onTrial(last()));
    await expect(card).toHaveCount(0);
    await expect(page.getByText(BUY_ON_TRIAL)).toBeVisible();
    await expect(choose(page, "premium")).toHaveAttribute("data-variant", "primary");
    await expect(choose(page, "max")).toBeVisible();
    await expect(page.getByText(/Paid up to|Manage billing/)).toHaveCount(0);
    await noFaults(page, "#main");
    // Both plans can be ordered from here, with no word of moving from one they haven't paid for.
    for (const p of ["premium", "max"] as const) {
      await page.goto(`/account/billing/order?plan=${p}`);
      await expect(page.getByRole("heading", { level: 1, name: "Check your order" })).toBeVisible();
      await expect(page.locator("[data-key-facts]")).not.toContainText("left of");
    }
    // Back from Stripe before its word has come: the trial isn't taken for the plan they have paid for.
    await page.goto("/account/billing?status=success");
    await expect(page.getByText(`You're on ${PLAN_NAMES.premium}.`)).toHaveCount(0);
    await expect(page.getByText(/Your plan changes here once Stripe confirms it/)).toBeVisible();
    await page.goto("/account");
    await expect(page.getByText(`Plan: ${PLAN_NAMES.premium}, free trial until the end of ${last()}.`)).toBeVisible();

    await trialTo(page, "ended");
    await page.goto("/account/billing");
    await expect(plan(page)).toHaveText(PLAN_NAMES.free);
    await expect(card).toHaveCount(0);
    await expect(page.locator("[data-on-trial]")).toHaveCount(0);
    await expect(choose(page, "premium")).toHaveAttribute("data-variant", "primary");
  });

  test("while nobody can pay, it is still offered, and during it the page says payments aren't open", async ({ page }) => {
    await closePayments(page);
    await signIn(page, freshName("trialshut"), "/account/billing");
    await expect(page.getByText(PAYMENTS_NOT_OPEN).first()).toBeVisible();
    await page.getByRole("button", { name: START_IT }).click();
    await expect(page.locator("[data-on-trial]")).toHaveText(onTrial(last()));
    await expect(page.getByText(PAYMENTS_NOT_OPEN).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /^Choose/ })).toHaveCount(0);
  });

  test("somebody whose paid plan has ended isn't offered one, and a plan bought during one takes its place", async ({ page, request }) => {
    const buy = async (user: string, status: string, p: "premium" | "max") => {
      const now = Math.floor(Date.now() / 1000), id = `sub_${user.replace(/\W/g, "")}`;
      const payload = JSON.stringify({ id: `evt_${id}_${status}`, object: "event", type: status === "canceled" ? "customer.subscription.deleted" : "customer.subscription.updated", created: now, data: { object: { id, object: "subscription", customer: `cus_${id}`, status, metadata: { user_id: user, plan: p }, items: { object: "list", data: [{ id: "si", price: { id: `price_test_${p}` }, current_period_end: now + 30 * 86_400 }] } } } });
      const res = await request.post("/api/stripe/webhook", { data: payload, headers: { "stripe-signature": Stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_test" }), "content-type": "application/json" } });
      expect(res.status()).toBe(200);
    };
    const past = freshName("trialpast");
    await signIn(page, past, "/account/billing");
    await buy(`dev-${past}@example.com`, "canceled", "premium");
    await page.goto("/account/billing");
    await expect(plan(page)).toHaveText(PLAN_NAMES.free);
    await expect(page.locator("[data-trial-card]")).toHaveCount(0);
    await page.goto("/portfolio?step=publish");
    await expect(page.getByTestId("upgrade-prompt").first()).toBeVisible();
    await expect(tryIt(page)).toHaveCount(0);

    const buyer = freshName("trialbuyer");
    await signIn(page, buyer, "/account/billing");
    await page.getByRole("button", { name: START_IT }).click();
    await expect(page.locator("[data-on-trial]")).toBeVisible();
    await buy(`dev-${buyer}@example.com`, "active", "max");
    await page.goto("/account/billing");
    await expect(plan(page)).toHaveText(PLAN_NAMES.max);
    await expect(page.locator("[data-on-trial]")).toHaveCount(0);
    await expect(page.getByText(/^Paid up to/)).toBeVisible();
    await page.goto("/portfolio");
    await expect(page.locator("[data-trial-line]")).toHaveCount(0);
  });
});

test.describe("The public pages and the switch", () => {
  for (const look of ["new", "old"] as const)
    test(`the ${look} pricing page says it on ${PLAN_NAMES.premium} alone, and the same to every reader`, async ({ page }) => {
      const set = (trial: boolean) => page.request.get(`/dev/pages?set=${trial ? "story.tiles.trial" : "story.tiles"}`, { maxRedirects: 0 });
      if (look === "old") await page.context().addCookies([{ name: "exhbt-home", value: "off", domain: "localhost", path: "/" }]);
      await set(true);
      await page.goto("/pricing");
      const link = page.getByRole("link", { name: TRY_IT });
      await expect(link).toHaveCount(1);
      await expect(link).toHaveAttribute("href", "/account/billing");
      await expect(page.locator("#premium [data-trial-line]")).toHaveText(`${NO_CARD} It’s ${priceEach("premium")} after that if you choose to keep it.`);
      await expect(page.locator("#max [data-trial-line], #free [data-trial-line]")).toHaveCount(0);
      await expect(page.getByText(PRICING_TITLE)).toHaveCount(1);
      await expect(page.locator("#main")).toContainText(PRICING_ANSWER);
      await closePayments(page);
      await page.goto("/pricing");
      await expect(link).toHaveCount(1);
      await expect(page.locator("#premium")).toContainText(PAYMENTS_NOT_OPEN);
      await expect(page.locator("#premium [data-trial-line]")).toHaveText(NO_CARD);
      await set(false);
      await page.goto("/pricing");
      await expect(page.getByText(/trial|free for/i)).toHaveCount(0);
    });

  test("the terms and the privacy policy say what it is, dated the day it came", async ({ page }) => {
    expect(LEGAL_UPDATED).toMatchObject({ terms: "2027-01-02", privacy: "2027-01-02" });
    await page.goto("/legal/terms");
    await expect(page.getByText(TERMS)).toBeVisible();
    await page.goto("/legal/privacy");
    await expect(page.getByText(PRIVACY)).toBeVisible();
  });

  test("with the switch off nothing of it is on any page, and a running one doesn't count", async ({ page }) => {
    await page.request.get("/dev/pages?set=off", { maxRedirects: 0 });
    expect(await (await page.request.get("/api/health?only=trial")).json()).toEqual({ trial: "off" });
    const id = await openNew(page, freshName("trialoff"), "free");
    await trialTo(page, "running");
    for (const path of ["/account/billing", "/portfolio?step=publish", `/exhbts/${id}/edit?editor=classic`, "/pricing", "/legal/terms", "/legal/privacy", "/account"]) {
      await page.goto(path);
      await expect(page.locator("#main")).toBeVisible();
      await expect(page.getByText(/free trial|free for \d/i), path).toHaveCount(0);
      await expect(page.locator("[data-trial-card], [data-trial-line], [data-trial-offer]"), path).toHaveCount(0);
    }
    await page.goto("/account/billing");
    await expect(page.getByTestId("current-plan")).toHaveText(PLAN_NAMES.free);
  });

  test("an offer of Max has no trial in it", async ({ page }) => {
    await openNew(page, freshName("trialmax"), "free");
    await page.goto("/job-links/opened");
    await expect(page.getByTestId("upgrade-prompt").getByRole("link", { name: /^Upgrade to Max/ })).toBeVisible();
    await expect(tryIt(page)).toHaveCount(0);
  });
});
