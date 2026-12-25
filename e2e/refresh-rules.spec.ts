import { expect, test } from "@playwright/test";
import { NextRequest } from "next/server";
import type { PortfolioData } from "../app/(app)/portfolio/load";
import type { BuilderState } from "../app/(app)/portfolio/steps";
import { isKept, KEPT_SECONDS, NAMES_COOKIE, putAwayHere, REFRESH_COOKIE, refreshTold, STRIP_COOKIE, writeRefreshTold } from "../components/portfolio-editor/bar/strip-cookie";
import { R } from "../components/portfolio-editor/refresh/words";
import { wear } from "../components/portfolio-editor/tiles/first";
import { applyUndo, entryFor } from "../components/portfolio-editor/undo";
import { ENTITLEMENTS, type Plan } from "../lib/entitlements";
import { NEW_THEMES, themeFor } from "../lib/every-theme";
import { sampleDocs } from "../lib/exhbt/sample";
import { isLive } from "../lib/live-page";
import { LOOK_NOT_SAVED } from "../lib/plan-rules";
import { CustomiseSchema } from "../lib/portfolio-customise";
import { normaliseLayout, publicLayout, TILE_LIMITS, withHang, type PortfolioLayout } from "../lib/portfolio-layout";
import { ALL_THEMES, LEGACY_IDS } from "../lib/portfolio-themes";
import { nextRefresh, readRefresh, withRefresh, type RefreshNote, type UsedNote } from "../lib/refresh-note";
import { refreshOn } from "../lib/refresh-switch";
import type { NewJobLink } from "../lib/store";
import { THEMES_FROM } from "../lib/themes-switch";
import { afterLater, afterUndo, afterUse, dayBefore, dayInWords, goBack, looksFor, offerNow, reachOf, today, updateFor, UPDATES, type Around, type OfferFacts, type Update } from "../lib/updates";
import { askedBy, calls, STORES, tables } from "./graphs-stores";
import { reached, stylesOf, wayTo } from "./imports";
import { realJsonbSizes } from "./jsonb";
import { answerNext, jar, putNextBack, set, signIn, type Person } from "./signed-in";

/* Loaded here and not imported, because an import would run before graphs-stores.ts has answered for `server-only`. */
/* eslint-disable @typescript-eslint/no-require-imports */
const { loadPortfolio, portfolioLook } = require("../lib/portfolio") as typeof import("../lib/portfolio");
const { loadJobLinkPreview } = require("../lib/job-links") as typeof import("../lib/job-links");
const { hangFirst } = require("../lib/tiles/first-hang") as typeof import("../lib/tiles/first-hang");
const { saveStart } = require("../app/(start)/build/server") as typeof import("../app/(start)/build/server");
const { POST } = require("../app/api/portfolio/put-away/route") as typeof import("../app/api/portfolio/put-away/route");
/* eslint-enable @typescript-eslint/no-require-imports */

/*
 * "Refresh your page" (decision 0055), its rules, with no page open: the note a page keeps, what Use, Undo, "Go back to it"
 * and "Not now" make of a page, who is offered it, and what may be said to whom. Where it matters what is stored, the
 * server's own code reads and saves the page, on both stores (e2e/signed-in.ts).
 */

const ON = { EXHBT_REFRESH: "on", EXHBT_THEMES: "on", EXHBT_TILES: "on" };
test.beforeAll(answerNext);
test.afterAll(putNextBack);
test.beforeEach(() => {
  jar.clear();
  set(ON);
});

const DAY = UPDATES[0].from;
const LATER: RefreshNote = { on: DAY, said: "later" };
const USED: UsedNote = { on: DAY, said: "used", from: "classic", to: "plate" };

/** What pressing Use makes of the page: the look put on as the editor puts any look on, and the way back written with it. */
const use = (s: BuilderState, look: string, data: PortfolioData, on = DAY) => afterUse(s, wear(s, data.builder.newThemes.find((t) => t.id === look)!, data), on);
const type = (s: BuilderState, headline: string): BuilderState => ({ ...s, profile: { ...s.profile, headline } });
const arrange = (s: BuilderState, now: Partial<BuilderState["arrangement"]>): BuilderState => ({ ...s, arrangement: { ...s.arrangement, ...now } });
/** The page as a tab opened before there was a note has it, or one opened with the switch off. */
const old = (s: BuilderState): BuilderState => ({ ...s, arrangement: Object.fromEntries(Object.entries(s.arrangement).filter(([k]) => k !== "refresh")) as BuilderState["arrangement"] });
const without = (row: Record<string, unknown> | null, key: string) => Object.fromEntries(Object.entries(row ?? {}).filter(([k]) => k !== key));
const words = (n: number, word: string) => Array(n).fill(word).join(" ");

/** Every field of the arrangement at its limit, in ordinary letters. */
const FULL_TILES = {
  about: { text: words(TILE_LIMITS.aboutWords, "measured") },
  education: { lines: Array(TILE_LIMITS.lines).fill("a".repeat(TILE_LIMITS.lineChars)), tools: "t".repeat(TILE_LIMITS.toolsChars) },
  experience: { lines: Array(TILE_LIMITS.lines).fill("b".repeat(TILE_LIMITS.lineChars)) },
  quote: { text: words(TILE_LIMITS.quoteWords, "careful"), name: "n".repeat(TILE_LIMITS.nameChars), role: "r".repeat(TILE_LIMITS.roleChars) },
};
const FULL_LAYOUT = { v: 1, slots: ["featured", "work", "about", "experience", "quote", "contact"], tiles: FULL_TILES, header: { skills: false, linkedin: false }, aim: "j".repeat(120) };
const ORDER = [...FULL_LAYOUT.slots];

/* ---------- the switch ---------- */

test("the switch is off unless EXHBT_REFRESH is exactly on, and it is read when it is asked", () => {
  for (const v of ["", "off", "ON", "On", " on", "true", "1", "yes"]) expect(refreshOn(v), JSON.stringify(v)).toBe(false);
  expect(refreshOn("on")).toBe(true);
  set({ EXHBT_REFRESH: undefined });
  expect(refreshOn()).toBe(false);
  set({ EXHBT_REFRESH: "on" });
  expect(refreshOn()).toBe(true);
});

/* ---------- the note ---------- */

const GOOD: [string, unknown][] = [
  ["not now", LATER],
  ["used", USED],
  ["used, from no look chosen", { ...USED, from: "" }],
  ["used, their own tiles there already", { ...USED, hang: { size: { a: 4, b: 1 }, shows: { b: "number" } } }],
  ["used, the tiles hung by it", { ...USED, hung: { a: 4, b: 2, c: 1 } }],
  ["used, tiles hung with no size for any", { ...USED, hung: {} }],
  ["used, with the star it took off", { ...USED, hung: { a: 4, b: 2 }, star: { id: "a", past: [] } }],
  ["used, with the star it took off from a place behind two others", { ...USED, hung: { a: 4, b: 2 }, star: { id: "a", past: ["b", "c"] } }],
  ["used, on a leap day", { ...USED, on: "2028-02-29" }],
];

test("the note is read as it was written, and one read twice is the same", () => {
  for (const [name, note] of GOOD) {
    expect(readRefresh(note), name).toEqual(note);
    expect(readRefresh(readRefresh(note)), name).toEqual(note);
    expect(readRefresh(JSON.parse(JSON.stringify(note))), name).toEqual(note);
  }
});

test("every look there is, and every id one ever had, can be gone back to", () => {
  const ids = [...ALL_THEMES, ...NEW_THEMES].map((t) => t.id).concat(Object.keys(LEGACY_IDS));
  expect(ids.length).toBeGreaterThan(25);
  for (const id of ids) expect(readRefresh({ ...USED, from: id, to: id }), id).toEqual({ ...USED, from: id, to: id });
});

test("anything damaged in it reads as no note, and nothing in it stops a page being read", () => {
  const damaged: [string, unknown][] = [
    ...[null, undefined, "", "later", 7, true, [], [LATER], {}].map((v): [string, unknown] => [JSON.stringify(v) ?? "undefined", v]),
    ...["", "24 December", "2026-12-24T00:00:00Z", "2026-02-30", "2026-13-01", "2027-02-29", " 2026-12-24", 20261224, null].map((on): [string, unknown] => [`on ${JSON.stringify(on)}`, { ...LATER, on }]),
    ...["", "Later", "never", null, 1, ["later"]].map((said): [string, unknown] => [`said ${JSON.stringify(said)}`, { ...LATER, said }]),
    ...[null, undefined, 7, "Plate", "a look", "x".repeat(41), "<b>", ["plate"]].flatMap((v): [string, unknown][] => [[`from ${JSON.stringify(v)}`, { ...USED, from: v }], [`to ${JSON.stringify(v)}`, { ...USED, to: v }]]),
    ["to nothing", { ...USED, to: "" }],
    ...[null, "a", [], 4].map((hang): [string, unknown] => [`hang ${JSON.stringify(hang)}`, { ...USED, hang }]),
    ...[null, 42, "42", [4, 2]].map((hung): [string, unknown] => [`hung ${JSON.stringify(hung)}`, { ...USED, hung }]),
    ...[null, "a", { id: "a" }, { past: ["b"] }, { id: "", past: ["b"] }, { id: "a b", past: ["b"] }, { id: "a", past: 1 }, { id: "a", past: "101" }, { id: "a", past: Array(41).fill("b") }, { id: "a", past: [1] }, { id: "a", past: ["b c"] }, { id: "a", at: 0 }].map((star): [string, unknown] => [`star ${JSON.stringify(star)}`, { ...USED, star }]),
  ];
  for (const [name, raw] of damaged) {
    expect(readRefresh(raw), name).toBeUndefined();
    // The rest of the page is as it is without one.
    expect(normaliseLayout({ ...FULL_LAYOUT, refresh: raw }), name).toEqual(normaliseLayout(FULL_LAYOUT));
  }
});

test("what this code doesn't know is left out of a note and costs nobody the rest of it", () => {
  expect(readRefresh({ ...LATER, graphs: ["a"], from: "classic" })).toEqual(LATER);
  expect(readRefresh({ ...USED, graphs: ["a"], hang: undefined })).toEqual(USED);
  // A size a later release adds is left out as it is everywhere else (readHang), so those tiles are Medium.
  expect(readRefresh({ ...USED, hang: { size: { a: 4, b: 9 }, shows: {} } })).toEqual({ ...USED, hang: { size: { a: 4 }, shows: {} } });
});

test("the layout keeps it whether the switch is on or off, and a visitor's copy never has it", () => {
  for (const EXHBT_REFRESH of ["on", undefined]) {
    set({ EXHBT_REFRESH });
    for (const [name, note] of GOOD) {
      const layout = normaliseLayout({ ...FULL_LAYOUT, refresh: note });
      expect(layout, name).toEqual({ ...normaliseLayout(FULL_LAYOUT), refresh: note });
      expect(normaliseLayout(JSON.parse(JSON.stringify(layout))), name).toEqual(layout);
      expect(publicLayout(layout, ["a", "b"]), name).toEqual(publicLayout(normaliseLayout(FULL_LAYOUT), ["a", "b"]));
    }
  }
});

test("the save takes the note, takes it away, or is told nothing of it, and never refuses a page for it", async () => {
  const { builder } = await (await signIn("memory")).open();
  const sent = (refresh: unknown) => CustomiseSchema.safeParse({ ...builder.initial.arrangement, refresh });
  for (const [name, note] of GOOD) expect(sent(note).data?.refresh, name).toEqual(note);
  expect(sent(null).data?.refresh).toBeNull();
  const none = CustomiseSchema.safeParse(old(builder.initial).arrangement);
  expect(none.data && "refresh" in none.data).toBe(false);
  // Damaged is as good as not sent, so what is stored stays (nextRefresh).
  for (const bad of ["later", 7, [], { on: "soon", said: "later" }, { ...USED, star: "a" }]) {
    expect(sent(bad).success, JSON.stringify(bad)).toBe(true);
    expect(sent(bad).data?.refresh, JSON.stringify(bad)).toBeUndefined();
  }
});

for (const which of STORES) {
  test.describe(`a page in the ${which} store`, () => {
    const page = (p: Person = {}) => signIn(which, p);

    test("with the switch off, the page's data, what is saved and what a visitor gets are as they were", async () => {
      // What each part had before there was a note to keep: these are today's, written out.
      const DATA = ["owner", "loadedAt", "knewOldNames", "builder", "aimKnown", "aimFrom", "ownerOnly", "addRoom", "visitor", "teamRequests", "jobLinks", "jobPages", "admin", "folder"];
      const ARRANGEMENT = ["order", "sections", "hidden", "featured", "themeId", "header", "tiles", "aim", "hang"];
      const p = await page({ look: "classic", star: 1 });
      const on = await p.open();
      set({ EXHBT_REFRESH: undefined });
      const off = await p.open();
      expect(Object.keys(off).sort()).toEqual([...DATA].sort());
      expect(Object.keys(off.builder.initial.arrangement).sort()).toEqual([...ARRANGEMENT].sort());
      // On, there are those two keys more and nothing else is any different.
      expect(on.refresh?.id).toBe(UPDATES[0].id);
      expect(on.builder.initial.arrangement.refresh).toBeNull();
      const same = { ...on, loadedAt: off.loadedAt, builder: { ...on.builder, initial: old(on.builder.initial) } };
      delete same.refresh;
      expect(same).toEqual(off);

      expect(await p.save(type(off.builder.initial, "Off"))).toMatchObject({ ok: true });
      const row = p.stored();
      expect(Object.keys(row.layout!).sort()).toEqual(["header", "slots", "tiles", "v"]);
      set(ON);
      expect(await p.save(type(on.builder.initial, "Off"))).toMatchObject({ ok: true });
      expect(JSON.stringify(p.stored())).toBe(JSON.stringify(row));
    });

    test("nobody but the owner's editor is given the note: no visitor, no job link's page and no other page of theirs", async () => {
      const p = await page({ look: "plate", layout: { ...FULL_LAYOUT, hang: { size: {}, shows: {} } } });
      const link: NewJobLink = { userId: p.userId, company: "Larkhill Energy", roleTitle: "Analyst", slug: `larkhill-${which}`, slugStyle: "clean", intro: "", picks: [{ exhbtId: p.ids[0]!, reason: "" }], matched: [p.ids[0]!], listingText: "", listingUrl: null };
      const key = await p.store.createJobLink(link);
      const seen = async () => JSON.stringify([await loadPortfolio(p.username!), await portfolioLook(p.username!), await loadJobLinkPreview(key, p.userId), await p.store.getPortfolioProfile(p.userId)]);
      const before = await seen();
      expect(before).toContain("Missed appointments");
      const { builder } = await p.open();
      // Every kind of note, with a word in it that is nowhere else.
      for (const note of [LATER, { ...USED, from: "a-look-from-before", hung: {}, hang: { size: { [p.ids[0]!]: 3 }, shows: {} }, star: { id: p.ids[0]!, past: [] } }] as RefreshNote[]) {
        await p.store.savePortfolioLayout(p.userId, { layout: withRefresh(normaliseLayout({ ...FULL_LAYOUT, hang: { size: {}, shows: {} } }), note), featuredExhbtId: null, hiddenIds: [], order: builder.initial.arrangement.order });
        expect(p.stored().layout).toHaveProperty("refresh");
        expect(await seen()).toBe(before);
        // Nor is it in what their other pages read of their own layout, which would carry it on.
        expect((await p.store.getOwnPortfolioProfile(p.userId)).layout).not.toHaveProperty("refresh");
        // Their own copy of everything we hold does have it.
        expect(JSON.stringify(await p.store.exportUserData(p.userId))).toContain(note.said === "used" ? "a-look-from-before" : '"said":"later"');
      }
    });

    test("a page with every field filled carries its note through a load, a save and a load again", async () => {
      const p = await page({ look: "classic", layout: FULL_LAYOUT, projects: Array.from({ length: 10 }, (_, i) => ({ title: `Project ${i}`, doc: sampleDocs[i % sampleDocs.length] })), star: 9 });
      const data = await p.open();
      const used = use(data.builder.initial, "gallery", data);
      const note = used.arrangement.refresh as UsedNote;
      expect(note).toMatchObject({ said: "used", from: "classic", to: "gallery", star: { id: p.ids[9]!, past: p.ids.slice(0, 9) } });
      expect(note.hung).toEqual(used.arrangement.hang!.size);
      expect(Object.keys(note.hung!)).toHaveLength(10);
      expect(await p.save(used)).toMatchObject({ ok: true });
      expect(p.stored().layout!.refresh).toEqual(note);
      const next = (await p.open()).builder.initial;
      expect(next).toEqual(used);
      expect(next.arrangement.tiles).toEqual(FULL_TILES);
      expect(next.arrangement.sections).toEqual(ORDER);
      expect(await p.save(next)).toMatchObject({ ok: true });
      expect((await p.open()).builder.initial).toEqual(used);
    });

    test("a tab from before there was a note, or with the switch off, keeps the stored one when it saves", async () => {
      const p = await page({ look: "classic" });
      const data = await p.open();
      await p.save(use(data.builder.initial, "plate", data));
      const { refresh } = p.stored().layout!;
      expect(refresh).toMatchObject({ said: "used", from: "classic" });
      const tab = old((await p.open()).builder.initial);
      expect(await p.save(type(tab, "Typed in the old tab"))).toMatchObject({ ok: true });
      expect(p.stored()).toMatchObject({ look: "plate", layout: { refresh }, words: { headline: "Typed in the old tab" } });
      // The older step builder knows nothing of it either.
      const steps = await p.open({ steps: true });
      expect("refresh" in steps || "refresh" in steps.builder.initial.arrangement).toBe(false);
      expect(await p.save(type(steps.builder.initial, "Typed in the steps"))).toMatchObject({ ok: true });
      expect(p.stored()).toMatchObject({ look: "plate", layout: { refresh }, words: { headline: "Typed in the steps" } });
      set({ EXHBT_REFRESH: undefined });
      const off = await p.open();
      expect(off.refresh).toBeUndefined();
      expect(await p.save(type(off.builder.initial, "Typed with it off"))).toMatchObject({ ok: true });
      expect(p.stored()).toMatchObject({ look: "plate", layout: { refresh }, words: { headline: "Typed with it off" } });
      // And on again, the way back is still there.
      set(ON);
      expect(dayBefore((await p.open()).builder.initial.arrangement)).toBe(DAY);
    });

    test("a damaged note is no note: the page opens, is offered the update, and its next save tidies it", async () => {
      for (const bad of ["soon", { on: "24 December", said: "used" }, { ...USED, hung: "42" }]) {
        const p = await page({ look: "classic", layout: { ...FULL_LAYOUT, refresh: bad } });
        const data = await p.open();
        expect(data.builder.initial.arrangement.refresh).toBeNull();
        expect(data.refresh?.id).toBe(UPDATES[0].id);
        expect(await p.save(data.builder.initial)).toMatchObject({ ok: true });
        expect(p.stored().layout).not.toHaveProperty("refresh");
      }
    });

    test("the other saves that write the whole layout keep it: a first project hung, and the start's answers", async () => {
      const p = await page({ look: "plate", layout: { v: 1, slots: [], tiles: {}, header: {}, refresh: USED }, projects: [{ title: "The first", draft: true }] });
      await hangFirst(p.userId, p.ids[0]!);
      expect(p.stored().layout).toMatchObject({ hang: { size: { [p.ids[0]!]: 4 } }, refresh: USED });
      set({ EXHBT_START: "on" });
      expect(await saveStart({ aim: "Law", studyLine: "Physics, University of Leeds, 2027" })).toMatchObject({ ok: true, wrote: { aim: true, studies: true } });
      expect(p.stored().layout).toMatchObject({ aim: "Law", hang: { size: { [p.ids[0]!]: 4 } }, refresh: USED });
    });

    /* ---------- Undo ---------- */

    /** Each way a page can stand before a refresh. `drawn` is the look their plan draws, where that isn't what is stored. */
    const BEFORE: [string, Person][] = [
      ["no look ever chosen", {}],
      ["a look they chose", { look: "classic" }],
      ["a colour of a look", { look: "studio-green" }],
      ["an id a look had before", { look: Object.keys(LEGACY_IDS)[0]! }],
      ["a look taken off the list", { look: "no-such-look" }],
      ["a look their plan no longer has", { plan: "free", look: "ledger" }],
      ["a star", { look: "notebook", star: 2 }],
      ["a star and a hidden project", { look: "notebook", star: 2, projects: [{ title: "A" }, { title: "B", hidden: true }, { title: "C" }, { title: "D" }] }],
      ["tiles they had hung already", { look: "mono", layout: { ...FULL_LAYOUT, hang: { size: {}, shows: {} } } }],
      ["every field filled", { look: "bloom-mint", layout: FULL_LAYOUT, star: 1 }],
      ["Not now, said before", { look: "classic", layout: { ...FULL_LAYOUT, refresh: LATER } }],
    ];

    for (const [name, person] of BEFORE) {
      test(`Use, then Undo: ${name}, and what is stored is the same to the byte with a word typed in between`, async () => {
        const p = await page(person);
        const data = await p.open();
        const was = data.builder.initial;
        await p.save(was);
        const before = p.stored();
        const look = looksFor(data.builder.newThemes, data.builder.locks).at(-1)!.id;

        const used = use(was, look, data);
        expect(await p.save(used)).toMatchObject({ ok: true });
        const stored = p.stored();
        expect(stored.look).toBe(look);
        expect(stored.layout!.refresh).toMatchObject({ on: DAY, said: "used", from: person.look ?? "", to: look });
        const typed = type(used, "Typed in between");
        expect(await p.save(typed)).toMatchObject({ ok: true });
        // Undo on the message, and the bar's own Undo, are one and the same.
        const undone = afterUndo(typed, was);
        expect(JSON.stringify(undone)).toBe(JSON.stringify(applyUndo(typed, entryFor("used Plate", was, used)!)));
        expect(JSON.stringify(undone)).toBe(JSON.stringify(type(was, "Typed in between")));
        expect(await p.save(undone)).toMatchObject({ ok: true });
        expect(JSON.stringify(p.stored())).toBe(JSON.stringify({ ...before, words: { ...before.words, headline: "Typed in between" } }));
      });

      test(`"Go back to it", another day: ${name}, and the page is as it was`, async () => {
        const p = await page(person);
        const data = await p.open();
        await p.save(data.builder.initial);
        const before = p.stored();
        await p.save(use(data.builder.initial, looksFor(data.builder.newThemes, data.builder.locks).at(-1)!.id, data));
        // Another visit: all the page has to go by is what was stored.
        const later = (await p.open()).builder.initial;
        expect(dayBefore(later.arrangement)).toBe(DAY);
        // A save that changes nothing leaves the way back as it is.
        await p.save(type(later, "Typed another day"));
        const back = goBack((await p.open()).builder.initial);
        expect(dayBefore(back.arrangement)).toBeNull();
        expect(await p.save(back)).toMatchObject({ ok: true });
        const now = p.stored();
        expect(now.layout!.refresh).toEqual(LATER);
        expect({ ...now, layout: without(now.layout, "refresh") }).toEqual({ ...before, layout: without(before.layout, "refresh"), words: { ...before.words, headline: "Typed another day" } });
        // It counts as an answer, so it isn't offered again.
        const next = await p.open();
        expect(next.refresh).toBeNull();
        expect(next.builder.initial.arrangement.themeId).toBe(data.builder.initial.arrangement.themeId);
      });
    }

    test("a look that is refused refreshes nothing: the note isn't written, and no word of theirs is lost", async () => {
      const p = await page({ look: "classic" });
      const data = await p.open();
      const used = type(use(data.builder.initial, "plate", data), "Typed since");
      // The new looks are switched off under an open page.
      set({ EXHBT_THEMES: undefined });
      expect(await p.save(used)).toEqual({ ok: true, savedAt: expect.any(String), note: LOOK_NOT_SAVED });
      expect(p.stored()).toMatchObject({ look: "classic", words: { headline: "Typed since" } });
      expect(p.stored().layout).not.toHaveProperty("refresh");
      // With them off there is nothing to offer, and nothing of a refresh in the page's data.
      const off = await p.open();
      expect(off.refresh).toBeUndefined();
      expect("refresh" in off.builder.initial.arrangement).toBe(false);
    });

    test("a look their plan hasn't got can't be used, whatever the browser sends", async () => {
      const p = await page({ plan: "free", look: "classic" });
      const data = await p.open();
      await p.save(data.builder.initial);
      const before = p.stored();
      expect(looksFor(data.builder.newThemes, data.builder.locks).map((t) => t.id)).toEqual(["exhbt2"]);
      expect(await p.save(use(data.builder.initial, "gallery", data))).toMatchObject({ ok: false, upgradeTo: "max" });
      expect(p.stored()).toEqual(before);
    });

    test("a refresh whose look isn't taken leaves nothing else of itself on the page: not the star, the sizes, the order or the note", async () => {
      const p = await page({ look: "classic", star: 2, projects: [{ title: "A" }, { title: "B", hidden: true }, { title: "C" }] });
      const data = await p.open();
      await p.save(data.builder.initial);
      const before = p.stored();
      const used = use(data.builder.initial, "plate", data);
      expect(used.arrangement.order).not.toEqual(before.order);
      set({ EXHBT_THEMES: undefined });
      // Sent once, and again with a word typed since.
      for (const headline of ["", "Typed since"]) {
        expect(await p.save(type(used, headline))).toMatchObject({ ok: true, note: LOOK_NOT_SAVED });
        expect(p.stored()).toEqual({ ...before, words: { ...before.words, headline: headline || null } });
      }
      // Tiles they had hung before it are theirs, and so is a size pulled since.
      set(ON);
      const hung = await page({ look: "classic", layout: { ...FULL_LAYOUT, hang: { size: {}, shows: {} } } });
      const theirs = await hung.open();
      set({ EXHBT_THEMES: undefined });
      const hang = { size: { [hung.ids[1]!]: 3 as const }, shows: {} };
      expect(await hung.save(arrange(use(theirs.builder.initial, "plate", theirs), { hang }))).toMatchObject({ ok: true, note: LOOK_NOT_SAVED });
      expect(hung.stored()).toMatchObject({ look: "classic", layout: { hang } });
      expect(hung.stored().layout).not.toHaveProperty("refresh");
    });

    test("a look held for a plan they are back on is the one that comes back, though the window never drew it", async () => {
      const p = await page({ look: "ledger", star: 1 });
      p.onPlan("free");
      const data = await p.open();
      const was = data.builder.initial;
      expect(was.arrangement.themeId).toBe("exhbt");
      await p.save(was);
      const before = p.stored();
      expect(before.look).toBe("ledger");
      p.onPlan("max");
      for (const back of [(now: BuilderState) => afterUndo(now, was), goBack]) {
        const used = use(was, "exhbt2", data);
        expect(await p.save(used)).toMatchObject({ ok: true });
        expect(p.stored()).toMatchObject({ look: "exhbt2", layout: { refresh: { from: "ledger" } } });
        const typed = type(used, "Typed in between");
        expect(await p.save(typed)).toMatchObject({ ok: true });
        expect(await p.save(back(typed))).toMatchObject({ ok: true });
        const now = p.stored();
        expect({ ...now, layout: without(now.layout, "refresh") }).toEqual({ ...before, words: { ...before.words, headline: "Typed in between" } });
        expect((await p.open()).builder.initial.arrangement.themeId).toBe("ledger");
        await p.save(arrange(was, { themeId: "ledger", refresh: null }));
      }
    });

    test("going back is always taken, and so is what is typed after it, though the plan has ended since", async () => {
      for (const [look, to] of [["notebook", "plate"], ["studio-green", "gallery"], ["notebook", "exhbt2"]] as const) {
        const p = await page({ look, star: 2 });
        const data = await p.open();
        const was = data.builder.initial;
        await p.save(was);
        const before = p.stored();
        const used = use(was, to, data);
        for (const back of [(now: BuilderState) => afterUndo(now, was), goBack]) {
          p.onPlan("max");
          await p.save(used);
          p.onPlan("free");
          const home = back(used);
          expect(await p.save(home), `${look}, ${to}`).toMatchObject({ ok: true });
          const now = p.stored();
          expect({ ...now, layout: without(now.layout, "refresh") }).toEqual(before);
          expect(await p.save(type(home, "Typed after it"))).toMatchObject({ ok: true });
          expect(p.stored()).toMatchObject({ look, words: { headline: "Typed after it" } });
          await p.save(was);
        }
      }
    });

    test("a way back is only ever to the look that was there: a note written by hand brings no other in", async () => {
      for (const [person, from] of [
        [{ look: "exhbt2", made: "2027-01-05T09:00:00.000Z" }, "mono"],
        [{ look: "plate" }, "anything-at-all"],
        [{ look: "exhbt2", plan: "free" }, "gallery"],
        [{ look: "exhbt2", plan: "free" }, "notebook"],
      ] as [Person, string][]) {
        const p = await page(person);
        const was = (await p.open()).builder.initial;
        await p.save(was);
        const before = p.stored();
        // The note by itself.
        const by = { on: DAY, said: "used", from, to: was.arrangement.themeId } as const;
        expect(await p.save(arrange(was, { refresh: by }))).toMatchObject({ ok: true });
        expect(p.stored(), from).toEqual(before);
        // With another look put on by the same save.
        const other = person.plan === "free" ? "exhbt" : "field";
        await p.save(arrange(was, { themeId: other, refresh: { ...by, to: other } }));
        for (const refresh of [null, LATER]) await p.save(arrange(was, { themeId: from, refresh }));
        expect(p.stored().look, from).not.toBe(from);
      }
    });

    /* ---------- Not now ---------- */

    const POST_LATER = { name: REFRESH_COOKIE, update: "looks", later: "2026-12-26" };
    const send = (said: Record<string, string>) => POST(new NextRequest("http://localhost:3000/api/portfolio/put-away", { method: "POST", body: new URLSearchParams(said) }));
    const SAID: RefreshNote = { on: "2026-12-26", said: "later" };

    test("Not now stores the answer and nothing else, in one write, whatever the window it was pressed in has on it", async () => {
      const p = await page({ look: "classic", star: 1, layout: { ...FULL_LAYOUT, later_on: { kept: true } } });
      const old = (await p.open()).builder.initial;
      // Another window has moved on since: its words, order, look and what is hidden.
      const [a, b, c] = p.ids as [string, string, string];
      await p.save(arrange(type(old, "Written in the other window"), { themeId: "mono", order: [c, a, b], featured: c, hidden: [b], tiles: { about: { text: "New words" } } }));
      const before = p.stored();
      calls.length = 0;
      const res = await send(POST_LATER);
      expect([res.status, await res.json()]).toEqual([200, { refresh: SAID }]);
      expect(res.cookies.get(REFRESH_COOKIE)?.value).toBe(refreshTold("looks", p.userId));
      expect(p.stored()).toEqual({ ...before, layout: { ...before.layout, refresh: SAID } });
      if (which === "supabase") expect(calls.filter((call) => !call.endsWith("select"))).toEqual(["profiles update"]);
      expect((await p.open()).refresh).toBeNull();
      // Said twice, it is the newer day that is kept.
      expect(await (await send({ ...POST_LATER, later: "2026-12-27" })).json()).toEqual({ refresh: { ...SAID, on: "2026-12-27" } });
    });

    test("Not now, from a window that hasn't seen a refresh, leaves the way back where it is", async () => {
      const p = await page({ look: "notebook", star: 2 });
      const data = await p.open();
      await p.save(use(data.builder.initial, "plate", data));
      const before = p.stored();
      expect(await (await send(POST_LATER)).json()).toEqual({ refresh: before.layout!.refresh });
      expect(p.stored()).toEqual(before);
      // Back in an earlier look by hand, the next answer is the one that counts. So it is on a look taken off the list, which is drawn as one.
      await p.save(arrange((await p.open()).builder.initial, { themeId: "mono" }));
      expect(await (await send(POST_LATER)).json()).toEqual({ refresh: SAID });
      const gone = await page({ look: "a-look-since-gone", layout: { ...FULL_LAYOUT, refresh: { ...USED, on: "2025-03-01" } } });
      expect(await (await send(POST_LATER)).json()).toEqual({ refresh: SAID });
      expect(gone.stored()).toMatchObject({ look: "a-look-since-gone", layout: { refresh: SAID } });
    });

    test("Not now needs a day there is, an update there is, and the switch", async () => {
      const p = await page({ look: "classic", layout: FULL_LAYOUT });
      const before = p.stored();
      for (const [why, said] of [["no such day", { later: "2026-02-30" }], ["no day", { later: "" }], ["words", { later: "tomorrow" }], ["no such update", { update: "gone" }]] as const) {
        const res = await send({ ...POST_LATER, ...said });
        expect([res.status, res.cookies.getAll()], why).toEqual([400, []]);
      }
      set({ EXHBT_REFRESH: undefined });
      expect((await send(POST_LATER)).status).toBe(400);
      expect(p.stored()).toEqual(before);
    });

    test("a page with nothing stored of its arrangement, a damaged one and one with no room each take Not now as they can", async () => {
      for (const layout of [{}, [1, 2], { sections: "damaged", refresh: 7 }]) {
        const p = await page({ look: null, layout });
        expect(await (await send(POST_LATER)).json(), JSON.stringify(layout)).toEqual({ refresh: SAID });
        expect((await p.open()).refresh).toBeNull();
      }
      const full = await page({ look: "classic", layout: { ...FULL_LAYOUT, tiles: { ...FULL_TILES, about: { text: words(TILE_LIMITS.aboutWords, "a".repeat(190)) } } } });
      const before = full.stored();
      const res = await send(POST_LATER);
      // Not on the page, so this browser's cookie is all that has it.
      expect([res.status, await res.json(), res.cookies.has(REFRESH_COOKIE)]).toEqual([200, { refresh: null }, true]);
      expect(full.stored()).toEqual(before);
    });

    if (which === "supabase") {
      test("a save that lands while Not now is being stored is never written over", async () => {
        const p = await page({ look: "classic", layout: FULL_LAYOUT });
        const row = tables.get("profiles")!.find((r) => r.id === p.userId)!;
        const theirs = (n: number) => ({ ...FULL_LAYOUT, aim: `Save ${n} of the other window` });
        let saved = 0;
        // As a save writes it, with a mark of its own. The answer has read the page by then and not written it.
        const land = () => (row.portfolio_layout = { ...theirs(++saved), mark: `savesave${saved}` });
        const answer = (saves: number) => p.store.answerRefresh(p.userId, () => (saved < saves && land(), SAID));
        // The page has a mark, or it was last written before there were any.
        for (const mark of [{ mark: "abcdefgh" }, {}]) {
          for (const saves of [1, 2]) {
            saved = 0;
            row.portfolio_layout = { ...theirs(0), ...mark };
            expect(await answer(saves)).toEqual(SAID);
            expect(p.stored().layout).toEqual({ ...theirs(saves), refresh: SAID });
          }
          // One lands every time: the page is theirs, and the answer goes without.
          saved = 0;
          row.portfolio_layout = { ...theirs(0), ...mark };
          expect(await answer(Infinity)).toBeUndefined();
          expect(p.stored().layout).toEqual(theirs(3));
        }
      });

      test("every write of the page gives it a new mark, and an answer is found by that alone: no word of the page is in an address", async () => {
        // Longer than any address may be.
        const layout = { ...FULL_LAYOUT, tiles: { ...FULL_TILES, about: { text: words(TILE_LIMITS.aboutWords, "a".repeat(150)) } } };
        const p = await page({ look: "classic", layout });
        expect(JSON.stringify(layout).length).toBeGreaterThan(9_000);
        const marks: (string | undefined)[] = [p.mark()];
        const written = async (write: () => Promise<unknown>) => (await write(), marks.push(p.mark()));
        askedBy.length = 0;
        for (const later of ["2026-12-26", "2026-12-27"]) await written(async () => expect(await (await send({ ...POST_LATER, later })).json()).toEqual({ refresh: { on: later, said: "later" } }));
        expect(askedBy.filter((by) => by.startsWith("portfolio_layout"))).toEqual(["portfolio_layout->>mark=null", `portfolio_layout->>mark=${marks[1]}`]);
        expect(Math.max(...askedBy.map((by) => by.length))).toBeLessThan(80);
        const data = await p.open();
        for (const headline of ["One", "Two"]) await written(() => p.save(type(data.builder.initial, headline)));
        expect(marks[0]).toBeUndefined();
        for (const mark of marks.slice(1)) expect(mark).toMatch(/^[a-z]{8}$/);
        expect(new Set(marks).size).toBe(marks.length);
        // Nobody is given it: not the editor, not another page of theirs, not a visitor.
        const mark = p.mark()!;
        expect(JSON.stringify([await p.open(), await p.store.getOwnPortfolioProfile(p.userId), await p.store.getPortfolioProfile(p.userId), await loadPortfolio(p.username!)])).not.toContain(mark);
        expect(await p.store.exportUserData(p.userId)).toMatchObject({ profile: { portfolio_layout: { mark } } });
      });
    }

    test("an account offered only the new looks can still go back to the one it had", async () => {
      // Made on the day itself, before the new looks were on for everyone, so its page began in an earlier look.
      const p = await page({ look: "notebook", made: `${THEMES_FROM}T08:00:00.000Z` });
      const data = await p.open();
      expect(data.builder.lookSets).toEqual(["new"]);
      await p.save(use(data.builder.initial, "plate", data));
      expect(await p.save(goBack((await p.open()).builder.initial))).toMatchObject({ ok: true });
      expect(p.stored().look).toBe("notebook");
      // That is the way back and no other: another earlier look, sent by hand, is still not theirs to have.
      expect(await p.save(arrange((await p.open()).builder.initial, { themeId: "mono" }))).toMatchObject({ ok: true, note: LOOK_NOT_SAVED });
      expect(p.stored().look).toBe("notebook");
    });

    test("taking the note away lets no other look in: any but the one they had goes by the ordinary rules", async () => {
      const p = await page({ look: "classic" });
      const data = await p.open();
      const used = use(data.builder.initial, "plate", data);
      for (const refresh of [null, LATER]) {
        await p.save(used);
        expect(await p.save(arrange(used, { themeId: "mono", refresh }))).toMatchObject({ ok: true });
        expect(p.stored().look).toBe("mono");
      }
      await p.save(used);
      // The look it left is the one that was stored, whatever this window had on it.
      const before = p.stored();
      expect(before).toMatchObject({ look: "plate", layout: { refresh: { from: "mono" } } });
      p.onPlan("free");
      expect(await p.save(arrange(used, { themeId: "gallery", refresh: null }))).toMatchObject({ ok: false, upgradeTo: "max" });
      expect(p.stored()).toEqual(before);
    });

    test("a plan that loses the look keeps the way back, and gets the look again with the plan", async () => {
      const p = await page({ look: "notebook", plan: "max" });
      const data = await p.open();
      await p.save(use(data.builder.initial, "gallery", data));
      p.onPlan("free");
      // Drawn in the new look everyone has, as any page is whose plan loses its look, and the note says nothing untrue.
      const free = (await p.open()).builder.initial;
      expect(free.arrangement).toMatchObject({ themeId: "exhbt2", refresh: { from: "exhbt", to: "gallery" } });
      expect(dayBefore(free.arrangement)).toBe(DAY);
      await p.save(type(free, "Typed on Free"));
      expect(p.stored()).toMatchObject({ look: "gallery", layout: { refresh: { from: "notebook", to: "gallery" } } });
      // Back on Free: the look they had is stored again, and drawn as their plan draws it.
      await p.save(goBack((await p.open()).builder.initial));
      expect(p.stored().look).toBe("notebook");
      expect((await p.open()).builder.initial.arrangement.themeId).toBe("exhbt");
      p.onPlan("max");
      expect((await p.open()).builder.initial.arrangement.themeId).toBe("notebook");
    });

    test("a refreshed page whose new look has been taken off the list is drawn as any such page is, and isn't asked again", async () => {
      const p = await page({ look: "a-look-since-gone", layout: { ...FULL_LAYOUT, refresh: { ...USED, to: "a-look-since-gone" } } });
      const data = await p.open();
      expect(data.builder.initial.arrangement.themeId).toBe(themeFor({ themeId: "a-look-since-gone" }, "max").id);
      expect(data.refresh).toBeNull();
      expect(dayBefore(data.builder.initial.arrangement)).toBeNull();
      expect(await p.save(type(data.builder.initial, "Still theirs"))).toMatchObject({ ok: true });
      expect(p.stored()).toMatchObject({ look: "a-look-since-gone", layout: { refresh: { ...USED, to: "a-look-since-gone" } }, words: { headline: "Still theirs" } });
    });

    test("a note from an update that is no longer in the list is kept, still leads back, and answers no newer one", async () => {
      const long = { ...USED, on: "2025-03-01" };
      const p = await page({ look: "plate", layout: { ...FULL_LAYOUT, refresh: long } });
      const data = await p.open();
      expect(data.builder.initial.arrangement.refresh).toEqual(long);
      expect(dayBefore(data.builder.initial.arrangement)).toBe("2025-03-01");
      await p.save(goBack(data.builder.initial));
      expect(p.stored()).toMatchObject({ look: "classic", layout: { refresh: { on: "2025-03-01", said: "later" } } });
      expect((await p.open()).refresh?.id).toBe(UPDATES[0].id);
    });

    test("a save sent twice, or one whose answer was lost, stores the same page once", async () => {
      const p = await page({ star: 0 });
      const data = await p.open();
      const used = use(data.builder.initial, "plate", data);
      await p.save(used);
      const once = p.stored();
      expect(once.layout!.refresh).toMatchObject({ from: "", to: "plate" });
      await p.save(used);
      expect(p.stored()).toEqual(once);
      const back = goBack((await p.open()).builder.initial);
      await p.save(back);
      const home = p.stored();
      expect(home.look).toBeNull();
      await p.save(back);
      expect(p.stored()).toEqual(home);
    });

    test("sizes pulled by hand since stay stored, whichever way they go back, and so does a choice of what a tile shows", async () => {
      const p = await page({ look: "classic", star: 1 });
      const data = await p.open();
      const was = data.builder.initial;
      const used = use(was, "plate", data);
      const [first] = p.ids;
      const size = used.arrangement.hang!.size;
      for (const pulled of [{ size: { ...size, [first!]: size[first!] === 1 ? 2 : 1 }, shows: {} }, { size, shows: { [first!]: "words" as const } }] as const) {
        const now = arrange(used, { hang: pulled });
        for (const back of [afterUndo(now, was), goBack(now)]) {
          expect(back.arrangement).toMatchObject({ themeId: "classic", hang: pulled, featured: p.ids[1] });
          expect(await p.save(now)).toMatchObject({ ok: true });
          expect(await p.save(back)).toMatchObject({ ok: true });
          expect(p.stored()).toMatchObject({ look: "classic", layout: { hang: pulled }, star: p.ids[1] });
        }
      }
    });

    test("the update is offered as the page is read, and to nobody it doesn't suit", async () => {
      const offered = async (person: Person) => (await (await page(person)).open()).refresh;
      expect(await offered({ look: "classic" })).toEqual(UPDATES[0]);
      expect(await offered({})).toEqual(UPDATES[0]);
      // On Free, where a project is a draft and there is one new look.
      expect(await offered({ plan: "free", projects: [{ title: "A draft", draft: true }] })).toEqual(UPDATES[0]);
      expect(await offered({ look: "plate" }), "in a new look").toBeNull();
      expect(await offered({ plan: "free", look: "gallery" }), "in the new look their plan draws").toBeNull();
      expect(await offered({ look: "classic", made: `${DAY}T00:00:00.000Z` }), "an account as new as the update").toBeNull();
      expect(await offered({ projects: [] }), "nothing made").toBeNull();
      expect(await offered({ projects: [{ title: "A draft", draft: true }] }), "nothing on the page: a draft isn't, on a paid plan").toBeNull();
      expect(await offered({ projects: [{ title: "Hidden", hidden: true }] }), "nothing on the page: hidden").toBeNull();
      for (const refresh of [LATER, USED]) expect(await offered({ look: "classic", layout: { ...FULL_LAYOUT, refresh } }), `answered: ${refresh.said}`).toBeNull();
      set({ EXHBT_THEMES: undefined });
      expect(await offered({ look: "classic" }), "no new look to put on").toBeUndefined();
    });
  });
}

/* ---------- what a page holds ---------- */

test("the longest page allowed takes its note, and a page with no room for one loses the note and never a word", () => {
  const MOST = 16_384; // The database's own check on portfolio_layout (supabase/migrations/20261120000000_portfolio_layout.sql).
  const ids = (n: number) => Array.from({ length: n }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
  const hangOf = (n: number) => ({ size: Object.fromEntries(ids(n).map((id) => [id, 4 as const])), shows: Object.fromEntries(ids(n).map((id) => [id, "picture" as const])) });
  const noteOf = (n: number): UsedNote => ({ on: DAY, said: "used", from: "x".repeat(40), to: "y".repeat(40), hang: hangOf(n), hung: hangOf(n).size, star: { id: ids(n)[0]!, past: ids(n) } });
  const layoutOf = (n: number, about = FULL_TILES.about.text): PortfolioLayout => withHang(normaliseLayout({ ...FULL_LAYOUT, tiles: { ...FULL_TILES, about: { text: about } } }), hangOf(n));
  expect(readRefresh(noteOf(40))).toEqual(noteOf(40));

  // The most projects a plan sells, every word and every size at its limit.
  const projects = Math.max(...Object.values(ENTITLEMENTS).map((e) => e.exhbts));
  const longest = withRefresh(layoutOf(projects), noteOf(projects));
  expect(longest.refresh).toEqual(noteOf(projects));

  // The words are held to a count and not to a length, so a page can come right up to the database's limit. Whatever it holds, and in any alphabet.
  const pages: PortfolioLayout[] = [longest];
  let kept = 0, dropped = 0;
  for (const letter of ["a", "é", "語", "\u{1F600}", '"']) {
    for (let length = 0; length <= 200; length += 10) {
      for (const n of [1, projects, 40]) {
        const layout = layoutOf(n, words(TILE_LIMITS.aboutWords, letter.repeat(length + 1)));
        const both = withRefresh(layout, noteOf(n));
        expect({ ...both, refresh: undefined }).toEqual({ ...layout, refresh: undefined });
        if (!both.refresh) {
          dropped++;
          expect(both).toBe(layout);
          continue;
        }
        kept++;
        pages.push(both);
      }
    }
  }
  expect(kept).toBeGreaterThan(50);
  expect(dropped).toBeGreaterThan(50);
  const sizes = realJsonbSizes(pages);
  test.skip("skipped" in sizes, "skipped" in sizes ? sizes.skipped : "");
  if ("values" in sizes) {
    const bytes = sizes.values as number[];
    console.log(`longest page allowed, note and all: ${bytes[0]} bytes; the fullest page that took a note: ${Math.max(...bytes)} of ${MOST}`);
    expect(Math.max(...bytes)).toBeLessThan(MOST);
    // Close to it, so no page that has room goes without.
    expect(Math.max(...bytes)).toBeGreaterThan(MOST * 0.75);
  }
});

test("a page at its size limit saves every word it saved before, and going without a note doesn't unsay the look", async () => {
  const about = { text: words(TILE_LIMITS.aboutWords, "a".repeat(190)) };
  const p = await signIn("memory", { look: "classic", layout: { ...FULL_LAYOUT, tiles: { ...FULL_TILES, about } } });
  const data = await p.open();
  expect(await p.save(use(data.builder.initial, "plate", data))).toMatchObject({ ok: true });
  expect(p.stored()).toMatchObject({ look: "plate", layout: { tiles: { about } } });
  expect(p.stored().layout).not.toHaveProperty("refresh");
  const next = await p.open();
  expect(next.builder.initial.arrangement).toMatchObject({ themeId: "plate", tiles: { about }, refresh: null });
  expect(next.refresh).toBeNull();
});

/* ---------- Use, Undo and going back, as changes of the page ---------- */

/** A page open in the editor, with four projects of different kinds. */
async function opened(person: Person = {}) {
  const titles = ["One", "Two", "Three", "Four"];
  const p = await signIn("memory", { look: "classic", projects: titles.map((title, i) => ({ title, doc: { ...sampleDocs[i], title } })), ...person });
  const data = await p.open();
  return { p, data, was: data.builder.initial, ids: p.ids };
}

test("Use is one change of the page: its look, its tiles and the note, and nothing they wrote", async () => {
  const { data, was, ids } = await opened();
  const used = use(was, "field", data);
  const paths = (a: BuilderState, b: BuilderState) => entryFor("x", a, b)!.steps.map((s) => s.path).sort();
  expect(paths(was, used)).toEqual(["arrangement.hang", "arrangement.refresh", "arrangement.themeId"]);
  expect(used.arrangement.refresh).toEqual({ on: DAY, said: "used", from: "classic", to: "field", hung: used.arrangement.hang!.size });
  expect(Object.keys(used.arrangement.hang!.size).sort()).toEqual([...ids].sort());
  // Where they had starred a project the wall puts it first and the star comes off, as picking a new look by hand does.
  const starred = arrange(was, { featured: ids[2]! });
  expect(paths(starred, use(starred, "field", data))).toEqual(["arrangement.featured", "arrangement.hang", "arrangement.order", "arrangement.refresh", "arrangement.themeId"]);
  expect(without(use(starred, "field", data).arrangement, "refresh")).toEqual(without(wear(starred, data.builder.newThemes.find((t) => t.id === "field")!, data).arrangement, "refresh"));
});

test("Use of the look the page is in changes nothing", async () => {
  const { data, was } = await opened({ look: "plate" });
  expect(use(was, "plate", data)).toBe(was);
});

test("tiles that were there before a refresh are left alone by all of it", async () => {
  const hang = (ids: string[]) => ({ size: { [ids[0]!]: 1 as const, [ids[3]!]: 4 as const }, shows: { [ids[0]!]: "number" as const } });
  const { data, was, ids } = await opened();
  const had = arrange(was, { hang: hang(ids), featured: ids[1]! });
  const used = use(had, "plate", data);
  expect(used.arrangement).toMatchObject({ hang: hang(ids), featured: ids[1], order: was.arrangement.order, refresh: { from: "classic", hang: hang(ids) } });
  expect(used.arrangement.refresh).not.toHaveProperty("hung");
  for (const back of [afterUndo(used, had), goBack(used)]) expect(without(back.arrangement, "refresh")).toEqual(without(had.arrangement, "refresh"));
});

test("what they have done since stays: words, sections, a project hidden, another order and another star", async () => {
  const { data, was, ids } = await opened({ star: 2 });
  const [a, b, c, d] = ids as [string, string, string, string];
  const used = use(was, "plate", data);
  expect(used.arrangement.order).toEqual([c, a, b, d]);
  const since = (now: Partial<BuilderState["arrangement"]>) => arrange(type(used, "New words"), now);
  for (const how of ["undo", "go back"] as const) {
    const back = (s: BuilderState) => (how === "undo" ? afterUndo(s, was) : goBack(s));
    const plain = back(since({ tiles: { about: { text: "Written since" } }, sections: ["work", "contact"], aim: "Law" }));
    expect(plain, how).toMatchObject({ profile: { headline: "New words" }, arrangement: { themeId: "classic", hang: null, featured: c, order: [a, b, c, d], tiles: { about: { text: "Written since" } }, sections: ["work", "contact"], aim: "Law" } });
    // The one that had the star has been hidden: it goes back to its place, and the star doesn't come back with it.
    expect(back(since({ hidden: [c] })).arrangement, how).toMatchObject({ featured: null, order: [a, b, c, d], hidden: [c] });
    // Another has been hidden, or all of them: each is where it was.
    for (const hidden of [[a], [b], [d], [a, b], [a, b, d]]) expect(back(since({ hidden })).arrangement, how).toMatchObject({ featured: c, order: [a, b, c, d], hidden });
    // They have put them in an order of their own: it is theirs.
    expect(back(since({ order: [d, c, b, a] })).arrangement, how).toMatchObject({ featured: c, order: [d, c, b, a] });
    // They have starred another.
    expect(back(since({ featured: d })).arrangement, how).toMatchObject({ featured: d, order: [c, a, b, d] });
  }
});

test("a project hidden before the refresh keeps its place through all of it, whatever is hidden or shown after", async () => {
  const { data, was, ids } = await opened({ star: 3 });
  const [a, b, c, d] = ids as [string, string, string, string];
  const had = arrange(was, { hidden: [b] });
  const used = use(had, "plate", data);
  // It goes past the hidden one with the rest, and nothing else moves.
  expect(used.arrangement).toMatchObject({ order: [d, a, b, c], hidden: [b], refresh: { star: { id: d, past: [a, b, c] } } });
  for (const hidden of [[b], [], [a, b], [b, c], [b, d]]) {
    const now = arrange(used, { hidden });
    for (const back of [afterUndo(now, had), goBack(now)]) expect(back.arrangement, hidden.length.toString()).toMatchObject({ order: [a, b, c, d], hidden, featured: hidden.includes(d) ? null : d });
  }
});

test("a project starred since the page was opened, which its order hasn't got yet, has its star back too", async () => {
  const { data, was, ids } = await opened({ star: 3 });
  const short = arrange(was, { order: ids.slice(0, 3) });
  const used = use(short, "plate", data);
  expect(used.arrangement).toMatchObject({ order: [ids[3], ...ids.slice(0, 3)], featured: null, refresh: { star: { id: ids[3], past: ids.slice(0, 3) } } });
  for (const back of [afterUndo(used, short), goBack(used)]) expect(back.arrangement).toMatchObject({ order: ids, featured: ids[3] });
});

test("a second look on top of the first still leads back to the page from before any of it", async () => {
  const { data, was } = await opened({ star: 1 });
  const first = use(was, "plate", data);
  const second = use(first, "field", data, "2026-12-30");
  expect(second.arrangement.refresh).toEqual({ ...first.arrangement.refresh, to: "field" });
  expect(dayBefore(second.arrangement)).toBe(DAY);
  expect(without(goBack(second).arrangement, "refresh")).toEqual(without(was.arrangement, "refresh"));
  // Undo takes back the second and leaves the first.
  expect(afterUndo(second, first)).toEqual(first);
  expect(applyUndo(second, entryFor("used Field", first, second)!)).toEqual(first);
  // A founder whose page began in a new look, and who tries others and comes back to it.
  const founder = await opened({ look: "plate" });
  const there = use(founder.was, "field", founder.data);
  expect(dayBefore(there.arrangement)).toBe(DAY);
  expect(goBack(there).arrangement.themeId).toBe("plate");
  expect(use(there, "plate", founder.data, "2026-12-30").arrangement.refresh).toMatchObject({ on: "2026-12-30", from: "field", to: "plate" });
});

test("a way back is written afresh once they have gone back by hand, or for an update that came out since", async () => {
  const { data, was } = await opened();
  const byHand = arrange(use(was, "plate", data), { themeId: "mono" });
  expect(dayBefore(byHand.arrangement)).toBeNull();
  expect(use(byHand, "field", data, "2027-01-02").arrangement.refresh).toMatchObject({ on: "2027-01-02", from: "mono", to: "field", hang: byHand.arrangement.hang });
  const long = arrange(use(was, "plate", data), { refresh: { ...USED, on: "2025-03-01" } });
  expect(use(long, "field", data).arrangement.refresh).toMatchObject({ on: DAY, from: "plate", to: "field" });
});

test("going back and undoing with no note to go by change the look alone, or nothing", async () => {
  const { data, was } = await opened();
  expect(goBack(was)).toBe(was);
  expect(goBack(arrange(was, { refresh: LATER })).arrangement.refresh).toEqual(LATER);
  const used = use(was, "plate", data);
  // The switch went off and the page was read again: no note in this tab.
  const lost = old(used);
  expect(goBack(lost)).toBe(lost);
  expect(afterUndo(lost, was).arrangement).toMatchObject({ themeId: "classic", hang: used.arrangement.hang, refresh: null });
});

test("Not now is written on the page, and a page in a new look keeps its way back", () => {
  const LATER_ON: RefreshNote = { on: "2026-12-26", said: "later" };
  for (const look of [null, "classic", "studio-green"]) for (const note of [undefined, LATER, USED]) expect(afterLater({ look, note }, "2026-12-26"), `${look}, ${note?.said}`).toEqual(LATER_ON);
  expect(afterLater({ look: "plate", note: USED }, "2026-12-26")).toBe(USED);
  for (const note of [undefined, LATER]) expect(afterLater({ look: "plate", note }, "2026-12-26")).toEqual(LATER_ON);
});

test("what a save stores of the note: `from` is what was stored, and only their own projects are in it", () => {
  const drawnAs = (look: string | null, as: string) => (Object.keys(ENTITLEMENTS) as Plan[]).some((plan) => themeFor({ themeId: look }, plan).id === as);
  // A page with no look chosen, going into the new Exhbt.
  const saving = { stored: undefined, look: null as string | null, refreshed: false, leaves: true, drawnAs, theirs: (look: string) => look === "exhbt", ids: ["a", "b"] };
  const sent: UsedNote = { ...USED, from: "exhbt", to: "exhbt2" };
  expect(nextRefresh(undefined, { ...saving, stored: LATER })).toEqual(LATER);
  expect(nextRefresh(null, { ...saving, stored: LATER })).toBeUndefined();
  expect(nextRefresh(LATER, { ...saving, stored: USED })).toEqual(LATER);
  expect(nextRefresh(sent, saving)).toEqual({ ...sent, from: "" });
  expect(nextRefresh(sent, { ...saving, look: "ledger" })).toEqual({ ...sent, from: "ledger" });
  // An old window's word for the look they had is never taken: it is what is stored now that is left.
  expect(nextRefresh({ ...sent, from: "notebook" }, { ...saving, look: "ledger" })).toEqual({ ...sent, from: "ledger" });
  // A save of anything else, and a second look on top, leave it where it led.
  const held = { ...saving, look: "exhbt2", refreshed: true, stored: { ...sent, from: "ledger" } };
  expect(nextRefresh(sent, { ...held, leaves: false })).toEqual({ ...sent, from: "ledger" });
  expect(nextRefresh({ ...sent, to: "plate" }, held)).toEqual({ ...sent, to: "plate", from: "ledger" });
  // They picked an earlier look by hand since. Brought along, the note leads where it did; with a refresh after it, to that look.
  const byHand = { ...saving, look: "mono", stored: { ...sent, from: "ledger" } };
  expect(nextRefresh(sent, byHand)).toEqual({ ...sent, from: "ledger" });
  expect(nextRefresh({ ...sent, from: "mono", to: "plate" }, byHand)).toEqual({ ...sent, from: "mono", to: "plate" });
  // The look was stored and its note never was, or somebody wrote the note by hand: a look they could choose, and no other.
  const again = { ...saving, look: "exhbt2", refreshed: true, leaves: false };
  expect(nextRefresh(sent, again)).toEqual(sent);
  for (const from of ["mono", "anything-at-all", ""]) expect(nextRefresh({ ...sent, from }, again), from).toBeUndefined();
  expect(nextRefresh({ ...sent, hang: { size: { a: 1, z: 2 }, shows: { z: "words" } }, star: { id: "z", past: [] } }, saving)).toEqual({ ...sent, from: "", hang: { size: { a: 1 }, shows: {} } });
  expect(nextRefresh({ ...sent, star: { id: "a", past: ["z", "b"] } }, saving)).toEqual({ ...sent, from: "", star: { id: "a", past: ["b"] } });
});

/* ---------- who is offered it ---------- */

const SUITS: OfferFacts = { earlier: true, looks: 8, projects: 1, made: null, answered: null };
const QUIET: Required<Around> = { unsaved: false, trying: false, job: false, answered: false };

test("offered: a page in an earlier look, an account older than the update, a project on the page, and no answer yet", () => {
  expect(updateFor(SUITS)).toBe(UPDATES[0]);
  expect(updateFor({ ...SUITS, made: "2026-12-23T23:59:59Z" })).toBe(UPDATES[0]);
  expect(updateFor({ ...SUITS, looks: 1 })).toBe(UPDATES[0]);
  for (const [why, not] of [
    ["the page is in a new look", { earlier: false }],
    ["their plan has none of the new looks", { looks: 0 }],
    ["the account is as new as the update", { made: `${DAY}T00:00:00Z` }],
    ["the account is newer", { made: "2027-06-01T00:00:00Z" }],
    ["there is no project on the page", { projects: 0 }],
    ["they have answered, that day", { answered: DAY }],
    ["they have answered since", { answered: "2027-06-01" }],
  ] as const) expect(updateFor({ ...SUITS, ...not }), why).toBeNull();
});

test("the list is newest first, each update once, with a day there is and something in it", () => {
  const days = UPDATES.map((u) => u.from);
  expect(days).toEqual([...days].sort().reverse());
  expect(new Set(days).size).toBe(days.length);
  expect(new Set(UPDATES.map((u) => u.id)).size).toBe(UPDATES.length);
  for (const u of UPDATES) {
    expect(readRefresh({ on: u.from, said: "later" }), u.id).toBeTruthy();
    // It goes in a cookie with a full stop after it.
    expect(u.id).toMatch(/^[a-z0-9-]{1,20}$/);
    expect(u.parts.length, u.id).toBeGreaterThan(0);
  }
  // The first came out with the new looks, on the day an account is new from.
  expect(UPDATES.at(-1)).toEqual({ id: "looks", from: THEMES_FROM, parts: ["looks", "tiles"] });
});

test("one offer, whatever they have missed: the newest that has something for the page", () => {
  const list: Update[] = [
    { id: "stories", from: "2027-03-01", parts: ["story"] },
    { id: "more-looks", from: "2027-02-01", parts: ["looks", "graphs"] },
    { id: "looks", from: DAY, parts: ["looks", "tiles"] },
  ];
  const offered = (facts: Partial<OfferFacts>) => updateFor({ ...SUITS, ...facts }, list)?.id ?? null;
  // Nothing offers a story or a graph yet, so that update is passed over.
  expect(offered({})).toBe("more-looks");
  expect(offered({ answered: DAY })).toBe("more-looks");
  expect(offered({ answered: "2027-02-01" })).toBeNull();
  expect(offered({ made: "2027-01-10T00:00:00Z" })).toBe("more-looks");
  expect(offered({ made: "2027-02-10T00:00:00Z" })).toBeNull();
  expect(offered({ earlier: false })).toBeNull();
  // Sizes come with a look: they are nothing to offer by themselves.
  expect(updateFor(SUITS, [{ id: "sizes", from: DAY, parts: ["tiles"] }])).toBeNull();
  expect(updateFor(SUITS, [])).toBeNull();
});

test("one thing at a time under the bar, and only on their own page: the offer gives way to everything else", async () => {
  const { data, was } = await opened();
  const offer = data.refresh!;
  expect(offerNow(offer, was.arrangement, QUIET)).toBe(offer);
  for (const why of Object.keys(QUIET) as (keyof Around)[]) expect(offerNow(offer, was.arrangement, { ...QUIET, [why]: true }), why).toBeNull();
  // Nothing from the server is nothing to draw, whether the switch is off or there is none.
  for (const none of [undefined, null]) expect(offerNow(none, was.arrangement, QUIET)).toBeNull();
  // The page has moved on since it was read.
  for (const [why, now] of [
    ["a new look picked by hand", { themeId: "plate" }],
    ["used", use(was, "plate", data).arrangement],
    ["not now", { refresh: LATER }],
    ["used, and an earlier look picked by hand since", { ...use(was, "plate", data).arrangement, themeId: "mono" }],
    ["gone back", goBack(use(was, "plate", data)).arrangement],
  ] as const) expect(offerNow(offer, { ...was.arrangement, ...now }, QUIET), why).toBeNull();
  expect(offerNow(offer, was.arrangement)).toBe(offer);
  // Undone, their answer still stands for this visit, and the cookie carries it to the next.
  const undone = afterUndo(use(was, "plate", data), was);
  expect(offerNow(offer, undone.arrangement, QUIET)).toBe(offer);
  expect(offerNow(offer, undone.arrangement, { ...QUIET, answered: true })).toBeNull();
});

test("the looks in the dock are the new ones their plan has", async () => {
  for (const plan of Object.keys(ENTITLEMENTS) as Plan[]) {
    const { data } = await opened({ plan });
    const n = ENTITLEMENTS[plan].portfolioThemes;
    const looks = looksFor(data.builder.newThemes, data.builder.locks);
    expect(looks.length, plan).toBe(n === "all" ? NEW_THEMES.length : n);
    for (const t of looks) expect(themeFor({ themeId: t.id }, plan).id, plan).toBe(t.id);
  }
  expect(looksFor([...NEW_THEMES, ...ALL_THEMES], {})).toEqual(NEW_THEMES);
});

test("the day is the reader's own, and never one the update hadn't come out on", () => {
  const at = (y: number, m: number, d: number, h = 12) => today(new Date(y, m - 1, d, h));
  expect(at(2027, 1, 5)).toBe("2027-01-05");
  expect(at(2027, 11, 30, 23)).toBe("2027-11-30");
  // Still the day before where they are, or a clock that is wrong: their answer has to count.
  expect(at(2026, 12, 23)).toBe(DAY);
  expect(at(1999, 1, 1)).toBe(DAY);
  expect(readRefresh({ on: today(), said: "later" })).toBeTruthy();
});

/* ---------- what may be said ---------- */

const PUBLISHED = { publicPlan: true, username: "maya", published: ["a", "b"], hidden: [] as string[], jobLinks: true, on: 0 };
const ALL_SAID = (reach: ReturnType<typeof reachOf>, looks: number) => [R.offer(looks).join(" "), R.show, R.later, R.saidLater(looks, "named"), R.saidLater(looks, "palette"), R.saidLater(looks, "dots"), R.onlyYou(reach), R.tryingSays, R.keep, R.putOn("Plate"), R.putOnSays(reach), R.whoSees(reach), R.used(reach), R.notChanged, R.notKnown(false), R.undo, R.undone, R.before(DAY), R.goBack, R.looks(looks), R.see(looks)];

test("live takes a public plan, an address and a published project on the page", () => {
  expect(isLive(PUBLISHED)).toBe(true);
  expect(isLive({ ...PUBLISHED, hidden: ["a"] })).toBe(true);
  for (const [why, not] of [["no public plan", { publicPlan: false }], ["no address", { username: null }], ["an empty address", { username: "" }], ["nothing published", { published: [] }], ["everything hidden", { hidden: ["a", "b"] }]] as const) {
    const reach = reachOf({ ...PUBLISHED, ...not });
    expect(reach, why).toEqual({ live: false, jobs: false });
    expect(R.used(reach), why).toBe("Your page has its new look.");
    expect(R.whoSees(reach), why).toBe("");
    expect(R.onlyYou(reach), why).toBe("Only you see it until you go online.");
    expect(R.putOnSays(reach), why).toBe("Only you see it until you go online.");
    expect(ALL_SAID(reach, 8).join(" "), why).not.toMatch(/\blive\b|visitor|your link|job page|\byet\b/i);
  }
  expect(R.used(reachOf(PUBLISHED))).toBe("Your new look is live.");
  expect(R.whoSees(reachOf(PUBLISHED))).toBe("Anyone with your link will see it.");
});

test("a page on Free is never called live, whatever is on it", async () => {
  for (const person of [{}, { projects: [{ title: "A draft", draft: true }] }, { projects: [{ title: "Published before they left a paid plan" }] }] as Person[]) {
    const { data } = await opened({ plan: "free", ...person });
    const { visitor, builder } = data;
    const reach = reachOf({ publicPlan: visitor.publicPlan, username: builder.username, published: visitor.published.map((x) => x.id), hidden: [], jobLinks: data.jobLinks, on: 1 });
    expect(reach).toEqual({ live: false, jobs: false });
    expect(ALL_SAID(reach, 1).join(" ")).not.toMatch(/\blive\b|visitor|your link|job page|\byet\b/i);
  }
});

test("job pages are spoken of only to someone who has one that is on", () => {
  const see = (now: Partial<typeof PUBLISHED>) => [R.whoSees, R.putOnSays, R.onlyYou].map((say) => say(reachOf({ ...PUBLISHED, ...now })));
  expect(see({})).toEqual(["Anyone with your link will see it.", "Visitors see it straight away.", "Only you can see this yet"]);
  expect(see({ on: 2 })).toEqual(["Anyone with your link will see it. Your job pages change too.", "Visitors see it straight away. Your job pages change too.", "Only you can see this yet"]);
  expect(see({ on: 2, jobLinks: false })).toEqual(see({}));
  // A job link still opens for whoever was sent it when nothing is on the page itself.
  const jobsOnly = "Your page isn’t online, but your job pages will change.";
  expect(see({ on: 1, hidden: ["a", "b"] })).toEqual([jobsOnly, jobsOnly, "Only you can see this yet"]);
});

test("the words are the ones agreed, for one look and for more", () => {
  expect(ALL_SAID({ live: true, jobs: false }, 8)).toEqual([
    "New looks are in. Try one on your page.",
    "Show me",
    "Not now",
    "The new looks are under Look when you want them.",
    "The new looks are behind the palette button when you want them.",
    "The new looks are behind the three dots when you want them.",
    "Only you can see this yet",
    "Your page stays as it is until you press Use.",
    "Keep mine",
    "Use Plate",
    "Visitors see it straight away.",
    "Anyone with your link will see it.",
    "Your new look is live.",
    "Your page hasn’t changed.",
    "We couldn’t check that your page was saved. Press Retry.",
    "Undo",
    "Your old look is back.",
    R.before(DAY),
    "Go back to it",
    "New looks",
    "See them on your page",
  ]);
  expect([R.offer(1).join(" "), R.looks(1), R.see(1), R.saidLater(1, "dots")]).toEqual(["A new look is in. See it on your page.", "A new look", "See it on your page", "The new look is behind the three dots when you want it."]);
  // The site was updated under the window, so its bar has Reload and no Retry.
  expect(R.notKnown(true)).toBe("We couldn’t check that your page was saved. Press Reload.");
});

test("the day in the Look menu is the note's own, with its year once that has passed", () => {
  expect(R.before("2026-12-24", new Date(2026, 11, 31))).toBe("Your page before 24 December");
  expect(R.before("2026-12-24", new Date(2027, 0, 1))).toBe("Your page before 24 December 2026");
  expect(dayInWords("2027-03-01", new Date(2027, 5, 1))).toBe("1 March");
});

/* ---------- Not now, kept in a cookie ---------- */

test("the cookie says which update and whose answer, and lasts a year", () => {
  const owner = "dev-maya@example.com";
  expect(isKept(REFRESH_COOKIE)).toBe(true);
  expect(KEPT_SECONDS[REFRESH_COOKIE]).toBe(365 * 24 * 60 * 60);
  const sent: { url: string; body: string }[] = [];
  const page = { cookie: "" };
  const was = { document: globalThis.document, location: globalThis.location, fetch: globalThis.fetch };
  Object.assign(globalThis, { document: page, location: { protocol: "https:" }, fetch: async (url: string, init: RequestInit) => (sent.push({ url, body: String(init.body) }), new Response(null, { status: 204 })) });
  try {
    writeRefreshTold("looks", owner);
    expect(page.cookie).toBe(`${REFRESH_COOKIE}=looks.dev-maya%40example.com; Path=/; SameSite=Lax; Secure; Max-Age=31536000`);
    expect(sent).toEqual([{ url: "/api/portfolio/put-away", body: `name=${REFRESH_COOKIE}&update=looks` }]);
    page.cookie = `a=b; ${REFRESH_COOKIE}=looks.dev-maya%40example.com`;
    expect(putAwayHere(owner, "looks")).toEqual({ strip: false, names: false, refresh: true });
    // The next update is still offered, another account in this browser gets its own, and with nothing to offer there is nothing to say.
    expect(putAwayHere(owner, "more-looks")?.refresh).toBe(false);
    expect(putAwayHere("dev-someone@example.com", "looks")?.refresh).toBe(false);
    expect(putAwayHere(owner)?.refresh).toBe(false);
  } finally {
    Object.assign(globalThis, was);
  }
  // On the server there is no browser to ask.
  expect(putAwayHere(owner, "looks")).toBeNull();
});

test("the server sends the cookie too, for an update there is, to whoever is signed in, and only while the switch is on for them", async () => {
  const { userId } = await signIn("memory");
  const ask = async (said: Record<string, string>) => {
    const res = await POST(new NextRequest("http://localhost:3000/api/portfolio/put-away", { method: "POST", body: new URLSearchParams(said) }));
    return { status: res.status, cookie: res.cookies.getAll().map(({ name, value, maxAge, sameSite, path }) => ({ name, value, maxAge, sameSite, path })) };
  };
  const kept = (name: string, value: string, maxAge: number) => ({ status: 204, cookie: [{ name, value, maxAge, sameSite: "lax", path: "/" }] });
  expect(await ask({ name: REFRESH_COOKIE, update: "looks" })).toEqual(kept(REFRESH_COOKIE, refreshTold("looks", userId), 365 * 24 * 60 * 60));
  // It is never somebody else's, whatever the request says.
  expect(await ask({ name: REFRESH_COOKIE, update: "looks", owner: "dev-someone@example.com" })).toEqual(kept(REFRESH_COOKIE, refreshTold("looks", userId), 365 * 24 * 60 * 60));
  for (const update of [undefined, "", "gone", "looks.dev-someone@example.com"]) expect(await ask({ name: REFRESH_COOKIE, ...(update === undefined ? {} : { update }) }), String(update)).toEqual({ status: 400, cookie: [] });
  set({ EXHBT_REFRESH: undefined });
  expect(await ask({ name: REFRESH_COOKIE, update: "looks" })).toEqual({ status: 400, cookie: [] });
  // The other two are as they were.
  expect(await ask({ name: STRIP_COOKIE })).toEqual(kept(STRIP_COOKIE, userId, 365 * 24 * 60 * 60));
  expect(await ask({ name: NAMES_COOKIE })).toEqual(kept(NAMES_COOKIE, userId, 90 * 24 * 60 * 60));
});

test("an admin trying it in this browser has all of it while everyone else has none", async () => {
  set({ EXHBT_REFRESH: undefined });
  const p = await signIn("memory", { look: "classic" });
  jar.set("exhbt-try-own", "refresh");
  expect((await p.open()).refresh, "not an admin").toBeUndefined();
  p.makeAdmin();
  expect((await p.open()).refresh).toEqual(UPDATES[0]);
  jar.set("exhbt-try-own", "tiles");
  expect((await p.open()).refresh, "trying another part").toBeUndefined();
});

/* ---------- What a browser is sent of it ---------- */

const OF_IT = /^(components\/portfolio-editor\/(refresh\/|css\/refresh)|lib\/(updates|refresh-switch)\.ts$)/;
/** The files of it that `entry` brings a browser with it, each by the way it comes. */
const bringsOfIt = (entry: string, where: "browser" | "server" = "browser") => {
  const from = reached(entry, where);
  return [...from.keys()].filter((f) => OF_IT.test(f)).map((f) => wayTo(from, f));
};
const EDITOR = "components/portfolio-editor";

test("the editor brings the places it goes and a picture of the offer, and its loading view the picture alone", () => {
  expect(bringsOfIt(`${EDITOR}/PortfolioEditor.tsx`).map((way) => way.split("/").at(-1)).sort()).toEqual(["editor.tsx", "here.ts", "offer-lazy.tsx"]);
  expect(bringsOfIt(`${EDITOR}/PortfolioGate.tsx`).map((way) => way.split("/").at(-1))).toEqual(["offer-lazy.tsx"]);
  // The same walk finds the rest behind those, so it can see what it is for.
  expect(bringsOfIt(`${EDITOR}/refresh/editor.tsx`, "server").length).toBeGreaterThan(10);
});

test("the offer's own file brings nothing of the editor, and what it does is fetched without the view", () => {
  const files = (entry: string) => [...reached(entry).keys()];
  expect(files(`${EDITOR}/refresh/OfferView.tsx`).filter((f) => f.startsWith(`${EDITOR}/`)).sort()).toEqual(["home-props.ts", "refresh/OfferView.tsx", "refresh/words.ts"].map((f) => `${EDITOR}/${f}`));
  expect(files(`${EDITOR}/refresh/parts.tsx`)).not.toContain(`${EDITOR}/refresh/Compare.tsx`);
  expect(files(`${EDITOR}/refresh/Compare.tsx`)).toContain(`${EDITOR}/refresh/Compare.tsx`);
});

test("what the editor fetches of it brings no stylesheet the editor hasn't got, because it would wait for one", () => {
  // The Look menu's are asked for as every editor arrives, whether or not it is on.
  const had = new Set([...stylesOf(`${EDITOR}/PortfolioEditor.tsx`), ...stylesOf(`${EDITOR}/bar/ThemesPanel.tsx`)]);
  for (const fetched of ["parts.tsx", "OfferView.tsx"]) {
    const brought = stylesOf(`${EDITOR}/refresh/${fetched}`);
    expect(brought, fetched).toContain("components/portfolio/theme-swatch.css");
    expect(brought.filter((css) => !had.has(css)), fetched).toEqual([]);
  }
});

test("a visitor's page and a job's page have none of it, fetched or not", () => {
  for (const page of ["app/(portfolio)/p/[username]/page.tsx", "app/(portfolio)/p/[username]/[slug]/page.tsx"]) {
    expect(reached(page, "server").size, "the imports were followed").toBeGreaterThan(100);
    expect(bringsOfIt(page, "server"), page).toEqual([]);
  }
});
