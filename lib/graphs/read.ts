import type { Rings, Theirs } from "./rings";
import { READ_LIMITS, type Source } from "./recipe";
import { attr, elements, openZip, Refused, TooBig, xmlText, type Zip } from "./zip";
import type { Held } from "./files/bytes";
import type { Book, Sheet } from "./files/sheets";
import { squash } from "./num";
import { drawnIn, graphsIn, lettered } from "./pdf-drawn";
import { raised } from "./raised";
import { apart, exported, type Exported, fits } from "./exported";
import { isLost, textTables } from "./text-tables";
import { folded, unnamed } from "./heads";
import { parted } from "./pieces";
import { tidied } from "./tidied";
import { COMMENT, opening, OPENING } from "./preamble";
import { dayShown, formatOf, numberShown } from "./shown";

/**
 * Files to tables and text. Nothing is worked out here: cells stay the strings the file holds
 * (table.ts types them). Runs in the person's browser, so a file never leaves their machine to be
 * read. A file that can't be read gives a `problem` in words and no table; it never throws.
 *
 * A formula gives its last saved value, and a formula is never run. A formula with no saved value
 * is a gap.
 */
export type RawTable = {
  from: Source;
  /** One row for a plain heading, two when a sheet has merged headings over its columns. */
  head: string[];
  rows: string[][];
  /** How many rows the file holds, when it holds more than were read. */
  more?: number;
  /** The words over the table in the document, or the graph's caption. */
  caption?: string;
  /** The lines a file opens with, over its headings: the instrument, the method, a title. */
  over?: string[];
  /** One plain line over the headings, which the reader steps past: "Stretch (mm) under each load". */ above?: string;
  /** Lines of the table that couldn't be read, each in one sentence for "How the data was read". */
  notes?: string[];
  /** The first words of rows that were taken out before it came here: a total of one of the files it was put together from. */
  apart?: string[];
  /** The unit the words over the table give all its numbers. */
  unit?: string;
  /** A number standing in brackets is a loss here. */
  loss?: boolean;
  /** Cells in this file use a decimal comma. */
  comma?: boolean;
  /** Read back out of a graph, so the person must be asked "Is this your graph?" */
  confirm?: boolean;
  /** Two or three files of one shape, one under the other, that stay tables of their own beside this one. */
  joined?: boolean;
  /** Its rows were lists inside the records of a file: five of them are one record's five readings. */
  opened?: boolean;
  /** The parts that a table was put together from, in their order. Its first column says which of them a row is from. */
  part?: string[];
  /** Where each reading stood on that graph. */
  rings?: Rings;
  /** How that graph was drawn: its kind, its scales, its order and its lines. */
  theirs?: Theirs;
  /** Each column's short name in the file, "Q7_3", where the heading is the question itself. */
  codes?: (string | undefined)[];
  /** The column put on the end, for names that stand on lines of their own over the rows: the file has no heading for it. */
  added?: string;
  /** The answers of a coded column in the file's own order, "Strongly disagree" to "Strongly agree". */
  order?: (string[] | undefined)[];
  /** For a column that holds a chart's error bars, the heading of the column they are on. */
  errors?: (string | undefined)[];
  /** The lines of a map file, each as x, y, x, y in its own degrees or metres. */
  lines?: number[][];
};
/** The cells of a file as the person sees them, before a heading was looked for: what the model is sent (paper.ts), and where a number it copied is looked for (copied.ts). */
export type Grid = {
  /** What it is called: "mixes.csv", "book.xlsx, sheet "Week 1"", "areas.json, policy". */
  name: string;
  from: Source;
  /** The first GRID_ROWS filled rows. */
  cells: string[][];
  /** Each row's own number in the file, counted from 1. */
  at: number[];
  /** Filled rows the file holds. */
  n: number;
  /** The filled rows after the first GRID_ROWS, where the file isn't long: several tables on one sheet can run past them. */
  rest?: { cells: string[][]; at: number[] };
  /** By row, over `cells` and `rest` together: what stands past the last column a table keeps. A spectrogram or a scan is a square of readings hundreds wide. */
  wide?: string[][];
  /** Cells joined into one, by place in `cells`: rows and columns from 0, both ends counted. */
  merged?: Merge[];
  /** What a notebook printed, line by line as it was printed; `cells` holds each line's words under one another. */
  lines?: string[];
  /** It stands in the words of the write-up, which are sent as they are. */
  inText?: boolean;
  /** One line that says how two or three others can be read as one table. Those are sent as they are. */
  joined?: boolean;
  /** The words over it in the document. */
  caption?: string;
  /** Its cells use a decimal comma. */
  comma?: boolean;
};
export type Merge = { r0: number; c0: number; r1: number; c1: number };
export const GRID_ROWS = 200;
/** A sheet longer than this is one table of data. */
const LAID_ROWS = 2000;
/** Tables that a person typed under one another in a CSV are short. What a machine writes that way is longer, and shapes.ts finds the blocks of it. */
const PIECED_ROWS = 400;
export type ReadFile = {
  name: string;
  tables: RawTable[];
  /** The words as they came, for checking numbers against. */ text: string;
  /** The same without the lines that were tables. */ prose: string;
  problems: string[];
  /** The file's cells untouched. */ grids?: Grid[];
  /** A notebook's own notes, without what its code printed. Empty for a file that a machine wrote. */ wrote?: string;
  /** The words without the tables that were read cell by cell, where tables in the text are still to be looked for. */ rest?: string;
  /** Graphs drawn in a PDF that couldn't be read, which stay the student's own picture. */ stays?: Stays[];
};
/** A graph left as it is: its page, where it is on it (fractions from the top left: left, top, right, bottom), and one plain reason. */
export type Stays = { part: string; page: number; wide: number; box: [number, number, number, number]; why: string };
export type InFile = { name: string; bytes: Uint8Array };

const LOCKED = "% is locked with a password. Save a copy without the password and add that.";
/** An Office file with a password on it is an old kind of file with the real one shut inside, under a name of Microsoft's own. */
function lockedOffice(b: Uint8Array): boolean {
  if (b[0] !== 0xd0 || b[1] !== 0xcf || b[2] !== 0x11 || b[3] !== 0xe0) return false;
  const name = [..."EncryptedPackage"].flatMap((c) => [c.charCodeAt(0), 0]);
  for (let i = b.indexOf(0x45); i >= 0; i = b.indexOf(0x45, i + 1)) if (name.every((x, k) => b[i + k] === x)) return true;
  return false;
}
const ext = (n: string) => n.toLowerCase().split(".").pop() ?? "";

export async function readFile(f: InFile): Promise<ReadFile> {
  const out: ReadFile = { name: f.name, tables: [], text: "", prose: "", problems: [], grids: [] };
  try {
    const e = ext(f.name);
    if (!f.bytes.length) throw new Refused("% is empty. Open it to check, then save it again and add that.");
    if (/^(?:xls[xm]?|docx|pptx)$/.test(e) && lockedOffice(f.bytes)) throw new Refused(LOCKED);
    if (f.bytes.length > READ_LIMITS.textBytes && e !== "xlsx" && e !== "xlsm" && e !== "docx" && e !== "pdf" && e !== "pptx")
      throw new TooBig(f.name);
    if (e === "csv" || e === "tsv") out.tables.push(...readCsv(decode(f.bytes), f.name, out.grids));
    else if (e === "xlsx" || e === "xlsm") await readOffice(f, out, await readSheets(f, out));
    else if (e === "pptx") await readOffice(f, out, await openZip(f.bytes));
    else if (e === "ipynb") readNotebook(decode(f.bytes), f.name, out);
    else if (e === "json" || e === "geojson") await readJson(decode(f.bytes), f.name, out);
    else if (e === "pdf") await readPdf(f, out);
    else if (e === "docx") await readDocx(f, out);
    else if (e === "sav" || e === "zsav") hold(out, "csv", await (await import("./files/spss")).readSpss(f.bytes, f.name));
    else if (e === "dta") hold(out, "csv", (await import("./files/stata")).readStata(f.bytes, f.name));
    else if (e === "rds" || e === "rdata" || e === "rda") hold(out, "csv", await (await import("./files/r")).readR(f.bytes, f.name));
    else if (e === "mat") hold(out, "csv", await (await import("./files/matlab")).readMatlab(f.bytes, f.name));
    else if (e === "ods") holdBook(f, out, await (await import("./files/ods")).readOds(f.bytes, f.name));
    else if (e === "xls") await readOldExcel(f, out);
    else {
      const text = decode(f.bytes),
        // Markdown is a person's.
        as = /^(?:md|markdown|rmd|qmd|tex)$/.test(e) ? null : exported(text);
      if (as) {
        out.tables.push(...readCsv(as.text, f.name, out.grids, as));
        // Its remarks say what its codes mean, and are none of the write-up.
        out.text = out.prose = as.notes.join("\n");
        out.wrote = "";
      } else out.text = text;
    }
  } catch (err) {
    out.tables = [];
    out.grids = [];
    out.problems.push(
      err instanceof Refused
        ? err.message.replace("%", () => f.name)
        : err instanceof TooBig
          ? `${f.name} is too big to read here. Save the sheet you need as a CSV and add that.`
          : `We couldn't read ${f.name}.`,
    );
  }
  if (!out.tables.length && !out.problems.length && !out.text.trim() && /\.(?:z?sav|dta|rds|rda|rdata|mat|ods|xls|pptx|json|geojson)$/i.test(f.name))
    out.problems.push(`We found no table in ${f.name}.`);
  if (out.text && out.wrote !== "") {
    const t = textTables(out.rest ?? out.text, f.name);
    // A PDF's tables were looked for by where their words stand. Rows of numbers with no headings, seen only in its lines, are a graph's own lettering or a layout.
    if (/\.pdf$/i.test(f.name)) t.tables = t.tables.filter((q) => q.head.some((h) => h && !/^Column \d+$/.test(h)));
    out.tables.push(...t.tables);
    out.prose = t.prose;
    for (const q of t.tables)
      out.grids!.push({
        name: `${f.name}, ${q.from.part}`,
        from: q.from,
        cells: [
          /* a heading the reader made up isn't the person's */ q.head.map((h) => (/^Column \d+$/.test(h) ? "" : h)),
          ...q.rows.slice(0, GRID_ROWS - 1),
        ],
        at: Array.from({ length: Math.min(GRID_ROWS, q.rows.length + 1) }, (_, k) => k + 1),
        n: q.rows.length + 1,
        inText: true,
        ...(q.caption ? { caption: q.caption } : {}),
      });
  }
  return out;
}

export function decode(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(b.subarray(2));
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder("utf-16be").decode(b.subarray(2));
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(b).replace(/^\ufeff/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(b);
  }
}

/* ---------------- CSV ---------------- */

export function readCsv(text: string, file: string, grids?: Grid[], as?: Exported): RawTable[] {
  const lines = text.slice(0, 20_000).split(/\r?\n/),
    // A remark over the headings has commas of its own.
    plain = lines.filter((l) => !COMMENT.test(l)),
    start = (plain.filter((l) => l.trim()).length > 2 ? plain : lines).slice(0, 10);
  // Under a title every separator starts level, at none. The one most lines hold as often as the last does is then the file's.
  const score = (c: string) => {
    const n = start.filter(Boolean).map((l) => l.split(c).length - 1),
      last = n.at(-1) ?? 0;
    return Math.min(...n.slice(0, 5)) * 100 + (n[0] ?? 0) + (last ? n.filter((k) => k === last).length / 20 : 0);
  };
  const told = /^sep=(.)\r?\n/i.exec(text)?.[1];
  if (told) text = text.slice(text.indexOf("\n") + 1);
  let delim = [",", ";", "\t", "|"].sort((a, b) => score(b) - score(a))[0]!;
  // A file that opens with more notes than that is told by its rows, further down.
  const down = text
      .slice(0, 40_000)
      .split(/\r?\n/)
      .slice(10, OPENING + 20)
      .filter((l) => l.trim())
      .slice(-12),
    most = (c: string) => {
      const n = down.map((l) => l.split(c).length - 1),
        last = n.at(-1) ?? 0;
      return last ? n.filter((k) => k === last).length + last / 100 : 0;
    };
  const rowsBy = as || told ? null : apart(text);
  if (as) delim = as.by;
  else if (told && ",;\t|".includes(told)) delim = told;
  // A title or a note over the headings can have more commas than the rows have tabs. Then the rows say it.
  else if (rowsBy && rowsBy.by !== delim && rowsBy.n * 2 > rowsBy.of && rowsBy.n > fits(text, delim) * 3) delim = rowsBy.by;
  else if (down.length >= 6 && start.every((l) => !l.includes(delim))) delim = [";", "\t", "|", ","].sort((a, b) => most(b) - most(a))[0]!; // "0;0,5" is two numbers
  const rows: string[][] = [],
    at: number[] = [];
  let row: string[] = [],
    past: string[] = [],
    from = 0,
    cells = 0,
    more = 0,
    line = 0,
    kept = 0;
  const wide: string[][] = [];
  const n = text.length,
    d = delim.charCodeAt(0);
  const endRow = () => {
      line++;
      if (row.some((c) => c.trim())) {
        if (rows.length <= READ_LIMITS.rows && cells < READ_LIMITS.cells) {
          rows.push(row);
          cells += row.length;
          if (past.length) wide[rows.length - 1] = past;
          if (at.length <= LAID_ROWS) at.push(line);
        } else more++;
      }
      row = [];
      past = [];
    },
    put = (cell: string) => {
      if (row.length < READ_LIMITS.columns) row.push(cell);
      else if (grids && past.length < READ_LIMITS.wide && rows.length < LAID_ROWS && kept++ < READ_LIMITS.cells) past.push(squash(cell));
    };
  let i = 0;
  while (i < n) {
    if (text.charCodeAt(i) === 34) {
      // a quoted cell
      let cell = "",
        j = i + 1;
      for (;;) {
        const q = text.indexOf('"', j);
        if (q < 0) {
          cell += text.slice(j);
          j = n;
          break;
        }
        cell += text.slice(j, q);
        if (text[q + 1] === '"') {
          cell += '"';
          j = q + 2;
        } else {
          j = q + 1;
          break;
        }
      }
      from = j;
      while (from < n && text.charCodeAt(from) !== d && text[from] !== "\n" && text[from] !== "\r") from++;
      cell += text.slice(j, from).trim();
      put(cell);
      i = from;
    } else {
      from = i;
      while (i < n) {
        const c = text.charCodeAt(i);
        if (c === d || c === 10 || c === 13) break;
        i++;
      }
      put(text.slice(from, i));
    }
    if (i >= n) break;
    const c = text.charCodeAt(i++);
    if (c === d) {
      if (i >= n) row.push("");
      continue;
    }
    if (c === 13 && text.charCodeAt(i) === 10) i++;
    endRow();
  }
  if (row.length) endRow();
  const comma = as ? as.comma : delim === ";",
    read = comma ? thousands(rows) : rows;
  const pieces = rows.length <= PIECED_ROWS && !more && !wide.length ? parted(rows, under(rows, at)) : null;
  if (pieces)
    return pieces.flatMap((p) => {
      const own = p.rows.map((k) => rows[k]!.slice(p.a, p.b)),
        plain = p.rows.map((k) => read[k]!.slice(p.a, p.b)),
        lines = p.rows.map((k) => at[k]!),
        from: Source = { kind: "csv", file, part: p.name };
      grids?.push({
        name: `${file}, ${p.name}`,
        from,
        cells: own.slice(0, GRID_ROWS).map((r) => r.map((c) => squash(c))),
        at: lines.slice(0, GRID_ROWS),
        n: own.length,
        ...(own.length > GRID_ROWS ? { rest: { cells: own.slice(GRID_ROWS), at: lines.slice(GRID_ROWS) } } : {}),
        ...(comma ? { comma: true } : {}),
      });
      const tables = headed(plain, from, { comma, at: lines, join: delim });
      for (const t of tables) if (t.added) grids?.push(withLines(t, `${file}, ${p.name}`));
      return tables;
    });
  if (rows.length)
    grids?.push({
      name: file,
      from: { kind: "csv", file },
      cells: rows.slice(0, GRID_ROWS).map((r) => r.map((c) => squash(c))),
      at: at.slice(0, GRID_ROWS),
      n: rows.length + more,
      ...(rows.length > GRID_ROWS && rows.length <= LAID_ROWS ? { rest: { cells: rows.slice(GRID_ROWS), at: at.slice(GRID_ROWS) } } : {}),
      ...(wide.length && rows.length <= LAID_ROWS ? { wide: Array.from(wide, (w) => w ?? []) } : {}),
      ...(comma ? { comma: true } : {}),
    });
  const tables = headed(read, { kind: "csv", file }, { comma, more, at, join: delim });
  for (const t of tables) if (t.added) grids?.push(withLines(t, file));
  return tables;
}
/** "126.405" beside "118,7": a file with a decimal comma parts its thousands with a dot, and such a column is read without them. "0.125" is a decimal however it is written. */
function thousands(rows: string[][]): string[][] {
  const some = rows.slice(0, 400),
    cell = (r: string[], c: number) => (r[c] ?? "").trim();
  if (!some.some((r) => r.some((x) => /^[-\u2212]?\d+,\d+$/.test(x.trim())))) return rows;
  const out = rows.map((r) => [...r]);
  for (let c = 0; c < Math.max(...some.map((r) => r.length)); c++) {
    const l = some.map((r) => cell(r, c)).filter((x) => /\d/.test(x) && /^[-\u2212\d.,]+$/.test(x)),
      dots = l.filter((x) => /^[-\u2212]?[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?$/.test(x));
    // "1.421" and "12.340" down a whole column of masses have their point from a machine, and nothing tells them from 1,421 people. A plain 980 among them does, or 1.246.243.
    const told = l.some((x) => !dots.includes(x) && /\d{3}|,/.test(x)) || dots.some((x) => /\..*[.,]/.test(x));
    if (
      !told ||
      (dots.length < 2 && !dots.some((x) => /\..*[.,]/.test(x))) ||
      !l.every((x) => dots.includes(x) || /^[-\u2212]?\d{1,3}(?:,\d+)?$/.test(x))
    )
      continue;
    for (const r of out) if (/^[-\u2212]?[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?$/.test(cell(r, c))) r[c] = cell(r, c).replace(/\./g, "");
  }
  return out;
}
/** One line that says which column the names on their own lines became, for whoever reads the file's cells and finds no heading for it. */
function withLines(t: RawTable, name: string): Grid {
  const c = t.head.length - 1,
    of = [...new Set(t.rows.map((r) => r[c]!).filter(Boolean))],
    line = `${t.added}: ${of.slice(0, 12).join(of.length > 2 ? ", " : " or ")}${of.length > 12 ? " and more" : ""}. The other columns are the file’s own: ${t.head.slice(0, c).map(squash).filter(Boolean).join(", ")}`;
  return {
    name: `${name}, with the name over each group of rows as a column`,
    from: t.from,
    cells: [[line]],
    at: [1],
    n: 1,
    lines: [line],
    joined: true,
  };
}

/** Finds the heading in a grid: titles over it are skipped, and two rows of merged headings become one ("Bed / Width (m)"). */
export function headed(
  typed: string[][],
  from: Source,
  o: {
    comma?: boolean;
    more?: number;
    merged?: (r: number, c: number) => string | undefined;
    /** Each row's own number in the file. */ at?: readonly number[];
    join?: string;
    /** The name in a cell joined down over the rows under it, and the row it stands in. */ down?: (
      r: number,
      c: number,
    ) => { row: number; name: string } | undefined;
  } = {},
): RawTable[] {
  let grid = unnamed(typed);
  // The rows as they were meant, with what their own lines say of them.
  const meant = (t: RawTable, h: number, body: number): RawTable[] => [
    tidied(t, {
      tops: grid.slice(h, body),
      line: o.at?.slice(body),
      joined: (k, c) => {
        const m = o.down?.(body + k, c);
        return m && m.row >= body ? m.name : undefined;
      },
    }),
  ];
  const filled = (r: string[]) => r.filter((c) => c.trim()).length,
    width = Math.max(0, ...grid.slice(0, 200).map(filled));
  if (width < 1 || grid.length < 2) return [];
  let h = 0;
  // A heading may leave the column of names blank, or leave it out: ",2023,2024" or "2023,2024" over "Mill Lane,880,902".
  const named = (r?: string[]) => !!r && !!r[0]?.trim() && /[a-z]/i.test(r[0]) && !/^[~£$€]?\s*[-+−]?[\d.,]+\s*%?$/.test(r[0].trim());
  const short = (r: string[], next?: string[]) =>
    width > 1 &&
    filled(r) === width - 1 &&
    named(next) &&
    filled(next!) === width &&
    ((r.length > 1 && !r[0]!.trim() && r.slice(1, width).every((c) => c.trim())) ||
      (width > 2 && r.length === width - 1 && next!.length === width && next!.slice(1).every((c) => /\d/.test(c)) && !/\bname\b/i.test(r[0]!)));
  const two = folded(grid, o.at, o.merged);
  if (two) {
    const lines = grid
        .slice(0, two.h)
        .map((r) => squash(r.join(o.join ?? ", ").replace(/[,;\t|\s]+$/, "")))
        .filter(Boolean)
        .concat(two.said ?? []),
      cols = Math.min(READ_LIMITS.columns, Math.max(two.head.length, ...grid.slice(two.body, two.body + 200).map((r) => r.length)));
    return meant(
      {
        from,
        head: Array.from({ length: cols }, (_, i) => two.head[i] ?? ""),
        rows: grid.slice(two.body),
        comma: o.comma,
        ...(two.codes ? { codes: Array.from({ length: cols }, (_, i) => two.codes![i]) } : {}),
        ...(lines.length ? { over: lines.slice(0, OPENING) } : {}),
        ...(o.more ? { more: grid.length - two.body + o.more } : {}),
      },
      two.h,
      two.body,
    );
  }
  const o1 = opening(grid, o.at, o.join ?? ", ");
  // "Weekday" and "Weekend", each over a "Before 5pm" and an "After 5pm": without the row on top nobody can tell the two apart.
  const twice = () => {
    const low = grid[o1!.h]!.map((c, i) => [squash(c).toLowerCase(), o.merged?.(o1!.h - 1, i) ?? ""] as const).filter(([c]) => c);
    return new Set(low.map(([c]) => c)).size < low.length && new Set(low.map((q) => q.join("|"))).size === low.length;
  };
  // "25 °C" and "35 °C", each over two columns of the headings under it, are headings and no note over the table. In a sheet such a row is as often a note.
  if (
    o1 &&
    (from.kind === "doc-table" || (from.kind === "sheet" && o1.h > 0 && twice())) &&
    o1.h > 0 &&
    filled(grid[o1.h - 1]!) > 1 &&
    grid[o1.h]!.some((_, i) => o.merged?.(o1.h - 1, i) !== undefined)
  ) {
    o1.h--;
    o1.notes.pop();
  }
  const over = o1?.notes.length ? { over: o1.notes.slice(0, OPENING) } : {};
  if (o1) {
    h = o1.h;
    if (o1.head) grid = grid.map((r, i) => (i === h ? o1.head! : r));
  } else
    while (h < Math.min(grid.length - 1, 15) && filled(grid[h]!) < Math.max(2, Math.min(width, 3)) && width > 1 && !short(grid[h]!, grid[h + 1])) h++;
  const only = h === 1 && !o1 && filled(grid[0]!) === 1 ? grid[0]!.find((c) => c.trim()) : undefined,
    above = only ? { above: squash(only) } : {};
  if (grid[h]!.length === width - 1 && short(grid[h]!, grid[h + 1])) grid = grid.map((r, i) => (i === h ? ["", ...r] : r));
  const numeric = (r: string[]) => r.filter((c) => /^[~£$€]?\s*[-+−]?[\d.,]+\s*%?$/.test(c.trim())).length;
  // A file with no headings at all: the first row is already numbers like the rest.
  const first = grid[h]!,
    second = grid[h + 1];
  const yearsAcross = first.slice(1).every((c) => !c.trim() || /^(19|20)\d{2}$/.test(c.trim()));
  /** "25%", "50%" and "75%" over a table are the quarters of what stands under them, and no readings. */
  const quarters = ["25%", "50%", "75%"].every((q) => first.some((c) => c.replace(/\s/g, "") === q)) && !numeric(first.slice(0, 1));
  const bare = second && !quarters && numeric(first) >= Math.max(1, filled(first) * 0.5) && !yearsAcross && numeric(second) >= numeric(first) * 0.8;
  if (bare)
    return [
      {
        from,
        head: first.map((_, i) => `Column ${i + 1}`),
        rows: grid.slice(h),
        comma: o.comma,
        ...over,
        ...(o.more ? { more: grid.length - h + o.more } : {}),
      },
    ];
  const cells: string[][] = [spread(first, h)];
  let body = h + 1;
  // A second heading row: only where the first one has merged cells over it.
  function spread(r: string[], at: number) {
    return Array.from({ length: o.merged ? Math.max(r.length, grid[at + 1]?.length ?? 0) : r.length }, (_, i) =>
      r[i]?.trim() ? r[i]! : (o.merged?.(at, i) ?? ""),
    );
  }
  if (o.merged && first.some((_, i) => o.merged!(h, i) !== undefined) && grid[h + 1] && numeric(grid[h + 1]!) === 0) {
    cells.push(grid[h + 1]!);
    body = h + 2;
  }
  const cols = Math.min(READ_LIMITS.columns, Math.max(...grid.slice(h, h + 200).map((r) => r.length)));
  const head = Array.from({ length: cols }, (_, i) => {
    const parts = [...new Set(cells.map((r) => squash(r[i] ?? "")).filter(Boolean))];
    // "Greenhouse" in a cell joined down beside "Temperature" over "Mon" and "Tue" is the name of its column.
    return parts.join(" / ") || (o.down?.(h, i)?.name ?? "");
  });
  return meant(
    { from, head, rows: grid.slice(body), comma: o.comma, ...over, ...above, ...(o.more ? { more: grid.length - body + o.more } : {}) },
    h,
    body,
  );
}

/* ---------------- Excel ---------------- */

const colOf = (ref: string) => {
  let n = 0;
  for (const c of ref) {
    const k = c.charCodeAt(0) - 64;
    if (k < 1 || k > 26) break;
    n = n * 26 + k;
  }
  return n - 1;
};
const DATE_FORMATS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);

/** The charts and slides of an Office file. Nothing that goes wrong in one takes away what was read before it. */
async function readOffice(f: InFile, out: ReadFile, zip: Zip) {
  if (!zip.names.some((n) => /^(?:word|ppt|xl)\/(?:charts|slides|embeddings)\//.test(n))) return;
  const { readOffice: read } = await import("./files/office");
  const got = await read(zip, f.name, out.tables, async (name, bytes) => {
    const inner: ReadFile = { name, tables: [], text: "", prose: "", problems: [], grids: [] };
    try {
      await readSheets({ name, bytes }, inner);
    } catch {
      return [];
    }
    return inner.tables;
  });
  if (got.text) out.text = got.text;
  hold(out, "doc-table", got.slides);
  hold(out, "sheet", got.charts);
}
/** Tables another reader found, put beside the rest, with their cells as the person sees them. */
function hold(out: ReadFile, kind: Source["kind"], held: Held) {
  out.problems.push(...held.problems);
  for (const t of held.tables) {
    if (!t.rows.length) continue;
    const { part: whole, ...rest } = t,
      part = whole?.slice(0, 40),
      from: Source = { kind, file: out.name, ...(part ? { part } : {}) };
    out.tables.push({ ...rest, from });
    out.grids!.push({
      name: part ? `${out.name}, ${part}` : out.name,
      from,
      cells: [t.head, ...t.rows.slice(0, GRID_ROWS - 1)],
      at: Array.from({ length: Math.min(GRID_ROWS, t.rows.length + 1) }, (_, k) => k + 1),
      n: (t.more ?? t.rows.length) + 1,
      ...(t.caption ? { caption: t.caption } : {}),
    });
  }
}

async function readSheets(f: InFile, out: ReadFile): Promise<Zip> {
  const zip = await openZip(f.bytes);
  const shared: string[] = [];
  for (const si of elements(await zip.text("xl/sharedStrings.xml"), "si")) {
    let s = "";
    for (const t of elements(si.body, "t")) s += xmlText(t.body);
    shared.push(s);
  }
  const styles = await zip.text("xl/styles.xml", 4_000_000),
    custom = new Set<number>();
  for (const m of elements(styles, "numFmt")) {
    const code = (attr(m.attrs, "formatCode") ?? "").replace(/"[^"]*"|\[(?!(?:h+|m+|s+)\])[^\]]*\]|\\./gi, "");
    if (/[dy]/i.test(code) || /m{3}|h|m\]?:s|\[s/i.test(code)) custom.add(Number(attr(m.attrs, "numFmtId")));
  }
  const isDate: boolean[] = [],
    codes = new Map<number, string>(),
    format: string[] = [];
  for (const m of elements(styles, "numFmt")) codes.set(Number(attr(m.attrs, "numFmtId")), attr(m.attrs, "formatCode") ?? "");
  for (const x of elements(styles, "cellXfs"))
    for (const xf of elements(x.body, "xf")) {
      const id = Number(attr(xf.attrs, "numFmtId") ?? 0);
      isDate.push(DATE_FORMATS.has(id) || custom.has(id));
      format.push(formatOf(id, codes));
    }
  const book = await zip.text("xl/workbook.xml", 4_000_000),
    from1904 = /<workbookPr[^>]*date1904="(1|true)"/.test(book);
  const rels = new Map<string, string>();
  for (const r of elements(await zip.text("xl/_rels/workbook.xml.rels", 4_000_000), "Relationship"))
    rels.set(attr(r.attrs, "Id") ?? "", attr(r.attrs, "Target") ?? "");
  const sheets = [...elements(book, "sheet")].map((s) => ({
    name: attr(s.attrs, "name") ?? "",
    hidden: attr(s.attrs, "state") !== undefined && attr(s.attrs, "state") !== "visible",
    target: rels.get(attr(s.attrs, "r:id") ?? ""),
  }));
  const open = sheets.filter((s) => !s.hidden);
  if (open.length > READ_LIMITS.sheets) out.problems.push(`${f.name} has ${open.length} sheets. The first ${READ_LIMITS.sheets} were read.`);
  for (const s of open.slice(0, READ_LIMITS.sheets)) {
    const path = s.target ? (s.target.startsWith("/") ? s.target.slice(1) : `xl/${s.target}`) : "";
    let xml = "";
    try {
      xml = await zip.text(path);
    } catch (e) {
      if (!(e instanceof TooBig)) throw e;
      out.problems.push(`The sheet "${s.name.slice(0, 40)}" in ${f.name} is too big to read here. Save it as a CSV and add that.`);
      continue;
    }
    if (!xml) continue;
    const grid: string[][] = [],
      at: number[] = [],
      seen: string[][] = [];
    let cells = 0,
      more = 0;
    for (const row of elements(xml, "row")) {
      if (grid.length > READ_LIMITS.rows || cells > READ_LIMITS.cells) {
        more++;
        continue;
      }
      const r: string[] = [],
        look: string[] = [],
        keep = seen.length < GRID_ROWS;
      for (const c of elements(row.body, "c")) {
        const ref = attr(c.attrs, "r"),
          i = ref ? colOf(ref) : r.length;
        if (i < 0 || i >= READ_LIMITS.columns) continue;
        r[i] = cellText(c, shared, isDate, from1904);
        cells++;
        if (keep) look[i] = cellShown(c, r[i]!, isDate, format);
      }
      grid.push(Array.from(r, (v) => v ?? ""));
      at.push(Number(attr(row.attrs, "r") ?? grid.length));
      if (keep && r.some((v) => v?.trim())) {
        seen.push(Array.from(look, (v) => squash(v ?? "")));
      }
    }
    const merges = [...elements(xml, "mergeCell")]
      .slice(0, 2000)
      .map((m) => /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(attr(m.attrs, "ref") ?? ""))
      .filter((m): m is RegExpExecArray => !!m)
      .map((m) => ({ c0: colOf(m[1]!), r0: Number(m[2]), c1: colOf(m[3]!), r1: Number(m[4]) }));
    laySheet(f, out, open.length > 1, { name: s.name, rows: grid, at, shown: seen, more, merges });
  }
  return zip;
}
const DAYS = /^\s*(?:mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*$/i;
/**
 * Where each table of a sheet starts, when one lies under another: after an empty row, under a title of its own or none, a row of three or more words over columns that held
 * numbers until then, with numbers under it again.
 */
function under(rows: readonly string[][], at: readonly number[]): number[] {
  const num = (c = "") => /^[~\u00a3$\u20ac]?\s*[-+\u2212]?[\d.,]+(?:e[-+]?\d+)?\s*%?$/i.test(c.trim()),
    full = (r: string[]) => r.filter((c) => c.trim()).length,
    starts = [0];
  for (let k = 3; k < rows.length - 2 && starts.length < 8; k++) {
    if (at[k]! - at[k - 1]! < 2) continue;
    const h = full(rows[k]!) === 1 ? k + 1 : k,
      head = rows[h]!,
      next = [rows[h + 1], rows[h + 2]].filter((r): r is string[] => !!r);
    if (full(head) < 3 || head.some(num) || next.length < 2) continue;
    // "Thu, none, seen" after an empty line is a day like those over it.
    if (
      head.some((c) => c.trim().length > 2 && isLost(c) && !/^(?:none|nil)$/i.test(c.trim())) ||
      (DAYS.test(head.find((c) => c.trim())!) && rows.slice(starts.at(-1)!, k).some((r) => DAYS.test(r.find((c) => c.trim()) ?? "")))
    )
      continue;
    const above = rows.slice(starts.at(-1)!, k).filter((r) => r.some(num)),
      was = head.filter((c, i) => c.trim() && above.filter((r) => num(r[i])).length > above.length / 2).length,
      now = head.filter((c, i) => c.trim() && next.every((r) => num(r[i]))).length;
    if (above.length >= 2 && was >= 2 && now >= 2) starts.push(k);
  }
  return starts;
}
/** One sheet's rows, whatever program wrote them: the tables looked for in it, and its cells as the person sees them. */
function laySheet(f: InFile, out: ReadFile, many: boolean, s: Sheet) {
  const { at, merges, more } = s,
    kept = s.rows.map((r, i) => ({ r, i })).filter((x) => x.r.some((c) => c.trim())),
    seen = s.shown ?? kept.slice(0, GRID_ROWS).map((x) => x.r);
  const merged = (k: number, c: number) => {
    const line = at[kept[k]!.i]!;
    const m = merges.find((q) => q.c1 > q.c0 && line === q.r0 && c >= q.c0 && c <= q.c1);
    return m ? squash(kept[k]!.r[m.c0] ?? "") : undefined;
  };
  const tall = merges.filter((q) => q.r1 > q.r0 && q.c1 === q.c0),
    down = (k: number, c: number) => {
      const line = at[kept[k]?.i ?? -1] ?? -1,
        m = tall.find((q) => q.c0 === c && line > q.r0 && line <= q.r1),
        row = m ? kept.findIndex((x) => at[x.i] === m.r0) : -1;
      return row < 0 ? undefined : { row, name: squash(kept[row]!.r[c] ?? "") };
    };
  const from: Source = { kind: "sheet", file: f.name, part: s.name.slice(0, 40) },
    old = out.tables.length,
    cut = under(
      kept.map((x) => x.r),
      kept.map((x) => at[x.i]!),
    );
  const pieces = more
    ? null
    : parted(
        kept.map((x) => x.r),
        cut,
      );
  // Each table of a sheet that holds several is laid down as a sheet of its own.
  if (pieces) {
    for (const p of pieces) {
      const own = p.rows.map((k) => kept[k]!),
        lines = own.map((x) => at[x.i]!);
      laySheet(f, out, true, {
        name: `${s.name.slice(0, 14)}, ${p.name}`,
        rows: own.map((x) => x.r.slice(p.a, p.b)),
        at: lines,
        more: 0,
        merges: merges
          .filter((m) => m.c0 >= p.a && m.c1 < p.b && m.r0 >= lines[0]! && m.r1 <= lines.at(-1)!)
          .map((m) => ({ ...m, c0: m.c0 - p.a, c1: m.c1 - p.a })),
        shown: p.rows.filter((k) => k < seen.length).map((k) => seen[k]!.slice(p.a, p.b)),
      });
    }
    return;
  }
  out.tables.push(
    ...headed(
      kept.map((x) => x.r),
      from,
      { merged, more, at: kept.map((x) => at[x.i]!), down },
    ),
  );
  const line = new Map(kept.slice(0, GRID_ROWS).map((x, k) => [at[x.i]!, k])),
    ends = (a: number, b: number) => {
      const k = [...line].filter(([n]) => n >= a && n <= b).map(([, i]) => i);
      return k.length ? ([Math.min(...k), Math.max(...k)] as const) : null;
    };
  if (kept.length)
    out.grids!.push({
      name: many ? `${f.name}, sheet "${s.name}"` : f.name,
      from: { kind: "sheet", file: f.name, part: s.name.slice(0, 40) },
      cells: seen,
      at: kept.slice(0, GRID_ROWS).map((x) => at[x.i]!),
      n: kept.length + more,
      ...(kept.length > GRID_ROWS && kept.length <= LAID_ROWS
        ? { rest: { cells: kept.slice(GRID_ROWS).map((x) => x.r), at: kept.slice(GRID_ROWS).map((x) => at[x.i]!) } }
        : {}),
      merged: merges.slice(0, 200).flatMap((q) => {
        const r = ends(q.r0, q.r1);
        return r ? [{ r0: r[0], r1: r[1], c0: q.c0, c1: q.c1 }] : [];
      }),
    });
  for (const t of out.tables.slice(old)) if (t.added) out.grids!.push(withLines(t, many ? `${f.name}, sheet "${s.name}"` : f.name));
}
function holdBook(f: InFile, out: ReadFile, b: Book) {
  out.problems.push(...b.problems);
  for (const s of b.sheets) laySheet(f, out, b.sheets.length > 1, s);
}
/** Many a file that ends in .xls is something else that Excel opens without a word: a web page's table, plain text from an instrument, or a newer workbook. */
async function readOldExcel(f: InFile, out: ReadFile) {
  const b = f.bytes;
  if (b[0] === 0xd0 && b[1] === 0xcf) return holdBook(f, out, (await import("./files/xls")).readXls(b, f.name));
  if (b[0] === 0x50 && b[1] === 0x4b) return void (await readOffice(f, out, await readSheets(f, out)));
  const text = decode(b);
  if (/<table\b/i.test(text)) {
    htmlTables(text.replace(/<(\/?)(table|tr|t[hd])\b/gi, (m) => m.toLowerCase())).forEach((t, i) =>
      out.tables.push(...headed(t, { kind: "sheet", file: f.name, ...(i ? { part: `table ${i + 1}` } : {}) })),
    );
    return;
  }
  if (!text.trim() || /^\s*<\?xml|[\u0000-\u0008]/.test(text.slice(0, 2000)))
    throw new Refused("% isn't an Excel file we can read. Save it as .xlsx or .csv and add it again.");
  out.tables.push(...readCsv(text, f.name, out.grids));
}

function cellText(c: { attrs: string; body: string }, shared: string[], isDate: boolean[], from1904: boolean): string {
  const t = attr(c.attrs, "t"),
    i = c.body.indexOf("<v>"),
    v = i < 0 ? undefined : c.body.slice(i + 3, c.body.indexOf("</v>", i));
  if (t === "inlineStr") {
    let s = "";
    for (const x of elements(c.body, "t")) s += xmlText(x.body);
    return s;
  }
  if (v === undefined) return "";
  if (t === "s") return shared[Number(v)] ?? "";
  if (t === "b") return v === "1" ? "yes" : "no";
  if (t === "e") return "";
  if (t === "str" || t === "d") return xmlText(v);
  const n = Number(v);
  if (!Number.isFinite(n)) return xmlText(v);
  if (isDate[Number(attr(c.attrs, "s") ?? -1)] && n > 0 && n < 2_958_466)
    return new Date(Math.round((n + (from1904 ? 1462 : 0) - 25569) * 86_400_000))
      .toISOString()
      .replace("T00:00:00.000Z", "")
      .replace(/\.(\d+)Z$/, (_, f: string) =>
        /* 7:20.4 on a rowing machine keeps its tenth. The moment a form was sent doesn't need one. */ n < 1 && Number(f)
          ? `.${f.replace(/0+$/, "")}`
          : "",
      );
  // 0.30000000000000004 is how Excel saves 0.3
  return String(Number(n.toPrecision(12)));
}

/** The same cell as the sheet shows it: a percentage as one, money with its sign, a date as it is written there. */
function cellShown(c: { attrs: string; body: string }, text: string, isDate: boolean[], format: string[]): string {
  const t = attr(c.attrs, "t");
  if (!text || (t && t !== "n")) return text;
  const s = Number(attr(c.attrs, "s") ?? -1);
  if (isDate[s] && /^\d{4}-\d\d-\d\d/.test(text)) return dayShown(text, format[s] ?? "");
  const n = Number(text);
  return Number.isFinite(n) ? numberShown(n, format[s] ?? "") : text;
}

/* ---------------- notebooks, JSON, Word ---------------- */

const joined = (v: unknown): string => (Array.isArray(v) ? v.map((x) => String(x)).join("") : typeof v === "string" ? v : "");

/** A notebook's words and what its cells printed, in order. Code is left out: it is neither data nor a finding. */
function readNotebook(json: string, file: string, out: ReadFile) {
  const nb = JSON.parse(json) as {
    cells?: { cell_type?: string; source?: unknown; outputs?: { text?: unknown; data?: Record<string, unknown> }[] }[];
  };
  const words: string[] = [],
    notes: string[] = [],
    printed: string[] = [];
  for (const c of (nb.cells ?? []).slice(0, 2000)) {
    if (c.cell_type === "markdown") {
      words.push(joined(c.source));
      notes.push(joined(c.source));
    }
    for (const o of c.outputs ?? []) {
      const html = joined(o.data?.["text/html"]),
        plain = joined(o.text) || joined(o.data?.["text/plain"]);
      if (plain) printed.push(plain.slice(0, 200_000));
      else if (html && html.length < 2_000_000) for (const t of htmlTables(html)) printed.push(t.map((r) => r.join("\t")).join("\n"));
      if (html && html.length < 2_000_000) for (const t of htmlTables(html)) out.tables.push(...headed(t, { kind: "notebook", file }));
      else if (plain) words.push(plain.slice(0, 200_000));
    }
  }
  out.text = words.join("\n\n");
  out.wrote = notes.join("\n\n");
  const lines = printed.flatMap((p) => [...p.split(/\r?\n/), ""]),
    said = lines.map((l, i) => ({ l: l.replace(/\u00a0/g, " ").trimEnd(), i })).filter((x) => x.l.trim());
  if (said.length) {
    const some = said.slice(0, PRINTED_LINES);
    out.grids!.push({
      name: `${file}, printed results`,
      from: { kind: "notebook", file },
      cells: inColumns(
        some.map((x) => x.l),
        some.map((x) => x.i),
      ),
      at: some.map((x) => x.i + 1),
      n: said.length,
      lines: some.map((x) => x.l),
    });
  }
}
/** How much of what a notebook printed is kept: a table or two, never a page of a loop's progress. */
export const PRINTED_LINES = 60;
/** Printed lines as cells. Words two spaces apart, or a tab, are cells; a line with fewer than the lines around it is put under them by where each word stands. */
export function inColumns(lines: string[], at: number[]): string[][] {
  const cut = (l: string) =>
      (l.includes("\t")
        ? l.split("\t").map((t, i) => ({ t: t.trim(), a: i, b: i }))
        : [...l.matchAll(/\S+(?:\s\S+)*/g)].flatMap((m) => {
            // "/report    1199.6  295.2" has its spaces; "bus 12.4 13.1" has one between a name and its numbers.
            const w = m[0],
              tail = /^(.*?[A-Za-z)%:]\S*)((?:\s[-+]?[\d.,]+%?)+)$/.exec(w);
            if (!tail)
              return /^[-+\d.,%]+(?:\s[-+\d.,%]+)+$/.test(w)
                ? [...w.matchAll(/\S+/g)].map((q) => ({ t: q[0], a: m.index + q.index, b: m.index + q.index + q[0].length }))
                : [{ t: w, a: m.index, b: m.index + w.length }];
            return [
              { t: tail[1]!, a: m.index, b: m.index + tail[1]!.length },
              ...[...tail[2]!.matchAll(/\S+/g)].map((q) => {
                const a = m.index + tail[1]!.length + q.index;
                return { t: q[0], a, b: a + q[0].length };
              }),
            ];
          })
      ).filter((c) => c.t),
    rows = lines.map(cut),
    out: string[][] = [];
  for (let i = 0; i < rows.length; ) {
    let j = i + 1;
    while (j < rows.length && at[j]! - at[j - 1]! === 1) j++; // one stretch with no blank line in it
    const block = rows.slice(i, j),
      wide = block.reduce((a, r) => (r.length > a.length ? r : a), [] as (typeof rows)[number]),
      like = block.filter((r) => r.length === wide.length);
    for (const r of block) {
      if (r.length === wide.length || lines[i]!.includes("\t")) {
        out.push(r.map((c) => c.t));
        continue;
      }
      const line = new Array<string>(wide.length).fill("");
      let last = -1;
      for (const c of r) {
        const far = wide.map((_, k) => Math.min(...like.map((q) => Math.min(Math.abs(q[k]!.b - c.b), Math.abs(q[k]!.a - c.a)))));
        let best = -1;
        far.forEach((d, k) => {
          if (k > last && (best < 0 || d < far[best]!)) best = k;
        });
        if (best < 0) {
          line[line.length - 1] += ` ${c.t}`;
          continue;
        }
        line[best] = c.t;
        last = best;
      }
      out.push(line);
    }
    i = j;
  }
  return out;
}

/** Rows of a JSON list of flat records. */
async function readJson(json: string, file: string, out: ReadFile) {
  const v = JSON.parse(json) as unknown,
    held = (await import("./files/json")).readShapes(v, file);
  if (held) {
    hold(out, "csv", held);
    return;
  }
  jsonGrids(v, file, out.grids!);
  const t = (await import("./files/records")).recordsOf(v, READ_LIMITS);
  if (t?.head.length) out.tables.push({ from: { kind: "csv", file }, ...t });
}

/** Every list of records in a JSON file and every set of single values, each as a small table under the name it has in the file. */
function jsonGrids(v: unknown, file: string, out: Grid[]) {
  const cell = (c: unknown): string =>
    c === null || c === undefined
      ? ""
      : typeof c === "boolean"
        ? c
          ? "yes"
          : "no"
        : typeof c === "number"
          ? String(Number(c.toFixed(6)) || c)
          : typeof c === "object"
            ? // A list of words is nobody's name: Leeds isn't called ["north"].
              Array.isArray(c) && c.every((x) => x === null || typeof x === "number")
              ? JSON.stringify(c).slice(0, 80)
              : ""
            : squash(String(c));
  const add = (name: string, rows: string[][], n: number) => {
    if (out.length < 12 && rows.length)
      out.push({
        name: `${file}${name}`,
        from: { kind: "csv", file, ...(name ? { part: name.slice(2, 42) } : {}) },
        cells: rows,
        at: rows.map((_, i) => i + 1),
        n,
      });
  };
  const walk = (q: unknown, name: string, deep: number) => {
    if (deep > 4 || !q || typeof q !== "object") return;
    if (Array.isArray(q)) {
      if (!q.length || !q.every((z) => !!z && typeof z === "object" && !Array.isArray(z))) {
        if (q.length && q.every((z) => typeof z !== "object")) add(name, [q.slice(0, READ_LIMITS.columns).map(cell)], 1);
        return;
      }
      const recs = q as Record<string, unknown>[],
        keys = [...new Set(recs.slice(0, 200).flatMap((r) => Object.keys(r)))].slice(0, READ_LIMITS.columns);
      add(name, [keys, ...recs.slice(0, GRID_ROWS - 1).map((r) => keys.map((k) => cell(r[k])))], recs.length + 1);
      return;
    }
    const all = Object.entries(q as Record<string, unknown>).slice(0, 200),
      flat = all.filter(([, x]) => !x || typeof x !== "object");
    if (flat.length)
      add(
        name,
        flat.map(([k, x]) => [k, cell(x)]),
        flat.length,
      );
    for (const [k, x] of all) if (x && typeof x === "object") walk(x, `${name}, ${k}`, deep + 1);
  };
  walk(v, "", 0);
}

/** The tables of a page with every cell in its own column, however the heading's cells were joined. */
/** What a cell says: "cm³" and not "cm 3", and a word made bold half way through still one word. */
const wordsIn = (html: string): string =>
  squash(
    xmlText(
      html
        .replace(/<\/?(?:sub|strong|em|b|i|u|s|span|a)\b[^>]{0,2000}>/g, "")
        .replace(/<sup\b[^>]{0,2000}>([^<]{1,12})<\/sup>/g, (_, high: string, at: number, all: string) =>
          at ? (raised(all.slice(Math.max(0, at - 12), at), xmlText(high)) ?? "") : high,
        )
        .replace(/<[^>]{0,2000}>/g, " "),
    ),
  );

function htmlGrids(html: string): { cells: string[][]; merged: Merge[] }[] {
  const out: { cells: string[][]; merged: Merge[] }[] = [];
  for (const t of elements(html, "table")) {
    const cells: string[][] = [],
      merged: Merge[] = [],
      taken = new Set<string>();
    let r = -1;
    for (const row of elements(t.body, "tr")) {
      if (++r >= GRID_ROWS) break;
      const line: string[] = [];
      let c = 0;
      for (const m of row.body.matchAll(/<t[hd]\b([^>]*)>([\s\S]*?)<\/t[hd]>/g)) {
        while (taken.has(`${r}|${c}`)) c++;
        const w = Math.min(60, Math.max(1, Number(attr(m[1]!, "colspan")) || 1)),
          h = Math.min(60, Math.max(1, Number(attr(m[1]!, "rowspan")) || 1));
        line[c] = wordsIn(m[2]!);
        if (w > 1 || h > 1) {
          merged.push({ r0: r, c0: c, r1: r + h - 1, c1: c + w - 1 });
          for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) taken.add(`${r + i}|${c + j}`);
        }
        c += w;
      }
      cells.push(Array.from(line, (x) => x ?? ""));
    }
    if (cells.length > 1) out.push({ cells, merged });
  }
  return out.slice(0, 20);
}

export function htmlTables(html: string): string[][][] {
  const out: string[][][] = [];
  for (const t of elements(html, "table")) {
    const grid: string[][] = [];
    for (const r of elements(t.body, "tr")) grid.push([...r.body.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/g)].map((m) => wordsIn(m[1]!)));
    if (grid.length > 1) out.push(grid);
  }
  return out.slice(0, 20);
}

async function readDocx(f: InFile, out: ReadFile) {
  const zip = await openZip(f.bytes); // the caps on a zip, before anything opens it whole
  const mammoth = await import("mammoth");
  const buf = f.bytes.buffer.slice(f.bytes.byteOffset, f.bytes.byteOffset + f.bytes.byteLength) as ArrayBuffer;
  // The browser build takes arrayBuffer, the Node build takes buffer; each ignores the other.
  const input = { arrayBuffer: buf, ...(typeof Buffer === "undefined" ? {} : { buffer: Buffer.from(buf) }) } as { arrayBuffer: ArrayBuffer };
  out.text = (await mammoth.extractRawText(input)).value;
  const html = (await mammoth.convertToHtml(input)).value;
  const grids = htmlGrids(html),
    whole = htmlTables(html),
    // Loaded with the first Word file or PDF that is read, and not with a page that only draws.
    { outOfText, numberOf } = await import("./pdf-tables"),
    { rest, captions } = outOfText(
      out.text,
      [...elements(html, "table")]
        .map((t) => [...elements(t.body, "tr")])
        .filter((t) => t.length > 1)
        .slice(0, 20)
        .map((t) => xmlText(t.map((r) => r.body.replace(/<[^>]{0,2000}>/g, "")).join(""))),
    ),
    nos = captions.map(numberOf),
    parts = nos.map((n, i) => (n && nos.indexOf(n) === i ? n : nos.includes(`table ${i + 1}`) ? `table ${i + 1} in the file` : `table ${i + 1}`));
  out.rest = rest;
  grids.forEach((t, i) => {
    const over = (r: number, c: number) => t.merged.find((m) => m.c1 > m.c0 && r === m.r0 && c >= m.c0 && c <= m.c1),
      merged = (r: number, c: number) => (over(r, c) ? t.cells[r]![over(r, c)!.c0] : undefined);
    for (const h of headed(
      t.merged.length ? t.cells : whole[i]!,
      { kind: "doc-table", file: f.name, part: parts[i] },
      t.merged.length ? { merged } : {},
    ))
      out.tables.push({ ...h, ...(captions[i] ? { caption: captions[i] } : {}) });
  });
  grids.forEach((t, i) =>
    out.grids!.push({
      name: `${f.name}, ${parts[i]}`,
      from: { kind: "doc-table", file: f.name, part: parts[i] },
      ...(captions[i] ? { caption: captions[i] } : {}),
      cells: t.cells,
      at: t.cells.map((_, k) => k + 1),
      n: t.cells.length,
      ...(t.merged.length ? { merged: t.merged } : {}),
    }),
  );
  await readOffice(f, out, zip);
}

/* ---------------- PDF ---------------- */

/** Whether there is a picture on any of the first pages. A page without a word on it is only a scan if there is. */
async function pictured(
  pdf: { numPages: number; getPage: (n: number) => Promise<{ getOperatorList: () => Promise<{ fnArray: ArrayLike<number> }> }> },
  OPS: Record<string, number>,
): Promise<boolean> {
  const paints = new Set([OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject, OPS.paintImageXObjectRepeat]);
  for (let p = 1; p <= Math.min(3, pdf.numPages); p++)
    if (Array.from((await (await pdf.getPage(p)).getOperatorList()).fnArray).some((f) => paints.has(f))) return true;
  return false;
}
/** Text and tables with unpdf, by where the words stand (pdf-tables.ts), and the points of each vector graph with the reader in pdf-drawn.ts. */
async function readPdf(f: InFile, out: ReadFile) {
  const { getDocumentProxy, getResolvedPDFJS } = await import("unpdf");
  const pdf = await getDocumentProxy(f.bytes.slice()).catch((err: unknown) => {
      throw (err as { name?: string } | null)?.name === "PasswordException" ? new Refused(LOCKED) : err;
    }),
    { OPS } = await getResolvedPDFJS(),
    { readPages } = await import("./pdf-tables"),
    graphs = await graphsIn(pdf),
    got = await readPages(pdf, OPS, f.name, lettered(graphs));
  out.text = got.text;
  out.rest = got.rest;
  for (const t of got.tables) {
    out.tables.push(t.raw);
    out.grids!.push(t.grid);
  }
  if (out.text.replace(/\s/g, "").length < 40)
    out.problems.push(
      out.text.trim() || (await pictured(pdf, OPS as Record<string, number>))
        ? `${f.name} looks like a scan: it holds pictures of pages, so there are no numbers to read.`
        : `We found no words or numbers in ${f.name}.`,
    );
  drawnIn(graphs, f.name, out);
}
