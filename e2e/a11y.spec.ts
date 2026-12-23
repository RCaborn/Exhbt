import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { buildRoadmap, expectStep, uniqueEmail, unlockProjects, waitForResult, withoutFinish } from "./helpers";

/**
 * WCAG 2.2 at levels A and AA. In the axe this repo runs (4.10), the 2.2 tags add one rule, target-size (2.5.8: a
 * control is at least 24 by 24 CSS pixels, or has room around it).
 */
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"];

/** A path no page answers, for the 404 page. */
const MISSING = "/no-such-page-a11y-check";

/**
 * One axe scan, with the satin finish's gradients taken off first so contrast is measured, not left "incomplete". It
 * waits until no finite animation is running: a control that has just become ready fades in, and axe would measure its
 * text mid-fade (the builder's Continue fades in from half opacity as the form turns ready, and at the start of that
 * fade axe measures its label at 2.83:1). Endless ones (the bars that run while a roadmap or its ideas are written) are
 * not waited for: they carry no text to measure. Nor is one tied to the scroll inside [data-example-parts] (the example
 * exhbt on Home and on What is an exhbt, decision 0036): at the top of the page it waits for a scroll that never comes,
 * and what it holds back stays in the page for a screen reader (the same exhbt is scanned whole on /demo/small-planets,
 * and in e2e/example-parts.spec.ts). One tied to the scroll anywhere else is waited for, as before.
 */
async function scanPage(page: Page) {
  await withoutFinish(page);
  await page.waitForFunction(
    () =>
      document.getAnimations().every((a) => {
        const inPicture = a.timeline !== document.timeline && !!(a.effect as KeyframeEffect | null)?.target?.closest("[data-example-parts]");
        return a.playState !== "running" || a.effect?.getComputedTiming().endTime === Infinity || inPicture;
      }),
    undefined,
    { timeout: 10_000 },
  );
  return new AxeBuilder({ page }).withTags(WCAG).analyze();
}

type Violation = Awaited<ReturnType<typeof scanPage>>["violations"][number];
/**
 * A violation as a failure message should give it: its rule, then each node's target and, for colour contrast, the
 * colours axe measured and the ratio against the one needed, so the element can be found from the report alone.
 */
const described = (v: Violation) =>
  `${v.id}: ${v.nodes
    .map((n) => {
      const d = [...n.any, ...n.all, ...n.none].find((c) => c.data && typeof c.data === "object" && "contrastRatio" in c.data)?.data as
        | { fgColor?: string; bgColor?: string; contrastRatio?: number; expectedContrastRatio?: string }
        | undefined;
      return `${n.target.join(" ")}${d ? ` (${d.fgColor} on ${d.bgColor}, ${d.contrastRatio}:1, needs ${d.expectedContrastRatio})` : ""}`;
    })
    .join("; ")}`;

/** Opens a page ready to scan. The builder's buttons are inert (greyed) until the page is interactive; scan the ready page, not that brief pre-hydration state. */
async function open(page: Page, path: string) {
  await page.goto(path);
  if (path === "/roadmap/new") await expect(page.locator("form[data-ready=true]")).toBeAttached();
}

const PUBLIC = [
  "/",
  "/what-is-an-exhbt",
  "/pricing",
  "/universities",
  "/how-to-read-an-exhbt",
  "/legal/privacy",
  "/legal/terms",
  "/legal/cookies",
  "/login",
  "/login/new",
  "/login/link",
  "/login/reset",
  "/login/password",
  "/roadmap/new",
  "/start",
  "/demo",
  "/demo/small-planets",
  "/demo/power-demand",
  "/demo/volunteer-rota",
  "/demo/galaxy-distances",
];

/**
 * The phone-width pass covers a few pages, not the whole list: CI's browser tests are near their time limit. These
 * are the ones a student meets first on a phone (home, pricing, the builder), the page with the enquiry form, and an
 * exhbt as an employer opens it.
 */
const ON_A_PHONE = ["/", "/pricing", "/universities", "/roadmap/new", "/demo/small-planets"];

test.describe("Accessibility (WCAG 2.2 AA, automated)", () => {
  for (const path of PUBLIC) {
    test(`no violations on ${path}`, async ({ page }) => {
      await open(page, path);
      const { violations } = await scanPage(page);
      expect(violations.map(described)).toEqual([]);
    });
  }

  test("the page-not-found page says so in its title, and has no violations", async ({ page }) => {
    const res = await page.goto(MISSING);
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    await expect(page).toHaveTitle("Page not found · Exhbt");
    const { violations } = await scanPage(page);
    expect(violations.map(described)).toEqual([]);
  });

  test("the header is one navigation, the links, with no role the browser has to ignore", async ({ page }) => {
    for (const path of ["/", "/pricing", "/what-is-an-exhbt", "/demo", MISSING]) {
      await page.goto(path);
      const header = page.getByRole("banner");
      await expect(header.getByRole("link", { name: "Exhbt home" })).toBeVisible();
      // The bar itself is no landmark: Astryx's default name for it must not reach the browser.
      await expect(page.getByRole("navigation", { name: "Top navigation" }), path).toHaveCount(0);
      await expect(header.getByRole("navigation"), path).toHaveCount(1);
      await expect(header.getByRole("navigation"), path).toHaveAccessibleName("Main");
      // Best-practice rules, outside the WCAG tags the scans use: a role the browser ignores, and one of each of the
      // page's own landmarks. Not the rules on landmarks inside landmarks: the portfolio on /demo and the example exhbt
      // on the explainer keep the header, footer and aside that visitors' pages draw (the parity gates hold those).
      const { violations } = await new AxeBuilder({ page })
        .withRules(["presentation-role-conflict", "landmark-no-duplicate-banner", "landmark-no-duplicate-contentinfo", "landmark-no-duplicate-main", "landmark-unique"])
        .analyze();
      expect(violations.map((v) => `${path} ${described(v)}`)).toEqual([]);
    }
  });

  test("no violations on each builder step and each roadmap view, before and after the gate", async ({ page }) => {
    await buildRoadmap(page);
    await waitForResult(page);
    const base = page.url().split("?")[0];
    const scan = async (label: string) => {
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const { violations } = await scanPage(page);
      expect(violations.map((v) => `${label} ${described(v)}`)).toEqual([]);
    };
    // Before the gate: the free views, and the gate itself on Projects.
    for (const view of ["overview", "gaps", "strengths", "projects", "next"]) {
      await page.goto(`${base}?view=${view}`);
      await scan(`locked ${view}`);
    }
    // After it: the plan editor, then the settled plan.
    await unlockProjects(page, { email: uniqueEmail("a11y") });
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
    await scan("plan editor");
    await page.getByRole("button", { name: "Keep this plan" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Your plan" })).toBeVisible();
    await scan("settled plan");
    for (const step of [1, 2, 3]) {
      await page.goto(`/roadmap/new?step=${step}`);
      await expectStep(page, step as 1 | 2 | 3);
      await expect(page.locator("form[data-ready=true]")).toBeAttached();
      const { violations } = await scanPage(page);
      expect(violations.map((v) => `step ${step} ${described(v)}`)).toEqual([]);
    }
  });
});

test.describe("Accessibility at phone width (WCAG 2.2 AA, automated)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const path of ON_A_PHONE) {
    test(`no violations on ${path} at 390px`, async ({ page }) => {
      await open(page, path);
      const { violations } = await scanPage(page);
      expect(violations.map(described)).toEqual([]);
    });
  }

  // WCAG 1.4.10 (reflow): at 320 CSS pixels wide, nothing needs a sideways scroll to read.
  test("no page scrolls sideways at 320px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const path of ON_A_PHONE) {
      await open(page, path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true);
    }
    // Signed in, the header holds Account as well as Menu, so the logo is the mark alone and Menu covers none of it (decision 0052).
    await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("reflow"))}&next=/account`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "/account").toBe(true);
    const header = page.getByRole("banner");
    const mark = (await header.getByRole("link", { name: "Exhbt home" }).locator("svg:visible").boundingBox())!;
    const menu = (await header.getByRole("button", { name: "Menu" }).boundingBox())!;
    expect(mark.x + mark.width).toBeLessThanOrEqual(menu.x);
  });
});
