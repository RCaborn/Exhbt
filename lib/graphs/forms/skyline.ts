import {
  answers,
  cap,
  EDGE,
  finish,
  footAxis,
  groups,
  headed,
  has,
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
  ticks,
  tickSize,
  titleOf,
  under,
  word,
} from "./kit";
import { gives, oneIn, plainly, rx, says, sentences, tiny, wrote } from "./cloud-kit";
import type { Col } from "../table";
import type { Line } from "@/components/graphs/draw/scene";
import type { Fault, Form, Graph, Mark, Material, Scene, Table, Told, Vouched } from "./types";

/**
 * Hundreds or thousands of tests, each at its own place along something: markers along chromosomes. Every one is a dot, higher the less chance alone would
 * give it, with the line the write-up set and those over it dark. Each stretch stands beside the last at its own length.
 *
 * On the recipe: `line` is how high the line stands (in tens: 5.08 is 1 in 120,000), `lod` that the height is a LOD score, `rest` how many of the lowest aren't
 * drawn (every count is of them all), `along` what a stretch is called and `unit` what its places are measured in.
 */
type T = { i: number; on: number; x: number; y: number; hit: boolean };
const KEEP = 4400,
  STRETCH = /^(?:chr(?:om(?:osome)?)?s?|#?chrom|scaffold|contig|linkage[\s_-]?group|lg|gene|exon|arm|segment|region)\b/i,
  AT =
    /^(?:bp|ps|(?:snp|chr\w*|physical|genomic)\s?pos(?:ition)?|pos(?:ition)?|start|base[\s_-]?pairs?|mb|kb|cm|centimorgans?|location|loc|midpoint|mapinfo|coord\w*|distance)\b/i,
  P = /^(?:p|p[\s._-]?val(?:ue)?s?|pvalue|p_?wald|p_?lrt|p_?score|p\.?value.*|raw p.*)$/i,
  LOGP = /[-\u2212]\s?log\s?_?\(?10\)?|neg\w*[\s_]?log|minus log|^log10p$|^mlog10p$/i,
  LOD = /^lod\b/i;
const headOf = (c: Col) => squash(c.name.replace(/[_.]+/g, " "));
type Found = { on?: Col; at: Col; p: Col; way: "p" | "log" | "lod"; name?: Col; effect?: Col };
const pOf = (f: Found, i: number): number => {
  const raw = plainly(squash(f.p.raw[i] ?? ""))
      .replace(/^[<\u2264~]\s?/, "")
      .replace(/\s?[x\u00d7*]\s?10\s?\^?\s?/i, "e"),
    v = raw ? Number(raw) : NaN;
  if (!Number.isFinite(v)) return NaN;
  return f.way === "p" ? (v > 0 && v <= 1 ? -Math.log10(v) : v === 0 ? Infinity : NaN) : v >= 0 ? v : NaN;
};
function find(t: Table): Found | null {
  if (t.n < 150 || t.made) return null;
  const C = t.cols.filter((c) => !c.made),
    p = C.find((c) => LOGP.test(c.name)) ?? C.find((c) => LOD.test(headOf(c))) ?? C.find((c) => P.test(headOf(c)) || P.test(c.name));
  if (!p) return null;
  const nums = numbers(t).filter((c) => c !== p),
    on = C.find((c) => c !== p && STRETCH.test(headOf(c)) && !AT.test(headOf(c)) && new Set(c.raw.filter(Boolean)).size <= 40),
    // Windows of one width start at the same places on every chromosome, so a place is told apart with its stretch.
    at = nums.find((c) => c !== on && AT.test(headOf(c)) && new Set(c.raw.map((r, i) => `${on?.raw[i] ?? ""}|${r}`)).size > t.n * 0.2);
  if (!at) return null;
  // A place along nothing named is a place all the same, but only where the tests are of a genome's.
  if (!on && !/\b(?:bp|Bp|BP|[Mm]b|[Kk]b|cM)\b/.test(`${headOf(at)} ${at.unit ?? ""}`)) return null;
  const f: Found = { ...(on ? { on } : {}), at, p, way: LOGP.test(p.name) ? "log" : LOD.test(headOf(p)) ? "lod" : "p" },
    got = kept(t).filter((i) => !Number.isNaN(pOf(f, i)) && has(at, i)).length;
  if (got < 150 || got < t.n * 0.5) return null;
  const name = C.find((c) => c !== on && c !== at && c !== p && new Set(c.raw).size > t.n * 0.7 && c.raw.some((r) => /[a-z]/i.test(r))),
    effect = headed(nums, /\b(?:effect|beta|slope|coef\w*|difference|change)\b/i, [at]);
  return { ...f, ...(name ? { name } : {}), ...(effect ? { effect } : {}) };
}
/** The line the write-up set, as tens: the number beside its own word for it, or the usual 0.05 shared between the tests where that is what it says. Of two, the one whose count the write-up gives. */
function lineOf(t: string, Y: number[], way: Found["way"]): number | null {
  const near1: number[] = [],
    W = /\b(?:threshold|cut-?off|bonferroni|genome[- ]?wide|strict\w*|significan\w+|line|limit|correct\w*)\b/i;
  for (const s of sentences(plainly(t))) {
    const w = W.exec(s);
    if (!w) continue;
    if (way !== "lod")
      for (const q of tiny(s)) {
        // "strongest at p = 6.7e-14" is one test's own chance and no line.
        const own =
          /\bp(?:[- ]?value)?s?\s?(?:=|of)\s?$/i.test(s.slice(0, q.at)) &&
          !/\b(?:threshold|cut-?off|line|limit|below|under|level)\b/i.test(s.slice(Math.max(0, q.at - 60), q.at));
        if (!own && q.v < 0.02) near1.push(-Math.log10(q.v));
      }
    const l = /-\s?log\s?_?\(?10\)?\s?\(?p?\)?[^\d.]{0,24}(\d+(?:\.\d+)?)/i.exec(s);
    if (l && way !== "lod") near1.push(Number(l[1]));
    const d = way === "lod" ? /\blod\b[^\d.]{0,40}(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s?lod\b/i.exec(s) : null;
    if (d) near1.push(Number(d[1] ?? d[2]));
  }
  // "One counts when p is below 1e-5", with none of the usual words for a line.
  if (way !== "lod" && !near1.length)
    for (const s of sentences(plainly(t))) {
      const l =
        /-\s?log\s?_?\(?10\)?\s?\(?p?\)?\s(?:\w+\s){0,3}?(?:above|over|exceed\w*|greater than|more than|at least|past|>=?|\u2265)\s?(\d+(?:\.\d+)?)/i.exec(
          s,
        );
      if (l) near1.push(Number(l[1]));
      for (const q of tiny(s))
        if (q.v < 0.02 && /\bp\b[^.;,]{0,24}(?:below|under|less than|smaller than|<=?|\u2264)\s?$/i.test(s.slice(0, q.at)))
          near1.push(-Math.log10(q.v));
    }
  if (way !== "lod" && /\bbonferroni\b/i.test(t)) near1.push(-Math.log10(0.05 / Y.length));
  const over = (l: number) => Y.filter((y) => y >= l - 1e-9).length,
    ok = near1.filter((l) => l > 1 && Number.isFinite(l));
  return ok.find((l) => over(l) > 1 && gives(t, over(l))) ?? ok[0] ?? null;
}
const lod = (g: Graph) => set(g, "lod", false),
  line = (g: Graph) => set(g, "line", 5),
  one = (g: Graph) => g.r.names.row ?? "marker",
  many = (g: Graph) => g.r.names.rows ?? "markers",
  along = (g: Graph) => set(g, "along", ""),
  stretch = (g: Graph, k: number) => {
    const l = g.col("on")?.levels?.[k] ?? "";
    return !along(g) ? "" : new RegExp(`^${rx(along(g))}`, "i").test(l) ? low(l) : `${along(g)} ${l}`;
  };
const ALL = new WeakMap<Graph, T[]>();
function rowsOf(g: Graph): T[] {
  const had = ALL.get(g);
  if (had) return had;
  const X = g.val("x"),
    Y = g.val("y"),
    K = g.col("on")?.v,
    out = X.flatMap((x, i): T[] => {
      const y = Y[i];
      return x === null || y === null || y === undefined ? [] : [{ i, on: K?.[i] ?? 0, x, y, hit: y >= line(g) - 1e-9 }];
    });
  ALL.set(g, out);
  return out;
}
const total = (g: Graph) => rowsOf(g).length + set(g, "rest", 0),
  hitsOf = (g: Graph) => rowsOf(g).filter((r) => r.hit),
  high = (l: T[]): T | undefined => l.reduce<T | undefined>((a, b) => (!a || b.y > a.y ? b : a), undefined);
/** The stretches with something over the line, the fullest first. */
const full = (g: Graph): { k: number; hits: T[]; top: T }[] => {
  const by = new Map<number, T[]>();
  for (const r of hitsOf(g)) by.set(r.on, [...(by.get(r.on) ?? []), r]);
  return [...by].map(([k, hits]) => ({ k, hits, top: high(hits)! })).sort((a, b) => b.hits.length - a.hits.length || b.top.y - a.top.y);
};
const chance = (g: Graph, y: number): string => (lod(g) ? `LOD ${number(y, 1)}` : oneIn(y));

function build(f: Found, told: Told, t: Table, m: Material) {
  const text = wrote(m),
    unit =
      /\bmb\b/i.test(headOf(f.at)) || f.at.unit === "Mb"
        ? "Mb"
        : /\bkb\b/i.test(headOf(f.at))
          ? "kb"
          : /\bcm\b|morgan/i.test(headOf(f.at))
            ? "cM"
            : /\bbp\b|\bbase|^start|mapinfo/i.test(headOf(f.at)) || Math.max(...f.at.num!.filter(Number.isFinite)) > 1e5
              ? "bp"
              : (f.at.unit ?? ""),
    big = unit === "bp" ? 1e6 : 1;
  const all = kept(t).flatMap((i) => {
      const y = pOf(f, i),
        on = f.on ? squash(f.on.raw[i] ?? "") : "all";
      return Number.isNaN(y) || !has(f.at, i) || !on ? [] : [{ i, y, on, x: f.at.num![i]! / big }];
    }),
    gone = kept(t).length - all.length,
    Y = all.map((q) => q.y).filter(Number.isFinite),
    top = Math.max(...Y),
    L = lineOf(text, Y, f.way);
  for (const q of all) if (!Number.isFinite(q.y)) q.y = top;
  if (L === null)
    return {
      miss: "no line over which a test counts",
      ask: "How unlikely did a result have to be before you counted it? Give the p value you used as your line.",
    };
  // Below 1 in 10 they lie over one another by the hundred. Some of those are left off a long file, and every count is still of them all.
  const lowest = all.filter((q) => q.y < Math.min(1, L * 0.5)),
    spare = Math.min(lowest.length, Math.max(0, all.length - KEEP)),
    off = new Set(Array.from({ length: spare }, (_, k) => lowest[Math.floor((k * lowest.length) / spare)]!)),
    keep = all.filter((q) => !off.has(q)),
    order = [...new Set(all.map((q) => q.on))].sort((a, b) => a.localeCompare(b, "en", { numeric: true })),
    best = new Set([...keep].sort((a, b) => b.y - a.y).slice(0, Math.max(60, keep.filter((q) => q.y >= L).length + 10)));
  // Rounded, each still stands on its own side of the line.
  const round = (y: number) =>
      y >= L
        ? Math.max(Math.round(y * 100) / 100, Math.ceil(L * 100 - 1e-6) / 100)
        : Math.min(Math.round(y * 100) / 100, (Math.ceil(L * 100 - 1e-6) - 1) / 100),
    words = `${told.title} ${text}`.toLowerCase(),
    row =
      ["marker", "snp", "variant", "cpg site", "probe", "locus", "window", "gene"]
        .map((w) => ({ w, n: words.split(new RegExp(`\\b${w}s?\\b`)).length - 1 }))
        .sort((a, b) => b.n - a.n)
        .find((q) => q.n > 0)?.w ?? "marker",
    called = row === "snp" ? "SNP" : row === "cpg site" ? "CpG site" : row,
    along1 = f.on
      ? /^(?:chr|#?chrom)/i.test(headOf(f.on))
        ? "chromosome"
        : /^lg\b|^linkage/i.test(headOf(f.on))
          ? "linkage group"
          : low(headOf(f.on))
      : "",
    dp = unit === "bp" || unit === "Mb" ? 2 : Math.min(2, f.at.dp);
  return finish(
    skyline,
    {
      t,
      y: ["y"],
      by: "on",
      names: {
        name: cap(called),
        on: cap(along1 || "place"),
        x: "Place",
        y: f.way === "lod" ? "LOD score" : "How rarely chance alone gives it",
        ...(f.effect ? { e: cap(low(f.effect.say ?? headOf(f.effect))) } : {}),
        row: called,
        rows: plural(called, 2),
      },
      data: {
        rows: keep.length,
        cols: [
          groups(
            "on",
            keep.map((q) => q.on.replace(/^chr(?:omosome)?[\s_]?/i, "")),
            order.map((o) => o.replace(/^chr(?:omosome)?[\s_]?/i, "")),
          ),
          made(
            "x",
            keep.map((q) => q.x),
            dp,
            unit === "bp" ? "Mb" : unit || undefined,
          ),
          made(
            "y",
            keep.map((q) => round(q.y)),
            2,
          ),
          ...(f.name
            ? [
                groups(
                  "name",
                  keep.map((q) => (best.has(q) ? squash(f.name!.raw[q.i] ?? "") || null : null)),
                ),
              ]
            : []),
          ...(f.effect
            ? [
                made(
                  "e",
                  keep.map((q) => (best.has(q) && has(f.effect!, q.i) ? f.effect!.num![q.i]! : null)),
                  Math.min(3, f.effect.dp),
                  f.effect.unit,
                ),
              ]
            : []),
        ],
      },
      set: {
        line: Math.ceil(L * 100 - 1e-6) / 100,
        ...(f.way === "lod" ? { lod: true } : {}),
        ...(along1 ? { along: along1 } : {}),
        ...(spare ? { rest: spare } : {}),
      },
      notes: [
        ...(spare
          ? [`${number(spare, 0)} of the lowest ${plural(called, 2)} aren't drawn, because they would lie over the others. They are counted.`]
          : []),
        ...(gone ? [`${gone === 1 ? "One" : number(gone, 0)} ${plural(called, gone)} ${gone === 1 ? "has" : "have"} no result in the file.`] : []),
      ],
    },
    { ...told, rowIs: called, rowsAre: plural(called, 2), strong: [] },
    text,
  );
}

/* ---------------- drawing ---------------- */

type Lay = { x: (r: T) => number; y: (v: number) => number; ends: [number, number][] };
/** The stretches one beside the next, each as long as its last place, with a little page between. */
function lay(g: Graph, left: number, right: number, top: number, foot: number, gap: number): Lay {
  const R = rowsOf(g),
    n = Math.max(1, g.col("on")?.levels?.length ?? 1),
    lo = Array<number>(n).fill(n > 1 ? 0 : Infinity),
    hi = Array<number>(n).fill(0);
  for (const r of R) {
    hi[r.on] = Math.max(hi[r.on]!, r.x);
    if (n === 1) lo[0] = Math.min(lo[0]!, r.x);
  }
  if (!Number.isFinite(lo[0]!)) lo[0] = 0;
  const live = hi.filter((h) => h > 0).length || 1,
    sum = hi.reduce((a, h, k) => a + Math.max(0, h - lo[k]!), 0) || 1,
    k = (right - left - gap * (live - 1)) / sum;
  let at = left;
  const ends = hi.map((h, j): [number, number] => {
    const w = Math.max(0, h - lo[j]!) * k,
      e: [number, number] = [at, at + w];
    if (h > 0) at += w + gap;
    return e;
  });
  const y = scale(0, Math.max(...R.map((r) => r.y), line(g) * 1.35) * 1.05, foot, top);
  return { ends, x: (r) => ends[r.on]![0] + (r.x - lo[r.on]!) * k, y };
}
/** One dot for each spot that a dot would cover. */
function thin(pts: [number, number, T][], cell: number): [number, number, T][] {
  const seen = new Set<string>();
  return pts.filter(([x, y]) => {
    const k = `${Math.round(x / cell)},${Math.round(y / cell)}`;
    return seen.has(k) ? false : (seen.add(k), true);
  });
}
function cloud(s: Scene, g: Graph, L: Lay, cell: number, rad: number, big: number): { quiet: [number, number, T][]; dark: [number, number, T][] } {
  const R = rowsOf(g),
    hot = new Set(full(g).map((q) => q.k)),
    at = (l: T[]) => l.map((r): [number, number, T] => [L.x(r), L.y(r.y), r]),
    dark = at(R.filter((r) => r.hit)),
    rest = R.filter((r) => !r.hit),
    soft = thin(at(rest.filter((r) => hot.has(r.on))), cell),
    grey = thin(at(rest.filter((r) => !hot.has(r.on))), cell),
    xy = (l: [number, number, T][]) => l.map(([x, y]): [number, number] => [x, y]);
  s.marks("marks", "quiet", xy(grey), rad, { halo: false });
  s.marks("marks", "soft", xy(soft), rad, { halo: false });
  s.marks("finding", "strong", xy(dark), big, { halo: true });
  return { quiet: [...soft, ...grey], dark };
}
function draw(s: Scene, g: Graph): void {
  const R = rowsOf(g);
  if (!R.length) {
    s.h = 60;
    return;
  }
  const sz = tickSize(s),
    F = full(g),
    top = sz * LEAD * (s.phone ? 2 : 1) + 12,
    foot = top + (s.phone ? 270 : 330),
    peak = Math.max(...R.map((r) => r.y), line(g) * 1.35),
    T = ticks(0, peak, s.phone ? 4 : 5, true)
      .filter((q) => q.v >= 1)
      .map((q) => ({ v: q.v, text: lod(g) ? q.text : oneIn(q.v, s.phone) })),
    left = Math.ceil(Math.max(...T.map((q) => s.m(q.text, sz, "r")))) + 14,
    right = s.w - EDGE,
    n = g.col("on")?.levels?.length ?? 1,
    L = lay(g, left, right, top, foot, n > 12 ? 3 : s.phone ? 5 : 9),
    rad = R.length > 2500 ? 1.5 : R.length > 900 ? 1.9 : 2.4;
  leftAxis(s, L.y as never, T, left, right, g.name("y"), 0, { grid: true });
  s.line("guides", `M${r1(left)} ${r1(L.y(line(g)))}H${r1(right)}`, "gx-guide");
  const { quiet, dark } = cloud(s, g, L, s.phone ? 1.4 : 1.5, s.phone ? rad * 0.8 : rad, s.phone ? 2.8 : 3.4);
  for (const [x, y] of dark) s.room.dot(x, y, 1);
  for (const [x, y] of quiet) if (y < foot - (foot - top) * 0.1) s.room.dot(x, y);
  s.room.line([left, L.y(line(g))], [right, L.y(line(g))], 1, true);
  // The marks that passed on one stretch are one column: no words of another stretch stand in it.
  for (const q of F) {
    const X = q.hits.map((r) => L.x(r)),
      from = L.y(q.top.y) - 4;
    s.room.hold({ x: Math.min(...X) - 4, y: from, w: Math.max(...X) - Math.min(...X) + 8, h: L.y(line(g)) - from }, "mark");
  }
  const box = { x: left + 2, y: top - 6, w: right - left - 2, h: L.y(line(g)) - top + 2 },
    named = F.filter((q) => says(titleOf(g), stretch(g, q.k)) || /\d/.test(titleOf(g))),
    tell = (named.length ? F : F).slice(0, n > 12 ? 3 : 4);
  for (const q of tell) {
    const to = { x: L.x(q.top), y: L.y(q.top.y), r: 5 },
      size = s.phone ? 21 : 25,
      big: Line = { text: number(q.hits.length, 0), size, weight: "f" },
      full1 = along(g) ? `on ${stretch(g, q.k)}` : many(g),
      whole: Line[] = [big, { text: full1 }];
    // The words are never broken between "chromosome" and its number.
    s.callout(
      "finding",
      [
        whole,
        [
          big,
          ...full1
            .replace(/^on /, "on\n")
            .split("\n")
            .map((text) => ({ text })),
        ],
      ],
      to,
      box,
      { far: 80, prefer: [s.phone || right - to.x > s.size(whole).w + 16 ? 1 : -1, 0.2], only: true },
    );
  }
  const ly = L.y(line(g));
  s.lineName(
    `${s.phone || g.brief ? "The line" : "The line to pass"}, ${chance(g, line(g))}`,
    [
      [left + (right - left) * 0.25, ly],
      [left + (right - left) * 0.5, ly],
      [left + (right - left) * 0.75, ly],
      [right, ly],
    ],
    { x: left, y: top - 4, w: right - left, h: foot - top },
    4,
  );
  if (along(g)) {
    const hot = new Set(F.map((q) => q.k)),
      put: [number, number][] = [];
    for (const [a, b] of L.ends) if (b > a) s.line("ground", `M${r1(a)} ${r1(foot + 7)}H${r1(b)}`, "gx-tick");
    // The stretches the finding is about have their names first, and the others wherever there is still room beside them.
    for (const [k, [a, b]] of [...L.ends.entries()].sort(([p], [q]) => Number(hot.has(q)) - Number(hot.has(p)) || p - q)) {
      if (b <= a) continue;
      const t = g.col("on")!.levels![k]!,
        w = s.m(t, sz, hot.has(k) ? "b" : "r"),
        c = (a + b) / 2;
      if (put.some(([from, to]) => c - w / 2 < to + 4 && c + w / 2 > from - 4)) continue;
      s.write(
        "ground",
        [{ text: t, size: sz, tick: true, ...(hot.has(k) ? { weight: "b" as const } : { tone: "muted" as const }) }],
        c,
        foot + 12,
        "middle",
      );
      put.push([c - w / 2, c + w / 2]);
    }
    s.h = foot + 12 + sz * LEAD;
    s.write("ground", [{ text: g.brief ? cap(along(g)) : `${cap(along(g))}, end to end`, size: sz, tone: "muted" }], right, s.h, "end");
    s.h += sz * LEAD;
  } else {
    const X = R.map((r) => r.x),
      ax = scale(Math.min(...X), Math.max(...X), left, right),
      T1 = ticks(Math.min(...X), Math.max(...X), s.phone ? 3 : 6);
    s.h = footAxis(
      s,
      ax,
      T1.map((q, i) => (i === T1.length - 1 ? { ...q, text: `${q.text} ${g.col("x")?.unit ?? ""}`.trim() } : q)),
      foot,
      left,
      right,
      "Place along it",
    );
  }
  under(
    s,
    `The line is where the write-up drew it: ${lod(g) ? `a LOD score of ${number(line(g), 1)}` : `chance alone would give a result that strong ${oneIn(line(g))} times`}.`.replace(
      /1 in (\S+(?: \w+)?) times/,
      "1 time in $1",
    ),
    true,
  );
  const marks = [...dark, ...quiet.sort((a, b) => a[1] - b[1]).slice(0, 1200)];
  answers(
    s,
    skyline,
    g,
    marks.map(([x, y, r]): Mark => ({ x, y, k: r.i, shade: r.hit ? "strong" : F.some((q) => q.k === r.on) ? "soft" : "quiet" })),
    [...F.map((q) => q.top.i), ...dark.map((q) => q[2].i)],
  );
}

const NONE = /\b(?:no|none|not one|nothing|never)\b/i;
/** How far a gene went up or down, by its heading. A genome's own tests give a beta or an odds ratio. */
const CHANGE = /\blog\W?2?\W?(?:fc|fold)|\bfold[\s_-]?change\b|\blfc\b/i,
  PLACED = /\b(?:chromosomes?|genome[\s-]?wide|locus|loci|QTLs?|linkage|scaffolds?|contigs?|SNPs?|markers?)\b/i,
  /* "Far more switched on than off", over dots that say how sure each is and not which way it went */
  WAYS =
    /\b(?:on|up|gained|rose|higher)\b(?:\s[\w-]+){0,4}\s(?:than|and|as)\s(?:\w+\s)?(?:off|down|lost|fell|lower)\b|\b(?:off|down|lost|fell|lower)\b(?:\s[\w-]+){0,4}\s(?:than|and|as)\s(?:\w+\s)?(?:on|up|gained|rose|higher)\b/i;
export const skyline: Form = {
  id: "skyline",
  offers(t, m) {
    const f = find(t);
    if (
      !f ||
      // Genes by how far they went up or down are kept with their places too. That is this picture only where the write-up is about places.
      (t.cols.some((c) => !c.made && CHANGE.test(c.name)) && !PLACED.test(wrote(m))) ||
      lineOf(
        wrote(m),
        kept(t)
          .map((i) => pOf(f, i))
          .filter(Number.isFinite),
        f.way,
      ) === null
    )
      return [];
    const on = f.on ? (/^(?:chr|#?chrom)/i.test(headOf(f.on)) ? "the chromosomes" : `each ${low(headOf(f.on))}`) : "its place";
    return [
      {
        form: "skyline",
        table: t.id,
        parts: { ...(f.on ? { on: f.on.name } : {}), x: f.at.name, y: f.p.name, ...(f.name ? { name: f.name.name } : {}) },
        says: `every test along ${on}, higher the less it could be chance, those past the line dark`,
      },
    ];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && find(t);
    return t && f
      ? build(f, told, t, m)
      : { miss: "no tests with a place and a p value", ask: "Which columns have the place of each test and its p value?" };
  },
  facts(g) {
    const R = rowsOf(g),
      F = full(g),
      H = hitsOf(g),
      out: Vouched[] = [
        {
          key: "hits",
          value: H.length,
          dp: 0,
          of: total(g),
          whole: "all",
          says: `${many(g)} pass passed over the line linked significant threshold hits in all`,
        },
        ...F.map((q) => ({
          key: `on:${g.col("on")?.levels?.[q.k] ?? ""}`,
          value: q.hits.length,
          dp: 0,
          of: H.length,
          whole: "hits",
          says: `${many(g)} on ${stretch(g, q.k)} passed`,
        })),
        { key: "all", value: total(g), dp: 0, says: `${many(g)} tested in all tests` },
        { key: "places", value: F.length, dp: 0, says: `${along(g) || "place"}s with ${many(g)} that passed places peaks` },
      ];
    for (const q of F) {
      const nm = word(g, "name", q.top.i);
      out.push({
        key: `at:${g.col("on")?.levels?.[q.k] ?? ""}`,
        value: q.top.x,
        dp: g.col("x")?.dp ?? 0,
        unit: g.col("x")?.unit,
        says: `strongest ${one(g)} place on ${stretch(g, q.k)} ${nm} position`,
      });
      const e = g.val("e")[q.top.i];
      if (e !== null && e !== undefined)
        out.push({
          key: `e:${g.col("on")?.levels?.[q.k] ?? ""}`,
          value: e,
          dp: g.col("e")?.dp ?? 0,
          unit: g.col("e")?.unit,
          says: `effect of the strongest ${one(g)} on ${stretch(g, q.k)} ${nm} ${low(g.name("e"))}`,
        });
    }
    if (lod(g) && R.length) out.push({ key: "top", value: Math.max(...R.map((r) => r.y)), dp: 1, says: "highest LOD score peak" });
    // The names of the stretches are no numbers: "chromosomes 4 and 5".
    return out;
  },
  draw,
  tile(s, g) {
    s.h = s.tall ?? s.w * 0.75;
    if (!rowsOf(g).length) return;
    const L = lay(g, 9, s.w - 9, 12, s.h - 9, 5);
    s.line("guides", `M9 ${r1(L.y(line(g)))}H${r1(s.w - 9)}`, "gx-guide");
    const { quiet, dark } = cloud(s, g, L, 3, 1.7, 3.6);
    answers(
      s,
      skyline,
      g,
      [...dark, ...quiet].slice(0, 700).map(([x, y, r]) => ({ x, y, k: r.i, shade: r.hit ? ("strong" as const) : ("soft" as const) })),
      dark.map((q) => q[2].i),
    );
  },
  count(g, short) {
    const n = hitsOf(g).length,
      s1 = `${n ? number(n, 0) : "None"} of ${number(total(g), 0)} passed the line.`;
    return short
      ? `${n ? number(n, 0) : "None"} of ${number(total(g), 0)} ${many(g)} passed the line.`
      : `One dot for each ${one(g)}, higher the less it could be chance. ${s1}`;
  },
  speak(g) {
    const F = full(g);
    return `${number(hitsOf(g).length, 0)} of ${number(total(g), 0)} ${many(g)} passed the line of ${chance(g, line(g))}${F.length && along(g) ? `: ${F.map((q) => `${number(q.hits.length, 0)} on ${stretch(g, q.k)}`).join(", ")}` : ""}.${F[0] ? ` The strongest stands at ${number(F.reduce((a, b) => (b.top.y > a.top.y ? b : a)).top.x, g.col("x")?.dp ?? 0)} ${g.col("x")?.unit ?? ""}${along(g) ? ` on ${stretch(g, F.reduce((a, b) => (b.top.y > a.top.y ? b : a)).k)}` : ""}, a chance of ${chance(g, F.reduce((a, b) => (b.top.y > a.top.y ? b : a)).top.y)}.` : ""}`.replace(
      "a chance of LOD",
      "LOD",
    );
  },
  table(g) {
    const H = [...hitsOf(g)].sort((a, b) => b.y - a.y).slice(0, 50),
      e = !!g.col("e");
    const row = (r: T) => [
      word(g, "name", r.i) || cap(one(g)),
      along(g) ? (g.col("on")?.levels?.[r.on] ?? "") : "",
      `${number(r.x, g.col("x")?.dp ?? 0)} ${g.col("x")?.unit ?? ""}`.trim(),
      chance(g, r.y),
      ...(e ? [g.print("e", r.i)] : []),
    ];
    const pad = (l: string[]) => [...l, ...Array.from({ length: (e ? 5 : 4) - l.length }, () => "")];
    return {
      heads: [cap(one(g)), g.name("on"), "Place", lod(g) ? "LOD score" : "Chance alone gives it", ...(e ? [g.name("e")] : [])],
      rows: [
        pad([`All ${many(g)}`, "", "", number(total(g), 0)]),
        pad(["The line", "", "", chance(g, line(g))]),
        pad(["Passed", "", "", number(hitsOf(g).length, 0)]),
        ...full(g).map((q) =>
          pad([`Passed${along(g) ? ` on ${stretch(g, q.k)}` : ""}`, g.col("on")?.levels?.[q.k] ?? "", "", number(q.hits.length, 0)]),
        ),
        ...H.map(row),
      ],
    };
  },
  press(g, k) {
    const r = rowsOf(g).find((q) => q.i === k)!,
      place = `${along(g) ? `${cap(stretch(g, r.on))}, ` : ""}${number(r.x, g.col("x")?.dp ?? 0)} ${g.col("x")?.unit ?? ""}`.trim(),
      nm = word(g, "name", k),
      e = g.val("e")[k];
    return {
      title: nm || place,
      rows: [
        ...(nm ? [{ text: place }] : []),
        {
          shade: r.hit ? ("strong" as const) : ("soft" as const),
          text: lod(g) ? chance(g, r.y) : `Chance alone gives this ${oneIn(r.y).replace(/^1 in/, "1 time in").replace("even", "often")}`,
        },
        ...(e !== null && e !== undefined ? [{ text: `${g.name("e")} ${e > 0 ? "+" : ""}${g.print("e", k)}` }] : []),
        ...(r.hit ? [] : [{ text: "Doesn't pass the line" }]),
      ],
    };
  },
  own(g) {
    const F = full(g),
      n = hitsOf(g).length,
      most = F.length > 1 && F[0]!.hits.length > F[1]!.hits.length && along(g);
    return n
      ? `${number(n, 0)} of ${number(total(g), 0)} ${many(g)} passed the line${most ? `, ${number(F[0]!.hits.length, 0)} of them on one ${along(g)}` : ""}`
      : `None of the ${number(total(g), 0)} ${many(g)} passed the line`;
  },
  means(g, a): Fault[] {
    const t = a.title ?? titleOf(g),
      F = full(g),
      bad = (what: string): Fault[] => [{ rule: "M11", what }];
    if (rowsOf(g).length < 100)
      return [{ rule: "M7", what: "too few tests for this picture", ask: "Which file has every test, with its place and its p value?" }];
    if (g.r.origin === "code") return [];
    if (WAYS.test(t)) return bad("the picture shows how sure each one is, and not which way it went");
    if (
      NONE.test(t) &&
      !/\bnot\b/i.test(t) &&
      F.length &&
      (/\b(?:no|none|nothing|not one)\b (?:\w+ ){0,3}(?:pass|link|signific|stood|reach|survive)/i.test(t) ||
        // "No SNPs went with height" is about all of them, where "No SNPs on chromosome 1" is about some.
        (new RegExp(`^(?:no|none of the|not one)\\s(?:\\w+\\s)?(?:${rx(many(g))}|${rx(one(g))})\\s(?!on\\b|in\\b|outside\\b|beyond\\b)`, "i").test(
          t,
        ) &&
          !/\b(?:except|apart|beyond|outside|other)\b/i.test(t)))
    )
      return bad(`the title says none passed and ${hitsOf(g).length} did`);
    const L = g.col("on")?.levels ?? [],
      said = L.map((_, k) => k).filter(
        (k) => along(g) && new RegExp(`\\b${rx(along(g))}s?\\s(?:(?:\\w+,?\\s(?:and\\s)?){0,4})${rx(L[k]!)}(?!\\w)`, "i").test(t),
      );
    // "No SNPs on 3B passed", over the nine that did; "7D had more than 3B", where 3B has more.
    const n = (k: number) => F.find((q) => q.k === k)?.hits.length ?? 0;
    if (
      said.length === 1 &&
      n(said[0]!) &&
      /^\W*(?:no|none|not one|nothing)\b/i.test(t) &&
      !/\b(?:except|apart|beyond|outside|other|else)\b/i.test(t)
    )
      return bad(`${n(said[0]!)} on ${stretch(g, said[0]!)} passed`);
    const than = /^(.*?)\b(more|outnumber\w*|fewer|less)\b(.*?)(?:\bthan\b(.*))?$/i.exec(t),
      at = (s: string) =>
        L.map((l, k) => ({ k, at: s.search(new RegExp(`(?<![\\w.])${rx(l)}(?!\\w)`)) }))
          .filter((q) => q.at >= 0 && (L[q.k]!.length > 1 || said.includes(q.k)))
          .sort((a, b) => a.at - b.at)[0]?.k;
    if (than && !/\b(?:not|no|never)\b|n't\b/i.test(t)) {
      const over = /^outnumber/i.test(than[2]!),
        A = at(over ? than[1]! : `${than[1]} ${than[3]}`),
        B = at(over ? than[3]! : (than[4] ?? ""));
      if (A !== undefined && B !== undefined && A !== B && (/^(?:fewer|less)/i.test(than[2]!) ? n(A) > n(B) : n(A) < n(B)))
        return bad(`${n(A)} on ${stretch(g, A)} passed and ${n(B)} on ${stretch(g, B)}`);
    }
    const empty = said.find((k) => !F.some((q) => q.k === k));
    if (empty !== undefined && !/\b(?:no|not|none|n't|without|apart from|except)\b/i.test(t))
      return bad(`nothing on ${stretch(g, empty)} passed the line`);
    if (said.length === 1 && F.length > 1) {
      if (/\bmost(?:ly)?\b|\bmajority\b/i.test(t) && F[0]!.k !== said[0]) return bad(`most of those that passed are on ${stretch(g, F[0]!.k)}`);
      if (/\b(?:strongest|clearest|highest|tallest)\b/i.test(t) && F.reduce((p, q) => (q.top.y > p.top.y ? q : p)).k !== said[0])
        return bad("the strongest stands somewhere else");
      if (/\b(?:only|alone|all)\b/i.test(t)) return bad(`others on ${stretch(g, F.find((q) => q.k !== said[0])!.k)} passed too`);
    }
    return [];
  },
};
