import {
  answers,
  cap,
  colOf,
  EDGE,
  finish,
  footAxis,
  groups,
  has,
  headed,
  kept,
  LEAD,
  leftAxis,
  low,
  made,
  near,
  number,
  numbers,
  plural,
  r1,
  scale,
  set,
  squash,
  tickSize,
  ticks,
  titleOf,
  under,
  type Raw,
} from "./kit";
import type { Tick } from "@/components/graphs/draw/scale";
import type { Col } from "../table";
import type { Fault, Form, Graph, Mark, Material, Offer, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * Hundreds or thousands of tests at once: genes, proteins, words, places. Each is a dot, further out the more it changed and higher the less chance alone
 * would give it. Two limits are drawn, those past both are dark, and the ones the title or the write-up names, or else the strongest, have their names.
 *
 * On the recipe: `far` and `sure` are the two limits (`sure` as a p), `fold` that a change is in doublings, `adj` that the p allows for how many tests
 * there were, `ends` what "more" and "less" are ("after the dose"), `rest`, `restIn` how many quiet ones aren't drawn, so that every count is of them all.
 */
type T = { i: number; name: string; x: number; y: number; hit: boolean };
const NAMED = 8,
  KEEP = 3200,
  up0 = (s: string) => new RegExp(s, "i");
const FOLD =
    /\b(?:log\s?_?\(?2\)?[\s_-]*(?:\(?\s*)?(?:fold[\s_-]?change|fc|ratio)|log[\s_-]?fc|lfc|log2fc|log2foldchange|avg_log2fc|log[\s_-]?fold[\s_-]?change)\b/i,
  RAWFOLD = /\b(?:fold[\s_-]?change|fc)\b/i,
  DIFF = /\b(?:diff\w*|effect|change|slope|beta|estimate|coef\w*|delta|log[\s_-]?odds|log[\s_-]?ratio)\b/i;
const ADJ = /\b(?:p\s?adj|padj|adj\w*[\s._-]*p\w*|p[\s._-]*(?:val\w*)?[\s._-]*adj\w*|q[\s._-]?val\w*|fdr|bh|adjusted)\b/i,
  P = /^(?:p|p[\s._-]?val(?:ue)?s?|pvalue|sig|p_val|raw p.*)$/i,
  LOGP = /[-\u2212]\s?log\s?_?\(?10\)?|neg\w*[\s_]?log|minus log/i;
type Found = { x: Col; p: Col; name?: Col; way: "log2" | "fold" | "diff"; logged: boolean; adj: boolean };

/** A p as typed: the reader keeps few decimals, and 3.2e-14 is what this picture is about. */
const pOf = (c: Col, i: number): number => {
    const raw = squash(c.raw[i] ?? "")
        .replace(/^[<\u2264]\s?/, "")
        .replace(/\u2212/g, "-")
        .replace(/\s?[x\u00d7]\s?10\^?/i, "e"),
      v = Number(raw);
    return raw && Number.isFinite(v) ? v : has(c, i) && c.num ? c.num[i]! : NaN;
  },
  xOf = pOf;
function find(t: Table): Found | null {
  if (t.n < 60) return null;
  const heads = (re: RegExp) => t.cols.find((c) => !c.made && (re.test(c.name) || re.test(c.name.replace(/([a-z])([A-Z])/g, "$1 $2")))),
    some = (c: Col | undefined, ok: (v: number) => boolean) => {
      if (!c) return false;
      const v = kept(t)
        .slice(0, 4000)
        .map((i) => pOf(c, i))
        .filter(Number.isFinite);
      return v.length > Math.min(4000, t.n) * 0.4 && v.every(ok);
    },
    unit1 = (v: number) => v >= 0 && v <= 1;
  const logged = heads(LOGP),
    adj = heads(ADJ),
    raw = heads(P),
    p = logged && some(logged, (v) => v >= 0) ? logged : adj && some(adj, unit1) ? adj : raw && some(raw, unit1) ? raw : undefined;
  if (!p) return null;
  const x =
    heads(FOLD) ??
    (() => {
      const f = heads(RAWFOLD);
      return f && some(f, (v) => v > 0) ? f : undefined;
    })() ??
    headed(
      numbers(t).filter((c) => c !== p && c !== raw && c !== adj),
      DIFF,
    );
  if (!x || x === p || !some(x, () => true)) return null;
  const way =
    FOLD.test(x.name) || FOLD.test(x.name.replace(/([a-z])([A-Z])/g, "$1 $2"))
      ? "log2"
      : RAWFOLD.test(x.name) && some(x, (v) => v > 0)
        ? "fold"
        : "diff";
  const vs = kept(t)
    .map((i) => xOf(x, i))
    .filter(Number.isFinite);
  if (way !== "fold" && !(vs.some((v) => v < 0) && vs.some((v) => v > 0))) return null;
  const name = [...t.cols]
      .filter((c) => c !== x && c !== p && !c.made && c.raw.some((r) => /[a-z]/i.test(r)))
      .sort(
        (a, b) =>
          new Set(b.raw).size - new Set(a.raw).size ||
          Number(/symbol|gene|name|protein/i.test(b.name)) - Number(/symbol|gene|name|protein/i.test(a.name)),
      )[0],
    many = name && new Set(name.raw).size > t.n * 0.6 ? name : undefined,
    sym = t.cols.find((c) => /symbol|gene[\s_]?name/i.test(c.name) && new Set(c.raw).size > t.n * 0.6);
  return { x, p, ...((sym ?? many) ? { name: (sym ?? many)! } : {}), way, logged: p === logged, adj: p === adj };
}
const COUNT: Record<string, number> = {
  double: 2,
  doubled: 2,
  doubling: 2,
  "two-fold": 2,
  twofold: 2,
  "1.5-fold": 1.5,
  "three-fold": 3,
  "four-fold": 4,
};
/** The limits the write-up gives: "more than twofold", "|log2FC| > 1", "adjusted p below 0.05". */
function limits(m: Material, f: Found): { far: number; sure: number } {
  const t = m.text.replace(/\u2212/g, "-"),
    q = /\b(?:p|q|fdr|p[- ]?(?:adj|value)s?|padj|false discovery rate)\b[^.\d\n]{0,34}?(0?\.\d+|\d+(?:\.\d+)?\s?%|1e-\d+)/i.exec(t),
    sure = q ? (/%/.test(q[1]!) ? parseFloat(q[1]!) / 100 : Number(q[1])) : 0.05,
    lg = /\blog\s?_?2?[\s_-]*(?:fold[\s_-]?change|fc)\b\|?[^.\d\n]{0,34}?(\d+(?:\.\d+)?)/i.exec(t),
    fold = /(\d+(?:\.\d+)?)[- ]?(?:fold|times)\b|\b(double[d]?|doubling|two-?fold|three-fold|four-fold)\b/i.exec(t),
    plain = /\b(?:at least|more than|over|above|beyond|\u00b1|>|\u2265)\s?(\d+(?:\.\d+)?)/i.exec(t);
  const far =
    f.way === "diff"
      ? plain && lgOk(Number(plain[1]), f)
        ? Number(plain[1])
        : 0
      : lg
        ? Number(lg[1])
        : fold
          ? Math.log2(fold[1] ? Number(fold[1]) : (COUNT[fold[2]!.toLowerCase()] ?? 2))
          : 1;
  return { far: (far > 0 && far < 8) || f.way === "diff" ? far : 1, sure: sure > 0 && sure < 0.5 ? sure : 0.05 };
}
const lgOk = (v: number, f: Found): boolean => {
  const x = Array.from(f.x.num ?? [])
    .filter(Number.isFinite)
    .map(Math.abs)
    .sort((a, b) => a - b);
  return x.length > 0 && v < x[Math.floor(x.length * 0.999)]!;
};

const fold = (g: Graph) => set(g, "fold", true),
  /** No limit is past what a page can print as a number of times. */
  far = (g: Graph) => Math.max(0, Math.min(set(g, "far", 1), fold(g) ? 60 : Infinity)),
  high = (g: Graph) => -Math.log10(set(g, "sure", 0.05)),
  adj = (g: Graph) => set(g, "adj", false),
  many = (g: Graph) => g.r.names.rows ?? "things",
  one = (g: Graph) => g.r.names.row ?? "thing";
function rowsOf(g: Graph): T[] {
  const X = g.val("x"),
    Y = g.val("y"),
    N = g.col("name");
  return X.flatMap((x, i) => {
    const y = Y[i];
    return x === null || y === null || y === undefined
      ? []
      : [
          {
            i,
            name: N?.v?.[i] !== null && N?.v?.[i] !== undefined ? N.levels![N.v[i]!]! : "",
            x,
            y,
            hit: y >= high(g) - 1e-9 && Math.abs(x) >= far(g) - 1e-9,
          },
        ];
  });
}
const total = (g: Graph) => rowsOf(g).length + set(g, "rest", 0);
/** "4.6 times as much", "a third as much": a change in the words people use. */
const times = (g: Graph, x: number): string =>
    fold(g) ? `${number(2 ** Math.abs(x), 2 ** Math.abs(x) < 9.95 ? 1 : 0)}\u00d7` : `${x > 0 ? "+" : ""}${number(x, g.col("x")?.dp ?? 1)}`,
  moved = (g: Graph, x: number): string => (fold(g) ? `${times(g, x)} ${x < 0 ? "less" : "more"}` : times(g, x));
const NAME = ["1 in 10", "1 in 100", "1 in 1,000", "1 in 10,000", "1 in 100,000", "1 in a million"],
  odds = (y: number): string =>
    y < 6.5
      ? (NAME[Math.round(y) - 1] ?? "even")
      : y < 9
        ? `1 in ${number(10 ** (Math.round(y) - 6))} million`
        : y < 12
          ? `1 in ${number(10 ** (Math.round(y) - 9))} billion`
          : `1 in 10^${Math.round(y)}`,
  oddsSaid = (y: number): string => {
    const v = 10 ** y;
    return y < 0.3
      ? "chance would often give this"
      : y < 9
        ? `chance alone gives this 1 time in ${number(v < 100 ? Math.round(v) : Number(v.toPrecision(2)))}`
        : `chance alone gives this less than 1 time in ${number(10 ** 9)}`;
  };
/** Up and down in the write-up's own words. */
const way = (g: Graph, k: 0 | 1): string => set<string[]>(g, "ways", ["less", "more"])[k]!;
/** The ones to name: the title's, then the write-up's, then the strongest. */
function named(g: Graph, R = rowsOf(g), t = titleOf(g)): T[] {
  const hits = R.filter((r) => r.hit && r.name),
    own = R.filter((r) => r.name.length > 1 && new RegExp(`(?:^|[^\\w-])${r.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|[^\\w-])`).test(t)),
    said = set<string[]>(g, "said", []).flatMap((n) => R.find((r) => r.name === n) ?? []),
    X = Math.max(...R.map((r) => Math.abs(r.x)), 1e-9),
    Y = Math.max(...R.map((r) => r.y), 1e-9),
    best = hits.sort((a, b) => b.y / Y + Math.abs(b.x) / X - a.y / Y - Math.abs(a.x) / X);
  return [...new Set([...own, ...said, ...best])].slice(
    0,
    Math.max(own.length, Math.min(NAMED, own.length || said.length ? own.length + said.length + 2 : 5)),
  );
}

function build(f: Found, told: Told, t: Table, m: Material) {
  const lim = limits(m, f),
    all = kept(t).flatMap((i) => {
      const x0 = xOf(f.x, i),
        p0 = pOf(f.p, i),
        x = f.way === "fold" ? Math.log2(x0) : x0,
        y = f.logged ? p0 : -Math.log10(p0);
      return Number.isFinite(x) && !Number.isNaN(y) ? [{ i, x, y, name: f.name ? squash(f.name.raw[i] ?? "") : "" }] : [];
    }),
    topY = Math.max(...all.filter((q) => Number.isFinite(q.y)).map((q) => q.y)),
    zero = all.filter((q) => !Number.isFinite(q.y)).length;
  for (const q of all) if (!Number.isFinite(q.y)) q.y = topY;
  const hi = -Math.log10(lim.sure),
    hit = (q: (typeof all)[number]) => q.y >= hi && Math.abs(q.x) >= lim.far,
    hits = all.filter(hit),
    quiet = all.filter((q) => !hit(q));
  // The quiet ones stand so close that one in several shows the same shape. Every count is still of them all, and any the write-up names stays.
  const words = new Set(`${m.text} ${told.title}`.match(/[A-Za-z][\w.-]{1,}/g) ?? []),
    room = Math.max(400, KEEP - hits.length),
    step = quiet.length > room ? quiet.length / room : 1,
    seen = new Set(Array.from({ length: Math.min(quiet.length, room) }, (_, k) => Math.floor(k * step))),
    keep = [...hits, ...quiet.filter((q, k) => seen.has(k) || (words.has(q.name) && q.name.length > 2))].sort((a, b) => a.i - b.i),
    gone = all.length - keep.length;
  for (const q of keep) {
    const cut = (v: number, lim1: number) => {
      const r = Math.round(v * 100) / 100;
      return v >= lim1 ? Math.max(r, Math.ceil(lim1 * 100 - 1e-6) / 100) : r >= lim1 ? (Math.ceil(lim1 * 100 - 1e-6) - 1) / 100 : r;
    };
    q.y = cut(q.y, hi);
    if (f.way !== "diff") q.x = Math.sign(q.x) * cut(Math.abs(q.x), lim.far);
  } // Rounded, each still stands on its own side of both limits.
  const dupe = new Map<string, number>(),
    name = keep.map((q) => {
      const n = q.name,
        k = (dupe.get(n) ?? 0) + 1;
      dupe.set(n, k);
      return !n ? null : k > 1 ? `${n} (${k})` : n;
    }),
    said = [...new Set(hits.filter((q) => q.name.length > 2 && words.has(q.name)).map((q) => q.name))].slice(0, 5),
    low1 = `${f.name?.name ?? ""} ${t.rowName} ${told.rowsAre ?? ""} ${m.text}`.toLowerCase();
  const row =
      told.rowIs && !/^(?:row|name|test)$/i.test(told.rowIs)
        ? low(told.rowIs)
        : /\bgenes?\b/.test(low1)
          ? "gene"
          : /\bproteins?\b/.test(low1)
            ? "protein"
            : /\bmetabolites?\b/.test(low1)
              ? "metabolite"
              : /^(?:row|name|id)$/i.test(t.rowName)
                ? "test"
                : low(t.rowName),
    T1 = `${told.title} ${m.text}`,
    ways =
      /\b(?:up-?regulated|turned up|switched on|down-?regulated|turned down|switched off)\b/i.test(T1) || row === "gene"
        ? ["turned down", "turned up"]
        : ["less", "more"];
  const q: Raw = {
    t,
    y: ["x"],
    names: {
      name: cap(row),
      x: f.way === "diff" ? cap(told.measure || low(f.x.name)) : "How much it changed",
      y: "How rarely chance alone gives it",
      row,
      rows: told.rowsAre && row === low(told.rowIs ?? "") ? low(told.rowsAre) : plural(row, 2),
    },
    data: {
      rows: keep.length,
      cols: [
        groups("name", name),
        made(
          "x",
          keep.map((k) => k.x),
          f.way === "diff" ? Math.min(4, Math.max(1, f.x.dp)) : 2,
        ),
        made(
          "y",
          keep.map((k) => k.y),
          2,
        ),
      ],
    },
    set: {
      fold: f.way !== "diff",
      far: Math.round(lim.far * 1000) / 1000,
      sure: lim.sure,
      adj: f.adj,
      ways,
      ...(gone ? { rest: gone } : {}),
      ...(said.length ? { said } : {}),
    },
    notes: [
      ...(gone
        ? [`${number(gone)} of the ${number(quiet.length)} that didn't pass aren't drawn, so that the page stays quick. They are counted.`]
        : []),
      ...(f.adj
        ? ["The odds allow for how many tests were run at once."]
        : f.logged
          ? []
          : ["The odds are for each test by itself, and don't allow for how many were run."]),
      ...(zero ? [`${zero} too unlikely for the file to give a number ${zero > 1 ? "stand" : "stands"} at the top.`] : []),
    ],
  };
  return finish(volcano, q, { ...told, strong: [] }, m.wrote ?? m.text);
}

/* ---------------- drawing ---------------- */

const xTicks = (g: Graph, reach: number, n: number): Tick[] => {
  if (!fold(g)) return ticks(-reach, reach, n);
  const by = [1, 2, 3, 4, 5].find((k) => reach / k <= n / 2) ?? Math.ceil((2 * reach) / n),
    out: Tick[] = [];
  for (let k = -Math.floor(reach / by); k * by <= reach; k++) {
    const v = k * by;
    out.push({ v, text: v === 0 ? "same" : v < 0 ? `1/${2 ** -v}` : `${2 ** v}\u00d7` });
  }
  return out.map((t) => ({ ...t, text: ({ "1/2": "\u00bd", "1/4": "\u00bc", "1/8": "\u215b" } as Record<string, string>)[t.text] ?? t.text }));
};
/** The marks a page keeps of so many that they lie over one another: one for each spot a dot would cover. */
function apart(pts: [number, number, number][], cell: number): [number, number, number][] {
  const seen = new Set<string>();
  return pts.filter(([x, y]) => {
    const k = `${Math.round(x / cell)},${Math.round(y / cell)}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
function reachOf(g: Graph, R: T[]): { X: number; Y: number } {
  return { X: Math.max(...R.map((r) => Math.abs(r.x)), far(g) * 1.5, 0.01) * 1.06, Y: Math.max(...R.map((r) => r.y), high(g) * 1.6) * 1.07 };
}
function draw(s: Scene, g: Graph): void {
  const R = rowsOf(g);
  if (!R.length) {
    s.h = 60;
    return;
  }
  const z = s.tag,
    big = s.phone ? 25 : 30,
    E = reachOf(g, R),
    H = R.filter((r) => r.hit),
    up = H.filter((r) => r.x > 0).length,
    down = H.length - up,
    sz = tickSize(s),
    T = ticks(0, E.Y, s.phone ? 3 : 4, true)
      .filter((t) => t.v >= 1)
      .map((t) => ({ v: t.v, text: odds(t.v) })),
    shorter = s.phone
      ? T.map((t) => ({
          ...t,
          text: t.text
            .replace(/ million$/, "m")
            .replace("a million", "1m")
            .replace(/ billion$/, "bn"),
        }))
      : T,
    left = Math.ceil(Math.max(...shorter.map((t) => s.m(t.text, sz, "r")))) + 12,
    right = s.w - EDGE;
  const headH = sz * LEAD,
    top = headH + 14 + big * LEAD + z * LEAD,
    foot = top + (s.phone ? 300 : 350),
    x = scale(-E.X, E.X, left, right),
    y = scale(0, E.Y, foot, top + 4),
    rad = Math.max(1.3, Math.min(3.2, 90 / Math.sqrt(R.length))) * (s.phone ? 0.85 : 1);
  leftAxis(s, y, shorter, left, right, g.name("y"), 0);
  const line1 = H.length ? "gx-axis gx-gap" : "gx-s-ink gx-gap",
    F = far(g),
    hy = y(high(g));
  s.line("ground", `M${r1(left)} ${r1(hy)}H${r1(right)}`, line1);
  if (F > 0) s.line("ground", `M${r1(x(-F))} ${r1(top + 4)}V${r1(foot)}M${r1(x(F))} ${r1(top + 4)}V${r1(foot)}`, line1);
  s.room.line([left, hy], [right, hy], 1, true);
  if (F > 0) for (const v of [x(-F), x(F)]) s.room.line([v, top + 4], [v, foot], 1, true);
  const at = (l: T[]) => l.map((r): [number, number, number] => [x(r.x), y(r.y), r.i]),
    quiet = apart(at(R.filter((r) => !r.hit)), s.phone ? 1.6 : 1.8),
    strong = at(H);
  s.marks(
    "marks",
    "soft",
    quiet.map(([a, b]) => [a, b]),
    rad,
    { halo: false },
  );
  s.marks(
    "finding",
    "strong",
    strong.map(([a, b]) => [a, b]),
    rad * 1.45,
    { halo: true },
  );
  for (const [a, b] of [...quiet, ...strong]) s.room.dot(a, b);
  // How many went each way, over the side they stand on.
  const side = (k: 0 | 1, n: number) => {
    const lines = [
      { text: number(n), size: big, weight: "f" as const, ...(k === (up >= down ? 1 : 0) && up + down ? {} : { tone: "muted" as const }) },
      { text: cap(way(g, k)), weight: "b" as const },
    ];
    s.write("finding", lines, k ? right : left, headH + 8, k ? "end" : "start");
  };
  side(0, down);
  side(1, up);
  const N = named(g, R).filter((r) => r.name),
    box = { x: left, y: top - 4, w: right - left, h: foot - top };
  for (const r of N.slice(0, s.phone ? 5 : NAMED))
    near(s, "finding", r.name, { x: x(r.x), y: y(r.y), r: rad * 1.45 }, box, {
      bold: new RegExp(`(?:^|\\W)${r.name.replace(/[^\w ]/g, ".")}(?:\\W|$)`).test(titleOf(g)),
      far: 46,
      prefer: [Math.sign(r.x), -0.4],
      max: 120,
    });
  s.h = footAxis(
    s,
    x,
    xTicks(g, E.X, s.phone ? 5 : 9),
    foot,
    left,
    right,
    /* An axis is never left unnamed, however few words a page has room for. */ g.brief ? "Change" : g.name("x"),
  );
  under(
    s,
    `The dashed lines: ${F > 0 ? `${fold(g) ? `${number(2 ** F, 2 ** F % 1 ? 1 : 0)} times as much or as little` : `${number(F, g.col("x")?.dp ?? 1)} either way`}, and ` : ""}a chance of 1 in ${number(Math.round(1 / set(g, "sure", 0.05)))}. The dark ones are past ${F > 0 ? "both" : "it"}.`,
    true,
  );
  const marks = [...strong, ...quiet.slice(0, 1500)],
    hot = new Set(H.map((r) => r.i));
  answers(
    s,
    volcano,
    g,
    marks.map(([a, b, k]): Mark => ({ x: a, y: b, k, shade: hot.has(k) ? "strong" : "soft" })),
    [...N.map((r) => r.i), ...H.map((r) => r.i)],
  );
}

const MOST = /\bmost(?:ly)?\b|\bmajority\b|\bmore (?:\w+ ){1,3}than\b/i;
export const volcano: Form = {
  id: "volcano",
  offers(t, m) {
    const f = find(t);
    if (!f) return [];
    const row = /gene/i.test(`${f.name?.name} ${t.rowName}`) ? "gene" : /protein/i.test(`${f.name?.name} ${t.rowName}`) ? "protein" : "one";
    void m;
    return [
      {
        form: "volcano",
        table: t.id,
        parts: { x: f.x.name, y: f.p.name, ...(f.name ? { name: f.name.name } : {}) },
        says: `every ${row} by how much it changed and how sure that is, those past both limits dark`,
      } satisfies Offer,
    ];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && find(t);
    return t && f && colOf(t, f.x.name)
      ? build(f, told, t, m)
      : { miss: "no change with its p for each row", ask: "Which columns have the size of each change and its p value?" };
  },
  facts(g) {
    const R = rowsOf(g),
      H = R.filter((r) => r.hit),
      up = H.filter((r) => r.x > 0).length,
      all = total(g),
      rows = many(g),
      out: Vouched[] = [
        { key: "hits", value: H.length, dp: 0, of: all, whole: "all", says: `${rows} changed passed both limits differed responded altered` },
        { key: "up", value: up, dp: 0, of: H.length, whole: "hits", says: `${rows} more up higher rose increased turned on ${way(g, 1)}` },
        {
          key: "down",
          value: H.length - up,
          dp: 0,
          of: H.length,
          whole: "hits",
          says: `${rows} less down lower fell decreased turned off ${way(g, 0)}`,
        },
        { key: "all", value: all, dp: 0, says: `${rows} tested measured in all` },
      ];
    if (all) out.push({ key: "hits%", value: (100 * H.length) / all, dp: 2, unit: "%", says: `of ${rows} changed` });
    if (H.length) out.push({ key: "up%", value: (100 * up) / H.length, dp: 1, unit: "%", says: `of those that changed went up more` });
    if (set(g, "far", 1) > 0) out.push({ key: "far", value: fold(g) ? 2 ** far(g) : far(g), dp: 2, says: "limit at least times fold change" });
    out.push({ key: "sure", value: set(g, "sure", 0.05), dp: 4, says: "limit p below" });
    for (const r of named(g, R))
      if (!out.some((q) => q.key === `x:${r.name}`))
        out.push({ key: `x:${r.name}`, value: fold(g) ? 2 ** Math.abs(r.x) : r.x, dp: 2, says: `times as much fold ${r.name}` });
    const N = Math.max(...H.map((r) => Math.abs(r.x)), 0);
    if (N) out.push({ key: "largest", value: fold(g) ? 2 ** N : N, dp: 1, says: "largest biggest change times" });
    return out;
  },
  draw,
  tile(s, g) {
    const R = rowsOf(g),
      H = s.tall ?? s.w * 0.75;
    s.h = H;
    if (!R.length) return;
    const E = reachOf(g, R),
      pad = 9,
      x = scale(-E.X, E.X, pad, s.w - pad),
      y = scale(0, E.Y, H - pad, pad),
      hot = new Set(R.filter((r) => r.hit).map((r) => r.i)),
      at = (l: T[], c: number) =>
        apart(
          l.map((r): [number, number, number] => [x(r.x), y(r.y), r.i]),
          c,
        ),
      q = at(
        R.filter((r) => !r.hit),
        3.4,
      ),
      h = at(
        R.filter((r) => r.hit),
        2,
      ),
      F = far(g);
    s.line(
      "ground",
      `M${pad} ${r1(y(high(g)))}H${r1(s.w - pad)}${F > 0 ? `M${r1(x(-F))} ${pad}V${r1(H - pad)}M${r1(x(F))} ${pad}V${r1(H - pad)}` : ""}`,
      h.length ? "gx-axis gx-gap" : "gx-s-ink gx-gap",
    );
    s.marks(
      "marks",
      "soft",
      q.map(([a, b]) => [a, b]),
      1.9,
      { halo: false },
    );
    s.marks(
      "finding",
      "strong",
      h.map(([a, b]) => [a, b]),
      h.length > 200 ? 2.4 : 3.4,
      { halo: h.length < 80 },
    );
    answers(
      s,
      volcano,
      g,
      [...h, ...q].slice(0, 900).map(([a, b, k]) => ({ x: a, y: b, k, shade: hot.has(k) ? ("strong" as const) : ("soft" as const) })),
      [...hot],
    );
  },
  count(g, short) {
    const n = total(g),
      H = rowsOf(g).filter((r) => r.hit).length,
      lim = set(g, "far", 1) > 0 ? "both dashed limits" : "the dashed limit";
    return short
      ? `One dot a ${one(g)}. ${H ? number(H) : "None"} of ${number(n)} passed ${lim}.`
      : `One dot a ${one(g)}. ${H ? `The dark ones, ${number(H)} of ${number(n)}, passed` : `None of the ${number(n)} passed`} ${lim}.`;
  },
  speak(g) {
    const R = rowsOf(g),
      H = R.filter((r) => r.hit),
      up = H.filter((r) => r.x > 0).length;
    return `${number(H.length)} of ${number(total(g))} ${many(g)} passed both limits: ${number(up)} ${way(g, 1)} and ${number(H.length - up)} ${way(g, 0)}.${
      named(g, R).length
        ? ` Among them: ${named(g, R)
            .map((r) => `${r.name}, ${moved(g, r.x)}`)
            .join("; ")}.`
        : ""
    }`;
  },
  table(g) {
    const R = rowsOf(g),
      H = R.filter((r) => r.hit).sort((a, b) => b.y - a.y),
      up = H.filter((r) => r.x > 0).length,
      list = [...new Set([...named(g, R), ...H])].slice(0, 50);
    return {
      heads: [cap(one(g)), "Change", "Chance"],
      rows: [
        [`All ${many(g)}`, number(total(g)), ""],
        [cap(way(g, 1)), number(up), "past both limits"],
        [cap(way(g, 0)), number(H.length - up), "past both limits"],
        ...list.map((r) => [r.name || "No name", moved(g, r.x), oddsSaid(r.y)]),
      ],
    };
  },
  press(g, k) {
    const r = rowsOf(g).find((q) => q.i === k)!,
      shade: Shade = r.hit ? "strong" : "soft";
    return {
      title: r.name || cap(one(g)),
      rows: [
        { shade, text: fold(g) && Math.abs(r.x) < 0.05 ? "Hardly changed" : cap(moved(g, r.x)) },
        { text: cap(oddsSaid(r.y)) },
        ...(r.hit ? [] : [{ text: "Not past both limits" }]),
      ],
    };
  },
  own(g) {
    const R = rowsOf(g),
      H = R.filter((r) => r.hit).length;
    return H
      ? `${number(H)} of ${number(total(g))} ${many(g)} changed beyond both limits`
      : `None of the ${number(total(g))} ${many(g)} changed beyond both limits`;
  },
  means(g, a): Fault[] {
    const R = rowsOf(g),
      H = R.filter((r) => r.hit),
      up = H.filter((r) => r.x > 0).length,
      t = a.title ?? titleOf(g),
      down = H.length - up;
    if (R.length < 40)
      return [{ rule: "M7", what: "too few tests for this picture", ask: "Which file has every test, with its change and its p value?" }];
    if (g.r.origin === "code") return t === volcano.own(g) ? [] : [{ rule: "M11", what: "the rows have changed since this title was worked out" }];
    const bad = (what: string): Fault[] => [{ rule: "M11", what }];
    if (/^(?:no|none|not one)\b|\bno (?:gene|protein|\w+) (?:changed|passed|differed)\b/i.test(t) && H.length)
      return bad(`the title says none changed and ${H.length} did`);
    if (MOST.test(t) && /\b(?:down|off|fell|less|lower)\b/i.test(t) && !/\b(?:up|on|rose|higher|more (?:genes|proteins))\b/i.test(t) && down <= up)
      return bad("most didn't go down");
    if (MOST.test(t) && /\b(?:up|on|rose|higher)\b/i.test(t) && !/\b(?:down|off|fell|lower)\b/i.test(t) && up <= down)
      return bad("most didn't go up");
    const own1 = named(g, R, t).filter((r) => up0(`(?:^|\\W)${r.name.replace(/[^\w ]/g, ".")}(?:\\W|$)`).test(t)),
      miss = own1.find((r) => !r.hit);
    if (miss && !/\b(?:no|not|didn't|unchanged|same|barely|hardly)\b/i.test(t)) return bad(`${miss.name} isn't past both limits`);
    return [];
  },
};
