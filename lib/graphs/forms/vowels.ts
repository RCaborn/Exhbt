import {
  answers,
  cap,
  EDGE,
  finish,
  groups,
  has,
  kept,
  LEAD,
  low,
  made,
  mean,
  number,
  numbers,
  plural,
  r1,
  scale,
  set,
  squash,
  ticks,
  tickSize,
  titleOf,
  under,
} from "./kit";
import { rx, wrote } from "./cloud-kit";
import { described, tellsApart } from "./described";
import type { Col } from "../table";
import type { Line } from "@/components/graphs/draw/scene";
import type { Fault, Form, Graph, Mark, Material, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * The vowels of two sets of speakers, a chart for each side by side on the same scales, drawn as phoneticians draw them: the second resonance along and the first down,
 * both backwards, so a vowel stands where the tongue is. The two vowels the finding compares are dark and light, a line joins their middles, and how far apart they are
 * is printed. Every other vowel is there and quiet.
 *
 * On the recipe: `pair` the two vowels, `whole` whose they are, `people` how many spoke in each set.
 */
type T = { i: number; v: number; s: number; x: number; y: number };
const F1 = /^(?:mean\s?|avg\s?)?f\s?1\b/i,
  F2 = /^(?:mean\s?|avg\s?)?f\s?2\b/i,
  headOf = (c: Col) => squash(c.name.replace(/[_]+/g, " ")),
  WHO = /\b(?:speaker|participant|subject|talker|informant|person|name|id)\b/i;
type Found = { f1: Col; f2: Col; vowel: Col; also?: Col; sets: Col; who?: Col };
const count1 = (t: string, w: string): number => (t.match(new RegExp(`(?<![\\p{L}\\p{N}'])${rx(w)}(?![\\p{L}\\p{N}'])`, "gu")) ?? []).length,
  levelOf = (c: Col, i: number): string => (c.num || !c.levels ? squash(c.raw[i] ?? "") : (c.levels[c.lv?.[i] ?? -1] ?? "")),
  /** What a column holds, whatever it was read as: "1960s" and "2010s" are two sets of speakers and no dates to measure. */
  setsIn = (c: Col, t: Table): string[] => (!c.num && c.levels) || [...new Set(kept(t).map((i) => levelOf(c, i)))].filter(Boolean).sort();
function find(t: Table, m: Material): Found | null {
  if (t.n < 24 || t.n > 6000 || t.made) return null;
  const C = numbers(t, 20),
    f1 = C.find((c) => F1.test(headOf(c))),
    f2 = C.find((c) => F2.test(headOf(c)));
  if (!f1 || !f2) return null;
  const text = wrote(m),
    G = t.cols.filter((c) => !c.made && !c.num && !!c.levels && !WHO.test(headOf(c))),
    who = t.cols.find((c) => !c.made && WHO.test(headOf(c))),
    many = G.filter((c) => c.levels!.length >= 3 && c.levels!.length <= 24)
      .map((c) => ({ c, n: c.levels!.reduce((n, l) => n + count1(text, l), 0) }))
      .sort((a, b) => b.n - a.n),
    vowel = many[0]?.c;
  if (!vowel) return null;
  // Two columns that go one for one, "coat" and "GOAT", name the same vowels twice.
  const same = (a: Col, b: Col) =>
      new Set(kept(t).map((i) => `${levelOf(a, i)}|${levelOf(b, i)}`)).size === a.levels!.length && a.levels!.length === b.levels!.length,
    also = many.slice(1).find((q) => same(vowel, q.c))?.c,
    sets = t.cols
      .filter(
        (c) =>
          !c.made &&
          c !== vowel &&
          c !== also &&
          c !== f1 &&
          c !== f2 &&
          !WHO.test(headOf(c)) &&
          !/^(?:rep\w*|take|run|round|no\.?|dur\w*)\b/i.test(headOf(c)) &&
          setsIn(c, t).length === 2,
      )
      .map((c) => ({
        c,
        n: setsIn(c, t).reduce((n, l) => n + count1(text, l) * (l.length > 1 ? 1 : 0) + count1(text, `${low(headOf(c))} ${l}`) * 2, 0),
      }))
      .filter((q) => q.n > 1)
      .sort((a, b) => b.n - a.n)[0]?.c;
  // Every vowel has to be there from both sets, or there is nothing to compare.
  if (
    !sets ||
    !vowel.levels!.some((v) => setsIn(sets, t).every((s) => kept(t).filter((i) => levelOf(vowel, i) === v && levelOf(sets, i) === s).length > 2))
  )
    return null;
  return { f1, f2, vowel, ...(also ? { also } : {}), sets, ...(who ? { who } : {}) };
}
const ALL = new WeakMap<Graph, T[]>();
function rowsOf(g: Graph): T[] {
  const had = ALL.get(g);
  if (had) return had;
  const X = g.val("f2"),
    Y = g.val("f1"),
    V = g.col("vowel")?.v,
    S = g.col("set")?.v,
    out = X.flatMap((x, i): T[] => {
      const y = Y[i],
        v = V?.[i],
        s = S?.[i];
      return x === null || y === null || y === undefined || v === null || v === undefined || s === null || s === undefined ? [] : [{ i, v, s, x, y }];
    });
  ALL.set(g, out);
  return out;
}
const unitOf = (g: Graph): string => set(g, "u", "Hz"),
  /** A distance in the scale's own unit: "14 Hz", "1.32" where the readings were put on each speaker's own scale and have none. */
  far = (g: Graph, d: number): string => `${number(d, dpOf(g))}${unitOf(g) ? ` ${unitOf(g)}` : ""}`,
  dpOf = (g: Graph): number => (unitOf(g) === "Hz" ? 0 : 2);
const V = (g: Graph) => g.col("vowel")?.levels ?? [],
  S = (g: Graph) => g.col("set")?.levels ?? [],
  /** "Region 2": the set's own word where it says enough alone, else with what the sets are. */
  setName = (g: Graph, k: number) => {
    const l = S(g)[k] ?? "",
      own = set<string[]>(g, "called", []),
      of = g.name("set");
    if (own.length === S(g).length && own[k]) return own[k];
    return l.length > 2 && /[a-z]{3}/i.test(l) ? cap(l) : `${of} ${l}`;
  },
  mid = (g: Graph, s: number, v: number): [number, number] | null => {
    const l = rowsOf(g).filter((r) => r.s === s && r.v === v);
    return l.length ? [mean(l.map((r) => r.x)), mean(l.map((r) => r.y))] : null;
  },
  /** How far apart two vowels are in one set, along both resonances at once. */
  gap = (g: Graph, s: number, a: number, b: number): number | null => {
    const p = mid(g, s, a),
      q = mid(g, s, b);
    return p && q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : null;
  };
/** "coat" beside "GOAT": the word that was said, for a reader who doesn't know the set's name. */
const spoken = (g: Graph, v: number): string => {
  const w = set<string[]>(g, "spoken", [])[v];
  return w && w.toLowerCase() !== V(g)[v]?.toLowerCase() ? `${V(g)[v]} (${w})` : (V(g)[v] ?? "");
};
const inTitle = (g: Graph, t: string): number[] =>
  V(g)
    .map((l, k) => {
      const w = set<string[]>(g, "spoken", [])[k] ?? "",
        at = [l, w]
          .filter((q) => q.length > 1)
          .map((q) => t.search(new RegExp(`(?<![\\w'])${rx(q)}(?![\\w'])`, /^[A-Z]{3,}$/.test(q) ? "" : "i")))
          .filter((q) => q >= 0);
      return { k, at: at.length ? Math.min(...at) : -1 };
    })
    .filter((q) => q.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((q) => q.k);
/** The two vowels to compare: the title's, or the two whose distance differs most between the sets. */
function pairOf(g: Graph, t = titleOf(g)): [number, number] {
  const n = inTitle(g, t);
  if (n.length > 1) return [n[0]!, n[1]!];
  let best: [number, number] = [n[0] ?? 0, (n[0] ?? 0) === 0 ? 1 : 0],
    d = -1;
  for (const a of n.length ? n : V(g).keys())
    for (const b of V(g).keys()) {
      if (a === b) continue;
      const p = gap(g, 0, a, b),
        q = gap(g, 1, a, b),
        k = p !== null && q !== null ? Math.abs(p - q) : -1;
      if (k > d) {
        d = k;
        best = [a, b];
      }
    }
  return best;
}

/** What the resonances are measured in. A resonance in hertz runs to hundreds; anything smaller has been turned into another scale, and "Hz" after it would be false. */
function scaleOf(f: Found, rows: readonly number[], text: string): string {
  const top = Math.max(...rows.map((i) => Math.abs(f.f2.num![i]!))),
    heads = `${headOf(f.f1)} ${headOf(f.f2)}`;
  if (top > 300) return /\bmels?\b/i.test(heads) ? "mel" : "Hz";
  if (rows.some((i) => f.f2.num![i]! < 0) || /\b(?:norm\w*|lobanov|z)\b/i.test(heads)) return "";
  for (const [re, u] of [
    [/\bbark\b/i, "Bark"],
    [/\berb\b/i, "ERB"],
    [/\bkhz\b/i, "kHz"],
  ] as const)
    if (re.test(heads) || re.test(text)) return u;
  return "";
}

function build(f: Found, told: Told, t: Table, m: Material) {
  const text = wrote(m),
    rows = kept(t).filter((i) => has(f.f1, i) && has(f.f2, i) && levelOf(f.vowel, i) && levelOf(f.sets, i)),
    lost = kept(t).length - rows.length,
    levels = f.vowel.levels!,
    u = scaleOf(f, rows, text),
    row = /\btokens?\b/i.test(text) ? "token" : "recording",
    called = described(headOf(f.sets), setsIn(f.sets, t), text),
    also = f.also ? levels.map((l) => levelOf(f.also!, rows.find((i) => levelOf(f.vowel, i) === l) ?? 0)) : [],
    people = f.who
      ? setsIn(f.sets, t).map(
          (s) =>
            new Set(
              kept(t)
                .filter((i) => levelOf(f.sets, i) === s)
                .map((i) => squash(f.who!.raw[i] ?? ""))
                .filter(Boolean),
            ).size,
        )
      : [];
  return finish(
    vowels,
    {
      t,
      y: ["f1", "f2"],
      by: "vowel",
      names: { f1: "First resonance (F1)", f2: "Second resonance (F2)", vowel: "Vowel", set: cap(headOf(f.sets)), row, rows: plural(row, 2) },
      data: {
        rows: rows.length,
        cols: [
          groups(
            "vowel",
            rows.map((i) => levelOf(f.vowel, i)),
            levels,
          ),
          groups(
            "set",
            rows.map((i) => levelOf(f.sets, i)),
            setsIn(f.sets, t),
          ),
          made(
            "f1",
            rows.map((i) => f.f1.num![i]!),
            Math.min(u === "Hz" ? 1 : 3, f.f1.dp),
            u || undefined,
          ),
          made(
            "f2",
            rows.map((i) => f.f2.num![i]!),
            Math.min(u === "Hz" ? 1 : 3, f.f2.dp),
            u || undefined,
          ),
        ],
      },
      set: {
        ...(u === "Hz" ? {} : { u }),
        ...(also.length ? { spoken: also } : {}),
        ...(people.length ? { people } : {}),
        ...(called ? { called } : {}),
      },
      notes: [
        ...(called ? [`${called.map((c, k) => `${c} is ${low(headOf(f.sets))} ${setsIn(f.sets, t)[k]}`).join(", ")} in the file.`] : []),
        ...(u || !/\b(?:lobanov|normali[sz]\w*|own scale|z-?scores?)\b/i.test(text)
          ? []
          : ["The resonances were put on each speaker's own scale, so they have no unit and a distance is in steps of it."]),
        "Both charts have the same scales, so a distance in one can be set against the other.",
        "The distance is between the average places of the two vowels, along both resonances at once.",
        ...(lost
          ? [
              `${lost === 1 ? "One" : lost} ${plural(row, lost)} ${lost === 1 ? "has" : "have"} no place on the two scales, so there is no dot for ${lost === 1 ? "it" : "them"}.`,
            ]
          : []),
      ],
    },
    { ...told, rowIs: row, rowsAre: plural(row, 2) },
    text,
  );
}

/* ---------------- drawing ---------------- */

type Lay = { x: (v: number) => number; y: (v: number) => number };
type Hits = Mark[];
function chart(s: Scene, g: Graph, k: number, L: Lay, r: number, words: boolean): Hits {
  const R = rowsOf(g).filter((q) => q.s === k),
    [a, b] = pairOf(g),
    at = (l: T[]) => l.map((q): [number, number] => [L.x(q.x), L.y(q.y)]),
    shade = (v: number): Shade => (v === a ? "strong" : v === b ? "soft" : "quiet");
  s.marks("marks", "quiet", at(R.filter((q) => q.v !== a && q.v !== b)), r * 0.78, { halo: false, grey: true });
  s.marks("marks", "soft", at(R.filter((q) => q.v === b)), r, { halo: true });
  s.marks("finding", "strong", at(R.filter((q) => q.v === a)), r, { halo: true });
  for (const [x, y] of at(R)) s.room.dot(x, y);
  const p = mid(g, k, a),
    q = mid(g, k, b);
  if (p && q) {
    const A: [number, number] = [L.x(p[0]), L.y(p[1])],
      B: [number, number] = [L.x(q[0]), L.y(q[1])],
      big = words ? r * 2.1 : r * 1.7;
    s.add("finding", `<path class="gx-l gx-guide-back" d="M${r1(A[0])} ${r1(A[1])}L${r1(B[0])} ${r1(B[1])}"/>`);
    s.line("finding", `M${r1(A[0])} ${r1(A[1])}L${r1(B[0])} ${r1(B[1])}`, "gx-run gx-s-ink");
    // Two averages on one spot: the light one is drawn wider under the dark one, so that both are seen to be there.
    const same = Math.hypot(A[0] - B[0], A[1] - B[1]) < big * 1.6;
    for (const [v, c] of [
      ["soft", B],
      ["strong", A],
    ] as const) {
      const r2 = same && v === "soft" ? big * 1.75 : big;
      s.add("finding", `<circle class="gx-under gx-fill" cx="${r1(c[0])}" cy="${r1(c[1])}" r="${r1(r2 + 1.6)}"/>`);
      s.marks("finding", v, [c], r2, { mean: true, sole: true });
      s.room.dot(c[0], c[1], 3);
    }
    s.room.line(A, B, 2);
  }
  return R.map((q1) => ({ x: L.x(q1.x), y: L.y(q1.y), k: q1.i, shade: shade(q1.v) }));
}
function draw(s: Scene, g: Graph): void {
  const R = rowsOf(g),
    n = S(g).length;
  if (R.length < 6 || n < 2) {
    s.h = 60;
    return;
  }
  const sz = tickSize(s),
    z = s.tag,
    big = s.phone ? 25 : 30,
    // One under the other where two side by side would each be too narrow to read.
    tall = s.phone || s.w < 600,
    [a, b] = pairOf(g),
    X = R.map((r) => r.x).sort((p, q) => p - q),
    Y = R.map((r) => r.y),
    lo = X[0]!,
    // One reading far off the end of the rest would squeeze them all; it stands at the edge and is said.
    p99 = X[Math.floor((X.length - 1) * 0.995)]!,
    hi = X.at(-1)! - p99 > (p99 - lo) * 0.25 ? p99 : X.at(-1)!,
    y0 = Math.min(...Y),
    y1 = Math.max(...Y),
    TY = ticks(y0, y1, 4),
    left = Math.ceil(Math.max(...TY.map((t) => s.m(t.text, sz, "r")))) + 12,
    gapX = 26,
    W = tall ? s.w - left - EDGE : (s.w - left - EDGE - gapX) / 2,
    H = tall ? 232 : 300,
    headH = big * LEAD + z * LEAD * (g.brief || !set<number[]>(g, "people", []).length ? 1 : 2) + 12,
    marks: Mark[] = [],
    loose: string[] = [];
  let y = 0;
  s.write("ground", [{ text: g.brief ? "F1: mouth open \u2193" : "F1: mouth more open \u2193", size: sz, tone: "muted" }], 0, 0);
  y = sz * LEAD + 10;
  for (let k = 0; k < 2; k++) {
    const x0 = left + (tall ? 0 : k * (W + gapX)),
      top0 = tall ? y : sz * LEAD + 10,
      top = top0 + headH,
      foot = top + H,
      pad = 9,
      xs = scale(lo, hi, x0 + W - pad, x0 + pad),
      ys = scale(y0, y1, top + pad, foot - pad),
      d = gap(g, k, a, b),
      many = set<number[]>(g, "people", [])[k];
    const lines: Line[] = [
      { text: setName(g, k), weight: "b", at: "finding>marks" },
      ...(d === null ? [] : [{ text: `${far(g, d)} apart`, size: big, weight: "f" as const }]),
      ...(many && !g.brief ? [{ text: `${many} speakers`, tone: "muted" as const }] : []),
    ];
    s.write("finding", lines, x0, top0);
    s.line("ground", `M${r1(x0)} ${r1(top)}V${r1(foot)}H${r1(x0 + W)}`, "gx-axis");
    if (tall || !k)
      for (const t of TY) {
        s.line("ground", `M${r1(x0 - 5)} ${r1(ys(t.v))}h5`, "gx-tick");
        s.write("ground", [{ text: t.text, size: sz, tone: "muted", tick: true }], x0 - 9, ys(t.v) - sz * 0.62, "end");
      }
    const TX = ticks(lo, hi, 4);
    for (const [i, t] of TX.entries()) {
      s.line("ground", `M${r1(xs(t.v))} ${r1(foot)}v5`, "gx-tick");
      const text = i || !unitOf(g) || (k && !tall) ? t.text : `${t.text} ${unitOf(g)}`,
        w = s.m(text, sz, "r");
      s.write("ground", [{ text, size: sz, tone: "muted", tick: true }], Math.min(xs(t.v), x0 + W - w / 2), foot + 7, "middle");
    }
    const L: Lay = { x: (v) => xs(Math.min(v, hi)), y: ys };
    marks.push(...chart(s, g, k, L, s.phone ? 2.5 : 2.8, true));
    const box = { x: x0 + 3, y: top - 2, w: W - 3, h: H - 2 };
    for (const v of [a, b]) {
      const m = mid(g, k, v);
      if (!m) continue;
      const to = { x: L.x(m[0]), y: L.y(m[1]), r: 7 },
        // Each name carries its own vowel's shade, so nobody has to work out which of the two averages is which.
        dot: "strong" | "soft" = v === a ? "strong" : "soft",
        text: Line[][] = [[{ text: spoken(g, v), weight: "b", dot }], [{ text: V(g)[v]!, weight: "b", dot }]];
      if (
        !s.callout("finding", text, to, box, { far: 100, only: true, close: true }) &&
        !s.callout("finding", text, to, box, { far: 120, close: true })
      )
        loose.push(spoken(g, v));
    }
    for (const v of V(g).keys()) {
      if (v === a || v === b) continue;
      const m = mid(g, k, v);
      if (!m) continue;
      const w = s.m(V(g)[v]!, sz, "r"),
        cx = Math.max(x0 + 4 + w / 2, Math.min(x0 + W - w / 2, L.x(m[0])));
      // A quiet name lies over its own dots, which are quiet too, and never over the pair's. Two that would meet move apart, one up or down a line.
      for (const dy of [0, 1, -1, 1.7, -1.7]) {
        const own = { x: cx - w / 2, y: L.y(m[1]) - sz * 0.62 + dy * sz * LEAD, w, h: sz * LEAD },
          clear = (q: { x: number; y: number }) => q.x < own.x - 3 || q.x > own.x + w + 3 || q.y < own.y - 3 || q.y > own.y + own.h + 3;
        if (
          own.y < top ||
          own.y + own.h > foot - 2 ||
          !marks.every((q) => q.shade === "quiet" || clear(q)) ||
          s.room.held.some(
            (l) => l.kind === "label" && l.x < own.x + own.w + 3 && l.x + l.w > own.x - 3 && l.y < own.y + own.h + 1 && l.y + l.h > own.y - 1,
          )
        )
          continue;
        s.write("groups", [{ text: V(g)[v]!, size: sz, tone: "muted", row: true }], cx, own.y, "middle", { halo: true });
        break;
      }
    }
    y = foot + 7 + sz * LEAD + 16;
  }
  s.h = y - 16;
  s.write(
    "ground",
    [{ text: g.brief ? "F2: tongue back \u2192" : "F2: tongue further back \u2192", size: sz, tone: "muted" }],
    s.w - EDGE,
    s.h + 2,
    "end",
  );
  s.h += 2 + sz * LEAD;
  const off = X.filter((v) => v > hi).length;
  if (off)
    under(
      s,
      `${off === 1 ? "One reading stands" : `${off} readings stand`} past the left edge, up to ${far(g, X.at(-1)!)}, and ${off === 1 ? "is" : "are"} drawn on it.`,
      true,
    );
  if (loose.length) under(s, `Bold: ${spoken(g, a)}. Faint: ${spoken(g, b)}.`);
  answers(
    s,
    vowels,
    g,
    marks,
    rowsOf(g)
      .filter((r) => r.v === a)
      .map((r) => r.i),
  );
}

const LIKE = /\b(?:like|same|merged?|alike|overlap\w*|together|no (?:real )?difference|identical\w*|rhymed?|indistinguish\w*)\b/i,
  APART = /\b(?:apart|different\w*|distinct\w*|separat\w*|split|kept|keep|tell|told)\b/i;
export const vowels: Form = {
  id: "vowels",
  offers(t, m) {
    const f = find(t, m);
    if (!f) return [];
    return [
      {
        form: "vowels",
        table: t.id,
        parts: { f1: f.f1.name, f2: f.f2.name, vowel: f.vowel.name, set: f.sets.name },
        says: `a vowel chart for each ${low(headOf(f.sets))} side by side, two vowels picked out and how far apart`,
      },
    ];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && find(t, m);
    return t && f
      ? build(f, told, t, m)
      : { miss: "no vowels from two sets of speakers", ask: "Which columns have F1, F2, the vowel and which group spoke it?" };
  },
  facts(g) {
    const [a, b] = pairOf(g),
      R = rowsOf(g),
      out: Vouched[] = [];
    for (const k of [0, 1]) {
      const d = gap(g, k, a, b);
      if (d !== null)
        out.push({
          key: `gap:${S(g)[k]}`,
          value: d,
          dp: dpOf(g),
          unit: unitOf(g) || undefined,
          says: `${setName(g, k)} ${V(g)[a]} ${V(g)[b]} apart distance gap`,
        });
    }
    for (const k of [0, 1])
      for (const v of [a, b]) {
        const p = mid(g, k, v);
        if (p)
          out.push(
            {
              key: `f2:${S(g)[k]}:${V(g)[v]}`,
              value: p[0],
              dp: dpOf(g),
              unit: unitOf(g) || undefined,
              says: `${setName(g, k)} ${V(g)[v]} average second resonance F2`,
            },
            {
              key: `f1:${S(g)[k]}:${V(g)[v]}`,
              value: p[1],
              dp: dpOf(g),
              unit: unitOf(g) || undefined,
              says: `${setName(g, k)} ${V(g)[v]} average first resonance F1`,
            },
          );
      }
    out.push(
      { key: "n", value: R.length, dp: 0, says: `${g.r.names.rows} in all` },
      { key: "vowels", value: V(g).length, dp: 0, says: "vowels words in all" },
    );
    set<number[]>(g, "people", []).forEach((n, k) => out.push({ key: `who:${S(g)[k]}`, value: n, dp: 0, says: `speakers in ${setName(g, k)}` }));
    return out;
  },
  draw,
  tile(s, g) {
    s.h = s.tall ?? s.w * 0.75;
    const R = rowsOf(g);
    if (R.length < 6) return;
    const X = R.map((r) => r.x).sort((p, q) => p - q),
      hi = X[Math.floor((X.length - 1) * 0.995)]!,
      Y = R.map((r) => r.y),
      W = (s.w - 30) / 2,
      marks: Mark[] = [];
    for (const k of [0, 1]) {
      const x0 = 8 + k * (W + 14),
        xs = scale(X[0]!, hi, x0 + W - 5, x0 + 5),
        ys = scale(Math.min(...Y), Math.max(...Y), 14, s.h - 14);
      marks.push(...chart(s, g, k, { x: (v) => xs(Math.min(v, hi)), y: ys }, 2.1, false));
    }
    s.line("ground", `M${r1(s.w / 2)} 12V${r1(s.h - 12)}`, "gx-grid");
    answers(s, vowels, g, marks.slice(0, 900), []);
  },
  count(g, short) {
    const n = rowsOf(g).length,
      [a, b] = pairOf(g);
    return short
      ? `One dot a ${g.r.names.row}.`
      : `${number(n, 0)} ${g.r.names.rows}, one dot each, placed by its first two resonances. Bold is ${V(g)[a]}, faint ${V(g)[b]}.`;
  },
  speak(g) {
    const [a, b] = pairOf(g);
    return `${[0, 1].map((k) => `${setName(g, k)}: ${V(g)[a]} and ${V(g)[b]} are ${far(g, gap(g, k, a, b) ?? 0)} apart`).join(". ")}. ${number(rowsOf(g).length, 0)} ${g.r.names.rows} of ${V(g).length} vowels.`;
  },
  table(g) {
    const [a, b] = pairOf(g);
    return {
      heads: ["Vowel", g.name("set"), "F1, average", "F2, average", "How many"],
      rows: [
        ...[0, 1].map((k) => [
          `${V(g)[a]} and ${V(g)[b]}`,
          S(g)[k]!,
          "",
          `${far(g, gap(g, k, a, b) ?? 0)} apart`,
          set<number[]>(g, "people", [])[k] ? `${set<number[]>(g, "people", [])[k]} speakers` : "",
        ]),
        ...[...V(g).keys()].flatMap((v) =>
          [0, 1].flatMap((k) => {
            const p = mid(g, k, v);
            return p ? [[V(g)[v]!, S(g)[k]!, far(g, p[1]), far(g, p[0]), String(rowsOf(g).filter((r) => r.v === v && r.s === k).length)]] : [];
          }),
        ),
      ],
    };
  },
  press(g, k) {
    const r = rowsOf(g).find((q) => q.i === k)!,
      [a, b] = pairOf(g);
    return {
      title: spoken(g, r.v),
      rows: [
        { shade: r.v === a ? ("strong" as const) : r.v === b ? ("soft" as const) : ("quiet" as const), text: setName(g, r.s) },
        { text: `F1 ${far(g, r.y)}` },
        { text: `F2 ${far(g, r.x)}` },
      ],
    };
  },
  own(g) {
    const [a, b] = pairOf(g),
      d = [0, 1].map((k) => gap(g, k, a, b) ?? 0);
    // A set whose name holds a number, "1960s", would put a number in the title that nobody measured.
    if (S(g).some((l) => /\d/.test(l)))
      return `${V(g)[a]} and ${V(g)[b]} are ${far(g, d[0]!)} apart in one set, ${number(d[1]!, dpOf(g))} in the other`;
    // The write-up's own words for both sets, "the northern town", or the file's for both: never one of each.
    const own = set<string[]>(g, "called", []).length === 2,
      at = (k: number) => (own ? "the " : "") + low(setName(g, k)).replace(/ (\w)$/, (_, c: string) => ` ${c.toUpperCase()}`);
    return `${V(g)[a]} and ${V(g)[b]} are ${far(g, d[0]!)} apart in ${at(0)}, ${number(d[1]!, dpOf(g))} in ${own ? at(1) : S(g)[1]}`;
  },
  means(g, q): Fault[] {
    const t = q.title ?? titleOf(g),
      bad = (what: string): Fault[] => [{ rule: "M11", what }];
    if (rowsOf(g).length < 12 || S(g).length < 2)
      return [{ rule: "M7", what: "too few recordings to place", ask: "Which file has F1 and F2 for each vowel, and who spoke it?" }];
    const [a, b] = pairOf(g, t),
      d = [gap(g, 0, a, b), gap(g, 1, a, b)];
    if (d.some((v) => v === null)) return bad("one of the two sets never said one of the two vowels");
    if (g.r.origin === "code") return [];
    // A clause at a time: "the north says GOAT like NORTH; the south does not".
    const near = Math.min(...(d as number[])),
      most = Math.max(...(d as number[])),
      own = set<string[]>(g, "called", []),
      set1 = (c: string) =>
        S(g).findIndex((l, k) =>
          new RegExp(
            `(?<![\\w'])(?:${[setName(g, k), ...(own.length ? tellsApart(own, k) : [])].map(rx).join("|")}|${l.length > 1 ? rx(l) : "\u0000"})(?![\\w'])`,
            "i",
          ).test(c),
        );
    if (
      inTitle(g, t).length > 1 &&
      most > near * 2 &&
      /\b(?:both|either|neither|all)\b/i.test(t) &&
      (/\b(?:equally|the same distance|as far)\b/i.test(t) || LIKE.test(t) || (APART.test(t) && near < most * 0.25))
    )
      return bad(`the two sets differ: ${far(g, d[0]!)} in ${setName(g, 0)} and ${far(g, d[1]!)} in ${setName(g, 1)}`);
    // "The young say A closer to B than the old do."
    const than = /^(.*?)\b(closer|nearer|more like|further|farther|less like)\b(.*?)\bthan\b(.*)$/i.exec(t);
    if (than && inTitle(g, t).length > 1) {
      const p = set1(than[1]! + than[3]!),
        r = set1(than[4]!);
      if (p >= 0 && r >= 0 && p !== r && /^(?:closer|nearer|more)/i.test(than[2]!) !== d[p]! < d[r]!)
        return bad(`the title has the two sets the wrong way round: ${far(g, d[0]!)} in ${setName(g, 0)} and ${far(g, d[1]!)} in ${setName(g, 1)}`);
    }
    if (inTitle(g, t).length > 1 && most > near * 2)
      for (const c of t.split(/[;,]|\b(?:but|while|whereas|and (?=\w+ [A-Z]\b))\b/)) {
        const k = set1(c);
        if (k < 0 || S(g).every((_, j) => new RegExp(rx(setName(g, j)), "i").test(c))) continue;
        const no = /\b(?:not|never|no|n't)\b|n't\b/i.test(c) && !/\bno (?:real )?difference\b/i.test(c),
          like = LIKE.test(c) && !APART.test(c),
          apart = APART.test(c) && !LIKE.test(c);
        if ((like && !no && d[k] === most) || (apart && !no && d[k] === near))
          return bad(`the title has the two sets the wrong way round: ${far(g, d[0]!)} in ${setName(g, 0)} and ${far(g, d[1]!)} in ${setName(g, 1)}`);
      }
    return [];
  },
};
