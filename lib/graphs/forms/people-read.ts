import { bookOf, meaningOf } from "../book";
import { personLike } from "../person";
import { plainName, unitFactor } from "../num";
import type { Col } from "../table";
import type { Copied, Material, Paper, Table } from "./types";
import { colOf, has, kept, mean, median, plural, squash } from "./kit";

/** One person in one condition: `k` is only a number to tell them apart by. Whoever it is stays in the file. */
export type One = { k: number; at: number; by: number; v: number };
export type People = {
  t: Table;
  ones: One[];
  ats: string[];
  bys: string[];
  /** Where each condition stands on a scale, 0, 60 and 120 degrees. */ xs?: number[];
  /** The same people were in every condition. */ same: boolean;
  /** What one point is of: each person's average or median over several goes. */ of?: "average" | "median";
  /** Places a person's own number is known to. */ fine: number;
  /** Decimals of a second, where every one was typed as a stopwatch shows it. */ clock?: number;
  /** What stands over the people. */ mid: "mean" | "median";
  y?: Col;
  who: string;
  notes: string[];
};
/** Each person was in one condition only, so that nobody has a line to draw. */
export const apart = (ones: readonly One[]): boolean => {
  const at = new Map<number, number>();
  return ones.every((o) => at.set(o.k, at.get(o.k) ?? o.at).get(o.k) === o.at) && at.size >= 5;
};
export type Asked = { v: number; dp: number };

const PEOPLE =
  /^(?:person|people|participant|respondent|response|responder|student|pupil|child|children|patient|volunteer|player|athlete|swimmer|runner|rider|cyclist|user|listener|speaker|reader|viewer|judge|taster|teacher|nurse|worker|driver|customer|visitor|musician|dancer|gymnast|baby|infant|adult|teenager|subject|reply|replie)s?$/i;
export const isPerson = (w: string): boolean =>
  PEOPLE.test(squash(w).split(/\s+/).pop() ?? "") || personLike(squash(w).split(/\s+/).pop()?.replace(/s$/i, "") ?? "");
const said = (c: Col): string => plainName(c.name).replace(/([a-z])([A-Z])/g, "$1 $2");
/** Whose row it is: the code, and the group with it where every group numbers its own people from 1. */
const codeOf = (t: Table, c: Col, i: number): string => {
  const w = c.raw[i]!.trim();
  return w && t.anew ? [w, ...t.anew.map((n) => (t.cols.find((q) => q.name === n)?.raw[i] ?? "").trim())].join("|") : w;
};
/** The column that says whose row it is, and whether each person has several. */
export function personIn(t: Table): { c: Col; many: boolean } | null {
  if (t.things) return null;
  const c = t.cols.find((q) => !q.made && personLike(squash(said(q).replace(/_/g, " "))) && q.raw.length >= t.n);
  if (!c) return null;
  const rows = kept(t),
    n = new Set(rows.map((i) => codeOf(t, c, i))).size;
  return n >= 5 ? { c, many: n <= rows.length / 2 } : null;
}
/** What one of them is called: "child" where the column is headed Child, and "person" for a code nobody says aloud. */
export function whoOf(t: Table, c: Col | undefined, told = "", text = ""): string {
  if (told && isPerson(told) && !/^responses?$/i.test(told)) return told.toLowerCase();
  const w = /^[a-z]+/i.exec(said(c ?? t.cols[0]!))?.[0]?.toLowerCase() ?? "",
    one = w.replace(/s$/, "");
  if (isPerson(one) && (PEOPLE.test(one) || !personLike(one) || one.length > 4) && !/^(?:subject|respon\w+|participant|infant)$/.test(one))
    return one;
  for (const q of ["student", "pupil", "child", "patient", "player", "volunteer"])
    if (new RegExp(`\\b\\d+ (?:\\w+ )?${plural(q, 2)}\\b`, "i").test(text)) return q;
  return "person";
}
const codes = (c: Col, rows: readonly number[]): string[] => {
  const all = [...new Set(rows.map((i) => (c.raw[i] ?? "").trim()).filter(Boolean))];
  return c.num ? all.sort((a, b) => Number(a) - Number(b)) : c.levels ? c.levels.filter((l) => all.includes(l)) : all;
};
export type Split = { c: Col; levels: string[] };
/** The columns that part the rows into a few sets: a page seen, an angle, a dose. */
export function splits(t: Table, rows: readonly number[], not: readonly (Col | undefined)[]): Split[] {
  return t.cols
    .filter((c) => !c.made && !not.includes(c) && c.type !== "date" && c.raw.length >= t.n)
    .map((c) => ({ c, levels: codes(c, rows) }))
    .filter(
      (q) =>
        q.levels.length >= 2 && q.levels.length <= 9 && q.levels.every((l) => l.length < 60) && !/^(?:trial|order|block|session)\b/i.test(said(q.c)),
    );
}
/** Columns somebody measured, no code and no yes or no. */
export const measures = (t: Table, not: readonly (Col | undefined)[]): Col[] =>
  t.cols.filter((c) => !!c.num && c.type === "number" && !not.includes(c) && new Set(kept(t).map((i) => c.num![i])).size > 5);

/** Each person's own average in each condition. */
export function gather(
  t: Table,
  who: Col | null,
  y: Col,
  at: Split,
  by: Split | null,
  of: "average" | "median",
): { ones: One[]; people: Map<string, number> } {
  const cells = new Map<string, number[]>(),
    people = new Map<string, number>();
  for (const i of kept(t)) {
    if (!has(y, i)) continue;
    const a = at.levels.indexOf((at.c.raw[i] ?? "").trim()),
      b = by ? by.levels.indexOf((by.c.raw[i] ?? "").trim()) : 0,
      w = who ? codeOf(t, who, i) : String(i);
    if (a < 0 || b < 0 || !w) continue;
    if (!people.has(w)) people.set(w, people.size);
    const k = `${people.get(w)}|${a}|${b}`;
    (cells.get(k) ?? cells.set(k, []).get(k)!).push(y.num![i]!);
  }
  const ones = [...cells].map(([k, v]) => {
    const [p, a, b] = k.split("|").map(Number);
    return { k: p!, at: a!, by: b!, v: of === "median" ? median(v) : mean(v) };
  });
  return { ones, people };
}
/** Whether most people were in every condition of their own set. */
export function together(ones: readonly One[], ats: number): boolean {
  const n = new Map<number, Set<number>>();
  for (const o of ones) (n.get(o.k) ?? n.set(o.k, new Set()).get(o.k)!).add(o.at);
  return n.size >= 5 && [...n.values()].filter((s) => s.size === ats).length >= n.size * 0.7;
}
export const middleOf = (ones: readonly One[], at: number, by: number, mid: "mean" | "median"): number | null => {
  const v = ones.filter((o) => o.at === at && o.by === by).map((o) => o.v);
  return v.length ? (mid === "median" ? median(v) : mean(v)) : null;
};
const agrees = (v: number | null, a: Asked | null): boolean => !a || (v !== null && Math.abs(v - a.v) <= 0.5 * 10 ** -a.dp * 1.02 + 1e-9);
const digits = (a: Asked | null): number =>
  a
    ? Math.abs(a.v)
        .toFixed(a.dp)
        .replace(/^0?\.0*/, "")
        .replace(".", "")
        .replace(/^0+/, "").length
    : 0;
const perms = (n: number, of: number): number[][] => {
  const out: number[][] = [],
    go = (l: number[]) => {
      if (l.length === n) out.push(l);
      else for (let k = 0; k < of; k++) if (!l.includes(k)) go([...l, k]);
    };
  go([]);
  return out;
};
const words = (s: string): string[] =>
  squash(s)
    .toLowerCase()
    .split(/[^a-z0-9%]+/)
    .filter((w) => w.length > 2 || /\d/.test(w));
/** How well a level goes by the name the numbers were copied under. */
const like = (t: Table, c: Col, level: string, name: string): number => {
  const L = new Set([...words(level), ...words(meaningOf(t, c.name, level) ?? "")]),
    N = words(name);
  return N.filter((w) => L.has(w)).length + (squash(level).toLowerCase() === squash(name).toLowerCase() ? 2 : 0);
};
/**
 * Which level goes under which name, so that every average is the one that was copied: `want[row][across]`. Null where one of them isn't.
 */
function fit(
  t: Table,
  got: (r: number, c: number) => number | null,
  want: (Asked | null)[][],
  R: Split | null,
  C: Split,
  rows: string[],
  across: string[],
): { r: number[]; c: number[] } | null {
  const nr = R ? R.levels.length : 1,
    nc = C.levels.length;
  if (want.length !== (R ? nr : 1) || across.length !== nc || nr > 4) return null;
  let best: { r: number[]; c: number[]; s: number } | null = null;
  for (const r of perms(want.length, nr)) {
    const can = across.map((_, j) =>
      Array.from({ length: nc }, (_, k) => k).filter((k) => want.every((w, i) => agrees(got(r[i]!, k), w[j] ?? null))),
    );
    if (can.some((l) => !l.length)) continue;
    const c: number[] = [];
    // Two levels with the same average are told apart by their names.
    for (const j of across.map((_, k) => k).sort((a, b) => can[a]!.length - can[b]!.length)) {
      const k = can[j]!.filter((q) => !c.includes(q)).sort(
        (a, b) => like(t, C.c, C.levels[b]!, across[j]!) - like(t, C.c, C.levels[a]!, across[j]!),
      )[0];
      if (k === undefined) break;
      c[j] = k;
    }
    if (c.filter((q) => q !== undefined).length !== nc) continue;
    const s =
      across.reduce((a, n, j) => a + like(t, C.c, C.levels[c[j]!]!, n), 0) +
      (R ? rows.reduce((a, n, i) => a + like(t, R.c, R.levels[r[i]!]!, n), 0) : 0);
    if (!best || s > best.s) best = { r, c, s };
  }
  return best;
}
/** A code column's word for a level, or the level itself. */
export const levelSaid = (t: Table, c: Col, l: string): string => {
  const w = bookOf(t).get(c.name)?.to.get(l.toLowerCase());
  return w ? w.replace(/\s*\(.*$/, "") : l;
};

/** The same number of columns, of one unit, whose averages come back once everybody with a gap in any of them is out. */
function complete(Y: Col[], sets: number[][], want: (Asked | null)[][]): { cols: Col[]; rows: number[][] } | null {
  const n = want[0]!.length;
  if (n > 5) return null;
  let tries = 0,
    out: { cols: Col[]; rows: number[][] } | null = null;
  const go = (cols: Col[]): void => {
    if (out || tries > 3000) return;
    if (cols.length < n) {
      for (const c of Y) if (!cols.includes(c) && (!cols[0] || (c.unit ?? "") === (cols[0].unit ?? ""))) go([...cols, c]);
      return;
    }
    tries++;
    const rows = sets.map((l) => l.filter((i) => cols.every((c) => has(c, i))));
    // Nobody was left out, or most were: that is another matter.
    if (rows.every((l, k) => l.length === sets[k]!.length) || rows.some((l, k) => l.length < 2 || l.length < sets[k]!.length * 0.5)) return;
    if (want.every((w, k) => cols.every((c, j) => agrees(mean(rows[k]!.map((i) => c.num![i]!)), w[j] ?? null)))) out = { cols, rows };
  };
  go([]);
  return out;
}
/** One row for each person and a column for each time they were measured: the columns whose averages, set by set, are the ones that were copied. */
function beside(
  t: Table,
  all: number[],
  want: (Asked | null)[][],
  rows: string[],
  across: string[],
  S: Split[],
): { cols: Col[]; rows: number[][] } | null {
  const Y = t.cols.filter((c) => !!c.num && !c.made && c.type !== "date" && new Set(all.map((i) => c.num![i])).size > 4).slice(0, 60);
  let best: { cols: Col[]; rows: number[][]; s: number } | null = null;
  for (const R of rows[0] ? S.filter((q) => q.levels.length === rows.length) : [null])
    for (const r of R ? perms(rows.length, rows.length) : [[0]]) {
      const sets = R ? r.map((l) => all.filter((i) => (R.c.raw[i] ?? "").trim() === R.levels[l])) : [all],
        cols: Col[] = [];
      for (const [j, name] of across.entries()) {
        const fits = Y.filter(
          (c) =>
            !cols.includes(c) &&
            want.every((w, k) => {
              const v = sets[k]!.filter((i) => has(c, i)).map((i) => c.num![i]!);
              return v.length > 1 && agrees(mean(v), w[j] ?? null);
            }),
        ).sort((a, b) => words(name).filter((q) => words(b.name).includes(q)).length - words(name).filter((q) => words(a.name).includes(q)).length);
        if (!fits.length) break;
        cols.push(fits[0]!);
      }
      const s = R ? rows.reduce((a, n, k) => a + like(t, R.c, R.levels[r[k]!]!, n), 0) : 0;
      if (cols.length === across.length) {
        if (!best || s > best.s) best = { cols, rows: sets, s };
        continue;
      }
      // "Four missed a visit and I left them out": the averages of those who were there every time.
      const whole = complete(Y, sets, want);
      if (whole && (!best || s > best.s)) best = { ...whole, s };
    }
  return best;
}
/** The people behind averages that were copied out of a write-up. Null where the file's own people don't give every one of them back. */
export function behindThem(p: Copied, m: Material, paper: Paper): People | null {
  const long = p.across.length > 1,
    want: (Asked | null)[][] = long
      ? p.rows.map((r) => r.cells.map((c) => c && { v: c.v, dp: c.dp }))
      : [p.rows.map((r) => (r.cells[0] ? { v: r.cells[0].v, dp: r.cells[0].dp } : null))],
    rows = long && p.rows.length > 1 ? p.rows.map((r) => r.name) : [""],
    across = long ? p.across.map((a) => a.name) : p.rows.map((r) => r.name),
    n = want.flat().filter(Boolean).length;
  if (n < 2 || n > 24 || across.length > 9 || rows.length > 4) return null;
  if (want.flat().reduce((a, q) => a + digits(q), 0) < 5) return null;
  const turned = rows[0] ? across.map((_, j) => want.map((w) => w[j] ?? null)) : null,
    at0 = long && p.across.every((a) => typeof a.at === "number") ? p.across.map((a) => a.at!) : undefined;
  for (const t of m.tables) {
    if (t.n < 5) continue;
    const P = personIn(t),
      all = kept(t),
      S = splits(t, all, [P?.c]),
      Y = t.cols.filter(
        (c) => !!c.num && (c.made || c.type === "number" || c.type === "order") && c !== P?.c && new Set(all.map((i) => c.num![i])).size > 5,
      );
    if (t.things || (!P && !isPerson(t.rowName))) continue;
    // One row for each person: two measurements side by side in two columns, or people parted by one or two things.
    if (!P?.many) {
      const w = long ? beside(t, all, want, rows, across, S) : null;
      if (w) {
        const ones = w.cols.flatMap((c, at) => w.rows.flatMap((l, by) => l.filter((i) => has(c, i)).map((i) => ({ k: i, at, by, v: c.num![i]! }))));
        if (together(ones, across.length))
          return {
            t,
            ones,
            ats: across,
            bys: rows[0] ? rows : [],
            ...(at0 ? { xs: at0 } : {}),
            same: true,
            mid: "mean",
            y: w.cols[0]!,
            who: whoOf(t, P?.c, "", paper.text),
            fine: Math.max(...w.cols.map((c) => c.dp)),
            notes: goneOf(
              all.filter((i) => w.cols.some((c) => has(c, i))).length - w.rows.flat().filter((i) => w.cols.some((c) => has(c, i))).length,
              whoOf(t, P?.c, "", paper.text),
              true,
            ),
          };
      }
      if (!p.swap && !crosses(want)) continue;
    }
    // As the numbers were copied first, a panel for each row of them, and only then the other way about.
    for (const [W, A, B] of [[want, rows, across] as const, ...(turned ? [[turned, across, rows] as const] : [])])
      for (const y of Y)
        for (const C of S)
          for (const R of rows[0] ? S.filter((q) => q !== C) : [null])
            for (const own of P?.many ? (["average", "median"] as const) : (["average"] as const)) {
              if (C.levels.length !== B.length || (R && R.levels.length !== A.length)) continue;
              const g = gather(t, P?.many ? P.c : null, y, C, R, own);
              // Timed in milliseconds and written up in seconds: the people go by the write-up's unit.
              const by1 = y.unit && p.unit ? (unitFactor(y.unit, p.unit) ?? 1) : 1;
              if (by1 !== 1) g.ones.forEach((o) => (o.v *= by1));
              for (const mid of ["mean", "median"] as const) {
                const f = fit(t, (r, c) => middleOf(g.ones, c, r, mid), W as (Asked | null)[][], R, C, [...A], [...B]);
                if (!f) continue;
                const same = together(g.ones, C.levels.length);
                // Many goes and one condition each: a dot for every person's own average.
                if (P?.many && !same && !apart(g.ones)) continue;
                const ones = g.ones.map((o) => ({ ...o, at: f.c.indexOf(o.at), by: R ? f.r.indexOf(o.by) : 0 }));
                return {
                  t,
                  ones,
                  ats: [...B],
                  bys: R ? [...A] : [],
                  ...(at0 && B === across ? { xs: at0 } : {}),
                  same,
                  ...(P?.many ? { of: own } : {}),
                  mid,
                  y,
                  who: whoOf(t, P?.c, "", paper.text),
                  fine: P?.many || y.made ? Math.max(y.made ? 0 : y.dp, 2) : y.dp,
                  notes: [],
                };
              }
            }
  }
  return null;
}
/** Two things over two occasions where the one ahead on the first is behind on the second. */
export function crosses(want: (Asked | null)[][]): boolean {
  if (want.length !== 2 || want.some((w) => w.length !== 2 || w.some((q) => !q))) return false;
  const [a, b] = want as Asked[][];
  return (a![0]!.v - b![0]!.v) * (a![1]!.v - b![1]!.v) < 0 && (a![0]!.v - a![1]!.v) * (b![0]!.v - b![1]!.v) < 0;
}
/** "4 patients left out, each with a number missing." */
const goneOf = (n: number, who: string, short: boolean): string[] =>
  n > 0
    ? [
        `${n} ${n === 1 ? who : who === "person" ? "people" : plural(who, 2)} left out${short ? (n === 1 ? ", with a number missing" : ", each with a number missing") : ""}.`,
      ]
    : [];
/** Headings over people a project was done with. A player or an athlete may be somebody everyone has heard of. */
const PRIVATE =
    /^(?:names?|person|people|participant|student|pupil|child|children|patient|volunteer|respondent|user|client|nurse|teacher|worker|colleague|learner|resident|parent|baby|infant|initials)\b/i,
  OURS =
    /\b(?:pupils?|students?|participants?|volunteers?|patients?|child(?:ren)?|colleagues?|friends?|classmates?|learners?|residents?|respondents?)\b/i;
/** Rows that were copied and are people themselves, by a code, "P01", "Child 9", or by the names of those who took part. */
export function themselves(p: Copied, m: Material, text: string): People | null {
  if (p.across.length < 2 || p.across.length > 9 || p.rows.length < 5 || p.rows.length > 400) return null;
  const code = p.rows.every((r) => /^[a-z]*[\s_#.-]*(?:[a-z]\s?)?\d{1,6}[a-z]?$/i.test(squash(r.name)));
  const t =
    m.tables.find((q) => q.from.file === p.from.file && (q.from.part ?? "") === (p.from.part ?? "") && personIn(q)) ??
    m.tables.find((q) => q.from.file === p.from.file);
  const own = t && personIn(t)?.c,
    had = own && new Set(own.raw.map((x) => squash(x).toLowerCase())),
    named =
      !!own &&
      !code &&
      PRIVATE.test(said(own)) &&
      (!/^names?$/i.test(said(own).trim()) || OURS.test(text)) &&
      p.rows.every((r) => had!.has(squash(r.name).toLowerCase()));
  if (!(code || named) || !t || !(isPerson(p.rowIs) || isPerson(squash(p.rows[0]!.name).replace(/[\s_#.-]*\d+$/, "")) || personIn(t))) return null;
  if (personIn(t)?.many) return null;
  const ones = p.rows.flatMap((r, k) => r.cells.flatMap((c, at) => (c && !c.bound ? [{ k, at, by: 0, v: c.v }] : [])));
  if (!together(ones, p.across.length)) return null;
  const xs = p.across.every((a) => typeof a.at === "number") ? p.across.map((a) => a.at!) : undefined;
  // Somebody the file has and these rows haven't is counted and never named.
  const P = personIn(t)?.c,
    names = new Set(p.rows.map((r) => squash(r.name).toLowerCase())),
    gone =
      P && p.rows.every((r) => P.raw.some((x) => squash(x).toLowerCase() === squash(r.name).toLowerCase()))
        ? kept(t).filter((i) => !names.has(squash(P.raw[i]!).toLowerCase()))
        : [],
    notes = goneOf(
      gone.length,
      whoOf(t, P, p.rowIs, text),
      gone.every((i) => t.cols.some((c) => !!c.num && !has(c, i))),
    );
  return {
    t,
    ones,
    ats: p.across.map((a) => a.name),
    bys: [],
    ...(xs ? { xs } : {}),
    same: true,
    mid: p.middle === "median" ? "median" : "mean",
    who: whoOf(t, personIn(t)?.c, p.rowIs, text),
    ...(p.rows.every((r) => r.cells.every((c) => !c || /^\d{1,3}:[0-5]\d(?:\.\d+)?$/.test(squash(c.text))))
      ? { clock: Math.max(...p.rows.flatMap((r) => r.cells.map((c) => (c?.text.split(".")[1] ?? "").length))) }
      : {}),
    fine: Math.max(0, ...p.rows.flatMap((r) => r.cells.map((c) => c?.dp ?? 0))),
    notes,
  };
}
/** For an offer: the same from a table and the parts its columns play. */
export function fromParts(t: Table, parts: Record<string, string>, set: Record<string, unknown>, text: string): People | null {
  const P = personIn(t),
    y = colOf(t, parts.v);
  if (parts.a && parts.b) {
    const A = colOf(t, parts.a),
      B = colOf(t, parts.b);
    if (!A?.num || !B?.num) return null;
    const rows = kept(t).filter((i) => has(A, i) && has(B, i));
    return {
      t,
      ones: rows.flatMap((i) => [
        { k: i, at: 0, by: 0, v: A.num![i]! },
        { k: i, at: 1, by: 0, v: B.num![i]! },
      ]),
      ats: [headOf(A), headOf(B)],
      bys: [],
      same: true,
      mid: "mean",
      y: A,
      who: whoOf(t, P?.c, "", text),
      fine: Math.max(A.dp, B.dp),
      notes: [],
    };
  }
  const C = splits(t, kept(t), [P?.c]).find((q) => q.c.name === parts.at);
  if (!P || !y || !C) return null;
  const of = set.of === "median" ? ("median" as const) : ("average" as const),
    g = gather(t, P.c, y, C, null, of),
    xs = C.c.num && C.levels.length > 2 ? C.levels.map(Number) : undefined;
  return {
    t,
    ones: g.ones,
    ats: C.levels.map((l) => levelSaid(t, C.c, l)),
    bys: [],
    ...(xs?.every((v) => !Number.isNaN(v)) ? { xs } : {}),
    same: together(g.ones, C.levels.length),
    of,
    mid: "mean",
    y,
    who: whoOf(t, P.c, "", text),
    fine: Math.max(y.dp, 2),
    notes: [],
  };
}
export const headOf = (c: Col): string =>
  squash(
    said(c)
      .replace(/_/g, " ")
      .replace(/\s*\([^)]*\)\s*$/, ""),
  );
