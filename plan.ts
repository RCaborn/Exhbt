import { z } from "zod";
import type { Checked } from "./draw";
import type { Source } from "./recipe";
import type { Table } from "./table";

/**
 * Round five: the model reads, code checks.
 *
 * The model is sent the write-up and its small tables as they were typed, and copies out the few numbers
 * the graph needs, with plain names. Code then
 *   1. finds every copied number in the source, on its own row and under its own heading (copied.ts),
 *   2. looks in the person's files for the measurements behind them: the column, the groups and the kind of
 *      average that give back every one of them (behind.ts),
 *   3. draws every measurement with those numbers marked when it finds them (every.ts), and the copied
 *      rows alone when it doesn't (plain.ts).
 * No sum the model does is ever used, and no number is drawn that isn't in the person's own material.
 */

/* 1. What the model answers ------------------------------------------------------------------- */

export const KINDS = ["dots", "pairs", "lines", "shares", "cloud", "dates", "none"] as const;
export type Kind = (typeof KINDS)[number];

/** Empty means none, as everywhere: "" for a string, [] for a list. Its own call: it is too many fields to ride with the draft (decision 0029). */
export const PlanSchema = z.object({
  /** What the project set out to find and what it found, in one sentence. It makes the model think first; it is never printed. */
  finding: z.string(),
  kind: z.enum(KINDS),
  /** What the numbers are, with their unit: "Time above 60 °C, minutes". */
  measure: z.string(),
  /** The names over the numbers. Lines: every point along the bottom. Pairs: the two names. Shares: the part and the whole. Cloud: the two measures. */
  across: z.array(z.string()),
  /** For lines: what runs along the bottom, with its unit. */
  acrossName: z.string(),
  /** One for each thing compared, its values in the order of `across`, each copied as the source writes it. "" for a gap. */
  rows: z.array(z.object({ name: z.string(), values: z.array(z.string()) })),
  /** "mug" and "mugs". */
  rowIs: z.string(),
  rowsAre: z.string(),
  /** The names of the one or two rows the finding is about; [] when it is about all of them. */
  strong: z.array(z.string()),
  limit: z.object({ value: z.string(), name: z.string(), /** On the scale of the values, or on the one along the bottom. */ on: z.string() }),
  title: z.string(),
  /** A few words, the row they are about and, for lines and pairs, the place in `across`. */
  note: z.object({ text: z.string(), on: z.string(), at: z.string() }),
  tested: z.string(),
  /** Only when the finding can't be shown in PLAN_LIMITS.rows rows: a view of one long file, by its card. */
  file: z.object({ table: z.string(), form: z.string(), x: z.string(), y: z.array(z.string()), by: z.string() }),
});
export type Plan = z.infer<typeof PlanSchema>;

export const PLAN_LIMITS = {
  rows: 30,
  /** Points along the bottom, for lines. */
  across: 40,
  /** A table with more rows than this goes as a card; a shorter one is typed out, cell by cell. */
  typedRows: 64,
  /** Everything sent about the files, in characters: the longest small tables are the first to become cards. */
  filesChars: 9000,
} as const;

/* 2. The answer once code has read and checked it ---------------------------------------------- */

/** Where a number was found. */
export type Place = { file: string; part?: string; /** The cell, as rows and columns of the sheet or table counted from 1. */ row?: number; col?: number; /** Or the sentence. */ quote?: string };
export type Cell = {
  v: number;
  /** Decimal places as written. */
  dp: number;
  /** As the source writes it, trimmed: "(1.8)", "600+", "<0.1", "£1,665". */
  text: string;
  /** "600+" stands at 600 and prints as 600+; "<0.1" stands at 0.1 and prints as <0.1. */
  bound?: "+" | "<" | ">" | "~";
  place?: Place;
};
export type Copied = {
  kind: Exclude<Kind, "none">;
  /** The measure without its unit, and the unit as a short mark after a number ("%", "s", "MPa"), or a longer one for the axis alone ("syllables a second"). */
  measure: string;
  unit?: string;
  tail?: string;
  /** For lines, `at` is where each point stands when its name is a number or a date; without it they stand evenly. */
  across: { name: string; at?: number }[];
  acrossName?: string;
  acrossUnit?: string;
  rows: { name: string; cells: (Cell | null)[] }[];
  rowIs: string;
  rowsAre: string;
  strong: string[];
  limit?: { v: number; text: string; name: string; on: "values" | "across" };
  title: string;
  note?: { text: string; on: string; at?: string };
  tested?: string;
  /** The table or the write-up most of the numbers came from. */
  from: Source;
  /** Rows and columns of that table that weren't copied, by name, totals and averages apart: "Rows not shown: Elm Grove". */
  leftOut: string[];
};

/* 3. The measurements behind the numbers -------------------------------------------------------- */

export const STATS = ["mean", "median", "total", "count", "share", "rate", "highest", "lowest", "first", "last", "p75", "p90", "p95", "p99"] as const;
export type Stat = (typeof STATS)[number];
/** How the copied rows, or the names across, split the file. */
export type Split =
  /** Each is one level of a group column. */
  | { kind: "levels"; col: string; levels: string[] }
  /** Each is a stretch of a number column: "0 to 15", "26 or more". */
  | { kind: "ranges"; col: string; ranges: [number, number][] }
  /** Each is a column of its own: "desk", "other room"; "0 h", "10 h", "20 h". */
  | { kind: "columns"; cols: string[] }
  /** Each is a statistic of the same readings: median, p95. */
  | { kind: "stats"; stats: Stat[] };
export type Behind = {
  table: string;
  /** The measured column; for `share` the yes/no column and what counts as yes, for `rate` the part and the whole. */
  y: string[];
  yes?: string[];
  stat: Stat;
  rows?: Split;
  across?: Split;
  /** The slice every number was worked out from, in the grammar of Fact.where; empty for the whole table. */
  only?: string;
  /** What the file's numbers were multiplied by to give the copied ones: 0.001 for nanoseconds in µs, 100 for a share as a percentage. */
  scale?: number;
  /** Readings used. */
  n: number;
  /** Copied numbers given back, and all of them. */
  hit: number;
  of: number;
  /** How unlikely the match is by chance, in powers of ten, after counting every combination tried. */
  sure: number;
  /** Only rows with a reading in every one of the columns were used. */
  both?: true;
  /** For `share`: a share of all the yeses (8 of the 41 expert parts), so every whole is the same number. */
  ofYes?: true;
  /** Rows the write-up seems to leave out are in these numbers all the same. */
  whole?: true;
  /** The one number that doesn't come back: which copied row and name across, and what the file gives. The student is asked which is right, and nothing is called a match. */
  miss?: { row: number; col: number; v: number };
  /** Each copied row is a part of the file of its own ("all days", "normal weather"), in the grammar of Fact.where. `rows` is then left out. */
  each?: string[];
  /** The table itself, when it isn't one of the person's as it was read: two sheets read as one, or a column worked out for each row. `table` is then only its name. */
  made?: Table;
  /** Numbers in brackets stand above zero in the file, so they were asides and not losses. `above` in behind.ts puts them right, for the plain picture too. */
  above?: true;
};

/* 4. What comes out ------------------------------------------------------------------------------ */

export type Drawn = {
  /** Every measurement, with the copied numbers marked. */
  every?: Checked;
  /** The copied rows alone. */
  plain?: Checked;
  /** Which of the two the page shows first. */
  show: "every" | "plain" | "none";
  behind?: Behind;
  /** At most three, in plain words, for the person. */
  questions: string[];
  /** What failed on the way, in order. For the log and the eval; never on the page. */
  misses: { id: string; what: string }[];
};
