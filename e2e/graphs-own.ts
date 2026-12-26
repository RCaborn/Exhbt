import type { Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { numbers } from "../components/graphs/numbers";
import { canEditRows, cellIn, cellText, gridCols, rowMore, rowOut, rowsOf, type GraphSection, type Made } from "../components/exhbt-editor/figures/graph/edit";
import { chartIssues } from "../lib/exhbt/charts";
import { checkGraph, newGraphSection } from "../lib/graph-check";
import "../lib/graphs/forms/all";

/**
 * What the site does with a graph in a form that is a module of its own (lib/graphs/forms): the server keeps it as it was made, with a
 * plain chart the app can print and the table behind "See the numbers", and refuses it once one of its numbers is another.
 * Every graph of the engine's own form tests goes through this (cases/forms-kit.ts).
 */
export function kept(say: (what: string, ok: boolean, more?: string) => void, g: Checked): void {
  const stored = JSON.parse(JSON.stringify(g)) as Checked, c = checkGraph(stored.recipe, stored.data);
  say("server keeps it", c.ok, c.ok ? "" : `${c.why} ${JSON.stringify(g.recipe.facts)} ${JSON.stringify(g.recipe.stated)}`);
  if (!c.ok) return;
  const wrong = chartIssues(c.chart, "chart");
  say("plain chart is one the app can print", !wrong.length, JSON.stringify([wrong, c.chart]));
  const t = numbers({ recipe: c.recipe, data: c.rows }), rows = t.match(/<tr>/g)?.length ?? 0;
  say("table behind the press has its rows and no holes", rows > 1 && !/NaN|undefined|\[object/.test(t), t.slice(0, 400));
  const [f] = stored.recipe.facts;
  if (f) {
    const other = checkGraph({ ...stored.recipe, facts: stored.recipe.facts.map((q) => (q === f ? { ...q, value: q.value * 2 + 7 } : q)) }, stored.data), said = checkGraph({ ...stored.recipe, facts: stored.recipe.facts.map((q) => (q === f ? { ...q, text: "98,765" } : q)) }, stored.data);
    say("server refuses it with another number", !other.ok && !said.ok);
  }
  // Every form's own tests come through here, so a form that joins later is tried as well. Three graphs of each are enough, one of a kind.
  const { form, set } = c.recipe, had = TRIED.get(form) ?? new Set(), kind = `${set?.kind ?? ""} ${c.rows?.cols.map((q) => q.name).join()}`;
  if (had.size < 3 && !had.has(kind)) {
    TRIED.set(form, had.add(kind));
    thereAndBack(say, stored);
  }
}
const TRIED = new Map<string, Set<string>>();

/** What a visitor gets of a graph: its picture on a laptop and a phone, and the table behind it. */
const seenOf = (s: GraphSection): string => { const g = { recipe: { ...s.recipe!, data: undefined }, data: rowsOf(s.recipe) } as Checked; return figure(g, [340, 720], { id: "g" }).html + numbers(g); };
/** All a graph is drawn from: two that are alike here are drawn alike, so the picture itself is made only once for each graph. */
const given = (s: GraphSection): string => JSON.stringify([s.recipe, s.chart]);
/**
 * A change that is put back leaves the graph as it was, its title, its picture and its table: every kind of cell set to what it already
 * says, a number and a name changed and changed back, a row added and taken out. A change the editor refuses has to say why.
 */
export function thereAndBack(say: (what: string, ok: boolean, more?: string) => void, g: Checked): void {
  const c = checkGraph(g.recipe, g.data);
  if (!c.ok || !c.rows) return say("there and back: the server keeps it", false, c.ok ? "no rows" : c.why);
  const s = newGraphSection("graph-1", c, { in: c.rows }, {}) as GraphSection, rows = c.rows, was = given(s);
  if (!canEditRows(s.recipe)) return;
  // A name that went and came back can stand at another place in its list, so there the picture and its table are what has to be alike.
  const same = (what: string, m: Made) => say(`there and back: ${what}`, m.ok && (given(m.section) === was || (m.section.recipe!.title === s.recipe!.title && seenOf(m.section) === seenOf(s))), m.ok ? `${m.section.recipe!.title} ${JSON.stringify(rowsOf(m.section.recipe)).slice(0, 300)}` : m.why);
  const plain = (what: string, why: string) => say(`there and back: ${what} is refused with a reason`, why.length > 20 && !/drawn that way/.test(why), why);
  const at = rows.rows <= 24 ? Array.from({ length: rows.rows }, (_, i) => i) : [0, 1, rows.rows >> 1, rows.rows - 2, rows.rows - 1];
  for (const { col, name } of gridCols(s.recipe!, rows)) {
    if (!col.v) continue;
    for (const i of at) if (cellText(col, i)) same(`${name}, row ${i + 1}, to itself`, cellIn(s, col.name, i, cellText(col, i)));
    const i = at.find((k) => cellText(col, k)), now = i === undefined ? "" : cellText(col, i);
    if (i === undefined) continue;
    const to = col.levels ? [col.levels.find((l) => l !== now) ?? "Something new", "Something new"] : col.type === "date" ? [new Date((col.v[i]! + 1) * 864e5).toISOString().slice(0, 10)] : [(col.v[i]! / 10 ** (col.dp ?? 0) + 10 ** -(col.dp ?? 0)).toFixed(col.dp ?? 0), ...(cellText(col, i) ? [""] : [])];
    for (const t of to) {
      const m = cellIn(s, col.name, i, t);
      if (!m.ok) { plain(`${name}, row ${i + 1}, "${now}" to "${t}"`, m.why); continue; }
      same(`${name}, row ${i + 1}, "${now}" to "${t}" and back`, cellIn(m.section, col.name, i, now));
    }
  }
  const more = rowMore(s);
  if (!more.ok) plain("a row more", more.why);
  else {
    const back = rowOut(more.section, rows.rows);
    same("a row more and out again", back);
    if (back.ok) say("there and back: the picture and its table are the same", seenOf(back.section) === seenOf(s));
  }
  for (const i of [0, rows.rows - 1]) { const m = rowOut(s, i); if (!m.ok) plain(`row ${i + 1} out`, m.why); }
}
