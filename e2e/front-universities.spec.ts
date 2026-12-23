import AxeBuilder from "@axe-core/playwright";
import { ENTITLEMENTS } from "../lib/entitlements";
import { expect, test, type Page } from "./editor-test";
import { buildAhead } from "./helpers";

/*
 * The new For universities (decision 0051): what it says, Alex's page in all eight looks, and today's enquiry form with its own
 * checks. The form's rules on today's page are e2e/universities.spec.ts's, and the frame is e2e/front-pass.spec.ts's.
 */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const REQUIRED = ["Your name", "Work email", "University or college"];

async function open(page: Page, { themes = false, at = "/universities" } = {}) {
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await page.request.get(`/dev/themes?set=${themes ? "on" : "off"}`, { maxRedirects: 0 });
  await page.goto(at);
  await expect(page.locator(".front")).toHaveCount(1);
}
const form = (page: Page) => page.locator("form").filter({ has: page.getByRole("button", { name: "Send enquiry" }) });
/** Presses Send until the form answers: before the page's script is there, the press goes to the server and comes back the same. */
const send = (page: Page) => form(page).getByRole("button", { name: "Send enquiry" }).click();

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await buildAhead(request, ["/universities", "/dev/themes?set=on", "/how-to-read-an-exhbt", "/demo", "/legal/privacy"]);
});
test.beforeEach(() => void test.setTimeout(120_000));

test("it says what a licence gives, what is promised and what is asked, and its links go where they say", async ({ page }) => {
  await open(page);
  const main = page.getByRole("main");
  const { exhbts, roadmapsPer30Days } = ENTITLEMENTS.max;
  await expect(main.getByText(`A licence gives every student Max, with up to ${exhbts} projects at their own address, ${roadmapsPer30Days} roadmaps a month and a link for each job.`)).toBeVisible();
  await expect(main.locator(".front-vows li")).toHaveText(["Students own their work and choose what to publish.", "Their account data and files are stored in the EU, in Paris."]);
  await expect(main.getByRole("link", { name: "Open the example" })).toHaveAttribute("href", "/demo");
  await expect(main.getByRole("link", { name: "See what an employer can and can’t check" })).toHaveAttribute("href", "/how-to-read-an-exhbt");
  const asked = ["Who owns what students write?", "Can a student stay out of search results?", "Where is student data stored?", "Does the AI make things up?"];
  expect((await main.locator(".front-qs summary").allTextContents()).map((s) => s.trim())).toEqual(asked);
  await main.getByText(asked[2]!).click();
  await expect(main.getByText("Our database and files are in Paris, France.")).toBeVisible();
  await expect(main.locator(".front-qs").getByRole("link", { name: "privacy policy" })).toHaveAttribute("href", "/legal/privacy");
});

test("Alex's page is there in eight looks, no two alike, and is one picture to a screen reader", async ({ page }) => {
  for (const themes of [false, true]) {
    await open(page, { themes });
    const wall = page.locator(".front-wall");
    await expect(wall).toHaveAttribute("aria-hidden", "true");
    const pages = wall.locator(".front-mini");
    await expect(pages).toHaveCount(8);
    // The face, the ground and the marks' colour together say which look it is.
    const worn = await pages.evaluateAll((all) => all.map((e) => ["--mini-face", "--mini-weight", "--mini-ground", "--mini-avatar", "--g-strong"].map((v) => getComputedStyle(e).getPropertyValue(v)).join("|")));
    expect(new Set(worn).size).toBe(8);
    expect(await wall.evaluate((e) => e.textContent!.trim())).toBe("");
    await expect(page.getByText("Example. Only the name and degree are real.")).toBeVisible();
  }
});

test("Talk to us goes to the form, and so does a link made for today's page", async ({ page }) => {
  await open(page);
  await page.getByRole("main").getByRole("link", { name: "Talk to us" }).click();
  await expect(page).toHaveURL(/#contact$/);
  await expect(form(page).getByLabel("Your name")).toBeInViewport();
  await open(page, { at: "/universities#contact" });
  await expect(form(page).getByLabel("Your name")).toBeInViewport();
});

for (const [width, height] of [[1440, 900], [390, 844]] as const) {
  test(`the form at ${width}: sent empty it marks each field and goes to the first, a mistake keeps what was typed, and a good one is thanked`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await send(page);
    await expect(form(page).getByLabel("Your name")).toBeFocused();
    for (const label of REQUIRED) await expect(form(page).getByLabel(label)).toHaveAttribute("aria-invalid", "true");
    await expect(form(page).getByLabel("Your name")).toHaveAccessibleDescription(/Enter your name\./);
    await expect(form(page).getByLabel("University or college")).toHaveAccessibleDescription(/Enter your institution\./);
    await expect(form(page).getByLabel("Anything we should know (optional)")).not.toHaveAttribute("aria-invalid", "true");
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);

    await form(page).getByLabel("Your name").fill("Sam Patel");
    await form(page).getByLabel("Work email").fill("sam.patel-at-leeds");
    await form(page).getByLabel("University or college").fill("University of Leeds");
    await send(page);
    const email = form(page).getByLabel("Work email");
    await expect(email).toBeFocused();
    await expect(email).toHaveAccessibleDescription(/Enter a valid email address\./);
    await expect(email).toHaveValue("sam.patel-at-leeds");
    await expect(form(page).getByLabel("Your name")).toHaveValue("Sam Patel");
    // The bar doesn't cover the field the focus went to.
    expect((await email.boundingBox())!.y).toBeGreaterThan(56);

    await email.fill(`careers+${Date.now()}@example.ac.uk`);
    await send(page);
    await expect(page.getByRole("status").filter({ hasText: "Thanks. We’ll be in touch." })).toBeVisible();
  });
}

test("the form works with no script", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await open(page);
    await send(page);
    await expect(form(page).getByText("Enter your name.")).toBeVisible();
    await expect(page.locator(".front")).toHaveCount(1);
  } finally {
    await context.close();
  }
});
