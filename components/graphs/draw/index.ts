import type { PlotData, Recipe } from "@/lib/graphs/recipe";
import { PLOT_LIMITS } from "@/lib/graphs/limits";
import { readLook, type Look } from "./look";
import { Graph, Scene, type Hits, type Layer, type Zoom } from "./scene";
import { esc, guess, number, unit, type Measure } from "./text";
import { plane } from "./plane";
import { few, strips } from "./strips";
import { shares } from "./parts";
import { calendar, time } from "./run";
import { spreads } from "./curves";
import { match } from "./slice";
import { mean, median } from "./scale";

export { LAYERS, type Layer, type Hits, type Readout, type Zoom } from "./scene";
export { readLook, type Look } from "./look";
export { GRAPH_CSS } from "./css";

/** A graph that has been through every check: the stored recipe, and its rows if they live in a file of their own. */
export type Checked = { recipe: Recipe; data?: PlotData };
export type Options = {
  /** Where to stop: the ground, the marks, the groups, the guides, or the finding (all of it). */
  upTo?: Layer;
  /** False draws no words at all, for a tile or a step in a story. */
  words?: boolean;
  /** A fixed height, for a tile. Left out, the graph takes the height it needs. */
  height?: number;
  look?: Look;
  measure?: Measure;
  /** For a graph with a window: the part that is open, in the across column's own values. */
  window?: [number, number];
  /** Keeps the height still while a window is dragged: the headroom of the drawing before. */
  head?: number;
  /** Keeps ids apart when two graphs share a page. */
  id?: string;
};
export type Laid = {
  svg: string;
  width: number;
  height: number;
  hits: Hits;
  zoom?: Zoom;
  /** Lines the reader must see: cut axes, thinning, words that had no room. */ said: string[];
  /** How it was drawn, for behind the press. */ more: string[];
  scene: Scene;
};

const EMPTY: PlotData = { rows: 0, cols: [] };
export const rowsOf = (g: Checked): PlotData => g.data ?? (g.recipe.data && "in" in g.recipe.data ? g.recipe.data.in : EMPTY);

/** The same graph with fewer rows, cut the one honest way: evenly from every group, keeping the picked-out rows and each column's ends. */
export function thin(g: Checked, cap: number): Checked {
  const data = rowsOf(g),
    r = g.recipe;
  if (data.rows <= cap) return g;
  const by = data.cols.find((c) => c.name === r.by),
    f = r.facts.find((q) => q.id === r.mark),
    hot = f?.where ? match(data, f.where) : null,
    keep = new Set<number>();
  if (hot && hot.filter(Boolean).length <= cap * 0.3) hot.forEach((v, i) => v && keep.add(i));
  for (const c of data.cols)
    if (c.v && !c.levels) {
      let a = -1,
        b = -1;
      c.v.forEach((v, i) => {
        if (v === null) return;
        if (a < 0 || v < c.v![a]!) a = i;
        if (b < 0 || v > c.v![b]!) b = i;
      });
      if (a >= 0) {
        keep.add(a);
        keep.add(b);
      }
    }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < data.rows; i++)
    if (!keep.has(i)) {
      const k = by?.v?.[i] ?? 0;
      (groups.get(k) ?? groups.set(k, []).get(k)!).push(i);
    }
  const left = cap - keep.size,
    all = data.rows - keep.size;
  for (const is of groups.values()) {
    const n = Math.floor((left * is.length) / all);
    for (let j = 0; j < n; j++) keep.add(is[Math.floor(((j + 0.5) * is.length) / n)]);
  }
  const at = [...keep].sort((a, b) => a - b),
    cut: PlotData = {
      rows: at.length,
      cols: data.cols.map((c) => ({ ...c, ...(c.v ? { v: at.map((i) => c.v![i]) } : {}), ...(c.text ? { text: at.map((i) => c.text![i]) } : {}) })),
    };
  return { recipe: { ...r, thin: { shown: at.length, of: r.thin?.of ?? data.rows, how: "even" } }, data: cut };
}

const COUNTS = ["spreads", "shares"];
/** Works out where everything goes. Pure: same graph, width and look in, same drawing out, on a server or in a page. */
export function layout(g: Checked, width: number, o: Options = {}): Laid {
  const phone = width < 480,
    cut = COUNTS.includes(g.recipe.form) ? g : thin(g, o.words === false ? PLOT_LIMITS.sketchMarks : phone ? PLOT_LIMITS.rowsPhone : PLOT_LIMITS.rows);
  const r = cut.recipe,
    look = o.look ?? readLook(),
    m = o.measure ?? guess(look.wide),
    data = rowsOf(cut);
  const at = (head: number, last: boolean, wide = width, tall = o.height) => {
    const s = new Scene(wide, look, m, o.words !== false, o.id ?? "g", head, last, tall),
      G = new Graph(r, data);
    // Nothing to draw. The checks stop this before it gets here; a page still shouldn't break on it.
    if (r.form !== "few" && !drawable(r, data)) {
      s.h = 1;
      s.said.push("There are no rows to draw");
      return s;
    }
    if (r.form === "few") few(s, G);
    else if (r.form === "cloud" || (r.form === "nothing" && r.x)) plane(s, G);
    else if (r.form === "time") time(s, G, o.window);
    else if (r.form === "calendar") calendar(s, G);
    else if (r.form === "shares") shares(s, G);
    else if (r.form === "spreads") spreads(s, G);
    else strips(s, G);
    return s;
  };
  // At tile size it is drawn larger, then fitted to the box, so its dots stay fine and nothing is cut off.
  if (o.height && o.words === false) {
    let k = 1.7,
      s = at(0, true, width * k, o.height * k);
    for (let go = 0; go < 6 && s.h > o.height * k * 1.02; go++) {
      k *= Math.min(1.5, Math.sqrt(s.h / (o.height * k)) * 1.04);
      s = at(0, true, width * k, o.height * k);
    }
    return { svg: s.svg(o.upTo ?? "finding", speak(cut), { w: width, h: o.height }), width, height: o.height, hits: s.hits, said: s.said, more: [], scene: s };
  }
  let s = at(o.head ?? 0, o.head !== undefined || !!o.height);
  // A label with no clear place asks for headroom. If more of it doesn't help, the least that did is kept and the words go under the graph.
  let best = { head: 0, asks: s.asks };
  for (let go = 1; s.want && go <= 7; go++) {
    const head = s.head + s.want;
    s = at(head, false);
    if (s.asks < best.asks) best = { head, asks: s.asks };
  }
  if (s.want) s = at(best.head, true);
  if (o.height) s.h = o.height;
  // What changes how the picture is read stays in view. How the lines were made waits behind one press.
  const must = /starts at|logarithmic|left out|chosen evenly|no rows/,
    said = s.said.filter((t) => must.test(t)),
    more = s.said.filter((t) => !must.test(t));
  if (r.thin && r.thin.shown < r.thin.of) said.push(`Showing ${number(r.thin.shown)} of ${number(r.thin.of)}, chosen evenly`);
  for (const c of r.clamp ?? []) said.push(`${number(c.n)} past ${number(c.at)} sit on the edge`);
  said.push(...s.below.map((t) => t.charAt(0).toUpperCase() + t.slice(1)));
  return { svg: s.svg(o.upTo ?? "finding", speak(cut)), width, height: s.h, hits: s.hits, zoom: s.zoom, said, more, scene: s };
}

/** True when at least one row has a value in every column the drawing needs. */
function drawable(r: Recipe, d: PlotData): boolean {
  const share = r.form === "shares" ? d.cols.find((c) => c.name === r.y[1])?.v : undefined,
    need = [r.x, r.y[0]].map((n) => d.cols.find((c) => c.name === n)?.v).filter((v) => !!v);
  for (let i = 0; i < d.rows; i++) if (need.every((v) => v[i] !== null) && (!share || share[i])) return true;
  return false;
}

/** The checked graph and a width in, an SVG string out. */
export const draw = (g: Checked, width: number, o: Options = {}): string => layout(g, width, o).svg;

/** What a screen reader hears first. */
export function speak(g: Checked): string {
  const r = g.recipe,
    G = new Graph(r, rowsOf(g)),
    n = r.thin?.of ?? G.n;
  const what =
    r.form === "few"
      ? r.y.map((id) => `${r.names[id] ?? ""} ${G.value(id)?.text ?? ""}`.trim()).join(", ")
      : `${number(n)} ${r.names.row ? plural(r.names.row, n) : "rows"}`;
  return `${G.words(r.title)}. ${what}.`;
}
export const plural = (w: string, n: number) =>
  n === 1
    ? w
    : /(s|x|ch|sh)$/.test(w)
      ? `${w}es`
      : /[^aeiou]y$/.test(w)
        ? `${w.slice(0, -1)}ies`
        : /person$/.test(w)
          ? w.replace(/person$/, "people")
          : `${w}s`;

/** The numbers behind the picture, for a screen reader: each group's count, middle and ends, then the picked-out rows. */
export function table(g: Checked): string {
  const r = g.recipe,
    data = rowsOf(g),
    G = new Graph(r, data),
    cap = `<caption>${esc(G.words(r.title))}</caption>`;
  if (r.form === "few")
    return `<table>${cap}<tbody>${r.y
      .map((id) => {
        const v = r.stated.find((q) => q.id === id) ?? G.value(id);
        return v ? `<tr><th scope="row">${esc(r.names[id] ?? id)}</th><td>${esc(v.text)}${v.pm ? ` ± ${v.pm}` : ""}</td></tr>` : "";
      })
      .join("")}</tbody></table>`;
  const vn = r.form === "dated" ? [r.x!] : r.y,
    by = data.cols.find((c) => c.name === r.by),
    groups = by?.levels ?? ["All"],
    rows: string[] = [];
  for (const n of vn) {
    const c = G.col(n);
    if (!c?.v || c.type === "date" || c.levels) continue;
    const v = G.val(n),
      f = (x: number, d = 0) => unit(number(x, (c.dp ?? 0) + d), c.unit);
    groups.forEach((name, k) => {
      const q = v.filter((x, i): x is number => x !== null && (!by || by.v![i] === k));
      if (q.length)
        rows.push(
          `<tr><th scope="row">${esc(vn.length > 1 ? `${G.name(n)}, ${name}` : name)}</th><td>${number(q.length)}</td><td>${esc(f(median(q)))}</td><td>${esc(f(mean(q), 1))}</td><td>${esc(f(Math.min(...q)))}</td><td>${esc(f(Math.max(...q)))}</td></tr>`,
        );
    });
  }
  const facts = r.facts.map(
    (f) => `<tr><th scope="row">${esc(f.where || f.kind)}</th><td colspan="5">${esc(f.text)}${f.of ? ` of ${number(f.of)}` : ""}</td></tr>`,
  );
  return `<table>${cap}<thead><tr><th scope="col">Group</th><th scope="col">Rows</th><th scope="col">Median</th><th scope="col">Average</th><th scope="col">Smallest</th><th scope="col">Largest</th></tr></thead><tbody>${rows.join("")}${facts.join("")}</tbody></table>`;
}

/** The recipe for a small graph beside the main one: one fact, on the same rows. */
export function miniOf(g: Checked, k: number): Checked | null {
  const r = g.recipe,
    m = r.minis[k],
    f = r.facts.find((q) => q.id === m?.fact),
    data = rowsOf(g);
  if (!m || !f) return null;
  const col = (n?: string) => data.cols.find((c) => c.name === n),
    nums = f.cols.filter((n) => col(n)?.v && !col(n)!.levels && col(n)!.type !== "date"),
    group = f.cols.find((n) => col(n)?.levels),
    date = f.cols.find((n) => col(n)?.type === "date" || col(n)?.type === "order");
  const two = m.form === "cloud" || (m.form === "nothing" && nums.length > 1 && !group),
    y = m.form === "dated" ? [] : m.form === "spreads" && !group ? nums : [nums[0]];
  if (m.form === "dated" ? !date : !y[0] || !col(y[0]) || (two && !col(nums[1]))) return null;
  const span = (n?: string) => {
    const v = col(n)?.v?.filter((q): q is number => q !== null) ?? [];
    return v.length ? Math.max(...v) / Math.min(...v) : 1;
  };
  const log = nums[0] && Math.min(...col(nums[0])!.v!.filter((q): q is number => q !== null)) > 0 && span(nums[0]) > 100 ? (["y"] as ("x" | "y")[]) : undefined;
  return {
    recipe: {
      ...r,
      form: m.form,
      x: two ? nums[1] : m.form === "time" || m.form === "dated" || m.form === "calendar" ? date : undefined,
      y,
      by: group,
      mark: f.id,
      title: m.title,
      note: undefined,
      tested: undefined,
      minis: [],
      steps: undefined,
      guide: undefined,
      window: undefined,
      unclear: undefined,
      names:
        m.title.toLowerCase().startsWith((r.names[y[0] ?? ""] ?? "\u0000").replace(/,.*$/, "").toLowerCase()) && !two ? { ...r.names, [y[0]!]: "" } : r.names,
      log,
      clamp: undefined,
    },
    data,
  };
}
