import { expect, test } from "@playwright/test";
import type { AdminRowMap } from "../lib/admin-types";
import { againSaid, aroundPage, aroundTitle, leavingTitle, pageRows, ribbons } from "../lib/board/leaving";
import { failedCalls, inOrder, lookLine, missing, openBucket, paidWithoutAccount, payments, payTwice, remindersStopped, twoPlans, unconfirmed, unconfirmedPeople, untold, untoldPeople, unfinished, unfinishedPeople, waiting, waitingPeople } from "../lib/board/look";
import { hasName, nameOf } from "../lib/board/names";
import { daysCovered, londonMidnight, parseBoardRange, saidAs, sinceOf } from "../lib/board/period";
import { lastDid, saysSomething } from "../lib/board/people";
import { aiLines, cameFrom, makingLines, moneyLines, mostOf, siteName, subsOf } from "../lib/board/rest";
import { list, share } from "../lib/board/say";
import { clearlyMost, wilson } from "../lib/board/luck";
import { accountsSaid, axisEnd, starters, startsTitle, weeksOf } from "../lib/board/starts";
import { visitsNeeded, weeksSaid } from "../lib/board/weeks";
import { afterEmail, dotLines, dotNote, dotsOf, dotStandsFor, headline, landed, startedIn, underHeadline, wayOf, type After } from "../lib/board/way";
import { OUR_PAGES } from "../lib/our-pages";
import type { Flow, Press, View } from "../lib/page-flow";

// Every sum and sentence of the admin board (decision 0061), against made-up rows, with no page open.

const NOW = Date.parse("2027-01-08T12:00:00Z");
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const view = (path: string, from: string | null = "", more: Partial<View> = {}): View => ({ at: ago(1), path, referrer: "", isPortfolio: path === "portfolio", from, via: "", missing: path === "/:other", ...more });
const press = (from: string, to: string): Press => ({ at: ago(1), from, to });
const some = <T>(n: number, make: () => T): T[] => Array.from({ length: n }, make);
const flow = (views: View[], presses: Press[] = []): Flow => ({ views, presses });
const NOBODY: After = { finished: 0, empty: 0, paid: 0, published: 0, paidAndPublished: 0 };
const week = { range: "7d", began: null } as const;
/** Visits that walk through these pages one after another. */
const walk = (times: number, ...pages: string[]): View[] => some(times, () => pages.map((p, i) => view(p, pages[i - 1] ?? (pages[1] === "/build/build" ? "?" : "")))).flat();
const S = ["/build", "/build/name", "/build/heading", "/build/studying", "/build/work", "/build/link", "/build/account"];
/** Back by the link in our email: the start opens again and builds. */
const BACK = ["/build", "/build/build", "/build/done"];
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
    expect(underHeadline(one, week)).toBe("1 visit this week. Nobody has got their exhbt yet.");
    expect(one.rows[0]).toMatchObject({ of: 1, stopped: 1, note: "1, 1 looked and left" });
  });

  test("under twenty who started say nothing of where they stop", () => {
    const at = (n: number) => headline(wayOf(flow(walk(n, "/", ...upTo("work"))), NOBODY), week);
    expect(at(1)).toBe("1 person started this week. Too few to say where they stop");
    expect(at(19)).toBe("19 people started this week. Too few to say where they stop");
    expect(at(20)).toBe("Of 20 who started, 20 stopped at “Add your work”");
  });

  test("the step where most stop, with every row adding up to the next", () => {
    const f = flow([...walk(800, "/"), ...walk(13, "/", ...upTo("name")), ...walk(55, "/", ...upTo("work")), ...walk(53, "/", ...upTo("account")), ...walk(46, ...BACK)]);
    const way = wayOf(f, { finished: 46, empty: 0, paid: 5, published: 4, paidAndPublished: 3 });
    expect(headline(way, week)).toBe("Of 121 who started, 55 stopped at “Add your work”");
    expect(underHeadline(way, week)).toBe("921 visits this week. 46 people got their exhbt, and of those 5 paid and 4 published.");
    expect(way.uncounted).toBe(false);
    expect(way.rows.map((r) => [r.name, r.of, r.stopped, r.worst])).toEqual([
      ["Came to Exhbt", 921, 800, false],
      ["Started an exhbt", 121, 13, false],
      ["Got to “Add your work”", 108, 55, true],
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

  test("coming back to answers already given is the same start, and is taken off the step it had stopped at", () => {
    const back = walk(1, "/", ...upTo("work"), "/pricing", "/build", "/build/work");
    expect(startedIn(flow(back)).steps.filter((s) => s.stopped).map((s) => [s.step, s.stopped])).toEqual([["work", 1]]);
    expect(startedIn(flow([...back, view("/build/link", "/build/work")])).steps.filter((s) => s.stopped).map((s) => [s.step, s.stopped])).toEqual([["link", 1]]);
    // Twenty visits, seven of which looked at Pricing half way and went on.
    const f = flow([...walk(8, "/", ...upTo("heading")), ...walk(5, "/", ...upTo("link")), ...walk(7, "/", ...upTo("work"), "/pricing", "/build", "/build/work", "/build/link")]);
    expect(startedIn(f)).toMatchObject({ started: 20 });
    expect(startedIn(f).steps.find((s) => s.step === "work")!.stopped).toBe(0);
    // A name typed on Home opens the start at its second question. That is a start like any other.
    expect(startedIn(flow(walk(3, "/", "/build", "/build/heading"))).started).toBe(3);
  });

  test("a page loaded again is the same start at every step", () => {
    for (const step of ["name", "heading", "studying", "work", "link", "account"]) {
      const { started, steps } = startedIn(flow(walk(1, "/", ...upTo(step), "/build", `/build/${step}`, "/build", `/build/${step}`)));
      expect([started, steps.filter((s) => s.stopped).map((s) => s.step)], step).toEqual([1, [step]]);
    }
    // Loaded again at the email after the link in it had been used in another tab: the start says "done" by then.
    const used = flow([...walk(1, "/", ...upTo("account")), ...walk(1, ...BACK), view("/build", "/build/done"), view("/build/done", "/build")]);
    expect(startedIn(used).steps.filter((s) => s.stopped).map((s) => s.step)).toEqual(["done"]);
    // Loaded again there and signed in since: gone on, once.
    const since = flow([...walk(2, "/", ...upTo("account")), view("/build", "/build/account"), view("/build/build", "/build")]);
    expect(startedIn(since).steps.filter((s) => s.stopped).map((s) => [s.step, s.stopped])).toEqual([["account", 1], ["build", 1]]);
  });

  test("a step is named only when luck couldn't have put it first, and otherwise both numbers are given", () => {
    const f = (...stops: [string, number][]) => headline(wayOf(flow(stops.flatMap(([s, n]) => walk(n, "/", ...upTo(s)))), NOBODY), week);
    expect(f(["name", 33], ["work", 35])).toBe("Of 68 who started, 35 stopped at “Add your work” and 33 at “Your name”. Too close to call");
    expect(f(["name", 5], ["work", 35])).toBe("Of 40 who started, 35 stopped at “Add your work”");
    const few = flow([...walk(1, "/", ...upTo("name")), ...walk(19, "/", ...upTo("account")), ...walk(19, ...BACK)]);
    expect(headline(wayOf(few, { ...NOBODY, finished: 19 }), week)).toBe("Of 20 who started, only 1 stopped, at “Your name”");
    // Five steps that lose people equally, a few hundred made-up weeks: a name is a rare accident.
    let s = 5;
    const r = () => (s = (Math.imul(s, 1_664_525) + 1_013_904_223) >>> 0) / 4_294_967_296;
    let named = 0;
    for (let i = 0; i < 300; i++) if (wayOf(flow(some(25, () => walk(1, ...upTo(["name", "heading", "studying", "work", "link"][Math.floor(r() * 5)]!))).flat()), NOBODY).worst) named += 1;
    expect(named).toBeLessThan(15);
  });

  test("the accounts and the visits are never taken from each other", () => {
    // Twenty got to the email and gave none. Fifteen whose visits aren't counted finished.
    const f = flow([...walk(20, "/", ...upTo("account")), ...walk(12, "/", ...upTo("work")), ...walk(8, "/", ...upTo("name"))]);
    const way = wayOf(f, { ...NOBODY, finished: 15 });
    expect(way.rows.find((x) => x.id === "account")).toMatchObject({ of: 20, stopped: 20 });
    expect(way.rows.find((x) => x.id === "finished")!.of).toBe(15);
    expect(way.uncounted).toBe(true);
    expect(headline(way, week)).toContain("20 stopped at “Your email”");
  });

  test("an exhbt with work left for later was got all the same", () => {
    const way = wayOf(flow([...walk(1, "/", ...upTo("account")), ...walk(1, ...BACK)]), { ...NOBODY, finished: 1, empty: 1 });
    expect(underHeadline(way, week)).toBe("1 visit this week. 1 person got their exhbt and nobody has paid yet.");
    expect(way.rows.find((r) => r.id === "finished")!.note).toBe("1, 1 stopped here, 1 with no project");
    expect(way.rows.some((r) => r.id === "account")).toBe(false);
  });

  test("the page came up and no question did: it stopped before the first", () => {
    expect(startedIn(flow(walk(3, "/", "/build"))).steps[0]).toEqual({ step: "name", got: 3, stopped: 3 });
  });

  test("back from the email or from Google isn't another start, or another visit", () => {
    const email = flow([...walk(2, "/", ...upTo("account")), ...walk(1, ...BACK)]);
    const s = startedIn(email);
    expect(s.started).toBe(2);
    expect(s.steps.find((x) => x.step === "account")).toMatchObject({ got: 2, stopped: 1 });
    expect(wayOf(email, { ...NOBODY, finished: 1 }).came).toBe(2);
    expect(cameFrom(email.views).sites).toEqual([{ name: "Typed, saved or an app", value: "2" }]);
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
    expect(headline(wayOf(f("heading", "work"), NOBODY), week)).toBe("Of 20 who started, 10 stopped at “Where you’re heading” and 10 at “Add your work”. Too close to call");
    expect(headline(wayOf(f("heading", "studying", "work"), NOBODY), week)).toBe("Of 30 who started, 10 stopped at each of 3 steps");
    expect(headline(wayOf(flow([...walk(25, "/", ...upTo("account")), ...walk(25, ...BACK)]), { ...NOBODY, finished: 25 }), week)).toBe("Of 25 who started, nobody stopped before the end");
  });

  test("somebody with an account opening the app isn't somebody who came", () => {
    const f = flow([view("/exhbts"), view("/account"), view("/login"), view("/", "", { isPortfolio: true }), view("/"), view("/demo/small-planets"), view("/", "portfolio")]);
    expect(wayOf(f, NOBODY).came).toBe(3);
  });

  test("people after the email are each counted once", () => {
    expect(afterEmail(["a", "a", "b", "c"], { paying: new Set(["a", "z"]), published: new Set(["a", "b"]), projects: new Set(["a", "b"]) })).toEqual({ finished: 3, empty: 1, paid: 1, published: 2, paidAndPublished: 1 });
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
    // Pricing: 20 of 20 left, and too few to say. Home: 20 of 52, with nothing to set beside it.
    expect(leavingTitle(pageRows(f))).toBe("Where they go, and where they leave");
    expect(pageRows(f).map((p) => p.aside)).toEqual([undefined, "too few views to say", "too few views to say", "too few views to say"]);
    // 55 of 60 against 20 of 60.
    const clear = pageRows(flow([...walk(55, "/pricing"), ...walk(5, "/pricing", "/"), ...walk(15, "/"), ...walk(40, "/", "portfolio")]));
    expect(leavingTitle(clear)).toBe("People leave most from Pricing");
    expect(clear.filter((p) => p.most).map((p) => p.page)).toEqual(["/pricing"]);
    expect(pageRows(f).map((p) => [p.name, p.views, p.left, p.share])).toEqual([["Home", 52, 20, "38%"], ["Pricing", 20, 20, "100%"], ["The example", 12, 12, "100%"], ["For universities", 8, 8, "100%"]]);
    expect(leavingTitle(pageRows(flow(walk(29, "/"))))).toBe("Where they go, and where they leave");
    expect(leavingTitle(pageRows(flow([])))).toBe("Where they go, and where they leave");
  });

  test("a tie, or a lead luck could account for, names nobody, and nor is a page they are meant to leave from", () => {
    expect(leavingTitle(pageRows(flow([...walk(30, "/pricing"), ...walk(40, "/what-is-an-exhbt")])))).toBe("Where they go, and where they leave");
    // 52% of a hundred against 51%.
    expect(leavingTitle(pageRows(flow([...walk(52, "/"), ...walk(48, "/", "portfolio"), ...walk(51, "/pricing"), ...walk(49, "/pricing", "portfolio")])))).toBe("Where they go, and where they leave");
    expect(leavingTitle(pageRows(flow([...walk(90, "portfolio"), ...walk(50, "/build/account"), ...walk(40, "/:other"), ...walk(90, "/", "/pricing"), ...walk(90, "/pricing", "/")])))).toBe("Where they go, and where they leave");
    expect(pageRows(flow(walk(90, "portfolio")))[0]).toMatchObject({ aside: "as you’d expect", why: "People come to read one student’s work." });
  });

  test("a page's two sides add up to its views, with what isn't known on a line of its own", () => {
    const g = flow([...walk(3, "/"), view("/pricing", "/"), view("/pricing", "?"), view("/pricing", "?"), view("/pricing", "/pricing"), view("/demo", "/pricing")], [press("/", "/pricing"), press("/pricing", "/login")]);
    const a = aroundPage(g, "/pricing");
    expect(a).toMatchObject({ views: 4, left: 1, again: 1 });
    expect(a.before.map((b) => [b.name, b.n])).toEqual([["Home", 2], ["Ours, not known which", 1]]);
    expect(a.after.map((b) => [b.name, b.n])).toEqual([["Left Exhbt", 1], ["The example", 1], ["Log in", 1]]);
    for (const side of [a.before, a.after]) expect(side.reduce((s, b) => s + b.n, 0) + a.again).toBe(a.views);
  });

  test("the start and its first question are one line, and its numbers still add up", () => {
    const g = flow([...walk(20, "/", ...upTo("name")), ...walk(30, "/", ...upTo("work")), view("/build/name", "/build/heading")]);
    const rows = pageRows(g);
    expect(rows.map((r) => r.page)).not.toContain("/build/name");
    expect(rows.find((r) => r.page === "/build")).toMatchObject({ name: "The start", views: 51, left: 21 });
    const a = aroundPage(g, "/build");
    expect(a.before.map((b) => [b.name, b.n])).toEqual([["Home", 50], ["Start: where you’re heading", 1]]);
    expect(a.after.map((b) => [b.name, b.n])).toEqual([["Left Exhbt", 21], ["Start: where you’re heading", 30]]);
    expect(aroundPage(g, "/").after).toEqual([{ id: "/build", name: "The start", n: 50 }]);
  });

  test("a step that lost somebody to another page says why its two numbers differ", () => {
    const rows = pageRows(flow([...walk(28, "/", ...upTo("work")), ...walk(2, "/", ...upTo("work"), "/pricing")]));
    expect(rows.find((r) => r.page === "/build/work")).toMatchObject({ left: 28, why: "2 more visits went to another page and didn’t come back to the start, so the dots above say 30." });
    expect(rows.find((r) => r.page === "/build")!.why).toBeUndefined();
  });

  test("going from one of a student's pages to another isn't called the same page loaded again", () => {
    const around = (page: string, times: number) => againSaid(aroundPage(flow(walk(1, page, ...some(times, () => page))), page));
    expect(around("portfolio", 1)).toBe("1 view came from another page like it, or was the same page loaded again.");
    expect(around("/exhbts/:id", 3)).toBe("3 views came from another page like it, or were the same page loaded again.");
    expect([around("/pricing", 1), around("/pricing", 2), around("/pricing", 0)]).toEqual(["1 view was the same page loaded again.", "2 views were the same page loaded again.", ""]);
  });

  test("the sentence over the picture", () => {
    expect(aroundTitle(aroundPage(f, "/"))).toBe("Home: 20 of 52 left, 20 went on to Pricing");
    expect(aroundTitle(aroundPage(f, "/demo"))).toBe("“The example”: all 12 left");
    expect(aroundTitle(aroundPage(flow(walk(1, "/")), "/"))).toBe("Home: 1 of 1 left");
    expect(aroundTitle(aroundPage(flow([]), "/"))).toBe("Home: 0 of 0 left");
  });

  test("equal pages: over hundreds of made-up weeks a page is hardly ever named", () => {
    let s = 9;
    const r = () => (s = (Math.imul(s, 1_664_525) + 1_013_904_223) >>> 0) / 4_294_967_296;
    let named = 0;
    for (let i = 0; i < 200; i++) if (pageRows(flow(["/", "/pricing", "/demo", "/what-is-an-exhbt", "/universities"].flatMap((p) => some(60, () => (r() < 0.5 ? walk(1, p) : walk(1, p, "portfolio"))).flat()))).some((x) => x.most)) named += 1;
    expect(named).toBeLessThan(10);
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

  test("the ads page's two ways in both count, and a roadmap is a start from there alone", () => {
    const of = starters(flow([...walk(40, "/start"), ...walk(40, "/pricing", "/roadmap/new")], [...some(6, () => press("/start", "/build")), ...some(4, () => press("/start", "/roadmap/new"))]));
    expect(of.map((s) => [s.page, s.started, s.views])).toEqual([["/start", 10, 40], ["/pricing", 0, 40]]);
  });

  test("a job typed on the roadmap's landing page is a start, and a visit that lands on one is a visit", () => {
    const f = flow([...walk(30, "/go/roadmap"), ...walk(30, "/go/cv", "/roadmap/new"), ...walk(10, "/go/roadmap", "/roadmap/new")], some(5, () => press("/go/roadmap", "/roadmap/new")));
    expect(starters(f).map((s) => [s.page, s.started, s.views])).toEqual([["/go/roadmap", 15, 40], ["/go/cv", 0, 30]]);
    expect(landed(f).visits).toBe(70);
  });

  test("a landing page has its new accounts beside its starts, and none is named until luck can't account for it", () => {
    const f = flow([...walk(200, "/go/cv"), ...walk(200, "/go/video"), ...walk(200, "/start"), ...walk(200, "/")]);
    const by = (cv: number, video: number, start = 0) => starters(f, [...some(cv, () => ({ page: "cv" })), ...some(video, () => ({ page: "video" })), ...some(start, () => ({ page: "start" })), { page: "nothing" }]);
    expect(Object.fromEntries(by(3, 1, 2).map((s) => [s.page, s.accounts]))).toEqual({ "/": undefined, "/go/cv": 3, "/go/video": 1, "/start": 2 });
    const early = "Too early to say which landing page brings the most new accounts.";
    expect(accountsSaid(by(3, 1))).toBe(early);
    expect(accountsSaid(by(0, 0))).toBe(early);
    expect(accountsSaid(by(40, 5))).toBe("“Landing: CV” makes the largest share of its views into new accounts.");
    // The ads page's are only some of its visitors', so it is never set beside the others.
    expect(accountsSaid(by(3, 1, 190))).toBe(early);
    expect(accountsSaid(starters(flow(walk(30, "/"))))).toBeNull();
  });

  test("a split test is worked out from visits, however many pages each saw", () => {
    // A hundred visits of five pages, ten of which start.
    const f = flow(some(100, () => 0).flatMap((_, i) => walk(1, "/", "/pricing", "/", "/demo", "/", ...(i < 10 ? upTo("name") : []))));
    expect(landed(f)).toEqual({ visits: 100, started: 10 });
    expect(weeksOf(landed(f), 7)!.needed).toBe(686);
    // Straight to the start isn't a visit to a page a test could share out, and nor is somebody back from our email.
    expect(landed(flow([...f.views, ...walk(9, ...upTo("account")), ...walk(3, ...BACK)]))).toEqual({ visits: 100, started: 10 });
  });

  test("a winner only when its range lies clear of every other", () => {
    const of = (a: number, b: number, n: number) => starters(flow([...walk(a, "/", "/build"), ...walk(n - a, "/"), ...walk(b, "/pricing", "/build"), ...walk(n - b, "/pricing")]));
    expect(startsTitle(of(12, 10, 100))).toBe("Which page gets people started? Too early to say");
    expect(startsTitle(of(30, 10, 100))).toBe("Home gets the largest share started");
    expect(startsTitle(of(10, 10, 100))).toBe("Which page gets people started? Too early to say");
    expect(clearlyMost(of(30, 10, 100).slice(0, 1))).toBeNull();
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
    const of = { visits: 100, started: 10 };
    expect(weeksOf(of, 7)).toEqual({ needed: 686, week: 100, max: 1500 });
    expect(weeksOf(of, 3.5)!.week).toBe(200);
    expect(weeksOf({ visits: 9_000, started: 900 }, 7)!.max).toBe(36_000);
    expect(weeksOf({ visits: 0, started: 0 }, 7)).toBeNull();
    expect(weeksOf({ visits: 50, started: 0 }, 7)).toBeNull();
  });
});

test.describe("needs a look", () => {
  type Ev = AdminRowMap["events"][number];
  const ev = (name: string, at: string, more: Partial<Ev> = {}): Ev => ({ name, userId: "a", at, cached: null, project: null, reason: null, subscription: null, inputTokens: null, outputTokens: null, ...more });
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
    expect(unfinished(["a"])!.why).toBe("The account is over a day old.");
    expect([unfinished(["a"])!.say, unfinished(["a", "b"])!.say]).toEqual(["1 person signed up in the last 30 days and has no project or roadmap", "2 people signed up in the last 30 days and have no project or roadmap"]);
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

  test("an email about a renewal or an ending that failed, until one goes, and a job that has stopped once payments are real", () => {
    const failed = ev("plan_notice_failed", ago(2));
    expect([untoldPeople([failed], NOW), untoldPeople([ev("plan_notice_emailed", ago(1)), failed], NOW), unconfirmedPeople([failed], NOW)]).toEqual([["a"], [], []]);
    expect(untold([])).toBeNull();
    expect(untold(["a"])!.say).toBe("1 person may not have had an email about their plan renewing or ending");
    const ran = (hours: number) => ev("plan_reminders_ran", ago(hours / 24));
    expect([remindersStopped([], "test", NOW), remindersStopped([], null, NOW), remindersStopped([ran(1), ran(5)], "live", NOW)]).toEqual([null, null, null]);
    for (const events of [[], [ran(4)]]) expect(remindersStopped(events, "live", NOW)!.say).toBe("The reminders before a renewal have stopped");
  });

  test("somebody who pays for two plans at once, by Stripe's numbers and not by who they are", () => {
    const s = (userId: string, subscriptionId: string, customerId: string | null, status = "active") => ({ userId, plan: "premium" as const, status, subscriptionId, customerId, createdAt: ago(1) });
    const live = ["active", "trialing", "past_due"];
    const fine = [s("one", "sub_1", "cus_1"), s("ended", "sub_2", "cus_2"), s("ended", "sub_3", "cus_2", "canceled"), s("given", "sub_4", "cus_4"), s("given", "comp_4", null), s("dev", "sub_5", "cus_5"), s("dev", "dev-override", null)];
    expect(twoPlans(fine, live)).toEqual([]);
    expect(payTwice([])).toBeNull();
    const twice = twoPlans([...fine, s("amara@example.com", "sub_6", "cus_6"), s("amara@example.com", "sub_7", "cus_7", "past_due")], live);
    expect(twice).toEqual([["cus_6", "cus_7"]]);
    expect(payTwice(twice)).toMatchObject({ say: "1 person pays for more than one plan", why: "Look in Stripe for cus_6 and cus_7. If they moved to Max, its first invoice takes off “What’s left of Premium”: once that invoice is paid, end Premium at once and refund nothing. If they didn’t, ask which plan to keep, end the other at once and refund it." });
    // Both under one number, and one that came without any.
    const more = twoPlans([s("a", "sub_1", "cus_1"), s("a", "sub_2", "cus_1"), s("b", "sub_3", null), s("b", "sub_4", "cus_4")], live);
    expect(payTwice(more)).toMatchObject({ say: "2 people pay for more than one plan", why: "Look in Stripe for cus_1; sub_3 and cus_4. If they moved to Max, its first invoice takes off “What’s left of Premium”: once that invoice is paid, end Premium at once and refund nothing. If they didn’t, ask which plan to keep, end the other at once and refund it." });
  });

  test("a plan paid for after its account had gone, once each, for thirty days", () => {
    const paid = (subscription: string, days: number) => ev("paid_without_account", ago(days), { userId: null, subscription });
    expect(paidWithoutAccount([ev("subscription_changed", ago(1)), paid("sub_old", 31)], NOW)).toBeNull();
    expect(paidWithoutAccount([paid("sub_1", 1), paid("sub_1", 1)], NOW)).toMatchObject({ say: "1 plan was paid for after the account had been deleted", why: "It has been ended. Refund the payment in Stripe: sub_1. This stays here for 30 days." });
    expect(paidWithoutAccount([paid("sub_1", 1), paid("sub_2", 29)], NOW)).toMatchObject({ say: "2 plans were paid for after the account had been deleted", why: "They have been ended. Refund the payment in Stripe: sub_1 and sub_2. This stays here for 30 days." });
    // Money comes before what the law asks for, and after nobody being able to pay.
    const all = { "two-plans": payTwice([["cus_1"]]), "without-account": paidWithoutAccount([paid("sub_1", 1)], NOW), unconfirmed: unconfirmed(["a"]), payments: payments({ ok: true, mode: null, wrong: [] }) };
    expect(inOrder(all).map((i) => i.id)).toEqual(["payments", "without-account", "two-plans", "unconfirmed"]);
  });

  test("pages that weren't there: from three, with what sent them", () => {
    expect(missing([view("/:other"), view("/:other")], "this week", "7d")).toBeNull();
    const out = missing([...some(7, () => view("/:other", "", { referrer: "linkedin.com" })), view("/:other", "?"), view("/")], "this week", "7d")!;
    expect([out.say, out.why]).toEqual(["People got “not found” 8 times this week", "7 from LinkedIn and 1 from a page of ours we can’t name. The address isn’t kept."]);
    expect(missing(["a.com", "b.com", "c.com", "d.com", "e.com"].map((referrer) => view("/:other", "", { referrer })), "today", "today")!.why).toBe("1 from a.com, 1 from b.com, 1 from c.com and 2 from elsewhere. The address isn’t kept.");
    expect(out.href).toBe("/admin?range=7d&page=%2F%3Aother#picture");
    expect(missing([...some(3, () => view("/:other", "/what-is-an-exhbt")), view("/:other", "", { via: "poster-leeds" }), view("/:other")], "today", "today")!.why).toBe(
      "A link on “What is an exhbt?” is wrong. 3 from “What is an exhbt?”, 1 from an address typed or kept and 1 from our link “poster-leeds”. The address isn’t kept.",
    );
  });

  test("a page of ours with a wrong link is named first, however few it sent, and a page loaded again isn't a link", () => {
    const from = (n: number, referrer: string) => some(n, () => view("/:other", "", { referrer }));
    const many = missing([view("/:other", "/pricing"), ...from(4, "a.com"), ...from(3, "b.com"), ...from(2, "c.com"), ...from(2, "d.com")], "today", "today")!;
    expect(many.why).toBe("A link on Pricing is wrong. 1 from Pricing, 4 from a.com, 3 from b.com and 4 from elsewhere. The address isn’t kept.");
    // Two mistyped addresses, one of them loaded again.
    expect(missing([view("/:other"), view("/:other"), view("/:other", "/:other"), view("/:other", "/:other")], "today", "today")).toBeNull();
    expect(missing([...from(3, "a.com"), view("/:other", "/:other")], "today", "today")).toMatchObject({ say: "People got “not found” 3 times today", why: "3 from a.com. The address isn’t kept." });
    // A student's link that is only reserved has no page, and nothing about that is wrong.
    expect(missing(some(9, () => view("/", "", { isPortfolio: true, missing: true })), "today", "today")).toBeNull();
    // A project since deleted has a page of its own to look at.
    expect(missing(some(3, () => view("/exhbts/:id", "", { missing: true })), "today", "7d")!.href).toBe("/admin?range=7d&page=%2Fexhbts%2F%3Aid#picture");
  });

  test("the line at the top: how many, and the worst two in words", () => {
    const [a, b] = [waiting(["a"]), unfinished(["b"])];
    expect(lookLine([])).toBe("");
    expect(lookLine(inOrder({ waiting: a }))).toBe("1 thing needs a look");
    expect(lookLine(inOrder({ waiting: a, unfinished: b }))).toBe("2 things need a look");
    expect(lookLine(inOrder({ bucket: openBucket(["sources"]) }))).toBe("Anybody can open the files in “sources”");
    expect(lookLine(inOrder({ payments: payments({ ok: true, mode: null, wrong: [] }), waiting: a, unfinished: b }))).toBe("Nobody can pay, and 2 more things need a look");
    expect(lookLine(inOrder({ "test-mode": payments({ ok: true, mode: "test", wrong: [] }) }))).toBe("1 thing needs a look");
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
    const s = (userId: string, plan: "premium" | "max" | "free" | "institutional", status = "active", subscriptionId = "sub_1") => ({ userId, plan, status, subscriptionId, customerId: null, createdAt: ago(1) });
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
    // The start builds an exhbt with work left for later, so nothing says they ever drafted one.
    for (const built of ["build_done", "build_next"]) expect([who(built), who(built, 1)], built).toEqual(["Built their exhbt, no project in it", "Drafted a project, not published"]);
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
