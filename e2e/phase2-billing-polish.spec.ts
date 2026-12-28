import AxeBuilder from "./axe";
import { expect, test, type APIRequestContext } from "@playwright/test";
import Stripe from "stripe";
import { ENTITLEMENTS, JOB_LINKS_LIVE, ORIGINALITY_CHECK_LIVE, PLAN_NAMES, PRICES, billingPeriod, priceEach } from "../lib/entitlements";
import { openBankingDoc } from "../lib/exhbt/sample";
import { portfolioHost } from "../lib/hosts";
import { asItWas } from "./as-it-was";
import { ADD, DRAFT_WITH_AI } from "./add-exhbt";
import { openPublishSheet, signInAs, startFromScratch } from "./editor";
import { freshName, waitReady } from "./page-editor";
import { uniqueBytes } from "./unique-bytes";

// Billing polish: Stripe events out of order, the upgrade offer where a limit stops something,
// the pricing page selling for real with Phase 2 on, and files removed with their exhbt.

// Must match the webServer env in playwright.config.ts.
const SECRET = "whsec_test";
const PRICE_PREMIUM = "price_test_premium";
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

const stamp = () => `${Date.now()}${Math.floor(Math.random() * 1e4)}`;

function subscriptionEvent(opts: { userId: string; subId: string; status: string; created: number }) {
  return JSON.stringify({
    id: `evt_${opts.subId}_${opts.created}_${opts.status}`,
    object: "event",
    type: "customer.subscription.updated",
    created: opts.created,
    data: {
      object: {
        id: opts.subId,
        object: "subscription",
        customer: `cus_${opts.subId}`,
        status: opts.status,
        metadata: { user_id: opts.userId, plan: "premium" },
        items: { object: "list", data: [{ id: "si_test", price: { id: PRICE_PREMIUM }, current_period_end: opts.created + 30 * 86_400 }] },
      },
    },
  });
}

async function postSigned(request: APIRequestContext, payload: string) {
  const header = Stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET });
  return request.post("/api/stripe/webhook", { data: payload, headers: { "stripe-signature": header, "content-type": "application/json" } });
}

test.describe("Stripe events out of order", () => {
  test("an older event arriving after a newer one doesn't change the status", async ({ page, request }) => {
    const name = `order${stamp()}`;
    const userId = `dev-${name}@example.com`;
    const subId = `sub_${name}`;
    const now = Math.floor(Date.now() / 1000);

    // The newer event (active) arrives first, then an older one (incomplete) arrives late.
    expect((await postSigned(request, subscriptionEvent({ userId, subId, status: "active", created: now }))).status()).toBe(200);
    expect((await postSigned(request, subscriptionEvent({ userId, subId, status: "incomplete", created: now - 120 }))).status()).toBe(200);

    await page.goto(`/auth/dev?email=${name}@example.com&next=/account/billing`);
    await expect(page.getByRole("heading", { level: 1, name: "Billing" })).toBeVisible();
    await expect(page.getByTestId("current-plan")).toHaveText(PLAN_NAMES.premium);
    await expect(page.getByRole("button", { name: "Manage billing" })).toBeVisible();

    // A newer event still applies.
    expect((await postSigned(request, subscriptionEvent({ userId, subId, status: "canceled", created: now + 60 }))).status()).toBe(200);
    await page.reload();
    await expect(page.getByTestId("current-plan")).toHaveText(PLAN_NAMES.free);
  });
});

test.describe("Upgrade at the point of need", () => {
  test("publishing on Free shows why, with the billing button", async ({ page }) => {
    await signInAs(page, `pubfree${stamp()}`.slice(0, 28), "free");
    await startFromScratch(page, { waitForContext: false });
    // "Review and publish" says why, in its sheet.
    await openPublishSheet(page);
    const prompt = page.getByTestId("upgrade-prompt");
    await expect(prompt).toContainText(`Publishing to your address comes with ${PLAN_NAMES.premium}.`);
    const upgrade = prompt.getByRole("link", { name: `Upgrade to ${PLAN_NAMES.premium} (${priceEach("premium")})` });
    await expect(upgrade).toHaveAttribute("href", "/account/billing");
    await expect(prompt.getByRole("link", { name: "Compare plans" })).toHaveAttribute("href", "/pricing");
    await upgrade.click();
    await expect(page.getByRole("heading", { level: 1, name: "Billing" })).toBeVisible();
  });

  test("with Premium full, a new exhbt is refused with the upgrade button", async ({ page }) => {
    await signInAs(page, `fullprem${stamp()}`.slice(0, 28), "premium");
    for (let i = 0; i < ENTITLEMENTS.premium.exhbts; i++) {
      await startFromScratch(page, { waitForContext: false });
      await page.goto("/exhbts");
    }
    await expect(page.getByRole("link", { name: ADD.listLink })).toHaveCount(0);
    const prompt = page.getByTestId("upgrade-prompt");
    await expect(prompt).toContainText(`Your plan holds ${ENTITLEMENTS.premium.exhbts} projects.`);
    await expect(prompt.getByRole("link", { name: new RegExp(`^Upgrade to ${PLAN_NAMES.max}`) })).toHaveAttribute("href", "/account/billing");

    // The upload page refuses too, with the same offer.
    await page.goto(DRAFT_WITH_AI);
    const alert = page.getByRole("alert").filter({ hasText: "Your plan holds" });
    await expect(alert.getByRole("link", { name: new RegExp(`^Upgrade to ${PLAN_NAMES.max}`) })).toHaveAttribute("href", "/account/billing");
    await expect(page.getByRole("button", { name: "Draft my write-up" })).toHaveCount(0);
  });
});

test("a published project past the plan's limit is never called live: both editors, the list, the step builder on Free, and Billing once Max shows them all", async ({ page }) => {
  test.setTimeout(240_000);
  const name = freshName("shover");
  const slugs = Array.from({ length: ENTITLEMENTS.premium.exhbts + 1 }, (_, i) => `project-${i + 1}`);
  const ids: string[] = [];
  for (const slug of slugs) {
    const res = await page.request.post("/dev/parity", { data: { username: name, slug, doc: { ...openBankingDoc, title: `Called ${slug}` }, plan: "max" } });
    ids.push(((await res.json()) as { id: string }).id);
  }
  await page.request.get(`/auth/dev?email=${name}@example.com&next=/account`, { maxRedirects: 0 });

  // Everything is online on Max, so nobody is told to publish.
  await page.goto("/account/billing?status=success");
  await expect(page.getByRole("status").filter({ hasText: `You're on ${PLAN_NAMES.max}.` })).toHaveText(`You're on ${PLAN_NAMES.max}. Your exhbt is online at ${portfolioHost(name)}.`);

  // Premium shows one fewer. The page itself says which.
  await page.request.get("/dev/plan?plan=premium", { maxRedirects: 0 });
  const status = await Promise.all(slugs.map(async (slug) => (await page.request.get(`/p/${name}/${slug}`)).status()));
  expect(status.filter((n) => n === 404)).toHaveLength(1);
  const shut = status.indexOf(404), open = status.indexOf(200);
  const why = "Your plan shows fewer, so its link doesn't open. Nothing is deleted.";

  await page.goto(`/exhbts/${ids[shut]}/edit`);
  await waitReady(page);
  await expect(page.locator(".xe-chip-state")).toHaveText("Over your plan's limit");
  await page.getByRole("button", { name: "Review and publish" }).click();
  await expect(page.getByRole("dialog")).toContainText(why);
  await expect(page.getByRole("dialog")).not.toContainText("Live at");
  await page.goto(`/exhbts/${ids[shut]}/edit?editor=classic`);
  const card = page.getByRole("region", { name: "Publish", exact: true });
  await expect(card).toContainText(why);
  await expect(card).not.toContainText("Live at");
  await expect(page.locator(".chip").first()).toHaveText("Over your plan's limit");
  // One the plan shows still says where it is.
  await page.goto(`/exhbts/${ids[open]}/edit`);
  await waitReady(page);
  await expect(page.locator(".xe-chip-state")).toHaveText("Live");

  // The list and the step builder, for whoever still has them.
  await page.request.get("/dev/portfolio-kind?kind=steps", { maxRedirects: 0 });
  await page.goto("/exhbts");
  const row = page.getByRole("listitem").filter({ hasText: `Called ${slugs[shut]}` });
  await expect(row).toContainText("Over your plan's limit");
  await expect(row.getByRole("link", { name: /^View / })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /^View / })).toHaveCount(ENTITLEMENTS.premium.exhbts);
  await page.request.get("/dev/plan?plan=free", { maxRedirects: 0 });
  await page.goto("/portfolio?step=projects");
  await expect(page.getByText("Preview only", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Draft", { exact: true })).toHaveCount(0);
});

test.describe("Pricing with Phase 2 on", () => {
  test("three plans with prices from entitlements, Choose buttons, and nothing unbuilt in a plan's list", async ({ page }) => {
    await asItWas(page);
    await page.goto("/pricing");
    for (const tier of [PLAN_NAMES.free, PLAN_NAMES.premium, PLAN_NAMES.max]) {
      await expect(page.getByRole("heading", { level: 2, name: tier, exact: true })).toBeVisible();
    }
    for (const p of ["premium", "max"] as const) {
      const card = page.locator(`section#${p}`);
      await expect(card).toContainText(`${PRICES[p]}a ${billingPeriod(p)}`);
      await expect(card.getByRole("link", { name: `Choose ${PLAN_NAMES[p]}` })).toHaveAttribute("href", "/account/billing");
      // In a plan's list only once it runs (audit H3); until then the home page's note says it isn't part of the plans yet.
      await expect(card.getByText(/An originality check when you publish/)).toHaveCount(ORIGINALITY_CHECK_LIVE ? 1 : 0);
      await expect(card.getByText("Join the waitlist")).toHaveCount(0);
    }
    await expect(page.locator("section#max").getByText(/best fits$/)).toBeVisible();
    await expect(page.locator("section#max").getByText(/best fits \(coming soon\)/)).toHaveCount(0);
    await expect(page.getByText("Coming soon", { exact: true })).toHaveCount(0);
    // How paying works says what stops opening on a smaller plan (audit H14, Y4).
    const paying = page.locator("dd").filter({ hasText: "If you move to a smaller plan, nothing is deleted." });
    await expect(paying).toContainText(`On ${PLAN_NAMES.free} your exhbt isn’t public, so your address stops opening until you’re back on ${PLAN_NAMES.premium} or ${PLAN_NAMES.max}.`);
    if (JOB_LINKS_LIVE) await expect(paying).toContainText(`Job links stop opening when you leave ${PLAN_NAMES.max}, and open again if you come back.`);

    // Signed out, Choose goes through sign-in first.
    await page.locator("section#premium").getByRole("link", { name: `Choose ${PLAN_NAMES.premium}` }).click();
    await expect(page).toHaveURL(/\/login\?next=(%2F|\/)account(%2F|\/)billing/);
  });

  test("the home page plan cards sell the paid plans too", async ({ page }) => {
    await asItWas(page);
    await page.goto("/");
    const section = page.locator("section", { has: page.getByRole("heading", { name: "Free to start" }) });
    for (const p of ["premium", "max"] as const) {
      await expect(section.getByRole("link", { name: `Choose ${PLAN_NAMES[p]}` })).toHaveAttribute("href", "/account/billing");
    }
    await expect(section.getByText("Join the waitlist")).toHaveCount(0);
  });

  test("no accessibility violations on /pricing", async ({ page }) => {
    await page.goto("/pricing", { waitUntil: "networkidle" });
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
});

test.describe("Clean-up", () => {
  test("deleting an exhbt deletes its uploaded image", async ({ page }) => {
    await signInAs(page, `clean${stamp()}`.slice(0, 28), "premium");
    const exhbtId = await startFromScratch(page, { waitForContext: false });

    // A tiny PNG, uploaded for this exhbt through the Storage stand-in.
    const png = uniqueBytes(Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex"));
    const ticket = await page.request.post("/api/files/upload-url", {
      data: { name: "chart.png", mime: "image/png", bytes: png.length, kind: "image", exhbtId },
    });
    expect(ticket.status()).toBe(200);
    const { fileId, uploadUrl } = (await ticket.json()) as { fileId: string; uploadUrl: string };
    expect((await page.request.put(uploadUrl, { data: png, headers: { "content-type": "image/png" } })).status()).toBe(200);
    expect((await page.request.get(`/dev/files/${fileId}`)).status()).toBe(200);

    await page.goto("/exhbts");
    await page.getByRole("button", { name: "Delete Untitled project" }).click();
    await page.getByRole("button", { name: "Yes, delete" }).click();
    await expect(page.getByText("Nothing here yet.")).toBeVisible();
    expect((await page.request.get(`/dev/files/${fileId}`)).status()).toBe(404);
  });
});
