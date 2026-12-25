import { expect, test } from "@playwright/test";
import type { AdminRowMap } from "../lib/admin-types";
import { aroundPage, aroundTitle, leavingTitle, pageRows, ribbons } from "../lib/board/leaving";
import { failedCalls, inOrder, missing, openBucket, payments, unconfirmed, unconfirmedPeople, unfinished, unfinishedPeople, waiting, waitingPeople } from "../lib/board/look";
import { hasName, nameOf } from "../lib/board/names";
import { daysCovered, londonMidnight, parseBoardRange, saidAs, sinceOf } from "../lib/board/period";
import { lastDid, saysSomething } from "../lib/board/people";
import { aiLines, cameFrom, makingLines, moneyLines, mostOf, siteName, subsOf } from "../lib/board/rest";
import { list, share } from "../lib/board/say";
import { axisEnd, clearWinner, starters, startsTitle, weeksOf, wilson } from "../lib/board/starts";
import { visitsNeeded, weeksSaid } from "../lib/board/weeks";
import { afterEmail, dotLines, dotNote, dotsOf, dotStandsFor, headline, startedIn, underHeadline, wayOf, type After } from "../lib/board/way";
import { OUR_PAGES } from "../lib/our-pages";
import type { Flow, Press, View } from "../lib/page-flow";

// Every sum and sentence of the admin board (decision 0061), against made-up rows, with no page open.

const NOW = Date.parse("2027-01-08T12:00:00Z");
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const view = (path: string, from: string | null = "", more: Partial<View> = {}): View => ({ at: ago(1), path, referrer: "", isPortfolio: path === "portfolio", from, via: "", missing: path === "/:other", ...more });
const press = (from: string, to: string): Press => ({ at: ago(1), from, to });
const some = <T>(n: number, make: () => T): T[] => Array.from({ length: n }, make);
const flow = (views: View[], presses: Press[] = []): Flow => ({ views, presses });
const NOBODY: After = { finished: 0, paid: 0, published: 0, paidAndPublished: 0 };
const week = { range: "7d", began: null } as const;
/** Visits that walk through these pages one after another. */
const walk = (times: number, ...pages: string[]): View[] => some(times, () => pages.map((p, i) => view(p, pages[i - 1] ?? ""))).flat();
const S = ["/build", "/build/name", "/build/heading", "/build/studying", "/build/work", "/build/link", "/build/account"];
const upTo = (step: string) => S.slice(0, S.indexOf(`/build/${step}`) + 1);

test.describe("the range", () => {
  test("a day is London's, on both sides of the clocks changing", () => {
    const at = (iso: string) => new Date(londonMidnight(Date.parse(iso))).toISOString();
    expect(at("2027-01-08T12:00:00Z")).toBe("2027-01-08T00:00:00.000Z");
    // Summer: midnight there is eleven the night before in UTC, and half past eleven UTC is already tomorrow.
    expect(at("2027-06-10T12:00:00Z")).toBe("2027-06-09T23:00:00.000Z");
    expect(at("2027-06-09T23:30:00Z")).toBe("2027-06-09T23:00:00.000Z");
    // 28 March 2027: the clocks go on at one. 31 October 2027: they go back at two.
    expect(at("2027-03-28T00:30:00Z")).toBe("2027-03-28T00:00:00.000Z");
    expect(at("2027-03-28T12:00:00Z")).toBe("2027-03-28T00:00:00.000Z");
    expect(at("2027-03-29T12:00:00Z")).toBe("2027-03-28T23:00:00.000Z");
    expect(at("2027-10-31T12:00:00Z")).toBe("2027-10-30T23:00:00.000Z");
    expect(at("2027-11-01T12:00:00Z")).toBe("2027-11-01T00:00:00.000Z");
  });

  test("7 days is today and the six before it, whole, across the clocks changing too", () => {
    expect(sinceOf("today", NOW)).toBe("2027-01-08T00:00:00.000Z");
    expect(sinceOf("7d", NOW)).toBe("2027-01-02T00:00:00.000Z");
    expect(sinceOf("7d", Date.parse("2027-03-30T09:00:00Z"))).toBe("2027-03-24T00:00:00.000Z");
    expect(sinceOf("7d", Date.parse("2027-11-02T09:00:00Z"))).toBe("2027-10-26T23:00:00.000Z");
    expect(sinceOf("all", NOW)).toBeNull();
  });

  test("anything but a range is the week, and a range from before the counting is said by its first day", () => {
    for (const v of [undefined, "", "6d", ["7d", "30d"], "<b>"]) expect(parseBoardRange(v)).toBe("7d");
    expect(parseBoardRange("today")).toBe("today");
    expect(saidAs(week)).toBe("this week");
    expect(saidAs({ range: "30d", began: "2026-12-26T00:30:00Z" })).toBe("since 26 December");
    expect(daysCovered({ range: "7d", since: ago(6.5), began: null }, null, NOW)).toBeCloseTo(6.5);
    expect(daysCovered({ range: "all", since: null, began: null }, ago(40), NOW)).toBeCloseTo(40);
    expect(daysCovered({ range: "today", since: ago(0.1), began: null }, null, NOW)).toBe(1);
  });
});

test.describe("the way through", () => {
  test("nothing, and one visit", () => {
    const none = wayOf(flow([]), NOBODY);
    expect(headline(none, week)).toBe("Nobody has come this week");
    expect(headline(none, { range: "all", began: null })).toBe("Nobody has come yet");
    expect(underHeadline(none, week)).toBe("");
    expect(none.rows.every((r) => r.of === 0 && r.on === 0 && r.stopped === 0)).toBe(true);
    const one = wayOf(flow(walk(1, "/")), NOBODY);
    expect(headline(one, week)).toBe("Nobody started this week");
    expect(underHeadline(one, week)).toBe("1 visit this week. Nobody has finished an exhbt.");
    expect(one.rows[0]).toMatchObject({ of: 1, stopped: 1, note: "1, 1 looked and left" });
  });

  test("under twenty who started say nothing of where they stop", () => {
    const at = (n: number) => headline(wayOf(flow(walk(n, "/", ...upTo("work"))), NOBODY), week);
    expect(at(1)).toBe("1 started this week. Too few to say where they stop");
    expect(at(19)).toBe("19 started this week. Too few to say where they stop");
    expect(at(20)).toBe("Of 20 who started, 20 stopped at “Add your work”");
  });

  test("the step where most stop, with every row adding up to the next", () => {
    const f = flow([...walk(800, "/"), ...walk(33, "/", ...upTo("name")), ...walk(35, "/", ...upTo("work")), ...walk(53, "/", ...upTo("account"))]);
    const way = wayOf(f, { finished: 46, paid: 5, published: 4, paidAndPublished: 3 });
    expect(headline(way, week)).toBe("Of 121 who started, 35 stopped at “Add your work”");
    expect(underHeadline(way, week)).toBe("921 visits this week. 46 people finished an exhbt, and of those 5 paid and 4 published.");
    expect(way.rows.map((r) => [r.name, r.of, r.stopped, r.worst])).toEqual([
      ["Came to Exhbt", 921, 800, false],
      ["Started an exhbt", 121, 33, false],
      ["Got to “Add your work”", 88, 35, true],
      ["Got to “Your email”", 53, 7, false],
      ["Gave an email, got their exhbt", 46, 40, false],
      ["Paid", 5, 2, false],
      ["Published it", 4, 4, false],
    ]);
    expect(way.rows.at(-1)!.note).toBe("4, 1 on a plan we gave");
    for (const [i, r] of way.rows.slice(0, 4).entries()) expect(r.on, r.name).toBe(way.rows[i + 1]!.of);
  });

  test("going back and forward, and loading again, are still one visit that stopped once", () => {
    const f = flow(walk(1, "/", "/build", "/build/name", "/build/heading", "/build/name", "/build/heading", "/build", "/build/heading", "/build/studying"));
    const { started, steps } = startedIn(f);
    expect(started).toBe(1);
    expect(steps.filter((s) => s.stopped).map((s) => s.step)).toEqual(["studying"]);
  });

  test("leaving the start for another page of ours is stopping, and coming back is starting again", () => {
    expect(startedIn(flow(walk(1, "/", ...upTo("work"), "/pricing", ...upTo("work"))))).toMatchObject({ started: 2 });
  });

  test("the page came up and no question did: it stopped before the first", () => {
    expect(startedIn(flow(walk(3, "/", "/build"))).steps[0]).toEqual({ step: "name", got: 3, stopped: 3 });
  });

  test("back from the email or from Google isn't another start, or another visit", () => {
    const email = flow([...walk(2, "/", ...upTo("account")), ...walk(1, "/build", "/build/build", "/build/done")]);
    const s = startedIn(email);
    expect(s.started).toBe(2);
    expect(s.steps.find((x) => x.step === "account")).toMatchObject({ got: 2, stopped: 1 });
    expect(wayOf(email, { ...NOBODY, finished: 1 }).came).toBe(2);
    const google = flow([...walk(2, "/", ...upTo("account")), view("/build", "?"), view("/build/build", "/build"), view("/build/done", "/build/build")]);
    expect(startedIn(google)).toMatchObject({ started: 2, byEmail: 0 });
    expect(wayOf(google, { ...NOBODY, finished: 1 }).came).toBe(2);
    // The building screen loaded again is no return.
    expect(startedIn(flow([...walk(1, "/", ...upTo("account"), "/build/build", "/build", "/build/build")])).started).toBe(1);
  });

  test("a press from the other host starts them as a view does, and more finishing than asked never goes below nought", () => {
    const f = flow([...walk(5, "/"), ...some(5, () => view("/build", "?")), ...some(5, () => view("/build/name", "/build"))], some(5, () => press("/", "/build")));
    expect(wayOf(f, NOBODY)).toMatchObject({ came: 5, started: 5 });
    const shy = wayOf(flow(walk(2, "/", ...upTo("account"))), { ...NOBODY, finished: 9 });
    expect(shy.rows.every((r) => r.stopped >= 0 && r.on >= 0)).toBe(true);
    expect(shy.rows.find((r) => r.id === "finished")!.of).toBe(9);
  });

  test("two steps that lose as many are both named, and three are counted", () => {
    const f = (...steps: string[]) => flow(steps.flatMap((s) => walk(10, "/", ...upTo(s))));
    expect(headline(wayOf(f("heading", "work"), NOBODY), week)).toBe("Of 20 who started, 10 stopped at “Where you’re heading” and 10 at “Add your work”");
    expect(headline(wayOf(f("heading", "studying", "work"), NOBODY), week)).toBe("Of 30 who started, 10 stopped at each of 3 steps");
    expect(headline(wayOf(flow(walk(25, "/", ...upTo("account"))), { ...NOBODY, finished: 25 }), week)).toBe("Of 25 who started, nobody stopped before the end");
  });

  test("somebody with an account opening the app isn't somebody who came", () => {
    const f = flow([view("/exhbts"), view("/account"), view("/login"), view("/", "", { isPortfolio: true }), view("/"), view("/demo/small-planets"), view("/", "portfolio")]);
    expect(wayOf(f, NOBODY).came).toBe(3);
  });

  test("people after the email are each counted once", () => {
    expect(afterEmail(["a", "a", "b", "c"], new Set(["a", "z"]), new Set(["a", "b"]))).toEqual({ finished: 3, paid: 1, published: 2, paidAndPublished: 1 });
  });

  test("dots: one each to 1,500, then ten, a hundred and more, and a few are never none", () => {
    expect([0, 1, 1500, 1501, 15_000, 15_001, 400_000].map(dotStandsFor)).toEqual([1, 1, 1, 10, 10, 100, 1000]);
    expect(dotsOf({ of: 20_003, on: 3, stopped: 20_000 }, 100)).toEqual({ on: 1, stopped: 200 });
    expect(dotsOf({ of: 0, on: 0, stopped: 0 }, 1)).toEqual({ on: 0, stopped: 0 });
    expect(dotNote(1)).toBe("One dot is one visit until the email, and one person after it.");
    expect(dotNote(100)).toBe("One dot is 100 visits until the email, and 100 people after it.");
    expect(dotLines(0, 0, 10, 10)).toBe("");
    expect(dotLines(0, 1, 10, 10)).toBe("M5 5h0.01");
    // Three on the first line, a whole second one, and one on the third.
    expect(dotLines(7, 14, 10, 10)).toBe("M75 5h20.01M5 15h90.01M5 25h0.01");
  });
});

test.describe("where they go and where they leave", () => {
  const f = flow([...walk(20, "/"), ...walk(20, "/", "/pricing"), ...walk(12, "/", "/demo"), ...walk(8, "/universities")]);
  test("every page of ours has a name", () => {
    for (const p of [...OUR_PAGES.map((x) => x.replaceAll("*", ":id")), "portfolio", "/:other", "?"]) expect(hasName(p), p).toBe(true);
    expect(nameOf("/build/work")).toBe("Start: add your work");
    expect(nameOf("/new-page")).toBe("/new-page");
  });

  test("only a page with thirty views is named as the one they leave from", () => {
    // Pricing: 20 of 20 left. Home: 20 of 52.
    expect(leavingTitle(pageRows(f))).toBe("People leave most from Home");
    expect(pageRows(f).map((p) => [p.name, p.views, p.left, p.share])).toEqual([["Home", 52, 20, "38%"], ["Pricing", 20, 20, "100%"], ["The example", 12, 12, "100%"], ["For universities", 8, 8, "100%"]]);
    expect(leavingTitle(pageRows(flow(walk(29, "/"))))).toBe("Where they go, and where they leave");
    expect(leavingTitle(pageRows(flow([])))).toBe("Where they go, and where they leave");
  });

  test("a tie names both, and a page they are meant to leave from is never named", () => {
    expect(leavingTitle(pageRows(flow([...walk(30, "/pricing"), ...walk(40, "/what-is-an-exhbt")])))).toBe("People leave most from “What is an exhbt?” and Pricing");
    expect(leavingTitle(pageRows(flow([...walk(90, "portfolio"), ...walk(50, "/build/account"), ...walk(40, "/start"), ...walk(40, "/:other")])))).toBe("Where they go, and where they leave");
  });

  test("a page's two sides add up to its views, with what isn't known on a line of its own", () => {
    const g = flow([...walk(3, "/"), view("/pricing", "/"), view("/pricing", "?"), view("/pricing", "?"), view("/pricing", "/pricing"), view("/demo", "/pricing")], [press("/", "/pricing"), press("/pricing", "/login")]);
    const a = aroundPage(g, "/pricing");
    expect(a).toMatchObject({ views: 4, left: 1, again: 1 });
    expect(a.before.map((b) => [b.name, b.n])).toEqual([["Home", 2], ["Ours, not known which", 1]]);
    expect(a.after.map((b) => [b.name, b.n])).toEqual([["Left Exhbt", 1], ["The example", 1], ["Log in", 1]]);
    for (const side of [a.before, a.after]) expect(side.reduce((s, b) => s + b.n, 0) + a.again).toBe(a.views);
  });

  test("the sentence over the picture", () => {
    expect(aroundTitle(aroundPage(f, "/"))).toBe("Home: 20 of 52 left, 20 went on to Pricing");
    expect(aroundTitle(aroundPage(f, "/demo"))).toBe("“The example”: all 12 left");
    expect(aroundTitle(aroundPage(flow(walk(1, "/")), "/"))).toBe("Home: 1 of 1 left");
    expect(aroundTitle(aroundPage(flow([]), "/"))).toBe("Home: 0 of 0 left");
  });

  test("many pages on one side: five are named and the rest are one line", () => {
    const many = flow([...walk(1, "/"), ...OUR_PAGES.filter((p) => p !== "/" && !p.includes("*")).slice(0, 9).map((p) => view(p, "/"))]);
    const after = aroundPage(many, "/").after;
    expect(after).toHaveLength(6);
    expect(after.at(-1)).toMatchObject({ name: "4 other pages", n: 4 });
  });

  test("the picture: nothing overlaps, both sides fit and nothing is thinner than a line, from one view to a hundred thousand", () => {
    for (const [l, r] of [[[1], [1]], [[], []], [[100_000, 1], [3, 1, 1, 1, 1, 1, 90_000]], [[2], [5, 5, 5, 5]], [[30, 20, 10, 5, 5, 5, 5], []]] as const) {
      const side = (ns: readonly number[]) => ns.map((c, i) => ({ id: `${i}`, name: `${i}`, n: c }));
      const drawn = ribbons({ before: side(l), after: side(r) });
      for (const s of [drawn.before, drawn.after]) {
        for (const [i, b] of s.entries()) {
          expect(b.mid).toBeGreaterThanOrEqual(0);
          expect(b.mid).toBeLessThanOrEqual(drawn.height);
          if (i) expect(b.mid - s[i - 1]!.mid).toBeGreaterThanOrEqual(35);
          expect(b.d).not.toMatch(/NaN|Infinity/);
        }
      }
      expect(drawn.bar.y).toBeGreaterThanOrEqual(0);
      expect(drawn.bar.y + drawn.bar.h).toBeLessThanOrEqual(drawn.height + 0.2);
    }
  });
});

test.describe("which page gets people started", () => {
  test("the range is Wilson's", () => {
    const r = wilson(54, 489);
    expect([r.lo, r.hi].map((v) => +v.toFixed(4))).toEqual([0.0856, 0.1413]);
    expect(wilson(0, 0)).toEqual({ lo: 0, hi: 1 });
    expect(wilson(0, 10).lo).toBe(0);
    expect(wilson(0, 10).hi).toBeCloseTo(0.2775, 3);
    expect(wilson(10, 10).hi).toBe(1);
    expect(wilson(1, 1).lo).toBeCloseTo(0.2065, 3);
  });

  test("straight to the start only, by a move on one host or a press to the other, and a page loaded again once", () => {
    const of = starters(flow([...walk(20, "/", "/build"), ...walk(20, "/", "/demo"), ...walk(20, "/pricing"), view("/pricing", "/pricing"), ...walk(9, "/start", "/build")], some(5, () => press("/pricing", "/build"))));
    expect(of.map((s) => [s.name, s.started, s.views])).toEqual([["Home", 20, 40], ["Pricing", 5, 20], ["The example", 0, 20]]);
  });

  test("a winner only when its range lies clear of every other", () => {
    const of = (a: number, b: number, n: number) => starters(flow([...walk(a, "/", "/build"), ...walk(n - a, "/"), ...walk(b, "/pricing", "/build"), ...walk(n - b, "/pricing")]));
    expect(startsTitle(of(12, 10, 100))).toBe("Which page gets people started? Too early to say");
    expect(startsTitle(of(30, 10, 100))).toBe("Home gets the largest share started");
    expect(startsTitle(of(10, 10, 100))).toBe("Which page gets people started? Too early to say");
    expect(clearWinner(of(30, 10, 100).slice(0, 1))).toBeNull();
    expect(startsTitle([])).toBe("Which page gets people started? Too early to say");
  });

  test("a page with a handful of views isn't drawn beside ones with many, unless that is all there is", () => {
    expect(starters(flow([...walk(30, "/"), ...walk(30, "/pricing"), ...walk(2, "/demo")])).map((s) => s.page)).toEqual(["/", "/pricing"]);
    expect(starters(flow([...walk(30, "/"), ...walk(2, "/demo")])).map((s) => s.page)).toEqual(["/", "/demo"]);
  });

  test("the axis ends on a round step past the furthest range, and never past the whole", () => {
    const at = (hi: number) => axisEnd([{ page: "/", name: "", started: 0, views: 1, share: 0, lo: 0, hi }]);
    expect(at(0.24)).toEqual({ end: 0.25, ticks: [0, 0.05, 0.1, 0.15, 0.2, 0.25] });
    expect(at(1)).toEqual({ end: 1, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1] });
    expect(at(0.001).end).toBeCloseTo(0.06);
  });

  test("how long a split test takes", () => {
    // By hand for 10% against 15%: p̄ = 0.125; (1.95996·√0.21875 + 0.84162·√0.2175)² / 0.0025 = 685.7.
    expect(visitsNeeded(0.1)).toBe(686);
    expect([visitsNeeded(0), visitsNeeded(0.7), visitsNeeded(1)]).toEqual([null, null, null]);
    expect(weeksSaid(200, 686)).toBe("About 7 weeks until a page that’s half as good again would show. Each page needs about 690 visits.");
    expect(weeksSaid(5000, 686)).toBe("A week or less until a page that’s half as good again would show. Each page needs about 690 visits.");
    expect(weeksSaid(1, 686)).toContain("More than two years");
    const of = starters(flow([...walk(10, "/", "/build"), ...walk(90, "/")]));
    expect(weeksOf(of, 100, 7)).toEqual({ needed: 686, week: 100, max: 1500 });
    expect(weeksOf(of, 100, 3.5)!.week).toBe(200);
    expect(weeksOf(of, 9_000, 7)!.max).toBe(36_000);
    expect(weeksOf([], 0, 7)).toBeNull();
    expect(weeksOf(starters(flow(walk(50, "/"))), 50, 7)).toBeNull();
  });
});

test.describe("needs a look", () => {
  type Ev = AdminRowMap["events"][number];
  const ev = (name: string, at: string, more: Partial<Ev> = {}): Ev => ({ name, userId: "a", at, cached: null, project: null, reason: null, inputTokens: null, outputTokens: null, ...more });
  const kinds = [{ label: "Project drafts", events: ["exhbt_draft_failed"] }, { label: "File reads", events: ["file_read_failed", "cv_read_failed"] }];
  const words = { cut_off: "ran out of room", service: "service error" };

  test("AI calls that failed in the last day, and why", () => {
    expect(failedCalls([], kinds, words, NOW)).toBeNull();
    expect(failedCalls([ev("exhbt_draft_failed", ago(1.01)), ev("exhbt_drafted", ago(0.1))], kinds, words, NOW)).toBeNull();
    const one = failedCalls([ev("exhbt_draft_failed", ago(0.9), { reason: "cut_off" })], kinds, words, NOW)!;
    expect([one.say, one.why, one.link]).toEqual(["1 AI call failed in the last 24 hours", "Project drafts: ran out of room 1.", "See it"]);
    const more = failedCalls([ev("exhbt_draft_failed", ago(0.9), { reason: "cut_off" }), ev("exhbt_draft_failed", ago(0.5), { reason: "service" }), ev("cv_read_failed", ago(0.2))], kinds, words, NOW)!;
    expect([more.say, more.why]).toEqual(["3 AI calls failed in the last 24 hours", "Project drafts: ran out of room 1, service error 1. File reads: no reason kept 1."]);
  });

  test("who is waiting: drafted over two days ago and under thirty, nothing ever published", () => {
    const x = (userId: string, days: number, status: "draft" | "published" = "draft", publishedAt: string | null = null) => ({ id: `${userId}${days}`, userId, status, createdAt: ago(days), publishedAt, format: null });
    expect(waitingPeople([x("new", 1), x("two", 3), x("two", 9), x("again", 5), x("again", 1), x("old", 31), x("live", 5), x("live", 8, "published", ago(8)), x("down", 5, "draft", ago(4))], NOW)).toEqual(["two"]);
    expect(waiting([])).toBeNull();
    expect(waiting(["a"])!.say).toBe("1 person has waited over two days with a project drafted and nothing published");
    expect(waiting(["a", "b"])).toMatchObject({ say: "2 people have waited over two days with a project drafted and nothing published", href: "/admin/accounts?show=waiting" });
  });

  test("who signed up and made nothing, the team aside", () => {
    const p = (id: string, days: number, role = "user") => ({ id, email: `${id}@example.com`, createdAt: ago(days), username: null, role, institutionActive: false });
    expect(unfinishedPeople([p("today", 0.5), p("made", 3), p("none", 3), p("team", 3, "exhbt_admin"), p("old", 40)], new Set(["made"]), NOW)).toEqual(["none"]);
    expect(unfinished([])).toBeNull();
    expect(unfinished(["a"])!.why).toBe("The account is over a day old, with no project and no roadmap.");
  });

  test("a confirmation that failed, until one goes", () => {
    const failed = ev("plan_confirmation_failed", ago(2));
    expect(unconfirmedPeople([failed], NOW)).toEqual(["a"]);
    expect(unconfirmedPeople([ev("plan_confirmation_emailed", ago(1)), failed], NOW)).toEqual([]);
    expect(unconfirmedPeople([failed, ev("plan_confirmation_emailed", ago(3))], NOW)).toEqual(["a"]);
    expect(unconfirmedPeople([ev("plan_confirmation_failed", ago(31))], NOW)).toEqual([]);
    expect(unconfirmed([])).toBeNull();
    expect(unconfirmed(["a"])!.say).toBe("1 person paid and may not have had the email confirming it");
  });

  test("pages that weren't there: from three, with what sent them", () => {
    expect(missing([view("/:other"), view("/:other")], "this week", "7d")).toBeNull();
    const out = missing([...some(7, () => view("/:other", "", { referrer: "linkedin.com" })), view("/:other", "?"), view("/")], "this week", "7d")!;
    expect([out.say, out.why]).toEqual(["Somebody got “not found” 8 times this week", "7 from LinkedIn and 1 from a page of ours we can’t name. The address isn’t kept."]);
    expect(missing(["a.com", "b.com", "c.com", "d.com", "e.com"].map((referrer) => view("/:other", "", { referrer })), "today", "today")!.why).toBe("1 from a.com, 1 from b.com, 1 from c.com and 2 from elsewhere. The address isn’t kept.");
    expect(out.href).toBe("/admin?range=7d&page=%2F%3Aother#pages");
    expect(missing([...some(3, () => view("/:other", "/what-is-an-exhbt")), view("/:other", "", { via: "poster-leeds" }), view("/:other")], "today", "today")!.why).toBe(
      "One of our own links is wrong. 3 from “What is an exhbt?”, 1 from an address typed or kept and 1 from our link “poster-leeds”. The address isn’t kept.",
    );
  });

  test("Stripe, files, the order of them all, and nothing when all is well", () => {
    expect(payments({ ok: true, mode: "live", wrong: [] })).toBeNull();
    expect(payments({ ok: true, mode: "test", wrong: [] })).toMatchObject({ say: "Stripe is in test mode", bad: false });
    expect(payments({ ok: true, mode: "live", wrong: ["Premium"] })).toMatchObject({ say: "Stripe’s price for Premium isn’t the one on our Pricing page", bad: true });
    expect(payments({ ok: false, detail: "The Stripe key was rejected", mode: "live", wrong: [] })!.why).toBe("Asked just now, the check said: The Stripe key was rejected.");
    expect(payments({ ok: true, mode: null, wrong: [] })!.say).toBe("Nobody can pay");
    expect(openBucket([])).toBeNull();
    expect(openBucket(["sources", "evidence"])!.say).toBe("Anybody can open the files in “sources” and “evidence”");
    expect(inOrder({})).toEqual([]);
    expect(inOrder({ waiting: waiting(["a"]), bucket: openBucket(["sources"]), ai: null }).map((i) => i.id)).toEqual(["bucket", "waiting"]);
  });
});

test.describe("and the rest", () => {
  test("where they come from: every visit once, by a name people know", () => {
    expect(["google.com", "google.co.uk", "mail.google.com", "lnkd.in", "l.instagram.com", "t.co", "notgoogle.com", "careers.leeds.ac.uk"].map(siteName)).toEqual(["Google", "Google", "mail.google.com", "LinkedIn", "Instagram", "X", "notgoogle.com", "careers.leeds.ac.uk"]);
    const { sites, links } = cameFrom([view("/", "", { referrer: "google.com" }), view("/", "", { referrer: "google.co.uk" }), view("/", "", { via: "poster-leeds", referrer: "instagram.com" }), view("/"), view("/", "portfolio"), view("/pricing", "/"), view("/exhbts")]);
    expect(sites).toEqual([{ name: "Google", value: "2" }, { name: "A student’s page", value: "1" }, { name: "Typed, saved or an app", value: "1" }]);
    expect(links).toEqual([{ name: "poster-leeds", value: "1" }]);
    const many = cameFrom("abcdefghij".split("").map((x) => view("/", "", { referrer: `${x}.example` }))).sites;
    expect(many).toHaveLength(7);
    expect(many.at(-1)).toEqual({ name: "Others", value: "4" });
    expect(cameFrom([])).toEqual({ sites: [], links: [] });
  });

  test("money: each person once, plans we gave apart, income from the prices in the code", () => {
    const s = (userId: string, plan: "premium" | "max" | "free" | "institutional", status = "active", subscriptionId = "sub_1") => ({ userId, plan, status, subscriptionId, createdAt: ago(1) });
    const got = subsOf([s("a", "premium"), s("a", "max"), s("b", "max"), s("c", "max", "active", "comp_x"), s("d", "premium", "canceled"), s("e", "institutional")], ["active", "trialing"]);
    expect(got).toMatchObject({ premium: 1, max: 1, given: 1 });
    expect([...got.paying]).toEqual(["a", "b"]);
    expect(moneyLines(got, { premium: "Premium", max: "Max" })).toEqual([{ name: "Premium, paying", value: "1" }, { name: "Max, paying", value: "1" }, { name: "On a plan we gave", value: "1" }, { name: "Income a year", value: "£29" }]);
    expect(moneyLines({ premium: 0, max: 0, given: 0 }, { premium: "Premium", max: "Max" }).at(-1)!.value).toBe("£0");
    expect(aiLines(0.31, 46, "this week")).toEqual([{ name: "AI cost this week", value: "$0.31" }, { name: "AI cost for each project begun", value: "$0.01" }]);
    expect(aiLines(0, 0, "today")).toEqual([{ name: "AI cost today", value: "$0.00" }]);
    expect(aiLines(0.001, 1, "today")[0]!.value).toBe("under $0.01");
  });

  test("what people make: a line only where something is kept", () => {
    expect(makingLines({ looks: [], layouts: [], jobLinks: [], refreshes: { used: 0, later: 0 } })).toEqual([]);
    expect(mostOf(["Plate", "Plate", "Night"])).toBe("Plate, 2 of 3");
    expect(mostOf(["Plate", "Night"])).toBe("Night and Plate, 1 each of 2");
    expect(mostOf(["Plate", "Night", "Field"])).toBe("No favourite yet");
    const link = (views: number) => ({ userId: "a", status: "live", views, createdAt: ago(1) });
    expect(makingLines({ looks: ["Plate"], layouts: ["Case study"], jobLinks: [link(0), link(4)], refreshes: { used: 2, later: 1 } }).map((l) => l.value)).toEqual(["Plate, 1 of 1", "Case study, 1 of 1", "1 of 2", "2 used it, 1 said not now"]);
  });

  test("the last thing somebody did, in words", () => {
    const who = (lastEvent: string | null, projects = 0, published = 0, roadmaps = 0) => lastDid({ lastEvent, projects, published, roadmaps });
    expect(who("exhbt_drafted", 1)).toBe("Drafted a project, not published");
    expect(who("exhbt_drafted", 2, 1)).toBe("Drafted another project");
    expect(who("exhbt_drafted", 1, 1)).toBe("Has 1 project published");
    expect(who("exhbt_drafted")).toBe("Drafted a project, since deleted");
    expect(who("exhbt_published", 1, 1)).toBe("Published a project");
    expect(who("signup_completed")).toBe("Signed up, nothing since");
    expect(who("signup_completed", 1)).toBe("Has 1 project, not published");
    expect(who(null, 0, 0, 2)).toBe("Has 2 roadmaps");
    expect(who(null)).toBe("Nothing yet");
    for (const ours of ["build_draft_held", "exhbt_draft_running", "login_attempt", "draft_started", "constructor", "page_view"]) expect(saysSomething(ours), ours).toBe(false);
  });

  test("a share and a list, as they are said", () => {
    expect([share(0, 0), share(0, 9), share(1, 1000), share(999, 1000), share(1, 3), share(4, 4)]).toEqual(["0%", "0%", "under 1%", "over 99%", "33%", "100%"]);
    expect([list([]), list(["a"]), list(["a", "b"]), list(["a", "b", "c"])]).toEqual(["", "a", "a and b", "a, b and c"]);
  });
});

test("a hundred thousand rows add up quickly", () => {
  const f = flow([...walk(9_000, "/", ...upTo("account")), ...walk(9_000, "/pricing", "/", "/demo")]);
  const began = performance.now();
  expect(wayOf(f, NOBODY).started).toBe(9_000);
  const rows = pageRows(f);
  for (const r of rows) ribbons(aroundPage(f, r.page, r));
  starters(f);
  expect(performance.now() - began).toBeLessThan(3_000);
});
