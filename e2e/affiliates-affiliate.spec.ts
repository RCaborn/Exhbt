import { expect, test, type Page } from "@playwright/test";
import { AFFILIATE_PENCE, AFFILIATE_REWARD } from "../lib/entitlements";
import { nameShown, ON_A_STUDENT_VISA } from "../lib/affiliates";
import { affiliate, dev, FIRST, fresh, goodAtEveryWidth, signIn, unique } from "./affiliates";

// An affiliate, from the form to their dashboard (decision 0062).

const pounds = (n: number) => `£${(n * AFFILIATE_PENCE) / 100}`;
const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
const nameField = (page: Page) => page.getByRole("textbox", { name: "Your name in the link" });

test("joining by keyboard: the name is looked up as they type, each thing left out is named, and their link is there", async ({ page }) => {
  test.setTimeout(240_000);
  const { name: had } = await affiliate(page);
  await fresh(page);
  await signIn(page, `${unique("new")}@example.com`);
  // With no link yet, the dashboard is the form.
  await page.goto("/affiliates/dashboard");
  await expect(page).toHaveURL(/\/affiliates\/join$/, FIRST);
  const said = page.locator("#aff-name-said");
  await expect(said).toContainText("Your name, or your society’s.");
  await expect(page.getByText(`We pay ${AFFILIATE_REWARD} into your UK bank account`)).toBeVisible();
  await nameField(page).focus();
  await page.keyboard.type("Jo");
  await expect(said).toHaveText("At least 3 letters");
  await nameField(page).fill(had);
  await expect(said).toHaveText("Somebody has that one");
  await nameField(page).fill("leeds-uni");
  await expect(said).toHaveText("Use your own name, or your society’s");
  await nameField(page).fill("exhbt");
  await expect(said).not.toContainText("It’s free");
  await goodAtEveryWidth(page, "/affiliates/join");
  // Typed as people write a name, and it's a link's name at once.
  const mine = unique("Leeds Phys").toLowerCase().replace(/ /g, "-");
  await nameField(page).fill(mine.replace("-", " ").toUpperCase());
  await expect(nameField(page)).toHaveValue(mine);
  await expect(said).toHaveText("It’s free. You can’t change it later.");

  const make = page.getByRole("button", { name: "Make my link" });
  await make.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Tick that you’re 18 or over.")).toBeVisible(FIRST);
  await expect(nameField(page)).toHaveValue(mine);
  await page.getByRole("checkbox", { name: "I’m 18 or over" }).focus();
  await page.keyboard.press("Space");
  await make.click();
  await expect(page.getByText("Tick that you’ll say it’s an ad.")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "I’m 18 or over" })).toBeChecked();
  await page.getByRole("checkbox", { name: "I’ll say it’s an ad" }).check();
  await make.click();
  await expect(page).toHaveURL(/\/affiliates\/dashboard$/, FIRST);
  await expect(h1(page)).toHaveText("Share your link");
  await expect(page.getByText(`exhbt.co.uk/with/${mine}`, { exact: true })).toBeVisible();
  // Once is enough, and the page for a stranger now leads here.
  await page.goto("/affiliates/join");
  await expect(page).toHaveURL(/\/affiliates\/dashboard$/, FIRST);
  await page.goto("/affiliates");
  await expect(page.getByRole("link", { name: "Open your dashboard" })).toBeVisible(FIRST);
});

test("a name gone since they looked puts the cursor back in the field; on a Student visa nobody can join", async ({ page }) => {
  const { name: had } = await affiliate(page);
  await fresh(page);
  await signIn(page, `${unique("visa")}@example.com`);
  await page.goto("/affiliates/join");
  await expect(page.locator("#aff-name-said")).toContainText("Your name", FIRST);
  await page.getByRole("checkbox", { name: "I’m 18 or over" }).check(FIRST);
  await page.getByRole("checkbox", { name: "I’ll say it’s an ad" }).check();
  const make = page.getByRole("button", { name: "Make my link" });
  await make.click();
  await expect(nameField(page)).toBeFocused();
  await expect(nameField(page)).toHaveAttribute("aria-invalid", "true");
  await nameField(page).fill(had);
  await make.click();
  await expect(page.locator("#aff-name-said")).toHaveText("Somebody has that one");
  await expect(nameField(page)).toBeFocused();

  await page.getByRole("checkbox", { name: "I’m on a Student visa" }).check();
  await expect(page.getByText(ON_A_STUDENT_VISA)).toBeVisible();
  await expect(make).toHaveCount(0);
  await page.getByRole("checkbox", { name: "I’m on a Student visa" }).uncheck();
  await expect(make).toBeVisible();
  expect(await dev<{ mine: object | null }>(page)).toMatchObject({ mine: null });
});

test("without a script the form still joins", async ({ browser, page }) => {
  await fresh(page);
  await signIn(page, `${unique("plain")}@example.com`);
  const plain = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState() });
  const p = await plain.newPage(), name = unique("plain");
  await p.goto("/affiliates/join");
  await nameField(p).fill(name, FIRST);
  await p.getByRole("checkbox", { name: "I’m 18 or over" }).check();
  await p.getByRole("checkbox", { name: "I’ll say it’s an ad" }).check();
  await p.getByRole("button", { name: "Make my link" }).click();
  await expect(p).toHaveURL(/\/affiliates\/dashboard$/, FIRST);
  await expect(p.getByText(`exhbt.co.uk/with/${name}`, { exact: true })).toBeVisible();
  await plain.close();
});

test("the dashboard: what is paid, ready and waiting, the counts, the payments, and never who", async ({ page }) => {
  test.setTimeout(240_000);
  const { name, email } = await affiliate(page, "&sales=80:paid,70:paid,65:paid,60:paid,55:paid,100,99,98,97,96,95,94,2,1,1&opened=40&started=20");
  const lines = { paid: 5, ready: 7, waiting: 3 };
  await page.goto("/affiliates/dashboard");
  await expect(h1(page)).toHaveText(`${pounds(15)} earned`, FIRST);
  await expect(page.getByRole("img", { name: "15 students: 5 paid out, 7 ready, 3 in their first 30 days" })).toBeVisible();
  const states = page.locator(".aff-states li");
  await expect(states).toHaveText([new RegExp(`^${pounds(lines.paid)} paid on `), new RegExp(`^${pounds(lines.ready)} ready, (paid on|due since) 1 `), `${pounds(lines.waiting)} waiting for day 30`]);
  await expect(page.getByRole("heading", { name: /^15 students since / })).toBeVisible();
  const table = page.getByRole("table", { name: "Students who paid, by week" });
  const counted = (await table.locator("tbody td").allInnerTexts()).reduce((s, n) => s + Number(n), 0);
  expect(counted).toBe(15);
  await expect(page.locator(".aff-path > div")).toHaveText([/Opened your link\s*40/, /Started an exhbt\s*20/, /Made an account\s*15/, /Paid for a year\s*15/]);
  await expect(page.getByText("You see how many. You never see who.")).toBeVisible();
  await expect(page.getByText(new RegExp(`${lines.ready} students, (to come|due now)\\. We’ll email you to ask which account to pay it into\\.`))).toBeVisible();
  await expect(page.getByText(/5 students, by bank transfer. The reference was EXHBT/)).toBeVisible();
  expect(await page.content()).not.toContain("dev-buyer");

  // What they share: a picture that is theirs, a QR code, and words that start with Ad.
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`https://exhbt.co.uk/with/${name}`);
  await page.getByRole("button", { name: "Copy the words for a post" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(new RegExp(`^Ad\\. .* I get ${AFFILIATE_REWARD} .*/with/${name}$`));
  await expect(page.getByRole("img", { name: `QR code for exhbt.co.uk/with/${name}, with Ad above it` })).toBeVisible();
  // The code they print has "Ad" over it: ink in the corner that a bare code leaves white.
  const inTheCorner = await page.evaluate(async () => {
    const img = new Image();
    img.src = "/affiliates/picture?of=qr";
    await img.decode();
    const c = Object.assign(document.createElement("canvas"), { width: 1080, height: 1080 }).getContext("2d")!;
    c.drawImage(img, 0, 0);
    const { data } = c.getImageData(0, 0, 1080, 95);
    return data.filter((v, i) => i % 4 === 0 && v < 60).length;
  });
  expect(inTheCorner).toBeGreaterThan(1500);
  for (const of of ["", "?of=qr"]) {
    const res = await page.request.get(`/affiliates/picture${of}`, FIRST);
    expect(res.headers()).toMatchObject({ "content-type": "image/png", "cache-control": expect.stringContaining("no-store") });
    const png = await res.body();
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1080]);
  }
  await goodAtEveryWidth(page, "/affiliates/dashboard");

  // Nobody else has it: a stranger is sent to log in, and has no picture of it.
  await fresh(page);
  await page.goto("/affiliates/dashboard");
  await expect(page).toHaveURL(/\/login\?next=/, FIRST);
  expect((await page.request.get("/affiliates/picture")).status()).toBe(404);
  await signIn(page, email);

  // Closing it, and opening it again.
  await page.goto("/affiliates/dashboard");
  await page.getByRole("button", { name: "Close my link" }).click();
  await expect(page.getByText("Your link is closed")).toBeVisible(FIRST);
  await expect(page.getByRole("button", { name: "Copy link" })).toHaveCount(0);
  await expect(h1(page)).toHaveText(`${pounds(15)} earned`);
  await goodAtEveryWidth(page, "a closed link's dashboard");
  await page.getByRole("button", { name: "Open my link again" }).click();
  await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible(FIRST);
});

test("with nobody yet, there is a link to share and no empty chart, and a closed link says nothing of earning", async ({ page }) => {
  const { name } = await affiliate(page);
  await page.goto("/affiliates/dashboard");
  await expect(h1(page)).toHaveText("Share your link");
  await expect(page.getByRole("heading", { name: /since|From your link|Payments/ })).toHaveCount(0);
  expect(nameShown(name)).toMatch(/^Maya/);
  await goodAtEveryWidth(page, "an empty dashboard");
  const earns = page.getByText(`You get ${AFFILIATE_REWARD} for each new student`);
  await expect(earns).toBeVisible();
  await page.getByRole("button", { name: "Close my link" }).click();
  await expect(page.getByText("Your link is closed")).toBeVisible(FIRST);
  await expect(earns).toHaveCount(0);
});
