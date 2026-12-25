import { isGap, squash } from "./num";
import type { Copied } from "./plan";
import type { Material } from "./read-all";
import { stacked } from "./reworked";
import type { Col, Table } from "./table";

/**
 * Wide sheets laid out long, only to look behind a write-up's numbers. A person who reads something three times types the
 * readings across the page ("Swatch A, Swatch B, Swatch C"; "Position 1" to "Position 3"; "IMP_SIGN" beside "PERF_SIGN"), and their
 * averages are of all of those together. Nothing here changes the person's own tables, and nothing is taken unless the
 * write-up's numbers come back from it (behind.ts judges that).
 */

/* ---------------- columns that go together ---------------- */

export type Family = {
  /** What they are readings of: "Swatch", "Grid line E_in". */ stem: string;
  cols: Col[];
  /** What tells each from the next: "A", "2", "SIGN". */ which: string[];
  /** Told apart by a letter or a number alone: readings of one thing over again. */ again: boolean;
};
const pieces = (name: string): string[] =>
    squash(name.replace(/\([^)]*\)|\[[^\]]*\]/g, " "))
      .replace(/([A-Za-z])(\d)/g, "$1 $2")
      .split(/[\s_.\-]+/)
      .filter(Boolean),
  INDEX = /^(?:[A-Za-z]|\d{1,3}|i{1,3}|iv|v)$/;
/** Two readings either side of a step, "3-4", stand half way between: people score by eye that way. */
const HALF = /^(\d+(?:\.\d+)?)\s*[-\u2013\/]\s*(\d+(?:\.\d+)?)$/;
/** The numbers of a column, with "3-4" read as three and a half where the rest are numbers. Null when it holds none, or words. */
function read(c: Col, n: number): Float64Array | null {
  if (c.made || c.type === "date" || c.type === "order" || c.errorOf) return null;
  const typed = c.raw.length === n ? c.raw : null,
    halves = typed ? typed.some((r) => HALF.test(r.trim())) : false;
  if (!halves) return c.num ?? null;
  const v = Float64Array.from(typed!, (r) => {
      const s = r.trim(),
        h = HALF.exec(s);
      if (h) {
        const a = Number(h[1]),
          b = Number(h[2]);
        return b > a && b - a <= 1 ? (a + b) / 2 : NaN;
      }
      return s && !isGap(s) ? Number(s) : NaN;
    }),
    full = typed!.filter((r) => r.trim() && !isGap(r)).length;
  return [...v].filter((x) => !Number.isNaN(x)).length === full && full > 0 ? v : null;
}
/** "99" down columns of answers from 1 to 5 stands for no answer. The averages come back only without it, so nothing has to be guessed. */
function unanswered(cols: Col[]): Col[] {
  const seen = new Set<number>();
  for (const c of cols)
    for (const v of c.num!) {
      if (!Number.isNaN(v)) seen.add(v);
      if (seen.size > 24) return cols;
    }
  const v = [...seen].sort((a, b) => a - b),
    code = (x: number) => /^-?(?:9{1,3}|8{2,3}|9[78])$/.test(String(x)),
    said = v.filter((x) => !code(x)),
    top = said.at(-1) ?? 0,
    odd = v.filter((x) => code(x) && (x < 0 ? (said[0] ?? 0) >= 0 : x > top * 1.5 && top <= 10));
  if (!odd.length || said.length < 3) return cols;
  return cols.map((c) => ({ ...c, num: Float64Array.from(c.num!, (x) => (odd.includes(x) ? NaN : x)) }));
}
/** Every set of columns whose names differ in one word alone. */
export function families(t: Table): Family[] {
  const all = t.cols.flatMap((c) => {
      const v = read(c, t.n),
        p = pieces(c.name);
      return v && p.length > 1 ? [{ c: c.num === v ? c : { ...c, num: v }, p }] : [];
    }),
    out = new Map<string, Family>();
  if (all.length < 2 || all.length > 80) return [];
  for (const { c, p } of all)
    for (let k = 0; k < p.length; k++) {
      const key = `${p.length}|${k}|${p
          .filter((_, i) => i !== k)
          .join(" ")
          .toLowerCase()}|${c.unit ?? ""}`,
        f = out.get(key) ?? out.set(key, { stem: p.filter((_, i) => i !== k).join(" "), cols: [], which: [], again: false }).get(key)!;
      f.cols.push(c);
      f.which.push(p[k]!);
    }
  return [...out.values()]
    .filter((f) => f.cols.length > 1 && f.cols.length <= 40 && new Set(f.which.map((w) => w.toLowerCase())).size === f.which.length)
    .map((f) => ({ ...f, cols: unanswered(f.cols), again: f.which.every((w) => INDEX.test(w)) }));
}

/* ---------------- laid out long ---------------- */

const gapsIn = (v: ArrayLike<number>) => {
    let n = 0;
    for (let i = 0; i < v.length; i++) if (Number.isNaN(v[i]!)) n++;
    return n;
  },
  exact = (v: number) => (Number.isFinite(v) ? Number(v.toPrecision(12)) : NaN);
const numberCol = (name: string, num: Float64Array, dp: number, unit: string | undefined, made: string): Col => ({
  name,
  short: name,
  type: "number",
  ...(unit ? { unit } : {}),
  dp,
  raw: [],
  num,
  gaps: gapsIn(num),
  made,
});
/** The columns that say which row of the sheet a reading came from, each said again for every column that is laid out. */
function again(t: Table, k: number, not: Col[]): Col[] {
  const names = new Set(not.map((c) => c.name)),
    n = t.n;
  return t.cols
    .filter((c) => !names.has(c.name) && c.type !== "other")
    .map((c) => ({
      ...c,
      raw: c.raw.length ? Array.from({ length: n * k }, (_, i) => c.raw[i % n]!) : [],
      ...(c.num ? { num: Float64Array.from({ length: n * k }, (_, i) => c.num![i % n]!) } : {}),
      ...(c.lv ? { lv: Int16Array.from({ length: n * k }, (_, i) => c.lv![i % n]!) } : {}),
      gaps: c.gaps * k,
    }));
}
const long = (t: Table, id: string, k: number, cols: Col[]): Table => ({
  ...t,
  id: `${t.id}:${id}`,
  n: t.n * k,
  cols,
  left: [],
  keep: Uint8Array.from({ length: t.n * k }, (_, i) => t.keep[i % t.n]!),
  holds: undefined,
  made: true,
  turnedInto: undefined,
  foldedInto: undefined,
});
const free = (cols: Col[], name: string): string => {
  let s = name;
  for (let k = 2; cols.some((c) => c.name.toLowerCase() === s.toLowerCase()); k++) s = `${name} ${k}`;
  return s;
};
const MOST = 60_000;
/** The readings of one family, one under the other, with what tells them apart in a column of its own; and the same as a share of a column that stands beside them all, where the write-up speaks of a percentage or a ratio. */
function laidLong(t: Table, f: Family, share: boolean): Table[] {
  const k = f.cols.length,
    n = t.n;
  if (n * k > MOST || n * k < 4) return [];
  const base = again(t, k, f.cols),
    which: Col = {
      name: free(base, f.stem.length > 1 ? f.stem : "Which"),
      short: f.stem,
      type: "group",
      dp: 0,
      raw: [],
      levels: f.which,
      lv: Int16Array.from({ length: n * k }, (_, i) => Math.floor(i / n)),
      gaps: 0,
      made: `which of ${f.cols.length} columns each reading came from`,
    };
  const v = Float64Array.from({ length: n * k }, (_, i) => f.cols[Math.floor(i / n)]!.num![i % n]!),
    dp = Math.max(...f.cols.map((c) => c.dp)),
    y = free([...base, which], "Reading"),
    how = `every reading of ${f.cols
      .map((c) => `"${c.name}"`)
      .slice(0, 3)
      .join(", ")}${k > 3 ? " and the rest" : ""}`,
    out = [long(t, f.stem, k, [...base, which, numberCol(y, v, dp, f.cols[0]!.unit, how)])];
  // Each reading indoors over the one outside, taken at the same moment.
  if (share)
    for (const c of t.cols) {
      if (
        out.length > 3 ||
        f.cols.some((q) => q.name === c.name) ||
        !c.num ||
        c.made ||
        c.type === "date" ||
        c.type === "order" ||
        (c.type === "group" && c.levels && c.levels.length < 4)
      )
        continue;
      if ([...c.num].some((q) => q <= 0)) continue;
      out.push(
        long(t, `${f.stem} over ${c.name}`, k, [
          ...base,
          which,
          numberCol(
            free([...base, which], `${f.stem} as a share of ${c.name}`),
            v.map((q, i) => exact((100 * q) / c.num![i % n]!)),
            Math.max(1, dp),
            "%",
            `each reading over "${c.name}" on its own row, as a percentage`,
          ),
        ]),
      );
    }
  return out;
}
/** Two or more measures of the same list of things: "IMP_SIGN, IMP_TOIL…" beside "PERF_SIGN, PERF_TOIL…". One row for each thing and each person, a column for each measure. */
function sideBySide(t: Table, fs: Family[]): Table[] {
  const sets = new Map<string, Family[]>(),
    key = (f: Family) =>
      f.which
        .map((w) => w.toLowerCase())
        .sort()
        .join("|");
  for (const f of fs) if (f.cols.length > 1) (sets.get(key(f)) ?? sets.set(key(f), []).get(key(f))!).push(f);
  return [...sets.values()]
    .filter((l) => l.length > 1 && l.length <= 6 && l[0]!.cols.length >= l.length && l[0]!.cols.length * t.n <= MOST)
    .slice(0, 2)
    .map((l) => {
      const which = l[0]!.which,
        k = which.length,
        n = t.n,
        base = again(
          t,
          k,
          l.flatMap((f) => f.cols),
        ),
        thing: Col = {
          name: free(base, "Thing"),
          short: "Thing",
          type: "group",
          dp: 0,
          raw: [],
          levels: which,
          lv: Int16Array.from({ length: n * k }, (_, i) => Math.floor(i / n)),
          gaps: 0,
          made: "what each reading is of, from the headings",
        };
      return long(t, l.map((f) => f.stem).join("+"), k, [
        ...base,
        thing,
        ...l.map((f) => {
          const at = which.map((w) => f.cols[f.which.findIndex((q) => q.toLowerCase() === w.toLowerCase())]!);
          return numberCol(
            f.stem,
            Float64Array.from({ length: n * k }, (_, i) => at[Math.floor(i / n)]!.num![i % n]!),
            Math.max(...at.map((c) => c.dp)),
            at[0]!.unit,
            `the columns headed "${f.stem}"`,
          );
        }),
      ]);
    });
}
/** A score made of several answers: the average of a person's own, of as many as they gave. */
function averagedAcross(t: Table, fs: Family[]): Table | null {
  const made = fs
    .filter((f) => f.again && f.cols.length <= 12)
    .slice(0, 4)
    .map((f) =>
      numberCol(
        free(t.cols, `Average of ${f.cols[0]!.name} to ${f.cols.at(-1)!.name}`),
        Float64Array.from({ length: t.n }, (_, i) => {
          const v = f.cols.map((c) => c.num![i]!).filter((x) => !Number.isNaN(x));
          return v.length ? exact(v.reduce((a, x) => a + x, 0) / v.length) : NaN;
        }),
        Math.min(2, Math.max(...f.cols.map((c) => c.dp)) + 2),
        f.cols[0]!.unit,
        `the average of ${f.cols.map((c) => `"${c.name}"`).join(", ")} for each ${t.rowName}`,
      ),
    );
  if (!made.length) return null;
  const names = new Set(fs.filter((f) => f.again).flatMap((f) => f.cols.map((c) => c.name)));
  return { ...t, id: `${t.id}:averaged`, cols: [...t.cols.filter((c) => !names.has(c.name)), ...made], made: true, holds: undefined };
}

/** Every such table for these copied numbers, the likeliest first. */
export function melted(p: Copied, m: Material): Table[] {
  const own = m.tables.filter((t) => !t.made && !t.summary && t.n >= 2 && t.from.kind !== "doc-table"),
    share = p.unit === "%" || /\b(?:ratio|share|per ?cent|factor|percentage)\b/i.test(p.measure),
    out: Table[] = [];
  for (const t of [...own, ...stacked(own)]) {
    const fs = families(t);
    if (!fs.length) continue;
    const one = averagedAcross(t, fs);
    if (one) out.push(one);
    out.push(...sideBySide(t, fs));
    for (const f of fs.filter((q) => q.again || !fs.some((o) => o !== q && o.again)).slice(0, 6)) out.push(...laidLong(t, f, share));
  }
  return out.slice(0, 16);
}
