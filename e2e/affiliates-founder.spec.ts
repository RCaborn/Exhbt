import { expect, test, type Page } from "@playwright/test";
import { LEAST_PENCE, nameShown } from "../lib/affiliates";
import { AFFILIATE_PENCE, AFFILIATE_REWARD } from "../lib/entitlements";
import { affiliate, dev, FIRST, fresh, goodAtEveryWidth, signIn, unique } from "./affiliates";

// The founders' list (decision 0062): who to pay, the reference, each one's button, its Undo, and the marks. What is due and on
// which 1st, and what is marked, are e2e/affiliates-stores.spec.ts.

/** Old enough that last month's 1st was theirs, on whatever day this runs, and never six in one month. */
const five = "130,131,100,101,70";
const pounds = (n: number) => `£${(n * AFFILIATE_PENCE) / 100}`;
const DAY = 86_400_000;
const row = (page: Page, name: string) => page.locator(".aff-to-pay > li").filter({ hasText: `/with/${name}` });
const founder = async (page: Page, email = `${unique("founder")}@example.com`) => {
  await fresh(page);
  await signIn(page, email);
  await page.request.get("/dev/admin?role=admin", { maxRedirects: 0 });
  await page.goto("/admin/affiliates");
  return email;
};

test("a founder pays one person at a time: asked first, told after, the other founder told who was first, and it can be undone", async ({ page, browser }) => {
  test.setTimeout(300_000);
  const a = await affiliate(page, `&sales=${five}`, "hannah"), b = await affiliate(page, `&sales=${five}`, "tom");
  const small = await affiliate(page, "&sales=100", "small"), soon = await affiliate(page, "&sales=1,1,1,1,2", "soon");
  await founder(page);
  await expect(page.getByRole("heading", { name: /^(To pay on|Due since) 1 \w+: £\d+ to \d+ people$/ }).first()).toBeVisible(FIRST);
  await expect(page.getByRole("link", { name: "Affiliates" }).first()).toHaveAttribute("aria-current", "page");
  for (const { name, email } of [a, b]) {
    await expect(row(page, name)).toContainText(email);
    await expect(row(page, name)).toContainText(`${pounds(5)}`);
    await expect(row(page, name)).toContainText(/EXHBT [A-Z0-9]{6}/);
  }
  await expect(row(page, small.name)).toHaveCount(0);
  // Not ready on the 1st that has gone: there is nothing to press.
  await expect(row(page, soon.name).getByRole("button", { name: /I’ve paid/ })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Everyone with a link" }).last()).toContainText(small.name);
  await goodAtEveryWidth(page, "/admin/affiliates");

  // The other founder has the same page open, and presses second.
  const other = await browser.newContext();
  const theirs = await other.newPage();
  await founder(theirs);
  const paid = (who: { name: string }) => `I’ve paid them ${pounds(5)}, ${nameShown(who.name)}`;
  await expect(theirs.getByRole("button", { name: paid(a) })).toBeVisible(FIRST);

  // By keyboard. A slip is caught, and nothing has changed.
  const press = page.getByRole("button", { name: paid(a) }), asked = page.getByRole("alertdialog");
  await press.focus();
  await page.keyboard.press("Enter");
  await expect(asked).toContainText(`Mark ${pounds(5)} to ${nameShown(a.name)} as paid?`);
  await page.keyboard.press("Escape");
  await expect(asked).toBeHidden();
  await expect(press).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(asked).toContainText(/with the reference EXHBT/);
  await goodAtEveryWidth(page, "the question before Paid");
  await asked.getByRole("button", { name: "Mark as paid" }).click();
  await expect(row(page, a.name)).toHaveCount(0, FIRST);
  await expect(row(page, b.name)).toHaveCount(1);
  const said = page.getByRole("status").filter({ hasText: `${pounds(5)} to ${nameShown(a.name)} is marked as paid.` });
  await expect(said).toBeVisible();
  // The button has gone, so the focus is on the words.
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toContain("is marked as paid.");

  await theirs.getByRole("button", { name: paid(a) }).click();
  await theirs.getByRole("alertdialog").getByRole("button", { name: "Mark as paid" }).click();
  await expect(theirs.getByRole("alert").filter({ hasText: /marked these paid at/ })).toBeVisible(FIRST);
  await expect(row(theirs, a.name)).toHaveCount(0);

  // Pressed by mistake: it is undone, and due again.
  const undo = page.getByRole("button", { name: `Undo ${pounds(5)} to ${nameShown(a.name)}` });
  await undo.click();
  await expect(page.getByRole("status").filter({ hasText: "is no longer marked as paid." })).toBeVisible(FIRST);
  await expect(undo).toHaveCount(0);
  await expect(row(page, a.name)).toHaveCount(1);
  // Undone twice, from a page that was open all along.
  await theirs.getByRole("button", { name: `Undo ${pounds(5)} to ${nameShown(a.name)}` }).click();
  await expect(theirs.getByRole("alert").filter({ hasText: "Somebody has undone it already" })).toBeVisible(FIRST);
  await other.close();

  await page.getByRole("button", { name: paid(a) }).click();
  await asked.getByRole("button", { name: "Mark as paid" }).click();
  await expect(row(page, a.name)).toHaveCount(0, FIRST);
  await signIn(page, a.email);
  expect(await dev<{ mine: object }>(page)).toMatchObject({ mine: { pence: { paid: 5 * AFFILIATE_PENCE, ready: 0 }, payments: [{ students: 5 }] } });
});

test("sales a student can still cancel are named on the day, one press leaves them for the next 1st, and there they stay", async ({ page, browser }) => {
  test.setTimeout(240_000);
  // As on the 2nd of next month: five sales long ago, and two of the 22nd, whose students have until the 5th or the 6th.
  const t = new Date(), day = Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 2, 12), old = (days: number) => ((Date.now() - day) / DAY + days).toFixed(3);
  const on = (of: number) => new Date(of).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  const [until, next] = [on(day + 3 * DAY), on(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 2, 1))];
  const a = await affiliate(page, `&sales=${[130, 131, 100, 101, 70, 11, 11].map(old).join(",")}`, "hannah");
  // Four done and one that can still be cancelled: without it there would be too little to pay.
  const near = await affiliate(page, `&sales=${[130, 131, 100, 101, 11].map(old).join(",")}`, "near");
  await founder(page);
  await dev(page, `?day=${new Date(day).toISOString()}`);
  await page.goto("/admin/affiliates");
  await expect(page.getByText("Agree first which of you is doing this month’s.")).toBeVisible(FIRST);
  const whole = async () => {
    await expect(row(page, near.name)).toContainText(`${pounds(1)} of it can still be cancelled, until ${until}. Without it they’d be under ${pounds(5)} and wait a month.`, FIRST);
    await expect(row(page, near.name).getByRole("button", { name: `I’ve paid them ${pounds(5)}, ${nameShown(near.name)}` })).toBeVisible();
  };
  await whole();
  await expect(row(page, a.name)).toContainText(`${pounds(2)} can still be cancelled, until ${until}.`, FIRST);
  await expect(page.getByText(new RegExp(`of what’s due is for \\d+ students who can still change their mind, until ${until} at the latest\\.`))).toBeVisible();
  await expect(row(page, a.name).getByRole("button", { name: `I’ve paid them ${pounds(7)}, ${nameShown(a.name)}` })).toBeVisible();
  await goodAtEveryWidth(page, "/admin/affiliates, with sales that can still be cancelled");

  // The button says how much it leaves, and it is no more than that.
  const leave = page.getByRole("link", { name: new RegExp(`^Leave £\\d+ of it for ${next}$`) }), said = /£\d+/.exec((await leave.textContent())!)![0];
  await leave.click();
  await expect(row(page, a.name)).toContainText(`${pounds(2)} is left for ${next}.`, FIRST);
  await expect(page.getByText(new RegExp(`^${said} for \\d+ students who can still change their mind is left for ${next}\\.$`))).toBeVisible();
  await whole();
  await goodAtEveryWidth(page, "/admin/affiliates, with sales left for the next 1st");
  const press = row(page, a.name).getByRole("button", { name: `I’ve paid them ${pounds(5)}, ${nameShown(a.name)}` });
  await expect(press).toBeVisible();
  await page.getByRole("link", { name: "Put it back" }).click();
  await expect(row(page, a.name).getByRole("button", { name: `I’ve paid them ${pounds(7)}, ${nameShown(a.name)}` })).toBeVisible(FIRST);
  await leave.click();
  await press.click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Mark as paid" }).click();
  await expect(row(page, a.name)).toHaveCount(0, FIRST);

  // The other founder's plain list has nothing more of theirs to pay, and still has the one nobody has paid.
  const other = await browser.newContext(), theirs = await other.newPage();
  await founder(theirs);
  await dev(theirs, `?day=${new Date(day + 5 * DAY).toISOString()}`);
  await theirs.goto("/admin/affiliates");
  await expect(row(theirs, near.name)).toHaveCount(1, FIRST);
  await expect(row(theirs, a.name)).toHaveCount(0);
  await other.close();

  // Their own dashboard says the same: what was left is the next 1st's, too little by itself, and late for nothing.
  await signIn(page, a.email);
  await page.goto("/affiliates/dashboard");
  const payments = page.getByRole("region", { name: "Payments" });
  await expect(payments.getByRole("listitem").first()).toHaveText(`${next}Under ${pounds(5)}, so it waits${pounds(2)}`, FIRST);
  await expect(page.locator(".aff-states")).toContainText(`${pounds(5)} paid on ${on(day)}`);
  await expect(page.getByText(/due (now|since)/)).toHaveCount(0);
});

test("a sale Stripe doesn't answer for still counts as a student who paid, and isn't paid for yet", async ({ page }) => {
  const a = await affiliate(page, `&sales=${five},72:unanswered`, "quiet");
  await founder(page);
  await expect(page.getByText(/Stripe didn’t answer for/)).toBeVisible(FIRST);
  await expect(row(page, a.name)).toContainText(`${pounds(5)}`);
  const cells = page.getByRole("region", { name: "Everyone with a link" }).last().getByRole("row").filter({ hasText: a.name }).getByRole("cell");
  await expect(cells.nth(3)).toHaveText("6");
});

test("two students on one card, or many in a month, stand apart with the reason and a button of their own", async ({ page }) => {
  test.setTimeout(180_000);
  const card = await affiliate(page, "&sales=70:samecard,100:samecard,130,160,190", "card"), many = await affiliate(page, "&sales=80,80,80,80,80,80,80", "many");
  await founder(page);
  await expect(row(page, card.name)).toContainText("2 of their students paid with a card another of them used.", FIRST);
  await expect(row(page, many.name)).toContainText("7 students paid in one month.");
  // What there is to look at: each sale, with the account that paid.
  const see = row(page, card.name).getByText("See them");
  await see.focus();
  await page.keyboard.press("Enter");
  const table = row(page, card.name).getByRole("table");
  await expect(table.getByText("Card A, used twice or more")).toHaveCount(2);
  await expect(table.getByRole("link", { name: "Student 1" })).toHaveAttribute("href", /\/admin\/accounts\/dev-buyer/);
  await expect(page.locator("section").filter({ has: page.getByRole("heading", { name: "Look before you pay" }) })).toContainText(card.name);
  await goodAtEveryWidth(page, "a list with marks");
  await page.getByRole("button", { name: `I’ve paid them ${pounds(5)}, ${nameShown(card.name)}` }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Mark as paid" }).click();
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

test("somebody who has left can't be paused, on the list or from a page that was open before they went", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const gone = await affiliate(page, "&sales=100", "gone"), stays = await affiliate(page, `&sales=${five}`, "stays");
  const other = await browser.newContext(), theirs = await other.newPage();
  await founder(theirs);
  const stale = theirs.getByRole("button", { name: `Pause the link of ${nameShown(gone.name)}` });
  await expect(stale).toBeVisible(FIRST);
  await signIn(page, gone.email);
  await page.goto("/affiliates/dashboard");
  await page.getByRole("button", { name: "Close my link" }).click(FIRST);
  await expect(page.getByText("Your link is closed")).toBeVisible(FIRST);
  await stale.click();
  // Their last small payment is on the list, with nothing beside it that would hold it back.
  await expect(row(theirs, gone.name)).toContainText(pounds(1), FIRST);
  await expect(row(theirs, gone.name).getByRole("button", { name: /^Pause/ })).toHaveCount(0);
  await expect(theirs.getByRole("button", { name: new RegExp(`the link of ${nameShown(gone.name)}`) })).toHaveCount(0);
  await expect(row(theirs, stays.name).getByRole("button", { name: /^Pause/ })).toHaveCount(1);
  await page.reload();
  await expect(page.getByText("Your link is closed")).toBeVisible(FIRST);
  await other.close();
});

test("the row of somebody who left says truly what becomes of the rest: too little for now, or nothing at all", async ({ page }) => {
  test.setTimeout(180_000);
  // As on the 2nd of this month, which had begun when they left: four sales done, and one of the 22nd before it.
  const t = new Date(), day = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 2, 12), old = (days: number) => ((Date.now() - day) / DAY + days).toFixed(3);
  const until = new Date(day + 3 * DAY).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  expect(LEAST_PENCE).toBe(5 * AFFILIATE_PENCE);
  const leaves = async (sales: string, tag: string) => {
    const who = await affiliate(page, `&sales=${sales}`, tag);
    await page.goto("/affiliates/dashboard");
    await page.getByRole("button", { name: "Close my link" }).click(FIRST);
    await expect(page.getByText("Your link is closed")).toBeVisible(FIRST);
    return who;
  };
  const some = await leaves([130, 131, 100, 101, 11].map(old).join(","), "some");
  // And one whose only sale is of the 22nd of this month.
  const next = Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 2, 12), all = await leaves(((Date.now() - next) / DAY + 11).toFixed(3), "all");
  await founder(page);
  await dev(page, `?day=${new Date(day).toISOString()}`);
  await page.goto("/admin/affiliates");
  // Without that one there are twenty pounds, which they are paid on the next 1st.
  await expect(row(page, some.name)).toContainText(`${pounds(1)} of it can still be cancelled, until ${until}. Without it they’d be under ${pounds(5)} and wait a month.`, FIRST);
  await dev(page, `?day=${new Date(next).toISOString()}`);
  await page.reload();
  await expect(row(page, all.name)).toContainText(/£5 of it can still be cancelled, until \d+ \w+\. Without it there’d be nothing to pay\./, FIRST);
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
  // Asked again if the test's own server drops the line while it makes the page.
  await expect(async () => expect((await page.request.get("/affiliates", { maxRedirects: 0 })).status()).toBe(200)).toPass(FIRST);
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
