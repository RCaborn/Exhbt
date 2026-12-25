import { isUnit, normaliseUnit, plainName, squash } from "../num";
import { speaksOf, spoken } from "../forms/curve/shared";
import type { Material } from "../read-all";
import type { Reading, Shaped } from "../recast";
import type { Col, Table } from "../table";
import { at, heading, mean, middle, own, overSays, printed, text, tokens, wordsIn } from "./shared";

/**
 * Two files, or two sheets, under the same headings and with the same names down the side are one table measured twice: before and after, control and treated,
 * site A and site B, 2019 and 2024. What tells them apart stands in the lines over them, in the names of the sheets or in the names of the files. Each reading
 * is kept, and the two are drawn on one scale. It is made only where the write-up speaks of both and prints numbers that come out of both.
 */
const YEAR = /^(?:18|19|20)\d\d$/,
  FIRST = /^(?:before|pre|baseline|control|untreated|old|initial|start|first|without|unheated|dry|off|reference|standard)\b/i,
  EMPTY =
    /^(?:sheet|data|file|table|export(?:ed)?|copy|results?|readings?|final|draft|new|version|v|run|rep|repeat|batch|part|page|test|trial|set|book|untitled|csv|no)?[\s_-]*\d*$/i;
const bits = (s: string): string[] =>
  s
    .replace(/\.[A-Za-z0-9]{2,5}$/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Za-z])(\d{4})(?!\d)/g, "$1 $2")
    .split(/[\s_.,;:()[\]-]+/)
    .filter(Boolean);
/** What two names don't share: "after acoustic panels" and "before acoustic panels" are after and before. A lone letter keeps the word it stands with: "Site A". */
export function unlike(a: string, b: string): [string, string] | null {
  const A = bits(a),
    B = bits(b),
    low = (l: string[]) => l.map((w) => w.toLowerCase()),
    LA = low(A),
    LB = low(B);
  let i = 0;
  while (i < A.length && i < B.length && LA[i] === LB[i]) i++;
  let j = 0;
  while (j < A.length - i && j < B.length - i && LA[A.length - 1 - j] === LB[B.length - 1 - j]) j++;
  let p = A.slice(i, A.length - j),
    q = B.slice(i, B.length - j);
  if (!p.length || !q.length) {
    // "with panels" against "without panels" differ by a word on each side; "panels" against "no panels" by one alone.
    if (i && p.length + q.length) [p, q] = [A.slice(i - 1, A.length - j), B.slice(i - 1, B.length - j)];
    else if (j && p.length + q.length) [p, q] = [A.slice(i, A.length - j + 1), B.slice(i, B.length - j + 1)];
    else return null;
  }
  const short = (l: string[]) => l.length === 1 && (/^[A-Za-z]$/.test(l[0]!) || (/^\d{1,2}$/.test(l[0]!) && i > 0));
  if (short(p) && short(q) && i > 0) {
    // "Site A" is a name. "Run 1" is only a count of goes.
    p = [A[i - 1]!, ...p];
    q = [B[i - 1]!, ...q];
  }
  // "With" says nothing without the thing it was with.
  if (j && [p, q].some((l) => l.length === 1 && /^(?:with|without|no)$/i.test(l[0]!)) && !p.concat(q).includes(A[A.length - j]!)) {
    p = [...p, A[A.length - j]!];
    q = [...q, B[B.length - j]!];
  }
  const P = p.join(" "),
    Q = q.join(" ");
  return p.length > 4 || q.length > 4 || [P, Q].some((s) => (EMPTY.test(s) && !YEAR.test(s)) || /^\d+$/.test(s.replace(/\s/g, "")) !== YEAR.test(s))
    ? null
    : [P, Q];
}
/** How the write-up says such a name, or null where it never speaks of it: "pre" is "before" where it writes before. */
function saidAs(w: string, T: string): string | null {
  const try1 = (s: string): string | null => {
      const re = new RegExp(
        `(?<![\\w])${s
          .split(" ")
          .map((q) => q.replace(/[^\w]/g, "\\$&"))
          .join("[\\s_-]?")}(?:s|ed|d)?(?![\\w])`,
        "i",
      );
      return re.exec(T)?.[0] ?? null;
    },
    lower = w.toLowerCase(),
    other = /^(?:pre|baseline)$/.test(lower) ? "before" : /^post$/.test(lower) ? "after" : null,
    got =
      (other && try1(other)) ??
      try1(w) ??
      (w.includes(" ") && !/^\S+ \S$/.test(w)
        ? w
            .split(" ")
            .map(try1)
            .find((q) => q && q.length > 3)
        : null);
  return got ? squash(got) : null;
}
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** What the two tables are called, the first of them first: by the lines over them, then their sheets, then their files. */
export function called(a: Table, b: Table, T: string): [string, string] | null {
  const over = (t: Table) => [...(t.over ?? []), t.caption ?? ""].map(squash).filter(Boolean),
    A = over(a),
    B = over(b),
    pairs: [string, string][] = [
      ...A.flatMap((l, k): [string, string][] => (B[k] !== undefined && A.length === B.length && l !== B[k] ? [[l, B[k]!]] : [])),
      ...(a.from.part && b.from.part && a.from.part !== b.from.part ? [[a.from.part, b.from.part] as [string, string]] : []),
      ...(a.from.file !== b.from.file ? [[a.from.file.replace(/^.*\//, ""), b.from.file.replace(/^.*\//, "")] as [string, string]] : []),
    ];
  for (const [p, q] of pairs) {
    const d = unlike(p, q);
    if (!d) continue;
    const s = d.map((w) => saidAs(w, T));
    if (s[0] && s[1] && s[0].toLowerCase() !== s[1].toLowerCase())
      // A short code keeps its capitals, and a name the write-up begins a sentence with loses none.
      return [0, 1].map((k) => cap(/^(?:with|without|no) /i.test(d[k]!) ? d[k]!.toLowerCase() : s[k]!)) as [string, string];
  }
  return null;
}
const headOf = (c: Col, drop: readonly string[]): string =>
    tokens(c.name)
      .filter((w) => !drop.includes(w))
      .join(" "),
  keyIn = (s: string): string => {
    const q = squash(s).toLowerCase(),
      n = Number(q);
    return q && Number.isFinite(n) ? String(n) : q;
  };
/** "Position 1", "Position 2": goes at one reading. */
const stem = (c: Col): string =>
  wordsIn(c.name.replace(/\([^)]*\)/g, " "))
    .toLowerCase()
    .replace(/(?<=[a-z])[\s_.#-]*(?:\d{1,2}|(?<=\s)[a-f])$/, "")
    .trim();
export const values = (t: Table, not: readonly Col[]): Col[] =>
  t.cols.filter(
    (c) =>
      !c.made &&
      !not.includes(c) &&
      !!c.num &&
      !c.errorOf &&
      c.type !== "date" &&
      t.n - c.gaps >= t.n * 0.5 &&
      !/^(?:id|no\.?|#|index|row|n)$/i.test(plainName(c.name)),
  );
/** The columns that are goes at one reading, where all that was measured is that. */
export function goesOf(cs: readonly Col[]): { cols: Col[]; go: string } | null {
  const by = new Map<string, Col[]>();
  for (const c of cs) if (stem(c)) (by.get(stem(c)) ?? by.set(stem(c), []).get(stem(c))!).push(c);
  const [go, cols] = [...by].sort((a, b) => b[1].length - a[1].length)[0] ?? ["", []];
  return cols.length >= 2 &&
    cols.length === cs.length &&
    cs.every((c) => (c.unit ?? "") === (cs[0]!.unit ?? "")) &&
    cs.every((c) => stem(c) !== wordsIn(c.name).toLowerCase())
    ? { cols: [...cols], go }
    : null;
}
/** "Values in seconds", over a table. */
export function unitOver(t: Table): string | undefined {
  for (const l of [...(t.over ?? []), t.caption ?? ""]) {
    const q = /\b(?:values?|readings?|times?|all|figures?|numbers)\b[^.]{0,20}?\b(?:in|are)\s+([A-Za-z\u00b0%/\u00b5]{1,12})\b/i.exec(l);
    if (q && (isUnit(q[1]!) || UNITS[q[1]!.toLowerCase()])) return UNITS[q[1]!.toLowerCase()] ?? normaliseUnit(q[1]!);
  }
  return overSays(t).unit;
}
const UNITS: Record<string, string> = {
  seconds: "s",
  minutes: "min",
  hours: "h",
  metres: "m",
  grams: "g",
  kilograms: "kg",
  litres: "l",
  degrees: "\u00b0",
  percent: "%",
};

const GO = /^(?:go|goes|rep|repeat|replicate|run|trial|attempt|try|sample|position|core|day|test)(?:[\s_-]?(?:no\.?|number))?$/i;
/** 1, 2 and 3 over and over is which go a reading was, by the column's name or by nothing else being possible: every go as often as the next. */
const isGo = (c: Col, n: number): boolean => {
  const L = [...new Set(c.raw)];
  return (
    GO.test(squash(c.name)) ||
    (L.length >= 2 &&
      L.length <= 12 &&
      n % L.length === 0 &&
      L.every((_, i) => L.includes(String(i + 1)) && c.raw.filter((r) => r === String(i + 1)).length === n / L.length))
  );
};
/** Whether a column is the steps of a scale: every cell a number, whatever kind of column the reader took it for. */
const isScale = (c: Col): boolean =>
  c.type !== "date" &&
  c.raw.some(Boolean) &&
  c.raw.every((r) => !r || /^\s*-?\d+(?:\.\d+)?\s*$/.test(r)) &&
  !/^(?:id|no\.?|#|index|row|rank)$/i.test(plainName(c.name));
function pairUp(a: Table, b: Table, m: Material): Shaped | null {
  const T = text(m),
    names = called(a, b, T);
  if (!names) return null;
  const drop = names.flatMap((n) => tokens(n)),
    ca = a.cols.filter((c) => !c.made),
    cb = b.cols.filter((c) => !c.made),
    mate = (c: Col) => cb.find((d) => headOf(d, drop) === headOf(c, drop));
  if (ca.length < 2 || ca.length !== cb.length || !ca.every(mate)) return null;
  // The names down the side, or the steps of a scale: the first column whose values are the same in both.
  const set = (t: Table, c: Col) => new Set(c.raw.filter((r, i) => !!r && t.keep[i] !== 0).map(keyIn)),
    key = ca.find((c) => {
      const A = set(a, c),
        B = set(b, mate(c)!),
        same = [...A].filter((k) => B.has(k)).length;
      return (
        c.type !== "date" &&
        A.size >= 3 &&
        same >= Math.max(A.size, B.size) * 0.7 &&
        (A.size === a.n ||
          (isScale(c) && A.size >= 4) ||
          (A.size <= a.n / 2 && values(a, [c]).filter((v) => !isGo(v, a.n)).length === 1 && c.type !== "number"))
      );
    });
  if (!key) return null;
  const scale = isScale(key) && set(a, key).size >= 4,
    // The goes can stand under each other as well, "Go 1" and "Go 2" in a column beside the name.
    long = set(a, key).size <= a.n / 2,
    by = long
      ? ca.find(
          (c) =>
            c !== key && (!c.num || isGo(c, a.n)) && new Set(c.raw.map((r, i) => `${key.raw[i]}|${r}`)).size === a.n && new Set(c.raw).size <= 12,
        )
      : undefined,
    ys = values(a, by ? [key, by] : [key]),
    goes = goesOf(ys),
    said = [...ys].sort((p, q) => spoken(q, m) - spoken(p, m)),
    use = goes
      ? goes.cols
      : said
          .filter((c) => speaksOf(T, c))
          .slice(0, 1)
          .concat(ys.length === 1 && !speaksOf(T, ys[0]!) ? ys : []);
  if (!use.length || use.some((c) => !mate(c)!.num)) return null;
  const turn = (() => {
      const [p, q] = names;
      if (YEAR.test(p) && YEAR.test(q)) return Number(p) > Number(q);
      if (FIRST.test(p) !== FIRST.test(q)) return FIRST.test(q);
      const L = T.toLowerCase();
      return L.indexOf(q.toLowerCase()) < L.indexOf(p.toLowerCase());
    })(),
    sets = (turn ? [b, a] : [a, b]).map((t, k) => ({
      t,
      name: turn ? names[1 - k]! : names[k]!,
      key: t === a ? key : mate(key)!,
      cols: use.map((c) => (t === a ? c : mate(c)!)),
      by: by && (t === a ? by : mate(by)!),
    })),
    shared = (k: string) => sets.every((s) => s.key.raw.some((r) => keyIn(r) === k)),
    L = sets.flatMap((s) =>
      Array.from({ length: s.t.n }, (_, i) => i).flatMap((i) =>
        s.key.raw[i] && shared(keyIn(s.key.raw[i]!))
          ? s.cols.flatMap((c) => {
              const v = at(s.t, c, i);
              return v === null ? [] : [{ s: s.name, k: s.key.raw[i]!, v, from: s.by ? s.by.raw[i]! : wordsIn(c.name), raw: c.raw[i]! }];
            })
          : [],
      ),
    );
  // Both files have to give back what the write-up prints.
  const hits = sets.map((s) => {
    const mine = L.filter((q) => q.s === s.name),
      cells = [...new Set(mine.map((q) => q.k)).values()].map((k) => mine.filter((q) => q.k === k).map((q) => q.v)),
      all = mine.map((q) => q.v);
    return [...cells, all].filter((v) => v.length && [mean(v), middle(v)].some((x) => printed(m, x))).length;
  });
  if (hits.some((n) => !n) || hits[0]! + hits[1]! < 3) return null;
  const unit = use[0]!.unit ?? unitOver(a),
    thing = goes
      ? "Reading"
      : squash(
          headOf(use[0]!, drop)
            .replace(new RegExp(`(?:^|\\s)${(unit ?? "~").replace(/[^\w]/g, "\\$&")}$`, "i"), "")
            .replace(/[()]/g, " "),
        ),
    generic = !goes && /^(?:reading|value|result|score|measurement)$/i.test(thing),
    y = `${cap(thing) || "Reading"}${unit ? ` (${unit})` : ""}`,
    x = heading(key),
    each = goes
      ? `${goes.cols.length} readings, ${goes.cols
          .map((c) => wordsIn(c.name).toLowerCase())
          .join(", ")
          .replace(/, ([^,]*)$/, " and $1")}`
      : "",
    notes = [
      `${sets[0]!.name} is ${sets[0]!.t.from.part && sets[0]!.t.from.file === sets[1]!.t.from.file ? `the sheet ${sets[0]!.t.from.part}` : sets[0]!.t.from.file}, and ${sets[1]!.name.toLowerCase()} is ${sets[1]!.t.from.part && sets[0]!.t.from.file === sets[1]!.t.from.file ? `the sheet ${sets[1]!.t.from.part}` : sets[1]!.t.from.file}.`,
      ...(each ? [`Each place along the bottom has ${each}.`] : []),
    ],
    base = { from: sets[1]!.t, also: [sets[0]!.t], rowName: "reading", instead: ["agree" as const] };
  if (scale && L.length >= 8)
    return {
      ...base,
      head: ["Set", ...(goes || by ? ["From"] : []), x, y],
      rows: L.map((q) => [q.s, ...(goes || by ? [q.from] : []), q.k, q.raw]),
      notes,
      offers: [
        {
          form: "curve",
          parts: { x, y, name: "Set", ...(goes || by ? { from: "From" } : {}) },
          set: { kind: "line", ...(goes || generic ? { say: true } : {}), now: sets[1]!.name },
          says: `${goes ? "every reading" : thing.toLowerCase()} along ${wordsIn(key.name.replace(/\([^)]*\)/g, "")).toLowerCase()}, ${sets[0]!.name.toLowerCase()} and ${sets[1]!.name.toLowerCase()}, a line for each`,
        },
      ],
    };
  // Names down the side, each read a few times in both files: a lane for each, one over the other.
  if ((goes || long) && !scale && set(a, key).size <= 12)
    return {
      ...base,
      head: [x, "Version", y],
      rows: L.map((q) => [q.k, q.s, q.raw]),
      notes: [notes[0]!],
      offers: [
        {
          form: "boxes",
          parts: { name: x, v: y, set: "Version" },
          set: { way: "each" },
          says: `every reading for each ${wordsIn(key.name).toLowerCase()}, ${sets[0]!.name.toLowerCase()} against ${sets[1]!.name.toLowerCase()}`,
        },
      ],
    };
  return null;
}
export const versions: Reading = (m) => {
  const T = own(m).filter((t) => t.from.kind !== "doc-table" && t.n >= 3 && t.n <= 3000),
    out: Shaped[] = [],
    used = new Set<Table>();
  if (T.length > 12) return [];
  for (const a of T)
    for (const b of T.slice(T.indexOf(a) + 1)) {
      if (used.has(a) || used.has(b)) continue;
      const got = pairUp(a, b, m);
      if (got) {
        out.push(got);
        used.add(a);
        used.add(b);
      }
    }
  return out;
};
