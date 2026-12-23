/** What the folder import's parts hand each other (decision 0048). Types only, so the worker, the page and the tests can all have them. */

export type FileKind = "doc" | "pdf" | "slides" | "data" | "notebook" | "code" | "text" | "image" | "closed";
export type FileState = "ready" | "scan" | "locked" | "closed" | "empty" | "away" | "slow" | "too-big" | "no-pdf" | "made";
export type LeftKind = "unsure" | "others" | "teaching" | "papers" | "briefs" | "personal" | "people" | "confidential" | "pictures" | "closed" | "yours";

/** A file the person chose, and where it was inside the folder. The path is never sent. */
export interface Picked {
  file: File;
  path: string;
}

export interface FolderFile {
  id: number;
  path: string;
  name: string;
  size: number;
  /** 0 when the browser doesn't know. */
  modified: number;
  kind: FileKind;
  state: FileState;
  /** The file's own title, for the top sheet of its pile. */
  title: string | null;
}

export interface Pile {
  id: string;
  name: string;
  /** File ids. One list for each file, the version to use first. stacks[0][0] is the main file. */
  stacks: number[][];
  ticked: boolean;
  /** One file and its older versions, and the top one's date is later than every other. Only then is it said. */
  newestOnTop: boolean;
  /** Too little writing to draft from. A file nobody has opened yet counts as enough. */
  thin: boolean;
  /** Its main file is already on one of their projects. */
  already: boolean;
}

export interface Sorted {
  /** Every file but the junk, so its length is the number the page says. */
  files: FolderFile[];
  piles: Pile[];
  left: { kind: LeftKind; ids: number[] }[];
}

/** What pressing Draft sends for a pile, by file id. The "Sends" line and the request are both made from it. */
export interface Sending {
  /** Files whose words go: write-ups, then notebooks, then code. */
  words: number[];
  /** Data files: only their headings and row count go. */
  headings: number[];
  /** Write-ups we keep a copy of. */
  copies: number[];
  /** The write-up to look in for a figure. */
  figure: number | null;
}

export type FolderProblemCode = "nothing" | "too-many" | "zip" | "failed";
