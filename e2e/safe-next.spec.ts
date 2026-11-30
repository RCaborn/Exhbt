import { expect, test } from "@playwright/test";
import { landingAfterSignIn } from "../lib/landing";
import { DEFAULT_PORTFOLIO } from "../lib/portfolio-kind";
import { chosenNext } from "../lib/roadmap/chosen";
import { safeNext } from "../lib/safe-next";

// Where a person is sent after signing in (lib/safe-next.ts, used by /auth/callback, /auth/confirm, the login
// forms, the log-in pages that send a logged-in person on, and the development sign-in): only a path on this site,
// never another site, however it is spelt.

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

test("the way back to a chosen roadmap idea is kept whole, its query and fragment included, and stays on this site", () => {
  const idea = { id: "11111111-1111-4111-8111-111111111111", title: "Customer churn dashboard" };
  for (const next of [chosenNext(idea, { roadmapId: "00000000-0000-4000-8000-000000000000" }), chosenNext(idea, { saved: true })]) {
    expect(safeNext(next, "/fallback"), next).toBe(next);
    expect(lands(safeNext(next, "/fallback")), next).toBe(ORIGIN);
  }
});

test("a link from our emails that doesn't verify never sends anyone off the site, logged in or not", async ({ page }) => {
  const stale = `/auth/confirm?${new URLSearchParams({ token_hash: "x", type: "magiclink", next: "//evil.example/x" })}`;
  const landing = landingAfterSignIn("log-in", DEFAULT_PORTFOLIO, true);
  const go = async () => {
    const res = await page.request.get(stale, { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    return new URL(res.headers()["location"]!, "http://localhost");
  };
  // Logged out: Log in, with the next made safe.
  const out = await go();
  expect([out.hostname, out.pathname, out.searchParams.get("error"), out.searchParams.get("next")]).toEqual(["localhost", "/login", "link", landing]);
  // Logged in: on, but to this site's landing, not the other site.
  await page.goto(`/auth/dev?email=${encodeURIComponent(`safe+${Date.now()}@example.com`)}&next=/account`);
  const on = await go();
  expect([on.hostname, on.pathname + on.search]).toEqual(["localhost", landing]);
});
