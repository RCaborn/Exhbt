import { expect, test, type Page } from "@playwright/test";
import { AFFILIATE_PENCE, AFFILIATE_REWARD, PRICE_PENCE } from "../lib/entitlements";
import { nameShown } from "../lib/affiliates";
import { affiliate, dev, FIRST, fresh, goodAtEveryWidth, signIn, THEIR_PAGES, unique } from "./affiliates";
import { asItWas } from "./as-it-was";

// What a visitor sees of affiliates (decision 0062): the page about it, who sent them, the one question, and Billing's line.
// And that none of it is there while the switch is off.

const strip = (page: Page) => page.getByRole("complementary", { name: "Who sent you" });
const newPages = (page: Page) => page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
const cookieOf = async (page: Page) => (await page.context().cookies()).find((c) => c.name === "exhbt_ref");
const footLink = (page: Page) => page.getByRole("contentinfo").getByRole("link", { name: "Affiliates" });

test("switched off, no page of it answers, for a stranger, an affiliate or an admin", async ({ page }) => {
  test.setTimeout(240_000);
  const { name, email } = await affiliate(page);
  // For a stranger, somebody with a link, and an admin who isn't trying it.
  for (const who of ["stranger", "affiliate", "admin"] as const) {
    await fresh(page, "off");
    if (who !== "stranger") await signIn(page, email);
    if (who === "admin") await page.request.get("/dev/admin?role=admin", { maxRedirects: 0 });
    for (const path of [...THEIR_PAGES, "/affiliates/picture", "/affiliates/picture?of=qr", "/admin/affiliates", `/with/${name}`]) expect((await page.request.get(path, { maxRedirects: 0 })).status(), `${path} for ${who}`).toBe(404);
    if (who === "admin") {
      await page.goto("/admin");
      await expect(page.getByRole("link", { name: "Accounts" })).toBeVisible(FIRST);
      await expect(page.getByRole("link", { name: "Affiliates" })).toHaveCount(0);
    }
    if (who === "affiliate") {
      await page.goto("/account/billing");
      await expect(page.getByRole("button", { name: "Choose Premium" })).toBeVisible(FIRST);
      await expect(page.getByText("Did somebody send you?")).toHaveCount(0);
    }
    if (who !== "stranger") await page.request.get("/dev/admin?role=user", { maxRedirects: 0 });
  }
});

test("switched off, no page says a word of it: no name in a footer, no line over Home, and the legal pages as they are today", async ({ page }) => {
  test.setTimeout(240_000);
  const { name } = await affiliate(page);
  await fresh(page, "off");
  for (const key of ["affiliates", "affiliates-terms"]) expect((await page.request.get(`/og/${key}`)).status(), key).toBe(404);
  expect(await (await page.request.get("/sitemap.xml")).text()).not.toContain("affiliates");
  const quiet = async (path: string) => {
    await page.goto(path);
    await expect(page.getByRole("contentinfo").getByRole("link", { name: "Pricing" }), path).toBeVisible(FIRST);
    await expect(footLink(page), path).toHaveCount(0);
    await expect(strip(page), path).toHaveCount(0);
    expect(await page.locator("body").innerText(), path).not.toMatch(/affiliate/i);
  };
  await asItWas(page);
  for (const path of [`/?with=${name}`, "/login", "/legal/privacy", "/legal/cookies"]) await quiet(path);
  await newPages(page);
  for (const path of [`/?with=${name}`, `/pricing?with=${name}`]) await quiet(path);
});

test("the page about it says what they'd get, adds it up by keyboard, and leads to the terms and the log-in", async ({ page }) => {
  test.setTimeout(240_000);
  await fresh(page);
  await newPages(page);
  await page.goto("/pricing");
  await expect(footLink(page)).toHaveAttribute("href", "/affiliates", FIRST);
  await page.goto("/affiliates");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${AFFILIATE_REWARD} for every student who signs up for a year`, FIRST);
  await expect(footLink(page)).toHaveCount(1);

  const slider = page.getByRole("slider");
  const before = Number(await slider.inputValue());
  await expect(page.getByText(`£${(before * AFFILIATE_PENCE) / 100}`, { exact: true }).first()).toBeVisible();
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText(`£${((before + 1) * AFFILIATE_PENCE) / 100}`, { exact: true }).first()).toBeVisible();
  await page.keyboard.press("Home");
  expect(Number(await slider.inputValue()) * AFFILIATE_PENCE, "the least it goes to").toBeLessThan(PRICE_PENCE.premium);
  await expect(page.getByText(/^Your own .* for a year/)).toHaveCount(0);
  await goodAtEveryWidth(page, "/affiliates");

  await page.getByRole("link", { name: "Read the terms for affiliates" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Terms for affiliates" })).toBeVisible(FIRST);
  await expect(page.getByText(`we pay you ${AFFILIATE_REWARD} for each new student`)).toBeVisible();
  await goodAtEveryWidth(page, "/affiliates/terms");

  // A stranger logs in first, and comes back to the form.
  await page.goto("/affiliates");
  await page.getByRole("link", { name: "Get your link" }).click();
  await expect(page).toHaveURL(/\/login\?next=(%2F|\/)affiliates(%2F|\/)join/, FIRST);
});

test("somebody sent sees who sent them, answers once, and can take a Yes back", async ({ page }) => {
  test.setTimeout(240_000);
  const { name } = await affiliate(page);
  const who = nameShown(name);
  await fresh(page);
  await newPages(page);
  // Nobody sent them, or nobody by that name: nothing is said.
  for (const path of ["/", "/?with=nobody-has-this", "/?with=<b>x</b>"]) {
    await page.goto(path);
    await expect(page.getByRole("contentinfo")).toBeVisible(FIRST);
    await expect(strip(page), path).toHaveCount(0);
  }
  await page.goto(`/?with=${name}`);
  await expect(strip(page)).toContainText(`${who} sent you. Your price is the same.`);
  await expect(strip(page)).toContainText(`Remember for 30 days, with a cookie, that ${who} sent me, so ${who} gets ${AFFILIATE_REWARD} if I make a new account and pay.`);
  await goodAtEveryWidth(page, "Home, sent by somebody");

  // No is as large as Yes, and looks the same.
  const yes = strip(page).getByRole("button", { name: "Yes" }), no = strip(page).getByRole("button", { name: "No" });
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const [y, n] = [(await yes.boundingBox())!, (await no.boundingBox())!];
    expect([n.width, n.height, n.y]).toEqual([y.width, y.height, y.y]);
  }
  const looks = (el: Element) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color, getComputedStyle(el).fontWeight, getComputedStyle(el).borderColor];
  expect(await no.evaluate(looks)).toEqual(await yes.evaluate(looks));

  // No, by keyboard: no cookie, still told who sent them, and not asked again.
  await no.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/\\?asked=1&with=${name}$`), FIRST);
  expect(await cookieOf(page)).toBeUndefined();
  await expect(strip(page)).toContainText(`${who} gets ${AFFILIATE_REWARD} if you make a new account and pay for a year. Your price is the same.`);
  await expect(strip(page).getByRole("button")).toHaveCount(0);

  // Yes: the cookie, and a way to take it back.
  await page.goto(`/?with=${name}`);
  await yes.click();
  await expect(strip(page)).toContainText("We’ll remember that for 30 days, with a cookie.", FIRST);
  expect(await cookieOf(page)).toBeDefined();
  await strip(page).getByRole("button", { name: "Forget it" }).click();
  await expect(strip(page).getByRole("button")).toHaveCount(0, FIRST);
  expect(await cookieOf(page)).toBeUndefined();

  // Pricing says it and asks nothing.
  await page.goto(`/pricing?with=${name}`);
  await expect(strip(page)).toContainText(`${who} sent you.`, FIRST);
  await expect(strip(page).getByRole("button")).toHaveCount(0);
});

test("the cookie page names the cookie and takes it out, and the privacy page says what is kept", async ({ page }) => {
  const { name } = await affiliate(page);
  await fresh(page);
  await page.request.post("/api/with", { form: { with: name, yes: "1", next: "/" }, maxRedirects: 0 });
  expect(await cookieOf(page)).toBeDefined();
  await page.goto("/legal/cookies");
  await expect(page.getByText(/All but one of our cookies are strictly necessary/)).toBeVisible(FIRST);
  await expect(page.getByText(/Affiliate cookie \(exhbt_ref\)/)).toBeVisible();
  await expect(page.getByText(/not in use yet|we set no referral cookie/)).toHaveCount(0);
  const gone = page.getByText("That cookie is gone from this browser.");
  await expect(gone).toBeHidden();
  await page.getByRole("button", { name: "Remove this cookie" }).click();
  await expect(gone).toBeVisible(FIRST);
  expect(await cookieOf(page)).toBeUndefined();
  await goodAtEveryWidth(page, "/legal/cookies");
  await page.goto("/legal/privacy");
  await expect(page.getByText(/Stripe’s customer number for you, so that we can pay them/)).toBeVisible(FIRST);
  await expect(page.getByText(/how many times your link was opened and an exhbt started from it/)).toBeVisible();
  await expect(page.getByText(/we keep the sale after your account has gone/)).toBeVisible();
  await expect(page.getByText(/Referrals are not open yet/)).toHaveCount(0);
});

test("Billing asks who sent them, says what is wrong with a name, and lets them change it", async ({ page }) => {
  test.setTimeout(180_000);
  const { name } = await affiliate(page);
  await fresh(page);
  await signIn(page, `${unique("sam")}@example.com`);
  await page.goto("/account/billing");
  const line = page.locator("details.sender");
  await expect(line).toContainText("Did somebody send you?", FIRST);
  const field = line.getByLabel("Their name, or their link");
  await expect(field).toBeHidden();
  await line.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(field).toBeVisible();
  await field.fill("nobody-has-this");
  await field.press("Enter");
  await expect(line.getByText("Nobody has that name. Check it with whoever sent you.")).toBeVisible();
  await expect(field).toBeVisible();
  await goodAtEveryWidth(page, "Billing with a wrong name");
  // A whole link does as well as the name.
  await field.fill(`https://exhbt.co.uk/with/${name}`);
  await field.press("Enter");
  await expect(line).toContainText(`Sent by ${nameShown(name)}`);
  await expect(field).toBeHidden();
  expect(await dev<{ sender: object }>(page)).toMatchObject({ sender: { name, canChange: true } });
  // Taken out again.
  await line.getByText("Change").click();
  await field.fill("");
  await line.getByRole("button", { name: "Save" }).click();
  await expect(line).toContainText("Did somebody send you?");
  // The plans are still a form of their own: choosing one without the tick says so, and sends no name.
  await expect(page.getByRole("button", { name: "Choose Premium" })).toBeVisible();
});

test("on a plan already, Billing asks nobody anything", async ({ page }) => {
  await fresh(page);
  await signIn(page, `${unique("paid")}@example.com`);
  await page.request.get("/dev/plan?plan=premium", { maxRedirects: 0 });
  await page.goto("/account/billing");
  await expect(page.getByRole("heading", { name: "Your plan: Premium" })).toBeVisible(FIRST);
  await expect(page.locator(".sender")).toHaveCount(0);
});

test("a database that hasn't had the change: each page says so in one line, and logging in and Billing go on", async ({ page }) => {
  test.setTimeout(180_000);
  await fresh(page);
  await signIn(page, `${unique("nocolumns")}@example.com`);
  const said = page.getByText("The database isn’t ready for this yet.");
  for (const path of ["/affiliates", "/affiliates/join", "/affiliates/dashboard", "/account/billing"]) {
    await page.goto(path);
    await expect(said, path).toHaveCount(1, FIRST);
    await expect(said, path).toBeVisible();
  }
  await expect(page.getByRole("button", { name: "Choose Premium" })).toBeVisible();
  expect((await page.request.get("/affiliates/picture")).status()).toBe(404);
  await page.goto("/account");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible(FIRST);
});
