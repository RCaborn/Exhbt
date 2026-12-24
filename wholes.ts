import type { Checked } from "./draw";
import type { Material } from "./read-all";
import type { Copied, Plan } from "./plan";

/**
 * A whole split into its parts: how each channel's bulletins divide between topics, how the answers to a question
 * spread from "disagree" to "agree". A share says little without the rest of its whole, so where the person's own
 * files hold the rest, all of it is drawn, with the parts the finding is about first and dark.
 */

/** Where in a file the whole behind some copied numbers is. */
export type Whole = {
  table: string;
  /** The column whose values are the wholes ("channel"), or null when the file is one whole. */
  by: string | null;
  /** The column whose values are the parts ("topic"), and the amount that is added up ("seconds"), or null when the rows are counted. */
  part: string;
  amount: string | null;
  /** For each name in `across`, the parts it stands for: "Politics and world" is two of them. For each row, the whole it is. */
  parts: string[][];
  wholes: string[];
};

/** The whole behind the copied rows, when every number in them is the share, the sum or the count of those parts in a file. Null when no file gives them all back. */
export function wholeOf(_p: Copied, _material: Material): Whole | null { return null; }
/** The copied rows as the whole they belong to, out of a file: every item of it when the file has them. Null when it can't be drawn. */
export function asWhole(_p: Copied, _w: Whole, _material: Material): Checked | null { return null; }
/** The copied rows filled up from the very table they were copied from, when its other columns (or rows) are the rest of the same whole. The parts that were copied become `lead`. Null when they aren't. */
export function wholeIn(_p: Copied, _material: Material): Copied | null { return null; }
/** The view of a long file the answer named: form "whole", x the column of parts, y the column that is added up or nothing, by the wholes. */
export function wholeFile(_file: Plan["file"], _words: { title: string; note?: string; tested?: string; strong: string[] }, _material: Material): Checked | null { return null; }
