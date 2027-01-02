import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { VISITORS_EVENTS } from "../lib/admin-types";
import { demoExhbts } from "../lib/exhbt";
import { GO_PAGES } from "../lib/landings";
import { LEGAL_UPDATED } from "../lib/legal";
import { NO_SUCH_PAGE, OUR_PAGES } from "../lib/our-pages";
import { cleanFrom, cleanPath, cleanVia, hourOf, keptAt, LINK_NAMES, pressFrom, viewFrom } from "../lib/page-counts";
import { cameBefore, countingBegan, ledTo, linksPressed, missingPages, pagesOf, sinceItBegan, sitesThatSent, startSteps, whereMostStop, type Flow, type View } from "../lib/page-flow";
import { isCountedPath } from "../lib/page-views";
import { STEPS } from "../lib/start/steps";

// What a page view keeps and what is read from the rows (decision 0061), with no page open. The browser's part is e2e/page-counts.spec.ts.

const WWW = "www.exhbt.co.uk";
const APP = "app.exhbt.co.uk";
const ID = "0b5f6e1e-9d4c-4a43-8e1f-0e8f3f1a2b3c";
const path = (p: unknown, portfolio = false) => cleanPath(p, portfolio)?.path ?? null;

test.describe("what a row can say", () => {
  test("the list of our pages is the pages in app/, so a row can say nothing else", () => {
    // Pages whose address is another's (/new is the middleware's), a person's own, and the ones nobody counts.
    const found = new Set<string>();
    const walk = (dir: string, at: string) => {
      if (existsSync(join(dir, "page.tsx"))) found.add(at || "/");
      for (const d of readdirSync(dir, { withFileTypes: true })) {
        if (d.isDirectory() && !d.name.startsWith("_")) walk(join(dir, d.name), /^\(.*\)$/.test(d.name) ? at : `${at}/${d.name.replace(/^\[.*\]$/, "*")}`);
      }
    };
    walk(join(process.cwd(), "app"), "");
    const counted = [...found].filter((p) => isCountedPath(p) && !/^\/(new|p|lab)(\/|$)/.test(p));
    expect(counted.length).toBeGreaterThan(30);
    // The example's projects, the legal pages and the start's steps stand in the list by name.
    const named = counted.flatMap((p) => (p === "/demo/*" ? demoExhbts.map((e) => `/demo/${e.slug}`) : p === "/legal/*" ? Object.keys(LEGAL_UPDATED).map((d) => `/legal/${d}`) : [p]));
    // The landing pages are the middleware's too, and have a list of their own (lib/landings.ts).
    expect([...OUR_PAGES].sort()).toEqual([...named, ...GO_PAGES.map((l) => l.path), ...STEPS.map((s) => `/build/${s}`)].sort());
  });

  test("an address keeps no id, no search terms and no word somebody typed", () => {
    for (const [sent, kept] of [
      ["/", "/"],
      ["/pricing?email=a@b.c#x", "/pricing"],
      ["/Pricing/", "/pricing"],
      ["/demo/small-planets", "/demo/small-planets"],
      ["/roadmap/new", "/roadmap/new"],
      [`/roadmap/${ID}`, "/roadmap/:id"],
      [`/exhbts/${ID}/edit`, "/exhbts/:id/edit"],
      [`/job-links/${ID}/preview`, "/job-links/:id/preview"],
      ["/exhbts/amara-okafor", "/exhbts/:id"],
      ["/amara-okafor", NO_SUCH_PAGE],
      ["/amara@example.com", NO_SUCH_PAGE],
      ["/amara%40example.com", NO_SUCH_PAGE],
      ["/pricing/amara", NO_SUCH_PAGE],
      ["/demo/amara", NO_SUCH_PAGE],
      ["/r/AB12CD34", NO_SUCH_PAGE],
      ["/exhbts/*", "/exhbts/:id"],
      [`/${"a".repeat(5_000)}`, NO_SUCH_PAGE],
    ] as const) expect(path(sent), sent.slice(0, 60)).toBe(kept);
    for (const no of ["/admin", "/admin/accounts", "/api/health", "/dev/events", "/auth/confirm", "//evil.com", "https://evil.com/", "pricing", "", null, 7, {}, ["/pricing"]]) expect(path(no), String(no)).toBeNull();
  });

  test("a step of the start is one of its own, and anything else there is the start", () => {
    for (const step of STEPS) expect(path(`/build/${step}`)).toBe(`/build/${step}`);
    for (const p of ["/build", "/build/", "/build/make", "/build/amara-okafor", "/build/pause", "/build/*"]) expect(path(p), p).toBe("/build");
    expect(path("/build/work/amara")).toBe(NO_SUCH_PAGE);
  });

  test("a person's page is never under their name, on their own host or ours", () => {
    expect(cleanPath("/", true)).toEqual({ path: "/", isPortfolio: true });
    expect(cleanPath("/my-dissertation", true)).toEqual({ path: "/:page", isPortfolio: true });
    expect(cleanPath("/p/amara", false)).toEqual({ path: "/", isPortfolio: true });
    expect(cleanPath("/p/amara/acme-analyst", false)).toEqual({ path: "/:page", isPortfolio: true });
  });

  test("the page before: cleaned as the page is, a person's page as one word, and '?' for one of ours we can't name", () => {
    const from = (f: unknown, r?: unknown, host = WWW, portfolio = false) => cleanFrom(f, r, portfolio, host);
    expect(from("/pricing?x=1")).toBe("/pricing");
    expect(from(`/roadmap/${ID}`)).toBe("/roadmap/:id");
    expect(from("/build/work")).toBe("/build/work");
    expect(from("/p/amara/cv")).toBe("portfolio");
    expect(from("/my-dissertation", undefined, "amara.exhbt.co.uk", true)).toBe("portfolio");
    // A page we don't count, the browser's Back, and rubbish: ours, but nothing says which.
    for (const f of ["/admin", "/auth/confirm", "?", "amara", "https://evil.com/amara"]) expect(from(f), f).toBe("?");
    // A full load from another of our hosts: only the front of its address came.
    for (const r of [APP, WWW, "exhbt.co.uk", "APP.exhbt.co.uk"]) expect(from("", r), r).toBe("?");
    expect(from("", "amara.exhbt.co.uk")).toBe("portfolio");
    // Back from logging in or from paying: they were with us just before.
    for (const r of ["accounts.google.com", "abcdefgh.supabase.co", "checkout.stripe.com", "billing.stripe.com"]) expect(from("", r), r).toBe("?");
    // From outside, or typed.
    for (const r of ["", undefined, "www.google.com", "exhbt.co.uk.evil.com", "notexhbt.co.uk", "supabase.co", 7, {}]) expect(from("", r), String(r)).toBe("");
    for (const f of [undefined, null, 7, {}, ["/pricing"]]) expect(from(f)).toBe("");
  });

  test("a link's name is one we have given, or nothing", () => {
    expect(LINK_NAMES.length).toBeGreaterThan(0);
    for (const ours of LINK_NAMES) {
      expect(ours).toMatch(/^[a-z0-9-]{1,24}$/);
      expect(cleanVia(ours)).toBe(ours);
    }
    for (const no of ["", "zebedee-quillfeather", "07700900123", "u-8f3ab2c1", "Poster-leeds", "poster leeds", "a@b.c", "a".repeat(25), "<b>", 7, null, undefined, ["poster-leeds"]]) expect(cleanVia(no), String(no)).toBe("");
  });

  test("a view and a press are kept by the hour, and nothing an account does is", () => {
    for (const name of ["page_view", "page_next", "landing_signup"]) expect(keptAt(name), name).toMatch(/^\d{4}-\d\d-\d\dT\d\d:00:00\.000Z$/);
    expect([keptAt("signup_completed"), keptAt("job_link_opened")]).toEqual([null, null]);
    expect(hourOf("2027-06-09T23:59:59.999Z")).toBe("2027-06-09T23:00:00.000Z");
  });

  test("a row holds its page, the one before, the site and the link's name, and nothing else that was sent", () => {
    expect(viewFrom({ p: "/", r: "www.google.com", v: "poster-leeds", name: "Amara", ip: "1.2.3.4" } as never, WWW)).toEqual({ path: "/", is_portfolio: false, from: "", referrer: "google.com", via: "poster-leeds" });
    expect(viewFrom({ p: "/pricing", f: "/" }, WWW)).toEqual({ path: "/pricing", is_portfolio: false, from: "/", referrer: "" });
    // The link's name belongs to a visit's first page.
    expect(viewFrom({ p: "/pricing", f: "/", v: "poster-leeds" }, WWW)).not.toHaveProperty("via");
    expect(viewFrom({ p: "/build", r: WWW, v: "poster-leeds" }, APP)).toEqual({ path: "/build", is_portfolio: false, from: "?", referrer: "" });
    expect(viewFrom({ p: "/amara", m: 1 }, WWW)).toEqual({ path: NO_SUCH_PAGE, is_portfolio: false, from: "", referrer: "", missing: true });
    for (const m of [true, "1", 2, "Amara", undefined]) expect(viewFrom({ p: "/", m }, WWW), String(m)).not.toHaveProperty("missing");
    expect(viewFrom({ p: "/my-work" }, "amara.exhbt.co.uk")).toEqual({ path: "/:page", is_portfolio: true, from: "", referrer: "" });
    expect(viewFrom({}, WWW)).toBeNull();
  });

  test("a press to our other host keeps its two pages, or isn't kept", () => {
    expect(pressFrom({ f: "/pricing", t: "/build" }, WWW)).toEqual({ from: "/pricing", to: "/build" });
    expect(pressFrom({ f: `/exhbts/${ID}/edit`, t: "/#top" }, APP)).toEqual({ from: "/exhbts/:id/edit", to: "/" });
    expect(pressFrom({ f: "/pricing", t: "/amara?name=Amara" }, WWW)).toEqual({ from: "/pricing", to: NO_SUCH_PAGE });
    for (const no of [{ t: "/build" }, { f: "", t: "/build" }, { f: "/admin", t: "/" }, { f: "/pricing", t: "/api/health" }, { f: "/pricing", t: 7 }]) expect(pressFrom(no, WWW), JSON.stringify(no)).toBeNull();
  });

  test("neither row is a sign of what an account did", () => {
    expect(VISITORS_EVENTS).toEqual(["page_view", "page_next", "job_link_opened", "affiliate_opened", "affiliate_started", "landing_signup"]);
  });
});

test.describe("what the rows add up to", () => {
  let clock = 0;
  const at = () => new Date(Date.UTC(2026, 11, 26) + ++clock * 1_000).toISOString();
  const view = (p: string, from: string | null = "", more: Partial<View> = {}): View => ({ at: at(), path: p, from, referrer: "", isPortfolio: false, via: "", missing: false, ...more });
  const press = (from: string, to: string) => ({ at: at(), from, to });
  const flow = (views: View[], presses: Flow["presses"] = []): Flow => ({ views, presses });
  const sum = (f: Flow, page: string) => pagesOf(f).find((p) => p.page === page);
  const NONE = flow([]);

  test("nothing yet is nothing, and never a sum gone wrong", () => {
    expect(pagesOf(NONE)).toEqual([]);
    expect(countingBegan([])).toBeNull();
    expect(cameBefore(NONE, "/")).toEqual({ before: [], outside: 0, unknown: 0, again: 0 });
    expect(ledTo(NONE, "/")).toEqual({ next: [], again: 0 });
    expect(missingPages([])).toEqual([]);
    expect(startSteps(NONE)).toEqual(STEPS.map((step) => ({ step, views: 0, left: 0 })));
    expect(whereMostStop(NONE)).toBeNull();
  });

  test("one visit through four pages leaves from the last", () => {
    const f = flow([view("/"), view("/pricing", "/"), view("/demo", "/pricing"), view("/build", "/demo")]);
    expect(pagesOf(f)).toEqual([{ page: "/", views: 1, left: 0 }, { page: "/build", views: 1, left: 1 }, { page: "/demo", views: 1, left: 0 }, { page: "/pricing", views: 1, left: 0 }]);
    expect(cameBefore(f, "/pricing")).toEqual({ before: [{ page: "/", n: 1 }], outside: 0, unknown: 0, again: 0 });
    expect(ledTo(f, "/pricing")).toEqual({ next: [{ page: "/demo", n: 1 }], again: 0 });
  });

  test("a press to our other host is where a page led, and what came before the page it opened", () => {
    // Three pressed from Pricing and one from Home. One more came by a link we know nothing of, one from outside.
    const f = flow([...[1, 2, 3, 4].map(() => view("/pricing", "/")), ...[1, 2, 3, 4, 5].map(() => view("/build", "?")), view("/build")], [press("/pricing", "/build"), press("/pricing", "/build"), press("/pricing", "/build"), press("/", "/build")]);
    expect(sum(f, "/pricing")).toEqual({ page: "/pricing", views: 4, left: 1 });
    expect(ledTo(f, "/pricing").next).toEqual([{ page: "/build", n: 3 }]);
    expect(cameBefore(f, "/build")).toEqual({ before: [{ page: "/pricing", n: 3 }, { page: "/", n: 1 }], outside: 1, unknown: 1, again: 0 });
    // A press whose page never opened, or opened as another one (a log-in that wasn't needed): never less than none.
    expect(cameBefore(flow([view("/portfolio", "?")], [press("/", "/login")]), "/login").unknown).toBe(0);
    expect(cameBefore(flow([view("/portfolio", "?")], [press("/", "/login")]), "/portfolio").unknown).toBe(1);
  });

  test("a page with more going on from it than views of it leaves nobody, not fewer", () => {
    // Two tabs opened from one page, and the browser's Back to a page it had kept.
    const f = flow([view("/"), view("/pricing", "/"), view("/demo", "/"), view("/universities", "/")], [press("/", "/login")]);
    expect(sum(f, "/")).toEqual({ page: "/", views: 1, left: 0 });
  });

  test("a page loaded again is two views and one leaving", () => {
    const f = flow([view("/pricing", "/"), view("/pricing", "/pricing")]);
    expect(sum(f, "/pricing")).toEqual({ page: "/pricing", views: 2, left: 1 });
    expect(ledTo(f, "/pricing")).toEqual({ next: [], again: 1 });
    expect(cameBefore(f, "/pricing")).toEqual({ before: [{ page: "/", n: 1 }], outside: 0, unknown: 0, again: 1 });
  });

  test("every person's page is one page", () => {
    const f = flow([view("/", "?", { isPortfolio: true }), view("/:page", "portfolio", { isPortfolio: true }), view("/start", "portfolio")]);
    expect(sum(f, "portfolio")).toEqual({ page: "portfolio", views: 2, left: 0 });
    expect(sum(f, "/")).toBeUndefined();
    expect(cameBefore(f, "/start").before).toEqual([{ page: "portfolio", n: 1 }]);
  });

  test("views from before the counting began are left out of who left, and the day it began is the first row that knows", () => {
    const old = [view("/", null), view("/", null), view("/pricing", null)];
    const f = flow([...old, view("/"), view("/pricing", "/")]);
    expect(countingBegan(f.views)).toBe(f.views[3]!.at);
    // Newest first, as the store hands them over.
    expect(countingBegan([...f.views].reverse())).toBe(f.views[3]!.at);
    expect(countingBegan(old)).toBeNull();
    expect(sinceItBegan(f).views).toHaveLength(2);
    expect(sum(f, "/")).toEqual({ page: "/", views: 1, left: 0 });
  });

  test("sites and our links' names are a visit's first pages only, and '' is somebody we know nothing of", () => {
    const views = [view("/", "", { referrer: "google.com" }), view("/", "", { referrer: "google.com" }), view("/", "", { via: "poster-leeds" }), view("/", "", { via: "poster-leeds", referrer: "instagram.com" }), view("/"), view("/build", "?", { referrer: "accounts.google.com" }), view("/pricing", "/")];
    expect(sitesThatSent(views)).toEqual([{ site: "google.com", n: 2 }, { site: "", n: 1 }]);
    expect(linksPressed(views)).toEqual([{ via: "poster-leeds", n: 2 }]);
  });

  test("pages that weren't there, with what led to them", () => {
    const gone = { missing: true };
    expect(missingPages([view("/:other", "/pricing", gone), view("/:other", "/pricing", gone), view("/:other", "", gone), view("/legal/terms", "", gone), view("/")])).toEqual([
      { page: "/:other", n: 3, from: [{ page: "/pricing", n: 2 }, { page: "", n: 1 }] },
      { page: "/legal/terms", n: 1, from: [{ page: "", n: 1 }] },
    ]);
  });

  test("the start: each step, how many stopped there, and the one where the largest share did", () => {
    const some = (n: number, make: () => View) => Array.from({ length: n }, make);
    const f = flow([
      ...some(100, () => view("/build", "/pricing")), ...some(98, () => view("/build/name", "/build")), ...some(90, () => view("/build/heading", "/build/name")), ...some(85, () => view("/build/studying", "/build/heading")),
      ...some(80, () => view("/build/work", "/build/studying")), ...some(50, () => view("/build/link", "/build/work")), ...some(48, () => view("/build/account", "/build/link")),
    ]);
    expect(startSteps(f).slice(0, 6)).toEqual([
      { step: "name", views: 98, left: 8 }, { step: "heading", views: 90, left: 5 }, { step: "studying", views: 85, left: 5 },
      { step: "work", views: 80, left: 30 }, { step: "link", views: 50, left: 2 }, { step: "account", views: 48, left: 48 },
    ]);
    // Everybody leaves the page at "account": they go to their email. So it never wins.
    expect(whereMostStop(f)).toEqual({ step: "work", views: 80, left: 30 });
    expect(whereMostStop(f, 81)?.step).toBe("name");
    expect(whereMostStop(f, 101)).toBeNull();
    // A tie goes to the earlier question.
    expect(whereMostStop(flow([...some(20, () => view("/build/work", "/build/studying")), ...some(20, () => view("/build/name", "/build"))]))?.step).toBe("name");
  });

  test("a hundred thousand rows add up in well under a second", () => {
    const pages = ["/", "/pricing", "/demo", "/build", "/build/name", "/build/work"];
    const f = flow(Array.from({ length: 100_000 }, (_, i) => view(pages[i % 6]!, pages[(i * 7 + 1) % 6]!)));
    const began = performance.now();
    expect(pagesOf(f).reduce((n, p) => n + p.views, 0)).toBe(100_000);
    startSteps(f);
    expect(performance.now() - began).toBeLessThan(1_000);
  });
});
