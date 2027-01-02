import AxeBuilder from "./axe";
import { expect, test, type Page } from "@playwright/test";
import { CONTACT_EMAIL } from "../lib/business";
import { PRICE_PENCE } from "../lib/entitlements";
import { START_NOW_NEEDED, START_NOW_REQUEST } from "../lib/legal";
import { fullDetails, keyFacts, londonDay, money, plusYear, SUM_CHANGED, SUM_UNKNOWN } from "../lib/plan-facts";
import { whatIsLeft } from "../lib/plan-move";
import { buildAhead, uniqueEmail } from "./helpers";

/*
 * Moving from Premium to Max (decision 0068) as somebody meets it: Billing, and the order with the sums of a move. /dev/plan-move
 * gives them a plan, and stands in for Stripe's word on what they paid. What the button sends is e2e/plan-move-sending.spec.ts: no
 * ticked press is made here with today's sum, because it would go on to Stripe.
 */
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const SOLD = { newThemes: process.env.EXHBT_THEMES === "on", opened: process.env.EXHBT_OPENED === "on" };
const BILLING = "/account/billing", ORDER = `${BILLING}/order?plan=max`;
const SIZES = [{ width: 320, height: 640 }, { width: 390, height: 664 }, { width: 1440, height: 900 }];

/** Somebody new, on a plan as /dev/plan-move takes it. */
async function on(page: Page, plan: string, next = BILLING) {
  await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("move"))}&next=/account`);
  await now(page, plan);
  await page.goto(next);
}
/** The same person, with the plan changed while their page stays open. */
const now = async (page: Page, plan: string) => expect((await page.request.get(`/dev/plan-move?${plan}`, { maxRedirects: 0 })).status()).toBe(307);
const main = (page: Page) => page.locator("#main");
const pay = (page: Page) => page.getByRole("button", { name: "Go to payment", exact: true });
const tick = (page: Page) => page.getByRole("checkbox", { name: START_NOW_REQUEST });
const hydrated = (page: Page) => expect(page.getByRole("banner").locator("[data-menu][data-menu-ready=true]")).toBeAttached();
const asPage = (page: Page) => page.locator("[data-key-facts]").evaluate((dl) => [...dl.querySelectorAll("dt")].map((dt) => ({ name: dt.textContent, said: dt.nextElementSibling!.textContent })));
/** What Stripe would say is left of a Premium bought so many days ago. */
function left(bought: number, paid: number = PRICE_PENCE.premium) {
  const from = new Date(Date.now() - bought * 86_400_000).toISOString();
  return whatIsLeft({ paid, from, to: plusYear(from), now: Date.now() });
}

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, [BILLING, ORDER, "/dev/payments?state=open", "/dev/plan-move"]);
});
test.beforeEach(() => void test.setTimeout(120_000));

test("on Premium, Billing has Manage billing as before and a card for Max that leads to its order, and no change of plan at Stripe", async ({ page }) => {
  await on(page, "bought=2");
  await expect(main(page).getByRole("button", { name: "Manage billing", exact: true })).toBeVisible();
  await expect(main(page).getByText(/Switch to/)).toHaveCount(0);
  await expect(page.locator("[data-to-max]")).toHaveText("Move to Max and what’s left of Premium comes off your first payment. You see the sum before you pay.");
  const card = main(page).getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3 }) });
  await expect(card).toHaveCount(1);
  await expect(card.getByRole("heading", { level: 3 })).toHaveText("Max");
  await expect(card).toContainText(`${money(PRICE_PENCE.max)} a year`);
  await card.getByRole("link", { name: "Move to Max", exact: true }).click();
  await expect(page).toHaveURL(/\/account\/billing\/order\?plan=max$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check your order");
});

test("on Max there is no button to a smaller plan, and one sentence says how to get there", async ({ page }) => {
  await on(page, "plan=max");
  await expect(main(page).getByRole("button", { name: "Manage billing", exact: true })).toBeVisible();
  await expect(page.locator("[data-to-premium]")).toHaveText("To go to Premium, end Max in Manage billing, and choose Premium here when it stops. Nothing is deleted.");
  await expect(main(page).getByText(/nothing is deleted/i)).toHaveCount(1);
  await expect(main(page).getByRole("link", { name: /^(Choose|Move to|Switch to)/ })).toHaveCount(0);
  for (const plan of ["premium", "max"]) {
    await page.goto(`${BILLING}/order?plan=${plan}`);
    await expect(page).toHaveURL(/\/account\/billing\?status=already$/);
  }
});

test("the order says today's sum, what came off and why, that Premium stops, and when the new year renews, at every width", async ({ page }) => {
  await on(page, "bought=2", ORDER);
  const move = left(2), today = money(PRICE_PENCE.max - move.left);
  // The sum by itself, in the words MOVE asks for: 363 or 364 days, by the year.
  await expect(page.locator("dd").first()).toContainText(`${today} today: £20 for a year of Max, less ${money(move.left)} for the ${move.days} days you have left of Premium. Then £20 every year.`);
  expect(await asPage(page)).toEqual(keyFacts("max", undefined, undefined, move));
  const facts = Object.fromEntries((await asPage(page)).map((f) => [f.name, f.said]));
  expect(facts["The least you’ll pay in all"]).toBe(today);
  expect(facts["Your Premium plan"]).toBe("Premium stops as soon as your payment goes through. It won’t renew, and nothing more is taken for it.");
  const details = page.locator("[data-full-details]");
  const at = new Date().toISOString();
  expect(await details.locator("li, p").allTextContents()).toEqual(fullDetails("max", { day: londonDay(at), renews: londonDay(plusYear(at)), features: SOLD, move }).flatMap((d) => d.said));
  await expect(page.locator("form input[name=left]")).toHaveValue(`${move.left}`);
  await expect(main(page).getByRole("button")).toHaveCount(1);
  await hydrated(page);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
    expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
  }
});

test("the sum is of what they paid: half price takes off half as much, and a year that cost nothing takes off nothing", async ({ page }) => {
  await on(page, "bought=100&paid=450", ORDER);
  const half = left(100, 450);
  await expect(page.locator("dd").first()).toContainText(`${money(PRICE_PENCE.max - half.left)} today: £20 for a year of Max, less ${money(half.left)} for the ${half.days} days`);
  await expect(page.locator("[data-full-details]")).toContainText(`is what is left of the £4.50 you paid`);
  await now(page, "bought=100&paid=0");
  await page.reload();
  await expect(page.locator("dd").first()).toContainText("£20 today, for a year of Max. Premium cost you nothing, so nothing comes off. Then £20 every year.");
  await expect(page.locator("form input[name=left]")).toHaveValue("0");
});

test("a sum that has changed while the page was open sends nothing to Stripe: the page says so and shows the new one", async ({ page, browser }) => {
  const changed = page.getByRole("alert").filter({ hasText: SUM_CHANGED });
  await on(page, "bought=2", ORDER);
  await hydrated(page);
  await expect(changed).toHaveCount(0);
  await now(page, "bought=3");
  await tick(page).check();
  await pay(page).click();
  await page.waitForURL(/\?plan=max&status=changed$/);
  await expect(changed).toBeInViewport({ ratio: 1 });
  await expect(page.locator("dd").first()).toContainText(`${money(PRICE_PENCE.max - left(3).left)} today`);
  await expect(page.locator("form input[name=left]")).toHaveValue(`${left(3).left}`);
  // They look again, and agree again.
  await expect(tick(page)).not.toBeChecked();

  // The same with no JavaScript, and with a number of their own in the form.
  const off = await browser.newContext({ javaScriptEnabled: false });
  const plain = await off.newPage();
  await on(plain, "bought=2", ORDER);
  await now(plain, "bought=40");
  await tick(plain).check();
  await pay(plain).click();
  await plain.waitForURL(/\?plan=max&status=changed$/);
  await expect(plain.getByText(SUM_CHANGED)).toBeVisible();
  await off.close();
  const events = (await (await page.request.get("/dev/measure?events=start_now_requested")).json()) as { events: unknown[] };
  expect(events.events).toEqual([]);
});

test("without the tick nothing starts, and the sums stay", async ({ page }) => {
  await on(page, "bought=2", ORDER);
  await hydrated(page);
  await pay(page).click();
  await page.waitForURL(/\?plan=max&status=agree(#start-now)?$/);
  await expect(page.getByRole("alert").filter({ hasText: START_NOW_NEEDED })).toBeInViewport({ ratio: 1 });
  expect(await asPage(page)).toEqual(keyFacts("max", undefined, undefined, left(2)));
});

test("while Stripe doesn't answer there is no sum and no form, and trying again shows them once it does", async ({ page }) => {
  await on(page, "bought=2&stripe=away", ORDER);
  const away = page.getByRole("alert").filter({ hasText: SUM_UNKNOWN.title });
  await expect(away).toContainText(SUM_UNKNOWN.more);
  await expect(away.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`);
  await expect(main(page).locator("form, dl")).toHaveCount(0);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
    expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
  }
  await now(page, "bought=2");
  await main(page).getByRole("link", { name: "Try again" }).click();
  await expect(pay(page)).toBeVisible();

  // It stops answering between the page and the press.
  await now(page, "bought=2&stripe=away");
  await hydrated(page);
  await tick(page).check();
  await pay(page).click();
  await expect(away).toBeVisible();
  await expect(main(page).locator("form")).toHaveCount(0);
});

test("a Premium whose last payment hasn't come can't move: Billing says so, once, and the order leads back there", async ({ page }) => {
  await on(page, "bought=2&status=past_due");
  await expect(main(page).getByText("You can move to Max once your last payment has gone through.")).toHaveCount(1);
  await expect(main(page).getByRole("link", { name: "Move to Max" })).toHaveCount(0);
  await expect(main(page).getByRole("button", { name: "Manage billing" })).toBeVisible();
  await page.goto(ORDER);
  await expect(page).toHaveURL(/\/account\/billing\?status=unpaid$/);
  await expect(main(page).getByText(/You can move to Max once your last payment/)).toHaveCount(1);
  await expect(main(page).getByText("If your card was turned down, update it in Manage billing.")).toBeVisible();
});

test("back from paying, Billing says what is happening before Stripe has told us, and what they have after", async ({ page }) => {
  await on(page, "bought=2", `${BILLING}?status=moved`);
  const says = page.getByRole("status").filter({ hasText: /payment went through|on Max now/ });
  await expect(says).toHaveText("Thanks. Your payment went through. You move to Max here once Stripe confirms it, usually within a minute.");
  await now(page, "plan=max");
  await page.reload();
  await expect(says).toHaveText("You’re on Max now. Your page and your projects stay as they are.");
});

test("Billing on both plans and the whole order work with the keyboard, hold no fault axe can see and fit, at every width", async ({ page }) => {
  await on(page, "plan=max");
  for (const plan of ["plan=max", "bought=2&status=past_due", "bought=2"]) {
    await now(page, plan);
    await page.reload();
    await hydrated(page);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${plan} at ${size.width}`).toBeLessThanOrEqual(size.width);
      expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
    }
  }
  /** Tab until this has the focus. */
  const to = async (what: ReturnType<Page["getByRole"]>) => {
    for (let i = 0; i < 60; i++) {
      if (await what.evaluate((e) => e === document.activeElement).catch(() => false)) return;
      await page.keyboard.press("Tab");
    }
    throw new Error("Tab never reached it");
  };
  await main(page).getByRole("button", { name: "Manage billing" }).focus();
  await page.keyboard.press("Tab");
  await expect(main(page).getByRole("link", { name: "Move to Max" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/order\?plan=max$/);
  await hydrated(page);
  await to(tick(page));
  await page.keyboard.press("Space");
  await expect(tick(page)).toBeChecked();
  await page.keyboard.press("Space");
  await expect(tick(page)).not.toBeChecked();
  await to(pay(page));
  await page.keyboard.press("Enter");
  await page.waitForURL(/status=agree/);
});

test("a first order carries no sum of a move, and says what it always said", async ({ page }) => {
  await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("move"))}&next=${encodeURIComponent(ORDER)}`);
  await expect(page.locator("form input[name=left]")).toHaveCount(0);
  expect(await asPage(page)).toEqual(keyFacts("max"));
  await expect(main(page).getByText(/left of Premium/)).toHaveCount(0);
});
