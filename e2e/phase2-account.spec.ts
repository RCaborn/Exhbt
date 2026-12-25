import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ENTITLEMENTS, PLAN_NAMES } from "../lib/entitlements";
import { portfolioHost } from "../lib/hosts";
import { canClaimUsername } from "../lib/plan-rules";
import { portfolioHref } from "../lib/portfolio-links";
import { PROFILE_LIMITS } from "../lib/portfolio-profile";
import { asItWas } from "./as-it-was";
import { waitForStepBuilder } from "./helpers";

// The address and the profile, now in the portfolio builder (decision 0016): the username claim
// with a live check (paid plans only), the "You" fields with their limits, and what each plan says.
// Portfolio settings (/account/portfolio) redirects into the builder. The in-memory store starts
// empty for each run.

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const unique = (tag: string) => `${tag}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e3)}`;

/** Signs in as `email` on `plan` and opens a step of the builder. */
async function signIn(page: Page, email: string, plan = "premium", step = "publish") {
  await page.goto(`/auth/dev?email=${encodeURIComponent(email)}&next=/exhbts`);
  await page.goto(`/dev/plan?plan=${plan}&next=${encodeURIComponent(`/portfolio?step=${step}`)}`);
  await expect(page.getByRole("heading", { level: 1, name: "Build your exhbt" })).toBeVisible();
  await waitForStepBuilder(page);
}

async function claim(page: Page, name: string) {
  await page.getByRole("textbox", { name: "Username" }).fill(name);
  await page.getByRole("button", { name: /(Claim|Change) username/ }).click();
}

const status = (page: Page) => page.locator("#username-status");
const saveStatus = (page: Page) => page.getByTestId("save-status");

test.describe("Address and profile", () => {
  test("signed out, it asks you to sign in; the old settings address goes to the builder", async ({ page }) => {
    await page.goto("/portfolio");
    await expect(page).toHaveURL(/\/login\?next=%2Fportfolio|\/login\?next=\/portfolio/);
    await page.goto(`/auth/dev?email=${unique("moved")}@example.com&next=/account/portfolio`);
    await expect(page).toHaveURL(/\/portfolio\?step=you$/);
  });

  test("the account page links to the builder and billing", async ({ page }) => {
    await page.goto(`/auth/dev?email=${unique("links")}@example.com&next=/account`);
    await expect(page.getByRole("navigation", { name: "Account settings" }).getByRole("link", { name: "Your exhbt" })).toHaveAttribute("href", "/portfolio");
    await expect(page.getByRole("link", { name: "Billing" })).toHaveAttribute("href", "/account/billing");
  });

  test("claims a username, and refuses bad, reserved and taken ones with the reason", async ({ page }) => {
    const taken = unique("taken");
    const seeded = await page.request.get(`/dev/portfolio?username=${taken}&plan=premium&count=0`, { maxRedirects: 0 });
    expect(seeded.status()).toBe(307);

    await signIn(page, `${unique("claimer")}@example.com`);

    // The live check, as you type.
    await page.getByRole("textbox", { name: "Username" }).fill("Bad Name!");
    await expect(status(page)).toHaveText(/Use 3 to 30 lower-case letters/);
    // A name the site prints as made up, one with ours in it and another organisation's are refused like admin (audit H10, Y2, L8).
    for (const name of ["admin", "amara", "exhbt-support", "hmrc"]) {
      // Emptied first, so each answer is this name's and not the one before's.
      await page.getByRole("textbox", { name: "Username" }).fill("");
      await expect(status(page)).toHaveText("");
      await page.getByRole("textbox", { name: "Username" }).fill(name);
      await expect(status(page), name).toHaveText("That name isn’t available. Try another.");
      expect(await (await page.request.get(`/api/username/check?name=${name}`)).json(), name).toEqual({ ok: false, reason: "That name isn’t available. Try another." });
    }
    await page.getByRole("textbox", { name: "Username" }).fill("two--hyphens");
    await expect(status(page)).toHaveText("Use single hyphens only.");
    await page.getByRole("textbox", { name: "Username" }).fill(taken);
    await expect(status(page)).toHaveText("That name is taken. Try another.");

    // The server refuses them too.
    for (const [name, reason] of [
      ["no", /Use 3 to 30 lower-case letters/],
      ["admin", /isn’t available/],
      ["amara", /isn’t available/],
      ["exhbt-support", /isn’t available/],
      ["hmrc", /isn’t available/],
      ["two--hyphens", /single hyphens/],
      [taken, /taken/],
    ] as const) {
      await claim(page, name);
      await expect(status(page)).toHaveText(reason);
    }

    const mine = unique("mine");
    await page.getByRole("textbox", { name: "Username" }).fill(mine);
    await expect(status(page)).toHaveText("Available.");
    await page.getByRole("button", { name: "Claim username" }).click();
    await expect(page.getByRole("button", { name: "Change username" })).toBeVisible();
    await expect(page.getByText("your old address redirects to the new one for 30 days")).toBeVisible();
    await expect(page.getByRole("link", { name: portfolioHost(mine) })).toHaveAttribute("href", portfolioHref(mine, "localhost"));
  });

  test("changes to the username are limited per hour", async ({ page }) => {
    await signIn(page, `${unique("limit")}@example.com`);
    const base = unique("lim");
    for (let i = 0; i < 5; i++) {
      await claim(page, `${base}-${i}`);
      await expect(page.getByRole("link", { name: portfolioHost(`${base}-${i}`) })).toBeVisible();
    }
    await claim(page, `${base}-x`);
    await expect(status(page)).toHaveText(/Try again later/);
  });

  test("the profile saves itself, validates, and shows on the portfolio", async ({ page }) => {
    const name = unique("prof");
    const seeded = await page.request.get(`/dev/portfolio?username=${name}&plan=premium&count=2`, { maxRedirects: 0 });
    expect(seeded.status()).toBe(307);
    await signIn(page, `${name}@example.com`, "premium", "you");

    // Too long, and a LinkedIn address that isn't a profile: shown under the field, and nothing is saved.
    await page.getByLabel(/Headline/).fill("one two three four five six seven eight nine ten eleven twelve thirteen");
    await expect(page.locator("#you-headline-error")).toHaveText(/12 words or fewer/);
    await expect(saveStatus(page)).toContainText("Not saved yet");
    await page.getByLabel(/Headline/).fill("Junior analyst who likes tidy data");
    await page.getByLabel(/Your intro/).fill(Array.from({ length: PROFILE_LIMITS.introWords + 1 }, (_, i) => `word${i}`).join(" "));
    await expect(page.locator("#you-bio-error")).toHaveText(new RegExp(`${PROFILE_LIMITS.introWords} words or fewer`));
    await page.getByLabel(/Your intro/).fill("Maths graduate. I build small tools that save teams time.");
    await page.getByRole("textbox", { name: /LinkedIn/ }).fill("example.com/me");
    await expect(page.locator("#you-linkedin-error")).toHaveText(/linkedin\.com\/in\/your-name/);
    await expect(saveStatus(page)).toContainText("Not saved yet");

    await page.getByLabel("Name", { exact: true }).fill("Sam Taylor");
    await page.getByRole("textbox", { name: /LinkedIn/ }).fill("uk.linkedin.com/in/sam-taylor/");
    await expect(saveStatus(page)).toHaveText("Saved");

    await page.goto(`/p/${name}`);
    await expect(page.getByRole("heading", { level: 1, name: "Sam Taylor" })).toBeVisible();
    // Word for word, since the tab's title holds it too, and Next can send the title a moment after the page.
    await expect(page.getByText("Junior analyst who likes tidy data", { exact: true })).toBeVisible();
    await expect(page.getByText("Maths graduate. I build small tools that save teams time.")).toBeVisible();
    await expect(page.getByRole("link", { name: /linkedin\.com\/in\/sam-taylor/ })).toHaveAttribute("href", "https://www.linkedin.com/in/sam-taylor");
  });

  test("a free account can't claim an address; one it already has is reserved", async ({ page }) => {
    await asItWas(page);
    expect(ENTITLEMENTS.free.publicPortfolio).toBe(false);
    expect(canClaimUsername("free")).toMatchObject({ ok: false, upgradeTo: "premium" });
    expect(canClaimUsername("premium").ok).toBe(true);

    await signIn(page, `${unique("free")}@example.com`, "free");
    await expect(page.getByRole("textbox", { name: "Username" })).toHaveCount(0);
    await expect(page.getByTestId("upgrade-prompt").first()).toContainText(PLAN_NAMES.premium);
    // The live check refuses it as well.
    const check = await page.request.get(`/api/username/check?name=${unique("nope")}`);
    expect(await check.json()).toMatchObject({ ok: false });

    // Someone who claimed one on a paid plan keeps it after a downgrade, and can't change it.
    const kept = unique("kept");
    await page.goto("/dev/plan?plan=premium&next=%2Fportfolio%3Fstep%3Dpublish");
    await claim(page, kept);
    await expect(page.getByRole("button", { name: "Change username" })).toBeVisible();
    await page.goto("/dev/plan?plan=free&next=%2Fportfolio%3Fstep%3Dpublish");
    await expect(page.getByText(`${portfolioHost(kept)} is reserved for you. Nobody else can take it, and nothing opens at it until you’re on ${PLAN_NAMES.premium}.`)).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Username" })).toHaveCount(0);
    // Account says what a visitor sees there until then, and nobody with an address is asked to choose one.
    await page.goto("/account");
    await expect(page.locator("[data-kept-address]")).toHaveText(`It’s reserved for you. Visitors see “not found” there until you’re on ${PLAN_NAMES.premium} with a project published.`);
    // The address is there to read, and not to press or to send.
    await expect(page.getByRole("region", { name: "Your exhbt’s address" })).toContainText(portfolioHost(kept));
    await expect(page.getByRole("link", { name: portfolioHost(kept) })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Copy link" })).toHaveCount(0);
    await expect(page.getByText(`Someone else can then take the address ${portfolioHost(kept)}.`)).toBeVisible();
    await page.goto("/account/billing");
    await expect(page.getByText("Your address is reserved for you. Choose a plan below to publish your page there.")).toBeVisible();
    await page.goto("/dev/plan?plan=premium&next=%2Faccount%2Fbilling%3Fstatus%3Dsuccess");
    await expect(page.getByRole("status").filter({ hasText: `You're on ${PLAN_NAMES.premium}. Next: publish your projects.` })).toBeVisible();
    await page.goto("/account");
    await expect(page.getByRole("link", { name: portfolioHost(kept) })).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();
    await expect(page.locator("[data-kept-address]")).toHaveCount(0);
  });

  test("the availability check needs a signed-in user", async ({ request }) => {
    const res = await request.get("/api/username/check?name=someone");
    expect(res.status()).toBe(401);
  });

  test("no accessibility violations on the address step", async ({ page }) => {
    await signIn(page, `${unique("a11y")}@example.com`);
    await claim(page, unique("a11y"));
    await expect(page.getByRole("button", { name: "Change username" })).toBeVisible();
    await expect(page).toHaveTitle(/./); // sent a moment after the page itself
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
});
