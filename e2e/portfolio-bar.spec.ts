import AxeBuilder from "./axe";
import type { Page, Route } from "@playwright/test";
import { PLAN_NAMES } from "../lib/entitlements";
import { portfolioHost } from "../lib/hosts";
import { PORTFOLIO_THEMES } from "../lib/portfolio-themes";
import { asItWas } from "./as-it-was";
import { FULL, fullFixture } from "./fixtures/portfolio-pages";
import { holdBack } from "./helpers";
import { atRest, pressInPlace } from "./page-editor";
import { closePayments, PAYMENTS_NOT_OPEN, priceLinks } from "./payments-closed";
import { HOME, READY, call, countActions, expect, focusedPath, fresh, inWords, openEditor, saveState, setKind, settle, stateNow, test, typeIn, valueAt, waitReady, waitSaved } from "./portfolio-editor";

// The portfolio editor's bar and everything it opens (brief G of docs/briefs/portfolio-first; decision
// 0031, "The bar" and "What is edited where"): the chip, Look, See as a visitor, Job links, the menu and
// the primary button; the Look menu; the photo sheet; Suggest an intro and Your links; the address sheet;
// Team; and the first-run strip. Each test is a person of its own: a seeded portfolio (/dev/portfolio-parity),
// or a brand-new person signed in with a fresh email, put on a plan with /dev/plan.

const BAR = `${READY} [data-bar]`;
const bar = (page: Page) => page.locator(BAR);
const toolbar = (page: Page) => page.getByRole("toolbar", { name: "Your exhbt" });

/** A brand-new person: no address, no exhbts, on `plan`, in the editor. */
async function newPerson(page: Page, tag: string, plan: "free" | "premium" | "max" = "free") {
  await setKind(page, "page");
  const email = `pe-new-${tag}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  const next = plan === "free" ? "/portfolio" : `/dev/plan?plan=${plan}&next=${encodeURIComponent("/portfolio")}`;
  await page.goto(`/auth/dev?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`);
  await waitReady(page);
}

/**
 * Each piece of text inside `sel` whose contrast with the nearest opaque background among its ancestors is
 * under WCAG AA (4.5:1, or 3:1 from 24px, or 18.66px bold). Placeholders are left out, as axe leaves them out.
 */
async function lowContrast(page: Page, sel: string): Promise<string[]> {
  return page.locator(sel).evaluate((root) => {
    const rgba = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number) as number[];
    const lum = ([r, g, b]: number[]) =>
      [r!, g!, b!].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i]!, 0);
    const background = (el: Element): number[] => {
      for (let at: Element | null = el; at; at = at.parentElement) {
        const c = rgba(getComputedStyle(at).backgroundColor);
        if (c.length >= 3 && (c[3] ?? 1) >= 1) return c;
      }
      return [255, 255, 255];
    };
    const out: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || !n.textContent?.trim() || el.closest("[aria-hidden=true]")) continue;
      const s = getComputedStyle(el);
      if (s.visibility === "hidden" || s.display === "none" || el.getClientRects().length === 0) continue;
      const fg = rgba(s.color);
      const bg = background(el);
      const a = fg[3] ?? 1;
      const seen = [0, 1, 2].map((i) => fg[i]! * a + bg[i]! * (1 - a));
      const [hi, lo] = [lum(seen), lum(bg)].sort((x, y) => y - x);
      const ratio = (hi! + 0.05) / (lo! + 0.05);
      const px = parseFloat(s.fontSize);
      const large = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) out.push(`${n.textContent.trim()}: ${ratio.toFixed(2)}`);
    }
    return out;
  });
}

/**
 * The words on the page the tool's button meets, measured apart from the code that places it: text by its
 * Range; a field's words with a canvas in the field's own type, wrapped word by word in its box.
 */
function coveredWords(t: Element): string[] {
  const b = t.querySelector("button")!.getBoundingClientRect();
  const meets = (r: DOMRect) => r.width > 0 && r.height > 0 && r.left < b.right - 1 && r.right > b.left + 1 && r.top < b.bottom - 1 && r.bottom > b.top + 1;
  const home = t.closest("[data-portfolio-home]")!;
  const out: string[] = [];
  const walker = document.createTreeWalker(home, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || !n.textContent?.trim() || t.contains(n) || el.closest("[data-tools], .pe-photo-button, [aria-hidden=true], .sr-only, textarea")) continue;
    const r = document.createRange();
    r.selectNodeContents(n);
    if ([...r.getClientRects()].some(meets)) out.push(`"${n.textContent.trim().slice(0, 24)}"`);
  }
  for (const f of home.querySelectorAll<HTMLTextAreaElement>("textarea")) {
    const text = f.value || f.placeholder;
    if (!text.trim()) continue;
    const s = getComputedStyle(f);
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.font = s.font;
    const box = f.getBoundingClientRect();
    const padL = parseFloat(s.paddingLeft);
    const room = box.width - padL - parseFloat(s.paddingRight);
    const lh = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.3;
    const lines: number[] = [];
    let line = "";
    for (const word of text.split(/\s+/)) {
      const longer = line ? `${line} ${word}` : word;
      if (ctx.measureText(longer).width > room && line) {
        lines.push(ctx.measureText(line).width);
        line = word;
      } else line = longer;
    }
    if (line) lines.push(ctx.measureText(line).width);
    lines.forEach((w, i) => {
      const left = s.textAlign === "right" || s.textAlign === "end" ? box.right - parseFloat(s.paddingRight) - w : s.textAlign === "center" ? box.left + (box.width - w) / 2 : box.left + padL;
      if (meets(new DOMRect(left, box.top + parseFloat(s.paddingTop) + i * lh, w, lh))) out.push(`${f.getAttribute("aria-label")}, line ${i + 1}`);
    });
  }
  return out;
}

test.describe("The bar", () => {
  test("at 1440 the row holds every part, and the chip says the page is live", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openEditor(page, fresh(FULL, "bar-wide"));
    await expect(bar(page).getByRole("heading", { level: 2, name: "Your exhbt" })).toBeVisible();
    await expect(bar(page).locator("[data-chip]")).toHaveAttribute("data-chip", "live");
    await expect(bar(page).locator("[data-chip]")).toContainText("Live");
    const t = toolbar(page);
    for (const name of ["Look", "Undo", "See as a visitor", "Job links", "More", "Share"]) await expect(t.getByRole("button", { name, exact: true })).toBeVisible();
    // The toolbar holds controls only: the heading sits before it, and is not a Tab stop.
    await expect(t.getByRole("heading")).toHaveCount(0);
    await expect(bar(page).getByRole("heading", { level: 2, name: "Your exhbt", exact: true })).toHaveAttribute("tabindex", "-1");
    // The bar is exactly as tall as the exhbt editor's, and stays at the top while the page scrolls.
    const h = await bar(page).evaluate((el) => el.getBoundingClientRect().height);
    expect(h).toBe(56);
    await page.mouse.wheel(0, 1500);
    await expect.poll(() => bar(page).evaluate((el) => el.getBoundingClientRect().top)).toBe(0);
  });

  test("on a phone the chip keeps a word on one line, never the dot alone, and every word in the row is whole", async ({ page }) => {
    for (const [plan, word] of [["premium", "Not live"], ["free", "Preview"]] as const) {
      await newPerson(page, `chip-phone-${plan}`, plan);
      const chip = bar(page).locator("[data-chip]");
      const primary = toolbar(page).getByRole("button", { name: "Claim your address" });
      for (const width of [320, 344, 360, 375, 390, 430, 480, 543]) {
        await page.setViewportSize({ width, height: 800 });
        await expect(chip.locator(".pe-status-short")).toBeVisible();
        await expect(chip.locator(".pe-status-short")).toHaveText(word);
        await expect(bar(page).getByRole("heading", { level: 2, name: "Your exhbt", exact: true })).toBeAttached();
        await expect(primary).toBeInViewport({ ratio: 1 });
        await expect.poll(() => misfits(page), { message: `${plan} at ${width}` }).toEqual([]);
        // "Saved" gives way on the narrowest phones, to a screen reader only: it is always in the page.
        await expect(saveState(page)).toContainText("Saved");
      }
      // From here the chip has room for all of its words, still on one line.
      for (const width of [544, 600, 767]) {
        await page.setViewportSize({ width, height: 800 });
        await expect(chip.locator(".pe-status-short")).toBeHidden();
        await expect.poll(() => misfits(page), { message: `${plan} at ${width}` }).toEqual([]);
      }
    }
  });

  test("at 700 Look, Undo, See as a visitor and Job links fold into the menu", async ({ page }) => {
    await asItWas(page);
    await page.setViewportSize({ width: 700, height: 900 });
    await openEditor(page, fresh(FULL, "bar-narrow"));
    const t = toolbar(page);
    await expect(t.getByRole("button", { name: "Share", exact: true })).toBeVisible();
    await expect(bar(page).locator("[data-save]")).toBeVisible();
    for (const name of ["Look", "Undo", "See as a visitor", "Job links"]) await expect(t.getByRole("button", { name, exact: true })).toHaveCount(0);
    await t.getByRole("button", { name: "More" }).click();
    const menu = page.getByRole("menu");
    for (const name of ["Undo", "Look", "See as a visitor", "Job links", "Team projects", "Show the guide", "Use the step builder"]) await expect(menu.getByRole("menuitem", { name })).toBeVisible();
    // Look from the menu is a sheet, and choosing a look there applies it.
    await menu.getByRole("menuitem", { name: "Look" }).click();
    const sheet = page.locator('[data-sheet="look"]');
    await expect(sheet.getByRole("radio", { name: /Night/ })).toBeVisible();
    await sheet.getByRole("radio", { name: /Night/ }).check();
    await expect.poll(() => valueAt(page, "arrangement.themeId")).toBe("night");
  });

  /** What doesn't fit: a page that scrolls sideways, and a part of the bar cut short, over the one before it or past the window's edge. */
  const misfits = (page: Page) =>
    bar(page).evaluate((el) => {
      const out = document.documentElement.scrollWidth > window.innerWidth ? [`the page is ${document.documentElement.scrollWidth} wide`] : [];
      let edge = 0;
      for (const part of el.querySelectorAll<HTMLElement>(".pe-bar-heading, [data-chip], .pe-save-words, .pe-bar-end button:not([popover] *)")) {
        const box = part.getBoundingClientRect();
        // For a screen reader only at this width, or not there at all.
        if (box.width <= 1) continue;
        const name = part.getAttribute("aria-label") ?? part.innerText;
        if (box.left < edge - 1) out.push(`${name} is over the part before it`);
        if (box.right > window.innerWidth) out.push(`${name} is past the edge`);
        // On a phone a button is a finger tall. Words are one line at every width.
        if (box.height > (part.matches("button") && window.innerWidth < 768 ? 44 : 36)) out.push(`${name} is ${box.height} tall`);
        if (part.matches("[data-chip]") && [...part.children].some((w) => w.getBoundingClientRect().height > 24)) out.push(`${name} is on two lines`);
        // The label's own box gives its moving arrow 4px (decision 0043).
        for (const n of part.matches("button") ? part.querySelectorAll("*") : []) if (n.scrollWidth > n.clientWidth + 4 && getComputedStyle(n).overflowX !== "visible" && !n.matches(".pe-undo-for")) out.push(`${name} is cut short`);
        edge = Math.max(edge, box.right);
      }
      return out;
    });

  test("from an iPad held upright to a laptop nothing in the row is cut short, with an address or without one, and once there is something to undo", async ({ page }) => {
    await asItWas(page);
    const fits = async (who: string) => {
      for (const width of [768, 820, 1024, 1071, 1072, 1133, 1279, 1280]) {
        await page.setViewportSize({ width, height: 1000 });
        // From 67rem these four are words. Under it each is its icon, with the same name.
        const words = width >= 1072;
        for (const name of ["Look", "See as a visitor", "Job links"]) await expect(toolbar(page).getByRole("button", { name, exact: true })).toHaveText(words ? new RegExp(name) : "");
        await expect(toolbar(page).getByRole("button", { name: /^Undo/ })).toHaveText(words ? /Undo/ : "");
        await expect.poll(() => misfits(page), { message: `${who} at ${width}` }).toEqual([]);
      }
    };
    await newPerson(page, "bar-fits", "premium");
    await fits("no address");
    await openEditor(page, fresh(FULL, "bar-fits"));
    await fits("an address");
    await toolbar(page).getByRole("button", { name: "Look", exact: true }).click();
    await page.getByRole("radio", { name: /Night/ }).check();
    await page.keyboard.press("Escape");
    await expect(toolbar(page).getByRole("button", { name: /^Undo: / })).toBeVisible();
    await fits("something to undo");
  });

  test("on an iPad held upright an icon's tooltip names it, and what it opens closes back to it", async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await openEditor(page, fresh(FULL, "bar-icons"));
    const look = toolbar(page).getByRole("button", { name: "Look", exact: true });
    await look.hover();
    await expect(page.getByRole("tooltip").filter({ hasText: "Look" })).toBeVisible();
    await look.click();
    await expect(page.getByRole("dialog", { name: "Your look" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(look).toBeFocused();
  });

  test("a save that fails keeps every button whole: only its words are cut short, and Retry is there", async ({ page }) => {
    await openEditor(page, fresh(FULL, "bar-failed"), { query: "?save=fail" });
    await typeIn(page, "profile.headline", "Words the server refused");
    await expect(saveState(page)).toContainText("Not saved.");
    // On a phone, what went wrong and Retry take the green button's place until the change is saved.
    for (const width of [320, 390, 543, 768, 1024, 1072]) {
      await page.setViewportSize({ width, height: 1000 });
      await expect(saveState(page).getByRole("button", { name: "Retry" })).toBeInViewport({ ratio: 1 });
      await expect.poll(() => misfits(page), { message: `at ${width}` }).toEqual([]);
      const primary = toolbar(page).getByRole("button", { name: "Share", exact: true });
      if (width < 544) await expect(primary).toBeHidden();
      else await expect(primary).toBeInViewport({ ratio: 1 });
    }
    // Retry goes as it is pressed. The focus stays in the bar, not at the top of the page.
    await saveState(page).getByRole("button", { name: "Retry" }).press("Enter");
    await expect(page.locator("#pe-heading")).toBeFocused();
  });

  /** Every save waits until `fail` is called, then finds no network. */
  async function holdSaves(page: Page) {
    let fail!: () => void;
    const failed = new Promise<void>((done) => (fail = done));
    const hold = async (route: Route) => {
      if (route.request().method() !== "POST") return route.fallback();
      await failed;
      await route.abort();
    };
    await page.route(/\/portfolio(\?|$)/, hold);
    return { fail, again: () => page.unroute(/\/portfolio(\?|$)/, hold) };
  }

  test("on a phone, while a change isn't saved, what the green button does is in the menu, and the keyboard still reaches the bar", async ({ page }) => {
    // Free, full, with payments closed: the green button is See as a visitor, and then the only way back from it.
    await closePayments(page);
    await openEditor(page, fresh(fullFixture("pp-unsaved", null, "free"), "bar-unsaved"));
    await page.setViewportSize({ width: 390, height: 844 });
    const t = toolbar(page);
    const [green, retry, more] = [t.getByRole("button", { name: /^(See as a visitor|Back to editing)$/ }), t.getByRole("button", { name: "Retry" }), t.getByRole("button", { name: "More", exact: true })];
    const menu = page.getByRole("menu");
    const saves = await holdSaves(page);
    await typeIn(page, "profile.headline", "Words that found no network");
    await green.click();
    await expect(green).toHaveText("Back to editing");
    await green.focus();
    saves.fail();
    await expect(saveState(page)).toContainText("Not saved.");
    await expect(green).toBeHidden();
    // The focus went from it to what can be done. The arrow keys go round what is there, and one Tab stop is left.
    await expect(retry).toBeFocused();
    for (const [key, to] of [["ArrowRight", more], ["ArrowRight", retry], ["End", more], ["Home", retry]] as const) {
      await page.keyboard.press(key);
      await expect(to, key).toBeFocused();
    }
    await expect(t.locator("button[tabindex='0']").filter({ visible: true })).toHaveCount(1);

    await more.click();
    await expect(menu.getByRole("menuitem", { name: "Your address", exact: true })).toHaveCount(1);
    await expect(menu.getByRole("menuitem", { name: "Share", exact: true })).toHaveCount(0);
    await menu.getByRole("menuitem", { name: "Back to editing", exact: true }).click();
    await expect.poll(() => page.evaluate(() => window.__portfolioEditor!.ui().visitor)).toBe(false);

    // Saved, it is back in the row, and out of the menu.
    await saves.again();
    await retry.click();
    await waitSaved(page);
    await expect(green).toHaveText("See as a visitor");
    await expect.poll(() => misfits(page)).toEqual([]);
    await more.click();
    await expect(menu.getByRole("menuitem", { name: "Team projects" })).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: /See as a visitor|Back to editing/ })).toHaveCount(0);
  });

  test("on a phone, a sheet the green button opened gives the focus to the bar when that button has made way", async ({ page }) => {
    await openEditor(page, fresh(FULL, "bar-sheet-back"));
    await page.setViewportSize({ width: 390, height: 844 });
    const share = toolbar(page).getByRole("button", { name: "Share", exact: true });
    const saves = await holdSaves(page);
    await typeIn(page, "profile.headline", "Words that found no network");
    await share.click();
    await expect(page.locator('[data-sheet="address"]')).toBeVisible();
    saves.fail();
    await expect(bar(page).locator("[data-save]")).toHaveAttribute("data-save", "error");
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-sheet="address"]')).toBeHidden();
    await expect(share).toBeHidden();
    await expect(page.locator("#pe-heading")).toBeFocused();
  });

  test("See as a visitor turns the visitor's view on and off", async ({ page }) => {
    await openEditor(page, fresh(FULL, "bar-visitor"));
    const toggle = toolbar(page).getByRole("button", { name: "See as a visitor" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => page.evaluate(() => window.__portfolioEditor!.ui().visitor)).toBe(true);
    await toggle.click();
    await expect.poll(() => page.evaluate(() => window.__portfolioEditor!.ui().visitor)).toBe(false);
  });

  test("the chip says Preview only on Free, and Not online yet with no address or nothing live", async ({ page }) => {
    await newPerson(page, "chip-free");
    await expect(bar(page).locator("[data-chip]")).toHaveAttribute("data-chip", "preview");
    await expect(bar(page).locator("[data-chip]")).toContainText("Preview only");
    await expect(toolbar(page).getByRole("button", { name: "Claim your address" })).toBeVisible();
  });

  test("on a paid plan with no address the chip says Not online yet, and the primary button claims one", async ({ page }) => {
    await newPerson(page, "chip-paid", "premium");
    await expect(bar(page).locator("[data-chip]")).toHaveAttribute("data-chip", "offline");
    await expect(bar(page).locator("[data-chip]")).toContainText("Not online yet");
  });

  test("with an address and every exhbt hidden, the page is not online", async ({ page }) => {
    const f = fresh({ ...fullFixture("x", null, "max"), exhbts: fullFixture("x", null).exhbts.map((e) => ({ ...e, hidden: true })) }, "chip-hidden");
    await openEditor(page, f);
    await expect(bar(page).locator("[data-chip]")).toHaveAttribute("data-chip", "offline");
  });
});

test.describe("The Look menu", () => {
  test("each open look applies at once, is saved, and Undo names it", async ({ page }) => {
    await asItWas(page);
    await openEditor(page, fresh(FULL, "look-open"));
    await toolbar(page).getByRole("button", { name: "Look" }).click();
    const menu = page.locator("[data-look-menu]");
    await expect(menu).toBeVisible();
    // A list: each look by name, with its faces named.
    await expect(menu.getByRole("radio")).toHaveCount(8);
    await expect(menu).toContainText("Bricolage Grotesque");
    for (const [name, id] of [
      [/Night/, "night"],
      [/Mono/, "mono"],
      [/Classic/, "classic"],
    ] as const) {
      await menu.getByRole("radio", { name }).check();
      await expect.poll(() => valueAt(page, "arrangement.themeId")).toBe(id);
      await expect(page.locator(`${READY} [data-portfolio-home]`)).toHaveAttribute("data-look", id);
    }
    await expect(page.locator(`${READY} #pe-undo`)).toHaveAccessibleName(/Undo: changed the look to Classic/);
    // A colourway is a swatch under its look.
    await menu.locator('[data-variant-option="classic-burgundy"] input').check();
    await expect.poll(() => valueAt(page, "arrangement.themeId")).toBe("classic-burgundy");
    await waitSaved(page);
    await page.reload();
    await waitReady(page);
    expect((await stateNow(page)).arrangement.themeId).toBe("classic-burgundy");
  });

  test("a locked look previews under a line, is never saved, and is not what a visitor sees", async ({ page }) => {
    await openEditor(page, fresh({ ...fullFixture("x", null, "premium") }, "look-locked"));
    await toolbar(page).getByRole("button", { name: "Look" }).click();
    const menu = page.locator("[data-look-menu]");
    const locked = menu.locator('[data-locked="true"]').first();
    // Premium has some of the looks, not all (themeAllowance).
    await expect(locked).toBeVisible();
    const look = await locked.getAttribute("data-look-option");
    await locked.getByRole("radio").check();
    await expect(page.locator(`${READY} [data-portfolio-home]`)).toHaveAttribute("data-look", look!);
    const line = page.locator("[data-look-preview]");
    await expect(line).toContainText(/Preview of .+, comes with/);
    await expect(line.getByRole("link", { name: "See plans" })).toHaveAttribute("href", "/account/billing");
    expect(await valueAt(page, "arrangement.themeId")).toBe("exhbt");
    await page.keyboard.press("Escape");
    await line.getByRole("button", { name: "Back to yours" }).click();
    await expect(line).toHaveCount(0);
    await expect(page.locator(`${READY} [data-portfolio-home]`)).toHaveAttribute("data-look", "exhbt");
  });
});

test.describe("The first minute", () => {
  test("a new person sees the strip, each item goes to its field, and ticks as it is done", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await newPerson(page, "first");
    const strip = page.locator('[data-first-run="wide"]');
    await expect(strip).toBeVisible();
    await expect(strip.getByRole("heading", { name: "Your exhbt in three steps" })).toBeVisible();
    // Three steps, the first already done: signing up was it.
    for (const name of ["Account", "Your exhbt", "Your first project"]) await expect(strip.locator(".pe-first-steps")).toContainText(name);
    await expect(strip).toHaveAttribute("data-step", "page");
    // Nothing says yet what job they want, so it is asked first.
    await expect(strip.locator("[data-todo]").first()).toHaveAttribute("data-todo", "aim");
    await strip.getByRole("button", { name: /^One line about you/ }).click();
    await expect.poll(() => focusedPath(page)).toBe("profile.headline");
    await expect(page.locator("[data-point]")).toHaveCount(1);
    await page.keyboard.type("Data analyst in training");
    await expect(strip.locator('[data-todo="headline"]')).toHaveAttribute("data-done", "true");
    await strip.getByRole("button", { name: /^Pick a look/ }).click();
    await expect(page.locator("[data-look-menu]")).toBeVisible();
    // Free has one look: looking through them, and keeping it, is the choice.
    await page.keyboard.press("Escape");
    await expect(strip.locator('[data-todo="look"]')).toHaveAttribute("data-done", "true");
    // Skip goes straight to the project step.
    await strip.getByRole("button", { name: "Skip to your first project" }).click();
    await expect(strip).toHaveAttribute("data-step", "exhbt");
    // Hide keeps it hidden on the next visit.
    await strip.getByRole("button", { name: "Hide this" }).click();
    await expect(page.locator("[data-first-run]")).toHaveCount(0);
    await page.reload();
    await waitReady(page);
    await expect(page.locator("[data-first-run]")).toHaveCount(0);
  });

  test("with the look the last thing to do, the strip goes as the menu closes, so the page doesn't move behind it", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openEditor(page, fresh(FULL, "last-look"));
    const strip = page.locator('[data-first-run="wide"]');
    const top = () => page.locator(HOME).evaluate((el) => el.getBoundingClientRect().top);
    await settle(page);
    const before = await top();
    await strip.getByRole("button", { name: /^Pick a look/ }).click();
    await expect(page.locator("[data-look-menu]")).toBeVisible();
    await expect(strip.locator('[data-todo="look"]')).toHaveAttribute("data-done", "true");
    await settle(page);
    expect(await top()).toBe(before);
    await page.keyboard.press("Escape");
    await expect(strip).toHaveCount(0);
    // Opened again, the menu doesn't bring it back.
    await toolbar(page).getByRole("button", { name: "Look", exact: true }).click();
    await expect(page.locator("[data-look-menu]")).toBeVisible();
    await expect(strip).toHaveCount(0);
  });

  test("the strip asks for the job or industry when nothing says; given, it is ticked, named and kept, and not asked again", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await newPerson(page, "first-aim");
    // The loading view draws the same item, so nothing moves as the editor arrives.
    expect(await (await page.request.get("/portfolio")).text()).toContain('data-todo="aim"');
    const item = page.locator('[data-first-run="wide"] [data-todo="aim"]');
    await item.getByRole("button", { name: "The job or industry you want", exact: true }).click();
    const sheet = page.locator('[data-sheet="aim"]');
    const job = sheet.getByRole("textbox", { name: "The job or industry you want" });
    await expect(job).toBeFocused();
    await expect(sheet).toContainText("Only you see this.");
    // Empty, it says what to do and stays open.
    await sheet.getByRole("button", { name: "Save" }).click();
    await expect(sheet).toContainText("Type the job or industry you want.");
    await job.fill("  Museum   archivist ");
    await job.press("Enter");
    await expect(sheet).toBeHidden();
    await expect(item).toHaveAttribute("data-done", "true");
    await expect(item.getByRole("button")).toHaveAccessibleName("Aiming for: Museum archivist, done");
    await expect(item.getByRole("button")).toBeFocused();
    // Not a change Undo names, and nothing of it is on the page.
    await expect(page.locator(`${READY} #pe-undo`)).toHaveAccessibleName("Undo");
    await expect(page.locator(HOME)).not.toContainText("Museum archivist");
    await waitSaved(page);
    await page.reload();
    await waitReady(page);
    expect(await valueAt(page, "arrangement.aim")).toBe("Museum archivist");
    await expect(page.locator('[data-first-run="wide"]')).toBeVisible();
    await expect(page.locator("[data-todo='aim']")).toHaveCount(0);
  });

  test("the strip does not ask someone whose page already says what they are looking for", async ({ page }) => {
    await openEditor(page, fresh(FULL, "first-known"));
    await expect(page.locator('[data-first-run="wide"] [data-todo="name"]')).toBeVisible();
    await expect(page.locator("[data-todo='aim']")).toHaveCount(0);
  });

  test("once hidden, the strip is in its cookie, so neither the loading view nor the editor draws it, and nothing moves", async ({ page, context }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Another account's "Hide this" in the same browser hides nothing of this person's.
    await context.addCookies([{ name: "exhbt_strip_hidden", value: "someone-else", url: "http://localhost" }]);
    await newPerson(page, "strip-cookie", "premium");
    await expect(page.locator('[data-first-run="wide"]')).toBeVisible();
    await page.locator("[data-first-run]").getByRole("button", { name: "Hide this" }).click();
    await expect(page.locator("[data-first-run]")).toHaveCount(0);
    const cookie = (await context.cookies()).find((c) => c.name === "exhbt_strip_hidden");
    expect(cookie?.value).not.toBe("someone-else");
    expect(cookie?.sameSite).toBe("Lax");
    expect(cookie!.expires - Date.now() / 1000).toBeGreaterThan(360 * 24 * 3600);
    // The next visit, with the editor's chunk held back as a slow connection holds it.
    const release = await holdBack(page, /PortfolioEditor/);
    await page.goto("/portfolio");
    const loading = page.locator('[data-editor="portfolio"][data-loading]');
    await expect(loading.locator(HOME)).toBeVisible();
    await expect(page.locator("[data-first-run-stand-in]")).toHaveCount(0);
    await settle(page);
    const top = () => page.locator(HOME).first().evaluate((el) => el.getBoundingClientRect().y + window.scrollY);
    const before = await top();
    await release();
    await waitReady(page);
    await settle(page);
    await expect(page.locator("[data-first-run]")).toHaveCount(0);
    expect(await top()).toBe(before);
  });

  test("the two pointers turn on the employer's view and focus the save status, and Show the guide brings the strip back", async ({ page, context }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await newPerson(page, "guide", "premium");
    const strip = page.locator('[data-first-run="wide"]');
    await strip.getByRole("button", { name: "See it as an employer would" }).click();
    await expect.poll(() => page.evaluate(() => window.__portfolioEditor!.ui().visitor)).toBe(true);
    await expect(page.getByTestId("see-as-visitor")).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => page.getByTestId("see-as-visitor").getAttribute("data-point")).toBe("");
    // The strip steps aside while the employer's page is up.
    await expect(page.locator("[data-first-run]")).toHaveCount(0);
    await page.getByTestId("see-as-visitor").click();
    await expect.poll(() => page.evaluate(() => window.__portfolioEditor!.ui().visitor)).toBe(false);
    await expect(strip).toBeVisible();
    await strip.getByRole("button", { name: "It saves as you type" }).click();
    await expect.poll(() => page.locator("[data-save]").getAttribute("data-point")).toBe("");
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest("[data-save]") != null)).toBe(true);
    await strip.getByRole("button", { name: "Hide this" }).click();
    await expect(page.locator("[data-first-run]")).toHaveCount(0);
    expect((await context.cookies()).some((c) => c.name === "exhbt_strip_hidden" && c.value)).toBe(true);
    await toolbar(page).getByRole("button", { name: "More", exact: true }).click();
    await page.getByRole("menuitem", { name: "Show the guide" }).click();
    await expect(strip).toBeVisible();
    expect((await context.cookies()).some((c) => c.name === "exhbt_strip_hidden" && c.value)).toBe(false);
    await page.reload();
    await waitReady(page);
    await expect(page.locator('[data-first-run="wide"]')).toBeVisible();
  });

  test("someone with a name, a headline, a look of their own and exhbts sees no strip", async ({ page }) => {
    await openEditor(page, fresh(fullFixture("x", "classic"), "first-done"));
    await expect(page.locator("[data-first-run]")).toHaveCount(0);
  });

  test("on a narrow window the strip is one line with Next", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await newPerson(page, "first-narrow");
    const strip = page.locator('[data-first-run="narrow"]');
    await expect(strip).toContainText("Step 2 of 3");
    // The job or industry first; closed without an answer, Next goes on to the name.
    await strip.getByRole("button", { name: "Next: The job or industry you want" }).click();
    await expect(page.locator('[data-sheet="aim"]')).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-sheet="aim"]')).toBeHidden();
    await strip.getByRole("button", { name: "Next: Your name" }).click();
    await expect.poll(() => focusedPath(page)).toBe("profile.name");
  });
});

/** A small PNG drawn in the page, for the photo. */
async function png(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 300;
    c.height = 300;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#4fe9b4";
    ctx.fillRect(0, 0, 300, 300);
    return c.toDataURL("image/png").split(",")[1]!;
  });
  return Buffer.from(b64, "base64");
}

test.describe("On the page", () => {
  test("the photo button opens the photo sheet, which adds and removes the photo", async ({ page }) => {
    await newPerson(page, "photo", "premium");
    const button = page.locator(`${READY} [data-photo-button]`).getByRole("button", { name: "Add a photo" });
    await expect(button).toBeVisible();
    await button.click();
    const sheet = page.locator('[data-sheet="photo"]');
    await expect(sheet.getByRole("heading", { name: "Add a photo" })).toBeVisible();
    await sheet.getByTestId("photo-input").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: await png(page) });
    await expect(sheet.getByRole("status").filter({ hasText: "Photo saved." })).toBeVisible();
    await expect(page.locator(`${READY} [data-portfolio-home] [data-avatar="photo"]`).first()).toBeVisible();
    await expect(page.locator(`${READY} [data-photo-button]`).getByRole("button", { name: "Change your photo" })).toBeAttached();
    await sheet.getByRole("button", { name: "Remove photo" }).click();
    await expect(sheet.getByRole("status").filter({ hasText: "Photo removed." })).toBeVisible();
    await expect(page.locator(`${READY} [data-portfolio-home] [data-avatar="initials"]`).first()).toBeVisible();
  });

  test("Suggest an intro covers no word of the headline: on an empty intro, and once it has words", async ({ page }) => {
    await newPerson(page, "intro-place", "premium");
    await call(page, "setAt", "profile.headline", "Final-year Economics student at Leeds, into data analysis and public policy");
    const tool = page.locator(`${READY} [data-tools="intro"]`);
    /** Whether the button's box meets the headline's field (its words fill it: the headline is long enough to). */
    const onHeadline = () =>
      tool.evaluate((t) => {
        const b = t.querySelector("button")!.getBoundingClientRect();
        const r = document.querySelector('[data-editor="portfolio"][data-ready] [data-path="profile.headline"]')!.getBoundingClientRect();
        return r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
      });
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.mouse.move(0, 0);
      await expect(tool.getByRole("button", { name: "Suggest an intro" })).toBeVisible();
      // It is placed again a moment after the words or the window have changed.
      await expect.poll(onHeadline, { message: `empty intro at ${width}` }).toBe(false);
    }
    // With words, it is above the intro, on the headline's line, so it is seen only while the intro is pointed at or edited.
    await call(page, "setAt", "profile.bio", "I study economics at Leeds and turn public data into charts people read.");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.mouse.move(0, 0);
    await expect(tool).toHaveCSS("opacity", "0");
    await page.locator(`${READY} [data-intro]`).first().hover();
    await expect(tool).toHaveCSS("opacity", "1");
  });

  test("Suggest an intro covers no word in any of the eight looks, at 1440 and 390, empty and filled", async ({ page }) => {
    test.setTimeout(240_000);
    await newPerson(page, "intro-looks", "max");
    await call(page, "setAt", "profile.name", "Maya Clarke");
    await call(page, "setAt", "profile.headline", "Final-year Economics student at Leeds, into data analysis and public policy");
    await call(page, "setAt", "profile.location", "Leeds");
    await call(page, "setAt", "profile.lookingFor", "Graduate data roles in the public sector");
    const tool = page.locator(`${READY} [data-tools="intro"]`);
    const missed: string[] = [];
    for (const filled of [false, true]) {
      await call(page, "setAt", "profile.bio", filled ? "I study economics at Leeds and like turning messy public data into clear charts that people actually read. Last year I built a dashboard of bus delays." : "");
      for (const id of PORTFOLIO_THEMES.map((t) => t.id)) {
        await call(page, "setAt", "arrangement.themeId", id);
        for (const width of [1440, 390]) {
          await page.setViewportSize({ width, height: 900 });
          await tool.scrollIntoViewIfNeeded();
          // Filled, it shows while the intro is pointed at; empty, it is always there.
          if (filled) await page.locator(`${READY} [data-intro]`).first().hover({ position: { x: 10, y: 10 } });
          else await page.mouse.move(0, 0);
          await expect(tool.getByRole("button", { name: "Suggest an intro" })).toBeVisible();
          await page.waitForTimeout(150);
          const hits = await tool.evaluate(coveredWords);
          if (hits.length) missed.push(`${filled ? "filled" : "empty"} ${id} at ${width}: ${hits.join(", ")}`);
        }
      }
    }
    expect(missed).toEqual([]);
  });

  test("while the intro is typed, key by key, Suggest an intro never covers its words: it is hidden until it is placed again", async ({ page }) => {
    await newPerson(page, "intro-typing", "premium");
    await call(page, "setAt", "profile.headline", "Final-year Economics student at Leeds, into data analysis and public policy");
    const tool = page.locator(`${READY} [data-tools="intro"]`);
    const words = "I study economics at Leeds and like turning messy public data into clear charts that people read.";
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await call(page, "setAt", "profile.bio", "");
      const intro = page.locator(`${READY} [data-path="profile.bio"] textarea[data-para]`).first();
      await intro.scrollIntoViewIfNeeded();
      await intro.click();
      const missed: string[] = [];
      for (const key of words) {
        await page.keyboard.type(key);
        // Seen, it covers no word; hidden (data-typing), it may sit anywhere.
        const hits = await tool.evaluate((t, covered) => (getComputedStyle(t).visibility === "hidden" ? [] : (new Function(`return (${covered})`)() as (t: Element) => string[])(t)), coveredWords.toString());
        if (hits.length) missed.push(`after "${key}" at ${width}: ${hits.join(", ")}`);
      }
      expect(missed).toEqual([]);
      // Once typing pauses it is placed for the words and shown again, still covering none.
      await expect(tool).not.toHaveAttribute("data-typing");
      await expect.poll(() => tool.evaluate((t) => getComputedStyle(t).visibility)).toBe("visible");
      expect(await tool.evaluate(coveredWords), `placed at ${width}`).toEqual([]);
    }
  });

  test("Your links saves each link, shows its problem, and turns LinkedIn on and off", async ({ page }) => {
    await openEditor(page, fresh(FULL, "links"));
    await page.locator(`${READY} [data-tools="contact"]`).getByRole("button", { name: "Your links" }).click();
    const panel = page.locator("[data-links-panel]");
    await expect(panel).toBeVisible();
    const github = panel.getByRole("textbox", { name: /GitHub/ });
    await github.fill("github.com/maya-new");
    await expect.poll(() => valueAt(page, "profile.github")).toBe("github.com/maya-new");
    await waitSaved(page);
    // A link the rules refuse shows its problem at the field, and is not saved.
    await panel.getByRole("textbox", { name: /Email/ }).fill("not an email");
    await expect(panel.locator('[data-path="profile.contactEmail"]')).toContainText(/email/i);
    await expect(page.locator(`${READY} [data-save]`)).toHaveAttribute("data-save", "invalid");
    await panel.getByRole("textbox", { name: /Email/ }).fill("maya@example.com");
    await waitSaved(page);
    const show = panel.getByRole("switch", { name: "Show LinkedIn on your exhbt" });
    const was = await show.isChecked();
    await show.click();
    await expect.poll(() => valueAt(page, "arrangement.header.linkedin")).toBe(!was);
  });
});

test.describe("Suggest an intro", () => {
  const LOOKING = FULL.person.lookingFor!;
  const NEAREST = "I used Python and Data cleaning for my Year 3 sustainability module.";
  const button = (page: Page) => page.locator(`${READY} [data-tools="intro"]`).getByRole("button", { name: "Suggest an intro", exact: true });
  const box = (page: Page) => page.getByRole("dialog", { name: "Suggest an intro" });
  const lines = (page: Page) => box(page).getByRole("list", { name: "Lines to choose from" }).getByRole("button");
  const job = (page: Page) => box(page).getByRole("textbox", { name: "The job or industry you want" });
  // By its own hook: every Button holds a hidden status of its own.
  const note = (page: Page) => box(page).locator("[data-intro-note]");
  /** The full page with nothing on it that says what job they want. */
  const notLooking = (tag: string) => {
    const f = fresh(FULL, tag);
    return { ...f, person: { ...f.person, lookingFor: undefined } };
  };
  /** Takes over what the editor sends the server from now on: `then` says what becomes of each. */
  const takeActions = (page: Page, then: (route: Route) => Promise<void>) => page.route("**/portfolio*", (route) => (route.request().headers()["next-action"] ? then(route) : route.fallback()));
  /** Holds each request for lines until `release(i)`, and counts them. Saves go through. */
  const holdLines = async (page: Page) => {
    const held: (() => void)[] = [];
    await takeActions(page, async (route) => {
      const body = route.request().postData() ?? "";
      if (!body.includes('"lookingFor"') || body.includes('"arrangement"')) return route.continue();
      await new Promise<void>((go) => held.push(go));
      await route.continue();
    });
    return { sent: () => held.length, release: (i: number) => held[i]!() };
  };

  test("it offers three lines for the job they want; the one pressed is in the intro, and Undo takes it back", async ({ page }) => {
    await openEditor(page, fresh(FULL, "intro"));
    const before = await valueAt(page, "profile.bio");
    await button(page).click();
    await expect(box(page).locator("[data-intro-aim]")).toHaveText(LOOKING);
    await expect(lines(page)).toHaveCount(3);
    await expect(note(page)).toHaveText("Three lines, written only from what you’ve told us. Press one to use it.");
    // Nothing changes until one is pressed.
    expect(await valueAt(page, "profile.bio")).toBe(before);
    const second = (await lines(page).nth(1).innerText()).trim();
    await lines(page).nth(1).click();
    await expect(box(page)).toBeHidden();
    await expect.poll(() => valueAt(page, "profile.bio")).toBe(second);
    await expect(button(page)).toBeFocused();
    await expect(page.locator(`${READY} #pe-undo`)).toHaveAccessibleName("Undo: suggested an intro");
    await waitSaved(page);
    // The job on their page is not kept as one they told us here.
    expect(await valueAt(page, "arrangement.aim")).toBe("");
    await page.locator(`${READY} #pe-undo`).click();
    await expect.poll(() => valueAt(page, "profile.bio")).toBe(before);
  });

  test("changing the job gets lines for the new one, and it is kept after a reload", async ({ page }) => {
    await openEditor(page, fresh(FULL, "intro-change"));
    const before = await valueAt(page, "profile.bio");
    await button(page).click();
    await expect(lines(page)).toHaveCount(3);
    await expect(lines(page).first()).not.toHaveText(NEAREST);
    await box(page).getByRole("button", { name: "Change the job or industry" }).click();
    await expect(job(page)).toBeFocused();
    await expect(job(page)).toHaveValue(LOOKING);
    await job(page).fill("Sustainability officer");
    await job(page).press("Enter");
    await expect(box(page).locator("[data-intro-aim]")).toHaveText("Sustainability officer");
    await expect(lines(page).first()).toHaveText(NEAREST);
    await expect(box(page).getByRole("button", { name: "Change the job or industry" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(box(page)).toBeHidden();
    expect(await valueAt(page, "profile.bio")).toBe(before);
    expect(await valueAt(page, "profile.lookingFor")).toBe(LOOKING);
    await waitSaved(page);
    await page.reload();
    await waitReady(page);
    expect(await valueAt(page, "arrangement.aim")).toBe("Sustainability officer");
    await button(page).click();
    await expect(box(page).locator("[data-intro-aim]")).toHaveText("Sustainability officer");
    await expect(lines(page).first()).toHaveText(NEAREST);
  });

  test("with nothing to say what job they want, it asks before it sends anything", async ({ page }) => {
    await openEditor(page, notLooking("intro-ask"));
    const sent = countActions(page);
    await button(page).click();
    await expect(job(page)).toBeFocused();
    await expect(box(page)).toContainText("Only you see this.");
    await box(page).getByRole("button", { name: "Write my lines" }).click();
    await expect(box(page)).toContainText("Type the job or industry you want.");
    expect(sent()).toBe(0);
    await job(page).fill("Sustainability officer");
    await box(page).getByRole("button", { name: "Write my lines" }).click();
    await expect(lines(page).first()).toHaveText(NEAREST);
    // The strip had asked too: it is answered.
    await expect(page.locator('[data-first-run="wide"] [data-todo="aim"]')).toHaveAttribute("data-done", "true");
  });

  test("by keyboard alone: it opens, moves to a line and picks it; opened again and left with Escape, the page is as it was", async ({ page }) => {
    await openEditor(page, fresh(FULL, "intro-keys"));
    await button(page).focus();
    await page.keyboard.press("Enter");
    await expect(lines(page)).toHaveCount(3);
    await expect(box(page).getByRole("button", { name: "Change the job or industry" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(lines(page).first()).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(lines(page).nth(1)).toBeFocused();
    const second = (await lines(page).nth(1).innerText()).trim();
    await page.keyboard.press("Enter");
    await expect(box(page)).toBeHidden();
    await expect.poll(() => valueAt(page, "profile.bio")).toBe(second);
    // Placed again for the new words, the button may change to its icon: it keeps the focus.
    await page.waitForTimeout(800);
    await expect(button(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(lines(page)).toHaveCount(3);
    await page.keyboard.press("Escape");
    await expect(box(page)).toBeHidden();
    await expect(button(page)).toBeFocused();
    expect(await valueAt(page, "profile.bio")).toBe(second);
  });

  test("it says it is writing and keeps the lines' room; when that fails it says so, and Try again writes them", async ({ page }) => {
    await openEditor(page, fresh(FULL, "intro-wait"));
    let answer!: (how: "fail" | "go") => void;
    let asked = new Promise<"fail" | "go">((r) => (answer = r));
    await takeActions(page, async (route) => ((await asked) === "fail" ? route.abort() : route.continue()));
    const list = box(page).getByRole("list", { name: "Lines to choose from" });
    const height = async () => (await list.boundingBox())!.height;
    await button(page).click();
    await expect(note(page)).toHaveText("Writing three lines…");
    // It is read out as it changes: it is a status, and nothing around it is marked busy.
    await expect(note(page)).toHaveAttribute("role", "status");
    await expect(list).toHaveAttribute("aria-busy", "true");
    expect(await note(page).evaluate((el) => el.closest("[aria-busy]"))).toBeNull();
    await page.waitForTimeout(400);
    const waiting = await height();
    answer("fail");
    await expect(note(page)).toContainText("We couldn't reach the server.");
    expect(await height()).toBeCloseTo(waiting, 0);
    asked = Promise.resolve("go");
    await box(page).getByRole("button", { name: "Try again" }).click();
    await expect(lines(page)).toHaveCount(3);
    expect(await height()).toBeCloseTo(waiting, 0);
    // Write more: the stand-in has only the same ones, and it says so.
    await box(page).getByRole("button", { name: "Write more" }).click();
    await expect(note(page)).toContainText("You’ve seen all of these.");
    await expect(lines(page)).toHaveCount(3);
  });

  test("closed while it writes and opened again, it waits for the same answer; a quick double press asks once", async ({ page }) => {
    await openEditor(page, fresh(FULL, "intro-close"));
    const held = await holdLines(page);
    await button(page).click();
    await expect.poll(held.sent).toBe(1);
    await page.keyboard.press("Escape");
    await expect(box(page)).toBeHidden();
    await button(page).click();
    await expect(box(page).locator("[data-intro-aim]")).toHaveText(LOOKING);
    await expect(note(page)).toHaveText("Writing three lines…");
    held.release(0);
    await expect(lines(page)).toHaveCount(3);
    expect(held.sent()).toBe(1);
    // Closed, and the answer comes after: the lines are there when it is opened again.
    await box(page).getByRole("button", { name: "Write more" }).dblclick();
    await expect.poll(held.sent).toBe(2);
    await page.keyboard.press("Escape");
    await expect(box(page)).toBeHidden();
    held.release(1);
    await page.waitForTimeout(800);
    await button(page).click();
    await expect(lines(page)).toHaveCount(3);
    expect(held.sent()).toBe(2);
  });

  test("a new job sent while lines for the old one are being written gets its own lines, and never shows the old ones", async ({ page }) => {
    await openEditor(page, fresh(FULL, "intro-overtake"));
    const held = await holdLines(page);
    await button(page).click();
    await expect.poll(held.sent).toBe(1);
    await box(page).getByRole("button", { name: "Change the job or industry" }).click();
    await job(page).fill("Sustainability officer");
    await job(page).press("Enter");
    await expect(box(page).locator("[data-intro-aim]")).toHaveText("Sustainability officer");
    held.release(0);
    await expect.poll(held.sent).toBe(2);
    await page.waitForTimeout(800);
    await expect(note(page)).toHaveText("Writing three lines…");
    await expect(lines(page)).toHaveCount(0);
    held.release(1);
    await expect(lines(page).first()).toHaveText(NEAREST);
    await expect(box(page).locator("[data-intro-aim]")).toHaveText("Sustainability officer");
  });

  test("the job changed in the strip while it writes, closed: opened again, it writes for the new one", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openEditor(page, notLooking("intro-stale"));
    const held = await holdLines(page);
    await button(page).click();
    await job(page).fill("Museum archivist");
    await job(page).press("Enter");
    await expect.poll(held.sent).toBe(1);
    await page.keyboard.press("Escape");
    await expect(box(page)).toBeHidden();
    await page.locator('[data-first-run="wide"] [data-todo="aim"]').getByRole("button", { name: /^Aiming for: Museum archivist/ }).click();
    const sheet = page.locator('[data-sheet="aim"]');
    await sheet.getByRole("textbox", { name: "The job or industry you want" }).fill("Sustainability officer");
    await sheet.getByRole("button", { name: "Save" }).click();
    await expect(sheet).toBeHidden();
    await button(page).click();
    await expect(box(page).locator("[data-intro-aim]")).toHaveText("Sustainability officer");
    await expect(note(page)).toHaveText("Writing three lines…");
    held.release(0);
    await expect.poll(held.sent).toBe(2);
    held.release(1);
    await expect(lines(page).first()).toHaveText(NEAREST);
    await expect(box(page).locator("[data-intro-aim]")).toHaveText("Sustainability officer");
  });

  test("the line that is already in the intro, pressed again, says so and adds nothing to Undo", async ({ page }) => {
    await openEditor(page, fresh(FULL, "intro-same"));
    await button(page).click();
    const first = (await lines(page).first().innerText()).trim();
    await lines(page).first().click();
    await expect.poll(() => valueAt(page, "profile.bio")).toBe(first);
    await button(page).click();
    await lines(page).first().click();
    await expect(box(page)).toBeHidden();
    await expect(page.locator("[data-said]")).toHaveText("That line is already in your intro.");
    expect(await valueAt(page, "profile.bio")).toBe(first);
    await page.locator(`${READY} #pe-undo`).click();
    await expect.poll(() => valueAt(page, "profile.bio")).not.toBe(first);
    await expect(page.locator(`${READY} #pe-undo`)).toHaveAccessibleName("Undo");
  });

  test("after the day's ten, it says so and offers nothing to press again", async ({ page }) => {
    await openEditor(page, fresh(FULL, "intro-limit"));
    for (let i = 0; i < 10; i++) expect(await (await page.request.post("/dev/intro", { data: {} })).json()).toMatchObject({ ok: true });
    await button(page).click();
    await expect(note(page)).toContainText("That's all the intro suggestions for today.");
    await expect(box(page).getByRole("button", { name: "Try again" })).toHaveCount(0);
    await expect(lines(page)).toHaveCount(0);
    // No empty rows either, which would look as if lines were still to come.
    await expect(box(page).locator(".pe-intro-room")).toHaveCount(0);
    await expect(box(page).getByRole("button", { name: "Change the job or industry" })).toBeVisible();
  });

  test("axe finds nothing with the lines showing, and with the job being changed", async ({ page }) => {
    await openEditor(page, fresh(FULL, "intro-axe"));
    // The popover is in the top layer, which axe can't see: the contrast is measured on its own surface.
    const check = async (where: string) => {
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).disableRules(["color-contrast"]).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`), where).toEqual([]);
      expect(await lowContrast(page, "[data-intro-panel]"), `${where}: contrast`).toEqual([]);
    };
    await button(page).click();
    await expect(lines(page)).toHaveCount(3);
    await check("the lines");
    await box(page).getByRole("button", { name: "Change the job or industry" }).click();
    await check("the job");
  });
});

test.describe("The address sheet", () => {
  test("on Free with an address kept for them, it says a paid plan puts the page online there, and offers no other", async ({ page }) => {
    const f = fresh(fullFixture("x", null, "free"), "keptaddr");
    await openEditor(page, f, { query: "?open=address" });
    const sheet = page.locator('[data-sheet="address"]');
    await expect(sheet.locator('[data-address="blocked"]')).toBeVisible();
    await expect(sheet).toContainText(`On ${PLAN_NAMES.free} your exhbt is a preview only you can see. ${PLAN_NAMES.premium} puts it online at your address, so employers can see your projects.`);
    await expect(sheet).not.toContainText("gives you your address");
    await expect(sheet.getByRole("textbox", { name: "Username" })).toHaveCount(0);
  });

  test("while the start is open somebody on Free claims one, and is told first that it can't be changed", async ({ page }) => {
    await page.request.get("/dev/start?switch=on", { maxRedirects: 0 });
    await newPerson(page, "claimonce");
    await toolbar(page).getByRole("button", { name: "Claim your address", exact: true }).click();
    const sheet = page.locator('[data-sheet="address"]');
    await expect(sheet.locator('[data-address="claim"]')).toBeVisible();
    await expect(sheet).toContainText(`We reserve it for you, so nobody else can take it, and nothing opens at it until you’re on ${PLAN_NAMES.premium}. On ${PLAN_NAMES.free} you can’t change it later.`);
    await expect(sheet).not.toContainText("send it with applications");
    // A plan that lets them change it doesn't say so.
    await page.goto("/dev/plan?plan=premium&next=/portfolio?open=address");
    await waitReady(page);
    await expect(sheet.locator('[data-address="claim"]')).toBeVisible();
    await expect(sheet).not.toContainText("change it later");
    await expect(sheet).toContainText("You send it with applications");
  });

  test("with a draft and nothing published, the band, Share and the guide all point to the draft, not to another project", async ({ page }) => {
    const f = fresh(fullFixture("x", null, "premium"), "draftfirst");
    const { ids } = await openEditor(page, { ...f, person: { name: "Maya Clarke" }, featured: null, exhbts: [{ ...f.exhbts[0]!, draft: true }], publishedAt: undefined });
    const band = page.locator(`${READY} [data-owner="vision"]`);
    await expect(band).toHaveText("Finish and publish");
    await expect(band).toHaveAttribute("href", new RegExp(`^/exhbts/${ids.queue}/edit`));
    const strip = page.locator(`${READY} [data-first-run]`);
    await expect(strip).toBeVisible();
    await expect(strip.getByRole("button", { name: "Skip to your first project" })).toHaveCount(0);
    await toolbar(page).getByRole("button", { name: "Share", exact: true }).click();
    const sheet = page.locator('[data-sheet="address"]');
    await expect(sheet).toContainText("Publish one and your exhbt is online.");
    await expect(sheet.getByTestId("publish-checklist")).toContainText("Publish a project");
    await expect(sheet.getByTestId("publish-checklist")).not.toContainText("Add a project");
  });

  test("on Free it says what a paid plan gives, with the upgrade", async ({ page }) => {
    await asItWas(page);
    await newPerson(page, "addr-free");
    await toolbar(page).getByRole("button", { name: "Claim your address" }).click();
    const sheet = page.locator('[data-sheet="address"]');
    await expect(sheet.locator('[data-address="blocked"]')).toBeVisible();
    await expect(sheet).toContainText("a preview only you can see");
    await expect(sheet.getByTestId("upgrade-prompt")).toBeVisible();
    await expect(sheet.getByRole("textbox", { name: "Username" })).toHaveCount(0);
  });

  test("on Premium with no address it claims one, and the sheet turns to Share", async ({ page }) => {
    await newPerson(page, "addr-claim", "premium");
    await toolbar(page).getByRole("button", { name: "Claim your address" }).click();
    const sheet = page.locator('[data-sheet="address"]');
    await expect(sheet.locator('[data-address="claim"]')).toBeVisible();
    await expect(sheet.getByTestId("publish-checklist")).toContainText("Choose your address");
    const name = `pe-claim-${Math.random().toString(36).slice(2, 8)}`;
    await sheet.getByRole("textbox", { name: "Username" }).fill(name);
    await expect(sheet.getByText("Available.")).toBeVisible();
    await sheet.getByRole("button", { name: "Claim username" }).click();
    await expect(sheet.locator('[data-address="share"]')).toBeVisible();
    await expect(sheet.locator("[data-address-host]")).toContainText(name);
    // Nothing is live yet, so the address says not found until there is.
    await expect(sheet).toContainText("shows “not found” until you publish a project");
    await expect(toolbar(page).getByRole("button", { name: "Share" })).toBeVisible();
  });

  test("with an address: Copy link, Change and Hide from search", async ({ page, browserName }) => {
    await openEditor(page, fresh(fullFixture("x", null, "premium"), "addr-share"));
    await toolbar(page).getByRole("button", { name: "Share" }).click();
    const sheet = page.locator('[data-sheet="address"]');
    await expect(sheet.locator('[data-address="share"]')).toBeVisible();
    // Chromium writes and reads the clipboard only with both permissions. WebKit has no clipboard-write (Playwright
    // throws "Unknown permission" for it): a press writes there with none, and clipboard-read lets a test read it back.
    await page.context().grantPermissions(browserName === "webkit" ? ["clipboard-read"] : ["clipboard-read", "clipboard-write"]);
    await sheet.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByText("Link copied", { exact: true }).first()).toBeVisible();
    // What was copied is the address the sheet links to, made whole with this site's origin, wherever the browser lets
    // a test read the clipboard back: Chromium must; a WebKit that refuses the read is noted on the test.
    const href = (await sheet.locator("[data-address-host] a").getAttribute("href")) ?? "";
    expect(href, "the sheet links to the address").not.toBe("");
    const copied = await page.evaluate(() => navigator.clipboard.readText().catch((e: unknown) => ({ refused: String(e) })));
    if (typeof copied === "string") expect(copied).toBe(href.startsWith("/") ? `${new URL(page.url()).origin}${href}` : href);
    else {
      expect(browserName, `the clipboard could not be read: ${copied.refused}`).toBe("webkit");
      test.info().annotations.push({ type: "clipboard", description: `WebKit did not let the test read the clipboard: ${copied.refused}` });
    }
    await sheet.getByRole("button", { name: "Change" }).click();
    await expect(sheet.getByRole("textbox", { name: "Username" })).toBeVisible();
    await expect(sheet).toContainText("redirects to the new one for 30 days");
    const hide = sheet.getByRole("switch", { name: "Hide from search" });
    await hide.click();
    await expect.poll(() => valueAt(page, "profile.hideFromSearch")).toBe(true);
    await waitSaved(page);
  });
});

/*
 * The one green button is something the person can finish (EditorBar.tsx, usePrimary). On Free while payments aren't
 * open (lib/stripe.ts paymentsOpen) an address can't be had, so it is the next building step, and the address is in the
 * menu. The test server's Stripe settings are set, so these close payments for one browser first (e2e/payments-closed.ts),
 * before the page that reads them is loaded.
 */
test.describe("The green button while payments aren't open", () => {
  test("on Free with room for an exhbt it is Add an exhbt; Claim your address is in the menu, and its sheet says an address comes with Premium and that payments aren't open yet", async ({ page }) => {
    await asItWas(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await closePayments(page);
    await newPerson(page, "closed-add");
    const t = toolbar(page);
    await expect(bar(page).locator("[data-bar-primary]")).toHaveAttribute("data-bar-primary", "add");
    const add = t.getByRole("link", { name: "Add a project", exact: true });
    await expect(add).toHaveAttribute("href", "/exhbts/new");
    await expect(t.getByRole("button", { name: "Claim your address" })).toHaveCount(0);
    // The plain See as a visitor is still in the row.
    await expect(t.getByRole("button", { name: "See as a visitor", exact: true })).toBeVisible();

    await t.getByRole("button", { name: "More", exact: true }).click();
    await page.getByRole("menuitem", { name: "Claim your address", exact: true }).click();
    const sheet = page.locator('[data-sheet="address"]');
    await expect(sheet.locator('[data-address="blocked"]')).toBeVisible();
    await expect(sheet).toContainText("a preview only you can see");
    await expect(sheet).toContainText(`${PLAN_NAMES.premium} gives you your address, like ${portfolioHost("name")}`);
    const prompt = sheet.getByTestId("upgrade-prompt");
    await expect(prompt.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
    await expect(prompt.getByRole("link", { name: "Compare plans" })).toHaveAttribute("href", "/pricing");
    await expect(priceLinks(page)).toHaveCount(0);
    await expect(sheet.getByRole("textbox", { name: "Username" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();

    // At a phone's width it is still the green button, whole and in view.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(t.getByRole("link", { name: "Add a project", exact: true })).toBeInViewport({ ratio: 1 });
    await page.setViewportSize({ width: 1440, height: 900 });
    // And it goes to the chooser, where an exhbt is started.
    await add.click();
    await page.waitForURL(/\/exhbts\/new$/);
  });

  test("on Free with the plan full it is See as a visitor, which shows the visitor's page and then says Back to editing; it is not offered twice", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await closePayments(page);
    // Free holds fewer exhbts than this person has, so there is no room for another.
    await openEditor(page, fresh(fullFixture("pp-full", null, "free"), "closedfull"));
    const t = toolbar(page);
    await expect(page.locator(`${READY} [data-owner="add"]`)).toHaveAttribute("data-full", "true");
    await expect(bar(page).locator("[data-bar-primary]")).toHaveAttribute("data-bar-primary", "visitor");
    await expect(t.getByRole("link", { name: "Add a project" })).toHaveCount(0);
    await expect(t.getByRole("button", { name: /^(Claim your address|Your address|Share)$/ })).toHaveCount(0);
    // One See as a visitor in the row: the green one, not the plain one beside it as well.
    await expect(t.getByRole("button", { name: "See as a visitor", exact: true })).toHaveCount(1);
    await expect(page.getByTestId("see-as-visitor")).toHaveCount(0);

    await t.getByRole("button", { name: "See as a visitor", exact: true }).click();
    await expect.poll(() => page.evaluate(() => window.__portfolioEditor!.ui().visitor)).toBe(true);
    const back = t.getByRole("button", { name: "Back to editing", exact: true });
    await expect(back).toBeVisible();
    await back.click();
    await expect.poll(() => page.evaluate(() => window.__portfolioEditor!.ui().visitor)).toBe(false);
    await expect(t.getByRole("button", { name: "See as a visitor", exact: true })).toBeVisible();

    // The address is in the menu. This person was seeded with one (e2e/portfolio-editor.ts, seed), and on Free it is reserved, so it is Your address there and not Share.
    await t.getByRole("button", { name: "More", exact: true }).click();
    await expect(page.getByRole("menuitem", { name: "Your address", exact: true })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Share", exact: true })).toHaveCount(0);
    await page.keyboard.press("Escape");

    // At 700 the rest of the row folds into the menu, but See as a visitor stays the green button, and is not in the menu too.
    await page.setViewportSize({ width: 700, height: 900 });
    await expect(t.getByRole("button", { name: "See as a visitor", exact: true })).toBeVisible();
    await t.getByRole("button", { name: "More", exact: true }).click();
    const menu = page.getByRole("menu");
    for (const name of ["Undo", "Look", "Job links", "Your address", "Team projects"]) await expect(menu.getByRole("menuitem", { name })).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: /See as a visitor|Back to editing/ })).toHaveCount(0);
  });

  test("where an address can be had it stays Claim your address: on Free while payments are open, and on Premium while they aren't", async ({ page }) => {
    await asItWas(page);
    // Free, payments open (the test server's own settings): an address can be paid for, so the green button offers it, with its price.
    await newPerson(page, "open-claim");
    await expect(bar(page).locator("[data-bar-primary]")).toHaveAttribute("data-bar-primary", "address");
    await toolbar(page).getByRole("button", { name: "More", exact: true }).click();
    await expect(page.getByRole("menuitem", { name: "Team projects" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Claim your address" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await toolbar(page).getByRole("button", { name: "Claim your address", exact: true }).click();
    await expect(page.locator('[data-sheet="address"]').getByTestId("upgrade-prompt").getByRole("link", { name: /^Upgrade to / })).toBeVisible();

    // Premium, payments closed: the plan gives an address, so nothing needs paying for.
    await page.context().clearCookies();
    await closePayments(page);
    await newPerson(page, "closed-premium", "premium");
    await expect(bar(page).locator("[data-bar-primary]")).toHaveAttribute("data-bar-primary", "address");
    await toolbar(page).getByRole("button", { name: "Claim your address", exact: true }).click();
    await expect(page.locator('[data-sheet="address"] [data-address="claim"]')).toBeVisible();
  });
});

test.describe("Job links and Team", () => {
  test("Job links on Max with links: each link with Live, when it was opened and Edit, then New job link and the links left", async ({ page }) => {
    const f = fresh({ ...FULL, jobLinks: [{ slug: "northfield-analyst", company: "Northfield Foods", roleTitle: "Graduate Operations Analyst", picks: [{ exhbt: "queue", reason: "A timed trial." }] }] }, "joblinks");
    await openEditor(page, f);
    await toolbar(page).getByRole("button", { name: "Job links" }).click();
    const menu = page.locator("[data-job-links-menu]");
    await expect(menu.locator('[data-job-links="list"]')).toBeVisible();
    await expect(menu).toContainText("Northfield Foods · Graduate Operations Analyst");
    await expect(menu).toContainText("Live");
    await expect(menu).toContainText("Not opened yet");
    await expect(menu).not.toContainText(/\bviews?\b/);
    await expect(menu.getByRole("link", { name: "See when each was opened" })).toHaveAttribute("href", "/job-links/opened");
    const edit = menu.getByRole("link", { name: "Edit Northfield Foods · Graduate Operations Analyst" });
    await edit.focus();
    // Its focus ring stands 5px outside it: nothing round it cuts that off.
    const cut = await edit.evaluate((e) => {
      const ring = e.getBoundingClientRect(), by: string[] = [];
      for (let on = e.parentElement; on && on !== document.body; on = on.parentElement) {
        const box = on.getBoundingClientRect(), style = getComputedStyle(on);
        if (style.overflowX !== "visible" && (box.left > ring.left - 5 || box.right < ring.right + 5)) by.push(on.className);
      }
      return by;
    });
    expect(cut).toEqual([]);
    await expect(menu.getByRole("link", { name: "New job link" })).toHaveAttribute("href", "/job-links/new");
    await expect(menu).toContainText(/\d+ of \d+ live links left/);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  });

  test("Job links on Max with none published says to publish first; on Premium, the upgrade line only", async ({ page }) => {
    await newPerson(page, "jl-none", "max");
    await toolbar(page).getByRole("button", { name: "Job links" }).click();
    await expect(page.locator("[data-job-links-menu]")).toContainText("Publish a project first: a job link shows your live projects.");
    await page.keyboard.press("Escape");
    await openEditor(page, fresh(fullFixture("x", null, "premium"), "jl-prem"));
    await toolbar(page).getByRole("button", { name: "Job links" }).click();
    const menu = page.locator("[data-job-links-menu]");
    await expect(menu.locator('[data-job-links="upgrade"]')).toBeVisible();
    await expect(menu.getByTestId("upgrade-prompt")).toBeVisible();
    await expect(menu.getByRole("link", { name: "New job link" })).toHaveCount(0);
  });

  test("once Max is left its links are Off in the column, and nothing there is wider than it", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const f = fresh({ ...fullFixture("x", null, "premium"), jobLinks: [{ slug: "northfield-analyst", company: "Northfield Foods", roleTitle: "Graduate Operations Analyst", picks: [{ exhbt: "queue", reason: "A timed trial." }] }] }, "jl-left");
    await openEditor(page, f);
    const column = page.locator(`${READY} .pe-rail`);
    await expect(column).toContainText("Northfield Foods · Graduate Operations Analyst");
    await expect(column.locator(".pe-joblink-state")).toHaveText("Off");
    await expect(column.getByTestId("upgrade-prompt").getByRole("link", { name: /^Upgrade to / })).toBeVisible();
    expect(await column.evaluate((c) => [c, ...c.querySelectorAll("a, p, span, li")].filter((e) => e.getBoundingClientRect().right > c.getBoundingClientRect().right + 0.5 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => (e.textContent ?? "").slice(0, 40)))).toEqual([]);
  });

  test("?open= opens each part once the page is up, and leaves the address", async ({ page }) => {
    const seeded = await openEditor(page, fresh(FULL, "openq"), { query: "?open=look" });
    void seeded;
    await expect(page.locator("[data-look-menu]")).toBeVisible();
    await expect(page).toHaveURL(/\/portfolio$/);
    for (const [q, sel] of [
      ["?open=address", '[data-sheet="address"] [data-address]'],
      ["?open=job-links", "[data-job-links-menu]"],
      ["?open=team", "[data-team-sheet]"],
      ["?open=links", "[data-links-panel]"],
      ["#job-links", "[data-job-links-menu]"],
    ] as const) {
      // From another page, as a link in an email arrives: a hash alone on the same page would not load it again.
      await page.goto("about:blank");
      await page.goto(`/portfolio${q}`);
      await waitReady(page);
      await expect(page.locator(sel)).toBeVisible();
    }
  });

  test("Team projects from the menu opens the Team sheet, with what team projects are", async ({ page }) => {
    await openEditor(page, fresh(FULL, "team"));
    await toolbar(page).getByRole("button", { name: "More" }).click();
    await page.getByRole("menuitem", { name: "Team projects" }).click();
    const sheet = page.locator('[data-sheet="team"]');
    await expect(sheet.getByRole("heading", { name: "Team projects" }).first()).toBeVisible();
    await expect(sheet).toContainText("each of you can have your own version of it");
  });

  test("each part opens by name, as the address's ?open= will open it", async ({ page }) => {
    await openEditor(page, fresh(FULL, "open"));
    for (const [name, sel] of [
      ["look", "[data-look-menu]"],
      ["address", '[data-sheet="address"] [data-address]'],
      ["job-links", "[data-job-links-menu]"],
      ["team", "[data-team-sheet]"],
      ["links", "[data-links-panel]"],
      ["intro", "[data-intro-panel]"],
      ["aim", "[data-aim-sheet]"],
    ] as const) {
      await call(page, "open", name);
      await expect(page.locator(sel)).toBeVisible();
      await call(page, "close");
      await expect(page.locator(sel)).toBeHidden();
    }
  });
});

/** The glass on the first match of `sel` as drawn: its blur ("none" when it is flat), its ground and its words' colour. */
const glassOf = (page: Page, sel: string, pseudo: "::before" | null = null) =>
  page.locator(sel).first().evaluate((el, pseudo) => {
    const s = getComputedStyle(el, pseudo);
    return { blur: s.getPropertyValue("backdrop-filter") || s.getPropertyValue("-webkit-backdrop-filter"), ground: s.backgroundColor, words: s.color };
  }, pseudo);

test.describe("Glass on what floats (decision 0043)", () => {
  test("the bar is glass with the page under it, and the photo's button and a toolbar go flat as they reach it", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openEditor(page, fresh(FULL, "glass"));
    expect((await glassOf(page, BAR, "::before")).blur).toContain("blur(");
    expect((await glassOf(page, BAR)).blur, "the bar itself, round its menus").toBe("none");
    // The main button inside the glass is a tint, never glass on glass.
    expect((await glassOf(page, `${BAR} .glass-mint`)).blur).toBe("none");
    const photo = ".pe-photo-button .astryx-button";
    const tools = `${READY} [data-section-frame="work"] > [data-pe-tools]`;
    // The toolbar is a pill, so its glass is behind it while it is glass; flat, its ground is its own.
    for (const [sel, pseudo] of [[photo, null], [tools, "::before"]] as const) {
      expect((await glassOf(page, sel, pseudo)).blur, `${sel} on the page`).toContain("blur(");
      // Half under the bar, then wholly behind it: one jump of the page each time.
      for (const top of [40, 2]) {
        await page.locator(sel).first().evaluate((el, top) => window.scrollBy({ top: el.getBoundingClientRect().top - top, behavior: "instant" }), top);
        await expect.poll(async () => (await glassOf(page, sel, pseudo)).blur, `${sel} at ${top}px`).toBe("none");
        expect((await glassOf(page, sel)).ground, `${sel} at ${top}px is solid`).toMatch(/^rgb\(/);
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
        await expect.poll(async () => (await glassOf(page, sel, pseudo)).blur, `${sel} back on the page`).toContain("blur(");
      }
    }
  });

  test("the glass that runs on past a section's tools never makes the page scroll sideways", async ({ page }) => {
    await openEditor(page, fresh(FULL, "glass-wide"));
    for (const width of [1024, 1152, 1280, 1366, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await settle(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `at ${width}`).toBe(0);
    }
  });

  test("a keyboard going back up the page never lands behind the bar, and the bar's menus open clear of it", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 600 });
    await openEditor(page, fresh(FULL, "glass-walk"));
    await page.locator(`${READY} [data-section-frame] button`).last().focus();
    let reached = 0;
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Shift+Tab");
      // Safari scrolls to what has the focus a moment after it moves.
      await settle(page);
      const at = await page.evaluate((bar) => {
        const el = document.activeElement!;
        const top = document.querySelector(bar)!;
        if (el === document.body || top.contains(el) || el.closest(".site-nav")) return null;
        const r = el.getBoundingClientRect();
        return { what: el.getAttribute("aria-label") ?? el.textContent, under: r.width > 1 && r.bottom > 0 && r.top < top.getBoundingClientRect().bottom };
      }, BAR);
      if (at) reached++;
      expect(at?.under ?? false, `Shift+Tab ${i + 1}: ${at?.what}`).toBe(false);
    }
    expect(reached).toBeGreaterThan(20);
    const foot = await page.locator(BAR).evaluate((el) => el.getBoundingClientRect().bottom);
    for (const [name, sel] of [["look", "[data-look-menu]"], ["job-links", "[data-job-links-menu]"]] as const) {
      await call(page, "open", name);
      await expect(page.locator(sel)).toBeVisible();
      await atRest(page);
      expect(await page.locator(sel).evaluate((el) => (el.closest("[popover]") ?? el).getBoundingClientRect().top), name).toBeGreaterThanOrEqual(foot);
      await call(page, "close");
      await expect(page.locator(sel)).toBeHidden();
    }
    // The bar's own controls are always in view, so a press on one leaves the page where it is, there and back.
    await page.evaluate(() => window.scrollTo({ top: 700, behavior: "instant" }));
    await pressInPlace(page, page.locator(BAR).getByRole("button", { name: "Job links" }));
    await expect(page.locator("[data-job-links-menu]")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-job-links-menu]")).toBeHidden();
    await settle(page);
    expect(await page.evaluate(() => window.scrollY)).toBe(700);
  });

  test("on Night the tools and a tile's menu are the look's dark glass with white words, and a tooltip stays ink", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openEditor(page, fresh(FULL, "glass-night"));
    await call(page, "setAt", "arrangement.themeId", "night");
    // The app's own white bar is nearly solid over it, or it would come out grey.
    await expect.poll(async () => (await glassOf(page, BAR, "::before")).ground).toBe("rgba(255, 255, 255, 0.96)");
    const section = page.locator(`${READY} [data-section-frame="work"]`);
    const tools = section.locator(":scope > [data-pe-tools]");
    await expect.poll(async () => (await glassOf(page, `${READY} [data-section-frame="work"] > [data-pe-tools]`)).words).toBe("rgb(255, 255, 255)");
    await section.scrollIntoViewIfNeeded();
    await section.hover({ position: { x: 40, y: 60 } });
    await tools.locator('[data-act="down"]').hover();
    const tip = tools.locator(".astryx-tooltip:popover-open");
    await expect(tip).toHaveCSS("background-color", "rgb(14, 15, 18)");
    await expect(tip).toHaveCSS("color", "rgb(255, 255, 255)");
    const tile = section.locator("[data-tile-frame]").first();
    await tile.scrollIntoViewIfNeeded();
    await tile.hover();
    await tile.locator('[data-act="more"]').click();
    const menu = page.locator(".astryx-dropdown-menu").filter({ visible: true });
    await expect(menu).toHaveCSS("color", "rgb(255, 255, 255)");
    await expect(menu).toHaveCSS("backdrop-filter", /blur\(/);
  });

  test("a sheet's head is glass and stays while its form goes under it, and a control with the focus is never behind it", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 380 });
    await openEditor(page, fresh(FULL, "glass-sheet"));
    await call(page, "open", "address");
    const sheet = '[data-sheet="address"]';
    const head = page.locator(`${sheet} .pe-sheet-head`);
    await expect(head).toBeVisible();
    // Where it stands is read once it has slid in.
    await atRest(page);
    expect((await glassOf(page, `${sheet} .pe-sheet-head`, "::before")).blur).toContain("blur(");
    expect((await glassOf(page, `${sheet} .pe-sheet-form`)).blur, "the form lies on solid ground").toBe("none");
    const at = (await head.boundingBox())!;
    await page.locator(`${sheet} .pe-sheet-scroll`).evaluate((el) => el.scrollTo(0, el.scrollHeight));
    expect(await head.boundingBox()).toEqual(at);
    expect((await page.locator(`${sheet} .pe-sheet-form`).boundingBox())!.y, "the form is under the head").toBeLessThan(at.y);
    const hidden = await page.locator(`${sheet} .pe-sheet-form`).evaluate(async (form, foot) => {
      const out: string[] = [];
      for (const el of [...form.querySelectorAll<HTMLElement>("a[href], button, input")].reverse()) {
        el.focus();
        // Safari scrolls to what has the focus a moment after it moves.
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        if (document.activeElement === el && el.getBoundingClientRect().top < foot) out.push(el.getAttribute("aria-label") ?? el.textContent ?? el.tagName);
      }
      return out;
    }, at.y + at.height);
    expect(hidden).toEqual([]);
  });
});

test.describe("Accessibility", () => {
  test("axe finds nothing with the strip, and with each menu and sheet open", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await newPerson(page, "axe", "premium");
    const check = async (where: string, topLayer?: string) => {
      // Once it has come to rest: axe reads a sheet's words and the ground under them at different moments, so in one still
      // sliding in it measures the words against the page behind it.
      await atRest(page);
      const axe = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]);
      // axe (4.14) does not know the top layer: it stacks a popover by its place in the markup, so a popover
      // drawn over the site's dark footer (Your links, under Get in touch) is measured against the footer.
      // There the contrast is measured here instead, against the popover's own surface, to the same 4.5:1.
      const { violations } = await (topLayer ? axe.disableRules(["color-contrast"]) : axe).analyze();
      expect(inWords(violations), where).toEqual([]);
      if (topLayer) expect(await lowContrast(page, topLayer), `${where}: contrast on its own surface`).toEqual([]);
    };
    await expect(page.locator('[data-first-run="wide"]')).toBeVisible();
    await check("the first-run strip");
    for (const [name, sel] of [
      ["look", "[data-look-menu]"],
      ["address", '[data-sheet="address"] [data-address]'],
      ["photo", "[data-photo-sheet]"],
      ["job-links", "[data-job-links-menu]"],
      ["team", "[data-team-sheet]"],
      ["links", "[data-links-panel]"],
      ["intro", "[data-intro-panel]"],
      ["aim", "[data-aim-sheet]"],
    ] as const) {
      await call(page, "open", name);
      await expect(page.locator(sel)).toBeVisible();
      await check(`the ${name} menu or sheet`, name === "links" || name === "intro" ? sel : undefined);
      await call(page, "close");
      await expect(page.locator(sel)).toBeHidden();
    }
  });
});
