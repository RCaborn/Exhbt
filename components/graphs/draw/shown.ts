import type { Drawn, Part, TheirAxis } from "@/lib/graphs/rings";

/**
 * What a drawing put on the page, written down by the drawing itself as it paints: in pixels, with nothing taken from the recipe. The check on a redraw
 * (shape.ts) holds it against the student's own graph.
 */
export type Shown = {
  /** The plot's own frame: left, top, right, bottom. */
  frame: [number, number, number, number];
  /** Wide enough that theirs is shown at the same width and height beside it. */
  sheet: boolean;
  /** Whether it has any words, which a small drawing may leave out. */
  words: boolean;
  lying: boolean;
  along: TheirAxis["scale"];
  up: TheirAxis["scale"];
  /** The names along the axis, where they are written. `turned` or left out where they had no room. */
  places: { name: string; at: number; written: boolean }[];
  /** `look` is what tells one from another without words: its shade and its mark. */
  sets: { name: string; drawn: Drawn; look: string }[];
  marks: { set: number; at: string | number; part: Part; x: number; y: number }[];
  /** The dots beyond the lines of the boxes. */
  loose?: { x: number; y: number }[];
  /** The way a line runs where it bends between its readings. */
  paths?: { set: number; pts: [number, number][] }[];
  /** By place in `marks`. */
  joins: [number, number][];
  /** Where each set's name stands: joined to the mark at x and y, or in a key, by its look or in the order the lines stand in from the top. */
  named: { name: string; x: number; y: number; by: "mark" | "look" | "order" }[];
  /** Each bar's two ends along its length. */
  bars: { mark: number; from: number; to: number }[];
  /** Where nought is, on the axis of the numbers. */
  nought?: number;
  guides: [number, number][][];
  /** The names of those lines, where they are written. */
  guideNames?: string[];
};
