import { cap, headed, kept, low, numbers, sayCol, squash } from "./kit";
import type { Col } from "../table";
import type { Material, Table } from "./types";

/** A tree as a flat list: the ends of its branches first, then its forks. `up` is the fork a node hangs from, null for the last one. */
export type Tree = {
  nodes: { name: string; up: number | null; /** How far apart the two sides are where they join. */ h: number | null }[];
  tips: number;
  /** "merged": alike things joined step by step, each fork with its height. "kin": what belongs to what, where a fork has a name and no height. */
  kind: "merged" | "kin";
  /** The branches are ranks, as a family and its species are. */ ranks?: boolean;
  measure: string;
  unit?: string;
  dp: number;
  notes: string[];
};
const REF = /^(?:cluster|step|node|join|group|merge|clade|c|#)\s?[-#_]?\s?(\d+)$/i,
  /** Between the names of those in one group. */ PLUS = /\s*(?:\+|&|\/)\s*/,
  clean = (s: string | undefined): string => squash(s ?? ""),
  said = (t: Table, c: Col): string => cap(low(sayCol(t, c.name).replace(/_/g, " "))),
  plain = (t: Table): Col[] => t.cols.filter((c) => !c.made);

export function treeOf(t: Table, m: Material): Tree | null {
  if (t.n < 4) return null;
  return merges(t, m) ?? kin(t) ?? nested(t) ?? matrix(t, m);
}

/** Every fork has two sides or more, every node hangs from one fork, and one fork is over them all. */
function whole(q: Tree): Tree | null {
  const N = q.nodes,
    roots = N.filter((n) => n.up === null).length,
    kids = N.map(() => 0);
  for (const n of N)
    if (n.up !== null) {
      if (n.up < q.tips || n.up >= N.length) return null;
      kids[n.up]!++;
    }
  if (roots !== 1 || q.tips < 5 || q.tips > 600 || kids.some((k, i) => i >= q.tips !== k > 0)) return null;
  for (let i = 0; i < N.length; i++) {
    let k: number | null = i,
      n = 0;
    while (k !== null && n++ <= N.length) k = N[k]!.up;
    if (k !== null) return null;
  }
  return new Set(N.map((n) => n.name)).size === N.length ? q : null;
}
/** One row for each join: two names or earlier joins, and how far apart they were. */
function merges(t: Table, m: Material): Tree | null {
  const R = kept(t),
    P = plain(t),
    H = numbers(t).find((c) => /\b(?:height|distance|dist|diff\w*|dissimilarity|level|similarity|at)\b/i.test(sayCol(t, c.name))) ?? null;
  if (R.length < 4 || !H) return null;
  const S = headed(P, /^(?:step|stage|merge ?(?:no|number|step)?|join|#|no)\.?$/i, [H]),
    stepAt = (k: number) => (S?.num ? R.findIndex((i) => S.num![i] === k) : k - 1);
  // The steps in the order they were taken, however the file lists them.
  if (S?.num) R.sort((a, b) => S.num![a]! - S.num![b]!);
  const h = R.map((i) => H.num![i]!),
    out = (get: (r: number, side: 0 | 1) => { tip?: string; join?: number } | null): Tree | null => {
      const tips: string[] = [],
        at = new Map<string, number>(),
        ends: [number | string, number | string][] = [];
      for (let r = 0; r < R.length; r++) {
        const e = ([0, 1] as const).map((s) => {
          const q = get(r, s);
          if (!q) return null;
          if (q.join !== undefined) return q.join >= 0 && q.join < r ? q.join : null;
          const n = q.tip!;
          if (at.has(n.toLowerCase())) return null;
          at.set(n.toLowerCase(), tips.length);
          tips.push(n);
          return n;
        });
        if (e[0] === null || e[1] === null) return null;
        ends.push([e[0]!, e[1]!]);
      }
      if (tips.length !== R.length + 1) return null;
      const nodes: Tree["nodes"] = [
        ...tips.map((name) => ({ name, up: null as number | null, h: null })),
        ...R.map((_, r) => ({ name: `join ${r + 1}`, up: null as number | null, h: Number.isFinite(h[r]!) ? h[r]! : null })),
      ];
      ends.forEach((e, r) => {
        for (const x of e) nodes[typeof x === "number" ? tips.length + x : at.get(x.toLowerCase())!]!.up = tips.length + r;
      });
      if (h.some((v) => !Number.isFinite(v) || v < 0)) return null;
      return whole({
        nodes,
        tips: tips.length,
        kind: "merged",
        measure: said(t, H),
        ...(H.unit ? { unit: H.unit } : {}),
        dp: Math.min(3, H.dp),
        notes: [],
      });
    };
  const C = P.filter((c) => c !== H && c !== S);
  for (let a = 0; a < C.length; a++)
    for (let b = a + 1; b < C.length; b++) {
      const A = C[a]!,
        B = C[b]!,
        cells = R.flatMap((i) => [clean(A.raw[i]), clean(B.raw[i])]);
      if (cells.some((c) => !c)) continue;
      if (cells.some((c) => REF.test(c)) && !cells.every((c) => REF.test(c))) {
        const q = out((r, s) => {
          const c = clean((s ? B : A).raw[R[r]!]),
            ref = REF.exec(c);
          return ref ? { join: stepAt(Number(ref[1])) } : { tip: c };
        });
        if (q) return q;
      }
      // "Bck+Pkn" joined with "Cul": each group goes by all who are in it.
      if (cells.some((c) => PLUS.test(c))) {
        const had: string[] = [],
          key = (l: string[]) =>
            l
              .map((x) => x.toLowerCase())
              .sort()
              .join("+"),
          parts = (c: string) => c.split(PLUS).map(clean).filter(Boolean),
          q = out((r, s) => {
            const c = parts((s ? B : A).raw[R[r]!]!);
            if (s) had[r] = key([...parts(A.raw[R[r]!]!), ...c]);
            return c.length === 1 ? { tip: c[0]! } : { join: had.slice(0, r).indexOf(key(c)) };
          });
        if (q) return inFull(q, m);
      }
      // As R keeps them (names by minus their number, joins by number) and as Python does (names from 0, joins after the last of them). The names are in another table.
      if (A.num && B.num && cells.every((c) => /^[-\u2212]?\d+$/.test(c.replace(/\.0+$/, "")))) {
        const names = m.tables.flatMap((x) =>
          x === t
            ? []
            : x.cols
                .filter((c) => !c.made && c.type === "label" && c.raw.length === R.length + 1 && new Set(c.raw).size === c.raw.length)
                .map((c) => c.raw.map(clean)),
        )[0];
        if (!names) continue;
        const v = (r: number, s: 0 | 1) => (s ? B : A).num![R[r]!]!,
          minus = R.some((_, r) => v(r, 0) < 0 || v(r, 1) < 0),
          n = names.length,
          q = out((r, s) => {
            const x = v(r, s);
            return minus
              ? x < 0
                ? names[-x - 1]
                  ? { tip: names[-x - 1]! }
                  : null
                : { join: x - 1 }
              : x < n
                ? { tip: names[x]! }
                : { join: x - n };
          });
        if (q) return q;
      }
    }
  return null;
}
/** The ends by their whole names, where a list in the files gives one for every short one: "Nai" beside "Nairn". */
function inFull(q: Tree, m: Material): Tree {
  const tips = q.nodes.slice(0, q.tips).map((n) => n.name);
  if (tips.some((n) => n.length > 5)) return q;
  for (const t of m.tables)
    for (const a of plain(t))
      for (const b of plain(t)) {
        if (a === b || a.raw.length !== t.n || b.raw.length !== t.n) continue;
        const full = tips.map((n) => [
          ...new Set(a.raw.flatMap((v, i) => (clean(v) === n && /[a-z]{3}/i.test(b.raw[i] ?? "") ? [clean(b.raw[i])] : []))),
        ]);
        if (
          full.every((l, k) => l.length === 1 && l[0]!.length <= 40 && l[0]!.charAt(0).toLowerCase() === tips[k]!.charAt(0).toLowerCase()) &&
          new Set(full.map((l) => l[0])).size === tips.length
        )
          return { ...q, nodes: q.nodes.map((n, k) => (k < q.tips ? { ...n, name: full[k]![0]! } : n)) };
      }
  return q;
}
/** One row for each thing and what it belongs to: a person and their manager, a species and its family. */
function kin(t: Table): Tree | null {
  const R = kept(t),
    P = plain(t).filter((c) => c.type !== "date" && c.type !== "number"),
    up = headed(
      P,
      /\b(?:parent|manager|managed by|reports? to|boss|belongs to|part of|comes under|under|descends? from|derived from|mother|head)\b/i,
    );
  if (!up || R.length < 6) return null;
  const id = P.find((c) => c !== up && new Set(R.map((i) => clean(c.raw[i]).toLowerCase())).size === R.length && R.every((i) => clean(c.raw[i])));
  if (!id) return null;
  const names = R.map((i) => clean(id.raw[i])),
    all = [...names],
    at = new Map(names.map((n, k) => [n.toLowerCase(), k])),
    link: (number | null)[] = R.map((i) => {
      const v = clean(up.raw[i]);
      if (!v || /^(?:none|n\/?a|-|\u2013|top|root)$/i.test(v)) return null;
      const k = at.get(v.toLowerCase());
      if (k !== undefined) return k;
      at.set(v.toLowerCase(), all.length);
      all.push(v);
      return all.length - 1;
    });
  while (link.length < all.length) link.push(null);
  return sorted(all, link, said(t, id));
}
/** One row for each end of a branch, with a column for each rank over it: order, family, species. */
function nested(t: Table): Tree | null {
  const R = kept(t),
    RANK =
      /\b(?:kingdom|phylum|class|order|sub-?order|super-?family|family|sub-?family|tribe|genus|species|branch|division|section|language|dialect|taxon|domain|clade)\b/i,
    C = plain(t).filter((c) => (c.type === "label" || c.type === "group" || c.type === "other") && RANK.test(sayCol(t, c.name)));
  if (C.length < 3 || R.length < 6) return null;
  const kinds = (c: Col) => new Set(R.map((i) => clean(c.raw[i]))).size,
    S = [...C].sort((a, b) => kinds(a) - kinds(b));
  if (kinds(S.at(-1)!) !== R.length || kinds(S[0]!) < 1) return null;
  for (let k = 1; k < S.length; k++) {
    const over = new Map<string, string>();
    for (const i of R) {
      const a = clean(S[k]!.raw[i]),
        b = clean(S[k - 1]!.raw[i]);
      if (!a || !b || (over.get(a) ?? b) !== b) return null;
      over.set(a, b);
    }
  }
  const all: string[] = [],
    link: (number | null)[] = [],
    at = new Map<string, number>(),
    node = (k: number, i: number): number => {
      const n = clean(S[k]!.raw[i]),
        key = `${k} ${n}`,
        had = at.get(key);
      if (had !== undefined) return had;
      const up = k ? node(k - 1, i) : null;
      at.set(key, all.length);
      all.push(all.includes(n) ? `${n} (${said(t, S[k]!).toLowerCase()})` : n);
      link.push(up);
      return all.length - 1;
    };
  for (const i of R) node(S.length - 1, i);
  if (link.filter((u) => u === null).length > 1) {
    const root = all.length;
    all.push(`All ${R.length}`);
    link.forEach((u, k) => {
      if (u === null) link[k] = root;
    });
    link.push(null);
  }
  const q = sorted(all, link, said(t, S.at(-1)!));
  return q && { ...q, ranks: true };
}
/** The ends first, as the rest of the engine wants them. */
function sorted(names: string[], up: (number | null)[], measure: string): Tree | null {
  const over = new Set(up),
    order = [...names.keys()].sort((a, b) => Number(over.has(a)) - Number(over.has(b)) || a - b),
    to = new Map(order.map((k, i) => [k, i])),
    q = whole({
      nodes: order.map((k) => ({ name: names[k]!, up: up[k] === null ? null : to.get(up[k]!)!, h: null })),
      tips: names.length - over.size + (over.has(null) ? 1 : 0),
      kind: "kin",
      measure,
      dp: 0,
      notes: [],
    });
  if (!q) return null;
  let deep = 0;
  for (let k = 0; k < q.tips; k++) {
    let n = 0,
      x: number | null = k;
    while ((x = q.nodes[x]!.up) !== null) n++;
    deep = Math.max(deep, n);
  }
  return deep >= 2 ? q : null;
}
/** The differences between every two of them, joined the way the write-up says it did it. With no word on that there are several trees, and none is drawn. */
function matrix(t: Table, m: Material): Tree | null {
  const text = m.wrote ?? m.text,
    how =
      /\b(average|single|complete)[- ]link/i.exec(text)?.[1]?.toLowerCase() ??
      (/\bUPGMA\b/i.test(text)
        ? "average"
        : /\bnearest[- ]neighbou?r clust/i.test(text)
          ? "single"
          : /\b(?:furthest|farthest)[- ]neighbou?r/i.test(text)
            ? "complete"
            : null);
  if (!how || m.tables.some((x) => x !== t && merges(x, m))) return null;
  const R = kept(t),
    id = plain(t).find((c) => (c.type === "label" || c.type === "other") && new Set(R.map((i) => clean(c.raw[i]))).size === R.length);
  if (!id || R.length < 5 || R.length > 200) return null;
  const names = R.map((i) => clean(id.raw[i])),
    C = names.map((n) => t.cols.find((c) => !!c.num && clean(c.name).toLowerCase() === n.toLowerCase()));
  if (C.filter(Boolean).length < names.length - 1) return null;
  const D = names.map((_, a) =>
    names.map((__, b) => {
      const v = C[b]?.num?.[R[a]!],
        w = C[a]?.num?.[R[b]!];
      return Number.isFinite(v) && v !== undefined ? v : (w ?? NaN);
    }),
  );
  if (
    D.some((r, a) =>
      r.some((v, b) => (a !== b && (!Number.isFinite(v) || v < 0 || Math.abs(v - D[b]![a]!) > 1e-6)) || (a === b && Number.isFinite(v) && v !== 0)),
    )
  )
    return null;
  const n = names.length,
    nodes: Tree["nodes"] = names.map((name) => ({ name, up: null, h: null })),
    live = names.map((_, k) => ({ k, in: [k] })),
    apart = (a: number[], b: number[]) => {
      const v = a.flatMap((x) => b.map((y) => D[x]![y]!));
      return how === "single" ? Math.min(...v) : how === "complete" ? Math.max(...v) : v.reduce((p, q) => p + q, 0) / v.length;
    };
  const unit = C.find(Boolean)?.unit,
    dp = Math.min(2, Math.max(1, ...C.map((c) => c?.dp ?? 0)));
  while (live.length > 1) {
    let best = [0, 1, Infinity] as [number, number, number];
    for (let a = 0; a < live.length; a++)
      for (let b = a + 1; b < live.length; b++) {
        const d = apart(live[a]!.in, live[b]!.in);
        if (d < best[2] - 1e-9) best = [a, b, d];
      }
    const [a, b, d] = best,
      A = live[a]!,
      B = live[b]!,
      k = nodes.length;
    nodes.push({ name: `join ${k - n + 1}`, up: null, h: d });
    nodes[A.k]!.up = k;
    nodes[B.k]!.up = k;
    live.splice(b, 1);
    live[a] = { k, in: [...A.in, ...B.in] };
  }
  return whole({
    nodes,
    tips: n,
    kind: "merged",
    measure: "Difference",
    ...(unit ? { unit } : {}),
    dp,
    notes: [`Joined by ${how} linkage, as the write-up says.`],
  });
}
