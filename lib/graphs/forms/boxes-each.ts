import { pile } from "@/components/graphs/draw/marks";
import * as X from "./boxes-cross";
import {
  answers,
  beside,
  cap,
  colOf,
  EDGE,
  fine,
  finish,
  fitRows,
  footAxis,
  groups,
  has,
  kept,
  LEAD,
  low,
  made,
  mean,
  number,
  plainScale,
  r1,
  say,
  scale,
  set,
  short,
  titleOf,
  type Axis,
  plural,
} from "./kit";
import type { Around, Fault, Form, Graph, Made, Material, Offer, Readout, Scene, Sheet, Table, Told, Vouched } from "./types";

/**
 * Every reading in its own group, and an average for each group through them. With two sets, such as a first version and a last, each group has a lane for
 * each: the first above and lighter, the second under it and darker, with their two averages side by side at the end of the row.
 */
export const isEach = (g: Graph): boolean => set<string>(g, "way", "quarters") === "each" || X.isCross(g);
/**
 * With `per` on the recipe a dot is a rate worked out from two columns, 4 falls in 250 bed days as 16 in 1,000, and a group's line is the rate of everything in it
 * taken together: all its counts over all its words. That isn't the average of the dots, so the line under the title says which it is.
 */
const perOf = (g: Graph): number => set(g, "per", 0);
const RATES = new WeakMap<Graph, (number | null)[]>();
const valuesOf = (g: Graph): (number | null)[] => {
  if (!perOf(g)) return g.val("v");
  const had = RATES.get(g);
  if (had) return had;
  const a = g.val("top"),
    b = g.val("under"),
    v = a.map((x, i) => (x === null || !b[i] || b[i]! <= 0 ? null : (x / b[i]!) * perOf(g)));
  RATES.set(g, v);
  return v;
};
const centreOf = (g: Graph, is: readonly number[], v: readonly number[]): number => {
  if (!perOf(g)) return mean([...v]);
  const a = g.val("top"),
    b = g.val("under");
  return (is.reduce((n, i) => n + a[i]!, 0) / is.reduce((n, i) => n + b[i]!, 0)) * perOf(g);
};
type Lane = { name: number; set: number; is: number[]; v: number[]; at: number };
const lanesOf = (g: Graph): Lane[] => {
  const N = g.col("name")?.v ?? [],
    S = g.col("set")?.v ?? [],
    V = valuesOf(g),
    out = new Map<string, Lane>();
  V.forEach((v, i) => {
    const n = N[i],
      s = S[i] ?? 0;
    if (v === null || n === null || n === undefined) return;
    const k = `${n}|${s}`,
      q = out.get(k) ?? out.set(k, { name: n, set: s, is: [], v: [], at: 0 }).get(k)!;
    q.is.push(i);
    q.v.push(v);
  });
  return [...out.values()].map((q) => ({ ...q, at: centreOf(g, q.is, q.v) })).sort((a, b) => a.name - b.name || a.set - b.set);
};
const namesIn = (g: Graph): string[] => g.col("name")?.levels ?? [],
  setsIn = (g: Graph): string[] => g.col("set")?.levels ?? [],
  unit = (g: Graph) => g.col("v")?.unit ?? (set(g, "unit", "") || undefined),
  dpIn = (g: Graph) => g.col("v")?.dp ?? dpOf(g);
const dpOf = (g: Graph): number => {
    const m = Math.max(...lanesOf(g).map((q) => Math.abs(q.at)));
    return m >= 1000 ? 0 : m < 1 ? 2 : 1;
  },
  said = (g: Graph, v: number) => say(v, dpOf(g), unit(g)),
  one = (g: Graph) => g.r.names.row ?? "reading",
  many = (g: Graph) => g.r.names.rows ?? "readings";
const hotIn = (g: Graph): number[] => {
  const w = (g.r.strongs ?? []).map((q) => q.toLowerCase());
  return namesIn(g).flatMap((n, k) => (w.includes(n.toLowerCase()) ? [k] : []));
};

export function fromFile(f: Form, o: Offer, told: Told, m: Material, t: Table): Made {
  const n = colOf(t, o.parts.name),
    v = colOf(t, o.parts.v),
    s = colOf(t, o.parts.set);
  if (!n || (!v && !o.parts.top)) return { miss: "no readings in groups" };
  const top = colOf(t, o.parts.top),
    below = colOf(t, o.parts.under),
    per = Number(o.set?.per) || 0,
    rate = !!top && !!below && per > 0,
    rows = kept(t).filter((i) => (rate ? has(top!, i) && has(below!, i) && below!.num![i]! > 0 : has(v!, i)) && n.raw[i]),
    tail = /^(.*?),\s*([^,\s]{1,10})$/.exec(told.measure ?? "");
  // Groups with no order of their own stand from the most down.
  if (rate && !n.ordered) {
    const by = new Map<string, [number, number]>();
    for (const i of rows) {
      const q = by.get(n.raw[i]!) ?? by.set(n.raw[i]!, [0, 0]).get(n.raw[i]!)!;
      q[0] += top.num![i]!;
      q[1] += below.num![i]!;
    }
    const at = (i: number) => by.get(n.raw[i]!)![0] / by.get(n.raw[i]!)![1];
    rows.sort((a, b) => at(b) - at(a) || a - b);
  }
  const levels = [...new Set(rows.map((i) => n.raw[i]!))],
    strongs = told.strong.filter((q) => levels.some((l) => l.toLowerCase() === q.toLowerCase()));
  return finish(
    f,
    {
      t,
      y: [rate ? "top" : "v"],
      names: {
        name: o.parts.name!,
        v: cap(
          tail?.[1] ??
            (rate
              ? (told.measure || undefined)?.replace(/,?\s+(?:by|for each|in each|across)\s+[a-z ]{3,24}$/i, "")
              : /^(?:reading|value|result|measurement)\b/i.test(v!.name)
                ? told.measure || undefined
                : undefined) ??
            (v ?? { name: String(o.set?.said ?? "Rate") }).name.replace(/\s*\([^)]*\)$/, ""),
        ),
        ...(rate
          ? {
              top: cap(low(top.name)),
              under: cap(low(below.name)),
              group: low(told.rowIs && !/^(?:row|id)$/i.test(told.rowIs) ? told.rowIs : n.name),
            }
          : {}),
        row: t.rowName === "row" ? "reading" : low(t.rowName),
        rows: t.rowName === "row" ? "readings" : plural(low(t.rowName), 2),
        ...(s ? { set: "Set" } : {}),
      },
      data: {
        rows: rows.length,
        cols: [
          groups(
            "name",
            rows.map((i) => n.raw[i]!),
          ),
          ...(rate
            ? ([
                made(
                  "top",
                  rows.map((i) => top.num![i]!),
                  top.dp,
                ),
                made(
                  "under",
                  rows.map((i) => below.num![i]!),
                  below.dp,
                ),
              ] as const)
            : [
                made(
                  "v",
                  rows.map((i) => v!.num![i]!),
                  v!.dp,
                  v!.unit,
                ),
              ]),
          ...(s
            ? [
                groups(
                  "set",
                  rows.map((i) => s.raw[i]!),
                ),
              ]
            : []),
        ],
      },
      set: {
        way: "each",
        ...(typeof o.set?.from === "number" ? { from: o.set.from, to: o.set.to! } : {}),
        ...(rate ? { per, ...(o.set?.unit ? { unit: o.set.unit } : {}), many: String(o.set?.many ?? low(below.name)) } : {}),
      },
    },
    { ...told, strong: strongs },
    m.wrote ?? m.text,
  );
}
export function facts(g: Graph): Vouched[] {
  if (X.isCross(g)) return X.facts(g);
  const L = lanesOf(g),
    S = setsIn(g),
    N = namesIn(g),
    d = dpOf(g),
    u = unit(g),
    out: Vouched[] = L.map((q) => ({
      key: `at:${q.name}:${q.set}`,
      value: q.at,
      dp: d,
      unit: u,
      says: `${perOf(g) ? "rate" : "average"} ${N[q.name]} ${S[q.set] ?? ""}`,
    }));
  if (S.length === 2)
    for (const [k, n] of N.entries()) {
      const a = L.find((q) => q.name === k && q.set === 0),
        b = L.find((q) => q.name === k && q.set === 1);
      if (a && b) {
        out.push({ key: `by:${k}`, value: Math.abs(b.at - a.at), dp: d, unit: u, says: `change fell rose difference ${n}` });
        if (a.at > 0) out.push({ key: `by%:${k}`, value: (100 * Math.abs(b.at - a.at)) / a.at, dp: 0, unit: "%", says: `change fell rose cut ${n}` });
      }
    }
  for (const [k, n] of (S.length ? S : [""]).entries()) {
    const v = L.filter((q) => q.set === k).flatMap((q) => q.v);
    if (v.length)
      out.push(
        { key: `n:${k}`, value: v.length, dp: 0, says: `${many(g)} ${n}` },
        {
          key: `all:${k}`,
          value: centreOf(
            g,
            L.filter((q) => q.set === k).flatMap((q) => q.is),
            v,
          ),
          dp: d,
          unit: u,
          says: `average overall ${n}`,
        },
      );
  }
  return [...out, { key: "rows", value: g.n, dp: 0, says: `${many(g)} in all` }];
}
const axisOf = (g: Graph, a: number, b: number, n: number): Axis => {
  const v = lanesOf(g).flatMap((q) => q.v),
    // A score has its own two ends: a scale from 1 to 5 has no nought on it.
    of = set(g, "from", NaN),
    to = set(g, "to", NaN),
    lo = Math.min(...v, ...(of < to ? [of] : [])),
    hi = Math.max(...v, ...(of < to ? [to] : [])),
    full = plainScale(lo, hi, a, b, { zero: !(of < to) && lo >= 0 && lo < hi * 0.45, n, unit: unit(g) }),
    from = Math.min(full.ticks[0]!.v, lo),
    T = full.ticks.filter((t) => t.v <= hi).map((t) => t.v);
  /* One long one should not leave half the page to nothing. */ return {
    at: scale(from, hi + (hi - from) * 0.02, a, b),
    ticks: T.map((v, i) => ({
      v,
      text: /^[%\u00a3$\u20ac\u00b0]/.test(unit(g) ?? "") || i === T.length - 1 ? say(v, fine0(T), unit(g)) : number(v, fine0(T)),
    })),
  };
};
const fine0 = (T: readonly number[]): number =>
  T.every((v) => Math.abs(v - Math.round(v)) < 1e-9) ? 0 : T.every((v) => Math.abs(v * 10 - Math.round(v * 10)) < 1e-6) ? 1 : 2;
export function draw(s: Scene, f: Form, g: Graph): void {
  if (X.isCross(g)) return X.draw(s, f, g);
  const L = lanesOf(g),
    N = namesIn(g),
    S = setsIn(g),
    two = S.length > 1,
    hot = hotIn(g),
    z = s.tag,
    row = z * LEAD,
    big = z + 3;
  if (!L.length) {
    s.h = 40;
    return;
  }
  const headed = two ? S.map((n, k) => [{ text: cap(n), weight: k ? ("b" as const) : ("r" as const) }]) : [],
    cellW = Math.max(...L.map((q) => s.m(said(g, q.at), big, "b")), ...(s.phone ? [] : headed.map((q) => s.size(q).w))) + (s.phone ? 10 : 20),
    numW = cellW * (two ? 2 : 1),
    nameW = s.phone ? 0 : Math.min(s.w * 0.28, Math.max(...N.map((n) => s.m(short(n), z, "b")))) + 4;
  const left = s.phone ? 6 : nameW + 20,
    right = s.w - EDGE - numW - 14,
    axis = axisOf(g, left, right, s.phone ? 3 : 5),
    x = axis.at,
    n = Math.max(...L.map((q) => q.v.length)),
    rad = n > 200 ? 1.8 : n > 60 ? 2.4 : 3,
    // Two readings at one place are two dots: they stand over each other, and the row is as tall as its tallest pile needs.
    room = two ? 20 : 32,
    piles = new Map(
      L.map((q) => [
        q,
        pile(
          q.v.map((v) => x(v)),
          2 * rad + 0.5,
          room,
        ),
      ]),
    ),
    highs = N.map((_, i) => Math.max(0, ...L.filter((q) => q.name === i).flatMap((q) => piles.get(q)!.map(Math.abs))) + rad),
    lanes = highs.map((h) => (two ? Math.max(17, 2 * h + 4) : 0)),
    talls = highs.map((h, i) => (two ? Math.max(58, 2 * lanes[i]! + 14) : Math.max(44, 2 * h + 16)) + (s.phone ? row + 2 : 0)),
    head = two ? (s.phone && Math.max(...headed.map((q) => s.size(q).w)) > cellW - 8 ? row * 2 + 12 : row + 12) : 6,
    colX = (k: number) => s.w - EDGE - (two ? (1 - k) * cellW : 0);
  // The heads of the two columns of numbers are the key as well: each has its own shade beside it.
  if (two)
    headed.forEach((q, k) => {
      const w = s.size(q).w,
        wide = head > row + 20,
        X = colX(k),
        y = wide && !k ? 0 : head - row - 10,
        x1 = wide ? s.w - EDGE : X;
      s.marks("groups", k ? "strong" : "soft", [[x1 - w - 9, y + row / 2]], 4, { sole: true });
      s.write("groups", q, x1, y, "end");
    });
  const marks: { x: number; y: number; k: number; shade: "strong" | "soft" }[] = [];
  N.forEach((name, i) => {
    const tall = talls[i]!,
      lane = lanes[i]!,
      high = highs[i]!,
      top = head + talls.slice(0, i).reduce((a, b) => a + b, 0),
      mid = top + (s.phone ? row + 2 : 0) + (tall - (s.phone ? row + 2 : 0)) / 2,
      on = hot.includes(i),
      rows = fitRows(s, short(name), s.phone ? right : nameW, on ? "b" : "r", 2).map((text) => ({
        text,
        weight: on ? ("b" as const) : ("r" as const),
        row: true,
      }));
    if (s.phone) s.write(on ? "finding>marks" : "groups>marks", rows, 0, top + 6, "start");
    else beside(s, on ? "finding>marks" : "groups>marks", rows, 0, mid);
    for (const q of L.filter((r) => r.name === i)) {
      const dark = two ? q.set === 1 : on || !hot.length,
        shade = dark ? ("strong" as const) : ("soft" as const),
        y = mid + (two ? (q.set ? lane / 2 : -lane / 2) : 0),
        X = x(q.at);
      fine(s, "marks", shade, `M${r1(x(Math.min(...q.v)))} ${r1(y)}H${r1(x(Math.max(...q.v)))}`, 1);
      s.marks(
        "marks",
        shade,
        q.v.map((v, j) => [x(v), y + piles.get(q)![j]!]),
        rad,
        { halo: true },
      );
      s.line(
        on ? "finding>groups" : "groups",
        `M${r1(X)} ${r1(y - lane / 2 - (two ? 0.5 : Math.max(10, high + 2)))}V${r1(y + lane / 2 + (two ? 0.5 : Math.max(10, high + 2)))}`,
        `gx-run gx-s-${two && !q.set ? "quiet" : "ink"}`,
      );
      q.is.forEach((k, j) => marks.push({ x: x(q.v[j]!), y: y + piles.get(q)![j]!, k, shade }));
      beside(
        s,
        on ? "finding>groups" : "groups",
        [{ text: said(g, q.at), size: on ? big : z, weight: on && dark ? ("f" as const) : dark ? ("b" as const) : ("r" as const) }],
        colX(q.set),
        mid,
        "end",
      );
    }
  });
  const foot = head + talls.reduce((a, b) => a + b, 0) + 4;
  s.h = footAxis(s, x, axis.ticks, foot, left, right, g.name("v"));
  answers(
    s,
    f,
    g,
    marks,
    L.filter((q) => hot.includes(q.name))
      .sort((a, b) => b.set - a.set)
      .flatMap((q) => q.is)
      .slice(0, 1),
  );
}
export function tile(s: Scene, f: Form, g: Graph): void {
  if (X.isCross(g)) return X.tile(s, f, g);
  const L = lanesOf(g),
    H = s.tall ?? s.w * 0.75,
    x = axisOf(g, 10, s.w - 10, 4).at,
    step = H / L.length,
    marks: { x: number; y: number; k: number; shade: "strong" | "soft" }[] = [];
  s.h = H;
  L.forEach((q, j) => {
    const y = step * (j + 0.5),
      shade = setsIn(g).length < 2 || q.set ? ("strong" as const) : ("soft" as const);
    s.marks(
      "marks",
      shade,
      q.v.map((v) => [x(v), y]),
      2,
      { halo: true },
    );
    s.line("groups", `M${r1(x(q.at))} ${r1(y - Math.min(9, step * 0.42))}V${r1(y + Math.min(9, step * 0.42))}`, "gx-run gx-s-ink");
    q.is.forEach((k, i) => marks.push({ x: x(q.v[i]!), y, k, shade }));
  });
  answers(s, f, g, marks, []);
}
export const count = (g: Graph, short1 = false): string =>
  X.isCross(g)
    ? X.count(g)
    : perOf(g)
      ? short1
        ? `Dots are ${many(g)}; the line is the whole ${low(g.name("group"))}'s ${set(g, "many", "")} together.`
        : `Each dot is one ${one(g)}. The line is its whole ${low(g.name("group"))}'s ${set(g, "many", "")} together.`
      : `Each dot is one ${one(g)}; the upright line is the average.`;
export const speak = (g: Graph): string => {
  if (X.isCross(g)) return X.speak(g);
  const L = lanesOf(g),
    S = setsIn(g),
    H = hotIn(g),
    N = namesIn(g)
      .map((n, k) => ({ n, k }))
      .sort((a, b) => Number(H.includes(b.k)) - Number(H.includes(a.k)));
  return `${number(g.n)} ${many(g)}. ${N.slice(0, 10)
    .map(
      ({ n, k }) =>
        `${n}, ${perOf(g) ? "all together" : "average"} ${L.filter((q) => q.name === k)
          .map((q) => `${said(g, q.at)}${S[q.set] ? ` in the ${low(S[q.set]!)}` : ""}`)
          .join(" and ")}`,
    )
    .join("; ")}.`;
};
export const table = (g: Graph): Sheet => {
  if (X.isCross(g)) return X.table(g);
  const L = lanesOf(g),
    N = namesIn(g),
    S = setsIn(g),
    c = (v: number) => say(v, dpIn(g), unit(g));
  return {
    heads: [cap(g.name("name")), ...(S.length ? ["Set"] : []), "How many", perOf(g) ? "All together" : "Average", "Least", "Most"],
    rows: L.map((q) => [
      N[q.name]!,
      ...(S.length ? [cap(S[q.set]!)] : []),
      number(q.v.length),
      said(g, q.at),
      c(Math.min(...q.v)),
      c(Math.max(...q.v)),
    ]),
  };
};
export const press = (g: Graph, k: number): Readout => {
  if (X.isCross(g)) return X.press(g, k);
  const q = lanesOf(g).find((r) => r.is.includes(k))!,
    S = setsIn(g);
  return {
    title: namesIn(g)[q.name]!,
    rows: [
      {
        shade: !S.length || q.set ? "strong" : "soft",
        text: `${S.length ? `${cap(S[q.set]!)}, o` : "O"}ne ${one(g)}: ${say(valuesOf(g)[k]!, Math.min(1, dpIn(g)), unit(g))}`,
      },
      ...(perOf(g) ? [{ text: `${number(g.val("top")[k]!)} in ${number(g.val("under")[k]!)} ${set(g, "many", "")}` }] : []),
      { text: `${perOf(g) ? `All ${number(q.v.length)} together` : `Average of ${number(q.v.length)}`}: ${said(g, q.at)}` },
    ],
  };
};
export const own = (g: Graph): string => {
  if (X.isCross(g)) return X.own(g);
  const L = lanesOf(g),
    N = namesIn(g),
    S = setsIn(g),
    all = (k: number) => {
      const q = L.filter((r) => r.set === k);
      return centreOf(
        g,
        q.flatMap((r) => r.is),
        q.flatMap((r) => r.v),
      );
    };
  if (S.length > 1) {
    const D = N.flatMap((n, k) => {
      const a = L.find((q) => q.name === k && q.set === 0),
        b = L.find((q) => q.name === k && q.set === 1);
      return a && b ? [{ n, a: a.at, b: b.at }] : [];
    }).sort((p, q) => Math.abs(q.b - q.a) - Math.abs(p.b - p.a))[0];
    if (D) return `${D.n} went from ${said(g, D.a)} to ${said(g, D.b)}`;
    return `The average was ${said(g, all(0))}, then ${said(g, all(1))}`;
  }
  const q = [...L].sort((a, b) => b.at - a.at)[0]!;
  return perOf(g) ? `${N[q.name]} had the highest rate, ${said(g, q.at)}` : `${N[q.name]} had the highest average, ${said(g, q.at)}`;
};
/** "Crossroads the most, roundabouts the fewest": a group a part of the title calls the most has to have the highest line, unless the word is hedged. */
function ends(L: readonly Lane[], N: readonly string[], t: string): string[] {
  const by = [...L].sort((a, b) => b.at - a.at);
  return t.split(/,|;|\bbut\b|\band\b|\bwhile\b/i).flatMap((part) => {
    const who = N.flatMap((n, k) => (new RegExp(`(?<!\\w)${n.toLowerCase().replace(/[^\w ]/g, "\\$&")}(?!\\w)`).test(part.toLowerCase()) ? [k] : [])),
      way = /\b(?:most|highest|largest|longest|greatest)\b/i.test(part) ? 1 : /\b(?:fewest|least|lowest|smallest|shortest)\b/i.test(part) ? -1 : 0;
    if (who.length !== 1 || !way || /\b(?:not|never|almost|nearly|second|one of|among|most of|at (?:most|least))\b/i.test(part)) return [];
    const end = way > 0 ? by[0]! : by.at(-1)!,
      it = L.find((q) => q.name === who[0]);
    return it && it.at !== end.at ? [`${N[who[0]!]} isn't the ${way > 0 ? "highest" : "lowest"}`] : [];
  });
}
/** "Shorter in the argument" has to be shorter there, from the first set to the second. */
export function means(g: Graph, a: Around): Fault[] {
  if (X.isCross(g)) return X.means(g, a);
  const L = lanesOf(g),
    S = setsIn(g),
    N = namesIn(g),
    t = a.title ?? titleOf(g);
  if (g.n < 4 || N.length < 2) return [{ rule: "M7", what: "too few readings to group" }];
  if (!S.length) return ends(L, N, t).map((what) => ({ rule: "M11" as const, what }));
  if (S.length !== 2) return [];
  for (const part of t.split(/,|;|\bbut\b|\band\b|\bwhile\b/i)) {
    const who = N.flatMap((n, k) =>
      new RegExp(`\\b${n.toLowerCase().split(/\s+/).at(-1)!.replace(/[^\w]/g, "")}`).test(part.toLowerCase()) ? [k] : [],
    );
    if (who.length !== 1) continue;
    const p = L.find((q) => q.name === who[0] && q.set === 0),
      q = L.find((r) => r.name === who[0] && r.set === 1);
    if (!p || !q) continue;
    const down = /\b(?:shorter|quicker|faster|fell|lower|less|fewer|dropped|cut)\b/i.test(part),
      up = /\b(?:longer|slower|rose|higher|more|grew)\b/i.test(part);
    if (down !== up && (down ? q.at >= p.at : q.at <= p.at))
      return [{ rule: "M11", what: `${N[who[0]!]} went from ${said(g, p.at)} to ${said(g, q.at)}` }];
  }
  return [];
}
