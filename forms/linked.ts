import { cap, kept, low, sayCol, squash } from "./kit";
import type { Col } from "../table";
import type { Material, Table } from "./types";

/** Who is linked to whom, read from the ways people keep it: a row for each link, a grid of noughts and ones, a row for each person with the names of those they chose. */
export type Linked = {
  names: string[];
  links: { a: number; b: number; n: number }[];
  /** A link goes from the first to the second: "asks" and "is asked". */
  dir: boolean;
  /** What each end and the weight are called. */
  from: string;
  to: string;
  weight?: string;
  unit?: string;
  /** Which group each name is in, and what the groups are called: "Office". */
  side?: { name: string; levels: string[]; of: (number | null)[] };
  /** The two ends are of two kinds, which are never linked to their own: bees and flowers. */
  two: boolean;
  /** Two kinds with an amount that goes from one to the other: money, water, people moving house. */
  flow?: boolean;
  /** Another column or two about each name, for the press. */
  more: { name: string; of: string[] }[];
  /** Rows that couldn't be used, each with its reason. */
  notes: string[];
};
const FROM =
    /^(?:(?:mov|sent|paid|came|go(?:es|ne)|coming|flow|transfer)\w* from|from|source|income|where from|start|origin|tail|asks?|asker|asked by|sender|sent by|giver|gives?|citing|cites?|follower|follows|exporter|exports?|seller|sells|predator|eats|eater|parent|caller|calls|nominat(?:or|es)|chooser|chooses|a|person ?(?:1|a)|node ?(?:1|a)|species ?(?:1|a)|name ?(?:1|a))\b/i,
  TO =
    /^(?:(?:mov|sent|paid|went|go(?:es|ing|ne)|flow|transfer)\w* to|to|target|use|used for|spent on|goes to|where to|end|destination|head|is asked|asked|answers?|answerer|advis[eo]r|receiver|receives?|sent to|gets|cited|is cited|followed|is followed|importer|imports?|buyer|buys|prey|is eaten|eaten by|child|called|nominated|chosen|b|linked to|connected to|person ?(?:2|b)|node ?(?:2|b)|species ?(?:2|b)|name ?(?:2|b))\b/i;
const WEIGHT = /\b(?:times|weight|count|counts|visits?|number|amount|strength|freq|frequency|value|volume|tonnes?|trips|messages|emails|calls|n)\b/i,
  GROUP =
    /\b(?:office|site|team|group|dep(?:t|artment)|school|year|class|form|region|country|house|community|cluster|side|party|faculty|course|line|role|type|kind|guild|order|family|area)\b/i;
/** Words that say a write-up is about links at all: two columns of names are not always a net. */
const NET =
  /\b(?:networks?|link(?:s|ed)?|webs?|ties|nodes?|edges|centrality|connect(?:s|ed|ions?)|who (?:asks?|eats|visits|knows)|pollinat\w+|food web|co-?author\w*|citations?|interactions?)\b/i;
const clean = (s: string | undefined): string => squash(s ?? ""),
  head = (t: Table, c: Col): string => cap(low(sayCol(t, c.name).replace(/_/g, " ")));
/** Times that shots or calls start and end at meet end to end, and are nobody. */
const timed = (c: Col): boolean =>
  c.raw.length > 0 && c.raw.filter((r) => /^\d{1,3}(?::\d{2}){1,2}(?:[:;.]\d{1,3})?$/.test(r.trim())).length >= c.raw.length * 0.9;
const named = (t: Table): Col[] =>
    t.cols.filter((c) => !c.made && !timed(c) && c.type !== "date" && (c.type === "label" || c.type === "group" || c.type === "other")),
  words = (c: Col, R: number[]): string[] => [...new Set(R.map((i) => clean(c.raw[i])).filter(Boolean))];
/** "cluster 4" and "step 3" are the joins of a tree, which is another picture. */
const joined = (names: readonly string[]): boolean => names.filter((n) => /^(?:cluster|step|node|join|group)\s?#?\d+$/i.test(n)).length > 1;

export function linksOf(t: Table, m: Material): Linked | null {
  if (t.n < 4 || t.cols.length < 2) return null;
  return pairs(t, m) ?? grid(t, m) ?? chosen(t, m);
}
/** A row for each link. */
function pairs(t: Table, m: Material): Linked | null {
  const R = kept(t),
    C = named(t).slice(0, 8);
  if (C.length < 2 || R.length < 4) return null;
  const V = C.map((c) => words(c, R));
  let best: { a: number; b: number; q: number; two: boolean; flow?: boolean } | null = null;
  for (let a = 0; a < C.length; a++)
    for (let b = 0; b < C.length; b++) {
      if (a === b) continue;
      const A = V[a]!,
        B = V[b]!,
        set = new Set(A),
        both = B.filter((x) => set.has(x)).length,
        all = A.length + B.length - both,
        heads = (FROM.test(sayCol(t, C[a]!.name)) ? 1 : 0) + (TO.test(sayCol(t, C[b]!.name)) ? 1 : 0);
      if (
        !both &&
        heads === 2 &&
        A.length > 1 &&
        B.length > 1 &&
        all >= 5 &&
        all <= 40 &&
        R.length <= 80 &&
        !joined([...A, ...B]) &&
        new Set(R.map((i) => `${clean(C[a]!.raw[i])}\u0000${clean(C[b]!.raw[i])}`)).size === R.length &&
        t.cols.some((c) => !c.made && !!c.num && (c.type === "number" || WEIGHT.test(sayCol(t, c.name))) && R.every((i) => !(c.num![i]! < 0)))
      ) {
        if (!best || best.q < 3) best = { a, b, q: 3, two: true, flow: true };
        continue;
      }
      if (R.length < 8 || A.length < 3 || B.length < 3 || all < 6 || all > 1500 || joined([...A, ...B])) continue;
      const seen = new Set(R.map((i) => `${clean(C[a]!.raw[i])}\u0000${clean(C[b]!.raw[i])}`));
      if (seen.size < 8) continue;
      // What was said and what was heard: a table of right answers is full of pairs of the same, which a net has none of.
      if (both && R.filter((i) => clean(C[a]!.raw[i]) && clean(C[a]!.raw[i]) === clean(C[b]!.raw[i])).length > R.length * 0.25) continue;
      if (both >= Math.max(3, Math.min(A.length, B.length) * 0.25)) {
        if (all < 8 || seen.size > all * (all - 1) * 0.8) continue;
        const q = 4 + heads * 2 + both / all - (b < a ? 0.5 : 0);
        if (!best || q > best.q) best = { a, b, q, two: false };
        continue;
      }
      // Two kinds of thing: each is met more than once, not all of them meet, and the write-up says it is about who meets whom.
      if (
        (a > b && !heads) ||
        both > 0 ||
        A.length < 4 ||
        B.length < 4 ||
        seen.size >= A.length * B.length * 0.6 ||
        seen.size < A.length * 1.25 ||
        seen.size < B.length * 1.25 ||
        seen.size < R.length * 0.7 ||
        !NET.test(`${m.wrote ?? m.text} ${sayCol(t, C[a]!.name)} ${sayCol(t, C[b]!.name)}`) ||
        t.cols.filter((c) => !c.made).length > 4
      )
        continue;
      const q = 1 + heads;
      if (!best || q > best.q) best = { a, b, q, two: true };
    }
  if (!best) return null;
  const ca = C[best.a]!,
    cb = C[best.b]!,
    names: string[] = [],
    at = new Map<string, number>(),
    id = (k: string, w: string): number => {
      const key = `${best!.two ? k : ""}\u0000${w.toLowerCase()}`,
        had = at.get(key);
      if (had !== undefined) return had;
      at.set(key, names.length);
      names.push(w);
      return names.length - 1;
    };
  const W = t.cols
    .filter(
      (c) =>
        !c.made &&
        !!c.num &&
        c.type !== "date" &&
        c !== ca &&
        c !== cb &&
        !/\b(?:id|no|week|day|year|row)\b/i.test(sayCol(t, c.name)) &&
        R.every((i) => !(c.num![i]! < 0)),
    )
    .sort((x, y) => Number(WEIGHT.test(sayCol(t, y.name))) - Number(WEIGHT.test(sayCol(t, x.name))))[0];
  const ha = head(t, ca),
    hb = head(t, cb),
    same =
      ha.replace(/[\s_]*(?:[12ab]|one|two|first|second)$/i, "").toLowerCase() ===
      hb.replace(/[\s_]*(?:[12ab]|one|two|first|second)$/i, "").toLowerCase(),
    dir = !best.two && !same;
  let gaps = 0,
    self = 0;
  const L = new Map<string, { a: number; b: number; n: number }>();
  const twice = R.length - new Set(R.map((i) => `${clean(ca.raw[i])}\u0000${clean(cb.raw[i])}`)).size;
  for (const i of R) {
    const x = clean(ca.raw[i]),
      y = clean(cb.raw[i]);
    if (!x || !y) {
      gaps++;
      continue;
    }
    if (!best.two && x.toLowerCase() === y.toLowerCase()) {
      self++;
      continue;
    }
    let a = id("a", x),
      b = id("b", y);
    if (!dir && !best.two && a > b) [a, b] = [b, a];
    const v = W && Number.isFinite(W.num![i]!) ? W.num![i]! : 1;
    if (v === 0) continue;
    const k = `${a} ${b}`,
      had = L.get(k);
    if (had) had.n += v;
    else L.set(k, { a, b, n: v });
  }
  const notes = [
    ...(gaps ? [`${gaps} ${gaps === 1 ? "row was" : "rows were"} left out, with only one name in ${gaps === 1 ? "it" : "them"}.`] : []),
    ...(self ? [`${self} ${self === 1 ? "row links" : "rows link"} a name to itself and ${self === 1 ? "isn't" : "aren't"} drawn.`] : []),
  ];
  const out: Linked = {
    names,
    links: [...L.values()],
    dir,
    from: ha,
    to: hb,
    two: best.two,
    ...(best.flow ? { flow: true } : {}),
    more: [],
    notes,
    ...(W ? { weight: head(t, W), ...(W.unit ? { unit: W.unit } : {}) } : twice > R.length * 0.05 ? { weight: "Times" } : {}),
  };
  if (best.two) {
    const nA = names.map((_, k) => out.links.some((l) => l.a === k));
    out.side = { name: "Kind", levels: [ha, hb], of: nA.map((x) => (x ? 0 : 1)) };
    return out;
  }
  const G = named(t).filter((c) => c !== ca && c !== cb),
    given = sides(t, G, ca, cb, names, R);
  return people(given ? { ...out, side: given } : out, t, m);
}
/** What two headings have in common: "dept" in "sender dept" and "receiver dept". */
const shared = (a: string, b: string): string => {
  const B = new Set(b.toLowerCase().split(/[\s_]+/)),
    w = a
      .toLowerCase()
      .split(/[\s_]+/)
      .filter((x) => B.has(x))
      .join(" ")
      .replace(/^dept$/, "department");
  return cap(w || "group");
};
/** The group of each end, kept beside it in the row: "from office" and "to office". */
function sides(t: Table, G: Col[], ca: Col, cb: Col, names: string[], R: number[]): Linked["side"] | undefined {
  const at = new Map(names.map((n, k) => [n.toLowerCase(), k]));
  for (const x of G)
    for (const y of G) {
      if (x === y) continue;
      const X = words(x, R),
        Y = words(y, R),
        all = [...new Set([...X, ...Y])];
      if (all.length < 2 || all.length > 6 || !Y.some((v) => X.includes(v))) continue;
      const of = names.map((): number | null => null);
      let odd = 0,
        n = 0;
      for (const i of R)
        for (const [c, g] of [
          [ca, x],
          [cb, y],
        ] as const) {
          const k = at.get(clean(c.raw[i]).toLowerCase()),
            v = all.indexOf(clean(g.raw[i]));
          if (k === undefined || v < 0) continue;
          n++;
          if (of[k] !== null && of[k] !== v) odd++;
          else of[k] = v;
        }
      if (n && odd / n < 0.03 && of.filter((v) => v !== null).length >= names.length * 0.7)
        return { name: shared(sayCol(t, x.name), sayCol(t, y.name)), levels: all, of };
    }
  return undefined;
}
/** A table with a row for each name tells what group it is in, and adds the names nobody is linked to. */
function people(q: Linked, own: Table, m: Material): Linked {
  for (const t of m.tables) {
    if (t === own || t.n < 4) continue;
    const id = named(t).find((c) => {
      const w = words(c, kept(t)),
        set = new Set(w.map((x) => x.toLowerCase()));
      return w.length >= kept(t).length * 0.95 && q.names.filter((n) => set.has(n.toLowerCase())).length >= q.names.length * 0.7;
    });
    if (!id) continue;
    const R = kept(t),
      at = new Map(R.map((i) => [clean(id.raw[i]).toLowerCase(), i])),
      names = [...q.names],
      had = new Set(names.map((n) => n.toLowerCase()));
    for (const i of R) {
      const n = clean(id.raw[i]);
      if (n && !had.has(n.toLowerCase()) && names.length < 1500) {
        had.add(n.toLowerCase());
        names.push(n);
      }
    }
    const text = (m.wrote ?? m.text).toLowerCase(),
      G = named(t)
        .filter((c) => c !== id)
        .map((c) => ({ c, w: words(c, R) }))
        .filter((g) => g.w.length >= 2 && g.w.length <= 8),
      rank = (g: { c: Col; w: string[] }) =>
        (GROUP.test(sayCol(t, g.c.name)) ? 1 : 0) +
        2 * (g.w.filter((x) => text.includes(x.toLowerCase())).length / g.w.length) +
        (g.w.length <= 4 ? 0.5 : 0) -
        (/\b(?:role|gender|sex|job|replied)\b/i.test(sayCol(t, g.c.name)) ? 0.8 : 0),
      g = q.side ? undefined : [...G].sort((a, b) => rank(b) - rank(a)).find((x) => rank(x) >= 1);
    const of = (c: Col) =>
        names.map((n) => {
          const i = at.get(n.toLowerCase());
          return i === undefined ? "" : clean(c.raw[i]);
        }),
      more = t.cols
        .filter((c) => !c.made && c !== id && c !== g?.c && c.type !== "label" && c.type !== "date")
        .slice(0, 2)
        .map((c) => ({ name: head(t, c), of: of(c) }));
    const extra = names.length - q.names.length;
    return {
      ...q,
      names,
      ...(g
        ? { side: { name: head(t, g.c), levels: g.w, of: of(g.c).map((v) => (v ? g.w.indexOf(v) : null)) } }
        : q.side
          ? { side: { ...q.side, of: names.map((_, k) => q.side!.of[k] ?? null) } }
          : {}),
      more,
      notes: extra ? [...q.notes, `${extra} ${extra === 1 ? "has" : "have"} no link in the file.`] : q.notes,
    };
  }
  return q;
}
/** A grid with the same names down the side and along the top, with a number where two are linked. */
function grid(t: Table, m: Material): Linked | null {
  const R = kept(t),
    id = named(t).find((c) => words(c, R).length === R.length);
  if (!id || R.length < 6) return null;
  const rows = R.map((i) => clean(id.raw[i])),
    low1 = rows.map((n) => n.toLowerCase()),
    C = t.cols.filter((c) => !c.made && !!c.num && low1.includes(clean(c.name).toLowerCase()));
  if (C.length < 6 || C.length < R.length * 0.8) return null;
  const v = (r: number, c: Col) => c.num![R[r]!]!,
    cells = R.flatMap((_, r) => C.filter((c) => clean(c.name).toLowerCase() !== low1[r]).map((c) => v(r, c))).filter((x) => Number.isFinite(x)),
    none = cells.filter((x) => x === 0).length;
  if (
    cells.some((x) => x < 0 || !Number.isInteger(x)) ||
    none < cells.length * 0.3 ||
    none === cells.length ||
    (new Set(cells).size > 12 && none < cells.length * 0.5)
  )
    return null;
  const at = (c: Col) => low1.indexOf(clean(c.name).toLowerCase()),
    M = new Map(C.map((c) => [at(c), c])),
    get = (a: number, b: number) => {
      const c = M.get(b);
      const x = c ? v(a, c) : NaN;
      return Number.isFinite(x) ? x : 0;
    },
    dir = R.some((_, a) => R.some((__, b) => a < b && get(a, b) !== get(b, a) && get(a, b) + get(b, a) > 0)),
    half =
      (dir && R.every((_, a) => R.every((__, b) => a <= b || get(a, b) === 0))) ||
      (dir && R.every((_, a) => R.every((__, b) => a >= b || get(a, b) === 0)));
  const links: Linked["links"] = [];
  R.forEach((_, a) =>
    R.forEach((__, b) => {
      if (a === b) return;
      if (!dir || half) {
        if (a < b && (get(a, b) || get(b, a))) links.push({ a, b, n: get(a, b) || get(b, a) });
      } else if (get(a, b)) links.push({ a, b, n: get(a, b) });
    }),
  );
  if (links.length < 5) return null;
  return people(
    {
      names: rows,
      links,
      dir: dir && !half,
      from: "Row",
      to: "Column",
      two: false,
      more: [],
      notes: [],
      ...(links.some((l) => l.n > 1) ? { weight: "Times" } : {}),
    },
    t,
    m,
  );
}
/** A row for each person, with those they chose in one cell or in several columns. */
function chosen(t: Table, m: Material): Linked | null {
  const R = kept(t),
    id = named(t).find((c) => words(c, R).length === R.length);
  if (!id || R.length < 6) return null;
  const names = R.map((i) => clean(id.raw[i])),
    at = new Map(names.map((n, k) => [n.toLowerCase(), k])),
    split = (s: string) =>
      s
        .split(/\s*[;,|/]\s*|\s+and\s+/)
        .map(clean)
        .filter(Boolean);
  const C = t.cols
    .filter((c) => !c.made && c !== id && c.type !== "date")
    .filter((c) => {
      const all = R.flatMap((i) => split(c.raw[i] ?? ""));
      return all.length >= R.length * 0.3 && new Set(all).size > 3 && all.filter((x) => at.has(x.toLowerCase())).length >= all.length * 0.7;
    });
  if (!C.length) return null;
  const out: Linked["links"] = [];
  let odd = 0;
  R.forEach((i, a) => {
    const seen = new Set<number>();
    for (const c of C)
      for (const x of split(c.raw[i] ?? "")) {
        const b = at.get(x.toLowerCase());
        if (b === undefined) {
          odd++;
          continue;
        }
        if (b === a || seen.has(b)) continue;
        seen.add(b);
        out.push({ a, b, n: 1 });
      }
  });
  if (out.length < 8) return null;
  const G = named(t)
      .filter((c) => c !== id && !C.includes(c))
      .map((c) => ({ c, w: words(c, R) }))
      .filter((g) => g.w.length >= 2 && g.w.length <= 6 && GROUP.test(sayCol(t, g.c.name)))[0],
    back = out.filter((l) => out.some((x) => x.a === l.b && x.b === l.a)).length === out.length,
    more = t.cols
      .filter((c) => !c.made && c !== id && c !== G?.c && !C.includes(c) && c.type !== "label" && c.type !== "date")
      .slice(0, 2)
      .map((c) => ({ name: head(t, c), of: R.map((i) => clean(c.raw[i])) }));
  const q: Linked = {
    names,
    links: back ? out.filter((l) => l.a < l.b) : out,
    dir: !back,
    from: "Names",
    to: "Is named by",
    two: false,
    more,
    notes: odd ? [`${odd} ${odd === 1 ? "name that isn't" : "names that aren't"} in the list ${odd === 1 ? "was" : "were"} left out.`] : [],
    ...(G
      ? {
          side: {
            name: head(t, G.c),
            levels: G.w,
            of: R.map((i) => {
              const k = G.w.indexOf(clean(G.c.raw[i]));
              return k < 0 ? null : k;
            }),
          },
        }
      : {}),
  };
  return G ? q : people(q, t, m);
}
