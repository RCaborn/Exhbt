import { expect, test, type Page } from "@playwright/test";
import { nameShown } from "../lib/affiliates";
import { AFFILIATE_REWARD } from "../lib/entitlements";
import { affiliate, dev, FIRST, fresh, goodAtEveryWidth, signIn, unique } from "./affiliates";

// The founders' list (decision 0062): who to pay, the reference, the one button, and the marks. What is due and what is marked
// are e2e/affiliates-stores.spec.ts.

const five = "40,41,42,43,44";
const row = (page: Page, name: string) => page.locator(".aff-to-pay > li").filter({ hasText: `/with/${name}` });
const founder = async (page: Page, email = `${unique("founder")}@example.com`) => {
  await fresh(page);
  await signIn(page, email);
  await page.request.get("/dev/admin?role=admin", { maxRedirects: 0 });
  await page.goto("/admin/affiliates");
  return email;
};

test("a founder sees who to pay, with a reference, and one button marks them all once", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const a = await affiliate(page, `&sales=${five}`, "hannah"), b = await affiliate(page, `&sales=${five}`, "tom");
  const small = await affiliate(page, "&sales=40", "small"), soon = await affiliate(page, "&sales=1,2,3,4,5", "soon");
  await founder(page);
  await expect(page.getByRole("heading", { name: /^To pay on 1 \w+: £\d+ to \d+ people$/ })).toBeVisible(FIRST);
  await expect(page.getByRole("link", { name: "Affiliates" }).first()).toHaveAttribute("aria-current", "page");
  for (const { name, email } of [a, b]) {
    await expect(row(page, name)).toContainText(email);
    await expect(row(page, name)).toContainText("£25");
    await expect(row(page, name)).toContainText(/EXHBT [A-Z0-9]{6}/);
  }
  // Not yet: too little, or too soon.
  for (const { name } of [small, soon]) await expect(row(page, name)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Everyone with a link" }).last()).toContainText(small.name);
  await goodAtEveryWidth(page, "/admin/affiliates");

  // The other founder has the same page open, and presses second.
  const other = await browser.newContext();
  const theirs = await other.newPage();
  await founder(theirs);
  const paid = /^I’ve paid £\d+ to \d+ people$/;
  await expect(theirs.getByRole("button", { name: paid })).toBeVisible(FIRST);
  await page.getByRole("button", { name: paid }).click();
  await expect(row(page, a.name)).toHaveCount(0, FIRST);
  await expect(row(page, b.name)).toHaveCount(0);
  await theirs.getByRole("button", { name: paid }).click();
  await expect(theirs.getByRole("alert").filter({ hasText: /paid/i })).toBeVisible(FIRST);
  await other.close();
  await signIn(page, a.email);
  expect(await dev<{ mine: object }>(page)).toMatchObject({ mine: { pence: { paid: 2500, ready: 0 }, payments: [{ students: 5 }] } });
});

test("two students on one card, or many in a month, stand apart with the reason and a button of their own", async ({ page }) => {
  test.setTimeout(180_000);
  const card = await affiliate(page, "&sales=70:samecard,100:samecard,130,160,190", "card"), many = await affiliate(page, "&sales=50,50,50,50,50,50,50", "many");
  await founder(page);
  await expect(row(page, card.name)).toContainText("2 of their students paid with a card another of them used.", FIRST);
  await expect(row(page, many.name)).toContainText("7 students paid in one month.");
  // The one button for everybody leaves them out.
  await expect(page.locator("section").filter({ has: page.getByRole("heading", { name: "Look before you pay" }) })).toContainText(card.name);
  await goodAtEveryWidth(page, "a list with marks");
  await page.getByRole("button", { name: `I’ve paid them £25, ${nameShown(card.name)}` }).click();
  await expect(row(page, card.name)).toHaveCount(0, FIRST);
  await expect(row(page, many.name)).toHaveCount(1);
});

test("a paused link sends nobody and is not on the list, its owner is told, and it can be opened again", async ({ page }) => {
  test.setTimeout(180_000);
  const a = await affiliate(page, `&sales=${five}`, "stop");
  const admin = await founder(page);
  await row(page, a.name).getByRole("button", { name: `Pause ${nameShown(a.name)}` }).click(FIRST);
  await expect(row(page, a.name)).toHaveCount(0, FIRST);
  expect((await page.request.get(`/with/${a.name}`, { maxRedirects: 0 })).headers()["location"]).toMatch(/\/$/);
  await signIn(page, a.email);
  await page.goto("/affiliates/dashboard");
  await expect(page.getByText("Your link is paused", { exact: true })).toBeVisible(FIRST);
  await expect(page.getByRole("button", { name: /Copy link|Close my link|Open my link again/ })).toHaveCount(0);
  await goodAtEveryWidth(page, "a paused link's dashboard");
  await signIn(page, admin);
  await page.goto("/admin/affiliates");
  await page.getByRole("button", { name: `Open the link of ${nameShown(a.name)}` }).click(FIRST);
  await expect(row(page, a.name)).toHaveCount(1, FIRST);
});

test("nobody but an admin has the list, and an admin trying affiliates has every page while it is off for everyone", async ({ page }) => {
  test.setTimeout(180_000);
  await affiliate(page);
  expect((await page.request.get("/admin/affiliates", { maxRedirects: 0 })).status()).toBe(404);
  await fresh(page, "off");
  await signIn(page, `${unique("trying")}@example.com`);
  await page.request.get("/dev/admin?role=admin", { maxRedirects: 0 });
  expect((await page.request.get("/affiliates", { maxRedirects: 0 })).status()).toBe(404);
  await page.goto("/admin/try");
  await page.getByRole("button", { name: `Turn on ${AFFILIATE_REWARD} for whoever sends a student` }).click(FIRST);
  await expect.poll(async () => (await page.request.get("/affiliates", { maxRedirects: 0 })).status(), FIRST).toBe(200);
  await page.goto("/affiliates");
  // Search is told nothing while only an admin can see it.
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Affiliates" })).toBeVisible();
  await page.goto("/admin/affiliates");
  await expect(page.getByRole("link", { name: "Affiliates" }).first()).toBeVisible(FIRST);
  // And a stranger still has none of it.
  await fresh(page, "off");
  expect((await page.request.get("/affiliates", { maxRedirects: 0 })).status()).toBe(404);
});
