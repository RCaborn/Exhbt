import { cap, has, headed, kept, low, namer, numbers, sayCol, squash } from "./kit";
import { classOf, systemIn, textureIn, toBorder, type System } from "./texture";
import type { Material, Table } from "./types";

/** Three parts of one whole, however a table holds them: a column each, a row for each part of each case, or the parts down the side and the cases along the top. */
export type Case = { name: string; v: [number, number, number]; words: string[]; is: string };
export type Three = {
  /** What the parts are called, "clay", in the order of the file. */ parts: [string, string, string];
  /** Where the parts stand in the table, for the offer. */ from: Record<string, string>;
  cases: Case[];
  dp: number;
  /** What each case may be grouped by: the column and its words, in order. */ by: { name: string; levels: string[] }[];
  /** Names whose three parts don't make a whole. */ gone: { name: string; sum: number }[];
  /** They were amounts, and are drawn as shares of their own total. */ worked: boolean;
  /** The file's rows have names of their own. */ named: boolean;
};
type Col = Table["cols"][number];
const PCT =
  /\s*(?:\(\s*%\s*\)|\[\s*%\s*\]|%|\bper ?cent(?:age)?s?\b|\bpct\b|\bproportions?\b|\bfractions?\b|\bshares?\b|\bcontents?\b)\s*(?:of\b)?\s*/gi;
/** "Sand %", "pct_clay" and "Clay content (%)" are sand and clay. */
export const partName = (s: string, text = ""): string =>
  plain(
    squash(
      s
        .replace(/_/g, " ")
        .replace(PCT, " ")
        .replace(/\([^)]*\)/g, " ")
        .replace(/^[\s,:-]+|[\s,:-]+$/g, " "),
    ),
    text,
  ) || squash(s);
/** "Quartz" is quartz in a sentence, and a party keeps its capital: where another word of the name has one, or the write-up gives it one in mid sentence. */
const plain = (s: string, text: string): string => {
  const w = s.split(" ")[0]!;
  return /\s[A-Z][a-z]/.test(s) ||
    (new RegExp(`[a-z,] ${w.replace(/[^\w]/g, ".")}\\b`).test(text) && !new RegExp(`\\b${low(w).replace(/[^\w]/g, ".")}\\b`).test(text))
    ? s
    : low(s);
};
/** Answers that run from one end to the other are read along a line, and parts of time or of an amount left over are none of three equal things. */
/** A moment, or a unit of time with a number: "8am", "13:00", "Week 6", "2019". Three of those are three readings, never three parts of one thing. */
const MOMENT =
  /^(?:(?:at|by|in)\s+)?(?:\d{1,2}(?:[:.]\d{2})?\s?(?:am|pm|a\.m\.|p\.m\.)|\d{1,2}:\d{2}(?::\d{2})?|noon|midnight|midday|(?:morning|afternoon|evening|night)s?|(?:time|week|day|month|year|term|round|visit|wave|trial|test|reading|audit|quarter|q|t)\s?\d{1,4}|(?:1[5-9]|20)\d{2}(?:\s?[-\u2013\/]\s?\d{2,4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?s?)(?:\s+(?:count|cars|total|n))?$/i;
const RUN =
    /\b(?:(?:dis)?agree|neutral|neither|(?:dis)?satisfied|yes|no|don'?t know|unsure|not sure|maybe|low|medium|high|mild|moderate|severe|poor|good|never|sometimes|always|often|before|after|total|cumulative|passed|failed|error)\b/i,
  WHEN = /^(?:years?|dates?|months?|weeks?|days?|quarters?|decades?|time|hours?|census)$/i;
const SOIL = [/\bclay\b/i, /\bsand\b/i, /\bsilt\b/i];
/** Whole numbers each off by half miss a hundred by one and a half at most. More than two is no rounding. */
export const OFF = 2;
const near = (v: number[], all: number) => Math.abs(v[0]! + v[1]! + v[2]! - all) <= (OFF * all) / 100 + 1e-9;

/** The three columns that make a whole in nearly every row. More than one way to choose them is no way. */
function trio(t: Table, rows: number[]): { cols: Col[]; all: number | Col } | null {
  const C = numbers(t, 6)
      .filter((c) => !c.errorOf && !/\b(?:id|no|number|index|year|depth|lat\w*|lon\w*|total|sum)\b/i.test(c.name.replace(/_/g, " ")))
      .slice(0, 14),
    whole = headed(
      t.cols.filter((c) => c.num),
      /\b(?:total|sum|all|valid votes|n)\b/i,
    ),
    out: { cols: Col[]; all: number | Col }[] = [];
  const soil = SOIL.map((re) => C.filter((c) => re.test(c.name.replace(/_/g, " "))));
  const tries: Col[][] = soil.every((q) => q.length === 1)
    ? [C.filter((c) => soil.some((q) => q[0] === c))]
    : C.flatMap((a, i) => C.slice(i + 1).flatMap((b, j) => C.slice(i + j + 2).map((c) => [a, b, c])));
  for (const cols of tries) {
    const V = rows.filter((i) => cols.every((c) => has(c, i))).map((i) => cols.map((c) => c.num![i]!));
    if (V.length < 6 || V.length < rows.length * 0.7 || V.some((v) => v.some((x) => x < 0))) continue;
    const share = (ok: (v: number[], k: number) => boolean) => V.filter(ok).length / V.length,
      I = rows.filter((i) => cols.every((c) => has(c, i)));
    const all: number | Col | null =
      share((v) => near(v, 100)) >= 0.8
        ? 100
        : share((v) => near(v, 1)) >= 0.8
          ? 1
          : whole &&
              !cols.includes(whole) &&
              cols.every((c) => (c.unit ?? "") === (cols[0]!.unit ?? "")) &&
              share(
                (v, k) =>
                  has(whole, I[k]!) &&
                  whole.num![I[k]!]! > 0 &&
                  Math.abs(v[0]! + v[1]! + v[2]! - whole.num![I[k]!]!) <= Math.max(0.006 * whole.num![I[k]!]!, 1e-9),
              ) >= 0.9
            ? whole
            : soil.every((q) => q.length === 1) && cols.every((c) => c.unit && c.unit === cols[0]!.unit && c.unit !== "%")
              ? NaN
              : null;
    if (all === null) continue;
    // A part that is nearly always nothing leaves two, and two are one number. The same three everywhere say nothing of anybody.
    const sum = (v: number[]) => v[0]! + v[1]! + v[2]!;
    if (cols.some((_, k) => share((v) => v[k]! > 0.02 * sum(v)) < 0.35) || new Set(V.map((v) => v.join())).size < Math.min(5, V.length)) continue;
    out.push({ cols, all });
  }
  return out.length === 1 ? out[0]! : null;
}
/** Columns that sort the cases into two to six kinds, each with two or more. */
const kinds = (t: Table, rows: number[], not: readonly (Col | null | undefined)[]): Col[] =>
  t.cols.filter(
    (c) =>
      !c.made &&
      !not.includes(c) &&
      c.type === "group" &&
      !!c.lv &&
      !!c.levels &&
      c.levels.length > 1 &&
      c.levels.length < 7 &&
      c.levels.filter((_, k) => rows.filter((i) => c.lv![i] === k).length > 1).length > 1,
  );
const CLASS = /\b(?:textur\w*|class|soil type)\b/i;

export function find(t: Table, text = ""): Three | null {
  const rows = kept(t);
  if (WHEN.test(t.rowName) && !kinds(t, rows, []).length) return null;
  const wide = trio(t, rows);
  if (wide) return fromWide(t, rows, wide, text);
  return rows.length === 3 ? fromAcross(t, rows, text) : fromLong(t, rows, text);
}
function done(q: Omit<Three, "gone" | "cases"> & { cases: (Case & { sum: number; all: number })[] }): Three | null {
  if (new Set(q.parts.map((p) => p.toLowerCase())).size < 3 || q.parts.filter((p) => RUN.test(p) || MOMENT.test(p.trim())).length > 1) return null;
  const bad = q.cases.filter((c) => !(c.sum > 0) || Math.abs(c.sum - c.all) > (OFF * c.all) / 100 + 1e-9),
    cases = q.cases.filter((c) => !bad.includes(c));
  return cases.length < 6
    ? null
    : { ...q, gone: bad.map((c) => ({ name: c.name, sum: (c.sum * 100) / c.all })), cases: cases.map(({ sum: _s, all: _a, ...c }) => c) };
}
function fromWide(t: Table, rows: number[], { cols, all }: { cols: Col[]; all: number | Col }, text: string): Three | null {
  const name = namer(t) ?? t.cols.find((c) => c.type === "label" && !c.made) ?? null,
    cls = headed(
      t.cols.filter((c) => !!c.lv || c.type === "label"),
      CLASS,
      [name],
    ),
    soil = !!cls && SOIL.every((re) => cols.some((c) => re.test(c.name.replace(/_/g, " ")))),
    by = kinds(t, rows, [...cols, name, ...(soil ? [cls] : [])]),
    pct = typeof all === "number" && !Number.isNaN(all),
    k = all === 1 ? 100 : 1,
    one = cap(sayCol(t, t.rowName));
  const said = (c: Col, i: number) => (c.levels && c.lv ? (c.levels[c.lv[i]!] ?? "") : squash(c.raw[i] ?? "")),
    V = rows.filter((i) => cols.every((c) => has(c, i)));
  const cases = V.map((i) => {
    const v = cols.map((c) => c.num![i]!),
      sum = v[0]! + v[1]! + v[2]!,
      f = pct ? k : 100 / (sum || 1);
    return {
      name: (name && said(name, i)) || `${/^(?:row|name|id)$/i.test(one) ? "Row" : one} ${i + 1}`,
      v: v.map((x) => x * f) as Case["v"],
      words: by.map((c) => said(c, i)),
      is: cls ? said(cls, i) : "",
      sum: pct ? sum : 1,
      all: pct ? (all as number) : 1,
    };
  });
  return done({
    parts: cols.map((c) => partName(c.say ?? c.name, text)) as Three["parts"],
    from: { a: cols[0]!.name, b: cols[1]!.name, c: cols[2]!.name, ...(name ? { name: name.name } : {}) },
    cases,
    dp: pct ? Math.max(0, Math.min(1, Math.max(...cols.map((c) => c.dp)) - (all === 1 ? 2 : 0))) : 1,
    by: by.map((c) => ({ name: sayCol(t, c.name), levels: [...c.levels!] })),
    worked: !pct,
    named: !!name,
  });
}
/** A row for each part of each case: "T1, Sand, 63". */
function fromLong(t: Table, rows: number[], text: string): Three | null {
  if (rows.length < 18 || rows.length % 3 > rows.length * 0.1) return null;
  const word = (c: Col, i: number) => (c.levels && c.lv ? (c.levels[c.lv[i]!] ?? "") : squash(c.raw[i] ?? ""));
  const C = t.cols.filter((c) => !c.made),
    part = C.find(
      (c) =>
        c.type === "group" &&
        c.levels?.length === 3 &&
        c.levels.every((_, k) => Math.abs(rows.filter((i) => c.lv![i] === k).length - rows.length / 3) <= rows.length * 0.05),
    );
  if (!part) return null;
  for (const id of C.filter(
    (c) =>
      c !== part && new Set(rows.map((i) => word(c, i))).size >= rows.length / 3 - 1 && new Set(rows.map((i) => word(c, i))).size <= rows.length / 2,
  ))
    for (const val of numbers(t, 18).filter((c) => c !== id && c !== part)) {
      const by = new Map<string, (number | undefined)[]>(),
        first = new Map<string, number>();
      let twice = false;
      for (const i of rows) {
        const w = word(id, i),
          k = part.lv![i]!;
        if (!w || k < 0 || !has(val, i)) continue;
        const q = by.get(w) ?? [];
        if (q[k] !== undefined) twice = true;
        q[k] = val.num![i]!;
        by.set(w, q);
        if (!first.has(w)) first.set(w, i);
      }
      if (twice) continue;
      const L = [...by].filter(([, v]) => [0, 1, 2].every((k) => v[k] !== undefined)) as [string, number[]][],
        all = L.filter(([, v]) => near(v, 100)).length >= L.length * 0.8 ? 100 : L.filter(([, v]) => near(v, 1)).length >= L.length * 0.8 ? 1 : 0;
      if (L.length < 6 || !all || new Set(L.map(([, v]) => v.join())).size < 5) continue;
      const K = kinds(t, rows, [part, id, val]).filter((c) =>
          L.every(([w]) => rows.filter((i) => word(id, i) === w).every((i) => c.lv![i] === c.lv![first.get(w)!])),
        ),
        k = 100 / all,
        name = /^\d+$/.test(L[0]![0]) ? (w: string) => `${cap(sayCol(t, id.name))} ${w}` : (w: string) => w;
      return done({
        parts: part.levels!.map((w) => partName(w, text)) as Three["parts"],
        from: { part: part.name, share: val.name, name: id.name },
        cases: L.map(([w, v]) => ({
          name: name(w),
          v: v.map((x) => x * k) as Case["v"],
          words: K.map((c) => word(c, first.get(w)!)),
          is: "",
          sum: v[0]! + v[1]! + v[2]!,
          all,
        })),
        dp: Math.max(0, Math.min(1, val.dp - (all === 1 ? 2 : 0))),
        by: K.map((c) => ({ name: sayCol(t, c.name), levels: [...c.levels!] })),
        worked: false,
        named: true,
      });
    }
  return null;
}
/** The three parts down the side, a column for each case. */
function fromAcross(t: Table, rows: number[], text: string): Three | null {
  const name = namer(t),
    C = numbers(t, 3);
  if (!name || C.length < 6) return null;
  const V = C.map((c) => rows.map((i) => c.num![i]!)),
    all = V.filter((v) => near(v, 100)).length >= C.length * 0.8 ? 100 : V.filter((v) => near(v, 1)).length >= C.length * 0.8 ? 1 : 0;
  if (!all || new Set(V.map((v) => v.join())).size < 5) return null;
  return done({
    parts: rows.map((i) => partName(name.raw[i]!, text)) as Three["parts"],
    from: { part: name.name },
    cases: C.map((c, k) => ({
      name: c.name,
      v: V[k]!.map((x) => (x * 100) / all) as Case["v"],
      words: [],
      is: "",
      sum: V[k]!.reduce((a, b) => a + b, 0),
      all,
    })),
    dp: Math.max(0, Math.min(1, Math.max(...C.map((c) => c.dp)) - (all === 1 ? 2 : 0))),
    by: [],
    worked: false,
    named: true,
  });
}

/** Which of the three is sand, silt and clay, where they are those. */
export const soilOf = (parts: readonly string[]): { sand: number; silt: number; clay: number } | null => {
  const at = (w: string) => {
      const k = parts.flatMap((p, i) => (new RegExp(`\\b${w}\\b`, "i").test(p) ? [i] : []));
      return k.length === 1 ? k[0]! : -1;
    },
    q = { sand: at("sand"), silt: at("silt"), clay: at("clay") };
  return new Set(Object.values(q)).size === 3 && Object.values(q).every((k) => k >= 0) ? q : null;
};
/**
 * The system the classes may be drawn from. The write-up has to name it, or the file's own classes have to fit one of the two and not the other. Where
 * the file's classes don't fit the named one, nobody can say what was done, so no classes are drawn.
 */
export function systemOf(f: Three, m: Material): System | null {
  const s = soilOf(f.parts);
  if (!s) return null;
  const said = systemIn(m.wrote ?? m.text),
    typed = f.cases.filter((c) => c.is),
    fits = (sys: System) =>
      typed.length >= 5 &&
      typed.every((c) => {
        const own = textureIn(sys, c.is),
          [sand, silt, clay] = [c.v[s.sand]!, c.v[s.silt]!, c.v[s.clay]!];
        return !!own && (own === classOf(sys, sand, silt, clay) || toBorder(sys, sand, silt, clay) < 1);
      });
  if (said) return typed.length < 5 || !typed.some((c) => textureIn(said, c.is)) || fits(said) ? said : null;
  const ok = (["ew", "usda"] as const).filter(fits);
  return ok.length === 1 ? ok[0]! : null;
}
