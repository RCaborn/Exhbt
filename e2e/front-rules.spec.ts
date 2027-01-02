import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { checked } from "../components/graphs/drawn";
import { demoExhbts } from "../lib/exhbt";
import { barsOf, EXAMPLES, foundTitle, graphOf, type GraphKey } from "../lib/front/example-graphs";
import { foundersPreview, frontGraphs, frontStory, frontTells } from "../lib/front/preview";
import { adsPageAt, homeSwitchFor, isHomeSwitch, isNewPath, newPageAt, NEW_PAGES } from "../lib/home-switch";
import { GO_PAGES } from "../lib/landings";
import { isPersonsPage } from "../lib/hosts";
import { sign } from "../lib/signed";
import { isPassPart, PASS_SECONDS, passCookie, passFor, passGood, startPass, startPassGood, TRY_HOME_COOKIE, TRY_START_COOKIE } from "../lib/try-first";
import { reached, ROOT, wayTo } from "./imports";

/* The new Home and public pages (decision 0051): the switch, the addresses, the pass and the example's graphs, run as they ship. It opens no page. */

test.describe("The switch", () => {
  const live = { production: true, phase2: true };
  test("it is off until the variable says on, letter for letter", () => {
    for (const variable of [undefined, "", "off", "On", "ON", " on", "on ", "true", "1", "quiet"]) expect(homeSwitchFor({ ...live, variable }), String(variable)).toBe("off");
    expect(homeSwitchFor({ ...live, variable: "on" })).toBe("on");
  });
  test("a pass opens it for one browser, and nothing opens it without Phase 2", () => {
    expect(homeSwitchFor({ ...live, variable: undefined, pass: true })).toBe("on");
    expect(homeSwitchFor({ ...live, variable: "off", pass: true })).toBe("on");
    expect(homeSwitchFor({ ...live, variable: "off", pass: false })).toBe("off");
    for (const variable of ["on", undefined]) expect(homeSwitchFor({ production: true, phase2: false, variable, pass: true })).toBe("off");
  });
  test("the development cookie counts in development alone", () => {
    expect(homeSwitchFor({ ...live, variable: undefined, devCookie: "on" })).toBe("off");
    expect(homeSwitchFor({ ...live, variable: "on", devCookie: "off" })).toBe("on");
    const dev = { production: false, phase2: true };
    expect(homeSwitchFor({ ...dev, variable: undefined, devCookie: "on" })).toBe("on");
    expect(homeSwitchFor({ ...dev, variable: "on", devCookie: "off" })).toBe("off");
    expect(homeSwitchFor({ ...dev, variable: "on", devCookie: "rubbish" })).toBe("on");
    for (const v of ["On", "", undefined, null, 1, "quiet"]) expect(isHomeSwitch(v)).toBe(false);
  });
});

test.describe("The founders' preview", () => {
  test("it is the live site until the new pages are on for everyone, and never a test server", () => {
    for (const home of ["", "off", "On", "true"]) {
      expect(foundersPreview({ production: true, home }), home).toBe(true);
      expect(foundersPreview({ production: false, home }), home).toBe(false);
    }
    expect(foundersPreview({ production: true, home: "on" })).toBe(false);
  });
  test("a story there waits for the graphs too, because its line runs into one", () => {
    const was = [process.env.EXHBT_STORY, process.env.EXHBT_GRAPHS];
    const put = (name: string, value?: string) => (value === undefined ? delete process.env[name] : (process.env[name] = value));
    try {
      for (const [story, graphs, told] of [[undefined, undefined, false], ["on", undefined, false], [undefined, "on", false], ["On", "on", false], ["on", "off", false], ["on", "on", true]] as const) {
        put("EXHBT_STORY", story);
        put("EXHBT_GRAPHS", graphs);
        expect([frontStory(), frontGraphs()], `${story} ${graphs}`).toEqual([told, graphs === "on"]);
        // The example's own project pages are told once stories are on, over today's bars or the engine's graph.
        expect(frontTells(), `${story} ${graphs}`).toBe(story === "on");
      }
    } finally {
      put("EXHBT_STORY", was[0]);
      put("EXHBT_GRAPHS", was[1]);
    }
  });
  test("every part of the new pages asks it, so none is drawn half finished", () => {
    const files = ["app/(front)", "components/front"].flatMap((d) => readdirSync(path.join(ROOT, d), { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join(d, f)));
    expect(files.length).toBeGreaterThan(30);
    const asks = (word: RegExp) => files.filter((f) => word.test(readFileSync(path.join(ROOT, f), "utf8")));
    expect(asks(/(graphs|story)-switch"/)).toEqual([]);
    expect(asks(/themes-switch-server"/)).toEqual(["components/front/looks.ts"]);
  });
});

test.describe("The addresses", () => {
  test("seven public addresses have a new page and so have the example's projects and the landing pages, and nothing else under or beside them does", () => {
    expect(Object.keys(NEW_PAGES)).toHaveLength(7);
    for (const [at, page] of Object.entries(NEW_PAGES)) {
      expect(newPageAt(at)).toBe(page);
      expect(isNewPath(page), page).toBe(true);
      expect(isNewPath(at), at).toBe(false);
      const file = `app/(front)${page}/page.tsx`;
      expect(existsSync(path.join(ROOT, file)), file).toBe(true);
      // The page tells the header which one it is. The example's page and its projects do in the frame they share.
      const src = readFileSync(path.join(ROOT, file), "utf8");
      if (at === "/demo") expect(src).toContain("<ExampleFrame");
      expect(at === "/demo" ? readFileSync(path.join(ROOT, "components/front/ExampleFrame.tsx"), "utf8") : src, file).toContain(`<Frame at="${at}"`);
    }
    for (const { slug } of demoExhbts) {
      expect(newPageAt(`/demo/${slug}`, false)).toBe(`/new/demo/${slug}`);
      expect(newPageAt(`/demo/${slug}`, true)).toBe(`/new/demo/${slug}/graph`);
    }
    for (const { path: at } of GO_PAGES) {
      const src = readFileSync(path.join(ROOT, `app/(front)${newPageAt(at)}/page.tsx`), "utf8");
      expect(src, at).toContain(`<Frame at="${at}" ads`);
      expect(src, at).toContain(`export const dynamic = "force-dynamic"`);
    }
    for (const page of ["", "graph/"]) expect(existsSync(path.join(ROOT, `app/(front)/new/demo/[slug]/${page}page.tsx`))).toBe(true);
    for (const own of ["/new/demo/small-planets", "/new/demo/small-planets/graph"]) expect(isNewPath(own)).toBe(true);
    for (const no of ["", "/demo/", "/demo/small-planets/", "/demo/small-planets/more", "/go", "/go/", "/go/start", "/go/nothing", "/go/cv/", "/demo/small-planets/graph", "/demo/Small-Planets", "/demo/%2e%2e", "/demo/..", "/pricing/more", "/pricing/", "/Pricing", "/login", "/legal/privacy", "/new", "/new/pricing", "__proto__", "constructor", "toString"]) expect(newPageAt(no), no).toBeUndefined();
  });
  test("the ads page has a second page for when the start is open, drawn for each request, and no other address does", () => {
    const own = adsPageAt(NEW_PAGES["/start"], true);
    const file = `app/(front)${own}/page.tsx`;
    const src = readFileSync(path.join(ROOT, file), "utf8");
    expect(isNewPath(own)).toBe(true);
    expect(src).toContain(`<Frame at="/start"`);
    // Without this the build would draw it once, with the switches as they stood that day.
    expect(src).toContain(`export const dynamic = "force-dynamic"`);
    for (const page of Object.values(NEW_PAGES)) {
      expect(adsPageAt(page, false)).toBe(page);
      if (page !== NEW_PAGES["/start"]) expect(adsPageAt(page, true)).toBe(page);
      // Somebody who pressed "Build your own roadmap" is asked for the job, open or not.
      expect(adsPageAt(page, true, true)).toBe(page);
    }
  });
  test("a person's page is known by its address, whole or only the front of it", () => {
    for (const yes of ["https://alex.exhbt.co.uk/", "https://alex.exhbt.co.uk/small-planets", "http://localhost:3200/p/alex", "http://localhost:3200/p/alex/acme"]) expect(isPersonsPage(yes), yes).toBe(true);
    for (const no of [undefined, null, "", "nonsense", "https://www.exhbt.co.uk/", "https://exhbt.co.uk/pricing", "https://app.exhbt.co.uk/portfolio", "https://www.google.com/", "http://localhost:3200/pricing", "https://support.exhbt.co.uk/"]) expect(isPersonsPage(no), String(no)).toBe(false);
  });
  test("an address under /new is one however it is spelt, and no other is", () => {
    for (const yes of ["/new", "/new/", "/new/pricing", "/new/nothing", "/%6eew", "/n%65w/pricing", "/new%2Fpricing", "//new", "/%2Fnew"]) expect(isNewPath(yes), yes).toBe(true);
    for (const no of ["/", "/news", "/newer/pricing", "/login/new", "/roadmap/new", "/exhbts/new", "/%", "/New"]) expect(isNewPath(no), no).toBe(false);
  });
  test("nothing on a new page asks the browser which page it is on", () => {
    const pages = (readdirSync(path.join(ROOT, "app/(front)"), { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx")).map((f) => path.join("app/(front)", f));
    expect(pages.length).toBe(18);
    const asks = pages.flatMap((p) => [...reached(p, "server").keys()].filter((f) => /\busePathname\b/.test(readFileSync(path.join(ROOT, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""))).map((f) => wayTo(reached(p, "server"), f)));
    expect(asks).toEqual([]);
  });
});

test.describe("The pass", () => {
  test("each part's pass is good for a day, for that part alone", async () => {
    const now = Date.UTC(2026, 11, 23, 14, 30);
    const [start, home] = [await passFor("start", now), await passFor("home", now)];
    expect(await startPass(now)).toBe(start);
    for (const at of [now, now + (PASS_SECONDS - 1) * 1000]) {
      expect(await passGood("home", home, at)).toBe(true);
      expect(await passGood("start", start, at)).toBe(true);
      expect(await passGood("home", start, at)).toBe(false);
      expect(await passGood("start", home, at)).toBe(false);
      expect(await startPassGood(home, at)).toBe(false);
    }
    for (const at of [now + PASS_SECONDS * 1000, now + 400 * PASS_SECONDS * 1000]) expect(await passGood("home", home, at)).toBe(false);
  });
  test("nothing we signed for something else is one", async () => {
    for (const other of ["", "try-home", "try-home.", "try-home.1", "try-home.99999999990", "try-home.9999999999\n", "try-Home.9999999999", "home.9999999999", "try-themes.9999999999", "try-constructor.9999999999", "unsub:try-home.9999999999"])
      expect(await passGood("home", await sign(other)), JSON.stringify(other)).toBe(false);
    for (const none of [undefined, null, "", ".", "try-home.9999999999"]) expect(await passGood("home", none), String(none)).toBe(false);
  });
  test("each has a cookie of its own, and only the start, the new Home and its planets have one", () => {
    expect(passCookie("x").name).toBe(TRY_START_COOKIE);
    expect(passCookie("x", undefined, "home")).toMatchObject({ name: TRY_HOME_COOKIE, httpOnly: true, sameSite: "lax", path: "/", maxAge: PASS_SECONDS });
    expect(TRY_HOME_COOKIE).not.toBe(TRY_START_COOKIE);
    expect([isPassPart("start"), isPassPart("home"), isPassPart("planets"), isPassPart("themes")]).toEqual([true, true, true, false]);
  });
});

test.describe("The example's graphs", () => {
  test("every recipe agrees with its rows, so each can be drawn", () => {
    for (const key of [...EXAMPLES, "essay"] as GraphKey[]) {
      const { recipe, rows } = graphOf(key);
      expect(checked(recipe, rows), key).not.toBeNull();
      for (const c of rows.cols) expect((c.v ?? c.text)?.length, `${key} ${c.name}`).toBe(rows.rows);
    }
  });
  test("the made-up rows give the numbers Alex's words say", () => {
    const { rows } = graphOf("small-planets");
    expect(rows.cols[2]!.v!.filter((v) => v === 1)).toHaveLength(720);
    const days = graphOf("power-demand").rows.cols[1]!.v as number[];
    const average = (l: number[]) => Math.round((l.reduce((a, b) => a + b, 0) / l.length / 10) ) / 10;
    const half = days.length / 2;
    expect([average(days.slice(0, half)), average(days.slice(half))]).toEqual([4.1, 2.6]);
    expect(foundTitle("power-demand")).toContain("4.1% to 2.6%");
    expect(barsOf("volunteer-rota")).toMatchObject({ highlight: 1, rows: [{ label: "Term time", value: 19 }, { label: "School holidays", value: 32 }] });
  });
  test("no page that shows one is sent the graph engine", () => {
    for (const f of ["components/front/ExampleGraph.tsx", "components/front/AuthFront.tsx", "components/front/StoryPlace.tsx", "app/(front)/new/demo/page.tsx", "app/(front)/new/demo/[slug]/page.tsx"]) {
      const from = reached(f, "server");
      const sent = [...from.keys()].filter((q) => q.startsWith("components/graphs/") && /^"use client"/m.test(readFileSync(path.join(ROOT, q), "utf8")));
      expect(sent.map((q) => wayTo(from, q))).toEqual([]);
    }
  });
});
