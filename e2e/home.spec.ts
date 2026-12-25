import AxeBuilder from "@axe-core/playwright";
import { devices, expect, test } from "@playwright/test";
import { JOB_LINKS_LIVE, PLAN_NAMES } from "../lib/entitlements";
import { demoExhbts } from "../lib/exhbt";
import { LIMITS, validateForPublish, wordCount } from "../lib/exhbt/blocks";
import { portfolioHost, portfolioUrl } from "../lib/hosts";
import { PORTFOLIO_KIND_COOKIE } from "../lib/portfolio-kind";
import { PORTFOLIO_THEMES } from "../lib/portfolio-themes";
import { AS_IT_WAS } from "./as-it-was";

// Home before the new one (decision 0051).
test.use({ storageState: AS_IT_WAS });

/**
 * The home page as decision 0033 tells it (job 6a, 28 Nov 2026): seven beats, the real portfolio in the
 * first screen with the looks to try on it, one action (which follows the portfolio switch), a CV line
 * beside an exhbt's graph, how one is made, the address, the roadmap beside the job field, and the
 * questions as disclosures. The demo portfolio behind it is in the new exhbt shape.
 */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const PIXEL_7 = (({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }) => ({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }))(devices["Pixel 7"]);

test.describe("Home: the demo data", () => {
  test("every demo exhbt keeps to the product's own limits, with the new fields", () => {
    expect(demoExhbts.map((e) => e.slug)).toEqual(["small-planets", "power-demand", "volunteer-rota", "galaxy-distances"]);
    for (const { slug, doc } of demoExhbts) {
      expect(validateForPublish(doc), slug).toEqual([]);
      expect(wordCount(doc), slug).toBeLessThanOrEqual(LIMITS.totalWords);
      // The page layout (decision 0022): the title is the question, a highlighted gap, where and when, a summary.
      expect(doc.title.trim().endsWith("?"), slug).toBe(true);
      expect(doc.gap.some((r) => r.b), slug).toBe(true);
      expect(doc.whereWhen?.trim(), slug).toBeTruthy();
      expect(doc.summary?.trim(), slug).toBeTruthy();
    }
  });
});

test.describe("Home: the first screen", () => {
  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    test(`the promise, one action and the real portfolio are in the first screen at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      const hero = page.locator("section[aria-labelledby=hero]");
      await expect(hero.getByRole("heading", { level: 1 })).toContainText("A website of your own");
      await expect(hero.getByRole("heading", { level: 1 })).toContainText("built from your projects.");
      // One action: one button in the hero, and it is whole in the first screen.
      const button = hero.getByRole("button");
      await expect(button).toHaveCount(1);
      await expect(button).toHaveText("Build your exhbt");
      const b = (await button.boundingBox())!;
      expect(b.y + b.height).toBeLessThanOrEqual(height);
      // The opening line takes the theme's hero size from 64rem (globals.css, .display-hero); below that, .display.
      // Picked by its name: the picture holds an h1 of its own (inert).
      const title = hero.getByRole("heading", { level: 1, name: /^A website of your own/ });
      await expect(title).toHaveCSS("font-size", width >= 1024 ? "96px" : "44px");
      if (width >= 1024) {
        // Two lines across the width, then the paragraph and the button side by side under them.
        expect((await title.boundingBox())!.height).toBeLessThan(2.2 * 96);
        const p = (await hero.getByText(/^For students and graduates/).boundingBox())!;
        expect(b.y + b.height / 2).toBeGreaterThan(p.y);
        expect(b.y + b.height / 2).toBeLessThan(p.y + p.height);
        expect(b.x).toBeGreaterThan(p.x + p.width);
      }
      // The product: the real portfolio home in its frame, its address bar and the top of the page above the fold.
      const figure = hero.getByRole("figure", { name: /Alex McNeil's home page/ });
      await expect(figure).toBeAttached();
      const frame = (await figure.boundingBox())!;
      expect(frame.y + 150, "at least the frame's bar and the start of the page show").toBeLessThanOrEqual(height);
      // The floor: mist from 96px below the frame's top (64px on a phone) to the hero's foot, edge to edge, hidden from
      // assistive technology, with the note under the picture on it.
      const floor = hero.locator("[data-hero-floor]");
      await expect(floor).toHaveAttribute("aria-hidden", "true");
      const f = (await floor.boundingBox())!;
      const foot = (await hero.boundingBox())!;
      expect(Math.round(f.y - frame.y)).toBe(width >= 1024 ? 96 : 64);
      expect([Math.round(f.x), Math.round(f.width)]).toEqual([0, await page.evaluate(() => document.documentElement.clientWidth)]);
      expect(Math.round(f.y + f.height)).toBe(Math.round(foot.y + foot.height));
      expect((await hero.getByText(/^Alex McNeil and the physics degree are real/).boundingBox())!.y).toBeGreaterThan(f.y);
      await expect(hero.getByText(portfolioHost("alex-mcneil"), { exact: true }).first()).toBeVisible();
      // One h1 on the page (the portfolio's own heading is inside the picture), and one portfolio.
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.locator("[data-portfolio-home]")).toHaveCount(1);
    });
  }

  for (const [width, height] of [[1440, 900], [1024, 768], [640, 900], [390, 844]] as const)
    test(`the looks float over the picture at ${width}px, and leave the person's name and headline to read`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      const dock = page.locator("section[aria-labelledby=hero] .glass-bar");
      await expect(dock).toHaveCount(1);
      const measure = () =>
        dock.evaluate((el) => {
          const d = el.getBoundingClientRect();
          const picture = document.querySelector("section[aria-labelledby=hero] [inert]")!.getBoundingClientRect();
          const lines = document.createTreeWalker(document.querySelector("[data-portfolio-home]")!, NodeFilter.SHOW_TEXT);
          let headline = 0;
          for (let t = lines.nextNode(); t && !headline; t = lines.nextNode())
            if (/^Physics graduate/.test(t.nodeValue ?? "")) {
              const r = document.createRange();
              r.selectNodeContents(t);
              headline = r.getBoundingClientRect().bottom;
            }
          return { top: d.top, bottom: d.bottom, headline, foot: picture.bottom, tall: innerHeight, side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
        });
      const rest = await measure();
      expect(rest.headline).toBeGreaterThan(0);
      expect(rest.top, "at rest").toBeGreaterThanOrEqual(rest.headline);
      expect(rest.side).toBe(0);
      // A little way down it is whole in the window, over the picture.
      await page.evaluate(() => window.scrollTo(0, 100));
      const floating = await measure();
      expect(floating.bottom).toBeLessThanOrEqual(floating.tall);
      expect(floating.bottom).toBeLessThan(floating.foot);
      expect(floating.top, "scrolled").toBeGreaterThanOrEqual(floating.headline);
      // At the picture's end it rests half over its bottom edge.
      await page.evaluate((by) => window.scrollBy(0, by), floating.foot - height + 160);
      const end = await measure();
      expect(Math.abs((end.top + end.bottom) / 2 - end.foot)).toBeLessThan(4);
      // Over a dark look the white glass is nearly solid, or it would come out grey.
      await expect(async () => {
        await page.locator("section[aria-labelledby=hero] label", { hasText: "Night" }).click();
        await expect.poll(() => dock.evaluate((el) => getComputedStyle(el, "::before").backgroundColor), { timeout: 2_000 }).toBe("rgba(255, 255, 255, 0.96)");
      }).toPass({ timeout: 60_000 });
      await page.emulateMedia({ media: "print" });
      await expect(dock).toBeHidden();
    });

  test("the closing band says what the hero's button says, and the header has no build button", async ({ page }) => {
    await page.goto("/");
    const header = page.getByRole("banner");
    await expect(header.getByRole("link", { name: "Build your exhbt" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "Build your roadmap" })).toHaveCount(0);
    const close = page.locator("section[aria-labelledby=close]");
    await expect(close.getByRole("link", { name: "Build your exhbt" })).toHaveAttribute("href", "/exhbts/new");
    await expect(page.locator("section[aria-labelledby=hero] form")).toHaveAttribute("action", "/exhbts/new");
    await expect(page.locator("section[aria-labelledby=one-exhbt]").getByRole("link", { name: "How a project is put together" })).toHaveAttribute("href", "/what-is-an-exhbt#layout");
  });

  test("at page, as on live since 15 Dec 2026, the action starts the portfolio", async ({ page, context, baseURL }) => {
    // Development only: this cookie stands in for EXHBT_PORTFOLIO, for one browser (lib/portfolio-kind.ts).
    await context.addCookies([{ name: PORTFOLIO_KIND_COOKIE, value: "page", url: baseURL! }]);
    await page.goto("/");
    const hero = page.locator("section[aria-labelledby=hero]");
    await expect(hero.getByRole("button")).toHaveText("Start your exhbt");
    await expect(hero.locator("form")).toHaveAttribute("action", "/portfolio");
    await expect(page.locator("section[aria-labelledby=close]").getByRole("link", { name: "Start your exhbt" })).toHaveAttribute("href", "/portfolio");
    await expect(page.getByRole("banner").getByRole("link", { name: "Start your exhbt" })).toHaveCount(0);
    await expect(page.getByRole("main").getByText("Build your exhbt")).toHaveCount(0);
  });
});

test.describe("Home: sections", () => {
  test("the seven beats, in order, and no What you get", async ({ page }) => {
    await page.goto("/");
    const headings = await page.locator("#main").getByRole("heading", { level: 2 }).allTextContents();
    expect(headings.map((h) => h.replace(/’/g, "'"))).toEqual([
      "One project, one page.",
      "A CV says it. An exhbt shows it.",
      "Start with the file you already have.",
      "An address that's yours.",
      "Build your roadmap if you're not sure what to make.",
      "Free to start. Pay to put it online.",
      "Questions",
      "A website of your own.",
    ]);
    await expect(page.getByText("What you get")).toHaveCount(0);
    // Job links are a line of the plan that has them, not a section.
    await expect(page.locator("section[aria-labelledby=job-links]")).toHaveCount(0);
    await expect(page.locator("section[aria-labelledby=pricing]").getByText(/A custom link for every job/)).toBeVisible();
  });

  test("the address band sells the address truthfully", async ({ page }) => {
    await page.goto("/");
    const section = page.locator("section[aria-labelledby=address]");
    await expect(section.getByRole("heading", { level: 2, name: "An address that’s yours." })).toBeVisible();
    await expect(section.getByText(portfolioHost("alex-mcneil"), { exact: true }).first()).toBeVisible();
    // The three places the one address goes.
    await expect(section.getByRole("listitem")).toContainText(["On your CV", "On LinkedIn, under Featured", "In your email signature"]);
    // Paid only, named from PLAN_NAMES; never "your own domain" or a .com.
    await expect(section).toContainText(`Your address comes with ${PLAN_NAMES.premium} and ${PLAN_NAMES.max}`);
    await expect(page.getByText(/your own domain|\.com\b/i)).toHaveCount(0);
    await expect(section.getByText(/is shown here as an example/)).toBeVisible();
  });

  test("a CV line sits beside the same project's graph", async ({ page }) => {
    await page.goto("/");
    const section = page.locator("section[aria-labelledby=cv]");
    await expect(section.getByText("Final-year project on finding small test planets in noisy starlight.")).toBeVisible();
    // The graph is the exhbt's own, in a frame at its address, with its hidden table of every value.
    await expect(section.getByText(portfolioUrl("alex-mcneil", "small-planets"))).toBeVisible();
    await expect(section.locator("[data-part=graph]")).toHaveCount(1);
    await expect(section.getByText(/the project, skills and numbers are made up/)).toBeVisible();
  });

  test("trying a look restyles the portfolio picture", async ({ page }) => {
    await page.goto("/");
    const section = page.locator("section[aria-labelledby=hero]");
    const looks = section.getByRole("group", { name: "Try a look" }).getByRole("radio");
    await expect(looks.first()).toBeChecked();
    expect(await looks.count()).toBeGreaterThan(1);
    // Click a look's label (the radio itself is visually hidden inside it).
    const other = PORTFOLIO_THEMES[1]!;
    const radio = section.getByRole("radio", { name: other.name, exact: true });
    await radio.locator("xpath=ancestor::label").click();
    await expect(radio).toBeChecked();
    await expect(section.locator("[data-portfolio-home]")).toHaveAttribute("data-theme", other.id);
    // The arrow keys move along the group, like any radio group.
    await radio.focus();
    await page.keyboard.press("ArrowRight");
    await expect(section.locator("[data-portfolio-home]")).toHaveAttribute("data-theme", PORTFOLIO_THEMES[2]!.id);
  });

  test("how it works is a flow of four steps, ending on the person's own site", async ({ page }) => {
    await page.goto("/");
    const steps = page.getByRole("list", { name: "How a project gets onto your exhbt" }).getByRole("listitem");
    await expect(steps).toHaveCount(4);
    await expect(steps.last()).toContainText("Your exhbt goes live");
    await expect(steps.last()).toContainText(`on ${PLAN_NAMES.premium} and ${PLAN_NAMES.max}`);
    // The old editor excerpt is gone.
    await expect(page.getByText("This is accurate and it is my own work.")).toHaveCount(0);
  });

  test("questions are disclosures: closed at first, opened with the keyboard, and they pass axe", async ({ page }) => {
    await page.goto("/");
    const faq = page.locator("section[aria-labelledby=faq]");
    const first = faq.locator("details").first();
    await expect(faq.locator("details[open]")).toHaveCount(0);
    await expect(first.getByText(/Not to start/)).toBeHidden();

    // A summary is focusable and toggles with Enter, then Space.
    const summary = first.locator("summary");
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(first).toHaveAttribute("open", "");
    await expect(first.getByText(/Not to start/)).toBeVisible();
    await page.keyboard.press("Space");
    await expect(first).not.toHaveAttribute("open", "");

    // Open them all (more than one may be open) and scan the section.
    for (const s of await faq.locator("summary").all()) await s.click();
    await expect(faq.locator("details[open]")).toHaveCount(await faq.locator("details").count());
    const { violations } = await new AxeBuilder({ page }).include("section[aria-labelledby=faq]").withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });

  test("what if I stop paying says the address, and job links, stop opening (audit H14, Y4)", async ({ page }) => {
    await page.goto("/");
    const answer = page.locator("section[aria-labelledby=faq] details").filter({ has: page.locator("summary", { hasText: "What if I stop paying?" }) });
    await answer.locator("summary").click();
    await expect(answer).toContainText("Nothing is deleted.");
    await expect(answer).toContainText(`On ${PLAN_NAMES.free} it isn't public, so your address stops opening until you're back on ${PLAN_NAMES.premium} or ${PLAN_NAMES.max}.`);
    if (JOB_LINKS_LIVE) await expect(answer).toContainText(`Job links stop opening when you leave ${PLAN_NAMES.max}, and open again if you come back.`);
  });
});

test.describe("Home: the start form", () => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    test(`the button is centred in the field and never clipped at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      for (const id of ["#start-roadmap"]) {
        const pill = (await page.locator(`form:has(${id}) > div`).boundingBox())!;
        const button = page.locator(`form:has(${id}) button[type=submit]`);
        const b = (await button.boundingBox())!;
        // The field is as tall as the button, stacked or in a row (a flex-basis of 0 once collapsed it on phones).
        const field = (await page.locator(id).boundingBox())!;
        expect(field.height, `${id} field height`).toBeGreaterThanOrEqual(b.height - 1);
        expect(pill.x + pill.width, `${id} stays on screen`).toBeLessThanOrEqual(width);
        // Equal gaps above and below the button (1px for rounding), and on the right once it sits in a row.
        const top = b.y - pill.y;
        const bottom = pill.y + pill.height - (b.y + b.height);
        const right = pill.x + pill.width - (b.x + b.width);
        if (width >= 640) {
          expect(Math.abs(top - bottom), `${id} vertically centred`).toBeLessThanOrEqual(1);
          expect(Math.abs(right - top), `${id} same gap on the right`).toBeLessThanOrEqual(1);
        }
        // The label fits: its text isn't wider than the button.
        const fits = await button.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
        expect(fits, `${id} label fits`).toBe(true);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  }
});

test.describe("Home: phone", () => {
  test.use(PIXEL_7);

  test("the new sections fit a Pixel 7 without sideways scroll", async ({ page }) => {
    await page.goto("/");
    for (const id of ["hero", "one-exhbt", "cv", "how", "address", "gaps-example", "pricing", "faq", "close"]) {
      await expect(page.locator(`section[aria-labelledby=${id}]`)).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
