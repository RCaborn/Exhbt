/** What a reader of someone else's spreadsheet gives back: each sheet's filled rows, as kept and as shown. read.ts looks for the tables in them. */
export type Sheet = {
  name: string;
  rows: string[][];
  /** The same cells as the sheet shows them. */ shown?: string[][];
  /** Each row's own number, from 1. */ at: number[];
  more: number;
  /** Joined cells, in the sheet's own rows from 1 and columns from 0. */ merges: { r0: number; c0: number; r1: number; c1: number }[];
};
export type Book = { sheets: Sheet[]; problems: string[] };
