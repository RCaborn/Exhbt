import type { FileKind } from "./types";

/**
 * What a file's path says about it: its kind, whether it is junk, and its name taken apart. Pure, and small enough for the
 * page, which uses it to pass over node_modules while a dropped folder is walked. The sort is lib/folder/sort.ts.
 */

const KIND = new Map<string, FileKind>();
const kinds = (k: FileKind, list: string) => list.split(" ").forEach((e) => KIND.set(e, k));
kinds("doc", "docx doc odt rtf");
kinds("pdf", "pdf");
kinds("slides", "pptx ppt odp");
kinds("data", "csv tsv xlsx xls ods sav dta");
kinds("notebook", "ipynb rmd qmd");
kinds("code", "py r m js ts jsx tsx java c cpp h cs sql do jl go html css php swift kt");
kinds("text", "txt md tex");
kinds("image", "png jpg jpeg webp gif heic svg tif tiff");
// Work a student may well have made, in a form we can't read. Named to them, never dropped in silence.
kinds("closed", "pages key numbers sldprt sldasm dwg dxf stl step f3d ai psd indd fig sketch xd blend mp4 mov avi mp3 wav zip rar 7z mat pkl h5 rdata rds twbx pbix gdoc gsheet gslides");

const JUNK_DIR = /(^|\/)(node_modules|\.[^/]+|venv|env|__pycache__|site-packages|__macosx|renv|packrat)\//i;
const JUNK = /(^|\/)(\.[^/]*|~\$[^/]*|thumbs\.db|desktop\.ini|[^/]*\.(tmp|lnk|url|webloc|exe|dmg|msi|pkg|iso|log|aux|toc|bbl|blg|bcf|out|gz|fls|fdb_latexmk|pyc|ini|dll|crdownload|part|download|ds_store|bib|sty|cls|lock))$/i;
/** The file that says a folder is one piece of code. */
const REPO = /^(readme(\.\w+)?|package\.json|pom\.xml|build\.gradle|cargo\.toml|requirements\.txt|makefile|cmakelists\.txt)$/i;

/** A folder nobody's work is in. `dir` is its path. */
export const isJunkFolder = (dir: string) => JUNK_DIR.test(`${dir}/`);
/** Dropped without a word and never counted: by name, by the folder it is in, or an ending we don't know. */
export const isJunk = (path: string) => JUNK_DIR.test(path) || JUNK.test(path) || !KIND.has(extOf(path));

export const fileOfPath = (path: string) => path.slice(path.lastIndexOf("/") + 1);
export const dirOfPath = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf("/")));
export const extOf = (path: string) => (/\.([^.]+)$/.exec(fileOfPath(path))?.[1] ?? "").toLowerCase();
export const kindOf = (path: string): FileKind => KIND.get(extOf(path)) ?? "closed";
/** A document's kind says what it is for. These endings have no reader here, so they are placed by name and never sent. */
const NO_READER = /^(ppt|xls|ods|sav|dta)$/;
/** No file with this ending can be read, whatever is in it. */
export const cannotRead = (path: string) => kindOf(path) === "closed" || NO_READER.test(extOf(path));
/** The folders that hold a README, a package.json and the like, junk by their ending or not. */
export const repoFolders = (paths: string[]): string[] => [...new Set(paths.filter((p) => REPO.test(fileOfPath(p)) && !JUNK_DIR.test(p)).map(dirOfPath))];

/** Letters and digits of any alphabet, accents dropped, camelCase and "final2" taken apart. */
export function plain(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\b([a-z]{4,}|v|l|wk|lec|rev|lab|fig|ch|cw|hw|ex|ts|ps)(\d{1,2})\b/g, "$1 $2")
    .trim();
}

export const MODULE = /\b([a-z]{2,5} ?\d{3,5}[a-z]{0,2}|\d[a-z]{3,6}\d{0,4}[a-z]{0,3}\d{2,4})\b/g;
const DATE = /\b((19|20)\d\d (0?[1-9]|1[0-2]) ([0-2]?\d|3[01])|([0-2]?\d|3[01]) (0?[1-9]|1[0-2]) ((19|20)?\d\d)|(19|20)\d{6}|([0-2]?\d )?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]* ?(20)?\d{2}|20\d\d 2\d|(19|20)\d\d)\b/g;
const VERSION = /\b(final|finished|finalised|draft|rough|version|ver|v|rev|revised|edit|edited|edits|corrected|corrections|copy|copy of|new|newest|latest|old|older|updated?|submitted|submission|submit|complete|completed|clean|proofread|signed|annotated|with comments|actual|proper|backup|bak|turnitin|print|export)( \d{1,2})?\b/g;
/** Words that say what a file is, not what it is about. */
const WORK = new Set(
  "dissertation diss thesis essay report coursework cw assignment project presentation pres poster slides paper writeup write up lab analysis data dataset results notes plan script portfolio group individual case study proposal reflection literature review lit chapter document untitled main code notebook test model figures chart graph image img screenshot photo summary table output survey responses my excel word sheet spreadsheet workbook google doc docs meeting".split(" "),
);
export const STOP = new Set(
  "the and for with from that this were was are have has had not but you your our their they them she his her its who what when which how why did does can could would will than then into over under about after before each every more most less some any all one two three out also only very between because there here been being where while other such used using use per via".split(" "),
);

export interface NameParts {
  file: string;
  ext: string;
  /** The name in plain words, its ending off. */
  name: string;
  /** The same without version words, dates and module codes: what two versions share. */
  stem: string;
  /** The words that say what it is about. */
  subject: string[];
  /** How late its version words make it: "submitted" over "final" over a number over "draft" over "old". */
  rank: number;
  studentNo: boolean;
  /** A copy with a marker's comments. */
  marked: boolean;
  versioned: boolean;
}

export function nameParts(path: string): NameParts {
  const file = fileOfPath(path);
  const ext = extOf(path);
  const dup = Number(/\((\d+)\)\s*(\.[^.]+)?$/.exec(file)?.[1] ?? 0) + (/^copy of|[ -]copy( \d+)?\.[^.]+$/i.test(file) ? 1 : 0);
  let s = plain(
    file
      .replace(/\.[^.]+$/, "")
      .replace(/\(\d+\)\s*$/, "")
      .replace(/(\s*-)?\s+copy( \d+)?$/i, ""),
  );
  const name = s;
  s = s.replace(MODULE, " ");
  const studentNo = /\b[a-z]?\d{7,9}\b/.test(s) && !/\b(19|20)\d{6}\b/.test(s);
  s = s.replace(/\b[a-z]?\d{7,9}\b/g, " ").replace(DATE, " ");
  const marks: string[] = s.match(VERSION) ?? [];
  const num = (m: string) => Number(/\d+$/.exec(m)?.[0] ?? 0);
  // The words come before the dates: a copy taken off a website or out of a zip has today's date.
  const worth = (m: string) =>
    /^(submit|submission)/.test(m) ? 5000 : /^(final|finished|complete|finalised)/.test(m) ? 1000 + num(m) : /^(old|rough|backup|bak)/.test(m) ? -500 : /^draft/.test(m) ? -400 + num(m) : num(m) || 1;
  const rank = marks.reduce((r, m) => r + worth(m), 0) + dup * 0.1;
  const marked = /^(pdf|docx?)$/.test(ext) && /\b(feedback|marked|turnitin|graded?|markers? comments)\b/.test(s);
  const stem = (marked ? s.replace(/\b(feedback|marked|graded?)\b/g, " ") : s).replace(VERSION, " ").replace(/\s+/g, " ").trim();
  const subject = stem.split(" ").filter((t) => t.length > 2 && !/^\d+$/.test(t) && !WORK.has(t) && !STOP.has(t));
  return { file, ext, name, stem, subject, rank, studentNo, marked, versioned: marks.length > 0 };
}
