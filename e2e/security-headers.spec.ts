import { expect, test, type APIResponse, type Response } from "@playwright/test";

// Every response carries the security headers set in next.config.ts (audit L24 and P25), and none says what the
// server runs. On the live site, scripts and public files come from the Worker's static assets, which next.config.ts
// may not reach: check those there after a deploy.

const EXPECTED: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=31536000",
  "x-frame-options": "SAMEORIGIN",
};

test("pages, API answers, files and a missing page carry the security headers, and no X-Powered-By", async ({ page, request }) => {
  const home = await page.goto("/");
  const script = await page.evaluate(() => document.querySelector<HTMLScriptElement>('script[src*="/_next/static/"]')?.getAttribute("src") ?? "");
  expect(script).not.toBe("");
  const answers: [what: string, res: Response | APIResponse | null][] = [
    ["the home page", home],
    ["a marketing page", await request.get("/pricing")],
    ["an API answer (logged out)", await request.get("/api/account/export")],
    ["robots.txt", await request.get("/robots.txt")],
    ["a public file", await request.get("/brand/exhbt-mark.png")],
    ["a framework script", await request.get(script)],
    ["a missing page", await request.get("/no-such-page-here")],
  ];
  for (const [what, res] of answers) {
    expect(res, what).not.toBeNull();
    const headers = res!.headers();
    for (const [name, value] of Object.entries(EXPECTED)) expect(headers[name], `${what}: ${name}`).toBe(value);
    expect(headers["x-powered-by"], `${what}: x-powered-by`).toBeUndefined();
  }
  // The preview's own header still comes with them (e2e/preview.spec.ts).
  if (process.env.EXHBT_PUBLIC !== "1") expect(home!.headers()["x-robots-tag"]).toContain("noindex");
});
