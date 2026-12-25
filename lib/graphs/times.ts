import { dayNumber, isGap, MONTH, monthOf, parseDay, plainName, squash } from "./num";
import type { Cell, Copied } from "./plan";
import type { Sentence } from "./text";
import type { Material } from "./read-all";
import { rowOf } from "./reader";
import type { RawTable } from "./read";
import { toTable, TYPED, type Col, type Table } from "./table";
import { clocked, type Clock } from "./written";

/**
 * Times in a person's files, worked out only to look behind a write-up's numbers: cells such as "13:08" read as lengths of
 * time, and dates and clock times put into the stretches the write-up names. "14:05" stays a time of day everywhere else.
 * The person's own tables are never changed: each of these is a copy.
 */

/* ---------------- lengths of time ---------------- */

/** What a heading says its times are in, where the reader took it for part of the name: "secs_to_find". */
export function timeIn(name: string): string | undefined {
  const n = name.replace(/_/g, " ");
  return /\bms\b|\bmillisec/i.test(n)
    ? "ms"
    : /\bsec(?:ond)?s?\b|\(s\)|\bs$/i.test(n)
      ? "s"
      : /\bmin(?:ute)?s?\b/i.test(n)
        ? "min"
        : /\bh(?:ou)?rs?\b/i.test(n)
          ? "h"
          : undefined;
}

/** What the copied numbers count in, when they are lengths of time written as "13:08", "1:02:10", "2m 14s" or "7 h 42". Nothing for any others. */
export function clockIn(c: Copied): Clock | undefined {
  if (c.unit || !/^(?:minutes|hours)$/.test(c.tail ?? "")) return undefined;
  const all = c.rows.flatMap((r) => r.cells.flatMap((q) => (q ? [q.text] : []))),
    as: Clock = c.tail === "hours" ? "h" : "min";
  return all.length && all.filter((t) => clocked(t, as)).length >= all.length * 0.6 ? as : undefined;
}
type Parts = {
  /** Two or three numbers between colons, or a time cell of a spreadsheet, as they stand. */ at?: [number, number, number?];
  /** In minutes, where the units are written. */ min?: number;
};
const COLONS = /^(\d{1,3}):([0-5]?\d)(?::([0-5]?\d))?(\.\d+)?$/,
  UNITS =
    /^(?:(\d{1,3})\s?(?:h|hrs?|hours?)\b\.?,?\s*(?:and\s)?)?(?:(\d{1,3}(?:\.\d+)?)\s?(?:m|mins?|minutes?)\b\.?,?\s*(?:and\s)?)?(?:(\d{1,3}(?:\.\d+)?)\s?(?:s|secs?|seconds?)\b\.?)?$/i,
  MARKS = /^(\d{1,3})\s?['\u2019\u2032]\s?(\d{1,2}(?:\.\d+)?)\s?(?:["\u201d\u2033]|'')?$/,
  SHEET = /^(1899|1900)-(\d\d)-(\d\d)(?:T(\d\d):(\d\d)(?::(\d\d(?:\.\d+)?))?)?$/;
function partsOf(raw: string): Parts | null {
  const s = squash(raw);
  let m = COLONS.exec(s);
  if (m)
    return {
      at: m[3] !== undefined ? [Number(m[1]), Number(m[2]), Number(m[3]) + Number(m[4] ?? 0)] : [Number(m[1]), Number(m[2]) + Number(m[4] ?? 0)],
    };
  if ((m = SHEET.exec(s)))
    return {
      at: [
        Math.round((Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - Date.UTC(1899, 11, 30)) / 864e5) * 24 + Number(m[4] ?? 0),
        Number(m[5] ?? 0),
        Number(m[6] ?? 0),
      ],
    };
  if ((m = MARKS.exec(s))) return { min: Number(m[1]) + Number(m[2]) / 60 };
  const glued = s.replace(/(\d)\s?(h|hrs?|hours?|m|mins?|minutes?)\s?(?=\d)/gi, "$1 $2 "),
    two = /^(\d{1,3})\s?(h|hrs?|hours?|m|mins?|minutes?)\s(\d{1,2})$/i.exec(glued);
  if (two) return { min: /^h/i.test(two[2]!) ? Number(two[1]) * 60 + Number(two[3]) : Number(two[1]) + Number(two[3]) / 60 };
  m = glued ? UNITS.exec(glued) : null;
  return m && (m[1] || m[2] || m[3]) ? { min: Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0) + Number(m[3] ?? 0) / 60 } : null;
}
/**
 * A column of lengths of time as numbers, at full precision; null for a column of anything else. Two numbers with a colon
 * between them are hours and minutes or minutes and seconds: the heading says which, or the longer cells beside them, or
 * else the copied numbers do. A spreadsheet given 13:08 for thirteen minutes keeps thirteen hours, and is read as it was typed.
 */
export function lengths(raw: string[], name: string, as: Clock, fine: boolean): Float64Array | null {
  const cells = raw.map((r) => (isGap(r) ? null : partsOf(r))),
    full = raw.filter((r) => !isGap(r)).length,
    got = cells.filter(Boolean).length;
  if (got < 2 || got < full * 0.5 || !cells.some((q) => q?.at || (q && /[a-z'\u2019\u2032]\s?\d/i.test(raw[cells.indexOf(q)]!)))) return null;
  const threes = cells.filter((q) => q?.at?.length === 3),
    typed = threes.length > 0 && !fine && threes.every((q) => !q!.at![2]) && threes.some((q) => q!.at![0] > 0),
    three = threes.length > 0 && !typed,
    head = name.toLowerCase(),
    two: Clock =
      /\bm{1,2}:ss\b/.test(head) && !/h:mm/.test(head)
        ? "min"
        : /\bh{1,2}:mm\b(?!:)/.test(head)
          ? "h"
          : three
            ? "min"
            : as === "h" && !fine
              ? "h"
              : "min";
  return Float64Array.from(raw, (r, i) => {
    const q = cells[i];
    if (!q) return squash(r) === "0" ? 0 : NaN;
    const m =
      q.min ??
      (q.at!.length === 3 && !typed
        ? q.at![0] * 60 + q.at![1]! + q.at![2]! / 60
        : two === "h"
          ? q.at![0] * 60 + q.at![1]!
          : q.at![0] + q.at![1]! / 60);
    return as === "h" ? m / 60 : m;
  });
}
/** The table with its lengths of time as numbers, and which columns they are. Null when it has none. */
function timed(t: Table, as: Clock, fine: boolean): { t: Table; at: Col[] } | null {
  const at: Col[] = [],
    cols = t.cols.map((c): Col => {
      if (c.made || c.raw.length !== t.n || c.type === "number") return c;
      const num = lengths(c.raw, c.name, as, fine);
      if (!num) return c;
      const q: Col = {
        name: c.name,
        short: c.short,
        ...(c.say ? { say: c.say } : {}),
        type: "number",
        unit: as,
        dp: 4,
        raw: c.raw,
        num,
        gaps: num.reduce((n, v) => n + (Number.isNaN(v) ? 1 : 0), 0),
      };
      at.push(q);
      return q;
    });
  return at.length ? { t: { ...t, cols }, at } : null;
}

const SUMMED =
    /\b(?:mean|average|averaged|avg|ave|total|sum|median|best|fastest|slowest|quickest|longest|shortest|max|maximum|minimum|sd|std|stdev|range|target|limit|goal|estimate|overall)\b/i,
  NTH = ["first", "second", "third", "fourth", "fifth", "sixth"];
/** "Pour 3", "3rd run", "Second try", "Lap C" and a bare "3" under a heading over them all: the word they share, and which one it is. */
function repeatOf(name: string): { stem: string; k: string } | null {
  const s = squash(name.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/_/g, " "));
  let m = /^(.*?)[\s#./:-]*(\d{1,2})(?:st|nd|rd|th)?(?:\s+([A-Za-z][A-Za-z ]*))?$/.exec(s);
  if (m) return { stem: squash(`${m[1]} ${m[3] ?? ""}`), k: m[2]! };
  if ((m = new RegExp(`^(.*?)\\s*\\b(${NTH.join("|")}|1st|2nd|3rd|[4-6]th)\\s+(.+)$`, "i").exec(s))) {
    const w = m[2]!.toLowerCase(),
      k = NTH.indexOf(w);
    return { stem: squash(`${m[1]} ${m[3]}`), k: String(k < 0 ? parseInt(w) : k + 1) };
  }
  return (m = /^(.*\S)\s+([A-H])$/.exec(s)) ? { stem: m[1]!, k: m[2]! } : null;
}
const listOf = (name: string, levels: string[], lv: number[], made: string): Col => ({
  name,
  short: name,
  type: "group",
  dp: 0,
  raw: [],
  levels,
  lv: Int16Array.from(lv),
  gaps: 0,
  made,
});
/** One reading to a row, where a table has several side by side: "Pour 1" to "Pour 4". The person's own averages of them aren't readings. */
function unfolded(t: Table, at: Col[]): Table[] {
  const sums = (c: Col) =>
    SUMMED.test(c.name.replace(/\([^)]*\)/g, " ")) ||
    (at.length > 2 &&
      ["mean", "sum"].some((how) => {
        let ok = 0,
          n = 0;
        for (let i = 0; i < t.n; i++) {
          const v = at
              .filter((q) => q !== c)
              .map((q) => q.num![i]!)
              .filter((x) => !Number.isNaN(x)),
            own = c.num![i]!;
          if (v.length < 2 || Number.isNaN(own)) continue;
          n++;
          const s = v.reduce((a, b) => a + b, 0),
            z = how === "mean" ? s / v.length : s;
          if (Math.abs(z - own) <= 0.0251) ok++;
        }
        return n > 1 && ok === n;
      }));
  const own = at.filter((c) => !sums(c));
  if (own.length < 2) return [];
  const sets = new Map<string, { c: Col; k: string }[]>();
  for (const c of own) {
    const r = repeatOf(c.name);
    if (r) (sets.get(r.stem.toLowerCase()) ?? sets.set(r.stem.toLowerCase(), []).get(r.stem.toLowerCase())!).push({ c, k: r.k });
  }
  const runs = [...sets.values()].filter((l) => l.length > 1 && new Set(l.map((q) => q.k)).size === l.length),
    list = runs.length ? runs.flat() : own.map((c) => ({ c, k: c.name }));
  if (t.n * list.length > 200_000) return [];
  const rest = t.cols.filter((c) => !at.includes(c)),
    n = t.n * list.length,
    row = (i: number) => Math.floor(i / list.length),
    k = (i: number) => i % list.length,
    stem = runs.length === 1 ? repeatOf(runs[0]![0]!.c.name)!.stem : "",
    thing = /^[A-Za-z]{3,14}$/.test(stem) ? stem.toLowerCase() : "reading";
  const pick = <T,>(v: ArrayLike<T>) => Array.from({ length: n }, (_, i) => v[row(i)]!),
    cols: Col[] = rest.map((c) => ({
      ...c,
      raw: c.raw.length === t.n ? pick(c.raw) : [],
      ...(c.num ? { num: Float64Array.from(pick(c.num)) } : {}),
      ...(c.lv ? { lv: Int16Array.from(pick(c.lv)) } : {}),
      gaps: c.gaps * list.length,
    }));
  const free = (want: string) => {
    let name = want;
    for (let q = 2; [...cols, ...at].some((c) => c.name.toLowerCase() === name.toLowerCase()); q++) name = `${want} ${q}`;
    return name;
  };
  if (runs.length > 1)
    cols.push(
      listOf(
        free("Set"),
        runs.map((l) => plainName(repeatOf(l[0]!.c.name)!.stem)),
        Array.from({ length: n }, (_, i) => runs.findIndex((l) => l.includes(list[k(i)]! as never))),
        "the heading each reading stands under",
      ),
    );
  const which = [...new Set(list.map((q) => q.k))];
  cols.push(
    listOf(
      free(runs.length ? plainName(stem) || "Repeat" : "Heading"),
      which,
      Array.from({ length: n }, (_, i) => which.indexOf(list[k(i)]!.k)),
      "the heading each reading stands under",
    ),
  );
  const y = list[0]!.c,
    num = Float64Array.from({ length: n }, (_, i) => list[k(i)]!.c.num![row(i)]!);
  cols.push({
    name: free("Time"),
    short: "Time",
    type: "number",
    unit: y.unit,
    dp: y.dp,
    raw: Array.from({ length: n }, (_, i) => list[k(i)]!.c.raw[row(i)] ?? ""),
    num,
    gaps: num.reduce((a, v) => a + (Number.isNaN(v) ? 1 : 0), 0),
  });
  return [
    {
      ...t,
      id: `${t.id}:long`,
      n,
      cols,
      left: [],
      keep: Uint8Array.from({ length: n }, (_, i) => t.keep[row(i)]!),
      rowName: thing,
      rowSaid: false,
      holds: undefined,
      made: true,
    },
  ];
}
/** Every table of the person's with lengths of time in it, their cells as numbers, and again with one reading to a row. `join` reads two sheets with the same headings as one. */
export function clockTables(m: Material, as: Clock, copied: Copied, join: (ts: Table[]) => Table[]): { wide: Table[]; long: Table[] } {
  const fine = copied.rows.some((r) => r.cells.some((q) => q && /^\d+:\d\d:\d\d/.test(q.text))),
    own = [...m.tables.filter((t) => !t.summary && !t.made), ...(m.unread ?? []).flatMap((r, i) => bareTable(r, `C${i + 1}`, m) ?? [])],
    got = own.flatMap((t) => timed(t, as, fine) ?? []);
  const both = join(got.map((q) => q.t)).flatMap((t) => {
      const at = t.cols.filter((c) => got.some((q) => q.at.some((x) => x.name === c.name)) && c.num && c.unit === as);
      return at.length ? [{ t, at }] : [];
    }),
    all = [...got, ...both];
  return { wide: got.map((q) => q.t), long: all.flatMap((q) => unfolded(q.t, q.at)) };
}
/** A table that holds nothing but names and times: the reader has no number to keep it for, so it is read here with its rows counted. */
function bareTable(r: RawTable, id: string, m: Material): Table | null {
  const name = "Row counted",
    t = toTable(
      {
        ...r,
        head: [...r.head, name],
        rows: r.rows.map((q, i) => [
          ...Array.from({ length: r.head.length }, (_, k) => q[k] ?? ""),
          i || !q.some((c) => TYPED.test(c.trim())) ? String(i + 1) : "",
        ]),
      },
      id,
      m.sentences,
    );
  if (!t) return null;
  t.cols = t.cols.filter((c) => c.name !== name);
  t.rowName = rowOf(t, m.sentences);
  return t;
}
/** Whether a table that came to nothing is one of names and times. */
export const holdsTimes = (r: RawTable): boolean => {
  const cells = r.rows.flat().filter((c) => c && !isGap(c));
  return cells.length > 1 && cells.filter((c) => partsOf(c)).length >= Math.max(2, cells.length * 0.25);
};

/** A copied length of time as the search looks for it: exact, with a step of a second or a minute. People round the last part, and programs cut it, so it may stand up to a whole step over what is printed. */
export function clockWant(c: Cell, as: Clock): { v: number; w: number; tol: number } | null {
  const q = partsOf(c.text);
  if (!q) return null;
  const long = q.at ? q.at.length === 3 : /s/i.test(c.text) && /h/i.test(c.text),
    tenth = 10 ** -(/\.(\d+)/.exec(c.text)?.[1]?.length ?? 0),
    mins = q.min ?? (long ? q.at![0] * 60 + q.at![1]! + q.at![2]! / 60 : as === "h" ? q.at![0] * 60 + q.at![1]! : q.at![0] + q.at![1]! / 60);
  // The last part is a minute where it is written in hours, and a second anywhere else.
  const last = (long || !(q.at ? as === "h" : /h/i.test(c.text)) ? 1 / 60 : 1) * tenth,
    k = as === "h" ? 1 / 60 : 1;
  return { v: mins * k + 0.25 * last * k, w: 1.5 * last * k, tol: 0.75 * last * k * (1 + 1e-9) + 1e-9 * Math.max(1, mins * k) };
}
/** A length of time written the way another is: 13.1333 minutes as "13:08" beside "07:38", and as "13m 8s" beside "7m 38s". */
export function clockSaid(v: number, as: Clock, like: string): string {
  const q = partsOf(like);
  if (!q) return String(v);
  const two = (n: number) => String(n).padStart(2, "0"),
    secs = q.at ? q.at.length === 3 || as === "min" : /s/i.test(like) || !/h/i.test(like),
    long = q.at ? q.at.length === 3 : /h/i.test(like) && /s/i.test(like);
  // "7:20.4" has tenths, and so has every other beside it.
  const f = /\.(\d+)\D*$/.exec(like)?.[1]?.length ?? 0,
    ten = 10 ** f,
    all = Math.round((as === "h" ? v * 60 : v) * (secs ? 60 : 1) * ten),
    whole = Math.floor(all / ten),
    tail = f ? `.${String(all % ten).padStart(f, "0")}` : "",
    a = Math.floor(whole / (long ? 3600 : 60)),
    b = Math.floor(whole / (long ? 60 : 1)) % 60,
    c = whole % 60,
    lead = /^0\d/.test(like) ? two(a) : String(a);
  if (q.at) return `${long ? `${lead}:${two(b)}:${two(c)}` : `${lead}:${two(b)}`}${tail}`;
  let i = 0;
  const list = long ? [a, b, c] : [a, b];
  return squash(like).replace(/\d+(?:\.\d+)?/g, (t) => {
    const n = list[i++] ?? 0;
    return `${/^0\d(?!\d)/.test(t) ? two(n) : n}${i === list.length ? tail : ""}`;
  });
}

/* ---------------- dates and times of day, in the stretches the names give ---------------- */

/** The hour of the day a cell or a name gives: 6.5 for "06:30", 18 for "6 pm". It takes a colon, "am" or "pm", or the word. A date before it is passed over. */
export function hourOf(raw: string): number | null {
  const s = squash(raw).replace(
    /^(?:\d{4}-\d\d-\d\d[T ]|\d{1,2}[/.-]\d{1,2}[/.-](?:\d{4}|\d\d),?\s+|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+)/i,
    "",
  );
  if (/^(?:12 )?(?:noon|midday)$/i.test(s)) return 12;
  if (/^(?:12 )?midnight$/i.test(s)) return 0;
  const m = /^(\d{1,2})(?:[:.]([0-5]\d))?(?::([0-5]\d)(?:\.\d+)?)?\s?(?:([ap])\.?m\.?)?(?:Z|\s?h(?:rs)?)?$/i.exec(s);
  if (!m || (!m[4] && !s.includes(":"))) return null;
  let h = Number(m[1]);
  if (m[4]) {
    if (h > 12 || h < 1) return null;
    h = (h % 12) + (/p/i.test(m[4]) ? 12 : 0);
  }
  return h < 24 ? h + Number(m[2] ?? 0) / 60 + Number(m[3] ?? 0) / 3600 : h === 24 && !Number(m[2] ?? 0) ? 0 : null;
}
/** "06:00", "6 to 7 am", "Before 9:00", "5 pm onwards": where the stretch starts, and where it ends if the name says. */
export function hoursIn(name: string, loose: boolean): { a: number; b?: number } | null {
  const s = squash(
      name
        .replace(/[\u2013\u2014\u2212]/g, "-")
        .replace(/\s*o['\u2019]?clock\b/gi, ":00")
        .replace(/^(?:between|from|at|hour)\s+/i, ""),
    ),
    half = (t: string) => /([ap])\.?m\.?$/i.exec(t)?.[1],
    bare = (t: string) => /^\d{1,2}$/.test(t);
  let m: RegExpExecArray | null;
  if ((m = /^(?:before|until|up to|by)\s+(.+)$/i.exec(s))) {
    const b = hourOf(m[1]!);
    return b === null ? null : { a: 0, b };
  }
  if ((m = /^(?:after|since|past)\s+(.+)$/i.exec(s) ?? /^(.+?)\s*(?:onwards?|\+|(?:or|and) (?:later|after))$/i.exec(s))) {
    const a = hourOf(m[1]!);
    return a === null ? null : { a, b: 24 };
  }
  if ((m = /^(.+?)\s*(?:-|to|until|till|and)\s*(.+)$/i.exec(s))) {
    const l = m[1]!,
      r = m[2]!,
      q = half(r);
    let a = hourOf(l),
      b = hourOf(r);
    if (b === null && bare(r) && (loose || a !== null)) b = Number(r);
    if (b === null) return null;
    if (a === null && /^\d{1,2}(?:[:.]\d\d)?$/.test(l) && (q || loose)) {
      a = q ? hourOf(`${l}${q}m`) : Number(l);
      if (q && a !== null && a >= (b || 24)) a = hourOf(`${l}${/p/i.test(q) ? "a" : "p"}m`);
    }
    if (a === null) return null;
    // "06:00 to 06:59" runs up to seven.
    const left = Math.round(b * 60) % 5;
    if (left === 4 && Math.round(b * 60) % 60) b += 1 / 60;
    return { a, b: b || 24 };
  }
  const a = hourOf(s);
  return a !== null
    ? { a }
    : loose && bare(s) && Number(s) < 24
      ? { a: Number(s) }
      : /^(?:[01]\d|2[0-3])[0-5][05]$/.test(s)
        ? { a: Number(s.slice(0, 2)) + Number(s.slice(2)) / 60 }
        : null;
}
type Way = { to: (i: number) => number; how: string; w: number };
/** The names as stretches of the clock: from each to the next step, up to it, or either side of it, and each name's own two ends where it gives them. The odds say which is usual; the numbers say which was done. */
function byHour(names: string[], hour: Float64Array, said: string): Way[] {
  const loose = /\b(?:hours?|times?|clock)\b/i.test(said),
    at = names.map((n) => hoursIn(n, loose));
  if (at.some((q) => !q)) return [];
  const own = at.every((q) => q!.b !== undefined),
    on = (v: number) => ((v % 24) + 24) % 24,
    e = 1e-6;
  // Nine, ten, eleven, twelve, one: past twelve on a clock with no "am" or "pm".
  if (!own && !names.some((n) => /[ap]\.?m|noon|midnight/i.test(n)))
    for (let i = 1; i < at.length; i++)
      if (at[i]!.a <= at[i - 1]!.a && at[i]!.a < 12 && at[i - 1]!.a - at[i]!.a > 3 && at[i]!.a >= 1 && at[i]!.a <= 8 && at[i - 1]!.a < 20)
        at[i]!.a += 12;
  const gaps = at.slice(1).map((q, i) => on(q!.a - at[i]!.a)),
    step = Math.min(...gaps);
  if (
    (!own && (at.some((q) => q!.b !== undefined) ? false : !(step > 0.16) || gaps.some((g) => g < e))) ||
    (names.every((n) => /^\d{4}$/.test(n)) && step < 0.24)
  )
    return [];
  const even = gaps.every((g) => Math.abs(g / step - Math.round(g / step)) < 1e-6),
    from = at.map((q) => q!.a),
    len = at.map((q, i) => (q!.b !== undefined ? on(q!.b - q!.a) || 24 : even ? step : (gaps[i] ?? gaps.at(-1)!)));
  // A day has few times in it beside the rows of a long file, so each is placed once.
  const go = (shift: (i: number) => number, lo: boolean) => {
      const seen = new Map<number, number>(),
        place = (h: number) => {
          for (let j = 0; j < from.length; j++) {
            const d = on(h - from[j]! - shift(j) + e) - e;
            if (lo ? d < len[j]! - e : (d > e && d <= len[j]! + e) || (d <= e && Math.abs(len[j]! - 24) < e)) return j;
          }
          return -1;
        };
      return (i: number) => {
        const h = hour[i]!;
        if (h !== h) return -1;
        let j = seen.get(h);
        if (j === undefined) seen.set(h, (j = place(h)));
        return j;
      };
    },
    ending = /\b(?:end(?:ing|s|ed)?|up to|until|leading up)\b/i.test(said);
  if (own)
    return [
      { to: go(() => 0, true), how: "by the clock", w: 1 },
      { to: go(() => 0, false), how: "by the clock, each start with the stretch before", w: 0.25 },
    ];
  return [
    { to: go(() => 0, true), how: "by the clock", w: ending ? 0.3 : 1 },
    { to: go((j) => -len[j]!, false), how: "by the clock, up to each time", w: ending ? 1 : 0.1 },
    { to: go((j) => -len[j]! / 2, true), how: "by the clock, to the nearest", w: 0.1 },
    { to: go((j) => -len[j]!, true), how: "by the clock, before each time", w: ending ? 0.3 : 0.05 },
    { to: go(() => 0, false), how: "by the clock, after each time", w: 0.05 },
  ];
}

const WEEK = ["thu", "fri", "sat", "sun", "mon", "tue", "wed"],
  dow = (d: number) => ((Math.floor(d) % 7) + 7) % 7,
  ym = (d: number) => {
    const q = new Date(Math.floor(d) * 864e5);
    return { y: q.getUTCFullYear(), m: q.getUTCMonth(), d: q.getUTCDate() };
  },
  first = (y: number, m: number) => dayNumber(y + Math.floor(m / 12), ((m % 12) + 12) % 12, 1)!;
/** One day a name gives, "3 March", "Mon 3/3" or "w/c 3 Mar 2025", in the year the file is in where the name says none. */
function dayIn(name: string, lo: number, hi: number, after: number): number | null {
  const s = squash(
      name
        .replace(/[\u2013\u2014\u2212]/g, "-")
        .replace(/\b(?:w\/?[ceb]|week|wk|commencing|beginning|starting|ending|from|of)\b\.?/gi, " ")
        .replace(/^\s*(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+/i, ""),
    ),
    whole = parseDay(s, false);
  if (whole) return whole.grain === "day" ? whole.d : null;
  let m = new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)?[\\s-]+(?:of\\s+)?(${MONTH})$`, "i").exec(s),
    d = 0,
    mo = 0;
  if (m) [d, mo] = [Number(m[1]), monthOf(m[2]!)];
  else if ((m = new RegExp(`^(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?$`, "i").exec(s))) [d, mo] = [Number(m[2]), monthOf(m[1]!)];
  else if ((m = /^(\d{1,2})[/.](\d{1,2})$/.exec(s))) [d, mo] = [Number(m[1]), Number(m[2]) - 1];
  else return null;
  const at: number[] = [];
  for (let y = ym(lo).y; y <= ym(hi).y; y++) {
    const v = mo >= 0 && mo < 12 ? dayNumber(y, mo, d) : null;
    if (v !== null && v >= Math.floor(lo) - 6 && v <= hi) at.push(v);
  }
  return at.find((v) => v > after) ?? at[0] ?? null;
}
const NTHS = /^(weeks?|wks?|w|days?|d|months?|years?|yrs?)\.?\s*(\d{1,3})(?:\s*(?:-|to|and|&)\s*(?:(?:week|wk|day|month|year)\s*)?(\d{1,3}))?$/i,
  TERM: [RegExp, number][] = [
    [/\b(?:autumn|michaelmas|fall)\b/i, 0],
    [/\b(?:spring|lent|hilary|epiphany)\b/i, 1],
    [/\b(?:summer|trinity|easter)\b/i, 2],
  ];
/** The names as weekdays, days, weeks counted from a day, months, quarters, terms or years that don't start in January. Months and years within the file's own are read from its dates as they stand (`days`). */
function byDay(names: string[], day: Float64Array, said: string, all: Sentence[]): Way[] {
  let lo = Infinity,
    hi = -Infinity;
  for (const v of day) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (!(hi > lo)) return [];
  lo = Math.floor(lo);
  hi = Math.floor(hi);
  const k = names.length,
    tidy = names.map((n) => squash(n.replace(/[\u2013\u2014\u2212]/g, "-"))),
    out: Way[] = [];
  const on = (f: (d: number) => number) => (i: number) => (Number.isNaN(day[i]!) ? -1 : f(Math.floor(day[i]!))),
    spans = (at: [number, number][]) => on((d) => at.findIndex(([a, b]) => d >= a && d < b)),
    apart = <T,>(v: T[]) => new Set(v).size === k;
  const wd = tidy.map((n) =>
    /^(?:mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sun|(?:mon|tues|wednes|thurs|fri|satur|sun)days?)$/i.test(n)
      ? WEEK.indexOf(n.slice(0, 3).toLowerCase())
      : -1,
  );
  if (wd.every((d) => d >= 0) && apart(wd)) return [{ to: on((d) => wd.indexOf(dow(d))), how: "by day of the week", w: 1 }];
  // "Week 3" and "Day 5", counted from the first day in the file, from the Monday before it, from the start of the year, or from a day the write-up names.
  const loose = /\b(?:weeks?|wks?)\b/i.test(said) && !/\bper week\b/i.test(said) ? "week" : "",
    nth = tidy.map((n) => NTHS.exec(loose && /^\d{1,2}(?:\s*(?:-|to)\s*\d{1,2})?$/.test(n) ? `${loose} ${n}` : n));
  if (nth.every(Boolean)) {
    const unit = nth[0]![1]!.toLowerCase()[0]!,
      a = nth.map((q) => Number(q![2])),
      b = nth.map((q) => Number(q![3] ?? q![2]));
    if (nth.some((q) => q![1]!.toLowerCase()[0] !== unit) || a.some((v, i) => b[i]! < v || (i > 0 && v <= b[i - 1]!))) return [];
    const zero = a[0] === 0 ? 0 : 1,
      at = (n: number) => a.findIndex((v, i) => n >= v && n <= b[i]!),
      step = unit === "w" ? 7 : 1;
    if (unit === "m" || unit === "y") {
      const s = ym(lo),
        per = unit === "m" ? 1 : 12;
      return [
        {
          to: on((d) => {
            const q = ym(d);
            return at(Math.floor((q.y * 12 + q.m - s.y * 12 - (unit === "y" ? 0 : s.m)) / per) + zero);
          }),
          how: unit === "m" ? "by calendar month, counted from the first" : "by calendar year, counted from the first",
          w: 1,
        },
        {
          to: on((d) => {
            const q = ym(d);
            return at(Math.floor((q.y * 12 + q.m - s.y * 12 - s.m - (q.d < s.d ? 1 : 0)) / per) + zero);
          }),
          how: `by the ${unit === "m" ? "month" : "year"}, counted from the first day`,
          w: 0.5,
        },
      ];
    }
    const go = (from: number, how: string, w: number, off = zero) =>
        out.push({
          to: on((d) => (d < from ? -1 : at(Math.floor((d - from) / step) + off))),
          how: `by the ${step === 7 ? "week" : "day"}, counted from ${how}`,
          w,
        }),
      mon = lo - ((dow(lo) - 4 + 7) % 7);
    go(lo, "the first day", 1);
    if (step === 7) {
      go(mon, "the Monday before the first day", 0.7);
      go(lo - ((dow(lo) - 3 + 7) % 7), "the Sunday before the first day", 0.15);
      if (zero)
        out.push({
          to: on((d) => {
            const thu = d - ((dow(d) - 4 + 7) % 7) + 3,
              y = ym(thu).y;
            return at(Math.floor((thu - first(y, 0)) / 7) + 1);
          }),
          how: "by the week of the year",
          w: a[0]! > 1 ? 1 : 0.3,
        });
    }
    if (zero && a[0] === 1) go(lo, "the first day, which is 0", 0.15, 0);
    const told = new Map<number, number>();
    for (const s of all)
      for (const m of s.text.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH})(?:\\s+(\\d{4}))?\\b`, "gi"))) {
        const d = dayIn(m[0], lo - 60, hi, -Infinity);
        if (d !== null && d <= hi && d >= lo - 60)
          told.set(
            d,
            Math.max(
              told.get(d) ?? 0,
              /\b(?:start\w*|began|begin\w*|from|open\w*|launch\w*|first|week (?:1|one)|since|plant\w*|sow\w*)\b/i.test(s.text) ? 0.5 : 0.1,
            ),
          );
      }
    for (const [d, w] of [...told].sort((p, q) => q[1] - p[1]).slice(0, 6)) go(d, "a day the write-up names", w);
    return out;
  }
  // Days of their own, stretches of days, and weeks named by the day they start or end on.
  const pair = tidy.map((n) => /^(.*?\d.*?)\s*(?:-|\bto\b|\buntil\b)\s*(.*\d.*)$/i.exec(n)),
    days: ([number, number] | null)[] = [];
  let last = -Infinity;
  tidy.forEach((n, i) => {
    const d = dayIn(n, lo, hi, last);
    if (d !== null) {
      days.push([d, d + 1]);
      last = d;
      return;
    }
    const p = pair[i];
    if (!p) {
      days.push(null);
      return;
    }
    const b = dayIn(p[2]!, lo, hi + 366, last),
      tail = new RegExp(`(?:\\s|^)(${MONTH})\\b`, "i").exec(p[2]!)?.[1],
      a = b === null ? null : dayIn(/[a-z/]/i.test(p[1]!.replace(/(?<=\d)(?:st|nd|rd|th)/gi, "")) || !tail ? p[1]! : `${p[1]} ${tail}`, lo, hi, last);
    days.push(a !== null && b !== null && b >= a ? [a, b + 1] : null);
    if (a !== null) last = a;
  });
  if (days.every(Boolean) && apart(days.map((q) => q![0]))) {
    const at = days as [number, number][],
      one = at.every(([a, b]) => b - a === 1),
      gaps = at.slice(1).map((q, i) => q[0] - at[i]![0]),
      step = Math.min(...gaps),
      text = `${said} ${names.join(" ")}`,
      ending = /\bw\/?e\b|\bweek\s+(?:ending|to)\b|\bup to\b/i.test(text),
      week = ending || /\bw\/?[cb]\b|\bweek|\bfortnight/i.test(text),
      len = step > 0 ? (week ? Math.min(step, step >= 14 && !/fortnight/i.test(text) ? 7 : step) : step) : 1;
    if (!one) return [{ to: spans(at), how: "by the days each name gives", w: 1 }];
    out.push({ to: spans(at), how: "by day", w: week && len > 1 ? 0.2 : 1 });
    if (len > 1) {
      out.push({ to: spans(at.map(([a]) => [a, a + len])), how: "from each day to the next", w: week && !ending ? 1 : 0.3 });
      out.push({ to: spans(at.map(([a]) => [a - len + 1, a + 1])), how: "up to each day", w: ending ? 1 : 0.1 });
    }
    return out;
  }
  // Months whatever the year, stretches of months, and "Mar 24".
  const M = (t: string) => {
      const m = new RegExp(`^(${MONTH})\\.?$`, "i").exec(t);
      return m ? monthOf(m[1]!) : -1;
    },
    mo = tidy.map(M);
  if (mo.every((m) => m >= 0))
    return apart(mo) && first(ym(lo).y, ym(lo).m + 12) <= hi
      ? [{ to: on((d) => mo.indexOf(ym(d).m)), how: "by month, the years together", w: 1 }]
      : [];
  const runs = tidy.map((n) => new RegExp(`^(${MONTH})\\.?\\s*(?:-|/|to)\\s*(${MONTH})\\.?(?:\\s+((?:19|20)\\d\\d))?$`, "i").exec(n));
  if (runs.every(Boolean)) {
    const at = runs.map((m) => ({ a: monthOf(m![1]!), n: ((monthOf(m![2]!) - monthOf(m![1]!) + 12) % 12) + 1, y: m![3] ? Number(m![3]) : null }));
    return [
      {
        to: on((d) => {
          const q = ym(d);
          return at.findIndex((s) => {
            const off = (q.m - s.a + 12) % 12;
            return off < s.n && (s.y === null || q.y === s.y || (off > q.m && q.y === s.y + 1));
          });
        }),
        how: "by the months each name gives",
        w: 1,
      },
    ];
  }
  const short = tidy.map((n) => new RegExp(`^(${MONTH})\\.?\\s*['\\u2019-]?\\s*(\\d\\d)$`, "i").exec(n));
  if (short.every(Boolean)) {
    const at = short.map((m) => first(2000 + Number(m![2]), monthOf(m![1]!)));
    if (at.every((d) => d <= hi && d >= lo - 31) && apart(at))
      return [{ to: spans(at.map((d) => [d, first(ym(d).y, ym(d).m + 1)])), how: "by month", w: 1 }];
  }
  // Quarters with no year on them, by the calendar or from April; and years that start in April, August, September or October.
  const Q = tidy.map(
    (n) => /^(?:Q|quarter\s*|qtr\s*)([1-4])(?:\s+((?:19|20)\d\d)\s*[-/]\s*(?:\d\d)?\d\d)?$/i.exec(n) ?? /^([1-4])(?:st|nd|rd|th) quarter$/i.exec(n),
  );
  if (Q.every(Boolean)) {
    const q = Q.map((m) => Number(m![1]) - 1),
      y = Q.map((m) => (m![2] ? Number(m![2]) : null)),
      told = y.every((v) => v !== null),
      go = (s: number) =>
        on((d) => {
          const z = ym(d),
            m = z.y * 12 + z.m - s;
          return q.findIndex((v, i) => v === Math.floor((((m % 12) + 12) % 12) / 3) && (y[i] === null || y[i] === Math.floor(m / 12)));
        });
    return [...(told ? [] : [{ to: go(0), how: "by quarter", w: 1 }]), { to: go(3), how: "by quarter, from April", w: told ? 1 : 0.3 }];
  }
  const yr = tidy.map((n) => /^((?:19|20)\d\d)\s*[-/]\s*((?:19|20)?\d\d)$/.exec(n));
  if (yr.every((m) => m && Number(m[2]!.slice(-2)) === (Number(m[1]) + 1) % 100)) {
    const y = yr.map((m) => Number(m![1])),
      tax = /\b(?:financial|tax|fiscal)\b/i.test(said),
      term = /\b(?:academic|school|season|cohort|intake)\b/i.test(said);
    return (
      [
        [3, "April", tax ? 1 : term ? 0.05 : 0.5],
        [8, "September", term ? 1 : tax ? 0.05 : 0.5],
        [7, "August", term ? 0.6 : 0.2],
        [6, "July", 0.2],
        [9, "October", 0.1],
      ] as [number, string, number][]
    ).map(([s, name, w]) => ({
      to: on((d) => {
        const z = ym(d);
        return y.indexOf(z.m >= s ? z.y : z.y - 1);
      }),
      how: `by the year from ${name}`,
      w,
    }));
  }
  // School terms: the spring one ends in the longest break around Easter, or with March or April.
  const T = tidy.map((n) => TERM.find(([re]) => re.test(n))?.[1] ?? -1);
  if (T.every((v) => v >= 0) && /\b(?:terms?|semesters?|michaelmas|lent|hilary|trinity)\b/i.test(`${said} ${names.join(" ")}`)) {
    const y = tidy.map((n) => Number(/\b((?:19|20)\d\d)\b/.exec(n)?.[1] ?? NaN)),
      some = [...new Set(Array.from(day, Math.floor).filter((d) => !Number.isNaN(d)))].sort((p, q) => p - q),
      breaks = new Map<number, number>();
    for (let x = ym(lo).y; x <= ym(hi).y; x++) {
      let best = 0,
        cut = first(x, 3);
      for (let i = 1; i < some.length; i++)
        if (some[i - 1]! >= first(x, 2) && some[i]! < first(x, 5) && some[i]! - some[i - 1]! > best) {
          best = some[i]! - some[i - 1]!;
          cut = some[i]!;
        }
      breaks.set(x, cut);
    }
    const go = (cut: (y: number) => number) =>
      on((d) => {
        const z = ym(d),
          t = z.m >= 8 ? 0 : d < cut(z.y) ? 1 : 2;
        return T.findIndex((v, i) => v === t && (Number.isNaN(y[i]!) || y[i] === z.y));
      });
    return [
      { to: go((x) => breaks.get(x)!), how: "by term, spring up to the Easter break", w: 1 },
      { to: go((x) => first(x, 3)), how: "by term, spring up to the end of March", w: 0.7 },
      { to: go((x) => first(x, 4)), how: "by term, spring up to the end of April", w: 0.3 },
    ];
  }
  return [];
}
const PARTS: [RegExp, number][] = [
  [/^(?:in the )?mornings?$|^a\.?m\.?$/i, 0],
  [/^(?:in the )?afternoons?$|^p\.?m\.?$/i, 1],
  [/^(?:in the )?evenings?$/i, 2],
  [/^(?:at |over)?nights?$/i, 3],
];
function byPart(names: string[], hour: Float64Array): Way[] {
  const p = names.map((n) => PARTS.find(([re]) => re.test(n.trim()))?.[1] ?? -1);
  if (p.some((v) => v < 0) || new Set(p).size < names.length) return [];
  const eve = p.includes(2),
    night = p.includes(3),
    go = (a: number, e: number, z: number) => (i: number) => {
      const h = hour[i]!;
      return Number.isNaN(h) ? -1 : p.indexOf(night && (h < a || h >= z) ? 3 : h < 12 ? 0 : eve && h >= e ? 2 : 1);
    };
  return (
    night
      ? [
          [6, 18, 22, 1],
          [5, 17, 21, 0.7],
          [6, 18, 24, 0.5],
          [6, 17, 22, 0.5],
        ]
      : eve
        ? [
            [0, 17, 24, 1],
            [0, 18, 24, 1],
          ]
        : [[0, 24, 24, 1]]
  ).map(([a, e, z, w]) => ({ to: go(a!, e!, z!), how: `by part of the day${eve ? `, evening from ${e}:00` : ""}`, w: w! }));
}
/** The hours a column's cells give, read once however many graphs ask. */
const CLOCKS = new WeakMap<Col, Float64Array | undefined>();
/** What a column says about when: whole days since 1970, and hours of the day. A date typed with a time beside it has both. */
function whens(t: Table, told: number | undefined): { c: Col; day?: Float64Array; hour?: Float64Array }[] {
  return t.cols.flatMap((c): { c: Col; day?: Float64Array; hour?: Float64Array }[] => {
    if (c.made || c.raw.length !== t.n || (c.type === "order" && c.levels)) return [];
    const full = c.raw.filter((r) => !isGap(r)),
      some = full.slice(0, 40),
      clock = (): Float64Array | undefined => {
        if (CLOCKS.has(c)) return CLOCKS.get(c);
        let out: Float64Array | undefined;
        if (some.filter((r) => hourOf(r) !== null).length >= some.length * 0.8) {
          const v = Float64Array.from(c.raw, (r) => hourOf(r) ?? NaN);
          if (v.filter((x) => !Number.isNaN(x)).length >= full.length * 0.8) out = v;
        }
        CLOCKS.set(c, out);
        return out;
      };
    if (c.type === "date" && c.num) {
      const fine = c.grain === "day" || c.grain === "time",
        hour = fine ? clock() : undefined;
      return [{ c, day: c.num, ...(hour ? { hour } : {}) }];
    }
    if (c.type === "number" || c.type === "order" || c.num)
      return c.num && /\bhours?\b|\bhr\b/i.test(c.name) && c.num.every((v) => Number.isNaN(v) || (v >= 0 && v < 24 && v % 1 === 0))
        ? [{ c, hour: c.num }]
        : [];
    if (full.length < 4) return [];
    const hour = clock();
    if (hour) return [{ c, hour }];
    // "3 Mar" and "Mon 3/3": days with the year left off, which goes up by one where the months start again.
    // The year is the last one whose weekdays fit the cells, or the one the write-up or the file's name gives.
    const wdOf = (q: string) => WEEK.indexOf(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/i.exec(q)?.[1]?.toLowerCase() ?? "");
    let y = 0,
      was = -1;
    const bare = new RegExp(
        `^(?:[a-z]{3,9}\\.?,?\\s+)?(?:(\\d{1,2})(?:st|nd|rd|th)?[\\s-]+(${MONTH})|(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?|(\\d{1,2})/(\\d{1,2}))$`,
        "i",
      ),
      read = (r: string): number => {
        const q = squash(r),
          m = bare.exec(q);
        if (!m) return NaN;
        const d = Number(m[1] ?? m[4] ?? m[5]),
          mo = m[6] ? Number(m[6]) - 1 : monthOf((m[2] ?? m[3])!);
        if (mo < 0 || mo > 11) return NaN;
        if (!y) {
          const w = wdOf(q);
          y = told ?? 2001;
          if (w >= 0)
            for (let x = (told ?? 2027) + 1, k = 0; k < 12; k++)
              if (dow(dayNumber(x - k, mo, d) ?? 0) === w && (told === undefined || x - k <= told + 1)) {
                y = x - k;
                break;
              }
        }
        if (was >= 0 && mo < was - 6) y++;
        was = mo;
        return dayNumber(y, mo, d) ?? NaN;
      };
    if (some.filter((r) => bare.test(squash(r))).length < some.length * 0.8) return [];
    return [{ c, day: Float64Array.from(c.raw, read) }];
  });
}
const same = (a: Int16Array, b: Int16Array) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};
/**
 * The rows sorted under names that are stretches of time: "06:00", "Monday", "Week 3", "Spring term". Each reading of the
 * names is a column made for the search, and carries its odds, so that several ways to cut the day cost what they are worth.
 */
export function stretchedTimes(t: Table, names: string[], said: string, all: Sentence[]): Col[] {
  if (
    names.length < 2 ||
    names.length > 60 ||
    t.n > 60_000 ||
    !names.every((n) =>
      /\d|mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|autumn|fall|spring|summer|michaelmas|lent|hilary|epiphany|trinity|easter|morning|noon|evening|night|[ap]\.?m/i.test(
        n,
      ),
    )
  )
    return [];
  const out: Col[] = [];
  const texts = [t.from.file, ...all.map((s) => s.text)],
    years = texts.flatMap((s) => [...s.matchAll(/(?<!\d)(20[0-3]\d)(?!\d)/g)].map((m) => Number(m[1]))),
    told = years.length ? years.sort((a, b) => years.filter((q) => q === b).length - years.filter((q) => q === a).length)[0] : undefined;
  for (const { c, day, hour } of whens(t, told).slice(0, 6)) {
    const ways = [...(hour ? [...byHour(names, hour, said), ...byPart(names, hour)] : []), ...(day ? byDay(names, day, said, all) : [])],
      got: Int16Array[] = [];
    for (const { to, how, w } of ways) {
      const lv = new Int16Array(t.n),
        n = new Int32Array(names.length);
      let gaps = 0;
      for (let i = 0; i < t.n; i++) {
        const j = to(i);
        lv[i] = j;
        if (j >= 0) n[j]!++;
        else gaps++;
      }
      if (n.some((v) => !v) || got.some((q) => same(q, lv))) continue;
      got.push(lv);
      out.push({
        name: `${plainName(c.name)}, ${how}`,
        short: plainName(c.name),
        type: "group",
        dp: 0,
        raw: [],
        levels: names,
        lv,
        gaps,
        made: `"${c.name}" ${how}`,
        odds: w,
      });
    }
  }
  return out;
}
