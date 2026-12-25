import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ENTITLEMENTS } from "../lib/entitlements";
import { chartsOf, findingsOf, LIMITS, safeHref, suggestionsFor, text, validateForPublish, wordCount, type ExhbtDoc, type RichText } from "../lib/exhbt/blocks";
import { sampleDocs } from "../lib/exhbt/sample";
import { APP_HOST, MARKETING_HOST, appRootRedirectUrl, canonicalRedirectUrl, otherHostUrl, parseHost, requestOrigin, toolRedirectUrl, usernameClaimProblem, usernameProblem } from "../lib/hosts";
import { canCreateExhbt, canMakeJobLinks, canPublish, visibleOnPortfolio } from "../lib/plan-rules";
import type { ExhbtRecord } from "../lib/store";

// Phase 2: the exhbt block model, hosts, plan rules, and the public portfolio pages
// (seeded with fictional work by app/dev/portfolio). Figures come from lib/entitlements.ts.
//
// Username redirects (claimUsername keeping the old name for 30 days) aren't covered here:
// lib/store.ts is server-only, so a Playwright test can't import it, and there is no HTTP
// route that renames a username yet.

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const [GP, LIBRARY] = sampleDocs as [ExhbtDoc, ExhbtDoc];

const doc = (patch: Partial<ExhbtDoc>): ExhbtDoc => ({ ...structuredClone(GP), ...patch });
/** GP with its findings bullets replaced (the findings section is the first, decision 0015). */
const withFindings = (items: RichText[], patch: Partial<ExhbtDoc> = {}): ExhbtDoc =>
  doc({ sections: GP.sections.map((s) => (s.kind === "findings" ? { ...s, items } : s)), ...patch });
const paths = (d: ExhbtDoc) => validateForPublish(d).map((i) => i.path);
/** The test server's address on a name.localhost host (Chromium resolves *.localhost to loopback). */
const on = (baseURL: string | undefined, name: string) => (baseURL ?? "").replace("//localhost", `//${name}.localhost`);
const nWords = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ");

test.describe("Exhbt blocks", () => {
  test("the sample exhbts can be published", () => {
    for (const d of sampleDocs) expect(validateForPublish(d)).toEqual([]);
  });

  test("publishing points at the block that breaks a limit", () => {
    expect(paths(doc({ title: "" }))).toEqual(["title"]);
    expect(paths(doc({ title: "x".repeat(LIMITS.titleChars + 1) }))).toEqual(["title"]);
    // Fewer boxes than most flowcharts have is a suggestion since decision 0032; more than the most there may be still stops publishing.
    expect(paths(doc({ flow: GP.flow.slice(0, LIMITS.flow.min - 1) }))).toEqual([]);
    expect(suggestionsFor(doc({ flow: GP.flow.slice(0, LIMITS.flow.min - 1) })).map((i) => i.path)).toEqual(["flow"]);
    expect(paths(doc({ flow: Array.from({ length: LIMITS.flow.max + 1 }, () => ({ step: "A box" })) }))).toEqual(["flow"]);
    expect(paths(withFindings(Array.from({ length: LIMITS.findings.max + 1 }, () => text("A short finding."))))).toEqual(["sections.0.items"]);
    expect(paths(withFindings([[{ t: "Report", href: "http://example.com/report" }], text("Another finding.")]))).toEqual(["sections.0.items.0"]);
    expect(paths(doc({ gap: [{ t: "A question", href: "javascript:alert(1)" }] }))).toEqual(["gap"]);
    expect(paths(doc({ sections: [...GP.sections, { id: "image-1", kind: "image", fileId: "f1", alt: " ", caption: [] }] }))).toEqual(["sections.2.alt"]);
    expect(paths(doc({ evidence: { kind: "link", href: "http://example.com/work", label: "The work" } }))).toEqual(["evidence"]);
  });

  test("the whole exhbt has a word limit, however its words are spread", () => {
    // Four 20-word findings and a 40-word context line (each part's cap until decision 0030), and six full boxes: over 200 in all.
    const long = withFindings(
      Array.from({ length: LIMITS.findings.max }, () => text(nWords(20))),
      {
        title: "Total words",
        gap: text(nWords(40)),
        flow: Array.from({ length: LIMITS.flow.max }, () => ({ step: nWords(LIMITS.flow.stepWords), detail: nWords(LIMITS.flow.detailWords) })),
        evidence: undefined,
      },
    );
    expect(wordCount(long)).toBeGreaterThan(LIMITS.totalWords);
    expect(paths(long)).toEqual([""]);
  });

  test("the word count covers everything on the page except alt text", () => {
    const d: ExhbtDoc = {
      ...doc({}),
      title: "One two",
      context: "",
      skills: [],
      headline: undefined,
      gap: [{ t: "three " }, { t: "four", b: true }],
      flow: [{ step: "five six", detail: "seven" }, { step: "eight" }, { step: "nine" }],
      sections: [
        { id: "findings", kind: "findings", items: [text("ten eleven"), text("twelve")] },
        { id: "image-1", kind: "image", fileId: "f1", alt: "not counted at all", caption: text("thirteen fourteen") },
      ],
      evidence: { kind: "link", href: "https://example.com/x", label: "fifteen" },
    };
    expect(wordCount(d)).toBe(15);
    // Header, skills and headline count (Rory, 12 Nov 2026: the cap covers everything).
    expect(wordCount({ ...d, context: "a b", skills: ["Python", "Regression analysis"], headline: { value: "−18%", label: "missed appointments" } })).toBe(15 + 2 + 3 + 3);
    // So do graph titles and labels.
    const chart = { kind: "beforeAfter" as const, title: "Missed appointments", beforeLabel: "Before", afterLabel: "After change", lowerIsBetter: true, rows: [{ label: "All patients", before: 1, after: 2 }] };
    expect(wordCount({ ...d, sections: [...d.sections, { id: "graph-1", kind: "graph", chart }] })).toBe(15 + 2 + 1 + 2 + 2);
  });

  test("links must be https", () => {
    expect(safeHref("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    for (const bad of ["http://example.com", "javascript:alert(1)", "data:text/html,<b>hi</b>", "not a link", "", undefined]) {
      expect(safeHref(bad)).toBeNull();
    }
  });
});

test.describe("Hosts", () => {
  test("each host is marketing, the app, a portfolio, or unknown", () => {
    const cases: [string, ReturnType<typeof parseHost>][] = [
      ["exhbt.co.uk", { kind: "marketing" }],
      ["www.exhbt.co.uk", { kind: "marketing" }],
      ["app.exhbt.co.uk", { kind: "app" }],
      ["alex.exhbt.co.uk", { kind: "portfolio", username: "alex" }],
      ["ALEX.exhbt.co.uk:443", { kind: "portfolio", username: "alex" }],
      ["alex.localhost:3200", { kind: "portfolio", username: "alex" }],
      ["localhost:3200", { kind: "marketing" }],
      ["something.workers.dev", { kind: "marketing" }],
      ["www.localhost", { kind: "marketing" }],
      ["app.localhost", { kind: "app" }],
      ["a.b.exhbt.co.uk", { kind: "unknown" }],
      ["admin.exhbt.co.uk", { kind: "unknown" }],
      // Refused when claimed, never routed away from: someone may already hold it (CLAIM_RESERVED_USERNAMES).
      ["amara.exhbt.co.uk", { kind: "portfolio", username: "amara" }],
      ["-bad.exhbt.co.uk", { kind: "unknown" }],
    ];
    for (const [host, kind] of cases) expect(parseHost(host), host).toEqual(kind);
    expect(parseHost(null)).toEqual({ kind: "marketing" });
  });

  test("a checkout return URL uses one host and https on a real domain", () => {
    expect(requestOrigin("app.exhbt.co.uk", "https", true)).toBe("https://app.exhbt.co.uk");
    expect(requestOrigin("app.exhbt.co.uk, app.exhbt.co.uk", null, true)).toBe("https://app.exhbt.co.uk");
    expect(requestOrigin("www.exhbt.co.uk", "https", true)).toBe(`https://${APP_HOST}`);
    expect(requestOrigin("localhost:3200", null, true)).toBe("http://localhost:3200");
    expect(requestOrigin("alex.localhost:3200", "http", true)).toBe("http://alex.localhost:3200");
  });

  test("www and the apex send sign-in and the builder to the app host", () => {
    const go = (host: string, path: string, search = "") => toolRedirectUrl(host, path, search, true);
    for (const host of ["www.exhbt.co.uk", "exhbt.co.uk", "WWW.exhbt.co.uk:443"]) {
      expect(go(host, "/login"), host).toBe(`https://${APP_HOST}/login`);
      expect(go(host, "/roadmap/new", "?role=analyst"), host).toBe(`https://${APP_HOST}/roadmap/new?role=analyst`);
      expect(go(host, "/auth/confirm", "?token_hash=abc"), host).toBe(`https://${APP_HOST}/auth/confirm?token_hash=abc`);
    }
    for (const host of ["localhost:3200", "something.workers.dev", "app.exhbt.co.uk", "alex.exhbt.co.uk"]) {
      expect(go(host, "/login"), host).toBeNull();
    }
    expect(go("www.exhbt.co.uk", "/pricing")).toBeNull();
    expect(go("www.exhbt.co.uk", "/account")).toBe(`https://${APP_HOST}/account`);
    expect(go("www.exhbt.co.uk", "/exhbts")).toBe(`https://${APP_HOST}/exhbts`);
    expect(go("www.exhbt.co.uk", "/portfolio")).toBe(`https://${APP_HOST}/portfolio`);
    expect(go("www.exhbt.co.uk", "/job-links")).toBe(`https://${APP_HOST}/job-links`);
    expect(go("www.exhbt.co.uk", "/job-links/new")).toBe(`https://${APP_HOST}/job-links/new`);
    expect(go("www.exhbt.co.uk", "/team/accept", "?token=abc")).toBe(`https://${APP_HOST}/team/accept?token=abc`);
    expect(go("www.exhbt.co.uk", "/start")).toBeNull();
  });

  test("the app host's front page is the information site", async ({ request }) => {
    const go = (host: string, path: string, search = "") => appRootRedirectUrl(host, path, search, true);
    expect(go("app.exhbt.co.uk", "/")).toBe(`https://${MARKETING_HOST}/`);
    expect(go("app.exhbt.co.uk", "/", "?from=mark")).toBe(`https://${MARKETING_HOST}/?from=mark`);
    expect(go("APP.exhbt.co.uk:443", "/")).toBe(`https://${MARKETING_HOST}/`);
    for (const path of ["/pricing", "/exhbts", "/account", "/login"]) {
      expect(go("app.exhbt.co.uk", path), path).toBeNull();
    }
    for (const host of ["www.exhbt.co.uk", "exhbt.co.uk", "alex.exhbt.co.uk", "localhost:3200", "something.workers.dev"]) {
      expect(go(host, "/"), host).toBeNull();
    }
    expect(appRootRedirectUrl("app.exhbt.co.uk", "/")).toBeNull();

    const home = await request.get("/", { headers: { host: "app.exhbt.co.uk" }, maxRedirects: 0 });
    expect(home.status()).toBe(200);
  });

  test("a link pressed in the browser goes where those two would send it, and Next opens every other", () => {
    const www = `https://${MARKETING_HOST}`;
    const app = `https://${APP_HOST}`;
    const press = (page: string, href: string) => otherHostUrl(new URL(page), href);
    expect(press(`${www}/`, "/login")).toBe(`${app}/login`);
    expect(press(`${www}/pricing`, "/roadmap/new?role=analyst#cv")).toBe(`${app}/roadmap/new?role=analyst#cv`);
    expect(press(`${www}/pricing`, `${www}/account/billing`)).toBe(`${app}/account/billing`);
    expect(press(`${app}/login`, "/")).toBe(`${www}/`);
    // The start, whose switch a browser can't read. www never has the page.
    expect(press(`${www}/`, "/build")).toBe(`${app}/build`);
    expect(press(`${app}/portfolio`, "/build")).toBeNull();
    // A page this host has, another site, and the hosts that serve everything.
    for (const [page, href] of [
      [`${www}/`, "/pricing"],
      [`${www}/`, "/"],
      [`${www}/pricing`, "#max"],
      [`${app}/exhbts`, "/portfolio"],
      [`${app}/login`, "/legal/privacy"],
      [`${app}/login`, "#main"],
      [`${www}/`, "https://www.linkedin.com/login"],
      [`${www}/`, `${app}/login`],
      [`${www}/`, "mailto:hello@exhbt.co.uk"],
      [`${www}/`, "http://["],
      ["https://amara.exhbt.co.uk/", "/login"],
      ["http://localhost:3200/", "/login"],
      ["https://something.workers.dev/", "/login"],
      ["https://something.workers.dev/login", "/"],
    ] as const) {
      expect(press(page, href), `${href} on ${page}`).toBeNull();
    }
  });

  test("the move to the app host is off by default, so www keeps its sign-in", async ({ request }) => {
    expect(toolRedirectUrl("www.exhbt.co.uk", "/login", "")).toBeNull();
    const www = await request.get("/login?next=%2Froadmap", {
      headers: { host: "www.exhbt.co.uk" },
      maxRedirects: 0,
    });
    expect(www.status()).toBe(200);

    const stayed = await request.get("/login", { maxRedirects: 0 });
    expect(stayed.status()).not.toBe(301);
  });

  test("the bare apex moves to www with the path and query kept; no other host does", async ({ request }) => {
    for (const host of ["exhbt.co.uk", "EXHBT.co.uk:443"]) {
      expect(canonicalRedirectUrl(host, "/auth/confirm", "?token_hash=abc&type=email"), host)
        .toBe(`https://${MARKETING_HOST}/auth/confirm?token_hash=abc&type=email`);
    }
    expect(canonicalRedirectUrl("exhbt.co.uk", "/")).toBe(`https://${MARKETING_HOST}/`);
    for (const host of [MARKETING_HOST, APP_HOST, "alex.exhbt.co.uk", "localhost:3200", "alex.localhost", "x.workers.dev", ""]) {
      expect(canonicalRedirectUrl(host, "/pricing", ""), host).toBeNull();
    }
    expect(canonicalRedirectUrl(null, "/", "")).toBeNull();

    const get = await request.get("/auth/confirm?token_hash=abc&type=email", { headers: { host: "exhbt.co.uk" }, maxRedirects: 0 });
    expect(get.status()).toBe(308);
    expect(get.headers().location).toBe(`https://${MARKETING_HOST}/auth/confirm?token_hash=abc&type=email`);
    const post = await request.post("/api/pv", { headers: { host: "exhbt.co.uk" }, data: {}, maxRedirects: 0 });
    expect(post.status()).toBe(308);
    expect(post.headers().location).toBe(`https://${MARKETING_HOST}/api/pv`);
  });

  test("usernames: shape, single hyphens, and reserved names", () => {
    for (const ok of ["alex", "amara-okafor", "a1b", "x".repeat(30)]) expect(usernameProblem(ok), ok).toBeNull();
    for (const bad of ["al", "x".repeat(31), "Alex", "-alex", "alex-", "al_ex", "al.ex", ""]) expect(usernameProblem(bad), bad).toMatch(/lower-case/);
    expect(usernameProblem("al--ex")).toMatch(/single hyphens/);
    for (const reserved of ["admin", "www", "app", "api"]) expect(usernameProblem(reserved), reserved).toMatch(/isn’t available/);
  });

  test("a new claim also refuses the example and look-alike names, any name with exhbt in it and the protected names, which hosts still route", () => {
    for (const ok of ["alex", "rory", "amara-okafor", "exhibit"]) expect(usernameClaimProblem(ok), ok).toBeNull();
    // The example addresses the site prints (the example portfolio's among them, decision 0038), names that look like our own
    // pages (audit H10, Y2), ours, and other organisations' (L8).
    const claimOnly = ["amara", "alex-mcneil", "name", "you", "yourname", "your-name", "username", "example", "signin", "sign-in", "log-in", "checkout", "verify", "no-reply"];
    for (const bad of [...claimOnly, "exhbt-support", "exhbt-billing", "myexhbt", "team-exhbt", "hmrc", "nhs", "barclays", "paypal", "supabase"]) {
      expect(usernameClaimProblem(bad), bad).toBe("That name isn’t available. Try another.");
    }
    expect(usernameClaimProblem("admin")).toMatch(/isn’t available/);
    expect(usernameClaimProblem("Bad Name")).toMatch(/lower-case/);
    // Split on purpose: someone may already hold one of these, the dev seeds and the parity fixtures hold names with exhbt
    // in them, and a host and the log-in field go by usernameProblem.
    for (const routed of [...claimOnly, "pp-look-exhbt", "hmrc"]) expect(usernameProblem(routed), routed).toBeNull();
  });
});

test.describe("Plan rules", () => {
  const record = (i: number, status: ExhbtRecord["status"], position = i): ExhbtRecord => ({
    id: `e${i}`,
    userId: "u1",
    doc: GP,
    published: status === "published" ? GP : null,
    status,
    slug: status === "published" ? `project-${i}` : null,
    position,
    confirmedAt: null,
    publishedAt: null,
    updatedAt: "2026-11-12T00:00:00Z",
    createdAt: "2026-11-12T00:00:00Z",
  });
  const many = (n: number, status: ExhbtRecord["status"]) => Array.from({ length: n }, (_, i) => record(i, status));

  test("Free can build but not publish", () => {
    expect(canCreateExhbt("free", []).ok).toBe(true);
    expect(canCreateExhbt("free", many(ENTITLEMENTS.free.exhbts, "draft"))).toMatchObject({ ok: false, upgradeTo: "premium" });
    expect(canPublish("free", [record(0, "draft")], "e0")).toMatchObject({ ok: false, upgradeTo: "premium" });
  });

  test("Premium publishes up to its count and no further", () => {
    const n = ENTITLEMENTS.premium.exhbts;
    expect(canPublish("premium", [...many(n - 1, "published"), record(n - 1, "draft")], `e${n - 1}`).ok).toBe(true);
    // Republishing a live one doesn't count it twice.
    expect(canPublish("premium", many(n, "published"), "e0").ok).toBe(true);
    expect(canPublish("premium", many(n, "published"), "new")).toMatchObject({ ok: false, upgradeTo: "max" });
    expect(canCreateExhbt("premium", many(n - 1, "draft")).ok).toBe(true);
    expect(canCreateExhbt("premium", many(n, "draft"))).toMatchObject({ ok: false, upgradeTo: "max" });
    expect(canCreateExhbt("max", many(ENTITLEMENTS.max.exhbts, "published")).ok).toBe(false);
  });

  test("a portfolio shows live exhbts in the person's order, capped at the plan's count", () => {
    const n = ENTITLEMENTS.premium.exhbts;
    // Positions run backwards, with a draft in the middle that must not show.
    const live = Array.from({ length: n + 2 }, (_, i) => record(i, "published", 100 - i));
    const all = [...live.slice(0, 2), record(99, "draft", 50), ...live.slice(2)];
    expect(visibleOnPortfolio("free", all)).toEqual([]);
    const shown = visibleOnPortfolio("premium", all);
    expect(shown).toHaveLength(n);
    expect(shown.map((x) => x.id)).toEqual(live.slice().reverse().slice(0, n).map((x) => x.id));
    expect(shown.every((x) => x.status === "published")).toBe(true);
    // Unpublished (status draft, published copy kept) drops off the page.
    const unpublished = { ...record(0, "published"), status: "draft" as const };
    expect(visibleOnPortfolio("premium", [unpublished])).toEqual([]);
  });

  test("job links are a Max feature", () => {
    expect(canMakeJobLinks("premium", 0)).toMatchObject({ ok: false, upgradeTo: "max" });
    expect(canMakeJobLinks("max", 0).ok).toBe(true);
    expect(canMakeJobLinks("max", ENTITLEMENTS.max.jobLinksActive).ok).toBe(false);
  });
});

/** Seeds a fictional portfolio in the in-memory store (app/dev/portfolio). */
async function seed(page: Page, username: string, plan: string) {
  const res = await page.request.get(`/dev/portfolio?username=${username}&plan=${plan}`, { maxRedirects: 0 });
  expect(res.status(), await res.text()).toBe(307);
}

test.describe("Public portfolio", () => {
  test("the at-a-glance page opens each project, with the way back and on", async ({ page }) => {
    await seed(page, "amara-okafor", "premium");
    await page.goto("/p/amara-okafor");
    await expect(page.getByRole("heading", { level: 1, name: "Amara Okafor" })).toBeVisible();
    // Word for word, since the tab's title holds it too, and Next can send the title a moment after the page.
    await expect(page.getByText("Data analyst, health and public services", { exact: true })).toBeVisible();
    // Rory's layout (decision 0016): the first exhbt in the band, the next as a card, no catalogue numbers.
    await expect(page.locator("[data-section=featured] h2")).toHaveText(GP.title);
    await expect(page.locator("[data-card] h3")).toHaveText([LIBRARY.title]);
    await expect(page.locator("[data-catalogue]")).toHaveCount(0);

    await page.getByRole("link", { name: "See how I did it" }).click();
    await page.waitForURL(/\/p\/amara-okafor\/gp-reminders$/);
    await expect(page.getByRole("heading", { level: 1, name: GP.title })).toBeVisible();
    await expect(page.locator("article [data-catalogue]")).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Methodology" }).getByRole("listitem")).toHaveCount(GP.flow.length);
    const findings = page.getByRole("region", { name: "What I found" }).getByRole("listitem");
    await expect(findings).toHaveCount(findingsOf(GP).length);
    await expect(findings.first()).toContainText("3-hour reminders cut missed appointments");
    await expect(page.getByRole("table", { name: chartsOf(GP)[0]!.title })).toBeAttached();
    await expect(page.getByRole("link", { name: /See the work/ })).toHaveAttribute("href", "https://example.com/gp-reminders-report.pdf");
    const checks = page.getByRole("list", { name: "Can you trust it?" });
    await expect(checks).toContainText("Confirmed by Amara");
    await expect(checks).toContainText("Source attached");

    await page.getByRole("link", { name: "All of Amara's work" }).click();
    await page.waitForURL(/\/p\/amara-okafor$/);
    await page.getByRole("link", { name: "See how I did it" }).click();
    await page.waitForURL(/\/gp-reminders$/);

    await page.getByRole("navigation", { name: "Other projects" }).getByRole("link", { name: /Next/ }).click();
    await page.waitForURL(/\/p\/amara-okafor\/library-footfall$/);
    await expect(page.getByRole("heading", { level: 1, name: LIBRARY.title })).toBeVisible();
    // No work linked, so the checks don't claim a source.
    await expect(page.getByRole("list", { name: "Can you trust it?" })).toContainText("Confirmed by Amara");
    await expect(page.getByRole("list", { name: "Can you trust it?" })).not.toContainText("Source attached");
    await expect(page.getByRole("link", { name: /See the work/ })).toHaveCount(0);
  });

  test("a portfolio on its own subdomain has short links and sends new people to our site", async ({ page, baseURL }) => {
    const SUBDOMAIN = on(baseURL, "amara-okafor");
    await seed(page, "amara-okafor", "premium");
    await page.goto(`${SUBDOMAIN}/`);
    await expect(page.getByRole("heading", { level: 1, name: "Amara Okafor" })).toBeVisible();
    await expect(page.getByRole("link", { name: "See how I did it" })).toHaveAttribute("href", "/gp-reminders");
    await expect(page.getByRole("link", { name: new RegExp(LIBRARY.title) })).toHaveAttribute("href", "/library-footfall");
    await expect(page.getByRole("link", { name: /Build your own roadmap/ })).toHaveAttribute("href", `https://${MARKETING_HOST}/start`);

    await page.goto(`${SUBDOMAIN}/gp-reminders`);
    await expect(page.getByRole("heading", { level: 1, name: GP.title })).toBeVisible();
    await expect(page.getByRole("link", { name: "All of Amara's work" })).toHaveAttribute("href", "/");
    await expect(page.getByRole("navigation", { name: "Other projects" }).getByRole("link", { name: /Next/ })).toHaveAttribute("href", "/library-footfall");
  });

  test("no public page on Free, for reserved names, or on reserved subdomains", async ({ page, baseURL }) => {
    await seed(page, "freda", "free");
    expect((await page.goto("/p/freda"))?.status()).toBe(404);
    expect((await page.goto("/p/admin"))?.status()).toBe(404);
    expect((await page.goto("/p/nobody-here"))?.status()).toBe(404);
    expect((await page.goto(`${on(baseURL, "admin")}/`))?.status()).toBe(404);
    // A person's host serves their portfolio only: not the app, not the API.
    expect((await page.goto(`${on(baseURL, "amara-okafor")}/api/health`))?.status()).toBe(404);
  });

  for (const path of ["/p/amara-okafor", "/p/amara-okafor/gp-reminders", "/p/amara-okafor/library-footfall"]) {
    test(`no accessibility violations on ${path}`, async ({ page }) => {
      await seed(page, "amara-okafor", "premium");
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    });
  }
});
