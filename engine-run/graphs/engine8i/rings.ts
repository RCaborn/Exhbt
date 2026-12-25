/**
 * Where each reading stood on the student's own graph, so that the page can put a ring round it there and ask "Is this your graph?".
 * A table read off a graph has one of these (RawTable.rings); a table from a file has none. Every place is a fraction of the page's or
 * the picture's width and height, from its top left corner.
 */
export type Ring = {
  /** The row and the column of the reading in the table that came out, both from 0. The ends of an error bar, or the five numbers of a box, have a ring each. */
  row: number;
  col: number;
  x: number;
  y: number;
};
export type Rings = {
  /** The page of the document, from 1; none for a picture that stands by itself. */
  page?: number;
  /** That page's or picture's width over its height, so that a ring stays round. */
  wide: number;
  /** The whole graph on it, its titles and legend included: left, top, right, bottom. */
  box: [number, number, number, number];
  /** How fine a reading is on each axis, in the axis's own unit: what half a pixel, or half the pen's width, comes to. */
  fine: { x?: number; y?: number };
  marks: Ring[];
};
