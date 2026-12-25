import { parseDay } from "../num";
import { far, type Box, type Picture, type Rgb } from "./pixels";

/**
 * An axis fitted to its own tick strokes or grid lines. Haiku says what each label reads and about where it stands; the strokes near there
 * are found in the ink, and one straight rule has to go through nearly all of them. Everything here is written for an axis along the
 * bottom; the side axis is the same thing on the turned picture.
 */
export type Told = { says: string; at: number };
export type Scale = {
  kind: "numbers" | "tens" | "dates" | "names";
  /** Pixel = a + b times the value (its power of ten on a scale of tens, its day for a date, its place in the list for a name). */
  a: number;
  b: number;
  ticks: { says: string; v: number; at: number }[];
  /** What the rule was fitted to. A rule through the middles of the labels is good to about a pixel, one through strokes to a fraction of it. */
  by: "strokes" | "labels" | "told";
  /** How far a tick's own stroke stands from the rule, in pixels, at worst. */
  out: number;
  /** Labels that don't stand where the rule puts them, so they were read wrongly and are left out. */
  dropped: string[];
};
export const toPixel = (s: Scale, v: number): number => s.a + s.b * (s.kind === "tens" ? Math.log10(v) : v);
export const toValue = (s: Scale, p: number): number => {
  const v = (p - s.a) / s.b;
  return s.kind === "tens" ? 10 ** v : v;
};

const RAISED: Record<string, string> = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9",
  "⁻": "-",
};
/** What a printed label comes to: "20,000", "£5", "10%", "1e+05", "10^5", "2.5k", "−3". null when it isn't one number. */
export function labelNumber(says: string): number | null {
  let s = says
    .trim()
    .replace(/[\u2212\u2013]/g, "-")
    .replace(/[£$€%°\s\u00a0\u202f]/g, "");
  const power = /^(-?)(?:([\d.]+)[x×·*])?10(?:\^\{?([-+]?\d+)\}?|([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))$/.exec(s);
  if (power) {
    const e = Number(power[3] ?? [...power[4]!].map((c) => RAISED[c]!).join(""));
    return (power[1] ? -1 : 1) * Number(power[2] ?? 1) * 10 ** e;
  }
  const big = /^(-?[\d.,]+)(k|m|bn?)$/i.exec(s),
    times = big ? { k: 1e3, m: 1e6, b: 1e9 }[big[2]!.toLowerCase()[0] as "k" | "m" | "b"] : 1;
  if (big) s = big[1]!;
  s = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? s.replace(/,/g, "") : s.replace(/^(-?\d+),(\d+)$/, "$1.$2");
  return /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(s) ? Number(s) * times : null;
}
export const labelDay = (says: string): number | null => parseDay(says)?.d ?? null;
/** "Mar 14" may be the 14th of March or March 2014, and nothing on the picture says which. (Excel's own "Mar-14" is a month and its year.) */
const eitherWay = (says: string): boolean => /^\s*[a-z]{3,9}\.?\s+(?:0?[1-9]|[12]\d|3[01])\s*$/i.test(says);

const EDGE = 18;
/** Thin upright strokes in one row between x0 and x1: ink no wider than `wide`, with nothing else for `clear` pixels on either side. */
function strokesIn(p: Picture, y: number, x0: number, x1: number, wide: number, clear: number): number[] {
  const out: number[] = [],
    l = Math.max(0, Math.floor(x0)),
    r = Math.min(p.w - 1, Math.ceil(x1));
  for (let x = l; x <= r; x++) {
    const left = p.at(x - 1, y),
      here = p.at(x, y);
    if (far(here, left) <= EDGE * 0.6 && x > 0) continue;
    // The stroke starts at x or at its softened edge. Its far side must come back to the colour it left.
    let e = x,
      sum = 0,
      at = 0,
      top = 0;
    for (; e < x + wide + 2 && e < p.w; e++) {
      const d = far(p.at(e, y), left);
      if (d <= EDGE * 0.6) break;
      sum += d;
      at += d * (e + 0.5);
      top = Math.max(top, d);
    }
    if (top < EDGE || e >= x + wide + 2 || e >= p.w) continue;
    let clean = true;
    for (let k = 1; k <= clear && clean; k++) {
      if (x - k >= 0 && far(p.at(x - k, y), left) > EDGE) clean = false;
      if (e - 1 + k < p.w && far(p.at(e - 1 + k, y), left) > EDGE) clean = false;
    }
    if (clean) out.push(at / sum);
    x = e;
  }
  return out;
}

type Fit = { a: number; b: number; hit: number[]; out: number; off: number };
/** The straight rule through one place near each tick that the most ticks agree on. */
function rule(v: number[], told: number[], near: number[][], slack: number): Fit | null {
  let best: Fit | null = null;
  const n = v.length;
  for (let i = 0; i < n; i++)
    for (let j = n - 1; j > i; j--) {
      if (v[i] === v[j] || (j - i < 2 && n > 3)) continue;
      for (const p of near[i]!)
        for (const q of near[j]!) {
          const b = (q - p) / (v[j]! - v[i]!),
            a = p - b * v[i]!;
          if (!b) continue;
          const xs: number[] = [],
            ys: number[] = [],
            hit: number[] = [];
          for (let k = 0; k < n; k++) {
            const want = a + b * v[k]!,
              got = near[k]!.reduce((m, c) => (Math.abs(c - want) < Math.abs(m - want) ? c : m), Infinity);
            if (Math.abs(got - want) > slack) continue;
            xs.push(v[k]!);
            ys.push(got);
            hit.push(k);
          }
          if (hit.length < 3 || (best && hit.length < best.hit.length)) continue;
          const mx = xs.reduce((s, x) => s + x, 0) / xs.length,
            my = ys.reduce((s, y) => s + y, 0) / ys.length,
            sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0),
            B = xs.reduce((s, x, k) => s + (x - mx) * (ys[k]! - my), 0) / sxx,
            A = my - B * mx,
            out = Math.max(...xs.map((x, k) => Math.abs(A + B * x - ys[k]!))),
            off = hit.reduce((s, k) => s + Math.abs(told[k]! - (A + B * v[k]!)), 0) / hit.length;
          if (!best || hit.length > best.hit.length || out + off * 0.1 < best.out + best.off * 0.1) best = { a: A, b: B, hit, out, off };
        }
    }
  return best;
}

/** How far from where Haiku put it a tick may be looked for: under half the way to the next one, so that it can't take its neighbour's place. */
function reach(told: number[], p: Picture): number {
  const s = [...told].sort((x, y) => x - y),
    gaps = s
      .slice(1)
      .map((x, k) => x - s[k]!)
      .filter((g) => g > 2),
    gap = gaps.sort((x, y) => x - y)[gaps.length >> 1] ?? 40;
  return Math.max(4, Math.min(0.45 * gap, Math.max(22, p.w * 0.035)));
}

function byStrokes(p: Picture, v: number[], told: number[], rows: [number, number]): Fit | null {
  const R = reach(told, p),
    wide = Math.max(3, Math.round(p.w / 330)),
    clear = Math.max(6, Math.round(p.w / 110)),
    fits: (Fit & { y: number })[] = [],
    lo = Math.min(...v),
    hi = Math.max(...v),
    need = Math.max(3, Math.ceil((v.length + 1) / 2));
  for (let y = Math.max(0, Math.floor(rows[0])); y < Math.min(p.h, rows[1]); y++) {
    const near = told.map((t) => strokesIn(p, y, t - R, t + R, wide, clear));
    if (near.filter((q) => q.length).length < need) continue;
    const f = rule(v, told, near, 0.8 + p.w / 3000);
    if (f && f.hit.length >= need) fits.push({ ...f, y });
  }
  /**
   * Whether the strokes found in these rows are ticks or grid lines. A grid line runs on for many rows, and a tick ends on the axis or the
   * panel's edge, where the colour changes between the ticks as well. The level strokes of the labels' own letters (every "10", "100" and
   * "1,000" has its 0 at one height) fall in line just as well, a few pixels off, and do neither.
   */
  const sound = (same: (Fit & { y: number })[]): boolean => {
    const ys = same.map((g) => g.y),
      f = same[0]!,
      at = f.hit.map((k) => f.a + f.b * v[k]!).sort((x, y) => x - y),
      mids = at.slice(1).map((x, k) => Math.round((x + at[k]!) / 2));
    for (let s = 0; s < ys.length; ) {
      let e = s;
      while (e + 1 < ys.length && ys[e + 1]! - ys[e]! <= 2) e++;
      if (ys[e]! - ys[s]! >= 24) return true;
      for (const [inside, way] of [
        [ys[e]!, 1],
        [ys[s]!, -1],
      ] as const)
        for (let k = 1; k <= 3; k++) {
          const y = inside + way * k;
          if (y >= 0 && y < p.h && e > s && mids.filter((x) => far(p.at(x, y), p.at(x, inside)) > 12).length >= mids.length * 0.6) return true;
        }
      s = e + 1;
    }
    return false;
  };
  // The rows that give the same rule speak together. A row or two can fall in line by luck; a tick stroke is three rows long at least.
  let best: { f: Fit; votes: number; rows: number; real: boolean } | null = null;
  for (const f of fits) {
    const same = fits.filter((g) => Math.abs(g.a + g.b * lo - f.a - f.b * lo) < 0.7 && Math.abs(g.a + g.b * hi - f.a - f.b * hi) < 0.7),
      votes = same.reduce((s, g) => s + g.hit.length ** 2, 0) / (1 + f.off / R);
    if (same.length < 3 || (best && best.votes >= votes && best.real)) continue;
    const real = sound(same);
    if (best && (best.real === real ? best.votes >= votes : best.real)) continue;
    const top = Math.max(...same.map((g) => g.hit.length)),
      full = same.filter((g) => g.hit.length === top);
    best = {
      f: {
        a: full.reduce((s, g) => s + g.a, 0) / full.length,
        b: full.reduce((s, g) => s + g.b, 0) / full.length,
        hit: full[0]!.hit,
        out: full.map((g) => g.out).sort((x, y) => x - y)[full.length >> 1]!,
        off: f.off,
      },
      votes,
      rows: same.length,
      real,
    };
  }
  return best?.real ? best.f : null;
}

/** The rule through the middles of the printed labels, for an axis with neither strokes nor grid lines. */
function byLabels(p: Picture, v: number[], told: number[], rows: [number, number], page: Rgb): Fit | null {
  const R = reach(told, p),
    l = Math.max(0, Math.floor(Math.min(...told) - R - 30)),
    r = Math.min(p.w, Math.ceil(Math.max(...told) + R + 30)),
    ink = (x: number, y: number) => far(p.at(x, y), page) > 70;
  const bands: [number, number][] = [];
  let from = -1;
  for (let y = Math.max(0, Math.floor(rows[0])); y <= Math.min(p.h, rows[1]); y++) {
    let n = 0;
    if (y < Math.min(p.h, rows[1])) for (let x = l; x < r; x++) if (ink(x, y)) n++;
    const text = n > 0 && n < (r - l) * 0.6;
    if (text && from < 0) from = y;
    if (!text && from >= 0) {
      if (y - from >= 5) bands.push([from, y]);
      from = -1;
    }
  }
  let best: Fit | null = null;
  for (const [t, b] of bands) {
    const mids: number[] = [],
      gap = Math.max(3, Math.min(0.55 * (b - t), 14));
    let s = -1,
      last = -1;
    for (let x = l; x <= r + gap; x++) {
      let on = false;
      if (x < r) for (let y = t; y < b && !on; y++) on = ink(x, y);
      if (on) {
        if (s < 0) s = x;
        last = x;
      } else if (s >= 0 && x - last > gap) {
        mids.push((s + last + 1) / 2);
        s = -1;
      }
    }
    const f = rule(
      v,
      told,
      told.map((q) => mids.filter((m) => Math.abs(m - q) <= R)),
      1.8,
    );
    if (f && (!best || f.hit.length > best.hit.length)) best = f;
  }
  return best && best.hit.length >= Math.max(3, Math.ceil((v.length + 1) / 2)) ? best : null;
}

/**
 * The axis along the bottom of `p` (or the side axis of the picture `p` is the turned copy of). `rows` is where its strokes, its grid lines
 * and its labels can be; `asked` is the kind of scale Haiku named. The kind that fits is the kind that counts: 1, 10, 100 at even steps is
 * a scale of tens whatever it was called, and months at even steps are names in a row.
 */
export function fitAxis(p: Picture, asked: string, ticks: Told[], rows: [number, number], page: Rgb): Scale | null {
  const said = ticks.filter((t, k) => t.says.trim() && Number.isFinite(t.at) && ticks.findIndex((q) => q.says === t.says) === k);
  if (said.length < 2) return null;
  const told = said.map((t) => t.at),
    nums = said.map((t) => labelNumber(t.says)),
    days = said.map((t) => labelDay(t.says)),
    ways: { kind: Scale["kind"]; v: number[] }[] = [];
  const numbers = nums.every((n) => n !== null) ? (nums as number[]) : null;
  if (asked !== "names" && numbers) {
    const tens = numbers.every((n) => n > 0) ? { kind: "tens" as const, v: numbers.map((n) => Math.log10(n)) } : null;
    if (tens && asked === "scale of tens") ways.push(tens);
    ways.push({ kind: "numbers", v: numbers });
    if (tens && asked !== "scale of tens") ways.push(tens);
  }
  if (asked !== "names" && asked !== "numbers" && !numbers && days.every((d) => d !== null) && !said.every((t) => eitherWay(t.says)))
    ways.push({ kind: "dates", v: days as number[] });
  if (asked === "names" || asked === "dates") ways.push({ kind: "names", v: said.map((_, k) => k) });
  let best: { kind: Scale["kind"]; v: number[]; f: Fit; by: Scale["by"] } | null = null;
  if (said.length >= 3)
    for (const by of ["strokes", "labels"] as const) {
      for (const w of ways) {
        const f = by === "strokes" ? byStrokes(p, w.v, told, rows) : byLabels(p, w.v, told, rows, page);
        if (f && (!best || f.hit.length > best.f.hit.length)) best = { ...w, f, by };
      }
      if (best) break;
    }
  const last = ways[ways.length - 1];
  if (!best) {
    if (!last || last.kind !== "names") return null;
    const n = told.length,
      b = (told[n - 1]! - told[0]!) / (n - 1);
    return { kind: "names", a: told[0]!, b, ticks: said.map((t, v) => ({ says: t.says.trim(), v, at: t.at })), by: "told", out: 0, dropped: [] };
  }
  const { f, v } = best,
    names = best.kind === "names";
  return {
    kind: best.kind,
    a: f.a,
    b: f.b,
    ticks: said.map((t, k) => ({ says: t.says.trim(), v: v[k]!, at: f.a + f.b * v[k]! })).filter((_, k) => names || f.hit.includes(k)),
    by: best.by,
    out: f.out,
    dropped: names ? [] : said.filter((_, k) => !f.hit.includes(k)).map((t) => t.says),
  };
}

/** Long level lines in a box: the axis, the frame, the grid. Each is a row with the stretch it runs over and the share of that stretch it covers. */
export type Level = { y: number; l: number; r: number; share: number };
export function levelLines(p: Picture, b: Box, least: number): Level[] {
  const out: Level[] = [],
    m = Math.max(3, Math.round(p.w / 260));
  for (let y = Math.max(1, Math.floor(b.t)); y < Math.min(p.h - 1, b.b); y++) {
    // Only stretches of some length count: a printed label beside the axis has short level strokes of its own.
    let l = -1,
      r = -1,
      n = 0,
      s = -1,
      last = -9;
    const end = () => {
      if (s >= 0 && last - s >= 14) {
        if (l < 0) l = s;
        r = last + 1;
        n += last + 1 - s;
      }
    };
    for (let x = Math.max(0, Math.floor(b.l)); x < Math.min(p.w, b.r); x++) {
      const c = p.at(x, y);
      if (far(c, p.at(x, y - m)) <= EDGE || far(c, p.at(x, y + m)) <= EDGE) continue;
      if (x - last > 2) {
        end();
        s = x;
      }
      last = x;
    }
    end();
    if (r - l >= least && n >= 0.35 * (r - l) && n >= 0.5 * least) out.push({ y, l, r, share: n / (r - l) });
  }
  return out;
}
