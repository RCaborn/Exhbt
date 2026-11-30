import { expect, test } from "@playwright/test";
import { safeNext } from "../lib/safe-next";

// Where a person is sent after signing in (lib/safe-next.ts, used by /auth/callback, /auth/confirm, the login
// forms and the development sign-in): only a path on this site, never another site, however it is spelt.

const ORIGIN = "https://exhbt.co.uk";
/** Where a browser would go if sent to `to` from this site. */
const lands = (to: string) => new URL(to, ORIGIN).origin;

test("a path on this site is kept as it is, query and hash included", () => {
  for (const ok of ["/portfolio?x=1#y", "/portfolio", "/exhbts/new?into=abc", "/", "/p/maya/lunch-queue"]) expect(safeNext(ok, "/fallback"), ok).toBe(ok);
});

test("another site, however it is spelt, gives the fallback", () => {
  for (const bad of ["/\\evil.com", "/\\evil.com/x", "//evil.com", "//evil.com/x", "\\\\evil.com", "https://evil.com", "evil.com", "/\t/evil.com", "/\n/evil.com", "/\u0000evil", ""]) {
    expect(safeNext(bad, "/fallback"), JSON.stringify(bad)).toBe("/fallback");
  }
  expect(safeNext(null, "/fallback")).toBe("/fallback");
  expect(safeNext(undefined)).toBe("/roadmap");
});

test("whatever it keeps stays on this site, an escaped backslash included", () => {
  for (const next of ["/%5Cevil.com", "/%5C%5Cevil.com", "/%2F%2Fevil.com", "/portfolio?next=//evil.com", "/\\evil.com", "//evil.com"]) {
    expect(lands(safeNext(next, "/fallback")), JSON.stringify(next)).toBe(ORIGIN);
  }
});

test("a next given twice (?next=/a&next=/b) arrives as a list: the first one counts, checked like any other", () => {
  expect(safeNext(["/portfolio", "/exhbts"], "/fallback")).toBe("/portfolio");
  expect(safeNext(["//evil.com", "/portfolio"], "/fallback")).toBe("/fallback");
  expect(safeNext(["/\\evil.com"], "/fallback")).toBe("/fallback");
  expect(safeNext([], "/fallback")).toBe("/fallback");
});

test("a page that reads next opens when it is given twice, and keeps the first", async ({ page }) => {
  // Before, the list reached safeNext, which threw, and the page failed (the 30 Nov review of the ways in).
  const res = await page.goto("/check-email?email=x%40example.com&kind=confirm&next=%2Fportfolio&next=%2F%2Fevil.com");
  expect(res?.status()).toBe(200);
  const href = await page.getByRole("link", { name: "Use a different address" }).getAttribute("href");
  expect(new URL(href!, ORIGIN).searchParams.get("next")).toBe("/portfolio");
});
