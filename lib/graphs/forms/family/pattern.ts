import { tickSize } from "@/components/graphs/draw/plane";
import { written } from "../../written";
import { answers, dots, finish, footAxis, leftAxis, low, made, number, plainScale, r1, say, scale, set, titleOf } from "../kit";
import { big, count, ran, tight, type Kin, type P } from "./shared";
import { amounts, isDoubt, measured } from "./long";
import type { Col } from "../../table";
import type { Graph, Material, Table, Vouched } from "../types";

/**
 * A scan across something with a known shape: light through one slit or two, a peak in a spectrum. The readings are dots, the write-up's own expression is fitted to them
 * again from nothing, and what the curve misses stands in a strip under it on the same places. It is drawn only where the new fit gives the write-up's numbers back.
 */

export type Shape = "slits" | "slit" | "gauss" | "lorentz";
const NAMES: Record<Shape, string> = { slits: "two slits", slit: "one slit", gauss: "bell curve", lorentz: "resonance curve" };
/** Two slits: height, middle, how often it goes bright, how wide the whole is. One slit has no third. A bell or a resonance: height, middle, width, floor. */
const sinc = (v: number) => (Math.abs(v) < 1e-9 ? 1 : Math.sin(v) / v);
export function shapeAt(f: Shape, p: readonly number[], x: number): number {
  const u = x - p[1]!;
  if (f === "slits") return p[0]! * sinc(p[3]! * u) ** 2 * Math.cos(p[2]! * u) ** 2;
  if (f === "slit") return p[0]! * sinc(p[2]! * u) ** 2;
  if (f === "gauss") return p[3]! + p[0]! * Math.exp(-(u * u) / (2 * p[2]! ** 2));
  return p[3]! + p[0]! / (1 + (u / p[2]!) ** 2);
}
const missOf = (f: Shape, p: readonly number[], q: readonly P[]) => q.reduce((n, [x, y]) => n + (y - shapeAt(f, p, x)) ** 2, 0);
/** Least squares by steps, each one held back until it helps. */
export function settle(f: Shape, from: readonly number[], q: readonly P[], turns = 40): { p: number[]; miss: number } {
  let p = [...from],
    miss = missOf(f, p, q),
    hold = 1e-2;
  const n = p.length;
  for (let t = 0; t < turns; t++) {
    const A = Array.from({ length: n }, () => new Array<number>(n + 1).fill(0)),
      h = p.map((v) => Math.max(1e-7, Math.abs(v) * 1e-5));
    for (const [x, y] of q) {
      const at = shapeAt(f, p, x),
        J = p.map(
          (_, i) =>
            (shapeAt(
              f,
              p.map((v, j) => (j === i ? v + h[i]! : v)),
              x,
            ) -
              at) /
            h[i]!,
        );
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) A[i]![j]! += J[i]! * J[j]!;
        A[i]![n]! += J[i]! * (y - at);
      }
    }
    let better = false;
    for (let k = 0; k < 8 && !better; k++) {
      const M = A.map((r, i) => r.map((v, j) => (i === j ? v * (1 + hold) + 1e-30 : v)));
      for (let i = 0; i < n; i++) {
        const r = M.slice(i).reduce((b, row, k2) => (Math.abs(row[i]!) > Math.abs(M[b]![i]!) ? i + k2 : b), i);
        [M[i], M[r]] = [M[r]!, M[i]!];
        for (let j = 0; j < n; j++) {
          if (j === i || !M[i]![i]) continue;
          const v = M[j]![i]! / M[i]![i]!;
          for (let c = i; c <= n; c++) M[j]![c]! -= v * M[i]![c]!;
        }
      }
      const to = p.map((v, i) => v + M[i]![n]! / (M[i]![i]! || 1)),
        now = to.every(Number.isFinite) ? missOf(f, to, q) : Infinity;
      if (now < miss) {
        better = miss - now > miss * 1e-10;
        p = to;
        miss = now;
        hold = Math.max(1e-9, hold / 6);
        if (!better) return { p, miss };
      } else hold *= 8;
    }
    if (!better) break;
  }
  return { p, miss };
}
/** The best fit from many starts: the readings are thinned for the search and all used at the end. */
export function fitShape(f: Shape, q: readonly P[]): { p: number[]; miss: number } | null {
  if (q.length < 12) return null;
  const X = q.map((r) => r[0]),
    ys = q.map((r) => r[1]),
    [lo, hi] = [Math.min(...X), Math.max(...X)],
    span = hi - lo,
    top = q.reduce((a, b) => (b[1] > a[1] ? b : a)),
    base = [...ys].sort((a, b) => a - b)[Math.floor(ys.length * 0.1)]!,
    step = span / (q.length - 1),
    some = q.length > 160 ? q.filter((_, i) => i % Math.ceil(q.length / 160) === 0) : q,
    starts: number[][] = [];
  if (f === "slits") {
    // How often the brightness comes and goes is the strongest wave in the readings.
    const mean = ys.reduce((a, b) => a + b, 0) / ys.length,
      power: [number, number][] = [];
    for (let b = (Math.PI / span) * 2; b < Math.PI / (3 * step); b += Math.PI / span / 4) {
      let [c, s] = [0, 0];
      for (const [x, y] of q) {
        c += (y - mean) * Math.cos(2 * b * x);
        s += (y - mean) * Math.sin(2 * b * x);
      }
      power.push([b, c * c + s * s]);
    }
    const tops = power
      .filter((v, i) => i && i < power.length - 1 && v[1] > power[i - 1]![1] && v[1] > power[i + 1]![1])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    for (const [b] of tops) for (const k of [2.5, 4, 6, 9]) starts.push([top[1], top[0], b, b / k]);
  } else
    for (const k of [30, 14, 7, 3.5, 2])
      starts.push(f === "slit" ? [top[1], top[0], (Math.PI * k) / span / 2] : [top[1] - base, top[0], span / k / 2, base]);
  const got = starts.map((p) => settle(f, p, some, 12)).sort((a, b) => a.miss - b.miss)[0];
  return got ? settle(f, got.p, q) : null;
}

/* ---------------- the write-up's own fit ---------------- */

const SAID: [Shape, RegExp][] = [
  ["slits", /\b(?:double|two|twin)[- ]slits?\b/i],
  ["slit", /\bsingle[- ]slit\b/i],
  ["lorentz", /\blorentz(?:ian)?\b/i],
  ["gauss", /\bgaussian\b|\bbell[- ](?:curve|shaped)\b/i],
];
type Scan = { x: Col; y: Col; shape: Shape; p: number[]; q: P[]; off: P[]; dark: number; reach?: number };
/** A number a line over the table, or a sentence, gives for a thing: "Dark reading (V),0.071". */
function given(t: Table, m: Material, re: RegExp, unit?: RegExp): number | null {
  for (const l of [...(t.over ?? []), ...m.sentences.map((q) => q.text)]) {
    if (!re.test(l)) continue;
    const at = l.search(re),
      w = written(l.replace(/,(?=\S)/g, ", ")).filter(
        (v) => !unit || unit.test(v.unit ?? "") || new RegExp(`\\((?:${unit.source.replace(/[\^$]/g, "")})\\)`).test(l),
      );
    if (w.length) return w.sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at))[0]!.v;
  }
  return null;
}
type Lens = { wave: number; far: number };
/** What light it was and how far off the screen stood, in the scan's own unit, from which a pattern's spacing gives the slits themselves. */
function lensOf(t: Table, m: Material, unit?: string): Lens | null {
  const per: Record<string, number> = { mm: 1e3, cm: 1e2, m: 1 },
    u = per[unit ?? ""];
  if (!u) return null;
  const nm = given(t, m, /\b(?:laser|wavelength|nm)\b/i, /^nm$/),
    far = given(t, m, /\b(?:to (?:the )?(?:sensor|screen|detector|wall)|away|distance)\b/i, /^m$/);
  return nm && far && nm > 200 && nm < 2000 && far > 0.05 && far < 50 ? { wave: nm * 1e-9 * u, far: far * u } : null;
}
/** What a fit says in the words of its subject, each with the numbers a write-up would give. */
export function saysOfShape(f: Shape, p: readonly number[], rms: number, lens: number): { key: string; v: number; says: string }[] {
  const out = [
    { key: "mid", v: p[1]!, says: "centre middle position of the pattern peak" },
    { key: "peak", v: p[0]!, says: "peak height" },
    { key: "rms", v: rms, says: "rms residual left over scatter" },
  ];
  if (f === "slits" || f === "slit") {
    const wide = Math.abs(f === "slits" ? p[3]! : p[2]!);
    if (lens) {
      if (f === "slits") out.unshift({ key: "apart", v: (Math.abs(p[2]!) * lens) / Math.PI, says: "slit separation apart spacing d" });
      out.splice(f === "slits" ? 1 : 0, 0, { key: "wide", v: (wide * lens) / Math.PI, says: "slit width wide a" });
    }
    if (f === "slits") out.push({ key: "fringe", v: Math.PI / Math.abs(p[2]!), says: "fringes apart fringe spacing" });
    out.push({ key: "zero", v: Math.PI / wide, says: "envelope reaches zero either side first dark" });
  } else {
    const w = Math.abs(p[2]!);
    out.unshift({ key: "half", v: f === "gauss" ? w * 2.35482 : w * 2, says: "full width at half maximum fwhm linewidth" });
    out.push({ key: "sd", v: w, says: "sigma standard deviation half width" });
    if (f === "lorentz") out.push({ key: "sharp", v: Math.abs(p[1]! / (2 * w)), says: "quality factor q" });
  }
  return out;
}
const SCANS = new WeakMap<Table, Scan | null>();
function scanOf(t: Table, m: Material): Scan | null {
  if (SCANS.has(t)) return SCANS.get(t)!;
  let out: Scan | null = null;
  const text = m.wrote ?? m.text,
    fit = m.sentences.some((q) => /\b(?:fit|fits|fitted|fitting)\b/i.test(q.text)),
    shape = SAID.find(([, re]) => re.test(text))?.[0],
    nums = amounts(t);
  if (fit && shape && t.from.kind !== "doc-table" && t.n >= 20 && t.n <= 6000 && !t.cols.some((c) => c.type === "group" && !c.made)) {
    const on = Array.from({ length: t.n }, (_, i) => i),
      x = nums.find((c) => on.every((i) => Number.isFinite(c.num![i]!)) && on.every((i) => !i || c.num![i]! > c.num![i - 1]!)),
      ys = nums.filter((c) => c !== x && !isDoubt(c));
    if (x && ys.length === 1) {
      const y = ys[0]!,
        dark = /\b(?:subtract\w*|took off|taken off|background|dark reading)\b/i.test(text)
          ? (given(t, m, /\b(?:dark (?:reading|level|current|signal)|background|laser off)\b/i) ?? 0)
          : 0,
        pts = on.filter((i) => Number.isFinite(y.num![i]!)),
        q = pts.filter((i) => t.keep[i] !== 0).map((i): P => [x.num![i]!, y.num![i]! - dark]),
        off = pts.filter((i) => t.keep[i] === 0).map((i): P => [x.num![i]!, y.num![i]! - dark]),
        got = fitShape(shape, q);
      if (got) {
        const lens = lensOf(t, m, x.unit),
          reach = lens ? lens.wave * lens.far : 0,
          n = q.length,
          S = saysOfShape(shape, got.p, Math.sqrt(got.miss / n), reach),
          mean = q.reduce((a, b) => a + b[1], 0) / n,
          r2 = 1 - got.miss / q.reduce((a, b) => a + (b[1] - mean) ** 2, 0),
          told = [...written(text), ...m.sentences.flatMap((s) => written(s.text))],
          scale1 = (u?: string) => (u && y.unit && u !== y.unit && u.endsWith(y.unit) && u[0] === "m" ? 1000 : 1),
          hits = S.filter(
            (s) =>
              s.v &&
              told.some(
                (w) =>
                  w.v &&
                  (w.dp > 0 || w.v > 9) &&
                  Math.abs(Math.abs(s.v) * scale1(w.unit) - Math.abs(w.v)) <= (s.key === "zero" || s.key === "rms" ? 1 : 0.5) * 10 ** -w.dp + 1e-12,
              ),
          );
        // A peak's middle and its width, each to a decimal place, are enough by themselves where the curve goes through nearly everything.
        const peak = shape === "gauss" || shape === "lorentz",
          sharp = peak && r2 > 0.98 && ["mid", "half"].every((k) => hits.some((h) => h.key === k));
        if (sharp || (hits.length >= 3 && r2 > 0.9)) out = { x, y, shape, p: got.p, q, off, dark, ...(reach ? { reach } : {}) };
      }
    }
  }
  SCANS.set(t, out);
  return out;
}

/** "the bell curve fitted to them", and "the fitted curve for two slits". */
const curveOf = (f: Shape): string => (f === "gauss" || f === "lorentz" ? `the ${NAMES[f]} fitted to them` : `the fitted curve for ${NAMES[f]}`);
/** What the middle of a peak runs along in a unit the reader of files doesn't know by itself: "Energy (keV)". */
const bracketed = (c: Col): string | undefined => c.unit ?? /\(([A-Za-z\u00b5\u03bc\u00c5][\w\u00b5/^-]{0,7})\)\s*$/.exec(c.name)?.[1];

/* ---------------- asking the graph ---------------- */

type Dot = { x: number; y: number; i: number };
type Fit = { shape: Shape; on: Dot[]; off: Dot[]; p: number[]; rms: number; at: (x: number) => number };
const FITS = new WeakMap<Graph, Fit>();
function fitOf(g: Graph): Fit {
  const had = FITS.get(g);
  if (had) return had;
  const all = g.val("x").flatMap((x, i) => (x === null || g.val("y")[i] === null ? [] : [{ x, y: g.val("y")[i]!, i }])),
    out = g.col("out") ? g.val("out") : [],
    on = all.filter((d) => !out[d.i]),
    off = all.filter((d) => !!out[d.i]),
    shape = set(g, "shape", "gauss") as Shape,
    got =
      on.length > 5
        ? settle(
            shape,
            set<number[]>(g, "fit", []),
            on.map((d): P => [d.x, d.y]),
            20,
          )
        : { p: set<number[]>(g, "fit", []), miss: 0 },
    fit: Fit = { shape, on, off, p: got.p, rms: Math.sqrt(got.miss / Math.max(1, on.length)), at: (x) => shapeAt(shape, got.p, x) };
  FITS.set(g, fit);
  return fit;
}
const dy = (g: Graph) => g.col("y")?.dp ?? 0;
type Slits = { apart?: [number, number]; wide?: [number, number] };
/** What the label says of the slits, next to what the fit gives: 0.25 against 0.2509. */
const labelled = (g: Graph) => set<number[]>(g, "label", []);
const slits = (g: Graph): Slits => {
  const S = saysOfShape(fitOf(g).shape, fitOf(g).p, 0, set(g, "reach", 0)),
    v = (k: string) => S.find((q) => q.key === k)?.v,
    [a, w] = labelled(g),
    [d, e] = [v("apart"), v("wide")];
  return { ...(d ? { apart: [d, a ?? 0] } : {}), ...(e ? { wide: [e, w ?? 0] } : {}) };
};

export const pattern: Kin = {
  offers(t, m) {
    const q = scanOf(t, m);
    return q
      ? [
          {
            form: "family",
            table: t.id,
            parts: { x: q.x.name, y: q.y.name },
            set: { kind: "pattern" },
            says: `every reading with ${curveOf(q.shape)}, and what it missed`,
          },
        ]
      : [];
  },
  made(f, o, told, m) {
    const t = m.tables.find((q) => q.id === o.table)!,
      q = scanOf(t, m);
    if (!q) return { miss: "no fit gave the write-up's numbers" };
    const rows = [...q.q.map((r) => ({ r, out: 0 })), ...q.off.map((r) => ({ r, out: 1 }))].sort((a, b) => a.r[0] - b.r[0]),
      x = measured(q.x, m),
      y = measured(q.y, m),
      xu = x.unit ?? (q.shape === "gauss" || q.shape === "lorentz" ? bracketed(q.x) : undefined),
      // The width with as many decimals as the write-up gives it.
      wide = saysOfShape(q.shape, q.p, 0, 0).find((s) => s.key === "half")?.v,
      dp = wide
        ? Math.min(
            2,
            ...written(m.wrote ?? m.text)
              .filter((w) => w.dp > 0 && Math.abs(w.v - wide) <= 0.5 * 10 ** -w.dp)
              .map((w) => w.dp),
          )
        : 2,
      S = saysOfShape(q.shape, q.p, 0, q.reach ?? 0),
      label = ["apart", "wide"].map((k) => {
        const v = S.find((s) => s.key === k)?.v;
        if (!v) return 0;
        return (
          m.sentences
            .filter((s) => /\b(?:label\w*|nominal|stated|supplier|maker|manufacturer)\b/i.test(s.text))
            .flatMap((s) => written(s.text))
            .filter((w) => w.dp > 0 && Math.abs(w.v - v) < v * 0.12)
            .sort((a, b) => a.dp - b.dp)[0]?.v ?? 0
        );
      }),
      yy = /^(?:sensor|detector|signal|reading|output)$/i.test(y.name) || y.name === "Voltage" ? "Light reading" : y.name;
    return finish(
      f,
      {
        t,
        data: {
          rows: rows.length,
          cols: [
            made(
              "x",
              rows.map((r) => r.r[0]),
              q.x.dp,
              xu,
            ),
            made(
              "y",
              rows.map((r) => r.r[1]),
              Math.max(q.y.dp, 3),
              y.unit,
            ),
            ...(q.off.length
              ? [
                  made(
                    "out",
                    rows.map((r) => r.out),
                    0,
                  ),
                ]
              : []),
          ],
        },
        names: { x: x.name, y: q.shape === "slits" || q.shape === "slit" ? yy : y.name, row: "reading", rows: "readings" },
        set: {
          kind: "pattern",
          shape: q.shape,
          fit: q.p,
          ...(dp < 2 ? { dp } : {}),
          ...(q.reach ? { reach: q.reach } : {}),
          ...(label.some(Boolean) ? { label } : {}),
        },
        y: ["y"],
        notes: [
          ...(q.dark ? [`The reading in the dark, ${say(q.dark, 3, y.unit)}, is taken off every one.`] : []),
          "The curve is fitted again here from the readings, and gives the write-up's own numbers.",
        ],
      },
      { ...told, strong: [] },
      m.wrote ?? m.text,
    );
  },
  facts(g) {
    const q = fitOf(g),
      xu = g.col("x")?.unit,
      yu = g.col("y")?.unit,
      out: Vouched[] = [];
    for (const s of saysOfShape(q.shape, q.p, q.rms, set(g, "reach", 0))) {
      const y = s.key === "peak" || s.key === "rms",
        dp = s.key === "apart" || s.key === "wide" ? 4 : y ? dy(g) : s.key === "sharp" ? 1 : s.key === "half" ? set(g, "dp", 2) : 2;
      out.push({ key: s.key, value: s.v, dp, says: s.says, ...(s.key === "sharp" ? {} : { unit: y ? yu : xu }) });
    }
    out.push({ key: "n", value: q.on.length, dp: 0, says: "readings the curve is fitted to" });
    return out;
  },
  draw(f, s, g) {
    const q = fitOf(g),
      z = tickSize(s),
      all = [...q.on, ...q.off];
    if (all.length < 6 || q.p.length < 3) {
      s.h = 60;
      return;
    }
    const xs = all.map((d) => d.x),
      ys = all.map((d) => d.y),
      yu = g.col("y")?.unit,
      xu = g.col("x")?.unit,
      [x0, x1] = [Math.min(...xs), Math.max(...xs)],
      // On a phone a many-banded pattern leaves no clear corner, so what the fit gives stands over the curve.
      over = s.phone
        ? (["apart", "wide"] as const).flatMap((k) => {
            const e = slits(g)[k];
            return e
              ? [
                  [
                    { text: `${k === "apart" ? "Slits " : ""}${number(e[0], 4)}${xu ? ` ${xu}` : ""} ${k}`, weight: "b" as const },
                    ...(e[1] ? [{ text: ` labelled ${number(e[1], 2)}` }] : []),
                  ],
                ]
              : [];
          })
        : [],
      down = over.length ? over.length * (s.tag * 1.4) + 10 : 0,
      top = down + z * 1.24 + 18,
      foot = top + (s.phone ? 250 : 290),
      YS = tight(Math.min(0, ...ys), Math.max(...ys, q.p[0]!), foot, top, { n: 5, air: 0.03 }),
      miss = q.on.map((d) => d.y - q.at(d.x)),
      big1 = Math.max(...miss.map(Math.abs)),
      half = Math.max(big1, q.rms * 3),
      strip = foot + z * 1.24 + 26,
      deep = s.phone ? 62 : 70,
      r = plainScale(-half, half, strip + deep, strip, { n: 2 }),
      left = Math.ceil(Math.max(...[...YS.ticks, ...r.ticks].map((t) => s.m(t.text, z, "r")))) + 12,
      right = s.w - 10,
      XS = tight(x0, x1, left + 4, right, { n: s.phone ? 4 : 7, ...(xu ? { unit: xu } : {}) }),
      x = XS.at,
      y = YS.at,
      rad = Math.max(1.5, Math.min(3, ((right - left) / all.length) * 0.75));
    leftAxis(s, y, YS.ticks, left, right, `${g.name("y")}${yu ? `, ${yu}` : ""}`, down, { grid: true });
    over.forEach((row, k) => {
      let at = 0;
      for (const l of row) {
        s.write("finding", [l], at, k * s.tag * 1.4);
        at += s.size([l]).w + 5;
      }
    });
    const steps = Math.ceil((right - left) / 1.5),
      curve = Array.from({ length: steps + 1 }, (_, k): P => {
        const v = x0 + ((x1 - x0) * k) / steps;
        return [x(v), y(q.at(v))];
      });
    ran(s, "finding", "strong", curve, s.phone ? 1.4 : 1.7);
    dots(
      s,
      "marks",
      "soft",
      q.on.map((d): P => [x(d.x), y(d.y)]),
      rad,
    );
    if (q.shape === "gauss" || q.shape === "lorentz") {
      // Its width, where it is measured: half of the way up from the floor.
      const w = saysOfShape(q.shape, q.p, 0, 0).find((t) => t.key === "half")!.v / 2,
        [a, b] = [Math.max(x0, q.p[1]! - w), Math.min(x1, q.p[1]! + w)],
        h = y(q.p[3]! + q.p[0]! / 2);
      if (b > a) s.line("finding", `M${r1(x(a))} ${r1(h)}H${r1(x(b))}M${r1(x(a))} ${r1(h - 5)}v10M${r1(x(b))} ${r1(h - 5)}v10`, "gx-lead");
    }
    if (q.off.length)
      dots(
        s,
        "marks",
        "quiet",
        q.off.map((d): P => [x(d.x), y(d.y)]),
        rad + 1.2,
      );
    const box = { x: left + 2, y: top - 14, w: right - left - 2, h: foot - top },
      S = saysOfShape(q.shape, q.p, q.rms, set(g, "reach", 0)),
      v = (k: string) => S.find((t) => t.key === k)?.v ?? 0,
      L = slits(g);
    // What the fit gives, in the clear corner beside the tallest peak, with what the label says after it.
    const told = (["apart", "wide"] as const).flatMap((k) => {
      const e = L[k];
      return e
        ? [
            { text: `${k === "apart" ? "Slits " : ""}${number(e[0], 4)}${xu ? ` ${xu}` : ""} ${k}`, weight: "b" as const },
            ...(e[1] ? [{ text: `labelled ${number(e[1], 2)}` }] : []),
          ]
        : [];
    });
    const words = told.length
        ? told
        : [
            big(s, say(v("half") || v("fringe") || v("zero"), set(g, "dp", 2), xu)),
            { text: v("half") ? "wide at half its height" : v("fringe") ? "from one bright band to the next" : "from the middle to the dark" },
          ],
      size = s.size(words),
      spots: P[] = [];
    for (const px of [right - size.w, left + 8]) for (let py = top - 6; py < top + (foot - top) * 0.45; py += 8) spots.push([px, py]);
    const spot = spots.find(([px, py]) => {
      const b = { x: px - 4, y: py, w: size.w + 6, h: size.h };
      return !s.room.under(b) && s.room.free(b, 4);
    });
    if (!over.length && spot) s.write("finding", words, spot[0], spot[1], "start", { halo: true });
    else if (!over.length) s.below.push(`${words.map((w) => w.text).join(" ")}.`);
    for (const d of q.off.slice(0, 1)) s.callout("groups>marks", [[{ text: "left out" }]], { x: x(d.x), y: y(d.y), r: 4 }, box, { near: 8, far: 80 });
    // The strip under it, on the same places: how far each reading stands from the curve.
    s.write("ground", [{ text: `What the curve missed${yu ? `, ${yu}` : ""}`, size: z, tone: "muted" as const }], 0, foot + 14);
    for (const t of r.ticks) s.write("ground", [{ text: t.text, size: z, tone: "muted", tick: true }], left - 8, r.at(t.v) - z * 0.62, "end");
    s.line("ground", `M${r1(left)} ${r1(r.at(0))}H${r1(right)}`, "gx-axis");
    dots(
      s,
      "marks",
      "soft",
      q.on.map((d, k): P => [x(d.x), r.at(miss[k]!)]),
      Math.max(1.3, rad * 0.8),
    );
    s.h = footAxis(s, x, XS.ticks, strip + deep + 4, left, right, g.name("x"));
    answers(
      s,
      f,
      g,
      all.map((d) => ({ x: x(d.x), y: y(d.y), k: d.i, shade: "soft" as const })),
      [],
    );
  },
  tile(s, g) {
    const q = fitOf(g),
      H = s.tall ?? 180;
    s.h = H;
    if (q.on.length < 6) return null;
    const xs = q.on.map((d) => d.x),
      x = scale(Math.min(...xs), Math.max(...xs), 6, s.w - 6),
      y = scale(Math.min(0, ...q.on.map((d) => d.y)), Math.max(...q.on.map((d) => d.y)), H - 8, 10),
      n = Math.ceil(s.w / 2);
    dots(
      s,
      "marks",
      "soft",
      q.on.map((d): P => [x(d.x), y(d.y)]),
      2,
    );
    ran(
      s,
      "finding",
      "strong",
      Array.from({ length: n + 1 }, (_, k): P => {
        const v = Math.min(...xs) + ((Math.max(...xs) - Math.min(...xs)) * k) / n;
        return [x(v), y(q.at(v))];
      }),
      2,
    );
    return [x, y];
  },
  count(g, short) {
    const q = fitOf(g);
    return short
      ? `${count(q.on.length, "reading")} and the fitted curve.`
      : `${count(q.on.length, "reading")}, a dot each, and ${curveOf(q.shape)}. What the curve missed is under it.`;
  },
  speak(g) {
    const q = fitOf(g);
    return `${count(q.on.length, "reading")} of ${low(g.name("y"))} along ${low(g.name("x"))}, with ${curveOf(q.shape)}. The curve misses a reading by ${say(q.rms, dy(g), g.col("y")?.unit)} on the whole, where the peak is ${say(q.p[0]!, dy(g), g.col("y")?.unit)}.${slits(g).apart || slits(g).wide ? "" : ` It is ${say(saysOfShape(q.shape, q.p, 0, 0).find((t) => t.key === "half" || t.key === (q.shape === "slits" ? "fringe" : "zero"))!.v, set(g, "dp", 2), g.col("x")?.unit)} ${q.shape === "slits" ? "from one bright band to the next" : q.shape === "slit" ? "from the middle to the first dark place" : "wide at half its height"}.`}`;
  },
  table(g) {
    const q = fitOf(g);
    return {
      heads: [g.name("x"), g.name("y"), "The curve", "Missed by"],
      rows: [...q.on, ...q.off]
        .sort((a, b) => a.x - b.x)
        .slice(0, 400)
        .map((d) => [number(d.x, g.col("x")?.dp ?? 0), number(d.y, dy(g)), number(q.at(d.x), dy(g)), number(d.y - q.at(d.x), dy(g))]),
    };
  },
  press(g, k) {
    const q = fitOf(g),
      d = [...q.on, ...q.off].find((t) => t.i === k);
    if (!d) return { title: "", rows: [] };
    return {
      title: `${g.name("x")} ${say(d.x, g.col("x")?.dp ?? 0, g.col("x")?.unit)}`,
      rows: [
        { text: say(d.y, dy(g), g.col("y")?.unit) },
        { text: `The curve: ${say(q.at(d.x), dy(g), g.col("y")?.unit)}` },
        ...(q.off.includes(d) ? [{ text: "Left out of the fit" }] : []),
      ],
    };
  },
  own(g) {
    const q = fitOf(g),
      L = slits(g);
    return L.apart
      ? `The fit puts the slits ${number(L.apart[0], 4)} ${g.col("x")?.unit ?? ""} apart`
      : `The peak stands at ${say(q.p[1]!, 2, g.col("x")?.unit)}`;
  },
  means(g, a) {
    const q = fitOf(g),
      t = a.title ?? titleOf(g),
      ys = q.on.map((d) => d.y),
      mean = ys.reduce((n, v) => n + v, 0) / (ys.length || 1),
      r2 = 1 - q.rms ** 2 / (ys.reduce((n, v) => n + (v - mean) ** 2, 0) / (ys.length || 1) || 1);
    if (q.on.length < 12 || r2 < 0.8) return [{ rule: "M7", what: "the curve no longer runs through the readings" }];
    const L = slits(g),
      far = [L.apart, L.wide].some((e) => e?.[1] && Math.abs(e[0] / e[1] - 1) > 0.15);
    if (/\b(?:close to|match\w*|agree\w*|near)\b.*\blabel/i.test(t) && far)
      return [{ rule: "M11", what: "the fit and the label are more than 15% apart" }];
    return [];
  },
};
