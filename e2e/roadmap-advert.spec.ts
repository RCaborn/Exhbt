import { expect, test, type Page } from "@playwright/test";
import { nameShown } from "../lib/affiliates";
import { affiliate, FIRST, fresh, goodAtEveryWidth, signIn, unique } from "./affiliates";
import { ADVERT, ADVERT_LAST, ADVERT_TITLE } from "./advert";
import { buildRoadmap, expectStep, waitForBuilder, waitForResult } from "./helpers";
import { scriptsLate } from "./slow-line";

// The builder's first step takes a job's whole advert (decision 0065), and whoever sent somebody to it goes on with them, through
// the roadmap and its email, to the account (decision 0062).

const job = (page: Page) => page.getByRole("textbox", { name: /^The job you want/ });
const advert = (page: Page) => page.getByRole("textbox", { name: "Its advert, if you have one" });
const said = (page: Page) => page.locator("#main form").getByRole("status").filter({ hasText: /\S/ });
const go = (page: Page) => page.getByRole("button", { name: "Continue" }).click();

/** Pastes as a person does, from the clipboard. */
async function paste(page: Page, into: ReturnType<typeof job>, text: string) {
  await page.evaluate((t) => navigator.clipboard.writeText(t), text);
  await into.focus();
  await page.keyboard.press("ControlOrMeta+V");
}
async function open(page: Page, path = "/roadmap/new") {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(path);
  await waitForBuilder(page);
}
/** The two steps after the job, with nothing in them but what is needed. */
async function rest(page: Page) {
  await expectStep(page, 2);
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expectStep(page, 3);
  await page.getByLabel("Recently graduated").check();
  await page.locator("#education").fill("BSc Data Science, University of Example, 2026. Expected 2:1.");
  await page.getByRole("button", { name: /See my roadmap/ }).click();
  await waitForResult(page);
}
/** What the stand-in says of the advert it was sent (lib/ai/roadmap.ts). */
const arrived = (page: Page) => page.getByText(/The advert sent has/);

for (const [device, viewport] of [["a phone", { width: 390, height: 844 }], ["a laptop", { width: 1440, height: 900 }]] as const) {
  test(`on ${device}, an advert pasted into the first box goes to its own, names the job, and reaches the AI to its last line`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize(viewport);
    await open(page);
    await expect(page.getByRole("heading", { name: "What job do you want?" })).toBeVisible();
    await paste(page, job(page), ADVERT);
    await expect(advert(page)).toHaveValue(ADVERT);
    await expect(job(page)).toHaveValue(ADVERT_TITLE);
    await expect(said(page)).toHaveText("We put the advert in the box below, and took the job from its first line.");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await go(page);
    await rest(page);
    await expect(arrived(page)).toContainText(`The advert sent has ${ADVERT.length} characters and ends “- ${ADVERT_LAST}”`);
  });
}

test("a roadmap with no advert says nothing of one, and a job's name pasted in stays where it was put", async ({ page }) => {
  test.setTimeout(180_000);
  await open(page);
  await paste(page, job(page), "Junior data analyst in the NHS");
  await expect(job(page)).toHaveValue("Junior data analyst in the NHS");
  await expect(advert(page)).toHaveValue("");
  await expect(said(page)).toHaveCount(0);
  await go(page);
  await rest(page);
  await expect(page.getByText(/placeholder content/)).toBeVisible();
  await expect(arrived(page)).toHaveCount(0);
});

test("a name somebody typed is never changed, a name taken from an advert goes with it, and one pasted into its own box names the job", async ({ page }) => {
  await open(page);
  // Typed first: kept, in both boxes.
  await job(page).fill("Analyst at a hospital");
  await paste(page, job(page), ADVERT);
  await expect(job(page)).toHaveValue("Analyst at a hospital");
  await expect(advert(page)).toHaveValue(ADVERT);
  await expect(said(page)).toHaveText("We put the advert in the box below.");
  await advert(page).fill("");
  await paste(page, advert(page), ADVERT);
  await expect(advert(page)).toHaveValue(ADVERT);
  await expect(job(page)).toHaveValue("Analyst at a hospital");

  // Nothing typed: its first line, and another advert brings its own.
  await advert(page).fill("");
  await job(page).fill("");
  await paste(page, advert(page), ADVERT);
  await expect(job(page)).toHaveValue(ADVERT_TITLE);
  await expect(said(page)).toHaveText("We took the job from the advert’s first line.");
  await paste(page, job(page), "Museum assistant\nLeeds\nYou like people.");
  await expect(job(page)).toHaveValue("Museum assistant");
  await expect(advert(page)).toHaveValue("Museum assistant\nLeeds\nYou like people.");
  await expect(said(page)).toHaveText("We put the new advert in the box below, in place of the last one, and took the job from its first line.");
  // A second piece under the first adds to it, and changes no name.
  await paste(page, advert(page), "\nPortering\nTill work");
  await expect(advert(page)).toHaveValue("Museum assistant\nLeeds\nYou like people.\nPortering\nTill work");
  await expect(job(page)).toHaveValue("Museum assistant");

  // No first line that could be a name: it asks for one, and doesn't go on without.
  await job(page).fill("");
  await paste(page, job(page), `${"We are looking for somebody who likes numbers and people. ".repeat(3)}\nSQL`);
  await expect(job(page)).toHaveValue("");
  await expect(said(page)).toContainText("Now type the job here.");
  await go(page);
  await expect(job(page)).toHaveAccessibleDescription(/Describe the job you want\./);
  await expectStep(page, 1);
});

test("on a slow line, what is typed or pasted before the page's script has come is kept, and an advert then names its job", async ({ page }) => {
  test.setTimeout(240_000);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  /** The page as it stands with no script yet, `put` into it, and then its script. */
  const early = async (put: () => Promise<unknown>) => {
    const late = await scriptsLate(page);
    await page.goto("/roadmap/new", { waitUntil: "domcontentloaded" });
    await put();
    await late();
    await waitForBuilder(page);
  };
  await early(() => paste(page, advert(page), ADVERT));
  await expect(advert(page)).toHaveValue(ADVERT);
  await expect(job(page)).toHaveValue(ADVERT_TITLE);
  await expect(said(page)).toHaveText("We took the job from the advert’s first line.");
  // Both boxes: the name somebody typed stays theirs, whichever box is read first.
  await early(async () => {
    await job(page).pressSequentially("Analyst at a hospital");
    await paste(page, advert(page), ADVERT);
  });
  await expect(advert(page)).toHaveValue(ADVERT);
  await expect(job(page)).toHaveValue("Analyst at a hospital");
  // The whole advert in the job's box, where most people paste first.
  await early(() => paste(page, job(page), ADVERT));
  await expect(advert(page)).toHaveValue(ADVERT);
  await expect(job(page)).toHaveValue(ADVERT_TITLE);
  // And it goes on from there as it would have.
  await go(page);
  await rest(page);
  await expect(arrived(page)).toContainText(`The advert sent has ${ADVERT.length} characters`);
});

test("on a phone, See my roadmap says why it can't, where somebody can see it: a question left out, and an allowance used up", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 664 });
  await fresh(page, "off");
  await signIn(page, `${unique("again")}@example.com`);
  const last = async () => {
    await open(page, "/roadmap/new?role=Data+analyst");
    await page.getByText("Paste", { exact: true }).click();
    await page.locator("#cvPaste").fill("Sam Example\nBSc Data Science, University of Example, 2026.\nRan the till at a bakery for two years.");
    await go(page);
    await expectStep(page, 3);
  };
  const see = page.getByRole("button", { name: /See my roadmap/ });
  await last();
  // With a CV nothing else has to be typed, so the button is what they see, and the question left out is above the screen.
  await see.scrollIntoViewIfNeeded();
  await see.click();
  const why = page.getByText("Choose the option closest to where you are now.").locator("visible=true").first();
  await expect(why).toBeInViewport();
  await expect(page.locator('input[name="situation"]').first()).toBeFocused();
  await page.getByLabel("Recently graduated").check();
  await see.click();
  await waitForResult(page);
  // Free has one a month.
  await last();
  await page.getByLabel("Recently graduated").check();
  await see.scrollIntoViewIfNeeded();
  await see.click();
  await expect(page.locator("#main form").getByRole("alert").filter({ hasText: /\S/ }).first()).toBeInViewport({ ratio: 0.9 });
});

test("over the limit nothing is cut: the box says by how much and what to leave out, and Continue stops there", async ({ page }) => {
  test.setTimeout(180_000);
  await open(page);
  await job(page).fill("Data analyst");
  const long = `${ADVERT}\n`.repeat(3).trim();
  await paste(page, advert(page), long);
  await expect(advert(page)).toHaveValue(long);
  const by = (long.length - 8_000).toLocaleString("en-GB");
  // Before Continue is pressed.
  await expect(advert(page)).toHaveAccessibleDescription(new RegExp(`Keep this to 8,000 characters or fewer\\. It’s ${by} over, so leave out the parts about the company\\.`));
  await go(page);
  await expectStep(page, 1);
  await expect(advert(page)).toBeFocused();
  await goodAtEveryWidth(page, "the first step with an advert over its limit");
  // Shortened, the message goes and so does the step.
  await advert(page).fill(long.slice(0, 8_000));
  await expect(advert(page)).not.toHaveAttribute("aria-invalid", "true");
  await go(page);
  await expectStep(page, 2);

  // The CV, the same.
  await page.getByText("Paste", { exact: true }).click();
  const cv = "Ran the till and counted the stock. ".repeat(600).trim();
  await paste(page, page.locator("#cvPaste"), cv);
  await expect(page.locator("#cvPaste")).toHaveValue(cv);
  await expect(page.locator("#cvPaste")).toHaveAccessibleDescription(new RegExp(`Keep your CV to 20,000 characters or fewer\\. It’s ${(cv.length - 20_000).toLocaleString("en-GB")} over`));
  await go(page);
  await expectStep(page, 2);
});

test("an advert the server turns back says how much it is over only while it is", async ({ page }) => {
  await open(page);
  await job(page).fill("Data analyst");
  await go(page);
  await expectStep(page, 2);
  // Back, too much pasted, and on again by the browser's own button: no Continue was there to stop it.
  await page.goBack();
  await expectStep(page, 1);
  await advert(page).fill("x".repeat(8_005));
  await page.goForward();
  await expectStep(page, 2);
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.getByLabel("Recently graduated").check();
  await page.locator("#education").fill("BSc Data Science, University of Example, 2026.");
  await page.getByRole("button", { name: /See my roadmap/ }).click();
  await expectStep(page, 1);
  await expect(advert(page)).toHaveAccessibleDescription(/It’s 5 over/);
  await advert(page).fill("x".repeat(8_000));
  await expect(advert(page)).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText(/It’s 5 over/)).toHaveCount(0);
});

test("a link where an advert or a job should be is said to be no use, and stops there", async ({ page }) => {
  await open(page);
  const link = "https://www.jobs.example/view/4012345678?ref=share";
  await paste(page, job(page), link);
  await expect(job(page)).toHaveAccessibleDescription(/We can’t open a link\. Type the job instead\./);
  await go(page);
  await expect(job(page)).toBeFocused();
  await expectStep(page, 1);
  await job(page).fill("Data analyst");
  await paste(page, advert(page), link);
  await expect(advert(page)).toHaveAccessibleDescription(/We can’t open a link\. Paste the advert’s words instead\./);
  await go(page);
  await expect(advert(page)).toBeFocused();
  await expectStep(page, 1);
  // What a phone's share button gives, the title with the link under it, is no advert either.
  await advert(page).fill(`Data analyst, Marlowe Bay Hospitals\n${link}`);
  await expect(advert(page)).toHaveAccessibleDescription(/We can’t open a link\. Paste the advert’s words instead\./);
  await go(page);
  await expectStep(page, 1);
  // The advert's words with a link among them are its words.
  await advert(page).fill(`${ADVERT}\nApply at ${link}`);
  await go(page);
  await expectStep(page, 2);
});

test("a piece of the same advert put in its place keeps the job, and another advert that names none says the job went", async ({ page }) => {
  await open(page);
  const over = (text: string) => advert(page).focus().then(() => page.keyboard.press("ControlOrMeta+A")).then(() => paste(page, advert(page), text));
  await paste(page, job(page), ADVERT);
  const piece = ADVERT.slice(ADVERT.indexOf("What we’re looking for"));
  await over(piece);
  await expect(advert(page)).toHaveValue(piece);
  await expect(job(page)).toHaveValue(ADVERT_TITLE);
  await over(`${"We are looking for somebody who likes numbers and people. ".repeat(3)}\nSQL`);
  await expect(job(page)).toHaveValue("");
  await expect(said(page)).toHaveText("We took out the last advert’s job. Now type this one’s.");
});

test("a CV that is uploaded is not cut either: all of it is kept, the page says how much is over, and Continue opens its words", async ({ page }) => {
  await open(page, "/roadmap/new?role=Data+analyst");
  const cv = `Sam Example\nBSc Data Science, University of Example, 2026.\n${"Worked in a team at the university and managed the data for a project.\n".repeat(330)}Taught SQL to the whole society`;
  await page.locator("#cvFile").setInputFiles({ name: "cv.txt", mimeType: "text/plain", buffer: Buffer.from(cv) });
  await expect(page.locator("#cv-status")).toContainText("from cv.txt");
  await expect(page.locator("#cvPaste")).toHaveValue(cv);
  const over = `It’s ${(cv.length - 20_000).toLocaleString("en-GB")} over, so keep the most relevant parts.`;
  // The page says it once under the box, and once more in a region for screen readers.
  await expect(page.locator("#main form").getByText(over).locator("visible=true")).toHaveCount(1);
  await go(page);
  await expect(page.locator("#cvPaste")).toBeFocused();
  await expect(page.locator("#cvPaste")).toHaveAccessibleDescription(new RegExp(over));
  await expectStep(page, 2);
});

test("a job in the address opens the CV step, whole, and one too long for its box opens the first step and says so", async ({ page }) => {
  await open(page, `/roadmap/new?role=${"Analyst ".repeat(30).trim().replaceAll(" ", "+")}`);
  await expectStep(page, 2);
  await page.getByRole("button", { name: /Back/ }).click();
  await expect(job(page)).toHaveValue("Analyst ".repeat(30).trim());
  await open(page, `/roadmap/new?role=${"Analyst+".repeat(50)}`);
  await expectStep(page, 1);
  await expect(job(page)).toHaveValue("Analyst ".repeat(50).trim());
  await expect(job(page)).toHaveAccessibleDescription(/It’s 99 over\./);
});

test("a roadmap for a different job starts with no advert, and a job too long for it is kept and told so", async ({ page }) => {
  test.setTimeout(240_000);
  await page.request.get(`/auth/dev?email=${unique("newjob")}@example.com&next=/account`, { maxRedirects: 0 });
  await page.request.get("/dev/plan?plan=premium", { maxRedirects: 0 }); // Free has one roadmap a month, and this makes two.
  await open(page);
  await paste(page, job(page), ADVERT);
  await go(page);
  await rest(page);
  await expect(arrived(page)).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").pop()!;

  await page.goto(`/roadmap/new?from=${id}`);
  await waitForBuilder(page);
  await expect(page.locator("#education")).toHaveValue(/BSc Data Science/);
  await expect(advert(page)).toHaveValue("");

  await page.goto("/roadmap");
  await waitForBuilder(page);
  const other = page.getByLabel("The new job you want"), long = "Museum assistant ".repeat(20).trim();
  await other.fill(long);
  await page.getByRole("button", { name: "Build this roadmap" }).click();
  await expect(page.getByText("Keep this to 300 characters or fewer. It’s 39 over.")).toBeVisible();
  await expect(other).toHaveValue(long);
  await other.fill("Museum assistant");
  await page.getByRole("button", { name: "Build this roadmap" }).click();
  await waitForResult(page);
  await expect(arrived(page)).toHaveCount(0);
  // The account's own download has the advert it gave, with the rest of its answers.
  expect(await (await page.request.get("/api/account/export")).text()).toContain(ADVERT_LAST);
});

test.describe("The ads page's one field", () => {
  const start = (page: Page) => page.getByRole("textbox", { name: "Describe the job you want" });
  const build = (page: Page) => page.getByRole("button", { name: "Build your roadmap" }).click();
  const ads = "/start?utm_source=tiktok&utm_campaign=jan&other=1&with=maya-o";

  for (const [device, viewport] of [["a phone", { width: 390, height: 844 }], ["a laptop", { width: 1440, height: 900 }]] as const) {
    test(`on ${device}, a whole advert pasted there is in the advert's own box, to its last line, and the ad and the sender come with it`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.goto(ads);
      await expect(page.locator('input[name="utm_source"]')).toHaveValue("tiktok");
      await paste(page, start(page), ADVERT);
      await build(page);
      await page.waitForURL(/\/roadmap\/new/);
      await waitForBuilder(page);
      await expectStep(page, 1);
      await expect(advert(page)).toHaveValue(ADVERT);
      await expect(job(page)).toHaveValue(ADVERT_TITLE);
      await expect(said(page)).toHaveText("We put the advert in the box below, and took the job from its first line.");
      // Nothing of the advert stays in the address, and what does is what they came with.
      const at = new URL(page.url());
      expect([Object.fromEntries(at.searchParams), at.hash]).toEqual([{ utm_source: "tiktok", utm_campaign: "jan", with: "maya-o" }, ""]);
      await go(page);
      await expectStep(page, 2);
    });
  }

  test("a job longer than the field once took goes whole, with the ad and the sender", async ({ page }) => {
    const long = "Junior data analyst in the NHS, somewhere near Leeds, in a team that looks at waiting times and sits with the people who run the wards every day";
    await page.goto(ads);
    await expect(page.locator('input[name="utm_source"]')).toHaveValue("tiktok");
    await start(page).fill(long);
    await start(page).press("Enter");
    await page.waitForURL(/\/roadmap\/new/);
    expect(Object.fromEntries(new URL(page.url()).searchParams)).toEqual({ utm_source: "tiktok", utm_campaign: "jan", with: "maya-o", role: long });
    await waitForBuilder(page);
    await expect(page.locator("#role")).toHaveValue(long);
  });

  test("with no script a short job still goes, and so does whoever sent them", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    await page.goto(ads);
    await start(page).fill("Data analyst");
    await start(page).press("Enter");
    await page.waitForURL(/\/roadmap\/new/);
    expect(Object.fromEntries(new URL(page.url()).searchParams)).toEqual({ with: "maya-o", role: "Data analyst" });
    await context.close();
  });
});

test.describe("Whoever sent them goes on with them", () => {
  /** Every address on the page that could lead to an account, or to another page that does, with the names that lack it. */
  const without = (page: Page, name: string) =>
    page.locator("#main").evaluate((main, n) => {
      const links = [...main.querySelectorAll<HTMLAnchorElement>("a[href^='/']")].map((a) => a.getAttribute("href")!);
      const buttons = [...main.querySelectorAll<HTMLButtonElement>("button[value^='/']")].map((b) => b.value);
      // Pricing and the legal pages are pressed through SiteLink, which adds the name at the press.
      return [...links, ...buttons].filter((h) => !h.startsWith("/legal/") && !decodeURIComponent(h).includes(`with=${n}`));
    }, name);

  test("from the affiliate's link, through the advert, the roadmap and the ideas, to the email, the new account and Billing", async ({ page }) => {
    test.setTimeout(300_000);
    const { name } = await affiliate(page);
    await fresh(page);
    await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
    const before = (await page.context().cookies()).map((c) => c.name);
    await page.goto(`/with/${name}`);
    await page.getByRole("link", { name: "Or paste a job advert and see which skills you’re missing" }).click(FIRST);
    await expect(page).toHaveURL(new RegExp(`/roadmap/new\\?with=${name}$`), FIRST);
    await open(page, page.url());
    await paste(page, job(page), ADVERT);
    await go(page);
    await rest(page);
    const withName = new RegExp(`[?&]with=${name}(#|&|$)`);
    await expect(page).toHaveURL(withName);
    const path = new URL(page.url()).pathname;

    // Every view, by the page's own links, and each link on it.
    expect(await without(page, name)).toEqual([]);
    await page.getByRole("link", { name: /gaps? to close/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Gaps to close" })).toBeVisible();
    await expect(page).toHaveURL(withName);
    await page.goto(`${path}?view=next&with=${name}`);
    await expect(page.getByRole("link", { name: "Log in", exact: true }).last()).toBeVisible();
    expect(await without(page, name)).toEqual([]);
    await page.locator("#main").getByRole("link", { name: "See them" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Your project ideas" })).toBeVisible();

    // The ideas form, with the email.
    const email = `${unique("sam")}@example.com`;
    await page.getByLabel("Name").fill("Sam Wright");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Show my ideas" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
    await expect(page).toHaveURL(withName);
    await expect(page.locator("#main li button[value^='/']")).toHaveCount(3);
    expect(await without(page, name)).toEqual([]);
    // Nothing kept but this browser's own word that it may see the roadmap.
    const kept = (await page.context().cookies()).filter((c) => !before.includes(c.name));
    expect(kept.map((c) => decodeURIComponent(c.value)).join()).not.toContain(name);
    expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(name);

    // The email: its button, "Add a project" and "we can send a new link".
    await page.goto("/dev/emails");
    await page.getByRole("link", { name: new RegExp(`to ${email}`) }).click();
    const text = await page.locator("pre").textContent();
    const links = [...text!.matchAll(/https?:\S+/g)].map((m) => new URL(m[0])).filter((u) => u.searchParams.has("next"));
    expect(links.map((u) => u.searchParams.get("next"))).toEqual([`${path}?with=${name}`, `/exhbts/new?with=${name}`, `${path}?with=${name}`]);

    // The button makes the account, and there the name comes out of the address.
    await page.goto(links[0]!.pathname + links[0]!.search);
    await waitForResult(page);
    expect(page.url()).not.toContain(name);
    await page.goto("/account/billing");
    await expect(page.locator(".sender")).toContainText(`Sent by ${nameShown(name)}`, FIRST);
  });

  test("the pages that ask for a log-in take the name along: the roadmap from another browser, Email me a link, and Add a project", async ({ page }) => {
    test.setTimeout(180_000);
    await buildRoadmap(page);
    await waitForResult(page);
    const path = new URL(page.url()).pathname;
    await fresh(page);
    const sent = async (to: string) => (await page.request.get(to, { maxRedirects: 0 })).headers()["location"]!;
    expect(await sent(`${path}?with=maya`)).toMatch(new RegExp(`/login\\?next=${path}&with=maya$`));
    expect(await sent(path)).toMatch(new RegExp(`/login\\?next=${path}$`));
    // Log in, and Email me a link from it, bring them back to the roadmap with the name.
    await page.goto(`${path}?with=maya`);
    await expect(page.locator("input[type=hidden][name=next]").first()).toHaveValue(`${path}?with=maya`);
    expect(await sent("/exhbts/new?with=maya")).toContain("with=maya");
    expect(await sent("/exhbts/new")).not.toContain("with=");
    await page.goto("/login/link?next=/roadmap&with=maya");
    await expect(page.locator("input[type=hidden][name=next]")).toHaveValue("/roadmap?with=maya");
    await page.goto("/login/link?next=/roadmap");
    await expect(page.locator("input[type=hidden][name=next]")).toHaveValue("/roadmap");
  });

  test("from the roadmap to the plans: a plan chosen logged out makes the account, and Billing still says who sent them", async ({ page }) => {
    test.setTimeout(240_000);
    const { name } = await affiliate(page);
    await fresh(page);
    await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
    await page.goto(`/pricing?with=${name}`);
    await page.getByRole("link", { name: "Choose Premium" }).click(FIRST);
    await expect(page).toHaveURL(/\/login\?/, FIRST);
    await page.getByRole("link", { name: "Create an account" }).click();
    await expect(page).toHaveURL(/\/login\/new\?/, FIRST);
    await page.getByLabel("Email address").fill(`${unique("payer")}@example.com`);
    await page.getByLabel("Password", { exact: true }).fill("a-long-password-9");
    await page.getByLabel(/again|Confirm/i).fill("a-long-password-9");
    await page.getByRole("button", { name: /Create (an )?account/ }).click();
    await expect(page).toHaveURL(/\/account\/billing$/, FIRST);
    await expect(page.locator(".sender")).toContainText(`Sent by ${nameShown(name)}`, FIRST);
    // Home's button can lead to the page editor, which asks for a log-in as well. With nobody's name the addresses are as they were.
    await fresh(page);
    const sent = async (to: string) => (await page.request.get(to, { maxRedirects: 0 })).headers()["location"]!;
    for (const path of ["/account/billing", "/portfolio"]) {
      expect(await sent(`${path}?with=maya`), path).toMatch(new RegExp(`/login\\?next=${path}&with=maya$`));
      expect(await sent(path), path).toMatch(new RegExp(`/login\\?next=${path}$`));
    }
  });

  test("nobody sent them: no address on the roadmap has a name in it", async ({ page }) => {
    test.setTimeout(180_000);
    await buildRoadmap(page);
    await waitForResult(page);
    for (const view of ["overview", "projects", "next"]) {
      await page.goto(`${page.url().split("?")[0]}?view=${view}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await page.locator("#main").innerHTML(), view).not.toContain("with=");
    }
  });
});
