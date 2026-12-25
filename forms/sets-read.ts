import { cap, has, kept, namer, sayCol, squash } from "./kit";
import type { Col } from "../table";
import type { Material, Table } from "./types";

/**
 * Finds things that can be in several sets at once: genes that changed under each of three stresses, people who use each of four services. A file holds them as a
 * column of yes or no for each set, or as an effect and a p value for each, which the write-up's own rule turns into yes or no. Either way the counts have to come
 * out as the write-up gives them, or nothing is offered.
 */
export type Sets = {
  names: string[];
  inside: (i: number) => (0 | 1 | null)[];
  show?: Col[];
  row?: Col;
  rows: number[];
  thing: string;
  each: string;
  hits: number;
};
const OVERLAP =
    /\b(?:overlap\w*|shared|share|in common|common to|all (?:three|four|five|of them)|both|at least (?:one|two)|only one|combination\w*|intersect\w*|more than one|exactly (?:one|two))\b/i,
  YES = /^(?:1|yes|y|true|t|x|\u2713|\u2714|present|changed|sig(?:nificant)?)$/i,
  NO = /^(?:0|no|n|false|f|-|absent|unchanged|ns|not sig(?:nificant)?)?$/i,
  P = /(?:^|[_ .(-])(?:p[_ .]?adj|adj[_ .]?p(?:[_ .]?val(?:ue)?)?|p[_ .]?val(?:ue)?|q[_ .]?val(?:ue)?|fdr|padj|p|q)\)?$/i,
  EFFECT = /(?:^|[_ .(-])(?:log2?[_ .]?(?:fold[_ .]?change|fc)|lfc|fold[_ .]?change|diff(?:erence)?|effect|change|delta|beta)\)?$/i;
const NUMS: Record<number, string> = { 3: "three", 4: "four", 5: "five" };
const bare = (s: string, re: RegExp): string => squash(s.replace(re, "").replace(/[_.]/g, " "));
/** Every way of being in some and not in others that anything falls into, and how many do. The key is a 1 or a 0 for each set. */
export const tally = (S: (0 | 1 | null)[][]): Map<string, number> => {
  const out = new Map<string, number>();
  for (const s of S) {
    const k = s.map((v) => (v === 1 ? 1 : 0)).join("");
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
};
const numbersIn = (t: string): Set<number> =>
  new Set([...t.matchAll(/(?<![\d.,])\d[\d,]*(?![\d]|\.\d)/g)].map((q) => Number(q[0].replace(/,/g, ""))));
/** How many of the counts of these sets the write-up gives: each set's own, each combination's, and how many are in any. */
function hitsOf(S: (0 | 1 | null)[][], K: number, said: Set<number>): number {
  const T = tally(S),
    own = Array.from({ length: K }, (_, k) => S.filter((s) => s[k] === 1).length),
    all = [...new Set([...own, ...[...T].filter(([k]) => k.includes("1")).map(([, n]) => n)])].filter((n) => n > 5);
  return all.filter((n) => said.has(n)).length;
}
function thingOf(t: Table, row: Col | undefined): string {
  const w = row
    ? squash(
        sayCol(t, row.name)
          .toLowerCase()
          .replace(/\b(?:id|name|code|no|number|symbol)\b/g, "")
          .replace(/[_.]/g, " "),
      )
    : "";
  return /^[a-z]{3,}$/.test(w) ? w : t.rowName && /^[a-z]{3,}$/i.test(t.rowName) ? t.rowName.toLowerCase() : "row";
}
export function findSets(t: Table, m: Material): Sets | null {
  if (t.n < 30 || t.made || t.recast) return null;
  const text = m.wrote ?? m.text;
  const cols = t.cols.filter((c) => !c.made),
    rows = kept(t);
  /* a column of yes or no for each */
  const flags = cols.filter((c) => {
      const v = new Set(rows.map((i) => squash(c.raw[i] ?? "").toLowerCase()));
      return v.size === 2 && [...v].some((x) => YES.test(x)) && [...v].some((x) => NO.test(x)) && [...v].every((x) => YES.test(x) || NO.test(x));
    }),
    /* an effect and how sure it is, for each of several conditions */
    ps = cols.filter((c) => !!c.num && P.test(c.name) && bare(c.name, P)),
    pairs = ps.flatMap((p) => {
      const k = bare(p.name, P).toLowerCase(),
        x = cols.find((c) => c !== p && !!c.num && EFFECT.test(c.name) && bare(c.name, EFFECT).toLowerCase() === k);
      return x ? [{ p, x, name: cap(bare(p.name, P)) }] : [];
    });
  const many = pairs.length >= 3 ? pairs.length : flags.length;
  if (many < 3 || many > 5 || !OVERLAP.test(text)) return null;
  const said = numbersIn(text),
    row = namer(t) ?? undefined,
    each = new RegExp(`\\ball (?:${NUMS[many]}|${many}) (?:of (?:the|these) )?([a-z]{3,}s)\\b`, "i").exec(text)?.[1]?.toLowerCase(),
    base = { rows, ...(row ? { row } : {}), thing: thingOf(t, row), each: each ?? "sets" };
  if (pairs.length >= 3) {
    if (new Set(pairs.map((q) => q.name.toLowerCase())).size < many) return null;
    const src = text.replace(/\u2212/g, "-"),
      sure = [...src.matchAll(/(?:<|below|under|less than|of)\s*(0?\.\d+)/gi)].map((q) => Number(q[1])).filter((v) => v > 0 && v <= 0.2),
      far = [
        ...[...src.matchAll(/(?:>|\u2265|of|above|over|at least|more than)\s*(\d(?:\.\d+)?)(?! ?%)\b/gi)].map((q) => Number(q[1])),
        ...[...src.matchAll(/(?<![\d.])(\d(?:\.\d+)?) or (?:more|above|over|greater|higher)\b/gi)].map((q) => Number(q[1])),
        ...(/\b(?:two-?fold|twofold|doubl\w+|twice|halv\w+|at least two)\b/i.test(src) ? [1] : []),
        0,
      ].filter((v) => v >= 0 && v <= 5);
    let best: { hits: number; f: Sets["inside"] } | null = null;
    for (const a of new Set([...sure, 0.05]))
      for (const b of new Set(far))
        for (const over of [true, false]) {
          const f = (i: number) =>
              pairs.map(({ p, x }) => {
                if (!has(p, i) || !has(x, i)) return null;
                const v = Math.abs(x.num![i]!);
                return p.num![i]! < a && (over ? v >= b : v > b) ? (1 as const) : (0 as const);
              }),
            hits = hitsOf(rows.map(f), many, said);
          if (!best || hits > best.hits) best = { hits, f };
        }
    return best && best.hits >= 3 ? { ...base, names: pairs.map((q) => q.name), inside: best.f, show: pairs.map((q) => q.x), hits: best.hits } : null;
  }
  const f = (i: number) => flags.map((c) => (YES.test(squash(c.raw[i] ?? "")) ? (1 as const) : (0 as const))),
    hits = hitsOf(rows.map(f), many, said);
  return hits >= 2 ? { ...base, names: flags.map((c) => cap(squash(sayCol(t, c.name).replace(/[_.]/g, " ")))), inside: f, hits } : null;
}
