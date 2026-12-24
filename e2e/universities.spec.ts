import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { AS_IT_WAS } from "./as-it-was";
import { withoutFinish } from "./helpers";

// The universities page before the new one (decision 0051).
test.use({ storageState: AS_IT_WAS });

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"];

/** The universities page with its enquiry form ready: the header's menu marks the page as hydrated. */
async function openForm(page: Page) {
  await page.goto("/universities");
  await expect(page.getByRole("banner").locator("[data-menu][data-menu-ready=true]")).toBeAttached();
  return page.locator("form").filter({ has: page.getByRole("button", { name: "Send enquiry" }) });
}

test.describe("Universities: the enquiry form", () => {
  test("a mistake marks its field and moves the focus there, and nothing typed is lost", async ({ page }) => {
    const form = await openForm(page);
    await form.getByLabel("Your name").fill("Sam Patel");
    await form.getByLabel("Work email").fill("sam.patel-at-leeds");
    await form.getByLabel("University or college").fill("University of Leeds");
    await form.getByLabel("Anything we should know (optional)").fill("About 200 final-year students, from January.");
    await form.getByRole("button", { name: "Send enquiry" }).click();

    const email = form.getByLabel("Work email");
    await expect(email).toHaveAttribute("aria-invalid", "true");
    await expect(email).toHaveAccessibleDescription(/Enter a valid email address\./);
    await expect(email).toBeFocused();
    // What was typed is still there, in every field.
    await expect(email).toHaveValue("sam.patel-at-leeds");
    await expect(form.getByLabel("Your name")).toHaveValue("Sam Patel");
    await expect(form.getByLabel("University or college")).toHaveValue("University of Leeds");
    await expect(form.getByLabel("Anything we should know (optional)")).toHaveValue("About 200 final-year students, from January.");
    // Only the field with the mistake is marked.
    for (const label of ["Your name", "University or college"]) await expect(form.getByLabel(label)).not.toHaveAttribute("aria-invalid", "true");

    // The page with the mistake on it passes the same scan as the rest of the site.
    await withoutFinish(page);
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().endTime === Infinity), undefined, { timeout: 10_000 });
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join("; ")}`)).toEqual([]);
  });

  test("sent empty, the form marks each required field and the focus goes to the first", async ({ page }) => {
    const form = await openForm(page);
    await form.getByRole("button", { name: "Send enquiry" }).click();
    await expect(form.getByLabel("Your name")).toBeFocused();
    for (const label of ["Your name", "Work email", "University or college"]) await expect(form.getByLabel(label)).toHaveAttribute("aria-invalid", "true");
    await expect(form.getByLabel("Anything we should know (optional)")).not.toHaveAttribute("aria-invalid", "true");
  });

  test("the form says what the details are for, and a correct one is thanked", async ({ page }) => {
    const form = await openForm(page);
    await expect(form.getByText("We use these details to reply to you about Exhbt.")).toBeVisible();
    await expect(form.getByRole("link", { name: "privacy policy" })).toHaveAttribute("href", "/legal/privacy");
    await form.getByLabel("Your name").fill("Sam Patel");
    await form.getByLabel("Work email").fill(`careers+${Date.now()}@example.ac.uk`);
    await form.getByLabel("University or college").fill("University of Leeds");
    await form.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Thanks. We’ll be in touch." })).toBeVisible();
  });
});
