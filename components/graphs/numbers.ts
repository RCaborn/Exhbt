import { formOf } from "@/lib/graphs/forms";
import { keptWhole } from "@/components/charts/table-letters";
import { byHand } from "@/lib/graph-as-read";
import { sizeOf } from "@/lib/graphs/recheck";
import type { Fact, PlotData, Recipe } from "@/lib/graphs/recipe";
import { partsRead, rowsCalled } from "./called";
import { rowsOf, type Checked } from "./draw";
import { shareCells } from "./draw/parts";
import { grouped } from "./draw/rows";
import { mean, median } from "./draw/scale";
import { Graph } from "./draw/scene";
import { conditions, dayOf, type Condition } from "./draw/slice";
import { asYears, cutAt, date, dateShow, esc, number, unit } from "./draw/text";

/** The most rows the table shows. A form that is a module of its own sets a line for every record up to 60 or so, and says itself how many it leaves out (`more`). */
const MOST = 30, OWN_MOST = 80;

const KIND: Record<Fact["kind"], string> = {
  rows: "Rows",
  count: "Number",
  share: "Share",
  median: "Median",
  mean: "Average",
  sum: "Total",
  min: "Smallest",
  max: "Largest",
  diff: "Difference",
  ratio: "Ratio",
  percent: "Change",
  link: "Link, from −1 to 1",
  slope: "Slope",
  fit: "Fit, R²",
  change: "Step",
  top: "Among the largest",
  p95: "One in twenty is over",
  tail: "Past the line",
  value: "Measured",
  past: "Distance from the line",
};
/** A day in a slice, as finely as its column is kept. A log by the minute is still cut at a day. */
const dayAt = (v: string, on: (number | null)[]) => cutAt(dayOf(v), on);
/** "after Saltmere" starts a line with a capital, and "pH" is left alone. */
const cap = (s: string) => (/^[a-z]([a-z]| |$)/.test(s) ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);

/** A column as the graph calls it, without its unit. */
const shortly = (G: Graph, n: string) => G.name(n).replace(/,(?!\d)[^,]*$/, "");
/** A slice in the graph's own words: "Cache", "Week no. 11 to 18", "before 3 Jul". */
export const slicer = (G: Graph) => (cs: Condition[]): string => {
  const out: string[] = [];
  for (const col of new Set(cs.map((c) => c.col || G.r.x!))) {
    const c = G.col(col), mine = cs.filter((q) => (q.col || G.r.x) === col), dates = c?.type === "date";
    const say = (v: string) => (dates ? dayAt(v, c!.v!) : c?.levels ? G.called(v, col) : v), of = (op: string) => mine.find((q) => q.op === op)?.value;
    const from = of(">=") ?? of(">"), to = of("<=") ?? of("<"), name = dates || c?.levels ? "" : `${shortly(G, col)} `, end = (v: string) => (dates || c?.levels ? say(v) : unit(v, c?.unit));
    if (of("=") !== undefined) out.push(`${name}${end(of("=")!)}`);
    if (of("!=") !== undefined) out.push(`without ${low(name)}${end(of("!=")!)}`);
    if (from !== undefined && to !== undefined) out.push(`${name}${say(from)} to ${end(to)}`);
    else if (from !== undefined) out.push(`${name}${of(">=") === undefined ? "over" : "from"} ${end(from)}`);
    else if (to !== undefined) out.push(`${name}${of("<=") === undefined ? (dates ? "before" : "under") : "up to"} ${end(to)}`);
  }
  return out.join(", ");
};

/** Where the readings behind the graph were: "Time for 10 swings and pendulum length come from pendulum_runs.csv", and whether any was typed over since. */
const source = (r: Recipe, cols: string[], data: PlotData): string => `${from(r, cols)}${byHand(r, data) ? ", and some of the rows were changed by hand since" : ""}.`;
function from(r: Recipe, cols: string[]): string {
  const { kind, file, part } = r.from, names = [...new Set(cols.map((c) => c.replace(/ \((?:average|median) [^)]*\)$/, "")))].map((c, i) => (i ? low(c) : c));
  if (kind === "typed" || (!file && !part)) return "These numbers are in the write-up";
  // Sheets with the same columns are read as one table, and the engine names them itself: “Before” and “After”, or “Site A” and 3 more (stacked.ts).
  // A graph kept before that holds the bare names, "3H and 3W", and is told apart as it always was.
  const several = !!part && /^“.*”(?:, | and )/.test(part), bare = several ? [] : (part?.split(/ and |, /) ?? []);
  const sheets = several ? `the sheets ${part}` : `the ${bare.length > 1 ? "sheets" : "sheet"} ${bare.map((b) => `“${b}”`).join(" and ")}`;
  const at = [part && kind === "sheet" ? sheets : part, file].filter(Boolean).join(" of ");
  // A count of the rows themselves has no measured column to name.
  if (!names.length) return `${cap(r.names.rows ?? "These numbers")} come from ${at}`;
  return `${cap(names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]!)} ${names.length > 1 ? "come" : "comes"} from ${at}`;
}

/**
 * The graph's numbers as a table: each group's count, middle and ends, then the numbers the words use. One
 * table serves a screen reader and the "See the numbers" button, so the names in it are the ones on the graph,
 * never a column's own. The two parts hold different things, so each has its own headings.
 */
export function numbers(g: Checked): string {
  const r = g.recipe, data = rowsOf(g), G = new Graph(r, data), short = (n: string) => shortly(G, n);
  const rows: string[][] = [], heads: string[] = [], measured = r.y.filter((n) => { const c = G.col(n); return c?.v && !c.levels && c.type !== "date"; });
  const cell = (n: string, v: number, more = 0) => { const c = G.col(n)!; return unit(number(v, (c.dp ?? 0) + (/[£$€]/.test(c.unit ?? "") ? 0 : more)), c.unit); };

  const cased = (n: string, i: number) => {
    const c = G.col(n)!, v = G.val(n)[i];
    if (v === null || v === undefined) return "";
    return c.levels ? G.called(c.levels[c.v![i]!]!, n) : c.say?.[i] ? c.say[i]! : c.type === "date" ? date(v, dateShow(c.v!)) : asYears(c, c.v!) ? String(v) : cell(n, v);
  };
  const own = formOf(r.form), sheet = own?.table(G);
  if (sheet) {
    heads.push(...sheet.heads);
    rows.push(...sheet.rows);
  } else if (r.form === "dated" && r.x) {
    heads.push(r.names.row ?? "Name", short(r.x));
    for (let i = 0; i < data.rows; i++) rows.push([G.label(i) || (r.by ? cased(r.by, i) : "") || String(i + 1), cased(r.x, i)]);
  } else if (r.small && r.form !== "few") {
    // A few rows are the numbers: each is printed, and a wide table keeps its own shape.
    const by = G.col(r.by), x = r.x ? G.val(r.x) : [];
    if (r.small === "run" && by?.levels) {
      const at = [...new Set(x.filter((v) => v !== null))].sort((a, b) => a! - b!), place = (v: number | null) => cased(r.x!, x.indexOf(v));
      heads.push(short(r.by!), ...at.map(place));
      by.levels.forEach((name, k) => rows.push([G.called(name, r.by), ...at.map((v) => { const i = x.findIndex((q, j) => q === v && by.v![j] === k); return i < 0 ? "" : cased(measured[0]!, i); })]));
    } else {
      const names = by ? [r.by!] : [], cols = [...names, ...(r.x && r.x !== r.by ? [r.x] : []), ...measured.filter((n) => n !== r.x)];
      const own = r.small === "points" && !by && !!G.label(0);
      // Where the rows stand in groups with a number of their own, each says which it is in.
      const sets = r.small === "names" && by?.v ? grouped(G, r.by!, by.v.map((v) => v ?? -1)) : null;
      heads.push(...(own ? [r.names.row ?? "Name"] : []), ...cols.map(short), ...(sets ? ["Group"] : []));
      for (let i = 0; i < data.rows; i++) rows.push([...(own ? [G.label(i)] : []), ...cols.map((n) => cased(n, i)), ...(sets ? [sets.find((s) => s.rows.includes(i))?.name ?? ""] : [])]);
    }
  } else if (r.form === "shares" && measured.length === 2) {
    const [part, whole] = measured as [string, string], col = r.by ?? (G.col(r.x)?.levels ? r.x : undefined), by = G.col(col);
    const p = G.val(part), w = G.val(whole);
    heads.push("Group", short(part), short(whole), "Share");
    (by?.levels ?? ["All"]).forEach((name, k) => {
      const at = p.map((_, i) => i).filter((i) => p[i] !== null && w[i] !== null && (!by || by.v![i] === k)), a = at.reduce((s, i) => s + p[i]!, 0), b = at.reduce((s, i) => s + w[i]!, 0);
      if (b) rows.push([by ? G.called(name, col) : name, cell(part, a), cell(whole, b), `${number((100 * a) / b, 1)}%`]);
    });
  } else if (r.form === "shares" && r.x && r.y.length === 1) {
    // One yes or no for each row: each group's own count is what the graph prints beside it.
    const x = G.col(r.x), by = G.col(r.by), cells = shareCells(G).sort((a, b) => a.x - b.x || a.k - b.k);
    heads.push(short(r.x), ...(by?.levels ? [short(r.by!)] : []), "Number", "Out of", "Share");
    for (const c of cells) rows.push([x?.levels ? G.called(x.levels[c.x]!, r.x) : cased(r.x, c.i), ...(by?.levels ? [G.called(by.levels[c.k]!, r.by)] : []), number(c.a), number(c.b), `${number((100 * c.a) / c.b, 1)}%`]);
  } else if (r.form !== "few" && r.form !== "dated" && measured.length) {
    const by = G.col(r.by);
    heads.push("Group", "Rows", "Median", "Average", "Smallest", "Largest");
    for (const n of measured) (by?.levels ?? ["All"]).forEach((name, k) => {
      const v = G.val(n).filter((x, i): x is number => x !== null && (!by || by.v![i] === k)), group = by ? G.called(name) : measured.length > 1 ? short(n) : "All";
      if (v.length) rows.push([by && measured.length > 1 ? `${group}, ${low(short(n))}` : group, number(v.length), cell(n, median(v)), cell(n, mean(v), Math.abs(mean(v)) < 100 ? 1 : 0), cell(n, Math.min(...v)), cell(n, Math.max(...v))]);
    });
  } else heads.push("Group", "What it is", "Value");

  const slice = slicer(G);
  /** A gap in a small table is between two of its cells, so it says which: "Bryn, Lap 1 to Lap 6". */
  const between = (f: Fact) => {
    const [a, b] = (f.parts ?? []).map((id) => conditions(r.facts.find((q) => q.id === id)?.where, data.cols.map((c) => c.name)) ?? []), same = (p: Condition, q: Condition) => p.col === q.col && p.op === q.op && p.value === q.value;
    if (!a?.length || !b?.length) return "";
    const ends = [a.filter((p) => !b.some((q) => same(p, q))), b.filter((p) => !a.some((q) => same(p, q)))].map(slice);
    return [slice(a.filter((p) => b.some((q) => same(p, q)))), ends.every(Boolean) ? ends.join(" to ") : ""].filter(Boolean).join(", ");
  };
  // Every number a form's picture prints is in its own table.
  const facts = sheet ? [] : r.facts.flatMap((f) => {
    // Where a line or the edge of a stretch stands, and how many rows a count is of, are said beside the numbers themselves.
    // A fall said without its minus is in the row for the fall.
    if (f.kind === "rows" || sizeOf(f, r.facts) || (f.kind === "min" && !f.where && (f.id === r.guide?.at || (r.steps && f.cols[0] === r.x)))) return [];
    const cs = conditions(f.where, data.cols.map((c) => c.name)) ?? [];
    // One number of a small table is in its own row above.
    if (r.small && f.kind === "value" && measured.includes(f.cols[0]!)) return [];
    if (r.form === "shares" && r.y.length === 1 && rows.length && ["count", "share"].includes(f.kind) && cs.length > 1 && cs.every((c) => c.op === "=")) return [];
    const whole = r.by ? cs.length === 1 && cs[0]!.col === r.by && cs[0]!.op === "=" : !cs.length;
    // Each group's own middle and ends are in the rows above.
    if (rows.length && whole && heads.length > 4 && ["median", "mean", "min", "max"].includes(f.kind) && measured.includes(f.cols[0]!)) return [];
    const other = f.cols[0] !== undefined && f.cols[0] !== r.y[0] && !G.col(f.cols[0])?.levels && G.col(f.cols[0])?.type !== "date" && !cs.some((c) => c.col === f.cols[0]) ? short(f.cols[0]) : "", where = rowsCalled(G, f.id, cs, slice(cs)) || (r.small ? between(f) : ""), named = !!r.small && !!G.col(cs[0]?.col)?.levels;
    return [[[other, other && !named ? low(where) : where].filter(Boolean).join(", ") || short(f.cols[0] ?? "") || "All", KIND[f.kind], `${f.text}${f.of ? ` of ${number(f.of)}` : ""}`]];
  });
  const stated = sheet ? r.stated.map((s) => [s.name ?? "From the write-up", "Written in the project", s.text]) : r.form === "few" ? r.y.map((id) => [r.names[id] ?? id, "Written in the project", `${G.value(id)?.text ?? ""}${r.stated.find((s) => s.id === id)?.pm ? ` ± ${r.stated.find((s) => s.id === id)!.pm}` : ""}`]) : [];

  const all = Math.max(2, heads.length - 1), wide = Math.floor(all / 2), across = (n: number) => (n > 1 ? ` colspan="${n}"` : ""), marked = [...stated, ...facts];
  const most = sheet ? OWN_MOST : MOST, lines = [
    ...rows.map((q) => `<tr><th scope="row">${esc(cap(q[0]!))}</th>${q.slice(1).map((v) => `<td>${esc(keptWhole(v))}</td>`).join("")}</tr>`),
    ...marked.map(([a, b, c], i) => `${rows.length && !i ? `<tr data-head><th scope="col">Group</th><th scope="col"${across(wide)}>What it is</th><th scope="col"${across(all - wide)}>Value</th></tr>` : ""}<tr><th scope="row">${esc(cap(a!))}</th><td${across(wide)}>${esc(b!)}</td><td${across(all - wide)}>${esc(c!)}</td></tr>`),
  ];
  const every = lines.length + (sheet?.more ?? 0), left = every - Math.min(lines.length, most);
  return `<table><caption>${esc(G.words(r.title))}</caption><thead><tr>${heads.map((h) => `<th scope="col">${esc(cap(h))}</th>`).join("")}</tr></thead><tbody>${lines.slice(0, most).join("")}</tbody></table>${left ? `<p>The first ${every - left} of ${number(every)} rows. ${number(left)} more ${left === 1 ? "isn't" : "aren't"} shown.</p>` : ""}<p>${esc(source(r, own ? partsRead(r, data).map((n) => n.replace(/,(?!\d)[^,]*$/, "")) : [...(r.x && !G.col(r.x)?.levels ? [r.x] : []), ...(measured.length ? measured : r.y)].map(short), data))}</p>`;
}
