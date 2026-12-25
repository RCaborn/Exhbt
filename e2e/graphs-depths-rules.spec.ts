import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { build } from "esbuild";
import { letAsk, mayAsk, retitled, rowsOf, withoutRow, withRows, type GraphSection, type Made } from "../components/exhbt-editor/figures/graph/edit";
import { depthsOf } from "../components/graphs/depths";
import { drawGraph } from "../components/graphs/drawn";
import { luckWords } from "../components/graphs/luck-words";
import { liveDoc, publicDoc } from "../lib/exhbt/blocks";
import { themeById } from "../lib/every-theme";
import { luckForReaders, luckOffered, rightMark } from "../lib/graph-recipe";
import { asBig, dealt, dot, forReaders, handOf } from "../lib/graphs/luck";
import { saysOf } from "../lib/graphs/luck-says";
import { staged, stagedSection, withLuck, GROUPS, POINTS } from "./graphs-depths";
import { project } from "./graphs-reading";

/*
 * What the server hands over for "How it was done" and "Could it be luck?" (decision 0057), and who gets it. No page is opened.
 */

const theme = themeById("exhbt2")!;
const of = (id: string, apart?: true) => {
  const s = stagedSection(id, apart);
  return [s.recipe, s.recipe!.data && "in" in s.recipe!.data ? s.recipe!.data.in : undefined] as const;
};

test("readers are offered the question of luck where the engine says so, and nowhere else", () => {
  for (const shown of [true, false])
    for (const apart of [true, false, undefined]) {
      const luck = { ...staged[GROUPS]!.recipe.luck!, shown, apart };
      expect(luckOffered({ luck }), `${shown} ${apart}`).toBe(forReaders(luck));
      expect("luck" in luckForReaders({ luck }), `${shown} ${apart}`).toBe(forReaders(luck));
    }
  expect(luckOffered({}) || luckOffered()).toBe(false);
  const bare = { title: "x" };
  expect(luckForReaders(bare as { luck?: undefined })).toBe(bare);
});

test("a public copy has no trace of it until the student has said yes", () => {
  for (const make of [(d: ReturnType<typeof project>) => publicDoc(d), liveDoc]) {
    expect(JSON.stringify(make(project(stagedSection(GROUPS))))).not.toContain('"luck"');
    expect(JSON.stringify(make(project(stagedSection(GROUPS, true))))).toContain('"luck"');
  }
  expect(depthsOf(...of(GROUPS), theme)?.luck).toBeUndefined();
  expect(depthsOf(...of(GROUPS, true), theme)?.luck).toBeDefined();
  // Where a browser can't have the rows there is nothing to deal.
  expect(depthsOf(...of(GROUPS, true), theme, { rowsUrl: null })?.luck).toBeUndefined();
  // What only the student can answer isn't put to a reader.
  expect(depthsOf(...of(GROUPS, true), theme)!.luck).not.toHaveProperty("check");
  expect(depthsOf(...of(GROUPS, true), theme)!.luck).not.toHaveProperty("sure");
});

test("saying yes to luck leaves the graph's own yes as it was", () => {
  expect(rightMark(stagedSection(GROUPS, true).recipe!)).toBe(rightMark(stagedSection(GROUPS).recipe!));
});

test("the sentence the server makes is the count of the deals a browser makes", () => {
  expect(withLuck.length).toBeGreaterThan(8);
  for (const [id, { recipe, data }] of withLuck) {
    const says = saysOf({ recipe, data })!, d = dealt(handOf(recipe.luck!, JSON.parse(JSON.stringify(data)))!), big = d.dealt.filter((_, k) => asBig(d, k)).length;
    expect(says.found, id).toContain(big ? `In ${big.toLocaleString("en-GB")} of ${d.dealt.length.toLocaleString("en-GB")} ` : "None of ");
    for (const k of [0, 416, d.dealt.length - 1]) expect(says.press(k), id).toBe(dot(k, d.dealt[k]! * says.times, says.dp, says.unit));
  }
});

test("the pile's words answer in plain English, name what a dot is, and never speak of a deal", () => {
  for (const [id, g] of withLuck) {
    const { found, each, ask, sure, ...rest } = luckWords(g)!;
    // The engine's word for a try is a card player's, and an employer reads a business deal.
    expect(JSON.stringify([found, each, ask, sure, rest]), id).not.toMatch(/\bdeal(?:s|t|ing)?\b/i);
    expect(found, id).toMatch(/^Luck alone (?:rarely|hardly ever) does this\. (?:In [\d,]+|None|[\d,]+) of /);
    expect(found, id).not.toMatch(/\bprove|\bsignifican|\bp\b/i);
    // What a dot is, in the graph's own word for a row, which the engine's sentence for the student gives.
    expect(each, id).toMatch(/^Each dot is one of those [\d,]+ (?:tries|ways), not one (?!row\b)[a-z]/);
  }
});

test("a slope in the pile is the slope the graph gives", () => {
  const g = staged[POINTS]!, words = (t: string) => t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), says = luckWords(g)!;
  expect(says.real).toBe("\u22122.5\u00a0points");
  expect(says.scale).toContain("for every 10% more of private rent");
  expect(words(drawGraph(g.recipe, g.data, theme)!.html)).toContain("2.5 points lower for every 10");
});

test("the student is asked plain statements, and nothing with a not in it to tick", () => {
  const sure = (id: string) => luckWords(staged[id]!)!.sure;
  expect(sure(GROUPS)).toEqual([
    "Each run is separate from the rest: no one person, place or batch is behind more than one of the runs.",
    "The numbers for both groups were collected in the same way and over the same time.",
    "You chose to compare \u201cCache off\u201d with \u201cCache on\u201d before you saw the numbers.",
  ]);
  // Three groups, and the two furthest apart are compared: the student is told that this counts.
  expect(sure("207-plain*").at(-1)).toContain("and not because they came out furthest apart of the 3 groups.");
  // Where the rows are people, nobody is asked whether one person is behind more than one person.
  for (const [id, g] of withLuck) if (/person|child|pupil|player/.test(g.recipe.names.row ?? "")) expect(luckWords(g)!.sure[0], id).toMatch(/different p(?:erson|eople)\.$/);
});

/* ---------------- the student's yes, through edits ---------------- */

const ok = (m: Made) => {
  if (!m.ok) throw new Error(m.why);
  return m;
};
const start = (id = POINTS) => stagedSection(id) as GraphSection;
const title = (s: GraphSection, t: string) => ok(retitled(s, { ...s.recipe!, title: t }));
const lessRow = (s: GraphSection, row: number) => ok(withRows(s, s.recipe!, withoutRow(rowsOf(s.recipe)!, row, s.recipe!), (k) => (k === row ? -1 : k - +(k > row))));
const shown = (s: GraphSection) => s.recipe!.luck;

test("a yes given again after a row has gone stands through every later title and number", () => {
  const first = ok(letAsk(start(), true)).section, less = lessRow(first, 19);
  expect(shown(less.section)).toMatchObject({ shown: true });
  expect(shown(less.section)).not.toHaveProperty("apart");
  expect(less.told).toContain("There are more or fewer rows than when you said");
  let s = ok(letAsk(less.section, true)).section;
  const said = s.recipe!.title;
  for (const t of [`${said}s`, said, `${said}, by ward`, said]) {
    const m = title(s, t);
    expect(shown(m.section), t).toMatchObject({ shown: true, apart: true });
    expect(m.told ?? "", t).not.toContain("more or fewer rows");
    s = m.section;
  }
  // Another number in a row is still the same rows.
  const rows = rowsOf(s.recipe)!, y = rows.cols.find((c) => c.name === s.recipe!.luck!.b)!, cols = rows.cols.map((c) => (c === y ? { ...c, v: c.v!.map((v, i) => (i === 3 ? v! + 1 : v)) } : c));
  const cell = ok(withRows(s, s.recipe!, { ...rows, cols }));
  expect(shown(cell.section)).toMatchObject({ shown: true, apart: true });
  expect(cell.told ?? "").not.toContain("more or fewer rows");
  // And one row less takes it away again.
  expect(shown(lessRow(cell.section, 2).section)).not.toHaveProperty("apart");
});

test("a row taken out while the title claims nothing takes the yes with it", () => {
  const s = ok(letAsk(start(), true)).section, half = title(s, "Turnout").section;
  expect(shown(half)).toMatchObject({ shown: false });
  const less = lessRow(half, 19).section;
  expect(shown(less)).not.toHaveProperty("apart");
  const back = title(less, s.recipe!.title).section;
  expect(luckOffered(back.recipe!)).toBe(false);
  // The box is offered again, empty.
  expect(mayAsk(back.recipe!, rowsOf(back.recipe))).toMatchObject({ shown: true });
  expect(shown(ok(letAsk(back, true)).section)).toMatchObject({ shown: true, apart: true });
});

test("a title put right after the page was closed offers the question again, and only a press gives it", () => {
  const s = start(), claims = s.recipe!.title;
  // As it was saved: the title claimed nothing, and nothing remembers what it had been. Rows of its own keep this apart from the tests above.
  const saved = lessRow(lessRow(s, 5).section, 7).section, off = { ...saved, recipe: { ...saved.recipe!, title: "Turnout and private renting", luck: { ...saved.recipe!.luck!, shown: false, apart: true as const } } };
  expect(mayAsk(off.recipe, rowsOf(off.recipe))).toBeUndefined();
  expect(letAsk(off, true).ok).toBe(false);
  const m = title(off, claims);
  expect(luckOffered(m.section.recipe!)).toBe(false);
  expect(m.told).toContain("tick its box once more");
  expect(shown(ok(letAsk(m.section, true)).section)).toMatchObject({ shown: true, apart: true });
});

test("every stage has a line that fits, the last is the finished graph, and no graph has only one", () => {
  test.slow();
  let any = 0;
  for (const id of Object.keys(staged).filter((_, i) => i % 9 === 0))
    for (const line of [false, true]) {
      const how = depthsOf(...of(id), theme, { line })?.how;
      if (!how) continue;
      any++;
      expect(how.length, id).toBeGreaterThan(1);
      expect(how.at(-1)!.at, id).toBe("finding");
      for (const s of how) expect(s.says.length, `${id}: ${s.says}`).toBeLessThanOrEqual(100);
    }
  expect(any).toBeGreaterThan(50);
});

test("what a first press loads is 6 KB at most, zipped, with the sums in it", async () => {
  const made = await build({ entryPoints: ["components/graphs/depths-press.ts"], bundle: true, minify: true, write: false, format: "esm", target: "es2020", metafile: true });
  expect(gzipSync(made.outputFiles[0]!.contents).length).toBeLessThanOrEqual(6 * 1024);
  // The stages' own code, the forms and the words stay on the server.
  expect(Object.keys(made.metafile.inputs).sort()).toEqual(["components/graphs/depths-press.ts", "lib/graphs/luck.ts"]);
});
