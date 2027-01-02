import { expect, test, type Page } from "@playwright/test";
import { emptyDoc } from "../lib/exhbt/blocks";
import { GO_PAGES } from "../lib/landings";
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

const PAGES = ["/", "/what-is-an-exhbt", "/pricing", "/universities", "/how-to-read-an-exhbt", "/roadmap/new", "/demo", "/demo/small-planets", ...GO_PAGES.map((l) => l.path)];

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

/**
 * Letters at 200%, a reader's own setting in the browser (WCAG 1.4.4). Chromium can be told that setting. It isn't the same as
 * a style on <html>: a media query in rem follows the setting only.
 */
async function letters(page: Page, px: number) {
  const to = await page.context().newCDPSession(page);
  await to.send("Page.setFontSizes" as "Page.enable", { fontSizes: { standard: px, fixed: Math.round((13 * px) / 16) } } as never);
}

/** What stands wrong on the page in view: a page wider than its window, a button or a link outside it, cut short, or under another, a graph's figures one over the other. */
const misplaced = () => {
  const root = document.documentElement, wide = root.clientWidth, out: string[] = [];
  if (root.scrollWidth > wide) out.push(`the page is ${root.scrollWidth} wide`);
  const said = (e: Element) => (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 40);
  const within = document.querySelector("dialog[open]") ?? document.body;
  const all = [...within.querySelectorAll<HTMLElement>("a[href], button")].filter((e) => {
    const box = e.getBoundingClientRect();
    return e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && box.width > 2 && box.height > 2 && !e.closest("[inert], [aria-hidden=true]") && getComputedStyle(e).pointerEvents !== "none";
  });
  for (const e of all) {
    const box = e.getBoundingClientRect();
    if (box.left < -1 || box.right > wide + 1) out.push(`"${said(e)}" stands at ${Math.round(box.left)} to ${Math.round(box.right)}`);
    if (e.matches(".astryx-button") && [e, ...e.querySelectorAll("*")].some((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).textOverflow === "ellipsis" && x.clientWidth > 1)) out.push(`"${said(e)}" is cut short`);
  }
  const buttons = all.filter((e) => e.matches(".astryx-button, .astryx-top-nav-heading"));
  for (const [i, a] of buttons.entries())
    for (const b of buttons.slice(i + 1)) {
      if (a.contains(b) || b.contains(a)) continue;
      const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
      if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) out.push(`"${said(a)}" lies on "${said(b)}"`);
    }
  for (const graph of within.querySelectorAll(".tc")) {
    const figures = [...graph.querySelectorAll<HTMLElement>(".tc-val, .tc-num, .tc-name, .tc-change, .tc-axis b")].filter((e) => e.checkVisibility());
    for (const [i, a] of figures.entries())
      for (const b of figures.slice(i + 1)) {
        const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
        if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 3) out.push(`the graph's ${said(a)} lies on its ${said(b)}`);
      }
  }
  return out;
};

test.describe("letters at 200%", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "only Chromium can be told the reader's letter size");

  async function walk(page: Page, paths: string[], ready?: Record<string, string>, px = 32, widths = [320, 360, 390]) {
    await letters(page, px);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of paths) {
        expect((await page.goto(path))?.status(), path).toBe(200);
        expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(`${px}px`);
        if (ready?.[path]) await expect(page.locator(ready[path]).first()).toBeVisible();
        await expect.poll(() => page.evaluate(misplaced), { message: `${path} at ${width}` }).toEqual([]);
      }
    }
  }

  test("a visitor's pages stay in the window, and no button is cut short or covered", async ({ page }) => {
    test.slow();
    await walk(page, [...PAGES, "/login", "/login/new", "/build", "/legal/privacy"]);
  });

  test("a student's own pages do too: Account, Billing, both editors and the page an employer opens", async ({ page }) => {
    test.slow();
    const u = `ll${Date.now().toString(36).slice(-5)}${Math.floor(Math.random() * 1000)}`;
    const seeded = await page.request.post("/dev/portfolio-parity", { data: { ...fullFixture(u, null), plan: "max", jobLinks: [{ slug: "northfield-analyst", company: "Northfield Foods", roleTitle: "Graduate Operations Analyst", picks: [{ exhbt: "queue", reason: "A timed trial of a change." }] }] } });
    expect(seeded.status(), await seeded.text()).toBe(200);
    const project = await page.request.post("/dev/parity", { data: { username: u, slug: "short-queue", plan: "max", doc: { ...emptyDoc(), title: "Would a second till help?", flow: [{ step: "Timed the queue" }, { step: "Opened a second till" }, { step: "Timed it again" }], sections: [{ id: "findings", kind: "findings", items: [[{ t: "Waits fell." }]] }] } } });
    expect(project.status(), await project.text()).toBe(200);
    const edit = `/exhbts/${((await project.json()) as { id: string }).id}/edit`;
    await page.request.get("/dev/portfolio-kind?kind=page", { maxRedirects: 0 });
    await page.goto(`/auth/dev?email=${u}@example.com&next=/portfolio`);
    await walk(page, ["/portfolio", edit, "/account", "/account/billing", "/job-links/new", "/exhbts/new", "/roadmap", `/p/${u}`, `/p/${u}/library-seats`, `/p/${u}/northfield-analyst`], { "/portfolio": "[data-editor=portfolio]", [edit]: ".xe-topbar" });
    // At 150%, the largest most readers choose: Your links finds its own place, and a tablet has a phone's rules and room for columns.
    await walk(page, ["/portfolio"], { "/portfolio": "[data-editor=portfolio][data-ready] [data-tools=contact]" }, 24, [390]);
    await walk(page, ["/exhbts/new?start=blank"], { "/exhbts/new?start=blank": "[data-layout]" }, 24, [768, 1024]);
    await walk(page, ["/exhbts/new?start=blank"], { "/exhbts/new?start=blank": "[data-layout]" }, 32, [768, 1024]);
  });

  test("on Free too, where Billing holds both plans, the editor's button is Your address, and a note lies over their own page", async ({ page }) => {
    test.slow();
    const u = `lf${Date.now().toString(36).slice(-5)}${Math.floor(Math.random() * 1000)}`;
    await page.goto(`/dev/portfolio?username=${u}&plan=free&count=2&rich=1`);
    await page.request.get("/dev/portfolio-kind?kind=page", { maxRedirects: 0 });
    await page.goto(`/auth/dev?email=${u}@example.com&next=/portfolio`);
    await walk(page, ["/portfolio", "/account/billing", "/account/billing/order?plan=premium", "/account", `/p/${u}`], { "/portfolio": "[data-editor=portfolio]" });
  });

  test("and on Premium, where Billing leads to Max and the order says what comes off for the plan they have", async ({ page }) => {
    test.slow();
    const order = "/account/billing/order?plan=max";
    await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("large"))}&next=/account`);
    expect((await page.request.get("/dev/plan-move?bought=2", { maxRedirects: 0 })).status()).toBe(307);
    await walk(page, ["/account/billing", order], { "/account/billing": "[data-to-max]", [order]: "[data-key-facts]" });
  });
});
