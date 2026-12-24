import { expect, test, type Page } from "./editor-test";
import { buildAhead, uniqueEmail } from "./helpers";

/*
 * Log in and Sign up in the new frame (decision 0051). The forms are today's (e2e/password-login.spec.ts), so this walks each way
 * in and out with the frame on, and looks at the frame itself. That today's frame is unchanged with the switch off is
 * e2e/front-pass.spec.ts's.
 */

const card = (page: Page) => page.locator(".front-card");
const ready = (page: Page) => expect(page.locator("form[data-ready=true]")).toBeAttached();
const account = (page: Page) => expect(page.getByRole("heading", { level: 1, name: "Account", exact: true })).toBeVisible();

async function logIn(page: Page, who: string, password: string) {
  await page.getByLabel("Email or username").fill(who);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
}

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await buildAhead(request, ["/login", "/login/new", "/login/link", "/login/reset", "/login/password", "/exhbts", "/legal/terms"]);
});
test.beforeEach(async ({ page }) => {
  test.setTimeout(150_000);
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
});
/** Logs out by dropping the cookies, and keeps the new frame on. */
async function out(page: Page) {
  await page.context().clearCookies();
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
}

test("someone makes an account, gets a password wrong, logs in and lands where they were going", async ({ page }) => {
  const email = uniqueEmail("front"), password = "correct-horse";
  await page.goto("/login?next=/account");
  await expect(card(page).getByRole("heading", { level: 1 })).toHaveText("Log in");
  await card(page).getByRole("link", { name: "Create an account" }).click();
  await expect(card(page).getByRole("heading", { level: 1 })).toHaveText("Create an account");
  expect(new URL(page.url()).searchParams.get("next")).toBe("/account");
  await ready(page);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill("another-one");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(card(page).getByText("Those passwords don't match.")).toBeVisible();
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await account(page);
  await page.waitForLoadState("load");

  await out(page);
  await page.goto("/login?next=/exhbts");
  await ready(page);
  await logIn(page, email, "wrong-password");
  await expect(card(page).getByText("Those details don't match.")).toBeVisible();
  await logIn(page, email, password);
  await page.waitForURL((url) => url.pathname === "/exhbts");
  // Logged in, there is no form to show: it goes straight on.
  await page.waitForLoadState("load");
  await page.goto("/login?next=/account");
  await account(page);
});

test("Email me a link still logs in, and Forgot your password still leads to its page", async ({ page }) => {
  const email = uniqueEmail("frontlink");
  await page.goto("/login?next=/account");
  await card(page).getByRole("link", { name: "Email me a link" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Email me a link" })).toBeVisible();
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await page.getByRole("link", { name: "Open the sign-in link" }).click();
  await account(page);
  await page.waitForLoadState("load");
  await out(page);
  await page.goto("/login");
  await card(page).getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page).toHaveURL(/\/login\/reset$/);
  await expect(page.getByLabel("Email address")).toBeVisible();
});

test("a link that ran out and a Google log-in that failed say so on the card, with a way on that keeps next", async ({ page }) => {
  for (const [error, words] of [["link", "That link has been used"], ["google", "Google didn’t log you in."]] as const) {
    await page.goto(`/login?error=${error}&next=%2Fexhbts`);
    const notice = card(page).getByRole("alert").filter({ hasText: words });
    await expect(notice).toBeVisible();
    expect(new URL((await notice.getByRole("link", { name: "Email me a link" }).getAttribute("href"))!, "http://localhost").searchParams.get("next")).toBe("/exhbts");
  }
});

test("the page behind the card is a picture that says it is an example: no reader meets it, no key reaches it and the card covers no word of it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ["/login", "/login/new"]) {
    await page.goto(path);
    const behind = page.locator(".front-auth-behind");
    await expect(behind).toHaveAttribute("aria-hidden", "true");
    await expect(behind.locator("a, button, input, [tabindex]")).toHaveCount(0);
    for (const width of [1440, 1100, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      const edge = (await card(page).boundingBox())!.x;
      // Alex is real and the finding isn't, so the line that says so is on the same picture, whole.
      const note = (await behind.getByText("Example. Only the name and degree are real.", { exact: true }).boundingBox())!;
      const sheet = (await behind.locator(".front-sheet").boundingBox())!;
      expect(note.y + note.height, `${path} at ${width}`).toBeLessThanOrEqual(sheet.y + sheet.height);
      const right = await behind.locator(".front-address, .front-alex, .front-auth-found p, .front-auth-found .front-chart-pair").evaluateAll((all) =>
        all.map((e) => {
          const r = document.createRange();
          r.selectNodeContents(e);
          return r.getBoundingClientRect().right;
        }),
      );
      // The address, Alex, the finding, its graph's title, key and two rows, and the line under them.
      expect(right.length).toBe(8);
      for (const x of right) expect(x, `${path} at ${width}`).toBeLessThan(edge);
    }
  }
  // On a phone the card is over the page, with Alex's name above it.
  await page.setViewportSize({ width: 390, height: 844 });
  const name = (await page.locator(".front-auth-behind .front-alex").boundingBox())!;
  expect(name.y + name.height).toBeLessThanOrEqual((await card(page).boundingBox())!.y + 1);
  await expect(page.locator(".front-auth-found")).toBeHidden();
});

test("the new header is over the card, the app's own is not there, and with the switch off it is as it was", async ({ page }) => {
  for (const path of ["/login", "/login/new"]) {
    // On a phone the links are in the menu, so there is one button for it.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await expect(page.locator(".front-bar")).toBeVisible();
    await expect(page.locator(".astryx-app-shell-header")).toBeHidden();
    await expect(page.getByRole("button", { name: "Menu", exact: true })).toHaveCount(1);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.locator(".astryx-app-shell-header")).toBeHidden();
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(1);
    await expect(page.getByRole("link", { name: "Exhbt home" })).toHaveCount(1);
    await expect(page.getByRole("contentinfo")).toHaveCount(1);
  }
  // Another page of the app, reached from here, has its own header back.
  await page.goto("/login");
  await card(page).getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page).toHaveURL(/\/login\/reset$/);
  await expect(page.locator(".front-bar")).toHaveCount(0);
  await expect(page.locator(".astryx-app-shell-header")).toBeVisible();
});

test("both forms work with no script", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
    await page.goto("/login?next=/account");
    await expect(card(page)).toBeVisible();
    await logIn(page, "nobody-by-this-name", "not-a-password");
    await expect(card(page).getByText("Those details don't match.")).toBeVisible();
  } finally {
    await context.close();
  }
});
