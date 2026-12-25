import { expect, test } from "@playwright/test";
import { JOB_LINKS_LIVE } from "../lib/entitlements";
import { demoExhbts, demoNotes, demoOwner } from "../lib/exhbt";
import { AS_IT_WAS } from "./as-it-was";

// The guide before the new public pages (decision 0051).
test.use({ storageState: AS_IT_WAS });

/**
 * The employer guide, where every "Checked by exhbt" link lands (audit H2, Y3, H13, H16): its example is today's
 * exhbt page, with what in it is real and what is made up said above it and beside its ticks (decision 0038), and the
 * words say what each tick rests on and what an exhbt doesn't tell you.
 */
test("the employer guide draws today's exhbt page and says what the checks mean", async ({ page }) => {
  await page.goto("/how-to-read-an-exhbt");

  // One example, drawn by the real page (ProjectView), not the old card with its catalogue number.
  await expect(page.locator("[data-exhbt-page]")).toHaveCount(1);
  await expect(page.locator("[data-exhbt-page]").getByRole("heading", { level: 2, name: demoExhbts[0]!.doc.title })).toBeVisible();
  await expect(page.getByText(/EX·\d/)).toHaveCount(0);
  await expect(page.getByText(`The example below is one project from an exhbt. ${demoOwner.name} is real, but the project, its numbers and its checks are made up`)).toBeVisible();
  await expect(page.locator("[data-exhbt-page] [data-checks-note]")).toHaveText(demoNotes.ticks);

  // What each tick rests on.
  const checks = page.locator("#checks");
  await expect(checks).toContainText("“This is my work, and the numbers are true”");
  await expect(checks).toContainText("Exhbt doesn’t check what it contains");
  await expect(checks).toContainText("the day it was last published");

  // And what the checks don't tell you.
  await expect(page.getByText("Exhbt does not check who the author is. The name is the one they gave us.")).toBeVisible();
  await expect(page.getByText(/a draft our AI wrote from the author.s files/)).toBeVisible();
  if (JOB_LINKS_LIVE) await expect(page.getByText(/why it fits is written by Exhbt, usually by our AI, not by the candidate/)).toBeVisible();
  // Nothing about an originality check, which isn't built.
  await expect(page.getByText(/originality/i)).toHaveCount(0);
});
