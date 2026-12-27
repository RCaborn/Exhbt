import {
  answers,
  headedOnce,
  beside,
  cap,
  dots,
  EDGE,
  fine,
  finish,
  fitRows,
  groups,
  LEAD,
  list,
  made,
  number,
  plural,
  r1,
  say,
  set,
  squash,
  titleOf,
  under,
  word,
} from "./kit";
import { linksOf, type Linked } from "./linked";
import type { Form, Graph, Mark, Scene, Vouched } from "./types";

/**
 * Who is linked to whom. A dot for each name and a line for each link, laid out by the same sums every time, so that a file has one picture. Groups stand
 * apart. A title about the links between groups has whoever carries them in the gap, and one about a single name has that name in the middle, with those
 * it is linked to round it and everybody else outside them. Rows of its data are the names first (`name`, `side`), then the links (`from`, `to`, `n`).
 */
type Link = { a: number; b: number; n: number; row: number };
type Net = {
  names: string[];
  side: (number | null)[];
  sides: string[];
  links: Link[];
  dir: boolean;
  two: boolean;
  loads: boolean;
  to: Set<number>[];
  by: Set<number>[];
  all: Set<number>[];
  cross: Link[];
};
const memo = new WeakMap<object, Net>();
function net0(g: Graph): Net {
  const had = memo.get(g.data);
  if (had) return had;
  const N = g.col("name"),
    names = N?.levels ?? [],
    S = g.col("side"),
    F = g.col("from")?.v ?? [],
    T = g.col("to")?.v ?? [],
    n = g.val("n"),
    side = names.map((): number | null => null),
    links: Link[] = [];
  (N?.v ?? []).forEach((k, i) => {
    if (k !== null) side[k] = S?.v?.[i] ?? null;
    else if (F[i] !== null && T[i] !== null && F[i] !== undefined && T[i] !== undefined && (n[i] ?? 0) > 0)
      links.push({ a: F[i]!, b: T[i]!, n: n[i]!, row: i });
  });
  const sets = () => names.map(() => new Set<number>()),
    to = sets(),
    by = sets(),
    all = sets();
  for (const l of links) {
    to[l.a]?.add(l.b);
    by[l.b]?.add(l.a);
    all[l.a]?.add(l.b);
    all[l.b]?.add(l.a);
  }
  const q: Net = {
    names,
    side,
    sides: S?.levels ?? [],
    links,
    dir: set(g, "dir", false),
    two: set(g, "two", false),
    loads: set(g, "loads", false),
    to,
    by,
    all,
    cross: links.filter((l) => side[l.a] !== null && side[l.b] !== null && side[l.a] !== side[l.b]),
  };
  memo.set(g.data, q);
  return q;
}
const crossOf = (q: Net, k: number): number => q.cross.filter((l) => l.a === k || l.b === k).length;
const BETWEEN =
  /\b(?:between|across|cross(?:es|ing)?|bridg\w+|outside|other (?:office|team|group|side|school|year|class|department|site)|both|joins?|connect\w*|hold\w*|separate\w*|apart|mix\w*|own (?:year|group|team|class|kind|side)|stick\w*|split\w*)\b/i;

/** "One nurse was at one end of most links between the wards": the title calls nobody by name, and one name alone carries more than half of those links. It is that one. */
export function aloneIn(title: string, q: Pick<Net, "names" | "cross">): number {
  if (
    q.cross.length < 5 ||
    !BETWEEN.test(title) ||
    /\b(?:not|never|no|nobody|none|without|hardly|barely|alone|\w+n['\u2019]t)\b/i.test(title) ||
    !/^(?:just |only )?(?:one|a single|a lone) (?!of\b|in\b|link|tie|side|end|group|day|week|year|class|team|shift|ward|side|house|pair|couple)\p{L}+/iu.test(
      title,
    ) ||
    !/\b(?:most|half|nearly all|almost all|nearly every|almost every|three quarters|two thirds|carr\w+|held|holds)\b/i.test(title)
  )
    return -1;
  const n = q.names.map((_, k) => q.cross.filter((l) => l.a === k || l.b === k).length),
    most = Math.max(...n);
  return most > q.cross.length / 2 && n.filter((v) => v > q.cross.length / 2).length === 1 ? n.indexOf(most) : -1;
}
/** What the picture is about: the links between groups, all or those one name carries, or one name and whoever it is linked to. */
type Point = {
  kind: "cross" | "ego" | "two";
  hub: number;
  /** Which of its links: those that come to it, those it sends, or either. */ way: "in" | "out" | "all";
  load: boolean;
};
function point(g: Graph, q: Net): Point {
  const keys = g.r.facts.filter((f) => g.r.title.includes(`{${f.id}}`)).map((f) => f.key ?? ""),
    T = titleOf(g),
    whose = (k: string): number => q.names.indexOf(k.slice(k.indexOf(":") + 1)),
    held = (k: string): number => (whose(k) < 0 ? -1 : q.cross.length ? crossOf(q, whose(k)) : q.all[whose(k)]!.size),
    // The finding is about whoever has the most of what the title counts: a small number beside it can be somebody else's by chance.
    key = keys
      .filter((k) => /^(?:cross|share|rest|in|out|all|part|sum|slice):/.test(k))
      .reduce<string | undefined>((a, k) => (a === undefined || held(k) > held(a) ? k : a), undefined),
    told = key ? whose(key) : -1,
    strong = (g.r.strongs ?? []).map((s) => q.names.indexOf(s)).find((k) => k >= 0) ?? -1,
    way = keys.some((k) => /^in:/.test(k)) ? "in" : keys.some((k) => /^out:/.test(k)) ? "out" : "all",
    load = set(g, "flow", false) || keys.some((k) => /^(?:sum|slice):/.test(k)),
    hub = strong >= 0 ? strong : told >= 0 ? told : aloneIn(T, q),
    top = q.names.reduce((b, _, k) => (q.all[k]!.size > (q.all[b]?.size ?? -1) ? k : b), 0);
  if (q.two) return { kind: "two", hub: hub >= 0 ? hub : top, way: "all", load };
  const groups = q.sides.length > 1 && q.sides.length <= 6 && q.cross.length > 0;
  if (
    groups &&
    (keys.some((k) => /^(?:cross|share|rest)\b/.test(k)) ||
      (hub < 0 && !/^(?:in|out|all|part|sum):/.test(key ?? "")) ||
      (way === "all" && !keys.includes(`all:${q.names[hub]}`) && !load && BETWEEN.test(T) && crossOf(q, hub) >= Math.max(2, q.cross.length * 0.3)))
  )
    return { kind: "cross", hub, way: "all", load: false };
  return { kind: "ego", hub: hub >= 0 ? hub : top, way, load };
}
/** The dark links, and the number that goes with them. */
function finding(q: Net, p: Point): { links: Link[]; n: number; unit?: boolean } {
  if (p.kind === "cross") {
    const L = p.hub < 0 ? q.cross : q.cross.filter((l) => l.a === p.hub || l.b === p.hub);
    return { links: L, n: L.length };
  }
  const L = q.links.filter((l) => (p.way !== "in" && l.a === p.hub) || (p.way !== "out" && l.b === p.hub));
  return p.load
    ? { links: L, n: L.reduce((a, l) => a + l.n, 0), unit: true }
    : { links: L, n: new Set(L.map((l) => (l.a === p.hub ? l.b : l.a))).size };
}
const amount = (g: Graph, v: number): string => say(v, g.col("n")?.dp ?? 0, g.col("n")?.unit);
const one = (g: Graph): string => g.r.names.row || "name",
  many = (g: Graph): string => g.r.names.rows || "names",
  link = (g: Graph): string => set(g, "link", "link");
/** What a link is, where the headings say it: "asks" and "is asked", "citing" and "cited". */
const DID: [RegExp, string, string][] = [
  [/\bask/, "ask", "asking"],
  [/\bcit(?:e|ing)/, "cite", "citing"],
  [/\bfollow/, "follow", "following"],
  [/\b(?:nominat|names?\b|named\b|chosen|choos)/, "name", "naming"],
  [/\bcall/, "call", "calling"],
  [/\b(?:eat|predator|prey)/, "eat", "eating"],
  [/\b(?:help|advis)/, "help", "helping"],
  [/\b(?:sender|sent|receiver|writes?)\b/, "write to", "writing to"],
];
const did = (g: Graph): [string, string] | null => {
  if (!set(g, "dir", false)) return null;
  const t = `${g.r.names.from ?? ""} ${g.r.names.to ?? ""}`.toLowerCase(),
    d = DID.find((q) => q[0].test(t));
  return d ? [d[1], d[2]] : null;
};
/** A name in letters, and not a code such as S14, which tells a reader nothing. */
const real = (n: string): boolean => /[a-z]{3}/i.test(n) && !/\d{2}/.test(n);
/** One of the groups the names stand in, from the column's heading: "Team of" heads teams. "Works in" and "Based at" name no group of anything. */
const sideCalled = (head: string): string => {
  const cut = /^(\S.*?) (?:of|in|on|at|to|for|from|with|by)$/i.exec(head.trim());
  return !cut ? head : /(?:ed|s|ing)$/i.test(cut[1]!) ? "Group" : cut[1]!;
};
/** "Leeds and Hull", or what three groups and more are called. */
const sidesSaid = (g: Graph, q: Net): string =>
    q.sides.length === 2 ? `${q.sides[0]} and ${q.sides[1]}` : plural((g.r.names.side || "group").toLowerCase(), 2),
  pc = (a: number, b: number): number => (b ? (100 * a) / b : 0),
  words = (t: string): number => t.split(/\s+/).filter((w) => /[a-z]/i.test(w)).length;

/* ---------------- where everything stands ---------------- */

type Spot = { x: number; y: number };
type Field = { x0: number; y0: number; x1: number; y1: number };
/** Lets go of the dots inside their own field: they push each other off, and a link pulls its two ends together. No chance in it: the first places are a sunflower's, in the file's order. */
function settle(ids: number[], links: Link[], f: Field, gap: number, away?: { x: number; y: number; w: number; h: number }[]): Map<number, Spot> {
  const w = f.x1 - f.x0,
    h = f.y1 - f.y0,
    cx = (f.x0 + f.x1) / 2,
    cy = (f.y0 + f.y1) / 2,
    n = ids.length,
    at = new Map<number, Spot>(),
    k = Math.sqrt((w * h) / Math.max(1, n)),
    S = ids.map((_, i) => {
      const a = i * 2.39996,
        r = Math.sqrt((i + 0.5) / n) * 0.42;
      return { x: cx + Math.cos(a) * r * w, y: cy + Math.sin(a) * r * h, u: 0, v: 0 };
    }),
    idx = new Map(ids.map((id, i) => [id, i])),
    E = links.flatMap((l) => (idx.has(l.a) && idx.has(l.b) ? [[idx.get(l.a)!, idx.get(l.b)!] as const] : [])),
    deg = S.map(() => 0);
  for (const [a, b] of E) {
    deg[a]!++;
    deg[b]!++;
  }
  const T = n > 100 ? 140 : 240,
    clamp = (s: Spot) => {
      const x = (s.x - cx) / (w / 2),
        y = (s.y - cy) / (h / 2),
        d = Math.hypot(x, y);
      if (d > 1) {
        s.x = cx + (s.x - cx) / d;
        s.y = cy + (s.y - cy) / d;
      }
    };
  for (let t = 0; t < T; t++) {
    const heat = k * 0.35 * (1 - t / T) + 0.3;
    for (const s of S) {
      s.u = (cx - s.x) * 0.035;
      s.v = (cy - s.y) * 0.035 * (w / Math.max(1, h));
    }
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const a = S[i]!,
          b = S[j]!,
          dx = a.x - b.x || 0.01 * (i - j),
          dy = a.y - b.y || 0.01,
          d2 = Math.max(16, dx * dx + dy * dy),
          q = (0.42 * k * k) / d2;
        a.u += dx * q * 0.5;
        a.v += dy * q * 0.5;
        b.u -= dx * q * 0.5;
        b.v -= dy * q * 0.5;
      }
    for (const [i, j] of E) {
      const a = S[i]!,
        b = S[j]!,
        q = 0.22 / Math.sqrt(1 + Math.min(deg[i]!, deg[j]!)),
        dx = (b.x - a.x) * q,
        dy = (b.y - a.y) * q;
      a.u += dx;
      a.v += dy;
      b.u -= dx;
      b.v -= dy;
    }
    for (const s of S) {
      const m = Math.hypot(s.u, s.v),
        c = m > heat ? heat / m : 1;
      s.x += s.u * c;
      s.y += s.v * c;
      clamp(s);
    }
  }
  // Spread over the field they were given, as evenly as a round of them can be, and then no two nearer than a dot and its air.
  if (n > 1) {
    const X = S.map((s) => s.x),
      Y = S.map((s) => s.y),
      mx = X.reduce((a, b) => a + b, 0) / n,
      my = Y.reduce((a, b) => a + b, 0) / n,
      P = S.map((s, i) => {
        const x = (s.x - mx) / w,
          y = (s.y - my) / h;
        return { i, a: Math.atan2(y, x), r: Math.hypot(x, y) };
      }).sort((a, b) => a.r - b.r || a.i - b.i),
      far = P.at(-1)!.r || 1;
    P.forEach((q, rank) => {
      const r = 0.5 * (0.3 * (q.r / far) + 0.7 * Math.sqrt((rank + 0.4) / n));
      S[q.i]!.x = cx + Math.cos(q.a) * r * w;
      S[q.i]!.y = cy + Math.sin(q.a) * r * h;
    });
  }
  for (let t = 0; t < 60; t++) {
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const a = S[i]!,
          b = S[j]!,
          dx = a.x - b.x || 0.1,
          dy = a.y - b.y || 0.1,
          d = Math.hypot(dx, dy);
        if (d < gap) {
          const q = (gap - d) / d / 2;
          a.x += dx * q;
          a.y += dy * q;
          b.x -= dx * q;
          b.y -= dy * q;
        }
      }
    for (const s of S) {
      for (const b of away ?? [])
        if (s.x > b.x && s.x < b.x + b.w && s.y > b.y && s.y < b.y + b.h) {
          const out = [s.x - b.x, b.x + b.w - s.x, s.y - b.y, b.y + b.h - s.y],
            m = out.indexOf(Math.min(...out));
          if (m === 0) s.x = b.x;
          else if (m === 1) s.x = b.x + b.w;
          else if (m === 2) s.y = b.y;
          else s.y = b.y + b.h;
        }
      clamp(s);
    }
  }
  ids.forEach((id, i) => at.set(id, S[i]!));
  return at;
}
/** Which names are drawn: all up to 150, and past that those the finding is about and then those with most links. */
const MOST = 150;
function shown(q: Net, p: Point, most = MOST): number[] {
  const all = q.names.map((_, k) => k);
  if (all.length <= most) return all;
  const first = new Set(finding(q, p).links.flatMap((l) => [l.a, l.b]));
  if (p.hub >= 0) first.add(p.hub);
  return [...all]
    .sort((a, b) => Number(first.has(b)) - Number(first.has(a)) || q.all[b]!.size - q.all[a]!.size || a - b)
    .slice(0, most)
    .sort((a, b) => a - b);
}
const fields = (q: Net, ids: number[], p: Point, w: number, h: number, top: number, band: number, tall: boolean): Field[] => {
  const K = q.sides.length,
    N = q.sides.map((_, s) => Math.max(1, ids.filter((k) => q.side[k] === s && k !== p.hub).length)),
    e = 10;
  if (tall) {
    const at = Math.ceil(K / 2),
      H = h - top - band - K * 34,
      sum = N.reduce((a, b) => a + b ** 0.8, 0);
    let y = top;
    return N.map((n, s) => {
      if (s === at) y += band;
      const y0 = y + (s < at ? 34 : 4),
        y1 = y0 + (H * n ** 0.8) / sum;
      y = y1 + (s < at ? 0 : 30);
      return { x0: e, x1: w - e, y0, y1 };
    });
  }
  if (K === 2) {
    const A = N[0]! ** 0.6 / (N[0]! ** 0.6 + N[1]! ** 0.6),
      free = w - band - 2 * e,
      a = Math.min(0.62, Math.max(0.38, A)) * free;
    return [
      { x0: e, x1: e + a, y0: top + 24, y1: h - e },
      { x0: e + a + band, x1: w - e, y0: top + 24, y1: h - e },
    ];
  }
  // Three groups or more go round the gap.
  const up = Math.ceil(K / 2),
    dn = K - up,
    mid = (top + h) / 2,
    half = (n: number, s: number, y0: number, y1: number): Field => {
      const cw = w / n,
        g = n === 2 && y0 < mid ? band / 2 : 12;
      return { x0: cw * s + (s ? g : e), x1: cw * (s + 1) - (s < n - 1 ? g : e), y0, y1 };
    };
  return N.map((_, s) => (s < up ? half(up, s, top + 24, mid - 16) : half(dn, s - up, mid + 40, h - e)));
};

export const net: Form = {
  id: "net",
  offers(t, m) {
    const q = linksOf(t, m);
    return q
      ? [
          {
            form: "net",
            table: t.id,
            parts: {},
            says: q.flow
              ? `how much goes from each ${q.from.toLowerCase()} to each ${q.to.toLowerCase()}`
              : `who is linked to whom: ${number(q.links.length)} links, ${number(q.names.length)} names${q.side && !q.two ? `, by ${q.side.name.toLowerCase()}` : ""}`,
          },
        ]
      : [];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      q = t && linksOf(t, m);
    if (!t || !q) return { miss: "no table of links", ask: "Which two columns say who is linked to whom?" };
    return finish(net, build(t, q, told), told, m.wrote ?? m.text);
  },
  facts(g) {
    const q = net0(g),
      said = sidesSaid(g, q),
      H = g.r.names,
      N = q.names.length,
      ids = q.names
        .map((_, k) => k)
        .sort((a, b) => q.all[b]!.size - q.all[a]!.size)
        .slice(0, 80),
      named = q.names.map((_, k) => k).filter((k) => (g.r.strongs ?? []).includes(q.names[k]!)),
      order = [...named, ...ids.filter((k) => !named.includes(k))],
      unit = g.col("n")?.unit,
      dp = g.col("n")?.dp ?? 0,
      L = `${link(g)} ${plural(link(g), 2)} linked`,
      out: Vouched[] = [];
    if (q.cross.length && !q.two) {
      for (const k of order) {
        const n = crossOf(q, k);
        if (!n && !named.includes(k)) continue;
        out.push(
          { key: `cross:${q.names[k]}`, value: n, dp: 0, says: `${q.names[k]} holds of the ${L} between ${said} cross through one` },
          { key: `share:${q.names[k]}`, value: pc(n, q.cross.length), dp: 1, unit: "%", says: `${q.names[k]} share of the ${L} between ${said}` },
          { key: `rest:${q.names[k]}`, value: q.cross.length - n, dp: 0, says: `${L} between ${said} without ${q.names[k]} if left other` },
        );
      }
      out.push(
        { key: "sides", value: q.sides.length, dp: 0, says: `${plural((H.side || "group").toLowerCase(), 2)} ${said}` },
        { key: "crossing", value: q.cross.length, dp: 0, says: `${L} between ${said} cross in all` },
        { key: "crossingShare", value: pc(q.cross.length, q.links.length), dp: 1, unit: "%", says: `share of ${L} between ${said} cross` },
        {
          key: "insideShare",
          value: pc(q.links.length - q.cross.length, q.links.length),
          dp: 1,
          unit: "%",
          says: `share of ${L} inside within own ${H.side ?? "group"} stay`,
        },
        { key: "inside", value: q.links.length - q.cross.length, dp: 0, says: `${L} inside within own ${H.side ?? "group"}` },
      );
    }
    for (const k of order) {
      const n = q.names[k]!;
      if (q.dir)
        out.push(
          { key: `in:${n}`, value: q.by[k]!.size, dp: 0, of: N - 1, says: `${H.to ?? ""} ${n} by different ${many(g)} people to` },
          { key: `out:${n}`, value: q.to[k]!.size, dp: 0, of: N - 1, says: `${H.from ?? ""} ${n} from` },
        );
      const of = q.two ? q.side.filter((s) => s !== q.side[k]).length : N - 1;
      out.push(
        { key: `all:${n}`, value: q.all[k]!.size, dp: 0, of, says: `${n} linked to joined with others ${L}` },
        { key: `part:${n}`, value: pc(q.all[k]!.size, of), dp: 1, unit: "%", says: `${n} share linked to others` },
      );
      if (q.loads)
        out.push(
          {
            key: `sum:${n}`,
            value: q.links.filter((l) => l.a === k || l.b === k).reduce((a, l) => a + l.n, 0),
            dp,
            ...(unit ? { unit } : {}),
            says: `${n} ${H.n} in all total`,
          },
          {
            key: `slice:${n}`,
            value: pc(
              q.links.filter((l) => l.a === k || l.b === k).reduce((a, l) => a + l.n, 0),
              q.links.reduce((a, l) => a + l.n, 0),
            ),
            dp: 1,
            unit: "%",
            says: `${n} share of all ${H.n}`,
          },
        );
    }
    out.push(
      { key: "links", value: q.links.length, dp: 0, says: `${L} in all` },
      { key: "names", value: N, dp: 0, says: `${many(g)} in all` },
      { key: "alone", value: q.all.filter((s) => !s.size).length, dp: 0, says: `${many(g)} with no ${L} alone nobody` },
    );
    if (q.loads) out.push({ key: "load", value: q.links.reduce((a, l) => a + l.n, 0), dp, ...(unit ? { unit } : {}), says: `${H.n} in all total` });
    if (set(g, "flow", false))
      for (const l of q.links)
        out.push({
          key: `link:${q.names[l.a]} to ${q.names[l.b]}`,
          value: l.n,
          dp,
          ...(unit ? { unit } : {}),
          says: `from ${q.names[l.a]} to ${q.names[l.b]}`,
        });
    q.sides.forEach((s, k) => out.push({ key: `size:${s}`, value: q.side.filter((x) => x === k).length, dp: 0, says: `${many(g)} in ${s}` }));
    return out;
  },
  draw(s, g) {
    const q = net0(g),
      p = point(g, q);
    if (p.kind === "cross") cross(s, g, q, p);
    else if (p.kind === "two" && set(g, "flow", false)) flows(s, g, q, p);
    else if (p.kind === "two") facing(s, g, q, p);
    else ego(s, g, q, p);
    const left = q.names.length - shown(q, p).length;
    if (left > 0) under(s, `${number(left)} with the fewest links aren't drawn.`);
  },
  tile(s, g) {
    const q = net0(g),
      p = point(g, q),
      H = s.tall ?? s.w * 0.75;
    if (set(g, "flow", false)) {
      small(s, g, q, p, H);
      return;
    }
    const ids = shown(q, p, 60),
      at = place(q, p, ids, s.w, H, 0, true),
      F = finding(q, p),
      hot = new Set(F.links),
      r = Math.max(2.2, Math.min(4.6, 26 / Math.sqrt(ids.length))),
      d = (L: Link[]) =>
        L.map((l) => {
          const a = at.get(l.a),
            b = at.get(l.b);
          return a && b ? `M${r1(a.x)} ${r1(a.y)}L${r1(b.x)} ${r1(b.y)}` : "";
        }).join("");
    s.h = H;
    fine(s, "marks", "soft", d(q.links.filter((l) => !hot.has(l)).slice(0, 160)), 0.8);
    fine(s, "finding", "strong", d(F.links), F.links.length > 40 ? 1 : 1.6);
    s.marks(
      "marks",
      "soft",
      ids.filter((k) => k !== p.hub).map((k) => [at.get(k)!.x, at.get(k)!.y]),
      r,
      { halo: true },
    );
    if (p.hub >= 0) s.marks("finding", "strong", [[at.get(p.hub)!.x, at.get(p.hub)!.y]], r * 2, { halo: true });
    answers(
      s,
      net,
      g,
      ids.map(
        (k): Mark => ({
          x: Math.min(s.w, Math.max(0, at.get(k)!.x)),
          y: Math.min(H, Math.max(0, at.get(k)!.y)),
          k,
          shade: k === p.hub ? "strong" : "soft",
        }),
      ),
      [p.hub],
    );
  },
  count(g, brief) {
    const q = net0(g),
      p = point(g, q);
    if (set(g, "flow", false)) {
      const k = each(q);
      return `One line for ${k === 1 && !g.col("n")?.unit ? `each ${(g.r.names.n ?? "one").toLowerCase().replace(/s$/, "")}` : `every ${amount(g, k)}`}${brief ? "" : ", from where it came to where it went"}.`;
    }
    const act = did(g);
    if (act && !p.load) return `${brief ? "A" : "One"} dot for each ${one(g)}. ${brief ? "Lines are one" : "A line is one"} ${act[1]} another.`;
    return brief
      ? `A dot for each ${one(g)}, a line for each ${link(g)}.`
      : p.load
        ? `One dot for each ${one(g)}. A thicker line is more ${(g.r.names.n ?? "").toLowerCase()}.`
        : `One dot for each ${one(g)}, and one line for each ${link(g)}.`;
  },
  speak(g) {
    const q = net0(g),
      p = point(g, q);
    if (set(g, "flow", false)) {
      const S = finding(q, p)
          .links.slice()
          .sort((a, b) => b.n - a.n),
        all = q.links.reduce((a, l) => a + l.n, 0),
        to = q.side[p.hub] === 1;
      return `${amount(g, all)} in all. ${amount(
        g,
        S.reduce((a, l) => a + l.n, 0),
      )} ${to ? "goes to" : "comes from"} ${q.names[p.hub]}: ${list(S.slice(0, 6).map((l) => `${amount(g, l.n)} ${to ? "from" : "to"} ${q.names[to ? l.a : l.b]}`))}.`;
    }
    const F = finding(q, p),
      n = q.names[p.hub] ?? "",
      L = plural(link(g), 2);
    if (p.kind === "cross")
      return `${number(q.names.length)} ${many(g)} and ${number(q.links.length)} ${L}, ${number(q.cross.length)} of them between ${sidesSaid(g, q)}.${p.hub >= 0 ? ` ${n} is on ${number(F.n)} of those, and ${number(q.cross.length - F.n)} are without ${n}.` : ""}`;
    const with3 = [...(q.all[p.hub] ?? [])]
      .sort((a, b) => q.all[b]!.size - q.all[a]!.size)
      .slice(0, 5)
      .map((k) => q.names[k]!);
    return `${number(q.names.length)} ${many(g)} and ${number(q.links.length)} ${L}. ${n} is linked to ${number(q.all[p.hub]?.size ?? 0)}${with3.length ? `, among them ${list(with3)}` : ""}.`;
  },
  table(g) {
    if (set(g, "flow", false)) {
      const q = net0(g),
        sum = (S: Link[]) =>
          amount(
            g,
            S.reduce((a, l) => a + l.n, 0),
          ),
        on = (v: number) => q.names.map((_, k) => k).filter((k) => q.side[k] === v);
      return {
        heads: [q.sides[0] ?? "From", q.sides[1] ?? "To", g.r.names.n ?? "Amount"],
        rows: [
          ...[...q.links].sort((a, b) => b.n - a.n).map((l) => [q.names[l.a]!, q.names[l.b]!, amount(g, l.n)]),
          ...on(0).map((k) => [q.names[k]!, "All", sum(q.links.filter((l) => l.a === k))]),
          ...on(1).map((k) => ["All", q.names[k]!, sum(q.links.filter((l) => l.b === k))]),
          ["All", "All", sum(q.links)],
        ],
      };
    }
    const q = net0(g),
      H = g.r.names,
      ids = q.names.map((_, k) => k).sort((a, b) => q.all[b]!.size - q.all[a]!.size || a - b),
      x = q.cross.length && !q.two,
      cut = ids.slice(0, ids.length <= 60 ? 60 : 40),
      rows = cut.map((k) => [
        q.names[k]!,
        ...(q.sides.length ? [q.side[k] === null ? "" : q.sides[q.side[k]!]!] : []),
        number(q.all[k]!.size),
        ...(q.dir ? [number(q.by[k]!.size), number(q.to[k]!.size)] : []),
        ...(x ? [number(crossOf(q, k))] : []),
      ]),
      heads = [
        cap(one(g)),
        ...(q.sides.length ? [H.side ?? "Group"] : []),
        "Linked to",
        ...(q.dir ? [H.to ?? "To it", H.from ?? "From it"] : []),
        ...(x ? [`Links to another ${(H.side ?? "group").toLowerCase()}`] : []),
      ],
      fillTo = (r: string[]) => [...r, ...heads.slice(r.length).map(() => "")];
    return {
      heads,
      rows: [
        ...rows,
        ...(ids.length > cut.length ? [fillTo([`${number(ids.length - cut.length)} more, with fewer links`])] : []),
        ...(x ? [fillTo([`All between ${sidesSaid(g, q)}`, number(q.cross.length)])] : []),
        fillTo(["All links", number(q.links.length)]),
      ],
    };
  },
  press(g, k) {
    const q = net0(g),
      H = g.r.names,
      p = point(g, q),
      row = (g.col("name")?.v ?? []).indexOf(k),
      more = ["e1", "e2"]
        .filter((c) => g.col(c))
        .map((c) => headedOnce(g.name(c), word(g, c, row)))
        .filter((t) => !/: $/.test(t)),
      c = crossOf(q, k),
      sum = q.loads ? q.links.filter((l) => l.a === k || l.b === k).reduce((a, l) => a + l.n, 0) : 0;
    return {
      title: q.names[k] ?? cap(one(g)),
      rows: [
        { shade: k === p.hub ? "strong" : "soft", text: `Linked to ${number(q.all[k]?.size ?? 0)}` },
        ...(q.dir ? [{ text: `${H.to}: ${number(q.by[k]!.size)}` }, { text: `${H.from}: ${number(q.to[k]!.size)}` }] : []),
        ...(q.side[k] !== null && q.sides.length ? [{ text: q.two ? cap(q.sides[q.side[k]!]!) : `${H.side}: ${q.sides[q.side[k]!]}` }] : []),
        ...(q.cross.length && !q.two ? [{ text: `${number(c)} to another ${(H.side ?? "group").toLowerCase()}` }] : []),
        ...(q.loads ? [{ text: `${H.n}: ${amount(g, sum)}` }] : []),
        ...more.map((text) => ({ text })),
      ],
    };
  },
  own(g) {
    const q = net0(g),
      p = point(g, q);
    if (set(g, "flow", false))
      return `${amount(g, finding(q, p).n)} of ${amount(
        g,
        q.links.reduce((a, l) => a + l.n, 0),
      )} ${q.side[p.hub] ? "goes to" : "comes from"} ${q.names[p.hub]}`;
    const F = finding(q, p),
      L = plural(link(g), 2),
      n = q.names[p.hub] ?? "",
      best = q.names.reduce((b, _, k) => (crossOf(q, k) > crossOf(q, b) ? k : b), 0),
      S = sidesSaid(g, q),
      short = words(S) <= 4 ? S : "groups";
    if (p.kind === "cross") {
      const h = p.hub >= 0 ? p.hub : best,
        c = crossOf(q, h);
      return p.hub >= 0 || (c > q.cross.length * 0.5 && q.cross.length > 5)
        ? `${q.names[h]} is on ${number(c)} of the ${number(q.cross.length)} ${L} between ${short}`
        : `${number(q.cross.length)} of ${number(q.links.length)} ${L} are between ${short}`;
    }
    return `${n} is linked to ${number(q.all[p.hub]?.size ?? F.n)} of ${number(p.kind === "two" ? q.side.filter((s) => s !== q.side[p.hub]).length : q.names.length - 1)}${p.kind === "two" ? "" : " others"}`;
  },
  means(g, a) {
    const q = net0(g),
      p = point(g, q);
    if (!q.links.length) return [{ rule: "M7", what: "there is no link in it" }];
    const keys = g.r.facts.filter((f) => g.r.title.includes(`{${f.id}}`)).map((f) => f.key ?? ""),
      t = a.title || titleOf(g),
      about =
        (g.r.strongs ?? []).length > 0 ||
        keys.some((k) => !/^(?:links|names|size:.*|load)$/.test(k)) ||
        (q.cross.length > 0 && !q.two && BETWEEN.test(t));
    if (!about) return [{ rule: keys.length ? "M7" : "M1", what: "the title names nobody in the picture and no number of theirs" }];
    // "The most" is a claim about everybody else.
    if (/\b(?:most|more than any\w*|busiest|best connected|top|hub)\b/i.test(t) && !/\bmost of\b/i.test(t) && p.hub >= 0) {
      const size =
        p.kind === "cross"
          ? (k: number) => crossOf(q, k)
          : p.load
            ? (k: number) => q.links.filter((l) => l.a === k || l.b === k).reduce((x, l) => x + l.n, 0)
            : (k: number) => (p.way === "in" ? q.by : p.way === "out" ? q.to : q.all)[k]!.size;
      if (q.names.some((_, k) => (!q.two || q.side[k] === q.side[p.hub]) && size(k) > size(p.hub)))
        return [{ rule: "M11", what: `${q.names[p.hub]} hasn't the most` }];
    }
    return [];
  },
};

function build(t: Parameters<typeof linksOf>[0], q: Linked, told: { rowIs?: string; rowsAre?: string; title: string; strong: string[] }) {
  const names = q.names,
    N = names.length,
    tied = /\b(?:link|tie|edge|connection|visit|citation|interaction|message|email|call|trip|row|record|pair|friendship|answer)s?\b/i,
    isLink = !!told.rowIs && tied.test(told.rowIs),
    one = isLink || !told.rowIs ? "name" : told.rowIs.toLowerCase(),
    many = isLink || !told.rowIs ? "names" : (told.rowsAre || plural(told.rowIs, 2)).toLowerCase(),
    dp = Math.min(2, Math.max(0, ...q.links.map((l) => (String(l.n).split(".")[1] ?? "").length))),
    nul = (n: number): null[] => Array.from({ length: n }, () => null),
    M = q.links.length;
  const cols = [
    groups("name", [...names, ...nul(M)], names),
    ...(q.side ? [groups("side", [...q.side.of.map((v) => (v === null ? null : q.side!.levels[v]!)), ...nul(M)], q.side.levels)] : []),
    groups("from", [...nul(N), ...q.links.map((l) => names[l.a]!)], names),
    groups("to", [...nul(N), ...q.links.map((l) => names[l.b]!)], names),
    made("n", [...nul(N), ...q.links.map((l) => l.n)], dp, q.unit),
    ...q.more.map((c, k) => groups(`e${k + 1}`, [...c.of.map((v) => v || null), ...nul(M)])),
  ];
  return {
    t,
    data: { rows: N + M, cols },
    names: {
      name: cap(one),
      row: one,
      rows: many,
      from: q.from,
      to: q.to,
      n: q.weight ?? "Links",
      ...(q.side ? { side: sideCalled(q.side.name) } : {}),
      ...Object.fromEntries(q.more.map((c, k) => [`e${k + 1}`, c.name])),
    },
    set: {
      dir: q.dir,
      two: q.two,
      flow: !!q.flow,
      loads: !!q.weight,
      ...(isLink && !/^(?:row|record|pair|answer)/i.test(told.rowIs!) ? { link: told.rowIs!.toLowerCase() } : {}),
    },
    y: ["n"],
    notes: q.notes,
  };
}

/** Where each dot stands in a picture of this size, for a tile and for the two-sided page. */
function place(
  q: Net,
  p: Point,
  ids: number[],
  w: number,
  h: number,
  top: number,
  tile = false,
  band = w * 0.2,
  tall = false,
  away?: Parameters<typeof settle>[4],
): Map<number, Spot> {
  const gap = tile ? Math.min(11, 60 / Math.sqrt(ids.length)) : Math.max(10, Math.min(19, 150 / Math.sqrt(ids.length))),
    out = new Map<number, Spot>();
  if (p.kind === "ego") return rings(q, p, ids, { x: w / 2, y: top + (h - top) / 2, rx: w / 2 - 8, ry: (h - top) / 2 - 8 }, tile ? 0 : 0.3).at;
  if (p.kind === "two") {
    const A = ids.filter((k) => q.side[k] === 0),
      B = ids.filter((k) => q.side[k] !== 0);
    [A, B].forEach((S, i) => S.forEach((k, j) => out.set(k, { x: i ? w * 0.86 : w * 0.14, y: 8 + ((h - 16) * (j + 0.5)) / S.length })));
    return out;
  }
  const F = fields(q, ids, p, w, h, top - (tile ? 18 : 0), band, tall);
  q.sides.forEach((_, s) => {
    const mine = ids.filter((k) => q.side[k] === s && k !== p.hub);
    if (mine.length) for (const [k, at] of settle(mine, q.links, F[s]!, gap, away)) out.set(k, at);
  });
  const lost = ids.filter((k) => q.side[k] === null && k !== p.hub);
  lost.forEach((k, i) => out.set(k, { x: w / 2 + (i - (lost.length - 1) / 2) * gap, y: h - 8 }));
  if (p.hub >= 0) {
    const f = F.map((b) => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]);
    out.set(p.hub, { x: f.reduce((a, b) => a + b[0]!, 0) / f.length, y: f.reduce((a, b) => a + b[1]!, 0) / f.length });
  }
  return out;
}

/** The dots, those of the second of two groups open, and the marks that answer a press. */
function people(s: Scene, g: Graph, q: Net, p: Point, ids: number[], at: Map<number, Spot>, r: number, touched: Set<number>): void {
  const open = (k: number) => q.sides.length === 2 && q.side[k] === 1,
    P = (want: (k: number) => boolean): [number, number][] => ids.filter((k) => k !== p.hub && want(k)).map((k) => [at.get(k)!.x, at.get(k)!.y]);
  dots(
    s,
    "marks",
    "soft",
    P((k) => !open(k)),
    r,
  );
  dots(s, "marks", "soft", P(open), r, true);
  if (p.hub >= 0) {
    const h = at.get(p.hub)!;
    dots(s, "finding", "strong", [[h.x, h.y]], s.phone ? 9 : 11);
    s.room.hold({ x: h.x - 12, y: h.y - 12, w: 24, h: 24 }, "mark");
  }
  answers(
    s,
    net,
    g,
    ids.map((k): Mark => ({ x: at.get(k)!.x, y: at.get(k)!.y, k, shade: k === p.hub ? "strong" : "soft" })),
    p.hub >= 0 ? [p.hub] : [...touched].slice(0, 1),
  );
}
/** How many words are left once the title, the line under it and the press have theirs. */
const spare = (g: Graph): number => (g.brief ? 40 - 5 - words(titleOf(g)) - words(net.count(g, true)) : 99);
/** Light links are lighter still where there are hundreds. */
const thin = (n: number): number => (n > 400 ? 0.4 : n > 200 ? 0.6 : n > 90 ? 0.75 : 0.95);
const quad = (a: Spot, x: number, y: number, b: Spot): string => `M${r1(a.x)} ${r1(a.y)}Q${r1(x)} ${r1(y)} ${r1(b.x)} ${r1(b.y)}`;

/** The links between groups: each group on its own ground, and in the gap whoever holds them together, or the count of them all. */
function cross(s: Scene, g: Graph, q: Net, p: Point): void {
  const W = s.w,
    ph = s.phone,
    z = s.tag,
    ids = shown(q, p),
    F = finding(q, p),
    K = q.sides.length,
    big = ph ? 32 : 40,
    n = ids.length,
    strip = K > 2 || (ph && p.hub < 0),
    top = strip ? big * LEAD + 6 : 0,
    band = strip ? (p.hub >= 0 ? 100 : 40) : ph ? 112 : 178,
    H =
      top +
      (ph
        ? Math.max(330, Math.min(620, 230 + band + n * 3.4 + (K - 2) * 60))
        : K === 2
          ? Math.max(290, Math.min(440, 230 + n * 2))
          : Math.max(380, Math.min(520, 310 + n * 2)));
  let room = spare(g) - words(q.sides.join(" "));
  // The words in the gap: the number, and what it counts.
  const L = plural(link(g), 2),
    name = q.names[p.hub] ?? "",
    tail =
      p.hub >= 0
        ? [
            `of the ${number(q.cross.length)} ${L} between ${plural((g.r.names.side || "group").toLowerCase(), 2)} go through ${name}`,
            `of ${number(q.cross.length)} go through ${name}`,
          ]
        : [
            `of ${number(q.links.length)} ${L} are between ${plural((g.r.names.side || "group").toLowerCase(), 2)}`,
            `of ${number(q.links.length)} are between`,
          ],
    text = tail.find((t) => words(t) <= room) ?? tail[1]!;
  room -= words(text);
  const at = place(q, p, ids, W, H, top, false, band, ph),
    f = fields(q, ids, p, W, H, top, band, ph),
    wide = ph ? 150 : band - 34,
    lines = [
      { text: number(F.n), size: big, weight: "f" as const },
      ...fitRows(s, text, wide, "b", 4).map((t) => ({ text: t, weight: "b" as const })),
    ],
    size = s.size(lines);
  const mid = ph ? f[Math.ceil(K / 2) - 1]!.y1 + band / 2 + 8 : H / 2,
    hub = p.hub >= 0 ? at.get(p.hub)! : null;
  let words0: { x: number; y: number; a: "start" | "middle" };
  if (ph) {
    if (hub) {
      hub.x = W * 0.7;
      hub.y = mid;
    }
    words0 = { x: EDGE, y: mid, a: "start" };
  } else if (K === 2) {
    const cx = (f[0]!.x1 + f[1]!.x0) / 2,
      y0 = hub ? 8 : 14;
    if (hub) {
      hub.x = cx;
      hub.y = Math.max(y0 + size.h + 34, H * 0.5);
    }
    words0 = { x: cx, y: y0 + size.h / 2, a: "middle" };
  } else {
    if (hub) {
      hub.x = W / 2;
      hub.y = (top + H) / 2;
    }
    words0 = { x: 0, y: 0, a: "start" };
  }
  // The links, bowed one way so that two people who ask each other have a line each.
  const inside: string[] = [],
    own: string[] = [],
    other: string[] = [],
    dark = new Set(F.links),
    P = (k: number) => at.get(k);
  for (const l of q.links) {
    const a = P(l.a),
      b = P(l.b);
    if (!a || !b) continue;
    if (dark.has(l) && hub) {
      const e = l.a === p.hub ? b : a,
        d = l.a === p.hub ? 1 : -1;
      own.push(
        ph
          ? quad(hub, hub.x + d * 5, hub.y + (e.y - hub.y) * 0.62, e)
          : quad(
              hub,
              hub.x + Math.sign(e.x - hub.x || 1) * Math.min(Math.abs(e.x - hub.x) * 0.95, Math.max(Math.abs(e.x - hub.x) * 0.55, band / 2 + 14)),
              hub.y + d * 5,
              e,
            ),
      );
    } else if (q.cross.includes(l)) {
      const y = K > 2 ? (a.y + b.y) / 2 : Math.max(a.y, b.y, H * 0.62) + 26,
        to =
          K > 2
            ? quad(a, ((a.x + b.x) / 2) * 0.6 + W * 0.2, y * 0.6 + H * 0.2, b)
            : ph
              ? quad(a, Math.min(W - 2, Math.max(a.x, b.x, W * 0.78) + 24), (a.y + b.y) / 2, b)
              : quad(a, (a.x + b.x) / 2, Math.min(H + 20, y), b);
      (hub ? other : own).push(to);
    } else {
      const c = 0.1;
      inside.push(quad(a, (a.x + b.x) / 2 - (b.y - a.y) * c, (a.y + b.y) / 2 + (b.x - a.x) * c, b));
    }
  }
  fine(s, "ground", "soft", inside.join(""), thin(inside.length));
  if (other.length)
    s.add("ground", `<path class="gx-l gx-fine gx-s-ink" stroke-dasharray="1 3.5" stroke-linecap="round" style="--w:1.2px" d="${other.join("")}"/>`);
  fine(s, "finding", "strong", own.join(""), own.length > 60 ? 0.9 : own.length > 30 ? 1.2 : 1.6);
  q.sides.forEach((t, k) => {
    const b = f[k]!,
      mine = ids.filter((i) => q.side[i] === k && i !== p.hub).map((i) => at.get(i)!);
    if (!mine.length) return;
    const cx = Math.min(b.x1 - 20, Math.max(b.x0 + 20, (Math.min(...mine.map((m) => m.x)) + Math.max(...mine.map((m) => m.x))) / 2));
    if (ph) {
      const over = k < Math.ceil(K / 2);
      s.write(
        "groups>marks",
        [{ text: t, weight: "b" }],
        EDGE,
        over ? Math.max(top, Math.min(...mine.map((m) => m.y)) - 32) : Math.max(...mine.map((m) => m.y)) + 13,
        "start",
        { halo: true },
      );
    } else
      s.write(
        "groups>marks",
        [{ text: t, weight: "b" }],
        cx,
        k >= Math.ceil(K / 2) && K > 2 ? Math.max(...mine.map((m) => m.y)) + 12 : Math.max(top, Math.min(...mine.map((m) => m.y)) - 28),
        "middle",
        { halo: true },
      );
  });
  const r = n > 100 ? 2.8 : n > 60 ? 3.6 : ph ? 4 : 5;
  people(s, g, q, p, ids, at, r, new Set(F.links.flatMap((l) => [l.a, l.b])));
  if (strip) {
    const w = s.m(number(F.n), big, "f") + 10,
      rows = fitRows(s, text, W - EDGE - w, "b", 2);
    s.write("finding", [{ text: number(F.n), size: big, weight: "f" }], EDGE, 0, "start", { halo: true });
    beside(
      s,
      "finding",
      rows.map((t) => ({ text: t, weight: "b" as const })),
      EDGE + w,
      big * 0.62,
    );
  } else beside(s, "finding", lines, words0.x, words0.y, words0.a);
  if (hub && other.length && room >= 4) {
    const t = `${number(other.length)} don't go through ${name}`;
    if (words(t) <= room) {
      if (ph || strip) {
        /* Said behind the press where the gap has no room for it. */ under(
          s,
          `Dotted: the ${number(other.length)} ${L} that ${t.replace(/^\S+ /, "")}.`,
          true,
        );
      } else
        s.write(
          "guides>finding",
          fitRows(s, t, band - 40, "r", 3).map((x) => ({ text: x, tone: "muted" as const })),
          hub.x,
          H + 6,
          "middle",
          { halo: true },
        );
    }
  } else if (other.length && hub)
    under(s, `The ${number(other.length)} dotted ${L} are between ${plural((g.r.names.side || "group").toLowerCase(), 2)} without ${name}.`, true);
  s.h = Math.max(H + 10, ...s.room.held.map((b) => b.y + b.h + 4));
}

/** One name in the middle, those it is linked to round it, and all the rest outside them. A wedge at the top stays clear for the number. */
function rings(
  q: Net,
  p: Point,
  ids: number[],
  f: { x: number; y: number; rx: number; ry: number },
  wedge: number,
): { at: Map<number, Spot>; inner: number[] } {
  const ends = new Set(finding(q, p).links.flatMap((l) => [l.a, l.b])),
    inner = ids.filter((k) => k !== p.hub && ends.has(k)),
    outer = ids.filter((k) => k !== p.hub && !ends.has(k)),
    K = Math.max(1, q.sides.length),
    sideOf = (k: number) => (q.sides.length > 1 ? (q.side[k] ?? K) : 0),
    turn = new Map<number, number>(),
    near = new Set(inner),
    step2 = (k: number) => [...q.all[k]!].some((x) => near.has(x)),
    at = new Map<number, Spot>(),
    full = 2 * Math.PI - 2 * wedge;
  const share = Array.from(
      { length: K + 1 },
      (_, c) =>
        inner.filter((k) => sideOf(k) === c).length / Math.max(1, inner.length) +
        outer.filter((k) => sideOf(k) === c).length / Math.max(1, outer.length),
    ),
    total = share.reduce((a, b) => a + b, 0) || 1,
    from = share.map((_, c) => share.slice(0, c).reduce((a, b) => a + b, 0) / total);
  const lay = (S: number[], key: (k: number) => number) => {
      for (let c = 0; c <= K; c++) {
        const mine = S.filter((k) => sideOf(k) === c).sort((a, b) => key(a) - key(b) || a - b);
        mine.forEach((k, i) => turn.set(k, wedge + full * (from[c]! + (share[c]! / total) * ((i + 0.5) / mine.length))));
      }
    },
    mean = (k: number) => {
      const L = [...q.all[k]!].filter((x) => x !== p.hub && turn.has(x));
      return L.length ? L.reduce((a, x) => a + turn.get(x)!, 0) / L.length : (turn.get(k) ?? Math.PI);
    };
  lay(inner, (k) => k);
  lay(outer, mean);
  for (let i = 0; i < 8; i++) {
    lay(inner, mean);
    lay(outer, mean);
  }
  const put = (k: number, r: number) => {
      const a = turn.get(k)!;
      at.set(k, { x: f.x + Math.sin(a) * f.rx * r, y: f.y - Math.cos(a) * f.ry * r });
    },
    by = (S: number[]) => [...S].sort((a, b) => turn.get(a)! - turn.get(b)!),
    dense = inner.length > (f.rx + f.ry) / 9;
  by(inner).forEach((k, i) => put(k, outer.length ? (dense ? (i % 2 ? 0.46 : 0.6) : 0.52) : dense ? (i % 2 ? 0.74 : 0.96) : 0.86));
  const two = outer.length > (f.rx + f.ry) / 7;
  by(outer).forEach((k, i) => put(k, !step2(k) ? 1 : two ? [0.78, 0.9, 1][i % 3]! : i % 2 ? 0.84 : 0.97));
  at.set(p.hub, { x: f.x, y: f.y });
  return { at, inner };
}
function ego(s: Scene, g: Graph, q: Net, p: Point): void {
  const W = s.w,
    ph = s.phone,
    z = s.tag,
    ids = shown(q, p),
    F = finding(q, p),
    n = ids.length,
    big = ph ? 32 : 40,
    name = q.names[p.hub] ?? "",
    H = g.r.names,
    among = F.n;
  let room = spare(g);
  const sides = q.sides.length > 1 && q.sides.length <= 4 && words(q.sides.join(" ")) <= room - 8;
  if (sides) room -= words(q.sides.join(" "));
  const act = did(g),
    tail = p.load
      ? `${(H.n ?? "").toLowerCase()} for ${name}`
      : p.way === "in" && act
        ? `${act[0]} ${name}`
        : p.way === "out"
          ? `linked from ${name}`
          : `linked to ${name}`,
    lines = [
      { text: p.load ? amount(g, F.n) : number(F.n), size: big, weight: "f" as const },
      ...fitRows(s, tail, ph ? 130 : 170, "b", 3).map((t) => ({ text: t, weight: "b" as const })),
    ],
    size = s.size(lines);
  room -= words(tail);
  const Hh = ph ? Math.min(560, Math.max(350, 300 + n * 1.5)) : Math.min(520, Math.max(360, 330 + n * 1.3)),
    rx = W / 2 - 10,
    ry = Hh / 2 - 8,
    cy = Hh / 2 + 4,
    wedge = Math.min(1.1, Math.asin(Math.min(0.9, (size.w / 2 + 20) / (rx * 0.94)))),
    { at, inner } = rings(q, p, ids, { x: W / 2, y: cy, rx, ry }, wedge),
    hub = at.get(p.hub)!,
    hot = new Set(F.links),
    quiet: string[] = [],
    c = { x: W / 2, y: cy };
  for (const l of q.links) {
    const a = at.get(l.a),
      b = at.get(l.b);
    if (!a || !b || hot.has(l) || l.a === p.hub || l.b === p.hub) continue;
    const mx = (a.x + b.x) / 2,
      my = (a.y + b.y) / 2,
      far = Math.min(1, Math.hypot(a.x - b.x, a.y - b.y) / (rx + ry)),
      pull = 1 - 0.75 * far;
    quiet.push(quad(a, c.x + (mx - c.x) * pull, c.y + (my - c.y) * pull, b));
  }
  fine(s, "ground", "soft", quiet.join(""), thin(quiet.length));
  const top = Math.max(1e-9, ...F.links.map((l) => l.n)),
    seen = new Set<number>();
  if (p.load)
    for (const l of F.links) {
      const e = at.get(l.a === p.hub ? l.b : l.a);
      if (e) fine(s, "finding", "strong", `M${r1(hub.x)} ${r1(hub.y)}L${r1(e.x)} ${r1(e.y)}`, 0.7 + 3.3 * Math.sqrt(l.n / top));
    }
  else
    fine(
      s,
      "finding",
      "strong",
      F.links
        .map((l) => {
          const k = l.a === p.hub ? l.b : l.a,
            e = at.get(k);
          if (!e || seen.has(k)) return "";
          seen.add(k);
          return `M${r1(hub.x)} ${r1(hub.y)}L${r1(e.x)} ${r1(e.y)}`;
        })
        .join(""),
      among > 50 ? 1 : 1.6,
    );
  people(s, g, q, p, ids, at, n > 100 ? 2.8 : n > 60 ? 3.6 : ph ? 4 : 5, new Set(inner));
  beside(s, "finding", lines, W / 2, Math.max(size.h / 2, (cy - ry * (inner.length === n - 1 ? 0.95 : 0.6)) / 2 + 2), "middle");
  if (sides) {
    const used = new Set<string>();
    q.sides.forEach((t, k) => {
      const mine = ids.filter((i) => q.side[i] === k && i !== p.hub).map((i) => at.get(i)!);
      if (!mine.length) return;
      const mx = mine.reduce((a, m) => a + m.x, 0) / mine.length,
        my = mine.reduce((a, m) => a + m.y, 0) / mine.length;
      for (const [right, low] of [
        [mx >= W / 2, my > cy + (q.sides.length > 2 ? 0 : 999)],
        [mx < W / 2, my > cy],
        [mx >= W / 2, my <= cy],
        [mx < W / 2, my <= cy],
      ] as const) {
        const id = `${right}${low}`;
        if (used.has(id)) continue;
        used.add(id);
        s.write("groups>marks", [{ text: t, weight: "b" }], right ? W - EDGE : EDGE, low ? cy + ry - z * 0.6 : 0, right ? "end" : "start", {
          halo: true,
        });
        break;
      }
    });
  }
  names6(s, q, p, at, inner, Math.min(5, Math.floor(room / 2)), W / 2);
  s.h = Math.max(cy + ry + 10, ...s.room.held.map((b) => b.y + b.h + 4));
}
/** The names beside a few dots, on the side away from the middle: those the finding reaches with most links of their own. A code is no name to a reader, and nor is one that finds no clear place. */
function names6(s: Scene, q: Net, p: Point, at: Map<number, Spot>, ids: number[], most: number, mid: number): void {
  if (!s.words || most <= 0) return;
  const ends = new Set(finding(q, p).links.flatMap((l) => [l.a, l.b])),
    want = ids.filter((k) => k !== p.hub && real(q.names[k]!) && ends.has(k)).sort((a, b) => q.all[b]!.size - q.all[a]!.size || a - b);
  let left = most * 2,
    n = 0;
  for (const k of want) {
    const t = q.names[k]!,
      w = words(t),
      m = at.get(k)!;
    if (n >= 6 || w > 3 || w > left) continue;
    const size = s.size([{ text: t }]),
      right = m.x >= mid - 6,
      x = right ? m.x + 11 : m.x - 11 - size.w;
    for (const dy of [0, -15, 15]) {
      const b = { x, y: m.y + dy - size.h / 2, w: size.w, h: size.h };
      if (b.x < 0 || b.x + b.w > s.w || !s.room.free(b, 3) || s.room.over(b, 1e9)) continue;
      beside(s, "groups>marks", [{ text: t }], right ? x : m.x - 11, m.y + dy, right ? "start" : "end");
      n++;
      left -= w;
      break;
    }
  }
}
/** Two kinds of thing face each other down the page, in the order that keeps the lines short, and each line joins one of each. */
function facing(s: Scene, g: Graph, q: Net, p: Point): void {
  const W = s.w,
    ph = s.phone,
    z = s.tag,
    ids = shown(q, p, 120),
    F = finding(q, p),
    hot = new Set(F.links),
    mine = q.side[p.hub] ?? 0,
    name = q.names[p.hub] ?? "",
    big = ph ? 32 : 40;
  let room = spare(g) - words(q.sides.join(" "));
  const L = ids.filter((k) => q.side[k] === mine),
    Rr = ids.filter((k) => q.side[k] !== mine),
    rank = new Map<number, number>();
  L.forEach((k, i) => rank.set(k, i / L.length));
  Rr.forEach((k, i) => rank.set(k, i / Rr.length));
  const mean = (k: number) => {
      const S = [...q.all[k]!].filter((x) => rank.has(x));
      return S.length ? S.reduce((a, x) => a + rank.get(x)!, 0) / S.length : 1;
    },
    sort = (S: number[]) => {
      const m = new Map(S.map((k) => [k, mean(k)]));
      S.sort((a, b) => m.get(a)! - m.get(b)! || a - b);
      S.forEach((k, i) => rank.set(k, (i + 0.5) / S.length));
    };
  for (let i = 0; i < 14; i++) {
    sort(Rr);
    sort(L);
  }
  const other = q.sides[mine ? 0 : 1] ?? "",
    all = q.side.filter((v) => v !== mine).length,
    head = z * LEAD + 10,
    H = Math.min(ph ? 520 : 480, Math.max(ph ? 260 : 280, Math.max(L.length, Rr.length) * (ph ? 15 : 17))),
    nameW = ph ? 100 : 170,
    x0 = nameW,
    x1 = W - (ph ? 96 : 170),
    at = new Map<number, Spot>();
  L.forEach((k, i) => at.set(k, { x: x0, y: head + (H * (i + 0.5)) / L.length }));
  Rr.forEach((k, i) => at.set(k, { x: x1, y: head + (H * (i + 0.5)) / Rr.length }));
  const curve = (a: Spot, b: Spot) =>
      `M${r1(a.x)} ${r1(a.y)}C${r1(a.x + (b.x - a.x) * 0.45)} ${r1(a.y)} ${r1(b.x - (b.x - a.x) * 0.45)} ${r1(b.y)} ${r1(b.x)} ${r1(b.y)}`,
    d = (S: Link[]) =>
      S.map((l) => {
        const [a, b] = q.side[l.a] === mine ? [l.a, l.b] : [l.b, l.a],
          u = at.get(a),
          v = at.get(b);
        return u && v ? curve(u, v) : "";
      }).join(""),
    top = Math.max(1e-9, ...F.links.map((l) => l.n));
  fine(s, "ground", "soft", d(q.links.filter((l) => !hot.has(l))), thin(q.links.length));
  if (p.load) for (const l of F.links) fine(s, "finding", "strong", d([l]), 0.7 + 3.3 * Math.sqrt(l.n / top));
  else fine(s, "finding", "strong", d(F.links), F.links.length > 40 ? 1 : 1.7);
  const r = Math.min(ph ? 4 : 5, (0.42 * H) / Math.max(L.length, Rr.length)),
    ends = new Set(F.links.map((l) => (l.a === p.hub ? l.b : l.a))),
    hub = at.get(p.hub)!;
  dots(
    s,
    "marks",
    "soft",
    ids.filter((k) => k !== p.hub && !ends.has(k)).map((k) => [at.get(k)!.x, at.get(k)!.y]),
    r,
  );
  dots(
    s,
    "finding",
    "strong",
    [...ends].filter((k) => at.has(k)).map((k) => [at.get(k)!.x, at.get(k)!.y]),
    r,
  );
  dots(s, "finding", "strong", [[hub.x, hub.y]], ph ? 8 : 10);
  s.write("groups>marks", [{ text: q.sides[mine] ?? "", tone: "muted" }], x0, 0, "end");
  s.write("groups>marks", [{ text: other, tone: "muted" }], x1, 0);
  // The finding's number and name stand outside the column, level with its dot.
  const tail = p.load ? name : name,
    lines = [
      { text: p.load ? amount(g, F.n) : number(F.n), size: big, weight: "f" as const },
      ...fitRows(s, tail, nameW - 18, "b", 3).map((t) => ({ text: t, weight: "b" as const })),
    ],
    size = s.size(lines);
  room -= words(tail);
  beside(s, "finding", lines, x0 - 16, Math.min(head + H - size.h / 2, Math.max(head + size.h / 2, hub.y)), "end");
  let last = -1e9;
  const named = [...ends].filter((k) => at.has(k)).sort((a, b) => at.get(a)!.y - at.get(b)!.y),
    pick = new Set([...named].sort((a, b) => sumOf(q, p, b) - sumOf(q, p, a)).slice(0, 6));
  for (const k of named) {
    const t = q.names[k]!,
      m = at.get(k)!;
    if (!pick.has(k) || !real(t) || words(t) > room || m.y - last < z * LEAD + 1) continue;
    const rows = fitRows(s, t, W - x1 - 14, "r", 1);
    if (rows.length > 1 || s.m(rows[0] ?? "", z, "r") > W - x1 - 13) continue;
    beside(s, "groups>marks", [{ text: rows[0]! }], x1 + 11, m.y);
    last = m.y;
    room -= words(t);
  }
  answers(
    s,
    net,
    g,
    ids.map((k): Mark => ({ x: at.get(k)!.x, y: at.get(k)!.y, k, shade: k === p.hub || ends.has(k) ? "strong" : "soft" })),
    [p.hub, ...ends],
  );
  if (all > Rr.length) under(s, `${number(all - Rr.length)} ${other.toLowerCase()} aren't drawn.`, true);
  s.h = head + H + 6;
}
const sumOf = (q: Net, p: Point, k: number): number =>
  q.links.filter((l) => (l.a === p.hub && l.b === k) || (l.b === p.hub && l.a === k)).reduce((a, l) => a + l.n, 0);

/** What one line stands for in a flow: a round amount, so that there are some two hundred lines. */
const each = (q: Net): number => {
  const all = q.links.reduce((a, l) => a + l.n, 0),
    raw = all / 190,
    ten = 10 ** Math.floor(Math.log10(Math.max(raw, 1e-9))),
    k = [1, 2, 2.5, 5, 10].map((m) => m * ten).find((v) => v >= raw) ?? raw;
  return raw <= 1 && q.links.every((l) => Number.isInteger(l.n)) ? 1 : k >= 1 && k < 10 ? Math.ceil(k) : k;
};
/** So much from here to there: every line is a round amount, and they part and meet again in bundles. Those of the finding are dark. */
function flows(s: Scene, g: Graph, q: Net, p: Point): void {
  const W = s.w,
    ph = s.phone,
    z = s.tag,
    k = each(q),
    F = finding(q, p),
    hot = new Set(F.links),
    big = ph ? 29 : 36,
    sum = q.names.map((_, i) => q.links.filter((l) => l.a === i || l.b === i).reduce((a, l) => a + l.n, 0)),
    side = (v: number) =>
      q.names
        .map((_, i) => i)
        .filter((i) => q.side[i] === v && sum[i]! > 0)
        .sort((a, b) => sum[b]! - sum[a]! || a - b),
    A = side(0),
    B = side(1),
    many = new Map(q.links.map((l) => [l, Math.max(1, Math.round(l.n / k))])),
    total = [...many.values()].reduce((a, b) => a + b, 0);
  let room = spare(g) - words(q.names[p.hub] ?? "");
  const pitch = Math.max(1.5, Math.min(4, Math.floor(((ph ? 330 : 300) / total) * 2) / 2)),
    names = (S: number[]) => S.filter((i) => i !== p.hub),
    label = new Set<number>();
  for (const i of [...names(A), ...names(B)].sort((a, b) => sum[b]! - sum[a]!)) {
    const w = words(q.names[i]!);
    if (w <= room) {
      label.add(i);
      room -= w;
    }
  }
  const nameW = ph ? 92 : 190,
    numW = s.m(amount(g, sum[p.hub] ?? 0), big, "f") + 16,
    x0 = q.side[p.hub] === 0 ? Math.max(nameW, numW) : nameW,
    x1 = W - (q.side[p.hub] === 1 ? Math.max(nameW, numW) : nameW),
    rows = (i: number) => [
      ...(i === p.hub ? [{ text: amount(g, sum[i]!), size: big, weight: "f" as const }] : []),
      ...(i === p.hub || label.has(i)
        ? fitRows(s, q.names[i]!, nameW - 14, i === p.hub ? "b" : "r", 3).map((text) => ({
            text,
            weight: i === p.hub ? ("b" as const) : ("r" as const),
          }))
        : []),
      ...(i === p.hub ? [] : [{ text: amount(g, sum[i]!), tone: "muted" as const }]),
    ],
    tall = (i: number) =>
      Math.max(
        q.links.filter((l) => l.a === i || l.b === i).reduce((n, l) => n + many.get(l)! * pitch, 0),
        s.words ? s.size(rows(i)).h : 0,
      ),
    H = (S: number[]) => S.reduce((n, i) => n + tall(i) + 14, -14),
    high = Math.max(H(A), H(B)),
    top = 4,
    place1 = (S: number[]) => {
      const gap = S.length > 1 ? 14 + (high - H(S)) / (S.length - 1) : 0,
        out = new Map<number, number>();
      let y = top + (S.length > 1 ? 0 : (high - H(S)) / 2);
      for (const i of S) {
        out.set(i, y);
        y += tall(i) + gap;
      }
      return out;
    },
    YA = place1(A),
    YB = place1(B),
    at = new Map<number, number>(),
    start = (i: number, Y: Map<number, number>) => {
      const own = q.links.filter((l) => l.a === i || l.b === i).reduce((n, l) => n + many.get(l)! * pitch, 0);
      return Y.get(i)! + (tall(i) - own) / 2;
    };
  for (const i of A) at.set(i, start(i, YA));
  for (const i of B) at.set(i, start(i, YB));
  const ya = new Map<Link, number>(),
    yb = new Map<Link, number>();
  for (const i of A)
    for (const j of B)
      for (const l of q.links)
        if (l.a === i && l.b === j) {
          ya.set(l, at.get(i)!);
          at.set(i, at.get(i)! + many.get(l)! * pitch);
        }
  for (const j of B)
    for (const i of A)
      for (const l of q.links)
        if (l.a === i && l.b === j) {
          yb.set(l, at.get(j)!);
          at.set(j, at.get(j)! + many.get(l)! * pitch);
        }
  let soft = "",
    hard = "";
  for (const l of q.links) {
    let d = "";
    for (let i = 0; i < many.get(l)!; i++) {
      const a = r1(ya.get(l)! + (i + 0.5) * pitch),
        b = r1(yb.get(l)! + (i + 0.5) * pitch),
        m = (x1 - x0) * 0.46;
      d += `M${r1(x0)} ${a}C${r1(x0 + m)} ${a} ${r1(x1 - m)} ${b} ${r1(x1)} ${b}`;
    }
    if (hot.has(l)) hard += d;
    else soft += d;
  }
  fine(s, "marks", "soft", soft, Math.max(0.5, pitch * 0.32));
  fine(s, "finding", "strong", hard, Math.max(0.6, pitch * 0.38));
  s.room.hold({ x: x0, y: top, w: x1 - x0, h: high }, "mark");
  for (const [S, Y, x, a] of [
    [A, YA, x0 - 10, "end"],
    [B, YB, x1 + 10, "start"],
  ] as const)
    for (const i of S) beside(s, i === p.hub ? "finding>marks" : "groups>marks", rows(i), x, Y.get(i)! + tall(i) / 2, a);
  s.h = top + high + 8;
  answers(
    s,
    net,
    g,
    [
      ...A.map((i): Mark => ({ x: x0, y: YA.get(i)! + tall(i) / 2, k: i, shade: i === p.hub ? "strong" : "soft" })),
      ...B.map((i): Mark => ({ x: x1, y: YB.get(i)! + tall(i) / 2, k: i, shade: i === p.hub ? "strong" : "soft" })),
    ],
    [p.hub],
  );
}
/** The same on a tile: some fifty lines, straight from side to side. */
function small(s: Scene, g: Graph, q: Net, p: Point, H: number): void {
  const F = new Set(finding(q, p).links),
    all = q.links.reduce((a, l) => a + l.n, 0),
    n = new Map(q.links.map((l) => [l, Math.max(1, Math.round((50 * l.n) / all))])),
    sum = (k: number) => q.links.reduce((a, l) => a + (l.a === k || l.b === k ? n.get(l)! : 0), 0),
    side = (v: number) =>
      q.names
        .map((_, k) => k)
        .filter((k) => q.side[k] === v && sum(k) > 0)
        .sort((a, b) => sum(b) - sum(a) || a - b),
    A = side(0),
    B = side(1),
    lines = [...n.values()].reduce((a, b) => a + b, 0),
    step = Math.max(1.4, Math.min(3, (H - 16 - 8 * Math.max(A.length, B.length)) / lines)),
    at = (S: number[]) => {
      const gap = S.length > 1 ? (H - 16 - lines * step) / (S.length - 1) : 0,
        out = new Map<number, number>();
      let y = 8 + (S.length > 1 ? 0 : (H - 16 - lines * step) / 2);
      for (const k of S) {
        out.set(k, y);
        y += sum(k) * step + gap;
      }
      return out;
    },
    YA = at(A),
    YB = at(B),
    mid = new Map([...YA, ...YB].map(([k, y]) => [k, y + (sum(k) * step) / 2])),
    ya = new Map<Link, number>(),
    yb = new Map<Link, number>(),
    take = (Y: Map<number, number>, k: number, l: Link) => {
      const y = Y.get(k)!;
      Y.set(k, y + n.get(l)! * step);
      return y;
    };
  for (const i of A) for (const j of B) for (const l of q.links) if (l.a === i && l.b === j) ya.set(l, take(YA, i, l));
  for (const j of B) for (const i of A) for (const l of q.links) if (l.a === i && l.b === j) yb.set(l, take(YB, j, l));
  const W = s.w,
    d = (S: Link[]) =>
      S.map((l) =>
        Array.from({ length: n.get(l)! }, (_, i) => {
          const a = r1(ya.get(l)! + (i + 0.5) * step),
            b = r1(yb.get(l)! + (i + 0.5) * step);
          return `M0 ${a}H${r1(W * 0.2)}L${r1(W * 0.8)} ${b}H${r1(W)}`;
        }).join(""),
      ).join("");
  s.h = H;
  fine(s, "marks", "soft", d(q.links.filter((l) => !F.has(l))), 0.8);
  fine(s, "finding", "strong", d([...F]), 1);
  answers(
    s,
    net,
    g,
    [
      ...A.map((k): Mark => ({ x: 0, y: mid.get(k)!, k, shade: k === p.hub ? "strong" : "soft" })),
      ...B.map((k): Mark => ({ x: W, y: mid.get(k)!, k, shade: k === p.hub ? "strong" : "soft" })),
    ],
    [p.hub],
  );
}
