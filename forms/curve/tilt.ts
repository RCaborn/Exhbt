import type { Around, Fault, Graph } from "../types";
import { titleOf } from "../kit";
import { mean, ownWords } from "./shared";

/**
 * What a title says of dots and curves with no number in it: which way one measure goes with the other ("lower in towns
 * with more rain"), and which of two curves stood higher. It is false only where the readings plainly say the other
 * thing. A faint slope, or two curves that share the lead, say neither, and the title is left alone.
 */
const NOT = /\b(?:not|never|no|neither|nearly|almost|hardly|barely|until|unless|only)\b|n['\u2019]t\b/i,
  MORE = "more|higher|larger|bigger|longer|greater|older|heavier|warmer|taller|wider|stronger",
  LESS = "less|fewer|lower|smaller|shorter|younger|lighter|cooler|narrower|weaker",
  GOES = new RegExp(
    `\\b(?:(${MORE}|rose|grew|climbed|increased|went up)|(${LESS}|fell|dropped|shrank|decreased|went down))\\b[^,;]*?\\b(?:with|where|when|as|for|at|among|in)\\b[^,;]*?\\b(?:(${MORE}|rose|grew|climbed|increased|went up)|(${LESS}|fell|dropped|shrank|decreased|went down))\\b`,
    "i",
  ),
  THAN = new RegExp(`\\b(?:(more|higher|larger|bigger|greater)|(less|lower|smaller))\\s+than\\b`, "i");
const holds = (s: string, words: readonly string[]) =>
  words.some((w) => w.length > 3 && s.includes(w.toLowerCase().slice(0, Math.max(4, w.length - 2))));
export function ranked(v: readonly number[]): number[] {
  const o = v.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]),
    r = new Array<number>(v.length);
  for (let i = 0; i < o.length; ) {
    let j = i;
    while (j + 1 < o.length && o[j + 1]![0] === o[i]![0]) j++;
    for (let k = i; k <= j; k++) r[o[k]![1]] = (i + j) / 2;
    i = j + 1;
  }
  return r;
}
export function lean(X: readonly number[], Y: readonly number[]): number {
  const a = mean(X),
    b = mean(Y),
    of = (f: (i: number) => number) => X.reduce((n, _, i) => n + f(i), 0),
    d = Math.sqrt(of((i) => (X[i]! - a) ** 2) * of((i) => (Y[i]! - b) ** 2));
  return d ? of((i) => (X[i]! - a) * (Y[i]! - b)) / d : 0;
}
export function tilted(g: Graph, a: Around): Fault[] {
  const s = a.title ?? titleOf(g),
    low = s.toLowerCase(),
    y = g.col("y"),
    x = g.col("x"),
    by = g.col("name");
  if (!s || !x || !y || NOT.test(s)) return [];
  const pts: { x: number; y: number; k: number }[] = [],
    X = g.val("x"),
    Y = g.val("y");
  for (let i = 0; i < g.n; i++) if (typeof X[i] === "number" && typeof Y[i] === "number") pts.push({ x: X[i]!, y: Y[i]!, k: by?.v?.[i] ?? 0 });
  const no = (what: string): Fault[] => [{ rule: "M11", what }];
  const goes = GOES.exec(s),
    names = by?.levels ?? [];
  // Both measures are spoken of, the drawn one first: "Yield was higher in plots with more shade".
  if (goes && pts.length > 7 && (names.length < 2 || names.length >= pts.length)) {
    const cut = goes.index + goes[0].search(/\b(?:with|where|when|as|for|at|among|in)\b/i),
      one = low.slice(0, cut),
      two = low.slice(cut);
    if (holds(one, ownWords({ name: g.name("y") })) && holds(two, ownWords({ name: g.name("x") })) && !holds(one, ownWords({ name: g.name("x") }))) {
      const way = (goes[1] ? 1 : -1) * (goes[3] ? 1 : -1),
        r = lean(
          pts.map((p) => p.x),
          pts.map((p) => p.y),
        ),
        k = lean(ranked(pts.map((p) => p.x)), ranked(pts.map((p) => p.y)));
      if (way * r < -0.3 && way * k < -0.3)
        return no(`the title says they go ${way > 0 ? "together" : "opposite ways"}, and the dots go the other way`);
    }
  }
  const than = THAN.exec(s);
  if (than && names.length > 1 && names.length < 7 && !/\b(?:at|by|after|before|from|until|first|early|late|end)\b/i.test(s)) {
    const list = names.map((n) => n.toLowerCase()),
      // A name is told by a word that is its alone: "wide", never the "pipe" that two of them share.
      told = (q: string) =>
        list
          .map((n, i) => ({ i, n }))
          .filter(({ n, i }) =>
            holds(
              q,
              n.split(/[^\p{L}\d]+/u).filter((w) => !list.some((o, k) => k !== i && o.includes(w))),
            ),
          ),
      A = told(low.slice(0, than.index)),
      B = told(low.slice(than.index));
    if (A.length === 1 && B.length === 1 && A[0]!.i !== B[0]!.i) {
      const curve = (k: number) => {
          const at = new Map<number, number[]>();
          for (const p of pts) if (p.k === k) at.set(p.x, [...(at.get(p.x) ?? []), p.y]);
          return [...at.values()].map(mean);
        },
        [p, q] = [curve(A[0]!.i), curve(B[0]!.i)],
        way = than[1] ? 1 : -1;
      if (p.length > 2 && q.length > 2 && way * (Math.max(...p) - Math.max(...q)) < 0 && way * (mean(p) - mean(q)) < 0)
        return no(`the title says ${names[A[0]!.i]} stood ${way > 0 ? "higher" : "lower"}, and it stood ${way > 0 ? "lower" : "higher"}`);
    }
  }
  return [];
}
