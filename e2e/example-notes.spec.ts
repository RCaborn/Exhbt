import { expect, test, type Page } from "@playwright/test";
import { demoExhbts, demoNotes } from "../lib/exhbt";
import { portfolioHost } from "../lib/hosts";
import { PORTFOLIO_THEMES } from "../lib/portfolio-themes";
import { asItWas } from "./as-it-was";
import { signInAs } from "./editor";
import { freshName } from "./page-editor";

/**
 * The example person is real and the work is made up (decision 0038), so the site says so wherever the example shows,
 * in the words Alex approved. Every set of the example's ticks has a note in the same part: the exhbt page's "Can you
 * trust it?" list, and the tick line under the best piece of work on the portfolio home. Each picture of the example
 * is inert and hidden from screen readers, so its label carries a note too.
 */

/** The notes the demo passes as props, word for word. */
const APPROVED = {
  portfolioPicture: "Example: Alex McNeil and the physics degree are real. The address is only an example, and the rest is made up.",
  portfolioLabel: "Alex and the physics degree are real; everything else is made up.",
  exhbtLabel: "Alex is real, but the project, its numbers and its ticks are made up.",
  ticks: "Example: Alex is real, but this project, its numbers and these ticks are made up.",
  featuredTicks: "Example: Alex is real, but this project, its numbers and its checks are made up.",
};

/** The end of the CV band's label, the one picture label that isn't one of the props above. */
const GRAPH_LABEL_NOTE = "Alex is real, but the project and its numbers are made up.";

type TickSet = { where: "exhbt page" | "portfolio home"; note: string | null };

const EXHBT: TickSet = { where: "exhbt page", note: APPROVED.ticks };
const HOME: TickSet = { where: "portfolio home", note: APPROVED.featuredTicks };

/**
 * Every set of ticks on the page with the note in its part, exhbt pages first, and how many notes the page has in all.
 * An exhbt page's list and its note share a Fact (.xp-fact), the part the scroll picture holds back and shows whole;
 * the portfolio home's tick line sits in a row under the summary, and its note just above that row.
 */
async function tickSets(page: Page) {
  return page.evaluate(() => {
    const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, " ").trim() ?? null;
    const sets: { where: string; note: string | null }[] = [];
    for (const list of document.querySelectorAll("ul[data-checks]")) {
      sets.push({ where: "exhbt page", note: text(list.closest(".xp-fact")?.querySelector("[data-checks-note]")) });
    }
    for (const home of document.querySelectorAll("[data-portfolio-home]")) {
      for (const line of home.querySelectorAll("p")) {
        if (!/^(Source attached and checked|Checked by exhbt)$/.test(text(line) ?? "")) continue;
        sets.push({ where: "portfolio home", note: text(line.parentElement?.parentElement?.querySelector(":scope > [data-checks-note]")) });
      }
    }
    return { sets, notes: document.querySelectorAll("[data-checks-note]").length };
  });
}

async function expectTickNotes(page: Page, want: TickSet[]) {
  const { sets, notes } = await tickSets(page);
  expect(sets).toEqual(want);
  expect(notes, "every note sits beside a set of ticks").toBe(want.length);
}

/**
 * Each picture of the example ends its label, which a screen reader reads in place of the picture (components/home/
 * Preview.tsx), with one of the approved notes. The visible captions ("On Alex's CV") are not pictures' labels.
 */
async function expectLabelNotes(page: Page, count: number) {
  const labels = await page.locator("figure > figcaption.sr-only").evaluateAll((els) => els.map((e) => e.textContent!.replace(/\s+/g, " ").trim()).filter((t) => /\bAlex\b/.test(t)));
  expect(labels).toHaveLength(count);
  for (const label of labels) expect([APPROVED.portfolioLabel, APPROVED.exhbtLabel, GRAPH_LABEL_NOTE].some((n) => label.endsWith(` ${n}`)), label).toBe(true);
}

/** The visible notes, each word for word somewhere on the page. */
async function expectNotes(page: Page, notes: string[]) {
  for (const note of notes) await expect(page.getByText(note).first(), note).toBeVisible();
}

/**
 * The page's one exhbt (ProjectView) names Alex only in approved words. Its sidebar would build two more from the first
 * name, "About Alex and this work" (its label, which screen readers read) and "All of Alex's work" (its button back to
 * the portfolio), and neither was in the draft, so the example asks for the plain words a page with no name uses.
 * Read from the markup: a picture is inert, so nothing in it is in the accessibility tree.
 */
async function expectPlainSidebar(page: Page, { button }: { button: boolean }) {
  const exhbt = page.locator("article[data-exhbt-page]");
  await expect(exhbt).toHaveCount(1);
  await expect(exhbt.locator("aside")).toHaveAttribute("aria-label", "About this work");
  // The button is drawn twice, for a wide page and a narrow one, and one of the two shows (ProjectView).
  expect(await exhbt.locator('a[href="/demo"]').allTextContents()).toEqual(button ? ["All the work", "All the work"] : []);
  await expect(exhbt).not.toContainText("All of Alex");
}

test("the notes the demo passes are the words Alex approved", () => {
  expect(demoNotes).toEqual(APPROVED);
});

test("Home: a note beside both sets of ticks, in every look, and on every picture of the example", async ({ page }) => {
  await asItWas(page);
  await page.goto("/");
  await expectTickNotes(page, [EXHBT, HOME]);
  await expectPlainSidebar(page, { button: true });
  // The hero's portfolio, the exhbt below it, and the graph beside the CV line.
  await expectLabelNotes(page, 3);
  await expectNotes(page, [
    "Alex McNeil and the physics degree are real; everything else in the picture is made up.",
    "Alex McNeil is real, but this project and its numbers are made up, so the link to the work is left out.",
    "Alex McNeil and the physics degree are real; the project, skills and numbers are made up.",
    `${portfolioHost("alex-mcneil")} is shown here as an example. Alex McNeil is real, but the projects and numbers are made up.`,
    "Example: Alex is real, but the target job and these levels are made up.",
  ]);
  // Each look draws the portfolio again: the note and the label's note go with it.
  const hero = page.locator("section[aria-labelledby=hero]");
  for (const theme of PORTFOLIO_THEMES) {
    await hero.getByRole("radio", { name: theme.name, exact: true }).locator("xpath=ancestor::label").click();
    await expect(hero.locator("[data-portfolio-home]")).toHaveAttribute("data-theme", theme.id);
    await expectTickNotes(page, [EXHBT, HOME]);
    await expect(hero.locator("figure > figcaption.sr-only")).toHaveText(`Alex McNeil's home page, in the ${theme.name} look: the name and headline, then the best piece of work. ${APPROVED.portfolioLabel}`);
  }
});

test("the example portfolio and each of its exhbts", async ({ page }) => {
  await asItWas(page);
  await page.goto("/demo");
  await expectTickNotes(page, [HOME]);
  await expectNotes(page, ["Example exhbt. Alex McNeil and the physics degree are real. Everything else is made up to show what an employer sees. The address is only an example."]);
  for (const { slug } of demoExhbts) {
    await page.goto(`/demo/${slug}`);
    await expectTickNotes(page, [EXHBT]);
    await expectPlainSidebar(page, { button: true });
    await expect(page.getByRole("complementary", { name: "About this work" })).toBeVisible();
    await expectNotes(page, ["Example project. Alex McNeil is real, but this project, its numbers and its checks are made up, so there’s no file to open."]);
  }
});

test("the guide, What is an exhbt and the universities page", async ({ page }) => {
  await asItWas(page);
  await page.goto("/how-to-read-an-exhbt");
  await expectTickNotes(page, [EXHBT]);
  await expectPlainSidebar(page, { button: false });
  await expectNotes(page, ["The example below is one project from an exhbt. Alex McNeil is real, but the project, its numbers and its checks are made up, so there’s no file to open."]);

  // What is an exhbt draws the example exhbt and no portfolio (decision 0037), so it has one set of ticks and no
  // picture whose label names Alex.
  await page.goto("/what-is-an-exhbt");
  await expectTickNotes(page, [EXHBT]);
  await expectPlainSidebar(page, { button: false });
  await expectLabelNotes(page, 0);
  await expectNotes(page, [
    "This one is an example. Alex McNeil is real, but the project and its numbers are made up, so the link to the work is left out.",
  ]);

  await page.goto("/universities");
  await expectTickNotes(page, [HOME]);
  await expectLabelNotes(page, 1);
  await expectNotes(page, [APPROVED.portfolioPicture]);
});

test("Add an exhbt: the example under Where it ends up", async ({ page }) => {
  await signInAs(page, freshName("notes"), "premium");
  await page.goto("/exhbts/new");
  await expect(page.getByRole("heading", { level: 2, name: "Where it ends up" })).toBeVisible();
  await expectTickNotes(page, [EXHBT]);
  await expectPlainSidebar(page, { button: false });
  await expectLabelNotes(page, 1);
  await expectNotes(page, ["The picture is an example. Alex McNeil is real, but the project and its numbers are made up."]);
});

/** What Home's cropped window shows: how many ticks, whether their note is whole in it, and whether the chosen part's top is. */
const inWindow = (page: Page) =>
  page.evaluate(() => {
    const win = document.querySelector("[data-example-parts] [inert]")!;
    const w = win.getBoundingClientRect();
    // A tick's link draws its underline below its line, so a tick shows while the 8px under it are in the window.
    const shows = (r: DOMRect) => Math.min(r.bottom + 8, w.bottom) - Math.max(r.top, w.top) > 0.5;
    const note = win.querySelector("[data-checks-note]")!.getBoundingClientRect();
    const part = win.querySelector(".example-mark")!.getBoundingClientRect();
    return {
      ticks: [...win.querySelectorAll("ul[data-checks] > li")].filter((li) => shows(li.getBoundingClientRect())).length,
      noteWhole: note.top >= w.top - 0.5 && note.bottom <= w.bottom + 0.5,
      partTop: part.top >= w.top && part.top < w.bottom,
    };
  });

/**
 * Below 64rem Home's picture is cropped to a phone's first screen, and no one can scroll that window: a press brings
 * the chosen part into it. Wherever a press leaves the window, any tick in it has the whole note above it too. At 412
 * wide, the Pixel 7's width, "How you did it" once left all three ticks at the window's top without their note. A page
 * that changes size after a press lays the window out again, so it is checked again then.
 */
test.describe("on a phone", () => {
  test.use({ viewport: { width: 412, height: 915 } });

  test("no press leaves Home's cropped window showing the ticks without their note", async ({ page }) => {
    await asItWas(page);
    await page.goto("/");
    await expect(page.locator(".example-mark[data-placed]")).toBeAttached();
    const pills = page.getByRole("group", { name: "Point to a part" });
    // From the question, chosen as the page loads, every move from one part to another once.
    for (const name of ["How you did it", "The question", "What you found", "The question", "The file behind it", "How you did it", "What you found", "How you did it", "The file behind it", "What you found", "The file behind it", "The question"]) {
      await pills.getByRole("button", { name }).click();
      await expect(pills.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
      const now = await inWindow(page);
      expect(now.ticks === 0 || now.noteWhole, `${name}: ${JSON.stringify(now)}`).toBe(true);
      expect(now.partTop, `${name}: the part's top is in the window`).toBe(true);
    }
    // Not an empty check: with the file behind it chosen, the ticks are in the window with their note whole above them.
    await pills.getByRole("button", { name: "The file behind it" }).click();
    await expect(pills.getByRole("button", { name: "The file behind it" })).toHaveAttribute("aria-pressed", "true");
    expect(await inWindow(page)).toEqual({ ticks: 3, noteWhole: true, partTop: true });
  });

  test("after a press, a phone turned or a window narrowed leaves no ticks in Home's window without their note", async ({ page }) => {
    await asItWas(page);
    // Each once left all three ticks at the window's top under a cut note: "What you found" pressed at the first size,
    // then the second size with no press.
    const changes: [from: { width: number; height: number }, to: { width: number; height: number }][] = [
      [{ width: 1000, height: 900 }, { width: 540, height: 900 }],
      [{ width: 915, height: 412 }, { width: 412, height: 915 }],
    ];
    for (const [from, to] of changes) {
      const sizes = `${from.width}x${from.height} to ${to.width}x${to.height}`;
      await page.setViewportSize(from);
      await page.goto("/");
      await expect(page.locator(".example-mark[data-placed]")).toBeAttached();
      const pills = page.getByRole("group", { name: "Point to a part" });
      await pills.getByRole("button", { name: "What you found" }).click();
      await expect(pills.getByRole("button", { name: "What you found" })).toHaveAttribute("aria-pressed", "true");
      const pressed = await inWindow(page);
      expect(pressed.ticks === 0 || pressed.noteWhole, `${sizes}, after the press: ${JSON.stringify(pressed)}`).toBe(true);
      await page.setViewportSize(to);
      // The window is checked when it changes size, a moment after the page is laid out again.
      await expect.poll(async () => {
        const now = await inWindow(page);
        return now.ticks === 0 || now.noteWhole;
      }, { message: `${sizes}: ticks in the window without their note` }).toBe(true);
      // And it stays so: two frames on, nothing has moved it back.
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      const after = await inWindow(page);
      expect(after.ticks === 0 || after.noteWhole, `${sizes}: ${JSON.stringify(after)}`).toBe(true);
    }
  });
});
