import { JOB_CANVAS, choosePage, expect, jobSheet, openEditor, pickFrame, pickTitles, picker, rail, test, waitSaved } from "./portfolio-editor";
import { NORTHFIELD, QUEUE, ROTA, SURVEY, reloadOn, withLinks } from "./fixtures/job-links";

// Job links in the one-page editor on a phone (decision 0031, "On a phone"): the picker at the top in place of the rail,
// and a pick's one More. It runs on the phones' own devices, from the projects that match it in playwright.config.ts:
// `touch` (Playwright's Pixel 7) and, on Safari's engine, `iphone` (its iPhone 14). The rest of the job links' cases are
// e2e/portfolio-joblinks.spec.ts.

test.describe("On a phone", () => {
  test("the picker at the top opens the pages in a sheet; a pick's More moves it or takes it out, with the one-tap Undo", async ({ page }) => {
    test.slow();
    await openEditor(page, withLinks("phone"));
    await expect(rail(page)).toBeHidden();
    await expect(picker(page)).toHaveAccessibleName("Choose a page: Your portfolio");
    await picker(page).click();
    await expect(jobSheet(page).getByRole("listitem").first()).toHaveAttribute("aria-current", "true");
    await jobSheet(page).getByRole("button", { name: new RegExp(`^${NORTHFIELD}`) }).click();
    await expect(jobSheet(page)).toBeHidden();
    await expect(page.locator(JOB_CANVAS)).toBeVisible();
    await expect(picker(page)).toHaveAccessibleName(`Choose a page: ${NORTHFIELD}`);

    // A pick's More, at 44px, opens its actions in a sheet: Move up is off on the first, with why.
    const more = pickFrame(page, QUEUE).getByRole("button", { name: `More for ${QUEUE}` });
    expect((await more.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await more.click();
    const actions = page.locator("[data-item-actions]");
    await expect(actions.locator('[data-action="up"]')).toHaveAttribute("data-off", "true");
    await actions.getByRole("button", { name: `Move ${QUEUE} down` }).click();
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    await pickFrame(page, QUEUE).getByRole("button", { name: `More for ${QUEUE}` }).click();
    await page.locator("[data-item-actions]").getByRole("button", { name: `Take out ${QUEUE}` }).click();
    expect(await pickTitles(page)).toEqual([SURVEY, ROTA]);
    // The one-tap Undo, named for what it undoes.
    await page.getByRole("button", { name: `Undo: took out ${QUEUE}` }).click();
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    await waitSaved(page);
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);

    await choosePage(page, "Your portfolio");
    await expect(picker(page)).toHaveAccessibleName("Choose a page: Your portfolio");
  });
});
