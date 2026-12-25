import {
  an,
  answers,
  beside,
  cap,
  colOf,
  dark,
  EDGE,
  fine,
  finish,
  fitRows,
  footAxis,
  groups,
  has,
  leftAxis,
  LEAD,
  low,
  made,
  mean,
  median,
  nice,
  number,
  plainDp,
  plural,
  r1,
  say,
  scale,
  set,
  squash,
  tickSize,
  ticks,
  titleOf,
  under,
  word,
} from "./kit";
import { oneOf } from "../draw/text";
import { timesOff } from "../gates";
import { findRun, sayOf, stretchIn, within, type Run, type Span } from "./course-read";
import type { Fault, Form, Graph, Mark, Offer, Scene, Shade, Told, Vouched } from "./types";

/**
 * Readings in the order they came, one mark for each. Where the run is cut into stretches, a film's scenes or a season's halves, every stretch has its middle value drawn
 * over it. Where several runs stand against each other, two books chapter by chapter, each is drawn over the same width, so that the last third of one lies over the last
 * third of the other, and the stretch the title is about is dark, with its share printed.
 *
 * On the recipe: `set.runs` for several runs, `set.mid` "median" or "average", `set.per` where a reading is a count out of its own size, `set.from` and `set.to` the
 * stretch as shares of the way along, and `set.part` what the words call it.
 */
type One = { i: number; k: number; x: number; v: number | null };
type Part = { k: number; name: string; all: One[]; is: One[]; mid: number };
const runs = (g: Graph) => set(g, "runs", false),
  per = (g: Graph) => set(g, "per", 0),
  midSaid = (g: Graph) => set<string>(g, "mid", "median"),
  spanOf = (g: Graph): Span => ({ from: set(g, "from", 0), to: set(g, "to", 1), says: set(g, "part", "") }),
  one = (g: Graph) => g.name("row"),
  many = (g: Graph) => g.name("rows"),
  unitOf = (g: Graph) => (per(g) ? undefined : g.col("y")?.unit);
function onesOf(g: Graph): One[] {
  const X = g.val("x"),
    Y = g.val("y"),
    O = per(g) ? g.val("of") : [],
    K = g.col("name")?.v ?? [];
  return X.flatMap((x, i) => {
    const y = Y[i] ?? null,
      o = O[i] ?? null,
      k = K[i];
    if (x === null || k === null || k === undefined) return [];
    return [{ i, k, x, v: y === null ? null : per(g) ? (o ? (per(g) * y) / o : null) : y }];
  });
}
function partsOf(g: Graph): Part[] {
  const all = onesOf(g),
    Y = g.val("y"),
    O = per(g) ? g.val("of") : [];
  return (g.col("name")?.levels ?? []).flatMap((name, k) => {
    const mine = all.filter((r) => r.k === k).sort((a, b) => a.x - b.x),
      is = mine.filter((r) => r.v !== null),
      V = is.map((r) => r.v!);
    if (!V.length) return [];
    const mid = per(g)
      ? (per(g) * is.reduce((a, r) => a + Y[r.i]!, 0)) /
        Math.max(
          1e-9,
          is.reduce((a, r) => a + O[r.i]!, 0),
        )
      : midSaid(g) === "median"
        ? median(V)
        : mean(V);
    return [{ k, name, all: mine, is, mid }];
  });
}
const dpOf = (g: Graph) => (per(g) ? 1 : (g.col("y")?.dp ?? 0)),
  dpSaid = (g: Graph, P = partsOf(g)) =>
    per(g)
      ? 1
      : plainDp(
          P.map((p) => p.mid),
          Math.max(dpOf(g), midSaid(g) === "average" ? 1 : 0),
        ),
  val = (g: Graph, v: number, dp = dpSaid(g)) => say(v, dp, unitOf(g));
/** How the stretch a title speaks of stands in one run: how much of the run's whole falls in it, and what its readings come to there and elsewhere. */
type Cut = { p: Part; at: One[]; share: number | null; got: number; of: number; inside: number; rest: number; even: number };
function cutOf(g: Graph, p: Part): Cut {
  const S = spanOf(g),
    Y = g.val("y"),
    O = per(g) ? g.val("of") : [],
    lo = p.all[0]!.x,
    n = p.all.at(-1)!.x - lo + 1,
    at = p.is.filter((r) => within(S, r.x - lo, n)),
    rest = p.is.filter((r) => !at.includes(r)),
    sum = (l: One[], V: (number | null)[]) => l.reduce((a, r) => a + (V[r.i] ?? 0), 0),
    rate = (l: One[]) => (!l.length ? 0 : per(g) ? (per(g) * sum(l, Y)) / Math.max(1e-9, sum(l, O)) : mean(l.map((r) => r.v!))),
    got = sum(at, Y),
    of = sum(p.is, Y);
  return {
    p,
    at,
    share: per(g) && of > 0 ? (100 * got) / of : null,
    got,
    of,
    inside: rate(at),
    rest: rate(rest),
    even: per(g) ? (100 * sum(at, O)) / Math.max(1e-9, sum(p.is, O)) : (100 * at.length) / p.is.length,
  };
}
/** The run or the stretch the title is about: of those it names, the one it names first. */
function leadOf(g: Graph, P = partsOf(g)): number {
  const t = titleOf(g).toLowerCase(),
    d = [...new Set(dark(g).map((i) => g.col("name")!.v![i]!))].filter((k) => P.some((p) => p.k === k)),
    at = (k: number) => {
      const n = P.find((p) => p.k === k)!.name.toLowerCase(),
        i = t.indexOf(n);
      return i >= 0 ? i : t.length;
    };
  return d.sort((a, b) => at(a) - at(b))[0] ?? -1;
}
const darkOf = (g: Graph, P = partsOf(g)): number[] => {
  const l = leadOf(g, P);
  return runs(g) ? [l] : [...new Set(dark(g).map((i) => g.col("name")!.v![i]!))];
};

/* ---------------- from the files ---------------- */

/** "1 kitchen", "2 bus stop": the number only says which came first. */
function bareNames(names: string[]): string[] {
  const m = names.map((n) => /^(\d+)[.:)]?\s+(\D.*)$/.exec(n));
  return m.every((q, i) => q && Number(q[1]) === i + 1) && new Set(m.map((q) => q![2])).size === names.length
    ? m.map((q) => cap(q![2]!))
    : names.map(cap);
}
const noun = (s: string): string =>
    low(oneOf(s) || s)
      .split(" ")
      .at(-1)!,
  WHOLES: Record<number, string> = { 10: "ten", 100: "100", 1000: "1,000", 10000: "10,000", 100000: "100,000" };
function build(t: Parameters<Form["offers"]>[0], f: Run, told: Told, text: string) {
  const x0 = noun(sayOf(t, f.x)),
    row = /^(?:order|sequence|number|step|turn)$/.test(x0) ? (told.rowIs && !/\s/.test(told.rowIs) ? low(told.rowIs) : "reading") : x0,
    byName = noun(sayOf(t, f.by)),
    raw = [...new Set(f.rows.map((i) => squash(f.by.raw[i] ?? "")))],
    names = bareNames(raw),
    nameOf = (i: number) => names[raw.indexOf(squash(f.by.raw[i] ?? ""))]!,
    strong = told.strong.map((s) => names[raw.indexOf(squash(s))] ?? s),
    span = f.kind === "runs" ? (stretchIn(told.title) ?? f.span!) : undefined,
    y0 = sayOf(t, f.y),
    /* "Length" of what: the length of a shot. What is counted in each is so many per one. */ y =
      /^[a-z]+$/i.test(y0) && !low(y0).includes(row) && f.kind === "parts" ? (/[^su]s$/i.test(y0) ? `${y0} per ${row}` : `${row} ${low(y0)}`) : y0,
    ofNoun = f.of
      ? low(sayOf(t, f.of))
          .split(" ")
          .find((w) => new RegExp(`\\b${WHOLES[f.per!] ?? ""}\\s${w}|\\b${f.per}\\s${w}`, "i").test(text))
      : undefined,
    out = f.rows.filter((i) => !has(f.y, i) || (f.of && !has(f.of, i))).length;
  return finish(
    course,
    {
      t,
      data: {
        rows: f.rows.length,
        cols: [
          groups("name", f.rows.map(nameOf), names),
          made(
            "x",
            f.rows.map((i) => f.x.num![i]!),
          ),
          made(
            "y",
            f.rows.map((i) => (has(f.y, i) ? f.y.num![i]! : null)),
            f.y.dp,
            f.y.unit,
          ),
          ...(f.of
            ? [
                made(
                  "of",
                  f.rows.map((i) => (has(f.of!, i) ? f.of!.num![i]! : null)),
                  f.of.dp,
                ),
              ]
            : []),
        ],
      },
      names: {
        name: cap(byName),
        x: cap(row),
        y: cap(y),
        ...(f.of ? { of: cap(sayOf(t, f.of)), scale: `${cap(y)} per ${WHOLES[f.per!]} ${ofNoun ?? low(sayOf(t, f.of))}` } : { scale: cap(y) }),
        row,
        rows: plural(row, 2),
        by: byName,
      },
      y: ["y"],
      set: {
        mid: f.mid,
        ...(f.kind === "runs" ? { runs: true, from: span!.from, to: span!.to, part: span!.says } : {}),
        ...(f.per ? { per: f.per } : {}),
      },
      ...(out && f.kind === "parts" ? { notes: [`${out} ${plural(row, out)} left out, with no ${low(y)} in the file.`] } : {}),
    },
    { ...told, strong },
    text,
  );
}

/* ---------------- drawing ---------------- */

/** Steps that double, where a few readings are many times the usual one: on an even scale the rest would lie flat along the foot. */
const doubles = (V: number[]): boolean => V.length > 3 && Math.min(...V) > 0 && Math.max(...V) > 7 * median(V);
type Axis = { at: ReturnType<typeof scale>; ticks: { v: number; text: string }[]; log: boolean };
function axisOf(g: Graph, V: number[], a: number, b: number, n: number): Axis {
  const u = unitOf(g);
  if (doubles(V)) {
    const lo = Math.floor(Math.log2(Math.min(...V))),
      hi = Math.ceil(Math.log2(Math.max(...V))),
      T = Array.from({ length: hi - lo + 1 }, (_, k) => 2 ** (lo + k));
    return {
      at: scale(2 ** lo, 2 ** hi, a, b, true),
      ticks: T.map((v, i) => ({ v, text: i === T.length - 1 && u ? say(v, 0, u) : v < 1 ? String(v) : number(v, 0) })),
      log: true,
    };
  }
  const [L, H] = nice(Math.min(0, ...V), Math.max(...V, 1e-9), n);
  return {
    at: scale(L, H, a, b),
    ticks: ticks(L, H, n).map((t, i, A) => ({
      v: t.v,
      text: u && (/^[%£$€°]/.test(u) || i === A.length - 1) ? say(t.v, /\.(\d+)/.exec(t.text)?.[1]?.length ?? 0, u) : t.text,
    })),
    log: false,
  };
}
const big = (s: Scene) => (s.phone ? 21 : 25);
/** One run cut into its stretches, along the page on a laptop and down it on a phone, where every stretch has room for its name. */
function parts(s: Scene, g: Graph): void {
  const P = partsOf(g),
    D = darkOf(g, P),
    V = P.flatMap((p) => p.is.map((r) => r.v!)),
    n = P.reduce((a, p) => a + p.all.length, 0),
    z = tickSize(s),
    dp = dpSaid(g, P),
    ink = (p: Part): Exclude<Shade, "ink"> => (D.includes(p.k) ? "strong" : "soft"),
    marks: Mark[] = [],
    lead = leadOf(g, P),
    label = (p: Part, max: number, rows: number) => [
      ...fitRows(s, p.name, max, D.includes(p.k) ? "b" : "r", rows).map((text) => ({
        text,
        weight: D.includes(p.k) ? ("b" as const) : ("r" as const),
        row: true,
      })),
      { text: val(g, p.mid, dp), size: p.k === lead ? big(s) : s.tag, weight: p.k === lead ? ("f" as const) : ("b" as const), row: true },
    ];
  if (s.phone) {
    const L = P.map((p) => label(p, 92, 2)),
      left = Math.min(108, Math.ceil(Math.max(...L.map((l) => s.size(l).w)))) + 12,
      pitch = Math.max(1.7, Math.min(6, 430 / n)),
      name = g.headed(g.name("scale"), unitOf(g)),
      A = axisOf(g, V, left + 4, s.w - EDGE - 10, 4),
      top = 6;
    let y = top;
    const at = P.map((p, i) => {
      const h = Math.max(p.all.length * pitch, s.size(L[i]!).h + 4),
        q = { y, h };
      y += h + 10;
      return q;
    });
    const foot = y - 4;
    for (const t of A.ticks) s.line("ground", `M${r1(A.at(t.v))} ${top - 4}V${r1(foot)}`, "gx-grid");
    P.forEach((p, i) => {
      const q = at[i]!,
        on = D.includes(p.k),
        y0 = q.y + (q.h - p.all.length * pitch) / 2,
        pts = p.is.map((r) => [A.at(r.v!), y0 + (p.all.indexOf(r) + 0.5) * pitch, r] as const);
      if (!A.log) fine(s, "marks", ink(p), pts.map(([x, v]) => `M${r1(A.at(0))} ${r1(v)}H${r1(x)}`).join(""), Math.min(1.6, pitch * 0.5));
      s.marks(
        on ? "finding" : "marks",
        ink(p),
        pts.map(([x, v]) => [x, v]),
        Math.max(1.3, Math.min(2.4, pitch * 0.7)),
        {},
      );
      for (const [x, v, r] of pts) {
        marks.push({ x, y: v, k: r.i, shade: ink(p) });
        s.room.dot(x, v);
      }
      fine(s, on ? "finding>groups" : "guides>groups", on ? "strong" : "ink", `M${r1(A.at(p.mid))} ${r1(q.y)}V${r1(q.y + q.h)}`, on ? 2.4 : 1.3);
      beside(s, on ? "finding>groups" : "groups>groups", L[i]!, 0, q.y + q.h / 2);
    });
    s.h = footAxis(s, A.at, A.ticks, foot, left, s.w - EDGE, name, {});
    said(s, A);
    answers(
      s,
      course,
      g,
      marks,
      marks.filter((m) => m.shade === "strong").map((m) => m.k),
    );
    return;
  }
  const name = g.headed(g.name("scale"), unitOf(g)),
    probe = axisOf(g, V, 1, 0, 6),
    left = Math.ceil(Math.max(...probe.ticks.map((t) => s.m(t.text, z, "r")))) + 14,
    gap = Math.min(12, 90 / P.length),
    right = s.w - EDGE - 4,
    pitch = (right - left - gap * (P.length - 1)) / n;
  let x = left;
  const at = P.map((p) => {
    const q = { x, w: p.all.length * pitch };
    x += q.w + gap;
    return q;
  });
  // Names stand over their own stretch, a step higher where the last one is in the way.
  const L = P.map((p, i) => label(p, Math.max(66, at[i]!.w + gap - 6), 3)),
    tier: number[] = [],
    box = P.map((_, i) => {
      const q = s.size(L[i]!),
        cx = Math.max(left + q.w / 2, Math.min(right - q.w / 2, at[i]!.x + at[i]!.w / 2));
      return { cx, w: q.w, h: q.h };
    });
  box.forEach((b, i) => {
    let t = 0;
    while (box.some((c, j) => j < i && tier[j] === t && c.cx + c.w / 2 + 8 > b.cx - b.w / 2)) t++;
    tier[i] = t;
  });
  const T = Math.max(...tier) + 1,
    high = Array.from({ length: T }, (_, t) => Math.max(...box.filter((_, i) => tier[i] === t).map((b) => b.h))),
    over = fitRows(s, name, s.w, "r", 2).length * z * LEAD + 12,
    top = over + high.reduce((a, b) => a + b + 6, 0) + 4,
    foot = top + 240,
    A = axisOf(g, V, foot, top, 6);
  leftAxis(s, A.at, A.ticks, left - 6, right + 4, name, 0, { grid: true });
  P.forEach((p, i) => {
    const q = at[i]!,
      b = box[i]!,
      on = D.includes(p.k),
      pts = p.is.map((r) => [q.x + (p.all.indexOf(r) + 0.5) * pitch, A.at(r.v!), r] as const),
      y = top - 6 - high.slice(0, tier[i]!).reduce((a, c) => a + c + 6, 0) - b.h;
    if (!A.log)
      fine(s, "marks", ink(p), pts.map(([px, v]) => `M${r1(px)} ${r1(A.at(0))}V${r1(v)}`).join(""), Math.max(0.9, Math.min(2, pitch * 0.4)));
    s.marks(
      on ? "finding" : "marks",
      ink(p),
      pts.map(([px, v]) => [px, v]),
      Math.max(1.6, Math.min(3.4, pitch * 0.62)),
      {},
    );
    for (const [px, v, r] of pts) {
      marks.push({ x: px, y: v, k: r.i, shade: ink(p) });
      s.room.dot(px, v);
    }
    fine(s, on ? "finding>groups" : "guides>groups", on ? "strong" : "ink", `M${r1(q.x)} ${r1(A.at(p.mid))}H${r1(q.x + q.w)}`, on ? 2.6 : 1.4);
    s.write(on ? "finding>groups" : "groups>groups", L[i]!, b.cx, y, "middle", { halo: true });
    if (tier[i]) s.line("guides>groups", `M${r1(q.x + q.w / 2)} ${r1(y + b.h + 1)}V${r1(top - 4)}`, "gx-lead gx-faded");
    if (i) s.line("ground", `M${r1(q.x - gap / 2)} ${r1(top)}V${r1(foot)}`, "gx-axis");
  });
  const first = P[0]!.all[0]!,
    X = (v: number): number => {
      for (let i = 0; i < P.length; i++) {
        const k = P[i]!.all.findIndex((r) => r.x === v);
        if (k >= 0) return at[i]!.x + (k + 0.5) * pitch;
      }
      return left;
    },
    known = new Set(P.flatMap((p) => p.all.map((r) => r.x))),
    lastX = P.at(-1)!.all.at(-1)!.x,
    foots = [
      first.x,
      ...ticks(first.x, lastX, 6)
        .map((t) => t.v)
        .filter((v) => known.has(v) && v > first.x && v < lastX),
      lastX,
    ].map((v) => ({ v, text: number(v, 0) }));
  s.h = footAxis(
    s,
    Object.assign(X, { back: (v: number) => v, lo: first.x, hi: lastX, log: false }),
    foots,
    foot,
    left,
    right,
    `${g.name("x")}, in order`,
    {},
  );
  said(s, A);
  answers(
    s,
    course,
    g,
    marks,
    marks.filter((m) => m.shade === "strong").map((m) => m.k),
  );
}
const said = (s: Scene, A: Axis): void => {
  if (A.log) under(s, s.phone ? "Each line across doubles." : "Each line up doubles.");
};
/** Several runs, one under another and all of one length, with the stretch that is compared dark in the one the title is about. */
function side(s: Scene, g: Graph): void {
  const P = partsOf(g),
    lead = leadOf(g, P),
    z = tickSize(s),
    V = P.flatMap((p) => p.is.map((r) => r.v!)),
    name = g.headed(g.name("scale"), unitOf(g)),
    tall = s.phone ? 84 : 104,
    probe = axisOf(g, V, 1, 0, 3),
    left = Math.ceil(Math.max(...probe.ticks.map((t) => s.m(t.text, z, "r")))) + 14,
    right = s.w - EDGE - 2,
    marks: Mark[] = [],
    dp = dpSaid(g, P),
    part = spanOf(g);
  s.write(
    "ground",
    fitRows(s, name, s.w, "r", 2).map((text) => ({ text, size: z, tone: "muted" as const })),
    0,
    0,
  );
  let y = fitRows(s, name, s.w, "r", 2).length * z * LEAD + 12;
  P.forEach((p, i) => {
    const c = cutOf(g, p),
      on = p.k === lead,
      lo = p.all[0]!.x,
      n = p.all.at(-1)!.x - lo + 1,
      X = (v: number) => left + ((v - lo + 0.5) / n) * (right - left),
      amount = c.share !== null ? say(c.share, 0, "%") : val(g, c.inside, dp),
      words = c.share !== null ? `${number(c.got, 0)} of ${number(c.of, 0)}` : `${val(g, c.rest, dp)} elsewhere`,
      a = X(c.at[0]?.x ?? lo) - (right - left) / n / 2 + 2,
      b = X(c.at.at(-1)?.x ?? lo) + (right - left) / n / 2 - 2,
      tag = [{ text: amount, size: on ? big(s) : s.tag + 2, weight: on ? ("f" as const) : ("b" as const) }, { text: words }],
      q = s.size(tag),
      head = [{ text: p.name, weight: on ? ("b" as const) : ("r" as const), row: true }],
      room = Math.max(q.h, s.size(head).h) + 10,
      top = y + room,
      foot = top + tall,
      A = axisOf(g, V, foot, top, 3),
      mid = Math.max(left + q.w / 2, Math.min(right - q.w / 2, (a + b) / 2)),
      nameLeft = mid - q.w / 2 > left + s.size(head).w + 10;
    leftAxis(s, A.at, A.ticks, left - 4, right, "", 0, { grid: true });
    s.write(
      on ? "finding>groups" : "groups",
      head,
      nameLeft ? left - 4 : right,
      nameLeft ? top - 8 - s.size(head).h : y,
      nameLeft ? "start" : "end",
      {
        halo: true,
      },
    );
    s.write(on ? "finding>groups" : "groups", tag, mid, top - 9 - q.h, "middle", { halo: true });
    s.line(on ? "finding>groups" : "guides>groups", `M${r1(a)} ${r1(top - 1)}V${r1(top - 6)}H${r1(b)}V${r1(top - 1)}`, "gx-lead");
    const wide = Math.max(1.4, Math.min(3, ((right - left) / n) * 0.2)),
      rad = Math.max(1.8, Math.min(3.6, ((right - left) / n) * 0.24));
    for (const inside of [false, true]) {
      const R = p.is.filter((r) => c.at.includes(r) === inside),
        sh: Exclude<Shade, "ink"> = on && inside ? "strong" : "soft";
      fine(s, sh === "strong" ? "finding" : "marks", sh, R.map((r) => `M${r1(X(r.x))} ${r1(A.at(0))}V${r1(A.at(r.v!))}`).join(""), wide);
      s.marks(
        sh === "strong" ? "finding" : "marks",
        sh,
        R.map((r) => [X(r.x), A.at(r.v!)]),
        rad,
        {},
      );
      for (const r of R) marks.push({ x: X(r.x), y: A.at(r.v!), k: r.i, shade: sh });
    }
    fine(s, "guides", "ink", `M${r1(left)} ${r1(A.at(p.mid))}H${r1(right)}`, 1.1);
    for (const r of p.all.filter((q1) => q1.v === null)) {
      const gx = X(r.x);
      s.add("guides>marks", `<circle class="gx-ring" cx="${r1(gx)}" cy="${r1(A.at(0) - 5)}" r="3"/>`);
      marks.push({ x: gx, y: A.at(0) - 5, k: r.i, shade: "quiet" });
    }
    s.room.hold({ x: left, y: top, w: right - left, h: tall }, "mark");
    const hiX = p.all.at(-1)!.x,
      F = [lo, c.at[0]?.x, c.at.at(-1)?.x, hiX].filter((v): v is number => v !== undefined),
      T = [
        ...new Set([
          ...F,
          ...ticks(lo, hiX, 5)
            .map((t) => t.v)
            .filter((v) => Number.isInteger(v) && v > lo && v < hiX && F.every((w) => Math.abs(w - v) > n * 0.09)),
        ]),
      ].sort((u, v) => u - v);
    y =
      footAxis(
        s,
        Object.assign(X, { back: (v: number) => v, lo, hi: hiX, log: false }),
        T.map((v) => ({ v, text: number(v, 0) })),
        foot,
        left,
        right,
        i === P.length - 1 ? g.name("x") : "",
        { gap: 4 },
      ) + (i === P.length - 1 ? 0 : 14);
  });
  s.h = y;
  under(
    s,
    `The level line is each ${g.name("by")}’s ${per(g) ? "rate overall" : midSaid(g)}. ${part.says ? `The bracket marks the ${part.says}.` : ""}`.trim(),
    true,
  );
  if (marks.some((m) => m.shade === "quiet")) under(s, `An open ring is ${an(one(g))} with no number in the file.`, true);
  answers(
    s,
    course,
    g,
    marks,
    marks.filter((m) => m.shade === "strong").map((m) => m.k),
  );
}

/* ---------------- words ---------------- */

const LEAST = /\b(?:shortest|smallest|lowest|fewest|least|lightest|slowest|quietest|briefest)\b/i,
  MOST = /\b(?:longest|largest|highest|biggest|most|greatest|heaviest|tallest|loudest)\b/i,
  LESS = /\b(?:shorter|smaller|lower|fewer|less|briefer)\b/i,
  MORE = /\b(?:longer|larger|higher|bigger|more|greater)\b/i,
  BUNCH =
    /\b(?:mostly|mainly|largely|chiefly|most of|the most|bunch\w*|cluster\w*|concentrat\w*|over half|more than half|the majority|gather\w*|pack\w*)\b/i,
  EVEN = /\b(?:evenly|even|spread (?:out|through\w*)|steadily|the same)\b/i,
  NOT = /\b(?:not|never|no|n[o'’]t|hardly|barely)\b|n['’]t\b/i;
export const course: Form = {
  id: "course",
  offers(t, m) {
    const f = findRun(t, m);
    if (!f) return [];
    const x = noun(sayOf(t, f.x)),
      by = noun(sayOf(t, f.by)),
      y = low(sayOf(t, f.y));
    return [
      {
        form: "course",
        table: t.id,
        parts: { x: f.x.name, y: f.y.name, name: f.by.name, ...(f.of ? { of: f.of.name } : {}) },
        says:
          f.kind === "parts"
            ? `every ${x}’s ${y} in the order they came, with each ${by}’s ${f.mid}`
            : `${y}${f.per ? ` per ${WHOLES[f.per]}` : ""}, ${x} by ${x} in each ${by}, the ${f.span!.says} marked`,
      } satisfies Offer,
    ];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && findRun(t, m);
    return t && f ? build(t, f, told, m.wrote ?? m.text) : { miss: "no readings in the order they came" };
  },
  /** The middle value of every stretch was copied, and the file holds the whole run. */
  fromCopied(p, paper) {
    if (p.kind === "cloud" || p.kind === "dates" || p.across.length > 1 || p.rows.length < 3) return null;
    for (const t of paper.m.tables) {
      const f = findRun(t, paper.m);
      if (!f || f.kind !== "parts") continue;
      const raw = [...new Set(f.rows.map((i) => squash(f.by.raw[i] ?? "")))],
        names = bareNames(raw).map((n) => n.toLowerCase()),
        mid = raw.map((n) => {
          const v = f.rows.filter((i) => squash(f.by.raw[i] ?? "") === n && has(f.y, i)).map((i) => colOf(t, f.y.name)!.num![i]!);
          return f.mid === "median" ? median(v) : mean(v);
        });
      if (p.rows.length !== raw.length) continue;
      const fits = p.rows.every((r) => {
        const k = names.indexOf(squash(r.name).toLowerCase()),
          c = r.cells[0];
        return k >= 0 && !!c && Math.abs(mid[k]! - c.v) <= 0.5 * 10 ** -c.dp + 1e-6;
      });
      if (!fits) continue;
      const made1 = build(
        t,
        f,
        { title: p.title, strong: p.strong, measure: p.measure, ...(p.note ? { note: p.note } : {}), ...(p.tested ? { tested: p.tested } : {}) },
        paper.m.wrote ?? paper.m.text,
      );
      if ("g" in made1 && made1.g.recipe.origin !== "code") return made1;
    }
    return null;
  },
  facts(g) {
    const P = partsOf(g),
      out: Vouched[] = [],
      put = (key: string, value: number, dp: number, says: string, unit?: string, more: Partial<Vouched> = {}) => {
        if (Number.isFinite(value)) out.push({ key, value, dp, ...(unit ? { unit } : {}), says, ...more });
      },
      m = low(g.name("scale")),
      u = unitOf(g),
      dp = Math.max(dpOf(g), 1);
    if (runs(g))
      for (const p of P) {
        const c = cutOf(g, p);
        if (c.share !== null) {
          put(`share:${p.name}`, c.share, 1, `${p.name} share of its ${m} in the ${spanOf(g).says}`, "%");
          put(`got:${p.name}`, c.got, 0, `${p.name} in the ${spanOf(g).says} of`, undefined, { of: c.of, whole: `of:${p.name}` });
          put(`of:${p.name}`, c.of, 0, `${p.name} in all total`);
        }
        put(`in:${p.name}`, c.inside, dp, `${p.name} ${m} in the ${spanOf(g).says}`, u);
        put(`out:${p.name}`, c.rest, dp, `${p.name} ${m} elsewhere the rest before`, u);
        put(`even:${p.name}`, c.even, 1, `${p.name} share if spread evenly expected`, "%");
      }
    for (const p of P) put(`mid:${p.name}`, p.mid, dp, `${p.name} ${midSaid(g)} ${m} overall`, u);
    for (const p of P) {
      const top = p.is.reduce((a, r) => (r.v! > a.v! ? r : a));
      put(`max:${p.name}`, top.v!, dp, `${p.name} longest highest most peak ${m} ${one(g)} ${top.x}`, u);
      put(`n:${p.name}`, p.all.length, 0, `${p.name} ${many(g)}`);
    }
    put(
      "n",
      P.reduce((a, p) => a + p.all.length, 0),
      0,
      `${many(g)} in all`,
    );
    put("parts", P.length, 0, `${plural(g.name("by"), 2)} in all`);
    return out;
  },
  draw: (s, g) => {
    if (!partsOf(g).length) {
      s.h = 60;
      return;
    }
    if (runs(g)) side(s, g);
    else parts(s, g);
  },
  tile(s, g) {
    const P = partsOf(g),
      H = s.tall ?? s.w * 0.75,
      marks: Mark[] = [];
    s.h = H;
    if (!P.length) return;
    const D = darkOf(g, P),
      V = P.flatMap((p) => p.is.map((r) => r.v!));
    if (runs(g)) {
      const h = (H - 12) / P.length;
      P.forEach((p, i) => {
        const c = cutOf(g, p),
          lo = p.all[0]!.x,
          n = p.all.at(-1)!.x - lo + 1,
          A = axisOf(g, V, 6 + h * (i + 1) - 5, 6 + h * i + 5, 3);
        for (const r of p.is) {
          const sh = D.includes(p.k) && c.at.includes(r) ? ("strong" as const) : ("soft" as const),
            x = 8 + ((r.x - lo + 0.5) / n) * (s.w - 16);
          fine(s, sh === "strong" ? "finding" : "marks", sh, `M${r1(x)} ${r1(A.at(0))}V${r1(A.at(r.v!))}`, Math.min(3, ((s.w - 16) / n) * 0.4));
          marks.push({ x, y: A.at(r.v!), k: r.i, shade: sh });
        }
      });
    } else {
      const n = P.reduce((a, p) => a + p.all.length, 0),
        gap = Math.min(5, 40 / P.length),
        pitch = (s.w - 18 - gap * (P.length - 1)) / n,
        A = axisOf(g, V, H - 9, 9, 4);
      let x = 9;
      for (const p of P) {
        const on = D.includes(p.k),
          sh = on ? ("strong" as const) : ("soft" as const),
          pts = p.is.map((r) => [x + (p.all.indexOf(r) + 0.5) * pitch, A.at(r.v!), r] as const);
        s.marks(
          on ? "finding" : "marks",
          sh,
          pts.map(([a, b]) => [a, b]),
          Math.max(1.3, Math.min(2.6, pitch * 0.7)),
          {},
        );
        for (const [a, b, r] of pts) marks.push({ x: a, y: b, k: r.i, shade: sh });
        fine(
          s,
          on ? "finding>groups" : "guides>groups",
          on ? "strong" : "ink",
          `M${r1(x)} ${r1(A.at(p.mid))}H${r1(x + p.all.length * pitch)}`,
          on ? 2.6 : 1.4,
        );
        x += p.all.length * pitch + gap;
      }
    }
    answers(
      s,
      course,
      g,
      marks,
      marks.filter((m) => m.shade === "strong").map((m) => m.k),
    );
  },
  key(g) {
    const P = partsOf(g),
      p = P.find((q) => q.k === leadOf(g, P));
    if (!p) return [];
    const c = runs(g) ? cutOf(g, p) : null;
    return [{ shade: "strong", name: p.name, text: c && c.share !== null ? say(c.share, 0, "%") : val(g, c ? c.inside : p.mid) }];
  },
  count(g, short1) {
    const n = partsOf(g).reduce((a, p) => a + p.all.length, 0),
      by = g.name("by"),
      ends = new Set(partsOf(g).map((p) => p.all.length)).size > 1;
    if (runs(g))
      return short1
        ? `Each stem is ${an(one(g))}, the ${spanOf(g).says} bracketed.`
        : `Each stem is ${an(one(g))}, the ${spanOf(g).says} bracketed${ends ? `. Every ${by} is drawn the same length` : ""}.`;
    return short1
      ? `Each dot is ${an(one(g))}, each line ${an(midSaid(g))}.`
      : `${number(n, 0)} ${many(g)}, a dot each. The line over each ${by} is its ${midSaid(g)}.`;
  },
  speak(g) {
    const P = partsOf(g);
    if (!P.length) return "No readings are left.";
    if (runs(g))
      return P.map((p) => {
        const c = cutOf(g, p);
        return c.share !== null
          ? `${p.name}: ${say(c.share, 0, "%")} in the ${spanOf(g).says}, ${number(c.got, 0)} of ${number(c.of, 0)}, where ${say(c.even, 0, "%")} would fall if spread evenly.`
          : `${p.name}: ${val(g, c.inside)} in the ${spanOf(g).says} and ${val(g, c.rest)} elsewhere.`;
      }).join(" ");
    return `The ${midSaid(g)} ${low(g.name("scale"))} in each ${g.name("by")}: ${P.map((p) => `${p.name} ${val(g, p.mid)}`).join(", ")}.`;
  },
  table(g) {
    const P = partsOf(g),
      all = P.flatMap((p) => p.all.map((r) => ({ p, r }))),
      many1 = all.length > 60,
      S = spanOf(g);
    if (runs(g) || many1)
      return {
        heads: [
          g.name("name"),
          cap(many(g)),
          cap(per(g) ? "overall" : midSaid(g)),
          ...(runs(g) ? [`In the ${S.says}`, "Elsewhere", per(g) ? "Share of its total" : "Highest"] : ["Lowest", "Highest"]),
        ],
        rows: P.map((p) => {
          const c = runs(g) ? cutOf(g, p) : null,
            V = p.is.map((r) => r.v!);
          return [
            p.name,
            number(p.all.length, 0),
            val(g, p.mid),
            ...(c
              ? [
                  val(g, c.inside),
                  val(g, c.rest),
                  c.share !== null ? `${say(c.share, 0, "%")}, ${number(c.got, 0)} of ${number(c.of, 0)}` : val(g, Math.max(...V)),
                ]
              : [val(g, Math.min(...V), dpOf(g)), val(g, Math.max(...V), dpOf(g))]),
          ];
        }),
      };
    return {
      heads: [g.name("name"), g.name("x"), g.name("scale")],
      rows: [
        ...P.map((p) => [p.name, midSaid(g), val(g, p.mid)]),
        ...all.map(({ p, r }) => [p.name, number(r.x, 0), r.v === null ? "none in the file" : val(g, r.v, dpOf(g))]),
      ],
    };
  },
  press(g, k) {
    const P = partsOf(g),
      p = P.find((q) => q.all.some((r) => r.i === k)) ?? P[0]!,
      r = p.all.find((q) => q.i === k) ?? p.all[0]!,
      on = darkOf(g, P).includes(p.k);
    return {
      title: `${p.name}, ${one(g)} ${number(r.x, 0)}`,
      rows: [
        {
          shade: r.v === null ? ("quiet" as const) : on ? ("strong" as const) : ("soft" as const),
          text: r.v === null ? "No number in the file" : `${g.name("scale")} ${val(g, r.v, dpOf(g))}`,
        },
        ...(per(g) && r.v !== null
          ? [{ text: `${number(g.val("y")[r.i]!, 0)} in ${number(g.val("of")[r.i]!, 0)}` }]
          : [{ text: `${cap(midSaid(g))} of its ${g.name("by")} ${val(g, p.mid)}` }]),
      ],
    };
  },
  own(g) {
    const P = partsOf(g);
    if (!P.length) return "No readings are left";
    const p = P.find((q) => q.k === leadOf(g, P)) ?? (runs(g) ? P[0]! : P.reduce((a, q) => (q.mid < a.mid ? q : a)));
    if (runs(g)) {
      const c = cutOf(g, p);
      return c.share !== null
        ? `${p.name} had ${say(c.share, 0, "%")} of its total in the ${spanOf(g).says}`
        : `${p.name} averaged ${val(g, c.inside)} in its ${spanOf(g).says}`;
    }
    const m = P.map((q) => q.mid),
      w =
        p.mid === Math.min(...m)
          ? `had the lowest ${midSaid(g)}`
          : p.mid === Math.max(...m)
            ? `had the highest ${midSaid(g)}`
            : `had a ${midSaid(g)}`,
      t = `${p.name} ${w} ${low(g.name("scale"))}${/ a /.test(` ${w}`) ? " of" : ","} ${val(g, p.mid)}`;
    return t.split(/\s+/).length <= 13 ? t : `${p.name} ${w}, ${val(g, p.mid)}`;
  },
  means(g, a): Fault[] {
    const P = partsOf(g),
      t = a.title ?? titleOf(g),
      bad = (what: string): Fault[] => [{ rule: "M11", what }];
    if (P.length < 2) return [{ rule: "M7", what: "only one stretch is left" }];
    const p = P.find((q) => q.k === leadOf(g, P));
    if (!p) return [{ rule: "M5", what: `the title names no ${g.name("by")} of the picture`, ask: `Which ${g.name("by")} is the finding about?` }];
    if (g.r.origin === "code") return t === course.own(g) ? [] : bad("the readings have changed since this title was worked out");
    if (NOT.test(t)) return [];
    if (runs(g)) {
      const c = cutOf(g, p),
        S = stretchIn(t),
        here = S && Math.abs(S.from - spanOf(g).from) < 1e-9 && Math.abs(S.to - spanOf(g).to) < 1e-9;
      if (S && !here) return bad("the title speaks of another stretch");
      const cutAt = t.search(/,|\b(?:while|but|and|whereas)\b/),
        clause = cutAt > 0 ? t.slice(0, cutAt) : t,
        rest = cutAt > 0 ? t.slice(cutAt) : "";
      if (here && BUNCH.test(clause) && (c.share !== null ? c.share <= 50 : c.inside <= c.rest))
        return bad(`its ${spanOf(g).says} doesn't hold most of them`);
      if (here && !BUNCH.test(clause) && MORE.test(clause) && c.inside <= c.rest) return bad(`its ${spanOf(g).says} is no higher than the rest`);
      if (here && LESS.test(clause) && c.inside >= c.rest) return bad(`its ${spanOf(g).says} is no lower than the rest`);
      const other = P.find((q) => q.k !== p.k && rest.toLowerCase().includes(q.name.toLowerCase())),
        even = other && EVEN.test(rest) ? other : EVEN.test(clause) && !BUNCH.test(clause) ? p : null;
      if (even) {
        const e = cutOf(g, even),
          r = e.rest ? e.inside / e.rest : 1;
        if (r > 1.5 || r < 0.67) return bad(`${even.name} isn't spread evenly`);
      }
      return [];
    }
    const M = P.map((q) => q.mid),
      else1 = P.filter((q) => q !== p).flatMap((q) => q.is.map((r) => r.v!)),
      off = timesOff(t, p.mid, [...P.filter((q) => q !== p).map((q) => q.mid), (midSaid(g) === "median" ? median : mean)(else1)]);
    if (off) return bad(off);
    if (LEAST.test(t) && !MOST.test(t) && p.mid > Math.min(...M) + 1e-9) return bad("another stretch is lower");
    if (MOST.test(t) && !LEAST.test(t) && p.mid < Math.max(...M) - 1e-9) return bad("another stretch is higher");
    const than = P.find((q) => q.k !== p.k && new RegExp(`\\bthan\\b.*${q.name.split(" ")[0]!.replace(/[^\w]/g, ".")}`, "i").test(t));
    if (than && LESS.test(t) !== MORE.test(t) && (LESS.test(t) ? p.mid >= than.mid : p.mid <= than.mid)) return bad("it is the other way round");
    return [];
  },
};
