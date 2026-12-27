import { LARGER, piled } from "./roomy";
import { codedPeople } from "@/lib/graphs/person";
import { captioned } from "./caption";
import { first } from "./first";
import type { Fact, PlotData, Recipe } from "@/lib/graphs/recipe";
import { PLOT_LIMITS } from "@/lib/graphs/limits";
import { fronted, noteWhole, saidTwice } from "./kit";
import { stepsOf } from "./order";
import { asDrawn, marksOf, ownWords, readLook, type Look, type Marks } from "./look";
import { whiskerSaid, withSpread } from "./whisker";
import { Graph, Scene, type Hits, type Step, type Zoom } from "./scene";
import {
  cell,
  asYears,
  book,
  commas,
  date,
  isDay,
  dateShow,
  esc,
  guess,
  middleIn,
  number,
  own,
  plural,
  READINGS,
  saysNumber,
  unit,
  type Measure,
  linesLeft,
  saidOnly,
} from "./text";
import { conditions, match } from "./slice";
import { mean, median } from "./scale";
import { formOf } from "@/lib/graphs/forms";
import { lean } from "./lean";

export { LAYERS, type Layer, type Step, type Hits, type Readout, type Zoom } from "./scene";
export { readLook, type Look } from "./look";
export { plural } from "./text";

/** A graph that has been through every check: the stored recipe, and its rows if they live in a file of their own. */
export type Checked = { recipe: Recipe; data?: PlotData };
export type Options = {
  /** Where to stop: the ground, the marks, the groups, the guides, or the finding (all of it). */
  upTo?: Step;
  /** False draws no words at all, for a tile or a step in a story. */
  words?: boolean;
  /** Set by the drawing itself while it tries a tile larger. */ roomy?: boolean;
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
  /** Leaves to the press what the page has no words left for: the counts beside a column of percentages, and a note that says only what the page has already. */
  brief?: boolean;
  /** How many words too many the page still has. A long list of rows gives up the names its title doesn't need, and says how many. */
  over?: number;
  /** False leaves out the title's own share or change, "21% less" beside the number it is told of, where the page has no words left for it. */
  sums?: boolean;
  /** Leaves the note to the press, on a page with too many words in view to say as well where a scale with no numbers starts. */
  noteless?: boolean;
  /** How far a page still over its words is cut: 1 what was left out is counted and not named and a number with no place on the picture waits, 2 the line over the graph is only its count, 3 the scale's title loses what the page has already. */
  thrift?: number;
  /** The page will run `feel` on this figure. Until then its drawing keeps its own size, so the page hardly moves when it is redrawn to fit. */
  live?: boolean;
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
  // The one row a smallest or a largest is stays in, or its number would have nothing to point at.
  if (f && (f.kind === "min" || f.kind === "max")) {
    const c = data.cols.find((q) => q.name === f.cols[0]),
      i = c?.v?.findIndex((v, j) => v !== null && (!hot || hot[j]) && Math.abs(v / 10 ** (c.dp ?? 0) - f.value) < 1e-9) ?? -1;
    if (i >= 0) keep.add(i);
  }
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

const COUNTS = ["spreads", "shares", "whole"];
/** The rows of a list a low tile has room for: the run of them with the most that the title picks out, in the list's own order. */
function stretch(rows: readonly number[], dark: (i: number) => boolean, n: number): number[] {
  let from = 0,
    most = -1;
  for (let k = 0; k + n <= rows.length; k++) {
    const has = rows.slice(k, k + n).filter(dark).length;
    if (has > most) {
      most = has;
      from = k;
    }
  }
  // With some to spare the finding stands among the rows on both sides of it.
  const run = rows.slice(from, from + n);
  if (most > 0 && dark(run.at(-1)!) && !dark(run[0]!)) from = Math.min(rows.length - n, from + Math.floor(run.findIndex(dark) / 2));
  return rows.slice(from, from + n);
}
const only = (d: PlotData, rows: readonly number[]): PlotData => {
  const at = [...rows].sort((a, b) => a - b);
  return {
    rows: at.length,
    cols: d.cols.map((c) => ({
      ...c,
      ...(c.v ? { v: at.map((i) => c.v![i]!) } : {}),
      ...(c.text ? { text: at.map((i) => c.text![i]!) } : {}),
      ...(c.say ? { say: at.map((i) => c.say![i]!) } : {}),
    })),
  };
};
/** Works out where everything goes. Pure: same graph, width and look in, same drawing out, on a server or in a page. */
export function layout(g0: Checked, width: number, o: Options = {}): Laid {
  const { note: _note, noteOn: _on, ...unnoted } = g0.recipe,
    g1: Checked = o.noteless && g0.recipe.note ? { ...g0, recipe: unnoted } : g0,
    g = (o.thrift ?? 0) > 2 ? { ...g1, recipe: lean(g1.recipe) } : g1;
  const phone = width < 480,
    own = formOf(g.recipe.form),
    cut =
      own || COUNTS.includes(g.recipe.form)
        ? g
        : thin(g, o.words === false ? PLOT_LIMITS.sketchMarks : phone ? PLOT_LIMITS.rowsPhone : PLOT_LIMITS.rows);
  const r = cut.recipe,
    look = o.look ?? readLook(),
    m = o.measure ?? guess(look.wide, look.one),
    data = rowsOf(cut);
  let keys = false;
  /** What a tile with words is drawn from and the height its drawing is told of, both less than all of it where all of it would run past its foot. */
  let some = data,
    told = o.height;
  const alike = new Map<PlotData, object>();
  const at = (head: number, last: boolean, wide = width, tall = told) => {
    const blank = (tile = tall) => new Scene(wide, look, m, o.words !== false, o.id ?? "g", head, last, tile),
      s = blank(),
      G = new Graph(r, some, rowsOf(g));
    G.brief = !!o.brief;
    G.thrift = !!o.thrift;
    G.scant = Number(o.thrift ?? 0) > 1;
    G.over = o.over ?? 0;
    G.sums = o.sums !== false && o.words !== false;
    G.same = alike.get(some) ?? alike.set(some, {}).get(some)!;
    s.hopes = G.hopes;
    s.keys = keys;
    s.mute = !G.loud();
    s.hot = [r.strongs ?? r.strong ?? []].flat().flatMap((n) => (n ? [n, G.called(n)].map((q) => q.toLowerCase()) : []));
    if (own) {
      // A person can empty every cell of a column. Nothing stands then, and what was begun is dropped.
      const bare = data.cols.some((c) => c.v?.every((v) => v === null));
      if (data.rows)
        try {
          if (tall) {
            const t = captioned(own, G, tall, blank);
            t.h = tall;
            if (t.hits.x.length) return t;
          } else own.draw(s, G);
          if (s.hits.x.length) return s;
        } catch (e) {
          if (!bare) throw e;
        }
      const none = blank();
      none.h = 1;
      none.said.push("There are no rows to draw");
      return none;
    }
    // Nothing to draw. The checks stop this before it gets here; a page still shouldn't break on it.
    if (r.form !== "few" && !drawable(r, data)) {
      s.h = 1;
      s.said.push("There are no rows to draw");
      return s;
    }
    if (offScale(r, data, G)) {
      s.h = 1;
      s.said.push("The graph can\u2019t be drawn");
      return s;
    }
    if (r.small && r.form !== "few") first().small(s, G);
    else if (r.form === "few") first().few(s, G);
    else if (r.form === "cloud" || (r.form === "nothing" && r.x)) {
      const a = first().averaged(G);
      if (a) first().run(s, a.graph, a.behind);
      else first().plane(s, G);
    } else if (first().twoUnits(G)) first().apart(s, G);
    else if (r.form === "time") first().time(s, G, o.window);
    else if (r.form === "calendar") first().calendar(s, G);
    else if (r.form === "shares") first().shares(s, G);
    else if (r.form === "whole") first().whole(s, G);
    else if (r.form === "spreads") first().spreads(s, G);
    else if (first().isSided(r)) first().sided(s, G);
    else if (r.form === "dated" && r.by && G.col(r.by)?.levels?.length === 2 && G.label(0)) first().swing(s, G);
    else first().strips(s, G);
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
    return {
      svg: s.svg(o.upTo ?? "finding", speak(cut, s.marked()), { w: width, h: o.height }),
      width,
      height: o.height,
      hits: s.hits,
      said: s.said,
      more: [],
      scene: s,
    };
  }
  // A label with no clear place asks for headroom. If more of it doesn't help, the least that did is kept and the words go under the graph.
  const settle = (): Scene => {
    let s = at(o.head ?? 0, o.head !== undefined || !!o.height),
      best = { head: 0, asks: s.asks };
    // Among thousands of marks more room over them rarely helps, and each try is a slow one.
    for (let go = 1, most = s.hits.x.length > PLOT_LIMITS.slim ? 2 : 7; s.want && go <= most; go++) {
      const head = s.head + s.want;
      s = at(head, false);
      if (s.asks < best.asks) best = { head, asks: s.asks };
    }
    return s.want ? at(best.head, true) : s;
  };
  let s = settle();
  if (s.wantKey) {
    keys = true;
    s = settle();
  }
  if (o.height && !own && s.h > o.height + 1) {
    // A plot whose words never get shorter is told of less height than there is. A list too long for its tile even so shows the rows the finding is among, at a size that can be read, and says how many more there are.
    const all = s.list?.rows ?? [],
      dark = s.list?.dark ?? (() => false),
      every = s.list?.all ?? ((i: number) => [i]),
      long = all.length > 2;
    for (let go = 0, best = s; go < (long ? 2 : 6) && s.h > o.height + 1 && told! > o.height * (long ? 0.75 : 0.45); go++) {
      told = Math.floor(told! - (s.h - o.height) * 1.1 - 1);
      const next = settle();
      s = next.h < best.h ? (best = next) : best;
    }
    if (long && s.h > o.height + 1) {
      const line = s.tag * 1.24 + 4,
        what = r.names.rows ?? "";
      told = o.height - line;
      for (let n = all.length - 1; n > 1; n--) {
        some = only(
          data,
          stretch(all, dark, n).flatMap((i) => every(i)),
        );
        s = settle();
        if (s.h <= told + 1 || n < 3) {
          s.write(
            "ground",
            [
              {
                text: `and ${number(all.length - n)} more${/^[a-z][a-z ]{2,20}$/i.test(what) && all.length - n > 1 && all.length === data.rows ? ` ${what}` : ""}`,
                tone: "muted",
              },
            ],
            0,
            o.height - line + 2,
          );
          break;
        }
        n = Math.min(n, Math.max(3, Math.ceil((n * told) / s.h) + 1));
      }
    }
  }
  if (o.height) s.h = o.height;
  // What changes how the picture is read stays in view. How the lines were made waits behind one press.
  const must =
      /starts at|^The line across |^The (?:upright|dotted) line |^(?:Lines join|The line joins) |logarithmic|left out|chosen evenly|no rows|can\u2019t be drawn|starts above zero|^(?:The tall|Tall|Each tall) (?:tick|line)|^(?:Ticks are|The tick is) |^(?:The thick line|Thick lines) |^No |^The scale |^Each grid line |^Along the bottom, |^Press |have a (?:reading|figure) missing$/,
    now = (t: string) => (own ? s.keep.includes(t) || /^There are no rows/.test(t) : must.test(t) || READINGS.test(t)),
    said = s.said.filter(now),
    more = s.said.filter((t) => !now(t));
  if (r.thin && r.thin.shown < r.thin.of) said.push(`Showing ${number(r.thin.shown)} of ${number(r.thin.of)}, chosen evenly`);
  for (const c of r.clamp ?? [])
    said.push(`${number(c.n)} ${c.n === 1 ? "value" : "values"} past ${number(c.at)} ${c.n === 1 ? "is" : "are"} drawn at the edge`);
  // A form that finds no place for the note leaves it to the press.
  if (own) {
    const t = new Graph(r, data).words(r.note);
    if (t && !s.says(t.split(" ").slice(0, 2).join(" "))) more.push(fronted(r.noteOn ?? "", t));
  } else {
    const G = new Graph(r, data);
    if (saidTwice(G)) {
      const at = G.noted()?.rows[0],
        by = G.col(r.by);
      more.push(fronted(at !== undefined && by?.levels && by.v![at] !== null ? G.called(by.levels[by.v![at]!]!, r.by) : "", noteWhole(G)));
    }
  }
  if (g !== g0) {
    const G = new Graph(g0.recipe, rowsOf(g0)),
      at = G.noted()?.rows[0],
      xc = G.col(g0.recipe.x),
      by = G.col(g0.recipe.by);
    more.push(
      fronted(
        [
          at !== undefined && by?.levels && by.levels.length > 1 && by.v![at] !== null ? G.called(by.levels[by.v![at]!]!, g0.recipe.by) : "",
          at !== undefined && xc ? cell(xc, at) : "",
        ]
          .filter(Boolean)
          .join(", "),
        noteWhole(G, true),
      ),
    );
  }
  said.push(...s.below.filter((t) => /[a-z]{3}/i.test(t)).map((t) => t.charAt(0).toUpperCase() + t.slice(1)));
  // That a gap could be chance is in view at every size. Where the drawing had no place for the words they stand under it, and no other line there goes in before them.
  const chance = own ? undefined : new Graph(r, data).note()?.chance,
    onIt = !!chance && s.says(chance);
  if (chance && !onIt) {
    if (!said.some((t) => t.includes(chance))) said.push(chance);
    s.keep.push(...said.filter((t) => t.includes(chance)));
  }
  // Nobody hears the words on a picture, only its label. So where the doubt is written on it, the label says it too. As a line under the graph it is heard there.
  const laid: Laid = {
    svg: s.svg(o.upTo ?? "finding", saidOnly(`${speak(cut, s.marked())}${onIt ? ` ${chance}.` : ""}`, r.hushed)),
    width,
    height: s.h,
    hits: s.hits,
    zoom: s.zoom,
    said: linesLeft(said, r.hushed),
    more: linesLeft([...more, ...s.asides], r.hushed),
    scene: s,
  };
  // A tile whose words have no room is drawn larger and brought down to its box. Where that isn't enough its marks stand alone.
  if (o.height && o.words !== false && !o.roomy && piled(laid.svg, width, o.height, m)) {
    for (const k of LARGER) {
      const more = layout(g0, width * k, { ...o, height: o.height * k, roomy: true });
      if (!piled(more.svg, width * k, o.height * k, m))
        return { ...more, width, height: o.height, svg: more.svg.replace(/ width="[^"]*" height="[^"]*"/, ` width="${width}" height="${o.height}"`) };
    }
    return layout(g0, width, { ...o, words: false });
  }
  return laid;
}

/** True when at least one row has a value in every column the drawing needs. */
function drawable(r: Recipe, d: PlotData): boolean {
  const share = r.form === "shares" ? d.cols.find((c) => c.name === r.y[1])?.v : undefined,
    need = [r.x, r.y[0]].map((n) => d.cols.find((c) => c.name === n)?.v).filter((v) => !!v);
  for (let i = 0; i < d.rows; i++) if (need.every((v) => v[i] !== null) && (!share || share[i])) return true;
  return false;
}

/** A scale that goes up in tens has no place for 0 or less, and a calendar none for a day outside the years 1 to 9999. Said before a tick is worked out: a list of ticks down to 0 never ends. */
function offScale(r: Recipe, d: PlotData, g: Graph): boolean {
  const vals = (n?: string) => d.cols.find((c) => c.name === n)?.v ?? [];
  if ([r.x, ...r.y].some((n) => d.cols.find((c) => c.name === n)?.type === "date" && vals(n).some((v) => v !== null && !isDay(v)))) return true;
  if (!r.log?.length || r.small || ["shares", "whole", "calendar", "dated", "few"].includes(r.form)) return false;
  const flat = !["cloud", "time"].includes(r.form) && !(r.form === "nothing" && r.x),
    on = flat ? [r.y[0]] : [...(r.log.includes("x") ? [r.x] : []), ...(r.log.includes("y") ? r.y : [])];
  return (
    on.some((n) => vals(n).some((v) => v !== null && !(v > 0))) ||
    ((flat || r.log.includes(r.guide?.axis === "x" ? "x" : "y")) && g.lines().some((v) => !(v > 0)))
  );
}

/** The checked graph and a width in, an SVG string out. */
export const draw = (g: Checked, width: number, o: Options = {}): string => layout(g, width, o).svg;

/** What a screen reader hears first. */
export function speak(g: Checked, marks?: Marks): string {
  const r = g.recipe,
    G = new Graph(r, rowsOf(g)),
    own1 = formOf(r.form);
  if (own1) return `${G.words(r.title)}.${r.chance ? ` ${r.chance}.` : ""} ${own1.speak(G)}`;
  const n = r.thin?.of ?? drawn(g),
    said = counts(g, n, false, true, marks);
  if (r.form === "whole")
    return drawable(r, rowsOf(g))
      ? `${G.words(r.title)}. ${first().wholeCount(G, false, marks?.one ?? "dot")} ${first().wholeSaid(G)}`
      : `${G.words(r.title)}.`;
  const cells = r.form === "shares" && drawable(r, rowsOf(g)) ? first().shareCells(G) : [],
    groups = new Set(cells.map((c) => c.x)).size,
    xc = G.col(r.x);
  // Shares are read out as they are printed: "Old window 1 of 6, New signs 5 of 6".
  const what =
    cells.length && cells.length <= 4 && xc?.levels
      ? cells
          .map(
            (c) =>
              `${G.called(xc.levels![c.x]!, r.x!)}${r.by && G.col(r.by)?.levels ? `, ${G.called(G.col(r.by)!.levels![c.k]!, r.by)}` : ""} ${first().ofWhole(G, c)}`,
          )
          .join(", ")
      : cells.length && r.y[1]
        ? `${number(cells.length)} shares${r.x && !xc?.levels ? `, by ${G.name(r.x).toLowerCase().replace(/,.*$/, "")}` : ` in ${number(groups)} groups`}`
        : r.form === "few"
          ? r.y.map((id) => `${own(r.names, id) ?? ""} ${G.value(id)?.text ?? ""}`.trim()).join(", ")
          : r.names.row
            ? `${number(n)} ${(n > 1 && r.names.rows) || plural(r.names.row, n)}`
            : unnamed(r, n, G.col(r.by)?.levels?.length ?? 0);
  return `${G.words(r.title)}.${r.chance ? ` ${r.chance}.` : ""} ${said || `${what}.`}`;
}
/** How many marks there are, by what can be seen, where nothing says what each one is of: "3 lines", "8 rows". */
function unnamed(r: Checked["recipe"], n: number, levels: number): string {
  const [k, w] = r.small === "pair" ? [n, "line"] : r.small === "run" ? (levels > 1 ? [levels, "line"] : [n, "point"]) : [n, "row"];
  return `${number(k)} ${plural(w, k)}${r.each && w === "row" ? `, each ${r.each === "median" ? "a median" : "an average"}` : ""}`;
}
/** Rows with a value on every scale the graph has. */
export function drawn(g: Checked): number {
  const d = rowsOf(g),
    cols = [g.recipe.x, ...(g.recipe.form === "calendar" ? g.recipe.y.slice(0, 1) : g.recipe.y)]
      .map((n) => d.cols.find((c) => c.name === n)?.v)
      .filter((v) => !!v);
  let n = 0;
  for (let i = 0; i < d.rows; i++) if (cols.every((v) => v[i] !== null)) n++;
  return n;
}
/** What each mark is where it isn't one reading, and whether the title or the words over the numbers have said so. A row that is called an average says it itself. A screen reader hears the title and not the words over the numbers. */
function middling(g: Checked, heard = false): { is?: "average" | "median" | "unsure"; said: boolean } {
  const r = g.recipe,
    G = new Graph(r, rowsOf(g));
  if (["few", "shares"].includes(r.form) || /^(?:averages?|means?|medians?)$/i.test(r.names.row ?? "")) return { said: true };
  const over = [r.names.scale, r.only, ...r.y.map((n) => G.name(n))].map(middleIn).find(Boolean),
    /* "Short rests mean slow sprints" speaks of no average. */ told = G.words(r.title).replace(
      /(?<!^|\b(?:the|an?|its|their|our|in|on|and|by|with)\s)\bmeans?\b/gi,
      " ",
    );
  return { is: r.each ?? (r.small ? over : undefined), said: (!heard && !!over) || !!middleIn(told) };
}
/** What a mark is, on its own: "Each dot is an average." over dots that each stand for several readings, "Large dots are averages." among the readings they are of. Nothing where a mark is one reading, or where the page has said so. */
export function markSaid(g: Checked, marks: Marks = marksOf([]), heard = false): string {
  if (formOf(g.recipe.form)) return "";
  const m = middling(g, heard);
  return marks.large
    ? `Large ${marks.all} are ${marks.large}.`
    : m.is && m.is !== "unsure" && !m.said
      ? `Each ${g.recipe.small === "run" ? "point" : marks.one} is ${m.is === "median" ? "a median" : "an average"}.`
      : "";
}
/** What is counted and what each is drawn as: "54 swimmers in 3 age bands, one dot for each age band." The page prints it and a screen reader hears the same. "One dot each" is said only of dots that are each one reading: over averages the line says that they are, or no more than how many there are. */
export function counts(g: Checked, n: number, short: boolean | "least" = false, always = false, marks: Marks = marksOf([])): string {
  // "11 lines, a line each" says it twice.
  const t = saidOnly(counted0(g, n, short, always, marks).replace(/( lines?), (?:a|one) line each\b/, "$1"), g.recipe.hushed),
    o = marks.whisk ? rowsOf(g).cols.find((c) => c.name === g.recipe.y[0])?.out : undefined;
  return o ? saidOnly(whiskerSaid(o, t, short, g.recipe.small === "run", g.recipe.each === "median" ? "median" : "average"), g.recipe.hushed) : t;
}
/** A row called by one of these is a number that was read, so a dot that stands for several of them is none. */
const READING = /^(?:reading|measurement|observation|result|value|score|rating|figure|number|sample)$/i;
function counted0(g: Checked, n: number, short: boolean | "least", always: boolean, marks: Marks): string {
  const means = always ? undefined : g.recipe.names.means;
  if (means) {
    const { means: _, ...names } = g.recipe.names;
    return `${means} ${counted0({ ...g, recipe: { ...g.recipe, names } }, n, short, always, marks)}`.trim();
  }
  const own = formOf(g.recipe.form);
  if (own) return asDrawn(own.count(new Graph(g.recipe, rowsOf(g)), !!short), marks, ownWords(g.recipe));
  const r = g.recipe,
    /* A line from one number to another promises no reading, whatever its ends are. */ lined = r.small === "pair" || (r.small === "run" && !!r.by),
    m = middling(g, always && !lined),
    is = markSaid(g, marks, always && !lined);
  if (r.form === "whole") return drawable(r, rowsOf(g)) ? first().wholeCount(new Graph(r, rowsOf(g)), !!short, marks.one) : "";
  if (r.form === "few" || r.form === "shares") return "";
  if (!r.names.row) return short || always ? "" : is;
  const /* "15 readings shown" of fifteen averages counts what isn't there. */ mean =
      m.is && m.is !== "unsure" && !r.holds && !r.only && !r.thin && !marks.large && READING.test(r.names.row) ? m.is : "",
    rows = (k: number) => (mean ? plural(mean, k) : k === 1 ? r.names.row! : (r.names.rows ?? plural(r.names.row!, k))),
    of = Number(/^\d[\d,]*/.exec(r.holds ?? "")?.[0].replace(/,/g, "") ?? NaN);
  // "54 swimmers in 3 age bands", and "70 readings from 14 swatches" where each thing was measured more than once.
  const many = `${r.holds && !(of < n) ? `${r.holds} in ` : ""}${number(n)} ${rows(n)}${of < n ? ` from ${r.holds}` : ""}${r.only ? ` ${r.only}` : ""}`;
  const /* "each dot an average" */ mid = is.replace(/^Each (.+) is (.+)\.$/, "each $1 $2"),
    shown = short === "least" || always || r.holds || r.only || r.thin ? "" : " shown",
    /* A student's own average is still one dot for that student. Only a row called a reading, whose dot is an average of several, is neither. */ own1 =
      !r.holds && !r.only && !r.thin && !READING.test(r.names.row);
  // In a table of a few rows a row is a name or a point, and in a wide one each thing is a line.
  if (r.small) {
    const lines = r.small === "run" && r.by ? (rowsOf(g).cols.find((c) => c.name === r.by)?.levels?.length ?? 0) : 0;
    if (!always && r.small === "run" && r.by && lines < 2) return "";
    // The line is left out where it adds nothing. Where rows were left out it says how many are drawn. Otherwise it goes for a few rows, or up to a dozen when the page already says what they are, and the points of one line, whose steps are named under it.
    // It goes too when the title gives the number itself, "13 of 16 dogs", and when the rows are steps of one scale: nobody counts percentiles.
    const things = lines || n,
      levels1 = rowsOf(g).cols.find((c) => c.name === r.by)?.levels ?? [],
      /* Rows of people by code stand without a name, so what a line is has to be said. */ nameless =
        r.small === "pair" && codedPeople(levels1, r.names.row),
      steps = !nameless && ["names", "pair", "sides"].includes(r.small) && !!stepsOf(levels1);
    if (
      !always &&
      spare(g) &&
      (things < 4 ||
        steps ||
        (r.small !== "points" && saysNumber(new Graph(r, rowsOf(g)).words(r.title), things) && named(g)) ||
        (r.small === "run" && !r.by && n <= 12) ||
        (r.small !== "points" && things <= 12 && (named(g) || labelled(g)) && !nameless))
    )
      return short ? "" : is;
    const one1 = r.holds ? ` for each ${r.names.row}` : " each",
      by = (r.names[r.by ?? ""] ?? "").toLowerCase(),
      own = by.split(/\s+/).pop() === r.names.row.toLowerCase().split(/\s+/).pop() || !/^[a-z][a-z ]+$/.test(by) || /s$/.test(by);
    if (!lined && m.is && (short || is || !own1)) return short || !is ? `${many}${shown}.` : `${many}, ${mid}.`;
    // The rows of a graph of lines are its points, so what they are is said with the lines they make up.
    const t =
      lines && !own
        ? `${many}${by === "kind" ? "" : ","} ${by === "kind" ? `in ${number(lines)} lines` : `one line for each ${by}`}.`
        : lines
          ? `${number(lines)} ${rows(lines)}, one line each.`
          : r.small === "pair"
            ? `${many}, one line${one1}.`
            : r.small === "sides"
              ? `${many}, ${marks.two}${one1}.`
              : r.small === "run" && r.y.length > 1
                ? `${many}, ${marks.two}${one1}.`
                : `${many}, one ${marks.one}${one1}.`;
    return is && !short ? `${t.slice(0, -1)}; ${is.charAt(0).toLowerCase()}${is.slice(1)}` : t;
  }
  // Where only some of the rows are drawn, nothing is drawn for each of them: another line says how many are.
  const some = !!r.thin && r.thin.shown < r.thin.of;
  // With no room for what a mark is, "300 seeds shown" still says what the number counts. Alone, "300 seeds" is a scrap.
  return short
    ? `${many}${shown}.`
    : r.form === "spreads"
      ? r.y.length < 2 && first().dotted(new Graph(r, rowsOf(g))) < n
        ? `${many} counted, ${number(first().dotted(new Graph(r, rowsOf(g))))} drawn.`
        : `${many}, all of them counted.`
      : marks.large
        ? /* "70 readings from 14 swatches, and their averages": the averages are the readings', and not the swatches'. */ `${many}${r.holds || r.only ? "," : ""} and their ${marks.large}.`
        : some || n > 2000
          ? `${many}.`
          : r.form === "calendar"
            ? `${many}, one line each.`
            : is
              ? `${many}, ${mid}.`
              : m.is && !own1
                ? `${many}${shown}.`
                : `${many}, ${r.form === "time" && !r.by && r.y.length > 1 ? marks.two : `one ${marks.one}`} each.`;
}
/** Whether the count line of a small table says only what can be seen. Where rows were left out it is needed: it says how many are drawn. */
export const spare = (g: Checked): boolean => {
  const r = g.recipe;
  return (
    !!r.small &&
    !r.holds &&
    !r.only &&
    !r.notes?.some(
      (t) =>
        /* What was typed after a number isn't a row. */ !/^Typed with a /.test(t) && /left out|\bmissing\b|\b(?:is|are)n't drawn|\bonly$/.test(t),
    )
  );
};
/** Whether every row or line stands beside a name in words, so what one is can be read there. "H07" and "3" are codes, and leave the reader asking. */
function labelled(g: Checked): boolean {
  const c = rowsOf(g).cols.find((q) => q.name === g.recipe.by),
    l = c?.levels?.filter((_, k) => c.v?.includes(k));
  return !!l?.length && l.every((t) => /\p{L}{3}/u.test(t));
}
/** Whether the title, a scale's name or the rows' own names already say what a row is: "ferries" in the title, "Room 12" for a room. */
function named(g: Checked): boolean {
  const r = g.recipe,
    w = r.names
      .row!.toLowerCase()
      .split(/\s+/)
      .pop()!
      .replace(/ies$|y$/, "")
      .replace(/(ss|sh|ch|x)es$/, "$1")
      .replace(/s$/, "")
      .replace(/[^a-z]/g, ""),
    G = new Graph(r, rowsOf(g)),
    page = [
      G.words(r.title),
      ...r.y.map((n) => G.name(n)),
      r.names.scale ?? "",
      r.x ? G.name(r.x) : "",
      ...(rowsOf(g).cols.find((c) => c.name === r.by)?.levels ?? []).map((l) => G.called(l, r.by)),
    ]
      .join(" ")
      .toLowerCase();
  return w.length > 1 && new RegExp(`(?<![a-z])${w}(?:s|es|y|ies)?(?![a-z])`).test(page);
}

/** The numbers behind the picture, for a screen reader: each group's count, middle and ends, then the picked-out rows. */
export function table(g: Checked): string {
  const r = g.recipe,
    data = rowsOf(g),
    G = new Graph(r, data),
    cap = `<caption>${esc(G.words(r.title))}</caption>`;
  const own1 = formOf(r.form);
  if (own1) {
    const t = own1.table(G);
    return `<table>${cap}<thead><tr>${t.heads.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${t.rows
      .map(
        (q) =>
          `<tr><th scope="row">${esc(q[0]!)}</th>${q
            .slice(1)
            .map((v) => `<td>${esc(v)}</td>`)
            .join("")}</tr>`,
      )
      .join("")}</tbody></table>`;
  }
  if (r.form === "few")
    return `<table>${cap}<tbody>${r.y
      .map((id) => {
        const v = r.stated.find((q) => q.id === id) ?? G.value(id);
        return v ? `<tr><th scope="row">${esc(own(r.names, id) ?? id)}</th><td>${esc(v.text)}${v.pm ? ` ± ${v.pm}` : ""}</td></tr>` : "";
      })
      .join("")}</tbody></table>`;
  if (r.small) return smallTable(G, cap);
  if (r.form === "shares") return shareTable(G, cap, data);
  if (r.form === "whole") return first().wholeTable(G, cap);
  if (r.form === "dated") return dateTable(G, cap, data);
  const vn = r.y,
    by = data.cols.find((c) => c.name === r.by),
    groups = by?.levels ?? ["All"],
    rows: string[] = [];
  for (const n of vn) {
    const c = G.col(n);
    if (!c?.v || c.levels) continue;
    const v = G.val(n),
      show = c.type === "date" ? dateShow(c.v) : null,
      f = (x: number, d = 0) => (show ? date(x, show) : unit(number(x, (c.dp ?? 0) + d), c.unit));
    groups.forEach((name, k) => {
      const q = v.filter((x, i): x is number => x !== null && (!by || by.v![i] === k));
      if (q.length)
        rows.push(
          `<tr><th scope="row">${esc(vn.length > 1 ? `${G.name(n)}, ${by ? G.called(name, r.by) : name}` : by ? G.called(name, r.by) : name)}</th><td>${number(q.length)}</td><td>${esc(f(median(q)))}</td><td>${esc(f(mean(q), 1))}</td><td>${esc(f(Math.min(...q)))}</td><td>${esc(f(Math.max(...q)))}</td></tr>`,
        );
    });
  }
  const facts = r.facts.map(
    (f) => `<tr><th scope="row">${esc(factSaid(G, f, data))}</th><td colspan="5">${esc(f.text)}${f.of ? ` of ${number(f.of)}` : ""}</td></tr>`,
  );
  const sums = data.cols.find((c) => c.how && vn.includes(c.name)),
    each =
      sums && sums.v!.length <= 120
        ? sums
            .how!.map((t, i) => (t && sums.v![i] !== null ? `<tr><th scope="row">${esc(cell(sums, i))}</th><td colspan="5">${esc(t)}</td></tr>` : ""))
            .join("")
        : "";
  return `<table>${cap}<thead><tr><th scope="col">Group</th><th scope="col">Rows</th><th scope="col">Median</th><th scope="col">Average</th><th scope="col">Smallest</th><th scope="col">Largest</th></tr></thead><tbody>${rows.join("")}${facts.join("")}${each}</tbody></table>`;
}

/** A timeline is its dates: each event with its own, first to last. A long one says how many there are, and its ends. */
function dateTable(G: Graph, cap: string, data: PlotData): string {
  const r = G.r,
    c = G.col(r.x),
    v = c?.v ?? [],
    by = data.cols.find((q) => q.name === r.by),
    is = v.flatMap((d, i) => (d === null ? [] : [i])).sort((a, b) => v[a]! - v[b]! || a - b),
    show = dateShow(is.map((i) => v[i]!)),
    on = (i: number) => c?.say?.[i] || date(v[i]!, show),
    kind = (i: number) => {
      const k = by?.v?.[i];
      return typeof k === "number" ? G.called(by!.levels?.[k] ?? "", r.by) : "";
    };
  const one = r.names.row ? r.names.row.charAt(0).toUpperCase() + r.names.row.slice(1) : "Row",
    row = (name: string, text: string) => `<tr><th scope="row">${esc(name)}</th><td>${esc(text)}</td></tr>`,
    told = G.label(0) && (by || is.some((i) => G.did(i))),
    lines =
      is.length <= 60
        ? is.map((i, k) =>
            row(
              G.label(i) || [kind(i), number(k + 1)].filter(Boolean).join(" "),
              told ? [on(i), G.did(i) || kind(i)].filter(Boolean).join(", ") : on(i),
            ),
          )
        : [row(r.names.rows ?? "Rows", number(is.length)), row("First", on(is[0]!)), row("Last", on(is.at(-1)!))];
  return `<table>${cap}<thead><tr><th scope="col">${esc(one)}</th><th scope="col">${esc(G.name(r.x) || "Date")}</th></tr></thead><tbody>${lines.join("")}${r.facts.map((f) => row(factSaid(G, f, data), `${f.text}${f.of ? ` of ${number(f.of)}` : ""}`)).join("")}</tbody></table>`;
}
/** A few rows are the numbers: each is printed, and a wide table keeps its own shape. */
/** A finding's row in the hidden table, in words: what was worked out, of what, in which rows. */
const KINDS: Record<string, string> = book({
  rows: "Rows",
  count: "Rows",
  share: "Share",
  mean: "Average",
  median: "Median",
  sum: "Total",
  p95: "95 in every 100 are under",
  min: "Smallest",
  max: "Largest",
  value: "Value",
  diff: "Difference",
  change: "Change",
  percent: "Change",
  ratio: "Times as many",
  link: "How closely the two move together, from \u22121 to 1",
  slope: "Slope",
  fit: "How well the straight line fits, from 0 to 1",
  past: "How far from the line",
  tail: "Rows past the line",
  top: "Rows among the largest",
});
const OPS: Record<string, string> = { "=": "", "!=": "not ", "<": "under ", "<=": "up to ", ">": "over ", ">=": "" };
function factSaid(G: Graph, f: Fact, data: PlotData): string {
  if (f.id === G.r.guide?.at && f.kind === "min")
    return `The line on the graph${G.r.guide!.name ? `, ${G.r.guide!.name.charAt(0).toLowerCase()}${G.r.guide!.name.slice(1)}` : ""}`;
  // "Day" before "Day 2" says it twice, and a slope is so much for each so many.
  const head = (n: string, v: string) => (/^[ :]/.test(v.slice(n.length)) && v.toLowerCase().startsWith(n.toLowerCase()) ? "" : `${n} `),
    xu = f.kind === "slope" ? G.col(f.cols[1])?.unit : undefined,
    step = f.kind === "slope" && xu ? `for each ${f.step && f.step !== 1 ? `${number(f.step)}${/^[%°]$/.test(xu) ? "" : " "}` : ""}${xu}` : "";
  // "From 15 July 2024" is from its first minute, so midnight adds nothing. A time with no day keeps its own.
  const cut = (n: string, v: string) => {
    const c = G.col(n);
    return c?.levels ? G.called(v, n) : c && c.type !== "date" && !asYears(c, c.v ?? []) ? commas(v, [{ value: Number(v) }]) : v;
  };
  const day = (v: string, op: string) =>
      /^\d{4}-\d\d-\d\d$/.test(v) || (/T00:00Z$/.test(v) && /^(?:>=|<)$/.test(op) && !/^2000-01-0[12]/.test(v))
        ? date(Date.parse(v) / 864e5, "day")
        : /T\d\d:\d\dZ$/.test(v)
          ? date(Date.parse(v) / 864e5, "time")
          : v,
    cs = conditions(
      f.where,
      data.cols.map((c) => c.name),
    ),
    only =
      first().twoUnits(G) && G.r.names[f.id]
        ? [G.r.names[f.id]!]
        : cs
            ?.filter((c) => c.col)
            .map((c) =>
              G.col(c.col)?.type === "date"
                ? `${{ ">=": "from ", ">": "after ", "<": "before ", "<=": "up to ", "=": "", "!=": "not " }[c.op]}${day(c.value, c.op)}`
                : `${c.op === "=" ? head(G.name(c.col), cut(c.col, c.value)) : `${G.name(c.col)} `}${OPS[c.op]}${cut(c.col, c.value)}${c.op === ">=" ? " or more" : ""}`,
            );
  return [
    `${KINDS[f.kind] ?? "Value"}${f.cols[0] && !["rows", "count", "tail", "top", "link", "fit"].includes(f.kind) && !cs?.some((c) => c.col === f.cols[0]) ? `, ${G.name(f.cols[0])}` : ""}`,
    ...(step ? [step] : []),
    ...(only ?? []),
  ].join(", ");
}
function shareTable(G: Graph, cap: string, data: PlotData): string {
  const r = G.r,
    xc = G.col(r.x)!,
    by = G.col(r.by),
    cells = first()
      .shareCells(G)
      .sort((a, b) => a.x - b.x || a.k - b.k),
    few = new Set(cells.map((c) => c.x)).size <= 8;
  const heads = [
    G.name(r.x!),
    ...(by?.levels ? [G.name(r.by!)] : []),
    r.y[1] ? G.name(r.y[0]!) : "Count",
    r.y[1] ? G.name(r.y[1]) : "Out of",
    "Share",
  ];
  const lines = cells.map((c) => [
    xc.levels ? G.called(xc.levels[c.x]!, r.x) : xc.type === "date" ? date(c.x, dateShow(xc.v!)) : number(c.x, xc.dp ?? 0),
    ...(by?.levels ? [G.called(by.levels[c.k]!, r.by)] : []),
    number(c.a),
    number(c.b),
    `${number((100 * c.a) / c.b, 1)}%`,
  ]);
  // A share over a run of weeks isn't one of the rows above, so it has its own.
  // Groups of rows have the names the picture gives them, and a place along the names that no line is drawn at is no reading.
  const own = new Map((by ? null : first().grouped(G, r.x!, [...new Set(cells.map((c) => c.x))]))?.map((b) => [b.id, b.name]) ?? []);
  const facts = r.facts
    .filter((f) => own.has(f.id) || ((!few || !["share", "count", "rows"].includes(f.kind)) && !(own.size && f.kind === "min" && f.cols[0] === r.x)))
    .map((f) => `<tr><th scope="row">${esc(own.get(f.id) ?? factSaid(G, f, data))}</th><td colspan="${heads.length - 1}">${esc(f.text)}</td></tr>`);
  return `<table>${cap}<thead><tr>${heads.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${lines
    .map(
      (q) =>
        `<tr><th scope="row">${esc(q[0]!)}</th>${q
          .slice(1)
          .map((v) => `<td>${esc(v)}</td>`)
          .join("")}</tr>`,
    )
    .join("")}${facts.join("")}</tbody></table>`;
}
function smallTable(G: Graph, cap: string): string {
  const r = G.r,
    by = G.col(r.by),
    x = r.x ? G.val(r.x) : [],
    line = (q: string[]) =>
      `<tr><th scope="row">${esc(q[0]!)}</th>${q
        .slice(1)
        .map((v) => `<td>${esc(v)}</td>`)
        .join("")}</tr>`,
    page = (heads: string[], rows: string[][]) =>
      `<table>${cap}<thead><tr>${heads.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(line).join("")}</tbody></table>`;
  const cell = (n: string, i: number) => {
    const c = G.col(n)!;
    return asYears(c, c.v ?? []) && c.v?.[i] != null ? String(c.v[i]) : withSpread(G, n, i);
  };
  if (r.small === "run" && by?.levels) {
    const at = [...new Set(x.filter((v) => v !== null))].sort((a, b) => a! - b!);
    return page(
      [G.name(r.by!), ...at.map((v) => cell(r.x!, x.indexOf(v)))],
      by.levels.map((l, k) => [
        G.called(l, r.by),
        ...at.map((v) => {
          const i = x.findIndex((q, j) => q === v && by.v![j] === k);
          return i < 0 ? "" : cell(r.y[0]!, i);
        }),
      ]),
    );
  }
  const cols = [...new Set([r.by, r.x, ...r.y].filter((n): n is string => !!n))],
    named = !by && r.small === "points" && !!G.label(0);
  // Where the rows stand in groups with a number of their own, each says which it is in, and the groups come after them.
  const sets =
    r.small === "names" && by?.v
      ? first().grouped(
          G,
          r.by!,
          by.v.map((v) => v ?? -1),
        )
      : null;
  return page(
    [...(named ? [r.names.row ?? "Name"] : []), ...cols.map((n) => G.name(n)), ...(sets ? ["Group"] : [])],
    [
      ...Array.from({ length: G.n }, (_, i) => [
        ...(named ? [G.label(i)] : []),
        ...cols.map((n) => cell(n, i)),
        ...(sets ? [sets.find((b) => b.rows.includes(i))!.name] : []),
      ]),
      ...(sets ?? []).map((b) => [`${b.name}${b.word ? `, ${b.word}` : ""}`, b.text, ""]),
    ],
  );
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
  const log =
    nums[0] && Math.min(...col(nums[0])!.v!.filter((q): q is number => q !== null)) > 0 && span(nums[0]) > 100 ? (["y"] as ("x" | "y")[]) : undefined;
  return {
    recipe: {
      ...r,
      form: m.form,
      small: undefined,
      x: two ? nums[1] : m.form === "time" || m.form === "dated" || m.form === "calendar" ? date : undefined,
      y,
      by: group,
      mark: f.id,
      title: m.title,
      note: undefined,
      tested: undefined,
      minis: [],
      centre: ((k) => (k === "mean" || k === "median" ? k : r.centre))(r.facts.find((q) => q.id === f.parts?.[0])?.kind ?? f.kind),
      steps: undefined,
      guide: undefined,
      window: undefined,
      unclear: undefined,
      names:
        m.title.toLowerCase().startsWith((r.names[y[0] ?? ""] ?? "\u0000").replace(/,(?!\d).*$/, "").toLowerCase()) && !two
          ? { ...r.names, [y[0]!]: "" }
          : r.names,
      log,
      clamp: undefined,
    },
    data,
  };
}
