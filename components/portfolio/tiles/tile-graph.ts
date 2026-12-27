import { layout as drawnAt, readLook, speak, thin, type Checked, type Laid, type Look } from "@/components/graphs/draw";
import type { Box } from "@/components/graphs/draw/place";
import { sketchSvg } from "@/components/graphs/draw/sketch";
import { esc } from "@/components/graphs/draw/text";
import { checked, Recent, WIDTHS } from "@/components/graphs/drawn";
import { cleared, markedIn, meetsIn, type Meets } from "@/components/graphs/meets";
import { graphVars } from "@/lib/graph-vars";
import { held } from "@/lib/graphs/forms";
import { fetchForm } from "@/lib/graphs/forms/one";
import { MORE_FORMS } from "@/lib/graphs/limits";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { roomOf, type Room } from "@/lib/tiles/room";
import type { GraphPlace, GraphView, TileGraphic, ViewName } from "./tile-ctx";

/**
 * A project's graph as a tile draws it (decision 0050), by the engine that draws it on the project's own page. Medium
 * is its shape and no words. Large and Full print both scales with their names, and the names of its groups and lines.
 * The finding's own note is left off: the tile's heading has just said it. In a small table, where each value stands beside
 * its mark, the finding's number stays: without it the row that matters most would be the one with a hole in it.
 *
 * It is worked out from the tile's place, for four widths of wall, so the server writes it into the page and nothing
 * moves after. Drawings are kept in memory while the server stays up. The browser's first load never imports this: the
 * editor (./Soon.tsx) and a hand on a graph (./feel.ts) fetch it.
 */

/** The most marks a tile draws, on a laptop, on a phone and without words: cut evenly from every group, with the picked-out rows kept. */
const MARKS = 1200;
const SLIM_MARKS = 600;
const BARE_MARKS = 600;
/** The most characters of rows a page carries so a hand can read them. */
const DATA = 24_000;

/** Which wall each drawing is for, and how many pixels one unit is there, so its words come out 12 to 17 pixels on every one of them, and a long table's 10 at the least. */
const VIEWS: readonly { at: ViewName; slim: boolean; unit: number }[] = [
  { at: "s", slim: true, unit: 0.82 },
  { at: "m", slim: true, unit: 1.35 },
  { at: "l", slim: false, unit: 0.76 },
  { at: "xl", slim: false, unit: 1 },
];
const kept = new Recent<TileGraphic | null>(4_000_000);

/** Whether a form is one of the newer ones, each a module of its own that draws its own tile (lib/graphs/forms). */
const isOwn = (form?: string): boolean => (MORE_FORMS as readonly (string | undefined)[]).includes(form);
/** Whether a graph in this form can be drawn now, and the fetch of its code, for a tile drawn in the browser (./Soon.tsx). A server has them all. */
export const drawsNow = (form?: string): boolean => !isOwn(form) || held(form!);
export const codeOf = (form?: string): Promise<void> | undefined => (form ? fetchForm(form) : undefined);

/** The graph's drawings for a tile in this place, or null when there is nothing to draw: no recipe, or one that doesn't agree with its rows. */
export function drawTile(p: GraphPlace): TileGraphic | null {
  const { graph: g, sketch, work } = p.tile;
  if (!g && !sketch) return null;
  const key = JSON.stringify([p.theme.id, p.size, p.wide.w, p.wide.h, p.type, p.pair ?? null, p.only, work.line.length, g ?? sketch, sketch?.value]);
  return kept.get(key, () => drawn(p), (v) => JSON.stringify(v)?.length ?? 0);
}

function drawn({ tile, size, wide, theme, type, pair, only }: GraphPlace): TileGraphic | null {
  const whole = tile.graph && checked(tile.graph.recipe, tile.graph.rows);
  const worded = size > 2;
  if (!whole) {
    // The rows aren't here (the editor asks for them only when a tile is large), so Medium has the small drawing kept with the project.
    if (worded || !tile.sketch) return null;
    const svg = sketchSvg(tile.sketch);
    return { views: [{ at: "s", svg, w: 100, h: 100, meets: null }], said: "", data: null };
  }
  const g = unnoted(fewer(whole, worded ? MARKS : BARE_MARKS));
  const room = roomOf(tile.work, { size, wide, phone: { w: 2 }, shows: "graph", pair }, theme.id, type);
  const done = new Map<ViewName, GraphView>(), keep = (at: ViewName, v: GraphView) => (done.set(at, v), v);
  // Without words nothing in it is too small to read, so one drawing does for both phones and one for both laptops.
  const views = VIEWS.filter((v) => (worded ? !only || v.at === only : (v.at === "s" && (!only || only === "s" || only === "m")) || (v.at === "xl" && (!only || only === "l" || only === "xl")))).map((v, i, all) => {
    // A newer form is drawn to its room alone, so two walls that leave it the same room show the same drawing.
    const same = worded && isOwn(g.recipe.form) ? all.slice(0, i).find((o) => o.slim === v.slim) : undefined;
    return same ? renamed(done.get(same.at)!, v.at) : keep(v.at, view(g, theme, v.at, room[v.slim ? "phone" : "wide"], v.unit, worded));
  });
  return { views, said: worded ? speak(whole) : "", data: worded && JSON.stringify(g).length <= DATA ? g : null };
}

/** A graph of how often each value came up counts every row, so it is always drawn from all of them. So does every newer form: a map without some of its places would be another map. */
const fewer = (g: Checked, cap: number) => (g.recipe.form === "spreads" || g.recipe.form === "shares" || isOwn(g.recipe.form) ? g : thin(g, cap));
/** Whether a graph prints the value of each of its marks beside it. */
const prints = ({ recipe: r }: Checked) => !!r.small || r.form === "shares";
/** The words a drawing prints, sorted, without the numbers along its scale. */
const printedIn = (svg: string) => [...svg.matchAll(/<text class="([^"]*)"[^>]*>([^<]*)</g)].flatMap((m) => (/\bgx-tk\b/.test(m[1]!) ? [] : m[2]!.trim().split(/\s+/))).sort();
/** Such a graph is laid out without its note, so its rows close up and the number the note held stands by its own mark. */
const unnoted = (g: Checked): Checked => (prints(g) ? { ...g, recipe: { ...g.recipe, note: undefined, noteOn: undefined, unclear: undefined } } : g);
const lookOf = (theme: PortfolioTheme) => {
  const vars = graphVars(theme);
  return readLook((n) => vars[n as `--g-${string}`]);
};
/**
 * The engine's drawing, its size and its marks all in the pixels it was drawn in. A crowded one with its words comes back drawn larger and brought down to
 * the size that was asked for, so there its size is read from the picture itself. The older forms are never made larger there: a tile has steps of its own (CLOSER).
 */
function layout(g: Checked, width: number, o: Parameters<typeof drawnAt>[2]): Laid {
  const l = drawnAt(g, width, { ...o, roomy: !isOwn(g.recipe.form) });
  if (!isOwn(g.recipe.form) || !o?.height) return l;
  const [w, h] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(l.svg)!.slice(1).map(Number) as [number, number];
  return { ...l, width: w, height: h };
}
/** One of the tile's drawings again, for the script that reads it out under a hand: the same rows, width and height in, so the same marks out. */
export const laidAgain = (g: Checked, look: Look, v: Pick<GraphView, "at" | "w" | "tall">): Laid => layout(v.at === "s" || v.at === "m" ? fewer(g, SLIM_MARKS) : g, v.w, { look, height: v.tall, id: "t" });

function view(all: Checked, theme: PortfolioTheme, at: ViewName, room: Room, unit: number, worded: boolean): GraphView {
  const look = lookOf(theme);
  const id = `t${at}${idOf(theme.id + JSON.stringify(all.recipe) + room.w + room.h)}`;
  // With no words to keep small there is room for marks twice the size: at a Medium tile's width they would be a pixel wide and too faint.
  // People drawn as circles fill their rows at any size.
  // A newer form has a drawing of its own for a tile, made for the size it is shown at.
  const own = isOwn(all.recipe.form);
  const k = own ? 1 : worded || all.recipe.form === "shares" ? unit : unit / 2;
  // Never a fraction of a pixel wider than its room, or its words would come out that much under their size.
  const w = (worded ? Math.floor : Math.round)(room.w * k);
  const h = Math.round((room.h ?? room.w * PHONE) * k);
  if (!worded) {
    const l = layout(all, w, { look, height: h, words: false, id });
    if (own) return { at, svg: bare(l.svg, "xMidYMid meet"), w, h, meets: null };
    return { at, svg: seen(people(l, all, w / k, h / k) ?? closer(l, w, h), w / k, h / k, all.recipe.form === "spreads"), w, h, meets: null };
  }

  const g = at === "s" || at === "m" ? fewer(all, SLIM_MARKS) : all;
  if (isOwn(g.recipe.form)) return ownView(g, look, at, room, id);
  const ends = (l: Laid) => {
    const meets = meetOf(l, g, high);
    return { at, svg: sized(cleared(quiet(l.svg, g), meets), l.width, high), w: l.width, h: high, meets };
  };
  // At a height that is too little for all its values the engine leaves some out, and a small table has to keep all that its own page prints.
  const whole = g.recipe.small ? printedIn(layout(g, WIDTHS[2], { look, id }).svg) : [];
  const lacks = (l: Laid) => {
    const has = whole.length ? printedIn(l.svg) : [];
    return whole.some((t) => {
      const i = has.indexOf(t);
      return i < 0 || !has.splice(i, 1);
    });
  };
  let high = h, first: GraphView | null = null;
  // A long table's rows close up as far as their words let them. Where that isn't enough it is drawn a little larger than the tile and brought down to it.
  // On a phone more height comes first: a name finds its place there with its letters as large as before.
  for (const [k, up] of [[1, 1], ...(at === "s" ? TALLER : []), ...CLOSER.map((k) => [k, 1] as const)] as const) {
    high = Math.round(h * k * up);
    // A graph with a part that never gets shorter, such as a strip of dots under its curves, runs past the height it was given: it is given less.
    let tall = high;
    let l = layout(g, Math.round(w * k), { look, height: tall, id });
    // A phone has no foot to run past: a little over is only a little taller, and keeps every line's name where a shorter drawing would lose one.
    if (room.h === null && reachOf(l) > high * 1.01) {
      const over = reachOf(l), named = (q: Laid) => !q.said.some((t) => NAMELESS.test(t)) && !CUT.test(q.svg) && !lacks(q);
      if (over >= high * 1.25 || !named(layout(g, Math.round(w * k), { look, height: Math.round(high - (over - high) * 1.3 - 2), id })))
        for (let more = high; more <= high * 1.12; more += 7) {
          const longer = more === high ? l : layout(g, Math.round(w * k), { look, height: more, id }), foot = Math.ceil(reachOf(longer));
          if (foot >= high * 1.25 || !named(longer)) continue;
          high = foot;
          return { ...ends(longer), tall: more };
        }
    }
    for (let go = 0; go < 5 && reachOf(l) > high * 1.01 && tall > high * 0.4; go++) {
      tall = Math.round(tall - (reachOf(l) - high) * 1.3 - 2);
      l = layout(g, Math.round(w * k), { look, height: tall, id });
    }
    const reach = reachOf(l);
    if (reach <= high * 1.01 && reach >= high * (room.h === null ? 0.5 : 0.72)) {
      const drawn = { ...ends(l), tall };
      if (lacks(l)) continue;
      if (!l.said.some((t) => NAMELESS.test(t)) && !CUT.test(l.svg)) return drawn;
      // A line nobody can name, or a name cut short, for want of a little room: a step or two larger, most find it.
      first ??= drawn;
      if (k > NAMING) break;
    }
    // Too short for the tile at its own size, it won't fill it any better drawn larger. On a phone it is as tall as it likes.
    else if (first || room.h === null || reach < high) break;
  }
  if (first) return first;
  // Others are as tall as their rows whatever they are given. A short one is drawn narrower and a tall one wider, so that fitted to the tile it fills it, with its words near their own size.
  let l = layout(g, Math.round(w * (room.h === null ? 1 : ACROSS[0]!)), { look, id });
  for (const k of room.h === null ? [] : ACROSS.slice(1)) {
    if (l.height <= l.width * (h / w)) break;
    l = layout(g, Math.round(w * k), { look, id });
  }
  high = Math.round(l.height);
  return ends(l);
}

/** The same drawing for another wall, with ids of its own. */
const renamed = (v: GraphView, at: ViewName): GraphView => ({ ...v, at, svg: v.svg.replace(new RegExp(`(?<= id="| href="#|url\\(#)t${v.at}(?=\\w)`, "g"), `t${at}`) });
/** The least a page's own drawing may be brought down to in a tile, so its smallest words come out at about nine pixels. */
const LEAST = 0.76;
/**
 * A newer form with its words, as its own page draws it: at the width whose drawing fills the tile best. Where that would
 * leave the words too small to read, the form's own drawing for a tile. The tile's heading has said the finding.
 */
function ownView(g: Checked, look: Look, at: ViewName, room: Room, id: string): GraphView {
  const view = (l: Laid, tall?: number): GraphView => {
    const h = tall ?? Math.ceil(l.height);
    const meets = meetOf(l, g, h);
    // A number of its scale in the way of the project's line steps aside here too: "100%" beside the start of a curve.
    return { at, svg: bare(sized(cleared(l.svg, meets), l.width, h)), w: l.width, h, ...(tall ? { tall } : {}), meets };
  };
  // As tall as it likes, but no taller than a phone's screen can hold.
  const most = room.h ?? room.w * 1.45;
  let best: { l: Laid; fills: number } | undefined;
  for (const k of room.h === null ? [1] : OWN_SCALES) {
    // At the narrowest phone's 320 a line can lose its name, and at 340 it has it.
    const l = layout(g, Math.max(340, Math.round(room.w / k)), { look, id }), fit = Math.min(room.w / l.width, most / l.height, 1.2), fills = fit * fit * l.width * l.height;
    if (fit >= LEAST && (!best || fills > best.fills * 1.02)) best = { l, fills };
  }
  if (best) return view(best.l);
  const last = layout(g, Math.round(room.w), { look, height: Math.round(room.h ?? room.w * PHONE), id });
  return view(last, last.height);
}
const OWN_SCALES = [1, 1.18, 0.88, 0.78];
const sized = (svg: string, w: number, h: number) => svg.replace(/viewBox="[^"]*"/, `viewBox="0 0 ${w} ${h}"`);

/**
 * A drawing without words, let out to the edges of its tile by a few hundredths. One that isn't the tile's shape, or whose
 * few marks would stand small in a corner of it, keeps its own shape in the middle, brought up to its marks.
 */
function closer({ svg, hits }: Laid, w: number, h: number): string {
  // A drawing that is as tall as its rows whatever it was given says so in its own markup, and its marks may not be stretched to fit.
  const [width, height] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)!.slice(1).map(Number) as [number, number];
  const [x0, x1, y0, y1] = [Math.min(...hits.x), Math.max(...hits.x), Math.min(...hits.y), Math.max(...hits.y)];
  const small = y1 - y0 < h * 0.45 && x1 - x0 < w * 0.8;
  if (!hits.x.length || (!small && Math.abs((width * h) / (height * w) - 1) < 0.12)) return bare(svg, "none");
  const k = Math.max((x1 - x0) / (w * 0.8), (y1 - y0) / (h * 0.55), 0.4);
  const box = [(x0 + x1 - w * k) / 2, (y0 + y1 - h * k) / 2, w * k, h * k].map((n) => Math.round(n)).join(" ");
  return bare(svg, "xMidYMid meet").replace(/viewBox="[^"]*"/, `viewBox="${box}"`);
}

/**
 * People drawn as circles, a row to each group: which row is which can't be told by looking, so a Medium tile keeps that
 * graph's row names, over the rows, where every other graph's shape says enough without words. The circles come out as
 * large as the tile lets them, and the names are the same size in every tile. Null for any other graph.
 */
function people({ svg, hits }: Laid, { recipe: r }: Checked, wide: number, high: number): string | null {
  const circle = r.form === "shares" && /class="gx-open"[^>]* r="([\d.]+)"/.exec(svg);
  if (!circle) return null;
  const radius = Number(circle[1]) + 0.8;
  const [left, right, top, foot] = [Math.min(...hits.x) - radius, Math.max(...hits.x) + radius, Math.min(...hits.y) - radius, Math.max(...hits.y) + radius];
  // Pixels to one of the drawing's own units.
  const px = Math.min((wide * 0.92) / (right - left), (high * 0.9 - NAME_ROOM) / (foot - top), 44 / (2 * radius));
  const box = [left - (wide * 0.04) / px, (top + foot - (high + NAME_ROOM) / px) / 2, wide / px, high / px].map((n) => n.toFixed(1)).join(" ");
  const names = new Map<string, number>();
  hits.y.forEach((y, i) => {
    const group = hits.read(i).rows[0]!.text;
    if (!names.has(group)) names.set(group, y - radius - 7 / px);
  });
  const words = [...names].map(([text, y]) => `<text class="gx-t gx-b" x="${left.toFixed(1)}" y="${y.toFixed(1)}" font-size="${(NAME / px).toFixed(1)}">${esc(text)}</text>`);
  return bare(svg, "xMidYMid meet").replace(/viewBox="[^"]*"/, `viewBox="${box}"`).replace(/<\/svg>$/, `${words.join("")}</svg>`);
}

/** The size of the names in a Medium tile, in pixels. */
const NAME = 13;
const NAME_ROOM = 20;
/** The least a Medium tile's mark measures, in pixels, on the wall it is drawn for: the narrowest wall of all shrinks it by a fifth. */
const SEEN = 2.4;
/** The most dots a strip a few pixels high can hold and still be a strip of dots. */
const STRIP = 60;
const USE = /<use href="#([^"]+)" class="([^"]*)" style="--w:([\d.]+)px"\/>/g;
const SHAPES = /(<path id=")([^"]*)(" d=")([^"]*)/g;
/**
 * A drawing without words in marks that can be seen: its dots grow together until the smallest is wide enough. The strips
 * of marks under a graph of how values spread are too small to have a shape: they become dots, no more of them than stay
 * apart at that size.
 */
function seen(svg: string, w: number, h: number, strips: boolean): string {
  const [width, height] = /viewBox="\S+ \S+ ([\d.]+) ([\d.]+)"/.exec(svg)!.slice(1).map(Number) as [number, number];
  const px = Math.min(w / width, h / height);
  // Every mark is written as where it starts and then its shape, so the first one of a kind tells the size of them all.
  const across = new Map([...svg.matchAll(SHAPES)].map((m) => [m[2]!, Math.max(...(/^M\S+ [\d.-]+([hvl][^M]*)/.exec(m[4]!)?.[1]!.match(/\d*\.?\d+/g) ?? ["0"]).map(Number))]));
  const marks = [...svg.matchAll(USE)].filter((m) => !m[2]!.includes("gx-under"));
  const grow = SEEN / (Math.min(...marks.map((m) => across.get(m[1]!)! + Number(m[3]))) * px);
  if (!(grow > 1)) return svg;
  if (strips) {
    return svg
      .replace(SHAPES, (_, open: string, id: string, then: string, d: string) => {
        // A cross is two strokes, each with a start of its own.
        const starts = (d.match(/M\S+ [\d.-]+/g) ?? []).filter((__, i) => i % (/^M[^M]*h[^M]*M[^M]*v/.test(d) ? 2 : 1) === 0);
        return open + id + then + starts.filter((__, i) => i % Math.ceil(starts.length / STRIP) === 0).join("h.01") + "h.01";
      })
      .replace(USE, (_, id: string, kind: string) => (kind.includes("gx-under") ? "" : `<use href="#${id}" class="gx-m gx-dot ${kind.includes("gx-strong") ? "gx-strong" : "gx-soft"}" style="--w:${(SEEN / px).toFixed(1)}px"/>`));
  }
  return marks.every((m) => m[2]!.includes("gx-dot")) ? svg.replace(USE, (_, id: string, kind: string, size: string) => `<use href="#${id}" class="${kind}" style="--w:${(Number(size) * grow).toFixed(1)}px"/>`) : svg;
}

/** How tall a graph with scales stands on a phone, as a share of its width. */
const PHONE = 0.9;
const ACROSS = [0.62, 0.7, 0.8, 0.9, 1, 1.12, 1.25, 1.4];
/** How much larger than the tile a drawing may be made, at the most, to be brought down to it. */
const CLOSER = [1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8];
/** The same width, and this much taller. */
const TALLER = [1.06, 1.12, 1.2, 1.3, 1.4, 1.5].map((up) => [1, up] as const);
/** The most of that for the sake of a name, what the engine says of a line whose name it left out, and a name it cut short. */
const NAMING = 1.35, NAMELESS = /\(the (?:upright line|line across)\)$/, CUT = /…<\/text>/;

/** How far down a drawing its lowest mark or word is. */
const reachOf = (l: Laid) => l.hits.y.reduce((n, y) => Math.max(n, y), l.scene.room.held.reduce((n, b) => Math.max(n, b.y + b.h), 0));

const idOf = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i);
  return (h >>> 0).toString(36);
};

/**
 * The drawing with nothing of its own for a screen reader, which hears the tile's words or `said`. Its size is its box's:
 * one with words keeps its shape, and one without is let out to the tile's edges, by a hundredth or two.
 */
const bare = (svg: string, fit = "xMinYMax meet") => svg.replace(/ role="img" aria-label="[^"]*"/, ` aria-hidden="true" preserveAspectRatio="${fit}"`).replace(/ width="[\d.]+" height="[\d.]+"/, "");

/** "3.58 m", "£246", "1:18" and "19.0%": a number and its unit. */
const isValue = (t: string) => /^[−+-]?\W?\d/.test(t.trim()) && t.trim().split(/\s+/).length < 4;

/**
 * The same drawing without the finding's note. What stays is what a reader needs to read it: the scales and their names,
 * the names of the groups, and the name and value of the line that is drawn across it.
 */
export function quiet(svg: string, g: Checked): string {
  // Dates have no scale to read but the years, so what the finding says of them stays. A small table was drawn without its note.
  if (g.recipe.form === "dated" || prints(g)) return bare(svg);
  // As the drawing prints it: with its quote marks turned, and its signs written for a page.
  const line = esc((g.recipe.guide?.name ?? "").trim()).toLowerCase();
  const names = (t: string) => {
    const w = t.trim().toLowerCase().replace(/,?\s*[−+-]?[£$€]?\d.*$/, "");
    return line !== "" && w !== "" && line.includes(w);
  };
  return bare(svg).replace(/<g data-layer="(guides|finding)">([\s\S]*?)<\/g>(?=<g data-layer|<\/svg>)/g, (_, layer: string, body: string) => {
    const less = body.replace(/(<path class="gx-l gx-lead"[^>]*\/>)?((?:<text class="[^"]*gx-halo[^"]*"[^>]*>[^<]*<\/text>)+)/g, (__, lead: string | undefined, texts: string) => {
      let named = false;
      const stay = [...texts.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].filter((m) => (named = names(m[1]!) || (named && isValue(m[1]!))));
      return stay.length ? (lead ?? "") + stay.map((m) => m[0]).join("") : "";
    });
    return `<g data-layer="${layer}">${less}</g>`;
  });
}

/**
 * Where the line of the project's steps comes into the drawing, in its own pixels, never through a word:
 *
 *   1. the graph's own marked line, as on the project's page (components/graphs/meets.ts)
 *   2. the start of a curve or line the graph draws
 *      (a number of its scale in the way of either steps aside, as it does on the project's page)
 *   3. the start of its scale, where that is a line
 *   4. the left edge of the plot, in the lowest gap between two words
 *
 * Only the first two are a thing the graph says, so only there does the line end on a dot.
 */
export function meetOf(l: Laid, g: Pick<Checked, "recipe">, h = Math.round(l.height)): Meets {
  const words = l.scene.room.held.filter((b) => b.kind === "label");
  // A word's box has room over and under its letters, and the line wants none of that.
  const ticks = [...l.svg.matchAll(/<text class="[^"]*\bgx-tk\b[^"]*" x="(-?[\d.]+)" y="(-?[\d.]+)"[^>]*text-anchor="end"/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
  const moves = (b: Box) => ticks.some(([x, y]) => Math.abs(b.x + b.w - x) < 3 && y > b.y && y < b.y + b.h + 3);
  const through = (x: number, y: number) => words.filter((b: Box) => b.x < x + 5 && y > b.y + b.h * 0.16 - 3 && y < b.y + b.h * 0.84 + 3);
  const clear = (x: number, y: number) => through(x, y).length === 0;
  const nearly = (x: number, y: number) => through(x, y).every(moves);
  const at = (x: number, y: number): Meets => ({ x, y, w: l.width, h });
  const edge = (x: number, y: number): Meets => ({ ...at(x, y), through: "people" });
  const marked = meetsIn(l.svg, markedIn(g.recipe));
  if (marked && nearly(marked.x, marked.y)) return { ...marked, w: l.width, h };

  const starts = (kind: string) =>
    [...l.svg.matchAll(new RegExp(`<path class="gx-l gx-(?:${kind})\\b[^"]*" d="([^"]*)"`, "g"))]
      .flatMap((m) => [...m[1]!.matchAll(/M(-?[\d.]+) (-?[\d.]+)(?=[LHh])/g)].map((q) => ({ x: Number(q[1]), y: Number(q[2]) })))
      .filter((p) => p.x < l.width * 0.45 && nearly(p.x, p.y))
      .sort((a, b) => Number(clear(b.x, b.y)) - Number(clear(a.x, a.y)) || a.x - b.x);
  const own = starts("run|level|guide|mid|mean")[0];
  if (own) return at(own.x, own.y);
  const scale = starts("axis")[0];
  if (scale && clear(scale.x, scale.y)) return edge(scale.x, scale.y);

  const frame = /<path class="gx-l gx-frame" d="M(-?[\d.]+) (-?[\d.]+)V(-?[\d.]+)/.exec(l.svg);
  const x = frame ? Number(frame[1]) : 0;
  const foot = frame ? Number(frame[3]) : reachOf(l);
  for (let y = foot - 6; y > 0; y -= 0.5) if (clear(x, y)) return edge(x, y);
  return edge(0, foot);
}
