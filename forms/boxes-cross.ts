import { pile } from "../draw/marks";
import {
  answers,
  beside,
  cap,
  colOf,
  EDGE,
  fine,
  finish,
  fitRows,
  groups,
  has,
  kept,
  LEAD,
  low,
  made,
  mean,
  namesIn,
  number,
  plainScale,
  r1,
  say,
  scale,
  set,
  short,
  titleOf,
  type Axis,
} from "./kit";
import type { Around, Fault, Form, Graph, Made, Material, Offer, Readout, Scene, Sheet, Table, Told, Vouched } from "./types";

/**
 * Two things tried together, a flour with a proving time, a soil with a dose: a strip for every pair, all on one scale, with a dot for every go and the average as an
 * upright line and a number. The pair the title names is dark.
 */
type Cell = { a: number; b: number; is: number[]; v: number[]; at: number };
export const isCross = (g: Graph): boolean => set<string>(g, "way", "quarters") === "cross";
const lv = (g: Graph, p: "name" | "across"): string[] => g.col(p)?.levels ?? [],
  unit = (g: Graph) => g.col("v")?.unit,
  many = (g: Graph) => g.r.names.rows ?? "readings",
  one = (g: Graph) => g.r.names.row ?? "reading";
const KEEP = new WeakMap<Graph, Cell[]>();
function cellsOf(g: Graph): Cell[] {
  const had = KEEP.get(g);
  if (had) return had;
  const A = g.col("name")?.v ?? [],
    B = g.col("across")?.v ?? [],
    out = new Map<string, Cell>();
  g.val("v").forEach((v, i) => {
    const a = A[i],
      b = B[i];
    if (v === null || a === null || a === undefined || b === null || b === undefined) return;
    const k = `${a}|${b}`,
      q = out.get(k) ?? out.set(k, { a, b, is: [], v: [], at: 0 }).get(k)!;
    q.is.push(i);
    q.v.push(v);
  });
  const L = [...out.values()].map((q) => ({ ...q, at: mean(q.v) }));
  KEEP.set(g, L);
  return L;
}
const ofAll = (g: Graph, by: "a" | "b", k: number): number => mean(cellsOf(g).flatMap((q) => (q[by] === k ? q.v : [])));
/** From the most down, unless the names have an order of their own: a dose, a year. */
const order = (g: Graph, by: "a" | "b"): number[] => {
  const p = by === "a" ? "name" : "across",
    N = lv(g, p),
    k = N.map((_, i) => i).filter((i) => cellsOf(g).some((q) => q[by] === i));
  if (g.col(p)?.type === "order" || N.every((n) => /\d/.test(n))) return k;
  return k.sort((a, b) => ofAll(g, by, b) - ofAll(g, by, a) || a - b);
};
const dpOf = (g: Graph): number => {
    const m = Math.max(...cellsOf(g).map((q) => Math.abs(q.at)));
    return m >= 1000 ? 0 : m < 1 ? 2 : 1;
  },
  said = (g: Graph, v: number) => say(v, dpOf(g), unit(g));
/** Which rows and which columns the title is about. Both, and it is about the one place where they meet. */
const hot = (g: Graph): { a: number[]; b: number[] } => {
  const w = (g.r.strongs ?? []).map((q) => q.toLowerCase()),
    t = titleOf(g),
    pick = (N: string[]): number[] => {
      const s = N.flatMap((n, i) => (w.includes(n.toLowerCase()) ? [i] : [])),
        in1 = s.length ? s : namesIn(N, t).map((n) => N.indexOf(n));
      return in1.length < N.length ? in1 : [];
    };
  return { a: pick(lv(g, "name")), b: pick(lv(g, "across")) };
};
const isHot = (h: ReturnType<typeof hot>, q: { a: number; b: number }): boolean =>
  (h.a.length || h.b.length) > 0 && (!h.a.length || h.a.includes(q.a)) && (!h.b.length || h.b.includes(q.b));

export function fromFile(f: Form, o: Offer, told: Told, m: Material, t: Table): Made {
  const a = colOf(t, o.parts.name),
    b = colOf(t, o.parts.across),
    v = colOf(t, o.parts.v);
  if (!a || !b || !v) return { miss: "no two things tried together" };
  const rows = kept(t).filter((i) => has(v, i) && a.raw[i] && b.raw[i]),
    all = [...new Set([...a.raw, ...b.raw])],
    S = o.set ?? {},
    many1 = low(t.rowName);
  return finish(
    f,
    {
      t,
      y: ["v"],
      names: {
        name: a.name,
        across: b.name,
        v: cap((told.measure || "Reading").replace(/\s*\([^)]*\)$/, "")),
        row: many1,
        rows: /(?:s|x|ch|sh)$/.test(many1) ? `${many1}es` : `${many1}s`,
      },
      data: {
        rows: rows.length,
        cols: [
          groups(
            "name",
            rows.map((i) => a.raw[i]!),
          ),
          groups(
            "across",
            rows.map((i) => b.raw[i]!),
          ),
          made(
            "v",
            rows.map((i) => v.num![i]!),
            v.dp,
            v.unit,
          ),
        ],
      },
      set: {
        way: "cross",
        ...(typeof S.from === "number" ? { from: S.from, to: S.to, low: S.low, high: S.high } : {}),
      },
    },
    { ...told, strong: told.strong.filter((q) => all.some((l) => l.toLowerCase() === q.toLowerCase())) },
    m.wrote ?? m.text,
  );
}
export function facts(g: Graph): Vouched[] {
  const d = dpOf(g),
    u = unit(g),
    A = lv(g, "name"),
    B = lv(g, "across"),
    v = cellsOf(g).flatMap((q) => q.v);
  return [
    ...cellsOf(g).map((q) => ({ key: `at:${q.a}:${q.b}`, value: q.at, dp: d, unit: u, says: `average ${A[q.a]} ${B[q.b]}` })),
    ...order(g, "a").map((k) => ({ key: `a:${k}`, value: ofAll(g, "a", k), dp: d, unit: u, says: `average overall ${A[k]}` })),
    ...order(g, "b").map((k) => ({ key: `b:${k}`, value: ofAll(g, "b", k), dp: d, unit: u, says: `average overall ${B[k]}` })),
    { key: "all", value: mean(v), dp: d, unit: u, says: "average overall" },
    { key: "rows", value: g.n, dp: 0, says: `${many(g)} in all` },
  ];
}
const axisOf = (g: Graph, a: number, b: number, n: number): Axis => {
  const v = cellsOf(g).flatMap((q) => q.v),
    from = set(g, "from", NaN),
    to = set(g, "to", NaN);
  // An edit can take a score past the scale's own end; then the picture makes room for it.
  if (from < to) {
    const lo = Math.min(from, ...v),
      hi = Math.max(to, ...v);
    return { at: scale(lo, hi, a, b), ticks: [lo, hi].map((t) => ({ v: t, text: number(t, Number.isInteger(t) ? 0 : 1) })) };
  }
  const lo = Math.min(...v),
    hi = Math.max(...v),
    full = plainScale(lo, hi, a, b, { zero: lo >= 0 && lo < hi * 0.45, n, unit: unit(g) });
  return { at: full.at, ticks: [full.ticks[0]!, full.ticks.at(-1)!] };
};
export function draw(s: Scene, f: Form, g: Graph): void {
  const A = order(g, "a"),
    B = order(g, "b"),
    N = lv(g, "name"),
    M = lv(g, "across"),
    H = hot(g),
    z = s.tag,
    row = z * LEAD,
    big = z + 5,
    gap = s.phone ? 16 : 28;
  if (!A.length || !B.length) {
    s.h = 40;
    return;
  }
  const nameW = s.phone ? 0 : Math.min(s.w * 0.24, Math.max(...A.map((k) => s.m(short(N[k]!), z, "b")))) + 22,
    wide = (s.w - EDGE - nameW - gap * (B.length - 1)) / B.length,
    x0 = (j: number) => nameW + j * (wide + gap),
    rad = 3,
    at = axisOf(g, rad + 1, wide - rad - 1, 3).at,
    ticks = axisOf(g, rad + 1, wide - rad - 1, 3).ticks,
    of = new Map(cellsOf(g).map((q) => [`${q.a}|${q.b}`, q] as const)),
    piles = new Map(
      cellsOf(g).map((q) => [
        q,
        pile(
          q.v.map((v) => at(v)),
          2 * rad + 0.5,
          26,
          true,
        ),
      ]),
    ),
    // Whole-word heads: each stands over its own column, on two lines where it has to.
    heads = B.map((k) =>
      fitRows(s, cap(short(M[k]!)), wide, H.b.includes(k) ? "b" : "r", 2).map((text) => ({
        text,
        weight: H.b.includes(k) ? ("b" as const) : ("r" as const),
      })),
    ),
    headH = Math.max(...heads.map((h) => s.size(h).h));
  // What the columns are, over them: "Long" and "Short" say nothing until a reader knows it was the proving.
  const over =
      low(g.name("across")).length <= 24 && !lv(g, "across").some((n) => low(n).includes(low(g.name("across"))))
        ? [{ text: cap(g.name("across")), tone: "muted" as const }]
        : [],
    overH = over.length ? row : 0;
  if (overH) s.write("groups", over, x0(0), 0, "start");
  heads.forEach((h, j) => s.write("groups", h, x0(j), overH + headH - s.size(h).h, "start"));
  const marks: { x: number; y: number; k: number; shade: "strong" | "soft" }[] = [];
  // Up to sixteen averages are all printed. Past that a reader gets those of the row and the column the title is about, or the most and the least; every line stays.
  const told = cellsOf(g),
    ends = [Math.max(...told.map((q) => q.at)), Math.min(...told.map((q) => q.at))],
    prints = (q: Cell): boolean => told.length <= 16 || (H.a.length || H.b.length ? H.a.includes(q.a) || H.b.includes(q.b) : ends.includes(q.at));
  let y = overH + headH + 10;
  A.forEach((a) => {
    const cells = B.map((b) => of.get(`${a}|${b}`)),
      high = Math.max(...cells.map((q) => (q ? Math.max(...piles.get(q)!) : 0))) + rad + 5,
      on = H.a.includes(a);
    if (s.phone) {
      s.write(
        on ? "finding>marks" : "groups>marks",
        [{ text: short(N[a]!), weight: on ? ("b" as const) : ("r" as const), row: true }],
        0,
        y,
        "start",
      );
      y += row + 2;
    }
    const top = y,
      num = big * 1.15,
      base = top + num + high;
    if (!s.phone)
      beside(
        s,
        on ? "finding>marks" : "groups>marks",
        fitRows(s, short(N[a]!), nameW - 12, on ? "b" : "r", 2).map((text) => ({ text, weight: on ? ("b" as const) : ("r" as const), row: true })),
        0,
        base - high / 2 - 2,
      );
    cells.forEach((q, j) => {
      const X = x0(j);
      fine(s, "marks", "quiet", `M${r1(X)} ${r1(base)}H${r1(X + wide)}`, 1);
      if (!q) return;
      const dark = isHot(H, q),
        shade = dark || (!H.a.length && !H.b.length) ? ("strong" as const) : ("soft" as const),
        P = piles.get(q)!,
        pts = q.v.map((v, i): [number, number] => [X + at(v), base - rad - 2 - P[i]!]),
        text = [
          {
            text: dark || unit(g) === "%" ? said(g, q.at) : number(q.at, dpOf(g)),
            size: dark ? big : z,
            weight: dark ? ("f" as const) : ("r" as const),
          },
        ],
        w = s.size(text).w,
        mid = X + at(q.at);
      s.line("marks", `M${r1(mid)} ${r1(base - high - 1)}V${r1(base + 4)}`, "gx-run gx-s-ink");
      if (prints(q))
        s.write(
          dark ? "finding>groups" : "groups",
          text,
          Math.min(Math.max(mid, X + w / 2), X + wide - w / 2),
          base - high - 3 - s.size(text).h,
          "middle",
          {
            halo: true,
          },
        );
      // The dots stand over the line, so that one on the average is seen as well.
      s.marks("marks", shade, pts, rad, { halo: true });
      q.is.forEach((k, i) => marks.push({ x: pts[i]![0], y: pts[i]![1], k, shade }));
    });
    y = base + (s.phone ? 14 : 16);
  });
  // The scale stands once under every column, with what its two ends mean under the first.
  // The unit is in the scale's own name, so it goes first where two numbers would meet, and then the lower number.
  const fit = (T: readonly string[]) => T.reduce((n, t) => n + s.m(t, z, "r"), 0) + 8 <= wide,
    bare1 = ticks.map((t) => number(t.v, t.text.split(".")[1]?.match(/^\d+/)?.[0].length ?? 0)),
    mark = fit(ticks.map((t) => t.text)) ? ticks.map((t) => t.text) : fit(bare1) ? bare1 : bare1.map((t, i) => (i === bare1.length - 1 ? t : ""));
  B.forEach((_, j) =>
    ticks.forEach((t, i) => {
      s.line("ground", `M${r1(x0(j) + at(t.v))} ${r1(y - 4)}v5`, "gx-tick");
      if (mark[i]) s.write("ground", [{ text: mark[i]!, tone: "muted", tick: true }], x0(j) + (i ? wide : 0), y + 2, i ? "end" : "start");
    }),
  );
  y += row + 6;
  const lowW = set(g, "low", ""),
    highW = set(g, "high", ""),
    // What the ends mean is said once: "5 is no change" goes from the name of the scale when the line under it says both.
    name =
      lowW && highW
        ? g.name("v").replace(/\s*[,;(]\s*(?:\d+ (?:is|=|means) [^,;()]+|(?:higher|lower) (?:is|means) [^,;()]+)\)?/gi, "") || g.name("v")
        : g.name("v"),
    F = [name, ...(lowW && highW ? [`${set(g, "from", 0)} is ${lowW}, ${set(g, "to", 0)} is ${highW}`] : [])],
    foot = F.flatMap((t) => fitRows(s, t, s.w - EDGE, "r", 2).map((text) => ({ text, tone: "muted" as const })));
  s.write("ground", foot, s.w - EDGE, y, "end");
  s.h = y + s.size(foot).h + 2;
  const first = cellsOf(g).find((q) => isHot(H, q));
  answers(s, f, g, marks, first ? first.is.slice(0, 1) : []);
}
export function tile(s: Scene, f: Form, g: Graph): void {
  const A = order(g, "a"),
    B = order(g, "b"),
    H = hot(g),
    T = s.tall ?? s.w * 0.75,
    gap = 14,
    wide = (s.w - gap * (B.length - 1)) / B.length,
    step = T / A.length,
    at = axisOf(g, 4, wide - 4, 3).at,
    marks: { x: number; y: number; k: number; shade: "strong" | "soft" }[] = [];
  s.h = T;
  for (const q of cellsOf(g)) {
    const X = B.indexOf(q.b) * (wide + gap),
      y = step * (A.indexOf(q.a) + 0.62),
      shade = isHot(H, q) || (!H.a.length && !H.b.length) ? ("strong" as const) : ("soft" as const),
      P = pile(
        q.v.map((v) => at(v)),
        5.5,
        step * 0.4,
        true,
      );
    fine(s, "marks", "quiet", `M${r1(X)} ${r1(y + 5)}H${r1(X + wide)}`, 1);
    s.line("marks", `M${r1(X + at(q.at))} ${r1(y - Math.min(12, step * 0.4))}V${r1(y + 8)}`, "gx-run gx-s-ink");
    s.marks(
      "marks",
      shade,
      q.v.map((v, i) => [X + at(v), y - P[i]!]),
      2.5,
      { halo: true },
    );
    q.is.forEach((k, i) => marks.push({ x: X + at(q.v[i]!), y: y - P[i]!, k, shade }));
  }
  answers(s, f, g, marks, []);
}
export const count = (g: Graph): string => `Each dot is one ${one(g)}; the upright line is the average.`;
export const speak = (g: Graph): string => {
  const H = hot(g),
    A = lv(g, "name"),
    B = lv(g, "across"),
    L = [...cellsOf(g)].sort((p, q) => Number(isHot(H, q)) - Number(isHot(H, p)) || q.at - p.at);
  const end = set(g, "low", "") ? ` ${set(g, "from", 0)} is ${set(g, "low", "")}, ${set(g, "to", 0)} is ${set(g, "high", "")}.` : "";
  return `${number(g.n)} ${many(g)}.${end} ${L.slice(0, 12)
    .map((q) => `${A[q.a]}, ${low(B[q.b]!)}, average ${said(g, q.at)}`)
    .join("; ")}.`;
};
export const table = (g: Graph): Sheet => {
  const A = lv(g, "name"),
    B = lv(g, "across"),
    c = (v: number) => say(v, g.col("v")?.dp ?? 0, unit(g));
  return {
    heads: [cap(g.name("name")), cap(g.name("across")), "Each", "Average"],
    rows: order(g, "a").flatMap((a) =>
      order(g, "b").flatMap((b) => {
        const q = cellsOf(g).find((r) => r.a === a && r.b === b);
        return q ? [[A[a]!, B[b]!, q.v.map(c).join(", "), said(g, q.at)]] : [];
      }),
    ),
  };
};
export const press = (g: Graph, k: number): Readout => {
  const q = cellsOf(g).find((r) => r.is.includes(k))!,
    B = lv(g, "across");
  return {
    title: `${lv(g, "name")[q.a]}, ${low(B[q.b]!)}`,
    rows: [
      { shade: isHot(hot(g), q) ? "strong" : "soft", text: `One ${one(g)}: ${say(g.val("v")[k]!, g.col("v")?.dp ?? 0, unit(g))}` },
      { text: `Average of ${number(q.v.length)}: ${said(g, q.at)}` },
      { text: `All ${lv(g, "name")[q.a]}: average ${said(g, ofAll(g, "a", q.a))}` },
    ],
  };
};
const pair = (g: Graph, q: Cell): string => `${lv(g, "name")[q.a]}, ${low(lv(g, "across")[q.b]!)},`;
export const own = (g: Graph): string => {
  const q = [...cellsOf(g)].sort((a, b) => b.at - a.at)[0]!;
  return `${pair(g, q)} had the highest average, ${said(g, q.at)}`;
};
/** One pair a title calls the best or the worst has to stand at an end of the picture, and at the end it says. */
export function means(g: Graph, a: Around): Fault[] {
  const L = cellsOf(g),
    H = hot(g),
    t = a.title ?? titleOf(g);
  if (g.n < 6 || L.length < 4) return [{ rule: "M7", what: "too few readings to cross" }];
  if (H.a.length !== 1 || H.b.length !== 1) return [];
  const q = L.find((c) => c.a === H.a[0] && c.b === H.b[0]);
  if (!q) return [{ rule: "M7", what: "the pair the title names has no reading" }];
  if (/\b(?:not|never|almost|nearly|second|one of|among|than)\b/i.test(t)) return [];
  const top = Math.max(...L.map((c) => c.at)),
    bottom = Math.min(...L.map((c) => c.at)),
    up = /\b(?:most|highest|largest|longest|greatest|strongest)\b/i.test(t),
    down = /\b(?:fewest|least|lowest|smallest|shortest|weakest)\b/i.test(t),
    end = /\b(?:best|worst)\b/i.test(t);
  if ((up && !down && q.at < top) || (down && !up && q.at > bottom) || (end && !up && !down && q.at !== top && q.at !== bottom))
    return [{ rule: "M11", what: `${pair(g, q)} averages ${said(g, q.at)}, and that isn't an end of the picture` }];
  return [];
}
