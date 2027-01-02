import { expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";

export const SAMPLE_CV =
  "Amara Okafor. BSc Data Science, University of Example, 2026. Final-year project on appointment reminders " +
  "using Python and pandas, with a logistic regression across 14,000 records. Part-time retail supervisor, 2023-2025.";

/**
 * A new address, with a "+" in it as many have. The unique part comes before the "+": the log-in pages count emails to
 * an inbox, and read sam+1@ and sam+2@ as one (lib/login-limits.ts, inbox), so two tests' addresses must differ before it.
 */
/**
 * The person signed in here has had their free trial (decision 0069), so they're on Free with nothing but the paid plans ahead of them.
 * For a test of what Free is told then; somebody who can still have one is e2e/trial-pages.spec.ts's.
 */
export async function hadTheirTrial(page: Page) {
  expect((await page.request.get("/dev/trial?state=ended", { maxRedirects: 0 })).status()).toBe(307);
}

export const uniqueEmail = (tag = "test") => `${tag}${Date.now()}${Math.floor(Math.random() * 1e4)}+e2e@example.com`;

/** The builder's three steps, as its stepper names them (app/(app)/roadmap/new/RoadmapWizard.tsx). */
export const ROADMAP_STEPS = ["The job", "Your CV", "Where you are"] as const;

/** Waits until the roadmap builder's stepper shows step `n` (1 to 3) as the current one. */
export async function expectStep(page: Page, n: 1 | 2 | 3) {
  await expect(page.getByRole("list", { name: "Roadmap steps" }).locator("[aria-current=step]")).toContainText(ROADMAP_STEPS[n - 1]);
}

/** Waits until the builder is interactive (it sets data-ready after hydration). */
export async function waitForBuilder(page: Page) {
  await expect(page.locator("form[data-ready=true]")).toBeAttached();
}

/**
 * Something picked up with the keyboard, and ready for an arrow. The drag library measures what it can be dropped on a
 * frame after it says "Picked up", and an arrow pressed before that is lost. No hand is that quick; a test is.
 */
export async function pickedUp(page: Page, words: string) {
  await expect(page.locator("[id^=DndLiveRegion]:not(:empty)")).toContainText(words);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

/**
 * Waits until the portfolio's step builder (/portfolio at "steps", app/(app)/portfolio/Builder.tsx) has hydrated. Its root
 * sets data-ready and has no attribute of its own, so the wait takes a direct child of the layout's #main
 * (app/(app)/layout.tsx) that has the marker and holds the builder's heading. On this page that is the root alone:
 * app/(app)/portfolio/page.tsx draws it straight into #main, beside TryNewPortfolio and JobLinksSection, which do not
 * hold the heading. #main itself, the elements round it, the header and anything inside the root are not direct
 * children of #main, so the marker on one of them does not satisfy the wait; two matches fail it instead of passing it.
 * If the page ever puts an element between #main and the root, the wait times out: mend the selector, do not widen it.
 */
export async function waitForStepBuilder(page: Page) {
  await expect(page.locator("#main > [data-ready=true]").filter({ has: page.getByRole("heading", { level: 1, name: "Build your exhbt" }) })).toBeAttached();
}

/** A CV whose top has the details the project-ideas gate can prefill. */
export const CV_WITH_CONTACT =
  "Amara Okafor\namara.okafor@example.com | linkedin.com/in/amara-okafor\n" +
  "BSc Data Science, University of Example, 2026. Final-year project on appointment reminders using Python and pandas.";

/** Walks the three-step builder (job, CV, where you are now). Leaves the page on the result URL. */
export async function buildRoadmap(page: Page, opts: { role?: string; withCv?: boolean; cv?: string; skills?: string } = {}) {
  await page.goto(`/roadmap/new?role=${encodeURIComponent(opts.role ?? "Junior data analyst")}`);
  await waitForBuilder(page);
  await expectStep(page, 2);
  if (opts.withCv || opts.cv) {
    await page.getByText("Paste", { exact: true }).click();
    await page.locator("#cvPaste").fill(opts.cv ?? SAMPLE_CV);
    await page.getByRole("button", { name: /Continue/ }).click();
  } else {
    await page.getByRole("button", { name: "Skip for now" }).click();
  }
  await expectStep(page, 3);
  await page.getByLabel("Recently graduated").check();
  await page.locator("#education").fill("BSc Data Science, University of Example, 2026. Expected 2:1.");
  if (opts.skills) await page.locator("#skills").fill(opts.skills);
  await page.getByRole("button", { name: /See my roadmap/ }).click();
}

/** Opens the Projects view, fills in the details gate and submits it. `beforeSubmit` runs on the filled-in gate, just before it's sent. */
export async function unlockProjects(page: Page, opts: { email: string; name?: string; linkedin?: string; optIn?: boolean; beforeSubmit?: () => Promise<void> }) {
  await page.goto(`${page.url().split("?")[0]}?view=projects`);
  await expect(page.getByRole("heading", { level: 1, name: "Your project ideas" })).toBeVisible();
  await page.getByLabel("Name").fill(opts.name ?? "Test Person");
  await page.getByLabel("Email", { exact: true }).fill(opts.email);
  if (opts.linkedin) await page.getByLabel(/LinkedIn/).fill(opts.linkedin);
  if (opts.optIn) await page.getByLabel("Email me about new features.").check();
  await opts.beforeSubmit?.();
  await page.getByRole("button", { name: "Show my ideas" }).click();
}

/** Waits for generation to finish and the overview to show. */
export async function waitForResult(page: Page) {
  await page.waitForURL(/\/roadmap\/[0-9a-f-]{36}/);
  await expect(page.getByRole("heading", { level: 1, name: /Your roadmap to/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /gaps? to close/ })).toBeVisible();
}

/**
 * Takes the satin finish's three gradients off the page before an axe scan (decision 0034). axe cannot measure text
 * over a background image, so on a finished card, a hero's ground or the mint button it marks the contrast
 * "incomplete" rather than passing or failing it, and a scan that reads only violations would miss a real failure
 * there. With the finish's images set to none, axe measures every text against its plain surface. A test-only change:
 * the check gets stronger, not weaker.
 */
export async function withoutFinish(page: Page) {
  await page.addStyleTag({
    content: "*, *::before, *::after { --exhbt-finish-surface: none !important; --exhbt-finish-ground: none !important; --exhbt-finish-light: none !important; }",
  });
  // All three really are off where they are declared, not only where they are inherited: on <html> (Astryx's root sync)
  // and on every element that carries the theme (data-astryx-theme, the Theme's wrapper among them).
  const left = await page.evaluate(() => {
    const names = ["--exhbt-finish-surface", "--exhbt-finish-ground", "--exhbt-finish-light"];
    const themed = Array.from(document.querySelectorAll("[data-astryx-theme]"));
    const where = [document.documentElement, ...themed.filter((el) => el !== document.documentElement)];
    const on = where.flatMap((el) => names.map((n) => ({ el: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}`, n, v: getComputedStyle(el).getPropertyValue(n).trim() })));
    return { themed: themed.length, notOff: on.filter((x) => x.v !== "none").map((x) => `${x.el} ${x.n}=${x.v}`) };
  });
  expect(left.themed, "an element that carries the theme").toBeGreaterThan(0);
  expect(left.notOff, "finish tokens still on").toEqual([]);
}

/**
 * Checks that a lifted copy casts Astryx's high shadow (--shadow-high) while it is carried (DESIGN.md, dragging).
 * The token is read on a probe put beside the copy, so both resolve in the same place, and it must be a real shadow
 * and not the pack shadow, or the check would pass with neither drawn. Tailwind puts its empty rings (transparent,
 * of no size) before a shadow it draws; they are left out of what the copy casts.
 */
export async function expectHighShadow(copy: Locator, pseudo?: "::before") {
  const { cast, high, pack } = await copy.evaluate((el, pseudo) => {
    const probe = document.createElement("div");
    el.after(probe);
    const read = (value: string) => {
      probe.style.boxShadow = value;
      return getComputedStyle(probe).boxShadow;
    };
    const tokens = { high: read("var(--shadow-high)"), pack: read("var(--shadow-pack)") };
    probe.remove();
    const layers = getComputedStyle(el, pseudo ?? null).boxShadow.split(/,(?![^(]*\))/).map((s) => s.trim());
    return { cast: layers.filter((s) => s !== "rgba(0, 0, 0, 0) 0px 0px 0px 0px").join(", "), ...tokens };
  }, pseudo);
  expect(high, "the high shadow, read beside the copy").not.toBe("none");
  expect(high, "the high shadow is not the pack shadow").not.toBe(pack);
  expect(cast, "the lifted copy's shadow").toBe(high);
}

/**
 * Asks for each page once, as the person signed in, so a development server has built it before a test needs it. A page
 * built in the middle of a test can make the server reload the one the browser has open, and what was typed or drafted
 * there goes with it. Any answer under 500 will do: "not found" and "wrong method" mean it is built too.
 */
export async function warm(by: Page | APIRequestContext, paths: string[]) {
  const request = "request" in by ? by.request : by;
  for (const p of paths) expect(await answer(request, p), `${p} is up`).toBeLessThan(500);
}

/** A page's status. A development server short of memory restarts itself, which cuts off what it was answering; it is back in seconds. */
async function answer(request: APIRequestContext, path: string) {
  for (let again = 3; ; again--) {
    try {
      return (await request.get(path, { timeout: 150_000 })).status();
    } catch (e) {
      if (!again || !/ECONNRESET|ECONNREFUSED|socket hang up/.test(String(e))) throw e;
      await new Promise((done) => setTimeout(done, 5_000));
    }
  }
}

/**
 * For `test.beforeAll`, whose time is its own: signs in someone new and has every page and route a spec goes to built
 * before the first test's clock starts. On a busy machine building them can take longer than the test itself, and the
 * server drops a page nobody has asked for in a minute when it builds another, so name them all.
 */
export async function buildAhead(request: APIRequestContext, paths: string[]) {
  await warm(request, [`/auth/dev?email=${encodeURIComponent(uniqueEmail("ahead"))}&next=%2Faccount`, ...paths]);
}

/**
 * Holds back the browser file whose name holds `name` (the code one of the editors loads on its own), as a slow connection does,
 * until the function it gives back is called. The files are named after what is in them on the development server and in the tests'
 * build (next.config.ts). Letting go waits for the file to have been asked for, and fails if it never is: a test that held nothing
 * back has seen nothing.
 */
export async function holdBack(page: Page, name: RegExp): Promise<() => Promise<void>> {
  let asked = 0;
  let release!: () => void;
  const held = new Promise<void>((done) => (release = done));
  await page.route(name, async (route) => {
    asked++;
    await held;
    await route.continue();
  });
  return async () => {
    await expect.poll(() => asked, `a file named ${name} is asked for`).toBeGreaterThan(0);
    release();
  };
}

/** An id nobody has, to ask for a page that takes one. */
export const NO_ONES_ID = "00000000-0000-4000-8000-000000000000";
