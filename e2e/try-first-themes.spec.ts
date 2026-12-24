import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Page } from "@playwright/test";
import { NEW_THEMES } from "../lib/every-theme";
import { LOOK_NOT_SAVED } from "../lib/plan-rules";
import { PORTFOLIO_THEMES } from "../lib/portfolio-themes";
import { TRY_OWN_COOKIE } from "../lib/try-first";
import { AS_IT_WAS } from "./as-it-was";
import { FULL } from "./fixtures/portfolio-pages";
import { expect, fresh, openEditor, READY, saveState, signIn, test, typeIn, waitReady, waitSaved } from "./portfolio-editor";

// An admin's own trying matters only while the themes are off for everyone (decision 0054).
test.use({ storageState: AS_IT_WAS });

/*
 * Trying the themes first (decision 0054): an admin turns them on at /admin/try, in their own browser, while they
 * are off for everyone, and nobody else gets anything from the same cookie. The rule itself is e2e/try-first-rules.spec.ts.
 * /dev/admin stands in for the role, as in e2e/admin.spec.ts. The test server has no EXHBT_THEMES, so they are off.
 */

const DAY = 24 * 60 * 60;
const admin = async (page: Page, on = true) => expect((await page.request.get(`/dev/admin?role=${on ? "admin" : "user"}`)).status()).toBe(200);
const post = (request: APIRequestContext, form: Record<string, string>) => request.post("/api/admin/try", { form, maxRedirects: 0 });
const cookie = async (page: Page) => (await page.context().cookies()).find((c) => c.name === TRY_OWN_COOKIE);
const byHand = (page: Page, baseURL: string | undefined) => page.context().addCookies([{ name: TRY_OWN_COOKIE, value: "themes", url: baseURL! }]);
const healthSays = async (request: APIRequestContext) => ((await (await request.get("/api/health?only=themes")).json()) as { themes: string }).themes;
const home = (page: Page) => page.locator(`${READY} [data-portfolio-home]`);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Opens the editor afresh with its looks open, and says which are offered. */
async function looksOffered(page: Page): Promise<"new" | "earlier"> {
  await page.goto("/portfolio?open=look");
  await waitReady(page);
  return looksShown(page);
}

/** Which looks are on screen (a menu, or a sheet on a phone): the new themes with the earlier looks under them, or the earlier looks alone. */
async function looksShown(page: Page): Promise<"new" | "earlier"> {
  const [themed, plain] = [page.locator("[data-themes-menu]"), page.locator("[data-look-menu]")];
  await expect(themed.or(plain).first()).toBeVisible();
  if (await themed.count()) {
    expect(await themed.locator(".pe-theme").evaluateAll((all) => all.map((e) => e.getAttribute("data-look-option")))).toEqual(NEW_THEMES.map((t) => t.id));
    return "new";
  }
  await expect(plain.locator("[data-look-option]")).toHaveCount(PORTFOLIO_THEMES.length);
  return "earlier";
}

test.describe("Trying the themes first", () => {
  // Each opens the editor two or three times.
  test.slow();

  test("an admin turns them on, saves one and turns them off: the offer goes, and the page keeps what was saved", async ({ page, browser, baseURL }) => {
    const { url } = await openEditor(page, fresh(FULL, "try-first"));
    expect(await looksOffered(page)).toBe("earlier");
    await admin(page);
    await page.goto("/account");
    await page.getByRole("navigation", { name: "Account settings" }).getByRole("link", { name: "Admin" }).click();
    await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Try what’s next" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Try what’s next" })).toBeVisible();
    await expect(page.getByText("Only you see these, in this browser.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Open your exhbt" })).toHaveCount(0);

    await button(page, "Turn on themes").click();
    await expect(button(page, "Turn off themes")).toBeVisible();
    await expect(page.getByText("On in this browser", { exact: true })).toBeVisible();
    // It comes back to the part, so the next Tab is the button just pressed.
    await expect(page).toHaveURL(/\/admin\/try#try-themes$/);
    await page.keyboard.press("Tab");
    await expect(button(page, "Turn off themes")).toBeFocused();
    // Everyone else still has them off, and /api/health says so to the admin too.
    expect(await healthSays(page.request)).toBe("off");

    await page.getByRole("link", { name: "Open your exhbt" }).click();
    await waitReady(page);
    expect(await looksShown(page)).toBe("new");
    await page.locator('[data-themes-menu] .pe-theme[data-look-option="plate"]').click();
    await page.locator("[data-themes-menu]").getByRole("button", { name: "Use Plate" }).click();
    await waitSaved(page);

    await page.goto("/admin/try");
    await button(page, "Turn off themes").click();
    await expect(button(page, "Turn on themes")).toBeVisible();
    await expect(page.getByText("On in this browser")).toHaveCount(0);
    await expect(page.getByText(/They show while you’re logged in\. A look you save stays on your page, for your visitors too, after you turn this off\./)).toBeVisible();
    expect(await cookie(page)).toBeUndefined();
    expect(await looksOffered(page)).toBe("earlier");
    await expect(home(page)).toHaveAttribute("data-theme", "plate");
    // What is stored is drawn for everyone: a visitor sees it too.
    const visitor = await browser.newContext({ baseURL });
    try {
      const theirs = await visitor.newPage();
      await theirs.goto(url);
      await expect(theirs.locator("[data-portfolio-home]").first()).toHaveAttribute("data-theme", "plate");
    } finally {
      await visitor.close();
    }
  });

  test("the same cookie put in by hand gives anyone else nothing: what everyone is offered, and a new theme refused", async ({ page, baseURL }) => {
    const { url } = await openEditor(page, fresh(FULL, "try-hand"));
    await byHand(page, baseURL);
    expect(await looksOffered(page)).toBe("earlier");
    await page.keyboard.press("Escape");
    await page.evaluate(() => window.__portfolioEditor!.api.setAt("arrangement.themeId", "plate"));
    await typeIn(page, "profile.headline", "Night shift analyst");
    await expect(saveState(page)).toContainText(LOOK_NOT_SAVED);
    await page.goto(url);
    await expect(page.locator("[data-portfolio-home]").first()).toHaveAttribute("data-theme", "exhbt");
  });

  test("losing the role ends it at once, and so does logging out, with the cookie still in the browser", async ({ page }) => {
    const mine = fresh(FULL, "try-role");
    await openEditor(page, mine);
    await admin(page);
    expect((await post(page.request, { part: "themes", on: "1" })).status()).toBe(303);
    expect(await looksOffered(page)).toBe("new");
    await admin(page, false);
    expect(await looksOffered(page)).toBe("earlier");
    expect((await page.goto("/admin/try"))?.status()).toBe(404);
    await admin(page);
    expect(await looksOffered(page)).toBe("new");

    await page.goto("/account");
    await button(page, "Log out").click();
    await page.waitForURL(/\/login/);
    expect((await page.goto("/admin/try"))?.status()).toBe(404);
    // Someone else logs in to the browser it was turned on in.
    await openEditor(page, fresh(FULL, "try-next"));
    expect((await cookie(page))?.value).toBe("themes");
    expect(await looksOffered(page)).toBe("earlier");
    // The admin is still one, and finds it as they left it.
    await signIn(page, mine.username);
    expect(await looksOffered(page)).toBe("new");
  });
});

test("the choice is stored only for an admin: anyone else's request is not found and leaves no cookie", async ({ page, request }) => {
  const out = await post(request, { part: "themes", on: "1" });
  expect(out.status()).toBe(404);
  expect(out.headers()["set-cookie"] ?? "").not.toContain(TRY_OWN_COOKIE);
  expect((await page.goto("/admin/try"))?.status()).toBe(404);

  await signIn(page, `try-stranger-${Date.now().toString(36)}`, "/account");
  // Their account page has its links, and none to the panel.
  await expect(page.getByRole("navigation", { name: "Account settings" }).getByRole("link", { name: "Billing" })).toBeVisible();
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
  expect((await post(page.request, { part: "themes", on: "1" })).status()).toBe(404);
  expect(await cookie(page)).toBeUndefined();
  expect((await page.goto("/admin/try"))?.status()).toBe(404);

  await admin(page);
  const stored = await post(page.request, { part: "themes", on: "1" });
  expect(stored.status()).toBe(303);
  expect(stored.headers()["location"]).toMatch(/\/admin\/try#try-themes$/);
  const kept = await cookie(page);
  expect(kept).toMatchObject({ value: "themes", httpOnly: true, sameSite: "Lax", path: "/" });
  const left = kept!.expires - Date.now() / 1000;
  expect(left).toBeGreaterThan(29 * DAY);
  expect(left).toBeLessThan(31 * DAY);

  // A part or a word it doesn't know changes nothing.
  for (const form of [{ part: "nothing", on: "1" }, { part: "themes", on: "yes" }, { part: "themes" }, { on: "0" }, { part: "__proto__", on: "0" }] as Record<string, string>[]) {
    expect((await post(page.request, form)).status(), JSON.stringify(form)).toBe(400);
    expect((await cookie(page))?.value).toBe("themes");
  }
  expect((await post(page.request, { part: "themes", on: "0" })).status()).toBe(303);
  expect(await cookie(page)).toBeUndefined();
});

test("Home, Pricing, the universities page and a person's public page are the same while an admin is trying", async ({ page }) => {
  const { url } = await openEditor(page, fresh(FULL, "try-public"), { wait: false });
  await admin(page);
  /** The page as it is sent, without its scripts, which a development server writes differently each time. */
  const sent = async (path: string) => {
    const res = await page.request.get(path);
    expect(res.status(), path).toBe(200);
    return (await res.text()).replace(/<script\b[\s\S]*?<\/script>/g, "").replace(/\?v=\d+/g, "");
  };
  const paths = ["/", "/pricing", "/universities", url];
  const before: Record<string, string> = {};
  for (const path of paths) before[path] = await sent(path);
  expect(await sent("/account/billing")).toContain("in every colour");
  expect((await post(page.request, { part: "themes", on: "1" })).status()).toBe(303);
  await page.goto("/admin/try");
  await expect(button(page, "Turn off themes")).toBeVisible();
  expect(await sent("/account/billing")).not.toContain("in every colour");
  for (const path of paths) expect((await sent(path)) === before[path], path).toBe(true);
  expect(before["/pricing"]).toContain("in every colour");
  expect(await healthSays(page.request)).toBe("off");
});

test("a part everyone has says so, and has no button", async ({ page }) => {
  await signIn(page, `try-everyone-${Date.now().toString(36)}`, "/account");
  await admin(page);
  expect((await page.request.get("/dev/themes?set=on", { maxRedirects: 0 })).status()).toBe(307);
  expect(await healthSays(page.request)).toBe("on");
  await page.goto("/admin/try");
  const row = page.getByRole("region", { name: "Themes", exact: true });
  await expect(row.getByText("On for everyone", { exact: true })).toBeVisible();
  await expect(row.getByRole("button")).toHaveCount(0);
  await expect(row.getByText("after you turn this off")).toHaveCount(0);
  await expect(row.getByRole("link", { name: "Open your exhbt" })).toBeVisible();
});

test("the page fits a small phone, its button and link are 44 px tall, it passes axe, and it works with no script", async ({ page, browser, baseURL }) => {
  const name = `try-phone-${Date.now().toString(36)}`;
  await page.setViewportSize({ width: 320, height: 640 });
  await signIn(page, name, "/account");
  await admin(page);
  await page.goto("/admin/try");
  for (const next of ["Turn on themes", "Turn off themes"]) {
    await expect(button(page, next)).toBeVisible();
    expect((await button(page, next).boundingBox())!.height, next).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), next).toBeLessThanOrEqual(0);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`), next).toEqual([]);
    if (next === "Turn on themes") await button(page, next).click();
  }
  expect((await page.getByRole("link", { name: "Open your exhbt" }).boundingBox())!.height).toBeGreaterThanOrEqual(44);

  const plain = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const theirs = await plain.newPage();
    await signIn(theirs, name, "/admin/try");
    await button(theirs, "Turn on themes").click();
    await expect(button(theirs, "Turn off themes")).toBeVisible();
  } finally {
    await plain.close();
  }
});
