import type { Source } from "./recipe";

/** "Other 20 codes", "The other 12", "20 others", "All others (31)", "Remaining 9 streets": how many there are says that they are what is left. */
const COUNTED =
  /^(?:(?:all )?(?:the )?(?:other|others|rest|remaining)(?: \d+(?: \p{L}+){0,2}| \p{L}+s \(\d+\)| \(\d+(?: \p{L}+)?\))|(?:the )?\d+ (?:others|other \p{L}+s|remaining \p{L}+s))$/iu;
/** What is left once everything with a name has been named: "Other", "Something else". */
export const isRest = (name: string): boolean =>
  COUNTED.test(name.trim()) ||
  /^(?:(?:all )?(?:the )?others?(?: (?:reasons?|causes?|types?|kinds?|things?|answers?|items?|brands?|costs?|sources?|uses?|topics?|subjects?))?|(?:something|anything|everything) else|the rest|misc(?:ellaneous)?\.?|none of (?:these|the above))$/i.test(
    name.trim(),
  );

const COUNT = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** The five of "All five kinds". */
const countIn = (name: string): number => {
  const n = /^all\s+(?:the\s+)?([a-z]+|\d+)\s/i.exec(name.trim())?.[1]!.toLowerCase();
  return !n ? -1 : /^\d/.test(n) ? Number(n) : COUNT.indexOf(n);
};
/**
 * A row for them all together, "Whole class (28)", "All wards", "Overall": it is none of the groups it stands beside. "All three stresses" is one of them, the genes that
 * changed under each.
 */
export const isAll = (name: string, others?: number): boolean =>
  // "All five kinds" beside the five of them is everything.
  countIn(name) === others ||
  /^(?:(?:the\s+)?whole\s+(?:class|group|sample|school|year|cohort|team|country|town|site|store|shop)|all\s+(?!(?:two|three|four|five|six)\b)(?:the\s+)?(?:\d+\s+)?(?:\p{L}+\s+)?\p{L}+s|overall|total|everyone|everybody|combined|all)(?:\s*\([^)]*\))?$/iu.test(
    name.trim(),
  );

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
    /** The steps stand in no order of their own, so that they may stand in the finding's. */ loose?: true;
  };
  v: (number | null)[];
  of?: (number | null)[];
  /** What each rate was divided by, so that a whole stretch of them can be taken together. */ per?: (number | null)[];
  dp: number;
  /** Each number as the source types it, where it was copied. */
  said?: string[];
  /** The unit typed with the numbers themselves, "73%". */
  unit?: string;
  /** What each heading of the file is called here, "B_TIME" as "Calendar layout", so that a plan that says the heading still means it. */ headed?: Record<
    string,
    string
  >;
  /** The numbers are times, printed "1:39": minutes and seconds, or hours and minutes. */
  clock?: "min" | "h";
  /** The same of a cloud's scale along the bottom. */ clockAt?: "min" | "h" | "day";
  /** A day from one column of the file and a time from another stand as one moment along the bottom. */ moments?: true;
  /** The unit of the file's own column, where the numbers were worked out. */
  column?: string;
  /**
   * The plan names the places by other numbers than the file has for them, "0.4 km" for stop 2. `as` has each of them where another table bears that out, and the places
   * are drawn there; without it nothing does, and the scale can't be called by that unit.
   */
  placed?: { unit: string; as?: Record<string, string> };
  /** What the file calls the two scales, in words. */
  called?: { at?: string; v?: string };
  /** "average" or "median" where each entry is a reading and the picture shows the middle of them. */
  how?: "average" | "median";
  /** "the highest of 2 to 3 readings", where the write-up takes the best of what stands in one place and so does the picture. */
  best?: string;
  /** Whose each of those readings is, where every reading behind an average is somebody else's: "student". */ readingIs?: string;
  /** A row with only one of its two numbers counts in that one's average, as it does in the write-up. */ every?: true;
  /** The numbers are days: a planned date and an actual one. */
  days?: true;
  /** The shares are percentages already, and `of` only says of how many. */
  pct?: boolean;
  from: Source;
  /** What the numbers were worked out with, in words for behind the press. */
  notes: string[];
};
