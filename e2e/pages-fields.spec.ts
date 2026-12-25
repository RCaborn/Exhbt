import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";
import { createStore } from "../components/exhbt-editor/store-core";
import { cardOf } from "../components/editor/model";
import { jobDraftsOf, picksToSend, removePick, addPick, sameAsStored } from "../components/portfolio-editor/jobs/drafts";
import { emptyDoc, ExhbtDocSchema, LIMITS, normaliseDoc, publicDoc, text, validateForPublish, wordCount, type ExhbtDoc } from "../lib/exhbt/blocks";
import { applyBlock, blockValue } from "../lib/exhbt/draft-blocks";
import { sampleDocs } from "../lib/exhbt/sample";
import { keptAfter, linkOfRanking, nextJobPicks, pickAgain, rankingOf } from "../lib/job-link-edit";
import { editExtras, publicPicks, readExtras } from "../lib/jobs/pick";
import { CustomiseSchema } from "../lib/portfolio-customise";
import { normaliseLayout, publicLayout, withAim, withHang } from "../lib/portfolio-layout";
import type { JobLink, JobLinkPick } from "../lib/store";
import { asStored, on, STORES, tables } from "./graphs-stores";

// The fields stories, tiles and job pages add (decisions 0053, 0050, 0049): read, held to a limit and carried whole through
// every save, in both editors and both stores, with nothing private sent to a visitor. Nothing writes them yet, and a project,
// a page or a link without them is exactly what it was. The Supabase store runs over the stand-in in graphs-stores.ts.

const was = { ...process.env };
test.afterAll(() => {
  for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) {
    if (was[k] === undefined) delete process.env[k];
    else process.env[k] = was[k];
  }
});

const STORY: ExhbtDoc = {
  ...emptyDoc(),
  title: "Can a heat-loss model sharpen forecasts?",
  gap: text("Forecasts miss cold days."),
  skills: ["Forecasting"],
  result: "Heat loss sharpened the forecast",
  line: "Next-day power demand, forecast for a whole winter.",
  story: true,
  flow: [
    { step: "Cleaned the data", detail: "14,200 rows", said: "It took longer than the model did." },
    { step: "Built the baselines", turn: "The clocks changed", turnSaid: "One week in March was an hour out." },
    { step: "Tested on a winter it had never seen", said: "I kept it back from the start." },
    { step: "The heat-loss term cut the average error from 4.1% to 2.6%" },
  ],
};
/** A copy without these keys. */
const without = <T extends object, K extends keyof T>(o: T, ...keys: K[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k as K))) as Omit<T, K>;
const plainStory = (d: ExhbtDoc): ExhbtDoc => without(d, "story");

/* ---------- a project ---------- */

test("a project without the new fields is read, saved and published as it always was", () => {
  for (const doc of [...sampleDocs, emptyDoc()]) {
    for (const [name, copy] of [["read", normaliseDoc(doc)], ["saved", ExhbtDocSchema.parse(doc)], ["published", publicDoc(doc)]] as const) {
      expect(JSON.stringify(copy).match(/"(?:said|turn|turnSaid|result|line|story)":/g), `${doc.title} ${name}`).toBeNull();
      for (const k of ["result", "line", "story"]) expect(k in copy, `${doc.title} ${name} ${k}`).toBe(false);
      for (const s of copy.flow) expect(Object.keys(s).filter((k) => !["step", "detail"].includes(k)), `${doc.title} ${name}`).toEqual([]);
    }
  }
});

test("a value of the wrong kind reads as none and never stops a project being opened or saved", () => {
  const odd = { ...STORY, story: "yes", result: 7, line: null, flow: [{ step: "a", said: 3, turn: {}, turnSaid: [] }] };
  const read = ExhbtDocSchema.parse(odd);
  expect([read.story, read.result, read.line]).toEqual([undefined, undefined, undefined]);
  expect(JSON.parse(JSON.stringify(read.flow))).toEqual([{ step: "a" }]);
  expect(read.title).toBe(STORY.title);
});

test("each new field has a limit, and the last box of a story may be longer", () => {
  const issue = (change: Partial<ExhbtDoc>, at: string) => validateForPublish({ ...STORY, ...change }).find((i) => i.path === at)?.message;
  const long = (n: number) => Array(n).fill("word").join(" ");
  const step = (i: number, more: Partial<ExhbtDoc["flow"][number]>) => ({ flow: STORY.flow.map((s, j) => (j === i ? { ...s, ...more } : s)) });
  for (const [at, change, most] of [
    ["result", (n: number) => ({ result: long(n) }), LIMITS.tile.resultWords],
    ["line", (n: number) => ({ line: long(n) }), LIMITS.tile.lineWords],
    ["flow.0.said", (n: number) => step(0, { said: long(n) }), LIMITS.story.saidWords],
    ["flow.1.turn", (n: number) => step(1, { turn: long(n) }), LIMITS.story.turnWords],
    ["flow.1.turnSaid", (n: number) => step(1, { turnSaid: long(n) }), LIMITS.story.turnSaidWords],
    ["flow.0.step", (n: number) => step(0, { step: long(n) }), LIMITS.story.stepWords],
    ["flow.3.step", (n: number) => step(3, { step: long(n) }), LIMITS.story.findingWords],
  ] as const) {
    expect(issue(change(most), at), `${at} at ${most}`).toBeUndefined();
    expect(issue(change(most + 1), at), `${at} over ${most}`).toContain(String(most));
  }
  expect([LIMITS.tile.resultWords, LIMITS.tile.lineWords, LIMITS.story.stepWords, LIMITS.story.findingWords]).toEqual([6, 10, 10, 14]);
  // The same words in a box are held to a box's length.
  expect(validateForPublish(plainStory({ ...STORY, ...step(0, { step: long(LIMITS.flow.stepWords + 1) }) })).find((i) => i.path === "flow.0.step")?.message).toContain(`each box to ${LIMITS.flow.stepWords}`);
  expect(issue(step(0, { turn: "Another" }), "flow")).toContain("turns once");
  // Not a story: the last box is held to a box's own length, and what a story adds isn't checked.
  const before = validateForPublish(plainStory({ ...STORY, ...step(0, { said: long(99) }) }));
  expect(before.map((i) => i.path).filter((p) => p.startsWith("flow"))).toEqual(["flow.3.step"]);
});

test("a visitor is sent what a story shows, and nothing a page without one keeps", () => {
  const live = publicDoc(STORY);
  expect(live).toMatchObject({ story: true, result: STORY.result, line: STORY.line, flow: STORY.flow });
  const kept = publicDoc(plainStory(STORY));
  expect(kept.flow).toEqual(STORY.flow.map(({ step, detail }) => (detail ? { step, detail } : { step })));
  expect(wordCount(STORY) - wordCount(plainStory(STORY))).toBe(25);
  expect(wordCount({ ...plainStory(STORY), result: undefined, line: undefined })).toBe(wordCount(plainStory(STORY)) - 13);
  const blank = publicDoc({ ...STORY, result: " ", line: "" });
  expect(["result" in blank, "line" in blank]).toEqual([false, false]);
  expect([cardOf("result"), cardOf("line"), cardOf("flow.1.turn")]).toEqual(["header", "header", "flow"]);
});

test("the new editor keeps every field through typing, moving, a new layout and Undo", () => {
  const s = createStore(structuredClone(STORY));
  s.setAt("flow.0.step", "Cleaned everything");
  s.setAt("title", "Another question");
  expect(s.get().flow[0]).toEqual({ ...STORY.flow[0], step: "Cleaned everything" });
  s.flowMove(s.flowKeys()[1]!, 0);
  expect(s.get().flow[0]).toEqual(STORY.flow[1]);
  s.undo();
  s.flowRemove(s.flowKeys()[1]!);
  s.undo();
  expect(s.get().flow[1]).toEqual(STORY.flow[1]);
  const before = structuredClone(s.get());
  s.setLayout("research");
  expect(s.get().flow).toEqual(before.flow);
  s.undo();
  s.setAt("flow.2.said", "New words.");
  expect(s.get()).toMatchObject({ story: true, result: STORY.result, line: STORY.line });
  expect(s.get().flow[2]!.said).toBe("New words.");
});

test("a rewrite of the header or the steps carries the new words, and one that knows nothing of them keeps them", () => {
  for (const key of ["header", "flow"] as const) expect(applyBlock(STORY, key, blockValue(STORY, key) as never)).toEqual(STORY);
  const old = without(blockValue(STORY, "header") as Record<string, unknown>, "result", "line");
  expect(applyBlock(STORY, "header", old as never)).toEqual(STORY);
});

/* ---------- the page ---------- */

const HANG = { size: { a: 3, b: 1, hidden: 4 }, shows: { a: "number", hidden: "graph" } } as const;

test("a layout keeps its hang, a visitor's holds only the projects they see, and one without is unchanged", () => {
  const plain = { v: 1, slots: [], tiles: {}, header: { skills: true, linkedin: true } };
  expect(JSON.stringify(normaliseLayout(plain))).toBe(JSON.stringify(plain));
  const read = normaliseLayout({ ...plain, hang: HANG, aim: "Data analyst" });
  expect(read.hang).toEqual(HANG);
  expect(withHang(normaliseLayout(plain), read.hang).hang).toEqual(HANG);
  expect("hang" in publicLayout(read)).toBe(false);
  expect(publicLayout(read, ["a", "b"]).hang).toEqual({ size: { a: 3, b: 1 }, shows: { a: "number" } });
  expect(normaliseLayout({ ...plain, hang: "x" }).hang).toBeUndefined();
});

test("a save may leave the hang out, send one or clear it, and one it can't read isn't a refusal", () => {
  const base = { order: [], sections: [], hidden: [], featured: null, themeId: "exhbt", header: { skills: true, linkedin: true }, tiles: {} };
  const hang = (extra: object) => {
    const r = CustomiseSchema.safeParse({ ...base, ...extra });
    return r.success ? (r.data as { hang?: unknown }).hang : "refused";
  };
  expect(hang({})).toBeUndefined();
  expect(hang({ hang: null })).toBeNull();
  expect(hang({ hang: { size: { a: 3, b: 12 } } })).toEqual({ size: { a: 3 }, shows: {} });
});

/* ---------- a job link ---------- */

const pick = (exhbtId: string, more: Partial<JobLinkPick> = {}): JobLinkPick => ({ exhbtId, reason: "", ...more });
const FULL = pick("a", { reason: "Uses SQL.", asks: "clean data", by: "Cleaned the data", yes: false, size: 3, shows: "number" });

test("a link with none of the new fields is stored, byte for byte, as it was", () => {
  const picks = [pick("b", { reason: "Uses Python." }), pick("d")];
  const reasons = { b: "Uses Python.", c: "Kept." };
  expect(JSON.stringify(rankingOf(picks, reasons))).toBe(JSON.stringify([...picks, { exhbtId: "c", reason: "Kept." }]));
  expect(linkOfRanking(["b", "d"], rankingOf(picks, reasons))).toEqual({ picks });
  for (const none of [null, undefined, "x", {}, [null, 3, "g"]]) expect(linkOfRanking(["b"], none)).toEqual({ picks: [pick("b")] });
});

test("a pick's match, answer, size and view go round whole, and stay with the link when it is taken out", () => {
  const ranking = asStored(rankingOf([FULL, pick("b")], { a: "Uses SQL." }, { kept: { z: { size: 4 } }, missing: "SQL" }));
  expect(ranking.at(-1)).toEqual({ missing: "SQL" });
  expect(linkOfRanking(["a", "b"], ranking)).toEqual({ picks: [FULL, pick("b")], kept: { z: { size: 4 } }, missing: "SQL" });
  // The code live today reads it, and passes over the last entry.
  const today = new Map((ranking as { exhbtId: string; reason: string }[]).map((p) => [p.exhbtId, p.reason]));
  expect([today.get("a"), today.get("b")]).toEqual(["Uses SQL.", ""]);

  const extras = without(FULL, "exhbtId", "reason");
  expect(keptAfter({ picks: [FULL, pick("b")] }, [pick("b")])).toEqual({ a: extras });
  expect(keptAfter({ picks: [pick("b")] }, [])).toBeUndefined();
  expect(pickAgain({ reasons: { a: "Uses SQL." }, kept: { a: extras } }, "a")).toEqual(FULL);
  expect(pickAgain({ reasons: {}, kept: {} }, "constructor")).toEqual(pick("constructor"));
});

test("a value too long or of the wrong kind is left out whole, never cut", () => {
  expect(readExtras({ asks: "one two three four five six seven", by: "x", yes: true })).toEqual({ yes: true });
  expect(readExtras({ asks: "a".repeat(61) })).toEqual({});
  expect(readExtras({ asks: "SQL", by: "x".repeat(201), size: 5, shows: "film", yes: "yes" })).toEqual({ asks: "SQL" });
  expect(rankingOf([], {}, { missing: "one two three four five six seven" })).toEqual([]);
});

test("a save can answer a match, size a tile and choose its view, and can never write a match", () => {
  const stored = without(FULL, "exhbtId", "reason");
  expect(editExtras(stored, {})).toEqual(stored);
  expect(editExtras(stored, { yes: true, size: 1, shows: "words" })).toEqual({ ...stored, yes: true, size: 1, shows: "words" });
  expect(editExtras(stored, { yes: null, size: null, shows: null })).toEqual({ asks: stored.asks, by: stored.by });
  expect(editExtras(stored, { asks: "I am the best", by: "Trust me", size: 9, yes: "no" } as never)).toEqual(stored);
  expect(editExtras({}, { yes: true })).toEqual({});

  const next = (wanted: object[], kept = {}) => nextJobPicks([FULL], { a: "Uses SQL.", c: "Kept." }, wanted as never, new Set(["a", "b", "c"]), kept);
  expect(next([{ exhbtId: "a" }])).toEqual({ ok: true, picks: [FULL] });
  expect(next([{ exhbtId: "b", asks: "x", by: "y", size: 4 }])).toEqual({ ok: true, picks: [pick("b", { size: 4 })] });
  expect(next([{ exhbtId: "c" }], { c: { asks: "SQL", yes: true } })).toEqual({ ok: true, picks: [pick("c", { reason: "Kept.", asks: "SQL", yes: true })] });
});

test("the editor sends a size taken away, puts a pick back whole, and sends an old link as it always did", () => {
  const link = { id: "l", company: "", roleTitle: "", slug: "", status: "live", viewCount: 0, intro: "Hello", picks: [FULL, pick("b")], reasons: { a: "Uses SQL." } } as const;
  const draft = jobDraftsOf([link as never]).l!;
  const back = addPick(removePick(draft, "a"), "a", pickAgain(link, "a"));
  expect(back.picks).toEqual([pick("b"), FULL]);
  const unsized = without(FULL, "size");
  const smaller = { ...draft, picks: [unsized, pick("b")] };
  expect(sameAsStored(draft, smaller)).toBe(false);
  expect(sameAsStored(draft, structuredClone(draft))).toBe(true);
  // Only what this window changed is sent, and what was sent but never answered counts as not known.
  expect(picksToSend(smaller, draft)).toEqual([{ exhbtId: "a", reason: "Uses SQL.", size: null }, pick("b")]);
  expect(picksToSend(draft, draft)).toEqual([{ exhbtId: "a", reason: "Uses SQL." }, pick("b")]);
  expect(picksToSend(draft, draft, smaller)[0]).toEqual({ exhbtId: "a", reason: "Uses SQL.", size: FULL.size });
  const old = { picks: [pick("b", { reason: "Why" })], intro: "" };
  expect(picksToSend(old, old)).toBe(old.picks);
});

test("a window left open can't put back a match the student cleared in another", () => {
  const shown = { a: { steps: ["Cleaned the data"], skills: [] }, b: { steps: [], skills: [] } };
  const matched = [pick("a", { asks: "clean data", by: "Cleaned the data" }), pick("b", { size: 3 })];
  const open = { picks: matched, intro: "" };
  const cleared = [{ ...matched[0]!, yes: false }, matched[1]!];
  const after = nextJobPicks(cleared, {}, picksToSend({ ...open, intro: "Hello." }, open), new Set(["a", "b"]));
  expect(after).toEqual({ ok: true, picks: cleared });
  expect(publicPicks(cleared, shown).a).toEqual({});
});

test("a visitor is sent only the matches the page prints", () => {
  const projects = { a: { steps: ["Cleaned the data"], skills: [] }, b: { steps: ["Tested it"], skills: ["Testing"] }, c: { steps: ["Tested it"], skills: [] } };
  const b = pick("b", { asks: "careful testing", by: "Tested it" });
  const sent = (picks: JobLinkPick[]) => publicPicks(picks, projects);
  expect(sent([FULL, b, { ...b, exhbtId: "c" }])).toEqual({ a: { size: 3, shows: "number" }, b: { match: { asks: "careful testing", by: "Tested it" } }, c: {} });
  expect(sent([pick("a"), pick("b"), { ...b, exhbtId: "c", yes: true }]).c).toEqual({ match: { asks: "careful testing", by: "Tested it" } });
  expect(sent([pick("a"), pick("b")])).toEqual({ a: {}, b: {} });
});

/* ---------- both stores ---------- */

let person = 0;
for (const which of STORES) {
  test.describe(`${which} store`, () => {
    test("a project's new fields are saved, published and handed back in the download of a person's data", async () => {
      const s = on(which);
      const userId = `dev-pages${++person}@example.com`;
      const id = await s.store.createExhbt(userId, emptyDoc());
      expect(await s.store.saveExhbtDraft(id, userId, ExhbtDocSchema.parse(JSON.parse(JSON.stringify(STORY))) as ExhbtDoc)).toBe(true);
      const { doc } = (await s.store.getExhbt(id))!;
      expect(doc).toMatchObject({ story: true, result: STORY.result, line: STORY.line, flow: STORY.flow });
      // What goes live holds the same words.
      await s.store.publishExhbt(id, userId, "heat-loss");
      expect((await s.store.getExhbt(id))!.published).toMatchObject({ story: true, flow: STORY.flow });
      const out = JSON.stringify(await s.store.exportUserData(userId));
      for (const words of [STORY.result!, STORY.line!, "The clocks changed", "One week in March was an hour out.", "It took longer than the model did."]) expect(out).toContain(words);
    });

    test("a job link's new fields survive every change to it, and the owner alone has what is missing", async () => {
      const s = on(which);
      const userId = `dev-pages${++person}@example.com`;
      const key = await s.store.createJobLink({ userId, company: "Larkhill Energy", roleTitle: "Analyst", slug: `larkhill-${which}`, slugStyle: "clean", intro: "", picks: [FULL, pick("b")], missing: "SQL", listingText: "clean data", listingUrl: null });
      const now = async () => (await s.store.getJobLink(key)) as JobLink;
      const extras = without(FULL, "exhbtId", "reason");
      expect(await now()).toMatchObject({ picks: [FULL, pick("b")], missing: "SQL" });
      expect("kept" in (await now())).toBe(false);

      await s.store.updateJobLink(key, userId, { intro: "Hello", status: "off" });
      expect(await now()).toMatchObject({ picks: [FULL, pick("b")], missing: "SQL", intro: "Hello", status: "off" });
      await s.store.updateJobLink(key, userId, { picks: [pick("b")] });
      expect(await now()).toMatchObject({ picks: [pick("b")], kept: { a: extras }, reasons: { a: "Uses SQL." }, missing: "SQL" });
      await s.store.updateJobLink(key, userId, { slug: `other-${which}` });
      expect((await now()).kept).toEqual({ a: extras });
      await s.store.updateJobLink(key, userId, { picks: [pick("b"), pickAgain(await now(), "a")] });
      expect((await now()).picks).toEqual([pick("b"), FULL]);
      expect("kept" in (await now())).toBe(false);

      const out = JSON.stringify(await s.store.exportUserData(userId));
      for (const words of ["clean data", "Cleaned the data", '"missing":"SQL"', '"yes":false']) expect(out).toContain(words);
    });

    test("a first project is hung with nothing else on the page changed, the private aim included", async () => {
      const s = on(which);
      const userId = `dev-pages${++person}@example.com`;
      if (which === "supabase") tables.set("profiles", [{ id: userId, email: userId, username: null, portfolio_theme: "exhbt2" }]);
      await s.store.updatePortfolioProfile(userId, { themeId: "exhbt2" } as never);
      const layout = withAim(publicLayout(normaliseLayout({ v: 1, slots: ["work", "contact"], tiles: { education: { lines: ["Physics, Leeds, 2027"] } }, header: {} })), "Data analyst at a bank");
      await s.store.savePortfolioLayout(userId, { layout, featuredExhbtId: null, hiddenIds: [], order: [] });
      const { hangFirst } = await import("../lib/tiles/first-hang");
      const id = await s.store.createExhbt(userId, emptyDoc());
      const tiles = process.env.EXHBT_TILES;
      process.env.EXHBT_TILES = "on";
      // There is no request here, so no browser has said otherwise in a cookie (lib/pages-switch-server.ts asks for one).
      const headers = createRequire(__filename)("next/headers") as { cookies: () => Promise<{ get: () => undefined }> };
      const { cookies } = headers;
      headers.cookies = async () => ({ get: () => undefined });
      try {
        const before = await s.store.getOwnPortfolioProfile(userId);
        await hangFirst(userId, id);
        const after = await s.store.getOwnPortfolioProfile(userId);
        expect(before.aim).toBe("Data analyst at a bank");
        expect(after).toEqual({ ...before, layout: { ...before.layout, hang: { size: { [id]: 4 }, shows: {} } } });
        // A second project leaves the first's size alone.
        const second = await s.store.createExhbt(userId, emptyDoc());
        await hangFirst(userId, second);
        expect((await s.store.getOwnPortfolioProfile(userId)).layout.hang).toEqual({ size: { [id]: 4 }, shows: {} });
      } finally {
        headers.cookies = cookies;
        if (tiles === undefined) delete process.env.EXHBT_TILES;
        else process.env.EXHBT_TILES = tiles;
      }
    });

    test("a page's hang is stored whole, and a visitor gets the live projects' part of it alone", async () => {
      const s = on(which);
      const userId = `dev-pages${++person}@example.com`;
      const [live, draft] = [await s.store.createExhbt(userId, emptyDoc()), await s.store.createExhbt(userId, emptyDoc())];
      if (which === "supabase") {
        tables.set("profiles", [{ id: userId, email: userId, username: null }]);
        Object.assign(tables.get("exhbts")!.find((r) => r.id === live)!, { status: "published" });
      } else (await import("../lib/store")).memorySnapshot()!.exhbts.get(live)!.status = "published";
      const hang = { size: { [live]: 3, [draft]: 4 }, shows: { [draft]: "words" } } as const;
      await s.store.savePortfolioLayout(userId, { layout: withHang(normaliseLayout(null), hang), featuredExhbtId: null, hiddenIds: [], order: [live, draft] });
      expect((await s.store.getOwnPortfolioProfile(userId)).layout.hang).toEqual(hang);
      expect((await s.store.getPortfolioProfile(userId)).layout.hang).toEqual({ size: { [live]: 3 }, shows: {} });
      expect(JSON.stringify(await s.store.exportUserData(userId))).toContain(draft);
    });
  });
}
