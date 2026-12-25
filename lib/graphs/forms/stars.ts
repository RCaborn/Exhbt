import {
  answers,
  cap,
  EDGE,
  finish,
  footAxis,
  groups,
  has,
  kept,
  LEAD,
  leftAxis,
  made,
  median,
  near,
  number,
  numbers,
  scale,
  set,
  squash,
  ticks,
  tickSize,
  titleOf,
  word,
} from "./kit";
import { sentences, wrote } from "./cloud-kit";
import { yesNo, type YesNo } from "./yes-no";
import type { Col } from "../table";
import type { Tick } from "@/components/graphs/draw/scale";
import type { Fault, Form, Graph, Mark, Material, Scene, Table, Told, Vouched } from "./types";

/**
 * Stars by their colour and how bright they are, as astronomers draw them: the brightest at the top, though a magnitude is a smaller number the brighter the star, and
 * the hot blue ones at the left. A cluster's own stars are told from those that only lie in front of it or behind, and the place where the cluster turns off its
 * main line is marked where the write-up found it, so long as the cluster has stars there.
 *
 * On the recipe: `lum` that the height is a luminosity, `heat` that the colour is a temperature, `turn` the turn-off's colour and brightness, `cut` how sure a star's
 * membership had to be; `giants`, `blue` and `main` that the write-up names its giants, its stragglers and its main line, so the picture may too.
 */
type T = { i: number; c: number; v: number; own: boolean };
const COLOUR =
    /^(?:\(?b\s?[-\u2212]\s?v\)?|b v|bv|bp\s?[-\u2212_ ]?\s?rp|g\s?[-\u2212]\s?r|v\s?[-\u2212]\s?i|v i|g\s?[-\u2212]\s?i|j\s?[-\u2212]\s?k|colou?r(?:\s?index)?)\b/i,
  HEAT = /^(?:t\s?eff|teff|effective temp\w*|surface temp\w*|temp(?:erature)?)\b/i,
  MAG =
    /^(?:v|g|m\s?v|mv|vmag|gmag|v\s?mag|g\s?mag|phot g mean mag|(?:abs\w*|app\w*)?\s?mag(?:nitude)?|(?:abs\w*|app\w*)\s(?:v|g|b|r|i|j|h|k)|(?:v|g|b|r|i|j|h|k)\s?(?:abs\w*|0)|abs\w*\s?(?:v|g)?\s?mag\w*|m\s?g)\b/i,
  LUM = /^(?:l|lum\w*|l\/?\s?l\s?sun)\b/i,
  PROB = /\b(?:memb\w*|p\s?mem|pmemb|prob\w*)\b/i,
  TOPIC =
    /\b(?:colou?r[- ]magnitude|hertzsprung|h-?r diagram|main sequence|turn-?off|(?:open|globular|star) cluster|stellar evolution|red giants?)\b/i;
const headOf = (c: Col) => squash(c.name.replace(/[_]+/g, " "));
type Found = { c: Col; v: Col; heat: boolean; lum: boolean; prob?: Col; kind?: Col; two?: YesNo | null };
function find(t: Table, m: Material): Found | null {
  if (t.n < 25 || t.n > 60_000 || t.made || !TOPIC.test(wrote(m))) return null;
  const C = numbers(t, 20),
    col = C.find((c) => COLOUR.test(headOf(c)) || COLOUR.test(c.name)),
    hot = col ? undefined : C.find((c) => HEAT.test(headOf(c))),
    c = col ?? hot,
    mag = C.find((q) => q !== c && MAG.test(headOf(q)) && !COLOUR.test(headOf(q))),
    lum = mag ? undefined : C.find((q) => q !== c && LUM.test(headOf(q))),
    v = mag ?? lum;
  if (!c || !v) return null;
  const prob = C.find((q) => q !== c && q !== v && PROB.test(headOf(q)) && !yesNo(q)),
    // "member" in 1 and 0 is a yes and a no, and no chance of anything.
    kind = t.cols.find(
      (q) =>
        (!q.num || !!yesNo(q)) &&
        !q.made &&
        (!!yesNo(q) || (q.levels?.length ?? 0) === 2) &&
        /\b(?:memb\w*|cluster|field)\b/i.test(`${headOf(q)} ${q.levels?.join(" ") ?? ""}`),
    );
  return { c, v, heat: !!hot, lum: !!lum, ...(prob ? { prob } : {}), ...(kind ? { kind, two: yesNo(kind) } : {}) };
}
/** How sure a star's membership had to be: the number the write-up gives beside its own word for it. */
function cutOf(text: string): number | null {
  for (const s of sentences(text)) {
    if (!/\b(?:probab\w*|member\w*)\b/i.test(s)) continue;
    const q = /(?<![\d.])(0?\.\d+|\d{2,3}\s?%)(?!\d)/.exec(s);
    if (q) return /%/.test(q[1]!) ? parseFloat(q[1]!) / 100 : Number(q[1]);
  }
  return null;
}
/** Where the write-up says the cluster turns off: its colour and its brightness out of one sentence. */
function turnOf(text: string, f: Found): [number, number] | null {
  const heads = (c: Col) =>
      [headOf(c), c.name.replace(/[_]+/g, "-")]
        .map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[-\s_\u2212]+/g, "[-\\s\u2212\u2013]?"))
        .join("|"),
    at = (s: string, w: string) =>
      new RegExp(
        `(?<![\\w-])(?:${w})(?![\\w-])[^\\d.;\u2212-]{0,24}?([-\u2212]?\\d+(?:\\.\\d+)?)(?!\\s?(?:stars|parsecs|pc|billion|million))`,
        "i",
      ).exec(s)?.[1];
  for (const s of sentences(text)) {
    if (!/\bturn-?\s?off\b/i.test(s)) continue;
    const c = at(s, `${heads(f.c)}|colou?r(?: of)?`),
      v = at(s, `${heads(f.v)}|magnitude(?: of)?|mag`);
    if (c && v) return [Number(c.replace("\u2212", "-")), Number(v.replace("\u2212", "-"))];
  }
  return null;
}
const lum = (g: Graph) => set(g, "lum", false),
  heat = (g: Graph) => set(g, "heat", false),
  turn = (g: Graph) => {
    const q = set<number[]>(g, "turn", []);
    return q.length === 2 ? { c: q[0]!, v: q[1]! } : null;
  };
const ALL = new WeakMap<Graph, T[]>();
function rowsOf(g: Graph): T[] {
  const had = ALL.get(g);
  if (had) return had;
  const C = g.val("c"),
    V = g.val("v"),
    P = g.val("p"),
    K = g.col("kind"),
    out = C.flatMap((c, i): T[] => {
      const v = V[i];
      if (c === null || v === null || v === undefined) return [];
      const p = P[i];
      return [
        {
          i,
          c,
          v,
          own: g.col("p") ? p !== null && p !== undefined && p >= set(g, "cut", 0.5) - 1e-9 : K ? word(g, "kind", i) === set(g, "own", "") : true,
        },
      ];
    });
  ALL.set(g, out);
  return out;
}
const split = (g: Graph) => !!g.col("p") || !!g.col("kind");
/** Which stars stand at the turn-off: within a quarter of a magnitude of it and a tenth in colour, or so in the scales it is given in. */
const atTurn = (g: Graph): T[] => {
  const q = turn(g),
    R = rowsOf(g).filter((r) => r.own);
  if (!q) return [];
  const w = (f: (r: T) => number) => Math.max(...R.map(f)) - Math.min(...R.map(f)) || 1;
  return R.filter((r) => Math.abs(r.c - q.c) <= w((r) => r.c) * 0.07 && Math.abs(r.v - q.v) <= w((r) => r.v) * 0.045);
};
/**
 * Where no turn-off was given, the main line is the band that nearly all the cluster's stars lie in, and its giants are a handful that stand well over it on the red side.
 * A cluster whose stars scatter has no such band, and nothing of it is named.
 */
function apartFrom(R: T[]): { giants: T[]; blue: T[]; main: T[] } {
  const none = { giants: [], blue: [], main: [] };
  if (R.length < 30) return none;
  let L = R,
    [a, b, sd] = [0, 0, 0];
  for (let k = 0; k < 6; k++) {
    const n = L.length,
      mc = L.reduce((q, r) => q + r.c, 0) / n,
      mv = L.reduce((q, r) => q + r.v, 0) / n;
    b = L.reduce((q, r) => q + (r.c - mc) * (r.v - mv), 0) / (L.reduce((q, r) => q + (r.c - mc) ** 2, 0) || 1);
    a = mv - b * mc;
    sd = Math.sqrt(L.reduce((q, r) => q + (r.v - a - b * r.c) ** 2, 0) / n) || 0.01;
    L = R.filter((r) => Math.abs(r.v - a - b * r.c) < 2.6 * sd);
  }
  const over = (r: T) => a + b * r.c - r.v,
    main = R.filter((r) => Math.abs(over(r)) <= 3 * sd),
    mid = median(main.map((r) => r.c)),
    blueEnd = Math.min(...main.map((r) => r.c)),
    giants = R.filter((r) => over(r) > Math.max(2, 5 * sd) && r.c > blueEnd + (mid - blueEnd) * 0.5);
  // The band has to be thin beside the whole height of the cluster.
  const tall = Math.max(...main.map((r) => r.v)) - Math.min(...main.map((r) => r.v));
  if (b <= 0 || main.length < R.length * 0.75 || sd > tall * 0.09) return none;
  return { giants: giants.length >= 3 && giants.length <= R.length * 0.2 ? giants : [], blue: [], main };
}
/** The stars that have left the main line, brighter and redder than where it turns, and those that shouldn't be there, brighter and bluer. */
const parts = (g: Graph): { giants: T[]; blue: T[]; main: T[] } => {
  const q = turn(g),
    R = rowsOf(g).filter((r) => r.own);
  if (!q && split(g) && !heat(g) && !lum(g)) return apartFrom(R);
  if (!q || heat(g) || lum(g)) return { giants: [], blue: [], main: [] };
  const wide = Math.max(...R.map((r) => r.c)) - Math.min(...R.map((r) => r.c)) || 1;
  return {
    giants: R.filter((r) => r.v < q.v && r.c > q.c + wide * 0.3),
    blue: R.filter((r) => r.v < q.v && r.c < q.c - wide * 0.05),
    main: R.filter((r) => r.v > q.v + 0.5),
  };
};

function build(f: Found, told: Told, t: Table, m: Material) {
  const text = wrote(m),
    full = kept(t).filter((i) => has(f.c, i) && has(f.v, i) && (!f.heat || f.c.num![i]! > 0) && (!f.lum || f.v.num![i]! > 0)),
    lost = kept(t).length - full.length,
    cut = f.prob ? cutOf(text) : null,
    step = full.length > 5000 ? full.length / 5000 : 1,
    rows = step > 1 ? Array.from({ length: 5000 }, (_, k) => full[Math.floor(k * step)]!) : full,
    turn1 = turnOf(text, f),
    own = f.two ? f.two.yes : f.kind?.levels!.find((l) => /^(?:member|cluster|yes|y|true|1)/i.test(l));
  const name = (c: Col) =>
    headOf(c)
      .replace(/^abs\w*\s(?:mag\w*\s)?([a-z])$/i, (_, a: string) => `absolute ${a.toUpperCase()}`)
      .replace(/^(b|v|g|j|bp)\s?[-\u2212_ ]?\s?(v|i|r|k|rp)$/i, (_, a: string, b: string) => `${a.toUpperCase()}\u2212${b.toUpperCase()}`);
  // The place has to have the cluster's stars round it, or it was misread.
  const wide = (c: Col) => Math.max(...full.map((i) => c.num![i]!)) - Math.min(...full.map((i) => c.num![i]!)) || 1,
    by = turn1
      ? full.filter((i) => Math.abs(f.c.num![i]! - turn1[0]) < wide(f.c) * 0.07 && Math.abs(f.v.num![i]! - turn1[1]) < wide(f.v) * 0.045).length
      : 0,
    seen = new Set(f.prob && cut !== null ? ["p"] : own ? ["kind"] : []);
  return finish(
    stars,
    {
      t,
      y: ["v"],
      names: {
        c: f.heat ? "Surface temperature" : `Colour (${name(f.c)})`,
        v: f.lum ? "Brightness (times the Sun)" : `Brightness (${name(f.v)} magnitude)`,
        ...(seen.has("p") ? { p: "Chance of belonging to the cluster" } : {}),
        ...(seen.has("kind") ? { kind: cap(headOf(f.kind!)) } : {}),
        row: "star",
        rows: "stars",
      },
      data: {
        rows: rows.length,
        cols: [
          made(
            "c",
            rows.map((i) => f.c.num![i]!),
            Math.min(3, f.c.dp),
            f.heat ? "K" : undefined,
          ),
          made(
            "v",
            rows.map((i) => f.v.num![i]!),
            Math.min(4, f.v.dp),
          ),
          ...(seen.has("p")
            ? [
                made(
                  "p",
                  rows.map((i) => (has(f.prob!, i) ? f.prob!.num![i]! : null)),
                  Math.min(3, f.prob!.dp),
                ),
              ]
            : []),
          ...(seen.has("kind")
            ? [
                groups(
                  "kind",
                  rows.map((i) => (f.two ? f.two.of(i) : (f.kind!.levels![f.kind!.lv![i]!] ?? null))),
                ),
              ]
            : []),
        ],
      },
      set: {
        ...(f.heat ? { heat: true } : {}),
        ...(f.lum ? { lum: true } : {}),
        ...(cut !== null && seen.has("p") ? { cut } : {}),
        ...(seen.has("kind") ? { own: own! } : {}),
        ...(turn1 && by >= 3 ? { turn: turn1 } : {}),
        ...(/\bgiants?\b/i.test(text) ? { giants: true } : {}),
        ...(/\bblue stragglers?\b/i.test(text) ? { blue: /\bblue stragglers\b/i.test(text) ? 2 : 1 } : {}),
        ...(/\bmain[- ]sequence\b/i.test(text) ? { main: true } : {}),
      },
      notes: [
        ...(f.lum ? [] : ["A magnitude is a smaller number the brighter the star, so the scale runs downwards."]),
        ...(cut !== null && seen.has("p") ? [`A star counts as the cluster's own at a chance of ${number(cut, 2)} or more.`] : []),
        ...(lost
          ? [
              `${lost === 1 ? "One star has" : `${number(lost, 0)} stars have`} no colour or no brightness in the file, so ${lost === 1 ? "it isn't" : "they aren't"} drawn.`,
            ]
          : []),
        ...(step > 1 ? [`Showing 5,000 of ${number(full.length, 0)} stars, chosen evenly.`] : []),
      ],
    },
    { ...told, rowIs: "star", rowsAre: "stars", strong: [] },
    text,
  );
}

/* ---------------- drawing ---------------- */

type Lay = { x: (v: number) => number; y: (v: number) => number; c: [number, number]; v: [number, number] };
function lay(g: Graph, left: number, right: number, top: number, foot: number): Lay {
  const R = rowsOf(g),
    C = R.map((r) => r.c),
    V = R.map((r) => r.v),
    ends = (l: number[], k: number): [number, number] => {
      const a = Math.min(...l),
        b = Math.max(...l);
      return k ? [a * 0.93, b * 1.07] : [a - (b - a) * 0.04, b + (b - a) * 0.04];
    },
    c = ends(C, heat(g) ? 1 : 0),
    v = lum(g) ? ([Math.min(...V) * 0.6, Math.max(...V) * 1.7] as [number, number]) : ends(V, 0);
  return {
    c,
    v,
    // Hot stars stand at the left: the bluest colour, which is the lowest number, or the highest temperature.
    x: heat(g) ? scale(c[0], c[1], right, left, true) : scale(c[0], c[1], left, right),
    y: lum(g) ? scale(v[0], v[1], foot, top, true) : scale(v[0], v[1], top, foot),
  };
}
function sky(s: Scene, g: Graph, L: Lay, r: number): Mark[] {
  const R = rowsOf(g),
    // With no turn-off to point at, the finding is the cluster itself.
    hot = new Set((turn(g) ? atTurn(g) : R.filter((q) => q.own)).map((q) => q.i)),
    at = (l: T[]) => l.map((q): [number, number] => [L.x(q.c), L.y(q.v)]);
  s.marks("marks", "quiet", at(R.filter((q) => !q.own)), r * 0.8, { halo: false, grey: true });
  s.marks("marks", "soft", at(R.filter((q) => q.own && !hot.has(q.i))), r, { halo: R.length < 900 });
  s.marks("finding", "strong", at(R.filter((q) => hot.has(q.i))), r * 1.2, { halo: true });
  for (const [x, y] of at(R)) s.room.dot(x, y);
  return R.map((q) => ({
    x: L.x(q.c),
    y: L.y(q.v),
    k: q.i,
    shade: hot.has(q.i) ? ("strong" as const) : q.own ? ("soft" as const) : ("quiet" as const),
  }));
}
const powers = (lo: number, hi: number): Tick[] => {
  const out: Tick[] = [];
  for (let p = Math.ceil(Math.log10(lo)); 10 ** p <= hi; p++) out.push({ v: 10 ** p, text: number(10 ** p, Math.max(0, -p)) });
  return out.length > 7 ? out.filter((_, i) => i % 2 === 0) : out;
};
function draw(s: Scene, g: Graph): void {
  const R = rowsOf(g);
  if (R.length < 3) {
    s.h = 60;
    return;
  }
  const sz = tickSize(s),
    top = sz * LEAD + 14,
    foot = top + (s.phone ? 340 : 440),
    L0 = lay(g, 0, 1, 0, 1),
    TV = lum(g) ? powers(L0.v[0], L0.v[1]) : ticks(L0.v[0], L0.v[1], 6),
    left = Math.ceil(Math.max(...TV.map((t) => s.m(t.text, sz, "r")))) + 14,
    right = s.w - EDGE,
    L = lay(g, left, right, top, foot),
    q = turn(g),
    Q = parts(g),
    big = s.phone ? 21 : 25;
  leftAxis(
    s,
    L.y as never,
    TV,
    left,
    right,
    `${g.name("v")}, the brightest at the top`.replace(s.phone || g.brief ? ", the brightest at the top" : "\u0000", " \u2191"),
    0,
    { grid: true },
  );
  const marks = sky(s, g, L, R.length > 1500 ? 1.4 : R.length > 500 ? 2 : s.phone ? 2.5 : 3),
    box = { x: left + 4, y: top, w: right - left - 8, h: foot - top - 6 };
  if (q) {
    const x = L.x(q.c),
      y = L.y(q.v);
    s.ring("finding", x, y, s.phone ? 11 : 14);
    s.room.hold({ x: x - 16, y: y - 16, w: 32, h: 32 }, "mark");
    s.callout(
      "finding",
      [
        [
          { text: "Turn-off", size: big, weight: "f" },
          { text: `${g.name("v").replace(/^.*\((\S+).*$/, "$1")} ${number(q.v, 1)}, ${g.name("c").replace(/^.*\((.*)\)$/, "$1")} ${number(q.c, 2)}` },
        ],
      ],
      { x, y, r: s.phone ? 12 : 15 },
      box,
      { far: 150, only: true, prefer: [-1, 0.2] },
    );
  }
  // A name goes to the first of its own stars it can reach without crossing another.
  const say1 = (l: T[], text: string, prefer: [number, number]) =>
    l.slice(0, 24).some((to) => near(s, "groups", text, { x: L.x(to.c), y: L.y(to.v), r: 4 }, box, { far: 90, prefer, max: 150 }));
  const from = (l: T[], c: number, v: number) => [...l].sort((a, b) => Math.hypot((a.c - c) * 4, a.v - v) - Math.hypot((b.c - c) * 4, b.v - v));
  if (set(g, "giants", false) && Q.giants.length > 2)
    say1(from(Q.giants, median(Q.giants.map((r) => r.c)), median(Q.giants.map((r) => r.v))), "red giants", [1, 0]);
  if (set(g, "blue", 0) && Q.blue.length && Q.blue.length < 12)
    say1(
      [...Q.blue].sort((a, b) => a.c - b.c),
      set(g, "blue", 1) > 1 ? "blue stragglers" : "a blue straggler",
      [-1, 0],
    );
  if (set(g, "main", false) && Q.main.length > 8) {
    // The bluest star of each stretch of the line, the middle of it first: its clear side.
    const mid = median(Q.main.map((r) => r.v)),
      edge = [0, 0.8, 1.6, -0.8, 2.4, 3.2].flatMap((d) => {
        const l = Q.main.filter((r) => Math.abs(r.v - mid - d) < 0.4);
        return l.length ? [l.reduce((a, b) => (b.c < a.c ? b : a))] : [];
      });
    say1(edge, "main sequence", [-1, 0.5]);
  }
  const TC = heat(g)
    ? [3000, 4000, 5000, 6000, 8000, 10000, 15000, 20000, 30000].filter((v) => v >= L.c[0] && v <= L.c[1]).map((v) => ({ v, text: number(v, 0) }))
    : ticks(L.c[0], L.c[1], s.phone ? 4 : 7);
  s.h = footAxis(
    s,
    L.x as never,
    heat(g) ? TC.map((t, i) => (i ? t : { ...t, text: `${t.text} K` })) : TC,
    foot,
    left,
    right,
    `${g.name("c")}, ${heat(g) ? "cooler" : "redder and cooler"} \u2192`,
  );
  answers(
    s,
    stars,
    g,
    marks,
    marks.filter((m) => m.shade === "strong").map((m) => m.k),
  );
}

export const stars: Form = {
  id: "stars",
  offers(t, m) {
    const f = find(t, m);
    if (!f) return [];
    const turn1 = turnOf(wrote(m), f),
      own = !!f.prob || !!f.kind;
    return [
      {
        form: "stars",
        table: t.id,
        parts: { c: f.c.name, v: f.v.name, ...(f.prob ? { p: f.prob.name } : {}), ...(f.kind ? { kind: f.kind.name } : {}) },
        says: `every star by colour and brightness${own ? ", the cluster's own told apart" : ""}${turn1 ? ", the turn-off marked" : ""}`,
      },
    ];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && find(t, m);
    return t && f
      ? build(f, told, t, m)
      : { miss: "no stars with a colour and a brightness", ask: "Which columns have each star's colour and its brightness?" };
  },
  facts(g) {
    const R = rowsOf(g),
      own = R.filter((r) => r.own),
      q = turn(g),
      out: Vouched[] = [];
    if (q)
      out.push(
        { key: "turnV", value: q.v, dp: 1, says: `turn-off brightness magnitude V turns off at` },
        { key: "turnC", value: q.c, dp: 2, says: `turn-off colour B-V turns off at` },
        { key: "turnN", value: atTurn(g).length, dp: 0, says: "stars at the turn-off" },
      );
    if (split(g))
      out.push(
        { key: "own", value: own.length, dp: 0, of: R.length, whole: "n", says: "stars members belong to the cluster" },
        { key: "field", value: R.length - own.length, dp: 0, of: R.length, whole: "n", says: "field stars that don't belong in front behind" },
      );
    out.push({ key: "n", value: R.length, dp: 0, says: "stars in all" });
    if (own.length) {
      const b = own.reduce((x, y) => ((lum(g) ? y.v > x.v : y.v < x.v) ? y : x));
      out.push({ key: "bright", value: b.v, dp: g.col("v")?.dp ?? 1, says: "brightest star" });
    }
    return out;
  },
  draw,
  tile(s, g) {
    s.h = s.tall ?? s.w * 0.75;
    if (!rowsOf(g).length) return;
    const L = lay(g, 9, s.w - 9, 9, s.h - 9),
      marks = sky(s, g, L, rowsOf(g).length > 900 ? 1.4 : 2.3),
      q = turn(g);
    if (q) s.ring("finding", L.x(q.c), L.y(q.v), 10);
    answers(s, stars, g, marks.slice(0, 800), []);
  },
  count(g, short) {
    const R = rowsOf(g),
      own = R.filter((r) => r.own).length;
    if (!split(g))
      return short
        ? `One dot a star. The brightest are at the top.`
        : `${number(R.length, 0)} stars, one dot each, the brightest at the top and the hottest at the left.`;
    return short
      ? `One dot a star: ${number(own, 0)} belong to the cluster and grey ones don't.`
      : `${number(R.length, 0)} stars, one dot each, the brightest at the top. ${number(own, 0)} belong to the cluster; the grey ones don't.`;
  },
  speak(g) {
    const R = rowsOf(g),
      own = R.filter((r) => r.own).length,
      q = turn(g);
    return `${number(R.length, 0)} stars by colour and brightness${split(g) ? `, ${number(own, 0)} of them the cluster's own` : ""}.${q ? ` It turns off at ${number(q.v, 1)} in brightness and ${number(q.c, 2)} in colour.` : ""}`;
  },
  table(g) {
    const R = rowsOf(g),
      q = turn(g),
      dc = g.col("c")?.dp ?? 2,
      dv = g.col("v")?.dp ?? 2;
    return {
      heads: ["Star", g.name("c"), g.name("v"), split(g) ? "Belongs to the cluster" : "Where"],
      rows: [
        ["All stars", "", "", number(R.length, 0)],
        ...(split(g) ? [["The cluster's own", "", "", number(R.filter((r) => r.own).length, 0)]] : []),
        ...(q ? [["Turn-off", number(q.c, 2), number(q.v, 1), `${atTurn(g).length} stars there`]] : []),
        ...[...R]
          .sort((a, b) => a.v - b.v)
          .slice(0, 60)
          .map((r) => [`Star ${r.i + 1}`, number(r.c, dc), number(r.v, dv), split(g) ? (r.own ? "yes" : "no") : ""]),
      ],
    };
  },
  press(g, k) {
    const r = rowsOf(g).find((q) => q.i === k)!;
    return {
      title: `${g.name("v").replace(/^.*\((\S+).*$/, "$1")} ${number(r.v, g.col("v")?.dp ?? 2)}`,
      rows: [
        { shade: r.own ? ("strong" as const) : ("quiet" as const), text: `${g.name("c")} ${number(r.c, g.col("c")?.dp ?? 2)}${heat(g) ? " K" : ""}` },
        ...(split(g) ? [{ text: r.own ? "Belongs to the cluster" : "In front of the cluster or behind it" }] : []),
        ...(g.col("p") ? [{ text: `Chance of belonging ${g.print("p", k) || "unknown"}` }] : []),
      ],
    };
  },
  own(g) {
    const R = rowsOf(g),
      n = R.filter((r) => r.own).length,
      q = turn(g);
    if (q) return `The cluster turns off its main line at ${g.name("v").replace(/^.*\((\S+).*$/, "$1")} ${number(q.v, 1)}`;
    return split(g)
      ? `${number(n, 0)} of ${number(R.length, 0)} stars belong to the cluster`
      : `${number(R.length, 0)} stars by their colour and brightness`;
  },
  means(g, a): Fault[] {
    const t = a.title ?? titleOf(g),
      R = rowsOf(g);
    if (R.length < 20) return [{ rule: "M7", what: "too few stars", ask: "Which file has every star, with its colour and its brightness?" }];
    if (g.r.origin === "code")
      return turn(g) || split(g) ? [] : [{ rule: "M7", what: "nothing found on the picture yet", ask: "What did the stars show, in one sentence?" }];
    if (/\bturn-?\s?off\b/i.test(t) && !turn(g))
      return [
        {
          rule: "M5",
          what: "the title is about the turn-off and nothing says where it is",
          ask: "At what colour and brightness does the cluster turn off?",
        },
      ];
    const said = /\b(most|few|hardly any)(?: of)?(?: the| these)? stars\b(.*)$/i.exec(t);
    if (split(g) && said && /\b(?:belong|members?|field)\b/i.test(said[2]!)) {
      const n = R.filter((r) => r.own).length,
        out = /\b(?:not|never|outside|field stars|(?:to|of) the field)\b|n't\b/i.test(said[2]!),
        many = (out ? R.length - n : n) * 2 > R.length;
      if (many !== /^most/i.test(said[1]!)) return [{ rule: "M11", what: `${n} of the ${R.length} stars belong to the cluster` }];
    }
    return [];
  },
};
