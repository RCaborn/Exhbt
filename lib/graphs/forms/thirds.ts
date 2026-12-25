import { find, OFF, soilOf, systemOf, type Three } from "./thirds-read";
import { classOf, namedIn, SYSTEM, TEXTURES, toBorder, type System } from "./texture";
import {
  about,
  answers,
  cap,
  dots,
  fine,
  finish,
  fitRows,
  groups,
  inside,
  list,
  low,
  made,
  mean,
  median,
  number,
  plural,
  r1,
  say,
  set,
  short,
  squash,
  titleOf,
  under,
  word,
} from "./kit";
import { cuts, hit, meet, type Box } from "@/components/graphs/draw/place";
import { written } from "../written";
import type { Layer, Line } from "@/components/graphs/draw/scene";
import type { Fault, Form, Graph, Made, Mark, Material, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * Three parts that make a whole, each case a dot in a triangle: at a corner it is all of one part, and on the side across from it there is none. A thin
 * line from one place to each side shows how the scales are read. Where groups are compared a ring marks the average of each. Sand, silt and clay have
 * the texture classes of one published system, named, when the write-up says which system it used.
 *
 * In the data: `name`, `by` for the group, and `a`, `b` and `c` for the parts at the top, the left and the right. On the recipe: `set.sys` is the system,
 * `set.mean` that the write-up speaks of averages.
 */
type V3 = [number, number, number];
type Dot = { i: number; name: string; by: string; /** As the file has them. */ v: V3; /** Out of a hundred. */ s: V3; cls: string };
const P = ["a", "b", "c"] as const,
  sysOf = (g: Graph): System | null => {
    const s: string = set(g, "sys", "" as string);
    return s === "ew" || s === "usda" ? s : null;
  };
const partOf = (g: Graph, k: number): string => g.r.names?.[P[k]!] ?? P[k]!,
  partsOf = (g: Graph): string[] => [0, 1, 2].map((k) => partOf(g, k));

/** Every case whose parts make a whole. One an edit has put out of true is no whole, so it leaves the picture and is counted under it. */
function split(g: Graph): { on: Dot[]; off: Dot[] } {
  const [A, B, C] = P.map((p) => g.val(p)) as [(number | null)[], (number | null)[], (number | null)[]],
    S = soilOf(partsOf(g)),
    sys = sysOf(g),
    on: Dot[] = [],
    off: Dot[] = [];
  A.forEach((a, i) => {
    const b = B[i],
      c = C[i];
    if (a === null || b === null || c === null || b === undefined || c === undefined) return;
    const sum = a + b + c,
      v: V3 = [a, b, c],
      bad = Math.abs(sum - 100) > OFF + 1e-6 || Math.min(...v) < 0,
      s = v.map((x) => (100 * x) / (sum || 1)) as V3;
    (bad ? off : on).push({
      i,
      name: word(g, "name", i),
      by: word(g, "by", i),
      v,
      s,
      cls: !bad && S && sys ? classOf(sys, v[S.sand]!, v[S.silt]!, v[S.clay]!) : "",
    });
  });
  return { on, off };
}
const kindsOf = (g: Graph): string[] => g.col("by")?.levels ?? [];
const avg = (D: readonly Dot[]): V3 => [0, 1, 2].map((k) => mean(D.map((d) => d.v[k]!))) as V3;
const dpOf = (g: Graph): number => Math.max(...P.map((p) => g.col(p)?.dp ?? 0));

/* ---------------- what the title is about ---------------- */

const VERSUS = /\b(?:than|against|compared (?:with|to)|versus|vs\.?|unlike|whereas|while|but)\b/i;
type Point = {
  /** The group that is dark, and the one it is set against. */ hot: string;
  other: string;
  part: number;
  cls: string;
  /** What the title counts or measures. */ what: "mean" | "class" | "half" | "most" | "above" | "";
  key: string;
};
/** Read off the title as it stands, so that an edited title moves the picture with it. */
function pointOf(g: Graph): Point {
  const t = titleOf(g),
    T = t.toLowerCase(),
    kinds = kindsOf(g),
    at = (n: string) => {
      const w = n.toLowerCase(),
        k = T.indexOf(w);
      if (k >= 0) return k;
      const own = w.split(/\s+/).filter((q) => q.length > 2 && !kinds.some((o) => o.toLowerCase() !== w && o.toLowerCase().split(/\s+/).includes(q)));
      return Math.min(
        ...own.map((q) => {
          const j = T.indexOf(q.replace(/s$/, ""));
          return j < 0 ? 1e9 : j;
        }),
        1e9,
      );
    };
  const said = about(kinds, t, g.r.strongs ?? []).sort((p, q) => at(p) - at(q)),
    cut = VERSUS.exec(t)?.index ?? 1e9,
    first = said.filter((n) => at(n) < cut || at(n) === 1e9),
    hot = first[0] ?? said[0] ?? "",
    other = said.find((n) => n !== hot) ?? (kinds.length === 2 && hot ? kinds.find((n) => n !== hot)! : "");
  const key =
      [...g.r.title.matchAll(/\{(F\d+)\}/g)]
        .map((m) => g.fact(m[1])?.key ?? "")
        .find((k) => /^(?:mean|class|half|most|above|gap|times|pct-\w+):/.test(k)) ?? "",
    sys = sysOf(g),
    named = sys ? namedIn(sys, t) : [],
    bare = sys ? named.reduce((s, n) => s.replace(new RegExp(n.name.replace(/ /g, "[ -]"), "gi"), " "), T) : T,
    parts = partsOf(g),
    pk = about(parts, bare).map((n) => parts.indexOf(n));
  const [kind, , last] = [key.split(":")[0]!.replace("pct-", ""), "", key.split(":").at(-1)!],
    what = kind === "gap" || kind === "times" ? "mean" : (kind as Point["what"]),
    part = what && what !== "class" ? parts.findIndex((p) => p === last) : (pk[0] ?? (/\bsand(?:y|ier)\b/.test(bare) ? parts.indexOf("sand") : -1));
  const cls = what === "class" ? last : (named[0]?.name ?? "");
  // "Runners ate the least protein" of a group the file calls "Distance running": the one with the least is who it is about.
  if (!hot && part >= 0 && kinds.length > 1 && !cls && (!what || what === "mean")) {
    const D = split(g).on,
      sign = /\b(?:least|lowest|less|fewest)\b/.test(T) ? -1 : /\b(?:most|highest|more|richest)\b/.test(T) ? 1 : 0,
      M = kinds
        .map((k) => ({ k, d: D.filter((d) => d.by === k) }))
        .filter((q) => q.d.length)
        .map((q) => ({ k: q.k, v: sign * avg(q.d)[part]! }))
        .sort((a, b) => b.v - a.v);
    if (sign && M.length > 1) return { hot: M[0]!.k, other: M.length === 2 ? M[1]!.k : "", part, cls, what: "mean", key };
  }
  return { hot, other, part, cls, what: what || (cls ? "class" : part >= 0 ? "mean" : ""), key };
}
/** Averages stand on the picture where the write-up compares them, or the title's own number is one. */
const rings = (g: Graph, p = pointOf(g)): boolean => set(g, "mean", false) || /^(?:mean|gap|times):/.test(p.key);
const inIt = (g: Graph, p: Point): ((d: Dot) => boolean) => {
  const kinds = kindsOf(g);
  if (p.hot && kinds.length) return (d) => d.by === p.hot;
  const names = g.r.by === "name" ? (g.r.strongs ?? []) : [];
  if (names.length) return (d) => names.includes(d.name);
  if (p.what === "class") return (d) => d.cls === p.cls;
  if (p.what === "half") return (d) => d.s[p.part]! > 50;
  if (p.what === "most") return (d) => top(d) === p.part;
  return () => true;
};
/** The largest of the three, or none where two are level. */
const top = (d: Dot): number => {
  const m = Math.max(...d.s),
    at = d.s.flatMap((x, k) => (m - x < 1e-9 ? [k] : []));
  return at.length === 1 ? at[0]! : -1;
};

/* ---------------- from the files ---------------- */

const AVERAGES = /\b(?:averag\w*|on average|means? (?:of|was|were|clay|sand|silt|share)|the means?)\b/i;
function build(f: Three, told: Told, t: Table, m: Material): Made {
  const text = m.wrote ?? m.text,
    S = soilOf(f.parts),
    sys = systemOf(f, m),
    names = f.cases.map((c) => c.name),
    T = `${told.title} ${told.strong.join(" ")}`,
    score = (q: { levels: string[] }) =>
      10 * about(q.levels, told.title, told.strong).length + q.levels.filter((l) => text.toLowerCase().includes(l.toLowerCase())).length,
    k = f.by.map((q, i) => ({ i, n: score(q) })).sort((a, b) => b.n - a.n || a.i - b.i)[0],
    by = k ? f.by[k.i]! : undefined;
  // The part the title compares stands at the top, where more of it is higher. Soil keeps clay there, as every textbook draws it.
  const lead = S ? -1 : f.parts.indexOf(about(f.parts, told.title)[0] ?? ""),
    order = S ? [S.clay, S.sand, S.silt] : lead > 0 ? [lead, ...[0, 1, 2].filter((q) => q !== lead)] : [0, 1, 2],
    one = named(told.rowIs) ?? named(t.rowName) ?? "case",
    many = named(told.rowsAre) ?? plural(one, 2);
  const data = {
    rows: f.cases.length,
    cols: [
      groups("name", names),
      ...(by
        ? [
            groups(
              "by",
              f.cases.map((c) => c.words[k!.i] || null),
              by.levels,
            ),
          ]
        : []),
      ...order.map((q, i) =>
        made(
          P[i]!,
          f.cases.map((c) => c.v[q]!),
          f.dp,
          "%",
        ),
      ),
    ],
  };
  const single = !by || (!about(by.levels, told.title, told.strong).length && about(names, told.title, told.strong).length > 0 && f.named),
    gone = f.gone.length
      ? [
          `${
            f.gone.length > 4
              ? `${f.gone
                  .slice(0, 3)
                  .map((q) => q.name)
                  .join(", ")} and ${f.gone.length - 3} more`
              : list(f.gone.map((q) => q.name))
          } ${f.gone.length > 1 ? "miss" : "misses"} 100%, so ${f.gone.length > 1 ? "they're" : "it's"} left out.`,
        ]
      : [];
  return finish(
    thirds,
    {
      t,
      data,
      y: [...P],
      by: single ? "name" : "by",
      names: {
        name: cap(one),
        ...(by ? { by: cap(by.name) } : {}),
        ...Object.fromEntries(order.map((q, i) => [P[i]!, f.parts[q]!])),
        row: one,
        rows: many,
      },
      set: { ...(sys ? { sys } : {}), mean: AVERAGES.test(text) || AVERAGES.test(T) },
      notes: [
        ...gone,
        ...(f.worked ? ["Each part is drawn as its share of the three together."] : []),
        ...(sys ? [`The lines inside are the texture classes of ${SYSTEM[sys]}.`] : []),
      ],
    },
    told,
    text,
  );
}
const named = (w?: string): string | undefined => {
  const q = squash(w ?? "");
  return q && !/^(?:rows?|names?|id|code|no|number|index|items?|x)$/i.test(q) ? low(q) : undefined;
};

/* ---------------- the triangle ---------------- */

type Tri = { L: number; T: number; W: number; H: number; at: (s: V3) => [number, number] };
const tri = (L: number, T: number, W: number): Tri => {
  const H = (W * Math.sqrt(3)) / 2;
  return { L, T, W, H, at: ([a, , c]) => [L + (W * (c + a / 2)) / 100, T + H * (1 - a / 100)] };
};
/** Where part `k` is read: level to the left side for the one on top, down to the foot for the one on the left, up to the right side for the one on the right. */
const readAt = (s: V3, k: number): V3 => (k === 0 ? [s[0], 100 - s[0], 0] : k === 1 ? [0, s[1], 100 - s[1]] : [100 - s[2], 0, s[2]]);
const corner =
  (sys: System, S: { sand: number; silt: number; clay: number }) =>
  (q: readonly [number, number]): V3 => {
    const v: V3 = [0, 0, 0];
    v[S.clay] = q[0];
    v[S.sand] = q[1];
    v[S.silt] = 100 - q[0] - q[1];
    return v;
  };
const closed = (p: readonly (readonly [number, number])[]): string => `${p.map(([x, y], i) => `${i ? "L" : "M"}${r1(x)} ${r1(y)}`).join("")}Z`;
const inPoly = (x: number, y: number, p: readonly (readonly [number, number])[]): boolean => {
  let q = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i]!,
      [xj, yj] = p[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) q = !q;
  }
  return q;
};
/** Each dot's own place. Cases with the same three numbers stand side by side, so each is still a dot. */
function places(D: Dot[], t: Tri, r: number): { at: Map<number, [number, number]>; twins: number } {
  const by = new Map<string, Dot[]>(),
    at = new Map<number, [number, number]>();
  let twins = 0;
  for (const d of D) {
    const k = d.s.map((x) => x.toFixed(2)).join();
    by.set(k, [...(by.get(k) ?? []), d]);
  }
  for (const L of by.values()) {
    const [x, y] = t.at(L[0]!.s);
    if (L.length > 1) twins += L.length;
    L.forEach((d, k) => {
      if (L.length === 1) {
        at.set(d.i, [x, y]);
        return;
      }
      const row = Math.ceil(Math.sqrt(L.length)),
        gap = r * 1.9,
        rows = Math.ceil(L.length / row),
        j = Math.floor(k / row),
        n = Math.min(row, L.length - j * row);
      at.set(d.i, [x + ((k % row) - (n - 1) / 2) * gap, y + (j - (rows - 1) / 2) * gap]);
    });
  }
  return { at, twins };
}
const radiusOf = (n: number, phone: boolean): number => (n <= 60 ? 4.6 : n <= 160 ? 3.7 : n <= 500 ? 2.8 : 1.9) * (phone ? 0.78 : 1);
/** The case nearest the middle of its group: one real dot to read the scales by, where no average is spoken of. */
const middlemost = (D: Dot[]): Dot | undefined => {
  if (!D.length) return undefined;
  const M = [0, 1, 2].map((k) => median(D.map((d) => d.s[k]!)));
  return [...D].sort((a, b) => a.s.reduce((n, x, k) => n + (x - M[k]!) ** 2, 0) - b.s.reduce((n, x, k) => n + (x - M[k]!) ** 2, 0))[0];
};

/* ---------------- how many words there is room for ---------------- */

const words = (ts: readonly string[]): number =>
    ts
      .join(" ")
      .split(/\s+/)
      .filter((w) => /[a-z]/i.test(w) && !/^[A-Z]{1,2}\d{1,3}$/.test(w)).length,
  LIMIT = 40,
  HOW = 5;
type Said = {
  count: string;
  /** Whether each number on a side says what it is a share of. The corners always do. */ parts: boolean;
  /** What a count counts, beside it. */ what: boolean;
};
const drawnKinds = (g: Graph, D: Dot[]): string[] => {
  const k = kindsOf(g).filter((n) => D.some((d) => d.by === n));
  return k.length <= 6 ? k : [];
};
/** What is written, from everything to the least that still says how to read it. */
function saidOn(g: Graph, tight = g.brief): Said {
  const D = split(g).on,
    p = pointOf(g),
    one = g.r.names.row ?? "case",
    ring = rings(g, p) && kindsOf(g).length > 0 ? " Rings are averages." : "",
    dots = `${number(D.length, 0)} ${D.length === 1 ? one : g.many()}, a dot each.`,
    long = `${dots} The nearer a corner, the more of it there is.`,
    near = `${dots} Nearer a corner means more of it.`;
  const rungs: Said[] = [
    { count: long + ring, parts: true, what: true },
    { count: near + ring, parts: true, what: true },
    { count: near + ring, parts: false, what: true },
    { count: near + ring, parts: false, what: false },
    { count: near, parts: false, what: false },
    { count: `Each dot is a ${one}, nearer its larger parts.`, parts: false, what: false },
  ];
  if (!tight) return rungs[0]!;
  const own =
    HOW +
    words([
      titleOf(g),
      ...partsOf(g),
      ...drawnKinds(g, D),
      ...(g.r.notes ?? []).filter((n) => /\bleft out\b/.test(n)),
      p.what === "mean" && p.part >= 0 ? partOf(g, p.part) : "",
    ]);
  return (
    rungs.find(
      (q) =>
        own +
          words([
            q.count,
            ...(q.parts ? partsOf(g).filter((_, k) => k !== p.part || p.what !== "mean") : []),
            ...(counted(g, p, D).what ? ["of", q.what ? counted(g, p, D).what : ""] : []),
          ]) <=
        LIMIT,
    ) ?? rungs.at(-1)!
  );
}
/** The title's count, for the large number on the picture: "12 of 14", and what they are. */
function counted(g: Graph, p: Point, D: Dot[]): { n: number; of: number; what: string } {
  const H = p.hot ? D.filter((d) => d.by === p.hot) : D,
    w = p.part >= 0 ? partOf(g, p.part) : "",
    O = D.filter((d) => d.by !== p.hot),
    hi = p.part >= 0 && O.length ? Math.max(...O.map((d) => d.v[p.part]!)) : Infinity;
  const q: [(d: Dot) => boolean, string] =
    p.what === "class"
      ? [(d) => d.cls === p.cls, p.cls]
      : p.what === "half"
        ? [(d) => d.s[p.part]! > 50, `over half ${w}`]
        : p.what === "most"
          ? [
              (d) => top(d) === p.part,
              /\b(?:led|leads?|leading|won|win|wins|ahead|first)\b/i.test(titleOf(g)) ? `led by ${w}` : `${w} is the largest`,
            ]
          : p.what === "above"
            ? [(d) => d.v[p.part]! > hi, `more ${w} than any other`]
            : [() => false, ""];
  return { n: H.filter(q[0]).length, of: H.length, what: q[1] };
}

/* ---------------- the drawing ---------------- */

type Lab = { k: number; v: number; s: V3; big: boolean; strong: boolean; word: boolean };
function draw(s: Scene, g: Graph): void {
  const { on: D, off } = split(g),
    p = pointOf(g),
    hotIn = inIt(g, p),
    z = s.tag,
    big = s.phone ? 21 : 25,
    kinds = drawnKinds(g, D),
    sys = sysOf(g),
    S = soilOf(partsOf(g)),
    row = z * 1.24,
    Q = saidOn(g),
    rad = radiusOf(D.length, s.phone),
    tick = s.phone ? 5 : 6;
  const line = (a: readonly [number, number], b: readonly [number, number]) => `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}`,
    hot = D.filter(hotIn),
    rest = D.filter((d) => !hotIn(d));
  // One place to read the scales from: an average where averages are the point, or else one real dot, the named one or the middlemost of the dark.
  const ring = rings(g, p),
    sets = kinds.length ? kinds.map((k) => ({ name: k, d: D.filter((d) => d.by === k) })) : [{ name: "", d: D }],
    first = sets.find((q) => q.name === p.hot) ?? sets[0]!,
    eye = !ring && D.length ? ((g.r.by === "name" && hot.length < 3 ? hot[0] : undefined) ?? middlemost(hot.length ? hot : first.d)!) : null,
    dp = meanDp(g),
    prints = ring ? dp : dpOf(g),
    norm = (v: V3): V3 => {
      const n = v[0] + v[1] + v[2] || 1;
      return v.map((x) => (100 * x) / n) as V3;
    },
    main: V3 = !D.length ? [0, 0, 0] : ring ? avg(first.d) : eye!.v,
    bigPart = p.what === "mean" && p.part >= 0 && ring ? p.part : -1;
  const labs: Lab[] = D.length
    ? [
        ...(bigPart >= 0
          ? sets
              .filter((x) => x !== first && (p.other ? x.name === p.other : sets.length <= 3))
              .map((q): Lab => {
                const v = avg(q.d);
                return { k: bigPart, v: v[bigPart]!, s: norm(v), big: false, strong: false, word: false };
              })
          : []),
        ...[0, 1, 2].map((k): Lab => ({ k, v: main[k]!, s: norm(main), big: k === bigPart, strong: true, word: Q.parts || k === bigPart })),
      ]
    : [];
  const said = (l: Lab, room: number) => {
    const num = say(l.v, prints, "%"),
      size = l.big ? big : z,
      weight = l.big ? ("f" as const) : ring ? ("b" as const) : ("r" as const),
      tail = l.word ? partOf(g, l.k) : "";
    return !tail || (l.k === 1 && s.m(`${num} ${tail}`, z, "b") > room)
      ? [{ text: num, size, weight }]
      : !l.big && s.m(`${num} ${tail}`, z, "b") <= room
        ? [{ text: `${num} ${tail}`, size: z, weight }]
        : [{ text: num, size, weight }, ...(s.m(tail, z, "r") <= room ? [{ text: tail }] : [])];
  };
  // The triangle is as wide as the words at its sides leave it.
  let mx = s.phone ? 26 : Math.max(76, (s.w - 566) / 2);
  const tight = (m: number) => {
    const W = s.w - 2 * m,
      H = W * 0.866;
    return labs.some((l) => {
      if (l.k !== 0) return false;
      const { w, h } = s.size(said(l, l.big ? 999 : 1)),
        low = Math.max(0, (l.s[0] / 100) * H - h + (l.big ? big : z) * 0.62 - (l.big ? 0 : 8));
      return w + 10 > m + (low / H) * (W / 2);
    });
  };
  while (mx < 92 && tight(mx)) mx += 3;
  const t = tri(mx, row + 8, s.w - 2 * mx),
    foot = t.T + t.H,
    { at, twins } = places(D, t, rad),
    A: [number, number] = t.at([100, 0, 0]),
    B: [number, number] = t.at([0, 100, 0]),
    C: [number, number] = t.at([0, 0, 100]);
  s.h = foot + 12 + 2 * row + 4;
  for (const [a, b] of [
    [A, B],
    [B, C],
    [C, A],
  ] as const)
    s.room.line(a, b, 1, true);

  /* the ground: the classes, or where the parts are level, or each fifth of the way */
  const polys = sys && S ? TEXTURES[sys].map((q) => ({ name: q.name, p: q.at.map(corner(sys, S)).map(t.at) })) : [],
    O = D.filter((d) => d.by !== p.hot),
    hi = p.what === "above" && O.length && p.part >= 0 ? Math.max(...O.map((d) => d.s[p.part]!)) : p.what === "half" ? 50 : -1,
    across = (k: number, v: number) => {
      const a: V3 = [0, 0, 0],
        b: V3 = [0, 0, 0];
      a[k] = b[k] = v;
      a[(k + 1) % 3] = 100 - v;
      b[(k + 2) % 3] = 100 - v;
      return line(t.at(a), t.at(b));
    };
  if (polys.length) fine(s, "ground", "quiet", polys.map((q) => closed(q.p)).join(""), 0.9);
  else {
    for (const v of [20, 40, 60, 80]) s.line("ground", [0, 1, 2].map((k) => across(k, v)).join(""), "gx-grid");
    fine(s, "ground", "quiet", closed([A, B, C]), 1);
  }
  if (!D.length) return;
  const M: [number, number] = t.at([100 / 3, 100 / 3, 100 / 3]);
  if (p.what === "most")
    for (const e of [
      [50, 50, 0],
      [0, 50, 50],
      [50, 0, 50],
    ] as V3[]) {
      s.line("guides", line(M, t.at(e)), "gx-axis gx-guide");
      s.room.line(M, t.at(e), 1, true);
    }
  if (hi >= 0) s.line("guides", across(p.part, hi), "gx-axis gx-guide");

  /* the dots, the dark ones last. Up to four groups are told apart by their shade, and the fourth is open. */
  const xy = (L: Dot[]) => L.map((d) => at.get(d.i)!),
    lesser = p.other ? [p.other, ...kinds.filter((k) => k !== p.hot && k !== p.other)] : kinds.filter((k) => k !== p.hot),
    shadeOf = (d: Dot): "soft" | "quiet" => (lesser.indexOf(d.by) > 0 ? "quiet" : "soft"),
    open = (d: Dot) => lesser.indexOf(d.by) > 1;
  for (const [sh, o] of [
    ["quiet", true],
    ["quiet", false],
    ["soft", false],
  ] as const) {
    const L = rest.filter((d) => shadeOf(d) === sh && open(d) === o);
    if (L.length) dots(s, "marks", sh, xy(L), rad, o);
  }
  if (hot.length) dots(s, "finding", "strong", xy(hot), rad * 1.08);

  /* from that one place, a line to each side with its number there */
  const spoke = (v: V3, k: number, o: { strong: boolean; w: number }) => {
    const n = norm(v),
      c = t.at(n),
      b = t.at(readAt(n, k)),
      far = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1,
      f = Math.min(1, (rad + (ring ? 2.6 : 0)) / far),
      a: [number, number] = [c[0] + (b[0] - c[0]) * f, c[1] + (b[1] - c[1]) * f];
    fine(s, o.strong ? "finding>finding" : "guides", o.strong ? "strong" : "soft", line(a, b), o.w);
    s.room.line(a, b, 1.5, true);
  };
  for (const l of labs) spoke(l.s, l.k, { strong: l.strong, w: l.big ? 1.9 : l.strong ? 0.9 : 1.4 });
  if (ring)
    for (const q of [...sets.filter((x) => x !== first), first]) {
      const [x, y] = t.at(norm(avg(q.d)));
      s.ring(q === first ? "finding" : "guides", x, y, rad + 2.6);
      s.room.hold({ x: x - rad - 4, y: y - rad - 4, w: 2 * rad + 8, h: 2 * rad + 8 }, "mark");
    }
  // The large number has its place first, and the others keep their order above and under it.
  const lead = labs.find((l) => l.big);
  for (const l of [...labs].sort(
    (a, b) => Number(b.big) - Number(a.big) || Math.abs(a.s[0] - (lead?.s[0] ?? 0)) - Math.abs(b.s[0] - (lead?.s[0] ?? 0)),
  )) {
    const [x, y] = t.at(readAt(l.s, l.k)),
      up = !!lead && l.k === 0 && l.s[0] > lead.s[0] ? -1 : 1,
      layer = l.strong ? ("finding" as const) : ("guides" as const),
      L = said(l, l.k === 0 ? x - 8 : l.k === 2 ? s.w - x - 9 : s.w),
      { w, h } = s.size(L),
      size = l.big ? big : z;
    if (l.k === 1) {
      s.write(layer, L, Math.max(w / 2, Math.min(s.w - w / 2, x)), y + tick + 2, "middle", { halo: true });
      continue;
    }
    const edge = (q: number) => (l.k === 0 ? Math.max(w, Math.min(x, t.L + ((foot - Math.min(foot, q + h - 3)) / t.H) * (t.W / 2)) - 8) : x + 9),
      box = (q: number): Box => ({ x: l.k === 0 ? edge(q) - w : x + 9, y: q, w, h });
    let yy = y - size * 0.62;
    while (s.room.held.some((q) => q.kind === "label" && hit(q, box(yy))) && yy < foot && yy > 0) yy += 2 * up;
    s.write(layer, L, edge(yy), yy, l.k === 0 ? "end" : "start", { halo: true });
  }

  /* the class the title counts, drawn round */
  const mine = p.what === "class" ? polys.find((q) => q.name === p.cls) : undefined;
  if (mine) {
    s.line("guides", closed(mine.p), "gx-arrow");
    mine.p.forEach((a, i) => s.room.line(a, mine.p[(i + 1) % mine.p.length]!, 1, true));
  }
  /* the corners */
  const all = (k: number) => [{ text: `100% ${partOf(g, k)}`, weight: "b" as const }],
    y2 = foot + tick + 4 + row,
    side = s.phone ? 0 : 20;
  const wide = [1, 2].map((k) => s.size(all(k)).w),
    long = wide[0]! + wide[1]! + 14 > t.W + 2 * side,
    foots = [1, 2].map((k) =>
      long && wide[k - 1]! >= wide[2 - k]!
        ? fitRows(s, all(k)[0]!.text, t.W + 2 * side - Math.min(...wide) - 14, "b", 2).map((text) => ({ text, weight: "b" as const }))
        : all(k),
    );
  s.write("ground", all(0), A[0], 0, "middle");
  s.write("ground", foots[0]!, Math.max(0, B[0] - side), y2, "start");
  s.write("ground", foots[1]!, Math.min(s.w, C[0] + side), y2, "end");
  /* two short rows leave the foot to its own number */ s.h = y2 + Math.max(...foots.map((q) => q.length)) * row + 2;
  /* the title's count, large, in its class or beside its dots */
  const field = { x: 0, y: row + 2, w: s.w, h: foot - row - 6 },
    edges = polys.flatMap((q) =>
      q.p.map((a, i): Four => {
        const b = q.p[(i + 1) % q.p.length]!;
        return [a[0], a[1], b[0], b[1]];
      }),
    ),
    c = counted(g, p, D);
  if (c.what && p.key) {
    const L = [{ text: `${c.n} of ${c.of}`, size: big, weight: "f" as const }, ...(Q.what ? [{ text: c.what, weight: "b" as const }] : [])],
      own = D.filter((d) => hotIn(d) && (p.what !== "class" || d.cls === p.cls));
    const beside = (l: Line[], must: boolean) =>
      placeBy(s, "finding", l, xy(own.length ? own : D), xy(D.filter((d) => !own.includes(d))), field, edges, must);
    if (!mine || !within(s, "finding", [L], mine.p)) {
      if (!beside(L, false)) beside(L.slice(0, 1), true);
    }
  }
  /* the groups, each beside its own dots */
  if (kinds.length > 1)
    for (const q of [first, ...sets.filter((x) => x !== first)]) {
      const strong = hotIn(q.d[0]!);
      placeBy(
        s,
        strong ? "finding>marks" : "groups>marks",
        [{ text: q.name, weight: strong ? "b" : "r" }],
        xy(q.d),
        xy(D.filter((d) => d.by !== q.name)),
        field,
        edges,
      );
    }
  /* the case the title or the student's note is about, by its own name */
  const noted = g.r.noteOn && g.r.note ? D.filter((d) => ` ${g.r.noteOn!.toLowerCase()} `.includes(` ${d.name.toLowerCase()} `)) : [],
    called = g.r.by === "name" ? D.filter((d) => (g.r.strongs ?? []).includes(d.name)) : [];
  for (const d of [...new Set([...called, ...noted])].slice(0, 3)) {
    const [x, y] = at.get(d.i)!;
    s.callout("finding", [[{ text: d.name, weight: "b" }]], { x, y, r: rad }, field, { far: 60, only: true });
  }
  /* the names of the classes, as a scale has its numbers: all of them on a wide page, and on a phone those with dots in them */
  const count = (n: string) => D.filter((d) => d.cls === n).length;
  for (const q of [...polys].sort((a, b) => count(b.name) - count(a.name))) {
    if ((s.phone && !count(q.name)) || (q === mine && Q.what)) continue;
    const size = s.phone ? 12 : 13,
      w = q.name.split(" "),
      cut = w.length > 2 ? [w.slice(0, -1).join(" "), w.at(-1)!] : w;
    within(
      s,
      "ground",
      [[q.name], ...(w.length > 1 ? [cut] : [])].map((L) => L.map((text) => ({ text, size, tone: "muted" as const, tick: true }))),
      q.p,
    );
  }
  /* the scales, last, in the places nothing else has taken */
  for (const k of [0, 1, 2])
    for (const v of [20, 40, 60, 80]) {
      const e: V3 = [0, 0, 0];
      e[k] = v;
      const [x, y] = t.at(readAt(e, k)),
        d: [number, number] = k === 0 ? [-1, 0] : k === 1 ? [0.5, 0.866] : [0.5, -0.866],
        zz = s.phone ? 12 : 13,
        text = String(v),
        lx = x + d[0] * (tick + 4),
        w = s.m(text, zz, "r"),
        box = {
          x: k === 0 ? lx - w : k === 1 ? lx - w / 2 : lx,
          y: k === 1 ? y + d[1] * (tick + 4) - 2 : y + d[1] * (tick + 4) - zz * 0.62,
          w,
          h: zz * 1.24,
        };
      s.line("ground", `M${r1(x)} ${r1(y)}l${r1(d[0] * tick)} ${r1(d[1] * tick)}`, "gx-tick");
      if (!s.room.held.some((q) => q.kind === "label" && hit(q, box, 3)))
        s.write("ground", [{ text, size: zz, tone: "muted", tick: true }], lx, box.y, k === 0 ? "end" : k === 1 ? "middle" : "start");
    }
  tell(s, g, D, off, twins, eye, ring);
  answers(
    s,
    thirds,
    g,
    marksOf(D, at, hotIn, shadeOf),
    hot.map((d) => d.i),
  );
}
/** How many decimals tell the averages apart: 28% and 11%, and 28.4% and 28.1%. */
const meanDp = (g: Graph): number => {
  const D = split(g).on,
    M = kindsOf(g)
      .map((k) => D.filter((d) => d.by === k))
      .filter((d) => d.length)
      .map(avg);
  return M.length > 1 &&
    [0, 1, 2].some((k) =>
      M.some((m, i) =>
        M.slice(i + 1).some((n) => Math.abs(m[k]! - n[k]!) >= 0.05 && Math.round(m[k]!) === Math.round(n[k]!) && Math.abs(m[k]! - n[k]!) > 0.4),
      ),
    )
    ? 1
    : 0;
};
const marksOf = (D: Dot[], at: Map<number, [number, number]>, hot: (d: Dot) => boolean, other: (d: Dot) => Shade = () => "soft"): Mark[] =>
  D.map((d) => {
    const [x, y] = at.get(d.i)!;
    return { x, y, k: d.i, shade: hot(d) ? ("strong" as const) : other(d) };
  });
/** Under the picture, behind the press but for what was left out. */
function tell(s: Scene, g: Graph, D: Dot[], off: Dot[], twins: number, eye: Dot | null, ring: boolean): void {
  if (off.length)
    under(
      s,
      `${list(off.slice(0, 2).map((d) => d.name))}${off.length > 2 ? ` and ${off.length - 2} more` : ""} ${off.length > 1 ? "aren't" : "isn't"} drawn because ${off.length > 1 ? "their" : "its"} three parts don't add up to 100%.`,
    );
  under(
    s,
    `Each side is a scale from 0 to 100%. ${ring ? "The thin lines run from an average to the sides" : `The thin lines run from ${eye ? eye.name : "one dot"} to the sides`}, to where each part is read.`,
    true,
  );
  if (ring) under(s, "A ring is the average of a group.", true);
  if (twins) under(s, "Dots that touch in a row have the same three numbers.", true);
  const S = soilOf(partsOf(g)),
    sys = sysOf(g);
  if (S && sys) {
    const edge = D.filter((d) => toBorder(sys, d.v[S.sand]!, d.v[S.silt]!, d.v[S.clay]!) < 1e-6);
    if (edge.length)
      under(
        s,
        `${edge.length > 3 ? `${edge.length} ${g.many()}` : list(edge.map((d) => d.name))} ${edge.length > 1 ? "stand" : "stands"} on a border and ${edge.length > 1 ? "are" : "is"} counted ${edge.length > 1 ? "by the limits as they are written" : `as ${edge[0]!.cls}`}.`,
        true,
      );
  }
}
type Four = [number, number, number, number];
/** Words inside a shape, all of them, as near its middle as nothing touches them. */
function within(s: Scene, layer: "ground" | "finding", variants: Line[][], p: readonly (readonly [number, number])[]): boolean {
  if (!s.words) return false;
  const X = p.map((q) => q[0]),
    Y = p.map((q) => q[1]),
    cx = mean(X),
    cy = mean(Y);
  for (const l of variants) {
    const { w, h } = s.size(l);
    let at: [number, number] | null = null,
      least = Infinity;
    for (let y = Math.min(...Y); y + h <= Math.max(...Y); y += 3)
      for (let x = Math.min(...X); x + w <= Math.max(...X); x += 4) {
        const b = { x: x - 1, y, w: w + 2, h },
          n = Math.hypot(x + w / 2 - cx, y + h / 2 - cy);
        if (
          n >= least ||
          ![
            [b.x, y],
            [b.x + b.w, y],
            [b.x, y + h],
            [b.x + b.w, y + h],
            [x + w / 2, y],
            [x + w / 2, y + h],
          ].every(([q, r]) => inPoly(q!, r!, p)) ||
          !s.room.clear({ x: b.x + 4, y: b.y + 2, w: b.w - 8, h: b.h - 4 }) ||
          s.room.held.some((q) => q.kind !== "line" && hit(q, b, 2)) ||
          crossed(s, b)
        )
          continue;
        at = [x, y];
        least = n;
      }
    if (at) {
      s.write(layer, l, at[0] + w / 2, at[1], "middle", { halo: true });
      return true;
    }
  }
  return false;
}
const crossed = (s: Scene, b: Box): boolean => s.room.held.some((q) => q.kind === "line" && q.ends && cuts(...q.ends, b));
/** Words beside their own dots: nearer to them than to any other's, touching none, and as close as can be. Where the others stand all round, a line runs back to the nearest of its own. */
function placeBy(
  s: Scene,
  layer: Layer,
  lines: Line[],
  own: [number, number][],
  others: [number, number][],
  field: Box,
  edges: readonly Four[],
  must = true,
): boolean {
  if (!s.words || !own.length) return false;
  const { w, h } = s.size(lines),
    X = own.map((q) => q[0]),
    Y = own.map((q) => q[1]),
    cx = median(X),
    cy = median(Y),
    pick = (L: [number, number][]) => (L.length > 150 ? L.filter((_, i) => i % Math.ceil(L.length / 150) === 0) : L),
    O = pick(own),
    E = pick(others),
    gap = (b: Box, q: [number, number]) => Math.hypot(Math.max(b.x - q[0], 0, q[0] - b.x - b.w), Math.max(b.y - q[1], 0, q[1] - b.y - b.h));
  /** The line from a box back to the nearest of its own dots, stopping short of both. */
  const back = (b: Box): Four | null => {
    const q = O.reduce((m, c) => (gap(b, c) < gap(b, m) ? c : m)),
      x = Math.max(b.x, Math.min(b.x + w, q[0])),
      y = Math.max(b.y, Math.min(b.y + h, q[1])),
      l = Math.hypot(q[0] - x, q[1] - y) || 1;
    return l > 14 ? [x + ((q[0] - x) * 4) / l, y + ((q[1] - y) * 4) / l, q[0] - ((q[0] - x) * 7) / l, q[1] - ((q[1] - y) * 7) / l] : null;
  };
  for (const far of [false, true]) {
    let at: [number, number] | null = null,
      least = Infinity;
    const reach = far ? 110 : 60;
    for (let y = Math.max(field.y, Math.min(...Y) - h - reach); y <= Math.min(field.y + field.h - h, Math.max(...Y) + reach); y += far ? 6 : 4)
      for (let x = Math.max(field.x, Math.min(...X) - w - reach); x <= Math.min(field.x + field.w - w, Math.max(...X) + reach); x += far ? 8 : 5) {
        const b = { x, y, w, h },
          d = Math.min(...O.map((q) => gap(b, q)));
        let n = d + Math.abs(x + w / 2 - cx) * 0.08 + Math.abs(y + h / 2 - cy) * (far ? 0.3 : 0.02) + (edges.some((q) => cuts(...q, b)) ? 16 : 0);
        if (d < 7 || n >= least) continue;
        const e = E.length ? Math.min(...E.map((q) => gap(b, q))) : 1e9;
        if (e < 9 || (!far && e < d * 1.4) || s.room.held.some((q) => q.kind !== "line" && hit(q, b, 3)) || crossed(s, b)) continue;
        if (far) {
          const l = back(b);
          if (
            l &&
            (s.room.met(...l) ||
              s.room.held.some(
                (q) =>
                  (q.kind !== "line" && cuts(...l, { x: q.x - 2, y: q.y - 2, w: q.w + 4, h: q.h + 4 })) ||
                  (q.kind === "line" && !q.guide && q.ends && meet(l, q.ends)),
              ))
          )
            continue;
          n += l && s.room.held.some((q) => q.guide && q.ends && meet(l, q.ends)) ? 14 : 0;
          if (n >= least) continue;
        }
        at = [x, y];
        least = n;
      }
    if (!at) continue;
    const l = far ? back({ x: at[0], y: at[1], w, h }) : null;
    if (l) {
      s.line(layer, `M${r1(l[0])} ${r1(l[1])}L${r1(l[2])} ${r1(l[3])}`, "gx-lead");
      s.room.line([l[0], l[1]], [l[2], l[3]], 1);
    }
    s.write(layer, lines, at[0], at[1], "start", { halo: true });
    return true;
  }
  return must && !!s.callout(layer, [lines], { x: cx, y: cy, r: 4 }, field, { far: 160 });
}

export const thirds: Form = {
  id: "thirds",
  offers(t, m) {
    const f = find(t, m.wrote ?? m.text);
    if (!f) return [];
    const sys = systemOf(f, m),
      k = f.by[0],
      each = named(t.rowName) ?? "case",
      parts = list(f.parts.map((p) => p.split(" ").slice(0, 2).join(" ")));
    return [
      {
        form: "thirds",
        table: t.id,
        parts: f.from,
        ...(sys ? { set: { sys } } : {}),
        says: squash(
          `each ${each}'s ${parts} in one triangle${k ? `, by ${low(k.name).split(" ").slice(0, 2).join(" ")}` : ""}${sys ? ", with texture classes" : ""}`,
        )
          .split(" ")
          .slice(0, 14)
          .join(" "),
      },
    ];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && find(t, m.wrote ?? m.text);
    return t && f ? build(f, told, t, m) : { miss: "no such table", ask: "Which three columns make up the whole?" };
  },
  facts(g) {
    const { on: D } = split(g),
      p = pointOfNames(g),
      kinds = kindsOf(g),
      dp = dpOf(g),
      parts = partsOf(g),
      many = g.r.names.rows ?? "",
      sys = sysOf(g),
      sets = [
        ...(kinds.length
          ? [...kinds].sort((a, b) => Number(b === p) - Number(a === p)).map((k) => ({ name: k, d: D.filter((d) => d.by === k) }))
          : []),
        { name: "", d: D },
      ].filter((q) => q.d.length),
      out: Vouched[] = [];
    if (!D.length) return [{ key: "n", value: 0, dp: 0, says: `${many} in all` }];
    for (const q of sets) {
      const M = avg(q.d);
      parts.forEach((w, k) => out.push({ key: `mean:${q.name}:${w}`, value: M[k]!, dp, unit: "%", says: `on average ${w} ${q.name}` }));
    }
    for (const q of sets) {
      const n = q.d.length,
        whole = `n:${q.name}`,
        tally = (kind: string, w: string, c: number, says: string) => {
          out.push({ key: `${kind}:${q.name}:${w}`, value: c, dp: 0, of: n, whole, says });
          if (n > 4) out.push({ key: `pct-${kind}:${q.name}:${w}`, value: (100 * c) / n, dp: 0, unit: "%", says });
        };
      if (sys)
        for (const c of TEXTURES[sys]) {
          const k = q.d.filter((d) => d.cls === c.name).length;
          if (k) tally("class", c.name, k, `${many} ${q.name} ${c.name}`);
        }
      parts.forEach((w, k) => {
        tally("half", w, q.d.filter((d) => d.s[k]! > 50).length, `${many} ${q.name} over half ${w}`);
        tally("most", w, q.d.filter((d) => top(d) === k).length, `${many} ${q.name} largest most led ${w}`);
      });
    }
    if (kinds.length > 1)
      out.unshift({ key: "sets", value: kinds.length, dp: 0, says: "of the three groups kinds sorts squads sets sites types all" });
    if (kinds.length > 1)
      for (const q of sets.filter((x) => x.name))
        parts.forEach((w, k) => {
          const R = D.filter((d) => d.by !== q.name);
          if (!R.length) return;
          const hi = Math.max(...R.map((d) => d.v[k]!));
          out.push({
            key: `above:${q.name}:${w}`,
            value: q.d.filter((d) => d.v[k]! > hi).length,
            dp: 0,
            of: q.d.length,
            whole: `n:${q.name}`,
            says: `${q.name} more ${w} than any other`,
          });
          for (const x of sets.filter((y) => y.name && y !== q)) {
            const a = avg(q.d)[k]!,
              b = avg(x.d)[k]!;
            out.push({
              key: `gap:${q.name}:${x.name}:${w}`,
              value: Math.abs(a - b),
              dp,
              says: `points ${a >= b ? "more higher" : "less lower"} ${w} ${q.name}`,
            });
            if (b > 0 && a >= b) out.push({ key: `times:${q.name}:${x.name}:${w}`, value: a / b, dp: 1, says: `times as much ${w} ${q.name}` });
          }
        });
    for (const q of sets) {
      out.push({ key: `n:${q.name}`, value: q.d.length, dp: 0, says: `${many} ${q.name}${q.name ? "" : " in all"}` });
      parts.forEach((w, k) => {
        const v = q.d.map((d) => d.v[k]!);
        out.push(
          { key: `low:${q.name}:${w}`, value: Math.min(...v), dp, unit: "%", says: `lowest least from ${w} ${q.name}` },
          { key: `high:${q.name}:${w}`, value: Math.max(...v), dp, unit: "%", says: `highest most up to ${w} ${q.name}` },
        );
      });
    }
    const about1 = (d: Dot) => ((g.r.strongs ?? []).includes(d.name) ? 0 : 1);
    for (const d of [...D].sort((a, b) => about1(a) - about1(b)).slice(0, 80))
      parts.forEach((w, k) => out.push({ key: `of:${d.name}:${d.i}:${w}`, value: d.v[k]!, dp, unit: "%", says: `${d.name} ${w}` }));
    return out;
  },
  draw,
  tile(s, g) {
    const { on: D } = split(g),
      p = pointOf(g),
      hot = inIt(g, p),
      H = s.tall ?? s.w * 0.75,
      W = Math.min(s.w - 16, (H - 14) / 0.866),
      t = tri((s.w - W) / 2, (H - W * 0.866) / 2, W),
      rad = radiusOf(D.length, false) * (D.length > 160 ? 0.95 : 1.05) * Math.max(0.75, Math.min(1.1, W / 260)),
      { at } = places(D, t, rad),
      sys = sysOf(g),
      S = soilOf(partsOf(g));
    s.h = H;
    const E: [number, number][] = [t.at([100, 0, 0]), t.at([0, 100, 0]), t.at([0, 0, 100])];
    const mine = sys && S && p.cls ? TEXTURES[sys].find((q) => q.name === p.cls) : undefined;
    if (sys && S) s.line("ground", TEXTURES[sys].map((q) => closed(q.at.map(corner(sys, S)).map(t.at))).join(""), "gx-grid");
    fine(s, "ground", "quiet", closed(E), 1);
    if (mine && sys && S) s.line("guides", closed(mine.at.map(corner(sys, S)).map(t.at)), "gx-arrow");
    const xy = (L: Dot[]) => L.map((d) => at.get(d.i)!),
      a = D.filter((d) => !hot(d)),
      b = D.filter(hot);
    if (a.length) s.marks("marks", "soft", xy(a), rad, { halo: true });
    if (b.length) s.marks("finding", "strong", xy(b), rad * 1.12, { halo: true });
    answers(
      s,
      thirds,
      g,
      marksOf(D, at, hot),
      b.map((d) => d.i),
    );
  },
  count: (g, brief) => saidOn(g, brief).count,
  speak(g) {
    const { on: D } = split(g),
      parts = partsOf(g),
      dp = meanDp(g),
      kinds = kindsOf(g),
      sys = sysOf(g),
      sets = kinds.length
        ? kinds.map((k) => ({ name: k, d: D.filter((d) => d.by === k) })).filter((q) => q.d.length)
        : [{ name: `The ${number(D.length, 0)} ${g.many()}`, d: D }];
    if (!D.length) return "There is nothing to draw.";
    return (
      sets
        .map((q) => {
          const M = avg(q.d),
            c = sys
              ? TEXTURES[sys]
                  .map((x) => ({ n: q.d.filter((d) => d.cls === x.name).length, w: x.name }))
                  .filter((x) => x.n)
                  .sort((a, b) => b.n - a.n)
                  .slice(0, 3)
              : [];
          return `${q.name} averaged ${list(parts.map((w, k) => `${say(M[k]!, dp, "%")} ${w}`))}${c.length ? `; ${list(c.map((x) => `${x.n} of ${q.d.length} ${x.n === 1 ? "is" : "are"} ${x.w}`))}` : ""}.`;
        })
        .join(" ") +
      ((c) => (c.what ? ` ${c.n} of ${c.of}: ${c.what}.` : ""))(counted(g, pointOf(g), D)) +
      " Each part is out of 100%."
    );
  },
  table(g) {
    const { on: D } = split(g),
      dp = dpOf(g),
      parts = partsOf(g),
      kinds = kindsOf(g),
      sys = sysOf(g),
      sets = kinds.length ? kinds.map((k) => ({ name: k, d: D.filter((d) => d.by === k) })).filter((q) => q.d.length) : [],
      heads = [cap(g.r.names.row ?? "Case"), ...(kinds.length ? [g.name("by")] : []), ...parts.map((w) => cap(w)), ...(sys ? ["Texture class"] : [])],
      line = (v: V3, d: number) => v.map((x) => say(x, d, "%"));
    const mid = (kinds.length ? sets : [{ name: "", d: D }])
      .filter((q) => q.d.length)
      .map((q) => ["Average", ...(kinds.length ? [q.name] : []), ...line(avg(q.d), meanDp(g)), ...(sys ? [""] : [])]);
    if (D.length <= 60)
      return { heads, rows: [...D.map((d) => [d.name, ...(kinds.length ? [d.by] : []), ...line(d.v, dp), ...(sys ? [d.cls] : [])]), ...mid] };
    const least = (kinds.length ? sets : [{ name: "", d: D }]).flatMap((q) =>
      [
        ["Lowest", Math.min],
        ["Highest", Math.max],
      ].map(([w, f]) => [
        w as string,
        ...(kinds.length ? [q.name] : []),
        ...line([0, 1, 2].map((k) => (f as typeof Math.min)(...q.d.map((d) => d.v[k]!))) as V3, dp),
        ...(sys ? [""] : []),
      ]),
    );
    return { heads, rows: [...mid, ...least] };
  },
  press(g, k) {
    const d = split(g).on.find((q) => q.i === k)!,
      parts = partsOf(g),
      dp = dpOf(g),
      hot = inIt(g, pointOf(g))(d);
    return {
      title: d.name,
      rows: [
        ...(d.by ? [{ shade: (hot ? "strong" : "soft") as Shade, text: d.by }] : []),
        ...parts.map((w, q) => ({ text: `${say(d.v[q]!, dp, "%")} ${w}` })),
        ...(d.cls ? [{ text: cap(d.cls) }] : []),
      ],
    };
  },
  own(g) {
    const { on: D } = split(g),
      parts = partsOf(g),
      kinds = kindsOf(g).filter((k) => D.some((d) => d.by === k)),
      sys = sysOf(g),
      dp = meanDp(g),
      cut = (n: string) => short(n).split(/\s+/).slice(0, 4).join(" ");
    if (!D.length) return "Nothing to draw yet";
    if (kinds.length > 1) {
      const M = kinds.map((k) => ({ k, m: avg(D.filter((d) => d.by === k)) })),
        want = (g.r.strongs ?? []).find((n) => kinds.includes(n)),
        pairs = M.flatMap((a) =>
          M.flatMap((b) =>
            a === b ? [] : [0, 1, 2].filter((q) => a.m[q]! > b.m[q]!).map((q) => ({ a, b, q, n: a.m[q]! - b.m[q]! + (a.k === want ? 1000 : 0) })),
          ),
        ).sort((x, y) => y.n - x.n),
        x = pairs[0];
      if (x)
        return `${cut(x.a.k)} averaged ${say(x.a.m[x.q]!, dp, "%")} ${partOf(g, x.q)}, against ${say(x.b.m[x.q]!, dp, "%")} in ${inside(cut(x.b.k))}`;
    }
    if (sys) {
      const c = TEXTURES[sys].map((x) => ({ w: x.name, n: D.filter((d) => d.cls === x.name).length })).sort((a, b) => b.n - a.n)[0]!;
      if (c.n > 1) return `${c.n} of the ${D.length} ${g.many()} are ${c.w}`;
    }
    const M = avg(D),
      k = M.indexOf(Math.max(...M));
    return `${cap(parts[k]!)} averaged ${say(M[k]!, dp, "%")}, the largest part`;
  },
  means(g, a) {
    const { on: D } = split(g),
      t = a.title ?? titleOf(g),
      T = t.toLowerCase(),
      out: Fault[] = [],
      S = soilOf(partsOf(g)),
      sys = sysOf(g),
      parts = partsOf(g);
    if (D.length < 3)
      return [{ rule: "M7", what: "fewer than three cases make a whole", ask: "What are the three parts of each one? They should add up to 100%." }];
    const p = pointOf(g),
      mine = (n: string) => D.filter((d) => d.by === n),
      H = p.hot ? mine(p.hot) : D,
      O = p.other ? mine(p.other) : D.filter((d) => d.by !== p.hot);
    const cls = sys ? namedIn(sys, t) : S ? [...namedIn("ew", t), ...namedIn("usda", t)].filter((q) => q.name.includes(" ")) : [];
    if (cls.length && !sys)
      return [
        {
          rule: "M5",
          what: `the title names ${cls[0]!.name} and the picture has no classes`,
          ask: "Which soil texture triangle did you use: the one for England and Wales, or the USDA's?",
        },
      ];
    if (cls.length === 1 && sys && H.length) {
      const n = H.filter((d) => d.cls === cls[0]!.name).length,
        but = /\b(?:all but|almost all|nearly all|not all)\b/.test(T);
      if (!n) out.push({ rule: "M11", what: `the title says ${cls[0]!.name} and none is` });
      else if (/\b(?:mostly|mainly|largely|most|majority)\b/.test(T) && n * 2 <= H.length)
        out.push({ rule: "M11", what: `the title says most are ${cls[0]!.name} and ${n} of ${H.length} are` });
      else if (/\b(?:all|every|entirely|wholly)\b/.test(T) && !but && n < H.length && p.hot)
        out.push({ rule: "M11", what: `the title says all are ${cls[0]!.name} and ${n} of ${H.length} are` });
    }
    // The number has to be of the part and the group the title says it is of.
    const cut = p.key.split(":"),
      grp = cut[1],
      last = /^(?:pct-)?class|^sets/.test(p.key) ? "" : cut.at(-1),
      saidP = about(parts, t),
      saidG = about(kindsOf(g), t, g.r.strongs ?? []);
    if (
      (last && parts.includes(last) && saidP.length && !saidP.includes(last)) ||
      (grp && kindsOf(g).includes(grp) && saidG.length && !saidG.includes(grp))
    )
      out.push({ rule: "M11", what: `the title's number is of ${[grp, last].filter(Boolean).join(", ")}` });
    // "Six of the ten": the ten is a word, which an edit can't write again, so it has to be right still.
    const c = counted(g, p, D),
      all =
        p.key && c.what
          ? /\bof (?:the |all |its |their )?([a-z]+|\d+)\b/i.exec(
              t.slice(Math.max(0, t.search(/\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i))),
            )
          : null,
      whole = all ? written(all[1]!)[0]?.v : undefined;
    if (whole !== undefined && whole !== c.of && !/%/.test(t)) out.push({ rule: "M4", what: `the title says out of ${whole} and there are ${c.of}` });
    // More of one part in one group than in the other: true of the averages, or it doesn't stand.
    const more = /\b(?:more|higher|greater|richer|sandier|most|highest|twice|double|times)\b/.test(T),
      less = /\b(?:less|lower|fewer|poorer|least|lowest|half)\b/.test(T);
    if (p.part >= 0 && p.hot && O.length && H.length && more !== less && !cls.length && !/\b(?:no|not|than any)\b/.test(T)) {
      const x = avg(H)[p.part]!,
        y = avg(O)[p.part]!;
      if (more ? x <= y : x >= y)
        out.push({ rule: "M11", what: `the title says ${p.hot} has ${more ? "more" : "less"} ${parts[p.part]} and the averages say otherwise` });
      else if (/\b(?:twice|doubled?)\b/.test(T) && more && x < 1.7 * y)
        out.push({ rule: "M11", what: `the title says twice the ${parts[p.part]} and it is ${number(x / y, 1)} times` });
    }
    if (
      p.part >= 0 &&
      !cls.length &&
      /\b(?:mostly|mainly|largely|over half|more than half)\b/.test(T) &&
      !g.r.title.includes("{F") &&
      avg(H).indexOf(Math.max(...avg(H))) !== p.part
    )
      out.push({ rule: "M11", what: `the title says mostly ${parts[p.part]} and it isn't the largest part` });
    return out;
  },
};
/** The group a title names first, before any number is tied. */
const pointOfNames = (g: Graph): string => {
  const k = about(kindsOf(g), titleOf(g).replace(/\{[FS]\d+\}/g, " "), g.r.strongs ?? []);
  return k[0] ?? "";
};
