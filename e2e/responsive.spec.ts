import { expect, test, type Page } from "@playwright/test";
import { asItWas } from "./as-it-was";
import { fullFixture } from "./fixtures/portfolio-pages";
import { buildRoadmap, uniqueEmail, unlockProjects, waitForResult } from "./helpers";

/** Runs in both the desktop and mobile projects (see playwright.config.ts). */
test("home: the exhbt button is fully visible without scrolling", async ({ page }) => {
  await asItWas(page);
  await page.goto("/");
  const form = page.getByRole("button", { name: "Build your exhbt" });
  await expect(form).toBeVisible();
  const box = (await form.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
});

const PAGES = ["/", "/what-is-an-exhbt", "/pricing", "/universities", "/how-to-read-an-exhbt", "/roadmap/new", "/demo", "/demo/small-planets"];

test("no page scrolls sideways", async ({ page }) => {
  for (const path of PAGES) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, path).toBe(false);
  }
});

test("no page scrolls sideways on a 375px phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of PAGES) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, path).toBe(false);
  }
});

// The gallery and research layouts (decision 0024) on a phone: everything stacks, nothing scrolls sideways.
test.describe("exhbt layouts on a phone", () => {
  const stamp = () => Date.now().toString(36).slice(-5) + Math.floor(Math.random() * 1000);
  const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  async function seeded(page: Page) {
    const username = `rs${stamp()}`;
    const res = await page.request.get(`/dev/portfolio?username=${username}&plan=max&with=formats`, { maxRedirects: 0 });
    expect(res.status(), await res.text()).toBe(307);
    return username;
  }

  test("neither page scrolls sideways, at the project's viewport and at 375px", async ({ page }) => {
    const u = await seeded(page);
    for (const slug of ["freshers-campaign", "walk-and-recall"]) {
      await page.goto(`/p/${u}/${slug}`);
      expect(await noSideScroll(page), slug).toBe(true);
    }
    await page.setViewportSize({ width: 375, height: 812 });
    for (const slug of ["freshers-campaign", "walk-and-recall"]) {
      await page.goto(`/p/${u}/${slug}`);
      expect(await noSideScroll(page), `${slug} at 375`).toBe(true);
    }
  });

  test("the gallery's lead image starts inside the first screen", async ({ page }) => {
    const u = await seeded(page);
    await page.goto(`/p/${u}/freshers-campaign`);
    const top = (await page.locator("[data-part=lead]").boundingBox())!.y;
    expect(top).toBeLessThan(page.viewportSize()!.height);
  });

  test("the enlarged picture fits the phone and has a Close control of at least 44px", async ({ page }) => {
    const u = await seeded(page);
    await page.goto(`/p/${u}/freshers-campaign`);
    await page.locator(".xp-tile button").first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    const close = (await dialog.getByRole("button", { name: "Close" }).boundingBox())!;
    expect(close.height).toBeGreaterThanOrEqual(44);
    expect(close.width).toBeGreaterThanOrEqual(44);
  });
});

// The foot of a portfolio, an exhbt and a job link on a phone (audit P8, X3): Privacy and Report this page wrap under
// the sign-off when they don't fit beside it, stay on the screen, and nothing scrolls sideways.
test("the public pages' foot keeps its links on the screen, at the project's viewport and at 375px", async ({ page }) => {
  const u = `rf${Date.now().toString(36).slice(-5)}${Math.floor(Math.random() * 1000)}`;
  const seeded = await page.request.post("/dev/portfolio-parity", {
    data: {
      ...fullFixture(u, null),
      jobLinks: [{ slug: "northfield-analyst", company: "Northfield Foods", roleTitle: "Graduate Operations Analyst", picks: [{ exhbt: "queue", reason: "A timed trial of a change." }] }],
    },
  });
  expect(seeded.status(), await seeded.text()).toBe(200);
  const feet: [path: string, foot: string][] = [
    [`/p/${u}`, "[data-portfolio-home] footer"],
    [`/p/${u}/library-seats`, "aside[aria-label='Made with exhbt']"],
    [`/p/${u}/northfield-analyst`, "[data-job-page] footer"],
  ];
  for (const width of [null, 375]) {
    if (width) await page.setViewportSize({ width, height: 812 });
    for (const [path, foot] of feet) {
      await page.goto(path);
      const where = width ? `${path} at ${width}` : path;
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), where).toBe(true);
      for (const name of ["Privacy", "Report this page"]) {
        const link = page.locator(foot).getByRole("link", { name, exact: true });
        await expect(link, `${name} on ${where}`).toBeVisible();
        const box = (await link.boundingBox())!;
        expect(box.x >= 0 && box.x + box.width <= page.viewportSize()!.width, `${name} on ${where} is on the screen`).toBe(true);
      }
    }
  }
});

// The roadmap's bottom bar on a phone (components/roadmap/RoadmapViews.tsx): the way back and the next view each keep
// their whole label, at 390 and 360, on every view. Neither shrinks to clip its words; the next one drops under the way
// back when the two don't fit side by side, and neither runs past the window.
test("the roadmap's bottom bar keeps both labels whole at 390 and 360", async ({ page }) => {
  const VIEWS = ["Overview", "Gaps", "Already strong", "Ideas", "What next"];
  const KEYS = ["overview", "gaps", "strengths", "projects", "next"];
  await buildRoadmap(page);
  await waitForResult(page);
  await unlockProjects(page, { email: uniqueEmail("bar") });
  await expect(page.getByRole("list", { name: "Project ideas" }).getByRole("listitem")).toHaveCount(3, { timeout: 60_000 });
  const base = page.url().split("?")[0];
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 844 });
    for (const [i, key] of KEYS.entries()) {
      await page.goto(`${base}?view=${key}`);
      // At this width the tabs are hidden, so each name is the bar's own link.
      for (const name of [VIEWS[i - 1], VIEWS[i + 1]].filter((n): n is string => Boolean(n))) {
        const link = page.getByRole("link", { name, exact: true });
        await expect(link, `${key} @${width}: ${name}`).toBeVisible();
        // A squeezed button cuts its label inside its own box (Astryx clips the label's span), so every box in it is read:
        // one that clips must hold all that is in it, and nothing may stand out past the button. A box that doesn't clip
        // cuts nothing, and the label's own room for a moving arrow is a hair more than the box round it.
        const fit = await link.evaluate((el) => {
          const { left, right } = el.getBoundingClientRect();
          const boxes = [el, ...Array.from(el.querySelectorAll("*"))].filter((n) => n instanceof HTMLElement);
          const words = document.createRange();
          words.selectNodeContents(el);
          return {
            cut: boxes.filter((n) => getComputedStyle(n).overflowX !== "visible" && n.scrollWidth > n.clientWidth + 1).length,
            out: [...words.getClientRects()].filter((r) => r.left < left - 1 || r.right > right + 1).length,
            right,
          };
        });
        expect(fit.out, `${key} @${width}: "${name}" stands out past its button`).toBe(0);
        expect(fit.cut, `${key} @${width}: "${name}" is cut off`).toBe(0);
        expect(fit.right, `${key} @${width}: "${name}" runs past the window`).toBeLessThanOrEqual(width);
      }
    }
  }
});

// The roadmap's one-press "Email me a link" buttons, logged out after the gate (components/roadmap/EmailLinkButton.tsx):
// an idea's, in its card, and What next's, in the ink box. Each shows its sentence's start on a phone, keeps those words
// whole at 390 and 360, stays inside the window, and neither view scrolls sideways.
test("the roadmap's Email me a link buttons keep their words whole at 390 and 360, and nothing scrolls sideways", async ({ page }) => {
  await buildRoadmap(page);
  await waitForResult(page);
  await unlockProjects(page, { email: uniqueEmail("press") });
  await expect(page.getByRole("list", { name: "Project ideas" }).getByRole("listitem")).toHaveCount(3, { timeout: 60_000 });
  const base = page.url().split("?")[0];
  const buttons = [
    { view: "projects", name: /^Email me a link to add it as a project: /, words: "Email me a link to add it" },
    { view: "next", name: "Email me a link to add a project", words: "Email me a link" },
  ] as const;
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 844 });
    for (const { view, name, words } of buttons) {
      await page.goto(`${base}?view=${view}`);
      const button = page.getByRole("button", { name, exact: typeof name === "string" }).first();
      await expect(button, `${view} @${width}`).toBeVisible();
      expect(await button.evaluate((el) => (el as HTMLElement).innerText.trim()), `${view} @${width}`).toBe(words);
      // Only the parts that clip are measured: under a finger Astryx draws a touch band past a button's edges, which
      // overflows without hiding any words (e2e/ways-in.spec.ts says more).
      const fit = await button.evaluate((el) => ({
        cut: [el, ...Array.from(el.querySelectorAll("*"))].filter(
          (n) => n instanceof HTMLElement && n.getClientRects().length > 0 && getComputedStyle(n).overflowX !== "visible" && n.scrollWidth > n.clientWidth + 1,
        ).length,
        right: el.getBoundingClientRect().right,
      }));
      expect(fit.cut, `${view} @${width}: "${words}" is cut off`).toBe(0);
      expect(fit.right, `${view} @${width}: the button runs past the window`).toBeLessThanOrEqual(width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), `${view} @${width}`).toBe(false);
    }
  }
});
