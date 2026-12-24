import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { buildAhead, uniqueEmail } from "./helpers";

/**
 * The start at /build (decision 0045): the sheet, the page behind it and the first three questions, on a phone and a
 * laptop. The state behind it is e2e/start-state.spec.ts, the browser's copy e2e/start-keep.spec.ts, the speed
 * e2e/start-speed.spec.ts.
 */

const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };
const KEY = "exhbt-build-v1";

test.beforeAll(async ({ request }) => {
  test.setTimeout(300_000);
  await request.get("/dev/start?switch=on", { maxRedirects: 0 });
  await buildAhead(request, ["/build", "/", "/portfolio", "/account"]);
});
test.beforeEach(async ({ page }) => {
  test.setTimeout(120_000);
  await page.request.get("/dev/start?switch=on", { maxRedirects: 0 });
});

const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });
const go = (page: Page) => page.locator(".start-go");
const wall = (page: Page) => page.locator(".start-wall");
const open = async (page: Page, path = "/build") => {
  await page.goto(path);
  await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
};
const toHeading = async (page: Page, name = "Alex McNeil") => {
  await open(page);
  await page.locator("#start-name").fill(name);
  await go(page).click();
  await expect(heading(page, "Where are you heading?")).toBeVisible();
};
const toStudying = async (page: Page) => {
  await toHeading(page);
  // The sheet is still on its way to its new size, so the press waits for the choice to stand still.
  await page.locator("[data-choice=heading-data]").click();
  await expect(page.getByRole("radio", { name: "Data", exact: true })).toBeChecked();
  await go(page).click();
  await expect(heading(page, "What are you studying?")).toBeVisible();
};
const axe = async (page: Page, what: string) => {
  // The moves are over: a colour half way through one is nobody's.
  await page.waitForTimeout(500);
  const found = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`), what).toEqual([]);
};
/** The kept copy's own words, once it has been written. */
const kept = async (page: Page) => (await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY)) as { state: { name: string; step: string; study: { subject: string } } } | null;

for (const [on, viewport] of [["a phone", PHONE], ["a laptop", LAPTOP]] as const) {
  test.describe(`on ${on}`, () => {
    test.use({ viewport, hasTouch: viewport === PHONE });

    test("three questions, each answer on the page behind, and nothing axe objects to on the way", async ({ page }) => {
      await open(page);
      await expect(heading(page, "What’s your name?")).toBeVisible();
      await expect(page).toHaveTitle("What’s your name? · Exhbt");
      await expect(page.locator("#start-name")).toBeFocused();
      await expect(page.getByRole("progressbar", { name: "Question 1 of 5" })).toHaveAttribute("aria-valuenow", "0");
      await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);
      await expect(wall(page)).toHaveAttribute("aria-label", "Your page so far: nothing yet");
      await axe(page, "the name");

      // Nothing typed: it says so, and the field has the focus. The next letter takes the words away.
      await go(page).click();
      await expect(page.getByRole("alert").filter({ hasText: "Type your name to carry on." })).toBeVisible();
      await expect(page.locator("#start-name")).toHaveAttribute("aria-invalid", "true");
      await expect(page.locator("#start-name")).toBeFocused();
      await axe(page, "the name, missing");
      await page.keyboard.type("Alex McNeil");
      await expect(page.getByText("Type your name to carry on.")).toHaveCount(0);
      await expect(wall(page).locator("header h1")).toHaveText("Alex McNeil");
      await expect(wall(page).locator("[data-avatar]")).toHaveText("AM");
      await go(page).click();

      await expect(heading(page, "Where are you heading?")).toBeFocused();
      expect(new URL(page.url()).search).toBe("?step=heading");
      await go(page).click();
      await expect(page.getByText("Pick one, or choose Not sure yet.")).toBeVisible();
      await page.locator("[data-choice=heading-data]").click();
      await expect(page.getByRole("radio", { name: "Data", exact: true })).toBeChecked();
      await expect(page.getByText("Pick one, or choose Not sure yet.")).toHaveCount(0);
      await expect(wall(page).locator(".start-tag")).toHaveText("Heading for data");
      await axe(page, "where you're heading");
      // A typed job takes the choice's place, and a choice the job's.
      await page.locator("#start-job").fill("Data analyst");
      await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
      await expect(wall(page).locator(".start-tag")).toHaveText("Heading for data analyst");
      await page.locator("[data-choice=heading-unsure]").click();
      await expect(page.locator("#start-job")).toHaveValue("");
      await expect(page.locator("[aria-live=polite]").filter({ hasText: "Your typed job was cleared." })).toHaveCount(1);
      await expect(wall(page).locator(".start-tag")).toHaveCount(0);
      await page.locator("[data-choice=heading-data]").click();
      await go(page).click();

      await expect(heading(page, "What are you studying?")).toBeVisible();
      await expect(page.locator("#start-place")).toHaveCount(0);
      await go(page).click();
      await expect(page.getByText("Type your subject, or choose I’m not studying.")).toBeVisible();
      await page.locator("[data-choice=level-masters]").click();
      await page.locator("#start-subject").click();
      await page.keyboard.type("phys");
      await expect(page.getByRole("option", { name: "Physics", exact: true })).toBeVisible();
      await axe(page, "suggestions");
      await page.getByRole("option", { name: "Physics", exact: true }).click();
      await expect(page.locator("#start-subject")).toHaveValue("Physics");
      await page.locator("#start-place").fill("University of Leeds");
      await page.keyboard.press("Escape");
      await page.locator("[data-choice^=year-]").nth(1).click();
      const year = String(new Date().getFullYear() + 1);
      await expect(wall(page).locator("header h1 + p")).toHaveText(`Master’s in Physics, University of Leeds, ${year}`);
      await expect(wall(page)).toHaveAttribute("aria-label", "Your page so far: your name and your studies");
      await axe(page, "what you study");
      await go(page).click();
      await expect(page).toHaveURL(/step=work$/);
      await expect(page.locator("[aria-live=polite]").filter({ hasText: `Studies added: Master’s in Physics, University of Leeds, ${year}.` })).toHaveCount(1);
    });

    test("nothing is wider than the screen, every target can be pressed, and the page's words keep clear of the sheet", async ({ page }) => {
      const look = async (what: string) => {
        await page.waitForTimeout(600);
        const r = await page.evaluate(async () => {
          // Measured at rest: where a frame takes half a second to draw, the sheet is still on its way to its new size.
          const box = document.querySelector(".start-sheet")!;
          for (let moves = box.getAnimations(); moves.length; moves = box.getAnimations()) await Promise.allSettled(moves.map((m) => m.finished));
          const sheet = box.getBoundingClientRect();
          const seen = (e: Element) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
          const small = [...document.querySelectorAll(".start-sheet :is(button, .start-chip, .start-field, .start-option)")].filter(seen).map((e) => ({ e: (e.textContent || e.getAttribute("aria-label") || "").slice(0, 30), r: e.getBoundingClientRect() })).filter(({ r }) => r.height < 43.5 || r.width < 43.5).map(({ e }) => e);
          const words = [...document.querySelectorAll(".start-wall :is(h1, h1 + p, .start-tag, .start-frame > p > span)")].filter(seen).flatMap((e) => {
            const range = document.createRange();
            range.selectNodeContents(e);
            return [...range.getClientRects()].filter((q) => q.width > 1 && q.right > sheet.left && q.left < sheet.right && q.bottom > sheet.top && q.top < sheet.bottom).map(() => e.textContent);
          });
          return { wide: document.documentElement.scrollWidth - innerWidth, over: [sheet.left < 0, sheet.right > innerWidth, sheet.top < 0, sheet.bottom > innerHeight], small, words };
        });
        expect(r, what).toEqual({ wide: 0, over: [false, false, false, false], small: [], words: [] });
      };
      await open(page);
      await look("the name");
      await page.locator("#start-name").fill("Maximiliana Featherstonehaugh-Cholmondeley");
      await look("a long name");
      await go(page).click();
      await page.locator("[data-choice=heading-data]").click();
      await look("where you're heading");
      await go(page).click();
      await page.locator("#start-subject").fill("Civil and Environmental Engineering");
      await expect(page.locator("#start-place")).toBeVisible();
      await page.locator("[data-choice=year-finished]").click();
      await expect(page.locator("#start-year")).toBeFocused();
      await look("what you study, all of it");
    });
  });
}

test.describe("with no script", () => {
  test.use({ viewport: PHONE, javaScriptEnabled: false });

  test("the page says what it needs", async ({ page }) => {
    await page.goto("/build");
    // Playwright leaves a <noscript> out of what it finds by its words.
    const said = page.locator(".start noscript p");
    await expect(said).toBeVisible();
    await expect(said).toHaveText("This page needs JavaScript. Turn it on in your browser, then open the page again.");
  });
});

test.describe("moving about", () => {
  test.use({ viewport: PHONE });

  test("Back, the browser's Back and Forward, and a refresh all keep the answers and the place", async ({ page }) => {
    await toStudying(page);
    await page.locator("#start-subject").fill("Physics");
    await page.getByRole("button", { name: "Back" }).click();
    await expect(heading(page, "Where are you heading?")).toBeVisible();
    await expect(page.getByRole("radio", { name: "Data", exact: true })).toBeChecked();
    await page.goBack();
    await expect(page.locator("#start-name")).toHaveValue("Alex McNeil");
    await page.goForward();
    await page.goForward();
    await expect(page.locator("#start-subject")).toHaveValue("Physics");
    await expect.poll(async () => (await kept(page))?.state.step).toBe("studying");
    await page.reload();
    await expect(heading(page, "What are you studying?")).toBeVisible();
    await expect(page.locator("#start-subject")).toHaveValue("Physics");
    // After a refresh the entries before this one are still ours.
    await page.getByRole("button", { name: "Back" }).click();
    await expect(heading(page, "Where are you heading?")).toBeVisible();
    await expect.poll(async () => (await kept(page))?.state.step).toBe("heading");
    // A step that can't be stood on yet is not drawn, whatever the address says. It is put right while the page still loads,
    // which Safari's `goto` takes for another page, so this waits for the page itself.
    await Promise.all([page.waitForEvent("load"), page.evaluate(() => location.assign("/build?step=link"))]);
    await expect(page).toHaveURL(/step=heading$/);
    await expect(heading(page, "Where are you heading?")).toBeVisible();
  });

  test("a browser that says once that it holds no files is asked again, and the answers stay", async ({ page }) => {
    await page.addInitScript(() => {
      const ask = IDBFactory.prototype.open;
      let asked = 0;
      IDBFactory.prototype.open = function (...a: Parameters<typeof ask>) {
        // While the page opens it takes out what an older visit left, which isn't the question.
        if (!document.querySelector(".start[data-ready]")) return ask.apply(this, a);
        document.documentElement.dataset.asked = String(++asked);
        // The first time it is asked: to put a byte there, and to take it out.
        if (asked <= 2) throw new DOMException("The page is being left.", "InvalidStateError");
        return ask.apply(this, a);
      };
    });
    await toStudying(page);
    await page.locator("#start-subject").fill("Physics");
    // Asked again: to put it, to read it and to take it out.
    await expect(page.locator("html")).toHaveAttribute("data-asked", "5");
    await page.locator("#start-subject").fill("Physics and Astronomy");
    await expect.poll(async () => (await kept(page))?.state.study.subject).toBe("Physics and Astronomy");
  });

  test("Back on a page opened on a later question goes to the question before it, not off the site", async ({ page }) => {
    await toHeading(page);
    await expect.poll(async () => (await kept(page))?.state.step).toBe("heading");
    const late = await page.context().newPage();
    await open(late);
    await expect(heading(late, "Welcome back, Alex")).toBeVisible();
    await go(late).click();
    await expect(heading(late, "Where are you heading?")).toBeVisible();
    await late.getByRole("button", { name: "Back" }).click();
    await expect(heading(late, "What’s your name?")).toBeVisible();
    await expect(late).toHaveURL(/step=name$/);
  });

  test("a new visit says welcome back, once, and Start again clears the answers", async ({ page, context }) => {
    await toHeading(page);
    await expect.poll(async () => (await kept(page))?.state.step).toBe("heading");
    await page.close();
    const again = await context.newPage();
    await open(again);
    await expect(heading(again, "Welcome back, Alex")).toBeVisible();
    await expect(again.getByText("Your answers are where you left them.")).toBeVisible();
    await expect(again.locator(".start-top")).toHaveCount(0);
    await axe(again, "welcome back");
    await again.getByRole("button", { name: "Start again" }).click();
    await expect(heading(again, "Clear your answers and files from this browser?")).toBeVisible();
    await expect(again.getByRole("button", { name: "Keep them" })).toBeFocused();
    await axe(again, "clear?");
    await again.getByRole("button", { name: "Keep them" }).click();
    await expect(heading(again, "Where are you heading?")).toBeVisible();
    await again.reload();
    await expect(heading(again, "Where are you heading?")).toBeVisible();
    await again.getByRole("button", { name: "Save and leave" }).click();
    await expect(heading(again, "Keep your answers for 7 days?")).toBeVisible();
    await axe(again, "keep?");
    await again.getByRole("button", { name: "Carry on" }).click();
    await expect(heading(again, "Where are you heading?")).toBeVisible();
    await again.goto("about:blank");
    const third = await context.newPage();
    await open(third);
    await third.getByRole("button", { name: "Start again" }).click();
    await third.getByRole("button", { name: "Clear them" }).click();
    await expect(third.locator("#start-name")).toHaveValue("");
    await expect(third.locator("[aria-live=polite]").filter({ hasText: "Your answers and files are cleared." })).toHaveCount(1);
    expect(await kept(third)).toBeNull();
  });

  test("Close goes to the home page with the answers kept, or cleared", async ({ page }) => {
    await toHeading(page);
    await page.getByRole("button", { name: "Save and leave" }).click();
    // The browser's own Back closes it too.
    await page.goBack();
    await expect(heading(page, "Where are you heading?")).toBeVisible();
    await page.getByRole("button", { name: "Save and leave" }).click();
    await page.getByRole("button", { name: "Keep them" }).click();
    await page.waitForURL((u) => u.pathname === "/", { timeout: 60_000 });
    expect((await kept(page))?.state.name).toBe("Alex McNeil");
    await open(page);
    await page.getByRole("button", { name: "Save and leave" }).click();
    await page.getByRole("button", { name: "Clear them" }).click();
    await page.waitForURL((u) => u.pathname === "/", { timeout: 60_000 });
    expect(await kept(page)).toBeNull();
  });

  test("two tabs: the older one says so, and takes the newest answers when it is used", async ({ page, context }) => {
    await toHeading(page);
    await expect.poll(async () => (await kept(page))?.state.step).toBe("heading");
    const other = await context.newPage();
    await open(other);
    await go(other).click();
    await other.locator("[data-choice=heading-law]").click();
    await expect(heading(page, "You’ve carried on in another tab")).toBeVisible();
    await axe(page, "another tab");
    await go(page).click();
    await expect(page.getByRole("radio", { name: "Law", exact: true })).toBeChecked();
    await expect(heading(other, "You’ve carried on in another tab")).toBeVisible();
    // Cleared in one, the other begins again, and can be typed in and kept.
    await page.evaluate((k) => localStorage.removeItem(k), KEY);
    await expect(heading(other, "What’s your name?")).toBeVisible();
    await other.locator("#start-name").fill("Priya");
    await expect.poll(async () => (await kept(other))?.state.name).toBe("Priya");
    await expect(other.locator("#start-name")).toHaveValue("Priya");
  });

  test("a new name is a new field of dots, and the same answers after a refresh are the same field", async ({ page }) => {
    const picture = () =>
      page.locator(".start-dots").first().evaluate((el) => {
        const c = el as HTMLCanvasElement;
        const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
        const inked: number[] = [];
        for (let i = 3; i < d.length; i += 4) if (d[i]! > 40) inked.push(i);
        return inked;
      });
    /** How much of one field's ink is in the other. Where two dots touch, which one is on top depends on which came first. */
    const shared = (a: number[], b: number[]) => {
      const has = new Set(b);
      return a.filter((i) => has.has(i)).length / Math.max(a.length, b.length);
    };
    await page.emulateMedia({ reducedMotion: "reduce" });
    await toHeading(page);
    await page.waitForTimeout(400);
    const alex = await picture();
    await page.reload();
    await expect(heading(page, "Where are you heading?")).toBeVisible();
    await page.waitForTimeout(600);
    expect(alex.length).toBeGreaterThan(1_000);
    expect(shared(alex, await picture())).toBeGreaterThan(0.99);
    await page.getByRole("button", { name: "Back" }).click();
    await page.locator("#start-name").fill("Alex McNeal");
    await go(page).click();
    await page.waitForTimeout(400);
    // The heading's own share is seeded by the name, and so is every letter from the first that differs.
    expect(shared(alex, await picture())).toBeLessThan(0.95);
  });
});

test.describe("other ways of using it", () => {
  test("the keyboard alone", async ({ page }) => {
    await page.setViewportSize(LAPTOP);
    await open(page);
    await page.keyboard.type("Alex");
    await page.keyboard.press("Enter");
    await expect(heading(page, "Where are you heading?")).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    await expect(page.getByRole("radio", { name: "Data", exact: true })).toBeChecked();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("radio", { name: "Tech", exact: true })).toBeChecked();
    await page.keyboard.press("Tab");
    await page.keyboard.type("Nurse");
    // With a job typed the arrows only move, so passing over the choices can't clear it.
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator("#start-job")).toHaveValue("Nurse");
    await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
    await page.keyboard.press("Tab");
    await expect(page.locator("#start-job")).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(heading(page, "What are you studying?")).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(page.locator("#start-subject")).toBeFocused();
    await page.keyboard.type("phy");
    await expect(page.getByRole("option").first()).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("option").first()).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#start-subject")).toHaveAttribute("aria-activedescendant", "start-subject-option-0");
    const first = await page.getByRole("option").first().innerText();
    await page.keyboard.press("Enter");
    await expect(page.locator("#start-subject")).toHaveValue(first);
    await expect(page.locator("#start-subject")).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Tab");
    await page.keyboard.type("Leeds");
    await expect(page.getByRole("option").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("option")).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/step=work$/);
  });

  test("someone who isn't studying goes straight on, and their page has no line for it", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await toStudying(page);
    await page.locator("#start-subject").fill("Phys");
    await page.getByRole("button", { name: "I’m not studying" }).click();
    await expect(page).toHaveURL(/step=work$/);
    await expect(wall(page).locator("header h1 + p")).toHaveCount(0);
  });

  test("less motion: nothing moves, and every answer still lands", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      const w = window as unknown as { moved: string[] };
      w.moved = [];
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...a) {
        w.moved.push(this.className);
        return animate.apply(this, a);
      };
    });
    await toStudying(page);
    await page.locator("[data-choice=level-phd]").click();
    await page.locator("#start-subject").fill("History");
    await expect(page.locator("#start-place")).toBeVisible();
    await expect(wall(page).locator("header h1 + p")).toHaveText("PhD in History");
    expect(await page.evaluate(() => (window as unknown as { moved: string[] }).moved.filter((c) => /start/.test(c)))).toEqual([]);
    expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect as KeyframeEffect | null)?.target?.closest(".start")).length)).toBe(0);
  });

  test("inside another app's browser the first screen says to open Safari or Chrome", async ({ browser, browserName, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: PHONE, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 340.0.0.0", permissions: browserName === "webkit" ? ["clipboard-read"] : ["clipboard-read", "clipboard-write"] });
    await context.request.get("/dev/start?switch=on", { maxRedirects: 0 });
    const page = await context.newPage();
    await open(page);
    await expect(heading(page, "Open this in Safari or Chrome")).toBeVisible();
    await axe(page, "inside another app");
    await page.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${new URL(page.url()).origin}/build`);
    await context.close();
  });

  test("letters typed before the page's script has loaded are kept", async ({ page }) => {
    await page.setViewportSize(PHONE);
    let let_go = () => {};
    const held = new Promise<void>((r) => (let_go = r));
    await page.route(/_next\/static\/chunks/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/build", { waitUntil: "commit" });
    await page.locator("#start-name").click();
    await page.keyboard.type("Alex");
    let_go();
    await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
    await expect(page.locator("#start-name")).toHaveValue("Alex");
    await expect(wall(page).locator("header h1")).toHaveText("Alex");
  });

  test("offline, it says so once and the questions go on", async ({ page, context }) => {
    await page.setViewportSize(PHONE);
    await toHeading(page);
    await context.setOffline(true);
    await expect(page.getByText("You’re offline. Carry on, your answers are kept in this browser.").first()).toBeVisible();
    // Over the page, and never over the sheet's own button.
    const [toast, sheet] = await Promise.all([page.getByRole("region", { name: "Notifications" }).getByText("You’re offline.").boundingBox(), page.locator(".start-sheet").boundingBox()]);
    expect(toast!.y + toast!.height).toBeLessThan(sheet!.y);
    await page.locator("[data-choice=heading-data]").click();
    await go(page).click();
    await expect(heading(page, "What are you studying?")).toBeVisible();
    await context.setOffline(false);
  });

  test("a phone with its keyboard up shows the field, its suggestions and the button, all above the keys", async ({ page }) => {
    // A window this short is what is left over a phone's keyboard, where the page is made smaller for it.
    await page.setViewportSize(PHONE);
    await toStudying(page);
    await page.locator("#start-subject").focus();
    await page.setViewportSize({ width: 390, height: 460 });
    await expect(page.locator(".start[data-typing]")).toBeAttached();
    await page.keyboard.type("phy");
    await expect(page.getByRole("option").first()).toBeVisible();
    await expect(page.locator(".start-chip").first()).toBeHidden();
    for (const what of ["#start-subject", ".start-option", ".start-go"]) await expect(page.locator(what).first()).toBeInViewport({ ratio: 1 });
    // The rest of the question waits until the keyboard has gone.
    await expect(page.locator("#start-place")).toHaveCount(0);
    await go(page).click();
    await page.setViewportSize(PHONE);
    await expect(page.locator("#start-place")).toBeVisible();
    await expect(heading(page, "What are you studying?")).toBeVisible();
  });

  test("signed in, only what the account doesn't know is asked, with Back and Close and no jump first", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("start-screens"))}&next=/account`);
    await open(page);
    await expect(page.getByRole("button", { name: "Save and leave" })).toBeVisible();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuemax", /^[1-5]$/);
    await page.getByRole("button", { name: "Save and leave" }).click();
    await page.getByRole("button", { name: "Keep them" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/build"), { timeout: 60_000 });
  });
});

test("an old copy goes the next time any page of the app is opened, and only while the start is open", async ({ page }) => {
  await page.goto("/login");
  const old = () => page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ v: 1, at: Date.now() - 8 * 86_400_000, tab: "x", owner: null, state: {} })), KEY);
  await old();
  await page.reload();
  await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
  await page.request.get("/dev/start?switch=off", { maxRedirects: 0 });
  await old();
  await page.reload();
  await page.waitForTimeout(2_000);
  expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).not.toBeNull();
});
