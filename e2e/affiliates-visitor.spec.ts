import { expect, test, type Page } from "@playwright/test";
import { AFFILIATE_PENCE, AFFILIATE_REWARD, PRICE_PENCE } from "../lib/entitlements";
import { nameShown } from "../lib/affiliates";
import { affiliate, dev, FIRST, fresh, goodAtEveryWidth, signIn, THEIR_PAGES, unique } from "./affiliates";
import { asItWas } from "./as-it-was";

// What a visitor sees of affiliates (decision 0062): the page about it, who sent them, the one question, and Billing's line.
// And that none of it is there while the switch is off.

const strip = (page: Page) => page.getByRole("complementary", { name: "Who sent you" });
const newPages = (page: Page) => page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
const footLink = (page: Page) => page.getByRole("contentinfo").getByRole("link", { name: "Affiliates" });

test("switched off, no page of it answers, for a stranger, an affiliate or an admin", async ({ page }) => {
  test.setTimeout(240_000);
  const { name, email } = await affiliate(page);
  // For a stranger, somebody with a link, and an admin who isn't trying it.
  for (const who of ["stranger", "affiliate", "admin"] as const) {
    await fresh(page, "off");
    if (who !== "stranger") await signIn(page, email);
    if (who === "admin") await page.request.get("/dev/admin?role=admin", { maxRedirects: 0 });
    for (const path of [...THEIR_PAGES, "/affiliates/picture?of=qr", "/admin/affiliates", `/with/${name}`, `/with/${name}/advert`]) expect((await page.request.get(path, { maxRedirects: 0 })).status(), `${path} for ${who}`).toBe(404);
    if (who === "admin") {
      await page.goto("/admin");
      await expect(page.getByRole("link", { name: "Accounts" })).toBeVisible(FIRST);
      await expect(page.getByRole("link", { name: "Affiliates" })).toHaveCount(0);
    }
    if (who === "affiliate") {
      await page.goto("/account/billing");
      await expect(page.getByRole("link", { name: "Choose Premium" })).toBeVisible(FIRST);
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
  // Nor of the referrals planned before them, which never opened.
  for (const path of ["/legal/privacy", "/legal/cookies"]) {
    await page.goto(path);
    await expect(page.getByText(/not open yet|exhbt_ref|referral (link|code|cookie)/i), path).toHaveCount(0);
  }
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
  // Of somebody who has left, a part is left for the month after though the rest is under the least: they are paid the rest all the same.
  await expect(page.getByText("while they still can we may leave that sale for the month after, unless that would make the rest wait too.")).toBeVisible();
  await goodAtEveryWidth(page, "/affiliates/terms");

  // A stranger logs in first, and comes back to the form.
  await page.goto("/affiliates");
  await page.getByRole("link", { name: "Get your link" }).click();
  await expect(page).toHaveURL(/\/login\?next=(%2F|\/)affiliates(%2F|\/)join/, FIRST);
});

test("somebody sent sees who sent them, what that person gets, and is asked nothing", async ({ page }) => {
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
  const before = await page.context().cookies();
  for (const path of ["/", "/pricing"]) {
    await page.goto(`${path}?with=${name}`);
    await expect(strip(page)).toHaveText(`${who} sent you. They get ${AFFILIATE_REWARD} if you’re new here and pay for a year. Your price is the same.`, FIRST);
    await expect(strip(page).locator("button, a, input")).toHaveCount(0);
  }
  await goodAtEveryWidth(page, "Pricing, sent by somebody");
  // Three lines at most on a phone, for a name of twenty letters, so that the page they came for is still what they see first.
  await page.goto(`/?with=${name}`);
  await page.setViewportSize({ width: 390, height: 844 });
  expect((await strip(page).boundingBox())!.height).toBeLessThanOrEqual(24 + 3 * 22);
  // Nothing is kept: the name is in the address.
  expect((await page.context().cookies()).map((c) => c.name).sort()).toEqual(before.map((c) => c.name).sort());
});

const PASTE = "Or paste a job advert and see which skills you’re missing";
for (const [home, on] of [["Home", "off"], ["Home with the planets", "on"]] as const) {
  test(`${home} has the way to paste an advert under its button for somebody sent, and for nobody else`, async ({ page }) => {
    test.setTimeout(240_000);
    const { name } = await affiliate(page);
    await fresh(page);
    await newPages(page);
    await page.request.get(`/dev/home?planets=${on}`, { maxRedirects: 0 });
    const main = page.getByRole("main"), line = main.getByRole("link", { name: PASTE }), button = main.getByRole("link", { name: "Build your exhbt" }).first();
    const shown = main.getByRole("link", { name: "Build your exhbt" }).and(page.locator(":visible")).first();
    const top = async () => (await shown.boundingBox())!;
    for (const [width, height] of [[390, 844], [360, 640], [1440, 900]] as const) {
      await page.setViewportSize({ width, height });
      // Nobody sent them, or nobody by that name: Home as it always was.
      for (const path of ["/", "/?with=nobody-has-this"]) {
        await page.goto(path);
        await expect(button).toBeAttached(FIRST);
        await expect(page.getByText(PASTE), path).toHaveCount(0);
      }
      await page.goto(`/?with=${name}`);
      // Two buttons in the page and one on the screen, at any width, so two lines and one.
      await expect(line).toHaveCount(1, FIRST);
      await expect(line).toBeVisible();
      await expect(line).toHaveAttribute("href", `/roadmap/new?with=${name}`);
      const under = (await line.boundingBox())!, over = await top();
      expect(under.y, "under the button").toBeGreaterThanOrEqual(over.y + over.height - 1);
      expect(under.y - over.y - over.height, "close under it").toBeLessThan(24);
      expect(under.height, "tall enough for a finger").toBeGreaterThanOrEqual(24);
      // The button is where it is without the line.
      await line.evaluateAll((all) => all.forEach((a) => a.closest("p")!.remove()));
      const alone = await top();
      if (on === "off") expect(Math.abs(alone.y - over.y), `the button at ${width}`).toBeLessThanOrEqual(1);
      else expect(over.y + over.height + under.height, `both on the first screen at ${width}`).toBeLessThan(height);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
    await page.goto(`/?with=${name}`);
    await goodAtEveryWidth(page, `${home}, sent by somebody`);
    // By keyboard, to the builder with the name.
    await page.setViewportSize({ width: 390, height: 844 });
    await line.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`/roadmap/new\\?with=${name}$`), FIRST);
    // Switched off, not for them either.
    await fresh(page, "off");
    await newPages(page);
    await page.goto(`/?with=${name}`);
    await expect(button).toBeAttached(FIRST);
    await expect(page.getByText(PASTE)).toHaveCount(0);
  });
}

test("an affiliate's link for the advert goes straight to the builder, and counts as opened", async ({ page }) => {
  test.setTimeout(180_000);
  const { name, email } = await affiliate(page);
  await fresh(page);
  const at = async (path: string) => page.request.get(path, { maxRedirects: 0 });
  const res = await at(`/with/${name.toUpperCase()}/advert`);
  expect(res.status()).toBe(307);
  expect(new URL(res.headers()["location"]!, "http://localhost")).toMatchObject({ pathname: "/roadmap/new", search: `?with=${name}` });
  expect(res.headers()).toMatchObject({ "cache-control": "no-store", "x-robots-tag": expect.stringContaining("noindex") });
  expect(res.headers()["set-cookie"] ?? "").not.toContain(name);
  // A name nobody has, or that couldn't be one, still gets to the builder.
  for (const nobody of ["nobody-has-this", "not%20a%20name!", "a", "x".repeat(80)]) {
    const said = await at(`/with/${nobody}/advert`);
    expect(said.status(), nobody).toBe(307);
    expect(new URL(said.headers()["location"]!, "http://localhost"), nobody).toMatchObject({ pathname: "/roadmap/new", search: "" });
  }
  expect((await at(`/with/${name}/advert/more`)).status()).toBe(404);
  await page.goto(`/with/${name}/advert`);
  await expect(page.getByRole("heading", { name: "What job do you want?" })).toBeVisible(FIRST);
  // They never saw Home, so the builder says who is paid.
  await expect(page.getByRole("complementary", { name: "Who sent you" })).toHaveText(/ sent you\. They get £5 if you’re new here and pay for a year\. Your price is the same\.$/);
  await page.goto("/roadmap/new");
  await expect(page.getByRole("heading", { name: "What job do you want?" })).toBeVisible(FIRST);
  await expect(page.getByRole("complementary", { name: "Who sent you" })).toHaveCount(0);
  // They began a roadmap, which their affiliate sees as started: once, and not again for a later step of the same visit.
  await page.goto(`/roadmap/new?step=2&with=${name}`);
  await expect(page.locator("form[data-ready=true]")).toBeAttached(FIRST);
  await signIn(page, email);
  const counts = async () => (await dev<{ mine: { counts: { opened: number; started: number } } }>(page)).mine.counts;
  await expect.poll(counts).toMatchObject({ opened: 2, started: 1 });
  // Nor for the affiliate, who looks where their own link leads.
  await page.goto(`/roadmap/new?with=${name}`);
  await expect(page.locator("form[data-ready=true]")).toBeAttached(FIRST);
  expect(await counts()).toMatchObject({ opened: 2, started: 1 });
  await fresh(page, "off");
  expect((await at(`/with/${name}/advert`)).status()).toBe(404);
});

test("the cookie page has no cookie to name for it, and the privacy page says what is kept", async ({ page }) => {
  await fresh(page);
  await page.goto("/legal/cookies");
  await expect(page.getByText(/We only use cookies that are strictly necessary/)).toBeVisible(FIRST);
  await expect(page.getByText(/exhbt_ref|[Rr]eferral|press Yes/)).toHaveCount(0);
  await goodAtEveryWidth(page, "/legal/cookies");
  await page.goto("/legal/privacy");
  await expect(page.getByText(/Stripe’s customer number for you, so that we can pay them/)).toBeVisible(FIRST);
  await expect(page.getByText(/how many times your link was opened and an exhbt or a roadmap started from it/)).toBeVisible();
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
  // The plans are apart from it: choosing one leads to its order, and sends no name.
  await expect(page.getByRole("link", { name: "Choose Premium" })).toBeVisible();
});

test("somebody with an account who comes by a link finds its name in Billing, saves it with one press, and is told when that link has closed", async ({ page }) => {
  test.setTimeout(240_000);
  const { name, email } = await affiliate(page);
  await fresh(page);
  await newPages(page);
  const sam = `${unique("sam")}@example.com`;
  await signIn(page, sam);
  await page.goto(`/pricing?with=${name}`);
  await page.getByRole("link", { name: "Choose Premium" }).click(FIRST);
  await expect(page).toHaveURL(new RegExp(`/account/billing\\?.*with=${name}`), FIRST);
  const line = page.locator("details.sender"), field = line.getByLabel("Their name, or their link"), save = line.getByRole("button", { name: "Save" });
  await expect(field).toHaveValue(name, FIRST);
  expect(await dev<{ sender: object }>(page), "nothing is saved by looking").toMatchObject({ sender: { name: null } });
  await goodAtEveryWidth(page, "Billing with a name to save");
  // Looking at an order first loses nothing: the name goes there too, and is in its field on the way back.
  await page.getByRole("link", { name: "Choose Max" }).click();
  await expect(page).toHaveURL(new RegExp(`/account/billing/order\\?plan=max&with=${name}$`), FIRST);
  await page.getByRole("main").getByRole("link", { name: "Billing", exact: true }).click(FIRST);
  await expect(field).toHaveValue(name, FIRST);
  await save.click();
  await expect(line).toContainText(`Sent by ${nameShown(name)}`);
  await expect(field).toBeHidden();
  expect(await dev<{ sender: object }>(page)).toMatchObject({ sender: { name } });

  await line.getByText("Change").click();
  await expect(line.getByText(`They get ${AFFILIATE_REWARD} if`)).toBeVisible();
  // They close it.
  await signIn(page, email);
  await page.goto("/affiliates/dashboard");
  await page.getByRole("button", { name: "Close my link" }).click(FIRST);
  await expect(page.getByText("Your link is closed")).toBeVisible(FIRST);
  await signIn(page, sam);
  await page.goto("/account/billing");
  await line.getByText("Change").click(FIRST);
  await expect(line.getByText("They’ve closed their link, so they don’t get anything for it. Your price is the same.")).toBeVisible();
  await field.fill("");
  await save.click();
  await expect(line).toContainText("Did somebody send you?");
  await line.locator("summary").click();
  await field.fill(name);
  await save.click();
  await expect(line.getByText("That link isn’t open at the moment. Check with whoever sent you.")).toBeVisible();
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
  for (const path of ["/affiliates", "/affiliates/kit", "/affiliates/join", "/affiliates/dashboard", "/account/billing"]) {
    await page.goto(path);
    await expect(said, path).toHaveCount(1, FIRST);
    await expect(said, path).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "Choose Premium" })).toBeVisible();
  expect((await page.request.get("/affiliates/picture?of=qr")).status()).toBe(404);
  await page.goto("/account");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible(FIRST);
});
