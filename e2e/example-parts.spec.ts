import { expect, test, type Page } from "@playwright/test";

/*
 * The example exhbt beside the list of its parts, on Home and on What is an exhbt (decision 0036). Pointing to a part
 * outlines it on the example and brings it into sight: beside the picture the list's rows choose, and where the section
 * is stacked a row of pills above the picture does.
 */

/** The page, hydrated: the outline is placed once the client has run, and a press before that would do nothing. */
async function ready(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator(".example-mark[data-placed]")).toBeAttached();
}

/**
 * Whether the outline and the checked row are each wholly on the screen, and how far Home's window has scrolled (it
 * has none on What is an exhbt).
 */
const inSight = (page: Page) =>
  page.evaluate(() => {
    const whole = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight;
    };
    let row: Element = document.querySelector('[role="radiogroup"] input:checked')!;
    while (row.parentElement!.getAttribute("role") !== "radiogroup") row = row.parentElement!;
    return {
      outline: whole(document.querySelector(".example-mark")!),
      row: whole(row),
      window: document.querySelector("[data-example-parts] [inert]")?.scrollTop ?? 0,
    };
  });

test("beside the picture, the list's rows choose the part that is outlined, by pointer and by arrow keys", async ({ page }) => {
  await ready(page, "/");
  const choices = page.getByRole("radiogroup", { name: "Point to a part" });
  /** Whether the outline's box is the box round the part's elements, as the screen shows them (the picture is zoomed). */
  const outlines = (part: string) =>
    page.evaluate((part) => {
      const frame = document.querySelector("[data-example-parts]")!;
      const els = [...frame.querySelectorAll("*")].filter((el) => getComputedStyle(el).getPropertyValue("--example-part").trim() === part);
      const r = els.map((el) => el.getBoundingClientRect()).filter((b) => b.width > 0);
      const m = frame.querySelector(".example-mark")!.getBoundingClientRect();
      const near = (a: number, b: number) => Math.abs(a - b) < 1.5;
      return near(m.top, Math.min(...r.map((b) => b.top))) && near(m.bottom, Math.max(...r.map((b) => b.bottom))) && near(m.left, Math.min(...r.map((b) => b.left))) && near(m.right, Math.max(...r.map((b) => b.right)));
    }, part);
  await expect(choices.getByRole("radio", { name: "The question" })).toBeChecked();
  await expect.poll(() => outlines("question")).toBe(true);
  // With the list 80px down the screen the question's outline is partly above it; pressing the chosen row brings it in.
  await choices.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 80));
  await choices.getByText("The question", { exact: true }).click();
  await expect(page.locator("[data-example-parts]")).toHaveAttribute("data-pointed");
  await expect.poll(() => inSight(page)).toEqual({ outline: true, row: true, window: 0 });
  await choices.getByText("What you found", { exact: true }).click();
  await expect(choices.getByRole("radio", { name: "What you found" })).toBeChecked();
  await expect.poll(() => outlines("found")).toBe(true);
  await expect(page.locator("[data-example-parts]")).toHaveAttribute("data-pointed");
  // Here the window shows the whole example, so it never scrolls: the page comes to the part if it must.
  await expect.poll(() => inSight(page)).toEqual({ outline: true, row: true, window: 0 });
  await choices.getByRole("radio", { name: "What you found" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(choices.getByRole("radio", { name: "The file behind it" })).toBeChecked();
  await expect.poll(() => outlines("file")).toBe(true);
  await expect.poll(() => inSight(page)).toEqual({ outline: true, row: true, window: 0 });
});

test("on What is an exhbt the list sticks beside the picture, and a row brings its part into sight beside it", async ({ page }) => {
  // The desktop project's screen, and a laptop's (1366 by 768, less the browser's own bars).
  for (const [width, height] of [[1440, 900], [1366, 657]] as const) {
    const at = `${width} by ${height}`;
    await page.setViewportSize({ width, height });
    await ready(page, "/what-is-an-exhbt");
    const choices = page.getByRole("radiogroup", { name: "Point to a part" });
    await expect(choices.getByRole("radio", { name: "The person and the work" }), at).toBeChecked();
    // The lowest part: before a row brought it into sight, its outline was wholly below the screen.
    await choices.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 80));
    await choices.getByText("What I found", { exact: true }).click();
    await expect(page.locator("[data-example-parts]"), at).toHaveAttribute("data-chosen", "found");
    await expect.poll(() => inSight(page), at).toEqual({ outline: true, row: true, window: 0 });
    // The example draws no link to the work, so "The work" keeps its place and its words but is not a choice.
    await expect(choices.getByText("The work", { exact: true }), at).toBeVisible();
    await expect(choices.getByRole("radio"), at).toHaveCount(5);
    // The arrow keys go over "The work", and the focused row stays on the screen with its part.
    await choices.getByRole("radio", { name: "What I found" }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(choices.getByRole("radio", { name: "The checks" }), at).toBeChecked();
    await expect(choices.getByRole("radio", { name: "The checks" }), at).toBeFocused();
    await expect.poll(() => inSight(page), at).toEqual({ outline: true, row: true, window: 0 });
    await page.keyboard.press("ArrowDown");
    await expect(choices.getByRole("radio", { name: "The person and the work" }), at).toBeChecked();
    await expect.poll(() => inSight(page), at).toEqual({ outline: true, row: true, window: 0 });
  }
});

test.describe("stacked, on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("a pill outlines its part and brings it into sight", async ({ page }) => {
    await ready(page, "/");
    const pills = page.getByRole("group", { name: "Point to a part" });
    await expect(pills.getByRole("button", { name: "The question" })).toHaveAttribute("aria-pressed", "true");
    await pills.getByRole("button", { name: "What you found" }).click();
    await expect(pills.getByRole("button", { name: "What you found" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-example-parts]")).toHaveAttribute("data-chosen", "found");
    // Home's window is cropped on a phone: it scrolls to the part, at once, and the part's top is on the screen.
    const home = await page.evaluate(() => {
      const win = document.querySelector("[data-example-parts] [inert]")!;
      const w = win.getBoundingClientRect();
      const m = document.querySelector(".example-mark")!.getBoundingClientRect();
      return { scrolled: win.scrollTop > 0, inWindow: m.top >= w.top && m.top < w.bottom, onScreen: m.top >= 0 && m.top < innerHeight };
    });
    expect(home).toEqual({ scrolled: true, inWindow: true, onScreen: true });
    // What is an exhbt's card is not cropped, so the page comes to the part.
    await ready(page, "/what-is-an-exhbt");
    await page.getByRole("group", { name: "Point to a part" }).getByRole("button", { name: "What I found" }).click();
    await expect(page.locator("[data-example-parts]")).toHaveAttribute("data-chosen", "found");
    const top = await page.locator(".example-mark").evaluate((m) => m.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThan(844);
  });
});
