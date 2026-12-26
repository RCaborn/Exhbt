import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { canEditRows, cellText, otherGraphs, pickable, pickedNow, pickOut, placeOf, remade, renamed, rowsOf, standsOn, withCell, withoutRow, withRow, withRows, axesOf, type GraphSection } from "../components/exhbt-editor/figures/graph/edit";
import { FOUND_ASK } from "../lib/graphs";
import { graphsFrom } from "../components/exhbt-editor/figures/graph/from-files";
import { FOUND_QUESTION, putIn, retyped, storedOf, wordsOf } from "../components/exhbt-editor/figures/graph/words";
import { chartIssues } from "../lib/exhbt/charts";
import { emptyDoc, type ExhbtDoc } from "../lib/exhbt/blocks";
import { checkGraph, checkGraphs, newGraphSection } from "../lib/graph-check";
import { isSaid, sayRight, swapPair } from "../lib/graph-recipe";
import { FIXTURES, is } from "./graphs";

// Everything a person can change on a graph, tried on every graph kept from real write-ups. A change that is offered
// has to pass the check the server makes, because the server takes a recipe that fails it out without a word.
// No page is opened.

type Kept = { id: string; every?: Checked; plain?: Checked; questions: string[]; marked?: string[] };
// The rest of round five's, where this machine has them: E2E_GRAPHS_MORE=/path/to/kept.
const dirs = [join(FIXTURES, "kept"), process.env.E2E_GRAPHS_MORE ?? ""].filter((d) => d && existsSync(d));
const kept = dirs.flatMap((d) => readdirSync(d).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(join(d, f), "utf8")) as Kept));
const sectionOf = (g: Checked, more: Parameters<typeof newGraphSection>[3] = {}): GraphSection => {
  const c = checkGraph(g.recipe, g.data);
  if (!c.ok) throw new Error(c.why);
  return newGraphSection("graph-1", c, c.rows && { in: c.rows }, more);
};
/** Read with a file's worth of rows, which are checked beside their file (e2e/graphs-rows.spec.ts). */
const long = (g: Checked) => { const c = checkGraph(g.recipe, g.data); return c.ok && c.long; };
const all = kept.flatMap((k) => (["every", "plain"] as const).flatMap((w) => (k[w] ? [{ name: `${k.id} ${w}`, s: sectionOf(k[w]) }] : [])));
/** The graphs that stay inside the project: the rest are checked against a rows file. */
const inside = all.filter(({ s }) => !!rowsOf(s.recipe) && !long({ recipe: s.recipe!, data: rowsOf(s.recipe) } as Checked));
const one = (name: string) => all.find((q) => q.name === name)!.s;
const drawing = (s: GraphSection) => figure({ recipe: { ...s.recipe!, data: undefined }, data: rowsOf(s.recipe) } as Checked, [720], { id: "g" }).html;
const docOf = (s: GraphSection): ExhbtDoc => ({ ...emptyDoc(), sections: [s] });
/** What the project keeps after a save, by the check both stores make. */
const saved = async (s: GraphSection, before?: GraphSection) => (await checkGraphs(docOf(s), before && docOf(before), async () => null)).sections[0] as GraphSection;

test("a graph taken as it is comes back as it is", () => {
  expect(inside.length).toBeGreaterThan(50);
  for (const { name, s } of inside) {
    const m = remade(s, s.recipe!);
    is(`${name} passes`, m.ok, m.ok ? "" : m.why);
    if (m.ok) is(`${name} is the same`, JSON.stringify(m.section.recipe) === JSON.stringify(s.recipe) && m.section.twin === s.twin);
  }
});

test("a title reads as words, and goes back to the places its numbers are kept in", () => {
  for (const { name, s } of all)
    for (const t of [s.recipe!.title, s.recipe!.note ?? ""]) {
      const w = wordsOf(t, s.recipe!);
      is(`${name}: ${t}`, storedOf(w) === t && !/\{[FS]/.test(w.text), JSON.stringify(w));
    }
});

test("a number in the title can't be typed over, whichever way it is tried", () => {
  // "3% psyllium was {F3} softer" style: a number in the middle, with words on both sides.
  const w = { text: "Firmness fell 43% by day 3", tied: [{ id: "F3", from: 14, to: 17 }] };
  const type = (at: number, put: string, over = 0) => retyped(w, w.text.slice(0, at) + put + w.text.slice(at + over), at + put.length);
  // Inside it, joined on to it, and in its place.
  for (const [at, put, over] of [[15, "9", 0], [16, "x", 0], [17, "9", 0], [14, "1", 0], [14, "-", 0], [14, "£", 0], [17, ".5", 0], [14, "51%", 3], [14, "5", 1], [13, " 60%", 4]] as const) {
    const t = type(at, put, over);
    is(`"${put}" at ${at} over ${over} is refused`, !!t.refused && t.words === w, JSON.stringify(t.words));
  }
  // Words go in anywhere else, and the number moves with them.
  const t = type(9, "really ", 0);
  expect(t.words).toEqual({ text: "Firmness really fell 43% by day 3", tied: [{ id: "F3", from: 21, to: 24 }] });
  expect(storedOf(t.words)).toBe("Firmness really fell {F3} by day 3");
  // A word typed against it gets a space, and a full stop doesn't.
  expect(type(17, "s").words.text).toBe("Firmness fell 43% s by day 3");
  expect(type(17, ".").words.text).toBe("Firmness fell 43%. by day 3");
  // Backspace into it, or a word typed over it, takes all of it.
  const back = retyped(w, w.text.slice(0, 16) + w.text.slice(17), 16);
  expect(back.words).toEqual({ text: "Firmness fell  by day 3", tied: [] });
  expect(type(14, "a lot", 3).words).toEqual({ text: "Firmness fell a lot by day 3", tied: [] });
  // And it can be put back where the caret is.
  const again = putIn(back.words, "F3", "43%", back.caret);
  expect(storedOf(again.words)).toBe("Firmness fell {F3} by day 3");
  // Everything chosen and typed over is a new title.
  expect(retyped(w, "9", 1).words).toEqual({ text: "9", tied: [] });
  // A brace is only a brace.
  expect(storedOf({ text: "a {F9} b", tied: [] })).toBe("a F9 b");
});

test("each number is beside the place it was copied from, and one that isn't there says so", () => {
  for (const { name, s } of all) {
    const rows = rowsOf(s.recipe), list = standsOn(s.recipe!, rows, s.ask?.quotes);
    const used = new Set([s.recipe!.title, s.recipe!.note ?? ""].flatMap((t) => [...t.matchAll(/\{([FS]\d+)\}/g)].map((m) => m[1]!)));
    is(`${name} lists every number in its words`, [...used].every((id) => list.some((q) => q.id === id && q.said)));
    is(`${name} says where each is from`, list.every((q) => q.text && (q.from || q.what)), JSON.stringify(list.find((q) => !q.text || !(q.from || q.what))));
    // A graph that is only its rows and a line through them says no number, and its rows say where they are from.
    is(`${name} has a number, or none in its words`, list.length > 0 || !used.size);
    is(`${name} says where its rows are from`, placeOf(s.recipe!.from).length > 4);
    is(`${name} lists none twice`, new Set(list.map((q) => q.id)).size === list.length);
  }
  // A time is said as the graph says it, and a share says what it is a share of.
  const night = one("93 every"), hogs = standsOn(night.recipe!, rowsOf(night.recipe), night.ask?.quotes);
  expect(hogs.find((q) => q.text === "64%")).toMatchObject({ what: "107 of 166 clips in “Hedgehog”, before 00:00", from: "camera_log.csv" });
  expect(hogs.find((q) => q.text === "Midnight")).toMatchObject({ what: "00:00 on the clock" });
  for (const { name, s } of all) is(`${name}: no code's own words`, standsOn(s.recipe!, rowsOf(s.recipe), s.ask?.quotes).every((q) => !/T\d\d:\d\d|_|undefined|NaN|\{/.test(`${q.text} ${q.what}`)), JSON.stringify(standsOn(s.recipe!, rowsOf(s.recipe)).map((q) => q.what)));
  const bread = standsOn(one("49 plain").recipe!);
  expect(bread.slice(0, 3)).toEqual([
    { id: "F2", text: "15.6 N", what: "Firmness on day 3", from: "Sheet1 in bread_results.xlsx, row 3%", said: true },
    { id: "F3", text: "43%", what: "Worked out from 27.6 N and 15.6 N", from: "", said: true },
    { id: "F1", text: "27.6 N", what: "Firmness on day 3", from: "Sheet1 in bread_results.xlsx, row 0% (control)", said: true },
  ]);
  expect(bread).toHaveLength(6);
  // From the write-up: the sentence. With no sentence, it says it couldn't be found.
  const games = standsOn(one("97 plain").recipe!), s1 = games.find((q) => q.id === "S1")!;
  expect(s1.quoted).toBe(true);
  expect(s1.from).toContain("50 games each");
  const r = structuredClone(one("97 plain").recipe!);
  r.stated[0]!.quote = "";
  expect(standsOn(r).find((q) => q.id === "S1")).toMatchObject({ lost: true, from: "Not found in your files. Check it." });
  expect(standsOn(r, undefined, ["We played 50 games."]).find((q) => q.id === "S1")).toMatchObject({ quoted: true, from: "We played 50 games." });
});

test("picking out changes the drawing, passes the check, and leaves the yes as it was", async () => {
  let tried = 0;
  for (const { name, s: waiting } of inside) {
    const s = sayRight(waiting), names = pickable(s.recipe!);
    for (const pick of [[], ...names.slice(0, 3).map((n) => [n]), ...(names.length > 2 ? [names.slice(0, 2)] : [])]) {
      const m = remade(s, pickOut(s.recipe!, pick));
      is(`${name}: ${pick.join(" and ") || "nothing"} passes`, m.ok, m.ok ? "" : m.why);
      if (!m.ok) continue;
      tried++;
      is(`${name}: ${pick.join(" and ") || "nothing"} is what is picked out`, JSON.stringify(pickedNow(m.section.recipe!)) === JSON.stringify(pick));
      is(`${name}: the yes stands`, isSaid(m.section));
      is(`${name}: it draws`, drawing(m.section).includes("<svg"));
    }
  }
  expect(tried).toBeGreaterThan(80);
  const bread = one("49 plain"), on = (names: string[]) => { const m = remade(bread, pickOut(bread.recipe!, names)); return m.ok ? drawing(m.section) : ""; };
  expect(new Set([on([]), on(["1%"]), on(["2%"]), on(["1%", "2%"])]).size).toBe(4);
});

test("another graph is offered only when it passes and draws, and never the one already there", () => {
  const offered: string[] = [];
  for (const { name, s } of inside)
    for (const o of otherGraphs(s)) {
      const m = remade(s, o.recipe);
      offered.push(`${name}: ${o.name}`);
      is(`${name} as ${o.name} passes`, m.ok, m.ok ? "" : m.why);
      if (m.ok) is(`${name} as ${o.name} is another drawing`, drawing(m.section) !== drawing(s) && !/NaN|undefined/.test(drawing(m.section)));
      if (m.ok) is(`${name} as ${o.name} has a plain chart`, chartIssues(m.section.chart, "chart").length === 0);
    }
  console.log(offered.length, "offered on", new Set(offered.map((o) => o.split(":")[0])).size, "of", inside.length);
  expect(offered.length).toBeGreaterThan(20);
});

test("a changed cell changes the rows and the words that say it, and takes the yes away", async () => {
  let words = 0;
  const no: string[] = [];
  for (const { name, s: waiting } of inside) {
    const s = sayRight(waiting), r = s.recipe!, rows = rowsOf(r)!;
    if (!canEditRows(r)) continue;
    const y = rows.cols.find((c) => c.name === r.y[0]);
    if (!y || y.levels || y.type === "date" || !y.v) continue;
    const said = r.facts.find((f) => f.kind === "value" && f.cols[0] === y.name && [r.title, r.note ?? ""].some((t) => t.includes(`{${f.id}}`)));
    const i = said ? rows.cols.reduce((at, c) => (at >= 0 ? at : c.levels?.length ? c.v!.findIndex((v) => v !== null && said.where?.includes(c.levels![v]!)) : at), -1) : y.v.findIndex((v) => v !== null);
    const at = Math.max(0, i), was = cellText(y, at), next = was.replace(/\d+(?:\.\d+)?/, (q) => String(Number((Number(q) + (Number(q) >= 1 ? 1 : 0.1)).toFixed(3))));
    const e = withCell(r, rows, y.name, at, next);
    is(`${name}: the cell takes ${next}`, e.ok);
    if (!e.ok) continue;
    const m = withRows(s, e.recipe, e.rows);
    if (!m.ok) { no.push(`${name}: ${m.why}`); continue; }
    is(`${name}: the yes is gone`, !isSaid(m.section));
    // A cell typed another way than its column prints, "25:02" or "<0.1", keeps the way it is typed.
    const now = cellText(rowsOf(m.section.recipe)!.cols.find((c) => c.name === y.name), at);
    is(`${name}: the row has it`, now === next || Number(now) === Number(next), `${now} for ${next}`);
    const kept = await saved(m.section, s);
    is(`${name}: a save keeps it`, JSON.stringify(kept.recipe) === JSON.stringify(m.section.recipe), "the server took it out");
    const back = withCell(m.section.recipe!, rowsOf(m.section.recipe)!, y.name, at, was), undone = back.ok && withRows(m.section, back.recipe, back.rows);
    is(`${name}: typed back`, !!undone && undone.ok && wordsOf(undone.section.recipe!.title, undone.section.recipe!).text === wordsOf(r.title, r).text, JSON.stringify([!back.ok ? back.why : !undone || !undone.ok ? undone && undone.why : wordsOf(undone.section.recipe!.title, undone.section.recipe!).text, wordsOf(r.title, r).text]));
    if (wordsOf(m.section.recipe!.title, m.section.recipe!).text !== wordsOf(r.title, r).text) words++;
  }
  console.log("refused in words:", no);
  expect(words).toBeGreaterThan(5);
  expect(new Set(no).size).toBeLessThan(6);
});

test("rows can be added, named and taken away, and a name that is changed is changed everywhere", async () => {
  const s = one("49 plain"), r = s.recipe!, rows = rowsOf(r)!;
  const more = withRows(s, r, withRow(r, rows));
  expect(more.ok && rowsOf(more.section.recipe)!.cols[0]!.levels).toEqual(["0% (control)", "1%", "2%", "3%", "4%", "Row 6"]);
  const less = withRows(s, r, withoutRow(rows, 1));
  expect(less.ok && rowsOf(less.section.recipe)!.cols[0]!.levels).toEqual(["0% (control)", "2%", "3%", "4%"]);
  // The row the words are about can't go from under them.
  const gone = withRows(s, r, withoutRow(rows, 3));
  expect(gone.ok).toBe(false);
  const named = withCell(r, rows, "Psyllium level", 3, "Three per cent");
  if (!named.ok) throw new Error(named.why);
  const m = withRows(s, named.recipe, named.rows);
  if (!m.ok) throw new Error(m.why);
  expect(m.section.recipe).toMatchObject({ strongs: ["Three per cent", "0% (control)"], noteOn: "Psyllium level = Three per cent" });
  expect(m.section.recipe!.facts[1]!.where).toBe("Psyllium level = Three per cent");
  expect((await saved(m.section, s)).recipe).toEqual(m.section.recipe);
  expect(withCell(r, rows, "Psyllium level", 3, "4%").ok).toBe(false);
  expect(withCell(r, rows, "Firmness on day 3", 3, "soft")).toEqual({ ok: false, why: "Type a number." });
  // More decimals than the column had: the others print as they did.
  const fine = withCell(r, rows, "Firmness on day 3", 3, "15.65");
  expect(fine.ok && fine.rows.cols[1]).toMatchObject({ dp: 2, v: [2760, 2320, 1880, 1565, 1570] });
});

test("an axis has the name it is given, and the heading in the file when that is taken away", () => {
  for (const { name, s } of inside)
    for (const a of axesOf(s.recipe!)) {
      const m = remade(s, renamed(s.recipe!, a.col, "Something plain"));
      is(`${name}: ${a.label}`, m.ok && m.section.recipe!.names[a.col] === "Something plain", m.ok ? "" : m.why);
    }
  expect(renamed(one("49 plain").recipe!, "Firmness on day 3", " ").names["Firmness on day 3"]).toBe("Firmness on day 3");
});

test("a number typed into the words that nothing has is marked, and stops being marked when it goes", () => {
  const s = one("49 plain"), typed = remade(s, { ...s.recipe!, title: "3% psyllium won 71 times" });
  if (!typed.ok) throw new Error(typed.why);
  expect(typed.section.ask!.marked).toEqual(["71 times"]);
  const back = remade(typed.section, s.recipe!);
  expect(back.ok && back.section.ask!.marked).toEqual([]);
});

test("the pair changes places, and each keeps its own rows, chart and yes", async () => {
  const pair = kept.find((k) => k.every && k.plain && k.every.data!.rows < 200)!, a = sectionOf(pair.plain!), b = sectionOf(pair.every!);
  const s = sayRight({ ...a, other: b.recipe }), other = swapPair(s), m = remade(other, other.recipe!);
  if (!m.ok) throw new Error(m.why);
  expect(m.section.chart).toEqual(b.chart);
  expect(m.section.other).toEqual(s.recipe);
  expect(isSaid(m.section)).toBe(false);
  expect(await saved(m.section, s)).toEqual(m.section);
  expect(isSaid(swapPair(m.section))).toBe(true);
});

test("another file with the same columns gives the same graph with its own numbers, and any other a choice of up to three", async () => {
  const s = one("97 plain"), was = rowsOf(s.recipe)!, won = "Games won out of 50 against a test bot";
  const file = (wins: number[], heading = won) => ({ name: "depth testing 2.csv", bytes: new TextEncoder().encode(`Depth,${heading}\n${wins.map((w, i) => `Depth ${i + 1},${w}`).join("\n")}\n`) });
  const again = await graphsFrom([file([9, 23, 27, 41, 35, 50, 39])], s), same = again.choices[0]!;
  expect(same).toMatchObject({ id: "same", recipe: { title: s.recipe!.title, small: "names", strong: "Depth 6", from: { file: "depth testing 2.csv" } } });
  expect(same.recipe.facts[0]).toMatchObject({ value: 50, text: "50" });
  expect(same.rows!.cols.find((c) => c.name === won)!.v).toEqual([9, 23, 27, 41, 35, 50, 39]);
  expect(was.cols[1]!.v).toContain(48);
  expect(again.choices.length).toBeLessThanOrEqual(3);
  const other = await graphsFrom([file([9, 23, 27, 41, 35, 50, 39], "Minutes")], s);
  expect(other.choices.every((c) => c.id !== "same" && checkGraph(c.recipe, c.rows).ok)).toBe(true);
  expect(other.choices.length).toBeGreaterThan(0);
});

test("one sentence with its numbers gives a graph, and one with none is asked for them", async () => {
  const say = (t: string) => graphsFrom([{ name: "Your answer.txt", bytes: new TextEncoder().encode(t) }]);
  const got = await say("Average waits fell from 11 minutes to 4 minutes after the second till opened.");
  console.log(JSON.stringify(got.choices.map((c) => [c.recipe.form, c.recipe.title])), got.question);
  expect(got.choices.length).toBeGreaterThan(0);
  expect(FOUND_QUESTION).toBe(FOUND_ASK);
  const none = await say("People liked it more.");
  expect(none.choices).toEqual([]);
  expect(none.question).toBeTruthy();
});
