import { isQuestion } from "./answers";
import { inTime } from "../in-time";
import { finished } from "./finished";
import {
  monthAt,
  alongside,
  ASIDE,
  byClock,
  byLong,
  byPair,
  byWide,
  counted,
  dayOf,
  hourName,
  hourOf,
  levelsOf,
  listed,
  natural,
  said,
  single,
  stemOf,
  ticked,
  timeAt,
  TOTAL,
  wideCols,
  wordAt,
  type Cross,
  type Kind,
} from "./cross";
import {
  answers,
  around,
  beside,
  cap,
  colOf,
  finish,
  fitRows,
  groups,
  has,
  kept,
  low,
  made,
  namer,
  number,
  numbers,
  plainDp,
  plural,
  r1,
  say,
  sayCol,
  set,
  short,
  squash,
  titleOf,
  word,
  EDGE,
  LEAD,
} from "./kit";
import { tickSize } from "@/components/graphs/draw/plane";
import type { Layer } from "@/components/graphs/draw/scene";
import { shapeOf } from "./steps";
import type { Fault, Form, Graph, Made, Mark, Material, Offer, Scene, Shade, Sheet, Table, Told, Vouched } from "./types";
import type { Col } from "../table";

/**
 * Two lists crossed: what was taken for what, themes by person, weekdays by hour, finds by house, how closely each measure goes with each other one, genes
 * by sample. A count is drawn as its dots, and a measured value as one dot in one of five sizes, open below nothing, with its number beside it where there is
 * room. The cells the title names are framed, or its row or its column is dark with its total large.
 *
 * `set.kind` is "count", "tick", "value" or "link" (a correlation). `set.same`: both lists are one list, and the diagonal is where they agree. `set.clock`: weekdays by hour.
 */
type Grid = { R: string[]; C: string[]; at: (number | null)[][]; /** The row of the data each cell is. */ id: number[][]; turned: boolean };
type Focus = {
  /** Cells framed one by one, or as a run along a row. */ runs: { i: number; from: number; to: number }[];
  row: number[];
  col: number[];
  right: boolean;
};
type Way = "with" | "sum";

const kind = (g: Graph): Kind => set(g, "kind", "count") as Kind,
  same = (g: Graph) => set(g, "same", false),
  clock = (g: Graph) => set(g, "clock", false),
  part = (g: Graph) => (kind(g) === "count" || kind(g) === "tick" ? "n" : "v"),
  dots = (g: Graph) => part(g) === "n";
const ones = (g: Graph): string => set(g, "ones", ""),
  colsAre = (g: Graph): string => set(g, "cols", "columns"),
  rowsAre = (g: Graph): string => g.r.names.rows ?? "rows";
const dpOf = (g: Graph): number => {
  const c = g.col(part(g)),
    vs = g.val(part(g)).filter((v): v is number => v !== null);
  return kind(g) === "link" ? Math.min(2, c?.dp ?? 0) : plainDp(vs, c?.dp ?? 0);
};
const shown = (g: Graph, v: number): string => (dots(g) ? number(v, 0) : say(v, dpOf(g), g.col("v")?.unit));

function gridOf(g: Graph, turned = false): Grid {
  const R = g.col("name")?.levels ?? [],
    C = g.col("across")?.levels ?? [],
    V = g.val(part(g)),
    a = g.col("name")?.v ?? [],
    b = g.col("across")?.v ?? [],
    at = R.map(() => C.map((): number | null => null)),
    id = R.map(() => C.map(() => -1));
  V.forEach((v, k) => {
    const i = a[k],
      j = b[k];
    if (i === null || i === undefined || j === null || j === undefined) return;
    at[i]![j] = v;
    id[i]![j] = k;
  });
  return turned
    ? { R: C, C: R, at: C.map((_, j) => R.map((_, i) => at[i]![j]!)), id: C.map((_, j) => R.map((_, i) => id[i]![j]!)), turned }
    : { R, C, at, id, turned };
}
/** The rows and columns that hold the finding, and the finding told in their places. */
function part2(q: Grid, F: Focus, rows: [number, number], cols: [number, number]): [Grid, Focus] {
  const [a, n] = rows,
    [b, m] = cols;
  if (n === q.R.length && m === q.C.length) return [q, F];
  const cut = <T,>(L: T[][]): T[][] => L.slice(a, a + n).map((r) => r.slice(b, b + m));
  return [
    { ...q, R: q.R.slice(a, a + n), C: q.C.slice(b, b + m), at: cut(q.at), id: cut(q.id) },
    {
      runs: F.runs
        .map((r) => ({ i: r.i - a, from: Math.max(0, r.from - b), to: Math.min(m - 1, r.to - b) }))
        .filter((r) => r.i >= 0 && r.i < n && r.to >= r.from),
      row: F.row.map((i) => i - a).filter((i) => i >= 0 && i < n),
      col: F.col.map((j) => j - b).filter((j) => j >= 0 && j < m),
      right: F.right,
    },
  ];
}
/** What a tile of so many rows and columns shows at a size to be read: all of it, or the part round the finding. */
const closeUp = (q: Grid, F: Focus, rows = 12, cols = 14): [Grid, Focus] =>
  part2(
    q,
    F,
    around(q.R.length, [...F.runs.map((r) => r.i), ...F.row], rows),
    around(q.C.length, [...F.runs.flatMap((r) => [r.from, r.to]), ...F.col], cols),
  );
const total = (v: readonly (number | null)[]): number => v.reduce((a: number, x) => a + (x ?? 0), 0),
  hits = (v: readonly (number | null)[]): number => v.filter((x) => (x ?? 0) > 0).length,
  column = (q: Grid, j: number) => q.at.map((r) => r[j]!);
const share = (q: Grid, i: number, j: number): number => {
  const of = total(q.at[i]!);
  return of ? (100 * (q.at[i]![j] ?? 0)) / of : 0;
};

/* ---------------- what the title is about ---------------- */

const SPOKEN: [RegExp, number, number][] = [
  [/\bearly hours\b/i, 0, 5],
  [/\bmornings?\b/i, 6, 11],
  [/\blunch\w*\b/i, 12, 13],
  [/\bafternoons?\b/i, 12, 17],
  [/\bevenings?\b/i, 17, 21],
  [/\bnights?\b/i, 20, 23],
];
/** The stretch of hours a title names: "at 6 in the evening", "from 5 to 7 pm", "Saturday night". */
function hoursIn(t: string): [number, number] | null {
  const late = /\b(?:evening|night|pm|afternoon)\b/i.test(t),
    to24 = (s: string, mark?: string): number => {
      const h = hourOf(`${s}${mark ? ` ${mark}` : ""}`);
      return h < 0 ? -1 : !mark && late && h < 12 && !/:/.test(s) ? h + 12 : h;
    };
  const span = /\b(\d{1,2}(?::\d\d)?)\s*([ap]m)?\s*(?:to|and|until|-|\u2013)\s*(\d{1,2}(?::\d\d)?)\s*([ap]m)?(?!\s*%)/i.exec(t);
  if (span && (span[2] || span[4] || /:/.test(span[1]!) || late || /\bmorning\b/i.test(t))) {
    const a = to24(span[1]!, span[2] ?? span[4]),
      b = to24(span[3]!, span[4]);
    if (a >= 0 && b > a) return [a, b - 1];
  }
  const one =
    /\b(\d{1,2}(?::\d\d)?)\s*([ap]m)\b/i.exec(t) ??
    /\bat (\d{1,2}(?::\d\d)?)()(?=\s+(?:in the|at night|on|o'clock)|$|[.,])/i.exec(t) ??
    /\b(\d{1,2}:\d\d)()/.exec(t);
  if (one) {
    const h = to24(one[1]!, one[2] || undefined);
    if (h >= 0) return [h, h];
  }
  if (/\bnoon\b/i.test(t)) return [12, 12];
  const s = SPOKEN.find(([re]) => re.test(t));
  return s ? [s[1], s[2]] : null;
}
/** The keys of the numbers the title gives: "share:hid|heed". */
const keysIn = (g: Graph): string[] => g.r.facts.filter((f) => f.key && g.r.title.includes(`{${f.id}}`)).map((f) => f.key!);
/** "Plastic was taken for glass": whether the title says that this name is what something was taken for. */
const takenFor = (t: string, name: string): boolean => {
  const w = squash(name).split(" ")[0]!,
    stem = w.slice(0, Math.max(3, w.length - 2)).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b(?:for|as|to be)\\s+(?:an?\\s+|the\\s+)?[\u201c\u2018"']?${stem}`, "i").test(t);
};
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** Names the way words speak of them: "Mar" among months is March, and "1660\u201369" is the 1660s. */
export const spelt = (names: readonly string[]): string[] => {
  const m = names.map(monthAt);
  if (names.length > 1 && m.every((k) => k >= 0)) return m.map((k) => MONTHS[k]!);
  const d = names.map((n) => /^((?:1[0-9]|20)(\d))0\s*[-\u2013]\s*(?:(?:1[0-9]|20)?\2)?9$/.exec(squash(n)));
  return names.map((n, k) => (d[k] ? `${d[k]![1]}0s` : n));
};
function focusOf(g: Graph, q0: Grid = gridOf(g)): Focus {
  const q = q0.turned ? gridOf(g) : q0,
    t = titleOf(g),
    out: Focus = { runs: [], row: [], col: [], right: false },
    cell = (i: number, j: number) => {
      if (i >= 0 && j >= 0 && !out.runs.some((r) => r.i === i && r.from <= j && r.to >= j)) out.runs.push({ i, from: j, to: j });
    };
  if (clock(g)) {
    const D = [...new Set([...said(q.R, t).map((d) => d.k), ...(/\bweekends?\b/i.test(t) ? [5, 6] : [])])].filter((i) => i < q.R.length),
      h = hoursIn(t),
      H = q.C.map((n) => hourAt(n)),
      from = h ? H.findIndex((x) => x >= h[0]) : -1,
      to = h ? H.reduce((a, x, j) => (x <= h[1] ? j : a), -1) : -1;
    if (h && from >= 0 && to >= from) {
      if (D.length) out.runs.push(...D.slice(0, 3).map((i) => ({ i, from, to })));
      else out.col = Array.from({ length: to - from + 1 }, (_, k) => from + k);
    } else out.row = D.slice(0, 2);
    return turn(out, q0);
  }
  // "A 4 was read as a 1": where the names are digits, the 1 is a name and no count of one somewhere else.
  const digits = same(g) && q.R.every((n) => /^\d+$/.test(n)) ? said(q.R, t).map((r) => r.k) : null;
  for (const k of keysIn(g)) {
    const [what, a, b] = k.split(/[:|]/),
      i = q.R.indexOf(a ?? ""),
      j = q.C.indexOf(b ?? "");
    if (/^(?:share|n|v|of)$/.test(what!)) {
      if (!digits || (digits.includes(i) && digits.includes(j))) cell(i, j);
    } else if (/^(?:row|with|part)$/.test(what!) && i >= 0) out.row.push(i);
    else if (/^(?:col|in)$/.test(what!) && q.C.includes(a!)) out.col.push(q.C.indexOf(a!));
    else if (what === "right" && !a) out.right = true;
  }
  const R = said(spelt(q.R), t),
    C = same(g) ? R : said(spelt(q.C), t),
    strongs = (g.r.strongs ?? []).map((n) => q.R.indexOf(n)).filter((i) => i >= 0);
  if (same(g)) {
    if (kind(g) === "link") {
      if (R.length > 1)
        for (const b of R.slice(1, 4)) {
          const i = Math.max(R[0]!.k, b.k),
            j = Math.min(R[0]!.k, b.k);
          cell(i, j);
        }
      else if (!out.runs.length && strongs.length === 2) cell(Math.max(...strongs), Math.min(...strongs));
      else if (R.length && !out.runs.length) out.row = out.col = [R[0]!.k];
      return turn(out, q0);
    }
    // "Hid was heard as heed" is one cell and never the other way about. "Hid and heed were mixed up" is the one of the two with more in it.
    if (!out.runs.length)
      for (let k = 0; k + 1 < R.length && out.runs.length < 2; k += 2) {
        const a = R[k]!.k,
          b = R[k + 1]!.k;
        if (a !== b) void (takenFor(t, q.R[b]!) || share(q, a, b) >= share(q, b, a) ? cell(a, b) : cell(b, a));
      }
    if (!out.runs.length && !out.row.length && R.length === 1) out.row = [R[0]!.k];
  } else if (out.runs.length && R.length === 1 && C.length === 1 && q.R[R[0]!.k] !== q.C[C[0]!.k]) {
    // "One March wedding in the 1660s, then at least three a decade": the square the title names, and those of its numbers that stand in its row or its column.
    const [i, j] = [R[0]!.k, C[0]!.k];
    out.runs = out.runs.filter((r) => r.i === i || (r.from <= j && r.to >= j));
    cell(i, j);
  } else if (!out.runs.length) {
    // "Meg was asked 42 times": her name stands in both lists, and the title is about what came to her, not about what she gave herself.
    const own = R.length === 1 && C.length === 1 && squash(q.R[R[0]!.k]!).toLowerCase() === squash(q.C[C[0]!.k]!).toLowerCase();
    if (own) {
      if (!out.row.length && !out.col.length) {
        const most = (v: number[], k: number) => v[k] === Math.max(...v),
          sums = [q.at.map((r) => total(r)), q.C.map((_, j) => total(column(q, j)))] as const,
          to = new RegExp(
            `\\b${
              squash(g.r.names.across ?? "")
                .split(" ")[0]!
                .replace(/[^a-z]/gi, "")
                .slice(0, 5) || "zzz"
            }`,
            "i",
          ).test(t);
        if (to || (most(sums[1], C[0]!.k) && !most(sums[0], R[0]!.k))) out.col = [C[0]!.k];
        else out.row = [R[0]!.k];
      }
    } else if (R.length && C.length && R.length * C.length <= 4) {
      for (const a of R) for (const b of C) cell(a.k, b.k);
      out.row = [];
      out.col = [];
    } else if (!out.row.length && !out.col.length) {
      if (R.length && R.length < q.R.length) out.row = R.slice(0, 2).map((r) => r.k);
      else if (C.length && C.length < q.C.length) out.col = C.slice(0, 2).map((c) => c.k);
    }
  }
  if (!out.runs.length && !out.row.length && !out.col.length && !out.right) {
    const s = strongs;
    if (same(g) && s.length === 2) void (share(q, s[0]!, s[1]!) >= share(q, s[1]!, s[0]!) ? cell(s[0]!, s[1]!) : cell(s[1]!, s[0]!));
    else out.row = s.slice(0, 2);
  }
  return turn(out, q0);
}
const hourAt = (n: string): number => (n === "midnight" ? 0 : n === "noon" ? 12 : hourOf(n.replace(/\u00a0/g, " ")));
function turn(f: Focus, q: Grid): Focus {
  return q.turned
    ? {
        ...f,
        row: f.col,
        col: f.row,
        runs: f.runs.flatMap((r) => Array.from({ length: r.to - r.from + 1 }, (_, k) => ({ i: r.from + k, from: r.i, to: r.i }))),
      }
    : f;
}
const lit = (f: Focus, i: number, j: number): boolean =>
  f.row.includes(i) || f.col.includes(j) || f.runs.some((r) => r.i === i && r.from <= j && r.to >= j);
/** What a row comes to: how many columns it has something in, or everything in it. The title's own number says which, and ticks can only be the first. */
const wayOf = (g: Graph): Way => {
  const k = keysIn(g);
  return kind(g) === "tick" || k.some((x) => /^(?:with|in):/.test(x)) ? "with" : "sum";
};

/* ---------------- offers ---------------- */

const HEAT = /\b(?:heat ?maps?|matrix|matrices|cross-?tab\w*|contingency|pivot table|confusion|grid of)\b/i,
  CODES = /\b(?:themes?|codes?|coded|coding|mentions?|topics?|categor(?:y|ies))\b/i,
  HOURS =
    /\b(?:hours?|o'clock|weekdays?|weekends?|days? of the week|time of (?:the )?day|mornings?|evenings?|afternoons?|nights?|midnight|noon|\d ?[ap]m)\b/i;
const RUNS =
  /^(?:years?|weeks?|wk|days?|t|time|min(?:utes?)?|hours?|sessions?|visits?|months?)\b|^(?:19|20)\d\d|\b\d+\s?(?:s|min|mins|h|hrs?|days?|weeks?|months?)$/i;
const wrote = (m: Material): string => m.wrote ?? m.text,
  words = (t: Table, m: Material): string => `${t.caption ?? ""} ${(t.over ?? []).join(" ")} ${wrote(m)}`;
const sameList = (a: readonly string[], b: readonly string[]): boolean => {
  const B = b.map((x) => squash(x).toLowerCase()),
    hit = a.filter((x) => B.includes(squash(x).toLowerCase())).length;
  return a.length > 2 && b.length > 2 && hit >= 3 && hit >= 0.7 * Math.max(a.length, b.length);
};

/** The names down the side. A month by year has its years there. */
const sideOf = (t: Table): Col | null =>
  namer(t) ??
  t.cols.find(
    (c, k) =>
      k === 0 && !c.made && c.type === "date" && c.grain === "year" && new Set(c.raw).size === t.n && c.raw.every((x) => /^\s*\d{4}\s*$/.test(x)),
  ) ??
  null;
/** Whether a square says the same of A with B as of B with A, for every pair it gives twice, with something other than nothing in three of them. */
function mirrored(R: readonly string[], C: readonly string[], v: readonly (readonly (number | null)[])[]): boolean {
  let twice = 0;
  for (let i = 0; i < R.length; i++)
    for (let j = 0; j < C.length; j++) {
      const a = R.indexOf(C[j]!),
        b = C.indexOf(R[i]!);
      if (a < 0 || b < 0 || a <= i) continue;
      const x = v[i]![j],
        y = v[a]![b];
      if (x === null || y === null || x === undefined || y === undefined) continue;
      if (x !== y) return false;
      if (x) twice++;
    }
  return twice >= 3;
}
/** A square of cells: the names down the side and more names along the top. */
function wide(t: Table, m: Material): { kind: Kind; same: boolean; both?: boolean; says: string } | null {
  const name = sideOf(t),
    rows = kept(t);
  if (!name || rows.length < 3 || rows.length > 40) return null;
  const cs = wideCols(t, name),
    H = cs.map((c) => sayCol(t, c.name)),
    R = rows.map((i) => name.raw[i]!);
  if (cs.length < 3 || cs.length > 31) return null;
  if (shapeOf(t, m)) return null; // answers from never to always have a line down their middle, which is another picture
  if (cs.every((c) => ticked(c)))
    return { kind: "tick", same: false, says: `which ${low(sayCol(t, name.name))} had which of ${cs.length} things, a dot for each` };
  if (!cs.every((c) => !!c.num && c.type !== "date" && c.unit === cs[0]!.unit)) return null;
  const vs = cs.flatMap((c) => rows.flatMap((i) => (has(c, i) ? [c.num![i]!] : []))),
    whole = vs.every((v) => Number.isInteger(v) && v >= 0),
    square = sameList(R, H),
    about = words(t, m);
  if (vs.length < 6) return null;
  if (
    square &&
    !whole &&
    vs.every((v) => Math.abs(v) <= 1.0001) &&
    rows.every((i) => {
      const c = cs.find((x) => squash(sayCol(t, x.name)).toLowerCase() === squash(name.raw[i]!).toLowerCase());
      return !c || !has(c, i) || Math.abs(c.num![i]! - 1) < 0.001;
    })
  )
    return {
      kind: "link",
      same: true,
      says: `how closely each ${low(sayCol(t, name.name)) === "name" ? "measure" : low(sayCol(t, name.name))} goes with each other one`,
    };
  // Oak with holly is holly with oak: a square that is the same above its diagonal as below counts what came together, and nothing in it was right or wrong.
  if (
    square &&
    whole &&
    mirrored(
      rows.map((i) => squash(name.raw[i]!).toLowerCase()),
      H.map((h) => squash(h).toLowerCase()),
      rows.map((i) => cs.map((c) => (has(c, i) ? c.num![i]! : null))),
    )
  )
    return {
      kind: "link",
      same: true,
      both: true,
      says: `how often each ${low(sayCol(t, name.name)) === "name" ? "one" : low(sayCol(t, name.name))} came with each other one, larger dots for more`,
    };
  if (square && whole) return { kind: "count", same: true, says: `which ${low(sayCol(t, name.name))} was taken for which, a dot for each` };
  const sums = t.cols.find((c) => c.num && /^(?:row |grand )?totals?$/i.test(c.name.trim())),
    adds = !!sums && rows.every((i) => !has(sums, i) || Math.abs(sums.num![i]! - cs.reduce((a, c) => a + (has(c, i) ? c.num![i]! : 0), 0)) < 0.51),
    stem =
      stemOf(H) ??
      (H.every((h) => /^\D+\s?\d{1,2}$/.test(h)) && new Set(H.map((h) => h.replace(/\s?\d+$/, ""))).size <= H.length / 2
        ? H[0]!.replace(/\s?\d+$/, "")
        : undefined),
    times = H.every((h) => RUNS.test(h.trim())),
    named = !!natural(H) && H.every((h) => dayOf(h) >= 0 || (/^[A-Z][a-z]{2}/.test(h) && !/\d/.test(h)));
  if (times && !HEAT.test(about) && !(adds && H.every((h) => /^year \d{1,2}$/i.test(h.trim())))) return null;
  /* Year 7 to Year 11 are classes at school */ const by = low(
    stem && !stemOf(H)
      ? "sample"
      : (stem ?? (named ? (dayOf(H[0]!) >= 0 ? "weekday" : "month") : colsNoun(m, H) ? single(colsNoun(m, H)!) : "column")),
  );
  if (
    whole &&
    !cs[0]!.unit &&
    (adds || !!stem || HEAT.test(about) || CODES.test(`${name.name} ${t.caption ?? ""}`) || (dayOf(H[0]!) >= 0 && named))
  ) {
    const t01 = vs.every((v) => v <= 1);
    return { kind: t01 ? "tick" : "count", same: false, says: `how many in each ${low(sayCol(t, name.name))} by ${by}, a dot for each` };
  }
  // "Area 1, Area 2, Area 3" are one thing measured three times over.
  if (stem && !HEAT.test(about) && /^(?:area|rep\w*|reading|run|trial|attempt|measure\w*|test|sample|n|value|absorbance|abs)$/i.test(stem.trim()))
    return null;
  return !whole && rows.length > 3 && (!!stem || named || HEAT.test(about))
    ? { kind: "value", same: false, says: `the value for each ${low(sayCol(t, name.name))} in each ${by}, larger dots for more` }
    : null;
}
const colsNoun = (m: Material, C: readonly string[]): string | undefined => counted(wrote(m), C.length);

const TRUE = /\b(?:true|actual|played|heard|shown|real|expert|target|stimulus|correct|original|reference)\b/i;
/** Two columns of which one is a finer way to say the other ("M1" and "0%", a town and its county) are one list twice over, and nothing was taken for anything. */
const oneSaysOther = (x: Col, y: Col, rows: readonly number[]): boolean => {
  const sure = (a: Col, b: Col) => {
    const M = new Map<number, number>();
    let n = 0;
    for (const i of rows) {
      if (!has(a, i) || !has(b, i)) continue;
      const k = a.lv![i]!,
        was = M.get(k);
      if (was === undefined) M.set(k, b.lv![i]!);
      else if (was !== b.lv![i]) return false;
      n++;
    }
    return n > M.size;
  };
  return !!x.lv && !!y.lv && (sure(x, y) || sure(y, x));
};
/**
 * One list crossed with itself is a mix-up only where one name was the right one and the other an answer: "a 4 read as a 4". The words say so ("mistaken
 * for", "heard as"), or a heading does ("Bird played", "Predicted"). Who asked whom, how people travelled before and after, and what two people made of
 * the same case hold the same names twice as well, and nobody there was taken for anybody.
 */
const mixedUp = (x: Col, y: Col, t: Table, m: Material): "heads" | "words" | null => {
  if (changed(x, y)) return null;
  const [a, b] = [sayCol(t, x.name), sayCol(t, y.name)] as const;
  if (RIGHT.test(a) !== RIGHT.test(b) || ANSWERED.test(a) !== ANSWERED.test(b)) return "heads";
  return MISTAKEN.test(words(t, m)) ? "words" : null;
};
/** What a heading calls the right one, and what it calls the answer. */
const RIGHT = /\b(?:true|actual|played|shown|real|expert|target|stimulus|correct|reference)\b/i,
  ANSWERED = /\b(?:predict\w*|classif\w*|guess\w*|answered|identified|recogni[sz]ed|read as|heard as|sorted as|labell?ed as|taken for|detected)\b/i;
/** What a write-up says of a mix-up and of nothing else. "Predicted" is in every regression, and "confusing" in every survey. */
const MISTAKEN =
  /\b(?:mistook|mistaken (?:for|as)|confused? (?:with|for|between)|confusion (?:between|matrix)|mix(?:ed|es|ing)? up|taken for|misread|misheard|heard as|read as|sorted as|labell?ed as|classed as|misclassif\w+|mislabel\w+)\b/i;
const BEFORE = /^(?:before|from|old|origin|was|start\w*|left)\b/i,
  AFTER = /^(?:after|to|new|destination|now|end\w*|joined)\b/i;
/** "Before" and "After", "From" and "To": what somebody had and what they went to. */
const changed = (x: Col, y: Col): boolean => {
  const [a, b] = [x, y].map((c) => plainWord(c.name)) as [string, string];
  return (BEFORE.test(a) && AFTER.test(b)) || (BEFORE.test(b) && AFTER.test(a));
};
/** "Role A" and "Role B" where the file also has "Role agreed": two people read each row and settled it, and what they settled is what there is to count. */
const SETTLED = /[ _-]*\b(?:agreed|final|consensus|resolved|settled)$/i;
const agreedOn = (t: Table, c: Col): boolean => {
  const n = plainWord(c.name),
    stem = n.replace(/[ -]*\b(?:[a-c]|[1-3]|coder \w+|rater \w+)$/i, "").toLowerCase();
  return (
    !SETTLED.test(n) &&
    stem !== n.toLowerCase() &&
    t.cols.some((q) => SETTLED.test(plainWord(q.name)) && plainWord(q.name).replace(SETTLED, "").toLowerCase() === stem)
  );
};
/** Two columns of words that a count can cross. Both hold the same names, or the write-up speaks of a name from each in one breath. */
function pairs(t: Table, m: Material): { a: string; b: string; same: boolean; v?: string }[] {
  if (t.n < 9) return [];
  const rows = kept(t),
    digits = (c: Col): boolean => !!c.levels && c.levels.every((l) => /^\d+(?:\.\d+)?$/.test(l)),
    cs = t.cols
      .filter((c) => !c.made && (c.type === "group" || c.type === "label") && !ticked(c))
      .map((c) => ({ c, L: levelsOf(c, rows) }))
      .filter((q) => q.L.length > 2 && q.L.length <= 24 && rows.length >= q.L.length * (t.n < 24 ? 2 : 3))
      .filter((q) => !agreedOn(t, q.c)),
    out: { a: string; b: string; same: boolean; n: number; v?: string }[] = [];
  const tells = m.sentences.map((s) => s.text);
  cs.forEach((x, k) =>
    cs.slice(k + 1).forEach((y) => {
      if (AGREES.test(x.L.join(" ")) || AGREES.test(y.L.join(" "))) return;
      const like = sameList(x.L, y.L);
      const why = like ? mixedUp(x.c, y.c, t, m) : null,
        two = cs.filter((z) => sameList(z.L, x.L)).length === 2,
        mixed = why === "heads" || (why === "words" && two);
      // Numbers are names only where the headings say that one was read as another: a 4 taken for a 9.
      if ((digits(x.c) || digits(y.c)) && !(why === "heads" && digits(x.c) && digits(y.c))) return;
      // One list twice over is worth crossing where it is what people had and what they went to. Three or more columns with one list are the answers to a survey.
      if (like && !mixed && !changed(x.c, y.c) && !two) return;
      if (
        like ? rows.every((i) => !has(x.c, i) || !has(y.c, i) || x.c.levels![x.c.lv![i]!] === y.c.levels![y.c.lv![i]!]) : oneSaysOther(x.c, y.c, rows)
      )
        return;
      // A line for each pair with how many: the count is what a dot stands for, and never the line.
      const once = new Set(rows.map((i) => `${wordAt(x.c, i)}|${wordAt(y.c, i)}`)).size === rows.length,
        N = once
          ? numbers(t).filter(
              (c) =>
                c !== x.c &&
                c !== y.c &&
                !SUMMED.test(c.name) &&
                !c.unit &&
                rows.every((i) => has(c, i) && c.num![i]! >= 0 && Number.isInteger(c.num![i]!)),
            )
          : [];
      const n = N.length > 1 ? N.filter((c) => COUNTS.test(sayCol(t, c.name))) : N;
      if (mixed ? once && n.length !== 1 : once && N.length > 0) return; // what stands for each pair that isn't a mix-up is `movesOf` or `longOf`
      if ((!once || !mixed) && t.n < 24) return;
      const both = like ? 99 : tells.filter((s) => said(x.L, s).length && said(y.L, s).length).length;
      if (!both) return;
      const turned = mixed ? TRUE.test(y.c.name) && !TRUE.test(x.c.name) : like ? AFTER.test(plainWord(x.c.name)) : y.L.length > x.L.length;
      out.push({ a: turned ? y.c.name : x.c.name, b: turned ? x.c.name : y.c.name, same: mixed, n: both, ...(once && n[0] ? { v: n[0].name } : {}) });
    }),
  );
  return out.sort((a, b) => b.n - a.n).slice(0, 2);
}
/** Where each pair has one line, "Count" and "n" are what stands in the cell. Only a sum or an average of a whole row isn't. */
const SUMMED = /^(?:grand |sub ?|row |column )?(?:totals?|sum|overall|all|mean|average|avg|median)\b/i;
const COUNTS = /\b(?:n|no|count|number|times|frequency|freq|answers|responses|people|cases|trials)\b/i;
const AGREES = /\b(?:dis)?agree|\b(?:dis)?satisfied|\bnever\b.*\balways\b|\balways\b.*\bnever\b/i,
  SENT = /timestamp|submit|respon|started|completed|modified|created/i;
function offers(t: Table, m: Material): Offer[] {
  if (t.turned) return []; // a square turned into lines is offered as the square
  const out: Offer[] = [],
    w = wide(t, m),
    name = sideOf(t);
  if (w)
    out.push({
      form: "grid",
      table: t.id,
      parts: { name: name!.name },
      set: { shape: "wide", kind: w.kind, same: w.same, ...(w.both ? { both: true } : {}) },
      says: w.says,
    });
  if (w?.same) return out;
  const rows = kept(t),
    at =
      t.n >= 30 && HOURS.test(words(t, m))
        ? t.cols.find(
            (c) =>
              !c.made &&
              !SENT.test(c.name) &&
              c.raw.length === t.n &&
              rows.filter((i) => timeAt(c.raw[i]!) >= 0).length >= rows.length * 0.8 &&
              c.type === "date",
          )
        : undefined,
    day = t.cols.find((c) => !c.made && c.levels && c.levels.length > 3 && c.levels.every((l) => dayOf(l) >= 0)),
    hour = t.cols.find(
      (c) =>
        !c.made && /\b(?:hour|time|hr)\b/i.test(c.name) && c !== day && rows.filter((i) => hourOf(c.raw[i] ?? "") >= 0).length >= rows.length * 0.9,
    );
  const thing = t.rowName && t.rowName !== "row" ? plural(low(t.rowName), 2) : "rows";
  if (at && uneven(t, at.raw, rows))
    out.push({
      form: "grid",
      table: t.id,
      parts: { at: at.name },
      set: { shape: "clock", kind: "count", clock: true },
      says: `${thing} by weekday and hour of the day, a dot for each`,
    });
  else if (
    day &&
    hour &&
    t.n >= 30 &&
    !numbers(t).some((c) => c !== hour && c.name !== hour.name && c.gaps === 0 && /\b(?:count|total|n|number)\b/i.test(c.name))
  )
    out.push({
      form: "grid",
      table: t.id,
      parts: { name: day.name, across: hour.name },
      set: { shape: "clock", kind: "count", clock: true },
      says: `${thing} by weekday and hour of the day, a dot for each`,
    });
  for (const p of pairs(t, m))
    out.push({
      form: "grid",
      table: t.id,
      parts: { name: p.a, across: p.b, ...(p.v ? { v: p.v } : {}) },
      set: { shape: p.v ? "long" : "pair", kind: "count", same: p.same },
      says: p.same
        ? `which ${low(sayCol(t, p.a))} was taken for which, a dot for each`
        : `${thing} by ${low(sayCol(t, p.a))} and ${low(sayCol(t, p.b))}, a dot for each`,
    });
  const moves = out.length ? null : movesOf(t);
  if (moves)
    out.push({
      form: "grid",
      table: t.id,
      parts: moves,
      set: { shape: "long", kind: "count" },
      says: moved(t, moves),
    });
  const long = out.length ? null : longOf(t);
  if (long)
    out.push({
      form: "grid",
      table: t.id,
      parts: long,
      set: { shape: "long", kind: "value" },
      says: `${low(sayCol(t, long.v))} for each ${low(sayCol(t, long.name))} and ${low(sayCol(t, long.across))}, larger dots for more`,
    });
  return out.slice(0, 3);
}
/** Things that happen, not an instrument that writes a line every ten minutes. */
function uneven(_t: Table, raw: readonly string[], rows: readonly number[]): boolean {
  const h = Array.from({ length: 24 }, () => 0);
  for (const i of rows) {
    const x = timeAt(raw[i]!);
    if (x >= 0) h[x]!++;
  }
  const on = h.filter(Boolean),
    mean = on.reduce((a, b) => a + b, 0) / on.length;
  return on.length > 3 && Math.max(...on) > mean * 1.35;
}
/** A line for each way from one list to the other with how many went it: the car before, the tram after, 58. */
function movesOf(t: Table): { name: string; across: string; v: string } | null {
  const rows = kept(t),
    cs = t.cols.filter((c) => !c.made && (c.type === "group" || c.type === "label") && !c.num && !ticked(c));
  let from = cs.find((c) => BEFORE.test(plainWord(c.name)) || /^first\b/i.test(plainWord(c.name))),
    to = cs.find((c) => c !== from && (AFTER.test(plainWord(c.name)) || /^second\b/i.test(plainWord(c.name))));
  const v = numbers(t).filter((c) => !SUMMED.test(c.name));
  // Asker and asked, passer and receiver: no heading says from or to, and the same names stand in both.
  if ((!from || !to) && cs.length === 2 && rows.length >= 8 && sameList(levelsOf(cs[0]!, rows), levelsOf(cs[1]!, rows))) [from, to] = cs;
  if (!from || !to || v.length !== 1 || cs.length > 2 || rows.length < 5) return null;
  const n = v[0]!,
    F = levelsOf(from, rows),
    T = levelsOf(to, rows);
  return !n.unit &&
    rows.every((i) => has(n, i) && n.num![i]! >= 0 && Number.isInteger(n.num![i]!)) &&
    F.length > 1 &&
    T.length > 1 &&
    F.length <= 12 &&
    T.length <= 12 &&
    T.filter((x) => F.includes(x)).length >= Math.min(F.length, T.length) * 0.5 &&
    new Set(rows.map((i) => `${wordAt(from, i)}|${wordAt(to, i)}`)).size === rows.length
    ? { name: from.name, across: to.name, v: n.name }
    : null;
}
/** "How many went from each before to each after" for a move, "passes from each passer to each receiver" for what one gave another. */
const moved = (t: Table, q: { name: string; across: string; v: string }): string => {
  const [a, b, v] = [q.name, q.across, q.v].map((c) => low(sayCol(t, c)));
  if (/^(?:from|before|first|was)$/i.test(a!)) return "how many went from each one to each other one, a dot for each";
  return /^(?:n|no|count|number|total|times|people|students|pupils)$/i.test(v!)
    ? `how many went from each ${a} to each ${b}, a dot for each`
    : `${v} from each ${a} to each ${b}, a dot for each`;
};
const plainWord = (n: string): string => n.replace(/_/g, " ").trim();
/** A line for each pair with one value: gene, sample, reading. */
function longOf(t: Table): { name: string; across: string; v: string } | null {
  const rows = kept(t),
    cs = t.cols
      .filter((c) => !c.made && (c.type === "group" || c.type === "label") && !(c.levels && c.num) && !ticked(c))
      .map((c) => ({ c, L: levelsOf(c, rows) }))
      .filter((q) => q.L.length > 3 && q.L.length <= 40);
  if (cs.length !== 2) return null;
  const [x, y] = cs,
    seen = new Set(rows.map((i) => `${wordAt(x!.c, i)}|${wordAt(y!.c, i)}`)),
    v = numbers(t).filter((c) => !TOTAL.test(c.name) && !ASIDE.test(c.name));
  if (v.length !== 1 || seen.size !== rows.length || rows.length < 0.6 * x!.L.length * y!.L.length || RUNS.test(x!.L[0]!) || RUNS.test(y!.L[0]!))
    return null;
  const down = x!.L.length >= y!.L.length;
  return { name: (down ? x : y)!.c.name, across: (down ? y : x)!.c.name, v: v[0]!.name };
}

/* ---------------- the finished grid ---------------- */

function reorder(q: Cross, R: readonly string[], C: readonly string[]): Cross {
  return {
    ...q,
    R: [...R],
    C: [...C],
    cell: R.map((r) =>
      C.map((c) => {
        const i = q.R.indexOf(r),
          j = q.C.indexOf(c);
        return i < 0 || j < 0 ? null : q.cell[i]![j]!;
      }),
    ),
  };
}
function fromFile(o: Offer, told: Told, m: Material): Made {
  const t = m.tables.find((x) => x.id === o.table);
  if (!t) return { miss: "no such table" };
  const S = o.set ?? {},
    P = o.parts,
    text = wrote(m),
    col = (n?: string) => (n ? colOf(t, n) : undefined),
    K = S.kind as Kind,
    one = !!S.same,
    noun = low(told.rowsAre || (t.rowName && t.rowName !== "row" ? plural(t.rowName, 2) : ""));
  let q: Cross,
    order = "";
  if (S.shape === "wide") {
    const name = col(P.name) ?? sideOf(t)!,
      cs = wideCols(t, name);
    q = byWide(t, name, cs, K);
  } else if (S.shape === "clock") q = byClock(t, col(P.at), col(P.name), col(P.across), noun || "rows");
  else if (S.shape === "long") {
    q = byLong(t, col(P.name)!, col(P.across)!, col(P.v)!);
    if (K === "count") q.cell = q.cell.map((r) => r.map((v) => v ?? 0));
  } else {
    // What the answer calls a row may be what the rows are sorted into, "towns". The word the write-up puts beside the count of them all is who they are.
    const [a, b] = [col(P.name)!, col(P.across)!],
      all = kept(t),
      who = counted(text, all.length) ?? counted(text, all.filter((i) => has(a, i) && has(b, i)).length),
      sorted =
        [a, b].some((c) => c.levels && counted(text, c.levels.length) === noun) || [a, b].some((c) => plural(low(sayCol(t, c.name)), 2) === noun);
    q = byPair(t, a, b, sorted ? (who ?? "rows") : noun || who || "rows");
  }
  if (q.R.length < 2 || q.C.length < 2) return { miss: "fewer than two rows or columns", ask: "Which two lists does your table cross?" };
  let flipped = false;
  // One list on both sides keeps one order on both: the write-up's own where it gives one, or like by like, so that whatever was mixed up lies along the diagonal.
  if (one) {
    // "wren" down the side and "Wren" along the top are one bird.
    q = { ...q, C: q.C.map((c) => q.R.find((r) => squash(r).toLowerCase() === squash(c).toLowerCase()) ?? c) };
    const L = [...new Set([...q.R, ...q.C])],
      full = reorder(q, L, L);
    let by = listed(L, text) ?? natural(L);
    if (by) order = "own";
    else if (S.shape === "wide") {
      by = L;
      order = "own";
    } else {
      const M = full.cell.map((r, i) => r.map((v, j) => (v ?? 0) + (full.cell[j]![i] ?? 0)));
      by = alongside(
        M.map((r) => {
          const s = Math.max(1, total(r));
          return r.map((v) => v / s);
        }),
      ).map((i) => L[i]!);
      order = "like";
    }
    q = { ...reorder(q, by, by), notes: q.notes };
    if (K === "link") q.cell = q.cell.map((r, i) => r.map((v, j) => (j >= i ? null : (v ?? full.cell[L.indexOf(by![j]!)]![L.indexOf(by![i]!)]!))));
  } else if (!S.clock) {
    // Things go down the side and those that had them along the top, so that a row's end can say how many of them did.
    if (K === "tick" && (stemOf(q.R) || q.R.length > q.C.length * 1.5) && !stemOf(q.C)) {
      q = { ...q, R: q.C, C: q.R, cell: q.C.map((_, j) => q.R.map((_, i) => q.cell[i]![j]!)) };
      flipped = true;
    }
    // Decades and dates go down the side from the first to the last, whatever happened in them.
    const inOrder = (l: readonly string[]): string[] | null => natural(l) ?? inTime(l)?.order.map((k) => l[k]!) ?? null,
      nr = inOrder(q.R),
      nc = inOrder(q.C);
    if (nr) q = reorder(q, nr, q.C);
    if (nc) q = reorder(q, q.R, nc);
    if (!nr) {
      if (K === "value" && q.R.length > 4) {
        q = reorder(
          q,
          alongside(q.cell.map((r) => r.map((v) => v ?? 0))).map((i) => q.R[i]!),
          q.C,
        );
        order = "like";
      } else if (K !== "value") {
        const sum = (i: number) =>
          K === "tick" ? hits(q.cell[i]!) : hits(q.cell[i]!) * (CODES.test(o.parts.name ?? "") ? 1e6 : 0) + total(q.cell[i]!);
        q = reorder(
          q,
          q.R.map((_, i) => i)
            .sort((a, b) => sum(b) - sum(a) || a - b)
            .map((i) => q.R[i]!),
          q.C,
        );
        order = "most";
      }
    }
  }
  const names = q.R.flatMap((r) => q.C.map(() => r)),
    across = q.R.flatMap(() => q.C),
    vals = q.cell.flat(),
    put = K === "count" || K === "tick" ? made("n", vals, 0) : made("v", vals, q.dp, q.unit),
    rowCol = S.shape === "wide" ? (flipped ? "" : P.name!) : (P.name ?? ""),
    all = K === "count" ? total(vals) : 0;
  // What a dot is, in the write-up's word where it counts them all: "791 sherds".
  const theirs = counted(text, all),
    /* What the answer calls a row may be what the rows are sorted into, "bins". The word the write-up puts beside this very count is what was counted. */ mine =
      theirs &&
      noun &&
      theirs !== noun &&
      (counted(text, q.R.length) === noun || counted(text, q.C.length) === noun || !text.toLowerCase().includes(`${number(all)} ${noun}`))
        ? theirs
        : noun || theirs,
    each = K === "count" ? (S.shape === "pair" || S.shape === "clock" || (S.shape === "long" && one) ? mine || "" : (theirs ?? "")) : "",
    cols = S.clock
      ? "hours"
      : (counted(text, q.C.length) ??
        (stemOf(q.C)
          ? low(plural(stemOf(q.C)!, 2))
          : S.shape === "wide" || one || /(?:en|ed)$/i.test(P.across!)
            ? ""
            : isQuestion(sayCol(t, P.across!))
              ? "answers"
              : low(plural(sayCol(t, P.across!), 2)))),
    rn = S.shape === "long" && K === "count" ? "row" : rowCol ? (isQuestion(sayCol(t, rowCol)) ? "answer" : low(sayCol(t, rowCol))) : "thing";
  const data = { rows: vals.length, cols: [groups("name", names, q.R), groups("across", across, q.C), put] };
  const f = finish(
    grid,
    {
      t,
      data,
      by: "name",
      y: [put.name],
      names: {
        name: rowCol ? cap(sayCol(t, rowCol)) : "",
        across: S.shape === "wide" || S.clock ? "" : cap(sayCol(t, P.across!)),
        [put.name]:
          told.measure?.split(",")[0] ||
          (P.v ? cap(sayCol(t, P.v)) : S.both ? "Times together" : K === "link" ? "Correlation" : K === "value" ? "Value" : cap(each || "count")),
        row: one && K === "link" && !S.both ? "measure" : rn,
        rows: one && K === "link" && !S.both ? "measures" : plural(rn, 2),
      },
      set: {
        kind: K,
        ...(one ? { same: true } : {}),
        ...(S.both ? { both: true } : {}),
        ...(S.clock ? { clock: true } : {}),
        ...(each ? { ones: each } : {}),
        ...(cols ? { cols } : {}),
        ...(order ? { order } : {}),
      },
      notes: [
        ...q.notes,
        ...(order === "like"
          ? [
              one
                ? "Rows and columns are in one order that puts those most often mixed up side by side."
                : `The ${plural(rn, 2)} are in an order that puts like by like.`,
            ]
          : order === "most"
            ? [`The ${plural(rn, 2)} with the most come first.`]
            : []),
      ],
    },
    told,
    text,
  );
  return f;
}

/* ---------------- numbers it can vouch for ---------------- */

/** The parts of a day a title speaks of, for every weekday there is. */
const spells = (g: Graph, q: Grid): { day: string; name: string; from: number; to: number; i: number }[] => {
  const H = q.C.map(hourAt);
  return q.R.flatMap((day, i) =>
    SPOKEN.flatMap(([re, a, b]) => {
      const from = H.findIndex((h) => h >= a),
        to = H.reduce((n, h, j) => (h <= b ? j : n), -1);
      return from < 0 || to < from ? [] : [{ day, name: re.source.replace(/\\b|\\w\*|\?/g, "").replace(/s$/, ""), from, to, i }];
    }),
  );
};
function facts(g: Graph): Vouched[] {
  const q = gridOf(g),
    out: Vouched[] = [],
    K = kind(g),
    what = ones(g),
    taken = same(g) && K !== "link",
    dp = g.col(part(g))?.dp ?? 0,
    FR = spelt(q.R),
    FC = spelt(q.C),
    rows = { key: "rows", value: q.R.length, dp: 0, says: `${rowsAre(g)} in all` };
  if (K === "value" || K === "link")
    return [
      ...q.at.flatMap((r, i) =>
        r.flatMap((v, j): Vouched[] =>
          v === null ? [] : [{ key: `v:${q.R[i]}|${q.C[j]}`, value: v, dp, unit: g.col("v")?.unit, says: `${low(g.name("v"))} ${FR[i]} ${FC[j]}` }],
        ),
      ),
      rows,
    ];
  const T = total(q.at.flat()),
    nr = q.R.length,
    nc = q.C.length,
    cells = q.R.flatMap((_, i) => q.C.map((_, j) => [i, j] as const)).filter(([i, j]) => K === "count" && !!q.at[i]![j]);
  if (taken) {
    const right = q.R.reduce((a, _, i) => a + (q.at[i]![i] ?? 0), 0);
    cells.sort((a, b) => Number(a[0] === a[1]) - Number(b[0] === b[1]) || share(q, ...b) - share(q, ...a));
    out.push(
      ...cells.map(([i, j]) => ({
        key: `share:${q.R[i]}|${q.C[j]}`,
        value: share(q, i, j),
        dp: 1,
        unit: "%",
        says: `of ${q.R[i]} ${i === j ? "right correct" : "taken heard given instead"} ${q.C[j]}`,
      })),
      ...(T
        ? [
            { key: "right", value: (100 * right) / T, dp: 1, unit: "%", says: "right correct overall in all" },
            { key: "wrong", value: 100 - (100 * right) / T, dp: 1, unit: "%", says: "wrong mistaken mixed up overall in all" },
          ]
        : []),
    );
  }
  if (!taken && !clock(g))
    out.push(
      ...q.R.map((r, i) => ({ key: `with:${r}`, value: hits(q.at[i]!), dp: 0, of: nc, says: `${colsAre(g)} with had raised ${r}` })),
      ...q.C.map((c, j) => ({ key: `in:${c}`, value: hits(column(q, j)), dp: 0, of: nr, says: `${rowsAre(g)} with had ${c}` })),
    );
  if (K === "count") {
    if (clock(g))
      for (const p of spells(g, q)) {
        const v = total(q.at[p.i]!.slice(p.from, p.to + 1));
        out.push(
          { key: `run:${p.day}|${p.name}`, value: v, dp: 0, of: T, whole: "all", says: `${what} ${p.day} ${p.name}` },
          ...(T >= 10 ? [{ key: `runs:${p.day}|${p.name}`, value: (100 * v) / T, dp: 1, unit: "%", says: `of all ${what} ${p.day} ${p.name}` }] : []),
        );
      }
    out.push(
      ...cells.map(([i, j]) => ({
        key: `n:${q.R[i]}|${q.C[j]}`,
        value: q.at[i]![j]!,
        dp: 0,
        of: total(q.at[i]!),
        whole: `row:${q.R[i]}`,
        says: `${what} ${FR[i]} ${FC[j]}`,
      })),
      ...q.R.map((r, i) => ({ key: `row:${r}`, value: total(q.at[i]!), dp: 0, of: T, whole: "all", says: `${what} in all ${r}` })),
      ...q.C.map((c, j) => ({ key: `col:${c}`, value: total(column(q, j)), dp: 0, of: T, whole: "all", says: `${what} in all ${c}` })),
    );
    if (!taken && !clock(g))
      for (const [i, j] of cells) {
        const a = total(q.at[i]!),
          b = total(column(q, j));
        if (a >= 10) out.push({ key: `share:${q.R[i]}|${q.C[j]}`, value: share(q, i, j), dp: 1, unit: "%", says: `of ${FR[i]} ${FC[j]}` });
        if (b >= 10) out.push({ key: `of:${q.R[i]}|${q.C[j]}`, value: (100 * q.at[i]![j]!) / b, dp: 1, unit: "%", says: `of ${FC[j]} ${FR[i]}` });
      }
    if (T >= 10 && !taken)
      out.push(...q.R.map((r, i) => ({ key: `part:${r}`, value: (100 * total(q.at[i]!)) / T, dp: 1, unit: "%", says: `of all ${what} ${r}` })));
    out.push({ key: "all", value: T, dp: 0, says: `${what} in all` });
  }
  return [...out, { key: "columns", value: nc, dp: 0, says: `${colsAre(g)} in all` }, rows];
}

/* ---------------- drawing ---------------- */

/** How many records one dot stands for: one, wherever the fullest cell can still be drawn on a phone. The same at every width, since one line of words says it for them all. */
function per(g: Graph, q: Grid = gridOf(g)): number {
  const most = Math.max(...q.at.flat().map((v) => v ?? 0), 0),
    n = clock(g) ? 7 : q.C.length,
    cw = clock(g) ? 38 : (n > 6 ? 290 : 334) / n - 4,
    across = Math.max(1, Math.floor(cw / 3.3)),
    deep = clock(g) ? 6 : 15;
  for (const k of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 50000, 100000]) if (Math.ceil(most / k) <= across * deep) return k;
  return 1e6;
}
type Head = { lines: string[]; x: number; y: number; anchor: "start" | "middle" | "end"; drop?: [number, number, number] };
/** Names along the top: on a line each, broken at a space, or stepped down towards the middle with a thin line to each column where they are too long for either. */
function heads(
  s: Scene,
  names: readonly string[],
  x: (j: number) => number,
  cw: number,
  mid: boolean,
  hot: readonly number[],
  edge = s.w - EDGE,
): { at: Head[]; h: number } {
  const z = tickSize(s),
    wide = (t: string, j: number) => s.m(t, z, hot.includes(j) ? "b" : "r"),
    room = cw - (mid ? 3 : 4),
    anchor = mid ? ("middle" as const) : ("start" as const),
    px = (j: number) => (mid ? x(j) + cw / 2 : x(j)),
    fit = names.map((n, j) => {
      const out = [""];
      for (const w of n.split(/\s+/)) {
        const next = `${out.at(-1)} ${w}`.trim();
        if (!out.at(-1) || wide(next, j) <= room) out[out.length - 1] = next;
        else out.push(w);
      }
      return out;
    });
  if (fit.every((l, j) => l.length < 4 && l.every((t) => wide(t, j) <= room))) {
    const n = Math.max(...fit.map((l) => l.length));
    return { at: fit.map((lines, j) => ({ lines, x: px(j), y: (n - lines.length) * z * LEAD, anchor })), h: n * z * LEAD };
  }
  // Each name starts at its own column. One that runs on over the next columns stands a step higher than theirs, so no line to a column goes through a word.
  const n = names.length,
    W = names.map((t, j) => wide(t, j)),
    c = (j: number) => (mid ? x(j) + cw / 2 : x(j) + Math.min(6, cw / 2)),
    step = z * LEAD + 3;
  type Set1 = { j: number; lv: number; a: number; b: number; end: boolean };
  const put = (order: readonly number[], ends: (j: number) => boolean, far = false): Set1[] | null => {
    const set: Set1[] = [];
    for (const j of order) {
      const end = ends(j),
        a = end ? (far ? edge - W[j]! : Math.min(edge - W[j]!, c(j) - W[j]! + 3 + Math.max(0, W[j]! - c(j)))) : mid ? c(j) - 3 : x(j),
        b = a + W[j]!;
      let lv = 0;
      for (; lv < 12; lv++) {
        const me = lv;
        if (!set.some((q) => (q.lv === me && a < q.b + 5 && q.a < b + 5) || (q.lv > me && c(q.j) > a - 4 && c(q.j) < b + 3))) break;
      }
      if (lv > 11 || set.some((q) => q.lv < lv && c(j) > q.a - 4 && c(j) < q.b + 3)) return null;
      set.push({ j, lv, a, b, end });
    }
    return set;
  };
  const J = names.map((_, j) => j),
    right = put([...J].reverse(), (j) => (mid ? c(j) - 3 : x(j)) + W[j]! > edge, true),
    out = put(
      [...J].sort((a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2) || a - b),
      (j) => j > (n - 1) / 2,
    ),
    top = (q: Set1[] | null) => (q ? Math.max(...q.map((x) => x.lv)) : 99),
    one = top(right) <= top(out) ? right : out;
  if (!one) {
    const h = 3 * z * LEAD;
    return { at: fit.map((l, j) => ({ lines: [fitRows(s, l.join(" "), room, "r", 1)[0]!], x: px(j), y: h - z * LEAD, anchor })), h };
  }
  const deep = top(one),
    h = deep ? (deep + 1) * step + 5 : z * LEAD;
  return {
    at: J.map((j) => {
      const q = one.find((x) => x.j === j)!,
        y = (deep - q.lv) * step;
      return {
        lines: [names[j]!],
        x: q.end ? q.b : q.a,
        y,
        anchor: q.end ? ("end" as const) : ("start" as const),
        ...(deep ? { drop: [c(j), y + step - 1, h - 2] as [number, number, number] } : {}),
      };
    }),
    h,
  };
}
/** Discs, whatever shape the look draws its dots in: a size can only be read off one shape. Below nothing they are open. */
function discs(s: Scene, layer: Layer, shade: Exclude<Shade, "ink">, pts: readonly [number, number][], r: number, open = false): void {
  if (!pts.length) return;
  const id = `${s.id}d${s.defs.length}`,
    stamp = (cls: string, w: number) => `<use href="#${id}" class="gx-m gx-dot ${cls}" style="--w:${r1(w)}px"/>`;
  s.defs.push(`<path id="${id}" d="${pts.map(([x, y]) => `M${r1(x)} ${r1(y)}h.01`).join("")}"/>`);
  s.add(layer, stamp(`gx-${shade}`, 2 * r) + (open ? stamp("gx-under", Math.max(0.8, 2 * r - (r > 4 ? 3.4 : 2.4))) : ""));
}
const frame = (s: Scene, x: number, y: number, w: number, h: number) => {
  const at = `x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(Math.min(6, h / 3))}"`;
  s.add("finding", `<rect class="gx-ring-back" ${at}/><rect class="gx-ring" ${at}/>`);
};
/** Dots in lines of so many, from the top left; what is over from a whole dot is a smaller one. */
function lattice(
  v: number,
  k: number,
  x: number,
  y: number,
  p: number,
  across: number,
): { whole: [number, number][]; bit: [number, number, number] | null } {
  const n = Math.floor(v / k + 1e-9),
    at = (i: number): [number, number] => [x + ((i % across) + 0.5) * p, y + (Math.floor(i / across) + 0.5) * p],
    over = v - n * k;
  return { whole: Array.from({ length: n }, (_, i) => at(i)), bit: over > 0 ? [...at(n), Math.sqrt(over / k)] : null };
}

/** A page or a tile of counted dots. */
function counts(s: Scene, g: Graph): void {
  const tile = s.tall !== undefined,
    all = gridOf(g, clock(g) && s.phone && !tile),
    allF = focusOf(g, all),
    near1 = !tile && all.turned && all.R.length > 11 && allF.runs.length > 0,
    /* Twenty-four rows of specks on a phone: the ten hours that hold the finding stand large enough to count, and the rest are said. */ [q, F] =
      tile && !same(g) ? closeUp(all, allF) : near1 ? closeUp(all, allF, 10, 7) : [all, allF],
    k = per(g),
    nr = q.R.length,
    nc = q.C.length,
    most = Math.max(...q.at.flat().map((v) => Math.ceil((v ?? 0) / k)), 1),
    taken = same(g),
    tick = kind(g) === "tick",
    way = wayOf(g),
    z = s.tag,
    tz = tickSize(s),
    big = s.phone ? 21 : 25,
    pad = tile ? 3 : 4;
  // On a phone long names stand over their rows, so that the cells have the whole width.
  const nameW = Math.max(...q.R.map((n, i) => s.m(short(n), F.row.includes(i) ? z : z, F.row.includes(i) ? "b" : "r"))),
    over = !tile && s.phone && nameW > s.w * 0.24,
    ends = !tile && !(taken && s.phone) && !(clock(g) && q.turned),
    sum = (i: number) => (taken ? `${Math.round(share(q, i, i))}%` : number(way === "with" ? hits(q.at[i]!) : total(q.at[i]!), 0)),
    endHead = taken ? "right" : way === "with" ? (g.r.set?.cols ? colsAre(g) : `of ${nc}`) : "all";
  const bigEnd = (i: number) => (way === "with" && !taken ? `${sum(i)} of ${nc}` : sum(i)),
    endW = ends
      ? Math.max(
          s.m(endHead, tz, "r"),
          ...q.R.map((_, i) => s.m(F.row.includes(i) ? bigEnd(i) : sum(i), F.row.includes(i) ? big : z, F.row.includes(i) ? "f" : "r")),
        ) + (s.phone ? 8 : 16)
      : 0,
    left = tile ? 0 : over ? 0 : Math.min(s.w * (s.phone ? 0.3 : 0.28), nameW) + (s.phone ? 8 : 16),
    aside = q.turned && F.runs.length ? s.m("000", big, "f") + 6 : 0,
    asideAt = Math.max(...F.runs.map((r) => r.from), -1),
    cw = (s.w - left - endW - aside - (tile ? 0 : EDGE)) / nc;
  const label = (i: number, from: number, to: number): string =>
      tile ? "" : taken ? `${Math.round(share(q, i, from))}%` : number(total(q.at[i]!.slice(from, to + 1)), 0),
    printed = !tile && !tick && !taken && !clock(g) && nr * nc <= 30 && most > 9,
    lz = s.phone ? 14 : 16;
  // The largest dots with which the fullest cell keeps inside its own, in lines of ten where they reach that far.
  const H = tile ? (s.tall ?? s.w * 0.75) / nr : 0,
    tall = tile ? H : clock(g) ? (near1 ? 44 : q.turned ? 26 : 84) : s.phone ? 64 : Math.max(46, Math.min(74, 470 / nr)),
    inner = cw - pad * 2 + 1;
  let p = 3,
    across = 1,
    deep = 1;
  for (let t = tick ? 13 : tile ? 14 : 9; t >= 2.4; t -= 0.1) {
    const fit = Math.floor(inner / t),
      a = Math.max(1, Math.min(most, fit >= 10 ? Math.floor(fit / 5) * 5 : fit)),
      d = Math.ceil(most / a),
      note = Math.max(
        0,
        ...F.runs.map(
          (r) =>
            Math.ceil(Math.max(...Array.from({ length: r.to - r.from + 1 }, (_, x) => (q.at[r.i]![r.from + x] ?? 0) / k)) / a) * t +
            (tile || q.turned ? 0 : lz * 1.05),
        ),
      );
    p = t;
    across = a;
    deep = d;
    if (Math.max(d * t + (printed ? lz : 0), note) <= tall - 2 * pad && t * a <= inner + 0.01) break;
  }
  const linesOf = (v: number | null) => Math.ceil(Math.ceil((v ?? 0) / k) / across),
    framed = (i: number) =>
      q.turned
        ? 0
        : Math.max(0, ...F.runs.filter((r) => r.i === i).map((r) => Math.max(...q.at[i]!.slice(r.from, r.to + 1).map(linesOf)) * p + lz + 1)),
    nameL = (i: number) =>
      over || tile ? 0 : fitRows(s, short(q.R[i]!), left - (s.phone ? 6 : 12), F.row.includes(i) ? "b" : "r", 2).length * z * LEAD + 6,
    need = (i: number) =>
      Math.max(
        clock(g) && q.turned ? 17 : s.phone ? 26 : 32,
        clock(g) ? 0 : nameL(i),
        Math.max(Math.max(...q.at[i]!.map(linesOf)) * p + (printed ? lz : 0), framed(i)) + 2 * pad + (tick ? 6 : 2),
      ),
    even = taken || (clock(g) && q.turned) || tick;
  const hs = tile ? q.R.map(() => H) : even ? q.R.map(() => Math.max(...q.R.map((_, i) => need(i)))) : q.R.map((_, i) => need(i)),
    r = p * (tick ? 0.36 : 0.37),
    nameH = over ? z * LEAD + 2 : 0,
    x = (j: number) => left + j * cw + (aside && j > asideAt ? aside : 0);
  // "House 1" to "House 12" over narrow columns: the word once, and a number over each.
  const stem = tile || clock(g) ? undefined : stemOf(q.C),
    one = stem && q.C.some((n) => s.m(n, tz, "b") > cw - 4) ? stem : "",
    tops = one ? q.C.map((n) => n.slice(one.length).replace(/^[\s_-]+/, "")) : q.C;
  const said1 = tile ? "" : one || (g.name("across") && !g.brief ? g.name("across") : ""),
    first = !tile && !over && !clock(g) && !g.brief ? g.name("name") : "",
    hd = tile
      ? { at: [], h: 0 }
      : heads(
          s,
          q.turned ? q.C.map((n) => n.slice(0, 3)) : clock(g) ? q.C.map((n, j) => (hourAt(n) % 3 === 0 && (j || cw > 20) ? n : "")) : tops,
          clock(g) && !q.turned ? (j) => x(j) - cw : x,
          clock(g) && !q.turned ? cw * 3 : cw,
          tick || clock(g),
          F.col,
          ends ? left + nc * cw : s.w - EDGE,
        ),
    up = said1 ? tz * LEAD + 2 : 0,
    top = tile ? 0 : up + hd.h + 9,
    ys = hs.reduce<number[]>((l, h) => [...l, l.at(-1)! + h + nameH], [top]),
    y = (i: number) => ys[i]! + nameH;
  if (!tile) {
    if (said1)
      s.write(
        one ? "groups>marks" : "ground",
        [{ text: said1, size: tz, ...(one ? { tick: true } : { tone: "muted" as const }) }],
        tick || one ? left + (tick ? (cw - s.m(tops[0]!, tz, "r")) / 2 : 0) : left,
        0,
      );
    if (first && s.m(first, tz, "r") < left - 6) s.write("ground", [{ text: first, size: tz, tone: "muted" }], 0, up + hd.h - tz * LEAD);
    for (const [j, h] of hd.at.entries()) {
      if (!h.lines.join("")) continue;
      const on = F.col.includes(j);
      s.write(
        on ? "finding>marks" : "groups>marks",
        h.lines.map((text) => ({ text, size: tz, ...(on ? { weight: "b" as const } : { tick: true }) })),
        h.x,
        up + h.y,
        h.anchor,
        { halo: !!h.drop },
      );
      if (h.drop) s.line("ground", `M${r1(h.drop[0])} ${r1(up + h.drop[1])}V${r1(up + h.drop[2])}`, "gx-tick");
    }
    if (ends) s.write("groups", [{ text: endHead, size: tz, tone: "muted", tick: true }], s.w - EDGE, up + hd.h - tz * LEAD, "end");
  }
  const rule = (yy: number) => `M${r1(over || tile ? 0 : left - 4)} ${r1(yy)}H${r1(s.w - (tile ? 0 : EDGE))}`;
  if (!tile || nr < 14)
    s.line("ground", Array.from({ length: nr + (tile ? -1 : 1) }, (_, i) => rule(tile ? ys[i + 1]! : ys[i]!)).join(""), "gx-grid");
  const P = { soft: [] as [number, number][], strong: [] as [number, number][], quiet: [] as [number, number][] },
    bits: { soft: [number, number, number][]; strong: [number, number, number][]; quiet: [number, number, number][] } = {
      soft: [],
      strong: [],
      quiet: [],
    },
    M: Mark[] = [],
    first1: number[] = [];
  q.R.forEach((n, i) => {
    const on = F.row.includes(i),
      ch = hs[i]!,
      mid = y(i) + ch / 2;
    if (!tile) {
      const lines = over ? [short(n)] : fitRows(s, short(n), left - (s.phone ? 6 : 12), on ? "b" : "r", 2),
        L = lines.map((text) => ({ text, ...(on ? { weight: "b" as const } : { tick: true }) }));
      if (over) s.write(on ? "finding>marks" : "groups>marks", L, 0, y(i) - nameH + 3);
      else beside(s, on ? "finding>marks" : "groups>marks", L, 0, mid);
      if (ends)
        beside(
          s,
          on ? "finding>groups" : "groups",
          [on ? { text: bigEnd(i), size: big, weight: "f" } : { text: sum(i), tone: "muted", tick: true }],
          s.w - EDGE,
          mid,
          "end",
        );
    }
    q.C.forEach((_, j) => {
      const v = q.at[i]![j] ?? 0,
        hot = lit(F, i, j) || (F.right && i === j);
      if (!v) return;
      const shade = hot ? ("strong" as const) : taken && i === j ? ("quiet" as const) : ("soft" as const),
        w = Math.min(across, Math.ceil(v / k)),
        x0 = tick || (clock(g) && !tile) ? x(j) + (cw - across * p) / 2 : tile ? x(j) + (cw - across * p) / 2 : x(j),
        up1 = clock(g) && !q.turned,
        tall1 = linesOf(v) * p,
        y0 = up1 ? y(i) + ch - tall1 - pad + 1 : printed || taken || framed(i) ? y(i) + pad + 1 : y(i) + (ch - tall1) / 2,
        d0 = lattice(v, k, x0, y0, p, across),
        up = (b: number) => (up1 ? 2 * y0 + tall1 - b : b),
        d = {
          whole: d0.whole.map(([a, b]): [number, number] => [a, up(b)]),
          bit: d0.bit ? ([d0.bit[0], up(d0.bit[1]), d0.bit[2]] as [number, number, number]) : null,
        };
      P[shade].push(...d.whole);
      if (d.bit) bits[shade].push(d.bit);
      const id = q.id[i]![j]!;
      if (hot) first1.push(id);
      M.push({ x: x0 + (w * p) / 2, y: y0 + Math.min(p * 0.5 * Math.ceil(Math.ceil(v / k) / across), ch / 2), k: id, shade });
      if (printed && !F.runs.some((c) => c.i === i && c.from <= j && c.to >= j))
        s.write("groups", [{ text: number(v, 0), size: tz, tone: "muted", tick: true }], x(j), y0 + Math.ceil(Math.ceil(v / k) / across) * p + 1);
    });
  });
  for (const shade of ["quiet", "soft", "strong"] as const) {
    s.marks(shade === "strong" ? "finding" : "marks", shade, P[shade], r);
    const by = new Map<number, [number, number][]>();
    for (const [a, b, f] of bits[shade]) {
      const e = Math.max(0.45, Math.round(f * 5) / 5);
      (by.get(e) ?? by.set(e, []).get(e)!).push([a, b]);
    }
    for (const [e, l] of by) s.marks(shade === "strong" ? "finding" : "marks", shade, l, r * e);
  }
  for (const f of F.runs) {
    const ch = hs[f.i]!,
      x0 = x(f.from) - (tick || clock(g) || tile ? 0 : 5),
      w = cw * (f.to - f.from + 1) - (tick || clock(g) || tile ? 0 : 1),
      h = q.turned && F.runs.some((o) => o.i === f.i + 1 && o.from === f.from) ? 0 : ch - 3;
    if (q.turned) continue;
    frame(s, x0 + 0.5, y(f.i) + 1.5, w - 1, h);
    if (tile) continue;
    const t = label(f.i, f.from, f.to),
      snug = s.m(t, lz, "f") > w - 10;
    s.write(
      "finding",
      [{ text: t, size: lz, weight: "f" }],
      snug ? x0 + w / 2 : x0 + w - 5,
      clock(g) ? y(f.i) + 3 : y(f.i) + ch - 5 - lz * 1.12,
      snug ? "middle" : "end",
    );
  }
  // One frame round the hours of a day, with their number in the room left beside them.
  if (q.turned && F.runs.length && !tile)
    for (const j of new Set(F.runs.map((f) => f.from))) {
      const l = F.runs.filter((f) => f.from === j).map((f) => f.i),
        a = Math.min(...l),
        b = Math.max(...l),
        t = number(
          l.reduce((n, i) => n + (q.at[i]![j] ?? 0), 0),
          0,
        );
      frame(s, x(j) + 0.5, y(a) + 1, cw - 1, y(b) + hs[b]! - y(a) - 2);
      if (j === asideAt) s.write("finding", [{ text: t, size: big, weight: "f" }], x(j) + cw + 5, (y(a) + y(b) + hs[b]!) / 2 - big * 0.62);
      else s.write("finding", [{ text: t, size: big, weight: "f" }], x(j) + cw / 2, y(b) + hs[b]! + 2, "middle", { halo: true });
    }
  let foot = ys[nr]!;
  if (!tile && F.col.length && !clock(g)) {
    for (const j of F.col) {
      const v = column(q, j),
        t = way === "with" ? `${hits(v)} of ${nr}` : number(total(v), 0),
        w = s.m(t, big, "f");
      s.write(
        "finding",
        [{ text: t, size: big, weight: "f" }],
        Math.max(w / 2, Math.min(s.w - EDGE - w / 2, tick ? x(j) + cw / 2 : x(j) + w / 2)),
        foot + 6,
        "middle",
      );
    }
    foot += big * LEAD + 8;
  }
  if (F.right && !tile) {
    const right = q.R.reduce((a, _, i) => a + (q.at[i]![i] ?? 0), 0);
    const share = `${Math.round((100 * right) / Math.max(1, total(q.at.flat())))}%`;
    // It stands at the foot of the column of what each row had right, and says what it is: under the first column it read as that column's own.
    s.write(
      "finding",
      [
        { text: share, size: big, weight: "f" },
        { text: "right in all", size: tz },
      ],
      ends ? s.w - EDGE : left,
      foot + 6,
      ends ? "end" : "start",
    );
    foot += (big + tz) * LEAD + 8;
  }
  if (near1) {
    const all1 = total(all.at.flat()),
      out = all1 - total(q.at.flat()),
      t = `The other ${all.R.length - nr} hours had ${number(out, 0)} of the ${number(all1, 0)}.`;
    s.keep.push(t);
    s.said.push(t);
  }
  s.h = tile ? H * nr : foot + 3;
  answers(s, grid, g, M, first1);
}

/** A page or a tile of measured values. */
function values(s: Scene, g: Graph): void {
  const tile = s.tall !== undefined,
    q0 = gridOf(g),
    link = kind(g) === "link",
    tz = tickSize(s),
    z = s.tag,
    F0 = focusOf(g, q0);
  const [q, F] = tile && !link ? closeUp(q0, F0, 14, 18) : [q0, F0],
    nr = q.R.length,
    nc = link ? q.C.length - 1 : q.C.length,
    vs = q.at.flat().filter((v): v is number => v !== null),
    lo = Math.min(...vs),
    hi = Math.max(...vs),
    signed = link || lo < 0,
    apart = !signed && lo > hi * 0.5,
    flat = (v: number) => Number(v.toFixed(dpOf(g))),
    step = (v: number): number => {
      const f = apart
        ? (v - lo) / Math.max(1e-9, hi - lo)
        : Math.abs(v) / (link && !set(g, "both", false) ? 1 : Math.max(Math.abs(lo), Math.abs(hi), 1e-9));
      return !apart && !flat(v) ? 0 : Math.max(1, Math.min(5, Math.ceil(f * 5 - 1e-9)));
    };
  const nameW = Math.max(...q.R.map((n, i) => s.m(short(n), z, F.row.includes(i) ? "b" : "r"))),
    left = tile || link ? 0 : Math.min(s.w * (s.phone ? 0.34 : 0.28), nameW) + (s.phone ? 8 : 16),
    numW = Math.max(...vs.map((v) => s.m(shown(g, v), tz, "b"))),
    tail = link && !tile ? Math.max(...q.C.map((n, j) => s.m(short(n), z, "b") + EDGE - ((nc - j) * (s.w - 60)) / nc)) : 0,
    cw = (s.w - left - Math.max(0, tail) - (tile ? 0 : EDGE)) / nc;
  // The number stands beside its dot, or under it, or waits for the press where neither has room.
  const rmax0 = tile ? 99 : s.phone ? 10 : 12,
    side = !tile && cw >= numW + 2 * rmax0 + 12,
    below = !tile && !side && cw >= numW + 3 && nr <= 14,
    H = tile ? (s.tall ?? s.w * 0.75) / (link ? nr - 1 : nr) : below ? 2 * rmax0 + tz * LEAD + 8 : Math.max(20, Math.min(36, 520 / nr)),
    rmax = Math.min(rmax0, cw / 2 - 2, (below ? 2 * rmax0 + 4 : H) / 2 - 2),
    rad = (k: number) => (k ? rmax * (0.24 + 0.152 * k) : 1.1);
  const hd = tile || link ? { at: [], h: 0 } : heads(s, q.C, (j) => left + j * cw, cw, true, F.col),
    top = tile ? (link ? -H : 0) : link ? 0 : hd.h + 9,
    x = (j: number) => left + j * cw,
    y = (i: number) => top + i * H,
    M: Mark[] = [],
    hotK: number[] = [],
    P = new Map<string, [number, number][]>();
  if (!tile && !link)
    for (const [j, h] of hd.at.entries()) {
      const on = F.col.includes(j);
      s.write(
        on ? "finding>marks" : "groups>marks",
        h.lines.map((text) => ({ text, size: tz, ...(on ? { weight: "b" as const } : { tick: true }) })),
        h.x,
        h.y,
        h.anchor,
      );
      if (h.drop) s.line("ground", `M${r1(h.drop[0])} ${r1(h.drop[1])}V${r1(h.drop[2])}`, "gx-tick");
    }
  if (!link)
    s.line(
      "ground",
      Array.from(
        { length: nr + (tile ? -1 : 1) },
        (_, i) => `M${r1(Math.max(0, left - 4))} ${r1(tile ? (i + 1) * H : y(i))}H${r1(s.w - (tile ? 0 : EDGE))}`,
      ).join(""),
      "gx-grid",
    );
  else s.line("ground", Array.from({ length: nr - 1 }, (_, i) => `M0 ${r1(y(i + 2))}H${r1(Math.min(s.w, x(i + 1)))}`).join(""), "gx-grid");
  q.R.forEach((n, i) => {
    const on = F.row.includes(i) || (link && F.runs.some((r) => r.i === i || r.from === i)),
      mid = y(i) + H / 2;
    if (!tile)
      beside(
        s,
        on ? "finding>marks" : "groups>marks",
        (link ? [short(n)] : fitRows(s, short(n), left - (s.phone ? 6 : 12), on ? "b" : "r", 2)).map((text) => ({
          text,
          ...(on ? { weight: "b" as const } : { tick: true }),
        })),
        link ? x(i) + 2 : 0,
        mid,
      );
    q.C.forEach((_, j) => {
      const v = q.at[i]![j];
      if (v === null || v === undefined) return;
      const hot = lit(F, i, j),
        shade = hot ? "strong" : "soft",
        k = step(v),
        t = shown(g, v),
        cx = side ? x(j) + rmax + 4 : x(j) + cw / 2,
        cy = below ? y(i) + rmax + 5 : mid,
        key = `${shade} ${flat(v) < 0 ? "open" : "full"} ${k}`;
      (P.get(key) ?? P.set(key, []).get(key)!).push([cx, cy]);
      M.push({ x: cx, y: cy, k: q.id[i]![j]!, shade });
      if (hot) hotK.push(q.id[i]![j]!);
      const f = F.runs.some((r) => r.i === i && r.from === j),
        z1 = f && !s.phone && side ? 17 : tz;
      if (side)
        beside(
          s,
          hot ? "finding>groups" : "groups",
          [{ text: t, size: z1, ...(hot ? { weight: f ? ("f" as const) : ("b" as const) } : { tone: "muted" as const, tick: true }) }],
          cx + rmax + 5,
          cy,
        );
      else if (below)
        s.write(
          hot ? "finding>groups" : "groups",
          [{ text: t, size: tz, ...(hot ? { weight: "b" as const } : { tone: "muted" as const, tick: true }) }],
          cx,
          cy + rmax + 1,
          "middle",
        );
      if (f) frame(s, x(j) + 0.5, y(i) + 1.5, cw - 1, H - 3);
    });
  });
  for (const [key, pts] of [...P].sort()) {
    const [shade, open, k] = key.split(" ");
    discs(s, shade === "strong" ? "finding>marks" : "marks", shade as "soft" | "strong", pts, rad(Number(k)), open === "open");
  }
  let foot = y(nr);
  if (!tile && !side && !below) {
    // With no numbers in the cells, the five sizes are named under them.
    const top5 = link && !set(g, "both", false) ? 1 : apart ? hi : Math.max(Math.abs(lo), Math.abs(hi)),
      low5 = apart ? lo : 0;
    let cx = left;
    const cy = foot + 8 + rmax;
    for (let k = 1; k <= 5; k++) {
      const t = say(low5 + ((top5 - low5) * k) / 5, dpOf(g), k === 5 ? g.col("v")?.unit : undefined);
      discs(s, "marks", "soft", [[cx + rmax, cy]], rad(k));
      beside(s, "ground", [{ text: t, size: tz, tone: "muted", tick: true }], cx + rmax * 2 + 4, cy);
      cx += rmax * 2 + s.m(t, tz, "r") + (s.phone ? 11 : 18);
    }
    foot = cy + rmax + 6;
  }
  s.h = tile ? H * (link ? nr - 1 : nr) : foot + 3;
  answers(s, grid, g, M, hotK);
}

/* ---------------- words ---------------- */

const mentions = (g: Graph): string => ones(g) || "records";
function count(g: Graph, brief: boolean): string {
  const q = gridOf(g),
    K = kind(g),
    T = total(q.at.flat()),
    k = per(g, q),
    n = number(T, 0),
    w = mentions(g),
    c = colsAre(g),
    one = single(c);
  if (K === "link" && set(g, "both", false))
    return brief ? "Bigger means more often together." : "The bigger the dot, the more often the two came together.";
  if (K === "link")
    return brief
      ? "Bigger means a closer link; an open ring means opposite ways."
      : "The bigger the dot, the closer the link. A ring means one goes up as the other goes down.";
  if (K === "value") {
    const neg = g.val("v").some((v) => (v ?? 0) < 0),
      what = low(g.name("v"));
    return neg
      ? brief
        ? "Bigger means further from zero; a ring is below it."
        : `The bigger the dot, the further the ${what} is from zero. A ring is below it.`
      : brief
        ? `Bigger means more.`
        : `The bigger the dot, the higher the ${what}.`;
  }
  if (K === "tick")
    return brief || !g.r.set?.cols
      ? `A dot for each ${one === "column" ? "one that had it" : `${one} that had it`}.`
      : `${cap(number(q.C.length, 0))} ${c}. A dot for each ${one} that had it.`;
  const dot = k > 1 ? `one dot for every ${number(k, 0)}` : "one dot each";
  if (same(g)) return brief ? `${n} ${w}. The diagonal is right.` : `${n} ${w}, ${dot}. Those on the diagonal are right.`;
  return ones(g) || clock(g)
    ? `${n} ${w}, ${dot}.`
    : k === 1 && CODES.test(`${g.name("name")} ${rowsAre(g)}`)
      ? "A dot for each time it came up."
      : `${n} in all, ${dot}.`;
}
/** A cell in words: "hid, heed: 31 of 88, 35%". */
const cellSaid = (g: Graph, q: Grid, i: number, j: number): string => {
  const v = q.at[i]![j] ?? 0;
  return dots(g)
    ? kind(g) === "tick"
      ? v
        ? "yes"
        : "no"
      : same(g)
        ? `${number(v, 0)} of ${number(total(q.at[i]!), 0)}, ${Math.round(share(q, i, j))}%`
        : number(v, 0)
    : q.at[i]![j] === null
      ? "none"
      : shown(g, v);
};
function speak(g: Graph): string {
  const q = gridOf(g),
    F = focusOf(g, q),
    K = kind(g),
    out: string[] = [],
    way = wayOf(g);
  for (const r of F.runs)
    out.push(
      r.to > r.from
        ? `${q.R[r.i]}, ${q.C[r.from]} to ${hourName1(q.C[r.to]!)}: ${number(total(q.at[r.i]!.slice(r.from, r.to + 1)), 0)}`
        : `${q.R[r.i]} ${same(g) && K !== "link" ? "taken for" : "and"} ${q.C[r.from]}: ${cellSaid(g, q, r.i, r.from)}`,
    );
  const row = (i: number) =>
      dots(g)
        ? way === "with"
          ? `${q.R[i]}: ${hits(q.at[i]!)} of ${q.C.length}`
          : `${q.R[i]}: ${number(total(q.at[i]!), 0)}`
        : `${q.R[i]}: ${q.C.flatMap((c, j) => (q.at[i]![j] === null ? [] : [`${c} ${shown(g, q.at[i]![j]!)}`]))
            .slice(0, 8)
            .join(", ")}`,
    col = (j: number) =>
      `${q.C[j]}: ${dots(g) ? (way === "with" ? `${hits(column(q, j))} of ${q.R.length}` : number(total(column(q, j)), 0)) : `${q.R.length} values`}`;
  if (K === "link" && F.row.length) {
    const a = F.row[0]!;
    out.push(
      `${q.R[a]} with ${q.R.flatMap((n, i) => {
        const v = i > a ? q.at[i]![a] : q.at[a]![i];
        return i === a || v === null || v === undefined ? [] : [`${n} ${shown(g, v)}`];
      }).join(", ")}`,
    );
  } else out.push(...F.row.map(row), ...F.col.map(col));
  if (!out.length || (dots(g) && !same(g)))
    out.push(
      ...q.R.map((_, i) => i)
        .filter((i) => !F.row.includes(i))
        .slice(0, 7)
        .map(row),
    );
  if (same(g) && K !== "link") {
    const right = q.R.reduce((a, _, i) => a + (q.at[i]![i] ?? 0), 0);
    out.push(`${Math.round((100 * right) / Math.max(1, total(q.at.flat())))}% were right in all`);
  }
  return `${out.join("; ")}.`;
}
const hourName1 = (n: string): string => {
  const h = hourAt(n) + 1;
  return h === 24 ? "midnight" : h === 12 ? "noon" : `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
};
function table(g: Graph): Sheet {
  const q = gridOf(g),
    d = dots(g),
    taken = same(g) && d,
    K = kind(g);
  return {
    heads: [g.name("name") || cap(g.r.names.row ?? "Row"), ...q.C, ...(d ? [taken ? "Right" : "In how many", "All"] : [])],
    rows: q.R.map((r, i) => [
      r,
      ...q.C.map((_, j) => {
        const v = q.at[i]![j];
        return v === null ? "" : K === "tick" ? (v ? "Yes" : "No") : taken && v ? `${number(v!, 0)} (${Math.round(share(q, i, j))}%)` : shown(g, v!);
      }),
      ...(d ? [taken ? `${Math.round(share(q, i, i))}%` : `${hits(q.at[i]!)} of ${q.C.length}`, number(total(q.at[i]!), 0)] : []),
    ]),
  };
}
const FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function own(g: Graph): string {
  const q = gridOf(g),
    K = kind(g),
    cells = q.R.flatMap((_, i) => q.C.map((_, j) => ({ i, j, v: q.at[i]![j] }))).filter(
      (c): c is { i: number; j: number; v: number } => c.v !== null && c.v !== undefined,
    ),
    top = (f: (c: { i: number; j: number; v: number }) => number) => [...cells].sort((a, b) => f(b) - f(a) || a.i - b.i)[0]!,
    nm = (s: string) => short(s);
  if (K === "link") {
    const c = top((x) => Math.abs(x.v));
    return set(g, "both", false)
      ? `${nm(q.R[c.i]!)} and ${low(nm(q.C[c.j]!))} came together most often, ${shown(g, c.v)} times`
      : `${nm(q.R[c.i]!)} and ${low(nm(q.C[c.j]!))} were linked most closely, at ${shown(g, c.v)}`;
  }
  if (K === "value") {
    const c = top((x) => x.v);
    return `${nm(q.R[c.i]!)} was highest of all in ${nm(q.C[c.j]!)}, at ${shown(g, c.v)}`;
  }
  if (same(g)) {
    const c = top((x) => (x.i === x.j ? -1 : share(q, x.i, x.j)));
    return `\u201c${nm(q.R[c.i]!)}\u201d was taken for \u201c${nm(q.C[c.j]!)}\u201d ${Math.round(share(q, c.i, c.j))}% of the time`;
  }
  if (clock(g)) {
    const c = top((x) => x.v);
    return `${q.R[c.i]} at ${q.C[c.j]} was the busiest hour, with ${number(c.v, 0)}`;
  }
  if (K === "tick" || CODES.test(g.name("name"))) {
    const w = q.R.map((_, i) => hits(q.at[i]!)),
      i = w.indexOf(Math.max(...w));
    return `${nm(q.R[i]!)} came up in ${w[i]} of ${q.C.length}${g.r.set?.cols ? ` ${colsAre(g)}` : ""}`;
  }
  // Rows that are years have no name to lead with, so the column that comes to the most does.
  if (q.R.every((r) => /^\d+$/.test(r))) {
    const w = q.C.map((_, j) => total(column(q, j))),
      j = w.indexOf(Math.max(...w));
    return `${FULL[monthAt(q.C[j]!)] ?? nm(q.C[j]!)} had ${number(w[j]!, 0)} of the ${number(total(w), 0)}`;
  }
  const c = top((x) => x.v);
  return `${nm(q.R[c.i]!)} with ${nm(q.C[c.j]!)} was the commonest pairing, ${number(c.v, 0)} of ${number(total(q.at.flat()), 0)}`;
}
const MIXED =
  /\b(?:heard|saw|shown|played|given|read|told)\b.{1,40}\b(?:answered|replied|wrote|chose|clicked|typed|picked|ticked)\b|\b(?:mistook|mistak\w+|confus\w+|mix(?:ed|es|ing)? up|taken for|took|called|misread\w*|heard as|sorted as|read as|labell?ed|classed|misclassif\w+)\b/i;
const long1 = (F: Focus): boolean => F.runs[0]!.from === F.runs[0]!.to;
function means(g: Graph, title: string): Fault[] {
  const q = gridOf(g),
    F = focusOf(g),
    K = kind(g),
    t = title,
    top = /\b(?:most|commonest|biggest|busiest|worst time|highest|largest|top|strongest|closest|longest|worst|peak\w*)\b/i.test(t),
    least = /\b(?:least|fewest|lowest|quietest|smallest|rarest|weakest)\b/i.test(t);
  if (q.R.length < 2 || q.C.length < 2) return [{ rule: "M7", what: "one line of cells is no grid", ask: "Which two lists does your table cross?" }];
  if (!g.val(part(g)).some((v) => v)) return [{ rule: "M7", what: "every cell is empty" }];
  if (!F.runs.length && !F.row.length && !F.col.length && !F.right && !same(g))
    return [{ rule: "M5", what: "the title names no row, column or cell of the grid" }];
  // "Most often mistook a wren for a robin" speaks of the mistakes alone: no other pair was mixed up more, and the ones it got right aren't in it.
  if (
    dots(g) &&
    same(g) &&
    F.runs.length === 1 &&
    long1(F) &&
    F.runs[0]!.i !== F.runs[0]!.from &&
    MIXED.test(t) &&
    !/\b(?:was|were|is|are|got) (?:most(?:ly| often)?|mainly|usually) /i.test(t) &&
    /\b(?:most(?:ly| often)?|mainly|usually|commonest|biggest|worst)\b/i.test(t)
  ) {
    const r = F.runs[0]!,
      mine = q.at[r.i]![r.from] ?? 0,
      worse = q.R.some((_, i) => q.C.some((_c, j) => i !== j && (q.at[i]![j] ?? 0) > mine));
    return worse ? [{ rule: "M11", what: "the title names the commonest mistake, and another was made more often" }] : [];
  }
  // "Mostly taken for", "most often by car": the cell holds more than any other of its row.
  if (
    dots(g) &&
    !clock(g) &&
    F.runs.length === 1 &&
    F.runs[0]!.from === F.runs[0]!.to &&
    /\b(?:mostly|mainly|usually|most often|most of the time)\b/i.test(t)
  ) {
    const r = F.runs[0]!;
    if (q.C.some((_, j) => (q.at[r.i]![j] ?? 0) > (q.at[r.i]![r.from] ?? 0)))
      return [{ rule: "M11", what: "the title says mostly, and another cell of the row holds more" }];
  }
  if (dots(g) && same(g) && F.runs.length === 1 && /\b(?:often|usually|regularly|kept)\b/i.test(t)) {
    const r = F.runs[0]!;
    if (r.i !== r.from && q.C.some((_, j) => j !== r.i && (q.at[r.i]![j] ?? 0) > (q.at[r.i]![r.from] ?? 0)))
      return [{ rule: "M11", what: "the title says often, and that name was taken for another more often still" }];
  }
  if (K === "value" && top && F.row.length === 1 && !F.runs.length) {
    const mean = (r: (number | null)[]) => total(r) / Math.max(1, r.filter((v) => v !== null).length),
      f = [mean, (r: (number | null)[]) => Math.max(...r.map((v) => v ?? -Infinity))].map((h) => q.at.map(h));
    if (!f.some((v) => v[F.row[0]!]! >= Math.max(...v) - 1e-9)) return [{ rule: "M11", what: "the title says the most and another row has more" }];
  }
  // "The most" has to be the most by one way of counting or another.
  const best = (mine: number[], all: number[]) => mine.some((m) => (top ? m >= Math.max(...all) - 1e-9 : m <= Math.min(...all) + 1e-9));
  if (top !== least && !/\b(?:almost|at (?:most|least)|most (?:of|people|were|had|were))\b/i.test(t) && dots(g)) {
    const say1 = [{ rule: "M11" as const, what: `the title says ${top ? "the most" : "the least"} and the grid doesn't` }];
    if (F.row.length === 1 && !F.runs.length) {
      const f = [total, hits].map((h) => q.at.map(h));
      if (!same(g) && !f.some((v, k) => (k === 0 || new Set(v).size > 1) && best([v[F.row[0]!]!], v))) return say1;
    }
    if (F.col.length === 1 && !F.runs.length) {
      const f = [total, hits].map((h) => q.C.map((_, j) => h(column(q, j))));
      if (!same(g) && !f.some((v, k) => (k === 0 || new Set(v).size > 1) && best([v[F.col[0]!]!], v))) return say1;
    }
    // The busiest time of a week is busier than any other stretch as long, on any day.
    if (clock(g) && F.runs.length === 1 && top) {
      const r = F.runs[0]!,
        long = r.to - r.from + 1,
        sum = (i: number, j: number) => total(q.at[i]!.slice(j, j + long)),
        mine = sum(r.i, r.from);
      if (q.R.some((_, i) => q.C.some((_, j) => j + long <= q.C.length && (i !== r.i || Math.abs(j - r.from) >= long) && sum(i, j) > mine)))
        return say1;
    }
    if (
      clock(g) &&
      F.runs.length === 1 &&
      long1(F) &&
      top &&
      q.R.some((_, i) => q.C.some((_, j) => (q.at[i]![j] ?? 0) > (q.at[F.runs[0]!.i]![F.runs[0]!.from] ?? 0)))
    )
      return say1;
    if (!clock(g) && F.runs.length === 1 && F.runs[0]!.from === F.runs[0]!.to && top) {
      const r = F.runs[0]!,
        cells = q.R.flatMap((_, i) => q.C.map((_, j) => [i, j] as const)).filter(([i, j]) => !same(g) || i !== j),
        m = [(i: number, j: number) => q.at[i]![j] ?? 0, (i: number, j: number) => share(q, i, j)];
      if (
        !m.some(
          (f) =>
            f(r.i, r.from) >= Math.max(...cells.map(([i, j]) => f(i, j))) - 1e-9 ||
            f(r.i, r.from) >= Math.max(...q.C.map((_, j) => (same(g) && j === r.i ? 0 : f(r.i, j)))) - 1e-9 ||
            f(r.i, r.from) >= Math.max(...q.R.map((_, i) => (same(g) && i === r.from ? 0 : f(i, r.from)))) - 1e-9,
        )
      )
        return say1;
    }
  }
  if (set(g, "both", false)) {
    const r = F.runs[0],
      vs = q.at.flat().filter((v): v is number => v !== null);
    return r && F.runs.length === 1 && (top || /\bmore\b[^.]*\bthan any\b/i.test(t)) && (q.at[r.i]![r.from] ?? 0) < Math.max(...vs)
      ? [{ rule: "M11", what: "the title says the most, and another pair came together more often" }]
      : [];
  }
  if (K === "link" && F.runs.length === 1) {
    const v = q.at[F.runs[0]!.i]![F.runs[0]!.from] ?? 0,
      down = /\b(?:more|higher)\b[^.]*\b(?:less|lower|fewer|worse)\b|\b(?:less|lower|fewer)\b[^.]*\b(?:more|higher|better)\b/i.test(t),
      up = /\bmore\b[^.]*\bmore\b|\bmore\b[^.]*\b(?:higher|better)\b/i.test(t);
    if ((down && v > 0) || (up && !down && v < 0)) return [{ rule: "M11", what: "the title has the link the wrong way round" }];
  }
  return [];
}

export const grid: Form = {
  id: "grid",
  offers,
  fromFile,
  fromCopied: (p, paper) => (p.kind === "whole" ? null : finished(grid, p, paper, { across: 3, title: true })),
  facts,
  count,
  speak,
  table,
  own,
  draw: (s, g) => (dots(g) ? counts(s, g) : values(s, g)),
  tile: (s, g) => (dots(g) ? counts(s, g) : values(s, g)),
  press(g, k) {
    const q = gridOf(g),
      i = q.R.indexOf(word(g, "name", k)),
      j = q.C.indexOf(word(g, "across", k)),
      F = focusOf(g, q),
      v = q.at[i]![j] ?? 0,
      d = dots(g),
      taken = same(g) && d;
    return {
      title: `${q.R[i]}, ${q.C[j]}`,
      rows: [
        {
          shade: lit(F, i, j) ? "strong" : "soft",
          text: d
            ? kind(g) === "tick"
              ? "Yes"
              : `${number(v, 0)}${ones(g) ? ` ${v === 1 ? single(ones(g)) : ones(g)}` : ""}`
            : `${g.name("v")} ${shown(g, v)}`,
        },
        ...(taken
          ? [{ text: `${Math.round(share(q, i, j))}% of the ${number(total(q.at[i]!), 0)} for ${q.R[i]}` }, ...(i === j ? [{ text: "Right" }] : [])]
          : []),
      ],
    };
  },
  means: (g, a) => means(g, a.title ?? titleOf(g)),
};
