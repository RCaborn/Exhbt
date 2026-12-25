import { expect, test } from "@playwright/test";
import { openedOn } from "../lib/opened-switch";
import { NOT_SEEN, stillToWait, turned } from "../lib/opened/on-screen";
import { isMachine, linkFrom, visitsOf } from "../lib/opened/visit";
import { fortnight, heading, inOrder, said, saidShort, toldEmployer, type Opened } from "../lib/opened/words";

/* Job links that show when they've been opened (decision 0059): when it is an opening, what is one visit, and the words. No page is opened. */

/** Sunday 20 December 2026, 15:00 in the UK. */
const NOW = new Date("2026-12-20T15:00:00Z");
const of = (o: Partial<Opened> = {}): Opened => ({ opened: [], copied: [], made: "2026-12-07T09:00:00Z", on: true, asked: 0, began: "2026-12-01T00:00:00Z", ...o });

test("the switch is off unless EXHBT_OPENED is exactly on", () => {
  for (const v of [undefined, "", "off", "On", "1", "true"]) expect(openedOn(v), String(v)).toBe(false);
  expect(openedOn("on")).toBe(true);
});

test("a page counts after 2 seconds on the screen with a sign of a person, or 10 without one", () => {
  const shown = turned(NOT_SEEN, true, 100);
  expect(stillToWait(NOT_SEEN, 60_000)).toBeNull();
  expect(stillToWait(shown, 100)).toBe(10_000);
  expect(stillToWait(shown, 10_100)).toBe(0);
  const there = { ...shown, sign: true };
  expect(stillToWait(there, 600)).toBe(1_500);
  // Somebody who moves the mouse only after five seconds has had it on the screen long enough.
  expect(stillToWait(there, 5_100)).toBe(0);
});

test("time in a hidden tab doesn't count, and time on the screen adds up", () => {
  let w = turned(NOT_SEEN, true, 0);
  w = turned(w, false, 4_000);
  expect(stillToWait(w, 3_600_000)).toBeNull();
  // Told the same thing twice, it loses nothing.
  expect(turned(w, false, 9_000)).toEqual(w);
  w = turned(w, true, 3_600_000);
  expect(turned(w, true, 3_601_000)).toEqual(w);
  expect(stillToWait(w, 3_600_000)).toBe(6_000);
  expect(stillToWait({ ...w, sign: true }, 3_600_000)).toBe(0);
});

test("a robot, and a browser with no screen, are machines", () => {
  for (const ua of [null, "", "WhatsApp/2.23.20.0", "Slackbot-LinkExpanding 1.0", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/143.0.0.0 Safari/537.36"]) expect(isMachine(ua), String(ua)).toBe(true);
  expect(isMachine("Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1")).toBe(false);
});

test("a request is about a link only from a person's own address, or /p/<name> where names have none", () => {
  const at = { username: "sam", slug: "ward-7" };
  expect(linkFrom("https://sam.exhbt.co.uk", "app.exhbt.co.uk", "/ward-7")).toEqual(at);
  expect(linkFrom("https://sam.exhbt.co.uk", "app.exhbt.co.uk", "/ward-7/?ref=x#y")).toEqual(at);
  expect(linkFrom("http://localhost:3320", "localhost:3320", "/p/sam/ward-7")).toEqual(at);
  expect(linkFrom("https://exhbt-preview.example.workers.dev", "exhbt-preview.example.workers.dev", "/p/sam/ward-7")).toEqual(at);
  for (const [origin, host, path] of [
    ["https://sam.exhbt.co.uk", "app.exhbt.co.uk", "/"],
    ["https://sam.exhbt.co.uk", "app.exhbt.co.uk", "/p/sam/ward-7"],
    ["https://sam.exhbt.co.uk", "app.exhbt.co.uk", "/%E0%A4%A"],
    ["https://sam.exhbt.co.uk", "app.exhbt.co.uk", { p: "/ward-7" }],
    ["https://app.exhbt.co.uk", "app.exhbt.co.uk", "/p/sam/ward-7"],
    ["https://www.exhbt.co.uk", "www.exhbt.co.uk", "/p/sam/ward-7"],
    ["https://sam.exhbt.co.uk.evil.example", "app.exhbt.co.uk", "/ward-7"],
    ["https://evil.example", "app.exhbt.co.uk", "/p/sam/ward-7"],
    ["null", "localhost:3320", "/p/sam/ward-7"],
    [null, "localhost:3320", "/p/sam/ward-7"],
    ["http://localhost:3321", "localhost:3320", "/p/sam/ward-7"],
  ] as const) expect(linkFrom(origin, host, path), `${origin} ${JSON.stringify(path)}`).toBeNull();
});

test("openings less than 30 minutes after the last one kept are the same visit", () => {
  const t = (m: number) => new Date(Date.parse("2026-12-15T14:00:00Z") + m * 60_000).toISOString();
  expect(visitsOf([])).toEqual([]);
  // Out of order, two at once, one at 29 minutes and one at exactly 30. The next is measured from the last kept, not the last left out.
  expect(visitsOf([t(30), t(0), t(0), t(29), t(45), t(60)])).toEqual([t(0), t(30), t(60)]);
});

test("one opening, two, and more", () => {
  const [tue, thu] = ["2026-12-15T14:10:00Z", "2026-12-17T09:02:00Z"];
  expect(said(of({ opened: [tue] }), NOW)).toBe("Opened on Tuesday at 14:10");
  expect(saidShort(of({ opened: [thu] }), NOW)).toBe("Opened Thursday, 09:02");
  expect(said(of({ opened: [tue, thu] }), NOW)).toBe("Opened on Tuesday at 14:10, and again on Thursday at 09:02");
  expect(saidShort(of({ opened: [tue, thu] }), NOW)).toBe("Opened twice, last on Thursday");
  expect(said(of({ opened: ["2026-12-17T08:00:00Z", thu] }), NOW)).toBe("Opened on Thursday at 08:00, and again at 09:02");
  expect(said(of({ opened: [tue, tue, tue, thu] }), NOW)).toBe("Opened 4 times, last on Thursday at 09:02");
  expect(saidShort(of({ opened: [tue, tue, tue, thu] }), NOW)).toBe("Opened 4 times, last on Thursday");
  expect(said(of({ opened: ["2026-12-19T14:10:00Z", "2026-12-20T09:02:00Z"] }), NOW)).toBe("Opened yesterday at 14:10, and again today at 09:02");
  expect(saidShort(of({ opened: ["2026-12-20T09:02:00Z"] }), NOW)).toBe("Opened today, 09:02");
});

test("a weekday goes back six days, then the date, then its year", () => {
  const on = (at: string) => said(of({ opened: [at] }), NOW);
  expect(on("2026-12-14T09:02:00Z")).toBe("Opened on Monday at 09:02");
  expect(on("2026-12-13T09:02:00Z")).toBe("Opened on 13 December at 09:02");
  expect(on("2025-12-31T09:02:00Z")).toBe("Opened on 31 December 2025 at 09:02");
  expect(saidShort(of({ opened: ["2025-12-31T09:02:00Z"] }), NOW)).toBe("Opened 31 December 2025, 09:02");
  // The new year is only days old: a weekday needs none.
  expect(said(of({ opened: ["2026-12-31T09:02:00Z"] }), new Date("2027-01-03T12:00:00Z"))).toBe("Opened on Thursday at 09:02");
});

test("times are the UK's, over midnight and when the clocks change", () => {
  // 23:30 on 24 March 2026 in the world's time is still 23:30 in the UK; in summer it is half past midnight the next day.
  expect(said(of({ opened: ["2026-03-24T23:30:00Z"] }), new Date("2026-03-25T00:10:00Z"))).toBe("Opened yesterday at 23:30");
  expect(said(of({ opened: ["2026-06-24T23:30:00Z"] }), new Date("2026-06-25T10:00:00Z"))).toBe("Opened today at 00:30");
  // The clocks went forward on Sunday 29 March 2026 and back on Sunday 25 October: a day of 23 hours, and one of 25.
  expect(said(of({ opened: ["2026-03-28T23:59:00Z"] }), new Date("2026-03-29T23:01:00Z"))).toBe("Opened on Saturday at 23:59");
  expect(said(of({ opened: ["2026-03-29T01:00:00Z"] }), new Date("2026-03-29T12:00:00Z"))).toBe("Opened today at 02:00");
  expect(said(of({ opened: ["2026-10-24T23:00:00Z"] }), new Date("2026-10-25T23:59:00Z"))).toBe("Opened today at 00:00");
});

test("a link nobody has opened says when it was copied, or when it was made", () => {
  expect(said(of({ copied: ["2026-12-15T10:00:00Z", "2026-12-18T10:00:00Z"] }), NOW)).toBe("Not opened yet. You copied it on Friday");
  expect(said(of(), NOW)).toBe("Not opened yet. You made it on 7 December");
  expect(said(of({ copied: ["2026-12-20T10:00:00Z"], on: false }), NOW)).toBe("Not opened yet. You copied it today. It’s off, so nobody can open it");
  expect(saidShort(of(), NOW)).toBe("Not opened yet");
  // Its owner has looked at it, or a browser that asks not to be counted has. Times were kept all its life, so "yet" is what we know.
  expect(said(of({ asked: 3 }), NOW)).toBe("Not opened yet. You made it on 7 December");
});

test("it never says “not opened yet” of a time it can't know about", () => {
  // Made before times were kept, and somebody's browser had asked for it.
  const older = of({ asked: 2, made: "2026-11-02T09:00:00Z", copied: ["2026-12-18T10:00:00Z"] });
  expect(said(older, NOW)).toBe("Not opened since 1 December, when we started keeping times. You copied it on Friday");
  expect(saidShort(older, NOW)).toBe("Not opened since 1 December");
  expect(heading([older], NOW)).toBe("Your link hasn’t been opened since 1 December");
  expect(heading([older, of({ copied: ["2026-12-18T10:00:00Z"] })], NOW)).toBe("Neither of your links has been opened since 1 December");
  expect(said({ ...older, began: "2026-12-20T14:00:00Z" }, NOW)).toBe("Not opened today, when we started keeping times. You copied it on Friday");
  // Nobody's browser had: then nobody has opened it.
  expect(said({ ...older, asked: 0 }, NOW)).toBe("Not opened yet. You copied it on Friday");
  // A time goes after a year, so an older link may have been opened before that.
  const old = of({ asked: 2, made: "2025-02-02T09:00:00Z", began: "2025-01-01T00:00:00Z", copied: ["2026-12-18T10:00:00Z"] });
  expect(said(old, NOW)).toBe("Not opened in the last year. You copied it on Friday");
  expect(heading([old], NOW)).toBe("Your link hasn’t been opened in the last year");
});

test("the heading counts the links that were copied or opened", () => {
  const [open, copied, idle] = [of({ opened: ["2026-12-17T09:02:00Z"] }), of({ copied: ["2026-12-18T10:00:00Z"] }), of()];
  expect(heading([open, open, copied], NOW)).toBe("Two of your three links were opened");
  expect(heading([open, copied], NOW)).toBe("One of your two links was opened");
  expect(heading([open, open, open], NOW)).toBe("All three of your links were opened");
  expect(heading([open, open], NOW)).toBe("Both of your links were opened");
  expect(heading([copied, copied, copied], NOW)).toBe("None of your links has been opened yet");
  expect(heading([copied, copied], NOW)).toBe("Neither of your links has been opened yet");
  expect(heading([copied], NOW)).toBe("Your link hasn’t been opened yet");
  expect(heading([open], NOW)).toBe("Your link was opened");
  // With a link nobody has copied beside them, "your links" would say too much.
  expect(heading([open, idle], NOW)).toBe("One of your links was opened");
  expect(heading([copied, idle], NOW)).toBe("The link you copied hasn’t been opened yet");
  expect(heading([open, copied, copied, idle], NOW)).toBe("One of the three links you copied was opened");
  expect(heading([open, open, idle], NOW)).toBe("Both of the links you copied were opened");
  expect(heading([idle, idle], NOW)).toBe("Copy a link, and see here when it’s opened");
  expect(heading([...Array(11).fill(open), copied], NOW)).toBe("11 of your 12 links were opened");
});

test("newest activity comes first, and links nobody copied come last", () => {
  const a = of({ copied: ["2026-12-18T10:00:00Z"] }), b = of({ copied: ["2026-12-08T10:00:00Z"], opened: ["2026-12-19T10:00:00Z"] }), c = of({ made: "2026-12-10T09:00:00Z" }), d = of({ made: "2026-12-19T09:00:00Z" });
  expect(inOrder([c, a, d, b])).toEqual([b, a, d, c]);
});

test("the fourteen days end today, and the line starts at the first copy", () => {
  const f = fortnight(of({ copied: ["2026-12-07T10:00:00Z"], opened: ["2026-12-08T14:10:00Z", "2026-12-10T09:02:00Z"] }), NOW)!;
  expect(f.days.map((d) => d.letter).join("")).toBe("MTWTFSSMTWTFSS");
  expect(f.days.flatMap((d, i) => (d.copied ? [i] : []))).toEqual([0]);
  expect(f.days.flatMap((d, i) => (d.opened ? [i] : []))).toEqual([1, 3]);
  expect(f.from).toBe(0);
  // Copied before the fortnight: the line runs all the way, with no ring.
  const before = fortnight(of({ copied: ["2026-11-30T10:00:00Z"] }), NOW)!;
  expect([before.from, before.days.some((d) => d.copied || d.opened)]).toEqual([0, false]);
  expect(fortnight(of(), NOW)).toBeNull();
  // Half past midnight on a summer's day is that day's, though the world's time says the day before.
  expect(fortnight(of({ opened: ["2026-06-24T23:30:00Z"] }), new Date("2026-06-25T10:00:00Z"))!.days[13]).toEqual({ letter: "T", copied: false, opened: true });
});

test("the employer is told what the student sees", () => {
  expect(toldEmployer("Priya")).toBe("Priya can see when this page is opened, but not who opened it.");
});
