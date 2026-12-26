import type { Source } from "./recipe";

/**
 * The numbers of a graph as it was asked for, before any word is put to them: one entry for each, whichever of the two ways they came, copied by Haiku and found
 * in the source (asked-rows.ts), or worked out from a long file (asked-file.ts).
 */
export type Numbers = {
  /** The things compared, in the source's own order. */
  names: string[];
  /** Whether that order means something, such as ages or steps, so that it stays. */
  inOrder: boolean;
  /** The names are only the rows' places in the file: nothing prints them, and the picture puts the rows in the order of their sizes. */
  unnamed?: true;
  /** Which of those rows a code of the file stands for, so that a note on "P11" finds its row. */ codeOf?: Record<string, string>;
  /** What a file's bare 0 and 1 are called here, "No society" and "Society", so that a plan that says "1" still means the one. */
  codes?: { 0: string; 1: string };
  /** Which of `names` each number is of. */
  row: number[];
  /** Its place along the bottom, or which of `steps` it is. */
  at?: {
    v: (number | null)[];
    dp: number;
    date?: boolean;
    steps?: string[];
    /** The steps as the source writes them, "2.5 m", in the order of their numbers. */ said?: string[];
  };
  v: (number | null)[];
  of?: (number | null)[];
  dp: number;
  /** Each number as the source types it, where it was copied. */
  said?: string[];
  /** The unit typed with the numbers themselves, "73%". */
  unit?: string;
  /** The numbers are times, printed "1:39": minutes and seconds, or hours and minutes. */
  clock?: "min" | "h";
  /** The same of a cloud's scale along the bottom. */ clockAt?: "min" | "h";
  /** A day from one column of the file and a time from another stand as one moment along the bottom. */ moments?: true;
  /** The unit of the file's own column, where the numbers were worked out. */
  column?: string;
  /** What the file calls the two scales, in words. */
  called?: { at?: string; v?: string };
  /** "average" or "median" where each entry is a reading and the picture shows the middle of them. */
  how?: "average" | "median";
  /** Whose each of those readings is, where every reading behind an average is somebody else's: "student". */ readingIs?: string;
  /** The numbers are days: a planned date and an actual one. */
  days?: true;
  /** The shares are percentages already, and `of` only says of how many. */
  pct?: boolean;
  from: Source;
  /** What the numbers were worked out with, in words for behind the press. */
  notes: string[];
};
