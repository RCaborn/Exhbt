import { wordRects } from "../sections/place";

/** A place for something that stands on a tile's edge, from the tile's own corner. */
export type Over = { x: number; y: number };

const MARGIN = 10;

/**
 * Where a tile's tools or its handle stand: astride its top edge if they cover no words there, its own or the tile's
 * above; then astride its foot; then where they cover the fewest. Read once when the tile is chosen or changes shape.
 */
export function placeOver(tile: HTMLElement, it: HTMLElement | null): Over | null {
  if (!it) return null;
  const f = new DOMRect(...(["x", "y", "width", "height"] as const).map((k) => tile.getBoundingClientRect()[k]));
  const w = it.offsetWidth;
  const h = it.offsetHeight;
  const list = tile.parentElement!;
  const near = [...list.querySelectorAll<HTMLElement>(":scope > [data-wall-tile]")].filter((t) => {
    const r = t.getBoundingClientRect();
    return r.bottom > f.top - h && r.top < f.bottom + h;
  });
  const letters = near.flatMap((t) => [...wordRects(t), ...[...t.querySelectorAll("svg text")].map((n) => n.getBoundingClientRect())]);
  const page = document.documentElement.clientWidth;
  const inside = (x: number) => Math.max(14 - f.left, Math.min(x, page - 14 - f.left - w));
  const xs = [(f.width - w) / 2, f.width - w - MARGIN, MARGIN].map(inside);
  const ys = [-h / 2, -h + 8, f.height - h / 2];
  let best: { at: Over; over: number } | null = null;
  for (const y of ys) {
    for (const x of xs) {
      const over = letters.reduce((sum, r) => sum + Math.max(0, Math.min(r.right, f.left + x + w) - Math.max(r.left, f.left + x)) * Math.max(0, Math.min(r.bottom, f.top + y + h) - Math.max(r.top, f.top + y)), 0);
      if (over < 1) return { x: Math.round(x), y: Math.round(y) };
      if (!best || over < best.over) best = { at: { x: Math.round(x), y: Math.round(y) }, over };
    }
  }
  return best!.at;
}
