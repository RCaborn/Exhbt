import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { NEW_THEMES } from "../lib/every-theme";
import { LOOK_NOT_SAVED } from "../lib/plan-rules";
import { PORTFOLIO_THEMES } from "../lib/portfolio-themes";
import { asItWas } from "./as-it-was";
import { FULL, fullFixture } from "./fixtures/portfolio-pages";
import { expect, fresh, openEditor, READY, saveState, seed, setKind, settle, signIn, test, typeIn, valueAt, waitSaved } from "./portfolio-editor";

/*
 * Choosing a new theme (decision 0047) in each place that offers one, with the switch on: the editor's Look menu, the
 * step builder, Home's picture and the design lab. What the switch does to what is stored is e2e/themes-pages.spec.ts.
 */

const themes = async (page: Page, to: string) => expect((await page.request.get(`/dev/themes?set=${to}`, { maxRedirects: 0 })).status()).toBe(307);
/** The grid of all eight, for somebody whose plan has them all: with "Refresh your page" on they stand in a view of their own instead (decision 0055, e2e/refresh.spec.ts). */
const noRefresh = async (page: Page) => expect((await page.request.get("/dev/pages?set=story.tiles.opened", { maxRedirects: 0 })).status()).toBe(307);
const home = (page: Page) => page.locator(`${READY} [data-portfolio-home]`);
const openLook = (page: Page) => page.getByRole("toolbar", { name: "Your exhbt" }).getByRole("button", { name: "Look" }).click();
/** Waits until a menu that is sliding open has stopped. */
const still = (menu: Locator) =>
  menu.evaluate(async (el) => {
    let last = NaN;
    for (let same = 0; same < 5; ) {
      await new Promise((r) => requestAnimationFrame(r));
      const { top } = el.getBoundingClientRect();
      same = top === last ? same + 1 : 0;
      last = top;
    }
  });
const newOnes = NEW_THEMES.map((t) => t.id);

test.describe("The Look menu, with the new themes on", () => {
  test.slow();

  test("a press shows the theme on the page and saves nothing; Use saves it, and Undo puts the old one back", async ({ page }) => {
    await themes(page, "on");
    await noRefresh(page);
    await openEditor(page, fresh(FULL, "theme-use"));
    await openLook(page);
    const menu = page.locator("[data-themes-menu]");
    expect(await menu.locator(".pe-theme").evaluateAll((all) => all.map((e) => e.getAttribute("data-look-option")))).toEqual(newOnes);
    for (const id of ["plate", "gallery"]) {
      await menu.locator(`.pe-theme[data-look-option="${id}"]`).click();
      await expect(home(page)).toHaveAttribute("data-theme", id);
      await expect(page.locator(`[data-look-preview="${id}"]`)).toContainText("Only you see this preview");
      // The way to keep it is said once: in the menu while it is open, on the line under the bar once it is shut.
      await expect(page.getByRole("button", { name: /^Use / })).toHaveCount(1);
      expect(await valueAt(page, "arrangement.themeId")).toBe("exhbt");
    }
    await menu.getByRole("button", { name: "Back to yours" }).click();
    await expect(home(page)).toHaveAttribute("data-theme", "exhbt");
    await expect(page.locator("[data-look-preview]")).toHaveCount(0);

    await menu.locator('.pe-theme[data-look-option="plate"]').click();
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-look-preview="plate"]').getByRole("button")).toHaveText(["Use Plate", "Back to yours"]);
    await openLook(page);
    // It opens on the theme that is showing, and has slid into place before anything in it is pressed.
    await expect(menu.getByRole("radio", { name: "Plate" })).toBeFocused();
    await still(menu);
    await menu.getByRole("button", { name: "Use Plate" }).click();
    await expect(menu.locator("[data-theme-chosen]")).toContainText("On your page");
    await expect(page.locator("[data-look-preview]")).toHaveCount(0);
    expect(await valueAt(page, "arrangement.themeId")).toBe("plate");
    await waitSaved(page);
    await expect(page.locator(`${READY} #pe-undo`)).toHaveAccessibleName(/Undo: changed the look to Plate/);
    await page.keyboard.press("Escape");
    await page.locator(`${READY} #pe-undo`).click();
    await expect(home(page)).toHaveAttribute("data-theme", "exhbt");
  });

  test("a theme from a higher plan previews with its plan named, and can't be used", async ({ page }) => {
    await themes(page, "on");
    await openEditor(page, fresh({ ...fullFixture("x", null, "premium") }, "theme-locked"));
    await openLook(page);
    const menu = page.locator("[data-themes-menu]");
    expect(await menu.locator('.pe-theme[data-locked="true"]').evaluateAll((all) => all.map((e) => e.getAttribute("data-look-option")))).toEqual(NEW_THEMES.filter((t) => t.plan === "max").map((t) => t.id));
    await menu.locator('.pe-theme[data-look-option="gallery"]').click();
    await expect(home(page)).toHaveAttribute("data-theme", "gallery");
    await expect(menu.locator("[data-theme-chosen]")).toContainText("Comes with Max.");
    await expect(page.getByRole("button", { name: /^Use / })).toHaveCount(0);
    await expect(page.locator("[data-look-preview]")).toContainText("Preview of Gallery, comes with Max");
    expect(await valueAt(page, "arrangement.themeId")).toBe("exhbt");
  });

  test("an account from before keeps its looks under Earlier looks, tried and used the same way; a new account has none", async ({ page }) => {
    await themes(page, "on");
    await openEditor(page, fresh(FULL, "theme-earlier"));
    await openLook(page);
    const menu = page.locator("[data-themes-menu]");
    const earlier = menu.locator(".pe-earlier");
    // They are on one of them, so it is open.
    await expect(earlier).toHaveAttribute("open", "");
    await expect(earlier.locator("[data-look-option]")).toHaveCount(PORTFOLIO_THEMES.length);
    await earlier.locator('[data-look-option="night"]').getByRole("radio").check();
    await expect(home(page)).toHaveAttribute("data-theme", "night");
    expect(await valueAt(page, "arrangement.themeId")).toBe("exhbt");
    await menu.getByRole("button", { name: "Use Night" }).click();
    expect(await valueAt(page, "arrangement.themeId")).toBe("night");

    await themes(page, "on&from=2020-01-01");
    await openEditor(page, fresh(FULL, "theme-new-account"));
    await openLook(page);
    await expect(page.locator("[data-themes-menu]")).toBeVisible();
    await expect(page.locator(".pe-earlier")).toHaveCount(0);
  });

  test("off, the menu is the one before the new themes", async ({ page }) => {
    await themes(page, "off");
    await openEditor(page, fresh(FULL, "theme-off"));
    await openLook(page);
    const menu = page.locator("[data-look-menu]");
    await expect(menu.locator("[data-look-option]")).toHaveCount(PORTFOLIO_THEMES.length);
    await expect(page.locator("[data-themes-menu]")).toHaveCount(0);
  });

  test("off, on a page already on a new theme: it says the look can't be come back to, Undo doesn't offer it, and later words are saved", async ({ page }) => {
    await themes(page, "off");
    const { url } = await openEditor(page, fresh(fullFixture("x", "gallery", "max"), "theme-gone"));
    await expect(home(page)).toHaveAttribute("data-theme", "gallery");
    await openLook(page);
    const menu = page.locator("[data-look-menu]");
    await expect(menu.getByTestId("look-unlisted")).toContainText("Your exhbt is on Gallery.");
    await menu.locator('[data-look-option="night"]').click();
    await expect(home(page)).toHaveAttribute("data-theme", "night");
    await expect(menu.getByTestId("look-unlisted")).toHaveCount(0);
    await expect(page.locator(`${READY} #pe-undo`)).toHaveAccessibleName("Undo");
    await page.keyboard.press("Escape");
    await typeIn(page, "profile.headline", "Night shift analyst");
    await waitSaved(page);
    // A page still holding the look, as one opened before the switch went off would be: the words are kept, the look is not, and it says so.
    await page.evaluate(() => window.__portfolioEditor!.api.setAt("arrangement.themeId", "gallery"));
    await typeIn(page, "profile.headline", "Day shift analyst");
    await expect(saveState(page)).toContainText(LOOK_NOT_SAVED);
    await page.goto(url);
    await expect(page.locator("[data-portfolio-home]")).toHaveAttribute("data-theme", "night");
    await expect(page.getByText("Day shift analyst").first()).toBeVisible();
  });

  test("on a phone it is a sheet, and nothing in it is wider than the screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await themes(page, "on");
    await noRefresh(page);
    await openEditor(page, fresh(FULL, "theme-phone"), { query: "?open=look" });
    const sheet = page.locator('[data-sheet="look"]');
    await expect(sheet.locator("[data-themes-menu]")).toBeVisible();
    await sheet.locator('.pe-theme[data-look-option="field"]').click();
    await expect(sheet.getByRole("button", { name: "Use Field" })).toBeVisible();
    expect(await sheet.evaluate((el) => [...el.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest(".sr-only")).length)).toBe(0);
    await settle(page);
    const axe = await new AxeBuilder({ page }).include('[data-sheet="look"]').analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
});

test.describe("The step builder, with the new themes on", () => {
  test("a press shows the theme beside the steps and saves nothing until Use", async ({ page }) => {
    test.slow();
    await themes(page, "on");
    const username = `tk${Date.now().toString(36).slice(-6)}`;
    expect((await page.request.get(`/dev/portfolio?username=${username}&plan=premium&look=exhbt&count=1`, { maxRedirects: 0 })).status()).toBe(307);
    await page.goto(`/auth/dev?email=${username}@example.com&next=${encodeURIComponent("/portfolio?step=look")}`);
    const step = page.locator("[data-themes-step]");
    const preview = page.locator("[data-ready=true] [data-testid=preview] [data-portfolio-home]");
    await expect(preview).toBeAttached();
    await step.locator('[data-theme-option="field"]').click();
    await expect(preview).toHaveAttribute("data-theme", "field");
    await expect(page.getByTestId("save-status")).toHaveText("Saved");
    await page.reload();
    await expect(preview).toHaveAttribute("data-theme", "exhbt");

    await step.locator('[data-theme-option="gallery"]').click();
    await expect(step.locator("[data-theme-chosen]").getByRole("button")).toHaveText(["Back to yours"]);
    // Going on without using it leaves it behind: the other steps show the page as it is saved.
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(preview).toHaveAttribute("data-theme", "exhbt");
    await page.goBack();
    await expect(preview).toHaveAttribute("data-theme", "gallery");
    await step.locator('[data-theme-option="field"]').click();
    await step.getByRole("button", { name: "Use Field" }).click();
    await expect(step.locator("[data-theme-chosen]")).toContainText("On your page");
    await expect(page.getByTestId("save-status")).toHaveText("Saved");
    await page.goto(`/p/${username}`);
    await expect(page.locator("[data-portfolio-home]")).toHaveAttribute("data-theme", "field");
  });

  test("off, on a page already on a new theme: it says so, and Undo of anything else leaves the look as it is", async ({ page }) => {
    await themes(page, "off");
    const { username, url } = await seed(page, fresh(fullFixture("x", "gallery", "max"), "step-gone"));
    await setKind(page, "steps");
    await signIn(page, username, "/portfolio?step=you");
    const preview = page.locator("[data-ready=true] [data-testid=preview] [data-portfolio-home]");
    await expect(preview).toHaveAttribute("data-theme", "gallery");
    const linkedin = page.getByRole("checkbox", { name: "Show it on my exhbt" }).first();
    const was = await linkedin.isChecked();
    await linkedin.setChecked(!was);
    await page.getByRole("link", { name: /Your look/ }).click();
    await expect(page.getByTestId("look-unlisted")).toContainText("Your exhbt is on Gallery.");
    await page.locator('[data-theme-option="night"]').click();
    await expect(preview).toHaveAttribute("data-theme", "night");
    await page.getByRole("button", { name: /^Undo: Turned LinkedIn/ }).click();
    await expect(preview).toHaveAttribute("data-theme", "night");
    await expect(page.getByTestId("save-status")).toHaveText("Saved");
    await page.goto(url);
    await expect(page.locator("[data-portfolio-home]")).toHaveAttribute("data-theme", "night");
  });
});

test.describe("Home's picture", () => {
  test("on, it offers the eight new themes in their dock and starts on the new Exhbt; off, today's looks", async ({ page }) => {
    await asItWas(page);
    await themes(page, "on");
    await page.goto("/");
    const dock = page.locator("[data-theme-dock]");
    expect(await dock.locator("[data-theme-pick]").evaluateAll((all) => all.map((e) => e.getAttribute("data-theme-pick")))).toEqual(newOnes);
    const picture = page.locator("[data-portfolio-home]").first();
    await expect(picture).toHaveAttribute("data-theme", "exhbt2");
    await dock.locator('[data-theme-pick="night2"]').click();
    await expect(picture).toHaveAttribute("data-theme", "night2");
    await themes(page, "off");
    await page.goto("/");
    await expect(page.locator("[data-theme-dock]")).toHaveCount(0);
    await expect(page.locator('input[name="home-look"]')).toHaveCount(PORTFOLIO_THEMES.length);
  });
});

test.describe("The lab's page of themes", () => {
  test.slow();
  // The development build's badge sits over the dock's first theme on a phone.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const s = document.createElement("style");
        s.textContent = "nextjs-portal { display: none !important; }";
        document.head.appendChild(s);
      });
    });
  });
  for (const width of [1280, 390]) {
    test(`at ${width}, every theme changes the page on a press, on a home page, a project and a job link`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      const broke: string[] = [];
      page.on("pageerror", (e) => broke.push(e.message));
      await page.goto("/lab/design/themes");
      const root = page.locator("[data-themes-lab]");
      const kinds = ["home", "project", "job"];
      for (const [i, name] of ["Home", "A project", "A job link"].entries()) {
        await page.getByRole("radio", { name, exact: true }).click();
        await expect(root).toHaveAttribute("data-themes-lab", kinds[i]!);
        for (const id of newOnes) {
          await page.locator(`[data-theme-pick="${id}"]`).click();
          await expect(root).toHaveAttribute("data-theme", id);
          // The address keeps the theme. With none in it, it is the one the page starts on.
          expect(new URL(page.url()).searchParams.get("theme") ?? newOnes[0]).toBe(id);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name}, ${id}`).toBeLessThanOrEqual(0);
        }
      }
      expect(broke).toEqual([]);
    });
  }

  test("what is being read stays put when the theme changes, the arrow keys move along the dock, and Back goes back", async ({ page }) => {
    await page.goto("/lab/design/themes?theme=plate");
    const root = page.locator("[data-themes-lab]");
    await expect(root).toHaveAttribute("data-theme", "plate");
    // A project opened from the page itself.
    await page.locator('[data-portfolio-home] a[href$="/small-planets"]').first().click();
    await expect(root).toHaveAttribute("data-themes-lab", "project");
    await expect(page.getByRole("heading", { level: 1 }).last()).toBeFocused();
    const read = root.locator("figure").first();
    await read.evaluate((el) => scrollTo({ top: el.getBoundingClientRect().top + scrollY - 200, behavior: "instant" }));
    const top = async () => (await read.boundingBox())!.y;
    const before = await top();
    await page.locator('[data-theme-pick="plate"] input').focus();
    await page.keyboard.press("ArrowRight");
    await expect(root).toHaveAttribute("data-theme", "field");
    await page.waitForFunction(() => document.querySelector("[data-themes-lab]")!.getAnimations({ subtree: true }).every((a) => a.playState === "finished"));
    expect(Math.abs((await top()) - before)).toBeLessThan(innerHeightShare);
    await page.goBack();
    await expect(root).toHaveAttribute("data-themes-lab", "home");
  });

  test("for a reader who asks for less motion, nothing moves", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/lab/design/themes");
    const root = page.locator("[data-themes-lab]");
    await page.locator('[data-theme-pick="gallery"]').click();
    await expect(root).toHaveAttribute("data-theme", "gallery");
    expect(await root.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => !(a instanceof CSSTransition)).length)).toBe(0);
  });
});
/** How far the graph being read may move: what is pinned is the part nearest the middle, which can be its neighbour. */
const innerHeightShare = 120;
