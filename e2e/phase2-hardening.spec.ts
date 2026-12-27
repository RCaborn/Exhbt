import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { BILLING_PERIODS, PLAN_NAMES, priceEach } from "../lib/entitlements";
import { CHANGE_OF_MIND_DAYS, legalUpdatedLabel } from "../lib/legal";
import { liveConfig } from "./live-vars";

// Phase 2 hardening (docs/phase-2.md section 9): the account export covers the portfolio, and the
// privacy policy and terms describe what Phase 2 does. The in-memory store starts empty each run.

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const unique = (tag: string) => `${tag}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e3)}`;

test.describe("Account export", () => {
  test("includes the portfolio profile, both copies of each exhbt, file details and subscriptions", async ({ page }) => {
    const username = unique("export");
    const seeded = await page.request.get(`/dev/portfolio?username=${username}&plan=premium&count=2`, { maxRedirects: 0 });
    expect(seeded.status()).toBe(307);
    await page.goto(`/auth/dev?email=${username}@example.com&next=/account`);

    // A stored file: only its details should come back, never the bytes.
    const ticket = await page.request.post("/api/files/upload-url", {
      data: { name: "results.csv", mime: "text/csv", bytes: 120, kind: "source" },
    });
    expect(ticket.ok()).toBe(true);
    const { fileId } = (await ticket.json()) as { fileId: string };

    const res = await page.request.get("/api/account/export");
    expect(res.ok()).toBe(true);
    expect(res.headers()["content-disposition"]).toContain("attachment");
    const data = (await res.json()) as {
      profile: { username: string; name: string; headline: string; bio: string; hideFromSearch: boolean } | null;
      exhbts: { status: string; slug: string | null; doc: { title: string }; published: { title: string } | null }[];
      files: { id: string; bucket: string; mime: string; bytes: number }[];
      subscriptions: unknown[];
      roadmaps: unknown[];
      projectIdeas: unknown[];
    };

    expect(data.profile).toMatchObject({ username, name: "Amara Okafor", hideFromSearch: false });
    expect(data.profile?.headline).toBeTruthy();
    expect(data.profile?.bio).toBeTruthy();

    expect(data.exhbts).toHaveLength(2);
    for (const e of data.exhbts) {
      expect(e.status).toBe("published");
      expect(e.slug).toBeTruthy();
      expect(e.doc.title).toBeTruthy();
      expect(e.published?.title).toBe(e.doc.title);
    }

    expect(data.files).toEqual([expect.objectContaining({ id: fileId, bucket: "sources", mime: "text/csv", bytes: 120 })]);
    expect(Object.keys(data.files[0])).not.toContain("data");
    expect(Array.isArray(data.subscriptions)).toBe(true);
    expect(Array.isArray(data.roadmaps)).toBe(true);
    expect(Array.isArray(data.projectIdeas)).toBe(true);
  });

  test("the server makes the file when its button is pressed, once, and not before", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (r) => r.url().includes("/api/account/export") && asked.push(r.url()));
    await page.goto(`/auth/dev?email=${unique("press")}@example.com&next=/account`);
    const button = page.getByRole("link", { name: "Download my data" });
    await button.scrollIntoViewIfNeeded();
    // A finished build asks for the pages its links lead to as they come into view.
    await page.waitForTimeout(1_500);
    expect(asked).toEqual([]);
    const [file] = await Promise.all([page.waitForEvent("download"), button.click()]);
    expect(file.suggestedFilename()).toBe("exhbt-data.json");
    expect(asked).toHaveLength(1);
    await expect(page).toHaveURL(/\/account$/);
  });

  test("includes the person's own usage events and AI calls, and never an IP hash or anyone else's rows", async ({ page }) => {
    const email = `${unique("usage")}@example.com`;
    const tag = unique("p5");
    await page.goto(`/auth/dev?email=${email}&next=/account`);
    // The account page says what the file holds.
    await expect(page.getByText("It also lists what you did while logged in, with dates, and each AI step run for your account.")).toBeVisible();
    await expect(page.getByText("The files themselves aren’t in it.", { exact: false })).toBeVisible();

    // Tagged rows in the shared in-memory store (app/dev/events): this person's, and someone else's.
    const seeded = await page.request.post("/dev/events", {
      data: {
        tag,
        events: [
          { name: "file_read_ai", mine: true, props: { ipHash: "connection-hash-mine", mediaType: "application/pdf", bytes: 2048 } },
          { name: "exhbt_drafted", mine: true, props: { exhbtId: "exhbt-mine", unverified: 0, files: 1 } },
          { name: "cv_read_ai", props: { ipHash: "connection-hash-other", mediaType: "application/pdf", bytes: 99 } },
        ],
        aiCalls: [{ step: "exhbt_draft", mine: true }, { step: "cv_read" }],
        roadmaps: [{ ipHash: "connection-hash-roadmap", mine: true }],
      },
    });
    expect(seeded.ok()).toBe(true);

    const res = await page.request.get("/api/account/export");
    expect(res.ok()).toBe(true);
    const text = await res.text();
    const data = JSON.parse(text) as {
      usageEvents: { name: string; props: Record<string, unknown>; created_at: string }[];
      aiUsage: { step: string; model: string; input_tokens: number; output_tokens: number; created_at: string }[];
      roadmaps: Record<string, unknown>[];
    };
    expect(data.usageEvents.filter((e) => e.props.tag === tag)).toEqual([
      { name: "file_read_ai", props: { mediaType: "application/pdf", bytes: 2048, tag }, created_at: expect.any(String) },
      { name: "exhbt_drafted", props: { exhbtId: "exhbt-mine", unverified: 0, files: 1, tag }, created_at: expect.any(String) },
    ]);
    expect(data.aiUsage.filter((c) => c.model === `seed-${tag}`)).toEqual([
      { step: "exhbt_draft", model: `seed-${tag}`, input_tokens: 100, output_tokens: 20, created_at: expect.any(String) },
    ]);
    // The roadmap is there, without the hash of the connection it was built from.
    expect(data.roadmaps.filter((r) => r.inputHash === `seed-${tag}-0`)).toHaveLength(1);
    for (const hash of ["connection-hash-mine", "connection-hash-other", "connection-hash-roadmap"]) expect(text).not.toContain(hash);
    expect(text).not.toContain("ipHash");
    expect(text).not.toContain("costUsd");
  });

  test("signed out, it refuses", async ({ request }) => {
    expect((await request.get("/api/account/export")).status()).toBe(401);
  });
});

test.describe("Privacy policy and terms", () => {
  test("the privacy policy covers public portfolios, project files and AI drafting", async ({ page }) => {
    await page.goto("/legal/privacy");
    await expect(page.getByRole("heading", { level: 2, name: "Public exhbts" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Project files" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "AI", exact: true })).toBeVisible();
    await expect(page.getByText(/unless you turn on “Hide from search”, under Share/)).toBeVisible();
    await expect(page.getByText(/card details go straight to\s+Stripe/)).toBeVisible();
  });

  test("the privacy policy lists what a portfolio shows, the intro suggestion, the news-email choice and the IP hashes", async ({ page }) => {
    await page.goto("/legal/privacy");
    await expect(page.getByText(`Last updated ${legalUpdatedLabel("privacy")}.`)).toBeVisible();
    // What a public portfolio draws (components/portfolio/PortfolioPage.tsx, personFrom; the quote's name and role).
    await expect(page.getByText(/where you’re based and what you’re looking for, if you gave them/)).toBeVisible();
    await expect(page.getByText(/If you quote someone, ask them first/)).toBeVisible();
    // "Suggest an intro" (lib/ai/portfolio-intro.ts) and the gate's tick and account (components/roadmap/ProjectsGate.tsx).
    await expect(page.getByText(/suggesting an intro for your exhbt when you ask/)).toBeVisible();
    await expect(page.getByText(/the job or industry you want, if you tell us, which only you see on Exhbt and no visitor is shown/)).toBeVisible();
    await expect(page.getByText(/We send the company, the role, the job description and, for each of your published projects/)).toBeVisible();
    await expect(page.getByText(/the job or industry you want \(what you told us when you built your exhbt, or else/)).toBeVisible();
    await expect(page.getByText(/the titles, context lines, one-sentence summaries and skills of the projects you have written up/)).toBeVisible();
    await expect(page.getByText(/Email me about new features”: that choice and when we recorded it/)).toBeVisible();
    await expect(page.getByText(/creates an account for that address straight away/)).toBeVisible();
    // The log-in hashes (app/(app)/login/actions.ts), the page-view skip and where portfolio pictures load from.
    await expect(page.getByText(/combined with the email address or username typed/)).toBeVisible();
    // Said of our own page views, and of the times a job link was opened (asksNotToBeCounted in lib/page-views.ts).
    await expect(page.getByText(/^Page-view counts:/)).toContainText(/Do Not Track or Global Privacy Control/);
    await expect(page.getByText(/We skip an opening if the browser sends Do Not Track or Global Privacy Control\./)).toBeVisible();
    await expect(page.getByText(/straight from Supabase’s storage/)).toBeVisible();
  });

  test("the privacy policy says Resend sends the email confirming a new plan, and that the tick before Checkout is recorded", async ({ page }) => {
    await page.goto("/legal/privacy");
    // The webhook's confirmation (lib/email/templates/plan-started.ts), in the list of who processes data for us.
    const resend = page.getByRole("listitem").filter({ hasText: /^Resend: / });
    await expect(resend).toHaveCount(1);
    await expect(resend).toContainText("one email confirming each new paid plan, emails before and on the day a plan renews and when it ends");
    // Billing's start_now_requested event (app/(app)/account/billing/actions.ts): plan, price and two dates. And checkout_opened (lib/open-payment.ts).
    await expect(
      page.getByText(/When you tick the box to start a plan straight away and choose it, we keep a record that you asked, with the plan, the price shown, the dates of the terms and of the details you read, and Stripe’s reference for the payment page\. We also keep a record of each email we send you about your plan/),
    ).toBeVisible();
  });

  test("the privacy policy names consent, each right and a way to complain to us", async ({ page }) => {
    await page.goto("/legal/privacy");
    await expect(page.getByText(/only if you ticked the box for it \(consent\)/)).toBeVisible();
    await expect(page.getByText(/You can download your account data or delete your account/)).toBeVisible();
    await expect(page.getByText(/move your data to another service/)).toBeVisible();
    await expect(page.getByText(/You can object at any time/)).toBeVisible();
    await expect(page.getByText(/withdraw that consent at any time/)).toBeVisible();
    await expect(page.getByText(/To complain about how we handle your data, email us/)).toBeVisible();
  });

  test("the privacy policy says when IP hashes go, what deleting an account does to a plan and the usage records, and what the download holds", async ({ page }) => {
    await page.goto("/legal/privacy");
    // Cleared after about 48 hours, never said exactly (IP_HASH_KEEP_HOURS in lib/ip-hashes.ts), the hashes with a typed address too.
    await expect(page.getByText(/combined with the email address or username typed\. We clear these hashes after about 48 hours\./)).toBeVisible();
    await expect(page.getByText(/^Until you delete it or your account, apart from the IP address hashes, which we clear after about 48 hours, and the times a job link was opened or copied, which we clear after a year\./)).toBeVisible();
    // A paid plan is cancelled in Stripe before anything is deleted, and nothing is deleted if it can't be (lib/account-delete.ts).
    const deletion = page.getByText(/deleting your account cancels the plan with Stripe first/);
    await expect(deletion).toContainText("If you pay for a plan, deleting your account cancels the plan with Stripe first, so it won’t renew.");
    await expect(deletion).toContainText("If Stripe can’t cancel it, we delete nothing and the Account page tells you what to do.");
    // What deletion takes out of the account's own usage events, which stay (IDENTIFYING_EVENT_KEYS in lib/store.ts). It
    // is said of those alone: events recorded under another account, or none, are not changed (deleteUserData).
    await expect(deletion).toContainText(
      "The usage events recorded under your account stay for our counts, without the link to it and without any IP address hash or any reference to a project, file, roadmap, payment page or Stripe subscription.",
    );
    // The download's usage history (exportUserData's usageEvents and aiUsage), in the Account page's words.
    await expect(page.getByText(/You can download your account data/)).toContainText(
      "and your usage history: what you did while logged in, with dates, and each AI step run for your account.",
    );
  });

  test("both pages say a page view is kept without an IP address, and the host's log is told to keep none for it either", async ({ page }) => {
    await page.goto("/legal/privacy");
    await expect(page.getByText(/^Page-view counts:/)).toContainText("We keep the hour and not the minute. We set no cookie, store no IP address or browser details, and do not tie a view to your account.");
    await page.goto("/legal/cookies");
    await expect(page.getByText(/^Cloudflare Web Analytics gives us basic visit counts/)).toContainText("with no cookie and no IP address stored");
    // Cloudflare writes a line for each request unless told not to, and says that the visitor's address can stand in it.
    expect(liveConfig().observability).toEqual({ enabled: true, logs: { enabled: true, invocation_logs: false }, redact_query_string: true });
  });

  test("the privacy policy names the regulator as the Information Commission, with its old name and its website", async ({ page }) => {
    await page.goto("/legal/privacy");
    // The Information Commission took over on 30 September 2026 (S.I. 2026/386); its website is still ico.org.uk.
    await expect(page.getByText(/To complain about how we handle your data, email us/)).toContainText(
      "You can also complain to the Information Commission (ico.org.uk), which was called the Information Commissioner’s Office (ICO) until 30 September 2026.",
    );
    await expect(page.getByText(/complain to the Information Commissioner’s Office/)).toHaveCount(0);
  });

  test("the cookie page names the sign-in cookie, the team-only cookies and what the editors keep", async ({ page }) => {
    await page.goto("/legal/cookies");
    await expect(page.getByText(`Last updated ${legalUpdatedLabel("cookies")}.`)).toBeVisible();
    // The name and lifetime @supabase/ssr gives the session (its DEFAULT_COOKIE_OPTIONS: 400 days).
    await expect(page.getByText("Sign-in session (sb-…-auth-token).")).toBeVisible();
    await expect(page.getByText(/It lasts up to 400 days, and logging out removes it/)).toBeVisible();
    // Set only for the team (app/api/exhbts/editor/route.ts, app/api/portfolio/editor/route.ts).
    await expect(page.getByText(/exhbt-editor-own and exhbt-portfolio-own/)).toBeVisible();
    // The same, for the parts they are trying first (app/api/admin/try/route.ts).
    await expect(page.getByText("New parts, team only (exhbt-try-own).")).toBeVisible();
    await expect(page.getByText("New parts, team only (exhbt-try-start).")).toBeVisible();
    await expect(page.getByText("New parts, team only (exhbt-try-home).")).toBeVisible();
    await expect(page.getByText("New parts, team only (exhbt-try-planets).")).toBeVisible();
    // The portfolio's and job links' unsaved copies (components/portfolio-editor/keep.ts).
    await expect(page.getByText(/the exhbt editor \(with its job links\) keep a copy of your unsaved changes/)).toBeVisible();
  });

  test("the cookie page names Cloudflare's bot-check cookie apart from ours, as a strictly necessary security cookie", async ({ page }) => {
    await page.goto("/legal/cookies");
    // Measured on the live site on 16 Dec 2026: Cloudflare's bot check set cf_clearance for .exhbt.co.uk, httpOnly, for 365 days.
    await expect(page.getByRole("heading", { level: 2, name: "Cloudflare’s security cookie" })).toBeVisible();
    const entry = page.locator("p").filter({ hasText: "cf_clearance" });
    await expect(entry).toHaveCount(1);
    await expect(entry).toContainText("Bot check (cf_clearance).");
    await expect(entry).toContainText("Cloudflare, which keeps bots off the site, checks browsers automatically and may set this cookie as part of that check.");
    // What the cookie records, and that it spares a browser the check again, are not claimed: no source we hold says either.
    await expect(entry).not.toContainText("when yours passes");
    await expect(entry).not.toContainText("the check isn’t repeated");
    await expect(entry).toContainText("It is set for every exhbt.co.uk address, the addresses of people’s exhbts included, and the page’s own scripts can’t read it.");
    await expect(entry).toContainText("It lasts up to a year.");
    await expect(entry).toContainText("This is a security cookie that Cloudflare sets as part of running the site, so like our own cookies it is strictly necessary.");
    // It is Cloudflare's, so it stays out of "Cookies we set", and the opening (every cookie strictly necessary, so no banner) still holds.
    const ours = page.getByRole("heading", { level: 2, name: "Cookies we set", exact: true }).locator("xpath=following-sibling::ul[1]");
    await expect(ours).toContainText("Sign-in session (sb-…-auth-token).");
    await expect(ours).not.toContainText("cf_clearance");
    await expect(page.getByText(/We only use cookies that are strictly necessary to run the service/)).toBeVisible();
  });

  test("the privacy policy says Cloudflare's bot check may set a cookie, points to the cookie policy, and keeps Web Analytics cookie-free", async ({ page }) => {
    await page.goto("/legal/privacy");
    const cloudflare = page.getByRole("listitem").filter({ hasText: /^Cloudflare: / });
    await expect(cloudflare).toHaveCount(1);
    await expect(cloudflare).toContainText(
      "Cloudflare: hosting and delivery of the website; an automatic check that keeps bots off it, which may set a security cookie (see the cookie policy); and Web Analytics, which sets no cookies.",
    );
    await expect(cloudflare.getByRole("link", { name: "cookie policy", exact: true })).toHaveAttribute("href", "/legal/cookies");
  });

  test("the terms cover confidential information", async ({ page }) => {
    await page.goto("/legal/terms");
    await expect(page.getByRole("heading", { level: 2, name: "Confidential information" })).toBeVisible();
    await expect(page.getByText(/remove projects that we believe/)).toBeVisible();
  });

  test("the terms give each plan's price, link the privacy policy and say what an AI draft is", async ({ page }) => {
    await page.goto("/legal/terms");
    await expect(page.getByText(`Last updated ${legalUpdatedLabel("terms")}.`)).toBeVisible();
    // The prices come from lib/entitlements.ts, never typed into the terms.
    await expect(page.getByText(`${PLAN_NAMES.premium} costs ${priceEach("premium")} and ${PLAN_NAMES.max} costs ${priceEach("max")}.`)).toBeVisible();
    // A past_due plan is kept while Stripe retries (LIVE_SUBSCRIPTION_STATUSES in lib/store.ts).
    await expect(page.getByText(/you keep your plan while Stripe tries your card again/)).toBeVisible();
    await expect(page.getByRole("link", { name: "privacy policy", exact: true })).toHaveAttribute("href", "/legal/privacy");
    await expect(page.getByText(/AI drafts are suggestions: the AI is told to use only what you supplied/)).toBeVisible();
  });

  test("the terms say you can delete your account, and that deleting it cancels a paid plan first", async ({ page }) => {
    await page.goto("/legal/terms");
    // Said once deleting an account cancels the plan in Stripe first (app/api/account/delete, lib/account-delete.ts).
    await expect(page.getByText(/You keep ownership of everything you upload and write/)).toContainText(
      "You can delete your account at any time from the Account page; if you pay for a plan, that cancels the plan first, so it won’t renew.",
    );
  });

  test("the terms say how to cancel, and refund in full within the days to change your mind", async ({ page }) => {
    await page.goto("/legal/terms");
    await expect(page.getByRole("heading", { level: 2, name: "Cancelling and refunds" })).toBeVisible();
    await expect(page.getByText(/You can cancel a plan at any time from the Billing page/)).toBeVisible();
    await expect(page.getByText(/Your plan starts as soon as you pay, because you ask us to start it straight away when you buy/)).toBeVisible();
    await expect(page.getByText(`tell us within ${CHANGE_OF_MIND_DAYS} days of the first payment for a plan and we refund what you paid in full`)).toBeVisible();
    // A yearly plan's renewal has its own days; BILLING_PERIODS in lib/entitlements.ts says which plans are yearly.
    const yearly = (Object.keys(BILLING_PERIODS) as (keyof typeof BILLING_PERIODS)[]).filter((p) => BILLING_PERIODS[p] === "year").map((p) => PLAN_NAMES[p]);
    const renewal = page.getByText(/renews each year: tell us within/);
    if (yearly.length) await expect(renewal).toContainText(`The same goes when ${yearly.join(" or ")} renews each year: tell us within ${CHANGE_OF_MIND_DAYS} days of the renewal`);
    else await expect(renewal).toHaveCount(0);
    await expect(page.getByText(/Apart from these refunds, we don’t refund part of a period that has already started/)).toBeVisible();
    await expect(page.getByText(/There’s no refund button in the app/).getByRole("link", { name: "hello@exhbt.co.uk" })).toHaveAttribute("href", "mailto:hello@exhbt.co.uk");
    // The refund is asked for by saying you've changed your mind; "cancel" stays Billing's cancel, which refunds nothing.
    await expect(page.getByText(/any message that says clearly you’ve changed your mind will do/)).toBeVisible();
    await expect(page.getByText(/says clearly you want to cancel/)).toHaveCount(0);
  });

  test("the terms say how anyone can report a published page, and that it may be hidden meanwhile", async ({ page }) => {
    await page.goto("/legal/terms");
    await expect(page.getByRole("heading", { level: 2, name: "Reporting a page" })).toBeVisible();
    const report = page.getByText(/Anyone can report a published project, exhbt or job link/);
    await expect(report.getByRole("link", { name: "hello@exhbt.co.uk" })).toHaveAttribute("href", "mailto:hello@exhbt.co.uk");
    await expect(report).toContainText("with the page’s address");
    await expect(report).toContainText("We may hide a page while we look into a report.");
  });

  for (const path of ["/legal/privacy", "/legal/terms", "/legal/cookies"]) {
    test(`no accessibility violations on ${path}`, async ({ page }) => {
      await page.goto(path);
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    });
  }
});
