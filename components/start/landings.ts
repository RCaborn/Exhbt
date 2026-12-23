import type { Landing } from "./field";

/*
 * Where the dots go when the project comes back (decision 0045): onto the graph it really has. The marks are read off
 * the graph as it is drawn (components/charts), whatever its kind, so a new kind of graph needs nothing here.
 */

type Spot = { x: number; y: number; ink: string };
const DOTS = 1_200;
const PLAIN = "#c3c6cb";
/** A mark nearer to nothing than this is a rule or a hair of the axis. */
const THIN = 3;

const clearInk = (c: string) => !c || c === "none" || c === "transparent" || /,\s*0\)$|\/ 0\)$/.test(c);
/** White and near white are the ground a mark stands on. */
const pale = (c: string) => {
  const m = c.match(/\d+(\.\d+)?/g)?.map(Number);
  return !!m && c.startsWith("rgb") && Math.min(m[0]!, m[1]!, m[2]!) > 236;
};

function inBox(b: DOMRect, ink: string, share: number): Spot[] {
  const n = Math.max(4, Math.round(share));
  // Evenly over the box, whatever its shape.
  const cols = Math.max(1, Math.min(n, Math.round(Math.sqrt((n * b.width) / Math.max(1, b.height)))));
  const rows = Math.max(1, Math.ceil(n / cols));
  return Array.from({ length: cols * rows }, (_, i) => ({ x: b.left + ((Math.floor(i / rows) + 0.5) * b.width) / cols, y: b.top + (((i % rows) + 0.5) * b.height) / rows, ink }));
}

function marksOf(graph: Element): Spot[] {
  const boxes: { b: DOMRect; ink: string }[] = [];
  const spots: Spot[] = [];
  for (const e of graph.querySelectorAll<HTMLElement>("span, div, i")) {
    const ink = getComputedStyle(e).backgroundColor;
    if (clearInk(ink) || pale(ink)) continue;
    const b = e.getBoundingClientRect();
    if (b.width > THIN && b.height > THIN) boxes.push({ b, ink });
  }
  for (const e of graph.querySelectorAll<SVGGeometryElement>("polyline, path, line, circle, rect, polygon")) {
    const style = getComputedStyle(e);
    const at = e.getScreenCTM?.();
    if (!at) continue;
    if (!clearInk(style.stroke) && !pale(style.stroke) && clearInk(style.fill)) {
      const long = e.getTotalLength();
      const n = 160;
      for (let i = 0; i <= n; i++) {
        const p = e.getPointAtLength((long * i) / n).matrixTransform(at);
        spots.push({ x: p.x, y: p.y, ink: style.stroke });
      }
    } else if (!clearInk(style.fill) && !pale(style.fill)) {
      const b = e.getBoundingClientRect();
      if (b.width > THIN) boxes.push({ b, ink: style.fill });
    }
  }
  const area = boxes.reduce((n, { b }) => n + b.width * b.height, 0) || 1;
  for (const { b, ink } of boxes) spots.push(...inBox(b, ink, ((spots.length ? 300 : 600) * b.width * b.height) / area));
  return spots;
}

/** For `stage.gather`: a place on the graph for each dot. A picture, a table and a list of steps take an even spread, and are drawn in as the dots go. */
export function landingsOf(piece: HTMLElement, page: HTMLElement): (i: number, n: number) => Landing {
  const o = page.getBoundingClientRect();
  const graph = piece.querySelector("[role=img]") ?? null;
  let spots = graph ? marksOf(graph) : [];
  if (spots.length < 12) spots = inBox((piece.querySelector("[data-figure]") ?? piece).getBoundingClientRect(), PLAIN, 600);
  spots.sort((a, b) => a.x - b.x);
  const all = spots.slice(0, DOTS * 2);
  const r = innerWidth >= 700 ? 1.7 : 1.25;
  return (i, n) => {
    const s = all[Math.min(all.length - 1, Math.floor((i * all.length) / Math.max(1, n)))]!;
    return [s.x - o.left, s.y - o.top, s.ink, r];
  };
}
