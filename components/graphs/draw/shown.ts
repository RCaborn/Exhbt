import type { Drawn, Part, TheirAxis } from "@/lib/graphs/rings";

/**
 * What a drawing put on the page, written down by the drawing itself as it paints: in pixels, with nothing taken from the recipe. Nothing here is believed by
 * itself: the check on a redraw first finds every part of it again on the finished picture (seen.ts), and then holds it against the student's own graph (shape.ts).
 */
export type Shown = {
  /** The plot's own frame: left, top, right, bottom. */
  frame: [number, number, number, number];
  /** Wide enough that theirs is shown at the same width and height beside it. */
  sheet: boolean;
  /** Whether it has any words, which a small drawing may leave out. */
  words: boolean;
  /** It is the student's own graph drawn again, so every word on it has to be theirs. */
  own?: boolean;
  lying: boolean;
  along: TheirAxis["scale"];
  up: TheirAxis["scale"];
  /** What stands at the two ends of each scale, the left or the bottom one first. None for names. */
  ends?: { along?: [number, number]; up?: [number, number] };
  /** The names along the axis, where they are written. Left out where they had no room. */
  places: { name: string; at: number; written: boolean }[];
  sets: { name: string; drawn: Drawn }[];
  marks: { set: number; at: string | number; part: Part; x: number; y: number }[];
  /** The dots beyond the lines of the boxes. */
  loose?: { x: number; y: number }[];
  /** Readings behind an average, which the student's graph left out: small and faint, so that nobody takes them for its marks. */
  behind?: { x: number; y: number }[];
  /** The way a line runs where it bends between its readings. */
  paths?: { set: number; pts: [number, number][] }[];
  /** By place in `marks`. */
  joins: [number, number][];
  /** Each bar's two ends along its length. */
  bars: { mark: number; from: number; to: number }[];
  guides: [number, number][][];
  /** The names of those lines, by place in `guides`, where they are written. */
  guideNames?: { guide: number; name: string }[];
  /** The numbers written at marks. */
  printed?: { mark: number; text: string }[];
  /** The names of the two scales as they are written. */
  titles?: { along?: string; up?: string };
  /** What heads the key, and the note beside a mark. */
  heading?: string;
  notes?: string[];
};
