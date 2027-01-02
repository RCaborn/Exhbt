import type { ColumnType, Source } from "./recipe";
import { PLOT_LIMITS } from "./limits";
import type { RawTable } from "./read";
import {
  cellNumber,
  headingUnit,
  inBrackets,
  isGap,
  normaliseUnit,
  oneSize,
  parseDay,
  plainName,
  plainNumber,
  squash,
  stats,
  unitFactor,
  withUnit,
  type Cell,
  type Grain,
  isUnit,
  yearOf,
} from "./num";
import { unitWords } from "./units";
import { footed } from "./footed";
import { cellSaysOut, leftOut, saysDropped, saysOut, saysWhy, tame, type Sentence } from "./text";
import { timesIn } from "./when";
import { unitInName } from "./units";
import { bound, countBelow, type As } from "./below";
import { has } from "./col";
import { namesColumn } from "./reader";
import { readKeys } from "./key";
import type { Cut } from "./splits";
import type { Worked } from "./worked";
import { holdsEnds } from "./forms/two-ends";
import { holdsMoments } from "./forms/moments";

/** A table with its columns typed, its gaps found and the odd cells put right, each with a note saying so. */
export type Col = {
  name: string;
  short: string;
  /** The column's short name in the file, "Q7_3", where its heading is the question itself. */ code?: string;
  /** How the write-up counts its readings under a limit, "<0.05", where it says so: below.ts. */ below?: As;
  /** These are a chart's error bars, and this is the column they are on. They are no readings of their own, so nothing is worked out from them. */ errorOf?: string;
  /** The name in a sentence, when it isn't the whole heading: the last part of a merged one. */ say?: string;
  type: ColumnType;
  unit?: string;
  dp: number;
  /** The cells as written, trimmed. */
  raw: string[];
  /** Numbers, or days since 1970; NaN for a gap. For a group whose values are numbers, those numbers. */
  num?: Float64Array;
  /** Group columns: each row's level, -1 for a gap, and the levels in the order they should be shown. */
  lv?: Int16Array;
  levels?: string[];
  /** The levels run in an order that means something (0 to 40%, before and after). */
  ordered?: boolean;
  grain?: Grain;
  gaps: number;
  made?: string;
  /** A column worked out the way the write-up says: worked.ts. */
  rank?: boolean;
  work?: Worked;
  /** The short name the write-up gives it: "BMI". */
  alias?: string;
  /** How a made stage column maps to its source: conditions on x for each level, in the slice grammar. */
  spans?: { on: string; where: string[] };
  /** A made column that joins another's levels: the other's name. */
  from?: string;
  /** A made column for the search alone, one of several readings of the write-up's names: how likely this one is beside the others. */
  odds?: number;
  /** A made yes/no column: the column and the value it tests. */
  tests?: { on: string; is: string; not: boolean };
  /** A made yes/no column: which side of a line the write-up names each row stands, along another column's scale. */
  cut?: Cut;
};
export type Left = {
  row: number;
  why: string;
  name: string;
  /** The column whose value the write-up knows it by, and the sign it wrote there. */ col?: string;
  sign?: string;
};
export type Table = {
  id: string;
  from: Source;
  /** The words over it in the document. */ caption?: string;
  /** The lines its file opens with, over the headings. */ over?: string[];
  /** One plain title line over the headings, kept apart from those: nothing is told of it to the AI. */ above?: string;
  n: number;
  cols: Col[];
  /** Rows not used in any sum, by the person's own word. */ /** A table recast.ts made for a picture alone, and how. Only an offer names one. */ recast?: string[];
  /** Its two columns are two ways of measuring one thing, as recast/twice.ts found. */ ways?: boolean;
  left: Left[];
  keep: Uint8Array;
  /** Rows that went by a rule of the write-up's (gone.ts): how many, out of how many, and how many by each. */ gone?: {
    n: number;
    of: number;
    says: [number, string][];
  };
  /** Groups that each number their own people from 1, so that the 3 of one is nobody in the other. */ anew?: string[];
  /** Its "Name" or "Member" is a place, a bridge or a firm. */ things?: boolean;
  notes: string[];
  rowName: string;
  /** The rows of totals that were left out of `n`, cell by cell along the first `cols`: a review's answer for all its studies together is one. */ sums?: string[][];
  /** What the reader took out of the rows, cell by cell: the names of totals, a line of one cell between the readings, the headings. A plan that leaves one of them out finds it gone already. */ apart?: string[];
  /** The write-up gives this many of them itself, so its word stands whatever anyone else calls a row. */ rowSaid?: boolean;
  /** What the rows hold, where each is a group: 51 pupils in 3 groups. */ holds?: { n: number; what: string };
  confirm?: boolean;
  /** Two or three files of one shape, one under the other, that stay tables of their own beside this one. */ joined?: boolean;
  more?: number;
  /** Its rows were lists inside the records of a file: five of them are one record's five readings. */ opened?: boolean;
  made?: boolean;
  /** A wide table turned round: the columns that hold the thing, when, and the value. */ turned?: { thing: string; when: string; value: string };
  /** The table that holds this one's columns turned round, which is the one to draw. */ turnedInto?: string;
  /** The table that holds one row for each place out of several here, for a before and an after. */ foldedInto?: string;
  /** A made table of a few rows that is drawn like any other few rows. */ few?: boolean;
  /** Which rows a made table was drawn from, in words that follow what a row is: "in the middle band". */ only?: string;
  /** One row for each answer, counted or added up from another table: how many rows stand behind it, and what they are. */ summary?: {
    of: number;
    rows: string;
    /** The column counted, and the table it is in. */ on?: string;
    from?: string;
  };
};

const TOTAL = /^(grand |sub ?)?(total|totals|sum|overall|average|mean|median)s?\b[^a-z]*(\(.*\))?$/i;
const ALL_OF = /^ALL\b(\s[A-Z]+)*$|^all (areas|sites|groups|regions|participants)$/i;
const ORDER_NAME =
  /^(#|no\.?|number|index|id|week|wk|day|run|trial|visit|session|round|step|epoch|month|hour|minute|sample|order|generation|seq|req)\b|(_id|_no|\bno\.?|\bnumber|week no\.?)$/i;
const GROUP_MAX = 12;
/** Answers that run from one end to the other. "Male, Female" and "Leeds, Hull" are only listed in some order. */
const SCALE =
  /\b(?:(?:dis)?agree|(?:un|dis)?satisfied|(?:un)?likely|never|rarely|always|often|(?:very|extremely|not at all) \w+|low|medium|high|poor|good|excellent|none|mild|moderate|severe|first|second|third|under \d|over \d|\d+ ?(?:-|\u2013|to) ?\d+)\b/i;

export const isNum = (c: Col) => !!c.num && (c.type === "number" || c.type === "order" || c.type === "group");
export { bound } from "./below";
export { has, numeric, sayCol } from "./col";

/** A long question cut to fit, at a word and with a mark to say so. Brackets go first, then the words. */
function shortHead(s: string): string {
  const max = PLOT_LIMITS.nameChars;
  if (s.length <= max) return s.trim();
  const bare = squash(s.replace(/\([^)]*\)/g, " "));
  if (bare && bare.length <= max) return bare;
  const cut = (bare || s).slice(0, max - 1);
  return `${(cut.includes(" ") ? cut.slice(0, cut.lastIndexOf(" ")) : cut).replace(/[\s,;:(/-]+$/, "").replace(/(?:\s+(?:a|an|the|of|to|in|on|at|as|and|or|for|with|is|are|you|your))+$/i, "")}\u2026`;
}
/** How a time or a date is typed, where a units row says so: "hh:mm", "mm:ss", "dd/mm/yy". */
export const TYPED =
  /^(?:\[?h{1,2}\]?:m{1,2}(?::s{1,2})?(?: ?[ap]m)?|m{1,2}:s{1,2}(?:\.0+)?|d{1,2}[/. -]m{1,3}(?:[/. -]y{2,4})?|y{4}[/. -]m{2}[/. -]d{2})$/i;
/** The row of units many people put under their headings, "", "km", "mg/l N", "mg/l N": it says what the columns are in, and is no reading. */
export function unitRow(row: string[], head: string[], rest: string[][]): (string | undefined)[] | null {
  const got = head.map((_, i) => {
    const s = (row[i] ?? "")
        .trim()
        .replace(/^[([](.*)[)\]]$/, "$1")
        .trim(),
      first = s.split(/\s+/)[0] ?? "";
    return TYPED.test(s)
      ? ""
      : !s || (/\d/.test(s) && !/\^/.test(s))
        ? undefined
        : isUnit(s)
          ? normaliseUnit(s)
          : (unitWords(s) ?? (first.includes("/") && isUnit(first) ? normaliseUnit(first) : undefined));
  });
  const filled = head.map((_, i) => i).filter((i) => (row[i] ?? "").trim() && !(i === 0 && /^\(?units?\)?$/i.test(row[0]!.trim()))),
    numbers = (i: number) => rest.filter((r) => /^[<>~]?\s*[-\u2212]?[£$€]?\d/.test((r[i] ?? "").trim())).length;
  return filled.length > 0 &&
    rest.length > 2 &&
    filled.every((i) => got[i] !== undefined) &&
    filled.filter((i) => numbers(i) >= Math.min(3, rest.length * 0.5)).length >= filled.length * 0.7
    ? got
    : null;
}

/** "How far do you agree? [The app was easy to learn]": a form puts the question before each of its lines, and the line is the column's name. */
function asked(head: string[]): { head: string[]; q: string[] } {
  const m = head
      .map((h) => /^(\S.{5,}?)\s*\[([^\]]{2,})\]$/.exec(squash(h ?? "")))
      .map((x) => (x && x[1]!.split(" ").length > 3 && !isUnit(x[2]!) ? x : null)),
    tally = new Map<string, number>();
  for (const x of m) if (x) tally.set(x[1]!, (tally.get(x[1]!) ?? 0) + 1);
  return {
    head: head.map((h, i) => (m[i] && tally.get(m[i]![1]!)! > 1 ? m[i]![2]!.trim() : h)),
    q: [...tally].filter((x) => x[1] > 1).map((x) => x[0]),
  };
}
/** A mark that stands for "it was there". */
const TICK = /^(?:x|\u2713|\u2714|\u2611|\u2705|\u2022|\u25cf|tick)\ufe0f?$/i;
const RETURNED =
  /\b(?:c[ao]me back|returned|(?:sent|handed|given) (?:it|them )?back|replied|responded|replies|responses|filled (?:it |them |one )?in|completed)\b/i;
/**
 * The people who ticked nothing. Down a survey of ticks each has a number in its place and blanks after it, and that is an answer: with them left out, "14 of 40 took the bus"
 * becomes 14 of 25. The first column has to count on through them, and every other column has to hold one kind of mark and blanks, or 1 and 0.
 */
function tickedNone(rows: readonly string[][], alone: readonly string[][], said: Sentence[]): ReadonlySet<string[]> {
  const no = new Set<string[]>();
  // "46 of the 70 forms came back": the other 24 numbers are forms nobody filled in.
  const back = rows.length - alone.length;
  if (said.some((s) => RETURNED.test(s.text) && new RegExp(`(?<![\\d.,])${back}(?![\\d%]|[.,]\\d)`).test(s.text))) return no;
  // A sheet numbered down past its last form ends in a long run of blanks, far longer than any among the people who answered.
  const blank = rows.map((r) => alone.includes(r));
  let end = 0,
    run = 0,
    most = 0;
  while (blank[blank.length - 1 - end]) end++;
  for (const b of blank.slice(0, blank.length - end)) most = Math.max(most, (run = b ? run + 1 : 0));
  if (end >= 5 && end > most * 2) return tickedNone(rows.slice(0, -end), alone.slice(0, -end), said);
  if (!alone.length || rows.length < 8 || alone.length > rows.length * 0.7 || alone.some((r) => !r[0]?.trim())) return no;
  const num = rows.map((r) => /^([a-z]{0,4}[-_ ]?)0*(\d+)$/i.exec(r[0]?.trim() ?? "")),
    first = num[0];
  if (!first || num.some((m, i) => !m || m[1] !== first[1] || (i > 0 && Number(m[2]) !== Number(num[i - 1]![2]) + 1))) return no;
  const wide = Math.max(...rows.map((r) => r.length));
  for (let c = 1; c < wide; c++) {
    const seen = new Set(rows.map((r) => (r[c] ?? "").trim().toLowerCase()).filter((v) => v && !/^(?:0|no|n|false)$/.test(v)));
    if (seen.size > 1 || [...seen].some((v) => v.length > 40 || (/\d/.test(v) && v !== "1"))) return no;
  }
  return new Set(alone);
}
/** A row's first words. */
const words = (r: string[]) =>
  r
    .slice(0, 3)
    .map((c) => c.trim())
    .find(Boolean) ?? "";
/** The rows of a table that hold readings, apart from the units under its headings, the notes under it and its totals. */
export function ownRows(
  raw: RawTable,
  said: Sentence[],
): { rows: string[][]; given: (string | undefined)[] | null; alone: string[][]; sums: string[][]; worked: string[][]; left: string[] } {
  let rows = raw.rows;
  const width = raw.head.length,
    given = unitRow(rows[0] ?? [], raw.head, rows.slice(1));
  if (given) rows = rows.slice(1);
  // A note under the table: one filled cell where the rest have several.
  const alone = width > 2 ? rows.filter((r) => r.filter((c) => c.trim()).length === 1) : [];
  const none = tickedNone(rows, alone, said);
  if (width > 2) rows = rows.filter((r) => none.has(r) || r.filter((c) => c.trim()).length > 1);
  // A name with nothing beside it is a row with no readings. A sentence is a note.
  // A total isn't a measurement. Its row is dropped wherever it sits.
  const isTotal = (r: string[]) => TOTAL.test(words(r)) || ALL_OF.test(words(r));
  const totals = rows.filter(isTotal),
    sums = totals.length && totals.length < rows.length / 3 ? totals : [];
  const under = sums.length ? rows.length - 1 - rows.lastIndexOf(sums.at(-1)!) : 0;
  if (sums.length) rows = rows.filter((r) => !isTotal(r));
  // "SD", "Min", "Max" and "n" under the same rows are worked out from them too.
  const foot = ["csv", "sheet"].includes(raw.from.kind)
    ? footed(rows, !!raw.comma, under, raw.loss ?? losses(raw, rows, said))
    : { rows, out: [], notes: [] };
  return { rows: foot.rows, given, alone, sums, worked: foot.out, left: [...totalsLeft(sums), ...foot.notes] };
}
/** What "How the data was read" says of the rows of totals. */
export const totalsLeft = (sums: readonly string[][]): string[] =>
  !sums.length
    ? []
    : sums.length === 1
      ? [`The "${tame(words(sums[0]!)).slice(0, 24)}" row is left out.`]
      : [`${sums.length} "${tame(words(sums[0]!)).slice(0, 24)}" rows are left out.`];
export function toTable(raw: RawTable, id: string, said: Sentence[]): Table | null {
  const notes: string[] = [],
    width = raw.head.length;
  for (const q of raw.notes ?? []) notes.push(tame(q));
  if (!raw.rows.length || !width) return null;
  const { rows, given, alone, sums, worked, left } = ownRows(raw, said),
    at: number[] = [];
  notes.push(...left);
  const n = rows.length;
  if (n < 2) return null;

  // "x" where a thing was there and nothing where it wasn't, in three columns or more: each is a column of yes and no.
  const marks = raw.head.map((h, c) => {
      const full = rows.map((r) => (r[c] ?? "").trim()).filter(Boolean);
      return (
        !!h?.trim() &&
        full.length > 0 &&
        full.every((x) => (TICK.test(x) || /^(?:1|yes|y|true)$/i.test(x)) && x.toLowerCase() === full[0]!.toLowerCase())
      );
    }),
    crossed = marks.filter(Boolean).length > 2 && rows.some((r) => marks.some((k, c) => k && !(r[c] ?? "").trim())) ? marks : [];
  if (crossed.length) notes.push("A mark in the file is read as yes and an empty cell as no.");
  const form = asked(raw.head),
    head = form.head;
  const taken = new Set<string>(),
    cols: Col[] = [],
    loss = raw.loss ?? losses(raw, rows, said);
  for (let c = 0; c < width; c++) {
    const cells = rows.map((r) => (r[c] ?? "").trim()).map((x) => (crossed[c] ? (x ? "Yes" : "No") : x));
    if (cells.every((x) => isGap(x))) {
      continue;
    }
    let name = shortHead(tame(head[c] || (c === 0 ? namesColumn(cells, raw.caption, said) : "") || `Column ${c + 1}`)) || `Column ${c + 1}`;
    if (name === "__proto__") name = "proto"; // the one name no object can hold
    const first = name.slice(0, 36);
    for (let k = 2; taken.has(name.toLowerCase()); k++) name = `${first} ${k}`;
    taken.add(name.toLowerCase());
    const half = halves(cells, said),
      near = half ?? hedged(cells, said);
    let col = typed(name, head[c] ?? name, near ?? cells, !!raw.comma, notes, c === 0, loss, raw.order?.[c]);
    if (near && col.type === "number") {
      col.raw = cells;
      const was = cells.filter((x, i) => x !== near[i]);
      notes.push(
        `${was.length === 1 ? "One value is" : `${was.length} values are`} written like "${tame(was[0]!).slice(0, 24)}" in "${name}" and read as ${half ? "half way between the two" : "the number"}.`,
      );
    } else if (near) col = typed(name, head[c] ?? name, cells, !!raw.comma, notes, c === 0, loss, raw.order?.[c]);
    // "3H" and "3W" are two classes, whatever else could be read into them.
    if (!c && raw.part && col.type !== "date" && !(col.type === "group" && !col.num) && !col.ordered) {
      const of = raw.part.length <= GROUP_MAX ? raw.part : null;
      col = {
        name,
        short: name,
        raw: cells,
        dp: 0,
        gaps: 0,
        type: of ? "group" : "label",
        ...(of ? { levels: [...of], lv: Int16Array.from(cells, (x) => of.indexOf(x)) } : {}),
      };
    }
    if (raw.codes?.[c] && raw.codes[c] !== head[c]) col.code = tame(raw.codes[c]!).slice(0, 64);
    if (raw.errors?.[c]) {
      col.errorOf = raw.errors[c];
      col.type = "other";
    }
    if (given?.[c] && col.type === "number") col.unit ??= given[c];
    cols.push(col);
    at.push(c);
  }
  const t: Table = {
    id,
    ...(raw.caption ? { caption: tame(raw.caption).slice(0, 120) } : {}),
    ...(raw.above ? { above: tame(raw.above).slice(0, 240) } : {}),
    ...(raw.over?.length || form.q.length ? { over: [...(raw.over ?? []), ...form.q].map((q) => tame(q).slice(0, 240)) } : {}),
    from: { ...raw.from, file: tame(raw.from.file).slice(0, 80) },
    n,
    cols,
    left: [],
    keep: new Uint8Array(n).fill(1),
    notes,
    rowName: "row",
    confirm: raw.confirm,
    more: raw.more,
    ...(raw.opened ? { opened: true } : {}),
    ...(sums.length ? { sums: sums.slice(0, 4).map((r) => at.map((c) => squash(r[c] ?? ""))) } : {}),
    apart: [
      ...new Set([...(raw.apart ?? []), ...raw.head, ...(raw.over ?? []), ...[...sums, ...worked, ...alone].map(words)].map(squash).filter(Boolean)),
    ].slice(0, 200),
  };
  // "Within 24 hours" over a column of answers is no unit: the whole heading is its name.
  for (const c of cols)
    if (c.type === "group" && !c.num) {
      const full = squash(c.name.replace(/_/g, " ").replace(/\([^)]*\)/g, " "));
      if (full && full !== plainName(c.name) && !full.includes("/") && /^(?:yes|no)$/i.test(c.levels?.[0] ?? "")) c.say = full;
    }
  // "All 8 visits / species" is "species" in a sentence, when no other column ends the same way.
  const last = (c: Col) => c.name.split(" / ").pop()!;
  for (const c of cols)
    if (c.name.includes(" / ") && last(c).length >= 4 && cols.filter((q) => last(q).toLowerCase() === last(c).toLowerCase()).length === 1)
      c.say = plainName(last(c));
  // Two columns of the same names say who is linked to whom, with nothing measured: every row is a link.
  const named = cols.filter((c) => c.type === "label").map((c) => new Set(c.raw.map((v) => squash(v).toLowerCase()).filter(Boolean))),
    tied =
      n >= 8 &&
      named.some((a, i) =>
        named.some((b, k) => {
          const both = k > i ? [...b].filter((w) => a.has(w)).length : 0;
          return both >= 3 && both >= Math.min(a.size, b.size) * 0.25;
        }),
      );
  if (!tied && !cols.some((c) => c.num || c.type === "date" || c.type === "group") && !holdsEnds(cols) && !holdsMoments(cols)) return null;
  readKeys(t, [raw.caption ?? "", ...(raw.over ?? []), ...alone.map((r) => r.find((c) => c.trim()) ?? "")], said);
  countBelow(t, said);
  fillFromPartner(t);
  orphanUnits(t);
  leaveOut(t, said, [raw.caption ?? "", ...(raw.over ?? []), ...(raw.notes ?? []), ...alone.map((r) => r.find((c) => c.trim()) ?? "")]);
  const label = cols.find((c) => c.type === "label");
  t.rowName = label ? plainName(label.name).toLowerCase() : "row";
  return t;
}

/** "3-4" among marks of 1 to 5, where the write-up says that one which fell between two was given both: three and a half. */
function halves(cells: string[], said: Sentence[]): string[] | null {
  const full = cells.filter((c) => !isGap(c)),
    two = (c: string): string | null => {
      const m = /^(\d{1,2})\s?[-\u2013/]\s?(\d{1,2})$/.exec(c);
      return m && Number(m[2]) === Number(m[1]) + 1 ? `${m[1]}.5` : null;
    };
  if (full.length < 3 || !full.some(two) || !full.every((c) => two(c) || /^\d{1,2}(?:\.5)?$/.test(c))) return null;
  return said.some((s) =>
    /\bbetween (?:(?:the )?two\b|(?:\p{L}+ )?(?:grades?|steps?|scores?|marks?|points?)\b)|\bhalf[- ](?:grades?|steps?|marks?|points?|scores?)\b/iu.test(
      s.text,
    ),
  )
    ? cells.map((c) => two(c) ?? c)
    : null;
}
const HEDGE =
  /^(?:about|around|approx(?:\.|imately)?|roughly|circa|ca?\.|nearly|almost|just (?:over|under)|maybe|probably|perhaps|i(?:'d)? (?:think|say|guess))\s*([£$€]?\s?\d[\d,]*(?:\.\d+)?\s?[a-z%°]{0,5})$|^([£$€]?\s?\d[\d,]*(?:\.\d+)?\s?[a-z%°]{0,5}?)\s?(?:-?ish|or so|approx\.?|ish\.?|roughly|\?)$/i;
/** "about 40" and "25ish" among plain numbers, as the numbers they are. Null where there are none, where they are the most of the column, or where the write-up says such a cell was left out. */
function hedged(cells: string[], said: Sentence[]): string[] | null {
  let n = 0,
    plain = 0;
  const out = cells.map((c) => {
    const m = HEDGE.exec(c);
    if (!m) {
      if (/^[£$€]?\d[\d,.]*\s?\S{0,5}$/.test(c)) plain++;
      return c;
    }
    n++;
    return (m[1] ?? m[2])!.trim();
  });
  if (!n || plain < n * 3 || plain < 3) return null;
  return cells.some((c, i) => c !== out[i] && said.some((s) => s.low.includes(c.toLowerCase()) && saysDropped(s.text))) ? null : out;
}

/** Whether a number standing in brackets is a loss here: the table is of money, or the write-up speaks of losing. A column of nothing but brackets is of spreads. */
export function losses(raw: RawTable, rows: string[][], said: Sentence[]): boolean {
  if (!rows.some((r) => r.some((c) => inBrackets(c ?? "")))) return false;
  const words = `${raw.caption ?? ""} ${raw.head.join(" ")}`;
  return (
    /[£$€]|\b(?:profits?|loss(?:es)?|surplus|deficits?|net|cash|income|takings|revenue|balance|budget|earnings|margin|GBP|pounds?)\b/i.test(words) ||
    rows.some((r) => r.some((c) => /[£$€]/.test(c ?? ""))) ||
    said.some((s) => /\b(?:loss(?:es)?|lost|losing|deficits?|overdrawn|in the red|below zero|negative|shortfall|overspen[dt])\b/i.test(s.text))
  );
}
/** How many cells may be odd before a column is words and not numbers: one in five, or one bad cell among a few. The first column is held to the first of these, since "1, 2, Control" are names. */
const mostly = (ok: number, full: number, c0: boolean) =>
  ok >= full * 0.8 || (!c0 && ((full - ok === 1 && ok >= 2) || (ok >= 6 && ok >= full * 0.7)));

/**
 * "3 May" among full dates that are all in 2026, and that it falls among: whoever typed it left the year out once. Dates in two years, or a day outside the time that the
 * others cover, say nothing for certain, and stay without one.
 */
function yearless(cells: string[], mdy: boolean): { cells: string[]; of: number; year: number } | null {
  const full = cells.flatMap((c) => {
      const d = isGap(c) ? null : parseDay(c, mdy);
      return d && (d.grain === "day" || d.grain === "time") ? [d.d] : [];
    }),
    years = new Set(full.map(yearOf));
  if (full.length < 5 || years.size !== 1 || full.length * 2 < cells.filter((c) => !isGap(c)).length) return null;
  const year = [...years][0]!,
    lo = Math.min(...full),
    hi = Math.max(...full);
  // A month either side, as long as that leaves only one year for it.
  const room = hi - lo < 300 ? 31 : 1;
  let of = 0,
    lost = 0;
  const out = cells.map((c) => {
    const s = c.trim();
    if (!/^(?:\d{1,2}(?:st|nd|rd|th)?[ -]?[a-z]{3,9}|[a-z]{3,9} \d{1,2}|\d{1,2}[/.-]\d{1,2})$/i.test(s) || parseDay(s, mdy)) return c;
    const t = /^([a-z]{3,9}) (\d{1,2})$/i.exec(s),
      day = t
        ? `${t[2]} ${t[1]} ${year}`
        : /^\d+\D\d+$/.test(s)
          ? `${s}/${year}`.replace(/[.-]/g, "/")
          : `${s.replace(/^(\d{1,2})([a-z])/i, "$1 $2").replace(/^(\d{1,2}) (st|nd|rd|th)\b/i, "$1$2")} ${year}`,
      d = parseDay(day, mdy);
    if (d?.grain !== "day" || d.d < lo - room || d.d > hi + room) {
      if (d) lost++;
      return c;
    }
    of++;
    return day;
  });
  // "10 Feb" under "14 Dec 2025" is the next year's, where the days run on down the column: nothing may go back for it.
  const runs = (l: number[]) => l.every((v, i) => !i || v >= l[i - 1]!) || l.every((v, i) => !i || v <= l[i - 1]!),
    all = out.flatMap((c) => {
      const d = isGap(c) ? null : parseDay(c, mdy);
      return d && (d.grain === "day" || d.grain === "time") ? [d.d] : [];
    });
  if (runs(full) && !runs(all)) return null;
  // One that can't be placed leaves them all as they were typed: a count of them would be one short.
  return of && !lost ? { cells: out, of, year } : null;
}
/**
 * "23,5" in a file whose commas part no thousands. "1,3" and "2,4" down a column of ticked answers are two answers each, the smaller one first. "21,15" and "21,18" are the
 * scores of two games, and "10,12" two rooms: what stands after a decimal comma goes all the way up to 9 or 99, and in pairs it seldom does.
 */
function commas(cells: string[]): boolean {
  const l = cells.filter((c) => !isGap(c)).map((c) => c.trim()),
    m = l.map((c) => /^[-\u2212]?(\d+),(\d{1,2})$/.exec(c));
  return (
    m.filter(Boolean).length >= Math.max(3, l.length * 0.6) &&
    (new Set(m.flatMap((q) => (q ? [q[2]!.length] : []))).size > 1 || m.some((q) => q && Number(q[2]!.padEnd(2, "0")) >= 60)) &&
    // A cell or two in words are gaps here as they are in any column. One with a point, or with three digits after its comma, means that a comma is something else.
    l.every((c, i) => m[i] || /^[-\u2212]?\d+$/.test(c) || /^[<>]\s?\d+,\d{1,2}$/.test(c) || !/\d[.,]\d/.test(c)) &&
    (m.every((q) => !q || q[2]!.length === 2) || m.filter((q) => q && (Number(q[1]) > 9 || Number(q[2]) <= Number(q[1]))).length >= 3)
  );
}
function typed(name: string, heading: string, cells: string[], comma: boolean, notes: string[], c0 = false, loss = false, order?: string[]): Col {
  const n = cells.length,
    h = headingUnit(squash(heading)),
    base = { name, short: h.short, unit: h.unit, raw: cells, dp: 0, gaps: 0 };
  const full = cells.filter((c) => !isGap(c)).length;
  const lostCell = (c: string, col: string) => {
    const q = `"${col}" has no date where the file says "${tame(c).slice(0, 24)}".`;
    if (!notes.includes(q)) notes.push(q);
  };
  // "None, 5 min, 15 min" down the side of a chart: the group that got none is in the file's own list of names, so these are names.
  const said0 = !!order?.some((q) => /^(none|nil)$/i.test(q)) && cells.some((c) => /^(none|nil)$/i.test(c));
  // Dates
  if (full && !said0) {
    const shown = cells.filter((c) => !isGap(c)).slice(0, 400),
      dashed = shown.filter((c) => /[/.-]/.test(c));
    const mdy =
      dashed.some((c) => /^\d{1,2}[/.-](1[3-9]|2\d|3[01])[/.-]\d/.test(c)) && !dashed.some((c) => /^(1[3-9]|2\d|3[01])[/.-]\d{1,2}[/.-]\d/.test(c));
    // Four bare digits are a year only under a heading that says so. Pay from 1,400 to 2,100 has nearly all of its cells in the range of years.
    const said = yearless(cells, mdy);
    if (said) {
      cells = said.cells;
      shown.splice(0, shown.length, ...cells.filter((c) => !isGap(c)).slice(0, 400));
    }
    const years = shown.every((c) => /^(c\.?\s?)?(1[4-9]|20)\d\d$|^\d{1,5}(?:\.\d+)?$/.test(c)),
      days = shown.map((c) => parseDay(c, mdy));
    const dated = days.filter(Boolean).length,
      one = shown.length - dated === 1 && dated >= 3 && shown.every((c, i) => days[i] || !/^\d+(?:\.\d+)?$/.test(c));
    if ((dated >= shown.length * 0.8 || one) && (!years || /year|date|when|yr/i.test(name))) {
      const num = new Float64Array(n),
        order: Grain[] = ["time", "day", "month", "quarter", "year"];
      let grain: Grain = "year",
        gaps = 0;
      cells.forEach((c, i) => {
        const d = isGap(c) ? null : parseDay(c, mdy);
        num[i] = d ? d.d : NaN;
        if (!d) {
          gaps++;
          if (!isGap(c)) lostCell(c, name);
        } else if (order.indexOf(d.grain) < order.indexOf(grain)) grain = d.grain;
      });
      if (said)
        notes.push(
          `${said.of === 1 ? "One date" : `${said.of} dates`} in "${name}" ${said.of === 1 ? "has" : "have"} no year, and ${said.of === 1 ? "is" : "are"} read as ${said.year}, the year of all the others.`,
        );
      return { ...base, type: "date", unit: undefined, num, grain, gaps };
    }
  }
  // Numbers
  const all = cells.every((c) => isGap(c) || inBrackets(c));
  if (!comma && commas(cells)) comma = true;
  const parsed: (Cell | null)[] = oneSize(
      cells.map((c) => (isGap(c) ? null : cellNumber(c, comma, loss && !all))),
      h.unit,
    ),
    ok = parsed.filter(Boolean).length;
  const tails = new Map<string, number>();
  for (const p of parsed) if (p?.tail && /^[a-z]/i.test(p.tail)) tails.set(p.tail.toLowerCase(), (tails.get(p.tail.toLowerCase()) ?? 0) + 1);
  // "7 d" and "28 days" are names of sets. Dozens of different numbers that all end in one word are readings in a unit nobody listed: "34 psi".
  const tail = [...tails].sort((a, b) => b[1] - a[1])[0],
    own =
      !c0 &&
      !!tail &&
      tail[1] >= full * 0.9 &&
      !/^(?:d|days?|wks?|weeks?|months?|yrs?|years?|am|pm|approx|est|ish|ca|or so|st|nd|rd|th)\b/i.test(tail[0]) &&
      new Set(parsed.flatMap((p) => (p ? [p.v] : []))).size > 12
        ? parsed.find((p) => p?.tail?.toLowerCase() === tail[0])!.tail
        : undefined;
  // "4 - Agree" and "5 - Strongly agree" are the answers to a question, each written with its code. A number here always has the same words after it.
  const worded = new Map<string, string>(),
    answers =
      full > 2 &&
      cells.every((c) => {
        if (isGap(c)) return true;
        const q = /^\s*(\d{1,2})\s*[-\u2013\u2014:=.)]\s*([A-Za-z][A-Za-z' ]{3,40})$/.exec(c);
        if (!q) return false;
        const w = q[2]!.trim().toLowerCase(),
          had = worded.get(q[1]!);
        worded.set(q[1]!, had ?? w);
        return had === undefined || had === w;
      }) &&
      worded.size > 1 &&
      worded.size < 12 &&
      new Set(worded.values()).size === worded.size;
  const wordy = answers || (!own && [...tails.values()].reduce((a, b) => a + b, 0) > ok * 0.5);
  const only = parsed.filter((p, i) => !p && bound(cells[i]!)).length;
  if (full && !said0 && (mostly(ok, full, c0) || (ok >= 3 && ok >= full * 0.5 && mostly(ok + only, full, c0))) && !wordy) {
    let unit = h.unit;
    if (!unit) {
      const u = new Map<string, number>();
      for (const p of parsed) if (p?.unit) u.set(p.unit, (u.get(p.unit) ?? 0) + 1);
      const top = [...u].sort((a, b) => b[1] - a[1])[0];
      if (top && top[1] > ok * 0.6) unit = normaliseUnit(top[0]);
      else if (own) unit = own;
    }
    const num = new Float64Array(n),
      dps: number[] = [];
    let gaps = 0,
      turned = 0;
    const odd = new Set<string>(),
      turnedFrom = new Set<string>();
    parsed.forEach((p, i) => {
      if (!p) {
        num[i] = NaN;
        gaps++;
        if (!isGap(cells[i]!) && !bound(cells[i]!)) odd.add(cells[i]!);
        return;
      }
      const k = p.unit && unit && normaliseUnit(p.unit) !== unit ? unitFactor(p.unit, unit) : 1;
      if (k !== null && k !== 1) {
        turned++;
        turnedFrom.add(p.unit!);
        num[i] = Number((p.v * k).toPrecision(12));
      } else {
        num[i] = p.v;
        dps.push(p.dp);
      }
    });
    dps.sort((a, b) => a - b);
    const dp = Math.min(6, dps[Math.floor(dps.length * 0.98)] ?? 0);
    if (turned)
      notes.push(
        `${turned} ${turned === 1 ? "value" : "values"} in "${name}" written in ${[...turnedFrom].join(" and ")} ${turned === 1 ? "is" : "are"} shown in ${unit}.`,
      );
    if (odd.size)
      notes.push(
        `"${name}" has no number where the file says ${[...odd]
          .slice(0, 2)
          .map((o) => `"${tame(o).slice(0, 24)}"`)
          .join(" or ")}.`,
      );
    const col: Col = { ...base, unit, type: "number", num, dp, gaps };
    const kinds = new Set<number>();
    let whole = true,
      up = true,
      last = -Infinity;
    for (const v of num) {
      if (Number.isNaN(v)) continue;
      if (kinds.size < 5000) kinds.add(v);
      if (v !== Math.round(v)) whole = false;
      if (v < last) up = false;
      last = v;
    }
    const vals = [...kinds].sort((a, b) => a - b),
      steps = vals.length > 1 && vals[vals.length - 1]! - vals[0]! <= vals.length * 1.3;
    // A run of whole numbers named like one: week 1 to 26, run 1 to 42.
    if (whole && vals.length > GROUP_MAX && steps && (ORDER_NAME.test(name) || ORDER_NAME.test(h.short)))
      return { ...col, type: "order", unit: undefined };
    if (whole && up && ORDER_NAME.test(name) && vals.length >= 5 && steps && vals.length > n * 0.4) return { ...col, type: "order", unit: undefined };
    // The first column counting 1, 2, 3 down the page is the file's own numbering, whatever it is called.
    if (whole && up && !unit && c0 && vals.length >= 9 && ok === vals.length && vals[vals.length - 1]! - vals[0]! === vals.length - 1)
      return { ...col, type: "order", unit: undefined };
    // A few values said over and over are sets: day 1 and 2, 0 to 40% clay.
    // Marks out of five are measured, however few they are.
    const rating = /\brat(?:e|ed|ing)s?\b|\bscore\b|likert|out of \d|\(\s*[01]\s*(?:-|–|to)\s*\d{1,2}\b/i.test(heading) && vals.length >= 3;
    if (!rating && vals.length >= 2 && vals.length <= 8 && ok >= vals.length * 3 && (whole || vals.length <= 5))
      return grouped({ ...col, type: "group" }, vals);
    return col;
  }
  // Times written as words: Q1 to Q4, Term 1, Baseline, 6 weeks, Jan. They run in their own order and are printed as they were typed.
  const when = timesIn(cells, isGap);
  if (when) {
    const each = full === when.levels.length,
      num = Float64Array.from(when.lv, (k) => (k < 0 ? NaN : when.at[k]!));
    return each
      ? { ...base, unit: undefined, type: "order", num, lv: when.lv, levels: when.levels, ordered: true, gaps: n - full }
      : full >= when.levels.length * 2 && when.levels.length <= GROUP_MAX
        ? { ...base, unit: undefined, type: "group", lv: when.lv, levels: when.levels, ordered: true, gaps: n - full }
        : { ...base, unit: undefined, type: "order", num, lv: when.lv, levels: when.levels, ordered: true, gaps: n - full };
  }
  // Words
  // "None" beside "Compost" and "Liquid feed" is the group that got none. It isn't a gap.
  const none = cells.filter((c) => /^(none|nil)$/i.test(c.trim())).length,
    named = (none >= 3 || !!order?.some((q) => /^(none|nil)$/i.test(q))) && cells.some((c) => !isGap(c));
  const clean = cells.map((c) => (named && /^(none|nil)$/i.test(c.trim()) ? c.trim() : isGap(c) ? "" : tame(c)));
  let keys = clean;
  const distinct = () => new Set(keys.filter(Boolean).map((k) => k.toLowerCase()));
  // "/report?dept=5" is the report page whatever follows the question mark.
  if (distinct().size > GROUP_MAX && keys.filter((k) => /^\/[^\s]*\?/.test(k)).length > 0) {
    keys = keys.map((k) => k.replace(/^(\/[^\s?]*)\?.*$/, "$1"));
  }
  if (distinct().size > 1 && distinct().size <= GROUP_MAX * 2) keys = merged(keys);
  const kinds = distinct().size,
    gaps = keys.filter((k) => !k).length,
    // The group that got none is as much of an answer as the others.
    filled = named ? n - gaps : full;
  if (kinds >= 1 && kinds <= GROUP_MAX && filled >= kinds * 2 && filled > n * 0.3) {
    const count = new Map<string, number>();
    for (const k of keys) if (k) count.set(k, (count.get(k) ?? 0) + 1);
    let levels = [...count.keys()],
      ordered = false;
    const asNum = levels.map((l) => cellNumber(l));
    if (asNum.every(Boolean)) {
      levels = levels
        .map((l, i) => [l, asNum[i]!.v] as const)
        .sort((a, b) => a[1] - b[1])
        .map((x) => x[0]);
      ordered = true;
    } else if (levels.every((l) => /^(yes|no|true|false|y|n)$/i.test(l))) levels.sort();
    // The file knows the order of its own answers: "Strongly disagree" comes before "Agree" however many gave each.
    else if (order) {
      const at = new Map(order.map((q, i) => [tame(q.trim()).toLowerCase(), i]));
      if (levels.every((l) => at.has(l.toLowerCase()))) {
        levels.sort((a, b) => at.get(a.toLowerCase())! - at.get(b.toLowerCase())!);
        ordered = SCALE.test(order.join(" "));
      }
    }
    const idx = new Map(levels.map((l, i) => [l, i]));
    return {
      ...base,
      unit: undefined,
      type: kinds > 1 ? "group" : "other",
      lv: Int16Array.from(keys, (k) => (k ? idx.get(k)! : -1)),
      levels,
      ordered,
      gaps,
      raw: cells,
    };
  }
  const long = clean.reduce((a, c) => a + c.length, 0) / Math.max(1, full);
  return {
    ...base,
    unit: undefined,
    type: kinds > n * 0.5 && long < 48 && full > n * 0.6 ? "label" : kinds > 2 && kinds < n && full > n * 0.6 && long < 48 ? "label" : "other",
    gaps,
  };
}

function grouped(col: Col, vals: number[]): Col {
  const unit = col.unit,
    idx = new Map(vals.map((v, i) => [v, i]));
  return {
    ...col,
    lv: Int16Array.from(col.num!, (v) => (Number.isNaN(v) ? -1 : idx.get(v)!)),
    levels: vals.map((v) => String(Number(v.toPrecision(10))) + (unit === "%" ? "%" : "")),
    ordered: true,
  };
}

/** One spelling for each value: "Desk First" and "desk first", "28 days" and "28 d", "HC" and "High Court", "Refused (no good reason)" and "Refused", a trailing asterisk. */
function merged(keys: string[]): string[] {
  const count = new Map<string, number>();
  for (const k of keys) if (k) count.set(k, (count.get(k) ?? 0) + 1);
  const all = [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)!),
    to = new Map<string, string>();
  const strip = (s: string) =>
    s
      .toLowerCase()
      .replace(/[*†‡]+$/, "")
      .replace(/\s*\([^)]*\)$/, "")
      .replace(/\s+/g, " ")
      // "18 - 24", "18–24" and "18 to 24" are one age.
      .replace(/(\d) ?(?:[-–—]|to\b) ?(?=\d)/g, "$1-")
      .trim();
  const days = (s: string) => /^(\d+)\s*(d|day|days|wk|week|weeks|h|hr|hrs|hours?|min|mins|minutes?)$/i.exec(s);
  const initials = (s: string) =>
    s.includes(" ")
      ? s
          .split(/\s+/)
          .filter((w) => !/^(of|the|and|for)$/i.test(w))
          .map((w) => w[0]!.toUpperCase())
          .join("")
      : "";
  for (const k of all) {
    const home = all.find((o) => {
      if (o === k || to.has(o)) return false;
      if (count.get(o)! < count.get(k)! || (count.get(o)! === count.get(k)! && all.indexOf(o) > all.indexOf(k) && !initials(o)))
        return initials(o) === k && k.length > 1;
      if (strip(o) === strip(k)) return true;
      const a = days(o),
        b = days(k);
      if (a && b && a[1] === b[1] && a[2]![0]!.toLowerCase() === b[2]![0]!.toLowerCase()) return true;
      return k.length > 1 && initials(o) === k;
    });
    if (home) to.set(k, home);
  }
  return keys.map((k) => {
    let r = k;
    for (let i = 0; i < 3 && to.has(r); i++) r = to.get(r)!;
    return r;
  });
}

/** A gap in one column that another column fixes: strength is load over ten in every other row, so the blank one is too. */
function fillFromPartner(t: Table) {
  const nums = t.cols.filter((c) => c.type === "number" && c.num);
  if (t.n > 20_000) return;
  for (const b of nums)
    if (b.gaps > 0 && b.gaps <= Math.max(2, t.n * 0.1))
      for (const a of nums) {
        if (a === b || t.n - b.gaps < 8) continue;
        const ks: number[] = [];
        for (let i = 0; i < t.n; i++) if (has(a, i) && has(b, i) && a.num![i] !== 0) ks.push(b.num![i]! / a.num![i]!);
        if (ks.length < 8 || new Set(Array.from(a.num!)).size < 5) continue;
        const k = Number(stats(ks)!.median.toPrecision(4)),
          tol = 0.5001 * 10 ** -b.dp;
        if (!k || !ks.length) continue;
        let same = true,
          filled = 0;
        for (let i = 0; i < t.n && same; i++) if (has(a, i) && has(b, i) && Math.abs(b.num![i]! - k * a.num![i]!) > tol) same = false;
        if (!same) continue;
        for (let i = 0; i < t.n; i++)
          if (!has(b, i) && has(a, i)) {
            b.num![i] = Number((k * a.num![i]!).toFixed(b.dp));
            b.gaps--;
            filled++;
          }
        if (filled) {
          t.notes.push(
            `${filled} blank ${filled === 1 ? "value" : "values"} in "${b.name}" ${filled === 1 ? "is" : "are"} worked out from "${a.name}", as every other row is.`,
          );
          break;
        }
      }
}

/** A few cells a thousand times smaller than the rest, in a column of ms: they were typed in seconds. Nothing stands between those and the others, and they aren't where a scale begins: a seedling of 0.3 mm on day 0 is that small. */
function orphanUnits(t: Table) {
  for (const c of t.cols) {
    if (c.type !== "number" || !c.unit || !["ms", "mm", "g", "mg", "ml", "N", "mV", "mA"].includes(c.unit)) continue;
    const s = stats(Array.from(c.num!).filter((v) => v > 0));
    if (!s || s.n < 12) continue;
    let done = 0,
      most = 0,
      next = Infinity;
    for (const v of c.num!) {
      if (v > 0 && v < s.q1 / 100) most = Math.max(most, v);
      else if (v > 0) next = Math.min(next, v);
    }
    if (
      !most ||
      next < most * 20 ||
      t.cols.some((x) => {
        if (x === c || !x.num || x.made) return false;
        const lo = x.num.reduce((a, v) => (v < a ? v : a), Infinity);
        return x.num.every((v, i) => !(c.num![i]! > 0 && c.num![i]! < s.q1 / 100) || v === lo);
      })
    )
      continue;
    for (let i = 0; i < t.n; i++) {
      const v = c.num![i]!;
      if (v > 0 && v * 1000 >= s.min / 1000 && v < s.q1 / 100 && v * 1000 >= s.q1 * 0.4 && v * 1000 <= s.max * 1.5) {
        c.num![i] = Number((v * 1000).toPrecision(12));
        done++;
      }
    }
    if (done && done <= t.n * 0.1) {
      const big = { ms: "seconds", mm: "metres", g: "kilograms", mg: "grams", ml: "litres", N: "kilonewtons", mV: "volts", mA: "amps" }[c.unit]!;
      t.notes.push(`${done} ${done === 1 ? "value" : "values"} in "${c.name}" ${done === 1 ? "is" : "are"} read as ${big} and shown in ${c.unit}.`);
      const dps = Array.from(c.num!)
        .filter((v) => !Number.isNaN(v))
        .map((v) => (String(v).split(".")[1] ?? "").length)
        .sort((a, b) => a - b);
      c.dp = dps[Math.floor(dps.length * 0.95)] ?? 0;
    }
  }
}

const STAR = /(?<=[\d%)])\s?([*\u2020\u2021]+)$/;
/** A column that answers "was it used?" with yes or no: 1 where yes means the row is in, -1 where yes means it is out. */
const usedCol = (c: Col): 1 | -1 | 0 =>
  (c.type !== "group" && c.type !== "other") ||
  c.num ||
  !c.raw.some((r) => /^(?:no?|false|yes?|true)$/i.test(r)) ||
  !c.raw.every((r) => isGap(r) || /^(?:no?|false|yes?|true)$/i.test(r))
    ? 0
    : /^(?:used|include[ds]?|keep|kept|valid|counted|counts)\b\??$/i.test(c.name.trim())
      ? 1
      : /^(?:exclude[ds]?|left out|ignore[ds]?|dropped|discarded|rejected|omit(?:ted)?|not used)\b\??$/i.test(c.name.trim())
        ? -1
        : 0;
/** The reading a sentence says was left out by its value alone: "one shade reading, 31 cm, is not used". Only when one row has it and the sentence gives its unit or its group. */
function byValue(t: Table, said: Sentence[]): Map<number, string> {
  const out = new Map<number, string>();
  for (const s of said) {
    if (
      s.under === "table" ||
      !saysOut(s.text) ||
      !/\b(?:readings?|values?|results?|measurements?|outliers?|figures?|scores?|times?|weights?|one)\b/i.test(s.text)
    )
      continue;
    for (const c of t.cols)
      if (c.type === "number" && c.num)
        for (const q of s.text.matchAll(/(?<![\w.,])([£$€]?)(\d[\d,]*(?:\.\d+)?)(?:\s?([a-zµ°%²³/]{1,6}))?(?![\w]|\.\d)/gi)) {
          if (
            /\b(?:over|above|under|below|than|past|least|most|to|from|between|and|after|before|until|of|about|average|week|day|month|year)\s+$/i.test(
              s.text.slice(0, q.index),
            )
          )
            continue;
          const v = Number(q[2]!.replace(/,/g, "")),
            rows = Array.from({ length: t.n }, (_, i) => i).filter((i) => c.num![i] === v),
            unit = !!c.unit && normaliseUnit(q[3] || q[1] || "") === c.unit;
          if (rows.length !== 1) continue;
          const named = t.cols.some(
            (g) =>
              g.levels &&
              !g.num &&
              g.lv![rows[0]!]! >= 0 &&
              new RegExp(`(?<![\\w])${g.levels[g.lv![rows[0]!]!]!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w])`, "i").test(s.text),
          );
          if (
            (unit &&
              (named ||
                !t.cols.some((g) => g.type === "group" && !g.num) ||
                /* "Ran 4.31 s, so I took her out": three figures and a unit that one row has. */ (q[2]!.replace(/\D/g, "").length > 2 &&
                  saysOut(s.text.slice(q.index))))) ||
            (named && q[2]!.length > 1)
          )
            out.set(rows[0]!, tame(s.text));
        }
  }
  return out;
}
const IT_OUT =
  /^(?:\w+[, ]+){0,3}(?:excluded|removed|discarded|omitted|dropped|took out|left out|threw out) (?:it|them|him|her|this|that|this (?:one|person|reading)|that (?:one|person|reading))\b|^(?:it|they|this|that|this one|that one) (?:was|were|is|has been) (?:therefore |then |later )?(?:excluded|removed|discarded|omitted|dropped|taken out|left out)\b/i;
/** The same for a value that stands far outside the rest, where one row has it: "I took out one reading of 5,000", "two were typing slips (88,000 and 4,200)". So far out, it needs no unit and no name. */
function farOff(t: Table, said: Sentence[]): Map<number, { why: string; col: string; sign?: string }> {
  /* "86 items for £1,204" is one row: it goes by whichever is further off. */ const best = new Map<number, number>(),
    out = new Map<number, { why: string; col: string; sign?: string }>(),
    at = said.flatMap((s, i) => (s.under !== "table" && saysDropped(s.text) ? [i] : []));
  if (!at.length) return out;
  const told = [
    ...new Set(
      at.flatMap((i) => [
        i,
        ...[i + 1, i + 2].filter((k) => said[k] && said[k]!.under === said[i]!.under && saysWhy(said[k]!.text)),
        /* "One visitor had typed 900 steps. I left them out": the reading was named a sentence before. */ ...(IT_OUT.test(said[i]!.text) &&
        said[i - 1]?.under === said[i]!.under
          ? [i - 1]
          : []),
      ]),
    ),
  ].map((i) => said[i]!);
  const asked = told.flatMap((s) =>
    [...s.text.matchAll(/([£$€]?)(?<![\w.,/:-])(\d[\d,]*(?:\.\d+)?)(?:\s?([a-zµ°%²³/]{1,6}))?(?![\w]|\.\d|[/:-]\d)/gi)].flatMap((q) =>
      /\b(?:over|above|under|below|than|past|least|most|between|after|before|until|week|day|table|figure|n =)\s+$/i.test(s.text.slice(0, q.index)) ||
      q[2]!.replace(/\D/g, "").length < 2
        ? []
        : [{ v: Number(q[2]!.replace(/,/g, "")), u: q[1] || q[3] || "", s }],
    ),
  );
  if (!asked.length) return out;
  for (const c of t.cols)
    if (c.type === "number" && c.num) {
      const vs = Array.from(c.num).filter((v) => !Number.isNaN(v)),
        z = stats(vs);
      if (!z || z.n < 12) continue;
      const far = Math.max((z.q3 - z.q1) * 1.5, 1e-9);
      for (const { v, u, s } of asked) {
        if ((v <= z.q3 + far && v >= z.q1 - far) || (u && isUnit(u) && c.unit && normaliseUnit(u) !== c.unit)) continue;
        const rows: number[] = [],
          off = Math.abs(v - z.median) / far;
        for (let i = 0; i < t.n && rows.length < 2; i++) if (c.num[i] === v) rows.push(i);
        if (rows.length === 1 && off > (best.get(rows[0]!) ?? 0)) {
          best.set(rows[0]!, off);
          out.set(rows[0]!, { why: tame(s.text), col: c.name, ...(/^[£$€]$/.test(u) ? { sign: u } : {}) });
        }
      }
    }
  return out;
}
/** Rows the person says they left out, in the write-up, beside the row itself or by a star with a note. They stay out of every sum, and the graph says so. */
function leaveOut(t: Table, said: Sentence[], under: string[]) {
  const label = t.cols.find((c) => c.type === "label"),
    order = t.cols.find((c) => c.type === "order" && new Set(c.raw).size === t.n),
    nums = t.cols.filter((c) => c.type === "number" && c.num),
    comments = t.cols.filter((c) => c.type === "other" || c.type === "label" || (c.type === "group" && !c.num));
  if (t.n > 5000) return;
  // What each star stands for, wherever its note is: in a cell, under the table or in the write-up. "Starred readings are not used" covers them all.
  const stars = new Map<string, string>(),
    notes = [...t.cols.flatMap((c) => (c.num ? [] : c.raw)), ...under, ...said.map((s) => s.text)];
  for (const q of notes) {
    const k = /^\s*([*\u2020\u2021]+)\s*\S/.exec(q)?.[1];
    if (k && cellSaysOut(q) && !stars.has(k)) stars.set(k, tame(q.replace(/^\s*[*\u2020\u2021]+\s*/, "")));
  }
  const every = said.find((s) => /\b(?:starred|asterisk\w*|marked (?:with )?(?:a |an )?(?:star|asterisk|\*))/i.test(s.text) && saysOut(s.text));
  if (every && !stars.has("*")) stars.set("*", tame(every.text));
  const uses = t.cols.map((c) => [c, usedCol(c)] as const).filter((q) => q[1] !== 0),
    known = new Map<string, boolean>(),
    out = (c: string) => {
      let k = known.get(c);
      if (k === undefined) known.set(c, (k = c.length > 1 && cellSaysOut(c)));
      return k;
    };
  const far = farOff(t, said),
    value = byValue(t, said),
    clear = new Set<number>();
  let cells = 0;
  for (let i = 0; i < t.n; i++) {
    const id = label?.raw[i],
      no = order?.raw[i],
      starred = !stars.size ? [] : nums.filter((c) => stars.has(STAR.exec(c.raw[i] ?? "")?.[1] ?? "")),
      row = !stars.size ? undefined : t.cols.find((c) => !c.num && stars.has(/([*\u2020\u2021]+)$/.exec(c.raw[i] ?? "")?.[1] ?? ""));
    // One reading of several in the row is marked: that reading goes and the rest of the row stays.
    if (starred.length && starred.length < nums.length && !row) {
      for (const c of starred) {
        c.num![i] = NaN;
        c.gaps++;
        cells++;
      }
      continue;
    }
    // "inj 2 low, left out" beside Area 1, Area 2 and Area 3: that reading goes and the rest of the row stays.
    const about = comments.find((c) => c !== label && out(c.raw[i] ?? "")),
      which = about && /\b(?:inj(?:ection)?|rep(?:licate|eat)?|reading|run|area|trial|shot|scan)s?\.? ?#?(\d)\b/i.exec(about.raw[i]!)?.[1],
      same = which
        ? nums
            .filter((c) => / ?\d$/.test(c.name))
            .filter((c, _, all) => all.filter((o) => o.name.replace(/ ?\d$/, "") === c.name.replace(/ ?\d$/, "")).length > 1)
        : [],
      one = same.filter((c) => c.name.endsWith(which!));
    if (one.length === 1 && has(one[0]!, i)) {
      one[0]!.num![i] = NaN;
      one[0]!.gaps++;
      cells++;
      continue;
    }
    const beside = comments.find((c) => c !== label && out(c.raw[i] ?? "")),
      no2 = uses.find(([c, k]) => !isGap(c.raw[i] ?? "") && /^(?:yes?|true)$/i.test(c.raw[i]!) !== (k === 1))?.[0],
      mark = starred[0] ?? row;
    const by = beside ? tame(beside.raw[i]!) : no2 ? plainName(no2.name) : mark ? stars.get(/([*\u2020\u2021]+)$/.exec(mark.raw[i]!)![1]!)! : null;
    // Its value alone is the last way to know a row. One the write-up names, or knows by its group as well, goes by that.
    const whole =
      by ??
      value.get(i) ??
      (id && id.length > 1 && !/^\d+$/.test(id)
        ? leftOut(tame(id).replace(/\s?[*\u2020\u2021]+$/, ""), said)
        : no
          ? leftOut(`${plainName(order!.name).toLowerCase().replace(/\.$/, "")} ${no}`, said)
          : null);
    const away = whole ? undefined : far.get(i),
      why = whole ?? away?.why;
    if (by || value.has(i) || away) clear.add(i);
    if (why) {
      t.left.push({
        row: i,
        why: why.slice(0, 240),
        name: tame(id ?? (no ? `${plainName(order!.name)} ${no}` : ""))
          .replace(/\s?[*\u2020\u2021]+$/, "")
          .slice(0, 30),
        ...(away ? { col: away.col, ...(away.sign ? { sign: away.sign } : {}) } : {}),
      });
      t.keep[i] = 0;
    }
  }
  // Marked in the table itself, up to half the rows may go. A sentence that seems to name more than a few is about something else.
  const loose = t.left.filter((l) => !clear.has(l.row)),
    drop = (q: Left[]) => {
      for (const l of q) t.keep[l.row] = 1;
      t.left = t.left.filter((l) => !q.includes(l));
    };
  if (loose.length > Math.max(t.n >= 4 ? 1 : 0, t.n * 0.2)) drop(loose);
  if (t.left.length > t.n * 0.5) drop([...t.left]);
  const by = t.left.length && t.left.every((l) => clear.has(l.row) && !value.has(l.row) && !l.col) ? "file" : "write-up";
  if (cells) t.notes.push(`${cells === 1 ? "One reading" : `${cells} readings`} marked as not used ${cells === 1 ? "is" : "are"} left out.`);
  if (!t.left.length) return;
  // Rows the write-up knows by their values are said by them: "53" and "213" down the side of a list mean nothing to a reader.
  if (t.left.length <= 4 && t.left.every((l) => l.col)) {
    const v = t.left
      .map((l) => {
        const c = t.cols.find((q) => q.name === l.col)!,
          x = c.num![l.row]!;
        return { v: x, say: withUnit(plainNumber(x, Number.isInteger(x) ? 0 : c.dp), c.unit ?? l.sign ?? unitInName(c.name)) };
      })
      .sort((a, b) => a.v - b.v)
      .map((q) => q.say);
    t.notes.push(
      v.length === 1
        ? `The ${v[0]} reading is left out, as the ${by} says.`
        : `The readings ${v.slice(0, -1).join(", ")} and ${v.at(-1)} are left out, as the ${by} says.`,
    );
    return;
  }
  // A row with a name goes by it. One with none goes by its reading and its group.
  // "A30" alone means nothing to a reader: a code goes with what its column calls it, "Player A30".
  const kind = label
      ? plainName(label.name)
          .replace(/\s*\b(?:id|ids|code|codes|ref|no|number)\b\.?\s*$/i, "")
          .trim()
      : "",
    noun =
      /^[A-Za-z]{3,14}$/.test(kind) && !/^(?:name|names|row|label|sample|case|item)$/i.test(kind)
        ? `${kind.charAt(0).toUpperCase()}${kind.slice(1).toLowerCase()}`
        : "";
  const called = t.left.map((l) => {
    if (l.name) return noun && /^[A-Z]{0,3}[-_]?\d{1,4}[a-z]?$/.test(l.name) && label!.raw[l.row] !== undefined ? `${noun} ${l.name}` : l.name;
    const c = nums.length === 1 ? nums[0]! : nums.find((q) => q.name === l.col),
      g = t.cols.find((q) => q.levels && !q.num && usedCol(q) === 0 && !q.raw.some(out));
    return c && has(c, l.row)
      ? `The ${withUnit(String(c.num![l.row]).replace("-", "\u2212"), c.unit)} reading${g && g.lv![l.row]! >= 0 ? ` in ${g.levels![g.lv![l.row]!]}` : ""}`
      : "";
  });
  if (called.length === 1 && !t.left[0]!.name && called[0]) {
    t.notes.push(`${called[0]} is left out, as the ${by} says.`);
    return;
  }
  t.notes.push(
    called.every(Boolean) && called.length <= 3
      ? `${called
          .map((q, k) => (k && !t.left[k]!.name ? q.replace(/^The/, "the") : q))
          .join(called.length > 2 ? ", " : " and ")
          .replace(/, ([^,]*)$/, called.length > 2 ? " and $1" : ", $1")} left out, as the ${by} says.`
      : `${t.left.length === 1 ? "One row" : `${t.left.length} rows`} left out, as the ${by} says.`,
  );
}
