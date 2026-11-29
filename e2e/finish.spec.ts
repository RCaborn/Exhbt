import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { BILLING_PERIOD, PLAN_NAMES, PRICES } from "../lib/entitlements";
import { liveLine, portfolioAddress } from "../lib/exhbt/publish-words";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { openBankingDoc } from "../lib/exhbt/sample";
import { portfolioHost } from "../lib/hosts";
import { freshName, openDoc, openNew, waitSaved } from "./page-editor";

/*
 * The finish (components/finish, decision 0033's fourth), tested where it is drawn: /dev/finish, one state to a page,
 * and at the end of this file where a person meets it, at the end of the exhbt editor's publish step.
 * Run: E2E_PORT=3355 npx playwright test e2e/finish.spec.ts --workers=1
 */
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const LINK = `${portfolioHost("amara")}/gp-reminders`;
const LONG = "amara-chidinma-okafor-williams";

async function scan(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(violations.map((v) => `${label}: ${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
}

/** Opens a state's page and its finish; gives back the finish and the button that opened it. */
async function show(page: Page, state: "live" | "link" | "free", form?: "sheet" | "dialog") {
  await page.goto(`/dev/finish?state=${state}${form ? `&form=${form}` : ""}`);
  const opener = page.getByRole("button", { name: "Show the finish" });
  // The page is drawn on the server; its button works once it has hydrated.
  await expect(opener).toBeEnabled();
  await expect(async () => {
    await opener.click();
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 2000 });
  }).toPass();
  return { finish: page.getByRole("dialog"), opener };
}

/** Everything the finish says, seen or not: its text, alt texts and accessible names. */
const everyWord = (page: Page) =>
  page.getByRole("dialog").evaluate((d) =>
    [d.getAttribute("aria-label"), d.textContent, ...[...d.querySelectorAll("*")].flatMap((e) => [e.getAttribute("aria-label"), e.getAttribute("alt"), e.getAttribute("title")])].filter(Boolean).join(" \n "),
  );

const primaries = (page: Page) => page.getByRole("dialog").locator('.astryx-button[data-variant="primary"]');

/**
 * Turns the mouse wheel over the finish, as a person scrolls it, until `target` is wholly inside the window. A box
 * that clips with overflow hidden does not move for the wheel; Playwright's own click would scroll even that box, by
 * script, so it is never what brings a part into view here.
 */
async function wheelInto(page: Page, target: Locator) {
  const dialog = (await page.getByRole("dialog").boundingBox())!;
  await page.mouse.move(dialog.x + dialog.width / 2, dialog.y + dialog.height / 2);
  const box = (await target.boundingBox())!;
  const [top, bottom] = [dialog.y + 24, dialog.y + dialog.height - 24];
  const by = box.y < top ? box.y - top : box.y + box.height > bottom ? box.y + box.height - bottom : 0;
  if (by) await page.mouse.wheel(0, by);
  await expect(target).toBeInViewport({ ratio: 1 });
}

test.describe("a publish on a plan with an address", () => {
  test("the panel: the line, three ticks, the address set large, Copy link and View it", async ({ page }) => {
    const { finish } = await show(page, "live");
    await expect(finish).toHaveAccessibleName(liveLine(false, false));
    await expect(finish).toHaveClass(/astryx-dialog/);
    await expect(finish.locator("[data-finish-form]")).toHaveAttribute("data-finish-form", "dialog");
    await expect(finish.getByRole("heading", { level: 2, name: "It's live on your portfolio." })).toBeVisible();

    const checks = finish.getByRole("list", { name: "Can you trust it?" }).getByRole("listitem");
    await expect(checks).toHaveText(["Confirmed by Amara", "Source attached", "Checked by exhbt"]);
    await expect(checks.locator("[data-tick]")).toHaveCount(3);

    // The address is the loudest line there: the theme's display type, on ink, the name in mint.
    const address = finish.locator("[data-finish-address]");
    await expect(address).toContainText(portfolioHost("amara"));
    await expect(address).toContainText("/gp-reminders");
    const display = address.locator('[data-type="display-2"]');
    await expect(display).toBeVisible();
    const sizes = await finish.evaluate((d) => {
      const px = (el: Element | null) => (el ? parseFloat(getComputedStyle(el).fontSize) : 0);
      return { address: px(d.querySelector('[data-finish-address] [data-type="display-2"]')), title: px(d.querySelector("h2")) };
    });
    expect(sizes.address).toBeGreaterThan(sizes.title);

    // The spacing tokens the finish names resolve under the theme: the dialog keeps a height cap inside the window.
    const cap = await finish.evaluate((d) => ({ max: getComputedStyle(d).maxHeight, step: getComputedStyle(d).getPropertyValue("--spacing-3").trim() }));
    expect(parseFloat(cap.max)).toBeLessThan(900);
    expect(cap.step).not.toBe("");

    // One green button, and it is Copy link.
    await expect(primaries(page)).toHaveCount(1);
    await expect(primaries(page)).toHaveAccessibleName("Copy link");
    await expect(finish.getByRole("link", { name: "View it" })).toHaveAttribute("href", "/demo/gp-reminders");
  });

  test("a quiet link to the portfolio under the address: a link, not a button", async ({ page }) => {
    const { finish } = await show(page, "live");
    const line = finish.locator("[data-finish-portfolio]");
    await expect(line).toHaveText(`It's on your portfolio: ${portfolioHost("amara")}`);
    const link = line.getByRole("link", { name: portfolioHost("amara"), exact: true });
    await expect(link).toHaveAttribute("href", `https://${portfolioHost("amara")}`);
    // Not a second button: Copy link stays the only primary, and the link is not drawn as an Astryx button.
    await expect(link).not.toHaveClass(/astryx-button/);
    await expect(primaries(page)).toHaveCount(1);
    // Its underline shows on ink at rest, in the on-ink grey (graphite would be 1.9:1 there), and turns mint under the pointer.
    await expect(link).toHaveCSS("text-decoration-color", "rgb(201, 203, 207)");
    await link.hover();
    await expect(link).toHaveCSS("text-decoration-color", "rgb(79, 233, 180)");
  });

  test("Copy link copies the exhbt's link and says so", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const { finish } = await show(page, "live");
    await finish.getByRole("button", { name: "Copy link" }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`https://${LINK}`);
    // Said on the button, and by a toast drawn inside the dialog, where a screen reader can hear it.
    await expect(finish.getByRole("button", { name: "Link copied" })).toBeVisible();
    await expect(finish.locator(".astryx-toast").filter({ hasText: "Link copied" })).toBeVisible();
    // Then it offers to copy again.
    await expect(finish.getByRole("button", { name: "Copy link" })).toBeVisible({ timeout: 6000 });
  });

  test("when the link can't be copied it says so, and gives the link", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("no")) }, configurable: true });
    });
    const { finish } = await show(page, "live");
    await finish.getByRole("button", { name: "Copy link" }).click();
    // An error toast inside the dialog: it stays until it is dismissed, and it can be.
    const sorry = finish.locator(".astryx-toast").filter({ hasText: `We couldn't copy it. The link is https://${LINK}` });
    await expect(sorry).toBeVisible();
    await expect(finish.getByRole("button", { name: "Copy link" })).toBeVisible();
    await page.waitForTimeout(6000);
    await expect(sorry).toBeVisible();
    await finish.getByRole("button", { name: "Dismiss notification" }).click();
    await expect(sorry).toBeHidden();
  });

  test("the link as it looks once pasted: the exhbt's preview picture, its title, its description and its host", async ({ page }) => {
    const { finish } = await show(page, "live");
    await expect(finish.getByRole("heading", { level: 3, name: "How it looks when you paste it" })).toBeVisible();
    const preview = finish.locator("[data-finish-preview]");
    const picture = preview.getByRole("img");
    await expect(picture).toHaveAttribute("src", /\/preview\.png/);
    await expect(picture).toHaveAttribute("alt", /Amara Okafor/);
    await expect(picture).toHaveJSProperty("complete", true);
    expect(await picture.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1200);
    await expect(preview).toContainText("Does the timing of a reminder text cut missed GP appointments? · Amara Okafor");
    await expect(preview).toContainText(portfolioHost("amara"));
  });

  test("one next step: Add your next exhbt", async ({ page }) => {
    const { finish } = await show(page, "live");
    const next = finish.getByRole("link", { name: "Add your next exhbt" });
    await expect(next).toHaveAttribute("href", "/exhbts/new");
    await expect(next).toHaveAttribute("data-variant", "secondary");
  });

  test("it is announced: focus goes to its first line, a status line says what happened, and focus goes back", async ({ page }) => {
    const { finish, opener } = await show(page, "live");
    await expect(finish.getByRole("heading", { level: 2 })).toBeFocused();
    await expect(finish.locator("[data-finish-said]")).toHaveText(`Does the timing of a reminder text cut missed GP appointments? is live at ${LINK}.`);
    // While it is open, Tab never lands on the page behind it (a modal's Tab may pass through the browser's own bar, when nothing in the page has focus).
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest("dialog"))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(finish).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("the close button closes it and focus goes back", async ({ page }) => {
    const { finish, opener } = await show(page, "live");
    await finish.getByRole("button", { name: "Close" }).click();
    await expect(finish).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("an exhbt off the portfolio, with no file: the line says its link, two ticks, and a long name stays inside", async ({ page }) => {
    const { finish } = await show(page, "link");
    await expect(finish).toHaveAccessibleName(liveLine(false, true));
    expect(await everyWord(page)).not.toMatch(/on your portfolio/i);
    // The portfolio is still a click away, without saying the exhbt is listed on it.
    await expect(finish.locator("[data-finish-portfolio]")).toHaveText(`Your portfolio: ${portfolioHost(LONG)}`);
    await expect(finish.locator("[data-finish-portfolio]").getByRole("link")).toHaveAttribute("href", `https://${portfolioHost(LONG)}`);
    await expect(finish.getByRole("list", { name: "Can you trust it?" }).getByRole("listitem")).toHaveText(["Confirmed by Amara", "Checked by exhbt"]);
    await expect(finish.locator("[data-finish-address]")).toContainText(portfolioHost(LONG));
    expect(await finish.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
  });

  test("the ticks fill and the address settles on the theme's motion tokens", async ({ page }) => {
    await page.goto("/dev/finish?state=live");
    const opener = page.getByRole("button", { name: "Show the finish" });
    await expect(opener).toBeEnabled();
    await page.waitForTimeout(500);
    await opener.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    const names = await page.evaluate(() => document.getAnimations().map((a) => (a as CSSAnimation).animationName ?? ""));
    expect(names.filter((n) => n === "finish-fill")).toHaveLength(3);
    expect(names).toContain("finish-settle");
    // Each takes its time and its curve from the theme, never from a literal.
    const css = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      const tick = getComputedStyle(document.querySelector("dialog [data-finish-check] [data-tick]")!);
      const address = getComputedStyle(document.querySelector("dialog [data-finish-address]")!);
      const seconds = (v: string) => (v.trim().endsWith("ms") ? parseFloat(v) / 1000 : parseFloat(v));
      return {
        tick: seconds(tick.animationDuration),
        address: seconds(address.animationDuration),
        medium: seconds(root.getPropertyValue("--duration-medium")),
        slow: seconds(root.getPropertyValue("--duration-slow")),
      };
    });
    expect(css.medium).toBeGreaterThan(0);
    expect(css.tick).toBeCloseTo(css.medium, 3);
    expect(css.address).toBeCloseTo(css.slow, 3);
    // It runs once and rests: nothing is left running.
    await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length), { timeout: 8000 }).toBe(0);
  });

  test("with reduced motion nothing animates, and everything is there", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const { finish } = await show(page, "live");
    await page.waitForTimeout(500);
    const running = await page.evaluate(() => document.getAnimations().map((a) => `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? "?"}:${a.playState}`));
    expect(running).toEqual([]);
    await expect(finish.locator("[data-tick]").first()).toHaveCSS("opacity", "1");
    await expect(finish.locator("[data-finish-address]")).toHaveCSS("opacity", "1");
  });
});

/*
 * A window too short for the panel: a 1366 by 768 laptop at 200% zoom (about 683 by 330), a phone turned sideways
 * (667 by 375). The dialog keeps inside the window, so the panel scrolls inside it, and nothing is out of reach.
 */
test.describe("on a short window", () => {
  for (const [width, height] of [
    [700, 360],
    [667, 375],
  ] as const) {
    test(`${width} by ${height}: the panel scrolls inside the dialog to Copy link, which copies, and on to the next step; Close is reached`, async ({ page, context }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.setViewportSize({ width, height });
      const { finish, opener } = await show(page, "live");
      const form = finish.locator("[data-finish-form]");
      await expect(form).toHaveAttribute("data-finish-form", "dialog");
      await expect(form).toHaveCSS("overflow-y", "auto");

      const copy = finish.getByRole("button", { name: "Copy link" });
      await wheelInto(page, copy);
      await copy.click();
      await expect(finish.getByRole("button", { name: "Link copied" })).toBeVisible();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`https://${LINK}`);
      await expect(finish.getByRole("link", { name: "View it" })).toBeInViewport();

      // The link as it looks once pasted (its picture is taller than this window; its words are below it), and the one next step, are further down.
      await wheelInto(page, finish.locator("[data-finish-preview] figcaption"));
      await wheelInto(page, finish.getByRole("link", { name: "Add your next exhbt" }));

      // Close is back at the top, and closes it.
      const close = finish.getByRole("button", { name: "Close" });
      await wheelInto(page, close);
      await close.click();
      await expect(finish).toBeHidden();
      await expect(opener).toBeFocused();
    });
  }

  test("two columns on a short window: the panel scrolls to its foot, and Close stays at the top right in view", async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 420 });
    const { finish, opener } = await show(page, "live");
    await wheelInto(page, finish.getByRole("link", { name: "Add your next exhbt" }));
    // Both halves end together, so the foot of the ink half, with Copy link, is in view too.
    await expect(finish.getByRole("button", { name: "Copy link" })).toBeInViewport();
    // Not scrolled back: Close is where it was, over the white half.
    const close = finish.getByRole("button", { name: "Close" });
    await expect(close).toBeInViewport({ ratio: 1 });
    const [c, d] = [(await close.boundingBox())!, (await finish.boundingBox())!];
    expect(d.x + d.width - (c.x + c.width)).toBeLessThan(40);
    expect(c.y - d.y).toBeLessThan(40);
    await close.click();
    await expect(finish).toBeHidden();
    await expect(opener).toBeFocused();
  });
});

test.describe("on Free", () => {
  test("it says only you can see it, and never says live", async ({ page }) => {
    const { finish } = await show(page, "free");
    await expect(finish).toHaveAccessibleName("Saved to your portfolio");
    await expect(finish.getByRole("heading", { level: 2, name: "Saved to your portfolio" })).toBeFocused();
    await expect(finish.getByText("Only you can see it.", { exact: true })).toBeVisible();
    await expect(finish.locator("[data-finish-said]")).toHaveText("Saved to your portfolio as a draft. Only you can see it.");
    expect(await everyWord(page)).not.toMatch(/\blive\b/i);
    // Nothing that belongs to an exhbt that is out: no ticks, no link preview, no Copy link.
    await expect(finish.locator("[data-tick]")).toHaveCount(0);
    await expect(finish.locator("[data-finish-preview]")).toHaveCount(0);
    await expect(finish.getByRole("button", { name: "Copy link" })).toHaveCount(0);
  });

  test("the upgrade is offered once, as the one green button, with Back to your portfolio the quiet second", async ({ page }) => {
    const { finish } = await show(page, "free");
    // The plan's name and price are read from lib/entitlements.ts, as the page reads them.
    const upgrade = `Upgrade to ${PLAN_NAMES.premium} (${PRICES.premium} a ${BILLING_PERIOD})`;
    await expect(primaries(page)).toHaveCount(1);
    await expect(primaries(page)).toHaveAccessibleName(upgrade);
    await expect(primaries(page)).toHaveAttribute("href", "/account/billing");
    await expect(finish.getByRole("link", { name: /upgrade|pricing|plans/i })).toHaveCount(1);
    const back = finish.getByRole("link", { name: "Back to your portfolio" });
    await expect(back).toHaveAttribute("data-variant", "secondary");
    await expect(finish.getByText(`${PLAN_NAMES.premium} puts it online at your address, like ${portfolioHost("yourname")}`)).toBeVisible();
  });

  test("Escape closes it and focus goes back", async ({ page }) => {
    const { finish, opener } = await show(page, "free");
    await page.keyboard.press("Escape");
    await expect(finish).toBeHidden();
    await expect(opener).toBeFocused();
  });
});

test.describe("axe on the dev page", () => {
  for (const state of ["live", "link", "free"] as const) {
    test(`${state}: at rest and with the finish open`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/dev/finish?state=${state}`);
      await expect(page.getByRole("button", { name: "Show the finish" })).toBeEnabled();
      await scan(page, `${state}, rest`);
      await show(page, state);
      await scan(page, `${state}, open`);
    });
  }
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the finish is a bottom sheet with the same parts, nothing runs off the side, and focus goes back", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const { finish, opener } = await show(page, "link");
    await expect(finish.locator("[data-finish-form]")).toHaveAttribute("data-finish-form", "sheet");
    await expect(page.locator('[class*="bottom-sheet"]').first()).toBeAttached();
    await expect(finish).toHaveAccessibleName(liveLine(false, true));
    await expect(finish.getByRole("heading", { level: 2 })).toBeFocused();
    await expect(primaries(page)).toHaveCount(1);
    const box = await finish.locator("[data-finish]").boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(await finish.locator("[data-finish]").evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    await finish.getByRole("button", { name: "Copy link" }).click();
    await expect(finish.getByRole("button", { name: "Link copied" })).toBeVisible();
    // The next step is in the sheet, a scroll away.
    const next = finish.getByRole("link", { name: "Add your next exhbt" });
    await next.scrollIntoViewIfNeeded();
    await expect(next).toBeInViewport();
    await finish.getByRole("button", { name: "Close" }).click();
    await expect(finish).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("Free on a phone: the same words, one green button, and axe passes", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const { finish } = await show(page, "free");
    await expect(finish.locator("[data-finish-form]")).toHaveAttribute("data-finish-form", "sheet");
    await expect(page.locator('[class*="bottom-sheet"]').first()).toBeAttached();
    await expect(primaries(page)).toHaveCount(1);
    expect(await everyWord(page)).not.toMatch(/\blive\b/i);
    await scan(page, "free, phone");
  });

  test("axe passes on the published finish on a phone", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await show(page, "live");
    await scan(page, "live, phone");
  });
});

/*
 * Where a person meets it: the exhbt editor's publish step (components/exhbt-editor/sheets/PublishSheet.tsx). A first
 * publish ends on the finish, built from the exhbt that went out; closing it closes the sheet with it.
 */
test.describe("in the exhbt editor", () => {
  const sheet = (page: Page) => page.locator('dialog[data-sheet="publish"]');
  const review = (page: Page) => page.getByRole("button", { name: "Review and publish" });

  /** A complete exhbt that has never been published, published: the finish is open. Gives back the username. */
  async function publishFirst(page: Page) {
    const user = freshName("fin");
    const id = await openNew(page, user);
    await page.evaluate((d) => window.__exhbtEditor!.patchDoc(() => d), openBankingDoc as ExhbtDoc as never);
    await waitSaved(page, id);
    await review(page).click();
    await sheet(page).getByLabel("This is my work, and the numbers are true").check();
    await sheet(page).getByRole("button", { name: "Publish", exact: true }).click();
    await expect(page.locator('[data-finish="live"]')).toBeVisible();
    return user;
  }

  test("a first publish ends on the finish, from the exhbt that went out; the sheet is not drawn under it; closing gives the focus back; axe passes", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const user = await publishFirst(page);
    const finish = page.getByRole("dialog", { name: liveLine(false, false) });
    await expect(finish.locator("[data-finish-form]")).toHaveAttribute("data-finish-form", "dialog");
    await expect(finish.getByRole("heading", { level: 2, name: liveLine(false, false) })).toBeFocused();
    // The exhbt's own facts: its author's first name, its file, its address and its link.
    const owner = (await page.locator('[data-editor="page"] article').getByText(/^Confirmed by /).first().textContent())!.trim();
    expect(owner).toMatch(/^Confirmed by \S+$/);
    await expect(finish.locator("[data-finish-check]")).toHaveText([owner, ...(openBankingDoc.evidence ? ["Source attached"] : []), "Checked by exhbt"]);
    const href = (await finish.getByRole("link", { name: "View it" }).getAttribute("href"))!;
    expect(href).toMatch(new RegExp(`^/p/${user}/[a-z0-9-]+$`));
    const slug = href.split("/").pop()!;
    await expect(finish.locator("[data-finish-address]")).toHaveText(new RegExp(`${user}\\s*\\.exhbt\\.co\\.uk\\s*/${slug}$`));
    await expect(finish.locator('[role="status"][data-finish-said]')).toHaveText(`${openBankingDoc.title} is live at ${portfolioHost(user)}/${slug}.`);
    // The link as it looks once pasted: the exhbt's own preview picture, at an address that carries when it was
    // published (so a browser never shows one it kept from an earlier publish), and the title its page gives.
    const preview = finish.locator("[data-finish-preview]");
    await expect(preview.getByRole("img")).toHaveAttribute("src", new RegExp(`^${href}/preview\\.png\\?v=\\d{13}$`));
    await expect(preview.getByRole("img")).toHaveJSProperty("complete", true);
    expect(await preview.getByRole("img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1200);
    await expect(preview).toContainText(`${openBankingDoc.title} · ${owner.replace("Confirmed by ", "")}`);
    await expect(preview).toContainText(portfolioHost(user));
    // One green button; Copy link copies the link that opens here.
    await expect(primaries(page)).toHaveCount(1);
    await finish.getByRole("button", { name: "Copy link" }).click();
    await expect(finish.getByRole("button", { name: "Link copied" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL(href, page.url()).href);
    await expect(finish.getByRole("link", { name: "Add your next exhbt" })).toHaveAttribute("href", "/exhbts/new");
    // The way to the portfolio is the base "See your portfolio" uses: /p/<name> in development, name.exhbt.co.uk live.
    await expect(finish.locator("[data-finish-portfolio]")).toHaveText(`It's on your portfolio: ${portfolioAddress(`/p/${user}`)}`);
    await expect(finish.locator("[data-finish-portfolio]").getByRole("link")).toHaveAttribute("href", `/p/${user}`);
    // The finish sits over the page: the sheet it is drawn in is not shown under it.
    await expect(sheet(page).locator(".xe-sheet-head")).toBeHidden();
    await scan(page, "editor, finish open");
    // Closing it closes the sheet with it, and the focus is back on what opened the publish step.
    await finish.getByRole("button", { name: "Close" }).click();
    await expect(page.locator('[data-finish="live"]')).toHaveCount(0);
    await expect(sheet(page)).toBeHidden();
    await expect(review(page)).toBeFocused();
    // Now live: opening the step again shows the sheet, with no finish.
    await review(page).click();
    await expect(sheet(page).getByText(/^Live at /)).toBeVisible();
    await expect(page.locator("[data-finish]")).toHaveCount(0);
  });

  test("unpublished and published again, the finish's link picture is at a new address, so the browser shows the new picture", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await publishFirst(page);
    const picture = page.locator("[data-finish-preview]").getByRole("img");
    const first = (await picture.getAttribute("src"))!;
    expect(first).toMatch(/\/preview\.png\?v=\d{13}$/);
    await page.getByRole("dialog", { name: liveLine(false, false) }).getByRole("button", { name: "Close" }).click();
    await expect(page.locator("[data-finish]")).toHaveCount(0);

    // Taken off, then put live again: a first publish once more, so the finish opens again.
    await review(page).click();
    await sheet(page).getByRole("button", { name: "Unpublish" }).click();
    await page.getByRole("button", { name: "Yes, unpublish" }).click();
    await expect(sheet(page).getByRole("button", { name: "Publish", exact: true })).toBeVisible();
    await sheet(page).getByLabel("This is my work, and the numbers are true").check();
    await sheet(page).getByRole("button", { name: "Publish", exact: true }).click();
    await expect(page.locator('[data-finish="live"]')).toBeVisible();
    const second = (await picture.getAttribute("src"))!;
    expect(second).toMatch(/\/preview\.png\?v=\d{13}$/);
    expect(second.split("?")[0]).toBe(first.split("?")[0]);
    expect(second).not.toBe(first);
    await expect(picture).toHaveJSProperty("complete", true);
    expect(await picture.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1200);
  });

  test("publishing changes to a live exhbt says so in the sheet, with no finish", async ({ page }) => {
    await openDoc(page, freshName("fnc"), openBankingDoc as ExhbtDoc, { plan: "premium" });
    await review(page).click();
    await sheet(page).getByLabel("This is my work, and the numbers are true").check();
    await sheet(page).getByRole("button", { name: "Publish changes", exact: true }).click();
    await expect(sheet(page).getByRole("status").filter({ hasText: liveLine(true, false) })).toBeVisible();
    await expect(sheet(page).getByRole("link", { name: "View it" })).toBeVisible();
    await expect(page.locator("[data-finish]")).toHaveCount(0);
  });

  test("the finish stays when the window narrows past 640px and widens again; the publish sheet stays open under it; Escape gives the focus back", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1024, height: 800 });
    await publishFirst(page);
    const form = page.locator('[data-finish="live"]').locator("xpath=ancestor::*[@data-finish-form]");
    await expect(form).toHaveAttribute("data-finish-form", "dialog");
    // Narrowed (a window dragged in, a tablet turned): the finish is now Astryx's bottom sheet, and it is still there.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(form).toHaveAttribute("data-finish-form", "sheet");
    await expect(page.locator('[data-finish="live"]')).toBeVisible();
    expect(await sheet(page).evaluate((d: HTMLDialogElement) => d.open)).toBe(true);
    await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();
    // And widened again: a dialog, still there.
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(form).toHaveAttribute("data-finish-form", "dialog");
    await expect(page.locator('[data-finish="live"]')).toBeVisible();
    expect(await sheet(page).evaluate((d: HTMLDialogElement) => d.open)).toBe(true);
    // Narrow once more, then Escape: the finish and the sheet close together, and the focus is back on the opener.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(form).toHaveAttribute("data-finish-form", "sheet");
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-finish="live"]')).toHaveCount(0);
    await expect(sheet(page)).toBeHidden();
    await expect(review(page)).toBeFocused();
  });

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test("the finish is a bottom sheet over the page; Escape closes it and the sheet, the focus goes back; axe passes", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await publishFirst(page);
      const finish = page.getByRole("dialog", { name: liveLine(false, false) });
      await expect(finish.locator("[data-finish-form]")).toHaveAttribute("data-finish-form", "sheet");
      await expect(finish.getByRole("heading", { level: 2 })).toBeFocused();
      const box = await finish.locator("[data-finish]").boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
      await expect(sheet(page).locator(".xe-sheet-head")).toBeHidden();
      await scan(page, "editor on a phone, finish open");
      await page.keyboard.press("Escape");
      await expect(page.locator('[data-finish="live"]')).toHaveCount(0);
      await expect(sheet(page)).toBeHidden();
      await expect(review(page)).toBeFocused();
    });
  });
});
