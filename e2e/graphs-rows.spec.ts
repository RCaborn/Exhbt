import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Checked } from "../components/graphs/draw";
import { emptyDoc, ExhbtDocSchema, text, type ExhbtDoc } from "../lib/exhbt/blocks";
import type { Chart } from "../lib/exhbt/charts";
import { fileIdsIn } from "../lib/exhbt/doc-files";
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
/** Puts a graph in the project and saves it. */
async function put(s: Server, who: { userId: string; id: string }, n: string, sectionId = "graph-1") {
  const g = await sample(n), saved = await s.saveGraph(who.userId, who.id, sectionId, g.recipe, g.data);
  if (!saved.ok) throw new Error(saved.reason);
  expect(await s.store.saveExhbtDraft(who.id, who.userId, sent(project(saved.section)))).toBe(true);
  return saved.section;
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

      // Three replaced files are kept for an undo. The oldest goes after that, record and bytes, and the live one never does.
      const ids = [];
      for (let i = 0; i < 5; i++) ids.push(fileOf(await put(s, who, "06")));
      const left = (await s.store.listFiles(who.userId, who.id)).map((f) => f.id);
      expect(left).toContain(id);
      expect(left).toContain(ids[4]);
      expect(left).not.toContain(ids[0]);
      expect(s.kept(ids[0]!)).toBe(false);
      expect(left.length).toBeLessThanOrEqual(5);
      e = (await s.store.getExhbt(who.id))!;
      expect(fileOf(graphIn(e.doc))).toBe(ids[4]);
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
