import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "@playwright/test";
import { demoExhbts } from "../lib/exhbt";
import { EXAMPLES, foundTitle } from "../lib/front/example-graphs";
import { dimWords } from "./contrast";
import { expect, test } from "./editor-test";
import { buildAhead, warm } from "./helpers";

/*
 * The example's forecasting project told as its story (decisions 0051 and 0053), on the three new pages that show one: Home,
 * What is an exhbt? and How to read an exhbt. It goes by the server's own two switches, so it is looked at on /dev/front/home,
 * /what and /how, which have them on. What a story does by itself is e2e/story-page.spec.ts's. Here it is what these pages
 * add: the line that comes in from the CV or the file, the winter it runs into, a day under a hand, and the notes.
 */

const HOME = "/dev/front/home", WHAT = "/dev/front/what", HOW = "/dev/front/how";
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const WIDTHS = [[1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 640]] as const;
const PHONE = { width: 390, height: 844 };
/** What the note beside the graph says, and what it adds once a script can answer. */
const MARKS = "The main result. Each day has two marks, one for each forecast.", TOUCH = " Touch a day to read them.";

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const settled = (page: Page) => page.evaluate(() => document.fonts.ready.then(() => undefined));
const openAll = (page: Page) => page.locator(".front-story details").evaluateAll((all) => all.forEach((d) => ((d as HTMLDetailsElement).open = true)));
const plot = (page: Page) => page.locator(".front-winter-plot");
const slider = (page: Page) => page.getByRole("slider", { name: "Day of the winter" });
const said = (page: Page) => page.locator(".front-winter-said");
/** The words down the page, without the pictures' own, and without what a press opens. */
const words = (page: Page, shut = false) =>
  page.locator("main").evaluate((m, shut) => {
    const copy = m.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(`[aria-hidden], svg, style, script${shut ? ", details > :not(summary)" : ""}`).forEach((e) => e.remove());
    return copy.textContent!.replace(/([a-z.])([A-Z])/g, "$1 $2").split(/\s+/).filter((w) => /\w/.test(w)).length;
  }, shut);
/** Each of these days under a mouse, and whatever is wrong with where the words about it stand. Runs in the browser. */
async function walk(days: number[]) {
  const plot = document.querySelector(".front-winter-plot")!, land = plot.closest(".st-land")!, wrong: string[] = [];
  const hit = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  plot.scrollIntoView({ block: "center" });
  for (const n of days) {
    const b = plot.getBoundingClientRect(), x = b.left + ((n - 0.5) / 182) * b.width;
    plot.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse", clientX: x, clientY: b.top + b.height / 2 }));
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const s = document.querySelector(".front-winter-said")?.getBoundingClientRect(), say = (what: string) => wrong.push(`day ${n} ${what}`);
    if (!s) {
      say("says nothing");
      continue;
    }
    if (s.left < 0 || s.right > innerWidth || document.documentElement.scrollWidth > innerWidth) say("is off the screen");
    // A story is cut off at the top of its last part, where its line stops, and takes with it whatever stands higher.
    if (s.top < land.getBoundingClientRect().top - 0.5) say("is cut off at the top");
    if ([...document.querySelectorAll('.front-winter-day [data-mark="high"], .front-winter-day [data-mark="low"]')].some((e) => hit(e.getBoundingClientRect(), s))) say("is over its own marks");
    if (s.bottom <= b.top && (x < s.left - 1 || x > s.right + 1)) say("is not over its day");
  }
  return wrong;
}
/** With no script, which is how each page arrives. */
async function still(browser: Browser, baseURL: string | undefined, viewport: { width: number; height: number }) {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport });
  return context.newPage();
}

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, [HOME, WHAT, HOW]);
  await warm(request, [HOME, WHAT, HOW]);
});

for (const [width, height] of [[1440, 900], [1024, 768], [390, 844], [320, 640]] as const) {
  test(`at ${width}, the CV's line becomes the project's own, as thick and as green, on a screen and on paper`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(HOME);
    await settled(page);
    const at = () =>
      page.evaluate(() => {
        const one = (s: string) => document.querySelector(s)!, box = (s: string) => one(s).getBoundingClientRect();
        const line = one(".front-cv-line i"), l = line.getBoundingClientRect(), css = getComputedStyle(line), bead = box(".st-bead"), part = getComputedStyle(one(".st-part"), "::before");
        const head = one(".front-cv + .front-h2"), on = getComputedStyle(head, "::before");
        return {
          beside: getComputedStyle(line).position === "static",
          line: { mid: l.top + parseFloat(css.borderTopWidth) / 2, right: l.right, left: l.left + parseFloat(css.borderLeftWidth) / 2, bottom: l.bottom, thick: css.borderTopWidth, colour: css.borderTopColor },
          bead: { x: bead.left + bead.width / 2, y: bead.top + bead.height / 2 },
          own: { thick: part.width, colour: part.backgroundColor },
          past: { drawn: on.display !== "none", top: head.getBoundingClientRect().top, end: head.getBoundingClientRect().bottom - parseFloat(on.bottom), x: head.getBoundingClientRect().left + parseFloat(on.left) + parseFloat(on.borderLeftWidth) / 2, thick: on.borderLeftWidth },
        };
      });
    const screen = await at();
    expect([screen.line.thick, screen.line.colour]).toEqual([screen.own.thick, screen.own.colour]);
    expect(screen.beside).toBe(width >= 1024);
    if (screen.beside) {
      // Straight across, into the middle of the first bead.
      expect(Math.abs(screen.line.mid - screen.bead.y), JSON.stringify(screen)).toBeLessThan(1);
      expect(Math.abs(screen.line.right - screen.bead.x), JSON.stringify(screen)).toBeLessThan(1.5);
    } else {
      // Out of the CV, down past the heading, and on to the middle of the first bead.
      expect(screen.past).toMatchObject({ drawn: true, thick: screen.own.thick });
      for (const x of [screen.line.left, screen.past.x]) expect(Math.abs(x - screen.bead.x), JSON.stringify(screen)).toBeLessThan(1);
      expect(screen.line.bottom).toBeGreaterThanOrEqual(screen.past.top - 1);
      expect(Math.abs(screen.past.end - screen.bead.y), JSON.stringify(screen)).toBeLessThan(1.5);
    }
    if (width !== 1024) return;
    // An A4 sheet is as narrow as a large phone.
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.emulateMedia({ media: "print" });
    const paper = await at();
    expect([paper.line.thick, paper.line.colour, paper.past.thick]).toEqual([paper.own.thick, paper.own.colour, paper.own.thick]);
    expect(Math.abs(paper.past.x - paper.bead.x), JSON.stringify(paper)).toBeLessThan(1);
    expect(Math.abs(paper.past.end - paper.bead.y), JSON.stringify(paper)).toBeLessThan(1.5);
  });

  test(`at ${width}, the line runs into the average it ended on, and on past it only where something follows`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const path of [HOME, WHAT, HOW]) {
      await page.goto(path);
      await settled(page);
      const at = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const come = box(".st-come > b:nth-child(2)"), p = box(".front-winter-plot"), now = Number(getComputedStyle(document.querySelector(".front-winter")!).getPropertyValue("--now"));
        const dots = document.querySelector(".st-come > b:nth-child(3)")!, thick = document.querySelector(".st-come > b:first-child")!.getBoundingClientRect(), bead = box(".st-bead");
        return { over: come.top + come.height / 2 - (p.top + (p.height - 1) * (1 - now)), into: come.right - p.left, dots: getComputedStyle(dots).display !== "none", under: thick.left - bead.left, inside: come.left < p.left, months: box(".front-winter-days").bottom, last: dots.getBoundingClientRect().bottom };
      });
      expect(Math.abs(at.over), `${path} ${JSON.stringify(at)}`).toBeLessThan(1);
      expect(Math.abs(at.into - 24), path).toBeLessThan(1);
      expect(at.inside, path).toBe(true);
      expect(at.dots, path).toBe(path !== HOME);
      // The dots go on past the months, to where the next part draws its own.
      if (at.dots) expect(Math.abs(at.last - at.months), `${path} ${JSON.stringify(at)}`).toBeLessThan(1.5);
    }
  });
}

for (const [width, height] of [[1440, 900], [1024, 768]] as const) {
  test(`at ${width}, the sentence in the file leads to the bead of the step it became`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(WHAT);
    await settled(page);
    const at = () =>
      page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect().toJSON() as DOMRect;
        return { said: box(".front-report-page .front-report-said"), bead: box(".front-pair [data-answers] .st-bead"), low: box(".front-thread i:first-child"), high: box(".front-thread i:last-child"), file: box(".front-report-page") };
      });
    const lands = async () => {
      const a = await at();
      expect(Math.abs(a.low.bottom - 1.5 - (a.said.top + a.said.height / 2)), JSON.stringify(a)).toBeLessThan(2);
      expect(Math.abs(a.high.top + 1.5 - (a.bead.top + a.bead.height / 2)), JSON.stringify(a)).toBeLessThan(1.5);
      expect(Math.abs(a.high.right - a.bead.left), JSON.stringify(a)).toBeLessThan(6);
      expect(Math.abs(a.low.right - a.high.left - 3)).toBeLessThan(1);
      expect(a.high.left).toBeGreaterThan(a.file.right);
    };
    await lands();
    // The question opened above it moves the bead, and the line with it.
    await page.locator(".front-story summary", { hasText: "Cold snaps push electricity demand up" }).click();
    await expect(page.getByText("Could modelling that delay beat a calendar-only forecast?")).toBeVisible();
    await expect(lands).toPass({ timeout: 5_000 });
    await expect(page.locator(".front-story .st-hl")).toHaveText("34-hour thermal lag");
  });
}

test("the three pages tell it in the same few words, and each arrow opens a little more", async ({ page }) => {
  const { doc } = demoExhbts.find((e) => e.slug === "power-demand")!;
  const steps = ["Matched demand to weather records 5 winters, half-hourly", "Built calendar-only baselines holiday flags", "Fitted a heat-loss term 34-hour thermal lag", "Back-tested on a held-out winter"];
  for (const path of [HOME, WHAT, HOW]) {
    await page.goto(path);
    const story = page.locator(".front-story");
    await expect(story.getByRole("list", { name: "How it was done" }).locator(".st-s")).toHaveText(steps);
    await expect(story.locator(".st-t")).toHaveText("Where it turned: A clock-change bug");
    await expect(story.locator(".st-f")).toHaveText(foundTitle("power-demand"));
    const opens = [["A clock-change bug", "Most early error was a clock-change bug: two days a year have 46 or 50 half-hours."]] as const;
    for (const [press, more] of [...opens, ...(path === HOME ? [] : ([["Cold snaps push electricity demand up", "Could modelling that delay beat a calendar-only forecast?"], ["3 more findings", "The Christmas fortnight was hardest"]] as const))]) {
      const words = story.getByText(more).first();
      await expect(words, `${path}: ${more}`).toBeHidden();
      await story.locator("summary", { hasText: press }).click();
      await expect(words, `${path}: ${more}`).toBeVisible();
    }
    // Home shows the steps and the graph alone.
    await expect(story.getByText("Test the dates before the physics.", { exact: true })).toHaveCount(path === HOME ? 0 : 1);
    await expect(story.locator(".st-skills li")).toHaveText(path === HOME ? [] : doc.skills);
  }
  await page.goto(WHAT);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([...EXAMPLES.map(foundTitle), "Drafted from your own file."]);
  await expect(page.locator(".front-pair").getByRole("heading", { level: 3 })).toHaveText([doc.title, foundTitle("power-demand")]);
  // With today's steps and bars in it the page has 287, 224 of them before a press.
  expect(await words(page)).toBeLessThanOrEqual(400);
  expect(await words(page, true)).toBeLessThanOrEqual(270);
  await page.goto(HOW);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([doc.title, foundTitle("power-demand"), "What the ticks mean", "What we don’t check"]);
  await expect(page.locator(".front-note")).toHaveText([
    "The question it set out to answer.",
    "What they did, in order. An arrow opens a little more.",
    `${MARKS}${TOUCH}`,
    "What they’d do next, and the skills they used.",
  ]);
  // Today's page has 850 or so.
  expect(await words(page)).toBeLessThanOrEqual(360);
  expect(await words(page, true)).toBeLessThanOrEqual(292);
});

test("a note stands beside its part on a laptop, shut or open, and after it on a phone", async ({ page }) => {
  await page.goto(HOW);
  const boxes = () =>
    page.evaluate(() => {
      const box = (e: Element) => e.getBoundingClientRect().toJSON() as DOMRect, all = [...document.querySelectorAll(".front-note")].map(box);
      return { notes: all, parts: [".front-story-question", ".st-steps", ".front-winter", ".st-skills"].map((s) => box(document.querySelector(s)!)), story: box(document.querySelector(".front-story")!), sheet: box(document.querySelector(".front-read")!) };
    });
  for (const open of [false, true]) {
    if (open) await openAll(page);
    for (const width of [1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await settled(page);
      const a = await boxes();
      a.notes.forEach((n, i) => {
        const at = `note ${i + 1} at ${width}${open ? ", open" : ""}`;
        expect(n.left, at).toBeGreaterThan(a.story.right);
        expect(n.right, at).toBeLessThan(a.sheet.right);
        // Its foot is level with its part's.
        expect(Math.abs(n.bottom - a.parts[i]!.bottom), at).toBeLessThan(8);
        if (i) expect(n.top, at).toBeGreaterThan(a.notes[i - 1]!.bottom);
      });
    }
    await page.setViewportSize(PHONE);
    const a = await boxes();
    a.notes.slice(0, 3).forEach((n, i) => {
      expect(n.top, `note ${i + 1} on a phone${open ? ", open" : ""}`).toBeGreaterThanOrEqual(a.parts[i]!.bottom - 1);
      expect(n.right).toBeLessThanOrEqual(a.story.right + 1);
    });
  }
});

test.describe("a day of the winter", () => {
  const day = (n: number, box: { x: number; width: number }) => box.x + ((n - 0.5) / 182) * box.width;

  test("a mouse reads it in passing, and a press holds it until a press elsewhere or Escape", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const path of [HOW, WHAT]) {
      await page.goto(path);
      await expect(slider(page)).toBeVisible();
      await plot(page).evaluate((e) => e.scrollIntoView({ block: "center" }));
      const box = (await plot(page).boundingBox())!, y = box.y + box.height / 2;
      await page.mouse.move(day(110, box), y);
      await expect(said(page)).toHaveText(/^18 January\s*Calendar only\s*5\.2%\s*With heat loss\s*2\.0%$/);
      // Beside the day, not over it.
      const [words, pole] = [(await said(page).boundingBox())!, (await page.locator('.front-winter-day [data-mark="pole"]').boundingBox())!];
      expect(words.x + words.width < pole.x || words.x > pole.x + pole.width, JSON.stringify([words, pole])).toBe(true);
      await page.mouse.move(day(37, box), y);
      await expect(said(page)).toContainText("6 November");
      // Escape puts it away with only the mouse there, and the next day under the mouse brings it back.
      await page.keyboard.press("Escape");
      await expect(said(page)).toHaveCount(0);
      await page.mouse.move(day(38, box), y);
      await expect(said(page)).toContainText("7 November");
      await page.mouse.move(box.x + 30, box.y - 160);
      await expect(said(page)).toHaveCount(0);
      await page.mouse.click(day(182, box), y);
      await expect(said(page)).toContainText("31 March");
      await page.mouse.move(day(60, box), y);
      await expect(said(page), "held").toContainText("31 March");
      await page.mouse.move(box.x + 30, box.y - 160);
      await expect(said(page), "held").toContainText("31 March");
      await page.keyboard.press("Escape");
      await expect(said(page)).toHaveCount(0);
      await page.mouse.click(day(1, box), y);
      await expect(said(page)).toContainText("1 October");
      await page.mouse.click(box.x + 30, box.y - 160);
      await expect(said(page)).toHaveCount(0);
    }
  });

  test("its words are whole, on the screen and clear of its marks, whatever the day, the width and the size of type", async ({ page }) => {
    test.setTimeout(240_000);
    for (const path of [HOW, WHAT]) {
      await page.goto(path);
      await settled(page);
      await expect(slider(page)).toBeVisible();
      for (const size of ["", "150%", "200%"]) {
        await page.evaluate((s) => document.documentElement.style.setProperty("font-size", s), size);
        for (const [width, height] of WIDTHS) {
          await page.setViewportSize({ width, height });
          // Both ends, the two days the words change sides between, and some of the tallest.
          expect(await page.evaluate(walk, [1, 2, 23, 60, 75, 76, 91, 110, 137, 170, 182]), `${path} at ${width} ${size}`).toEqual([]);
        }
      }
    }
  });

  test("turning the phone keeps the day, and its words beside it and on the screen", async ({ page }) => {
    for (const path of [HOW, WHAT])
      for (const [n, date] of [[91, "30 December"], [150, "27 February"]] as const) {
        // Held on its side, where there is room beside the day, then turned upright, where there is none, and back.
        await page.setViewportSize({ width: 844, height: 390 });
        await page.goto(path);
        await expect(slider(page)).toBeVisible();
        await plot(page).evaluate((e) => e.scrollIntoView({ block: "center" }));
        const box = (await plot(page).boundingBox())!;
        await page.mouse.click(day(n, box), box.y + box.height / 2);
        for (const [width, height] of [[844, 390], [390, 844], [844, 390]] as const) {
          await page.setViewportSize({ width, height });
          await expect(said(page)).toContainText(date);
          await expect(async () => {
            const [s, pole] = [(await said(page).boundingBox())!, (await page.locator('.front-winter-day [data-mark="pole"]').boundingBox())!];
            const at = pole.x + pole.width / 2, away = Math.max(s.x - at, at - s.x - s.width, 0);
            const wide = await page.evaluate(() => document.documentElement.scrollWidth);
            expect([s.x >= 0, s.x + s.width <= width, away <= 24, wide], `${path}, ${date} at ${width}: ${JSON.stringify(s)}, ${away} px from its day`).toEqual([true, true, true, width]);
          }).toPass({ timeout: 5_000 });
        }
      }
  });

  test("the keys move it a day or a week, and it stops at both ends", async ({ page }) => {
    await page.goto(HOW);
    const s = slider(page);
    await expect(s).toHaveAttribute("aria-valuetext", "1 October: Calendar only 5.4%, With heat loss 1.3%");
    await expect(s).toHaveAttribute("aria-valuemax", "182");
    // Tabbed to, it shows the day it is on.
    await page.locator(".front-story summary", { hasText: "A clock-change bug" }).focus();
    await page.keyboard.press("Tab");
    await expect(s).toBeFocused();
    await expect(said(page)).toContainText("1 October");
    for (const [key, at] of [["ArrowRight", 2], ["ArrowUp", 3], ["ArrowLeft", 2], ["ArrowDown", 1], ["ArrowLeft", 1], ["PageUp", 8], ["PageDown", 1], ["End", 182], ["ArrowRight", 182], ["Home", 1]] as const) {
      await page.keyboard.press(key);
      await expect(s, key).toHaveAttribute("aria-valuenow", String(at));
    }
    await page.keyboard.press("Tab");
    await expect(said(page)).toHaveCount(0);
  });

  test("a finger across reads it, and a finger down the page only scrolls", async ({ browser, baseURL, browserName }) => {
    test.skip(browserName !== "chromium", "the touches are sent through Chromium's own protocol");
    const c = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true, baseURL });
    const page = await c.newPage();
    await page.goto(HOW);
    await expect(slider(page)).toBeVisible();
    await plot(page).evaluate((e) => e.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
    const cdp = await c.newCDPSession(page), box = (await plot(page).boundingBox())!, y = box.y + box.height / 2;
    const swipe = async (from: [number, number], to: [number, number], steps = 10) => {
      const at = (i: number) => [{ x: from[0] + ((to[0] - from[0]) * i) / steps, y: from[1] + ((to[1] - from[1]) * i) / steps }];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
      for (let i = 1; i <= steps; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i) });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    // A tap holds the day it is on, and what it says is all on the screen.
    await page.touchscreen.tap(day(96, box), y);
    await expect(said(page)).toContainText("4 January");
    const words = (await said(page).boundingBox())!;
    expect([words.x >= 0, words.x + words.width <= PHONE.width]).toEqual([true, true]);
    await swipe([day(20, box), y], [day(150, box), y + 3]);
    await expect(said(page)).toContainText("27 February");
    await page.touchscreen.tap(PHONE.width - 12, box.y - 60);
    await expect(said(page)).toHaveCount(0);
    const top = await page.evaluate(() => scrollY);
    await swipe([day(60, box), y], [day(61, box), y - 200]);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(top);
    await expect(said(page)).toHaveCount(0);
    // Nor does scrolling change a day that is held.
    await plot(page).evaluate((e) => e.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
    const now = (await plot(page).boundingBox())!, middle = now.y + now.height / 2;
    await page.touchscreen.tap(day(96, now), middle);
    await expect(said(page)).toContainText("4 January");
    const from = await page.evaluate(() => scrollY);
    await swipe([day(60, now), middle], [day(61, now), middle - 200]);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(from);
    await expect(said(page)).toContainText("4 January");
    await c.close();
  });
});

test("nothing goes sideways at five widths, shut or open, nor with a reader's own text twice the size", async ({ page }) => {
  test.setTimeout(240_000);
  for (const path of [HOME, WHAT, HOW]) {
    await page.goto(path);
    await settled(page);
    for (const open of [false, true]) {
      if (open) await openAll(page);
      for (const size of ["", "200%"]) {
        await page.evaluate((s) => document.documentElement.style.setProperty("font-size", s), size);
        for (const [width, height] of WIDTHS) {
          await page.setViewportSize({ width, height });
          expect(await sideways(page), `${path} at ${width}${open ? ", open" : ""} ${size}`).toBeLessThanOrEqual(0);
        }
      }
      await page.evaluate(() => document.documentElement.style.removeProperty("font-size"));
    }
  }
});

test("every step is one size, and what opens under one is the size and the colour of the words round it", async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 900 }, PHONE]) {
    await page.setViewportSize(viewport);
    for (const path of [HOME, WHAT, HOW]) {
      await page.goto(path);
      await openAll(page);
      const type = await page.locator(".front-story .st-in").evaluate((r) => {
        const css = (e: Element) => getComputedStyle(e), all = (s: string) => [...r.querySelectorAll(s)];
        return { own: css(r).fontSize, steps: [...new Set(all(".st-s").map((e) => css(e).fontSize))], odd: all(".st-d > p, .st-next").filter((e) => css(e).fontSize !== css(e.parentElement!).fontSize || css(e).color !== css(e.parentElement!).color).map((e) => e.textContent) };
      });
      expect(type.steps, `${path} at ${viewport.width}`).toHaveLength(1);
      expect({ odd: type.odd, own: ["17px", "18px"].includes(type.own) }, `${path} at ${viewport.width}: ${type.own}`).toEqual({ odd: [], own: true });
    }
  }
});

for (const [on, viewport] of [["a laptop", { width: 1440, height: 900 }], ["a phone", PHONE]] as const) {
  test(`in a dark contrast theme every word reads on ${on}, and the line is straight past each note`, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "only Chromium draws a page in a reader's own colours");
    test.setTimeout(120_000);
    await page.setViewportSize(viewport);
    await page.emulateMedia({ forcedColors: "active", colorScheme: "dark", reducedMotion: "reduce" });
    for (const path of [HOME, WHAT, HOW]) {
      await page.goto(path);
      await openAll(page);
      if (path !== HOME) {
        await slider(page).focus();
        await page.keyboard.press("End");
        await expect(said(page)).toBeVisible();
      }
      const { seen, dim } = await page.evaluate(dimWords, { at: "main", ground: "#000" });
      expect(seen, path).toBeGreaterThan(40);
      expect(dim, path).toEqual([]);
      // A note in the story's own column draws the line past itself.
      const off = await page.evaluate(() => {
        const bead = document.querySelector(".st-bead")!.getBoundingClientRect();
        return [...document.querySelectorAll<HTMLElement>(".st-words > .front-note")].filter((n) => getComputedStyle(n, "::before").display !== "none" && getComputedStyle(n).position !== "absolute").map((n) => {
          const line = getComputedStyle(n, "::before");
          return n.getBoundingClientRect().left + n.clientLeft + parseFloat(line.left) + parseFloat(line.width) / 2 - (bead.left + bead.width / 2);
        });
      });
      expect(off.length, path).toBe(path === HOW && viewport === PHONE ? 1 : 0);
      for (const by of off) expect(Math.abs(by), path).toBeLessThan(0.1);
    }
  });

  test(`axe finds nothing on ${on}, with everything open and a day on show`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const path of [HOME, WHAT, HOW]) {
      await page.goto(path);
      await expect(page, path).toHaveTitle(/./);
      await openAll(page);
      if (path !== HOME) {
        await slider(page).focus();
        await page.keyboard.press("End");
        await expect(said(page)).toBeVisible();
      }
      const found = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`), path).toEqual([]);
    }
  });
}

test("with no script it is all there, the arrows open, and nobody is told to touch the graph", async ({ browser, baseURL }) => {
  const page = await still(browser, baseURL, PHONE);
  try {
    await page.goto(HOW);
    await expect(page.getByRole("slider")).toHaveCount(0);
    await expect(page.locator(".front-winter-plot svg path")).toHaveCount(4);
    await expect(page.locator(".front-winter figcaption")).toHaveText(/^Forecast error on each of 182 days, October to March\..*4\.1%.*2\.6%/);
    expect(await page.locator(".front-note").nth(2).innerText()).toBe(MARKS);
    const more = page.getByText("Most early error was a clock-change bug");
    await expect(more).toBeHidden();
    await page.locator(".front-story summary", { hasText: "A clock-change bug" }).click();
    await expect(more).toBeVisible();
  } finally {
    await page.context().close();
  }
});

test("on paper everything is open, and no note speaks of an arrow or a touch", async ({ page }) => {
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.goto(HOW);
  await slider(page).focus();
  await page.keyboard.press("End");
  await expect(said(page)).toBeVisible();
  // A shut fold is measured, because in Safari's engine Playwright calls all that is in one hidden, whatever the stylesheet says.
  const tall = () => page.locator(".front-story").evaluate((e) => Math.round(e.getBoundingClientRect().height));
  const fold = (open: boolean) => page.locator(".front-story details").evaluateAll((all, open) => all.forEach((d) => ((d as HTMLDetailsElement).open = open)), open);
  const heights: Record<string, number[]> = {};
  for (const media of ["screen", "print"] as const) {
    await page.emulateMedia({ media, reducedMotion: "reduce" });
    heights[media] = [];
    for (const open of [true, false]) {
      await fold(open);
      heights[media].push(await tall());
    }
  }
  expect(heights.screen![1]!, JSON.stringify(heights)).toBeLessThan(heights.screen![0]! - 60);
  expect(heights.print![1]!, JSON.stringify(heights)).toBe(heights.print![0]!);
  for (const words of ["Matched demand to weather records", "Fitted a heat-loss term", "The Christmas fortnight was hardest: the calendar mattered more than the weather.", "Could modelling that delay beat a calendar-only forecast?"]) expect(await page.locator(".front-story").getByText(words, { exact: true }).evaluate((e) => e.getBoundingClientRect().height), words).toBeGreaterThan(8);
  await expect(said(page)).toBeHidden();
  expect((await page.locator(".front-note").allInnerTexts()).map((t) => t.trim())).toEqual(["The question it set out to answer.", "What they did, in order.", MARKS, "What they’d do next, and the skills they used."]);
});
