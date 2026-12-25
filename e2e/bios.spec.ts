import type { Page } from "@playwright/test";
import type { IntroSuggestion } from "../app/(app)/portfolio/suggest-intro";
import type { BuilderState } from "../app/(app)/portfolio/steps";
import { AIM_MAX_CHARS, aimOf, aimProblem, nextAim } from "../lib/aim";
import { factsAsText, hasIntroFacts, introProjects, standInLines, type IntroFacts } from "../lib/ai/intro-facts";
import { callsThemTheJob, claimsFit, goodLines, houseWordsIn, inventedFigures, jobTitlesIn, lineProblem, sentencesOf, tidyLine, wholeSentences } from "../lib/ai/line-checks";
import { emptyDoc, validateForPublish } from "../lib/exhbt/blocks";
import { galleryDoc, sampleDocs } from "../lib/exhbt/sample";
import { CustomiseSchema } from "../lib/portfolio-customise";
import { DEFAULT_LAYOUT, normaliseLayout, publicLayout, withAim } from "../lib/portfolio-layout";
import { countWords, PROFILE_LIMITS } from "../lib/portfolio-profile";
import { withLinks } from "./fixtures/job-links";
import { FULL, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { READY, expect, fresh, openEditor, seed, signIn, test, typeIn, waitSaved } from "./portfolio-editor";

// A bio is framed to the job (decision 0042): where the job or industry a person wants comes from, that no one else
// is ever sent it, and what a suggested line must pass. The rules first, with no browser; then the server, through
// /dev/intro and the editor's own save. The job links' wording is in e2e/phase2-joblinks.spec.ts.

const WORDS = PROFILE_LIMITS.suggestedIntroWords;

test.describe("The job or industry they want, no browser", () => {
  test("what they told us comes first, then the roadmap's job, then the page's Looking for line, else we ask", () => {
    const all = { told: "Museum archivist", targetRole: "Librarian", lookingFor: "Graduate roles in archives" };
    expect(aimOf(all)).toEqual({ aim: "Museum archivist", from: "you" });
    expect(aimOf({ ...all, told: "" })).toEqual({ aim: "Librarian", from: "roadmap" });
    expect(aimOf({ ...all, told: "", targetRole: "  " })).toEqual({ aim: "Graduate roles in archives", from: "page" });
    expect(aimOf({ told: "", targetRole: undefined, lookingFor: null })).toBeNull();
    // A roadmap's job can be a long description: one line, cut between words.
    const long = aimOf({ targetRole: `Data\nanalyst ${"somewhere ".repeat(30)}` })!.aim;
    expect(long.length).toBeLessThanOrEqual(AIM_MAX_CHARS);
    expect(long).toMatch(/^Data analyst somewhere .*somewhere…$/);
  });

  test("it is kept in the layout, tidied; a page is given the layout without it; a save that sends none keeps it", () => {
    const layout = normaliseLayout({ v: 1, slots: ["featured"], tiles: {}, header: {}, aim: "  Museum   archivist " });
    expect(layout.aim).toBe("Museum archivist");
    expect(publicLayout(layout)).toEqual({ v: 1, slots: ["featured"], tiles: {}, header: { skills: true, linkedin: true } });
    // Damaged or too long: none, and nothing else is lost.
    for (const aim of [7, null, "x".repeat(AIM_MAX_CHARS + 1)]) expect(normaliseLayout({ aim })).toEqual({ ...DEFAULT_LAYOUT, tiles: {} });
    expect(withAim(DEFAULT_LAYOUT, "Law").aim).toBe("Law");
    expect("aim" in withAim(DEFAULT_LAYOUT, "")).toBe(false);

    const state = { order: [], sections: [], hidden: [], featured: null, themeId: "exhbt", header: { skills: true, linkedin: true }, tiles: {} };
    expect(CustomiseSchema.parse(state).aim).toBeUndefined();
    expect(CustomiseSchema.parse({ ...state, aim: " Law " }).aim).toBe("Law");
    expect(CustomiseSchema.safeParse({ ...state, aim: "x".repeat(AIM_MAX_CHARS + 1) }).success).toBe(false);
    expect(nextAim("Law", undefined)).toBe("Law");
    expect(nextAim("Law", "")).toBe("");
    expect(nextAim("Law", "Archives")).toBe("Archives");
    expect(aimProblem(undefined)).toBeNull();
    expect(aimProblem("x".repeat(AIM_MAX_CHARS + 1))).toContain(String(AIM_MAX_CHARS));
  });
});

test.describe("The checks on a line, no browser", () => {
  const facts = "I logged 212 letters. Missed shifts fell from six a month to one. 18 people took part. No-shows fell to 7.9%. We raised £2,000.";
  const problem = (line: string, aim = "Museum archivist") => lineProblem(tidyLine(line), { facts, aim, words: WORDS });

  test("a line is tidied, and never cut", () => {
    expect(tidyLine(' 1. “I read 212 wartime letters home” ')).toBe("I read 212 wartime letters home.");
    expect(tidyLine("I read 212 letters — most about food")).toBe("I read 212 letters, most about food.");
    expect(tidyLine("I wrote up “Where do students sit?”")).toBe("I wrote up “Where do students sit?”");
    expect(tidyLine("  ")).toBe("");
    expect(sentencesOf("I read 212 letters. Most are about food.")).toEqual(["I read 212 letters.", "Most are about food."]);
    expect(sentencesOf("I asked “Why?” of 18 people in the U.K. and France, by 7.9%.")).toHaveLength(1);
    expect(wholeSentences("I read letters. Most of them are about food.", 5)).toBe("I read letters.");
    expect(wholeSentences("I read a great many letters.", 5)).toBe("");
    // A full stop that shortens a word ends nothing.
    for (const line of ["I used an approx. 13% cut in waits.", "I worked at Acme Ltd. in Leeds.", "I read Smith et al. and tested it.", "I read No. 1 of 40 letters."]) expect(sentencesOf(line), line).toHaveLength(1);
    expect(sentencesOf("I read 212 letters. 40 were about food.")).toHaveLength(2);
  });

  test("a figure must be in the facts, by value, and a percentage must be one there", () => {
    expect(inventedFigures("I logged 212 letters, 6 shifts and £2k.", facts)).toEqual([]);
    expect(inventedFigures("I cut no-shows to 7.9 per cent for eighteen people.", facts)).toEqual([]);
    expect(inventedFigures("I logged 300 letters.", facts)).toEqual(["300"]);
    expect(inventedFigures("I cut no-shows by 18%.", facts)).toEqual(["18%"]);
    expect(inventedFigures("I read hundreds of letters in twenty-five days.", facts)).toEqual(["twenty-five", "hundreds"]);
    // How many projects a job link has is dealt with there (e2e/phase2-joblinks.spec.ts); here it is a figure like any other.
    expect(inventedFigures("These three projects.", facts)).toEqual(["three"]);
    // A figure that starts with its point.
    expect(inventedFigures("My model reached an R² of 0.82.", "R² = .82")).toEqual([]);
  });

  test("a fraction or a multiple must be in the facts too, as that ratio, and is never worked out from two figures", () => {
    const waits = "Waits fell from 40 to 31 minutes. I'm in my third year.";
    for (const [line, raw] of [
      ["I halved waits.", "halved"],
      ["Waits took half as long.", "half"],
      ["I cut waits by a third.", "a third"],
      ["I cut waits by a quarter.", "a quarter"],
      ["I cut waits for two-thirds of patients.", "two-thirds"],
      ["I doubled sales.", "doubled"],
      ["Sign-ups were twice as high.", "twice"],
      ["I tripled the response rate.", "tripled"],
      ["I have one year of Python.", "one"],
    ] as const) {
      expect(inventedFigures(line, waits), line).toEqual([raw]);
    }
    // The same ratio, in the same words, in others or as a percentage.
    expect(inventedFigures("I halved waits.", "Waits are half what they were.")).toEqual([]);
    expect(inventedFigures("I halved waits.", "Waits fell by 50%.")).toEqual([]);
    expect(inventedFigures("I cut waits by a third.", "Waits fell by 33%.")).toEqual([]);
    expect(inventedFigures("Two thirds came back.", "66.7% came back.")).toEqual([]);
    expect(inventedFigures("I doubled sales.", "Sales were twice last year's.")).toEqual([]);
    expect(inventedFigures("I have one year of Python.", "Python, 1 year")).toEqual([]);
    expect(inventedFigures("I halved waits.", "50 people waited.")).toEqual(["halved"]);
    // A place in an order, or a name, is not a ratio.
    for (const line of ["I'm a third-year student.", "I ran my first survey.", "I ran a double-blind trial.", "I met patients one at a time."]) expect(inventedFigures(line, waits), line).toEqual([]);
    expect(inventedFigures("I doubled sales.", "A double-blind trial.")).toEqual(["doubled"]);
  });

  test("a line never says they fit the job, want it or are interested in it", () => {
    for (const line of [
      "I'd be a great fit for a nursing team.",
      "I’m the ideal candidate for this role.",
      "My coursework makes me well suited to a clinic.",
      "Its forecasts are a perfect match for your team.",
      "I want a career in nursing.",
      "I'm looking for a nursing job.",
      "I'm passionate about data and want to work in analysis.",
      "I'd love to join your team.",
      "I read 212 letters. I hope to work in a museum.",
      "Looking for a first job in a museum.",
    ]) {
      expect(claimsFit(line), line).toBe(true);
    }
    // What their work was about is not a claim about them.
    for (const line of ["I asked 18 people what they want to change.", "I found which plants are suited to shade.", "I surveyed 18 students interested in cycling.", "I tested whether labels were fit for purpose.", "I read 212 letters looking for food."]) {
      expect(claimsFit(line), line).toBe(false);
    }
    expect(problem("I want to work with 212 letters")).toBe("claim");
  });

  test("our banned words are found in any ending", () => {
    expect(houseWordsIn("I leveraged robust data and streamlined it.")).toEqual(["leverage", "streamline", "robust"]);
    expect(houseWordsIn("It’s worth noting I read letters in order to learn.")).toEqual(["it's worth noting", "in order to"]);
    expect(houseWordsIn("I read 212 wartime letters home.")).toEqual([]);
  });

  test("a job title is read out of what they typed, and an industry has none", () => {
    expect(jobTitlesIn("Graduate data analysts or UX designer roles")).toEqual(["data analyst", "ux designer"]);
    expect(jobTitlesIn("A first job as a solicitor in the UK")).toEqual(["solicitor"]);
    expect(jobTitlesIn("Software engineer internship, fintech")).toEqual(["software engineer"]);
    for (const industry of ["Archives", "Marketing", "Renewable energy sector", "Cyber security"]) expect(jobTitlesIn(industry), industry).toEqual([]);
  });

  test("nobody is called by the job they want", () => {
    for (const line of ["I'm a museum archivist who read 212 letters.", "I’m an aspiring archivist.", "As an archivist, I read 212 letters.", "Archivist with 212 letters read.", "I work as a museum archivist."]) {
      expect(callsThemTheJob(line, "Graduate museum archivist"), line).toBe(true);
    }
    for (const line of ["I read 212 letters for a museum.", "I'm a history student who read 212 letters.", "I asked an archivist about 212 letters."]) {
      expect(callsThemTheJob(line, "Graduate museum archivist"), line).toBe(false);
    }
    // For an industry, the person it makes of them counts; the subject doesn't.
    expect(callsThemTheJob("I'm a marketer who ran two stalls.", "Marketing")).toBe(true);
    expect(callsThemTheJob("I'm a marketing student who ran two stalls.", "Marketing")).toBe(false);
    // Whatever the title ends in, and where the person's name shares little or nothing with the field's.
    for (const [line, aim] of [
      ["I'm a nurse who cut clinic waits.", "Nursing"],
      ["I'm an investment banker who built models.", "Investment banking"],
      ["I'm a banker.", "Investment banking"],
      ["I'm a buyer.", "Fashion buying"],
      ["I'm a barrister.", "Law"],
      ["I'm a doctor.", "Medicine"],
      ["I'm a paralegal.", "Paralegal"],
      ["I'm a policy lead.", "Policy lead"],
      ["I'm head of data.", "Head of data"],
      ["I'm a social worker.", "Social work"],
    ] as const) {
      expect(callsThemTheJob(line, aim), line).toBe(true);
    }
    for (const [line, aim] of [
      ["I'm a law student.", "Law"],
      ["I'm a nursing student who cut waits.", "Nursing"],
      ["I'm head of a student society.", "Head of data"],
      ["Lead times fell in my warehouse project.", "Policy lead"],
      ["Data analysis of 212 letters.", "Data analysis"],
    ] as const) {
      expect(callsThemTheJob(line, aim), line).toBe(false);
    }
  });

  test("each fault drops the line, and the good ones keep their order", () => {
    expect(problem("I read 212 wartime letters home")).toBeNull();
    expect(problem("I read 212 letters!")).toBe("exclamation");
    expect(problem("I read 300 letters")).toBe("figure");
    expect(problem("I read 212 letters. Most are about food.")).toBe("sentences");
    expect(problem("I harnessed 212 letters")).toBe("house word");
    // One of their own words is not dropped.
    expect(lineProblem("I wrote about foster care in Leeds.", { facts: "Foster care in Leeds", aim: "", words: WORDS })).toBeNull();
    expect(problem("I'm an archivist with 212 letters")).toBe("job title");
    expect(problem(`I ${"really ".repeat(WORDS)}read`)).toBe("words");
    expect(problem("")).toBe("empty");

    const rules = { facts, aim: "Museum archivist", words: WORDS };
    expect(goodLines(["I read 300 letters", "I logged 212 letters", "I logged 212 letters.", "I cut missed shifts to one a month", "I raised £2,000", "I ran a stall"], rules)).toEqual([
      "I logged 212 letters.",
      "I cut missed shifts to one a month.",
      "I raised £2,000.",
    ]);
    expect(goodLines(["I read 300 letters", "Amazing!"], rules)).toEqual([]);
  });
});

test.describe("The facts and the stand-in, no browser", () => {
  const idea = { ...emptyDoc(), title: "Catalogue a museum's letters", context: "Project from my Exhbt roadmap", skills: ["Cataloguing"], gap: [{ t: "Catalogue 500 letters for a museum." }] };
  const facts = (over: Partial<IntroFacts> = {}): IntroFacts => ({
    name: "Sam",
    headline: "",
    location: "",
    situation: "",
    education: "",
    skills: "",
    cv: "",
    projects: introProjects([{ doc: idea, published: null }, ...sampleDocs.slice(0, 2).map((doc) => ({ doc, published: doc }))]),
    ...over,
  });

  test("an unpublished exhbt with nothing written on what it found is left out, and each one kept goes with its summary", () => {
    const f = facts();
    expect(f.projects.map((p) => p.title)).toEqual([sampleDocs[0]!.title, sampleDocs[1]!.title]);
    const text = factsAsText(f);
    expect(text).toContain("What it found: 3-hour reminders cut missed appointments from 7.9% to 6.5%.");
    expect(text).not.toContain("Cataloguing");
    expect(introProjects([{ doc: idea, published: null }])).toEqual([]);
  });

  test("a published exhbt is work done, so it goes in without a summary, with the line under its title instead", () => {
    const full = galleryDoc(["a", "b", "c"]);
    const doc = { ...full, summary: undefined, sections: full.sections.filter((s) => s.kind === "image") };
    expect(validateForPublish(doc)).toEqual([]);
    expect(introProjects([{ doc, published: null }])).toEqual([]);
    const f = facts({ projects: introProjects([{ doc, published: doc }]) });
    expect(f.projects).toEqual([{ title: doc.title, context: doc.context, summary: "", about: "The Law Society asked for a Freshers' Week campaign to reach first-years who don't study law.", did: "Read the brief and past sign-ups; Sketched three poster ideas; Tested two with 20 students", skills: doc.skills }]);
    // The page prints what each project found, so a line about the person starts from what they did, and only from their own part of it.
    expect(factsAsText(f)).toContain("What they did: Read the brief and past sign-ups; Sketched three poster ideas");
    expect(factsAsText(facts({ projects: introProjects([{ doc, published: { ...doc, myRole: "The posters" } }]) }))).toContain("Their own part, others did the rest: The posters");
    expect(hasIntroFacts(f)).toBe(true);
    expect(factsAsText(f)).toContain("What it is about: The Law Society asked for");
    expect(goodLines(standInLines(f, "Marketing"), { facts: factsAsText(f), aim: "Marketing", words: WORDS }).length).toBeGreaterThan(0);
  });

  test("the lines pass every check, lead with different work, and put the work nearest the job first", () => {
    const f = facts({ education: "BSc Data Science, University of Example, 2026. Expected 2:1." });
    const lines = (aim: string) => goodLines(standInLines(f, aim), { facts: factsAsText(f), aim, words: WORDS });
    expect(lines("Library assistant")).toEqual([
      "Weekly forecasts landed within 6% of the real count.",
      "3-hour reminders cut missed appointments from 7.9% to 6.5%.",
      "My projects use Python, pandas and Logistic regression.",
    ]);
    expect(lines("GP practice manager")[0]).toBe("3-hour reminders cut missed appointments from 7.9% to 6.5%.");
    // One project and nothing else still gives something to choose from.
    const one = { ...f, education: "", projects: f.projects.slice(0, 1) };
    expect(goodLines(standInLines(one, "Law"), { facts: factsAsText(one), aim: "Law", words: WORDS }).length).toBeGreaterThan(1);
  });
});

/* ---------- the server ---------- */

const known = async (page: Page) => (await page.request.get("/dev/intro")).json();
const suggest = async (page: Page, body: { draft?: unknown; aim?: string } = {}): Promise<IntroSuggestion> => {
  const res = await page.request.post("/dev/intro", { data: body });
  expect(res.status(), await res.text()).toBe(200);
  return res.json();
};

/** The fixture with this job or industry stored, as a save stores it. */
const aiming = (f: PortfolioFixture, aim: string): PortfolioFixture => ({ ...f, layout: { ...(f.layout as object), aim } });
const notLooking = (f: PortfolioFixture): PortfolioFixture => ({ ...f, person: { ...f.person, lookingFor: undefined } });

test.describe("Suggest an intro on the server", () => {
  test("three lines of one short sentence each, framed for what they typed, with the nearest work first", async ({ page }) => {
    const f = fresh(notLooking(FULL), "biolines");
    await seed(page, f);
    await signIn(page, f.username, "/account");

    // Nothing says what they want, so it asks; what they type is enough, saved or not.
    expect(await known(page)).toEqual({ aimKnown: "", aimFrom: null });
    expect(await suggest(page)).toMatchObject({ ok: false, needAim: true });
    const r = await suggest(page, { aim: "  Sustainability   officer " });
    if (!r.ok) throw new Error(r.error);
    expect(r).toMatchObject({ aim: "Sustainability officer", aimFrom: "you" });
    expect(r.intros).toHaveLength(3);
    expect(new Set(r.intros).size).toBe(3);
    for (const line of r.intros) {
      expect(countWords(line), line).toBeLessThanOrEqual(WORDS);
      expect(sentencesOf(line), line).toHaveLength(1);
      expect(line).not.toContain("officer");
    }
    expect(r.intros[0]).toBe("I used Python and Data cleaning for my Year 3 sustainability module.");
    // Asking saves nothing.
    expect(await known(page)).toEqual({ aimKnown: "", aimFrom: null });
    // Too long to be a job: it says so, and asks again.
    expect(await suggest(page, { aim: "x".repeat(AIM_MAX_CHARS + 1) })).toMatchObject({ ok: false, needAim: true, error: expect.stringContaining(String(AIM_MAX_CHARS)) });
  });

  test("what they told us comes before their newest roadmap's job, which comes before the page's Looking for line", async ({ page }) => {
    const f = fresh(FULL, "bioorder");
    await seed(page, f);
    await signIn(page, f.username, "/account");
    const looking = FULL.person.lookingFor!;
    expect(await known(page)).toEqual({ aimKnown: looking, aimFrom: "page" });
    // The line as it is on screen, saved or not.
    expect(await suggest(page, { draft: { lookingFor: "Work in a museum" } })).toMatchObject({ ok: true, aim: "Work in a museum", aimFrom: "page" });

    const made = await page.request.post("/dev/events", { data: { tag: f.username, roadmaps: [{ ipHash: "bios", mine: true }] } });
    expect(made.status(), await made.text()).toBe(200);
    expect(await known(page)).toEqual({ aimKnown: "Seeded role", aimFrom: "roadmap" });
    expect(await suggest(page)).toMatchObject({ ok: true, aim: "Seeded role", aimFrom: "roadmap" });

    await seed(page, aiming(f, "Museum archivist"));
    expect(await known(page)).toEqual({ aimKnown: "Museum archivist", aimFrom: "you" });
    expect(await suggest(page)).toMatchObject({ ok: true, aim: "Museum archivist", aimFrom: "you" });
    // Taken out on screen, before it is saved: back to the roadmap's.
    expect(await suggest(page, { aim: "" })).toMatchObject({ ok: true, aim: "Seeded role", aimFrom: "roadmap" });
  });

  test("signed out, it says so", async ({ page }) => {
    const r = await suggest(page, { aim: "Law" });
    expect(r.ok).toBe(false);
  });
});

test.describe("The job or industry is saved with the portfolio, and only its owner is given it", () => {
  test("a save stores it; one from a tab that sends none keeps it; an empty one clears it; one too long is refused", async ({ page }) => {
    test.slow();
    const f = fresh(notLooking(FULL), "biosave");
    await openEditor(page, f);
    const saving = page.waitForRequest((r) => r.method() === "POST" && Boolean(r.headers()["next-action"]) && (r.postData() ?? "").includes("Times things"));
    await typeIn(page, "profile.headline", "Times things");
    const save = await saving;
    await waitSaved(page);
    const [state] = JSON.parse(save.postData()!) as [BuilderState];
    const headers = Object.fromEntries(Object.entries(save.headers()).filter(([k]) => !["cookie", "content-length", "host", "connection", "accept-encoding"].includes(k)));
    /** The editor's own save, sent again with this aim, or with none, as a tab from before there was one sends it. */
    const send = async (aim: string | undefined) => {
      const res = await page.request.post(save.url(), { headers, data: JSON.stringify([{ ...state, arrangement: { ...state.arrangement, aim } }]) });
      expect(res.status()).toBe(200);
      return res.text();
    };

    expect(await send(" Museum  archivist ")).toContain('"ok":true');
    expect(await known(page)).toEqual({ aimKnown: "Museum archivist", aimFrom: "you" });
    expect(await send(undefined)).toContain('"ok":true');
    expect(await known(page)).toEqual({ aimKnown: "Museum archivist", aimFrom: "you" });
    expect(await send("x".repeat(AIM_MAX_CHARS + 1))).toContain(`Keep the job or industry to ${AIM_MAX_CHARS} characters or fewer.`);
    expect(await known(page)).toEqual({ aimKnown: "Museum archivist", aimFrom: "you" });
    expect(await send("")).toContain('"ok":true');
    expect(await known(page)).toEqual({ aimKnown: "", aimFrom: null });
  });

  test("no page anyone else can open has it, in its HTML or in the data sent with it", async ({ page }) => {
    test.slow();
    const SECRET = "Zebrafish curator";
    const f = aiming(withLinks("biopriv"), SECRET);
    await seed(page, f);
    // Signed out, as a visitor.
    for (const path of ["", "/lunch-queue", "/northfield-analyst", "/lunch-queue?for=northfield-analyst"]) {
      for (const headers of [undefined, { RSC: "1" }]) {
        const where = `${path || "/"} ${headers ? "data" : "html"}`;
        const res = await page.request.get(`/p/${f.username}${path}`, { headers });
        expect(res.status(), where).toBe(200);
        const text = await res.text();
        expect(text, where).toContain("Maya Clarke");
        expect(text, where).not.toContain(SECRET);
      }
    }
    // It was there to be sent: its owner's builder has it.
    await signIn(page, f.username, "/account");
    expect(await known(page)).toEqual({ aimKnown: SECRET, aimFrom: "you" });
  });

  test("the job typed in Suggest an intro is saved, and is nowhere in the public page once a line for it is there", async ({ page, browser }) => {
    test.slow();
    const SECRET = "Zebrafish curator";
    const f = fresh(notLooking(FULL), "biotyped");
    await openEditor(page, f);
    await page.locator(`${READY} [data-tools="intro"]`).getByRole("button", { name: "Suggest an intro", exact: true }).click();
    const box = page.getByRole("dialog", { name: "Suggest an intro" });
    await box.getByRole("textbox", { name: "The job or industry you want" }).fill(SECRET);
    await box.getByRole("button", { name: "Write my lines" }).click();
    const line = box.getByRole("list", { name: "Lines to choose from" }).getByRole("button").first();
    const words = (await line.innerText()).trim();
    await line.click();
    await waitSaved(page);
    expect(await known(page)).toEqual({ aimKnown: SECRET, aimFrom: "you" });
    const visitor = await browser.newContext();
    for (const headers of [undefined, { RSC: "1" }]) {
      const text = await (await visitor.request.get(new URL(`/p/${f.username}`, page.url()).href, { headers })).text();
      expect(text).toContain(words);
      expect(text).not.toContain(SECRET);
    }
    await visitor.close();
  });
});
