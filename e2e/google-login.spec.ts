import { expect, test } from "@playwright/test";
import { googleLoginReady } from "../lib/google-login";

// The log-in pages offer Google only when the browser's own build has both public Supabase values (lib/google-login.ts,
// app/(app)/login/GoogleOrEmail.tsx). The e2e server is built without them, and setting them would switch it to
// Supabase, so the shown case is tested through the decision itself.

test("Google is offered only when the browser's build has both public Supabase values", () => {
  expect(googleLoginReady("https://project.supabase.co", "public-anon-key")).toBe(true);
  expect(googleLoginReady("https://project.supabase.co", undefined)).toBe(false);
  expect(googleLoginReady(undefined, "public-anon-key")).toBe(false);
  expect(googleLoginReady("", "")).toBe(false);
});

test("without them, neither log-in page shows Google or the divider under it, once the page has loaded", async ({ page }) => {
  for (const path of ["/login", "/login/new"]) {
    await page.goto(path);
    // The browser decides after it has taken over the page; the forms say when that is.
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await expect(page.getByRole("button", { name: "Continue with Google" }), path).toHaveCount(0);
    await expect(page.getByText("or", { exact: true }), path).toHaveCount(0);
  }
});
