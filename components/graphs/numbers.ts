import type { Fact } from "@/lib/graphs/recipe";
import { rowsOf, type Checked } from "./draw";
import { mean, median } from "./draw/scale";
import { Graph } from "./draw/scene";
import { conditions, dayOf, type Condition } from "./draw/slice";
import { date, dateShow, esc, number, unit } from "./draw/text";

/** The most rows the table shows. */
const MOST = 30;

const KIND: Record<Fact["kind"], string> = {
  rows: "Rows",
  count: "Number",
  share: "Share",
  median: "Median",
  mean: "Average",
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
};
const low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);

/**
 * The graph's numbers as a table: each group's count, middle and ends, then the numbers the words use. One
 * table serves a screen reader and the "See the numbers" button, so the names in it are the ones on the graph,
 * never a column's own.
 */
export function numbers(g: Checked): string {
  const r = g.recipe, data = rowsOf(g), G = new Graph(r, data), short = (n: string) => G.name(n).replace(/,[^,]*$/, "");
  const rows: string[][] = [], heads: string[] = [], measured = r.y.filter((n) => { const c = G.col(n); return c?.v && !c.levels && c.type !== "date"; });
  const cell = (n: string, v: number, more = 0) => { const c = G.col(n)!; return unit(number(v, (c.dp ?? 0) + (/[£$€]/.test(c.unit ?? "") ? 0 : more)), c.unit); };

  if (r.form === "shares" && measured.length === 2) {
    const [part, whole] = measured as [string, string], col = r.by ?? (G.col(r.x)?.levels ? r.x : undefined), by = G.col(col);
    const p = G.val(part), w = G.val(whole);
    heads.push("Group", short(part), short(whole), "Share");
    (by?.levels ?? ["All"]).forEach((name, k) => {
      const at = p.map((_, i) => i).filter((i) => p[i] !== null && w[i] !== null && (!by || by.v![i] === k)), a = at.reduce((s, i) => s + p[i]!, 0), b = at.reduce((s, i) => s + w[i]!, 0);
      if (b) rows.push([by ? G.called(name, col) : name, cell(part, a), cell(whole, b), `${number((100 * a) / b, 1)}%`]);
    });
  } else if (r.form !== "few" && r.form !== "dated" && measured.length) {
    const by = G.col(r.by);
    heads.push("Group", "Rows", "Median", "Average", "Smallest", "Largest");
    for (const n of measured) (by?.levels ?? ["All"]).forEach((name, k) => {
      const v = G.val(n).filter((x, i): x is number => x !== null && (!by || by.v![i] === k)), group = by ? G.called(name) : measured.length > 1 ? short(n) : "All";
      if (v.length) rows.push([by && measured.length > 1 ? `${group}, ${low(short(n))}` : group, number(v.length), cell(n, median(v)), cell(n, mean(v), Math.abs(mean(v)) < 100 ? 1 : 0), cell(n, Math.min(...v)), cell(n, Math.max(...v))]);
    });
  } else heads.push("Number", "What it is", "Value");

  /** A slice in the graph's own words: "Cache", "Week no. 11 to 18", "before 3 Jul". */
  const slice = (cs: Condition[]) => {
    const out: string[] = [];
    for (const col of new Set(cs.map((c) => c.col || r.x!))) {
      const c = G.col(col), mine = cs.filter((q) => (q.col || r.x) === col), dates = c?.type === "date";
      const say = (v: string) => (dates ? date(dayOf(v), dateShow(c!.v!)) : c?.levels ? G.called(v, col) : v), of = (op: string) => mine.find((q) => q.op === op)?.value;
      const from = of(">=") ?? of(">"), to = of("<=") ?? of("<"), name = dates || c?.levels ? "" : `${short(col)} `, end = (v: string) => (dates || c?.levels ? say(v) : unit(v, c?.unit));
      if (of("=") !== undefined) out.push(`${name}${end(of("=")!)}`);
      if (of("!=") !== undefined) out.push(`without ${low(name)}${end(of("!=")!)}`);
      if (from !== undefined && to !== undefined) out.push(`${name}${say(from)} to ${end(to)}`);
      else if (from !== undefined) out.push(`${name}${of(">=") === undefined ? "over" : "from"} ${end(from)}`);
      else if (to !== undefined) out.push(`${name}${of("<=") === undefined ? (dates ? "before" : "under") : "up to"} ${end(to)}`);
    }
    return out.join(", ");
  };
  const facts = r.facts.flatMap((f) => {
    // Where a line stands, and how many rows a count is of, are said beside the numbers themselves.
    if (f.kind === "rows" || (f.id === r.guide?.at && f.kind === "min" && !f.where)) return [];
    const cs = conditions(f.where, data.cols.map((c) => c.name)) ?? [], whole = r.by ? cs.length === 1 && cs[0]!.col === r.by && cs[0]!.op === "=" : !cs.length;
    // Each group's own middle and ends are in the rows above.
    if (rows.length && whole && heads.length > 4 && ["median", "mean", "min", "max"].includes(f.kind) && measured.includes(f.cols[0]!)) return [];
    const other = f.cols[0] !== undefined && f.cols[0] !== r.y[0] && !G.col(f.cols[0])?.levels && G.col(f.cols[0])?.type !== "date" ? short(f.cols[0]) : "", where = slice(cs);
    return [[[other, other ? low(where) : where].filter(Boolean).join(", ") || short(f.cols[0] ?? "") || "All", KIND[f.kind], `${f.text}${f.of ? ` of ${number(f.of)}` : ""}`]];
  });
  const stated = r.form === "few" ? r.y.map((id) => [r.names[id] ?? id, "Written in the project", `${G.value(id)?.text ?? ""}${r.stated.find((s) => s.id === id)?.pm ? ` ± ${r.stated.find((s) => s.id === id)!.pm}` : ""}`]) : [];

  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1), all = heads.length - 1, wide = Math.floor(all / 2), lines = [
    ...rows.map((q) => `<tr><th scope="row">${esc(cap(q[0]!))}</th>${q.slice(1).map((v) => `<td>${esc(v)}</td>`).join("")}</tr>`),
    ...[...stated, ...facts].map(([a, b, c]) => `<tr><th scope="row">${esc(cap(a!))}</th><td${wide > 1 ? ` colspan="${wide}"` : ""}>${esc(b!)}</td><td${all - wide > 1 ? ` colspan="${all - wide}"` : ""}>${esc(c!)}</td></tr>`),
  ];
  return `<table><caption>${esc(G.words(r.title))}</caption><thead><tr>${heads.map((h) => `<th scope="col">${esc(cap(h))}</th>`).join("")}</tr></thead><tbody>${lines.slice(0, MOST).join("")}</tbody></table>${lines.length > MOST ? `<p>The first ${MOST} of ${lines.length} rows.</p>` : ""}`;
}
