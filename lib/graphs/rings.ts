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

/** One axis of their graph: what kind of scale it is and what stood at its two ends, the left or the bottom one first, also where bars lie down. Days are counted from 1 January 1970. */
export type TheirAxis = {
  scale: "numbers" | "tens" | "dates" | "names";
  ends: [number, number];
  /** For names, each with its place along the axis: 0 at the left or the top, 1 at the other end. */
  names?: { name: string; at: number }[];
};
/** What a place on their graph is the place of: a reading, an end of its error bar, one of a box's five numbers from the lowest up, or the end of a box's line where loose dots lie beyond it. */
export const PARTS = ["v", "hi", "lo", "b0", "b1", "b2", "b3", "b4", "w0", "w1"] as const;
export type Part = (typeof PARTS)[number];
export type Drawn = "line" | "line with marks" | "dots" | "bars" | "pieces" | "bins" | "boxes";
/**
 * The student's own graph as it was drawn, so that ours can keep its shape (as-theirs.ts) and be held against it (shape.ts). Its places are fractions of the
 * plot's own frame, from the left and from the top, as the student sees it.
 */
export type Theirs = {
  /** The bars or boxes lie on their side, with their names up the side. */
  lying: boolean;
  /** The plot's width over its height. */
  wide: number;
  /** The axis the marks stand along, and the one their numbers are read on. For lying bars the first is up the side. */
  along: TheirAxis;
  up: TheirAxis;
  /** What each column of the table is. "err" is as far up as down. */
  cols: ("at" | "set" | "v" | "err" | "up" | "down" | "low" | "high" | "b0" | "b1" | "b2" | "b3" | "b4")[];
  /** In the order they had, each with its rows in the table. */
  sets: {
    name: string;
    drawn: Drawn;
    rows: number[];
    /** Its line is broken into dashes or dots, by the name of its pattern. A solid line has none. */ dash?: string;
    /** The way its line really runs, where it bends between its readings: places from the left and the top. */ path?: [number, number][];
  }[];
  /** Rows with a line from one to the other. */
  joins: [number, number][];
  /** Lines over the marks that hold no readings: one fitted through dots, or a limit right across. Each with its corners. */
  guides?: { name?: string; pts: [number, number][]; dash?: string }[];
  /** The words along each axis as the student wrote them, "" where they wrote none, and what heads their key. */
  titles?: { along: string; up: string };
  heading?: string;
  /** The loose dots beyond the lines of their boxes, each with its box. */
  loose?: { row: number; x: number; y: number }[];
  /** The number their graph has written at a reading, by its row, as it was written. */
  printed?: { row: number; text: string }[];
  /** Other words written on their plot, which ours leaves out and the page says so. */
  words?: string[];
  /** Their boxes aren't all as wide as each other, which often says how many readings stand in each. Ours are, and the page says so. */
  uneven?: true;
  /** What is on their graph that we couldn't place, "a fitted line", so that no redraw could keep its shape. */
  missing?: string[];
  /** Where their bars start, on the axis of their numbers. */
  base?: number;
  places: { row: number; part: Part; x: number; y: number }[];
};
