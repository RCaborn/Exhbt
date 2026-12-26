import { against, cellsOf, inFull, num, unitSaid, type Cells } from "./build-read";
import { dpFor, strokes, worth } from "./build-way";
import {
  answers,
  beside,
  cap,
  dark,
  fine,
  finish,
  fitRows,
  groups,
  inside,
  low,
  made,
  r1,
  say,
  set,
  short,
  squash,
  titleOf,
  under,
  word,
  EDGE,
  LEAD,
} from "./kit";
import type { Box } from "@/components/graphs/draw/place";
import type {
  Around,
  Copied,
  Fault,
  Form,
  Graph,
  Line,
  Made,
  Material,
  Offer,
  Readout,
  Scene,
  Shade,
  Sheet,
  Table,
  Told,
  Vouched,
} from "./build-types";

/**
 * What moves a result most: each assumption with the result when it is at its low and at its high, the longest first, and one line through all of them for
 * the result as it stands. The strokes point away from that line, and each is worth the same. Where nothing lies within reach of an assumption, its own line
 * says so: that is the one that could turn a gain into a loss.
 */
type Sway = {
  rows: { name: string; lo: number; hi: number; inLo?: string; inHi?: string }[];
  base: number;
  dp: number;
  /** The numbers are changes from the result as it stands. */ change?: boolean;
  /** "years". */ noun?: string;
  unit?: string;
  what: string;
  rowName: string;
  notes: string[];
  col: string;
};
const LOWS =
    /\b(?:low(?:er|est)?|min(?:imum)?|pessimistic|worst|down(?:side)?|decreased?|minus|falls?|cut)\b|^\s*[-\u2212\u2013]\s?\d+(?:\.\d+)?\s?%|[(\s,][-\u2212\u2013]\s?\d+(?:\.\d+)?\s?%/i,
  HIGHS =
    /\b(?:high(?:er|est)?|max(?:imum)?|optimistic|best|up(?:side)?|increased?|plus|rises?|raised)\b|^\s*\+\s?\d+(?:\.\d+)?\s?%|[(\s,]\+\s?\d+(?:\.\d+)?\s?%/i,
  BASE = /\b(?:base(?: case)?|central|as planned|most likely|expected|current|nominal)\b|^\s*[+\u00b1]?0\s?%/i,
  SURE = /\b(?:ci|c\.i\.|confidence|interval|se|s\.e\.|sd|95|quartile|percentile|credible)\b/i,
  PUTS = /\b(?:input|assumption|assumed|setting|value (?:used|tried|tested)|tested|tried|range|from|to|case value)\b/i;
const OUT =
    /\b(?:npv|irr|profit|surplus|result|output|outcome|cost|payback|revenue|total|margin|return|energy|yield|emissions?|footprint|time|price|value|income|balance|icer|lcoe|demand)\b/i,
  KIND = /\b(?:sensitiv\w*|tornado|assumptions?|what if|swing|scenario|base case|central case)\b/i;
const bare = (h: string) =>
  squash(
    h
      .replace(LOWS, " ")
      .replace(HIGHS, " ")
      .replace(/\([^)]*\)|,\s*[\u00a3$\u20ac].*$/g, " ")
      .replace(/\b(?:change|difference) in\b/i, " ")
      .replace(/\b(?:at|with|if|case|when|input|its|value|end|estimate|assumption|is|the|scenario|by)\b/gi, " ")
      .replace(/[()[\],/%+-]|\d+/g, " "),
  );

function sway(t: Table, m: Material): Sway | null {
  if (t.made || t.cols.length > 12 || t.n > 60) return null;
  const C = cellsOf(t, m),
    text = m.wrote ?? m.text;
  if (C.heads.some((h) => SURE.test(h)) || !(KIND.test(text) || C.heads.some((h) => KIND.test(h)))) return null;
  return wide(t, m, C, text) ?? long(t, m, C, text);
}
/** The result as it stands: a column that never changes, a row of its own, or the write-up's sentence, and always inside every row's reach. */
function baseOf(C: Cells, text: string, rows: { lo: number; hi: number }[], took: number[], change: boolean): { v: number; dp: number } | null {
  const holds = (v: number) =>
    rows.filter((r) => v >= Math.min(r.lo, r.hi) - 1e-9 && v <= Math.max(r.lo, r.hi) + 1e-9).length >= Math.max(3, rows.length - 1);
  for (let c = 0; c < C.heads.length; c++) {
    if (took.includes(c) || !BASE.test(C.heads[c]!)) continue;
    const V = C.body.map((r) => num(r[c])).filter((q) => !!q);
    if (V.length >= 3 && V.every((q) => q!.v === V[0]!.v) && holds(V[0]!.v)) return { v: V[0]!.v, dp: V[0]!.dp };
  }
  for (const r of C.body)
    if (r.some((c) => BASE.test(c))) {
      const V = r.map(num).filter((q) => !!q && holds(q.v));
      if (V[0]) return { v: V[0].v, dp: V[0].dp };
    }
  const said = [
    ...text.replace(/(\d),(?=\d{3}\b)/g, "$1").matchAll(/([^.!?\n]*?)([-\u2212]?)[\u00a3$\u20ac]?(\d+(?:\.\d+)?)(?![\d%])([^.!?\n]*)/g),
  ].flatMap((q) => {
    const v = Number(q[3]) * (q[2] ? -1 : 1);
    return holds(v) &&
      (BASE.test(q[1]!.slice(-90)) || BASE.test(q[4]!.slice(0, 60)) || /\b(?:gives?|comes? (?:out )?(?:to|at)|is|of|was|at)\s*$/i.test(q[1]!))
      ? [{ v, dp: (q[3]!.split(".")[1] ?? "").length }]
      : [];
  });
  if (new Set(said.map((q) => q.v)).size === 1) return said[0]!;
  return change && rows.every((r) => r.lo * r.hi <= 0) ? { v: 0, dp: 0 } : null;
}
/** "Payback, low (years)": what the numbers count, where it is no unit a number is written with. */
const counts = (h: string): string | undefined =>
  /\(([a-z][a-z ]{2,13})\)\s*$/.exec(h.replace(/\((?:low|high|min|max|best|worst)[a-z ]*\)/gi, ""))?.[1];
/** What the two ends are called: "at worst" and "at best" where the headings say so. */
const endsOf = (h: string): [string, string] => (/\b(?:worst|pessimistic)\b/i.test(h) ? ["at worst", "at best"] : ["at its low", "at its high"]);
function done(
  t: Table,
  m: Material,
  C: Cells,
  text: string,
  rows: Sway["rows"],
  dps: number,
  unit: string | undefined,
  head: string,
  took: number[],
  thing: string,
): Sway | null {
  if (rows.length < 3 || rows.length > 24 || new Set(rows.map((r) => r.name.toLowerCase())).size < rows.length) return null;
  const change = /\b(?:change|effect|impact|difference|swing)\b/i.test(head),
    base = baseOf(C, text, rows, took, change);
  if (!base || !rows.some((r) => r.lo !== r.hi)) return null;
  return {
    rows,
    base: base.v,
    dp: Math.max(dps, base.dp),
    unit: unit ?? unitSaid(m, [base.v, ...rows.flatMap((r) => [r.lo, r.hi])]),
    ...(change ? { change } : {}),
    ...(!unit && counts(head) ? { noun: counts(head) } : {}),
    what: thing || "result",
    rowName: t.rowName,
    notes: [],
    col: head,
  };
}
function wide(t: Table, m: Material, C: Cells, text: string): Sway | null {
  const { heads, body } = C,
    numeric = heads.map((_, c) => c).filter((c) => body.filter((r) => num(r[c])).length >= 3),
    lab = heads.findIndex(
      (_, c) =>
        !numeric.includes(c) && body.filter((r) => /[a-z]{2}/i.test(r[c] ?? "")).length >= 3 && !LOWS.test(heads[c]!) && !HIGHS.test(heads[c]!),
    );
  if (lab < 0) return null;
  const ends = (re: RegExp) => heads.map((_, c) => c).filter((c) => c !== lab && re.test(heads[c]!) && !(re === LOWS ? HIGHS : LOWS).test(heads[c]!)),
    pairs = ends(LOWS)
      .flatMap((l) => ends(HIGHS).map((h) => ({ l, h, same: bare(heads[l]!).toLowerCase() === bare(heads[h]!).toLowerCase() })))
      .filter((p) => p.same);
  if (!pairs.length) return null;
  // Of two pairs, one says what was tried and the other what came of it. What was tried is in many units.
  const score = (p: { l: number; h: number }) =>
      (numeric.includes(p.l) && numeric.includes(p.h) ? 2 : -9) + (OUT.test(heads[p.l]!) ? 2 : 0) - (PUTS.test(heads[p.l]!) ? 3 : 0) + p.l * 0.1,
    best = [...pairs].sort((a, b) => score(b) - score(a))[0]!;
  if (score(best) < 1) return null;
  // Several steps each way ("-20%", "-10%", "+10%", "+20%"): the widest of them.
  const pct = (c: number) => Number(/(\d+(?:\.\d+)?)\s?%/.exec(heads[c]!)?.[1] ?? NaN),
    kin = pairs.filter((p) => pct(p.l) === pct(p.h) && Number.isFinite(pct(p.l))),
    pick = kin.length > 1 ? kin.sort((a, b) => pct(b.l) - pct(a.l))[0]! : best,
    other = pairs.find((p) => p !== pick && p.l !== pick.l && p.h !== pick.h && !kin.includes(p));
  const R = body.flatMap((r) => {
    const a = num(r[pick.l]),
      b = num(r[pick.h]),
      name = squash(r[lab] ?? "");
    return a && b && name && !BASE.test(name)
      ? [
          {
            name,
            lo: a.v,
            hi: b.v,
            dp: Math.max(a.dp, b.dp),
            ...(other
              ? { inLo: squash(r[other.l] ?? ""), inHi: squash(r[other.h] ?? "") }
              : Number.isFinite(pct(pick.l))
                ? { inLo: `\u2212${pct(pick.l)}%`, inHi: `+${pct(pick.h)}%` }
                : {}),
          },
        ]
      : [];
  });
  return done(
    t,
    m,
    C,
    text,
    R.map(({ dp: _, ...r }) => r),
    Math.max(0, ...R.map((r) => r.dp)),
    C.unit(pick.l) ?? C.unit(pick.h),
    heads[pick.l]!,
    [pick.l, pick.h, lab],
    bare(heads[pick.l]!) || outIn(text),
  );
}
/** The assumption, which end of it, and the result, a line for each end. */
function long(t: Table, m: Material, C: Cells, text: string): Sway | null {
  const { heads, body } = C,
    end = heads.findIndex((_, c) => {
      const V = body.map((r) => squash(r[c] ?? "")).filter(Boolean);
      return (
        V.length >= 6 && V.every((v) => LOWS.test(v) || HIGHS.test(v) || BASE.test(v)) && V.some((v) => LOWS.test(v)) && V.some((v) => HIGHS.test(v))
      );
    });
  if (end < 0) return null;
  const lab = heads.findIndex((_, c) => c !== end && body.filter((r) => /[a-z]{2}/i.test(r[c] ?? "")).length >= body.length - 1),
    out = heads.map((_, c) => c).filter((c) => c !== end && c !== lab && body.filter((r) => num(r[c])).length >= body.length - 1),
    y = out.find((c) => OUT.test(heads[c]!)) ?? (out.length === 1 ? out[0] : undefined);
  if (lab < 0 || y === undefined) return null;
  const by = new Map<string, { lo?: string[]; hi?: string[] }>();
  for (const r of body) {
    const n = squash(r[lab] ?? ""),
      e = r[end] ?? "";
    if (!n || BASE.test(e) || BASE.test(n)) continue;
    const q = by.get(n) ?? {};
    by.set(n, q);
    if (LOWS.test(e)) q.lo = r;
    else q.hi = r;
  }
  if ([...by.values()].some((q) => !q.lo || !q.hi)) return null;
  const R = [...by].map(([name, q]) => ({ name, lo: num(q.lo![y])!, hi: num(q.hi![y])!, a: q.lo![end]!, b: q.hi![end]! }));
  if (R.some((r) => !r.lo || !r.hi)) return null;
  const say1 = (s: string) => (/%/.test(s) ? squash(s).replace(/^[-\u2013]/, "\u2212") : low(squash(s)));
  return done(
    t,
    m,
    C,
    text,
    R.map((r) => ({ name: r.name, lo: r.lo.v, hi: r.hi.v, ...(/\d/.test(r.a) ? { inLo: say1(r.a), inHi: say1(r.b) } : {}) })),
    Math.max(...R.flatMap((r) => [r.lo.dp, r.hi.dp])),
    C.unit(y),
    heads[y]!,
    [y, end, lab],
    squash(heads[y]!.replace(/[(,].*$/, "")),
  );
}
const outIn = (text: string): string =>
  /\b(net present value|npv|profit|surplus|payback|cost per \w+|total cost|margin|energy use|footprint|yield)\b/i.exec(text)?.[1] ?? "";

export function offers(t: Table, m: Material): Offer[] {
  const w = sway(t, m);
  return w
    ? [
        {
          form: "build",
          table: t.id,
          parts: { lo: w.col },
          set: { view: "sway" },
          says: `how far each assumption could move the ${low(w.what).split(" ").slice(0, 3).join(" ")}, longest first`,
        },
      ]
    : [];
}
/** Whether an answer copied these results at the low and the high. */
export function holds(t: Table, m: Material, p: Copied): boolean {
  const w = sway(t, m),
    R = p.rows.filter((r) => r.cells.some(Boolean));
  if (!w || R.length < 3) return false;
  const by = new Map(w.rows.map((r) => [r.name.toLowerCase(), r])),
    near = (a: number, b: number) => Math.abs(a - b) <= 0.5 * 10 ** -w.dp + 1e-9;
  return R.every((r) => {
    const q = by.get(squash(r.name).toLowerCase());
    return q
      ? r.cells.every((c) => !c || near(c.v, q.lo) || near(c.v, q.hi) || near(c.v, Math.abs(q.hi - q.lo)) || near(c.v, w.base))
      : BASE.test(r.name);
  });
}
export function fromFile(f: Form, t: Table, told: Told, m: Material): Made {
  const w = sway(t, m);
  if (!w)
    return { miss: "no result at a low and a high for each assumption", ask: "What does the result come to at each assumption's low and high?" };
  const has = w.rows.some((r) => r.inLo && r.inHi),
    un = w.unit,
    names = w.rows.map((r) => r.name),
    row = told.rowIs || "assumption";
  const data = {
      rows: names.length,
      cols: [
        groups("name", names),
        made(
          "lo",
          w.rows.map((r) => r.lo),
          w.dp,
          un,
        ),
        made(
          "hi",
          w.rows.map((r) => r.hi),
          w.dp,
          un,
        ),
        ...(has
          ? [
              groups(
                "inlo",
                w.rows.map((r) => r.inLo || null),
              ),
              groups(
                "inhi",
                w.rows.map((r) => r.inHi || null),
              ),
            ]
          : []),
      ],
    },
    text = m.wrote ?? m.text;
  const what = /^npv$/i.test(w.what) ? "NPV" : low(w.what);
  return finish(
    f,
    {
      t,
      data,
      y: ["lo", "hi"],
      names: {
        name: cap(row),
        lo: `${cap(what)} ${endsOf(w.col)[0]}`,
        hi: `${cap(what)} ${endsOf(w.col)[1]}`,
        inlo: "Low",
        inhi: "High",
        row,
        rows: told.rowsAre || "assumptions",
      },
      set: {
        view: "sway",
        ...(/\b(?:worst|pessimistic)\b/i.test(w.col) ? { ends: endsOf(w.col) } : {}),
        base: w.base,
        thing: what,
        ...(w.change ? { change: true } : {}),
        ...(w.noun && !un ? { noun: w.noun } : {}),
      },
      notes: w.notes,
    },
    told,
    text,
  );
}

/* ---------------- asking the graph ---------------- */

type Row = { i: number; name: string; lo: number; hi: number; min: number; max: number; swing: number; a: string; b: string };
const rowsOf = (g: Graph): Row[] => {
  const L = g.val("lo"),
    H = g.val("hi");
  return L.flatMap((lo, i) => {
    const hi = H[i];
    return lo === null || hi === null || hi === undefined
      ? []
      : [
          {
            i,
            name: word(g, "name", i),
            lo,
            hi,
            min: Math.min(lo, hi),
            max: Math.max(lo, hi),
            swing: Math.abs(hi - lo),
            a: word(g, "inlo", i),
            b: word(g, "inhi", i),
          },
        ];
  }).sort((p, q) => q.swing - p.swing || p.i - q.i);
};
const noun = (g: Graph): string => {
  const n = set<string>(g, "noun", "");
  return n ? ` ${n}` : "";
};
const ends = (g: Graph): string[] => set<string[]>(g, "ends", ["at its low", "at its high"]),
  end = (g: Graph, r: Row, k: 0 | 1): string => {
    const t = k ? r.b : r.a;
    return t ? `at ${t}` : ends(g)[k]!;
  };
const base = (g: Graph) => set<number>(g, "base", 0),
  thing = (g: Graph) => set<string>(g, "thing", "result"),
  un = (g: Graph) => g.col("lo")?.unit,
  dp = (g: Graph) => g.col("lo")?.dp ?? 0,
  val = (g: Graph, v: number) => `${set(g, "change", false) && v > 0 ? "+" : ""}${say(v, dp(g), un(g))}`,
  MOST = 10;
const hot = (g: Graph): number[] => {
  const d = dark(g);
  return d.length
    ? d
    : rowsOf(g)
        .slice(0, 1)
        .map((r) => r.i);
};
/** Those with room for a line each. The title's own are among them wherever they come. */
const shown = (g: Graph): Row[] => {
  const R = rowsOf(g),
    h = hot(g);
  if (R.length <= MOST) return R;
  const top = new Set([...R.filter((r) => h.includes(r.i)), ...R].slice(0, MOST - 1).map((r) => r.i));
  return R.filter((r) => top.has(r.i));
};
const span1 = (g: Graph) => {
  const R = shown(g),
    b = base(g),
    lo = Math.min(b, ...R.map((r) => r.min)),
    hi = Math.max(b, ...R.map((r) => r.max));
  return { lo, hi: hi > lo ? hi : lo + 1 };
};
const each = (g: Graph) => {
  const q = span1(g);
  return worth(q.hi - q.lo, 230, false);
};

/* ---------------- drawing ---------------- */

export function draw(s: Scene, f: Form, g: Graph): void {
  const R = shown(g),
    all = rowsOf(g);
  if (!R.length) {
    s.h = 40;
    return;
  }
  const z = s.tag,
    h = hot(g),
    b = base(g),
    q = span1(g),
    row = z * LEAD,
    on = (r: Row): Shade => (h.includes(r.i) ? "strong" : "soft"),
    only = h.length === 1,
    num1 = (r: Row, v: number, a: string): Line[] => [
      { text: val(g, v), weight: "b", size: only && h.includes(r.i) && !s.phone ? 17 : z },
      ...(a && !g.brief ? [{ text: a, tone: "muted" as const, size: z - 1 }] : []),
    ];
  const numW = Math.max(...R.flatMap((r) => [s.size(num1(r, r.lo, r.a)).w, s.size(num1(r, r.hi, r.b)).w])),
    names = s.phone ? 0 : Math.min(190, Math.max(...R.map((r) => widest(s, r.name)))) + 14,
    pad = s.phone ? 4 : numW + 12,
    left = names + pad,
    right = s.w - EDGE - pad,
    u = each(g),
    X = (v: number) => left + ((v - q.lo) / (q.hi - q.lo)) * (right - left),
    half = s.phone ? 7 : 9,
    zero = q.lo < 0 && q.hi > 0 && b !== 0;
  const top: Line[] = set(g, "change", false)
      ? [{ text: "No change", weight: "b", size: z }]
      : [
          { text: `${val(g, b)}${noun(g)}`, weight: "b", size: z },
          { text: "as it stands", tone: "muted", size: z - 1 },
        ],
    tw = s.size(top).w,
    tx = Math.max(names + tw / 2, Math.min(s.w - EDGE - tw / 2, X(b)));
  s.write("guides", top, tx, 0, "middle", { halo: true });
  const wrote: Box[] = [],
    put = (b: Box) => {
      wrote.push(b);
    };
  let y = s.size(top).h + 8;
  const y0 = y - 5,
    Y = new Map<number, number>();
  for (const r of R) {
    const sh = on(r),
      st = sh === "strong",
      nm = fitRows(s, g.brief ? short(r.name) : r.name, s.phone ? s.w - 6 : names - 14, st ? "b" : "r", 2).map((text) => ({
        text,
        weight: st ? ("b" as const) : ("r" as const),
        row: true,
      })),
      layer = st ? ("finding" as const) : ("marks" as const),
      L1 = num1(r, r.lo === r.min ? r.lo : r.hi, r.lo === r.min ? r.a : r.b),
      L2 = num1(r, r.lo === r.min ? r.hi : r.lo, r.lo === r.min ? r.b : r.a);
    const tall = s.phone
        ? nm.length * row + 6 + 2 * half + 4 + Math.max(s.size(L1).h, s.size(L2).h)
        : Math.max(nm.length * row, s.size(L1).h, 2 * half) + 14,
      mid = s.phone ? y + nm.length * row + 5 + half : y + tall / 2;
    Y.set(r.i, mid);
    if (s.phone) put(s.write(st ? "finding>marks" : "groups>marks", nm, 0, y, "start", { halo: true }));
    else beside(s, st ? "finding>marks" : "groups>marks", nm, 0, mid);
    for (const [to, way] of [
      [r.min, -1],
      [r.max, 1],
    ] as const)
      if (way * (to - b) > 0) {
        const d = strokes({ from: b, to, unit: u, at: X, mid, half, tip: 6, down: false });
        fine(s, layer, sh, d, st ? 1.9 : 1.6);
        s.room.hold({ x: Math.min(X(b), X(to)) - 3, y: mid - half, w: Math.abs(X(to) - X(b)) + 6, h: 2 * half }, "mark");
      }
    const lx = Math.min(X(r.min), X(b)) - 12,
      rx = Math.max(X(r.max), X(b)) + 12;
    if (s.phone) {
      const w1 = s.size(L1).w,
        w2 = s.size(L2).w,
        a = Math.max(0, Math.min(s.w - EDGE - w1 - w2 - 14, X(r.min) - w1 / 2)),
        c = Math.min(s.w - EDGE - w2, Math.max(a + w1 + 14, X(r.max) - w2 / 2));
      put(s.write(st ? "finding>groups" : "groups", L1, a, mid + half + 3, "start", { halo: true }));
      put(s.write(st ? "finding>groups" : "groups", L2, c, mid + half + 3, "start", { halo: true }));
    } else {
      beside(s, st ? "finding>groups" : "groups", L1, lx, mid, "end");
      beside(s, st ? "finding>groups" : "groups", L2, rx, mid);
      const p = s.size(L1),
        n = s.size(L2);
      put({ x: lx - p.w, y: mid - p.h / 2, w: p.w, h: p.h });
      put({ x: rx, y: mid - n.h / 2, w: n.w, h: n.h });
    }
    y += tall + (s.phone ? 10 : 0);
  }
  // The upright stops for a word in its way and goes on under it.
  const upright = (px: number, to: number): string => {
    const L = wrote.filter((q) => q.x - 3 < px && q.x + q.w + 3 > px).sort((p, q) => p.y - q.y);
    let from = y0,
      d = "";
    for (const q of L) {
      if (q.y - 1 > from + 3) d += `M${r1(px)} ${r1(from)}V${r1(q.y - 1)}`;
      from = Math.max(from, q.y + q.h);
    }
    return to > from + 3 ? `${d}M${r1(px)} ${r1(from)}V${r1(to)}` : d;
  };
  s.line("guides", upright(X(b), s.phone ? Y.get(R.at(-1)!.i)! + half + 6 : y - 4), "gx-level");
  if (zero) {
    const text = say(0, 0, un(g)),
      w = s.m(text, z, "b");
    s.line("ground", upright(X(0), y - 2), "gx-axis gx-guide");
    s.write("ground", [{ text, weight: "b", size: z }], Math.max(w / 2, X(0)), y, "middle", { halo: true });
    y += row + 4;
  }
  s.h = y;
  if (all.length > R.length) under(s, `${all.length - R.length} more moved it by less.`);
  answers(
    s,
    f,
    g,
    R.map((r) => ({ x: X((r.min + r.max) / 2), y: Y.get(r.i)!, k: r.i, shade: on(r) })),
    h,
  );
}
const widest = (s: Scene, n: string) => s.m(n, s.tag, "b");
export function tile(s: Scene, f: Form, g: Graph): void {
  const R = shown(g).slice(0, 7),
    H = s.tall ?? s.w * 0.75,
    h = hot(g),
    q = span1(g),
    b = base(g),
    X = (v: number) => 8 + ((v - q.lo) / (q.hi - q.lo)) * (s.w - 16),
    step = H / Math.max(1, R.length),
    u = worth(q.hi - q.lo, (s.w - 16) / 1.5, false),
    half = Math.min(13, step * 0.34);
  s.h = H;
  if (!R.length) return;
  s.line("guides", `M${r1(X(b))} 2V${r1(H - 2)}`, "gx-level");
  R.forEach((r, k) => {
    const st = h.includes(r.i);
    for (const to of [r.min, r.max])
      if (to !== b)
        fine(
          s,
          st ? "finding" : "marks",
          st ? "strong" : "soft",
          strokes({ from: b, to, unit: u, at: X, mid: step * (k + 0.5), half, tip: Math.min(8, half * 0.7), down: false }),
          st ? 2.6 : 2,
        );
  });
  answers(
    s,
    f,
    g,
    R.map((r, k) => ({ x: X((r.min + r.max) / 2), y: step * (k + 0.5), k: r.i, shade: h.includes(r.i) ? ("strong" as const) : ("soft" as const) })),
    h,
  );
}

/* ---------------- in words ---------------- */

export const count = (g: Graph, brief: boolean): string => {
  const u = each(g),
    t = `${say(u, dpFor(u), un(g))}${noun(g)}`;
  return brief ? `Each stroke is ${t}.` : `How far each assumption alone could move the ${thing(g)}. Each stroke is ${t}.`;
};
export function facts(g: Graph): Vouched[] {
  const R = rowsOf(g),
    h = hot(g),
    order = [...R.filter((r) => h.includes(r.i)), ...R.filter((r) => !h.includes(r.i))],
    unit = un(g),
    d = dp(g),
    t = thing(g),
    out: Vouched[] = [{ key: "base", value: base(g), dp: d, unit, says: `${t} as it stands base case` }];
  for (const r of order)
    out.push(
      { key: `swing:${r.name}`, value: r.swing, dp: d, unit, says: `${r.name} moves swing by range` },
      { key: `lo:${r.name}`, value: r.lo, dp: d, unit, says: `${r.name} low from down to ${r.a}` },
      { key: `hi:${r.name}`, value: r.hi, dp: d, unit, says: `${r.name} high up to ${r.b}` },
      { key: `down:${r.name}`, value: r.min - base(g), dp: d, unit, says: `${r.name} takes off cuts loses` },
      { key: `up:${r.name}`, value: r.max - base(g), dp: d, unit, says: `${r.name} adds` },
    );
  if (R[1]?.swing) out.push({ key: "times", value: R[0]!.swing / R[1].swing, dp: 1, says: `times as far as the next ${R[0]!.name}` });
  out.push(
    {
      key: "below",
      value: R.filter((r) => r.min < 0).length,
      dp: 0,
      of: R.length,
      says: `${g.r.names.rows} could make a loss below nothing negative`,
    },
    { key: "rows", value: R.length, dp: 0, says: `${g.r.names.rows} in all` },
  );
  return inFull(out);
}
export const speak = (g: Graph): string => {
  const R = shown(g),
    n = rowsOf(g).length - R.length;
  return `${set(g, "change", false) ? `Changes in the ${thing(g)}` : `${cap(thing(g))} ${val(g, base(g))}${noun(g)} as it stands`}. ${R.map((r) => `${r.name} ${val(g, r.lo)} ${end(g, r, 0)}, ${val(g, r.hi)} ${end(g, r, 1)}`).join("; ")}${n > 0 ? `; and ${n} more` : ""}.`;
};
export const table = (g: Graph): Sheet => {
  const has = !!g.col("inlo"),
    R = rowsOf(g);
  return {
    heads: [g.name("name") || "Assumption", ...(has ? ["Low", "High"] : []), ...ends(g).map((e) => `${cap(thing(g))} ${e}`), "How far it moves"],
    rows: [
      ["As it stands", ...(has ? ["", ""] : []), val(g, base(g)), val(g, base(g)), say(0, 0, un(g))],
      ...R.map((r) => [r.name, ...(has ? [r.a, r.b] : []), val(g, r.lo), val(g, r.hi), say(r.swing, dp(g), un(g))]),
    ],
  };
};
export const press = (g: Graph, k: number): Readout => {
  const r = rowsOf(g).find((q) => q.i === k);
  if (!r) return { title: "Nothing here", rows: [{ text: "No number" }] };
  return {
    title: r.name,
    rows: [
      { shade: hot(g).includes(k) ? "strong" : "soft", text: `${val(g, r.lo)} ${end(g, r, 0)}` },
      { text: `${val(g, r.hi)} ${end(g, r, 1)}` },
      { text: `Moves it by ${say(r.swing, dp(g), un(g))}${noun(g)}` },
    ],
  };
};
export const own = (g: Graph): string => {
  const r = rowsOf(g)[0];
  return r
    ? `${cap(short(r.name).split(/\s+/).slice(0, 5).join(" "))} moves the ${thing(g)} most, by ${say(r.swing, dp(g), un(g))}${noun(g)}`
    : "What moves the result most";
};
export function means(g: Graph, a: Around): Fault[] {
  const R = rowsOf(g),
    t = a.title ?? titleOf(g),
    d = dark(g);
  if (R.length < 2)
    return [{ rule: "M7", what: "fewer than two assumptions", ask: "What does the result come to at each assumption's low and high?" }];
  const T = R[0]!,
    L = R.filter((r) => d.includes(r.i));
  if (
    L.length === 1 &&
    /\b(?:most|biggest|largest|main(?:ly)?|more than any\w*|furthest|matters most|decides|(?:any|every) other)\b/i.test(t) &&
    !/\b(?:second|not|than most|after)\b/i.test(t) &&
    T.swing > L[0]!.swing
  )
    return [{ rule: "M11", what: `the title says ${inside(L[0]!.name)} moves it most and ${inside(T.name)} does` }];
  if (L.length === 1 && /\b(?:least|smallest|barely|hardly|little)\b/i.test(t) && L[0] === T)
    return [{ rule: "M11", what: `the title says ${inside(L[0]!.name)} hardly moves it and it moves it most` }];
  const LOSS = "(?:loss(?:es)?|los(?:e|es|ing) money|negative|below (?:zero|nothing|nought))";
  if (
    new RegExp(`\\b(?:only|alone)\\b.*\\b${LOSS}\\b|\\b${LOSS}\\b.*\\bonly\\b`, "i").test(t) &&
    (R.filter((r) => r.min < 0).length !== Math.max(1, L.length) || L.some((r) => r.min >= 0))
  )
    return [{ rule: "M11", what: "the title says which alone could make a loss, and the rows say otherwise" }];
  const off = against(
    t,
    R.map((r) => r.name),
    (n) => R.find((r) => r.name === n)?.swing ?? 0,
  );
  if (off) return [{ rule: "M11", what: off }];
  const many = /\b(?:twice|double)\b/i.test(t) ? 2 : /\b(?:three times|treble|triple)\b/i.test(t) ? 3 : 0,
    next = R.find((r) => !L.includes(r));
  if (many && L.length === 1 && L[0] === T && next && T.swing / (next.swing || 1) < many * 0.93)
    return [
      {
        rule: "M11",
        what: `the title says ${many === 2 ? "twice" : "three times"} as much and ${inside(T.name)} moves it ${say(T.swing / (next.swing || 1), 1)} times as far as the next`,
      },
    ];
  return [];
}
