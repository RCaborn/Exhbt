import { expect, test } from "@playwright/test";
import { MB } from "../lib/draft-limits";
import type { HomeProject } from "../lib/portfolio-home";
import { answersOf, askAnswer, claimAnswer, draftAnswer, nextJob, type Job } from "../lib/start/build";
import { NO_STUDY } from "../lib/start/study-line";
import {
  backFrom, canStandOn, cleanStart, firstName, hasSaid, hasWork, newStart, openStart as openAs, progressOf, QUESTIONS, questionsFor, screenOf, startReducer, stepParam, whoOf, whyNot,
  type KeptStart, type StartAction, type StartState, type Step, type Who,
} from "../lib/start/state";
import type { BuildFound, StartAccount } from "../lib/start-types";

/** The start's state (decision 0045): the steps, what an answer allows, Back, a refresh, and the build picking up where it stopped. */

const NOW = new Date("2026-12-22T12:00:00Z");
const AT = NOW.getTime();
/** Signed out, with room figures of its own so that a change to the plans leaves these tests alone. */
const OUT: Who = { ...whoOf(null), perFileBytes: 10 * MB, leftBytes: 10 * MB };
const IN: Who = { ...OUT, signedIn: true };
const USED: Who = { ...IN, projects: 1, draft: { ok: false, why: "used", reason: "You've used your draft.", freeAt: null } };
const COUNTS = { words: 6240, pages: 14, visuals: 2 };
const HOME = { id: "p1", title: "Forecasting demand" } as HomeProject;
const PROJECT = { id: "p1", title: "Forecasting demand", format: "research" as const, found: 9, flagged: 2 };

const ACCOUNT: StartAccount = {
  id: "u", name: "Priya Shah", studies: [], aim: "", hasPhoto: false, username: "priya", plan: "premium", trial: false, link: { ok: true }, projects: 2, newest: null, room: { ok: true }, draft: { ok: true }, storageLeftBytes: 5, perFileBytes: 6,
};

type Opened = Parameters<typeof openAs>[0];
/** A load of /build with this person's own answers, unless a test says whose they are. */
const openStart = (a: Omit<Opened, "mine"> & { mine?: boolean }) => openAs({ mine: true, ...a });

const run = (s: StartState, ...actions: StartAction[]) => actions.reduce(startReducer, s);
const next: StartAction = { do: "next", now: NOW };
const file = (id = "a", bytes = MB): StartAction => ({ do: "file", id, name: `${id}.pdf`, bytes });
const read = (id = "a", words = COUNTS.words): StartAction => ({ do: "file-read", id, counts: { ...COUNTS, words } });
const free = (link: string): StartAction => ({ do: "link-said", link, said: "free" });
const asks = (who: Who, found: BuildFound | null = { state: "none" }, at = AT): StartAction => ({ do: "who", who, found, at });

/** Each question answered in full. */
const ANSWERS: Record<(typeof QUESTIONS)[number], StartAction[]> = {
  name: [{ do: "name", name: "Priya Shah" }],
  heading: [{ do: "heading", heading: "data" }],
  studying: [{ do: "study", study: { level: "undergrad", subject: "Physics", year: "2027" } }],
  work: [file(), read()],
  link: [{ do: "link", link: "priyashah" }, free("priyashah")],
};
const start = (who = OUT) => newStart(who, "b1");
/** The state standing on `step`, everything before it answered. */
const at = (step: Step, who = OUT): StartState => {
  let s = openStart({ saved: null, who, buildId: "b1", now: NOW, sameVisit: false, inApp: false });
  while (s.step !== step) {
    const before = s.step;
    s = run(s, ...(ANSWERS[s.step as keyof typeof ANSWERS] ?? []), next);
    if (s.step === before) throw new Error(`stuck on ${before} on the way to ${step}`);
  }
  return s;
};
const refresh = (s: StartState, who = s.who, more: Partial<Parameters<typeof openStart>[0]> = {}) =>
  openStart({ saved: cleanStart(JSON.parse(JSON.stringify(cleanStart(s)))), who, buildId: "new", now: NOW, sameVisit: true, inApp: false, param: stepParam(s.step), ...more });

test.describe("The road, no browser", () => {
  test("signed out: five questions, then the account", () => {
    let s = at("name");
    const seen: string[] = [];
    while (s.step !== "account") {
      seen.push(`${screenOf(s)} ${progressOf(s)!.at} of ${progressOf(s)!.of}`);
      expect(whyNot(s, NOW), s.step).not.toBeNull();
      expect(run(s, next)).toBe(s);
      s = run(s, ...ANSWERS[s.step as "name"], next);
    }
    expect(seen).toEqual(["name 0 of 5", "heading 1 of 5", "studying 2 of 5", "work 3 of 5", "link 4 of 5"]);
    expect(progressOf(s)).toEqual({ at: 5, of: 5, last: true });
    expect(s.build.begun).toBe(false);
  });

  test("signed in: only what the account hasn't got, and no account screen", () => {
    const s = at("build", { ...IN, name: true, studies: true });
    expect(questionsFor(s)).toEqual(["heading", "work", "link"]);
    expect(s.build.begun).toBe(true);
    expect(progressOf(s)).toBeNull();
    expect(at("work", { ...IN, name: true, aim: true, studies: true, link: "priya" }).step).toBe("work");
  });

  test("the quiet ways on: not studying, work later, a link later. Nothing to add means no building screen", () => {
    let s = run(at("studying", IN), { do: "not-studying" });
    expect(s.step).toBe("work");
    s = run(s, { do: "work-later" });
    expect(s.step).toBe("link");
    s = run(s, { do: "link-later" });
    expect(s.step).toBe("build");
    expect(screenOf(s)).toBe("saving");
    expect(hasWork(s)).toBe(false);
  });

  test("a link put off is taken again only by what they do: our own suggestion leaves it put off, a letter typed doesn't", () => {
    const later = run(at("link"), { do: "link", link: "priyashah" }, { do: "link-later" });
    expect([later.step, later.noLink]).toEqual(["account", true]);
    const again = run(later, { do: "back" }, { do: "link", link: "priya-shah" });
    expect([again.step, again.link, again.noLink]).toEqual(["link", "priya-shah", true]);
    expect(run(again, { do: "link", link: "priya", typed: true }).noLink).toBe(false);
  });

  test("a quiet way on does nothing from another screen, so a slow second press can't skip one", () => {
    const s = at("link");
    expect(run(s, { do: "work-later" })).toBe(s);
    expect(run(s, { do: "not-studying" })).toBe(s);
    const name = at("name");
    expect(run(name, { do: "link-later" })).toBe(name);
  });

  test("Back goes one question back, keeps every answer, and isn't drawn on the first or while building", () => {
    let s = at("account");
    const back: (string | null)[] = [];
    while (backFrom(s)) {
      s = run(s, { do: "back" });
      back.push(s.step);
    }
    expect(back).toEqual(["link", "work", "studying", "heading", "name"]);
    expect(s.name).toBe("Priya Shah");
    expect(s.files).toHaveLength(1);
    expect(backFrom(at("build", IN))).toBeNull();
    const sent = run(at("account"), { do: "sent" });
    expect(screenOf(sent)).toBe("sent");
    expect(screenOf(run(sent, { do: "back" }))).toBe("account");
    const skipping = at("work", { ...IN, name: true, studies: true });
    expect(run(skipping, { do: "back" }).step).toBe("heading");
  });

  test("the browser's own Back and Forward go where the answers allow, and never out of a build", () => {
    const s = at("link");
    expect(run(s, { do: "go", step: "heading", now: NOW }).step).toBe("heading");
    expect(run(at("heading"), { do: "go", step: "link", now: NOW }).step).toBe("heading");
    expect(run(s, { do: "go", step: "nonsense", now: NOW }).step).toBe("link");
    expect(run(s, { do: "go", step: null, now: NOW }).step).toBe("link");
    expect(run(at("name"), { do: "go", step: "make", now: NOW }).step).toBe("name");
    const account = at("account");
    expect(run(account, { do: "back" }, { do: "go", step: "make", now: NOW }).step).toBe("account");
    expect(screenOf(run(account, { do: "sent" }, { do: "go", step: "make", now: NOW }))).toBe("account");
    const b = at("build", IN);
    for (const step of ["name", "link", "make", "done", null]) expect(run(b, { do: "go", step, now: NOW })).toBe(b);
  });

  test("a screen over the others stops Continue and goes when it is put away", () => {
    const s = run(at("work"), ...ANSWERS.work, { do: "aside", aside: "pause" });
    expect(screenOf(s)).toBe("pause");
    expect(run(s, next)).toBe(s);
    expect(screenOf(run(s, { do: "aside", aside: null }))).toBe("work");
  });
});

test.describe("What an answer allows, no browser", () => {
  const why = (s: StartState) => whyNot(s, NOW)?.say ?? null;

  test("the name", () => {
    for (const none of ["   ", "\u200b\u200b", "\u200d", "\u0007"]) expect(why(run(at("name"), { do: "name", name: none }))).toBe("Type your name to carry on.");
    for (const some of ["李", "क्षमा", "Zoë"]) expect(why(run(at("name"), { do: "name", name: some }))).toBeNull();
    expect(run(start(), { do: "name", name: " Priya   Shah" }).name).toBe("Priya Shah");
    expect(firstName(run(start(), { do: "name", name: "Priya Shah" }))).toBe("Priya");
    expect(firstName(run(start(), { do: "name", name: "Bartholomewchristopher Shah" }))).toBe("");
  });

  test("a choice and a typed job are one answer", () => {
    let s = run(at("heading"), { do: "heading", heading: "data" }, { do: "job", job: "Climate analyst" });
    expect([s.heading, s.job]).toEqual([null, "Climate analyst"]);
    s = run(s, { do: "heading", heading: "unsure" });
    expect([s.heading, s.job]).toEqual(["unsure", ""]);
    expect(why(s)).toBeNull();
    // Wiping the field doesn't take the choice with it.
    expect(run(s, { do: "job", job: "" }).heading).toBe("unsure");
  });

  test("a roadmap's job is there to start with, and says where it came from until it is changed", () => {
    const s = openStart({ saved: null, who: OUT, buildId: "b", now: NOW, sameVisit: false, inApp: false, roadmapJob: "Data analyst" });
    expect([s.job, s.fromRoadmap]).toEqual(["Data analyst", true]);
    expect(run(s, { do: "job", job: "Data" }).fromRoadmap).toBe(false);
  });

  test("work: still reading, a scan to choose about, a bad file, too few words, too many files, too big", () => {
    const w = at("work");
    expect(why(w)).toBe("Choose a file, or add work later.");
    expect(why(run(w, file()))).toBe("Still reading. One moment.");
    expect(why(run(w, file(), { do: "file-scan", id: "a" }))).toContain("Choose whether we read a.pdf");
    expect(why(run(w, file(), { do: "file-scan", id: "a" }, { do: "file-agreed", id: "a" }))).toBeNull();
    expect(why(run(w, file(), { do: "file-bad", id: "a", why: "x" }))).toBe("We can’t use that file. Remove it and add another, or add work later.");
    expect(why(run(w, file(), read("a", 12)))).toBe("We found only 12 words in that. Add the write-up as well, or add work later.");
    expect(why(run(w, file(), read("a", 1)))).toContain("only 1 word in");
    // One file that can't be used doesn't stop the ones that can.
    expect(why(run(w, file(), read(), file("b"), { do: "file-bad", id: "b", why: "x" }))).toBeNull();
    const many = Array.from({ length: 22 }, (_, i) => [file(`f${i}`, 1), read(`f${i}`)]).flat();
    expect(why(run(w, ...many))).toBe("One project takes 20 files. Remove 2 to carry on.");
    expect(why(run(w, file("a", 6 * MB), read(), file("b", 7 * MB), read("b")))).toBe("Together these are 13 MB, and Free holds 10 MB. Remove one to carry on.");
    expect(why(run({ ...w, who: { ...IN, leftBytes: 9.5 * MB } }, file("a", 14 * MB), read()))).toBe("You have 9 MB left on Free, and these are 14 MB. Remove one to carry on.");
  });

  test("agreeing to a scan only counts for a scan, and a late read of a removed file changes nothing", () => {
    const w = run(at("work"), file(), read());
    expect(run(w, { do: "file-agreed", id: "a" })).toBe(w);
    expect(run(w, { do: "file-off", ids: ["a"] }, read()).files).toEqual([]);
    expect(run(w, file()).files).toHaveLength(1);
  });

  test("adding a file takes back \"later\", and taking the last one off takes the folder's line", () => {
    let s = run(at("work"), { do: "work-later" }, { do: "back" }, { do: "left", line: "Left out 2" }, file());
    expect(s.later).toBe(false);
    s = run(s, { do: "file-off", ids: ["a"] });
    expect(s.left).toBeNull();
  });

  test("the link: its shape, waiting for the check, not free, and going on when it can't be checked", () => {
    const l = at("link");
    const typed = (link: string): StartAction => ({ do: "link", link, typed: true });
    expect(why(run(l, typed("ab")))).toContain("at least 3");
    expect(why(run(l, typed("priya-")))).toContain("hyphen");
    expect(why(run(l, typed("priya")))).toBe("Still checking. One moment.");
    expect(why(run(l, typed("priya"), free("priya")))).toBeNull();
    expect(why(run(l, typed("priya"), { do: "link-said", link: "priya", said: "not-free" }))).toContain("priya isn’t free");
    expect(why(run(l, typed("priya"), { do: "link-said", link: "priya", said: "unsure" }))).toBeNull();
    // A name we keep back reads the same as one somebody has.
    expect(why(run(l, typed("admin"), free("admin")))).toContain("admin isn’t free");
    // An answer about a name they have since typed over is thrown away.
    expect(why(run(l, typed("priya"), typed("priyas"), free("priya")))).toBe("Still checking. One moment.");
  });

  test("a link we filled in follows the name; one they typed stays, and a late suggestion doesn't take its place", () => {
    const filled = at("account");
    expect(run(filled, { do: "name", name: "Sam Lee" }).link).toBe("");
    expect(canStandOn(run(filled, { do: "name", name: "Sam Lee" }), "account", NOW)).toBe(false);
    const typed = run(at("link"), { do: "link", link: "Priya S", typed: true }, { do: "link", link: "priyashah" });
    expect(typed.link).toBe("priya-s");
    expect(run(typed, { do: "name", name: "Sam Lee" }).link).toBe("priya-s");
  });
});

test.describe("A refresh and coming back, no browser", () => {
  test("a refresh on every question lands on it with every answer", () => {
    for (const step of [...QUESTIONS, "account"] as Step[]) {
      const s = run(at(step), ...(ANSWERS[step as "name"] ?? []));
      const back = refresh(s);
      expect(back.step, step).toBe(step);
      expect(back.aside).toBeNull();
      expect(cleanStart(back)).toEqual(cleanStart(s));
    }
  });

  test("the email screen isn't kept: a refresh is back at the account", () => {
    expect(screenOf(refresh(run(at("account"), { do: "sent" })))).toBe("account");
  });

  test("a step typed by hand can't be reached before its answers", () => {
    expect(refresh(at("heading"), OUT, { param: "link" }).step).toBe("heading");
    expect(openStart({ saved: null, who: OUT, buildId: "b", now: NOW, sameVisit: false, inApp: false, param: "link" }).step).toBe("name");
    expect(refresh(at("link"), OUT, { param: "done" }).step).toBe("link");
  });

  test("a new visit says welcome back once there is something to come back to", () => {
    const s = refresh(at("work"), OUT, { sameVisit: false });
    expect(screenOf(s)).toBe("welcome");
    expect(screenOf(run(s, { do: "aside", aside: null }))).toBe("work");
    expect(screenOf(refresh(at("name"), OUT, { sameVisit: false }))).toBe("name");
    expect(hasSaid(at("name"))).toBe(false);
    expect(hasSaid(at("heading"))).toBe(true);
  });

  test("signing in goes on to the build, or to the first thing still missing", () => {
    const s = refresh(at("account"), IN, { sameVisit: false, param: "make" });
    expect([s.step, s.build.begun, s.aside]).toEqual(["build", true, null]);
    const half = { ...cleanStart(at("account"))!, link: "" };
    expect(openStart({ saved: half, who: IN, buildId: "b", now: NOW, sameVisit: true, inApp: false, param: "make" }).step).toBe("link");
    // The account already has a link: it is kept, and the question isn't asked.
    expect(openStart({ saved: half, who: { ...IN, link: "priya" }, buildId: "b", now: NOW, sameVisit: true, inApp: false, param: "make" }).step).toBe("build");
  });

  test("answers that were here before they signed in are asked about first, and nothing is built until they say", () => {
    for (const sameVisit of [true, false]) for (const param of ["make", "account", "work", null]) {
      const s = refresh(at("account"), IN, { mine: false, sameVisit, param });
      expect([screenOf(s), s.build.begun, nextJob(s)], `${sameVisit} ${param}`).toEqual(["welcome", false, null]);
      for (const a of [next, { do: "go", step: "make", now: NOW }, { do: "go", step: "work", now: NOW }] as StartAction[]) expect(run(s, a)).toBe(s);
      const clear = run(s, { do: "aside", aside: "clear" });
      expect([screenOf(clear), screenOf(run(clear, { do: "aside", aside: null }))]).toEqual(["clear", "welcome"]);
    }
    const yes = run(refresh(at("account"), IN, { mine: false, param: "make" }), { do: "mine" });
    expect([yes.step, yes.build.begun, screenOf(yes), nextJob(yes)]).toEqual(["build", true, "build", { job: "ask", waitMs: 0 }]);
    // Half way through, "Carry on" is back to where they were.
    expect(screenOf(run(refresh(at("work"), IN, { mine: false }), { do: "mine" }))).toBe("work");
    // Nothing had been said yet, so there is nothing to ask about.
    expect(screenOf(refresh(at("name"), IN, { mine: false }))).toBe("name");
    // It is for this load alone, and isn't kept.
    expect(cleanStart(refresh(at("account"), IN, { mine: false }))).not.toHaveProperty("whose");
  });

  test("signed in by a link opened in another tab, the tab that has their file goes on", () => {
    const s = run(run(at("account"), { do: "sent" }), { do: "signed-in", who: IN });
    expect([s.step, s.build.begun, screenOf(s)]).toEqual(["build", true, "build"]);
    expect(run(at("link"), { do: "signed-in", who: IN }).step).toBe("link");
  });

  test("the emailed link opened where the answers aren't says so, and builds nothing", () => {
    const s = openStart({ saved: null, who: IN, buildId: "b", now: NOW, sameVisit: false, inApp: false, param: "make" });
    expect(screenOf(s)).toBe("elsewhere");
    expect(nextJob(s)).toBeNull();
  });

  test("signed in with a project and no copy: their page. Signed in with nothing: the start", () => {
    const open = (who: Who, param?: string) => screenOf(openStart({ saved: null, who, buildId: "b", now: NOW, sameVisit: false, inApp: false, param }));
    expect(open({ ...IN, projects: 1 })).toBe("leave");
    expect(open({ ...IN, projects: 1 }, "make")).toBe("leave");
    expect(open(IN)).toBe("name");
    expect(open(IN, "done")).toBe("leave");
  });

  test("signed in with answers and no draft left: told so in place of the work, and can go on without it", () => {
    const s = refresh(at("account"), USED, { param: "make" });
    expect(screenOf(s)).toBe("full");
    expect(nextJob(s)).toBeNull();
    const on = run(s, { do: "work-later" });
    expect(on.step).toBe("link");
    expect(run(on, ...ANSWERS.link, next).step).toBe("build");
  });

  test("inside another app's browser, the first screen says so before anything is given", () => {
    const open = (who: Who, saved: KeptStart | null = null) => screenOf(openStart({ saved, who, buildId: "b", now: NOW, sameVisit: true, inApp: true }));
    expect(open(OUT)).toBe("in-app");
    expect(open(IN)).toBe("name");
    expect(open(OUT, cleanStart(at("work")))).toBe("work");
  });

  test("a finished start shows again on a refresh, and is over on the next visit", () => {
    const s = { ...at("build", IN), build: { ...at("build", IN).build, project: PROJECT } };
    const done = run(s, { do: "finished" });
    expect(screenOf(refresh(done))).toBe("done");
    expect(nextJob(refresh(done))).toEqual({ job: "home" });
    expect(screenOf(refresh(done, { ...IN, projects: 1 }, { sameVisit: false }))).toBe("leave");
  });
});

test.describe("What is kept, no browser", () => {
  test("only what is listed, and never an email address", () => {
    const s = { ...at("account"), email: "priya@example.com", study: { ...NO_STUDY, email: "priya@example.com" } } as StartState;
    const kept = JSON.stringify(cleanStart(s));
    expect(kept).not.toContain("example.com");
    expect(Object.keys(cleanStart(s)!).sort()).toEqual(["build", "files", "fromRoadmap", "heading", "job", "later", "left", "link", "linkTyped", "name", "noLink", "step", "study", "studying"]);
  });

  test("a damaged copy gives what can be read of it, and never a crash", () => {
    const good = cleanStart(at("account"))!;
    for (const bad of [null, undefined, 1, "x", [], {}, { step: "name" }, { ...good, step: "nowhere" }, { ...good, build: null }]) expect(cleanStart(bad)).toBeNull();
    const mended = cleanStart({ ...good, name: 7, heading: "pirate", files: [good.files[0], { id: 3 }, null], study: "x", build: { ...good.build, project: { id: 1 }, link: "mine" } })!;
    expect([mended.name, mended.heading, mended.files.length, mended.study, mended.build.project, mended.build.link]).toEqual(["", null, 1, NO_STUDY, null, "todo"]);
    expect(openStart({ saved: mended, who: OUT, buildId: "b", now: NOW, sameVisit: true, inApp: false }).step).toBe("name");
    expect(cleanStart({ ...good, name: "x".repeat(900) })!.name.length).toBeLessThanOrEqual(60);
  });
});

/** Runs the build's jobs with a server that answers well, except where `with_` says otherwise. */
function build(s: StartState, with_: Partial<Record<Job["job"], (s: StartState, j: Job) => StartAction[]>> = {}, most = 40) {
  const log: string[] = [];
  const well: Record<Job["job"], (s: StartState, j: Job) => StartAction[]> = {
    ask: (x) => [asks({ ...IN, link: x.who.link })],
    claim: () => [{ do: "claimed", link: "yours" }],
    save: () => [{ do: "saved" }],
    store: (_, j) => (j as { ids: string[] }).ids.map((id) => ({ do: "stored", id, fileId: `s-${id}` })),
    scan: (_, j) => [{ do: "scan-read", id: (j as { id: string }).id, words: 900 }],
    draft: () => [{ do: "drafting", at: AT }, { do: "drafted", project: PROJECT, home: HOME }],
    home: () => [{ do: "home", home: HOME }],
    figure: () => [{ do: "figured", placed: true, page: 6 }],
    intro: () => [{ do: "introduced", lines: ["A line."] }],
    finish: () => [{ do: "finished" }],
  };
  for (let job = nextJob(s); job; job = nextJob(s)) {
    log.push(job.job);
    if (log.length > most) throw new Error(`the build never ends: ${log.join(" ")}`);
    s = run(s, ...(with_[job.job] ?? well[job.job])(s, job));
  }
  return { s, log: log.join(" ") };
}
const ROAD = "ask claim save store draft figure home intro finish";

test.describe("The build, no browser", () => {
  test("does each thing once, in order, and finishes", () => {
    const { s, log } = build(at("build", IN));
    expect(log).toBe(ROAD);
    expect([s.step, screenOf(s), s.who.link, s.build.figurePage, s.home]).toEqual(["done", "done", "priyashah", 6, HOME]);
  });

  test("with a scan: stored, then read, then drafted. With nothing given: claimed, saved, done", () => {
    const scan = run(at("work", IN), file(), { do: "file-scan", id: "a" }, { do: "file-agreed", id: "a" }, next, ...ANSWERS.link, next);
    expect(build(scan).log).toBe("ask claim save store scan draft figure home intro finish");
    expect(build(run(at("work", IN), { do: "work-later" }, ...ANSWERS.link, next)).log).toBe("ask claim save finish");
    expect(build(run(at("work", IN), { do: "work-later" }, { do: "link-later" })).log).toBe("ask save finish");
    // A scan with no words leaves nothing to write from: the build ends without a project.
    const none = build(scan, { scan: () => [{ do: "scan-unread", id: "a", why: "We couldn't find any words in a.pdf." }] });
    expect(none.log).toBe("ask claim save store scan finish");
    expect(none.s.build.project).toBeNull();
  });

  test("the battery dies after any job: the next load asks, then carries on from there, doing nothing twice", () => {
    const whole = ROAD.split(" ");
    for (let died = 1; died < whole.length; died++) {
      let s = at("build", IN);
      for (let i = 0; i < died; i++) s = run(s, ...oneJob(s, nextJob(s)!));
      const back = refresh(s, { ...IN, link: s.who.link, projects: s.build.project ? 1 : 0 });
      const { log, s: end } = build(back);
      const rest = whole.slice(died).filter((j) => j !== "home");
      expect(log.split(" ").filter((j) => j !== "ask" && j !== "home"), `died after ${whole[died - 1]}`).toEqual(rest.filter((j) => j !== "ask"));
      expect(end.step).toBe("done");
      expect(end.home).toEqual(s.build.project || rest.includes("draft") ? HOME : null);
    }
  });

  const oneJob = (s: StartState, job: Job): StartAction[] => {
    const all: Record<Job["job"], StartAction[]> = {
      ask: [asks({ ...IN, link: s.who.link })],
      claim: [{ do: "claimed", link: "yours" }],
      save: [{ do: "saved" }],
      store: [{ do: "stored", id: "a", fileId: "s-a" }],
      scan: [],
      draft: [{ do: "drafting", at: AT }, { do: "drafted", project: PROJECT, home: HOME }],
      home: [{ do: "home", home: HOME }],
      figure: [{ do: "figured", placed: true, page: 6 }],
      intro: [{ do: "introduced", lines: ["A line."] }],
      finish: [{ do: "finished" }],
    };
    return all[job.job];
  };

  /** Stored and asked for, with no answer yet. */
  const drafting = () => {
    let s = at("build", IN);
    for (let job = nextJob(s); job && job.job !== "draft"; job = nextJob(s)) s = run(s, ...oneJob(s, job));
    return run(s, { do: "drafting", at: AT });
  };

  test("while the draft is out this page waits, and asks for nothing", () => {
    expect(nextJob(drafting())).toBeNull();
    expect(screenOf(drafting())).toBe("build");
  });

  test("a reload while the draft is out: looks until the server is done, then asks for it back", () => {
    const who = { ...USED, link: "priyashah", projects: 0 };
    let s = refresh(drafting(), who);
    expect(nextJob(s)).toEqual({ job: "ask", waitMs: 0 });
    for (let i = 0; i < 3; i++) {
      s = run(s, asks(who, { state: "writing" }));
      expect(nextJob(s)).toEqual({ job: "ask", waitMs: 5_000 });
    }
    // The draft is used up by then, and that mustn't send them back: it is this one.
    s = run(s, asks({ ...who, projects: 1 }, { state: "done", id: "p1" }));
    expect([s.step, nextJob(s)]).toEqual(["build", { job: "draft" }]);
  });

  test("a reload while the draft is out, and it came to nothing: sent again with the same id, and no failure shown", () => {
    const s = run(refresh(drafting(), IN), asks(IN, { state: "none" }));
    expect([s.trouble, s.build.id, nextJob(s)]).toEqual([null, "b1", { job: "draft" }]);
  });

  test("an answer lost on the way: found on the server, or a failure to try again", () => {
    const lost = run(drafting(), { do: "lost" });
    expect(nextJob(lost)).toEqual({ job: "ask", waitMs: 5_000 });
    expect(nextJob(run(lost, asks(USED, { state: "done", id: "p1" })))).toEqual({ job: "draft" });
    let s = run(lost, asks(IN, { state: "none" }));
    expect([s.trouble?.kind, nextJob(s)]).toEqual(["draft", null]);
    s = run(s, { do: "again" });
    expect(nextJob(s)).toEqual({ job: "ask", waitMs: 0 });
    s = run(s, asks(IN));
    expect(nextJob(s)).toEqual({ job: "draft" });
    s = run(s, { do: "drafting", at: AT }, { do: "lost" }, asks(IN));
    expect(s.trouble?.kind).toBe("again");
    // Cut off while it was out: nobody failed, so once they are back it is asked for again without a word.
    for (let i = 0; i < 3; i++) s = run({ ...drafting(), trouble: null }, { do: "lost", offline: true }, { do: "trouble", trouble: { kind: "offline" } }, asks(IN));
    expect([s.trouble, nextJob(s)]).toEqual([null, { job: "draft" }]);
  });

  test("the AI fails: Try again asks first and sends the same id. After a second failure the files are taken back and stored again next time", () => {
    const fails: StartAction = draftAnswer(502, { error: "We couldn't draft it.", why: "ai" });
    let s = run(drafting(), fails);
    expect(s.trouble).toEqual({ kind: "draft", say: "We couldn't draft it." });
    s = run(s, { do: "again" });
    expect(build(s).log).toBe("ask draft figure home intro finish");
    s = run(s, asks(IN), { do: "drafting", at: AT }, fails);
    expect(s.trouble?.kind).toBe("again");
    s = run(s, { do: "files-deleted" });
    expect(build(refresh(s, { ...IN, link: "priyashah" })).log).toBe("ask store draft figure home intro finish");
  });

  test("no draft or no room, said before anything is uploaded: back to the work screen", () => {
    const used = build(at("build", IN), { ask: () => [asks(USED)] });
    expect([used.log, screenOf(used.s), backFrom(used.s)]).toEqual(["ask", "full", null]);
    // Without the work the rest is still kept for them.
    expect(build(run(used.s, { do: "work-later" })).log).toBe("claim save finish");
    const small = build(at("build", IN), { ask: () => [asks({ ...IN, leftBytes: 10 })] });
    expect([small.log, screenOf(small.s)]).toEqual(["ask", "work"]);
    expect(whyNot(small.s, NOW)?.say).toContain("You have 0 MB left");
    expect(run(small.s, { do: "file-off", ids: ["a"] }, file("b", 5), read("b"), next).step).toBe("build");
  });

  test("a refusal stops, and says the server's sentence", () => {
    for (const why of ["used", "room", "connection", "failures", "input", "thin"]) {
      expect(run(drafting(), draftAnswer(429, { error: "Said.", why })).trouble).toEqual({ kind: "refused", say: "Said." });
    }
    expect(run(drafting(), draftAnswer(409, { error: "Two crossed.", why: "crossed" })).trouble?.kind).toBe("draft");
    // Another draft of theirs is being written, so this one can be tried again.
    expect(run(drafting(), draftAnswer(409, { error: "Wait.", why: "running" })).trouble).toEqual({ kind: "draft", say: "Wait." });
    const writing = run(drafting(), draftAnswer(409, { error: "x", why: "writing" }));
    expect([writing.trouble, nextJob(writing)]).toEqual([null, { job: "ask", waitMs: 5_000 }]);
  });

  test("what the draft route answers is read whole or not at all", () => {
    const good = { id: "p1", format: "research", home: HOME, numbers: { found: 9, flagged: 2 }, unverified: [], formatReason: "default" };
    expect(draftAnswer(200, good)).toEqual({ do: "drafted", project: PROJECT, home: HOME });
    // How many wait for the person to check, for the last screen.
    expect(draftAnswer(200, { ...good, numbers: { found: 9, flagged: 2, toCheck: 9 } })).toEqual({ do: "drafted", project: { ...PROJECT, toCheck: 9 }, home: HOME });
    for (const body of [null, {}, { ...good, home: undefined }, { ...good, format: "poem" }]) expect(draftAnswer(200, body)).toEqual({ do: "lost" });
    expect(draftAnswer(500, null)).toEqual({ do: "not-drafted", trouble: { kind: "draft", say: undefined } });
  });

  test("the link goes to someone else between the check and the claim: the build goes on, and they pick another after", () => {
    const { s, log } = build(at("build", IN), { claim: () => [{ do: "claimed", link: "taken" }] });
    expect(log).toBe(ROAD);
    expect(s.build.link).toBe("taken");
    const pick = run(s, { do: "go", step: "link", now: NOW });
    expect(whyNot(pick, NOW)?.say).toContain("priyashah isn’t free");
    expect(run(pick, { do: "back" }).step).toBe("done");
    const again = run(pick, { do: "link", link: "priya-shah", typed: true }, free("priya-shah"), next);
    expect(build(again).log).toBe("claim finish");
  });

  test("the claim worked and its answer was lost: the account has the link, so it isn't claimed again", () => {
    const { s, log } = build(at("build", IN), { ask: () => [asks({ ...IN, link: "priyashah" })] });
    expect(log).toBe("ask save store draft figure home intro finish");
    expect(s.build.link).toBe("yours");
  });

  test("work left for later is added from the finished page, and Back goes there", () => {
    const done = build(run(at("work", IN), { do: "work-later" }, ...ANSWERS.link, next)).s;
    const work = run(done, { do: "go", step: "work", now: NOW });
    expect([work.step, backFrom(work), progressOf(work)]).toEqual(["work", "done", null]);
    expect(refresh(work).step).toBe("work");
    const { s, log } = build(run(work, ...ANSWERS.work, next));
    expect(log).toBe("store draft figure home intro finish");
    expect(s.build.project).toEqual(PROJECT);
    expect(canStandOn(s, "work", NOW)).toBe(false);
    expect(canStandOn(s, "link", NOW)).toBe(false);
    expect(canStandOn(s, "name", NOW)).toBe(false);
  });

  test("our storage refuses one file: the rest go on. The only file: stops, and Try again stores it", () => {
    const two = run(at("work", IN), file("a"), read("a"), file("b"), read("b"), next, ...ANSWERS.link, next);
    const refuse = (_: StartState, j: Job): StartAction[] => (j as { ids: string[] }).ids.map((id) => (id === "a" ? { do: "store-refused", id } : { do: "stored", id, fileId: "x" }));
    expect(build(two, { store: refuse }).log).toBe(ROAD);
    const one = build(at("build", IN), { store: refuse });
    expect([one.log, one.s.trouble?.kind]).toEqual(["ask claim save store", "store"]);
    expect(build(run(one.s, { do: "again" })).log).toBe("ask store draft figure home intro finish");
    // Not kept, so a refresh tries it again too.
    expect(build(refresh(one.s, { ...IN, link: "priyashah" })).log).toContain("store draft");
  });

  test("a file the server won't have: said on its own row. One it couldn't take just now: Try again, and a way out", () => {
    const no = build(at("build", IN), { store: () => [{ do: "store-refused", id: "a", why: "Free takes files up to 10 MB." }] });
    expect([no.log, screenOf(no.s), no.s.trouble]).toEqual(["ask claim save store", "work", null]);
    expect(no.s.files[0]).toMatchObject({ status: "bad", why: "Free takes files up to 10 MB.", refused: false });
    const down = build(at("build", IN), { store: () => [{ do: "store-refused", id: "a" }] });
    expect([down.log, screenOf(down.s), down.s.trouble?.kind]).toEqual(["ask claim save store", "build", "store"]);
    expect(screenOf(run(down.s, { do: "again" }))).toBe("build");
  });

  test("this browser has lost the file: back to the work screen to add it again", () => {
    const gone = build(at("build", IN), { store: () => [{ do: "file-bad", id: "a", why: "Add this file again." }] });
    expect([gone.log, screenOf(gone.s)]).toEqual(["ask claim save store", "work"]);
    expect(whyNot(gone.s, NOW)?.say).toContain("We can’t use that file");
  });

  test("signed out in the middle: the account screen with no way back, then it carries on", () => {
    const out = run(drafting(), draftAnswer(401, {}));
    expect([screenOf(out), backFrom(out), nextJob(out)]).toEqual(["account", null, null]);
    for (const step of ["work", "link", "done"]) expect(run(out, { do: "go", step, now: NOW }).step).toBe("account");
    expect(refresh(out, OUT).step).toBe("account");
    const { s, log } = build(refresh(out, { ...IN, link: "priyashah" }, { param: "make" }));
    expect(log).toBe("ask draft figure home intro finish");
    expect(s.step).toBe("done");
  });

  test("what the account is sent, and what the other answers mean", () => {
    expect(answersOf(at("build", IN))).toEqual({ name: "Priya Shah", aim: "data", studyLine: "Physics, 2027" });
    const none = run(at("studying", IN), { do: "not-studying" }, { do: "back" }, { do: "back" }, { do: "heading", heading: "unsure" });
    expect(answersOf({ ...none, studying: false })).toEqual({ name: "Priya Shah", aim: undefined, studyLine: undefined });
    expect(claimAnswer({ saved: true })).toEqual({ do: "claimed", link: "yours" });
    expect(claimAnswer({ why: "taken" })).toEqual({ do: "claimed", link: "taken" });
    for (const a of [undefined, {}, { why: "limit" }, { why: "has-one" }]) expect(claimAnswer(a)).toEqual({ do: "claimed", link: "refused" });
    expect(askAnswer(401, null, AT)).toEqual({ do: "signed-out" });
    for (const [status, body] of [[500, null], [404, { error: "Not found" }], [200, null]] as const) expect(askAnswer(status, body, AT)).toEqual({ do: "trouble", trouble: { kind: "offline" } });
    expect(askAnswer(200, { ...ACCOUNT, build: { state: "writing" } }, AT)).toMatchObject({ do: "who", who: { signedIn: true, link: "priya" }, found: { state: "writing" }, at: AT });
  });

  test("offline: waits, then asks again", () => {
    const off = run(at("build", IN), { do: "trouble", trouble: { kind: "offline" } });
    expect(nextJob(off)).toBeNull();
    expect(build(run(off, { do: "again" })).log).toBe(ROAD);
  });

  test("whatever happens in whatever order, it never throws, and a build that isn't stuck always ends", () => {
    // A fixed generator, so a failure is the same failure on the next run.
    let seed = 7;
    const pick = <T,>(list: T[]): T => list[(seed = (seed * 1103515245 + 12345) % 2147483648) % list.length]!;
    const actions: StartAction[] = [
      ...Object.values(ANSWERS).flat(), next, next, next, { do: "back" }, { do: "sent" }, { do: "not-studying" }, { do: "work-later" }, { do: "link-later" }, file("b"), read("b"), { do: "file-off", ids: ["a"] },
      { do: "file-scan", id: "b" }, { do: "file-agreed", id: "b" }, { do: "file-bad", id: "b", why: "x" }, { do: "go", step: "work", now: NOW }, { do: "go", step: "make", now: NOW }, { do: "go", step: "done", now: NOW },
      asks(IN), asks(USED), asks(IN, { state: "writing" }), asks(IN, { state: "done", id: "p1" }), { do: "claimed", link: "taken" }, { do: "claimed", link: "yours" }, { do: "saved" }, { do: "stored", id: "a", fileId: "s" },
      { do: "store-refused", id: "a" }, { do: "store-refused", id: "a", why: "No." }, { do: "mine" }, { do: "signed-in", who: IN }, { do: "drafting", at: AT }, { do: "lost" }, { do: "writing" }, draftAnswer(502, null), draftAnswer(429, null), { do: "signed-out" }, { do: "again" }, { do: "files-deleted" },
      { do: "aside", aside: "pause" }, { do: "aside", aside: null }, { do: "finished" },
    ];
    for (let road = 0; road < 400; road++) {
      let s = openStart({ saved: null, who: pick([OUT, IN, USED]), buildId: "b1", now: NOW, sameVisit: true, inApp: false });
      for (let i = 0; i < 40; i++) {
        s = run(s, pick(actions));
        if (pick([0, 0, 0, 0, 1])) s = refresh(s, pick([OUT, IN]));
        screenOf(s);
        progressOf(s);
        whyNot(s, NOW);
        const back = backFrom(s);
        if (back) expect(run(s, { do: "back" }).step).toBe(back);
        // Nobody stands on the account screen signed in, or on the build signed out.
        if (s.step === "build") expect(s.build.begun).toBe(true);
      }
      if (s.step === "build") build({ ...s, trouble: null, sentHere: false, who: { ...s.who, signedIn: true } });
    }
  });
});

test("the account the server hands the page becomes what the start asks by", () => {
  const who = whoOf(ACCOUNT);
  expect(who).toMatchObject({ signedIn: true, name: true, aim: false, studies: false, link: "priya", projects: 2, plan: "Premium", leftBytes: 5, perFileBytes: 6 });
  expect(questionsFor({ who })).toEqual(["heading", "studying", "work"]);
});
