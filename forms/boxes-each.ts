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
} from "./kit";
import type { Around, Fault, Form, Graph, Made, Material, Offer, Readout, Scene, Sheet, Table, Told, Vouched } from "./types";

/**
 * Every reading in its own group, and an average for each group through them. With two sets, such as a first version and a last, each group has a lane for
 * each: the first above and lighter, the second under it and darker, with their two averages side by side at the end of the row.
 */
export const isEach = (g: Graph): boolean => set<string>(g, "way", "quarters") === "each";
type Lane = { name: number; set: number; is: number[]; v: number[]; at: number };
const lanesOf = (g: Graph): Lane[] => {
  const N = g.col("name")?.v ?? [],
    S = g.col("set")?.v ?? [],
    V = g.val("v"),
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
  return [...out.values()].map((q) => ({ ...q, at: mean(q.v) })).sort((a, b) => a.name - b.name || a.set - b.set);
};
const namesIn = (g: Graph): string[] => g.col("name")?.levels ?? [],
  setsIn = (g: Graph): string[] => g.col("set")?.levels ?? [],
  unit = (g: Graph) => g.col("v")?.unit;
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
  if (!n || !v) return { miss: "no readings in groups" };
  const rows = kept(t).filter((i) => has(v, i) && n.raw[i]),
    tail = /^(.*?),\s*([^,\s]{1,10})$/.exec(told.measure ?? "");
  const levels = [...new Set(rows.map((i) => n.raw[i]!))],
    strongs = told.strong.filter((q) => levels.some((l) => l.toLowerCase() === q.toLowerCase()));
  return finish(
    f,
    {
      t,
      y: ["v"],
      names: {
        name: o.parts.name!,
        v: cap(tail?.[1] ?? v.name.replace(/\s*\([^)]*\)$/, "")),
        row: t.rowName === "row" ? "reading" : low(t.rowName),
        rows: t.rowName === "row" ? "readings" : `${low(t.rowName)}s`,
        ...(s ? { set: "Set" } : {}),
      },
      data: {
        rows: rows.length,
        cols: [
          groups(
            "name",
            rows.map((i) => n.raw[i]!),
          ),
          made(
            "v",
            rows.map((i) => v.num![i]!),
            v.dp,
            v.unit,
          ),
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
      set: { way: "each" },
    },
    { ...told, strong: strongs },
    m.wrote ?? m.text,
  );
}
export function facts(g: Graph): Vouched[] {
  const L = lanesOf(g),
    S = setsIn(g),
    N = namesIn(g),
    d = dpOf(g),
    u = unit(g),
    out: Vouched[] = L.map((q) => ({ key: `at:${q.name}:${q.set}`, value: q.at, dp: d, unit: u, says: `average ${N[q.name]} ${S[q.set] ?? ""}` }));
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
        { key: `all:${k}`, value: mean(v), dp: d, unit: u, says: `average overall ${n}` },
      );
  }
  return [...out, { key: "rows", value: g.n, dp: 0, says: `${many(g)} in all` }];
}
const axisOf = (g: Graph, a: number, b: number, n: number): Axis => {
  const v = lanesOf(g).flatMap((q) => q.v),
    lo = Math.min(...v),
    hi = Math.max(...v),
    full = plainScale(lo, hi, a, b, { zero: lo >= 0 && lo < hi * 0.45, n, unit: unit(g) }),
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
    lane = two ? 17 : 0,
    tall = (two ? 58 : 44) + (s.phone ? row + 2 : 0),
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
      s.marks("groups", k ? "strong" : "soft", [[x1 - w - 9, y + row / 2]], 4);
      s.write("groups", q, x1, y, "end");
    });
  const marks: { x: number; y: number; k: number; shade: "strong" | "soft" }[] = [],
    n = Math.max(...L.map((q) => q.v.length)),
    rad = n > 200 ? 1.8 : n > 60 ? 2.4 : 3;
  N.forEach((name, i) => {
    const top = head + i * tall,
      mid = top + (s.phone ? row + 2 : 0) + (tall - (s.phone ? row + 2 : 0)) / 2,
      on = hot.includes(i),
      rows = fitRows(s, short(name), s.phone ? right : nameW, on ? "b" : "r", 2).map((text) => ({
        text,
        weight: on ? ("b" as const) : ("r" as const),
        row: true,
      }));
    if (s.phone) s.write(on ? "finding" : "groups", rows, 0, top + 6, "start");
    else beside(s, on ? "finding" : "groups", rows, 0, mid);
    for (const q of L.filter((r) => r.name === i)) {
      const dark = !two || q.set === 1,
        shade = dark ? ("strong" as const) : ("soft" as const),
        y = mid + (two ? (q.set ? lane / 2 : -lane / 2) : 0),
        X = x(q.at);
      fine(s, "marks", shade, `M${r1(x(Math.min(...q.v)))} ${r1(y)}H${r1(x(Math.max(...q.v)))}`, 1);
      s.marks(
        "marks",
        shade,
        q.v.map((v) => [x(v), y]),
        rad,
        { halo: true },
      );
      s.line(
        on ? "finding" : "groups",
        `M${r1(X)} ${r1(y - lane / 2 - (two ? 0.5 : 10))}V${r1(y + lane / 2 + (two ? 0.5 : 10))}`,
        `gx-run gx-s-${two && !q.set ? "quiet" : "ink"}`,
      );
      q.is.forEach((k, j) => marks.push({ x: x(q.v[j]!), y, k, shade }));
      beside(
        s,
        on ? "finding" : "groups",
        [{ text: said(g, q.at), size: on ? big : z, weight: on && dark ? ("f" as const) : dark ? ("b" as const) : ("r" as const) }],
        colX(q.set),
        mid,
        "end",
      );
    }
  });
  const foot = head + N.length * tall + 4;
  s.h = footAxis(s, x, axis.ticks, foot, left, right, g.name("v"));
  answers(
    s,
    f,
    g,
    marks,
    L.filter((q) => hot.includes(q.name))
      .flatMap((q) => q.is)
      .slice(0, 1),
  );
}
export function tile(s: Scene, f: Form, g: Graph): void {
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
export const count = (g: Graph): string => `Each dot is one ${one(g)}; the upright line is the average.`;
export const speak = (g: Graph): string => {
  const L = lanesOf(g),
    S = setsIn(g),
    H = hotIn(g),
    N = namesIn(g)
      .map((n, k) => ({ n, k }))
      .sort((a, b) => Number(H.includes(b.k)) - Number(H.includes(a.k)));
  return `${number(g.n)} ${many(g)}. ${N.slice(0, 10)
    .map(
      ({ n, k }) =>
        `${n}, average ${L.filter((q) => q.name === k)
          .map((q) => `${said(g, q.at)}${S[q.set] ? ` in the ${low(S[q.set]!)}` : ""}`)
          .join(" and ")}`,
    )
    .join("; ")}.`;
};
export const table = (g: Graph): Sheet => {
  const L = lanesOf(g),
    N = namesIn(g),
    S = setsIn(g),
    c = (v: number) => say(v, g.col("v")?.dp ?? 0, unit(g));
  return {
    heads: [cap(g.name("name")), ...(S.length ? ["Set"] : []), "How many", "Average", "Least", "Most"],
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
  const q = lanesOf(g).find((r) => r.is.includes(k))!,
    S = setsIn(g);
  return {
    title: namesIn(g)[q.name]!,
    rows: [
      {
        shade: !S.length || q.set ? "strong" : "soft",
        text: `${S.length ? `${cap(S[q.set]!)}, o` : "O"}ne ${one(g)}: ${say(g.val("v")[k]!, Math.min(1, g.col("v")?.dp ?? 0), unit(g))}`,
      },
      { text: `Average of ${number(q.v.length)}: ${said(g, q.at)}` },
    ],
  };
};
export const own = (g: Graph): string => {
  const L = lanesOf(g),
    N = namesIn(g),
    S = setsIn(g),
    all = (k: number) => mean(L.filter((q) => q.set === k).flatMap((q) => q.v));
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
  return `${N[q.name]} had the highest average, ${said(g, q.at)}`;
};
/** "Shorter in the argument" has to be shorter there, from the first set to the second. */
export function means(g: Graph, a: Around): Fault[] {
  const L = lanesOf(g),
    S = setsIn(g),
    N = namesIn(g),
    t = a.title ?? titleOf(g);
  if (g.n < 4 || N.length < 2) return [{ rule: "M7", what: "too few readings to group" }];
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
