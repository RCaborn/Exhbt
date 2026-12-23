import type { NewThemeParts } from "./portfolio-themes-new-types";

/*
 * Where each project's tile goes on a page in a new theme (decision 0047). The one place that decides it: the page
 * (components/portfolio/themes/ThemedHome.tsx) draws what this returns and holds no sizes of its own.
 *
 * Today the theme decides, from its own data: `--pf-tile-spans-wide` ("7 5 5 7") is how many of 12 columns each tile
 * takes, in order and then again from the start. A row that the last tiles don't fill is shared out between them, so no
 * page ends on a hole. When a person can shape their own tiles, their choice comes in here as `chosen`, and nothing else changes.
 */

/** Where a tile's words sit against its picture. */
export type Side = "above" | "below" | "left" | "right";
const SIDES: readonly Side[] = ["above", "below", "left", "right"];

export type Place = {
  /** Columns taken, of 12, and the first one (from 1). */
  span: number;
  from: number;
  /** The row, from 0. */
  row: number;
  /** The tile that opens the page, and each that starts the pattern again. */
  lead: boolean;
  words: Side;
  /** The room for its graph. */
  graph: string;
};
/** One tile on a phone, where every tile is a row of its own, and on a laptop. */
export type TilePlace = { phone: Place; wide: Place };

const COLUMNS = 12;

export type Asked = {
  /** The columns a person gave a tile, by its place in the list; the theme's own where there is none. */
  chosen?: readonly (number | null | undefined)[];
  /** How many tiles came before these, where the best piece has an area of its own: the pattern goes on from there. */
  after?: number;
};

export function arrangeTiles(vars: NewThemeParts["vars"], count: number, { chosen = [], after = 0 }: Asked = {}): TilePlace[] {
  const phone = lay(vars, "", count, [], after);
  const wide = lay(vars, "-wide", count, chosen, after);
  return phone.map((p, i) => ({ phone: p, wide: wide[i]! }));
}

function lay(vars: NewThemeParts["vars"], at: "" | "-wide", count: number, chosen: readonly (number | null | undefined)[], after: number): Place[] {
  const spans = vars[`--pf-tile-spans${at}`].split(" ").map(Number);
  const side = (name: "words" | "words-rest"): Side => {
    const v = vars[`--pf-tile-${name}${at}`] as Side;
    return SIDES.includes(v) ? v : "below";
  };
  // The first tile opens the page. Where the theme mixes widths, so does each one that starts the pattern again.
  const mixed = spans.some((s) => s !== spans[0]);
  const opens = (i: number) => i + after === 0 || (mixed && (i + after) % spans.length === 0);
  const wholeRow = spans.includes(COLUMNS);
  // Into rows: a tile that doesn't fit starts the next one.
  const rows: { i: number; span: number }[][] = [];
  let room = 0;
  for (let i = 0; i < count; i++) {
    const own = spans[(i + after) % spans.length]!;
    const span = Math.min(COLUMNS, Math.max(1, Math.round(chosen[i] ?? own)));
    if (span > room) {
      rows.push([]);
      room = COLUMNS;
    }
    rows.at(-1)!.push({ i, span });
    room -= span;
  }
  return rows.flatMap((tiles, row) => {
    const spare = COLUMNS - tiles.reduce((n, t) => n + t.span, 0);
    let from = 1;
    return tiles.map((t, k) => {
      // What is left over, shared out a column at a time from the left.
      const span = t.span + Math.floor(spare / tiles.length) + (k < spare % tiles.length ? 1 : 0);
      const full = span === COLUMNS;
      const place: Place = {
        span,
        from,
        row,
        lead: opens(t.i),
        // A tile with a whole row has its words where the opening tile does. A theme that never gives one a whole row has
        // no way to lay it out, so its words go beside the picture, which would be far too wide over them.
        words: at && full && !wholeRow ? "right" : side(opens(t.i) || full ? "words" : "words-rest"),
        graph: vars[`--pf-tile-graph${opens(t.i) ? "" : "-rest"}${at}`],
      };
      from += span;
      return place;
    });
  });
}
