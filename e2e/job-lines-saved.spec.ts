import { expect, test } from "@playwright/test";
import { editToSend, jobDraftsOf, sameAsStored } from "../components/portfolio-editor/jobs/drafts";
import type { JobCard } from "../lib/jobs/lines";
import type { NewJobLink } from "../lib/store";
import { STORES, tables, type Which } from "./graphs-stores";
import { answerNext, jar, putNextBack, set, signIn, type Person } from "./signed-in";

/*
 * The lines for a job on their way to the editor and back (decision 0067), with no page open: what the page is handed, what a save
 * may change, and what a window that knows nothing of them leaves alone. Both stores run the server's own code (e2e/signed-in.ts).
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { saveJobLinkPage, turnOnJobLink } = require("../app/(app)/job-links/actions") as typeof import("../app/(app)/job-links/actions");

test.beforeAll(answerNext);
test.afterAll(putNextBack);
test.beforeEach(() => {
  jar.clear();
  set({ EXHBT_LINES: "on", EXHBT_PHASE2: "1", EXHBT_PORTFOLIO: "page" });
});

const card = (text: string, more: Partial<JobCard> = {}): JobCard => ({ ask: `asks for ${text}`, lines: [{ text }], ...more });
const STORED = [card("Counted 900 visits."), { ask: "a driving licence", lines: [] }];

async function withLink(which: Which, changes: Partial<NewJobLink> = {}, p: Person = {}) {
  if (which === "supabase") for (const t of ["events", "curated_links", "files"]) if (!tables.get(t)) tables.set(t, []);
  const me = await signIn(which, p);
  const id = await me.store.createJobLink({ userId: me.userId, company: "Skerrow Energy", roleTitle: "Forecaster", slug: `s${Math.random()}`, slugStyle: "clean", intro: "Hello.", picks: [{ exhbtId: me.ids[0]!, reason: "" }], listingText: "Forecaster. SQL.", listingUrl: null, ...changes });
  const link = async () => (await me.store.getJobLink(id))!;
  const page = async () => (await me.open()).jobPages.links.find((l) => l.id === id)!;
  const edit = async () => ({ picks: (await link()).picks, intro: "Hello." });
  return { me, id, link, page, edit };
}

for (const which of STORES) {
  test.describe(which, () => {
    test("the editor is handed the lines, whether the link has its advert and whether it is new; without the switch it is told nothing of them", async () => {
      const l = await withLink(which, { lines: STORED });
      expect(await l.page()).toMatchObject({ lines: STORED, forLines: { advert: true, young: true } });
      expect(JSON.stringify(await l.page())).not.toContain("Forecaster. SQL.");
      const none = await withLink(which, { listingText: null });
      expect(await none.page()).toMatchObject({ forLines: { advert: false } });
      expect(await none.page()).not.toHaveProperty("lines");
      set({ EXHBT_LINES: "off" });
      const off = await l.page();
      expect(off).not.toHaveProperty("lines");
      expect(off).not.toHaveProperty("forLines");
    });

    test("a save stores them as they may be kept, and one that brings none leaves what is stored", async () => {
      const l = await withLink(which, { lines: STORED });
      const sent = [card("Two\nrows.", { mine: true }), { nonsense: 1 }, { ...card("x".repeat(301)), from: "p" }, { ...card("Kept."), secret: "no" }] as unknown as JobCard[];
      expect(await saveJobLinkPage(l.id, { ...(await l.edit()), lines: sent })).toMatchObject({ ok: true });
      const kept = [{ ask: "asks for Two rows.", lines: [{ text: "Two rows." }], mine: true }, { ask: "asks for Kept.", lines: [{ text: "Kept." }] }];
      expect((await l.link()).lines).toEqual(kept);
      expect(await saveJobLinkPage(l.id, { ...(await l.edit()), intro: "Another." })).toMatchObject({ ok: true });
      expect(await l.link()).toMatchObject({ lines: kept, intro: "Another." });
      expect(await saveJobLinkPage(l.id, { ...(await l.edit()), lines: [] })).toMatchObject({ ok: true });
      expect((await l.link()).lines).toEqual([]);
    });

    test("a list nobody's editor sends is turned away whole, and Copy link stores the lines as it turns the link on", async () => {
      const l = await withLink(which, { lines: STORED, status: "off" });
      for (const lines of ["words", { 0: 1 }, Array(61).fill(card("One."))]) expect(await saveJobLinkPage(l.id, { ...(await l.edit()), intro: "Not this.", lines: lines as unknown as JobCard[] })).toMatchObject({ ok: false });
      expect(await l.link()).toMatchObject({ intro: "Hello.", lines: STORED });
      expect(await turnOnJobLink(l.id, { ...(await l.edit()), lines: [card("Mine.", { mine: true })] })).toMatchObject({ ok: true });
      expect(await l.link()).toMatchObject({ status: "live", lines: [card("Mine.", { mine: true })] });
    });

    test("with the switch off a save passes them over and leaves the stored ones", async () => {
      const l = await withLink(which, { lines: STORED });
      set({ EXHBT_LINES: "off" });
      expect(await saveJobLinkPage(l.id, { ...(await l.edit()), intro: "Another.", lines: [] })).toMatchObject({ ok: true });
      expect(await l.link()).toMatchObject({ intro: "Another.", lines: STORED });
    });

    test("they are in the download of somebody's data", async () => {
      const l = await withLink(which, { lines: STORED });
      expect(JSON.stringify(await l.me.store.exportUserData(l.me.userId))).toContain("Counted 900 visits.");
    });
  });
}

test("the editor sends the lines only when they aren't what it last knew the server to have", () => {
  const link = { id: "l", company: "", roleTitle: "", slug: "", status: "live", viewCount: 0, intro: "Hello", picks: [], reasons: {}, lines: STORED } as const;
  const open = jobDraftsOf([link as never]).l!;
  expect(open.lines).toEqual(STORED);
  const typed = { ...open, lines: [card("Typed."), STORED[1]!] };
  expect(editToSend({ ...open, intro: "New" }, open)).toEqual({ picks: [], intro: "New" });
  // A field emptied and not left yet, or a card in another object, is no change.
  expect(editToSend({ ...open, lines: structuredClone(open.lines!) }, open)).not.toHaveProperty("lines");
  expect(editToSend(typed, open)).toHaveProperty("lines", typed.lines);
  // Sent once and never answered: what the server has isn't known, so they go again.
  expect(editToSend(open, open, typed)).toHaveProperty("lines", open.lines);
  // Never written, or not this person's to see: nothing to send.
  expect(editToSend({ picks: [], intro: "" }, { picks: [], intro: "x" })).not.toHaveProperty("lines");
  expect(sameAsStored(open, typed)).toBe(false);
  expect(sameAsStored(open, { ...open, lines: structuredClone(open.lines!) })).toBe(true);
  expect(sameAsStored({ picks: [], intro: "" }, { picks: [], intro: "", lines: [] }), "another window has had an answer").toBe(false);
});
