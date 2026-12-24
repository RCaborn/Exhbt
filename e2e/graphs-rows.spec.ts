import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Checked } from "../components/graphs/draw";
import { emptyDoc, ExhbtDocSchema, graphsLeft, text, type ExhbtDoc } from "../lib/exhbt/blocks";
import type { Chart } from "../lib/exhbt/charts";
import { fileIdsIn } from "../lib/exhbt/doc-files";
import { isSaid, sayRight, swapPair } from "../lib/graph-recipe";
import { choose, readAll, settle } from "../lib/graphs";
import { DEFAULT_THEME } from "../lib/portfolio-themes";
import { asShown } from "./fixtures/graphs/cases/shown";
import { dirs, filesOf, FIXTURES } from "./graphs";
import { asStored, calls, failing, on, STORES, tables, type Server } from "./graphs-stores";

// Where a graph's rows are kept (decision 0046, "How one is kept"): up to 400 inside the project, more in one
// private file of the project's. Each test runs on both stores, the Supabase one over the stand-in in
// graphs-stores.ts. No page is opened.

test.describe.configure({ mode: "serial" });

const answers = JSON.parse(readFileSync(join(FIXTURES, "haiku-answers.json"), "utf8")) as Record<string, unknown>;
const made = new Map<string, Checked>();
async function sample(n: string): Promise<Checked> {
  if (!made.has(n)) {
    const m = settle(await readAll(filesOf(dirs().find((q) => q.startsWith(n))!)));
    made.set(n, choose(m, asShown(n, m, answers[n])).graph!);
  }
  return structuredClone(made.get(n)!);
}
type Section = ExhbtDoc["sections"][number];
type GraphSection = Extract<Section, { kind: "graph" }>;
const project = (...sections: Section[]): ExhbtDoc => ({ ...emptyDoc(), title: "Does a cache help?", gap: text("Why it matters"), sections });
/** As a browser sends it: JSON, read by the same schema the save reads it with. */
const sent = (d: ExhbtDoc) => ExhbtDocSchema.parse(JSON.parse(JSON.stringify(d))) as ExhbtDoc;

let person = 0;
/** A new person with one empty project, on this store. */
async function start(s: Server) {
  const userId = `dev-rows${++person}@example.com`;
  return { userId, id: await s.store.createExhbt(userId, emptyDoc()) };
}
/** Puts a graph the person has said is right in the project, and saves it. */
async function put(s: Server, who: { userId: string; id: string }, n: string, sectionId = "graph-1") {
  const g = await sample(n), saved = await s.saveGraph(who.userId, who.id, sectionId, g.recipe, g.data);
  if (!saved.ok) throw new Error(saved.reason);
  const section = sayRight(saved.section);
  expect(await s.store.saveExhbtDraft(who.id, who.userId, sent(project(section)))).toBe(true);
  return section;
}
const graphIn = (d: ExhbtDoc | null | undefined) => d?.sections.find((q) => q.kind === "graph") as GraphSection;
const fileOf = (q: GraphSection) => (q.recipe?.data && "file" in q.recipe.data ? q.recipe.data.file : "");

const was = { ...process.env };
test.afterAll(() => {
  for (const k of ["EXHBT_GRAPHS", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) {
    if (was[k] === undefined) delete process.env[k];
    else process.env[k] = was[k];
  }
});
test.beforeEach(() => {
  process.env.EXHBT_GRAPHS = "on";
  failing.upload = false;
});

for (const which of STORES) {
  test.describe(`${which} store`, () => {
    test("up to 400 rows are kept in the project, more in one private file", async () => {
      const s = on(which), who = await start(s);
      await put(s, who, "03");
      let kept = graphIn((await s.store.getExhbt(who.id))!.doc);
      expect(kept.recipe!.data).toMatchObject({ in: { rows: 30 } });
      expect(kept.recipe!.sketch!.strong.length).toBeGreaterThan(5);
      expect(await s.store.listFiles(who.userId)).toEqual([]);

      const section = await put(s, who, "06"), id = fileOf(section);
      kept = graphIn((await s.store.getExhbt(who.id))!.doc);
      expect(kept.recipe!.data).toEqual({ file: id, rows: 4986 });
      expect(JSON.stringify(kept).length).toBeLessThan(6_000);
      const [file, ...more] = await s.store.listFiles(who.userId, who.id);
      expect(more).toEqual([]);
      expect(file).toMatchObject({ id, userId: who.userId, bucket: "evidence", kind: "evidence", mime: "application/json" });
      expect(file!.path.startsWith(`${who.userId}/`)).toBe(true);
      expect(file!.bytes).toBeLessThanOrEqual(128_000);
      expect(await s.store.getGraphRows(id, who.userId, who.id)).toEqual((await sample("06")).data);

      // An autosave of the same graph reads no file and works nothing out again: one look at the project, one write.
      const before = structuredClone(kept), doc = (await s.store.getExhbt(who.id))!.doc;
      calls.length = 0;
      await s.store.saveExhbtDraft(who.id, who.userId, sent({ ...doc, title: "Another title" }));
      if (which === "supabase") expect(calls).toEqual(["exhbt_files select", "exhbts select", "exhbts update"]);
      expect(graphIn((await s.store.getExhbt(who.id))!.doc)).toEqual(before);
      // And a project with no such graph saves in the one write it always did.
      calls.length = 0;
      await s.store.saveExhbtDraft(who.id, who.userId, sent(project({ id: "graph-1", kind: "graph", chart: before.chart })));
      if (which === "supabase") expect(calls).toEqual(["exhbts update"]);
    });

    test("the file counts against the plan's storage, and a full plan or a failed write leaves nothing behind", async () => {
      const s = on(which), who = await start(s), g = await sample("06");
      await put(s, who, "06");
      const bytes = (await s.store.listFiles(who.userId))[0]!.bytes;
      expect(bytes).toBeGreaterThan(20_000);
      expect(await s.store.storageBytesUsed(who.userId)).toBe(bytes);

      const full = await start(s);
      await s.store.createFile({ id: crypto.randomUUID(), userId: full.userId, bucket: "evidence", path: `${full.userId}/a/b.pdf`, mime: "application/pdf", bytes: 25 * 1024 * 1024 - 1000, kind: "evidence" });
      expect(await s.saveGraph(full.userId, full.id, "graph-1", g.recipe, g.data)).toMatchObject({ ok: false, status: 413 });
      expect((await s.store.listFiles(full.userId)).length).toBe(1);
      // A small graph needs no file, so it still goes in.
      expect((await s.saveGraph(full.userId, full.id, "graph-1", (await sample("03")).recipe, (await sample("03")).data)).ok).toBe(true);

      if (which === "supabase") {
        const other = await start(s);
        failing.upload = true;
        expect(await s.saveGraph(other.userId, other.id, "graph-1", g.recipe, g.data)).toMatchObject({ ok: false, status: 502 });
        expect(await s.store.listFiles(other.userId)).toEqual([]);
      }
    });

    test("publishing copies the recipe and keeps its rows for as long as the live page uses them", async () => {
      const s = on(which), who = await start(s), section = await put(s, who, "06"), id = fileOf(section);
      expect(await s.store.publishExhbt(who.id, who.userId, "cache")).toBe(true);
      let e = (await s.store.getExhbt(who.id))!;
      expect(fileOf(graphIn(e.published))).toBe(id);
      expect(graphIn(e.published)).not.toHaveProperty("twin");

      // Taken out of the working copy, the live page still has its rows, however many times the project is saved.
      await s.store.saveExhbtDraft(who.id, who.userId, sent(project({ id: "graph-1", kind: "graph", chart: section.chart })));
      const live = await s.graphToDraw(graphIn(e.published), { id: who.id, userId: who.userId }, DEFAULT_THEME);
      expect(live.kind).toBe("graph");
      expect(s.kept(id)).toBe(true);

      // Eight unused files are kept: two graphs with their pairs, and an undo. The oldest goes after that, record and bytes, and the live one never does.
      const ids = [];
      for (let i = 0; i < 10; i++) ids.push(fileOf(await put(s, who, "06")));
      const left = (await s.store.listFiles(who.userId, who.id)).map((f) => f.id);
      expect(left).toContain(id);
      expect(left).toContain(ids[9]);
      expect(left).not.toContain(ids[0]);
      expect(s.kept(ids[0]!)).toBe(false);
      expect(left.length).toBeLessThanOrEqual(10);
      e = (await s.store.getExhbt(who.id))!;
      expect(fileOf(graphIn(e.doc))).toBe(ids[9]);
    });

    test("protecting a graph's numbers deletes its rows, and nothing of them is left in either copy", async () => {
      const s = on(which);
      for (const n of ["06", "03"]) {
        const who = await start(s), section = await put(s, who, n), id = fileOf(section), names = (await sample(n)).data!.cols.map((c) => c.name);
        expect(await s.store.publishExhbt(who.id, who.userId, "cache")).toBe(true);
        const hidden = { ...section, chart: { ...section.chart, protect: "index" } as Chart };
        await s.store.saveExhbtDraft(who.id, who.userId, sent(project(hidden)));
        // The live page is still the old one, so its rows stay until it is published again.
        if (id) expect(s.kept(id)).toBe(true);
        expect(await s.store.publishExhbt(who.id, who.userId, "cache")).toBe(true);
        const both = JSON.stringify(s.raw(who.id));
        expect(both).toContain("published");
        for (const name of [...names, "recipe", "requests.csv", "cube_results.csv", id || "graph-rows"]) expect(both, `${n} ${name}`).not.toContain(`"${name}"`);
        expect(await s.store.listFiles(who.userId)).toEqual([]);
        if (id) expect(s.kept(id)).toBe(false);
        expect((await s.graphToDraw(hidden, { id: who.id, userId: who.userId }, DEFAULT_THEME)).kind).toBe("chart");
      }

      // Never published: the rows go with the save itself.
      const who = await start(s), section = await put(s, who, "06");
      await s.store.saveExhbtDraft(who.id, who.userId, sent(project({ ...section, chart: { ...section.chart, protect: "index" } as Chart })));
      expect(await s.store.listFiles(who.userId)).toEqual([]);
      expect(s.kept(fileOf(section))).toBe(false);

      // The title code wrote has the real figures in it, so it gives way. A page left open goes on sending the old one,
      // after the rows are gone and with the switch off, and it still isn't kept. A title someone typed is theirs.
      expect(section.chart.title).toMatch(/\d/);
      const hide = (title: string) => ({ ...section, chart: { ...section.chart, title, protect: "index" } as Chart });
      const titleKept = async (title: string) => {
        await s.store.saveExhbtDraft(who.id, who.userId, sent(project(hide(title))));
        return graphIn((await s.store.getExhbt(who.id))!.doc).chart.title;
      };
      delete process.env.EXHBT_GRAPHS;
      for (let i = 0; i < 2; i++) expect(await titleKept(section.chart.title)).toBe("Response time");
      expect(await titleKept("Four times faster")).toBe("Four times faster");
    });

    test("the rows go with the project, and with the account", async () => {
      const s = on(which), who = await start(s), other = await s.store.createExhbt(who.userId, emptyDoc());
      const a = fileOf(await put(s, who, "06")), b = fileOf(await put(s, { ...who, id: other }, "06"));
      expect(await s.deleteExhbtWithFiles(who.userId, who.id)).toBe(true);
      expect(s.kept(a)).toBe(false);
      expect((await s.store.listFiles(who.userId)).map((f) => f.id)).toEqual([b]);
      expect(s.kept(b)).toBe(true);
      await s.deleteAllFiles(who.userId);
      expect(s.kept(b)).toBe(false);
      if (which === "memory") {
        await s.store.deleteUserData(who.userId);
        expect(await s.store.listFiles(who.userId)).toEqual([]);
      }
    });

    test("a rows file is read only as its own project's, and nothing else is read as one", async () => {
      const s = on(which), who = await start(s), section = await put(s, who, "06"), id = fileOf(section);
      const thief = await start(s), second = { ...who, id: await s.store.createExhbt(who.userId, emptyDoc()) };
      for (const p of [thief, second]) {
        await s.store.saveExhbtDraft(p.id, p.userId, sent(project(section)));
        const kept = graphIn((await s.store.getExhbt(p.id))!.doc);
        expect(kept).toEqual(JSON.parse(JSON.stringify({ id: section.id, kind: "graph", chart: section.chart })));
        expect(await s.store.getGraphRows(id, p.userId, p.id)).toBeNull();
        expect((await s.graphToDraw(section, p, DEFAULT_THEME)).kind).toBe("chart");
      }
      // A file the person uploaded, whatever it is called.
      const csv = crypto.randomUUID();
      await s.store.createFile({ id: csv, userId: who.userId, bucket: "evidence", path: `${who.userId}/${csv}/graph-rows.json`, mime: "text/csv", bytes: 10, kind: "evidence", exhbtId: who.id });
      expect(s.storedType("graph-rows.json", "application/json", "evidence")).toBeNull();
      expect(await s.store.getGraphRows(csv, who.userId, who.id)).toBeNull();
      expect(await s.store.getGraphRows("not-a-uuid", who.userId, who.id)).toBeNull();
      // Teammates are never given one, and neither is a project being made.
      const [rows] = (await s.store.listFiles(who.userId, who.id)).filter((f) => f.id === id);
      expect(s.isGraphRowsFile(rows!)).toBe(true);
      expect(s.isDraftHelperFile(rows!)).toBe(true);
      expect((await s.teamFilesFor(who.userId, who.id)).map((f) => f.id)).toEqual([csv]);
      const made2 = await s.store.createExhbt(who.userId, project(section));
      expect(graphIn((await s.store.getExhbt(made2))!.doc)).not.toHaveProperty("recipe");
    });

    test("the other graph of a pair is kept for its owner, and leaves with the project", async () => {
      const s = on(which), who = await start(s), a = await sample("03"), b = await sample("06"), shownFile = (q: GraphSection) => (q.other?.data && "file" in q.other.data ? q.other.data.file : "");
      const ask = { questions: ["Is 40 the strength it had to reach?"], marked: ["cured in water"] };
      const saved = await s.saveGraph(who.userId, who.id, "graph-1", a.recipe, a.data, { other: b.recipe, otherRows: b.data, ask });
      if (!saved.ok) throw new Error(saved.reason);
      const id = shownFile(saved.section);
      expect(saved.section).toMatchObject({ said: "", ask: { questions: ask.questions, marked: expect.arrayContaining(ask.marked) }, other: { data: { rows: 4986 } } });
      await s.store.saveExhbtDraft(who.id, who.userId, sent(project(sayRight(saved.section))));
      const kept = graphIn((await s.store.getExhbt(who.id))!.doc);
      expect(shownFile(kept)).toBe(id);
      expect((await s.store.getGraphRows(id, who.userId, who.id))!.rows).toBe(4986);

      // Published, a visitor gets the graph on show and nothing else, and its rows stay for the owner.
      expect(await s.store.publishExhbt(who.id, who.userId, "pair")).toBe(true);
      const live = JSON.stringify(s.raw(who.id).published), out = JSON.stringify((await s.store.getExhbt(who.id))!.published);
      for (const w of [id, "requests.csv", "strength it had to reach", "cured in water", '"said"', '"ask"', '"other"']) for (const copy of [live, out]) expect(copy, w).not.toContain(w);
      for (let i = 0; i < 5; i++) {
        const next = await s.saveGraph(who.userId, who.id, "graph-2", b.recipe, b.data);
        await s.store.saveExhbtDraft(who.id, who.userId, sent(project(kept, ...(next.ok ? [next.section] : []))));
      }
      expect(s.kept(id)).toBe(true);

      // The two change places: the one in a file is on show, checked against its file, and nobody has said it is right.
      await s.store.saveExhbtDraft(who.id, who.userId, sent(project(swapPair(kept))));
      const swapped = graphIn((await s.store.getExhbt(who.id))!.doc);
      expect(fileOf(swapped)).toBe(id);
      expect(swapped.other!.data).toMatchObject({ in: { rows: 30 } });
      expect(isSaid(swapped)).toBe(false);
      // The address that keeps a graph takes it from the same file, and writes no other.
      const files = (await s.store.listFiles(who.userId, who.id)).length, again = await s.saveGraph(who.userId, who.id, "graph-1", swapped.recipe, undefined, { other: swapped.other });
      expect(again.ok && fileOf(again.section)).toBe(id);
      expect((await s.store.listFiles(who.userId, who.id)).length).toBe(files);

      // The limits are the same: one the rows don't bear out comes back without it, and so does one the plan has no room for.
      const lie = structuredClone(a.recipe);
      Object.assign(lie.facts[0]!, { value: 60, text: "60.0 N/mm²" });
      const lied = await s.saveGraph(who.userId, who.id, "graph-1", b.recipe, b.data, { other: lie, otherRows: a.data });
      expect(lied.ok && "other" in lied.section).toBe(false);
      failing.upload = which === "supabase";
      if (failing.upload) expect(await s.saveGraph(who.userId, who.id, "graph-1", a.recipe, a.data, { other: b.recipe, otherRows: b.data })).toMatchObject({ ok: true, section: { recipe: {} } });
      failing.upload = false;

      // Protecting takes it and its file, and so does deleting the project.
      const hide = await start(s), more = await s.saveGraph(hide.userId, hide.id, "graph-1", a.recipe, a.data, { other: b.recipe, otherRows: b.data, ask });
      if (!more.ok) throw new Error(more.reason);
      await s.store.saveExhbtDraft(hide.id, hide.userId, sent(project(more.section)));
      await s.store.saveExhbtDraft(hide.id, hide.userId, sent(project({ ...more.section, chart: { ...more.section.chart, protect: "index" } as Chart })));
      expect(Object.keys(graphIn((await s.store.getExhbt(hide.id))!.doc)).sort()).toEqual(["chart", "id", "kind", "said", "twin"]);
      expect(s.kept(shownFile(more.section))).toBe(false);
      expect(await s.deleteExhbtWithFiles(who.userId, who.id)).toBe(true);
      expect(await s.store.listFiles(who.userId)).toEqual([]);
      expect(s.kept(id)).toBe(false);
    });

    test("a graph nobody has said is right is on no visitor's page, on the way in or on the way out", async () => {
      const s = on(which), who = await start(s), a = await sample("03"), findings: Section = { id: "findings", kind: "findings", items: [text("It helped.")] };
      const saved = await s.saveGraph(who.userId, who.id, "graph-1", a.recipe, a.data, { ask: { questions: [], marked: [], quotes: ["I made 45 cubes, nine for each mix."] } });
      if (!saved.ok) throw new Error(saved.reason);
      const live = async () => (await s.store.getExhbt(who.id))!.published!, save = (q: Section) => s.store.saveExhbtDraft(who.id, who.userId, sent(project(findings, q)));
      await save(saved.section);
      expect(await s.store.publishExhbt(who.id, who.userId, "cubes")).toBe(true);
      // Exactly the project it would be if the graph had never been made.
      const never = await start(s);
      await s.store.saveExhbtDraft(never.id, never.userId, sent(project(findings)));
      await s.store.publishExhbt(never.id, never.userId, "cubes");
      expect(await live()).toEqual((await s.store.getExhbt(never.id))!.published);
      expect(JSON.stringify(s.raw(who.id).published)).toBe(JSON.stringify(s.raw(never.id).published));
      expect(graphsLeft((await s.store.getExhbt(who.id))!.doc)).toHaveLength(1);

      // The yes, and it is there. Retyped after that, the page keeps the graph that was said to be right until the new one is.
      await save(sayRight(saved.section));
      await s.store.publishExhbt(who.id, who.userId, "cubes");
      expect(graphIn(await live()).recipe!.title).toBe(a.recipe.title);
      await save({ ...sayRight(saved.section), recipe: { ...saved.section.recipe!, title: "Glass costs strength" } });
      expect(graphIn(await live()).recipe!.title).toBe(a.recipe.title);
      await s.store.publishExhbt(who.id, who.userId, "cubes");
      expect(graphIn(await live())).toBeUndefined();

      // A published copy some other hand wrote, with the graph still in it: it doesn't come out.
      const stored = which === "supabase" ? tables.get("exhbts")!.find((q) => q.id === who.id)! : null, wrong = asStored(project(findings, saved.section));
      if (stored) stored.published_blocks = wrong;
      else s.putCopies(who.id, { doc: wrong, published: wrong });
      expect(graphIn(await live())).toBeUndefined();
      const said = asStored(project(findings, { ...sayRight(saved.section), ask: { questions: ["Is it?"], marked: [] } }));
      if (stored) stored.published_blocks = said;
      else s.putCopies(who.id, { doc: said, published: said });
      expect(Object.keys(graphIn(await live())).sort()).toEqual(["chart", "id", "kind", "recipe", "twin"]);
    });

    test("a waiting graph that loses its recipe leaves a chart that waits for the same yes", async () => {
      const s = on(which), who = await start(s), g = await sample("06"), saved = await s.saveGraph(who.userId, who.id, "graph-1", g.recipe, g.data);
      if (!saved.ok) throw new Error(saved.reason);
      const save = async (q: Section) => {
        await s.store.saveExhbtDraft(who.id, who.userId, sent(project(q)));
        return graphIn((await s.store.getExhbt(who.id))!.doc);
      };
      const live = async () => {
        await s.store.publishExhbt(who.id, who.userId, `waits-${person}`);
        return graphIn((await s.store.getExhbt(who.id))!.published);
      };
      const { section } = saved, waiting = await save(section);
      expect(isSaid(waiting)).toBe(false);
      // Protect, which deletes the rows, then Undo.
      const shut = await save({ ...section, chart: { ...section.chart, protect: "change" } } as Section);
      expect([shut.recipe, shut.said]).toEqual([undefined, ""]);
      const undone = await save(section);
      expect([undone.recipe, undone.said]).toEqual([undefined, ""]);
      expect(graphsLeft(project(undone))).toHaveLength(1);
      expect(await live()).toBeUndefined();
      // Taking the protection off by itself says nothing about the numbers either.
      expect(isSaid(await save({ ...shut, chart: { ...shut.chart, protect: undefined } } as Section))).toBe(false);
      // The yes, or the person's own hand on the chart, puts it on the page with nothing of the wait left on it.
      await save(sayRight(undone));
      expect(Object.keys((await live())!).sort()).toEqual(["chart", "id", "kind"]);
      await save(undone);
      expect(await live()).toBeUndefined();
      const typed = await save({ ...undone, chart: { ...undone.chart, title: "My own title" } } as Section);
      expect(Object.keys(typed).sort()).toEqual(["chart", "id", "kind"]);
      expect((await live())!.chart.title).toBe("My own title");
      // One a later release wrote, which this copy can't read, waits or doesn't as it did there.
      const later = { ...section.recipe!, form: "ribbons" } as unknown as typeof section.recipe;
      expect(graphIn(sent(project({ ...section, recipe: later })))).toMatchObject({ said: "" });
      expect(graphIn(sent(project(sayRight({ ...section, recipe: later })))).said).toBeUndefined();
    });

    test("two long graphs with their pairs are both kept by the first save", async () => {
      const s = on(which), who = await start(s), g = await sample("06"), made: Section[] = [];
      for (const id of ["graph-1", "graph-2"]) {
        const saved = await s.saveGraph(who.userId, who.id, id, g.recipe, g.data, { other: g.recipe, otherRows: g.data });
        if (!saved.ok) throw new Error(saved.reason);
        made.push(sayRight(saved.section));
      }
      await s.store.saveExhbtDraft(who.id, who.userId, sent(project(...made)));
      const { sections } = (await s.store.getExhbt(who.id))!.doc;
      for (const q of sections) if (q.kind === "graph") expect([!!q.recipe, !!q.other, isSaid(q)]).toEqual([true, true, true]);
    });

    test("one function gives a page what to draw", async () => {
      const s = on(which), who = await start(s), at = { id: who.id, userId: who.userId };
      const small = await put(s, who, "03"), a = await s.graphToDraw(small, at, DEFAULT_THEME);
      if (a.kind !== "graph") throw new Error("no graph");
      expect(a.rows!.rows).toBe(30);
      expect(a.rowsUrl).toBeNull();
      expect(a.html).toContain(`id="${a.id}"`);

      const long = await put(s, who, "06"), b = await s.graphToDraw(asStored(long), at, DEFAULT_THEME);
      if (b.kind !== "graph") throw new Error("no graph");
      expect(b.rows).toBeNull();
      expect(b.rowsUrl).toContain(fileOf(long));
      expect(b.recipe.data).toBeUndefined();
      expect(b.html.length).toBeLessThan(60_000);
      // Read again, it comes from memory: only its link is asked for.
      calls.length = 0;
      await s.graphToDraw(asStored(long), at, DEFAULT_THEME);
      if (which === "supabase") expect(calls).toEqual(["exhbt_files select"]);

      // Today's chart for everything else, and never an error.
      const plain = { id: "graph-1", kind: "graph" as const, chart: small.chart };
      expect(await s.graphToDraw(plain, at, DEFAULT_THEME)).toEqual({ kind: "chart", chart: small.chart });
      const lie = structuredClone(small);
      Object.assign(lie.recipe!.facts[0]!, { value: 60, text: "60.0 N/mm²" });
      const error = console.error;
      console.error = () => {};
      expect((await s.graphToDraw(lie, at, DEFAULT_THEME)).kind).toBe("chart");
      expect((await s.graphToDraw({ ...long, recipe: { ...long.recipe!, data: { file: crypto.randomUUID(), rows: 9 } } }, at, DEFAULT_THEME)).kind).toBe("chart");
      expect((await s.graphToDraw({ ...small, recipe: { v: 1 } as never }, at, DEFAULT_THEME)).kind).toBe("chart");
      console.error = error;
    });

    test("with the switch off, no recipe gets into a project that has none, and one that has them can be edited", async () => {
      const s = on(which), who = await start(s), section = await put(s, who, "03");
      delete process.env.EXHBT_GRAPHS;
      const fresh = await start(s);
      await s.store.saveExhbtDraft(fresh.id, fresh.userId, sent(project(section)));
      expect(graphIn((await s.store.getExhbt(fresh.id))!.doc)).toEqual(JSON.parse(JSON.stringify({ id: section.id, kind: "graph", chart: section.chart })));
      const made2 = await s.store.createExhbt(who.userId, sent(project(section)));
      expect(graphIn((await s.store.getExhbt(made2))!.doc)).not.toHaveProperty("recipe");

      await s.store.saveExhbtDraft(who.id, who.userId, sent(project({ ...section, recipe: { ...section.recipe!, title: "Glass costs strength" } })));
      const kept = graphIn((await s.store.getExhbt(who.id))!.doc);
      expect(kept.recipe!.title).toBe("Glass costs strength");
      expect((await s.graphToDraw(kept, { id: who.id, userId: who.userId }, DEFAULT_THEME)).kind).toBe("graph");
    });
  });
}

test("nothing of a graph is written where the database couldn't hold it", async () => {
  const s = on("supabase"), who = await start(s), g = await sample("03");
  const saved = await s.saveGraph(who.userId, who.id, "graph-1", { ...g.recipe, title: "Half \uD800" }, g.data);
  expect(saved).toMatchObject({ ok: false, status: 422 });
  expect(tables.get("exhbts")!.length).toBeGreaterThan(0);
  expect(fileIdsIn((await s.store.getExhbt(who.id))!.doc)).toEqual([]);
});
