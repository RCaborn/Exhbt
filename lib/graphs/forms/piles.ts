import { Graph as Seen } from "@/components/graphs/draw/scene";
import { once } from "@/components/graphs/draw/doubt";
import {
  answers,
  beside,
  cap,
  doubts,
  EDGE,
  finish,
  fitRows,
  footAxis,
  groups,
  inside,
  LEAD,
  low,
  made,
  mean,
  median,
  near,
  number,
  plural,
  r1,
  say,
  scale,
  set,
  titleOf,
  upright,
  word,
} from "./kit";
import type { Copied, Form, Graph, Made, Paper, Scene, Shade, Table, Told } from "./types";

/**
 * Two groups piled up from one line, a dot for every record: one group stands up, the other hangs down, so each step of the scale can be read across.
 *   alike   the groups can't be told apart: in each step the dots both groups have are dark, and what only one of them has is pale
 *   burst   something happens at one step beside a line the write-up works to: the records one group has there over the other's are dark
 * A side's pile is as deep as its share, so a group of 30 and one of 300 can be set against each other.
 */
const LEAST = 12,
  MOST = 1600;
type Side = { name: string; v: number[]; is: number[]; mid: number };
const sidesOf = (g: Graph): Side[] => {
  const N = g.col("name")?.v ?? [],
    V = g.val("v"),
    f = set<string>(g, "mid", "mean") === "median" ? median : mean;
  return (g.col("name")?.levels ?? [])
    .map((name, l) => {
      const is = N.flatMap((n, i) => (n === l && V[i] !== null && V[i] !== undefined ? [i] : [])),
        v = is.map((i) => V[i]!);
      return { name, v, is, mid: v.length ? f(v) : NaN };
    })
    .filter((q) => q.is.length);
};
/** Where a full page has cut what the shades are from the line over the graph, the picture says it instead: the title has said there is no clear gap already. */
const sameTag = (g: Graph): string =>
  g.scant && (SAYS.test(g.r.title) || doubts(g.r.title)) ? "Strongest where both groups match" : "The two groups can\u2019t be told apart";
const alike = (g: Graph) => set<string>(g, "as", "alike") === "alike",
  stepOf = (g: Graph) => set(g, "step", 1),
  baseOf = (g: Graph) => set(g, "base", 0),
  dpOf = (g: Graph) => g.col("v")?.dp ?? 0,
  unitOf = (g: Graph) => g.col("v")?.unit;
const binOf = (g: Graph, v: number) => Math.floor((v - baseOf(g)) / stepOf(g) + 1e-9);
type Bin = { b: number; at: number[][] };
/** Every step from the lowest record to the highest, with each side's records in it. */
function bins(g: Graph, S = sidesOf(g)): Bin[] {
  const all = S.flatMap((q) => q.v.map((v) => binOf(g, v)));
  if (!all.length) return [];
  const lo = Math.min(...all),
    hi = Math.max(...all),
    out: Bin[] = Array.from({ length: Math.min(400, hi - lo + 1) }, (_, k) => ({ b: lo + k, at: S.map(() => []) }));
  S.forEach((q, s) => q.is.forEach((i, k) => out[binOf(g, q.v[k]!) - lo]?.at[s]!.push(i)));
  return out;
}
/** How much of the two piles lies in the same place, out of a hundred. */
function overlap(g: Graph): number {
  const S = sidesOf(g);
  return S.length < 2 ? 0 : 100 * bins(g, S).reduce((a, q) => a + Math.min(q.at[0]!.length / S[0]!.is.length, q.at[1]!.length / S[1]!.is.length), 0);
}
/** A number a scale would be marked at: 5, 10, 20, 25, 0.5. */
const roundish = (v: number) => {
  const m = v / 10 ** Math.floor(Math.log10(v) + 1e-9);
  return [1, 2, 2.5, 5].some((q) => Math.abs(m - q) < 1e-6);
};
const sd = (v: number[]) => {
  const m = mean(v);
  return Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, v.length - 1));
};
/** How many standard errors apart the two averages are. */
const apartBy = (a: number[], b: number[]) => {
  const se = Math.sqrt(sd(a) ** 2 / a.length + sd(b) ** 2 / b.length);
  return se ? Math.abs(mean(a) - mean(b)) / se : 0;
};
/** The one or two steps beside the line, where one side has far more: which side, and how many each has. */
function burst(g: Graph): { from: number; to: number; big: number; n: number[]; z: number } | null {
  const S = sidesOf(g),
    line = g.r.set?.line;
  if (typeof line !== "number" || S.length < 2) return null;
  const b0 = binOf(g, line),
    B = bins(g, S),
    N = S.map((q) => q.is.length);
  const best = [
    [b0, b0],
    [b0, b0 + 1],
    [b0 - 1, b0 - 1],
    [b0 - 2, b0 - 1],
  ]
    .map(([from, to]) => {
      const n = S.map((_, s) => B.reduce((a, q) => a + (q.b >= from! && q.b <= to! ? q.at[s]!.length : 0), 0)),
        all = (n[0]! + n[1]!) / (N[0]! + N[1]!),
        z = (n[1]! / N[1]! - n[0]! / N[0]!) / Math.sqrt(Math.max(1e-9, all * (1 - all) * (1 / N[0]! + 1 / N[1]!)));
      return { from: from!, to: to!, big: z > 0 ? 1 : 0, n, z: Math.abs(z) };
    })
    .filter((q) => q.z >= 3)
    .sort((a, b) => b.big - a.big || b.z - a.z)[0];
  return best ?? null; // What the second group has more of comes before what it has less of.
}
/** Each pile stands on one number a record can have, and that isn't always a whole one. */
const onIt = (g: Graph): boolean => set(g, "on", false);
/** "£10 to £15", "7", "10 to 15 min": a step in words. */
const stepSaid = (g: Graph, b: number, to = b): string => {
  const lo = baseOf(g) + b * stepOf(g),
    hi = lo + (to - b + 1) * stepOf(g),
    dp = Math.max(stepDp(hi), stepDp(lo)),
    u = unitOf(g);
  if (onIt(g)) return say(lo + stepOf(g) / 2, 2, u);
  return set(g, "whole", false) && stepOf(g) === 1
    ? say(lo + 0.5, 0, u)
    : u && /^[£$€%°]/.test(u)
      ? `${say(lo, dp, u)} to ${say(hi, dp, u)}`
      : `${number(lo, dp)} to ${say(hi, dp, u)}`;
};
const stepDp = (v: number) => {
  for (let d = 0; d < 5; d++) if (Math.abs(v * 10 ** d - Math.round(v * 10 ** d)) < 1e-6) return d;
  return 5;
};

/** A step that is a round number, puts an edge on the line, and makes about as many piles as a reader can follow. */
function steps(v: number[], line: number | undefined, dp: number, few: number): { step: number; base: number; whole: boolean; on?: true } {
  const s = [...v].sort((a, b) => a - b),
    lo = s[Math.floor(s.length * 0.01)]!,
    hi = s[Math.ceil(s.length * 0.99) - 1]!,
    w = hi - lo || 1,
    whole = v.every((x) => Math.abs(x - Math.round(x)) < 1e-9);
  if (whole && s.at(-1)! - s[0]! <= 24 && line === undefined) return { step: 1, base: Math.round(s[0]!) - 0.5, whole: true };
  /* An average of three answers can only be a third or two thirds past a whole number. A pile stands on each of those and never between them. */
  for (const n of [2, 3, 4, 5])
    if (line === undefined && s.at(-1)! - s[0]! <= 24 / n && v.every((x) => Math.abs(x * n - Math.round(x * n)) < 0.004 * n))
      return { step: 1 / n, base: Math.round(s[0]! * n) / n - 0.5 / n, whole: false, on: true };
  const want = Math.max(10, Math.min(26, Math.round(Math.sqrt(Math.min(v.length, few * 2.2)) * 1.4))),
    k = 10 ** Math.floor(Math.log10(w / want)),
    c = [1, 2, 2.5, 5, 10, 20, 25].map((q) => q * k).filter((q) => q >= 10 ** -dp - 1e-12 && (!whole || Math.abs(q - Math.round(q)) < 1e-9)),
    step = c.sort((a, b) => Math.abs(Math.log(w / a / want)) - Math.abs(Math.log(w / b / want)))[0] ?? 1;
  return { step, base: line === undefined ? 0 : ((line % step) + step) % step, whole: false };
}

const SAYS =
  /\b(?:no|not|n[o']t|little|hardly|never|without)\b[^.]{0,60}\b(?:differen\w*|effect|change\w*|matter|affect\w*|better|worse|more|less|higher|lower|faster|slower|raise\w*|improve\w*|increase\w*)\b|\b(?:the same|alike|similar|as (?:well|fast|high|long|much)|unchanged)\b/i;
/** The write-up's own words that a test found nothing, in one sentence: "not significant", "p = .80", "could easily be chance". */
const TESTED =
  /\b(?:no|not|non-?)\s?(?:statistically |clearly |a |any |clear |real )*(?:significant\w*|different)\b|\bno (?:statistically |clear |real |measurable )*(?:significant )?(?:difference|effect)\b|\b(?:could|may|might) (?:easily |well |just )*(?:be|have been) (?:down to |due to |by )?chance\b|\bp\s?(?:=|>|value (?:of|was))\s?0?\.(?:0[6-9]|[1-9])\d*/i;

/** Round numbers in the records' own unit that the write-up comes back to: £10 in "over £10", twice or more. */
function spoken(paper: Paper, unit: string | undefined, not: number[]): { v: number; name: string }[] {
  if (!unit) return [];
  const u = unit.replace(/[^\w£$€%°]/g, ""),
    money = /^[£$€]$/.test(u),
    n = new Map<string, number>();
  if (!u) return [];
  for (const m of paper.text.matchAll(
    money
      ? new RegExp(`\\${u}\\s?(\\d[\\d,]*(?:\\.\\d+)?)(?![\\d.]*\\d)`, "g")
      : new RegExp(`(?<![\\d.,])(\\d[\\d,]*(?:\\.\\d+)?)\\s?${u}(?![A-Za-z])`, "g"),
  ))
    n.set(m[1]!.replace(/,/g, "").replace(/\.$/, ""), (n.get(m[1]!.replace(/,/g, "").replace(/\.$/, "")) ?? 0) + 1);
  return [...n]
    .filter(([t, k]) => k >= 2 && t.replace(".", "").replace(/0+$/, "").replace(/^0+/, "").length <= 2 && !not.includes(Number(t)))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([t]) => ({ v: Number(t), name: say(Number(t), stepDp(Number(t)), unit) }));
}
/** How far beyond chance the two groups differ in the step beside a line. */
const jump = (V: number[][], v: number, dp: number): number => {
  const all = V.flat(),
    q = steps(all, v, dp, Math.min(...V.map((x) => x.length))),
    b = (x: number) => Math.floor((x - q.base) / q.step + 1e-9),
    b0 = b(v),
    z = [
      [b0, b0],
      [b0, b0 + 1],
      [b0 - 1, b0 - 1],
      [b0 - 2, b0 - 1],
    ].map(([from, to]) => {
      const n = V.map((x) => x.filter((y) => b(y) >= from! && b(y) <= to!).length),
        a = (n[0]! + n[1]!) / all.length;
      return Math.abs(n[1]! / V[1]!.length - n[0]! / V[0]!.length) / Math.sqrt(Math.max(1e-9, a * (1 - a) * (1 / V[0]!.length + 1 / V[1]!.length)));
    });
  return Math.max(...z);
};

/** The same people in both groups: what each one did is the picture then, and two crowds hide it. */
const paired = (t: Table, A: number[], B: number[]): boolean =>
  t.cols.some((c) => {
    if (
      !/^(?:id|label|order|number)$/.test(c.type) ||
      c.raw.length < t.n ||
      (c.type === "number" && !c.num?.every((v) => Number.isNaN(v) || Number.isInteger(v)))
    )
      return false;
    const P = new Set(A.map((i) => c.raw[i]!.trim())),
      Q = new Set(B.map((i) => c.raw[i]!.trim()));
    P.delete("");
    Q.delete("");
    return P.size >= A.length * 0.9 && Q.size >= B.length * 0.9 && [...P].filter((x) => Q.has(x)).length >= Math.min(P.size, Q.size) * 0.6;
  });

function look(p: Copied, paper: Paper): Made | null {
  if (["lines", "cloud", "dates", "whole", "shares"].includes(p.kind)) return null;
  const cells = p.rows.flatMap((r, i) =>
    r.cells.map((c, j) => ({ c, i, j, name: p.across.length > 1 ? (p.rows.length > 1 ? "" : p.across[j]!.name) : r.name })).filter((q) => q.c),
  );
  if (cells.length !== 2 || cells.some((c) => !c.name)) return null;
  const { b, a } = paper.found?.(p) ?? { b: null, a: null };
  if (!b || !a || !/^(?:mean|median)$/.test(b.stat)) return null;
  const A = cells.map((c) => a.cells.find((x) => x.i === c.i && x.j === c.j));
  if (A.some((x) => !x?.y?.num) || A[0]!.y !== A[1]!.y || A[0]!.stat !== A[1]!.stat) return null;
  const y = A[0]!.y!,
    k = b.scale ?? 1,
    one = new Set(A[0]!.rows);
  if (A[1]!.rows.some((i) => one.has(i)) || A.some((x) => x!.rows.length < LEAST) || A[0]!.rows.length + A[1]!.rows.length > MOST) return null;
  if (paired(a.t, A[0]!.rows, A[1]!.rows)) return null;
  const V = A.map((x) => x!.rows.map((i) => y.num![i]! * k)),
    words = `${p.title}. ${p.tested ?? ""}`,
    text = paper.text,
    all = V.flat(),
    dp = Math.min(6, y.dp + (k < 1 ? Math.round(-Math.log10(k)) : 0)),
    unit = p.unit && p.unit !== "" ? p.unit : k === 1 ? y.unit : undefined;
  const same =
      SAYS.test(p.title) &&
      (TESTED.test(text) ||
        TESTED.test(words)) /* Without a word on it from the write-up, the engine's own line on chance says more than two alike piles. */ &&
      apartBy(V[0]!, V[1]!) < 2,
    range = (v: number) => v > Math.min(...all) && v < Math.max(...all),
    line =
      p.limit && p.limit.on === "values" && range(p.limit.v)
        ? p.limit
        : same
          ? undefined
          : spoken(
              paper,
              unit,
              cells.map((c) => c.c!.v),
            )
              .filter((q) => range(q.v))
              .map((q) => ({ q, z: jump(V, q.v, dp) }))
              .filter((q) => q.z >= 3.6)
              .sort((a1, b1) => b1.z - a1.z)[0]?.q;
  if (!same && !line) return null;
  if (same && Math.max(...V.map((v) => v.length)) > 3 * Math.min(...V.map((v) => v.length))) return null; // Four dots standing as high as forty tell a reader nothing. // A limit only the plan names still counts here: the records themselves have to jump at it.
  const q = steps(all, same ? undefined : line!.v, dp, Math.min(...V.map((x) => x.length))),
    data = {
      rows: all.length,
      cols: [
        groups(
          "name",
          V.flatMap((v, s) => v.map(() => cells[s]!.name)),
          cells.map((c) => c.name),
        ),
        made("v", all, dp, unit),
      ],
    };
  const row =
      a.t.rowName && !/^(?:row|name|reading)$/i.test(a.t.rowName)
        ? low(a.t.rowName)
        : p.rowIs && !/^(?:group|figure|average|row|condition)s?$/i.test(p.rowIs) && a.t.rowName !== "row"
          ? low(a.t.rowName ?? "record")
          : "record",
    set0 = {
      as: same ? "alike" : "burst",
      step: q.step,
      base: q.base,
      ...(q.whole ? { whole: true } : {}),
      ...(q.on ? { on: true } : {}),
      dp: Math.min(4, Math.max(...cells.map((c) => c.c!.dp))),
      mid: A[0]!.stat === "median" ? "median" : "mean",
      ...(same ? {} : { line: line!.v, lineName: line!.name }),
      ...(same ? { told: true } : {}),
    };
  /* The picture says it could be chance, so the line under it needn't. A p-value stays where it is. */ const seen =
    same && p.tested ? once(p.tested, "The gap could be chance") : { line: p.tested ?? "", again: "" };
  const names = {
      name: cap(p.rowIs || "Group"),
      v: cap(
        p.measure
          .replace(/\s*\((?:mean|average|median)\)|,? ?\b(?:mean|average|median)\b(?= (?:out of|on)\b)/gi, "")
          .replace(/^(?:mean|average|median) (\w)/i, (_, c: string) => c.toUpperCase())
          .trim() || y.name,
      ),
      row,
      rows: plural(row, 2),
    },
    told: Told = {
      title: p.title,
      strong: same ? [] : p.strong,
      measure: p.measure,
      rowIs: p.rowIs,
      rowsAre: p.rowsAre,
      ...(p.tested ? { tested: seen.line } : {}),
    };
  const g = finish(
    piles,
    { t: a.t, data, names, set: set0, y: ["v"], notes: [...a.t.notes.filter((n) => /left out/.test(n)), ...(seen.again ? [cap(seen.again)] : [])] },
    told,
    text,
  );
  if (!("g" in g)) return g;
  const G = new Seen(g.g.recipe, g.g.data!);
  return same ? (overlap(G) >= 50 ? g : null) : burst(G) ? g : null;
}
/* ---------------- drawing ---------------- */

type Laid = {
  x: (v: number) => number;
  put: Record<"quiet" | "soft" | "strong", [number, number][]>;
  marks: { x: number; y: number; k: number; shade: Shade }[];
  rad: number;
  top: number[];
  ends: (b: number, side: number) => number;
};
/** Dots in piles either side of `mid`: `m` stand side by side on each level, whatever number makes the largest dots. */
function lay(s: Scene, g: Graph, S: Side[], B: Bin[], x0: number, x1: number, mid: number, H: number): Laid {
  const W = (x1 - x0) / B.length,
    deep = Math.max(...B.flatMap((q) => q.at.map((l, k) => l.length / S[k]!.is.length))),
    dy1 = S.map((q) => H / (deep * q.is.length)),
    GAP = 5,
    small = Math.min(...dy1);
  let m = 1;
  for (let k = 2; k < (onIt(g) && small >= 4 ? 2 : 14); k++) if (Math.min(W / (k + 0.4), small * k) > Math.min(W / (m + 0.4), small * m)) m = k;
  const rad = Math.min(s.phone ? 5 : 7, 0.42 * Math.min(W / (m + 0.4), Math.max(small * m, 1))),
    across = Math.min(W / (m + 0.4), rad * 2.5),
    put: Laid["put"] = { quiet: [], soft: [], strong: [] },
    marks: Laid["marks"] = [],
    hot = alike(g) ? null : burst(g),
    ends = new Map<string, number>();
  B.forEach((q, c) => {
    const cx = x0 + (c + 0.5) * W,
      share = Math.min(...q.at.map((l, k) => l.length / S[k]!.is.length));
    q.at.forEach((l, k) => {
      const up = k === 0 ? -1 : 1,
        both = Math.round(share * S[k]!.is.length),
        on = hot && q.b >= hot.from && q.b <= hot.to;
      l.forEach((i, n) => {
        const lv = Math.floor(n / m),
          w = Math.min(m, l.length - lv * m),
          p: [number, number] = [cx + ((n % m) - (w - 1) / 2) * across, mid + up * (GAP + rad + lv * dy1[k]! * m)],
          shade = hot
            ? on && k === hot.big && n >= both
              ? ("strong" as const)
              : ("soft" as const)
            : n < both
              ? ("strong" as const)
              : ("soft" as const);
        put[shade].push(p);
        marks.push({ x: p[0], y: p[1], k: i, shade });
      });
      ends.set(`${c}|${k}`, l.length ? mid + up * (GAP + 2 * rad + Math.floor((l.length - 1) / m) * dy1[k]! * m) : mid + up * GAP);
    });
  });
  const b0 = B[0]!.b;
  return {
    x: (v) => x0 + ((v - baseOf(g)) / stepOf(g) - b0) * W,
    put,
    marks,
    rad,
    top: [0, 1].map((k) => (k ? Math.max(...B.map((_, c) => ends.get(`${c}|${k}`)!)) : Math.min(...B.map((_, c) => ends.get(`${c}|${k}`)!)))),
    ends: (b, k) => ends.get(`${b - b0}|${k}`) ?? mid,
  };
}
function draw(s: Scene, g: Graph): void {
  const S = sidesOf(g),
    B = bins(g, S),
    z = s.tag,
    big = s.phone ? 21 : 25;
  if (S.length < 2 || !B.length) {
    s.h = 60;
    return;
  }
  const x0 = 2,
    x1 = s.w - EDGE,
    H = s.phone ? 118 : 142,
    dp = dpSaid(g),
    u = unitOf(g),
    money = !!u && /^[£$€]/.test(u),
    hot = alike(g) ? null : burst(g),
    line = g.r.set?.line,
    lineTop = typeof line === "number" ? z * LEAD + 8 : 0;
  // A group's name stands at its own side's outer corner, on the left, and its average over the line that marks it.
  const midSaid = (q: Side) => [{ text: say(q.mid, dp, u), size: big, weight: "f" as const }],
    X = (v: number) => x0 + ((v - baseOf(g)) / stepOf(g) - B[0]!.b) * ((x1 - x0) / B.length),
    names = S.map((q) => {
      const w = s.size([{ text: say(q.mid, dp, u), size: big, weight: "f" }]).w,
        room = X(q.mid) - w / 2 - 14;
      const f = fitRows(s, q.name, Math.max(room, 60), "b", 2),
        one = f.length === 1 && s.m(f[0]!, z, "b") <= room;
      return { over: !one, lines: one ? f : fitRows(s, q.name, x1 - x0, "b", 2), w };
    }),
    rowH = (k: number) => big * LEAD + 6 + (names[k]!.over ? names[k]!.lines.length * z * LEAD : 0);
  const deep = S.map((q, k) => Math.max(...B.map((b) => b.at[k]!.length / q.is.length))),
    most = Math.max(...deep),
    room = deep.map((d) => Math.max(44, (H * d) / most)),
    top = lineTop + rowH(0),
    mid = top + room[0]! + 14,
    foot = mid + room[1]! + 14,
    L = lay(s, g, S, B, x0, x1, mid, H - 6);
  s.line("ground", `M${r1(x0)} ${r1(mid)}H${r1(x1)}`, "gx-axis");
  for (const [shade, layer] of [
    ["soft", "marks"],
    ["strong", hot ? "finding" : "groups"],
  ] as const)
    if (L.put[shade].length) s.marks(layer, shade, L.put[shade], L.rad, { halo: false });
  for (const m of L.marks) s.room.dot(m.x, m.y);
  S.forEach((q, k) => {
    const nm = names[k]!,
      cx = Math.max(x0 + nm.w / 2, Math.min(x1 - nm.w / 2, X(q.mid))),
      y = k ? foot + 4 : top - 4 - big * LEAD,
      yn = nm.over ? (k ? y + big * LEAD : 0) : y + big * 0.62 - (z * LEAD) / 2 + 1;
    s.write(
      "groups>marks",
      nm.lines.map((text) => ({ text, weight: "b" as const, row: true })),
      x0,
      yn,
      "start",
      { halo: true },
    );
    s.write("groups>guides", midSaid(q), cx, y, "middle", { halo: true });
    if (!k && !g.brief && x1 - cx - nm.w / 2 > s.m("average", z, "r") + 10)
      beside(
        s,
        "groups>guides",
        [{ text: set<string>(g, "mid", "mean") === "median" ? "median" : "average", tone: "muted" }],
        cx + nm.w / 2 + 7,
        y + big * 0.66,
      );
  });
  const last = foot + 4 + rowH(1),
    st = stepOf(g),
    lo = baseOf(g) + B[0]!.b * st,
    hi = baseOf(g) + (B.at(-1)!.b + 1) * st,
    edge = set(g, "whole", false) && st === 1,
    every = onIt(g)
      ? Math.round(1 / st) * (hi - lo > 9 ? 2 : 1)
      : ([1, 2, 4, 5, 10, 20, 40].find(
          (n) =>
            (edge || roundish(st * n)) &&
            B.length / n <= 9 &&
            (B.length / n) * (s.m(say(hi, stepDp(edge ? 1 : st * n), money ? u : undefined), z, "r") + 14) < x1 - x0,
        ) ?? 20),
    ts: { v: number; text: string }[] = [];
  for (let v = edge ? lo + 0.5 : Math.ceil(lo / (st * every) - 1e-9) * st * every; v <= hi + 1e-9; v += st * (edge ? Math.max(1, every) : every))
    ts.push({ v, text: say(v, stepDp(st * every), money ? u : undefined) });
  let below = false;
  if (hot) {
    const other = 1 - hot.big,
      hotEnd = (k: number) => (k ? Math.max : Math.min)(...B.filter((q) => q.b >= hot.from && q.b <= hot.to).map((q) => L.ends(q.b, k))),
      at = X(baseOf(g) + (hot.to + 1) * st) + 8,
      posts = (k: number) => [X(S[k]!.mid), X(g.r.set!.line as number)],
      left = X(baseOf(g) + hot.from * st) - 8,
      before = hot.to < binOf(g, g.r.set!.line as number),
      side = (k: number, big1: string, words: string) => {
        const lines = [
            { text: big1, size: big, weight: "f" as const },
            ...(words ? fitRows(s, words, s.phone ? 116 : 190, "r", 2) : []).map((text) => ({ text })),
          ],
          z1 = s.size(lines),
          up = k ? 1 : -1;
        // As near the axis as there is clear ground, past the piles beside it: never on a dot, and never on a line that stands there.
        for (const dir of before ? [-1, 1] : [1, -1])
          for (let d = Math.abs(hotEnd(k) - mid) * 0.7; d < room[k]! + 8; d += 5)
            for (let x = dir > 0 ? at : left - z1.w; dir > 0 ? x < at + 40 && x + z1.w <= x1 : x > left - z1.w - 40 && x >= x0; x += dir * 6) {
              const y = mid + up * d;
              if (y - z1.h / 2 < top || y + z1.h / 2 > foot || posts(k).some((p) => p > x - 5 && p < x + z1.w + 5)) continue;
              if (s.room.clear({ x: x - 3, y: y - z1.h / 2, w: z1.w + 6, h: z1.h })) {
                beside(s, "finding", lines, x, y);
                return;
              }
            }
        near(
          s,
          "finding",
          `${big1} ${words}`.trim(),
          { x: (left + at) / 2, y: hotEnd(k), r: 4 },
          { x: x0, y: k ? mid : top, w: x1 - x0, h: room[k]! + 6 },
          { bold: true, far: 200 },
        );
      };
    side(hot.big, number(hot.n[hot.big]!), `at ${stepSaid(g, hot.from, hot.to)}`);
    side(other, number(hot.n[other]!), "");
  } else if (set(g, "told", false)) {
    const lines = fitRows(s, sameTag(g), s.phone ? 128 : 190, "b", 3),
      box = s.size(lines.map((text) => ({ text, weight: "b" as const }))),
      spots = [
        [x1 - box.w, top + 4],
        [x0, top + 4],
        [x1 - box.w, foot - box.h - 4],
        [x0, foot - box.h - 4],
      ] as const,
      at = spots.find(([x, y]) => s.room.clear({ x: x - 4, y: y - 3, w: box.w + 8, h: box.h + 6 }));
    if (at)
      s.write(
        "finding",
        lines.map((text) => ({ text, weight: "b" as const })),
        at[0],
        at[1],
        "start",
        { halo: true },
      );
    else below = true;
  }
  // The averages' lines go through their own side only, broken for words.
  S.forEach((q, k) => upright(s, "guides", X(q.mid), k ? mid : top - 2, k ? foot + 2 : mid, "gx-axis"));
  if (typeof line === "number") {
    const t = `${cap(set<string>(g, "lineName", "Line"))}${/\d/.test(set<string>(g, "lineName", "")) ? "" : ` ${say(line, stepDp(line), u)}`}`,
      w = s.m(t, z, "r") / 2;
    beside(
      s,
      "guides",
      [{ text: t }],
      Math.max(x0 + w, Math.min(x1 - w, X(line))),
      (names[0]!.over ? names[0]!.lines.length * z * LEAD : 0) + z * 0.62,
      "middle",
    );
    upright(s, "guides", X(line), lineTop - 4 + (names[0]!.over ? names[0]!.lines.length * z * LEAD : 0), foot + 2, "gx-guide gx-axis");
  }
  s.h = footAxis(s, scale(lo, hi, x0, x1), ts, last - 8, x0, x1, g.headed(g.name("v"), u), { grid: undefined });
  if (!s.phone) for (const t of ts) s.line("ground", `M${r1(X(t.v))} ${r1(top)}V${r1(last - 8)}`, "gx-grid");
  if (below) {
    const text = fitRows(s, sameTag(g), s.w - 8, "b", 2);
    s.write(
      "finding",
      text.map((t) => ({ text: t, weight: "b" as const })),
      x0,
      s.h + 6,
      "start",
    );
    s.h += 6 + text.length * z * LEAD;
  }
  answers(
    s,
    piles,
    g,
    L.marks,
    L.marks.filter((m) => m.shade === "strong").map((m) => m.k),
  );
}

export const piles: Form = {
  id: "piles",
  // Two groups and one measure are on nearly every table there is, and a table alone can't say that they are alike or that a line matters: the copied numbers and their title do.
  offers: () => [],
  fromFile: () => ({ miss: "piles are drawn from copied averages" }),
  fromCopied: look,
  facts(g) {
    const S = sidesOf(g),
      dp = dpSaid(g) + 1,
      u = unitOf(g),
      m = set<string>(g, "mid", "mean"),
      rows = g.r.names.rows ?? "records",
      hot = alike(g) ? null : burst(g);
    if (S.length < 2) return [{ key: "n", value: 0, dp: 0, says: rows }];
    const [a, b] = S as [Side, Side],
      gap = b.mid - a.mid;
    return [
      ...S.map((q) => ({ key: `mid:${q.name}`, value: q.mid, dp, unit: u, says: `${m} average ${q.name}` })),
      ...(hot
        ? hot.n.map((n, k) => ({ key: `step:${S[k]!.name}`, value: n, dp: 0, says: `${rows} at ${stepSaid(g, hot.from, hot.to)} ${S[k]!.name}` }))
        : []),
      { key: "gap", value: Math.abs(gap), dp, unit: u, says: "difference between them more less" },
      ...(a.mid
        ? [{ key: "pct", value: Math.abs((100 * gap) / a.mid), dp: 1, unit: "%", says: "percent rise fall change lifted cut more less" }]
        : []),
      ...S.map((q) => ({ key: `n:${q.name}`, value: q.is.length, dp: 0, says: `${rows} in ${q.name}` })),
      { key: "n", value: g.n, dp: 0, says: `${rows} in all` },
      { key: "overlap", value: Math.round(overlap(g)), dp: 0, unit: "%", says: "in the same place overlap shared" },
      ...(typeof g.r.set?.line === "number"
        ? [
            {
              key: "line",
              value: g.r.set.line,
              dp: stepDp(g.r.set.line),
              unit: u,
              says: `${set<string>(g, "lineName", "line")} over past limit line`,
            },
          ]
        : []),
      ...(hot
        ? [
            { key: "from", value: baseOf(g) + hot.from * stepOf(g), dp: 2, unit: u, says: "from step" },
            { key: "to", value: baseOf(g) + (hot.to + 1) * stepOf(g), dp: 2, unit: u, says: "to step end" },
          ]
        : []),
    ];
  },
  draw,
  tile(s, g) {
    const S = sidesOf(g),
      B = bins(g, S),
      H = s.tall ?? s.w * 0.75;
    s.h = H;
    if (S.length < 2 || !B.length) return;
    const L = lay(s, g, S, B, 6, s.w - 6, H / 2, H / 2 - 10);
    s.line("ground", `M6 ${r1(H / 2)}H${r1(s.w - 6)}`, "gx-axis");
    s.marks("marks", "soft", L.put.soft, L.rad);
    s.marks("finding", "strong", L.put.strong, L.rad);
    if (typeof g.r.set?.line === "number") s.line("guides", `M${r1(L.x(g.r.set.line))} 4V${r1(H - 4)}`, "gx-axis gx-guide");
    answers(
      s,
      piles,
      g,
      L.marks,
      L.marks.filter((m) => m.shade === "strong").map((m) => m.k),
    );
  },
  count(g, brief) {
    const n = `${number(g.n)} ${g.r.names.rows ?? "records"}, one dot each`;
    return alike(g) ? (brief ? `${n}, the shared ones strongest.` : `${n}. The strongest dots are where both groups have as many.`) : `${n}.`;
  },
  speak(g) {
    const S = sidesOf(g),
      hot = alike(g) ? null : burst(g);
    return `${S.map((q) => `${q.name}, ${set<string>(g, "mid", "mean") === "median" ? "median" : "average"} ${say(q.mid, dpSaid(g), unitOf(g))} from ${number(q.is.length)}`).join("; ")}.${hot ? ` At ${stepSaid(g, hot.from, hot.to)} there are ${hot.n[0]} against ${hot.n[1]}.` : ` ${Math.round(overlap(g))}% of the two groups lies in the same place.`}`;
  },
  table(g) {
    const S = sidesOf(g),
      B = bins(g, S);
    return {
      heads: [cap(g.name("v")), ...S.map((q) => q.name)],
      rows: [
        [set<string>(g, "mid", "mean") === "median" ? "Median" : "Average", ...S.map((q) => say(q.mid, dpSaid(g), unitOf(g)))],
        ...B.map((q) => [stepSaid(g, q.b), ...q.at.map((l) => number(l.length))]),
        ["All", ...S.map((q) => number(q.is.length))],
      ],
    };
  },
  press(g, k) {
    const v = g.val("v")[k],
      q = bins(g).find((b) => v !== null && v !== undefined && b.b === binOf(g, v));
    return {
      title: word(g, "name", k),
      rows: [
        { shade: "soft", text: `${g.name("v")} ${v === null || v === undefined ? "" : say(v, dpOf(g), unitOf(g))}` },
        ...(q
          ? [
              {
                text: `${sidesOf(g)
                  .map((x, s) => `${number(q.at[s]!.length)} ${low(x.name)}`)
                  .join(", ")} at ${stepSaid(g, q.b)}`,
              },
            ]
          : []),
      ],
    };
  },
  own(g) {
    const S = sidesOf(g),
      hot = alike(g) ? null : burst(g);
    if (S.length < 2) return "Nothing to compare";
    if (hot) return `${cap(g.r.names.rows ?? "records")} at ${stepSaid(g, hot.from, hot.to)} went from ${hot.n[0]} to ${hot.n[1]}`;
    const t = `${S[0]!.name} and ${inside(S[1]!.name)} came out alike`;
    return apartBy(S[0]!.v, S[1]!.v) >= 2
      ? `The averages were ${say(S[0]!.mid, dpSaid(g), unitOf(g))} and ${say(S[1]!.mid, dpSaid(g), unitOf(g))}`
      : t.split(" ").length <= 12
        ? t
        : "The two groups came out alike";
  },
  means(g, a) {
    const S = sidesOf(g),
      t = a.title ?? titleOf(g);
    if (S.length < 2) return [{ rule: "M7", what: "one group and nothing to set it against" }];
    if (alike(g) && (SAYS.test(t) || doubts(t) || /\balike\b/.test(t)) && apartBy(S[0]!.v, S[1]!.v) >= 2)
      return [{ rule: "M11", what: "the title says the groups are alike and their averages stand apart" }];
    return [];
  },
};
/** The averages are said as finely as the person said them. */
const dpSaid = (g: Graph) => set(g, "dp", 1);
