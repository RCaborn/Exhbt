import { low, number, plainDp, say, set, titleOf } from "./kit";
import { sameWord, wordsOf } from "../alike";
import type { Graph } from "./types";

/**
 * A finished graph of named things with arrows between them, as its drawing and its words both ask for it: the boxes, the arrows with their numbers, the
 * ways through from the first box to the last, and which of them the title is about.
 *
 * A row of the data is one number: `role` says whether it is an arrow ("link"), a way through another box ("through") or everything between two boxes together
 * ("total"), `from` and `to` are its ends, `via` is the box or boxes it goes through, `est` the number, `low` and `high` the range it could be, `p` its test.
 */
export type Link = {
  i: number;
  from: number;
  to: number;
  v: number;
  lo: number | null;
  hi: number | null;
  p: number | null;
  /** Its range takes in nought, or its test found nothing sure. */ open: boolean;
};
export type Way = Link & { via: number[]; /** Multiplied out of its arrows here, and in nobody's write-up. */ worked: boolean };
export type Web = {
  names: string[];
  /** The same names in the middle of a sentence: "sleep", and "Ofsted" as it is. */ mid: string[];
  links: Link[];
  ways: Way[];
  totals: Link[];
  /** The arrows are strengths, with a sign. Otherwise they are amounts that go from one box to the next. */
  coef: boolean;
  /** Each strength is in units of its own, so that no two arrows can be compared: only the ways between the same two ends can. */
  own: boolean;
  dp: number;
  unit?: string;
  /** The arrows in and out of each box. */
  ins: Link[][];
  outs: Link[][];
};
const memo = new WeakMap<object, Web>();
/** Between the boxes of a way that goes through two. */
export const THEN = ", then ";

export function web(g: Graph): Web {
  const had = memo.get(g.data);
  if (had) return had;
  const E = g.val("est"),
    L = g.val("low"),
    H = g.val("high"),
    P = g.val("p"),
    F = g.col("from"),
    T = g.col("to"),
    V = g.col("via"),
    names = F?.levels ?? [],
    coef = set(g, "coef", false),
    R = g.col("role");
  const links: Link[] = [],
    ways: Way[] = [],
    totals: Link[] = [];
  for (let i = 0; i < g.n; i++) {
    const v = E[i],
      from = F?.v?.[i],
      to = T?.v?.[i];
    if (v === null || v === undefined || from === null || from === undefined || to === null || to === undefined) continue;
    const lo = L[i] ?? null,
      hi = H[i] ?? null,
      p = P[i] ?? null,
      role = R?.levels?.[R.v?.[i] ?? 0] ?? "link",
      q: Link = { i, from, to, v, lo, hi, p, open: coef && (lo !== null && hi !== null ? lo <= 0 && hi >= 0 : p !== null && p >= 0.05) };
    if (role === "link") links.push(q);
    else if (role === "total") totals.push(q);
    else {
      const w = V?.v?.[i];
      ways.push({
        ...q,
        via:
          w === null || w === undefined
            ? []
            : (V!.levels![w] ?? "")
                .split(THEN)
                .map((n) => names.indexOf(n))
                .filter((k) => k >= 0),
        worked: false,
      });
    }
  }
  // A way through that nobody gave a number for is its arrows multiplied, which is what that number would be.
  if (coef && set(g, "work", false))
    for (const d of links)
      for (const via of routes(links, d.from, d.to)) {
        if (ways.some((w) => w.from === d.from && w.to === d.to && w.via.join() === via.join())) continue;
        const S = [d.from, ...via, d.to],
          on = S.slice(1).map((k, j) => links.find((l) => l.from === S[j] && l.to === k)!);
        ways.push({
          i: on[0]!.i,
          from: d.from,
          to: d.to,
          via,
          v: on.reduce((a, l) => a * l.v, 1),
          lo: null,
          hi: null,
          p: null,
          open: false,
          worked: true,
        });
      }
  const proper = set(g, "proper", [] as string[]);
  const q: Web = {
    names,
    mid: names.map((n) => (proper.includes(n) ? n : low(n))),
    links,
    ways,
    totals,
    coef,
    own: set(g, "own", false),
    dp: g.col("est")?.dp ?? 0,
    ...(g.col("est")?.unit ? { unit: g.col("est")!.unit! } : {}),
    ins: names.map((_, k) => links.filter((l) => l.to === k)),
    outs: names.map((_, k) => links.filter((l) => l.from === k)),
  };
  memo.set(g.data, q);
  return q;
}

/* ---------------- which of it the title is about ---------------- */

export const same = (a: string, b: string): boolean => {
  if (a === b) return true;
  if (a.length < 4 || b.length < 4) return false;
  const x = wordsOf(a)[0],
    y = wordsOf(b)[0];
  return !!x && !!y && sameWord(x, y) >= 0.8;
};
export const content = (s: string): string[] =>
  wordsOf(s)
    .filter((w) => !w.small && w.n === undefined)
    .map((w) => w.w);
/** Which boxes words speak of: those with any word of their name that no other box has. */
export function speaks(names: readonly string[], text: string): number[] {
  const T = content(text),
    N = names.map(content);
  return names.flatMap((_, k) =>
    N[k]!.some((w) => !N.some((o, j) => j !== k && o.some((x) => same(x, w))) && T.some((x) => same(x, w))) ? [k] : [],
  );
}
/** The arrows drawn dark, and the way through they belong to where it is one. */
export type Focus = {
  way?: Way;
  links: Link[];
  /** The box the title is about, where it is about everything that comes to it or leaves it. */ box?: number;
};
export const keysOf = (g: Graph): string[] => g.r.facts.filter((f) => g.r.title.includes(`{${f.id}}`)).map((f) => f.key ?? "");
export const DIRECT = /\b(?:direct(?:ly)?|straight|by itself|on its own|left over)\b/i;
export function focus(g: Graph, q: Web): Focus {
  const t = titleOf(g),
    keys = keysOf(g),
    told = speaks(q.names, `${t} ; ${(g.r.strongs ?? []).join(" ; ")}`),
    leg = (w: Way) => {
      const S = [w.from, ...w.via, w.to];
      return S.slice(1).flatMap((k, j) => q.links.filter((l) => l.from === S[j] && l.to === k));
    },
    keyed = keys.map((k) => k.slice(k.indexOf(":") + 1)),
    size = (l: Link) => Math.abs(l.v),
    one = q.links.find((l) => keyed.includes(linkName(q, l)));
  if (q.ways.length && !(one && !keys.some((k) => /^(?:way|share|low|high)/.test(k)))) {
    const by =
      q.ways.find((w) => keyed.includes(wayName(q, w))) ??
      [...q.ways]
        .map((w) => ({ w, n: w.via.filter((k) => told.includes(k)).length * 2 + Number(told.includes(w.from)) + Number(told.includes(w.to)) }))
        .sort((a, b) => b.n - a.n || Number(a.w.open) - Number(b.w.open) || size(b.w) - size(a.w))[0]!.w;
    if (!(DIRECT.test(t) && !by.via.some((k) => told.includes(k)))) return { way: by, links: leg(by) };
  }
  if (one) return { links: [one] };
  const pair = q.links.filter((l) => told.includes(l.from) && told.includes(l.to));
  if (pair.length) return { links: pair.length > 3 ? [pair.sort((a, b) => size(b) - size(a))[0]!] : pair };
  const k = told.find((n) => q.ins[n]!.length > 1) ?? told.find((n) => q.ins[n]!.length + q.outs[n]!.length > 0);
  if (k !== undefined) {
    const L = [...(q.ins[k]!.length > 1 || !q.outs[k]!.length ? q.ins[k]! : q.outs[k]!)].sort((a, b) => size(b) - size(a));
    return q.coef || /\b(?:most|main|strong\w*|larg\w*|big\w*|chief\w*)\b/i.test(t) ? { links: L.slice(0, 1) } : { links: L, box: k };
  }
  return { links: [...q.links].sort((a, b) => Number(a.open) - Number(b.open) || size(b) - size(a)).slice(0, 1) };
}

/* ---------------- how it is said ---------------- */

export const viaSaid = (q: Web, w: Way): string => w.via.map((k) => q.mid[k]!).join(THEN);
export const linkName = (q: Web, l: { from: number; to: number }): string => `${q.names[l.from]} to ${q.mid[l.to]}`;
export const wayName = (q: Web, w: Way): string => `${linkName(q, w)} through ${viaSaid(q, w)}`;
/** Decimals the picture prints: two for strengths, as few as tell them apart for amounts. */
export const dpOf = (q: Web): number =>
  q.coef
    ? Math.min(q.dp, Math.max(0, ...q.links.map((l) => Math.abs(l.v))) >= 20 ? 1 : 2)
    : plainDp(
        q.links.map((l) => l.v),
        q.dp,
      );
export const amount = (q: Web, v: number): string => {
  const small = q.coef && dpOf(q) === 2 && q.dp > 2 && Math.abs(v) < 0.095 && v !== 0,
    t = small ? number(v, Math.min(q.dp, Math.abs(v) < 0.0095 ? 4 : 3)).replace(/(\.\d\d\d*?)0+$/, "$1") : say(v, dpOf(q), q.unit);
  return /[1-9]/.test(t) ? t : t.replace(/^[\u2212-]/, "");
};
/** The same on an arrow, where only a unit that goes with every number is printed. */
export const bare = (q: Web, v: number): string =>
  q.unit && !/^[\u00a3$\u20ac%]/.test(q.unit) ? amount({ ...q, unit: undefined }, v) : amount(q, v);
export const rangeOf = (q: Web, l: Link): string =>
  l.lo === null || l.hi === null
    ? ""
    : (() => {
        const a = amount(q, l.lo),
          b = amount(q, l.hi),
          dp = Math.max(...[a, b].map((t) => /\.(\d+)/.exec(t)?.[1]!.length ?? 0));
        return `${number(l.lo, dp)} to ${number(l.hi, dp)}`;
      })();
/** Every way from one box to another that goes through a third, as the boxes between. */
export function routes<K extends string | number>(L: readonly { from: K; to: K }[], from: K, to: K): K[][] {
  const out: K[][] = [],
    go = (k: K, via: K[]) => {
      if (via.length > 8 || out.length > 40) return;
      for (const l of L)
        if (l.from === k) {
          if (l.to === to) {
            if (via.length) out.push(via);
          } else if (!via.includes(l.to) && l.to !== from) go(l.to, [...via, l.to]);
        }
    };
  go(from, []);
  return out;
}
/** Everything between the two ends of a way: what the write-up gives, or the ways through and what is left added up, where nothing else runs between them. */
export function totalOf(q: Web, w: Way): { v: number; i: number; worked: boolean } | null {
  const t = q.totals.find((l) => l.from === w.from && l.to === w.to);
  if (t) return { v: t.v, i: t.i, worked: false };
  if (routes(q.links, w.from, w.to).some((R) => !q.ways.some((x) => x.from === w.from && x.to === w.to && x.via.join() === R.join()))) return null;
  const d = q.links.find((l) => l.from === w.from && l.to === w.to),
    all = q.ways.filter((x) => x.from === w.from && x.to === w.to);
  return d && all.length ? { v: d.v + all.reduce((a, x) => a + x.v, 0), i: d.i, worked: true } : null;
}
/** The share of everything that goes this way, where a share means anything: the parts pull the same way and none is more than the whole. */
export function shareOf(q: Web, w: Way): number | null {
  const t = totalOf(q, w),
    d = q.links.find((l) => l.from === w.from && l.to === w.to);
  if (!t || !t.v || w.v * t.v <= 0 || (d && d.v * t.v < 0 && !d.open)) return null;
  const s = (100 * w.v) / t.v;
  return s > 104 ? null : Math.min(100, s);
}
