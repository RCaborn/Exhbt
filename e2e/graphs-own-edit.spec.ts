import "../lib/graphs/forms/all";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { drawTile } from "../components/portfolio/tiles/tile-graph";
import type { TileProject, WallTheme } from "../components/portfolio/tiles/tile-ctx";
import { axesOf, canEditRows, cellText, gridCols, lookName, otherGraphs, pickable, pickedNow, pickOut, renamed, remade, rowsOf, standsOn, withCell, withoutRow, withRow, withRows, type GraphSection } from "../components/exhbt-editor/figures/graph/edit";
import { graphsFrom } from "../components/exhbt-editor/figures/graph/from-files";
import { NEW_THEMES } from "../lib/every-theme";
import { emptyDoc } from "../lib/exhbt/blocks";
import { checkGraph, checkGraphs, newGraphSection } from "../lib/graph-check";
import { isSaid } from "../lib/graph-recipe";
import { isForm } from "../lib/graphs/recipe";
import { homeProject } from "../lib/portfolio-home";
import { setting } from "../lib/tiles/fit";
import { bands, phone } from "../lib/tiles/lay";
import { FIXTURES, is } from "./graphs";

// The newer kinds of graph, each a module of its own: what a person can change on one, and what a tile makes of it.
// A change that is offered has to pass the check the server makes. No page is opened.

const all = (JSON.parse(readFileSync(join(FIXTURES, "own.json"), "utf8")) as { id: string; recipe: Checked["recipe"]; data: Checked["data"] }[]).map(({ id, recipe, data }) => {
  const c = checkGraph(recipe, data);
  if (!c.ok) throw new Error(`${id}: ${c.why}`);
  return { id: `${id} ${recipe.form}`, s: newGraphSection("graph-1", c, c.rows && { in: c.rows }, {}) as GraphSection };
});
const drawing = (s: GraphSection, w = 720) => figure({ recipe: { ...s.recipe!, data: undefined }, data: rowsOf(s.recipe) } as Checked, [w], { id: "g" }).html;
const open = all.filter(({ s }) => canEditRows(s.recipe));

test("every kind is one of the newer ones, and stays as it was when nothing is changed", async () => {
  expect(new Set(all.map(({ s }) => s.recipe!.form)).size).toBeGreaterThanOrEqual(12);
  for (const { id, s } of all) {
    is(`${id} is newer`, !isForm(s.recipe!.form));
    const m = remade(s, s.recipe!);
    is(`${id} passes`, m.ok, m.ok ? "" : m.why);
    if (m.ok) is(`${id} is the same`, JSON.stringify(m.section.recipe) === JSON.stringify(s.recipe));
    const doc = { ...emptyDoc(), sections: [s] };
    is(`${id} is kept by a save`, ((await checkGraphs(doc, doc, async () => null)).sections[0] as GraphSection).recipe !== undefined);
  }
});

test("the rows grid calls each column what the project calls it, and never by a name of the code's own", () => {
  for (const { id, s } of open) {
    const cols = gridCols(s.recipe!, rowsOf(s.recipe)!);
    is(`${id}: at least a name and what was measured`, cols.length > 1);
    is(`${id}: each has words`, cols.every((c) => /^[\p{Lu}\p{N}£$%“‘(]/u.test(c.name) && !/^(?:[abxy]\d?|e\d|x\d)$/i.test(c.name) && !/[_{}]/.test(c.name)), cols.map((c) => c.name).join(" | "));
    is(`${id}: no two alike`, new Set(cols.map((c) => c.name)).size === cols.length, cols.map((c) => c.name).join(" | "));
    is(`${id}: the kind has a name`, !!lookName(s.recipe!));
    is(`${id}: nothing else is offered`, otherGraphs(s).length === 0);
  }
});

test("a number changed in the rows changes the drawing, and every number in the words still comes from the rows", () => {
  test.setTimeout(300_000);
  const told: string[] = [];
  for (const { id, s } of open) {
    const r = s.recipe!, rows = rowsOf(r)!;
    let changed = false;
    for (const { col: c } of gridCols(r, rows).filter((q) => q.col.v)) {
      for (const i of [0, rows.rows - 1]) {
        const now = Number(cellText(c, i).replace(/,/g, "")), day = c.type === "date" ? new Date((c.v![i]! + 3) * 864e5).toISOString().slice(0, 10) : "";
        // A group is changed to the next one there is.
        const to = c.levels ? c.levels[((c.v![i] ?? 0) + 1) % c.levels.length]! : day || (Number.isFinite(now) ? Math.max(0, now + (c.dp ? 0.1 : 1)).toFixed(c.dp ?? 0) : "");
        if (!to) continue;
        const e = withCell(r, rows, c.name, i, to);
        if (!e.ok) continue;
        const m = withRows(s, e.recipe, e.rows);
        if (!m.ok) { told.push(`${id} ${c.name} ${i}: ${m.why}`); is(`${id}: a refusal says why`, m.why.length > 10); continue; }
        if (drawing(m.section) !== drawing(s)) changed = true;
        const again = checkGraph(m.section.recipe, rowsOf(m.section.recipe));
        is(`${id}: ${c.name} row ${i} set to ${to} passes the server's check`, again.ok, again.ok ? "" : again.why);
        is(`${id}: its numbers have to be looked at again`, !isSaid(m.section) || m.section.recipe!.facts.length === 0);
      }
    }
    is(`${id}: a change shows`, changed);
  }
  console.log(`refused, with the reason: ${told.length}`, told.slice(0, 12));
});

test("a row taken out or added, a name changed and a row picked out, each draws or says why not", () => {
  test.setTimeout(180_000);
  const no: string[] = [];
  for (const { id, s } of open) {
    const r = s.recipe!, rows = rowsOf(r)!;
    for (const [what, m] of [
      ["the last row out", withRows(s, r, withoutRow(rows, rows.rows - 1, r))],
      ["a row more", withRows(s, r, withRow(r, rows))],
    ] as const) {
      if (!m.ok) no.push(`${id}, ${what}: ${m.why}`);
      else is(`${id}: ${what} draws`, !/NaN|Infinity/.test(drawing(m.section) + drawing(m.section, 340)));
    }
    for (const a of axesOf(r)) {
      const m = remade(s, renamed(r, a.col, "Something else"));
      is(`${id}: ${a.name} can be called something else`, m.ok, m.ok ? "" : m.why);
    }
    const names = pickable(r);
    if (names.length) {
      const m = remade(s, pickOut(r, [names[0]!]));
      is(`${id}: ${names[0]} can be picked out`, m.ok, m.ok ? "" : m.why);
      if (m.ok) is(`${id}: and it is`, pickedNow(m.section.recipe!).join() === names[0], pickedNow(m.section.recipe!).join());
    }
  }
  console.log(`refused, with the reason: ${no.length}`, no);
});

test("a name typed over in a row is the name everywhere", () => {
  let tried = 0;
  for (const { id, s } of open) {
    const r = s.recipe!, rows = rowsOf(r)!, c = rows.cols.find((q) => q.levels && q.v && new Set(q.v).size === q.v.length);
    if (!c) continue;
    tried++;
    const e = withCell(r, rows, c.name, 0, "Zebra crossing");
    is(`${id}: taken`, e.ok, e.ok ? "" : e.why);
    if (!e.ok) continue;
    const m = withRows(s, e.recipe, e.rows);
    is(`${id}: passes`, m.ok, m.ok ? "" : m.why);
    if (m.ok) is(`${id}: cell says so`, cellText(rowsOf(m.section.recipe)!.cols.find((q) => q.name === c.name), 0) === "Zebra crossing");
  }
  expect(tried).toBeGreaterThan(3);
});

test("the numbers a person is asked about each say what they are and where they come from", () => {
  for (const { id, s } of all) {
    const list = standsOn(s.recipe!);
    is(`${id}: there is something to look at`, list.length > 0);
    is(`${id}: none is blank or a code's own name`, list.every((q) => !/undefined|NaN|\{[FS]/.test(JSON.stringify(q))), JSON.stringify(list).slice(0, 400));
  }
});

const work = { number: "2.6%", label: "error", result: "", title: "x", line: "", steps: ["a", "b", "c"] };
test("a tile draws each kind at every size: marks alone at Medium, and inside its box with words it can be read by", () => {
  test.setTimeout(300_000);
  for (const theme of NEW_THEMES as readonly WallTheme[])
    for (const { id, s } of all) {
      const tile = { project: homeProject("p", { ...emptyDoc(), title: "x" }, "#"), work, has: ["graph", "number", "words"], graph: { recipe: s.recipe } } as unknown as TileProject;
      for (const [size, wall] of [[2, [2, 2, 2]], [3, [3, 3]], [4, [4, 2]]] as [2 | 3 | 4, (2 | 3 | 4)[]][]) {
        const wide = bands(wall)[0]!, d = drawTile({ tile, size, wide, theme, type: setting(tile.work, { size, wide, phone: phone(wall)[0]!, shows: "graph" }, theme.id) });
        const at = `${id}, ${theme.id}, ${size}`;
        is(`${at}: drawn`, d?.views.map((v) => v.at).join() === (size === 2 ? "s,xl" : "s,m,l,xl"), d?.views.map((v) => v.at).join());
        for (const v of d!.views) {
          is(`${at}, ${v.at}: whole`, v.w > 0 && v.h > 0 && !/NaN|undefined|Infinity/.test(v.svg));
          if (size === 2) is(`${at}, ${v.at}: no words`, !/<text/.test(v.svg));
          const box = /viewBox="(\S+) (\S+) (\S+) (\S+)"/.exec(v.svg)!.slice(1).map(Number);
          is(`${at}, ${v.at}: not cut into`, box[0] === 0 && box[1] === 0, box.join(" "));
        }
        // An id names one shape on a page.
        const ids = d!.views.flatMap((v) => [...v.svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!));
        is(`${at}: no id twice`, new Set(ids).size === ids.length);
        for (const v of d!.views) is(`${at}, ${v.at}: every shape it uses is its own`, [...v.svg.matchAll(/(?:href="|url\()#([\w-]+)/g)].every((m) => v.svg.includes(`id="${m[1]}"`)));
      }
    }
});

test("every kind of file a person may pick is read, or its refusal is in words", async () => {
  const at = join(FIXTURES, "small"), drawn = new Set<string>();
  for (const f of readdirSync(at).filter((n) => !/\.(csv|md)$/.test(n))) {
    const got = await graphsFrom([{ name: f, bytes: new Uint8Array(readFileSync(join(at, f))) }]);
    is(`${f} ends in a graph or a question`, got.choices.length > 0 || !!got.question);
    if (got.choices.length) drawn.add(f.split(".").pop()!.toLowerCase());
  }
  console.log("graphs came from", [...drawn].sort().join(" "));
  for (const e of ["ods", "xls", "sav", "dta", "rds", "json", "mat"]) is(`one from .${e}`, drawn.has(e));
});

test("a branch can't be hung from itself, or from one under it: the reason is given, and the server's check comes back", () => {
  const { s } = open.find((q) => q.id === "220 tree")!, r = s.recipe!, rows = rowsOf(r)!;
  const name = rows.cols.find((c) => c.name === "name")!, up = rows.cols.find((c) => c.name === "up")!, fork = up.v!.findLast((v, i) => v !== null && up.v!.includes(name.v![i]!))!;
  const row = name.v!.indexOf(fork), child = up.v!.indexOf(fork);
  for (const to of [name.levels![fork]!, name.levels![name.v![child]!]!, "Nowhere"]) {
    const e = withCell(r, rows, "up", row, to);
    is(`${to} is refused in words`, !e.ok && /can't hang from|Nothing in the graph is called/.test(e.why), e.ok ? "" : e.why);
  }
  // Sent past the editor, as a stranger could, it is answered all the same.
  const bad = { ...rows, cols: rows.cols.map((c) => (c.name === "up" ? { ...c, v: c.v!.map((v, i) => (i === row ? name.v![child]! : v)) } : c)) };
  expect(typeof checkGraph(r, bad).ok).toBe("boolean");
});
