import { graphVars, plated } from "@/lib/graph-vars";
import { recheck } from "@/lib/graphs/recheck";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { layout, readLook, type Checked, type Laid } from "./draw";
import type { Step } from "./draw/core";
import { figure } from "./draw/figure";
import { sketch, type Sketch } from "./draw/sketch";
import { esc, fewer } from "./draw/text";
import { cleared, comes, edgesIn, markedIn, meetsIn, type Marked } from "./meets";
import { numbers } from "./numbers";

/**
 * A stored graph, checked and drawn on the server (decision 0046). Everything here takes the recipe and its
 * rows as they came and checks them itself (lib/graphs/recheck.ts), so no caller can hand it a drawing or a
 * number that wasn't worked out. It answers null when the graph doesn't hold up, and the page shows the plain
 * `chart` stored beside it.
 */

/** The three widths the server draws. The stylesheet shows the widest that fits the graph's box. */
export const WIDTHS = [320, 520, 680] as const;
const SIZES = ["phone", "mid", "wide"] as const;
/** The preview's size, for a step in a project's story. */
const SMALL = { w: 150, h: 100 } as const;

/** Recent work, kept while the server stays up. The oldest goes first once it holds more than `cap` characters. */
export class Recent<T> {
  private readonly kept = new Map<string, { value: T; size: number }>();
  private total = 0;
  constructor(private readonly cap: number) {}
  get(key: string, make: () => T, weigh: (v: T) => number): T {
    const had = this.kept.get(key);
    if (had) {
      this.kept.delete(key);
      this.kept.set(key, had);
      return had.value;
    }
    const value = make(), size = key.length + weigh(value);
    if (size > this.cap) return value;
    this.kept.set(key, { value, size });
    this.total += size;
    for (const [k, v] of this.kept) {
      if (this.total <= this.cap) break;
      this.kept.delete(k);
      this.total -= v.size;
    }
    return value;
  }
  get size() {
    return this.kept.size;
  }
}
const recent = new Recent<unknown>(6_000_000);
/** The whole recipe and every row are in the key, so a changed number is a different graph. */
export const keep = <T>(what: string, recipe: unknown, rows: unknown, make: () => T): T =>
  recent.get(`${what} ${JSON.stringify([recipe, rows])}`, make, (v) => JSON.stringify(v)?.length ?? 0) as T;

/** The graph after the server's own check, with its rows beside the recipe, or null. */
export const checked = (recipe: unknown, rows?: unknown): Checked | null =>
  keep("checked", recipe, rows, () => {
    const r = recheck(recipe, rows);
    return r.ok ? { recipe: { ...r.graph.recipe, data: undefined }, data: r.graph.data } : null;
  });

export const lookOf = (theme: PortfolioTheme) => {
  const vars = graphVars(theme);
  return readLook((n) => vars[n as `--g-${string}`]);
};
/** An id that is the same for the same graph and look, and different for any other. */
const idOf = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i);
  return `g${(h >>> 0).toString(36)}`;
};

export type Drawn = { id: string; html: string; graph: Checked };
/** The whole graph for a page: title, drawing, small graphs, the quiet lines and the table. */
export const drawGraph = (recipe: unknown, rows: unknown, theme: PortfolioTheme): Drawn | null =>
  keep(`graph ${theme.id}`, recipe, rows, () => {
    const graph = checked(recipe, rows);
    if (!graph) return null;
    const id = idOf(theme.id + JSON.stringify(graph)), { html, drawings } = figure(graph, WIDTHS, { id, look: lookOf(theme), live: true });
    return { id, html: finish(html, drawings.slice(0, WIDTHS.length), graph, id), graph };
  });

/** The drawing alone, up to one layer. Each step holds the same place for all it shares with the full graph. */
export const drawStep = (recipe: unknown, rows: unknown, theme: PortfolioTheme, upTo: Step, small = false): string | null =>
  keep(`${upTo}${small ? " small" : ""} ${theme.id}`, recipe, rows, () => {
    const graph = checked(recipe, rows);
    if (!graph) return null;
    const look = lookOf(theme), id = idOf(theme.id + JSON.stringify(graph));
    if (small) return layout(graph, SMALL.w, { look, upTo, id: `${id}s`, words: false, height: SMALL.h }).svg;
    return `<div class="gx-box"><div class="gx-plot">${WIDTHS.map((w, i) => `<div data-size="${SIZES[i]}">${layout(graph, w, { look, upTo, id: `${id}t${w}` }).svg}</div>`).join("")}</div></div>`;
  });

/**
 * The widths it is drawn at under a project's steps, where a phone leaves it less room than a page does (decision 0053).
 * On a plate (`plated`), the plate's edges take 24 pixels of each. components/exhbt/story-css.ts shows the widest that fits, by the same numbers.
 */
const LINE_SIZES = [["small", 256], ["phone", 320], ["mid", 480], ["wide", 640]] as const;
const PLATE = 24;
/** The widths it is drawn at in a look. */
export const lineWidths = (theme: PortfolioTheme): number[] => LINE_SIZES.map(([, full]) => (plated(theme) ? full - PLATE : full));

export type DrawnLine = {
  id: string;
  /** The drawing alone, with the project's line coming into it where it has a line of its own to meet. */
  plot: string;
  /** Everything the whole figure says round the drawing, for behind a press: its title, how it was tested, what is left out, the small graphs and the numbers. */
  foot: string;
  /** What the finding is, for the browser to find the meeting point again when it redraws. */
  marked: Marked;
  /** Whether the line comes into it at every width. */
  meets: boolean;
  /** The words along its edges. */
  edges: string[];
  graph: Checked;
};
/** The graph a project's line runs into: the drawing at rest, and the rest of the figure to open. */
export const drawLine = (recipe: unknown, rows: unknown, theme: PortfolioTheme): DrawnLine | null =>
  keep(`line ${theme.id}`, recipe, rows, () => {
    const whole = drawGraph(recipe, rows, theme);
    if (!whole) return null;
    const { graph, html } = whole, look = lookOf(theme), id = `${whole.id}l`, marked = markedIn(graph.recipe);
    const widths = lineWidths(theme);
    const drawings = LINE_SIZES.map(([size], i) => {
      const w = widths[i]!;
      const { svg } = layout(graph, w, { look, id: `${id}${w}` });
      return { size, svg, meets: meetsIn(svg, marked) };
    });
    const meets = drawings.every((d) => d.meets), part = (re: RegExp) => re.exec(html)?.[0] ?? "";
    // The title says where it may break with markup of its own, which a label can't hold.
    const title = part(/(?<=<h3 class="gx-title"[^>]*>)[\s\S]*?(?=<\/h3>)/), name = title.replace(/<[^>]*>/g, "");
    const plot = `<div class="gx-box"><figure class="gx-figure" aria-label="${name}"><div class="gx-plot" data-main tabindex="0">${drawings
      .map((d) => `<div data-size="${d.size}">${meets ? comes(d.meets!) + cleared(d.svg, d.meets!) : d.svg}</div>`)
      .join("")}</div>${part(/<div class="gx-jumps"[\s\S]*?<\/div>/)}</figure></div>`;
    // Nothing in it is behind a second press.
    const caption = part(/<figcaption class="gx-foot">[\s\S]*?<\/figcaption>/).replace(/^<figcaption|<\/figcaption>$/g, (t) => (t[1] === "/" ? "</div>" : "<div")).replace(/<details class="gx-more"><summary>(.*?)<\/summary>([\s\S]*?)<\/details>/, '<div class="gx-more"><p>$1</p>$2</div>');
    const foot = `<div class="gx-box"><p class="gx-says">${title}</p>${part(/<p class="gx-each">[\s\S]*?<\/p>/)}${part(/<div class="gx-minis"[\s\S]*?(?=\n<figcaption)/)}${caption}${part(/<button type="button" class="graph-see"[\s\S]*(?=<\/figure>)/)}</div>`;
    return { id, plot, foot, marked, meets, edges: edgesIn(drawings[0]!.svg), graph };
  });

/** The tile's drawing, to store in the recipe as `sketch` when a project is saved. Worked out here, never taken from the browser. */
export const drawSketch = (recipe: unknown, rows?: unknown): Sketch | null => {
  const graph = checked(recipe, rows);
  return graph && sketch(graph);
};

/** What the page needs round the kit's figure: each width's own small print, room for the jump buttons, and the button that opens the numbers. */
function finish(html: string, mains: Laid[], graph: Checked, id: string): string {
  // `data-few` says how many of its lines the kit moved behind the press, to keep to forty words.
  const few = /<span data-said data-few="(\d+)">/.exec(html)?.[1], lines = mains.map((l) => fewer(l.said, Number(few ?? 0), l.scene.keep));
  const said = lines.map((l) => (l.length ? ` ${l.map((t) => (/[.!?]$/.test(t) ? t : `${t}.`)).join(" ")}` : ""));
  // The kit prints the widest drawing's lines. A phone's drawing can show fewer marks, and has to say so.
  if (new Set(said).size > 1) html = html.replace(/<span data-said(?: data-few="\d+")?>[\s\S]*?<\/span>/, () => `<span data-said${few ? ` data-few="${few}"` : ""}>${said.map((t, i) => `<span data-size="${SIZES[i]}">${esc(t)}</span>`).join("")}</span>`);
  // Each drawing keeps its own height where its box is a little narrower, as the script's will, so the two can change places in view (css.ts).
  html = html.replace(/<svg class="gx"[^>]*? height="([\d.]+)"/g, (m, h) => `${m} style="--h:${h}px"`);
  // The script adds buttons that move a long run's window. Their row is here from the start, so nothing below it moves.
  const jumps = mains[0]?.zoom?.jumps;
  if (jumps) html = html.replace(/<div class="gx-minis"|\n<figcaption/, (m) => `<div class="gx-jumps" data-held>${jumps.map((j) => `<button type="button" tabindex="-1">${esc(j.name)}</button>`).join("")}</div>${m}`);
  return html.replace(/<div class="gx-sr">[\s\S]*<\/div>(?=<\/figure>)/, () => `<button type="button" class="graph-see" aria-expanded="false" aria-controls="${id}n">See the numbers</button><div class="gx-sr" id="${id}n">${numbers(graph)}</div>`);
}
