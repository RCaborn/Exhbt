import { expect, test, type Locator, type Page } from "@playwright/test";
import { AFFILIATE_PENCE, AFFILIATE_REWARD } from "../lib/entitlements";
import { DAYS_HELD, nameShown, ON_A_STUDENT_VISA } from "../lib/affiliates";
import { affiliate, dev, FIRST, fresh, goodAtEveryWidth, signIn, unique } from "./affiliates";
import { scriptsLate } from "./slow-line";

// An affiliate, from the form to their dashboard (decision 0062).

const pounds = (n: number) => `£${(n * AFFILIATE_PENCE) / 100}`;
const DAY = 86_400_000;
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
  await expect(page.locator(".aff-link").getByText(`exhbt.co.uk/with/${mine}`, { exact: true })).toBeVisible();
  // Once is enough, and the page for a stranger now leads here.
  await page.goto("/affiliates/join");
  await expect(page).toHaveURL(/\/affiliates\/dashboard$/, FIRST);
  await page.goto("/affiliates");
  await expect(page.getByRole("link", { name: "Open your dashboard" })).toBeVisible(FIRST);
});

test("on a slow line, a name typed and a box ticked before the form's script has come are kept, and the name is looked up", async ({ page }) => {
  test.setTimeout(180_000);
  await fresh(page);
  await signIn(page, `${unique("early")}@example.com`);
  const mine = unique("Sian").toLowerCase();
  const late = await scriptsLate(page);
  await page.goto("/affiliates/join", { waitUntil: "domcontentloaded" });
  await nameField(page).fill(mine.replace("sian", "Siân"));
  await page.getByRole("checkbox", { name: "I’m 18 or over" }).check();
  await late();
  await expect(page.locator("#aff-name-said")).toHaveText("It’s free. You can’t change it later.", FIRST);
  await expect(nameField(page)).toHaveValue(mine);
  await expect(page.getByRole("checkbox", { name: "I’m 18 or over" })).toBeChecked();
  await page.getByRole("checkbox", { name: "I’ll say it’s an ad" }).check();
  await page.getByRole("button", { name: "Make my link" }).click();
  await expect(page).toHaveURL(/\/affiliates\/dashboard$/, FIRST);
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
  await expect(p.locator(".aff-link").getByText(`exhbt.co.uk/with/${name}`, { exact: true })).toBeVisible();
  await plain.close();
});

test("the dashboard: what is paid, ready and waiting, the counts, the payments, and never who", async ({ page }) => {
  test.setTimeout(240_000);
  const { name, email } = await affiliate(page, "&sales=80:paid,70:paid,65:paid,60:paid,55:paid,100,99,98,97,96,95,94,2,1,1&opened=40&started=20");
  const lines = { paid: 5, ready: 7, waiting: 3 };
  await page.goto("/affiliates/dashboard");
  await expect(h1(page)).toHaveText(`${pounds(15)} earned`, FIRST);
  await expect(page.getByRole("img", { name: "15 students: 5 paid out, 7 ready, 3 processing" })).toBeVisible();
  const states = page.locator(".aff-states li");
  // On a day when what is processing will be ready by the next payment, the line says what the two come to.
  const ready = new RegExp(`^${pounds(lines.ready)} ready(, (paid on|due since)|\\. ${pounds(lines.ready + lines.waiting)} (is paid on|has been due since)) 1 `);
  await expect(states).toHaveText([new RegExp(`^${pounds(lines.paid)} paid on `), ready, `${pounds(lines.waiting)} processing, which takes ${DAYS_HELD} days`]);
  await expect(page.getByRole("heading", { name: /^15 students since / })).toBeVisible();
  const table = page.getByRole("table", { name: "Students who paid, by week" });
  const counted = (await table.locator("tbody td").allInnerTexts()).reduce((s, n) => s + Number(n), 0);
  expect(counted).toBe(15);
  await expect(page.locator(".aff-path > div")).toHaveText([/Opened your link\s*40/, /Started an exhbt or a roadmap\s*20/, /Made an account\s*15/, /Paid for a year\s*15/]);
  await expect(page.getByText("You see how many. You never see who.")).toBeVisible();
  await expect(page.getByText(new RegExp(`(${lines.ready}|${lines.ready + lines.waiting}) students, (to come|due now)\\. We’ll email you to ask which account to pay it into\\.`))).toBeVisible();
  await expect(page.getByText(/5 students, by bank transfer. The reference was EXHBT/)).toBeVisible();
  expect(await page.content()).not.toContain("dev-buyer");

  // What they share: their link, a few of the kit's pictures with it on, and a QR code.
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`https://exhbt.co.uk/with/${name}`);
  await expect(page.locator(".aff-few .aff-pic")).toHaveCount(4);
  for (const pic of await page.locator(".aff-few .aff-pic").all()) await expect(pic).toHaveText(`exhbt.co.uk/with/${name}`);
  await expect(page.getByRole("link", { name: "Open the kit" })).toHaveAttribute("href", "/affiliates/kit");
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
  const res = await page.request.get("/affiliates/picture?of=qr", FIRST);
  expect(res.headers()).toMatchObject({ "content-type": "image/png", "cache-control": expect.stringContaining("no-store") });
  const png = await res.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1080]);
  await goodAtEveryWidth(page, "/affiliates/dashboard");

  // Nobody else has it: a stranger is sent to log in, and has no code of it.
  await fresh(page);
  await page.goto("/affiliates/dashboard");
  await expect(page).toHaveURL(/\/login\?next=/, FIRST);
  expect((await page.request.get("/affiliates/picture?of=qr")).status()).toBe(404);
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

test("before the day the dashboard says what part of the payment may wait, and nothing when none may", async ({ page }) => {
  test.setTimeout(180_000);
  // As on the 30th or so, two days before a 1st: five sales processed this month that nobody can cancel now, and five whose students have until after that 1st.
  const t = new Date(), the1st = Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 1), day = the1st - 2 * DAY + DAY / 2, old = (days: number) => ((Date.now() - day) / DAY + days).toFixed(3);
  const on = (of: number) => new Date(of).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  await affiliate(page, `&sales=${[22, 21, 20, 19, 18, 8, 8, 8, 8, 8].map(old).join(",")}`);
  await dev(page, `?day=${new Date(day).toISOString()}`);
  await page.goto("/affiliates/dashboard");
  const waits = page.getByText(/change their mind/);
  await expect(waits).toHaveText(`${pounds(5)} of the ${pounds(10)} due on ${on(the1st)} is for students who can still change their mind, so that part may wait until ${on(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 2, 1))}.`, FIRST);
  await expect(page.locator(".aff-states li")).toHaveText([`${pounds(10)} ready, paid on ${on(the1st)}`]);
  await expect(page.getByRole("region", { name: "Payments" }).getByRole("listitem")).toContainText([`${on(the1st)}10 students, to come.`]);
  await goodAtEveryWidth(page, "a dashboard with a part that may wait");
  // A week into the month nobody can cancel any more.
  await dev(page, `?day=${new Date(the1st + 8 * DAY).toISOString()}`);
  await page.reload();
  await expect(page.locator(".aff-states li")).toHaveText([`${pounds(10)} ready, due since ${on(the1st)}`], FIRST);
  await expect(waits).toHaveCount(0);
});

/** How much of an element is drawn in anything but the page's own ground, from 0 to 1, as it stands on the screen. */
async function inked(page: Page, what: Locator): Promise<number> {
  const png = (await what.screenshot()).toString("base64");
  return page.evaluate(async (data) => {
    const ground = Object.assign(document.createElement("i"), { style: "position:fixed;background:Canvas;forced-color-adjust:none" });
    document.body.append(ground);
    const [r, g, b] = getComputedStyle(ground).backgroundColor.match(/\d+/g)!.map(Number);
    ground.remove();
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))]));
    const c = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
    c.drawImage(bitmap, 0, 0);
    const px = c.getImageData(0, 0, bitmap.width, bitmap.height).data;
    let on = 0;
    for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i]! - r!) + Math.abs(px[i + 1]! - g!) + Math.abs(px[i + 2]! - b!) > 90) on++;
    return on / (px.length / 4);
  }, png);
}

test("in the reader's own colours every coin, dot and bar is still drawn, and the three kinds are told apart", async ({ page }) => {
  test.setTimeout(180_000);
  await affiliate(page, "&sales=40:paid,39,1&opened=20&started=10");
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ forcedColors: "active", colorScheme, reducedMotion: "reduce" });
    await page.goto("/affiliates/dashboard");
    await expect(page.locator(".aff-coins i")).toHaveCount(3, FIRST);
    for (const where of [".aff-coins i", ".aff-weeks i"]) {
      const [paid, ready, waiting] = await Promise.all(["paid", "ready", "waiting"].map((is) => inked(page, page.locator(`${where}[data-is="${is}"]`))));
      // A circle fills 0.79 of its square. An edge alone is there, and a full middle is more than an edge.
      expect(paid, `${where}, ${colorScheme}`).toBeGreaterThan(0.7);
      expect(ready, `${where}, ${colorScheme}`).toBeLessThan(paid! - 0.1);
      expect(ready, `${where}, ${colorScheme}`).toBeGreaterThan(waiting! + 0.1);
      expect(waiting, `${where}, ${colorScheme}`).toBeGreaterThan(0.1);
    }
    for (const bar of await page.locator(".aff-path u").all()) expect(await inked(page, bar), colorScheme).toBeGreaterThan(0.8);
  }
  // More than eight in a week are a bar.
  await dev(page, "?sales=39,39,39,39,39,39,39,39");
  await page.reload();
  await expect(page.locator(".aff-weeks u").first()).toBeVisible(FIRST);
  for (const bar of await page.locator(".aff-weeks u").all()) expect(await inked(page, bar)).toBeGreaterThan(0.8);
});

test("with letters at twice their size the dashboard keeps to a narrow phone, every button whole", async ({ page }) => {
  await affiliate(page, "&sales=80:paid,70:paid,100,99,98,97,96,1&opened=40&started=20", "durham-physics");
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/affiliates/dashboard");
  const buttons = page.locator(".aff-link .astryx-button"), sizes = () => buttons.evaluateAll((all) => all.map((b) => Math.round(b.getBoundingClientRect().height)));
  await expect(buttons).toHaveCount(3, FIRST);
  // What of the dashboard passes the screen's edge. The site's bar at the top is every page's, and isn't asked here.
  const over = () => page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => !e.closest("header, nav, .sr-only") && e.getBoundingClientRect().right > innerWidth + 1).map((e) => `${e.tagName}.${e.getAttribute("class")}: ${e.textContent!.slice(0, 40)}`));
  expect(await over()).toEqual([]);
  // At their own size each is one line, as tall as any other of the site's buttons.
  const open = await page.getByRole("link", { name: "Open the kit" }).evaluate((b) => Math.round(b.getBoundingClientRect().height));
  expect(await sizes()).toEqual([open, open, open]);
  await page.addStyleTag({ content: "html { font-size: 32px !important }" });
  await expect.poll(async () => (await sizes())[0]).toBeGreaterThan(open);
  expect(await over()).toEqual([]);
  // Cut is what clips its own words.
  const cut = await page.locator(".aff-link .astryx-button *:not([role=status])").evaluateAll((all) => all.filter((e) => getComputedStyle(e).overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
  expect(cut).toEqual([]);
  const box = (await page.locator(".aff-link").boundingBox())!;
  for (const b of await buttons.all()) expect((await b.boundingBox())!.x + (await b.boundingBox())!.width).toBeLessThanOrEqual(box.x + box.width);
  // And with the word that comes beside the first once it is pressed.
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => {} } }));
  await buttons.first().click();
  const said = (await page.locator(".aff-link").getByText("Copied", { exact: true }).boundingBox())!;
  expect(said.x + said.width).toBeLessThanOrEqual(box.x + box.width);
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
