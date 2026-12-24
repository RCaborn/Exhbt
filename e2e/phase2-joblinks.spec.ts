import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { EXHBTS_PER_JOB_LINK } from "../lib/entitlements";
import { keptReason, nextJobPicks, PICK_ERRORS, rankingOf, reasonsAfter, reasonsOfRanking } from "../lib/job-link-edit";
import { htmlToListingText, listingTextProblem } from "../lib/jobs/listing-text";
import { INTRO_WORDS, REASON_WORDS } from "../lib/jobs/limits";
import { mockRank, sharedSkills, tidyMatch, type MatchCandidate } from "../lib/jobs/rank";
import { jobLinkSlug, slugTaken, takenSlugs, JOB_LINK_SLUG_MAX, type SlugSource } from "../lib/slugs";
import type { ExhbtRecord, JobLink, JobLinkPick } from "../lib/store";
import { asItWas } from "./as-it-was";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

// Per-job links (docs/phase-2.md section 8, decision 0008): slugs, matching, and the app pages.

const DESCRIPTION =
  "We are hiring a graduate data analyst for our customer insight team. You will write SQL against our sales data, " +
  "build time series forecasts of weekly demand, and keep the reporting in Excel up to date. Some Python is useful but " +
  "not essential. You will explain what you find to managers who are not analysts, so clear writing matters. The role " +
  "suits someone who checks their numbers and likes turning messy data into a plain answer. Training is provided.";

/** Seeded order (lib/exhbt/sample.ts, via /dev/portfolio): GP reminders first, library footfall second. */
const GP = "Cutting missed GP appointments by changing when reminders are sent";
const FOOTFALL = "Forecasting weekly footfall for a city-centre library";

/** What axe finds once the page has its title, which Next sends a moment after the page itself. */
async function axe(page: Page) {
  await expect(page).toHaveTitle(/./);
  return new AxeBuilder({ page }).withTags(WCAG).analyze();
}

test.describe("job link slugs", () => {
  test("clean: lower case, hyphens, at most 40 characters, numbered when taken", () => {
    expect(jobLinkSlug("Lloyds Banking Group", "clean", [])).toBe("lloyds-banking-group");
    expect(jobLinkSlug("Lloyds Banking Group", "clean", ["lloyds-banking-group"])).toBe("lloyds-banking-group-2");
    expect(jobLinkSlug("Marks & Spencer", "clean", [])).toBe("marks-and-spencer");
    expect(jobLinkSlug("!!!", "clean", [])).toBe("job");
    const long = jobLinkSlug("The Very Long Name Of A Large International Consulting Partnership", "clean", []);
    expect(long.length).toBeLessThanOrEqual(JOB_LINK_SLUG_MAX);
    expect(long.endsWith("-")).toBe(false);
  });

  test("suffixed: the company and four random letters or digits, unique", () => {
    const s = jobLinkSlug("Lloyds", "suffix", []);
    expect(s).toMatch(/^lloyds-[a-z0-9]{4}$/);
    const long = jobLinkSlug("The Very Long Name Of A Large International Consulting Partnership", "suffix", []);
    expect(long.length).toBeLessThanOrEqual(JOB_LINK_SLUG_MAX);
    expect(long).toMatch(/-[a-z0-9]{4}$/);
    // A taken ending is drawn again: this source gives "aaaa" twice, then "bbbb".
    const seq = [0, 0, 0, 0, 0, 0, 0, 0, 0.03, 0.03, 0.03, 0.03];
    let i = 0;
    expect(jobLinkSlug("Lloyds", "suffix", ["lloyds-aaaa"], () => seq[i++]!)).toBe("lloyds-bbbb");
  });

  test("one slug space: exhbt slugs and job-link slugs both count", async () => {
    const exhbt = (id: string, slug: string | null) => ({ id, slug }) as ExhbtRecord;
    const link = (id: string, slug: string) => ({ id, slug }) as JobLink;
    const source: SlugSource = {
      listExhbts: async () => [exhbt("e1", "gp-reminders"), exhbt("e2", null)],
      listJobLinks: async () => [link("l1", "lloyds-x7k2")],
    };
    expect(await slugTaken("u", "gp-reminders", source)).toBe(true);
    expect(await slugTaken("u", "lloyds-x7k2", source)).toBe(true);
    expect(await slugTaken("u", "lloyds", source)).toBe(false);
    expect([...(await takenSlugs("u", { source, exceptJobLinkId: "l1" }))]).toEqual(["gp-reminders"]);
    // A clean job link avoids an exhbt's slug, and an exhbt's slug would avoid a link's.
    expect(jobLinkSlug("GP Reminders", "clean", await takenSlugs("u", { source }))).toBe("gp-reminders-2");
  });
});

test.describe("matching", () => {
  const candidates: MatchCandidate[] = [
    { id: "a", title: "GP reminders", context: "", skills: ["Python", "pandas", "Logistic regression"], findings: [] },
    { id: "b", title: "Library footfall", context: "", skills: ["SQL", "Time series", "Excel"], findings: [] },
    { id: "c", title: "Union cafe", context: "", skills: ["Process mapping"], findings: [] },
  ];

  test("the stand-in ranks by skills the description names, and says it's a placeholder", () => {
    const r = mockRank(DESCRIPTION, candidates, "Acme");
    expect(r.picks.map((p) => p.exhbtId)).toEqual(["b", "a", "c"]);
    expect(r.picks[0]!.reason).toContain("SQL, Time series, Excel");
    for (const p of r.picks) {
      expect(p.reason).toMatch(/^Placeholder/);
      expect(p.reason.split(/\s+/).length).toBeLessThanOrEqual(REASON_WORDS);
    }
    expect(r.intro).toMatch(/^Placeholder/);
    expect(r.intro.split(/\s+/).length).toBeLessThanOrEqual(INTRO_WORDS);
    // The intro leads with the closest project, then what the others add.
    expect(r.intro).toBe("Placeholder intro for Acme: my closest project uses SQL, Time series and Excel. The others add Python.");
    // Deterministic.
    expect(mockRank(DESCRIPTION, candidates, "Acme")).toEqual(r);
  });

  test("at most the plan's number of picks", () => {
    const many = Array.from({ length: EXHBTS_PER_JOB_LINK + 3 }, (_, i) => ({ ...candidates[0]!, id: `x${i}` }));
    expect(mockRank(DESCRIPTION, many).picks).toHaveLength(EXHBTS_PER_JOB_LINK);
  });

  test("the model's answer is tidied: unknown or repeated ids go, an answer too long gives way to the skills in common, gaps are filled", () => {
    const long = Array.from({ length: 40 }, () => "word").join(" ");
    const r = tidyMatch(
      { picks: [{ exhbtId: "zzz", reason: "made up" }, { exhbtId: "b", reason: long }, { exhbtId: "b", reason: "again" }], intro: long },
      DESCRIPTION,
      candidates,
    );
    expect(r.picks.map((p) => p.exhbtId)).toEqual(["b", "a", "c"]);
    // Never cut part-way: one sentence too long is left out whole.
    expect(r.picks.map((p) => p.reason)).toEqual(["Uses SQL, Time series, Excel, named in the description.", "Uses Python, named in the description.", ""]);
    expect(r.intro).toBe("I used SQL, Time series and Excel in these projects, and your description names them.");
  });

  test("the model's words are kept as whole sentences within the limits, and only with figures the exhbt has", () => {
    const measured: MatchCandidate[] = [
      { id: "a", title: "GP reminders", context: "", skills: ["Python"], findings: ["Reminders cut missed appointments from 7.9% to 6.5%."] },
      { id: "b", title: "Library footfall", context: "Year 2", skills: ["SQL"], findings: ["Forecasts were within 6% for eight weeks."] },
    ];
    const tidy = (reasonA: string, reasonB: string, intro: string, role = "Graduate data analyst") =>
      tidyMatch({ picks: [{ exhbtId: "a", reason: reasonA }, { exhbtId: "b", reason: reasonB }], intro }, DESCRIPTION, measured, role);

    const good = tidy(
      "Cutting missed appointments to 6.5% shows turning messy data into a plain answer.",
      "Its forecasts, within 6%, match the forecasts of weekly demand you need.",
      "I cut missed GP appointments from 7.9% to 6.5%. Both projects turn messy data into a plain answer.",
    );
    expect(good.picks.map((p) => p.reason)).toEqual([
      "Cutting missed appointments to 6.5% shows turning messy data into a plain answer.",
      "Its forecasts, within 6%, match the forecasts of weekly demand you need.",
    ]);
    expect(good.intro).toBe("I cut missed GP appointments from 7.9% to 6.5%. Both projects turn messy data into a plain answer.");

    // A figure the exhbt doesn't have, even one another exhbt or the description has, takes the reason with it.
    expect(tidy("Cut missed appointments by 18%.", "Forecast 6.5% of demand.", "").picks.map((p) => p.reason)).toEqual(["Uses Python, named in the description.", "Uses SQL, named in the description."]);
    expect(tidy("", "", "I cut missed appointments by a third, in 12 weeks.").intro).toBe("I used Python and SQL in these projects, and your description names them.");
    // How many projects there are may be said.
    expect(tidy("", "", "These two projects turn messy data into a plain answer.").intro).toBe("These two projects turn messy data into a plain answer.");
    // The second sentence doesn't fit in the limit, so the first stands alone.
    const first = "I cut missed GP appointments from 7.9% to 6.5% by changing when the reminder text was sent.";
    expect(tidy("", "", `${first} Both of these projects also turn messy data into a plain answer.`).intro).toBe(first);
    // Never called by the role's title; the role itself may be named.
    expect(tidy("", "", "I'm a data analyst who cuts missed appointments.").intro).toMatch(/^I used Python and SQL/);
    expect(tidy("", "", "Your data analyst role asks for SQL, which I used on library footfall.").intro).toBe("Your data analyst role asks for SQL, which I used on library footfall.");
    // Nor said to fit the job or want it, in the intro or a reason.
    for (const claim of ["I'm the ideal candidate for this role. I cut missed appointments.", "I'd love to join your team.", "I'm a great fit for this role and want to join you."]) {
      expect(tidy("", "", claim).intro, claim).toMatch(/^I used Python and SQL/);
    }
    expect(tidy("A perfect match for this role.", "", "").picks[0]!.reason).toBe("Uses Python, named in the description.");
    // A ratio nobody gave is a figure too.
    expect(tidy("", "", "I halved missed appointments. Both projects use real data.").intro).toMatch(/^I used Python and SQL/);
  });

  test("how many projects there are may be said, and the same number of anything else may not", () => {
    const four: MatchCandidate[] = ["a", "b", "c", "d"].map((id) => ({ id, title: id, context: "", skills: ["Python"], findings: id === "a" ? ["Waits fell by 13%."] : [] }));
    const intro = (words: string) => tidyMatch({ picks: four.map((c) => ({ exhbtId: c.id, reason: "" })), intro: words }, DESCRIPTION, four).intro;
    for (const kept of [
      "My Python cut waits by 13%. Two of these projects use SQL on real data.",
      "My Python cut waits by 13%. All four use real data.",
      "These four projects use Python on real data.",
      "My Python cut waits by 13%. The other three projects use real data.",
    ]) {
      expect(intro(kept), kept).toBe(kept);
    }
    for (const dropped of ["I bring four years of Python to this. These projects show it.", "I have 4 years of Python. These projects all use it.", "These six projects use Python.", "All four years taught me Python."]) {
      expect(intro(dropped), dropped).toBe("I used Python in these projects, and your description names it.");
    }
  });

  test("a skill of one or two letters is found only where the description means it", () => {
    const has = (skill: string, description: string) => sharedSkills(description, { id: "x", title: "", context: "", skills: [skill], findings: [] }).length > 0;
    for (const [skill, description] of [["R", "R, Python and SQL"], ["R", "Python/R."], ["r", "You know Python or R"], ["C", "Skills: C; C++ (or Go)"], ["Go", "Skills: C; C++ (or Go)"], ["UX", "UX/UI design"], ["C#", "C# and .NET"]] as const) {
      expect(has(skill, description), `${skill} in ${description}`).toBe(true);
    }
    for (const [skill, description] of [["R", "Join our R&D team"], ["R", "our R & D team"], ["C", "Present to the C-suite."], ["C", "GCSE Maths at grade C"], ["C", "C++ and C#"], ["Go", "Go to our website"], ["IT", "Apply when it is open"]] as const) {
      expect(has(skill, description), `${skill} in ${description}`).toBe(false);
    }
    // So the plain line never says the description names a skill it doesn't.
    const one: MatchCandidate = { id: "a", title: "Stats", context: "", skills: ["R", "C"], findings: [] };
    expect(tidyMatch({ picks: [{ exhbtId: "a", reason: "Saved 99 days." }], intro: "I saved 99 days." }, "Join our R&D team and present to the C-suite. You will write reports.", [one])).toEqual({ picks: [{ exhbtId: "a", reason: "" }], intro: "" });
  });

  test("a pick's reason is the link's own: kept once it is taken out, given back when it returns, never read from a save", () => {
    const pick = (exhbtId: string, reason = ""): JobLinkPick => ({ exhbtId, reason });
    const before = { a: "Uses SQL.", b: "Uses Python.", c: "Kept from before." };

    // The memory store's reasons: a pick taken out keeps its reason; a pick with none takes away the one it had.
    expect(reasonsAfter(before, [pick("a", "Uses SQL."), pick("b")])).toEqual({ a: "Uses SQL.", c: "Kept from before." });
    expect(before).toEqual({ a: "Uses SQL.", b: "Uses Python.", c: "Kept from before." });

    // The Supabase store's ranking: the picks first, in their order, then the reasons kept for exhbts not picked.
    expect(rankingOf([pick("b", "Uses Python."), pick("d")], before)).toEqual([pick("b", "Uses Python."), pick("d"), pick("a", "Uses SQL."), pick("c", "Kept from before.")]);
    // Read back, anything that is not a reason is passed over.
    expect(reasonsOfRanking(null)).toEqual({});
    expect(reasonsOfRanking({ exhbtId: "a", reason: "Uses SQL." })).toEqual({});
    expect(reasonsOfRanking([pick("a", "Uses SQL."), { exhbtId: 7, reason: "x" }, { exhbtId: "e", reason: 7 }, pick("f"), null, "g"])).toEqual({ a: "Uses SQL." });

    // Both stores give back the same reasons after the same change: a pick taken out, one with its reason emptied, one new.
    for (const picks of [[pick("b", "Uses Python.")], [pick("a"), pick("c", "Kept from before.")], [pick("d"), pick("a", "Uses SQL.")], []]) {
      expect(reasonsOfRanking(rankingOf(picks, before))).toEqual(reasonsAfter(before, picks));
    }

    // A save: a pick on the link keeps its reason, one coming back gets the reason the link kept, a new one none,
    // whatever each is sent with (the editor sends each pick's reason).
    const live = new Set(["a", "b", "c", "d"]);
    const stored = [pick("a", "Uses SQL.")];
    const reasons = reasonsAfter(before, stored);
    const sent = [
      { exhbtId: "b", reason: "Sent by hand." },
      { exhbtId: "a", reason: "Changed by hand." },
      { exhbtId: "d", reason: "Sent by hand." },
    ];
    expect(nextJobPicks(stored, reasons, sent, live)).toEqual({ ok: true, picks: [pick("b", "Uses Python."), pick("a", "Uses SQL."), pick("d")] });
    // Still refused: an exhbt picked twice, one not live (a made-up id among them, before the reasons are read), too many.
    expect(nextJobPicks(stored, reasons, [{ exhbtId: "b" }, { exhbtId: "b" }], live)).toEqual({ ok: false, error: PICK_ERRORS.twice });
    expect(nextJobPicks(stored, reasons, [{ exhbtId: "z" }], live)).toEqual({ ok: false, error: PICK_ERRORS.notLive });
    expect(nextJobPicks(stored, reasons, [{ exhbtId: "constructor" }], live)).toEqual({ ok: false, error: PICK_ERRORS.notLive });
    const many = Array.from({ length: EXHBTS_PER_JOB_LINK + 1 }, (_, i) => `x${i}`);
    expect(nextJobPicks([], {}, many.map((exhbtId) => ({ exhbtId })), new Set(many))).toEqual({ ok: false, error: PICK_ERRORS.tooMany });

    // The reason a link has for an exhbt: its own, else "", whatever the id.
    expect(keptReason(reasons, "b")).toBe("Uses Python.");
    expect(keptReason(reasons, "d")).toBe("");
    expect(keptReason(reasons, "constructor")).toBe("");
  });
});

test.describe("reading a listing", () => {
  test("a JavaScript-only page is thin; a JobPosting block is read", () => {
    const shell = `<html><head><script>var x = "${"lots of code ".repeat(200)}"</script></head><body><div id="root"></div><noscript>Enable JavaScript.</noscript></body></html>`;
    expect(listingTextProblem(htmlToListingText(shell))).toBe("thin");

    const posting = { "@type": "JobPosting", title: "Graduate Data Analyst", description: `<p>${DESCRIPTION}</p>` };
    const page = `<html><head><script type="application/ld+json">${JSON.stringify(posting)}</script></head><body><nav>Sign in</nav><p>Cookies</p></body></html>`;
    const text = htmlToListingText(page);
    expect(text.startsWith("Graduate Data Analyst")).toBe(true);
    expect(text).toContain("time series forecasts");
    expect(text).not.toContain("Sign in");
    expect(listingTextProblem(text)).toBeNull();
  });

  test("navigation, scripts and entities are cleaned from a plain page", () => {
    const page = `<html><body><nav>Home Jobs</nav><main><h1>Analyst</h1><p>${DESCRIPTION.replace("&", "&amp;")} Salary &pound;28,000.</p><script>track()</script></main><footer>Privacy</footer></body></html>`;
    const text = htmlToListingText(page);
    expect(text).toContain("Salary £28,000.");
    expect(text).not.toMatch(/Home Jobs|track\(\)|Privacy/);
  });
});

/** A dev user with a username, published exhbts and a plan, signed in on /job-links. */
async function signInAs(page: Page, username: string, plan: "premium" | "max", count = 2) {
  await page.goto(`/dev/portfolio?username=${username}&plan=${plan}&count=${count}`);
  await page.goto(`/auth/dev?email=${username}@example.com&next=/portfolio`);
  await expect(page.getByRole("heading", { level: 2, name: "Job links" })).toBeVisible();
}

async function openNewForm(page: Page) {
  await page.getByRole("link", { name: "New job link" }).click();
  await expect(page.locator("form[data-ready=true]")).toBeAttached();
}

const picks = (page: Page) => page.getByRole("list", { name: "Picks, in order" }).getByRole("listitem");

test.describe("job link pages", () => {
  test("Max: paste a description, check the picks, reorder, edit the intro, switch the address, turn off and on, delete", async ({ page }) => {
    await asItWas(page);
    test.slow(); // one long scenario; each page compiles on first visit in the dev server
    await signInAs(page, "jlmax", "max");
    let { violations } = await axe(page);
    expect(violations.map((v) => `list ${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);

    await openNewForm(page);
    await page.getByLabel("Company", { exact: true }).fill("Acme");
    await page.getByLabel("Role title", { exact: true }).fill("Graduate Data Analyst");
    await page.getByLabel("Job description", { exact: true }).fill(DESCRIPTION);
    // The suffixed address is the default.
    await expect(page.getByRole("radio", { name: /With a short code/ })).toBeChecked();
    await page.getByRole("button", { name: "Pick my projects" }).click();

    await page.waitForURL(/\/job-links\/[0-9a-f-]{36}$/);
    const editor = page.url();
    await expect(page.getByRole("heading", { level: 1, name: "Acme · Graduate Data Analyst" })).toBeVisible();
    await expect(picks(page)).toHaveCount(2);
    // Footfall shares three skills with the description, so it comes first, with its reason.
    await expect(picks(page).nth(0)).toContainText(FOOTFALL);
    await expect(picks(page).nth(0)).toContainText("SQL, Time series, Excel");
    await expect(picks(page).nth(1)).toContainText(GP);
    await expect(page.getByTestId("job-link-address")).toHaveText(/^jlmax\.exhbt\.co\.uk\/acme-[a-z0-9]{4}$/);
    // The owner is told how the employer sees each reason, and that a reason can't be reworded (audit H16).
    await expect(page.getByText("In the order the employer sees them. Employers see each reason under its project, labelled as written automatically by Exhbt. You can't reword a reason; if one is wrong, remove that pick.")).toBeVisible();

    ({ violations } = await axe(page));
    expect(violations.map((v) => `edit ${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);

    // Reorder.
    await page.getByRole("button", { name: `Move ${FOOTFALL} down` }).click();
    await expect(picks(page).nth(0)).toContainText(GP);
    await page.reload();
    await expect(picks(page).nth(0)).toContainText(GP);
    await expect(picks(page).nth(1)).toContainText(FOOTFALL);

    // Edit the intro (the field is read-only until the page has hydrated).
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await page.getByLabel(/A line or two to the employer/).fill("I forecast library footfall and cut missed appointments.");
    await page.getByRole("button", { name: "Save intro" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
    await page.goto(editor);
    await expect(page.getByLabel(/A line or two to the employer/)).toHaveValue("I forecast library footfall and cut missed appointments.");

    // Remove one, then add it back: it comes back with the reason it had.
    await expect(picks(page).nth(0)).toContainText(GP);
    const gpReason = await picks(page).nth(0).locator("[data-pick-reason]").textContent();
    expect(gpReason).toMatch(/^Placeholder/);
    await page.getByRole("button", { name: `Remove ${GP}` }).click();
    await expect(picks(page)).toHaveCount(1);
    await page.getByLabel("Pick a project").selectOption({ label: GP });
    await page.getByRole("button", { name: "Pick", exact: true }).click();
    await expect(picks(page)).toHaveCount(2);
    await expect(picks(page).nth(1)).toContainText(GP);
    await expect(picks(page).nth(1).locator("[data-pick-reason]")).toHaveText(gpReason!);

    // The clean address, and back.
    await page.getByRole("button", { name: "Use a clean address" }).click();
    await expect(page.getByTestId("job-link-address")).toHaveText("jlmax.exhbt.co.uk/acme");
    await page.getByRole("button", { name: "Use an address with a code" }).click();
    await expect(page.getByTestId("job-link-address")).toHaveText(/^jlmax\.exhbt\.co\.uk\/acme-[a-z0-9]{4}$/);
    const slug = (await page.getByTestId("job-link-address").textContent())!.split("/")[1]!;

    // The preview is the employer's page: heading, intro, tiles in order, each keeping the way back.
    await page.getByRole("link", { name: "Preview the page" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "For Acme · Graduate Data Analyst" })).toBeVisible();
    await expect(page.getByText("I forecast library footfall and cut missed appointments.")).toBeVisible();
    const tiles = page.locator("[data-job-page] ol > li > a[href*='?for=']");
    await expect(tiles).toHaveCount(2);
    await expect(tiles.nth(0)).toContainText(FOOTFALL);
    await expect(tiles.nth(0)).toHaveAttribute("href", `/p/jlmax/library-footfall?for=${slug}`);
    await page.getByRole("link", { name: "Back to editing" }).click();

    // Off and on.
    await page.getByRole("button", { name: "Turn off" }).click();
    await expect(page.getByText("Off", { exact: true })).toBeVisible();
    await page.goto("/job-links");
    await expect(page.getByRole("list", { name: /Your job links/ })).toContainText("Off");
    await page.goto(editor);
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect(page.getByText("Live", { exact: true })).toBeVisible();

    // Delete, after a confirmation.
    await page.getByRole("button", { name: "Delete the link for Acme · Graduate Data Analyst" }).click();
    await page.getByRole("button", { name: "Yes, delete" }).click();
    await page.waitForURL(/\/portfolio/);
    await expect(page.getByRole("list", { name: /Your job links/ })).toHaveCount(0);
  });

  test("Premium sees what job links are and where to upgrade", async ({ page }) => {
    await signInAs(page, "jlprem", "premium", 1);
    await expect(page.getByTestId("upgrade-prompt")).toContainText("Links for each job come with Max.");
    await expect(page.getByRole("link", { name: /^Upgrade to Max/ })).toHaveAttribute("href", "/account/billing");
    await expect(page.getByRole("link", { name: "New job link" })).toHaveCount(0);
    // What the page the employer opens will print: the advert's own words on a page of tiles, our reason before them.
    for (const [set, says] of [["tiles", "and the words in it that each one answers. You reorder them"], ["off", "each with a reason. You reorder them"]] as const) {
      await page.request.get(`/dev/pages?set=${set}`, { maxRedirects: 0 });
      await page.goto("/job-links/new");
      await expect(page.getByTestId("upgrade-prompt")).toContainText("Links for each job come with Max.");
      await expect(page.getByRole("main")).toContainText(`of your projects that fit it best, ${says}`);
      await expect(page.getByLabel("Company", { exact: true })).toHaveCount(0);
    }
  });

  test("a link that gives only a few lines asks for a paste; a readable one is shown to check", async ({ page }) => {
    await signInAs(page, "jlfetch", "max");
    const origin = new URL(page.url()).origin;
    await openNewForm(page);
    await page.getByLabel("Company", { exact: true }).fill("Acme");
    await page.getByLabel("Role title", { exact: true }).fill("Graduate Data Analyst");
    await page.getByRole("radio", { name: "Use a link" }).check();

    await page.getByLabel("Link to the advert").fill(`${origin}/dev/listing`);
    await page.getByRole("button", { name: "Read the page" }).click();
    const alert = page.getByRole("alert").filter({ hasText: "few lines" });
    await expect(alert).toContainText("We could only read a few lines from that page.");
    await expect(alert).toContainText("paste it instead");
    await alert.getByRole("button", { name: "Paste it instead" }).click();
    await expect(page.getByLabel("Job description", { exact: true })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Paste the job description" })).toBeChecked();

    // A page with a readable advert: the text comes back to check before matching.
    await page.getByRole("radio", { name: "Use a link" }).check();
    await page.getByLabel("Link to the advert").fill(`${origin}/dev/listing?full=1`);
    await page.getByRole("button", { name: "Read the page" }).click();
    const read = page.getByLabel("The description we read");
    await expect(read).toHaveValue(/graduate data analyst to join our customer insight team/);
    await expect(read).not.toHaveValue(/Sign in/);
    await page.getByRole("button", { name: "Pick my projects" }).click();
    await page.waitForURL(/\/job-links\/[0-9a-f-]{36}$/);
    await expect(picks(page)).toHaveCount(2);
  });
});

/** The test server's address on a name.localhost host (Chromium resolves *.localhost to loopback). */
const on = (baseURL: string | undefined, name: string) => (baseURL ?? "").replace("//localhost", `//${name}.localhost`);

async function makeLink(page: Page, company: string, role: string, style: "suffix" | "clean" = "suffix") {
  await openNewForm(page);
  await page.getByLabel("Company", { exact: true }).fill(company);
  await page.getByLabel("Role title", { exact: true }).fill(role);
  await page.getByLabel("Job description", { exact: true }).fill(DESCRIPTION);
  if (style === "clean") await page.getByRole("radio", { name: /^Clean/ }).check();
  await page.getByRole("button", { name: "Pick my projects" }).click();
  await page.waitForURL(/\/job-links\/[0-9a-f-]{36}$/);
  return page.url();
}

test.describe("the public job page", () => {
  test("name.localhost/<slug> shows the job heading, intro and picks in order; ?for= gives the way back; it is noindex; off is a 404", async ({ page, baseURL }) => {
    await asItWas(page);
    await signInAs(page, "jlpub", "max");
    const editor = await makeLink(page, "Acme", "Graduate Data Analyst", "clean");
    await expect(page.getByTestId("job-link-address")).toHaveText("jlpub.exhbt.co.uk/acme");
    // Put the GP exhbt first (the stand-in ranks footfall first) and write the intro, so the order and the words are the person's.
    await page.getByRole("button", { name: `Move ${FOOTFALL} down` }).click();
    await expect(picks(page).nth(0)).toContainText(GP);
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await page.getByLabel(/A line or two to the employer/).fill("I cut missed appointments and forecast demand.");
    await page.getByRole("button", { name: "Save intro" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();

    const origin = on(baseURL, "jlpub");
    const res = await page.goto(`${origin}/acme`);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: "For Acme · Graduate Data Analyst" })).toBeVisible();
    await expect(page.getByText("I cut missed appointments and forecast demand.")).toBeVisible();
    // The picks are the portfolio's cards, in the person's order, each with the AI's reason under it.
    const cards = page.locator("[data-job-page] ol > li[data-card]");
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText(GP);
    await expect(cards.nth(1)).toContainText(FOOTFALL);
    await expect(cards.nth(1).locator("[data-reason]")).toContainText("SQL, Time series, Excel");
    await expect(cards.nth(0).locator("a")).toHaveAttribute("href", "/gp-reminders?for=acme");
    await expect(page.getByRole("link", { name: /See all of Amara Okafor's work/ })).toHaveAttribute("href", "/");
    // Never indexed, and no project frame around it.
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page).toHaveTitle("For Acme · Amara Okafor");
    await expect(page.locator("[data-exhbt-page]")).toHaveCount(0);
    const { violations } = await axe(page);
    expect(violations.map((v) => `public ${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);

    // Opening a pick keeps the way back to the job page.
    await cards.nth(0).locator("a").click();
    await page.waitForURL(`${origin}/gp-reminders?for=acme`);
    await expect(page.getByRole("heading", { level: 1, name: GP })).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to Acme" })).toHaveAttribute("href", "/acme");
    // Without ?for=, or with one that isn't a live link, there is no way back (and nothing about the company).
    await page.goto(`${origin}/gp-reminders`);
    await expect(page.getByRole("heading", { level: 1, name: GP })).toBeVisible();
    await expect(page.getByRole("link", { name: /Back to/ })).toHaveCount(0);
    await page.goto(`${origin}/gp-reminders?for=nothing-here`);
    await expect(page.getByRole("heading", { level: 1, name: GP })).toBeVisible();
    await expect(page.getByRole("link", { name: /Back to/ })).toHaveCount(0);

    // Off: not found on the public page, and no way back from a project.
    await page.goto(editor);
    await page.getByRole("button", { name: "Turn off" }).click();
    await expect(page.getByText("Off", { exact: true })).toBeVisible();
    expect((await page.goto(`${origin}/acme`))?.status()).toBe(404);
    await page.goto(`${origin}/gp-reminders?for=acme`);
    await expect(page.getByRole("heading", { level: 1, name: GP })).toBeVisible();
    await expect(page.getByRole("link", { name: /Back to/ })).toHaveCount(0);

    // On again: it is back. Deleted: gone.
    await page.goto(editor);
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect(page.getByText("Live", { exact: true })).toBeVisible();
    expect((await page.goto(`${origin}/acme`))?.status()).toBe(200);
    await page.goto(editor);
    await page.getByRole("button", { name: "Delete the link for Acme · Graduate Data Analyst" }).click();
    await page.getByRole("button", { name: "Yes, delete" }).click();
    await page.waitForURL(/\/portfolio/);
    expect((await page.goto(`${origin}/acme`))?.status()).toBe(404);
  });

  test("a job link and an exhbt never share a slug, and an unknown slug is a 404", async ({ page, baseURL }) => {
    await asItWas(page);
    await signInAs(page, "jlslug", "max");
    // A company named like one of the person's exhbts: the link takes the next free address.
    await makeLink(page, "Library footfall", "Analyst", "clean");
    await expect(page.getByTestId("job-link-address")).toHaveText("jlslug.exhbt.co.uk/library-footfall-2");
    const origin = on(baseURL, "jlslug");
    await page.goto(`${origin}/library-footfall`);
    await expect(page.getByRole("heading", { level: 1, name: FOOTFALL })).toBeVisible();
    await page.goto(`${origin}/library-footfall-2`);
    await expect(page.getByRole("heading", { level: 1, name: "For Library footfall · Analyst" })).toBeVisible();
    expect((await page.goto(`${origin}/no-such-job`))?.status()).toBe(404);
  });

  test("a downgrade takes the public page down", async ({ page, baseURL }) => {
    await asItWas(page);
    await signInAs(page, "jldown", "max");
    await makeLink(page, "Acme", "Analyst", "clean");
    const origin = on(baseURL, "jldown");
    expect((await page.goto(`${origin}/acme`))?.status()).toBe(200);
    // Same person, now on Premium: the link is still stored, but the plan no longer includes job links.
    await page.goto("/dev/plan?plan=premium&next=/job-links");
    expect((await page.goto(`${origin}/acme`))?.status()).toBe(404);
    // Neither the list nor the link's own page calls it live.
    await page.goto("/portfolio#job-links");
    const list = page.getByRole("list", { name: /Your job links/ });
    await expect(list).toContainText("Not open");
    await expect(list).toContainText("Employers get “not found” on your plan.");
    await expect(list.getByText("Live", { exact: true })).toHaveCount(0);
    await list.getByRole("link", { name: "Edit Acme · Analyst" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Acme · Analyst" })).toBeVisible();
    await expect(page.getByText("Not open", { exact: true })).toBeVisible();
    await expect(page.getByText("Employers get “not found” on your plan.")).toBeVisible();
    await expect(page.getByText("Live", { exact: true })).toHaveCount(0);
    await page.goto("/dev/plan?plan=max&next=/job-links");
    expect((await page.goto(`${origin}/acme`))?.status()).toBe(200);
  });
});
