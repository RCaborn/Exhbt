import { laid, read as find, sexes, step as stepSaid, stepsIn, thing, type Kind } from "./pyramid-read";
import { answers, cap, EDGE, finish, fitRows, inside, LEAD, low, number, r1, say, set, squash, ticks, tickSize, titleOf, under, word } from "./kit";
import { paintOf } from "@/components/graphs/draw/marks";
import { wrap } from "@/components/graphs/draw/text";
import type { Layer, Line } from "@/components/graphs/draw/scene";
import type { Fault, Form, Graph, Made, Mark, Material, Offer, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * Two groups back to back down the same steps, the lowest at the bottom, on one scale: a population pyramid and everything drawn like one. A row is made
 * of the people in it, some dots deep and as long as it takes, so the shape is the crowd itself. Where one side is longer, the part that sticks out is dark.
 *   gap    the title sets the sides against each other: in its steps, what one side has over the other is dark, and both counts stand large beside them
 *   all    the title is about everybody in some steps: they are dark on both sides, with their share of the whole
 *   grown  the file has two dates: the earlier is a thin outline over today's crowd, and what has come since is dark
 */
type Row = { i: number; name: string; lo: number; hi: number; a: number; b: number; a0: number; b0: number };
type Run = [number, number];
const kindOf = (g: Graph) => set<string>(g, "kind", "band") as Kind,
  shareOf = (g: Graph) => set<string>(g, "share", ""),
  whatOf = (g: Graph) => set<string>(g, "what", "people"),
  then = (g: Graph) => set<string>(g, "then", ""),
  dpOf = (g: Graph) => g.col("a")?.dp ?? 0;
const L = (g: Graph) => set<string>(g, "left", "Left"),
  Rt = (g: Graph) => set<string>(g, "right", "Right"),
  /** A side in a sentence. Women and men are small there, and two places keep their capitals. */ as = (g: Graph, side: string) =>
    set(g, "places", false) ? side : low(side);
export function rowsOf(g: Graph): Row[] {
  const c = ["a", "b", "a0", "b0"].map((k) => (g.col(k) ? g.val(k) : [])),
    lo = set<number[]>(g, "lo", []),
    hi = set<number[]>(g, "hi", []);
  return Array.from({ length: g.n }, (_, i) => ({
    i,
    name: word(g, "name", i),
    lo: lo[i] ?? i,
    hi: hi[i] ?? i + 1,
    a: Math.max(0, c[0]![i] ?? 0),
    b: Math.max(0, c[1]![i] ?? 0),
    a0: Math.max(0, c[2]![i] ?? 0),
    b0: Math.max(0, c[3]![i] ?? 0),
  }));
}
const tot = (R: readonly Row[], f: (r: Row) => number, [i, j]: Run = [0, R.length - 1]): number => R.slice(i, j + 1).reduce((n, r) => n + f(r), 0),
  A = (r: Row) => r.a,
  B = (r: Row) => r.b,
  both = (r: Row) => r.a + r.b,
  was = (r: Row) => r.a0 + r.b0;
/** Steps that cover different lengths: each is drawn as tall as what it covers, and its dots spread to match. */
const uneven = (R: readonly Row[]): boolean => {
  const w = R.map((r) => r.hi - r.lo);
  return w.length > 0 && Math.max(...w) > 1.12 * Math.min(...w);
};
const val = (g: Graph, v: number): string =>
    !shareOf(g) && v >= 1e6
      ? `${number(v / 1e6, v < 9.95e6 ? 1 : 0)} million`
      : say(v, shareOf(g) ? Math.min(dpOf(g), 1) : 0, shareOf(g) ? "%" : undefined),
  pc = (v: number): string => (v > 0 && v < 1 ? "under 1%" : `${Math.round(v)}%`);

/* ---------------- what the title speaks of ---------------- */

const DASH = (t: string) => t.replace(/(\d)\s?[-\u2013\u2014]\s?(?=[\u00a3$\u20ac]?\d)/g, "$1\u2013");
/** The steps a title names, in its own order: "65 and over", "under 15", "aged 20 to 34", "in their late twenties", "Band 8". `off` is a number it gives where no step begins. */
const TENS = ["", "teens", "twenties", "thirties", "forties", "fifties", "sixties", "seventies", "eighties", "nineties"],
  RE = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  AMOUNT = "([\\u00a3$\\u20ac]?\\d[\\d,]*)(k)?",
  PAIR = new RegExp(`(?<![\\d.,])${AMOUNT}(?:\\u2013|\\s(?:to|and)\\s)${AMOUNT}(?!\\d|\\s?%)`, "gi"),
  TOP = new RegExp(
    `(?<![\\d.,])${AMOUNT}s?\\s?(?:\\+|plus\\b|(?:and|or) (?:over|above|older|more|up|upwards|beyond)\\b)|\\b(over|after|past|beyond|above|from|older than|turn(?:ed|ing)?|at least)[\\s\\u2013-](?:about |around )?(?:the )?(?:ages?(?: of)? |aged )?${AMOUNT}s?(?![\\d%]|\\s?(?:%|per cent|to\\b|in \\d))`,
    "gi",
  ),
  FOOT = new RegExp(
    `(?<![\\d.,])${AMOUNT}\\s(?:and|or) (?:under|younger|below|less)\\b|\\b(under|below|before|younger than|less than|up to)[\\s-](?:the )?(?:ages?(?: of)? |aged )?${AMOUNT}s?(?![\\d%]|\\s?%)`,
    "gi",
  ),
  ENDS = new RegExp(`\\b(first|last|final|opening|closing) ${AMOUNT}\\b(?! of)`, "gi"),
  DECADE = new RegExp(`\\b(early |mid-?|late )?(?:([1-9]0)s\\b|(${TENS.slice(1).join("|")})\\b)`, "gi");
function named(title: string, R: readonly Row[]): { run: Run | null; all: Run[]; off?: string } {
  const t = DASH(title),
    n = R.length - 1,
    got: { at: number; run: Run }[] = [];
  let off: string | undefined;
  if (n < 0) return { run: null, all: [] };
  const eq = (a: number, b: number) => Math.abs(a - b) < 1e-9,
    starts = (v: number, past = false) => {
      const i = R.findIndex((r) => eq(r.lo, v));
      return i >= 0 || !past ? i : R.findIndex((r) => eq(r.lo, v + 1));
    },
    stops = (v: number) => {
      const j = R.findIndex((r) => eq(r.hi, v));
      return j >= 0 ? j : R.findIndex((r) => eq(r.hi, v + 1));
    },
    num = (q: string, k?: string) => Number(q.replace(/[\u00a3$\u20ac,]/g, "")) * (k ? 1000 : 1),
    add = (at: number, i: number, j: number) => {
      if (i >= 0 && j >= i && !got.some((q) => q.run[0] === i && q.run[1] === j)) got.push({ at, run: [i, j] });
      return i >= 0 && j >= i;
    },
    own = R.every((r) => /^(?:Under )?[\u00a3$\u20ac]?\d/.test(r.name));
  if (own) {
    const used: [number, number][] = [],
      free = (m: RegExpMatchArray) => !used.some(([a, b]) => m.index! < b && m.index! + m[0].length > a),
      take = (m: RegExpMatchArray) => {
        used.push([m.index!, m.index! + m[0].length]);
      };
    for (const m of t.matchAll(PAIR)) if (add(m.index, starts(num(m[1]!, m[2] ?? m[4])), stops(num(m[3]!, m[4])))) take(m);
    for (const m of t.matchAll(DECADE)) {
      const v = m[2] ? Number(m[2]) : TENS.indexOf(m[3]!.toLowerCase()) * 10,
        half = (m[1] ?? "").trim().toLowerCase(),
        before = t.slice(0, m.index),
        teen = v === 10 && !!m[3],
        i = half === "late" ? starts(v + 5) : teen && starts(10) < 0 ? starts(15) : starts(v),
        j = half === "early" ? R.findIndex((r) => eq(r.hi, v + 5)) : R.findIndex((r) => eq(r.hi, v + 10));
      if (
        /\bover[- ]?$/i.test(before)
          ? add(m.index, starts(v), n)
          : /\bunder[- ]?$/i.test(before)
            ? add(m.index, 0, stops(v))
            : add(m.index, i, j < 0 && i === n ? n : j)
      )
        take(m);
    }
    for (const m of t.matchAll(ENDS)) {
      const v = num(m[2]!, m[3]),
        first = /first|opening/i.test(m[1]!);
      if (
        kindless(R) &&
        (first
          ? add(
              m.index,
              0,
              R.findIndex((r) => Math.abs(r.hi - R[0]!.lo - v) <= 1),
            )
          : add(
              m.index,
              R.findIndex((r) => Math.abs(R[n]!.hi - r.lo - v) <= 1),
              n,
            ))
      )
        take(m);
    }
    if (kindless(R))
      for (const m of t.matchAll(/\b(first|second|opening|last) half\b/gi)) {
        const mid = R.findIndex((r) => Math.abs(r.lo - (R[0]!.lo + R[n]!.hi) / 2) < 0.6);
        if (mid > 0) add(m.index, ...(/first|opening/i.test(m[1]!) ? ([0, mid - 1] as const) : ([mid, n] as const)));
      }
    if (R.some((r) => !/\u2013|\+|^U/.test(r.name)))
      for (const m of t.matchAll(
        /\b(?:age|aged|ages|ages? is|age of|at) (\d{1,3})\b(?!\s?(?:%|\+|to\b|and\b|or\b|\u2013|\d))|\b(\d{1,3})[-\u2013 ]year[-\u2013 ]olds?\b/gi,
      )) {
        const v = Number(m[1] ?? m[2]),
          i = R.findIndex((r) => r.name === String(v));
        if (i >= 0 && !/\b(?:after|from|past|over|under|before|below|above|until)\s$/i.test(t.slice(0, m.index)) && add(m.index, i, i)) take(m);
      }
    for (const m of t.matchAll(TOP)) {
      if (!free(m)) continue;
      const v = num(m[1] ?? m[4]!, m[2] ?? m[5]),
        i = starts(v, !!m[3] && /over|after|past|older|above/i.test(m[3]));
      if (i > 0 ? add(m.index, i, n) : false) take(m);
      else if (i < 0 && ((m[1] && v < 120) || /\bage/i.test(m[0]))) off = m[0];
    }
    for (const m of t.matchAll(FOOT)) {
      if (!free(m)) continue;
      const v = num(m[1] ?? m[4]!, m[2] ?? m[5]),
        j = stops(v);
      if (j >= 0 && j < n) {
        add(m.index, 0, j);
        take(m);
      } else if ((m[1] && v < 120) || /\bage/i.test(m[0])) off = m[0];
    }
  } else {
    // Steps with names: each where the title says it, and "from Band 7 up" with those past it. Of "agree" and "strongly agree" the longer counts.
    const T = t.toLowerCase(),
      scaled = n === 4 && R.every((r) => !/\d/.test(r.name)),
      found: { at: number; to: number; i: number }[] = [];
    for (const r of [...R].sort((a, b) => b.name.length - a.name.length))
      for (const m of T.matchAll(new RegExp(`(?<![\\p{L}\\d])${RE(r.name.toLowerCase())}(?:s|d)?(?![\\p{L}\\d])`, "gu")))
        if (!found.some((f) => m.index < f.to && m.index + m[0].length > f.at)) found.push({ at: m.index, to: m.index + m[0].length, i: r.i });
    found.sort((a, b) => a.at - b.at);
    for (let k = 0; k < found.length; k++) {
      const f = found[k]!,
        next = found[k + 1],
        after = T.slice(f.to),
        before = T.slice(0, f.at),
        pre = /^(.*\D)(\d+)$/.exec(R[f.i]!.name),
        num2 = pre ? /^\s(?:and|to|or)\s(\d{1,2})\b/.exec(after)?.[1] : undefined,
        j = num2 ? R.findIndex((r) => r.name === `${pre![1]}${num2}`) : -1;
      if (next && /^[\s\u201c\u201d"]*(?:to|and|or|,|\u2013)[\s\u201c\u201d"]*$/.test(T.slice(f.to, next.at)) && next.i !== f.i) {
        add(f.at, Math.min(f.i, next.i), Math.max(f.i, next.i));
        k++;
      } else if (j > f.i) add(f.at, f.i, j);
      else if (/^\s(?:and|or) (?:above|over|up|higher|beyond)\b|^\s(?:up|upwards|on|onwards)\b/.test(after)) add(f.at, f.i, n);
      else if (/^\s(?:and|or) (?:below|under|lower|down)\b|^\sdown(?:wards)?\b/.test(after)) add(f.at, 0, f.i);
      else if (/\babove (?:pay )?$/.test(before)) add(f.at, f.i + 1, n);
      else if (/\bbelow (?:pay )?$/.test(before)) add(f.at, 0, f.i - 1);
      else {
        /* "Disagreed" takes in those who disagreed strongly. */ if (scaled && (f.i === 1 || f.i === 3))
          add(f.at - 0.1, f.i === 1 ? 0 : 3, f.i === 1 ? 1 : 4);
        add(f.at, f.i, f.i);
      }
    }
  }
  got.sort((a, b) => a.at - b.at);
  return { run: got[0]?.run ?? null, all: got.map((q) => q.run), ...(off ? { off } : {}) };
}
/** A number of the one side said of the other: "19 men and 6 women" where it is 19 women. Each number belongs to the side named nearest to it. */
function sided(g: Graph, t: string): string | null {
  const [l, r] = [L(g), Rt(g)],
    stem = (q: string) => new RegExp(`(?<![\\p{L}])${RE(low(q).replace(/s$/, ""))}\\w{0,2}(?![\\p{L}])`, "giu"),
    f = SIDE[0].test(l),
    S = sexes(l, r) ? [SIDE[f ? 0 : 1], SIDE[f ? 1 : 0]].map((q) => new RegExp(q!.source, "gi")) : [stem(l), stem(r)],
    said = S.flatMap((q, k) => [...t.matchAll(q)].map((m) => ({ k, a: m.index, b: m.index + m[0].length })));
  if (!said.length) return null;
  const n = (q: string) => q.split(/\s+/).filter(Boolean).length;
  let from = 0;
  for (const m of titleOf(g) === t ? g.r.title.matchAll(/\{(F\d+)\}/g) : []) {
    const q = g.r.facts.find((x) => x.id === m[1]),
      key = /^(a|b|pa|pb|wa|wb|ta|tb|sa|sb|x)m?(?::|$)/.exec(q?.key ?? "")?.[1];
    if (!q) continue;
    const i = t.indexOf(q.text, from);
    if (i < 0) continue;
    from = i + q.text.length;
    if (!key) continue;
    const near = said
        .map((x) => ({
          k: x.k,
          d:
            x.a >= from
              ? n(t.slice(from, x.a)) - 0.5 + (/[,;]|\band\b/.test(t.slice(from, x.a)) ? 3 : 0)
              : x.b <= i
                ? n(t.slice(x.b, i)) + (/[,;]|\band\b/.test(t.slice(x.b, i)) ? 3 : 0)
                : 99,
        }))
        .sort((p, o) => p.d - o.d),
      first = said.sort((p, o) => p.a - o.a)[0]!;
    if (key === "x") {
      const m2 = KEY.exec(q.key!);
      if (!m2 || /\bfewer|less|half\b/i.test(t)) continue;
      const R = rowsOf(g),
        run: Run = [R.findIndex((z) => z.name === m2[2]), R.findIndex((z) => z.name === m2[3])],
        more = tot(R, A, run) >= tot(R, B, run) ? 0 : 1,
        per = /\b(?:for|to) (?:every|each)\b/i.test(t) ? (near.find((z) => z.d <= 1.5)?.k ?? first.k) : first.k;
      if (per !== more && !/\b(?:for|to) (?:every|each|one|a)\b[^,]*,? there (?:are|were)\b/i.test(t))
        return `the title has the ${low(per ? r : l)} ahead, and it is the ${low(more ? r : l)}`;
      continue;
    }
    const mine = key.endsWith("a") ? 0 : 1,
      k = near[0]!;
    if (k.k !== mine && !near.some((z) => z.k === mine && z.d - k.d < 0.75))
      return `${q.text} is the ${low(mine ? r : l)}, and the title says it of the ${low(mine ? l : r)}`;
  }
  return null;
}
/** Steps along a match or a day, which have a first and a last quarter of an hour. Ages have not. */
const kindless = (R: readonly Row[]): boolean => R.length > 0 && !R.at(-1)!.name.endsWith("+");
const SIDE: [RegExp, RegExp] = [/\b(?:wom[ae]n|females?|girls?|ladies|mothers?|widows?)\b/i, /\b(?:m[ae]n|males?|boys?|lads?|fathers?|widowers?)\b/i];
/** Which of the two sides words name: the left, the right. */
function spoken(g: Graph, t: string): [boolean, boolean] {
  const [l, r] = [L(g), Rt(g)],
    own = (q: string) =>
      new RegExp(
        `(?<![\\p{L}])${low(q)
          .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
          .replace(/s$/, "s?")}(?![\\p{L}])`,
        "iu",
      );
  if (!sexes(l, r)) return [own(l).test(t), own(r).test(t)];
  const f = SIDE[0].test(l);
  return [SIDE[f ? 0 : 1].test(t), SIDE[f ? 1 : 0].test(t)];
}

/** How far beyond chance the two sides part over some steps: the plainest place to look. */
const parted = (g: Graph, R: readonly Row[], q: Run): number => {
  const [a, b] = then(g) ? [tot(R, both, q), tot(R, was, q)] : [tot(R, A, q), tot(R, B, q)];
  return a + b ? Math.abs(a - b) / Math.sqrt(a + b) : 0;
};
function strongest(g: Graph, R: readonly Row[]): Run {
  const n = R.length - 1,
    all: [Run, number][] = [];
  for (let i = 0; i <= n; i++)
    for (let j = i; j <= n; j++)
      if (j - i < n * 0.6)
        all.push([[i, j], parted(g, R, [i, j]) * (i === 0 || j === n || i === j ? 1 : 0.8) * (j - i + 1 > 1 || !(kindOf(g) === "age") ? 1 : 0.9)]);
  return all.sort((p, q) => q[1] - p[1])[0]?.[0] ?? [0, 0];
}
type View = {
  mode: "gap" | "all" | "grown";
  /** The steps drawn dark. */ span: Run;
  /** The steps whose numbers stand large. */ call: Run;
  /** The title names them itself. */ told: boolean;
  /** The kind of the title's own first number: "wa" is one side's share of those steps. */ as: string;
};
const KEY = /^([a-z]+?)m?:(.+?)\|(.+)$/;
function view(g: Graph, R = rowsOf(g), title = titleOf(g)): View {
  const at = (n: string) => R.findIndex((r) => r.name === n),
    t = named(title, R).run,
    lead = set<string[]>(g, "lead", [])
      .map(at)
      .filter((i) => i >= 0)
      .sort((p, q) => p - q),
    own: Run | null = lead.length && lead.at(-1)! - lead[0]! + 1 === lead.length && lead.length < R.length ? [lead[0]!, lead.at(-1)!] : null;
  const fact = g.r.facts.find((f) => {
      const m = KEY.exec(f.key ?? "");
      return m && (!t || (at(m[2]!) >= t[0] && at(m[3]!) <= t[1]));
    }),
    tied = fact && KEY.exec(fact.key ?? ""),
    key: Run | null = tied ? [at(tied[2]!), at(tied[3]!)] : null,
    sides = spoken(g, title),
    versus = sides[0] || sides[1],
    span = t ?? key ?? own,
    within = !!t && !!own && own[0] >= t[0] && own[1] <= t[1];
  // "Women are 77% of the staff": the numbers are of the two sides whole.
  const sums = t || key ? undefined : g.r.facts.map((f) => /^([st])[ab]m?$/.exec(f.key ?? "")?.[1]).find(Boolean);
  if (sums && !then(g)) return { mode: "gap", span: [0, R.length - 1], call: [0, R.length - 1], told: false, as: sums === "s" ? "wa" : "a" };
  const level =
      !!span &&
      versus &&
      ((span[0] === span[1] && /\b(?:largest|biggest|most common|commonest|peak\w*|smallest|busiest)\b/i.test(title)) ||
        (parted(g, R, span) < 1.2 && !/\b(?:more|fewer|outnumber\w*|than)\b/i.test(title))),
    mode = then(g) ? ("grown" as const) : (versus && !level) || !span ? ("gap" as const) : ("all" as const),
    first = span ?? strongest(g, R);
  return {
    mode,
    span: first,
    call: key ?? (mode === "gap" && within ? own! : first),
    told: !!span,
    as: tied ? (tied[1] === "n" && fact && !/^\D?\d/.test(fact.text) ? "p" : tied[1]!) : "",
  };
}
/** "aged 85 or over", "under 15", "in Band 8", "at 76-90". */
function where(g: Graph, R: readonly Row[], [i, j]: Run): string {
  const k = kindOf(g),
    a = R[i],
    b = R[j],
    n = R.length - 1;
  if (!a || !b) return "in all";
  const last = b.name
      .split("\u2013")
      .at(-1)!
      .replace(/^Under /, ""),
    first = a.name.split("\u2013")[0]!.replace(/\+$/, "");
  if (k === "age")
    return i === 0 && j === n
      ? "of every age"
      : j === n && i > 0
        ? `aged ${first} or over`
        : i === 0 && j < n
          ? `under ${R[j + 1]!.name.split("\u2013")[0]!.replace(/\+$/, "")}`
          : first === last
            ? `aged ${first}`
            : `aged ${first} to ${last}`;
  if (k === "grade") return i === j ? `in ${a.name}` : j === n ? `in ${a.name} and above` : `in ${a.name} to ${b.name}`;
  if (k === "answer") return i === j ? `answering \u201c${a.name}\u201d` : `from \u201c${a.name}\u201d to \u201c${b.name}\u201d`;
  return i === j ? `at ${a.name}` : j === n && b.name.endsWith("+") ? `at ${first} or more` : `from ${first} to ${last}`;
}
const thing1 = (g: Graph): string => {
  const h = g.name("name");
  return kindOf(g) === "age"
    ? "age band"
    : kindOf(g) === "answer"
      ? "answer"
      : /\bband\b/i.test(h)
        ? "band"
        : /s$/.test(h) && kindOf(g) === "band"
          ? `${Math.round((set<number[]>(g, "hi", [1])[0] ?? 1) - (set<number[]>(g, "lo", [0])[0] ?? 0))} ${low(h)}`
          : low(h.split(/[,(]/)[0]!.trim()) || "step";
};

/* ---------------- from the files ---------------- */

function offers(t: Table, m: Material): Offer[] {
  const r = find(t, m);
  if (!r) return [];
  const what = thing(r, t, m),
    [a, b] = r.sides.map(low),
    by = r.kind === "age" ? "age" : r.kind === "answer" ? "answer" : r.kind === "grade" ? "grade" : low(r.head).split(/\s+/).slice(0, 2).join(" ");
  return [
    {
      form: "pyramid",
      table: t.id,
      parts: r.parts,
      says: r.then
        ? `${what} by ${by}, ${a} and ${b} back to back, ${r.then.now} against ${r.then.name}`
        : `${what} by ${by}, ${a} and ${b} back to back, and where one outnumbers the other`,
    },
  ];
}
function build(t: Table, told: Told, m: Material, text: string): Made {
  const r0 = find(t, m);
  if (!r0) return { miss: "no two groups down the same steps", ask: "Which table counts both groups at each age or step?" };
  // A title about the two sides and no word of time is about the later date alone.
  const T = r0.then,
    [p, q] = r0.sides,
    s2 = (w: string) =>
      new RegExp(`(?<![\\p{L}])${RE(low(w).replace(/s$/, ""))}`, "iu").test(told.title) ||
      (sexes(p, q) && SIDE[SIDE[0].test(w) ? 0 : 1].test(told.title)),
    still =
      !!T &&
      s2(p) &&
      s2(q) &&
      !new RegExp(
        `\\b(?:${T.name}|since|than in|between|chang\\w*|gr[eo]w\\w*|ris\\w*|rose|fell|fallen|shr[aiu]nk|doubled|halved|once|used to|ago|earlier|then|still|now|no longer|widen\\w*|narrow\\w*|clos\\w*|became|overt\\w*)\\b`,
        "i",
      ).test(told.title),
    late =
      still && T
        ? { ...r0, then: undefined, notes: [...r0.notes.filter((n) => !/dates/.test(n)), `Only ${T.now} is drawn. The file has ${T.name} too.`] }
        : r0;
  // The file says female and male, and the title women and men, or girls and boys: the picture says it the title's way.
  const own =
      /^(?:fe)?male$/i.test(p) && /^(?:fe)?male$/i.test(q)
        ? /\b(?:wom[ae]n|m[ae]n)\b/i.test(told.title)
          ? ["Women", "Men"]
          : /\b(?:girls?|boys?)\b/i.test(told.title)
            ? ["Girls", "Boys"]
            : null
        : null,
    r = own ? { ...late, sides: [p, q].map((w) => (/^f/i.test(w) ? own[0]! : own[1]!)) as [string, string] } : late;
  const what = thing(r, t, m, `${told.title} ${told.measure ?? ""}`),
    D = laid(r, what),
    tidy = new Map(r.steps.map((q) => [squash(q.name).toLowerCase(), q.name])),
    cells = t.cols.find((c) => c.name === r.parts.name)?.raw ?? [],
    S = stepsIn(cells, `${r.parts.name}`);
  if (S && S.steps.length === r.steps.length)
    cells.forEach((c, i) => {
      const q = r.steps[S.at[i]!];
      if (q) tidy.set(squash(c).toLowerCase(), q.name);
    });
  const strong = told.strong
      .map(
        (s) =>
          tidy.get(squash(s).toLowerCase()) ??
          tidy.get(DASH(s).toLowerCase()) ??
          (() => {
            const q = stepSaid(s);
            return r.steps.find((x) => q && x.lo === q.lo)?.name;
          })(),
      )
      .filter((s): s is string => !!s),
    R0 = D.data.cols[0]!.levels!,
    W = uneven(r.steps.map((q, i) => ({ i, name: q.name, lo: q.lo, hi: q.hi, a: 0, b: 0, a0: 0, b0: 0 }))),
    top = r.steps.at(-1)!;
  const notes = [
    ...r.notes,
    ...(W
      ? [
          `The steps cover different lengths, so each row is as tall as what it covers${top.open && r.kind === "age" ? `; ${top.name} is drawn as ${top.hi - top.lo} years` : ""}.`,
        ]
      : []),
    ...(t.over ?? [])
      .flatMap((o) => o.split(/(?<=\.)\s+/))
      .filter((o) => /\bleft out\b/i.test(o))
      .map((o) => o.replace(/([^.])$/, "$1.")),
  ];
  return finish(
    pyramid,
    {
      t,
      data: D.data,
      y: ["a", "b"],
      names: {
        name: r.head,
        a: r.sides[0],
        b: r.sides[1],
        ...(r.then ? { a0: `${r.sides[0]}, ${r.then.name}`, b0: `${r.sides[1]}, ${r.then.name}` } : {}),
        row: r.kind === "age" ? "age band" : "step",
        rows: r.kind === "age" ? "age bands" : "steps",
      },
      set: { ...D.set, ...(strong.length ? { lead: R0.filter((q) => strong.includes(q)) } : {}) },
      notes,
    },
    { ...told, title: told.title, strong },
    text,
  );
}

/* ---------------- drawing ---------------- */

const STEP = [1, 2, 5];
/** What a dot stands for: one, wherever a phone can hold them all, and otherwise 2, 5, 10 and so on. A share's dot is a thousandth or a hundredth. */
function unitOf(g: Graph, R = rowsOf(g), W = 142, H = 600, least = 3): number {
  const w = widths(R),
    n = w.reduce((a, b) => a + b, 0) || 1,
    top = Math.max(...R.map((r, i) => Math.max(r.a, r.b, r.a0, r.b0) / w[i]!), 1e-9),
    room = Math.max(1, Math.floor((H / n - 4) / least)) * Math.floor(W / least),
    from = shareOf(g) ? 0.1 : 1;
  for (let k = 0; k < 40; k++) {
    const u = from * STEP[k % 3]! * 10 ** Math.floor(k / 3);
    if (top / u <= room) return u;
  }
  return top;
}
const widths = (R: readonly Row[]): number[] => {
  if (!uneven(R)) return R.map(() => 1);
  const w = R.map((r) => r.hi - r.lo),
    m = Math.min(...w);
  return w.map((q) => q / m);
};
type Place = { y: number; h: number; k: number; gap: number };
type Plan = { p: number; per: number; at: Place[]; h: number; W: number };
/** How deep each row is and how large a dot, so that the longest row fills the width and the whole fits the height. */
function plan(R: readonly Row[], u: number, W: number, H: number, most: number, least: number, air = 2.5): Plan {
  const w = widths(R),
    top = Math.max(...R.map((r, i) => Math.max(r.a, r.b, r.a0, r.b0) / u / w[i]!), 1),
    n = w.reduce((a, b) => a + b, 0);
  let best = { k: 1, p: 0, h: 0 };
  for (let k = 1; k <= 60; k++) {
    const p = Math.min(most, W / Math.max(1, Math.ceil(top / k - 1e-9))),
      h = Math.max(least, Math.min(38, p * 2.4, (H * 0.6) / n), k * p + Math.min(8, Math.max(air, k * p * 0.22)));
    if (k > 1 && h * n > H) break;
    if (p > best.p * 1.02) best = { k, p, h };
    if (p >= (air < 2 ? most : Math.min(12, most))) break;
  }
  let y = 0;
  const at: Place[] = Array(R.length);
  for (let i = R.length - 1; i >= 0; i--) {
    const h = best.h * w[i]!,
      k = w[i] === 1 ? best.k : Math.max(1, Math.round((h - best.h + best.k * best.p) / best.p));
    if (i < R.length - 1 && uneven(R) && R[i + 1]!.lo > R[i]!.hi + 1e-9) y += best.h * 0.5;
    at[i] = { y, h, k, gap: h - k * best.p };
    y += h;
  }
  return { p: best.p, per: best.p / best.k, at, h: y, W };
}
/** Hundreds of dots in rows, as few lines: each a line of round dashes that begins at a dot. */
function crowd(s: Scene, layer: Layer, shade: Exclude<Shade, "ink">, L0: [number, number, number][], sp: number, d: number, faded = false): void {
  const l = L0.filter((q) => q[2] > 0);
  if (!l.length) return;
  const look = s.look[shade],
    paint = paintOf(look),
    many = l.reduce((n, q) => n + q[2], 0);
  if (many <= 700 && paint !== "dot") {
    s.marks(
      layer,
      shade,
      l.flatMap(([x, y, n]) => Array.from({ length: n }, (_, k): [number, number] => [x + k * sp, y])),
      d / 2,
      { sole: true },
    );
    return;
  }
  s.shapes.add(paint === "fill" ? "disc" : look);
  const n2 = (v: number) => String(Math.round(v * 100) / 100),
    wide = paint === "block" ? d * 0.86 : paint === "line" ? Math.max(0.9, d * 0.36) : 0,
    path = (w: number, gap: string, cap: string, cls: string) =>
      `<path class="gx-l gx-fine ${cls}${faded ? " gx-level-till" : ""}" style="--w:${n2(w)}px;${faded ? "opacity:.66;" : ""}stroke-linecap:${cap};stroke-dasharray:${gap}" d="${l.map(([x, y, n]) => `M${r1(x - wide / 2)} ${r1(y)}h${n2((n - 0.6) * sp)}`).join("")}"/>`;
  s.add(layer, path(d, `${n2(wide || 0.01)} ${n2(sp - (wide || 0.01))}`, wide ? "butt" : "round", `gx-s-${shade}`));
  if (paint === "ring" && d > 3.4) s.add(layer, path(d - 2, `.01 ${n2(sp - 0.01)}`, "round", "gx-under"));
}
/** A side as a noun: "women", "female patients", "goals conceded". */
const noun = (g: Graph, side: -1 | 1): string => {
  const q = as(g, side1(g, side)),
    w = whatOf(g);
  return /^(?:for|against|scored|conceded)$/.test(q)
    ? `${w} ${q === "for" ? "scored" : q === "against" ? "conceded" : q}`
    : /^(?:fe)?male$/.test(q) && w === "people"
      ? `${q}s`
      : /^(?:fe)?male$|^(?:home|away)$/.test(q)
        ? `${q} ${w}`
        : q;
};
/** The other side beside it, a noun where the first is: "females than males", but "female patients than male". */
const other = (g: Graph, side: -1 | 1): string => (whatOf(g) === "people" ? noun(g, side) : as(g, side1(g, side)));
type Out = { x: (i: number, side: -1 | 1, v: number) => number };
/** Whether what the title speaks of has shrunk since the earlier date: then the picked-out dots are those that went. */
const shrunk = (g: Graph, R: readonly Row[], V: View): boolean => V.mode === "grown" && tot(R, was, V.span) > tot(R, both, V.span);
/** Every row's dots, filled from the middle outwards, column by column: what both sides have in the light shade and what one has over it in the dark. */
function people(s: Scene, g: Graph, R: readonly Row[], V: View, P: Plan, u: number, mid: [number, number], y0: number): Out {
  const less = shrunk(g, R, V),
    w = widths(R),
    full = (i: number, v: number) => Math.max(v > 0 ? 1 : 0, Math.round(v / u)),
    L1: Record<string, [number, number, number][]> = {},
    d = P.p * (P.p > 7 ? 0.74 : 0.8),
    step = (i: number) => Math.floor((100 * P.per * P.at[i]!.k) / w[i]!) / 100,
    len = (i: number, v: number) => (v / u) * (step(i) / P.at[i]!.k);
  for (const r of R) {
    const q = P.at[r.i]!,
      sp = step(r.i),
      top = y0 + q.y + q.gap / 2 + (q.h - q.gap) / 2 - ((q.k - 1) * P.p) / 2,
      on = (r.i >= V.span[0] && r.i <= V.span[1]) || (!V.told && V.mode === "gap");
    for (const side of [-1, 1] as const) {
      const now = full(r.i, side < 0 ? r.a : r.b),
        other = V.mode === "grown" ? full(r.i, side < 0 ? r.a0 : r.b0) : full(r.i, side < 0 ? r.b : r.a),
        n = less && on ? Math.max(now, other) : now,
        pale = less && on ? now : V.mode === "all" ? (on ? 0 : n) : on ? Math.min(n, other) : n;
      for (let line = 0; line < q.k; line++) {
        const all = Math.ceil((n - line) / q.k),
          c = Math.max(0, Math.ceil((pale - line) / q.k)),
          put = (shade: string, a: number, b: number) => {
            if (b > a) (L1[`${shade}|${sp}`] ??= []).push([side < 0 ? mid[0] - (b - 0.5) * sp : mid[1] + (a + 0.5) * sp, top + line * P.p, b - a]);
          };
        put(on || !V.told ? "soft" : "faded", 0, Math.min(all, c));
        put("strong", c, all);
      }
    }
  }
  const draw = (layer: Layer, from: string, as: "soft" | "strong") => {
    for (const [k, l] of Object.entries(L1)) if (k.startsWith(from)) crowd(s, layer, as, l, Number(k.split("|")[1]), d, k.includes("faded"));
  };
  draw("marks", "faded", "soft");
  draw("marks", "soft", "soft");
  draw("finding", "strong", "strong");
  return { x: (i, side, v) => (side < 0 ? mid[0] - len(i, v) : mid[1] + len(i, v)) };
}
/** The large number and the words beside some steps, for each side of the middle. */
type Said = { side: -1 | 1; big: string; text: string };
function saying(g: Graph, R: readonly Row[], V: View): Said[] {
  const q = V.call,
    a = tot(R, A, q),
    b = tot(R, B, q),
    at = where(g, R, q),
    one = q[0] === q[1],
    brief = g.brief,
    l = as(g, L(g)),
    r = as(g, Rt(g)),
    sh = shareOf(g),
    named1 = one || brief || (q[0] === 0 && q[1] === R.length - 1);
  if (!(a + b)) return [];
  if (V.mode === "grown") {
    const n = a + b,
      o = tot(R, was, q);
    return [{ side: 1, big: sh === "side" ? "" : val(g, n), text: `${at}${o ? `, ${val(g, o)} in ${then(g)}` : ""}` }];
  }
  if (V.mode === "all" && !(/^[ab]$/.test(V.as) || (one && !/^[np]$/.test(V.as)))) {
    const all = tot(R, both),
      p = pc((100 * (a + b)) / (sh ? (sh === "side" ? 200 : 100) : all || 1)),
      count = val(g, a + b),
      share = V.as !== "n";
    return sh === "side"
      ? [
          { side: -1, big: val(g, a), text: `of ${l}` },
          { side: 1, big: val(g, b), text: `of ${r}` },
        ]
      : sh
        ? [{ side: 1, big: p, text: at }]
        : [{ side: 1, big: share ? p : count, text: share ? `${count} ${at}` : `${at}, ${p} of all` }];
  }
  if (V.as === "wa" || V.as === "wb") {
    const p = Math.round((100 * a) / (a + b));
    return [
      { side: -1, big: `${p}%`, text: `${val(g, a)} ${l}` },
      { side: 1, big: `${100 - p}%`, text: `${val(g, b)} ${r}` },
    ];
  }
  if ((V.as === "pa" || V.as === "pb") && !sh)
    return [
      { side: -1, big: pc((100 * a) / (tot(R, A) || 1)), text: `of ${l}` },
      { side: 1, big: pc((100 * b) / (tot(R, B) || 1)), text: `of ${r}` },
    ];
  const of = sh === "side" ? "of " : "";
  return [
    { side: -1, big: val(g, a), text: `${of}${l}${named1 ? "" : ` ${at}`}` },
    { side: 1, big: val(g, b), text: `${of}${r}` },
  ];
}

function draw(s: Scene, g: Graph): void {
  const R = rowsOf(g),
    V = view(g, R),
    z = s.tag,
    n = R.length;
  if (!n) {
    s.h = 1;
    return;
  }
  const u = unitOf(g, R),
    answer = R.some((r) => r.name.length > 11),
    nameMax = s.phone ? 88 : 140,
    lines = R.map((r) => (answer ? fitRows(s, r.name, nameMax, "b", 3) : [r.name])),
    over =
      kindOf(g) === "age" || kindOf(g) === "band"
        ? kindOf(g) === "age"
          ? "Age"
          : g.name("name").split(/[,(]/)[0]!.trim().split(/\s+/).slice(-2).join(" ")
        : "",
    gut = (n < 13 ? Math.min(6, 48 / n) : 0) + Math.max(s.m(over, z, "r"), ...lines.flat().map((t) => s.m(t, z, "b"))) + (s.phone ? 14 : 22);
  const right = s.w - EDGE,
    cx = right / 2,
    half = (right - gut) / 2,
    row = z * LEAD;
  let crown = 0,
    head = row + 9;
  const big = s.phone ? 23 : 28,
    T = saying(g, R, V),
    one = V.call[0] === V.call[1],
    least = Math.max(row + 1, ...lines.map((l) => l.length * row + 4));
  const forms = (q: Said): Line[][] =>
    [...new Set([1.4, 1, 0.8, 0.62].map((k) => fitRows(s, q.text, (s.phone ? 104 : 150) * k, "r", 5).join("|")))].map((t) => [
      ...(q.big ? [{ text: q.big, size: big, weight: "f" as const }] : []),
      ...t.split("|").map((text) => ({ text })),
    ]);
  // The rows take all the width there is, less whatever the words beside them turn out to need.
  let W = half - 3,
    P = plan(R, u, W, s.phone ? 610 : 520, s.phone ? 13 : 17, least),
    spots: { q: Said; l: Line[]; x: number; y: number; end: "start" | "end"; bar: number }[] = [];
  const reach = (i: number, side: -1 | 1) => {
      const w = widths(R),
        r = R[i]!,
        v = side < 0 ? Math.max(r.a, r.a0) : Math.max(r.b, r.b0);
      return ((v / u) * P.per) / w[i]! + P.p * 0.6;
    },
    stand = () =>
      T.map((q) => {
        const [i, j] = V.call,
          from = head + P.at[j]!.y,
          to = head + P.at[i]!.y + P.at[i]!.h,
          bar = Math.max(...R.slice(i, j + 1).map((r) => reach(r.i, q.side))) + 8,
          over = (y: number, h: number, rows: Run = [0, n - 1]) =>
            Math.max(
              0,
              ...R.filter((r) => r.i >= rows[0] && r.i <= rows[1] && head + P.at[r.i]!.y < y + h && head + P.at[r.i]!.y + P.at[r.i]!.h > y).map((r) =>
                reach(r.i, q.side),
              ),
            );
        if (one && q.big) {
          const l: Line[] = [{ text: q.big, size: Math.min(big, P.at[i]!.h * 0.95), weight: "f" }, ...(T.length > 1 ? [] : [{ text: q.text }])],
            b = s.size(l),
            y = (from + to) / 2 - b.h / 2;
          if (l.length < 2 && bar + b.w <= half) return { q, l, x: bar, y, end: "start" as const, bar: 0 };
        }
        let best: NonNullable<(typeof spots)[number]> | null = null,
          cost = Infinity;
        for (const [k, l] of forms(q).entries()) {
          const b = s.size(l);
          for (let off = -60; off <= 60; off += 3) {
            const y = Math.max(0, (from + to) / 2 - b.h / 2 + off);
            if (y + b.h < from + 8 || y > to - 8 || y + b.h > head + P.h) continue;
            const x = Math.max(bar + (one ? 0 : 9), over(y, b.h) + 10, y < head ? s.m(side1(g, q.side), z, "b") + 16 : 0),
              c = x + Math.abs(off) * 0.7 + k * 14;
            if (x + b.w <= half && c < cost) {
              cost = c;
              best = { q, l, x, y, end: "start", bar };
            }
          }
        }
        if (best) return best;
        if (!one)
          for (const l of forms(q)) {
            const b = s.size(l);
            for (let y = Math.max(from + 2, head); y + b.h <= to; y += 5)
              if (over(y, b.h) + 12 + b.w <= bar - 10) return { q, l, x: bar - 10, y, end: "end" as const, bar };
          }
        return null;
      });
  const W0 = W,
    H0 = s.phone ? 610 : 520,
    dot = s.phone ? 13 : 17,
    whole = V.call[0] === 0 && V.call[1] === n - 1 && T.length === 2;
  // The numbers of the two sides whole stand over their names, and no bracket is needed.
  if (whole) {
    crown = big * LEAD + 2;
    head += crown;
    for (const q of T) s.write("finding", [{ text: q.big, size: big, weight: "f" }], cx + (q.side * gut) / 2, 0, q.side < 0 ? "end" : "start");
  } else
    for (let k = 0; T.length; k++) {
      const S = stand();
      if (S.every((q) => q && q.bar <= half)) {
        spots = S.filter((q): q is NonNullable<typeof q> => !!q);
        break;
      }
      if (k < 7) {
        W *= 0.945;
        P = plan(R, u, W, H0, dot, least);
        continue;
      }
      // No room beside the rows without squeezing them: the words stand over the picture, and the bracket stays.
      W = W0 - (one ? 0 : 8);
      P = plan(R, u, W, H0, dot, least);
      const [a, b] = [T[0]!, T[1]],
        beside = !b && (a.big ? s.m(a.big, big, "f") + 7 : 0) + s.m(a.text, z, "r") <= right,
        below = b || beside ? [] : wrap(a.text, right, z, "r", s.m),
        left = b && s.m(a.text, z, "r") + s.m(b.text, z, "r") + 12 > right ? a.text.replace(` ${where(g, R, V.call)}`, "") : a.text;
      crown = big * LEAD + (b ? row : below.length * row) + 10;
      head += crown;
      if (b) {
        s.write("finding", [{ text: a.big, size: big, weight: "f" }, { text: left }], 0, 0);
        s.write("finding", [{ text: b.big, size: big, weight: "f" }, { text: b.text }], right, 0, "end");
      } else {
        const w = s.write("finding", [{ text: a.big, size: big, weight: "f" }], 0, 0).w;
        if (beside) s.write("finding", [{ text: a.text }], a.big ? w + 7 : 0, (big - z) * LEAD * 0.82);
        else
          s.write(
            "finding",
            below.map((text) => ({ text })),
            0,
            big * LEAD,
          );
      }
      if (!one)
        for (const q of T) {
          const bar = Math.max(...R.slice(V.call[0], V.call[1] + 1).map((r) => reach(r.i, q.side))) + 7;
          if (bar <= half) spots.push({ q, l: [], x: 0, y: 0, end: "start", bar });
        }
      break;
    }
  const mid: [number, number] = [cx - gut / 2, cx + gut / 2],
    foot = head + P.h + 4,
    top = Math.max(...R.map((r, i) => Math.max(r.a, r.b, r.a0, r.b0) / widths(R)[i]!)),
    px = P.per / u,
    per = uneven(R) ? Math.min(...R.map((r) => r.hi - r.lo)) : 1,
    tz = tickSize(s),
    t =
      [4, 3, 2, 1]
        .map((k) => ticks(0, top / per, k, !shareOf(g) && per === 1).filter((q) => q.v > 0 && q.v * per * px <= half - s.m(tick(g, q), tz, "r") / 2))
        .find((l) => l.every((q, k) => (q.v - (l[k - 1]?.v ?? 0)) * per * px >= s.m(tick(g, q), tz, "r") + 14)) ?? [];
  for (const q of t)
    for (const side of [-1, 1] as const) {
      const x = side < 0 ? mid[0] - q.v * per * px : mid[1] + q.v * per * px;
      s.behind("ground", `M${r1(x)} ${r1(head)}V${r1(foot)}`, "gx-grid");
      s.write("ground", [{ text: tick(g, q), size: tz, tone: "muted", tick: true }], x, foot + 4, "middle");
    }
  const X = people(s, g, R, V, P, u, mid, head),
    call = (i: number) => i >= V.call[0] && i <= V.call[1] && !whole && (V.told || V.mode !== "gap" || !!T.length);
  if (then(g))
    for (const side of [-1, 1] as const) {
      let d = "";
      for (let i = n - 1; i >= 0; i--) {
        const q = P.at[i]!,
          r = R[i]!,
          x = r1(X.x(i, side, side < 0 ? r.a0 : r.b0));
        d += i === n - 1 ? `M${r1(side < 0 ? mid[0] : mid[1])} ${r1(head + q.y)}H${x}V${r1(head + q.y + q.h)}` : `H${x}V${r1(head + q.y + q.h)}`;
      }
      s.line("groups", `${d}H${r1(side < 0 ? mid[0] : mid[1])}`, "gx-s-ink gx-level");
    }
  if (over) s.write("groups>marks", [{ text: over, tone: "muted" }], cx, crown, "middle");
  s.write("groups>marks", [{ text: side1(g, -1), weight: "b" }], mid[0], crown, "end", { halo: true });
  s.write("groups>marks", [{ text: side1(g, 1), weight: "b" }], mid[1], crown, "start", { halo: true });
  for (const r of R) {
    const q = P.at[r.i]!,
      l = lines[r.i]!,
      b = call(r.i);
    s.write(
      b ? "finding" : "groups",
      l.map((text) => ({ text, weight: b ? ("b" as const) : ("r" as const), row: true, ...(b ? {} : { tone: "muted" as const }) })),
      cx,
      head + q.y + q.h / 2 - (l.length * row) / 2,
      "middle",
    );
  }
  for (const q of spots) {
    const sd = q.q.side,
      x = (v: number) => (sd < 0 ? mid[0] - v : mid[1] + v),
      at = x(q.x);
    if (q.bar && !one) {
      const [i, j] = V.call,
        a = head + P.at[j]!.y + 2,
        b = head + P.at[i]!.y + P.at[i]!.h - 2,
        e = r1(x(q.bar - 5));
      s.line("finding", `M${e} ${r1(a)}H${r1(x(q.bar))}V${r1(b)}H${e}`, "gx-s-ink");
    }
    if (q.l.length) s.write("finding", q.l, at, q.y, (q.end === "start") === sd > 0 ? "start" : "end", { halo: true });
  }
  const name =
    uneven(R) && kindOf(g) === "age"
      ? `${shareOf(g) ? "Share" : cap(whatOf(g))} for each year of age`
      : shareOf(g)
        ? `Share of ${shareOf(g) === "side" ? "each side" : "everybody"}`
        : `${cap(whatOf(g))} in each ${thing1(g)}`;
  s.h = foot + 4 + tz * LEAD;
  if (!g.brief || uneven(R)) {
    s.write("ground", [{ text: name, size: tz, tone: "muted" }], cx, s.h + 2, "middle");
    s.h += 2 + tz * LEAD;
  } else if (!shareOf(g) && (kindOf(g) === "age" || kindOf(g) === "band")) {
    s.write("ground", [{ text: cap(whatOf(g)), size: tz, tone: "muted" }], cx, foot + 4, "middle");
  }
  if (u !== 1 && !shareOf(g)) under(s, "Counts are rounded to the nearest whole dot, and a side with anybody in it has one at least.", true);
  s.h = Math.max(s.h, ...spots.map((q) => (q.l.length ? q.y + s.size(q.l).h : 0)));
  answers(
    s,
    pyramid,
    g,
    marks(g, R, V, (i, side) => [X.x(i, side, side < 0 ? R[i]!.a : R[i]!.b) - side * P.p * 0.5, head + P.at[i]!.y + P.at[i]!.h / 2], s.w),
    hits(R, V),
  );
}
/** A mark for each side of each row, at its outer end. */
const marks = (g: Graph, R: readonly Row[], V: View, at: (i: number, side: -1 | 1) => [number, number], w: number): Mark[] =>
    [...R].reverse().flatMap((r) =>
      ([-1, 1] as const).map((side) => {
        const [x, y] = at(r.i, side),
          more = side < 0 ? r.a > r.b : r.b > r.a;
        return {
          x: Math.max(1, Math.min(w - 1, x)),
          y,
          k: 2 * r.i + (side < 0 ? 0 : 1),
          shade: r.i >= V.span[0] && r.i <= V.span[1] && (V.mode !== "gap" || more) ? ("strong" as const) : ("soft" as const),
        };
      }),
    ),
  hits = (R: readonly Row[], V: View): number[] =>
    R.filter((r) => r.i >= V.span[0] && r.i <= V.span[1])
      .reverse()
      .flatMap((r) => (V.mode !== "gap" ? [2 * r.i, 2 * r.i + 1] : r.a > r.b ? [2 * r.i] : r.b > r.a ? [2 * r.i + 1] : []));
const tick = (g: Graph, q: { v: number; text: string }): string =>
  shareOf(g) ? `${q.text}%` : q.v >= 1e6 ? `${Number((q.v / 1e6).toFixed(2))}m` : q.v >= 1e4 ? `${Number((q.v / 1e3).toFixed(1))}k` : q.text;
const side1 = (g: Graph, side: -1 | 1): string => (side < 0 ? L(g) : Rt(g));
const dotIs = (g: Graph): string => {
  const u = unitOf(g),
    sh = shareOf(g),
    w = whatOf(g);
  return sh ? `${number(u, u < 1 ? 1 : 0)}% of ${sh === "side" ? "its own side" : `the ${w}`}` : u === 1 ? "one" : `${number(u, 0)} ${w}`;
};

export const pyramid: Form = {
  id: "pyramid",
  offers,
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table);
    return t ? build(t, told, m, m.wrote ?? m.text) : { miss: "no such table", ask: "Which table counts both groups at each age or step?" };
  },
  /** Copied numbers that are both sides of such a table: the table itself is drawn, whole. */
  fromCopied(p, paper) {
    if (p.kind === "lines" || p.kind === "cloud" || p.kind === "dates" || p.across.length !== 2 || p.rows.length < 5) return null;
    for (const t of paper.m.tables) {
      const r = find(t, paper.m);
      if (!r || r.then) continue;
      const S = stepsIn(
        p.rows.map((q) => q.name),
        r.head,
      );
      if (!S || S.at.some((k) => k < 0)) continue;
      const has = p.rows.every((q, i) => {
        const s = S.steps[S.at[i]!]!,
          j = r.steps.findIndex((x) => x.lo === s.lo);
        return (
          j >= 0 && q.cells.every((c) => !c || [r.a[j], r.b[j]].some((v) => v !== null && Math.abs((v ?? 0) - Math.abs(c.v)) < 0.51 * 10 ** -c.dp))
        );
      });
      if (has)
        return build(
          t,
          { title: p.title, strong: p.strong, measure: p.measure, ...(p.note ? { note: p.note } : {}), ...(p.tested ? { tested: p.tested } : {}) },
          paper.m,
          paper.text,
        );
    }
    return null;
  },
  facts(g) {
    const R = rowsOf(g),
      n = R.length,
      sh = shareOf(g),
      dp = sh ? dpOf(g) : 0,
      unit = sh ? "%" : undefined,
      l = as(g, L(g)),
      r = as(g, Rt(g)),
      w = whatOf(g),
      all = tot(R, both),
      ta = tot(R, A),
      tb = tot(R, B),
      out: Vouched[] = [],
      F = (key: string, value: number, says0: string, o: Partial<Vouched> = {}) => {
        if (Number.isFinite(value)) out.push({ key, value, dp, ...(unit ? { unit } : {}), says: says0, ...o });
        /* "2.3 million women": the same count in millions. */ if (!sh && value >= 1e6 && !("unit" in o))
          out.push({ key: /^[a-z]+:/.test(key) ? key.replace(":", "m:") : `${key}m`, value: value / 1e6, dp: 1, says: says0 });
      };
    if (!n) return out;
    const runs: Run[] = [],
      told = named(titleOf(g), R).all,
      called = new Set<string>(),
      led = set<string[]>(g, "lead", [])
        .map((q) => R.findIndex((o) => o.name === q))
        .filter((i) => i >= 0)
        .sort((p, q) => p - q),
      lead: Run | null = led.length ? [led[0]!, led.at(-1)!] : null;
    const add = (q: Run) => {
      if (!runs.some((x) => x[0] === q[0] && x[1] === q[1])) runs.push(q);
    };
    told.forEach(add);
    for (let i = n - 1; i > 0; i--) add([i, n - 1]);
    for (let j = 0; j < n - 1; j++) add([0, j]);
    for (let i = 0; i < n; i++) add([i, i]);
    const few = runs.length;
    for (let i = 1; i < n; i++) for (let j = i + 1; j < n - 1; j++) add([i, j]);
    runs.forEach((q, k) => {
      const from = out.length;
      const a = tot(R, A, q),
        b = tot(R, B, q),
        [i, j] = q,
        id = `${R[i]!.name}|${R[j]!.name}`,
        one = i === j,
        v = R[i]!.lo,
        e = R[j]!.hi,
        cash = /[\u00a3$\u20ac]/.exec(R[Math.max(0, n - 2)]!.name)?.[0],
        spelt = (x: number) => (cash ? [`${cash}${x.toLocaleString("en-GB")}`, ...(x % 1000 ? [] : [`${cash}${x / 1000}k`])] : []),
        money = cash
          ? [
              ...(i > 0
                ? spelt(v).flatMap((x) =>
                    j === n - 1
                      ? [`above ${x}`, `over ${x}`, `least ${x}`, `than ${x}`, `earn ${x}`, `${x} or`, `${x} and`]
                      : [`between ${x}`, `from ${x}`, `earn ${x}`, `${x} to`],
                  )
                : []),
              ...(j < n - 1 ? spelt(e).flatMap((x) => (i === 0 ? [`under ${x}`, `below ${x}`, `than ${x}`] : [`and ${x}`, `to ${x}`])) : []),
            ]
          : [],
        mine = !told.length
          ? (!!lead && lead[0] === i && lead[1] === j) || (one && [both, A, B].some((k) => R.every((o) => k(o) <= k(R[i]!))))
          : told.some((x) => x[0] === i && x[1] === j),
        dec =
          v % 10 === 0 && e - v === 10
            ? [`in their ${v}s`, `the ${v}s`]
            : v % 5 === 0 && e - v === 5
              ? [`in their ${v - (v % 10)}s`, `early ${v}s`, `late ${v - 5}s`]
              : [],
        wide =
          kindOf(g) === "band"
            ? [
                j === n - 1
                  ? ["last", "final", "closing"]
                      .flatMap((x) => [`${x} ${Math.round(e - v)}`, `${x} ${Math.round(e - v)} minutes`])
                      .concat(`after ${v - 1}`, `after ${v - 1} minutes`)
                      .join(" , ")
                  : i === 0
                    ? ["first", "opening"].flatMap((x) => [`${x} ${Math.round(e - v)}`, `${x} ${Math.round(e - v)} minutes`]).join(" , ")
                    : "",
              ]
            : [];
      const at = [
        where(g, R, q),
        ...(one ? [...(/^\d+$/.test(R[i]!.name) ? [`is ${v}`, `at ${v}`, `${v} year`] : []), R[i]!.name, R[i]!.name.replace("\u2013", " to ")] : []),
        ...(/\d[a-d]$/.test(R[i]!.name) ? [R[i]!.name.replace(/[a-d]$/, "")] : []),
        ...(j === n - 1 && i > 0
          ? [
              `${v} and over`,
              `${v} or over`,
              `over ${v}`,
              `over ${v}s`,
              `after ${v}`,
              `age ${v}`,
              `aged ${v}`,
              `past ${v}`,
              `from ${v}`,
              `above ${v}`,
              `about ${v}`,
              `${v} plus`,
              `${v} and above`,
              `${v} or more`,
            ]
          : i === 0
            ? [`under ${e}`, `under ${e}s`, `below ${e}`, `before ${e}`, `age ${e}`, `aged ${e}`]
            : [`from ${v}`, `between ${v}`, `aged ${v}`, `age ${v}`, `and ${e - 1}`]),
        ...money,
        ...dec,
        ...wide,
      ]
        .filter(Boolean)
        .join(" , ");
      called.add(at);
      if (sh !== "side") F(`n:${id}`, a + b, `${w} in all, total, ${at}`, sh ? {} : { of: all, whole: "all" });
      F(`a:${id}`, a, `${l} ${at}`, sh ? {} : { of: ta, whole: "ta" });
      F(`b:${id}`, b, `${r} ${at}`, sh ? {} : { of: tb, whole: "tb" });
      if (!sh) F(`p:${id}`, (100 * (a + b)) / all, `share of ${w}, per cent, are ${at}`, { unit: "%" });
      if (a + b) {
        if (!sh && k < few) {
          F(`pa:${id}`, (100 * a) / ta, `share of the ${l}, per cent of ${l}, ${at}`, { unit: "%" });
          F(`pb:${id}`, (100 * b) / tb, `share of the ${r}, per cent of ${r}, ${at}`, { unit: "%" });
        }
        if (sh !== "side") {
          F(`wa:${id}`, (100 * a) / (a + b), `of those ${at} are ${l}, share`, { unit: "%" });
          F(`wb:${id}`, (100 * b) / (a + b), `of those ${at} are ${r}, share`, { unit: "%" });
        }
        F(`d:${id}`, Math.abs(a - b), `gap difference extra , ${at}`);
        if (Math.min(a, b) > 0)
          F(`x:${id}`, Math.max(a, b) / Math.min(a, b), `times as many ${a >= b ? l : r} as ${a >= b ? r : l} for every ${at}`, {
            unit: undefined,
            dp: 1,
          });
        if (/\b(?:more than|over|at least)\b/i.test(titleOf(g)) && Math.min(a, b) > 0) {
          const k = Math.max(a, b) / Math.min(a, b);
          if (k >= 2.24 && k % 1 > 0.1) F(`xm:${id}`, Math.floor(k), `more than so many times as many , to one , ${at}`, { unit: undefined, dp: 0 });
        }
      }
      if (then(g)) {
        const o = tot(R, was, q);
        F(`o:${id}`, o, `${then(g)} before, was, ${at}`);
        if (k < few && o) {
          F(`g:${id}`, (100 * Math.abs(a + b - o)) / o, `${a + b >= o ? "more, rise, grew, up" : "fewer, fall, fell, down"} since ${then(g)} ${at}`, {
            unit: "%",
          });
          F(`c:${id}`, Math.abs(a + b - o), `${a + b >= o ? "more, rise, extra, gained" : "fewer, fall, lost"} than in ${then(g)} ${at}`);
          F(`gx:${id}`, (a + b) / o, `times as many as in ${then(g)} ${at}`, { unit: undefined, dp: 1 });
          if (!sh) F(`p0:${id}`, (100 * o) / tot(R, was), `share in ${then(g)} ${at}`, { unit: "%" });
        }
      }
      /* A title that names its steps means their numbers, whatever else comes to as much. */ if (!mine)
        for (const f of out.slice(from)) f.says = `elsewhere , ${R[i]!.name} ${R[j]!.name}`;
    });
    if (sh !== "side") F("all", all, `${w} in all, on the list, altogether, total`);
    if (!sh) {
      F("ta", ta, `${l} in all, altogether`, { of: all, whole: "all" });
      F("tb", tb, `${r} in all, altogether`, { of: all, whole: "all" });
      if (all) {
        F("sa", (100 * ta) / all, `of all ${w} are ${l}`, { unit: "%" });
        F("sb", (100 * tb) / all, `of all ${w} are ${r}`, { unit: "%" });
      }
    }
    if (then(g)) {
      F("c", Math.abs(all - tot(R, was)), `more or fewer than in ${then(g)} in all`);
      F("then", tot(R, was), `${w} in all in ${then(g)}`);
      F("year0", Number(then(g)), `in ${then(g)}, since ${then(g)}`, { unit: undefined, dp: 0 });
      F("year1", Number(set(g, "now", "0")), `in ${set(g, "now", "")}`, { unit: undefined, dp: 0 });
    }
    /* No number of the picture: the ways a step may be called, so that "aged 60 or over" never looks for a count of 60. */ F(
      "names",
      1e15,
      [...called].join(" , "),
      { unit: undefined, dp: 0 },
    );
    F("steps", n, `${g.r.names.rows ?? "steps"} in all`, { unit: undefined, dp: 0 });
    return out;
  },
  draw,
  tile(s, g) {
    const R = rowsOf(g),
      V = view(g, R),
      H = s.tall ?? s.w * 0.75,
      gut = 7,
      W = (s.w - gut) / 2 - 3;
    s.h = H;
    if (!R.length) return;
    const least = s.w < 220 ? 2.3 : 2.8,
      room = (H - 4) / widths(R).reduce((a, b) => a + b, 0);
    const u = Math.max(unitOf(g, R), unitOf(g, R, W, H - 4 + R.length * (4 - Math.min(4, room * 0.2)), least));
    let P = plan(R, u, W, H - 4, 16, 0, 1.6);
    if (P.h > H - 4 || P.h > (H - 4) * 0.6) {
      P = {
        ...P,
        at: P.at.map((q) => ({ ...q, y: (q.y * (H - 4)) / P.h, h: (q.h * (H - 4)) / P.h, gap: (q.h * (H - 4)) / P.h - q.k * P.p })),
        h: H - 4,
      };
    }
    const mid: [number, number] = [s.w / 2 - gut / 2, s.w / 2 + gut / 2],
      y0 = (H - P.h) / 2,
      X = people(s, g, R, V, P, u, mid, y0);
    if (then(g))
      for (const side of [-1, 1] as const) {
        let d = "";
        for (let i = R.length - 1; i >= 0; i--) {
          const q = P.at[i]!,
            x = r1(X.x(i, side, side < 0 ? R[i]!.a0 : R[i]!.b0));
          d += `${i === R.length - 1 ? `M${x} ${r1(y0 + q.y)}` : `H${x}`}V${r1(y0 + q.y + q.h)}`;
        }
        s.line("groups", d, "gx-s-ink gx-level");
      }
    answers(
      s,
      pyramid,
      g,
      marks(g, R, V, (i, side) => [X.x(i, side, side < 0 ? R[i]!.a : R[i]!.b) - side * P.p * 0.5, y0 + P.at[i]!.y + P.at[i]!.h / 2], s.w),
      hits(R, V),
    );
  },
  count(g, brief) {
    const R = rowsOf(g),
      V = view(g, R),
      sh = shareOf(g),
      w = whatOf(g),
      u = unitOf(g, R),
      a = tot(R, A, V.span),
      b = tot(R, B, V.span),
      all = `${number(tot(R, both), 0)} ${w}`,
      each = sh ? `A dot is ${dotIs(g)}.` : u === 1 ? `${all}, a dot each.` : `A dot is ${dotIs(g)}.`;
    const [p, q] = a >= b ? [noun(g, -1), other(g, 1)] : [noun(g, 1), other(g, -1)];
    const more =
      V.mode === "gap" && !V.told
        ? "Bold ones are what one side has over the other."
        : V.mode === "gap"
          ? brief
            ? `Bold ones are the extra ${p}.`
            : `Bold ones are how many more ${p} than ${q}.`
          : V.mode === "grown"
            ? `The line is ${then(g)}. Bold dots are the ${shrunk(g, R, V) ? "fall" : "rise"} since.`
            : "";
    return [each, uneven(R) ? `Taller rows cover more ${kindOf(g) === "age" ? "years" : "ground"}.` : "", more].filter(Boolean).join(" ");
  },
  speak(g) {
    const R = rowsOf(g),
      V = view(g, R),
      n = R.length,
      T = saying(g, R, V),
      top = [...R].sort((p, q) => both(q) - both(p))[0];
    if (!n || !top) return "There are no numbers in it.";
    const l = as(g, L(g)),
      r = as(g, Rt(g));
    return `${cap(where(g, R, V.call))}: ${val(g, tot(R, A, V.call))} ${l} and ${val(g, tot(R, B, V.call))} ${r}${T.length ? ` (${T.map((q) => `${q.big} ${q.text}`.trim()).join("; ")})` : ""}. ${shareOf(g) ? "" : `In all, ${val(g, tot(R, A))} ${l} and ${val(g, tot(R, B))} ${r} over ${n} ${g.r.names.rows ?? "steps"}. `}The largest is ${top.name}, with ${val(g, top.a)} ${l} and ${val(g, top.b)} ${r}.`;
  },
  table(g) {
    const R = rowsOf(g),
      T = then(g);
    return {
      heads: [g.name("name"), L(g), Rt(g), ...(T ? [`${L(g)}, ${T}`, `${Rt(g)}, ${T}`] : [])],
      rows: [...R].reverse().map((r) => [r.name, val(g, r.a), val(g, r.b), ...(T ? [val(g, r.a0), val(g, r.b0)] : [])]),
    };
  },
  press(g, k) {
    const R = rowsOf(g),
      V = view(g, R),
      r = R[k >> 1]!,
      all = tot(R, both),
      M = r.a - r.b,
      l = as(g, L(g)),
      q = as(g, Rt(g)),
      on = r.i >= V.span[0] && r.i <= V.span[1],
      shade = (more: boolean): Shade => (on && (V.mode !== "gap" || more) ? "strong" : "soft"),
      T = then(g);
    return {
      title: kindOf(g) === "age" ? cap(where(g, R, [r.i, r.i])) : r.name,
      rows: [
        { shade: shade(M > 0), text: `${val(g, r.a)} ${l}${T ? `, ${val(g, r.a0)} in ${T}` : ""}` },
        { shade: shade(M < 0), text: `${val(g, r.b)} ${q}${T ? `, ${val(g, r.b0)} in ${T}` : ""}` },
        ...(M && !T ? [{ text: `${val(g, Math.abs(M))} more ${M > 0 ? l : q}` }] : []),
        ...(shareOf(g) || !all ? [] : [{ text: `${pc((100 * (r.a + r.b)) / all)} of all ${whatOf(g)}` }]),
      ],
    };
  },
  own(g) {
    const R = rowsOf(g),
      q = strongest(g, R),
      l = as(g, L(g)),
      r = as(g, Rt(g)),
      a = tot(R, A, q),
      b = tot(R, B, q),
      sh = shareOf(g),
      are = kindOf(g) === "age" || kindOf(g) === "grade" ? "are " : "";
    if (!R.length || !(a + b)) return "There are no numbers in this yet";
    if (then(g) && !sh) return `${val(g, a + b)} ${are}${where(g, R, q)}, against ${val(g, tot(R, was, q))} in ${then(g)}`;
    return a >= b
      ? `${val(g, a)}${sh === "side" ? " of" : ""} ${l} and ${val(g, b)}${sh === "side" ? " of" : ""} ${r} ${are}${where(g, R, q)}`
      : `${val(g, b)}${sh === "side" ? " of" : ""} ${r} and ${val(g, a)}${sh === "side" ? " of" : ""} ${l} ${are}${where(g, R, q)}`;
  },
  means(g, a) {
    const R = rowsOf(g),
      t = a.title ?? titleOf(g),
      bad = (what: string, ask?: string): Fault[] => [{ rule: "M11", what, ...(ask ? { ask } : {}) }];
    if (R.length < 5 || !tot(R, both)) return [{ rule: "M7", what: "fewer than five steps", ask: "How many of each group are at each age or step?" }];
    const N = named(t, R),
      V = view(g, R, t),
      at = (n: string) => R.findIndex((r) => r.name === n);
    if (N.off && !N.run) return bad(`the title says ${N.off} and no step begins there`);
    if (N.all.length)
      for (const f of g.r.facts) {
        const m = KEY.exec(f.key ?? "");
        if (m && !N.all.some((q) => at(m[2]!) === q[0] && at(m[3]!) === q[1]))
          return bad(`${f.text} is the number for ${where(g, R, [at(m[2]!), at(m[3]!)])}, and the title speaks of ${where(g, R, N.run!)}`);
      }
    const q = V.span,
      [x, y] = [tot(R, A, q), tot(R, B, q)],
      [sl, sr] = spoken(g, t),
      l = as(g, L(g)),
      r = as(g, Rt(g)),
      w1 = (s: string) => s.replace(/s$/, ""),
      more = new RegExp(`\\b(?:more|outnumber|outlast|outlive|extra)\\b`, "i").exec(t),
      fewer = !more && /\b(?:fewer|less common|outnumbered by)\b/i.test(t);
    if (!then(g) && (more || fewer) && sl && sr && !/\bno more\b|\bnot\b/i.test(t)) {
      const words = (side: 0 | 1) =>
          sexes(L(g), Rt(g)) ? SIDE[SIDE[0].test(L(g)) === (side === 0) ? 0 : 1] : new RegExp(`\\b${w1(side ? r : l)}`, "i"),
        iA = t.search(words(0)),
        iB = t.search(words(1)),
        first = (iA < iB ? x - y : y - x) * (fewer ? -1 : 1);
      if (first <= 0)
        return bad(
          `the title says there are ${fewer ? "fewer" : "more"} ${iA < iB ? l : r} ${where(g, R, q)}, and there are ${val(g, x)} ${l} and ${val(g, y)} ${r}`,
        );
    }
    if (!N.all.length)
      for (const f of g.r.facts) {
        const m = KEY.exec(f.key ?? ""),
          run: Run | null = m ? [at(m[2]!), at(m[3]!)] : null;
        if (!run || (g.r.set?.lead && run[0] === V.call[0] && run[1] === V.call[1])) continue;
        const top = [both, A, B].some((k) => run[0] === run[1] && [...R].sort((p, o) => k(o) - k(p) || p.i - o.i)[0]!.i === run[0]);
        if (!top) return bad(`${f.text} is the number for ${where(g, R, run)}, and the title doesn't say so`);
      }
    const turned = sided(g, t);
    if (turned) return bad(turned);
    const half = /\b(?:most(?! (?:common|likely|of(?: all)? the (?:gap|difference)))|the majority|(?:more|over) (?:than )?half)\b/i.exec(t);
    if (half && N.run && !then(g)) {
      const all2 = tot(R, both),
        S = sl === sr ? [(x + y) / all2, x / (x + y), y / (x + y)] : sl ? [x / tot(R, A), x / (x + y)] : [y / tot(R, B), y / (x + y)];
      if (!S.slice(0, sl === sr && !sl ? 1 : 3).some((k) => k > 0.5 || (shareOf(g) === "side" && (sl ? x : y) > 50)))
        return bad(`the title says most, and it is ${number(100 * S[0]!, 0)}%`);
    }
    if (/\b(?:younger|older)\b/i.test(t) && sl && sr && !N.run && kindOf(g) === "age") {
      const mid = (f: (r: Row) => number) => R.reduce((n, o) => n + ((o.lo + o.hi) / 2) * f(o), 0) / Math.max(1e-9, tot(R, f)),
        first =
          t.search(sexes(L(g), Rt(g)) ? SIDE[SIDE[0].test(L(g)) ? 0 : 1] : new RegExp(w1(l), "i")) <
          t.search(sexes(L(g), Rt(g)) ? SIDE[SIDE[0].test(L(g)) ? 1 : 0] : new RegExp(w1(r), "i")),
        gap = (mid(A) - mid(B)) * (first ? 1 : -1);
      if (/\bolder\b/i.test(t) ? gap <= 0 : gap >= 0) return bad(`the title has the ages of ${l} and ${r} the wrong way round`);
    }
    if (
      /\b(?:largest|biggest|most common|commonest|peak\w*|fullest)\b/i.test(t) &&
      N.run &&
      N.run[0] === N.run[1] &&
      !/\b(?:second|not|gap|difference)\b/i.test(t)
    ) {
      const f = sl !== sr ? (sl ? A : B) : both,
        w = widths(R),
        best = [...R].sort((p, o) => f(o) / w[o.i]! - f(p) / w[p.i]! || 0)[0]!,
        big = [...R].sort((p, o) => f(o) - f(p))[0]!;
      if (best.i !== N.run[0] && big.i !== N.run[0])
        return bad(`the title says ${inside(R[N.run[0]]!.name)} is the largest and ${inside(big.name)} is`);
    }
    if (/\b(?:twice|double|two to one|two (?:women|men|girls|boys) (?:for|to))\b/i.test(t) && !then(g) && sl && sr) {
      const k = Math.max(x, y) / Math.max(1e-9, Math.min(x, y));
      const past = /\b(?:more than|over) (?:twice|two|double)\b/i.test(t);
      if (k < 1.6 || k > (past ? 3 : 2.6) || (past && k <= 2)) return bad(`the title says two to one, and it is ${number(k, 1)}`);
    }
    if (
      /\b(?:fall|fell|drop|thin|dwindle|shrink|die|disappear)\w*\b/i.test(t) &&
      /\b(?:faster|sooner|quicker|more quickly|earlier|away)\b/i.test(t) &&
      sl &&
      sr &&
      q[1] - q[0] > 1
    ) {
      const [i, j] = q,
        keep = (f: (r: Row) => number) => f(R[j]!) / Math.max(1e-9, f(R[i]!)),
        lost = keep(A) < keep(B) ? l : r,
        iA = t.toLowerCase().search(new RegExp(`\\b${lost.replace("women", "wom[ae]n").replace(/^men$/, "m[ae]n")}\\b`)),
        iB = t.toLowerCase().search(new RegExp(`\\b${lost === l ? r : l}\\b`));
      if (iA >= 0 && iB >= 0 && iA > iB && !/\bslower\b/i.test(t))
        return bad(`the title says the ${lost === l ? r : l} fall away faster, and the ${lost} do`);
    }
    if (then(g)) {
      const n = x + y,
        o = tot(R, was, q),
        up = /\b(?:grew|grown|risen|rose|more|doubled|up|increase\w*|swelled|gained)\b/i.test(t),
        down = /\b(?:fell|fallen|shrank|shrunk|fewer|less|down|halved|lost|decline\w*)\b/i.test(t);
      if (up !== down && (up ? n <= o : n >= o)) return bad(`the title says ${up ? "more" : "fewer"}, and it went from ${val(g, o)} to ${val(g, n)}`);
      for (const [re, lo, hi] of [
        [/\bdoubled\b/i, 1.75, 2.5],
        [/\b(?:trebled|tripled)\b/i, 2.7, 3.5],
        [/\bquadrupled\b/i, 3.7, 4.5],
        [/\bhalved\b/i, 0.4, 0.57],
      ] as [RegExp, number, number][]) {
        const k = n / Math.max(1, o),
          m = re.exec(t);
        if (m && (k < lo || k > hi)) return bad(`the title says ${m[0].toLowerCase()}, and it went from ${val(g, o)} to ${val(g, n)}`);
      }
    }
    return [];
  },
};
