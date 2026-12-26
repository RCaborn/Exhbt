import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, test } from "@playwright/test";
import { openedOn } from "../lib/opened-switch";
import { asksNotToBeCounted } from "../lib/page-views";
import { isMachine, linkFrom, visitsOf } from "../lib/opened/visit";
import { fortnight, heading, inOrder, said, saidShort, toldEmployer, type Opened } from "../lib/opened/words";
import { reached } from "./imports";

/* Job links that show when they've been opened (decision 0059): when it is an opening, what is one visit, and the words. No page is opened. */

/** Sunday 20 December 2026, 15:00 in the UK. */
const NOW = new Date("2026-12-20T15:00:00Z");
const of = (o: Partial<Opened> = {}): Opened => ({ opened: [], copied: [], made: "2026-12-07T09:00:00Z", shut: null, asked: 0, began: "2026-12-01T00:00:00Z", ...o });

test("the switch is off unless EXHBT_OPENED is exactly on, and it is read when asked, so it changes without a deploy", () => {
  for (const v of ["", "off", "On", "1", "true"]) expect(openedOn(v), String(v)).toBe(false);
  expect(openedOn("on")).toBe(true);
  const was = process.env.EXHBT_OPENED;
  try {
    delete process.env.EXHBT_OPENED;
    expect(openedOn()).toBe(false);
    process.env.EXHBT_OPENED = "on";
    expect(openedOn()).toBe(true);
  } finally {
    if (was === undefined) delete process.env.EXHBT_OPENED;
    else process.env.EXHBT_OPENED = was;
  }
});

/** public/opened.js itself, as a page has it, on a clock the test moves. `shown` is the tab on the screen or away. */
function watching({ shown = true, src = "https://app.exhbt.co.uk/opened.js", at = "/ward-7", nav = {} as Record<string, unknown> } = {}) {
  let now = 0;
  let timer: { at: number; go: () => void } | undefined;
  const heard = new Map<string, (e: object) => void>();
  const sent: string[] = [];
  const listen = { addEventListener: (t: string, f: never) => void heard.set(t, f), removeEventListener: (t: string) => void heard.delete(t) };
  const location = { pathname: at };
  const document = { ...listen, currentScript: { src }, visibilityState: shown ? "visible" : "hidden", prerendering: false };
  const navigator = { doNotTrack: null, webdriver: false, sendBeacon: (to: string, body: string) => !!sent.push(`${to} ${body}`), ...nav };
  const setTimeout = (go: () => void, ms: number) => (timer = { at: now + ms, go });
  runInNewContext(readFileSync("public/opened.js", "utf8"), { ...listen, document, navigator, location, URL, performance: { now: () => now }, setTimeout, clearTimeout: () => (timer = undefined) });
  return {
    sent,
    heard,
    location,
    wait(ms: number) {
      const end = now + ms;
      while (timer && timer.at <= end) {
        const t = timer;
        [now, timer] = [t.at, undefined];
        t.go();
      }
      now = end;
    },
    sign: (kind = "keydown", isTrusted = true) => heard.get(kind)?.({ type: kind, isTrusted }),
    /** The browser says the mouse is here, whether or not a hand moved it. */
    mouse: (screenX: number, screenY = 300, clientX = screenX, clientY = screenY) =>
      heard.get("pointermove")?.({ type: "pointermove", isTrusted: true, screenX, screenY, clientX, clientY }),
    tab(on: boolean) {
      document.visibilityState = on ? "visible" : "hidden";
      heard.get("visibilitychange")?.({ isTrusted: true });
    },
  };
}
const OPENED = ['https://app.exhbt.co.uk/api/opened {"p":"/ward-7"}'];

test("a page counts after 2 seconds on the screen with a sign of a person, or 10 without one, and once", () => {
  const still = watching();
  still.wait(9_999);
  expect(still.sent).toEqual([]);
  still.wait(1);
  expect(still.sent).toEqual(OPENED);
  still.sign();
  still.wait(60_000);
  expect(still.sent).toHaveLength(1);
  expect(still.heard.size, "it has stopped listening").toBe(0);

  const there = watching();
  there.wait(500);
  there.sign();
  there.wait(1_499);
  expect(there.sent).toEqual([]);
  there.wait(1);
  expect(there.sent).toEqual(OPENED);

  // Somebody who presses a key only after five seconds has had it on the screen long enough.
  const late = watching();
  late.wait(5_000);
  late.sign("keydown");
  expect(late.sent).toEqual(OPENED);

  // A press made by a script is no sign.
  const made = watching();
  made.sign("pointerdown", false);
  made.wait(9_000);
  expect(made.sent).toEqual([]);
});

test("time in a hidden tab doesn't count, and time on the screen adds up", () => {
  const w = watching({ shown: false });
  w.wait(3_600_000);
  expect(w.sent).toEqual([]);
  w.tab(true);
  w.wait(4_000);
  w.tab(false);
  // Told the same thing twice, it loses nothing.
  w.wait(5_000);
  w.tab(false);
  w.wait(3_600_000);
  w.tab(true);
  w.wait(1_000);
  w.tab(true);
  w.wait(4_999);
  expect(w.sent).toEqual([]);
  w.wait(1);
  expect(w.sent).toEqual(OPENED);
});

test("a mouse lying still is no sign, each time the page comes onto the screen; one that moves is", () => {
  // As Chrome does it: a page that comes up under the mouse is told of a move, in the same place, and again as it scrolls.
  const still = watching();
  still.mouse(630);
  still.mouse(630);
  still.wait(9_999);
  expect(still.sent).toEqual([]);
  still.wait(1);
  expect(still.sent).toEqual(OPENED);

  const moved = watching();
  moved.mouse(630);
  moved.wait(1_000);
  moved.mouse(631);
  moved.wait(999);
  expect(moved.sent).toEqual([]);
  moved.wait(1);
  expect(moved.sent).toEqual(OPENED);

  // The page shifts under a mouse that is lying still, as when the browser shows a bar above it.
  const shifted = watching();
  shifted.mouse(630, 300, 600, 200);
  shifted.mouse(630, 300, 600, 160);
  shifted.wait(9_999);
  expect(shifted.sent).toEqual([]);

  // A browser that keeps to itself where on the screen the mouse is says 0 and 0 of every move: then its place in the window tells.
  const hiding = watching();
  hiding.mouse(0, 0, 600, 200);
  hiding.mouse(0, 0, 600, 200);
  hiding.wait(2_500);
  expect(hiding.sent).toEqual([]);
  hiding.mouse(0, 0, 601, 200);
  hiding.wait(0);
  expect(hiding.sent).toEqual(OPENED);

  // Away and back, with the mouse left somewhere else in between: that was a hand on another page, and none on this one.
  const back = watching();
  back.mouse(630);
  back.wait(4_000);
  back.tab(false);
  back.wait(60_000);
  back.tab(true);
  back.mouse(200);
  back.wait(5_999);
  expect(back.sent).toEqual([]);
  back.wait(1);
  expect(back.sent).toEqual(OPENED);
});

test("it sends to the host it came from, and nothing for a browser that asks, a driven one, or a page left behind", () => {
  const dev = watching({ src: "http://localhost:3320/opened.js", at: "/p/sam/ward-7" });
  dev.wait(10_000);
  expect(dev.sent).toEqual(['http://localhost:3320/api/opened {"p":"/p/sam/ward-7"}']);
  for (const nav of [{ doNotTrack: "1" }, { globalPrivacyControl: true }, { webdriver: true }]) {
    const w = watching({ nav });
    w.sign();
    w.wait(60_000);
    expect(w.sent, JSON.stringify(nav)).toEqual([]);
  }
  const left = watching();
  left.wait(1_000);
  left.location.pathname = "/ward-7-project";
  left.wait(60_000);
  expect(left.sent).toEqual([]);
});

test("the pages that aren't counted name none of it: no client component of a job's page is this part's", () => {
  const files = [...reached("app/(portfolio)/p/[username]/[slug]/page.tsx", "server").keys()];
  expect(files).toContain("components/portfolio/opened/Opened.tsx");
  expect(files.filter((f) => /opened/.test(f) && /^"use client"/m.test(readFileSync(f, "utf8")))).toEqual([]);
});

test("a robot, and a browser with no screen, are machines", () => {
  for (const ua of [null, "", "WhatsApp/2.23.20.0", "Slackbot-LinkExpanding 1.0", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/143.0.0.0 Safari/537.36"]) expect(isMachine(ua), String(ua)).toBe(true);
  expect(isMachine("Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1")).toBe(false);
  // A make of phone with "bot" in its name, and a robot that says it is on one.
  const cubot = "Mozilla/5.0 (Linux; Android 13; CUBOT KINGKONG STAR) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
  expect(isMachine(cubot)).toBe(false);
  expect(isMachine(`${cubot} (compatible; Googlebot/2.1)`)).toBe(true);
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

test("a browser asks not to be tracked by either header, and by nothing else in them", () => {
  for (const [headers, asks] of [[{ dnt: "1" }, true], [{ "sec-gpc": "1" }, true], [{ dnt: "0" }, false], [{ dnt: "null" }, false], [{}, false]] as const) expect(asksNotToBeCounted(new Headers(headers)), JSON.stringify(headers)).toBe(asks);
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
  expect(said(of({ copied: ["2026-12-20T10:00:00Z"], shut: "off" }), NOW)).toBe("Not opened yet. You copied it today. It’s off, so nobody can open it");
  // One that is still on, on a plan that has lost its job links: there is no switch to look for.
  expect(said(of({ copied: ["2026-12-20T10:00:00Z"], shut: "plan" }), NOW)).toBe("Not opened yet. You copied it today. Your plan has no job links now, so nobody can open it");
  // One that was opened says it too.
  const opened = ["2026-12-20T13:38:00Z"];
  expect(said(of({ opened, shut: "off" }), NOW)).toBe("Opened today at 13:38. It’s off now");
  expect(said(of({ opened, shut: "plan" }), NOW)).toBe("Opened today at 13:38. Your plan has no job links now, so nobody can open it");
  expect(saidShort(of(), NOW)).toBe("Not opened yet");
  // Its owner has looked at it, or a browser that asks not to be counted has. Times were kept all its life, so "yet" is what we know.
  expect(said(of({ asked: 3 }), NOW)).toBe("Not opened yet. You made it on 7 December");
});

test("it never says “not opened yet” of a time it can't know about", () => {
  // Made before times were kept, and somebody's browser had asked for it.
  const older = of({ asked: 2, made: "2026-11-02T09:00:00Z", copied: ["2026-12-18T10:00:00Z"] });
  expect(said(older, NOW)).toBe("Not opened since 1 December, the first day we can be sure of. You copied it on Friday");
  expect(saidShort(older, NOW)).toBe("Not opened since 1 December");
  expect(heading([older], NOW)).toBe("Your link hasn’t been opened since 1 December");
  expect(heading([older, of({ copied: ["2026-12-18T10:00:00Z"] })], NOW)).toBe("Neither of your links has been opened since 1 December");
  expect(said({ ...older, began: "2026-12-20T14:00:00Z" }, NOW)).toBe("Not opened today, the first day we can be sure of. You copied it on Friday");
  // Nobody's browser had: then nobody has opened it.
  expect(said({ ...older, asked: 0 }, NOW)).toBe("Not opened yet. You copied it on Friday");
  // A time goes after a year, so an older link may have been opened before that.
  const old = of({ asked: 2, made: "2025-02-02T09:00:00Z", began: "2025-01-01T00:00:00Z", copied: ["2026-12-18T10:00:00Z"] });
  expect(said(old, NOW)).toBe("Not opened in the last year. You copied it on Friday");
  expect(heading([old], NOW)).toBe("Your link hasn’t been opened in the last year");
});

test("the heading counts all their links, and never says which were copied", () => {
  const [open, copied, idle] = [of({ opened: ["2026-12-17T09:02:00Z"] }), of({ copied: ["2026-12-18T10:00:00Z"] }), of()];
  expect(heading([open, open, copied], NOW)).toBe("Two of your three links were opened");
  expect(heading([open, copied], NOW)).toBe("One of your two links was opened");
  expect(heading([open, open, open], NOW)).toBe("All three of your links were opened");
  expect(heading([open, open], NOW)).toBe("Both of your links were opened");
  expect(heading([copied, copied, copied], NOW)).toBe("None of your links has been opened yet");
  expect(heading([copied, copied], NOW)).toBe("Neither of your links has been opened yet");
  expect(heading([copied], NOW)).toBe("Your link hasn’t been opened yet");
  expect(heading([open], NOW)).toBe("Your link was opened");
  // One nobody has copied is counted too. Its address may have been taken by hand, or copied before copies were kept, so it is
  // never said that the rest were the ones they copied, nor that all of those were opened.
  expect(heading([open, idle], NOW)).toBe("One of your two links was opened");
  expect(heading([copied, idle], NOW)).toBe("Neither of your links has been opened yet");
  expect(heading([open, copied, copied, idle], NOW)).toBe("One of your four links was opened");
  expect(heading([open, open, idle], NOW)).toBe("Two of your three links were opened");
  expect(heading([copied, of({ asked: 2, made: "2026-11-02T09:00:00Z" })], NOW)).toBe("Neither of your links has been opened since 1 December");
  expect(heading([idle, idle], NOW)).toBe("Copy a link, and see here when it’s opened");
  // With none that can be opened there is nothing to copy.
  expect(heading([of({ shut: "off" }), idle], NOW)).toBe("Copy a link, and see here when it’s opened");
  expect(heading([of({ shut: "plan" })], NOW)).toBe("Your link hasn’t been opened yet");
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
  // Copied before the fortnight and opened in it: the line runs all the way, with no ring.
  const before = fortnight(of({ copied: ["2026-11-30T10:00:00Z"], opened: ["2026-12-08T14:10:00Z"] }), NOW)!;
  expect([before.from, before.days.filter((d) => d.copied).length, before.days.filter((d) => d.opened).length]).toEqual([0, 0, 1]);
  // Nothing in it at all: no bare line under a sentence that says it was opened.
  expect(fortnight(of({ copied: ["2026-11-30T10:00:00Z"], opened: ["2026-12-05T18:36:00Z"] }), NOW)).toBeNull();
  expect(fortnight(of(), NOW)).toBeNull();
  // Half past midnight on a summer's day is that day's, though the world's time says the day before.
  expect(fortnight(of({ opened: ["2026-06-24T23:30:00Z"] }), new Date("2026-06-25T10:00:00Z"))!.days[13]).toEqual({ letter: "T", copied: false, opened: true });
});

test("the employer is told what the student sees", () => {
  // The whole name: the first word of it may be "Dr", "J." or a surname.
  for (const name of ["Priya Nair", "Dr Alex McNeil", "J. R. Smith", "李 小龙"]) expect(toldEmployer(name)).toBe(`${name} can see when this page is opened, but not who opened it.`);
});
