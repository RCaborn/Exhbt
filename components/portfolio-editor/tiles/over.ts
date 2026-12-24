/** A place for something that stands on a tile's edge, from the tile's own corner. */
export type Over = { x: number; y: number };

const MARGIN = 10;
type Ink = { left: number; right: number; top: number; bottom: number };

/**
 * Where a tile's letters are on the screen, by the ink of them. A line's own box is much taller than its letters in some
 * themes and shorter in others, and the tools stand in the clear band between two tiles' letters.
 */
function letters(tile: HTMLElement, pen: CanvasRenderingContext2D | null): Ink[] {
  const out: Ink[] = [];
  const range = document.createRange();
  // The project as the page draws it: what the editor lays over it is not words.
  const walker = document.createTreeWalker(tile.firstElementChild ?? tile, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    const words = n.textContent?.trim();
    if (!el || !words || el.closest(".sr-only, style, [hidden]")) continue;
    range.selectNodeContents(n);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
    if (!rects.length) continue;
    let ink = { up: 0, down: 0, of: 1, over: 0 };
    if (pen) {
      const s = getComputedStyle(el);
      pen.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      const m = pen.measureText(words);
      const over = m.fontBoundingBoxAscent;
      if (over) ink = { up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent, of: over + m.fontBoundingBoxDescent, over };
    }
    for (const r of rects) {
      if (!ink.over) {
        out.push(r);
        continue;
      }
      // An svg's text is drawn at the size its picture is, so everything is in shares of the line.
      const line = r.top + (r.height * ink.over) / ink.of;
      out.push({ left: r.left, right: r.right, top: line - (r.height * ink.up) / ink.of, bottom: line + (r.height * ink.down) / ink.of });
    }
  }
  return out;
}

/**
 * Where a tile's tools or its handle stand: astride its top edge, or as near to that as they can get and cover no letter
 * of its own or of a tile beside it; then the same at its foot; then where they cover the least. Read once when the tile
 * is chosen or changes shape.
 */
export function placeOver(tile: HTMLElement, it: HTMLElement | null): Over | null {
  if (!it) return null;
  const f = tile.getBoundingClientRect();
  const w = it.offsetWidth;
  const h = it.offsetHeight;
  const near = [...tile.parentElement!.querySelectorAll<HTMLElement>(":scope > [data-wall-tile]")].filter((t) => {
    const r = t.getBoundingClientRect();
    return r.bottom > f.top - h && r.top < f.bottom + h;
  });
  const pen = document.createElement("canvas").getContext("2d");
  const ink = near.flatMap((t) => letters(t, pen));
  const page = document.documentElement.clientWidth;
  const inside = (x: number) => Math.max(14 - f.left, Math.min(x, page - 14 - f.left - w));
  const home = (f.width - w) / 2;
  const xs = [home, f.width - w - MARGIN, MARGIN];
  for (let d = 16; d < Math.abs(home); d += 16) xs.push(home + d, home - d);
  const spots = [...new Set(xs.map(inside).map(Math.round))];
  let best: Over = { x: spots[0]!, y: -h / 2 };
  let least = Infinity;
  for (const edge of [0, f.height]) {
    // The nearest to astride the edge wins, whichever end of it that is at.
    for (let d = 0; d <= h / 2 - 4; d += 2) {
      for (const y of d ? [edge - h / 2 - d, edge - h / 2 + d] : [edge - h / 2]) {
        for (const x of spots) {
          const [l, t] = [f.left + x, f.top + y];
          let over = 0;
          for (const r of ink) over += Math.max(0, Math.min(r.right, l + w) - Math.max(r.left, l)) * Math.max(0, Math.min(r.bottom, t + h) - Math.max(r.top, t));
          if (over < 1) return { x, y: Math.round(y) };
          if (over < least) [best, least] = [{ x, y: Math.round(y) }, over];
        }
      }
    }
  }
  return best;
}
