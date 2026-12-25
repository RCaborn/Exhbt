import type { Recipe } from "@/lib/graphs/recipe";

/**
 * Where a project's own line comes into its graph (decision 0053): the start of the line the graph itself draws, at the
 * height the rows give. It is read off the finished drawing, so it can never say anything the drawing
 * doesn't. The server reads it from what it sends, and the browser from what it redraws. Pure.
 *
 *   levels over time    the first of them, at the graph's left edge. The levels carry on from there to the marked one, in
 *                       the line's own colour (story-css.ts), so the line never crosses a stretch at a level that isn't its own
 *   dates               the line of time, to its end. In a list of dates, the first one picked out
 *   people as circles   the row that was found, to the last person counted
 *
 * Any other drawing has no line of its own to run into: null, and the project's line stops at the words.
 */
export type Meets = {
  /** The point, and the drawing's size, in the drawing's own pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** It runs all the way at its full width, because it is the graph's own line there. */
  through?: "end" | "people";
};

/** What the meeting point needs to know of a graph, small enough to go in the page beside it. `level` is the marked level's place among them, -1 for none. */
export type Marked = { form: string; levels: number; level: number };
export function markedIn(r: Pick<Recipe, "form" | "steps" | "mark" | "facts">): Marked {
  const steps = r.steps ?? [];
  // A finding that compares two levels is about where it ended.
  const parts = r.facts.find((f) => f.id === r.mark)?.parts ?? [];
  const level = Math.max(...[r.mark ?? "", ...parts].map((id) => steps.indexOf(id)));
  return { form: r.form, levels: steps.length, level };
}

const N = "(-?[\\d.]+)";
const nums = (m: RegExpMatchArray | null) => (m ? m.slice(1).map(Number) : null);

/**
 * The middle of each mark in a path. A look's marks can be dots, blocks, diamonds, triangles or strokes: a dot is a point
 * with no size, and any other is a shape round its middle. A triangle's sits a pixel off its row, so the empty circles
 * beside it say where the row is.
 */
function middles(d: string): [number, number][] {
  return d.split("M").slice(1).map((mark) => {
    let x = 0, y = 0;
    const xs: number[] = [], ys: number[] = [];
    for (const [, c, args] of `M${mark}`.matchAll(/([MlhvLHV])([^a-zA-Z]*)/g)) {
      const n = (args!.match(/-?\d*\.?\d+/g) ?? []).map(Number), to = c === c!.toUpperCase();
      for (let i = 0; i < n.length; i += /[hv]/i.test(c!) ? 1 : 2) {
        if (/h/i.test(c!)) x = to ? n[i]! : x + n[i]!;
        else if (/v/i.test(c!)) y = to ? n[i]! : y + n[i]!;
        else [x, y] = to ? [n[i]!, n[i + 1]!] : [x + n[i]!, y + n[i + 1]!];
        xs.push(x);
        ys.push(y);
      }
    }
    const mid = (v: number[]) => Math.round((Math.min(...v) + Math.max(...v)) * 5) / 10;
    return [mid(xs), mid(ys)];
  });
}

export function meetsIn(svg: string, r: Marked): Meets | null {
  const size = nums(new RegExp(`viewBox="0 0 ${N} ${N}"`).exec(svg));
  if (!size) return null;
  const [w, h] = size as [number, number];

  const levels = [...svg.matchAll(new RegExp(`class="gx-l gx-level" d="M${N} ${N}H`, "g"))].map((m) => nums(m)!);
  if (levels.length) {
    // With one of them out of view there is no telling which is which, and a line at the wrong height would be a lie.
    if (r.level < 0 || levels.length !== r.levels) return null;
    const [x, y] = levels.reduce((a, b) => (b[0]! < a[0]! ? b : a)) as [number, number];
    return { x, y, w, h };
  }

  // The marks the finding picks out: a <use> of a path of points.
  const strong = /<use href="#(\w+)" class="[^"]*\bgx-strong\b/.exec(svg)?.[1];
  const rows = [...svg.matchAll(new RegExp(`class="gx-open" cx="${N}" cy="${N}"`, "g"))].map((m) => Number(m[2]));
  const points = strong
    ? middles(new RegExp(`<path id="${strong}" d="([^"]*)"`).exec(svg)?.[1] ?? "").map(([x, y]): [number, number] => [x, rows.find((r) => Math.abs(r - y) < 3) ?? y])
    : [];

  if (r.form === "dated") {
    const across = nums(new RegExp(`class="gx-l gx-axis" d="M${N} ${N}H${N}`).exec(svg));
    if (across) return { x: across[2]!, y: across[1]!, w, h, through: "end" };
    const down = nums(new RegExp(`class="gx-l gx-axis" d="M${N} ${N}V${N}`).exec(svg));
    return down && points[0] ? { x: down[0]!, y: points[0][1], w, h } : null;
  }

  // One circle for each person, empty for one who didn't. Only one row, or the line would have to jump.
  const last = points.at(-1);
  if (last && r.form === "shares" && svg.includes('class="gx-open"') && points.every((p) => p[1] === last[1])) {
    const first = points[0]![0];
    // On a wide drawing the row's own name stands in the way, so the line comes only as far as the name.
    const named = [...svg.matchAll(new RegExp(`<text class="gx-t gx-b[^"]*" x="${N}" y="${N}"`, "g"))].some((m) => Number(m[1]) < first && Math.abs(Number(m[2]) - last[1]) < 12);
    return named ? { x: -9, y: last[1], w, h } : { x: last[0], y: last[1], w, h, through: "people" };
  }
  return null;
}

/**
 * How far a scale's own number has to move to be clear of the line, which passes over it on the way in: "600" stands beside
 * its grid line, and a line at 583 would run through it. `y` is the foot of the number, in the drawing's own pixels.
 */
const TALL = 10, CLEAR = 4;
export const nudge = (y: number, line: number): number => {
  const up = line - CLEAR - y, down = line + CLEAR + TALL - y;
  return up >= 0 || down <= 0 ? 0 : -up < down ? up : down;
};
const TICK = /(<text class="[^"]*\bgx-tk\b[^"]*" x="(-?[\d.]+)" y=")(-?[\d.]+)(?="[^>]*text-anchor="end")/g;
/** The drawing with those numbers moved. */
export const cleared = (svg: string, m: Meets): string =>
  svg.replace(TICK, (all, head: string, x: string, y: string) => (Number(x) < m.x && nudge(Number(y), m.y) ? `${head}${+(Number(y) + nudge(Number(y), m.y)).toFixed(1)}` : all));

/** The words along a drawing's edges, so a step doesn't say again what its graph prints. */
export const edgesIn = (svg: string): string[] => [...svg.matchAll(/<text class="[^"]*\bgx-tk\b[^"]*"[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]!);

/**
 * The end of the project's line, as markup to put just before the drawing's <svg> in a box of the drawing's own shape
 * (`position:relative`, no padding). components/exhbt/story-css.ts draws it: the way down beside the graph, the turn in
 * and the last stretch. It is a picture of what the words say, so a screen reader passes over it.
 */
export const comes = (m: Meets): string =>
  `<i class="st-come" aria-hidden="true"${m.through ? ` data-through="${m.through}"` : ""} style="--mx:${m.x};--my:${m.y};--mw:${m.w};--mh:${m.h}"><b></b><b></b><b></b></i>`;
