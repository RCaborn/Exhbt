import { bare } from "./asked-plan";
import type { Numbers } from "./asked-numbers";
import type { Paper } from "./paper";
import { number } from "@/components/graphs/draw/text";
import { squash } from "./num";
import type { Col, Table } from "./table";
import { cellNumbers, type Written } from "./written";

/** What is read of a plan here. */
export type Copied = { kind: string; across: readonly string[]; rows: readonly { name: string; values: string[] }[]; file: { table: string } };

/**
 * The rest of a set. "Seating got 4.07 for importance and 2.48 for performance, and value for money was similar", says a write-up, and its file has nine such questions.
 * Two rows leave a reader asking where the other seven stand, so code works out the same averages for all nine, and the two that the plan copied stay the dark ones.
 *
 * It is done only where nothing has to be guessed: every number the plan copied is the average of a column, those columns' headings differ in the question alone (I_Q3 and
 * I_Q2, P_Q3 and P_Q2), and the project says in words what every one of the questions is.
 */
export function theRest(p: Copied, paper: Paper): { rows: { name: string; values: string[] }[]; n: Numbers } | null {
  const wide = p.kind === "dots" ? 1 : p.across.length;
  if (squash(p.file.table) || p.rows.length < 2 || !(p.kind === "dots" || (wide === 2 && ["cloud", "sides", "pairs"].includes(p.kind)))) return null;
  const typed = p.rows.map((r) => Array.from({ length: wide }, (_, j) => one(r.values[j] ?? "")));
  if (typed.some((r) => r.some((w) => !w))) return null;
  for (const t of paper.m.tables) {
    if (t.made || t.joined || t.n < MANY) continue;
    const found = NOBODY.flatMap((codes) => {
      const f = setIn(t, codes, typed as Written[][], p, paper);
      return f ? [{ ...f, codes }] : [];
    })[0];
    if (found) return drawnAll(p, typed as Written[][], t, found);
  }
  return null;
}
/** Fewer rows than this are a table of results already, and no file of answers. */
const MANY = 8,
  /** More rows than this is a list. */
  MOST = 16;
/** What a survey types where nobody answered. The averages prove which of them a file uses: with those left out, every copied number comes back. */
const NOBODY: readonly (readonly number[])[] = [[], [99], [9], [-1], [999], [-9], [-99], [98, 99], [88, 99], [8, 9], [97, 98, 99], [0]];

const one = (raw: string): Written | null => {
  const w = cellNumbers(raw, false);
  return w.length === 1 ? w[0]! : null;
};
const key = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
/** A heading in its pieces: "I_Q3" is I, Q and 3. */
const pieces = (s: string): string[] => s.match(/\p{Lu}+(?!\p{Ll})|\p{Lu}?\p{Ll}+|\p{N}+/gu) ?? [];

type Averages = Map<Col, { v: number; n: number }>;
function averages(t: Table, codes: readonly number[]): Averages {
  const all: Averages = new Map();
  for (const c of t.cols) {
    if (c.made || !c.raw.length) continue;
    let sum = 0,
      n = 0,
      odd = 0;
    c.raw.forEach((r, i) => {
      const s = squash(r);
      if (!s || (t.keep && !t.keep[i])) return;
      const v = Number(s);
      if (!Number.isFinite(v)) odd++;
      else if (!codes.includes(v)) {
        sum += v;
        n++;
      }
    });
    if (!odd && n >= MANY) all.set(c, { v: sum / n, n });
  }
  return all;
}

type Found = { asks: { name: string; of: number; cols: Col[] }[]; of: Averages };
/** The questions of a set, in the file's own order, and which copied row each one is (-1 for one the plan left out). */
function setIn(t: Table, codes: readonly number[], typed: readonly Written[][], p: Copied, paper: Paper): Found | null {
  const of = averages(t, codes),
    is = (w: Written): Col[] => [...of].filter(([, a]) => Math.abs(a.v - w.v) <= 0.5000001 * 10 ** -w.dp).map(([c]) => c),
    fits = typed.map((r) => r.map(is));
  if (fits.some((r) => r.some((f) => !f.length))) return null;
  const heads = new Map([...of.keys()].map((c) => [c, pieces(c.name)] as const)),
    // Which piece names the side, and what it says on each: "I" and "P" in the first place.
    sides = new Map<string, { at: number; says: string[] }>();
  if (typed[0]!.length === 2)
    for (const a of fits[0]![0]!)
      for (const b of fits[0]![1]!) {
        const x = heads.get(a)!,
          y = heads.get(b)!,
          off = x.flatMap((s, k) => (key(s) === key(y[k] ?? "") ? [] : [k]));
        if (a !== b && x.length === y.length && x.length > 1 && off.length === 1)
          sides.set(`${off[0]} ${key(x[off[0]!]!)} ${key(y[off[0]!]!)}`, { at: off[0]!, says: [key(x[off[0]!]!), key(y[off[0]!]!)] });
      }
  else sides.set("", { at: -1, says: [""] });
  const got = [...sides.values()].flatMap((s) => {
    const asked = (c: Col, j: number): string | null => {
        const h = heads.get(c)!;
        return s.at < 0 ? key(c.name) : key(h[s.at] ?? "") === s.says[j] ? key(h.filter((_, k) => k !== s.at).join("")) : null;
      },
      // Each copied row is one question, on every side.
      own = fits.map((r) => {
        const all = r.map((f, j) => new Set(f.map((c) => asked(c, j)).filter((q): q is string => !!q)));
        return [...all[0]!].filter((q) => all.every((o) => o.has(q)));
      }),
      cols = new Map<string, (Col | undefined)[]>();
    for (const c of of.keys())
      for (let j = 0; j < typed[0]!.length; j++) {
        const q = asked(c, j);
        if (q) (cols.get(q) ?? cols.set(q, []).get(q)!)[j] = c;
      }
    // What a question asks is in the project's own key, or its heading is the word itself.
    const says = (q: string): string | undefined =>
        meaning(paper, q) ??
        wordFor(
          q,
          [...cols.get(q)!].map((c) => c?.name ?? ""),
        ),
      which = own.map((qs, i) => qs.filter((q) => alike(says(q) ?? "", p.rows[i]!.name)));
    if (which.some((qs) => qs.length !== 1) || new Set(which.flat()).size < which.length) return [];
    const like = shape(which.map((qs) => qs[0]!)),
      all = [...cols].filter(([q, l]) => like(q) && l.length === typed[0]!.length && l.every(Boolean));
    if (all.length <= p.rows.length || all.length > MOST || all.some(([q]) => !says(q))) return [];
    const asks = all.map(([q, l]) => {
      const i = which.findIndex((qs) => qs[0] === q);
      return { name: i < 0 ? says(q)! : p.rows[i]!.name, of: i, cols: l as Col[] };
    });
    return new Set(asks.map((a) => bare(a.name))).size === asks.length ? [{ asks, of }] : [];
  });
  return got.length === 1 ? got[0]! : null;
}

/** What a key of the project's own says a code means: the row "Q3 | Seating" of a table with little beside it, or a line of the report's own, "Q3: Seating". */
function meaning(paper: Paper, code: string): string | undefined {
  const of = (cells: readonly string[]): string | undefined => {
    const [a, b, ...more] = cells.map(squash).filter(Boolean);
    return a && b && !more.length && key(a) === code && /\p{L}{3}/u.test(b) && b.length <= 60 ? b : undefined;
  };
  for (const g of [...(paper.m.grids ?? []), ...paper.grids])
    for (const r of g.cells) {
      const b = of(r);
      if (b) return b;
    }
  for (const line of paper.m.text.split("\n")) {
    const b = of(line.includes("|") ? line.split("|") : (/^\W*([\p{L}\p{N}_-]{1,16})\s*[:=\t]\s*(.+)$/u.exec(line)?.slice(1) ?? []));
    if (b) return b;
  }
  return undefined;
}
/** "imp_seating" is about seating, and needs no key. A code such as "q3" or "sgn" is no word. */
const wordFor = (q: string, heads: readonly string[]): string | undefined => {
  if (!/^\p{L}{4,}$/u.test(q) || !/[aeiouy]/.test(q)) return undefined;
  const own = heads[0]!.match(/\p{L}+/gu)?.filter((w) => q.includes(w.toLowerCase())) ?? [];
  return own.length ? own.join(" ").toLowerCase() : undefined;
};
const alike = (a: string, b: string): boolean => {
  const x = bare(a),
    y = bare(b);
  if (!x || !y) return false;
  const words = (s: string) => new Set(s.split(/[^\p{L}]+/u).filter((w) => w.length > 3)),
    of = words(y);
  return x === y || x.includes(y) || y.includes(x) || [...words(x)].some((w) => of.has(w));
};
/** The questions beside the copied ones are those with the same kind of name: "q2" and "q3" stand beside "q9", and not beside "age". */
function shape(qs: readonly string[]): (q: string) => boolean {
  const numbered = qs.map((q) => /^(\p{L}*)\p{N}+$/u.exec(q)?.[1]);
  if (numbered.every((l) => l !== undefined && l === numbered[0])) return (q) => /^(\p{L}*)\p{N}+$/u.exec(q)?.[1] === numbered[0];
  return (q) => !/\p{N}/u.test(q);
}

function drawnAll(
  p: Copied,
  typed: readonly Written[][],
  t: Table,
  found: Found & { codes: readonly number[] },
): NonNullable<ReturnType<typeof theRest>> {
  const wide = typed[0]!.length,
    dp = Math.max(...typed.flat().map((w) => w.dp)),
    capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1),
    value = (a: Found["asks"][number], j: number): number =>
      a.of >= 0 ? typed[a.of]![j]!.v : Math.round(found.of.get(a.cols[j]!)!.v * 10 ** dp + 1e-9) / 10 ** dp,
    cells = found.asks.map((a) => a.cols.map((_, j) => value(a, j))),
    cloud = p.kind === "cloud",
    flat = cells.flatMap((r, i) => (cloud ? [{ i, j: 1, v: r[1]! }] : r.map((v, j) => ({ i, j, v })))),
    unit = typed.flat().map((w) => w.unit ?? "");
  return {
    rows: found.asks.map((a, i) => ({ name: capital(a.name), values: cells[i]!.map((v) => number(v, dp)) })),
    n: {
      names: found.asks.map((a) => capital(squash(a.name))),
      inOrder: false,
      row: flat.map((c) => c.i),
      ...(cloud
        ? { at: { v: cells.map((r) => r[0]!), dp } }
        : wide > 1
          ? { at: { v: flat.map((c) => c.j), dp: 0, steps: p.across.map(squash) } }
          : {}),
      v: flat.map((c) => c.v),
      said: flat.map((c) => number(c.v, dp)),
      ...(unit[0] && unit.every((u) => u === unit[0]) ? { unit: unit[0] } : {}),
      dp,
      from: t.from,
      notes: [
        "Each number is the average of one column in the file.",
        ...(found.codes.length ? [`Answers coded ${found.codes.join(" or ")} are left out, as in the write-up.`] : []),
      ],
    },
  };
}
