import type { Fact, PlotData } from "@/lib/graphs/recipe";
import { mean, median } from "./scale";
import { Graph, type Readout, type Shade } from "./scene";
import { conditions, valueOn } from "./slice";
import { cell, number } from "./text";

/** One reading behind a line: its row, the line it belongs to, the step it was taken at and its value. */
export type Reading = { i: number; k: number; x: number; v: number };
/** Every reading behind a line graph, what its lines join, and what a press on one of them says. */
export type Behind = { readings: Reading[]; word: string; read: (i: number, shade: Shade) => Readout };

/**
 * Readings in columns along a measured scale, where the write-up gives the average of each column. That is the write-up's own
 * line graph with every reading in it, so it is drawn by the same code: the averages it prints are the points of the lines, and the
 * readings stand small and light behind them. Null for any other cloud.
 */
export function averaged(g: Graph): { graph: Graph; behind: Behind } | null {
  const r = g.r,
    xc = g.col(r.x),
    yn = r.y[0],
    yc = g.col(yn),
    by = g.col(r.by);
  if (r.form !== "cloud" || r.small || !xc?.v || xc.levels || !yn || !yc?.v || (r.by && !by?.levels) || (r.guide && r.guide.kind !== "level"))
    return null;
  const all = g.whole,
    col = (n?: string) => all.cols.find((c) => c.name === n),
    wx = col(r.x)!,
    wy = col(yn)!,
    wb = col(r.by),
    kx = 10 ** (wx.dp ?? 0),
    ky = 10 ** (wy.dp ?? 0),
    cells = new Map<string, { k: number; raw: number; v: number[]; f?: Fact }>();
  for (let i = 0; i < all.rows; i++) {
    const a = wx.v![i],
      b = wy.v![i],
      k = wb ? wb.v![i] : 0;
    if (a == null || b == null || k == null) continue;
    const id = `${k}|${a}`;
    (cells.get(id) ?? cells.set(id, { k, raw: a, v: [] }).get(id)!).v.push(b / ky);
  }
  const names = all.cols.map((c) => c.name);
  let kinds = "";
  for (const f of r.facts) {
    if ((f.kind !== "mean" && f.kind !== "median") || f.cols[0] !== yn) continue;
    const cs = conditions(f.where, names);
    if (!cs || cs.some((c) => c.op !== "=" || (c.col !== r.x && c.col !== r.by))) continue;
    const at = cs.find((c) => c.col === r.x),
      of = cs.find((c) => c.col === r.by),
      k = wb ? wb.levels!.findIndex((l) => l.toLowerCase() === of?.value.toLowerCase()) : 0,
      on = at ? valueOn(all, at) : null,
      c = on === null ? undefined : cells.get(`${k}|${wx.type === "date" ? Number(on.toFixed(5)) : Math.round(on * kx)}`);
    if (c) {
      c.f = f;
      kinds ||= f.kind;
    }
  }
  const list = [...cells.values()].sort((a, b) => a.k - b.k || a.raw - b.raw),
    steps = new Set(list.map((c) => c.raw)).size,
    lines = new Set(list.map((c) => c.k)).size,
    given = list.filter((c) => c.f).length;
  if (
    !kinds ||
    steps < 3 ||
    steps > 24 ||
    lines > 5 ||
    (given * 2 < list.length && given < 20) ||
    list.reduce((n, c) => n + c.v.length, 0) < list.length * 2
  )
    return null;
  // The averages take the decimals the write-up gives them, and print as it writes them.
  const plain = (t: string) => /^[£$€]?([<>\u2264\u2265~]?\s?[-\u2212]?\d[\d.,]*\+?)/.exec(t)?.[1]?.replace(/[.,]$/, "") ?? "",
    dp = Math.max(0, ...list.map((c) => /\.(\d+)/.exec(c.f?.text ?? "")?.[1]?.length ?? 0)),
    mid = kinds === "mean" ? mean : median,
    vals = list.map((c) => c.f?.value ?? mid(c.v)),
    say = list.map((c, i) => {
      const t = c.f ? plain(c.f.text) : "";
      return t && t.replace(/-/g, "\u2212") !== number(vals[i]!, dp) ? t : null;
    });
  const data: PlotData = {
    rows: list.length,
    cols: [
      { ...xc, v: list.map((c) => c.raw), text: undefined },
      ...(by ? [{ ...by, v: list.map((c) => c.k) }] : []),
      { ...yc, dp, v: vals.map((v) => Math.round(v * 10 ** dp)), ...(say.some(Boolean) ? { say } : {}) },
    ].map((c) => JSON.parse(JSON.stringify(c)) as PlotData["cols"][number]),
  };
  const graph = new Graph(
    { ...r, form: "time", small: "run", facts: r.facts.map((f) => (list.some((c) => c.f === f) ? { ...f, kind: "value" as const } : f)) },
    data,
  );
  graph.brief = g.brief;
  graph.sums = g.sums;
  graph.hopes = g.hopes;
  const X = g.val(r.x!),
    Y = g.val(yn),
    readings: Reading[] = [];
  for (let i = 0; i < g.n; i++)
    if (X[i] !== null && Y[i] !== null && (!by || by.v![i] !== null)) readings.push({ i, k: by?.v?.[i] ?? 0, x: X[i]!, v: Y[i]! });
  const nm = g.name(r.x).replace(/,(?!\d).*$/, "");
  return {
    graph,
    behind: {
      readings,
      word: kinds === "mean" ? "averages" : "medians",
      read: (i, shade) => ({
        title: g.label(i) || cell(yc, i),
        rows: [
          ...(g.label(i) ? [{ text: cell(yc, i) }] : []),
          {
            ...(by ? { shade } : {}),
            text: [by ? g.called(by.levels![by.v![i]!]!, r.by) : "", xc.type === "date" ? cell(xc, i) : `${nm} ${cell(xc, i)}`]
              .filter(Boolean)
              .join(", "),
          },
        ],
      }),
    },
  };
}
