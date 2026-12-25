import { isGap, plainName, squash } from "../num";
import { agrees, saysOf } from "../forms/curve/shared";
import type { Material } from "../read-all";
import type { Reading, Shaped } from "../recast";
import type { Col, Table } from "../table";
import { at, mean, middle, own, printed, text, endsOf, wordsIn } from "./shared";

/**
 * Goes at one thing standing across the columns, "Loaf 1, Loaf 2, Loaf 3", with one or two things down the side that were tried: a flour and a proving time, a
 * soil and a dose. Every cell is a reading. A score written "2-3" where a loaf fell between two steps is 2.5, and only where the write-up says so.
 */
const HALF = /^\s*(\d{1,2})\s*(?:-|\u2013|\u2014|\/|to|or)\s*(\d{1,2})\s*$/i,
  BETWEEN = /\b(?:between|half ?way|in between|either side|borderline|straddl\w*|part ?way|undecided|could(?:n't| not) (?:decide|choose))\b/i;
/** The half steps a write-up explains: "a loaf between two steps got both, 2-3". */
export function halves(cells: readonly string[], m: Material, over: readonly string[] = []): boolean {
  const T = [...m.sentences.map((s) => s.text), ...over],
    says = T.some(
      (s, k) =>
        BETWEEN.test(s) &&
        ([s, T[k + 1] ?? ""].some((q) => /(?<![\d-])\d{1,2}\s?(?:-|\u2013|\/|to|or)\s?\d{1,2}(?![\d-])/.test(q)) || /\bhalf\b/i.test(s)),
    ),
    got = cells.flatMap((c) => {
      const q = HALF.exec(c);
      return q ? [[Number(q[1]), Number(q[2])] as const] : [];
    }),
    whole = cells.filter((c) => /^\s*\d{1,2}\s*$/.test(c)).map(Number);
  // Neighbouring steps of a short scale, some cells whole. A range of ages, a score in a match and a date have none of that.
  return (
    got.length > 0 &&
    says &&
    got.every(([a, b]) => b - a === 1) &&
    whole.length > 0 &&
    Math.max(...whole, ...got.map((q) => q[1])) <= 10 &&
    cells.every((c) => isGap(c) || HALF.test(c) || /^\s*\d{1,2}(?:\.5)?\s*$/.test(c))
  );
}
/** A name written once at the head of its block, with empty cells under it, is every row's of that block. Only where each block has the other column's names once each. */
export function filled(t: Table, c: Col, rows: readonly number[], cols: readonly Col[]): string[] | null {
  const raw = [...c.raw];
  if (!raw[rows[0]!] || rows.every((i) => !!raw[i])) return null;
  for (const [k, i] of rows.entries()) if (!raw[i]) raw[i] = raw[rows[k - 1]!]!;
  const heads = rows.filter((i) => !!c.raw[i]).length,
    L = [...new Set(rows.map((i) => raw[i]!))];
  return L.length === heads &&
    heads >= 2 &&
    t.cols.some((d) => {
      const all = new Set(rows.map((i) => d.raw[i]));
      return (
        d !== c &&
        !d.made &&
        !cols.includes(d) &&
        rows.every((i) => !!d.raw[i]) &&
        L.every((l) => {
          const own = rows.filter((i) => raw[i] === l).map((i) => d.raw[i]);
          return own.length >= 2 && new Set(own).size === own.length && own.length >= all.size * 0.6;
        })
      );
    })
    ? raw
    : null;
}
const NTH = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"];
/** Whether the write-up sets one column against another: "plot A averaged 3.1 and plot C 5.2", or the first go against the fifth. Then they aren't goes at one thing. */
function compared(cols: readonly Col[], go: string, own1: (c: Col) => number[], m: Material): boolean {
  return (
    cols.filter((c, k) => {
      const v = own1(c),
        name = wordsIn(c.name.replace(/\([^)]*\)/g, " ")).toLowerCase(),
        tag = name.slice(go.length).trim(),
        by = [
          name,
          `${go}s? [^.]{0,40}\\b${tag}`,
          ...(/^\d+$/.test(tag) || k === cols.length - 1 ? [NTH[k]!, ...(k === cols.length - 1 ? ["last", "final"] : [])] : []),
        ];
      return v.length > 1 && saysOf(m).some((w) => w.dp > 0 && agrees(mean(v), w) && by.some((q) => new RegExp(`\\b${q}\\b`, "i").test(w.s)));
    }).length >= 2
  );
}
const stem = (c: Col): string =>
  wordsIn(c.name.replace(/\([^)]*\)/g, " "))
    .toLowerCase()
    .replace(/(?:(?<=[a-z])\s*\d{1,2}|(?<=[a-z])\s+(?:[a-h]|i{1,3}|iv|v))$/, "")
    .trim();
const GOES =
  /\b(?:rep(?:eat|licate)?|swatch|sample|run|trial|go|attempt|reading|measurement|specimen|plate|pot|plot|well|cup|loaf|batch|shot|throw|test|tile|strip|piece|slice|coupon|disc|cube|beam|leaf|plant|seedling|tube|dish|flask|position|time|panel|jar|bottle|judge|taster|rater|assessor|marker|slide|square|quadrat|core|pass|block)\b/i;
const PLACE =
  /\b(?:zone|site|area|field|region|q|question|day|week|month|year|hour|cycle|audit|wave|period|visit|session|stage|step|phase|level|item|factor|group|round|lane|channel|sensor|product|store|shop|room|floor|line|machine|class|team|species|brand|type|model|city|town|school|quarter|term|dose|layer)\b/i;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The same with a row for each reading: a feed, a soil and what one pot gave. Two columns of names that cross, two readings or more nearly everywhere they
 * meet, and a write-up that prints the average of two such places at least.
 */
function crossed(t: Table, m: Material): Shaped[] {
  if (t.from.kind === "doc-table" || t.n < 8 || t.n > 400) return [];
  const rows = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] !== 0),
    all = t.cols.filter((c) => !c.made && !c.errorOf),
    ys = all.filter((c) => c.type === "number" && c.num),
    lv = (c: Col) => [...new Set(rows.map((i) => c.raw[i] ?? "").filter(Boolean))],
    by = all.filter(
      (c) =>
        !ys.includes(c) &&
        c.type !== "date" &&
        !GOES.test(wordsIn(c.name)) &&
        lv(c).length >= 2 &&
        lv(c).length <= 12 &&
        lv(c).some((l) => /\p{L}/u.test(l)) &&
        rows.every((i) => !!c.raw[i]),
    );
  if (ys.length !== 1 || by.length !== 2) return [];
  const y = ys[0]!,
    [a, b] = lv(by[0]!).length >= lv(by[1]!).length ? [by[0]!, by[1]!] : [by[1]!, by[0]!];
  if (lv(b).length > 5) return [];
  const cells = lv(a).flatMap((p) =>
      lv(b).map((q) => rows.flatMap((i) => (a.raw[i] === p && b.raw[i] === q && at(t, y, i) !== null ? [at(t, y, i)!] : []))),
    ),
    met = cells.filter((v) => v.length > 1);
  if (met.length < cells.length * 0.75 || cells.length < 4 || Math.max(...cells.map((v) => v.length)) > 12) return [];
  // Each average stands in a sentence that names the row or the column it is of: "30" in a band of ages is no average.
  const told = lv(a)
    .flatMap((p) =>
      lv(b).map((q) => ({ w: [p, q], v: rows.flatMap((i) => (a.raw[i] === p && b.raw[i] === q && at(t, y, i) !== null ? [at(t, y, i)!] : [])) })),
    )
    .filter(
      ({ w, v }) =>
        v.length > 1 &&
        saysOf(m).some(
          (n) =>
            (n.dp > 0 || Math.abs(n.v) >= 10) &&
            ![...lv(a), ...lv(b)].some((l) => l.split(/[^\d.]+/).includes(n.text)) &&
            w.some((q) => n.s.toLowerCase().includes(q.toLowerCase())) &&
            [mean(v), middle(v)].some((x) => agrees(x, n)),
        ),
    );
  if (told.length < 2) return [];
  const unit = y.unit,
    yn = `Reading${unit ? ` (${unit})` : ""}`,
    [na, nb] = [cap(wordsIn(a.name)), cap(wordsIn(b.name))],
    gone = rows.filter((i) => at(t, y, i) === null).length;
  if (new Set([na, nb, yn]).size < 3) return [];
  const row = /^row$/i.test(t.rowName) ? "reading" : t.rowName.toLowerCase();
  return [
    {
      from: t,
      head: [na, nb, yn],
      rows: rows.filter((i) => at(t, y, i) !== null).map((i) => [a.raw[i]!, b.raw[i]!, y.raw[i]!]),
      rowName: row,
      // As many pots everywhere is how it was set up, and a picture of how many there were says no more than that.
      ...(new Set(cells.map((v) => v.length)).size <= 2 ? { instead: ["grid" as const] } : {}),
      notes: gone ? [`${gone === 1 ? `One ${row} has` : `${gone} ${row}s have`} no reading.`] : [],
      offers: [
        {
          form: "boxes",
          parts: { name: na, v: yn, across: nb },
          set: { way: "cross" },
          says: `every ${row} as a dot, each ${na.toLowerCase()} by each ${nb.toLowerCase()}, with the averages`,
        },
      ],
    },
  ];
}
export const repeats: Reading = (m) =>
  own(m).flatMap((t) => {
    const long = crossed(t, m);
    if (long.length) return long;
    if (t.from.kind === "doc-table" || t.n < 2 || t.n > 120) return [];
    const by = new Map<string, Col[]>();
    for (const c of t.cols) {
      const k = stem(c);
      if (!c.made && c.type !== "date" && k && k !== wordsIn(c.name.replace(/\([^)]*\)/g, " ")).toLowerCase())
        (by.get(k) ?? by.set(k, []).get(k)!).push(c);
    }
    const [go, cols] = [...by].sort((a, b) => b[1].length - a[1].length)[0] ?? ["", []];
    // "Force 1 (N), Force 2 (N)" is one measure read again. "Zone 1 (kg), Zone 2 (kg)" is two places.
    const again = GOES.test(go) || (/\p{L}{3}/u.test(go) && !PLACE.test(go) && cols.every((c) => !!c.unit && c.unit === cols[0]!.unit));
    if (cols.length < 2 || cols.length > 12 || !again) return [];
    const rows = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] !== 0),
      cells = cols.flatMap((c) => rows.map((i) => c.raw[i] ?? "")),
      half = halves(cells.filter(Boolean), m, t.over ?? []),
      read = (c: Col, i: number): number | null => {
        const r = c.raw[i] ?? "";
        if (isGap(r)) return null;
        const h = half ? HALF.exec(r) : null;
        if (h) return (Number(h[1]) + Number(h[2])) / 2;
        const v = half ? Number(r) : c.num ? c.num[i]! : Number(r);
        return Number.isFinite(v) ? v : NaN;
      },
      V = rows.map((i) => cols.map((c) => read(c, i)));
    if (V.flat().some((v) => Number.isNaN(v as number))) return [];
    // What stands down the side: one name for each row, or two that cross.
    const side = t.cols
        .map((c) => {
          const raw = c.made || cols.includes(c) ? null : filled(t, c, rows, cols);
          return raw ? { ...c, raw, type: "group" as const } : c;
        })
        .filter(
          (c) =>
            !c.made &&
            !cols.includes(c) &&
            c.type !== "date" &&
            c.type !== "other" &&
            rows.every((i) => !!c.raw[i]) &&
            (c.type !== "number" || new Set(c.raw).size <= 8),
        ),
      lv = (c: Col) => [...new Set(rows.map((i) => c.raw[i]!))],
      two = side.flatMap((a) =>
        side
          .filter(
            (b) =>
              b !== a &&
              lv(a).length >= 2 &&
              lv(b).length >= 2 &&
              new Set(rows.map((i) => `${a.raw[i]}|${b.raw[i]}`)).size === rows.length &&
              rows.length >= lv(a).length * lv(b).length * 0.75,
          )
          .map((b) => [a, b] as const),
      )[0],
      // The steps of a scale are drawn along it, and not as so many names.
      one = side.find((c) => lv(c).length === rows.length && !lv(c).every((l) => /^\s*-?\d+(?:\.\d+)?\s*$/.test(l)));
    if (!two && !one) return [];
    if (two && (lv(two[0]).length > 12 || lv(two[1]).length > 12)) return [];
    if (!two && rows.length > 12) return [];
    // The student's own averages have to come out of it.
    const over = (f: (i: number) => boolean) => rows.flatMap((i, k) => (f(i) ? V[k]!.filter((v): v is number => v !== null) : [])),
      sets = [
        ...rows.map((i) => over((j) => j === i)),
        ...(two ? two.flatMap((c) => lv(c).map((l) => over((i) => c.raw[i] === l))) : []),
        over(() => true),
      ].filter((v) => v.length > 1);
    const same = (v: number[]) => [mean(v), middle(v)].some((x) => printed(m, x));
    if (sets.filter(same).length < 2) return [];
    if (compared(cols, go, (c) => rows.flatMap((_, k) => V[k]![cols.indexOf(c)] ?? []), m)) return [];
    // Which goes across: the one with fewer names, so that the picture stands on a phone.
    const [a, b] = two ? (lv(two[0]).length >= lv(two[1]).length ? two : [two[1], two[0]]) : [one!, null];
    if (b && lv(b).length > 5) return [];
    const unit = cols[0]!.unit,
      y = `Reading${unit ? ` (${unit})` : ""}`,
      na = cap(wordsIn(a.name)),
      nb = b ? cap(wordsIn(b.name)) : "",
      ends = unit ? null : endsOf(t, m),
      seen = V.flat().filter((v): v is number => v !== null),
      scale = ends && Math.min(...seen) >= ends.from && Math.max(...seen) <= ends.to ? ends : null,
      full = rows.length * cols.length,
      got = V.flat().filter((v) => v !== null).length;
    if ([na, nb, y, "Go"].filter((q, i, l) => q && l.indexOf(q) !== i).length) return [];
    return [
      {
        from: t,
        head: [na, ...(b ? [nb] : []), "Go", y],
        rows: rows.flatMap((i, k) =>
          cols.flatMap((c, j) => (V[k]![j] === null ? [] : [[a.raw[i]!, ...(b ? [b.raw[i]!] : []), wordsIn(c.name), V[k]![j]!]])),
        ),
        rowName: squash(go),
        notes: [
          `The ${cols.length} columns ${cols
            .map((c) => plainName(c.name))
            .join(", ")
            .replace(/, ([^,]*)$/, " and $1")} are ${cols.length} goes at one thing, a dot for each.`,
          ...(half
            ? [
                `A score between two steps, such as ${squash(cells.find((c) => HALF.test(c))!)}, counts as half way between them, as the write-up says.`,
              ]
            : []),
          ...(got < full ? [`${full - got === 1 ? `One ${squash(go)} has` : `${full - got} ${squash(go)}s have`} no reading.`] : []),
        ],
        offers: [
          {
            form: "boxes",
            parts: { name: na, v: y, ...(b ? { across: nb } : {}) },
            set: { way: b ? "cross" : "each", ...(scale ? scale : {}) },
            says: b
              ? `every ${squash(go)} as a dot, each ${na.toLowerCase()} by each ${nb.toLowerCase()}, with the averages`
              : `every ${squash(go)} as a dot for each ${na.toLowerCase()}, with the averages`,
          },
        ],
      },
    ];
  });
