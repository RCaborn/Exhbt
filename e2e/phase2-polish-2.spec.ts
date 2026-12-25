import AxeBuilder from "@axe-core/playwright";
import { devices, expect, test, type Page } from "@playwright/test";
import { asItWas } from "./as-it-was";
import { startBlank } from "./add-exhbt";
import { uniqueEmail } from "./helpers";
import { cardMenuButton, draftAndOpen, fillBox, finding, openCardMenu, seeAsVisitor, visitorRegion } from "./editor";
import { READY } from "./page-editor";

// Phase 2 polish, second pass: the phone header menu, one catalogue number, the per-card
// "More actions" menu, the flowchart as a row on wide screens and a column on phones, the exhbt
// list's headline and View link, and the profile photo for every plan.

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const unique = (tag: string) => `${tag}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e3)}`;

// Pixel 7 in the desktop project (a describe can't change the browser type, so leave that out).
const PIXEL_7 = (({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }) => ({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }))(devices["Pixel 7"]);

async function seed(page: Page, username: string, plan: string) {
  const res = await page.request.get(`/dev/portfolio?username=${username}&plan=${plan}`, { maxRedirects: 0 });
  expect(res.status(), await res.text()).toBe(307);
}

const signInAs = (page: Page, email: string, next: string) => page.goto(`/auth/dev?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`);
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const direction = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).flexDirection);

test.describe("Phone header", () => {
  test.use(PIXEL_7);

  test("Free: the header fits, and the links are one tap away in a menu that closes on Escape", async ({ page }) => {
    await signInAs(page, uniqueEmail("nav-free"), "/exhbts");
    await expect(page.getByRole("heading", { level: 1, name: "Your projects" })).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);

    const header = page.getByRole("banner");
    // The Menu button works once the page has hydrated (it has never opened without scripts); wait for that.
    await expect(header.locator("[data-menu][data-menu-ready=true]")).toBeAttached();
    const menu = header.getByRole("button", { name: "Menu" });
    await expect(menu).toBeVisible();
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    // Nothing is clipped: the button and the logo sit inside the screen.
    const box = (await menu.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await expect(header.getByRole("link", { name: "Account" })).toBeVisible();

    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    const nav = header.getByRole("navigation", { name: "Main menu" });
    for (const name of ["Your exhbt", "Projects", "Roadmaps"]) await expect(nav.getByRole("link", { name })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Job links" })).toHaveCount(0);
    // Focus moves into the panel.
    await expect(nav.getByRole("link").first()).toBeFocused();
    expect(await noSideScroll(page)).toBe(true);

    await page.keyboard.press("Escape");
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toBeFocused();

    await header.getByRole("link", { name: "Account" }).click();
    await page.waitForURL(/\/account$/);
    await expect(menu).toHaveAttribute("aria-expanded", "false");
  });

  test("Max: the menu has the app links, and a tap outside closes it", async ({ page }) => {
    const name = unique("navmax");
    await seed(page, name, "max");
    await signInAs(page, `${name}@example.com`, "/exhbts");
    await expect(page.getByRole("heading", { level: 1, name: "Your projects" })).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
    const header = page.getByRole("banner");
    // The Menu button works once the page has hydrated (it has never opened without scripts); wait for that.
    await expect(header.locator("[data-menu][data-menu-ready=true]")).toBeAttached();
    const menu = header.getByRole("button", { name: "Menu" });
    await menu.click();
    const nav = header.getByRole("navigation", { name: "Main menu" });
    for (const label of ["Your exhbt", "Projects", "Roadmaps"]) await expect(nav.getByRole("link", { name: label })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Job links" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "Account" })).toBeVisible();
    // A tap on the page below the panel (the gutter, so it hits no link).
    await page.mouse.click(4, page.viewportSize()!.height - 20);
    await expect(menu).toHaveAttribute("aria-expanded", "false");
  });

  test("signed out: the marketing links are in the menu too, with no sideways scroll", async ({ page }) => {
    await asItWas(page);
    await page.goto("/pricing");
    expect(await noSideScroll(page)).toBe(true);
    const header = page.getByRole("banner");
    // The Menu button works once the page has hydrated (it has never opened without scripts); wait for that.
    await expect(header.locator("[data-menu][data-menu-ready=true]")).toBeAttached();
    await header.getByRole("button", { name: "Menu" }).click();
    await expect(header.getByRole("navigation", { name: "Main menu" }).getByRole("link", { name: "What is an exhbt?" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Log in" })).toBeVisible();
  });
});

/*
 * The header hides its Menu button from its breakpoint up (640px signed in, 1024px signed out). The drawer is a modal
 * dialog drawn beside that button's wrapper, not in it, so it never vanishes while open and leaves the page blocked
 * (some browsers do that with an open modal inside something hidden). A phone turned sideways, a tablet or a zoom can
 * widen the window while it is open: below the breakpoint it stays open and usable; from it up it closes.
 */
test.describe("A menu left open while the window widens", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  async function openMenu(page: Page) {
    const header = page.getByRole("banner");
    // The Menu button works once the page has hydrated (it has never opened without scripts); wait for that.
    await expect(header.locator("[data-menu][data-menu-ready=true]")).toBeAttached();
    await header.getByRole("button", { name: "Menu" }).click();
    await expect(header.getByRole("navigation", { name: "Main menu" })).toBeVisible();
    return header;
  }

  test("signed out: turned on its side, 844 by 390, the drawer stays open and usable; past 1024px it closes, and a link in the header row can be pressed", async ({ page }) => {
    await asItWas(page);
    await page.goto("/pricing");
    const header = await openMenu(page);
    // The wrapper the header hides holds only the Menu button: the drawer is beside it.
    await expect(header.locator("[data-menu] dialog")).toHaveCount(0);
    // Under 1024px the menu is still the way to the links.
    await page.setViewportSize({ width: 844, height: 390 });
    const drawer = header.getByRole("navigation", { name: "Main menu" });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("link", { name: "Pricing" }).click({ trial: true, timeout: 5000 });
    // From 1024px the header shows its row and the drawer closes. A blocked page fails the click (the page's <html> takes
    // the pointer); the time limit keeps that failure quick.
    await page.setViewportSize({ width: 1280, height: 800 });
    await header.getByRole("navigation", { name: "Main", exact: true }).getByRole("link", { name: "What is an exhbt?" }).click({ timeout: 5000 });
    await page.waitForURL(/\/what-is-an-exhbt$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
  });

  test("signed in: turned on its side, 844 by 390, past 640px the drawer closes, and a link in the header row can be pressed", async ({ page }) => {
    await signInAs(page, uniqueEmail("nav-widen"), "/exhbts");
    await expect(page.getByRole("heading", { level: 1, name: "Your projects" })).toBeVisible();
    const header = await openMenu(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await header.getByRole("navigation", { name: "Main", exact: true }).getByRole("link", { name: "Roadmaps", exact: true }).click({ timeout: 5000 });
    await page.waitForURL(/\/roadmap(\/new)?$/);
    await expect(page.locator("dialog[open]")).toHaveCount(0);
  });
});

test.describe("Project page", () => {
  test("shows no catalogue number (decision 0022)", async ({ page }) => {
    const name = unique("cat");
    await seed(page, name, "premium");
    await page.goto(`/p/${name}/gp-reminders`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("[data-catalogue]")).toHaveCount(0);
  });

  test("the flowchart is a row at 1440 wide", async ({ page }) => {
    const name = unique("flowrow");
    await seed(page, name, "premium");
    await page.goto(`/p/${name}/gp-reminders`);
    await expect(page.getByRole("list", { name: "Methodology" })).toBeVisible();
    expect(await direction(page, 'ol[aria-label="Methodology"]')).toBe("row");
  });
});

test.describe("Project page on a phone", () => {
  test.use(PIXEL_7);
  test("the flowchart is a column and nothing scrolls sideways", async ({ page }) => {
    const name = unique("flowcol");
    await seed(page, name, "premium");
    await page.goto(`/p/${name}/gp-reminders`);
    await expect(page.getByRole("list", { name: "Methodology" })).toBeVisible();
    expect(await direction(page, 'ol[aria-label="Methodology"]')).toBe("column");
    expect(await noSideScroll(page)).toBe(true);
  });
});

test.describe("Editor", () => {
  test("each card has one More actions menu: rewrite, back to the AI version, and the count", async ({ page }) => {
    await draftAndOpen(page, "menu", { waitForForm: false });
    const more = cardMenuButton(page, "findings");
    const tools = page.getByTestId("tools-findings");
    // No old two-button bar.
    await expect(page.getByRole("button", { name: "Rewrite the findings" })).toHaveCount(0);
    await expect(more).toHaveAttribute("aria-expanded", "false");

    await openCardMenu(page, "findings");
    await expect(more).toHaveAttribute("aria-expanded", "true");
    await expect(tools.getByRole("button", { name: "Rewrite this block" })).toBeVisible();
    await expect(tools.getByTestId("rewrites-left")).toHaveText(/^\d+ of \d+ rewrites left$/);
    await expect(tools.getByRole("button", { name: "Back to the AI version" })).toHaveCount(0);

    await tools.getByRole("button", { name: "Rewrite this block" }).click();
    await page.getByRole("button", { name: "Rewrite the findings now" }).click();
    const findings = finding(page, 1);
    await expect(findings).toContainText("Preview rewrite 1");

    // Edit, then go back to the AI's wording.
    await findings.click();
    await page.keyboard.press("End");
    await page.keyboard.type(" MY EDIT");
    await openCardMenu(page, "findings");
    await tools.getByRole("button", { name: "Back to the AI version" }).click();
    await expect(findings).not.toContainText("MY EDIT");
    await expect(findings).toContainText("Preview rewrite 1");
  });

  test("the flowchart is a row at 1440 on the editing page and on the page a visitor sees, and nothing scrolls sideways", async ({ page }) => {
    await asItWas(page);
    await draftAndOpen(page, "row", { waitForForm: false });
    expect(await direction(page, `${READY} ol[aria-label="Methodology"]`)).toBe("row");
    expect(await noSideScroll(page)).toBe(true);
    await seeAsVisitor(page);
    expect(await direction(page, 'section[aria-label="Preview"] ol[aria-label="Methodology"]')).toBe("row");
    expect(await noSideScroll(page)).toBe(true);
  });

  test("no accessibility violations with a More actions menu open", async ({ page }) => {
    await draftAndOpen(page, "axe", { waitForForm: false });
    await openCardMenu(page, "flow");
    await expect(page.getByTestId("tools-flow").getByRole("button", { name: "Rewrite this block" })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
});

test.describe("Editor on a phone", () => {
  test.use(PIXEL_7);
  test("the flowchart stays vertical on the page, and as a visitor sees it", async ({ page }) => {
    await asItWas(page);
    await draftAndOpen(page, "phone", { waitForForm: false });
    expect(await direction(page, `${READY} ol[aria-label="Methodology"]`)).toBe("column");
    expect(await noSideScroll(page)).toBe(true);
    // On a phone "See as a visitor" is in the top bar's menu.
    await page.locator(READY).getByRole("button", { name: "Menu" }).click();
    await page.getByRole("button", { name: "See as a visitor" }).click();
    await expect(page.locator('section[aria-label="Preview"] ol[aria-label="Methodology"]')).toBeVisible();
    expect(await direction(page, 'section[aria-label="Preview"] ol[aria-label="Methodology"]')).toBe("column");
    expect(await noSideScroll(page)).toBe(true);
  });
});

test.describe("Your exhbts list", () => {
  test("shows each exhbt's headline number, and a View link for the live ones", async ({ page }) => {
    const name = unique("list");
    await seed(page, name, "premium");
    await signInAs(page, `${name}@example.com`, "/exhbts");
    await expect(page.getByRole("heading", { level: 1, name: "Your projects" })).toBeVisible();
    const rows = page.getByRole("list", { name: "Your projects, in the order on your exhbt" }).getByRole("listitem");
    await expect(rows).toHaveCount(2);
    await expect(rows.first().locator("[data-headline]")).toContainText(/\d/);
    const view = rows.first().getByRole("link", { name: /^View / });
    await expect(view).toHaveAttribute("href", `/p/${name}/gp-reminders`);
    await view.click();
    await page.waitForURL(new RegExp(`/p/${name}/gp-reminders$`));
  });
});

test.describe("Profile photo on Free", () => {
  test("a Free user can upload, replace and remove a photo, and it shows on their preview", async ({ page }) => {
    await signInAs(page, uniqueEmail("freephoto"), "/portfolio?step=you");
    await expect(page.getByRole("heading", { level: 1, name: "Build your exhbt" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "About you" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Upload a photo" })).toBeVisible();

    const png = async () =>
      Buffer.from(
        await page.evaluate(() => {
          const c = document.createElement("canvas");
          c.width = 600;
          c.height = 400;
          const ctx = c.getContext("2d")!;
          ctx.fillStyle = "#4fe9b4";
          ctx.fillRect(0, 0, 600, 400);
          return c.toDataURL("image/png").split(",")[1]!;
        }),
        "base64",
      );
    const choose = async (name: string) => {
      await page.getByTestId("photo-input").setInputFiles({ name, mimeType: "image/png", buffer: await png() });
    };

    await choose("me.png");
    await expect(page.getByRole("status").filter({ hasText: "Photo saved." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Change photo" })).toBeVisible();
    await expect(page.locator('[data-avatar="photo"]').first()).toBeVisible();

    // It shows beside the name on the editing page.
    await page.goto("/exhbts");
    await startBlank(page);
    await page.waitForURL(/\/exhbts\/[0-9a-f-]{36}\/edit$/);
    await expect(page.locator(`${READY} article [data-avatar="photo"]`)).toBeVisible();

    await page.goto("/portfolio?step=you");
    await choose("second.png");
    await expect(page.getByRole("status").filter({ hasText: "Photo saved." })).toBeVisible();
    await page.getByRole("button", { name: "Remove photo" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Photo removed." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Upload a photo" })).toBeVisible();
  });
});

test.describe("Editor preview: the flowchart's words", () => {
  test("a six-box flowchart at 1440 breaks no word on the page a visitor sees", async ({ page }) => {
    await asItWas(page);
    await draftAndOpen(page, "six", { waitForForm: false });
    const steps = ["Define bank and fintech strategies", "Set payoff matrix with openness parameter", "Derive replicator equations and rest points", "Classify stability of each equilibrium", "Select outcome via risk dominance", "Compare with the mandate's aims"];
    while ((await page.getByLabel(/^Box \d$/).count()) < steps.length) {
      await page.locator(`${READY} [data-kind="flow"]`).hover();
      await page.getByRole("button", { name: "Add a box at the end" }).click();
    }
    for (const [i, step] of steps.entries()) await fillBox(page, i + 1, step);
    await seeAsVisitor(page);
    const list = visitorRegion(page).getByRole("list", { name: "Methodology" });
    await expect(list.getByRole("listitem")).toHaveCount(6);
    const split = await list.evaluate((ol) => {
      const out: string[] = [];
      for (const label of ol.querySelectorAll("li > div > span:first-child")) {
        const node = label.firstChild;
        if (!node) continue;
        for (const m of (node.textContent ?? "").matchAll(/\S+/g)) {
          const r = document.createRange();
          r.setStart(node, m.index!);
          r.setEnd(node, m.index! + m[0].length);
          if (r.getClientRects().length !== 1) out.push(m[0]);
        }
      }
      return out;
    });
    expect(split).toEqual([]);
  });
});
