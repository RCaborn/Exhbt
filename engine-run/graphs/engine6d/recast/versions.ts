import { isUnit, normaliseUnit, plainName, squash } from "../num";
import { agrees, saysOf, speaksOf, spoken } from "../forms/curve/shared";
import type { Material } from "../read-all";
import type { Reading, Shaped } from "../recast";
import type { Col, Table } from "../table";
import { at, heading, mean, middle, own, overSays, text, tokens, wordsIn } from "./shared";

/**
 * Two files, or two sheets, under the same headings and with the same names down the side are one table measured twice: before and after, control and treated,
 * site A and site B, 2019 and 2024. What tells them apart stands in the lines over them, in the names of the sheets or in the names of the files. Each reading
 * is kept, and the two are drawn on one scale. It is made only where the write-up speaks of both and prints numbers that come out of both.
 */
const YEAR = /^(?:18|19|20)\d\d$/,
  FIRST = /^(?:before|pre|baseline|control|untreated|old|initial|start|first|without|no|unheated|dry|off|reference|standard)\b/i,
  EMPTY =
    /^(?:sheet|data|file|table|export(?:ed)?|copy|results?|readings?|final|draft|new|version|v|run|rep|repeat|batch|part|page|test|trial|set|book|untitled|csv|no)?[\s_-]*\d*$/i;
const bits = (s: string): string[] =>
  s
    .replace(/\.[A-Za-z0-9]{2,5}$/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Za-z])(\d{4})(?!\d)/g, "$1 $2")
    .split(/[\s_.,;:()[\]-]+/)
    .filter(Boolean);
/** What two names don't share: "after the mulch" and "before the mulch" are after and before. A lone letter keeps the word it stands with: "Site A". */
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
    // "with a rib" against "without a rib" differ by a word on each side; "rib" against "no rib" by one alone.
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
    // The very word before its plural: "no guard" and "guard", where the write-up also asks if guards help.
    exact = new RegExp(`(?<![\\w])${w.replace(/[^\w ]/g, "\\$&")}(?![\\w])`, "i").exec(T)?.[0],
    lower = w.toLowerCase(),
    other = /^(?:pre|baseline)$/.test(lower) ? "before" : /^post$/.test(lower) ? "after" : null,
    got =
      (other && try1(other)) ??
      exact ??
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
const DAY = /^(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?$/i;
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
  // Mornings by name and goes by a lone letter or number are goes too, where nothing else was measured.
  const bare = cs.map((c) => wordsIn(c.name.replace(/\([^)]*\)/g, " ")));
  if (
    cs.length >= 2 &&
    [DAY, /^(?:[A-H]|\d{1,2})$/].some((q) => bare.every((w) => q.test(w))) &&
    cs.every((c) => (c.unit ?? "") === (cs[0]!.unit ?? ""))
  )
    return { cols: [...cs], go: "" };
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
const alike = (a?: string, b?: string): boolean => !a || !b || normaliseUnit(a).toLowerCase() === normaliseUnit(b).toLowerCase();
/** Every table that goes with the first, each under a name of its own: before, after, and six weeks later. */
function pairUp(ts: readonly Table[], names: readonly string[], m: Material): Shaped | null {
  const T = text(m),
    a = ts[0]!,
    others = ts.slice(1),
    drop = names.flatMap((n) => tokens(n)),
    ca = a.cols.filter((c) => !c.made),
    mateIn = (t: Table, c: Col) => t.cols.find((d) => !d.made && headOf(d, drop) === headOf(c, drop));
  if (ca.length < 2) return null;
  for (const b of others) {
    if (b.cols.filter((c) => !c.made).length !== ca.length) return null;
    // Celsius in one file and Fahrenheit in the other are two scales, whatever the headings share.
    if (!ca.every((c) => mateIn(b, c) && alike(c.unit, mateIn(b, c)!.unit)) || !alike(unitOver(a), unitOver(b))) return null;
  }
  // The names down the side, or the steps of a scale: the first column whose values are the same in both.
  const set = (t: Table, c: Col) => new Set(c.raw.filter((r, i) => !!r && t.keep[i] !== 0).map(keyIn)),
    key = ca.find((c) => {
      const A = set(a, c),
        same = Math.min(
          ...others.map((b) => {
            const B = set(b, mateIn(b, c)!);
            return [...A].filter((k) => B.has(k)).length / Math.max(A.size, B.size);
          }),
        );
      return (
        c.type !== "date" &&
        A.size >= 3 &&
        same >= 0.7 &&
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
  if (!use.length || use.some((c) => others.some((b) => !mateIn(b, c)!.num))) return null;
  const place = (n: string): number => T.toLowerCase().indexOf(n.toLowerCase()),
    order = names
      .map((_, k) => k)
      .sort((p, q) => {
        const [x, y] = [names[p]!, names[q]!];
        if (YEAR.test(x) && YEAR.test(y)) return Number(x) - Number(y);
        if (FIRST.test(x) !== FIRST.test(y)) return FIRST.test(x) ? -1 : 1;
        return place(x) - place(y);
      }),
    sets = order.map((k) => ({
      t: ts[k]!,
      name: names[k]!,
      key: k ? mateIn(ts[k]!, key)! : key,
      cols: use.map((c) => (k ? mateIn(ts[k]!, c)! : c)),
      by: by && (k ? mateIn(ts[k]!, by)! : by),
    })),
    last = sets.at(-1)!,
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
  // The files have to give back what the write-up prints, each of a pair and two at least of three.
  const says = saysOf(m).filter((w) => w.dp > 0 || Math.abs(w.v) >= 10),
    hits = sets.map((s) => {
      const mine = L.filter((q) => q.s === s.name),
        cells = [...new Set(mine.map((q) => keyIn(q.k)))].map((k) => mine.filter((q) => keyIn(q.k) === k).map((q) => q.v)),
        all = mine.map((q) => q.v);
      return [...cells, all].map((v) => (v.length ? says.filter((w) => [mean(v), middle(v)].some((x) => agrees(x, w))) : [])).filter((w) => w.length);
    });
  if (hits.filter((h) => h.length).length < 2 || hits.reduce((n, h) => n + h.length, 0) < 3) return null;
  // One set's numbers in volts and the other's in amps are two measures under one heading.
  const inUnits = hits.map(
    (h) =>
      new Set(
        h.flat().flatMap((w) => {
          // A lone A after a number is as likely the start of a sentence, so the reader of numbers leaves it: beside volts it is amps.
          const u = w.unit ?? (w.s.includes(`${w.text} A`) && /\d A(?![\w'])/.test(w.s) ? "A" : "");
          return u ? [normaliseUnit(u).toLowerCase()] : [];
        }),
      ),
  );
  if (inUnits.some((p, i) => inUnits.some((q, j) => j > i && p.size && q.size && ![...p].some((u) => q.has(u))))) return null;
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
    one = sets.every((s) => s.t.from.file === last.t.from.file && s.t.from.part),
    spell = (l: readonly string[]) => l.join(", ").replace(/, ([^,]*)$/, sets.length > 2 ? ", and $1" : " and $1"),
    low = sets.map((s, k) => (k ? s.name.toLowerCase() : s.name)),
    notes = [
      `${sets.length > 2 ? spell(sets.map((s, k) => `${low[k]} is ${one ? `the sheet ${s.t.from.part}` : s.t.from.file}`)) : `${low[0]} is ${one ? `the sheet ${sets[0]!.t.from.part}` : sets[0]!.t.from.file}, and ${low[1]} is ${one ? `the sheet ${last.t.from.part}` : last.t.from.file}`}.`,
      ...(each ? [`Each place along the bottom has ${each}.`] : []),
    ],
    base = { from: last.t, also: sets.slice(0, -1).map((s) => s.t), rowName: "reading", instead: ["agree" as const] };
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
          set: { kind: "line", ...(goes || generic ? { say: true } : {}), now: last.name },
          says: `${goes ? "every reading" : thing.toLowerCase()} along ${wordsIn(key.name.replace(/\([^)]*\)/g, "")).toLowerCase()}, ${spell(low.map((n) => n.toLowerCase()))}, a line for each`,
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
          says: `every reading for each ${wordsIn(key.name).toLowerCase()}, ${low.map((n) => n.toLowerCase()).join(" against ")}`,
        },
      ],
    };
  return null;
}
/**
 * Two groups of different plants, people or parts, a file for each: every one is a dot under its own group's name. Before and after is one group measured
 * twice, and a picture that parted each from itself would hide the change, so that is left alone.
 */
const TWICE = /^(?:before|after|pre|post|baseline|start|end|first|second|initial|final|old|new|later|follow)/i;
function groupsOf(a: Table, b: Table, names: readonly string[], m: Material): Shaped | null {
  const T = text(m),
    drop = names.flatMap((n) => tokens(n)),
    ca = a.cols.filter((c) => !c.made),
    mateIn = (c: Col) => b.cols.find((d) => !d.made && headOf(d, drop) === headOf(c, drop));
  if (names.some((n) => TWICE.test(n) || YEAR.test(n)) || a.n < 5 || b.n < 5 || a.n + b.n > 400) return null;
  if (/\b(?:same|both|each|twice|again|re-?tested)\b[^.]{0,40}\b(?:before|after|people|plants|samples|twice|again|times)\b/i.test(T)) return null;
  if (ca.length < 2 || b.cols.filter((c) => !c.made).length !== ca.length || !ca.every((c) => mateIn(c) && alike(c.unit, mateIn(c)!.unit)))
    return null;
  if (!alike(unitOver(a), unitOver(b))) return null;
  // Pupils with a first score, a second and a starting group were sorted for something else than which file they are in.
  if (ca.length > 4 || ca.slice(1).some((c) => c.type === "group")) return null;
  // Each row is one of them, by a number or a name no other row has.
  const id = ca[0]!,
    once = (t: Table, c: Col) => new Set(c.raw).size === t.n;
  if (id.unit || !once(a, id) || !once(b, mateIn(id)!) || (isScale(id) && !id.raw.every((r, i) => !i || Number(r) === Number(id.raw[i - 1]) + 1)))
    return null;
  const vals = (t: Table, c: Col) => Array.from({ length: t.n }, (_, i) => at(t, c, i)).filter((v): v is number => v !== null),
    fits = values(a, [id]).filter(
      (c) =>
        mateIn(c)!.num &&
        [vals(a, c), vals(b, mateIn(c)!)].every(
          (v) => v.length >= 5 && [mean(v), middle(v)].some((x) => saysOf(m).some((w) => w.dp > 0 && agrees(x, w))),
        ),
    );
  if (fits.length !== 1) return null;
  const y0 = fits[0]!,
    unit = y0.unit ?? unitOver(a),
    y = `${cap(headOf(y0, drop)) || "Reading"}${unit ? ` (${unit})` : ""}`,
    row = /^row$/i.test(a.rowName) ? "reading" : a.rowName.toLowerCase(),
    sets = [
      { t: a, c: y0, n: names[0]! },
      { t: b, c: mateIn(y0)!, n: names[1]! },
    ].sort((p, q) => Number(FIRST.test(q.n)) - Number(FIRST.test(p.n)));
  return {
    from: b,
    also: [a],
    rowName: row,
    head: ["Group", y],
    rows: sets.flatMap((s) => Array.from({ length: s.t.n }, (_, i) => i).flatMap((i) => (at(s.t, s.c, i) === null ? [] : [[s.n, s.c.raw[i]!]]))),
    notes: [
      `${sets.map((s) => `${s.n} is ${s.t.from.part && a.from.file === b.from.file ? `the sheet ${s.t.from.part}` : s.t.from.file}`).join(", and ")}.`,
    ],
    offers: [
      {
        form: "boxes",
        parts: { name: "Group", v: y },
        set: { way: "each" },
        says: `every ${row} as a dot, ${sets[0]!.n.toLowerCase()} against ${sets[1]!.n.toLowerCase()}, with the averages`,
      },
    ],
  };
}
export const versions: Reading = (m) => {
  const T = own(m).filter((t) => t.from.kind !== "doc-table" && t.n >= 3 && t.n <= 3000),
    out: Shaped[] = [],
    used = new Set<Table>(),
    W = text(m);
  if (T.length > 12) return [];
  for (const a of T) {
    if (used.has(a)) continue;
    const near = T.slice(T.indexOf(a) + 1).flatMap((b) => {
        const n = used.has(b) ? null : called(a, b, W);
        return n && (pairUp([a, b], n, m) ?? groupsOf(a, b, n, m)) ? [{ b, n }] : [];
      }),
      // Three of a kind are one table where each has one name throughout: "before" isn't "ward 1" when the third comes in.
      own1 = near.filter((q) => q.n[0] === near[0]!.n[0]),
      names = [near[0]?.n[0] ?? "", ...own1.map((q) => q.n[1])],
      all =
        own1.length > 1 && own1.length < 5 && new Set(names.map((n) => n.toLowerCase())).size === names.length
          ? pairUp([a, ...own1.map((q) => q.b)], names, m)
          : null,
      got = all ?? (near[0] ? (groupsOf(a, near[0].b, near[0].n, m) ?? pairUp([a, near[0].b], near[0].n, m)) : null);
    if (!got) continue;
    out.push(got);
    for (const t of [got.from, ...(got.also ?? [])]) used.add(t);
  }
  return out;
};
