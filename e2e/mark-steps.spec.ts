import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { flowHeading, FORMATS, sharedFlowHeading } from "../lib/exhbt/formats";
import { someMarked, withMarks } from "../lib/exhbt/marks";
import { galleryDoc, openBankingDoc } from "../lib/exhbt/sample";
import { PORTFOLIO_THEMES } from "../lib/portfolio-themes";
import { expect, test } from "./editor-test";
import { fullFixture } from "./fixtures/portfolio-pages";
import { buildAhead, NO_ONES_ID } from "./helpers";
import { atRest, docNow, freshName, openDoc, READY, readStored, undoLabel, waitSaved } from "./page-editor";
import { fresh, inWords, lowContrast, seed } from "./portfolio-editor";

/**
 * "Mine" on the steps a person did in group work (decision 0048): marked in the project's editor, drawn on its page. That
 * publishing waits for the "we" row is in numbers-to-check.spec.ts, and that a rewrite keeps a mark in
 * numbers-to-check-rules.spec.ts.
 */

const STEPS = ["Listed every missed shift", "Built a shared rota sheet", "Asked staff to swap there", "Counted missed shifts again"];
/** A project with these steps, and these marked. */
const project = (mine: number[], extra: Partial<ExhbtDoc> = {}): ExhbtDoc => ({ ...openBankingDoc, ...extra, flow: STEPS.map((step, i) => ({ step, ...(mine.includes(i) ? { mine: true as const } : {}) })) }) as ExhbtDoc;

const marks = (page: Page) => page.locator("[data-mine]");
const folderOn = (page: Page, set = "on") => page.request.get(`/dev/folder?set=${set}`, { maxRedirects: 0 });
/** Puts a published project at its public address and opens it. */
async function publicPage(page: Page, doc: ExhbtDoc, username = freshName("mine")) {
  const res = await page.request.post("/dev/parity", { data: { username, slug: "rota", doc } });
  expect(res.status(), await res.text()).toBe(200);
  const { id, url } = (await res.json()) as { id: string; url: string };
  await page.goto(url);
  return { id, url };
}

test.describe("the words", () => {
  test("a heading that says I says we, and no other heading changes", () => {
    const changed = FORMATS.filter((f) => sharedFlowHeading(f) !== flowHeading(f)).map((f) => [flowHeading(f), sharedFlowHeading(f)]);
    expect(changed.length).toBeGreaterThan(0);
    for (const [mine, ours] of changed) expect(ours).toBe(mine!.replace(" I ", " we "));
    expect(changed).toContainEqual(["What I did", "What we did"]);
    for (const f of FORMATS) expect(sharedFlowHeading(f)).not.toMatch(/\bI\b/);
  });

  test("some marked asks about the words once; none and all are the same", () => {
    const draft = project([], { checks: {} });
    expect(withMarks(draft, [1]).checks).toEqual({ we: true });
    expect(withMarks(draft, [0, 1, 2, 3]).checks).toEqual({});
    expect(someMarked(withMarks(draft, [0, 1, 2, 3]).flow)).toBe(false);
    const answered = { ...withMarks(draft, [1]), checks: {} };
    expect(withMarks(answered, [1, 2]).checks).toEqual({});
    expect(withMarks(withMarks(draft, [1]), []).checks).toEqual({});
    // Nothing to ask on a project written by hand.
    expect(withMarks(project([]), [1])).not.toHaveProperty("checks");
  });
});

test.describe("on the page", () => {
  test.beforeAll(async ({ request }) => {
    test.setTimeout(600_000);
    await buildAhead(request, ["/dev/folder", "/dev/portfolio?username=marksahead&plan=premium&count=0&with=open-banking", "/p/marksahead/open-banking", `/exhbts/${NO_ONES_ID}/edit`, "/api/exhbts/draft"]);
  });

  test("none marked and all marked draw what was drawn before marks", async ({ page }) => {
    const name = freshName("same");
    const drawn = async (mine: number[]) => {
      await publicPage(page, project(mine), name);
      const flow = page.locator('[data-part="process"]');
      return flow.evaluate((el) => el.outerHTML);
    };
    const before = await drawn([]);
    expect(before).toContain(STEPS[0]);
    expect(before).not.toMatch(/mine/i);
    expect(await drawn([0, 1, 2, 3])).toBe(before);
    expect(await drawn([1])).not.toBe(before);
  });

  test("the heading says we when some are marked, I when none or all are, and the person's own always", async ({ page }) => {
    const heading = (name: string) => page.getByRole("heading", { level: 2, name, exact: true });
    const name = freshName("heading");
    // A case study has no heading over its steps: a gallery's says "What I did".
    const gallery = (mine: number[], extra: Partial<ExhbtDoc> = {}) => project(mine, { ...galleryDoc(["g-1", "g-2", "g-3", "g-4", "g-5", "g-6"]), ...extra });
    for (const [mine, says] of [[[1], "What we did"], [[], "What I did"], [[0, 1, 2, 3], "What I did"]] as const) {
      await publicPage(page, gallery([...mine]), name);
      await expect(heading(says)).toBeVisible();
    }
    await publicPage(page, gallery([1], { flowTitle: "How the rota came about" }), name);
    await expect(heading("How the rota came about")).toBeVisible();
    await expect(page.getByRole("heading", { name: /What (?:I|we) did/ })).toHaveCount(0);
  });

  test("every look, on the narrowest phone and on paper: Mine is on those steps alone, inside them, and can be read", async ({ page }) => {
    test.setTimeout(420_000);
    for (const theme of PORTFOLIO_THEMES) {
      const f = fresh(fullFixture("pp-full", theme.id, "max"), `mine${theme.id}`);
      const rota = f.exhbts[3]!;
      const { url } = await seed(page, { ...f, exhbts: [{ ...rota, doc: { ...(rota.doc as object), flow: STEPS.map((step, i) => (i === 1 || i === 3 ? { step, mine: true } : { step })) } }] });
      for (const [width, media] of [[340, "screen"], [1280, "screen"], [760, "print"]] as const) {
        const where = `${theme.id} ${width} ${media}`;
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ media });
        await page.goto(`${url}/${rota.slug}`);
        await expect(marks(page), where).toHaveCount(2);
        for (const [i, step] of [[0, STEPS[1]!], [1, STEPS[3]!]] as const) {
          await expect(marks(page).nth(i), where).toContainText(step);
          await expect(marks(page).nth(i).locator(".xp-mine"), where).toHaveText("Mine");
          expect(await lowContrast(page, `[data-mine] >> nth=${i}`), where).toEqual([]);
        }
        const wrong = await marks(page).evaluateAll((els) =>
          els.flatMap((el) => {
            const [box, word] = [el.getBoundingClientRect(), el.querySelector(".xp-mine")!.getBoundingClientRect()];
            const inside = word.left >= box.left && word.right <= box.right && word.top >= box.top && word.bottom <= box.bottom;
            // A colour of its own, told from the box before it.
            const plain = getComputedStyle(document.querySelector(".xp-flow-box:not([data-mine])")!).backgroundColor;
            return inside && el.scrollWidth <= el.clientWidth && getComputedStyle(el).backgroundColor !== plain ? [] : [el.textContent];
          }),
        );
        expect(wrong, where).toEqual([]);
        if (media === "screen") expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), where).toBeLessThanOrEqual(0);
      }
      await page.emulateMedia({ media: null });
    }
  });
});

test.describe("marking them", () => {
  const sheet = (page: Page) => page.getByRole("dialog", { name: "Tap the steps you did" });
  const card = (page: Page, name: string) => sheet(page).getByRole("group", { name: "Your steps" }).getByRole("button", { name });
  const open = async (page: Page) => {
    const flow = page.locator(`${READY} [data-section-id="flow"]`);
    await flow.scrollIntoViewIfNeeded();
    const button = page.getByRole("button", { name: "Mark your steps" });
    // On a phone the flowchart's tools are in the bar at the foot, once it is the part being worked on; beside it on a wide page, in its "More actions" where there is no room.
    await flow.locator(".xp-flow-box").first().click();
    const more = flow.locator(':scope > .xe-tools[data-place="compact"]').getByRole("button", { name: /^More actions for / });
    if (await more.count()) await more.click();
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(sheet(page)).toBeVisible();
    await atRest(page);
  };

  test("by keyboard, each tap one Undo, and Mine is on the public page on that step alone", async ({ page }) => {
    await folderOn(page);
    const { id, url } = await openDoc(page, freshName("marker"), project([]));
    await open(page);
    const [second, last] = [card(page, STEPS[1]!), card(page, STEPS[3]!)];
    await expect(sheet(page).getByRole("group").getByRole("button")).toHaveCount(4);
    await second.focus();
    await page.keyboard.press("Space");
    await expect(second).toHaveAttribute("aria-pressed", "true");
    await expect(second).toHaveAccessibleName(/Mine$/);
    await expect(second).toBeFocused();
    expect(await undoLabel(page)).toBe("mark a step");
    await last.focus();
    await page.keyboard.press("Enter");
    await expect(last).toHaveAttribute("aria-pressed", "true");
    const { violations } = await new AxeBuilder({ page }).include('[data-sheet="steps"]').withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(inWords(violations)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toBeHidden();
    await expect(page.locator(`${READY} [data-mine]`)).toHaveCount(2);

    const mine = async () => (await docNow(page)).flow.flatMap((s) => (s.mine ? [s.step] : []));
    expect(await mine()).toEqual([STEPS[1], STEPS[3]]);
    await page.locator("[data-topbar]").getByRole("button", { name: /^Undo/ }).click();
    expect(await mine()).toEqual([STEPS[1]]);
    await expect(page.locator(`${READY} [data-mine]`)).toHaveCount(1);
    await waitSaved(page, id);

    // Nobody sees it until it is published.
    await page.goto(url);
    await expect(marks(page)).toHaveCount(0);
    await page.goto(`/exhbts/${id}/edit`);
    await page.getByRole("button", { name: "Review and publish" }).click();
    const publish = page.getByRole("dialog", { name: "Review and publish" });
    await publish.getByRole("checkbox", { name: /This is my work/ }).check();
    await publish.getByRole("button", { name: "Publish changes" }).click();
    await expect.poll(async () => (await readStored(page, id)).published?.flow.map((s) => s.mine ?? false)).toEqual([false, true, false, false]);
    await page.goto(url);
    await expect(marks(page)).toHaveCount(1);
    await expect(marks(page)).toHaveText(`${STEPS[1]}Mine`);
  });

  test("marking some of a draft's steps brings the words to check, and all of them takes it away", async ({ page }) => {
    await folderOn(page);
    await openDoc(page, freshName("we"), project([]), { working: project([], { checks: {} }) });
    const toFix = page.locator(`${READY} .xe-fix-button`);
    await expect(toFix).toHaveCount(0);
    await open(page);
    await card(page, STEPS[0]!).click();
    await expect(toFix).toHaveCount(1);
    expect((await docNow(page)).checks).toEqual({ we: true });
    for (const i of [1, 2, 3]) await card(page, STEPS[i]!).click();
    expect((await docNow(page)).checks).toEqual({});
    await expect(toFix).toHaveCount(0);
  });

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
    test("the bar at the foot has it, and the cards are two across and a finger's size", async ({ page }) => {
      await folderOn(page);
      await openDoc(page, freshName("phone"), project([]));
      await open(page);
      const cards = sheet(page).getByRole("group").getByRole("button");
      const boxes = await cards.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => [Math.round(r.left), Math.round(r.top), r.height] as const));
      expect(new Set(boxes.map((b) => b[0])).size).toBe(2);
      for (const b of boxes) expect(b[2]).toBeGreaterThanOrEqual(44);
      await cards.nth(1).tap();
      await expect(cards.nth(1)).toHaveAccessibleName(/Mine$/);
      // A tap moves nothing.
      expect(await cards.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => [Math.round(r.left), Math.round(r.top), r.height] as const))).toEqual(boxes);
    });
  });

  test("the tool is there while the switch is on, and with it off only on a draft that has checks or a project with a mark", async ({ page }) => {
    const tool = page.getByRole("button", { name: "Mark your steps", includeHidden: true });
    for (const [set, doc, there] of [["off", project([]), false], ["quiet", project([]), false], ["on", project([]), true], ["off", project([1]), true], ["off", project([], { checks: {} }), true]] as const) {
      await folderOn(page, set);
      await openDoc(page, freshName("tool"), project([]), { working: doc });
      await page.locator(`${READY} [data-section-id="flow"] .xp-flow-box`).first().click();
      await expect(tool).toHaveCount(there ? 1 : 0);
    }
  });

  test("marks sent for steps that have changed since are refused in their own words", async ({ page }) => {
    await folderOn(page);
    const { id } = await openDoc(page, freshName("changed"), project([]));
    const send = async (steps: string[]) => (await page.request.post("/dev/folder", { data: { mark: { id, steps, mine: [0] } } })).json();
    expect(await send(["Listed every shift", ...STEPS.slice(1)])).toEqual({ ok: false, error: "These steps have changed. Open the project to mark yours." });
    expect((await readStored(page, id)).working.flow.some((s) => s.mine)).toBe(false);
    expect(await send(STEPS)).toEqual({ ok: true });
  });
});
