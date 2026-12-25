import { defineConfig, devices } from "@playwright/test";
import { liveParts } from "./e2e/live-vars";

// E2E_PORT lets several suites run side by side (parallel agents, worktrees).
const PORT = Number(process.env.E2E_PORT) || 3200;

/**
 * The parts that can be switched (decision 0054) are here what they are on the live site: wrangler.jsonc says, for the server
 * and for the tests that ask. A test of what a part replaced switches it off in its own browser (e2e/as-it-was.ts). One given
 * on the command line wins: EXHBT_HOME=off npx playwright test.
 */
for (const [part, set] of Object.entries(liveParts())) process.env[part] ??= set;

/**
 * E2E_BUILT=1 (`npm run test:e2e:built`, and CI) tests a finished build of the site: `next build` with the tests' own settings
 * (next.config.ts), then `next start`. The development server is quicker to start for one spec, and stays the default. For the
 * whole suite the build is quicker, since no page is compiled while a test waits, and it is closer to the live site: on 23 Dec 2026 a
 * fault that lost people's last change went live with every test green, because a development server hides that kind.
 * npm names the script it is running, so the script needs no setting of its own (Windows would write one differently).
 */
const BUILT = process.env.E2E_BUILT === "1" || process.env.npm_lifecycle_event === "test:e2e:built";

/*
 * Safari's engine (WebKit), for the edit-on-page editor's own specs and nothing else. The three projects are
 * listed only when E2E_WEBKIT is set, so a plain `playwright test`, and CI's e2e jobs, are the four
 * projects below and nothing more. .github/workflows/webkit.yml sets E2E_WEBKIT=1 on a runner that installs
 * WebKit. E2E_WEBKIT=chromium runs the same three projects (their sizes, pixel ratios and user agents) on
 * Chromium, for a machine with no WebKit: a test that fails there too fails on the size, not on the engine.
 *  - `safari`: Playwright's "Desktop Safari" at the desktop project's 1440 by 900, on the desktop project's editor specs,
 *    e2e/your-way.spec.ts: the bar that comes to words selected with a mouse, which WebKit had never run (26 Nov:
 *    its Link lost a finding's words in Safari), and e2e/phase2-draft-tools.spec.ts: an AI draft's menus and rewrite
 *    forms, which a press on the page and Escape close (27 Nov: the frame round the editor took the focus from them,
 *    components/exhbt-editor/focus.ts), the one test in e2e/motion.spec.ts tagged @safari: with reduced motion
 *    asked for, nothing moves when a look is chosen on Home or After is pressed on the radar (decision 0035), and the
 *    two in e2e/example-parts.spec.ts tagged @safari: the outline sits on the part pointed to through Home's zoom, and
 *    the example exhbt is whole in print, under reduced motion, with its end on the screen and once past (0036), the
 *    one in e2e/shell.spec.ts tagged @safari: the public bar's own links never move the page (0043), the two in
 *    e2e/steady.spec.ts tagged @safari: once our typefaces are here, the letters that stood in for them are never used, and the
 *    roadmap's first question stays put as its scripts run, e2e/nudge.spec.ts: a page that has arrived is shown, and the start's
 *    screens and the whole walk through it (0045), which every new student meets.
 *  - `iphone`: Playwright's "iPhone 14" (390 by 664, a touch screen), on the touch project's specs, and the same two of the start.
 *  - `ipad`: Playwright's "iPad (gen 7)" (810 by 1080, a touch screen), on the tablet project's spec.
 * The first two also run e2e/*.webkit.ts: the tests of what only Safari does, which no other project's pattern matches.
 * Each test is its own shard unit there (fullyParallel, still one worker), so a long spec splits across shards.
 * WebKit on Linux is not Safari on an iPhone: docs/briefs/edit-on-page/r3-notes-from-earlier-agents.md says
 * what it can and cannot show.
 */
const WEBKIT = process.env.E2E_WEBKIT;
// A Chromium path (PW_CHROMIUM_PATH, below) is never handed to WebKit.
const engine = WEBKIT === "chromium" ? { browserName: "chromium" as const } : { launchOptions: {} };
/** The tests the WebKit projects leave out, by name, each with its reason; nothing else is skipped there. */
const NOT_ON_WEBKIT: [name: RegExp, why: string][] = [
  [
    /the page scrolls itself with the pointer still near the bottom edge and near the top edge/,
    "Open, not flaky. On WebKit the page scrolls down under a carried section, then does not scroll back up near the top edge: 4 tries of 4 in the third run (24 Nov), after passing in the first two. Cause not found; Chromium passes. Take this line out to see it.",
  ],
];
/** The tests left out only under Safari's rule about the focus (E2E_FOCUS=safari), each with its reason. They still run on WebKit without the rule. */
const NOT_UNDER_SAFARI_FOCUS: [name: RegExp, why: string][] = [];
const LEFT_OUT = [...NOT_ON_WEBKIT, ...(process.env.E2E_FOCUS === "safari" ? NOT_UNDER_SAFARI_FOCUS : [])].map(([name]) => name);
const ONLY_WEBKIT = /[\\/][a-z-]+\.webkit\.ts$/;
/** e2e/motion.spec.ts, example-parts.spec.ts, shell.spec.ts, steady.spec.ts and nudge.spec.ts on Safari's engine: only their tests tagged @safari (a test's tags end the title it is matched by). */
const MOTION = /[\\/](motion|example-parts|shell|steady|nudge)\.spec\.ts$/;
const MOTION_UNTAGGED = /(motion|example-parts|shell|steady|nudge)\.spec\.ts (?!.*@safari\b)/;
/*
 * The one-page portfolio editor's specs (decision 0031; docs/briefs/portfolio-first). Its phone specs (the editor's,
 * and the job links' phone case, e2e/portfolio-joblinks-phone.spec.ts) run only on the phones; its arranging spec
 * with a mouse and by touch; and on Safari's engine at 1440, the four that type, drag and open the bar's parts, and
 * the job links' spec (e2e/portfolio-joblinks.spec.ts: a link's page typed in, dragged, copied and left). Every other
 * portfolio spec runs on `desktop` only.
 */
const PORTFOLIO_PHONE = /[\\/]portfolio-(joblinks-)?phone\.spec\.ts$/;
const PORTFOLIO_TOUCH = /[\\/]portfolio-(arrange|phone|joblinks-phone|sheet-focus)\.spec\.ts$/; // and where the focus goes as a sheet closes, by touch
const PORTFOLIO_SAFARI = /[\\/]portfolio-(core|arrange|bar|editor|sheet-focus|leaving|joblinks)\.spec\.ts$/; // and the focus, leaving and job links' specs: seven
/** The start's screens, and the walk from a name to a page with a project on it (decision 0045): on `desktop`, `safari` and `iphone`. */
const START = /[\\/]start-(screens|walk)\.spec\.ts$/;
/** The ways into an account a new person meets (e2e/ways-in.spec.ts): on `desktop`, and by touch on `touch`, a phone's width. */
const WAYS_IN = /[\\/]ways-in\.spec\.ts$/;
/** Trying a new look on (decision 0055): with a mouse and the keyboard on `desktop` and `safari`, and with a finger on the phones. */
const REFRESH = /[\\/]refresh\.spec\.ts$/;
const REFRESH_PHONE = /[\\/]refresh-phone\.spec\.ts$/;
/** When a job link was opened (decision 0059): the page's own script does the counting, so it is tried on `desktop` and `safari`. */
const OPENED = /[\\/]opened\.spec\.ts$/;
const webkitProjects = [
  { name: "safari", fullyParallel: true, use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 }, ...engine }, testMatch: [/[\\/]editor-[a-z-]+\.spec\.ts$/, /[\\/]your-way\.spec\.ts$/, /[\\/]phase2-draft-tools\.spec\.ts$/, PORTFOLIO_SAFARI, MOTION, START, REFRESH, OPENED, ONLY_WEBKIT], testIgnore: /editor-(phone|tablet)\.spec\.ts/, grepInvert: [...LEFT_OUT, MOTION_UNTAGGED] },
  { name: "iphone", fullyParallel: true, use: { ...devices["iPhone 14"], ...engine }, testMatch: [/editor-(drag|flow|phone|figures)\.spec\.ts/, PORTFOLIO_TOUCH, START, REFRESH_PHONE, ONLY_WEBKIT], grepInvert: LEFT_OUT },
  { name: "ipad", fullyParallel: true, use: { ...devices["iPad (gen 7)"], ...engine }, testMatch: /editor-tablet\.spec\.ts/, grepInvert: LEFT_OUT },
];

/**
 * End-to-end tests run against the development server, or a finished build (E2E_BUILT, above), with no external
 * services: in-memory store, placeholder AI roadmap, and the dev email outbox.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    // In environments with a preinstalled Chromium (e.g. Claude Code cloud), point at it.
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  // The edit-on-page editor's drag and flowchart specs run with a mouse and by touch; its phone and
  // tablet specs only on their own devices (docs/briefs/edit-on-page/README.md).
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, testIgnore: [/editor-(phone|tablet)\.spec\.ts/, PORTFOLIO_PHONE, REFRESH_PHONE] },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /responsive\.spec\.ts/ },
    { name: "touch", use: { ...devices["Pixel 7"] }, testMatch: [/editor-(drag|flow|phone|figures)\.spec\.ts/, PORTFOLIO_TOUCH, WAYS_IN, REFRESH_PHONE] },
    { name: "tablet", use: { browserName: "chromium", viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, testMatch: /editor-tablet\.spec\.ts/ },
    ...(WEBKIT ? webkitProjects : []),
  ],
  webServer: {
    // A connection a test has left idle stays open: by default the server closes it after five seconds, and a request that
    // sets off in that instant fails with ECONNRESET.
    command: BUILT ? `node scripts/check-parts.mjs .next-e2e --build npx next build --no-mangling && npx next start -p ${PORT} --keepAliveTimeout 120000` : `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: BUILT ? 900_000 : 180_000,
    // A fresh server per run: the in-memory store (and its rate limits) starts empty.
    reuseExistingServer: false,
    // The suite builds many roadmaps from one address, more than the production per-connection cap.
    env: { ...(BUILT ? { EXHBT_TEST_BUILD: "1" } : {}), NEXT_TELEMETRY_DISABLED: "1", NEXT_DIST_DIR: ".next-e2e", EXHBT_PER_IP_PER_DAY: "100", EXHBT_PV_PER_MINUTE: "100000", EXHBT_OPENED_PER_MINUTE: "100000", EXHBT_LOGINS_PER_HOUR: "100",
      STRIPE_SECRET_KEY: "sk_test_dummy", STRIPE_WEBHOOK_SECRET: "whsec_test", STRIPE_PRICE_PREMIUM: "price_test_premium", STRIPE_PRICE_MAX: "price_test_max",
      // The suite tests the edit-on-page editor, which is the live site's default (DEFAULT_EDITOR in lib/editor-kind.ts),
      // and keeps it whatever the default says. e2e/editor-admin-switch.spec.ts tests the classic editor for everyone, per browser.
      EXHBT_EDITOR: "page",
      // "Use a link" on job links may read this server's own /dev/listing page (never in production).
      // Referrals are off in production; this turns them on here, with the Stripe credit recorded, not sent (lib/referrals.ts).
      EXHBT_REFERRALS_TEST: "1",
      // Deleting an account cancels a paid plan through a recorded stand-in, not Stripe (lib/account-delete.ts; never in production).
      EXHBT_STRIPE_CANCEL_TEST: "1",
      EXHBT_LISTING_TEST_ORIGIN: `http://localhost:${PORT}` },
  },
});
