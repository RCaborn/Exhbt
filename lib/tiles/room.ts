import type { NewThemeId } from "../portfolio-themes-new-types";
import { DRESS, figureEm, layOf, partsOf, READ, ROW, rowsOf, SLIM, WALL, type Setting, type TileType, type TileWork } from "./fit";

/**
 * The room a tile leaves its graph (decision 0050), so the server draws it at the shape it is shown at. In the units of
 * lib/tiles/fit.ts, and made of the same sums: the tile's height less the words over the graph. A drawing is fitted
 * whole into its box, so a word more or less over it only leaves the drawing a little smaller.
 */
export type Room = {
  w: number;
  /** null: as tall as the drawing itself, as on a phone. */
  h: number | null;
};

/** The gap between the words and what stands beside or under them, by the shape of the tile. components/portfolio/tiles/wall-css.ts sets the same. */
export const GAP = { poster: 16, side2: 16, stack: 20, side3: 26, wide: 38 } as const;
/** What the line of the steps, or of the step that answers an advert, needs down the left of a graph it runs into. */
export const GUTTER = 27;
/** Gallery hangs a graph as a print, so its paper has an edge: its sides and top, its foot, and round a graph with no words. */
export const EDGE = { side: 14, foot: 8, bare: 8 } as const;
/** A heading takes no more room than its capitals, where the browser can trim it (text-box). Where it can't, the drawing comes out a little smaller. */
const CAP = 0.73;
/** How tall a graph's shape is on a phone at Medium. */
const SHAPE = 162;

export function roomOf(work: TileWork, at: Setting, look: NewThemeId, type: TileType): { wide: Room; phone: Room } {
  const { size: z, wide: t } = at;
  const L = DRESS[look];
  const P = partsOf(work, z, at.shows, at.pair);
  const lay = layOf(z, t);
  const pad = L.pad[z]!;
  const W = (t.w * (WALL + L.gx)) / 12 - L.gx;
  const H = type.fh ?? t.h * ROW - L.gy;
  const inW = W - pad * 2;
  const inH = H - pad * 2;
  const run = z === 3 && P.by !== "" ? GUTTER : 0;
  // The line of the steps ends at the graph's foot, over the last line of the tile. A graph with no line into it stands beside that line.
  const foot = z === 4 ? (P.steps ? READ : 0) : run ? READ : 0;
  const print = look === "gallery";
  const framed = ({ w, h }: Room): Room => {
    if (!print) return { w, h };
    const [x, y] = z > 2 ? [EDGE.side * 2, EDGE.side + EDGE.foot] : [EDGE.bare * 2, EDGE.bare * 2];
    return { w: w - x, h: h === null ? null : h - y };
  };

  let wide: Room;
  if (lay === "wide") wide = { w: inW - (type.cw ?? 0) - GAP.wide, h: inH - foot };
  else if (lay === "side") wide = z === 3 ? { w: inW - (type.cw ?? 0) - GAP.side3, h: inH - foot } : { w: W - pad - (type.cw ?? 0) - GAP.side2, h: H };
  else {
    let over = 0;
    if (P.num) {
      const n = type.nw ?? 0;
      const l = type.lw ?? 0;
      const label = rowsOf(work.label, inW - n * figureEm(work.number, look) - (lay === "stack" ? 20 : 16), l, look, "rest", L.rt) * l * L.rh;
      over = Math.max(n * (L.frame ? 1.18 : CAP), label - l * (L.rh - CAP)) + (z > 2 ? n * L.under : 0);
    } else if (type.tw) over = (rowsOf(P.head, inW, type.tw, look, "name", L.tt) * (type.hw ?? 1) - (type.hw ?? 1) + CAP + 0.17) * type.tw;
    if (at.pair) over += z === 3 ? 46 + (P.by ? 39 : 0) : 38 + (P.by ? 28 : 0);
    if (P.line) over += 14 + rowsOf(P.line, inW, (type.pw ?? 16) * L.ln, look) * (type.pw ?? 16) * L.ln * 1.4;
    wide = z === 3 ? { w: inW - run, h: inH - over - GAP.stack - READ } : { w: W, h: H - pad - over - GAP.poster };
  }
  const slim = SLIM - L.slim[z]! * 2;
  const phone: Room = z < 3 ? { w: SLIM, h: SHAPE } : { w: slim - (z === 4 && P.steps ? GUTTER : run), h: null };
  return { wide: framed(wide), phone: framed(phone) };
}
