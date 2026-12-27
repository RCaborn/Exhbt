import { defineConfig, devices } from "@playwright/test";
import { liveParts } from "./e2e/live-vars";

/*
 * The portfolio editor's Back tests, and the founders' preview of the new public pages, on a production build:
 * `next build`, then `next start`, with the stand-in store and no database (EXHBT_ALLOW_MEMORY_STORE, which matters only when Supabase is not configured; with it,
 * /auth/dev signs a person in as it does in development). Run with:
 *
 *   npx playwright test -c playwright.prod.config.ts
 *
 * It builds first (a few minutes), into `.next`: the development tests' server builds into `.next-e2e`. Two servers then run
 * from that one build. The first has none of the switches set. The second has the live site's own, read from wrangler.jsonc,
 * for e2e/live-switches.spec.ts.
 * Only the tests that need nothing of development's run here: no /dev route and no development handle.
 * E2E_PROD tells the e2e helpers (e2e/portfolio-editor.ts) that this is the run.
 */
process.env.E2E_PROD = "1";
// A secret for this run's cookies only: production refuses to start without one. The tests sign a founder's pass with it.
process.env.EXHBT_COOKIE_SECRET = "e2e-production-run-only-not-a-real-secret-0123456789";
const PORT = Number(process.env.E2E_PROD_PORT) || 3210;
const LIVE_PORT = PORT + 1;
const desktop = { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } };
const env = {
  NEXT_TELEMETRY_DISABLED: "1",
  EXHBT_PHASE2: "1",
  EXHBT_PORTFOLIO: "page",
  EXHBT_ALLOW_MEMORY_STORE: "1",
  EXHBT_COOKIE_SECRET: process.env.EXHBT_COOKIE_SECRET,
  STRIPE_SECRET_KEY: "sk_test_dummy",
  STRIPE_WEBHOOK_SECRET: "whsec_test",
  STRIPE_PRICE_PREMIUM: "price_test_premium",
  STRIPE_PRICE_MAX: "price_test_max",
};

export default defineConfig({
  testDir: "./e2e",
  grep: /with nothing of development's/,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: { trace: "retain-on-failure" },
  projects: [
    { name: "desktop", testMatch: /(portfolio-core|front-preview)\.spec\.ts$/, use: { ...desktop, baseURL: `http://localhost:${PORT}` } },
    { name: "live", testMatch: /live-switches\.spec\.ts$/, use: { ...desktop, baseURL: `http://localhost:${LIVE_PORT}` } },
  ],
  // Started one after the other, so the second finds the first one's build.
  webServer: [
    { command: `node scripts/check-parts.mjs .next --build npx next build && npx next start -p ${PORT}`, url: `http://localhost:${PORT}`, timeout: 600_000, reuseExistingServer: false, env },
    { command: `npx next start -p ${LIVE_PORT}`, url: `http://localhost:${LIVE_PORT}`, timeout: 60_000, reuseExistingServer: false, env: { ...env, ...liveParts() } },
  ],
});
