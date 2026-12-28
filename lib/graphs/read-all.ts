import { keySaid } from "./small";
import { giveUnits, overAll } from "./units";
import { finished } from "./finish";
import { READ_LIMITS } from "./recipe";
import { readFile, type Grid, type InFile, type RawTable } from "./read";
import { isNumberish } from "./text-tables";
import { isGap } from "./num";
import { losses, toTable, type Table } from "./table";
import { derive, type Work } from "./derive";
import { worked } from "./worked";
import { readBooks } from "./book";
import { leaveByRule, numberedAnew, things } from "./gone";
import { factsOf, type F } from "./facts";
import { events, references, sentences, statedNumbers, withoutSources, type Said, type Sentence } from "./text";
import { holdsTimes } from "./times";
import { readCodebooks } from "./codebook";
import { namedByCount } from "./gates";
import { nameCodes, nameHeadings } from "./codes";
import { stacked } from "./stacked";
import { meanings } from "./traced";

/** Everything the choice is made from: the tables, the words, and every number worked out or stated. */
export type Material = Work & {
  facts: F[];
  said: Said[];
  sentences: Sentence[];
  /** The words as they came, for checking numbers against. */ text: string;
  problems: string[];
  /** The cells of every file as the person sees them, for paper.ts and copied.ts. */ grids?: Grid[];
  /** The lines of each map file, a coast, a river or the borders of its areas, as x, y, x, y in its own degrees or metres. */ maps?: {
    file: string;
    lines: number[][];
  }[];
  /** The write-up alone. A notebook's own notes stand in when there is no other. */ wrote?: string;
  /** Tables of nothing but names and times, which have no number to draw. behind.ts looks in them when the copied numbers are times. */ unread?: RawTable[];
  /** The student's own graphs that could be read off the report, each with how it was drawn (rings.ts). What we draw of the same numbers keeps that shape (eye.ts). */
  graphs?: RawTable[];
};

const place = (f: { file: string; part?: string }): string => `${f.file}|${f.part ?? ""}`;
export async function readAll(files: InFile[]): Promise<Material> {
  const read = [];
  for (const f of files) read.push(await readFile(f));
  const text = read
      .map((r) => r.text)
      .filter(Boolean)
      .join("\n\n"),
    prose = read
      .map((r) => withoutSources(r.prose))
      .filter(Boolean)
      .join("\n\n"),
    all = sentences(prose);
  // Files of one shape are one table kept in parts.
  const stacks = stacked(
      read.flatMap((r) => r.tables),
      all,
    ),
    whole = new Set(stacks.filter((s) => !s.all.joined).flatMap((s) => s.parts)),
    parts = new Set([...whole].map((t) => place(t.from)));
  const raw = [...read.flatMap((r) => r.tables).filter((t) => !whole.has(t)), ...stacks.map((s) => s.all)]
      .map(gather)
      .sort((a, b) => Number(a.from.kind === "doc-table") - Number(b.from.kind === "doc-table")),
    said = statedNumbers(
      all,
      raw.map((r) => mark(r, all)),
    ),
    tables: Table[] = [],
    from = new Map<Table, RawTable>();
  for (const r of raw) {
    // A table that is put together from two others takes no other table's place.
    if (!r.joined && tables.filter((t) => !t.joined).length >= READ_LIMITS.tables - 2) continue;
    const t = toTable(r, `T${tables.length + 1}`, all);
    if (t) {
      if (r.joined) t.joined = true;
      tables.push(t);
      from.set(t, r);
    }
  }
  // What a code stands for is settled before a single fact is worked out, so that it is said in words wherever the graph speaks.
  nameCodes(
    tables,
    all,
    meanings(
      read.flatMap((r) => r.grids ?? []),
      text,
    ),
  );
  readCodebooks(
    tables,
    read.flatMap((r) => r.grids ?? []),
    text,
  );
  nameHeadings(tables, all);
  for (const t of tables) {
    giveUnits(t, from.get(t)!, said, all, (c, i) => keySaid(t, c, i));
    finished(t, all);
  }
  readBooks(
    tables,
    read.flatMap((r) => r.grids ?? []),
  );
  for (const t of tables) {
    if (things(t, all)) t.things = true;
    else numberedAnew(t, all);
    leaveByRule(t, all);
  }
  namedByCount(tables, all);
  for (const t of tables) worked(t, all, said);
  const kept = new Set([...from].flatMap(([t, r]) => (t.cols.some((c) => c.num || c.lv) ? [r] : []))),
    unread = raw.filter((r) => !kept.has(r) && holdsTimes(r)).slice(0, 6);
  const refs = read.flatMap((r) => references(r.text)),
    data = tables.some((t) => t.from.kind !== "doc-table" || t.n >= 10);
  // Dates in the prose make a graph when there is nothing measured to draw.
  const w = derive(tables, all, said, data ? [] : refs, data ? [] : events(all));
  const wrote =
    read
      .filter((r) => r.wrote === undefined)
      .map((r) => r.text)
      .filter((t) => t.trim())
      .join("\n\n") ||
    read
      .map((r) => r.wrote ?? "")
      .filter((t) => t.trim())
      .join("\n\n");
  return {
    ...w,
    facts: factsOf(w, said),
    said,
    sentences: all,
    text,
    problems: read.flatMap((r) => r.problems),
    grids: [...read.flatMap((r) => r.grids ?? []).filter((g) => !parts.has(place(g.from))), ...stacks.map((s) => s.grid)],
    wrote,
    ...(unread.length ? { unread } : {}),
    ...(read.some((r) => r.tables.some((t) => t.theirs)) ? { graphs: read.flatMap((r) => r.tables.filter((t) => t.theirs)) } : {}),
    ...(raw.some((r) => r.lines) ? { maps: raw.flatMap((r) => (r.lines ? [{ file: r.from.file, lines: r.lines }] : [])) } : {}),
  };
}

/** What holds for the whole of a table: the unit over it, and whether a number in brackets is a loss. */
function mark(r: RawTable, all: Sentence[]): RawTable {
  r.unit = overAll(r);
  r.loss = losses(r, r.rows, all);
  return r;
}
const REPEAT = /^(trial|run|rep|repeat|replicate|reading|attempt|test|sample|measurement|take|go|time|t)$/i;
/** "Temp, Trial 1, Trial 2, Trial 3" becomes one reading to a row, so the repeats show as the spread they are. */
export function gather(t: RawTable): RawTable {
  const at = t.head.map((h) => /^(.*?[A-Za-z])[\s_#.-]*(\d{1,2})\b(.*)$/.exec(h.trim())),
    stem = at.map((m) => (m && REPEAT.test(m[1]!.trim()) ? `${m[1]!.trim().toLowerCase()}|${m[3]!.trim()}` : ""));
  const key = stem.find((s) => s && stem.filter((q) => q === s).length >= 3);
  if (!key) return t;
  const nth = at.flatMap((m, i) => (stem[i] === key ? [Number(m![2])] : []));
  // t0, t15 and t30 are times and no repeats: a reading taken again is counted one, two, three.
  if (/^(?:t|time)\|/.test(key) && nth.some((v, k) => k > 0 && v - nth[k - 1]! !== 1)) return t;
  const reps = stem.flatMap((s, i) => (s === key ? [i] : [])),
    rest = t.head.flatMap((h, i) => (reps.includes(i) || /\b(mean|average|avg|sd|std|median|range|uncertainty|error)\b/i.test(h) ? [] : [i]));
  if (
    !rest.length ||
    rest.length > 6 ||
    t.rows.length * reps.length > 200_000 ||
    t.rows.some((r) => reps.some((i) => r[i] && !isNumberish(r[i]!) && !isGap(r[i]!)))
  )
    return t;
  const tail = key.split("|")[1]!,
    unit = tail.replace(/[()/\s]/g, ""),
    name = /^(s|sec|secs|seconds|min|mins|ms)$/i.test(unit) || /^(time|t)\|/.test(key) ? "Time" : "Reading",
    word = at[reps[0]!]![1]!.trim();
  return {
    ...t,
    head: [...rest.map((i) => t.head[i]!), word.charAt(0).toUpperCase() + word.slice(1), `${name}${unit ? ` (${unit})` : ""}`],
    ...(t.codes ? { codes: [...rest.map((i) => t.codes![i]), undefined, undefined] } : {}),
    ...(t.errors ? { errors: [...rest.map((i) => t.errors![i]), undefined, undefined] } : {}),
    ...(t.order ? { order: [...rest.map((i) => t.order![i]), undefined, undefined] } : {}),
    rows: t.rows.flatMap((r) => reps.map((i) => [...rest.map((k) => r[k] ?? ""), at[i]![2]!, r[i] ?? ""])),
  };
}
