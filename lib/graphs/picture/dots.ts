import { DARK, maskOf, type Layers } from "./ink";
import { blobs, median } from "./pixels";

/** The dots or the markers of one ink. A dot is fitted as a disc to the ink that can be seen, so one half behind another is still read at its own middle. */
export type Dot = { set: number; x: number; y: number; /** How much of it can be seen, from 0 to 1. */ seen: number };

/** How deep inside its ink every pixel lies (about; two passes). */
export function depths(m: Uint8Array, w: number, h: number): Float32Array {
  const d = new Float32Array(m.length);
  const s = Math.SQRT2,
    at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]!);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (m[y * w + x]) d[y * w + x] = Math.min(at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + s, at(x + 1, y - 1) + s);
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--)
      if (m[y * w + x]) d[y * w + x] = Math.min(d[y * w + x]!, at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + s, at(x - 1, y + 1) + s);
  return d;
}

/** A hollow marker's middle is filled in, so that it is measured as a whole one. */
function filled(m: Uint8Array, w: number, h: number, most: number, wall: Uint8Array | null = null): void {
  const out = new Uint8Array(m.length);
  for (let i = 0; i < m.length; i++) out[i] = m[i] || wall?.[i] ? 0 : 1;
  // Corners don't join the outside to the inside: only sides do.
  const seen = new Uint8Array(m.length);
  for (let s = 0; s < out.length; s++) {
    if (!out[s] || seen[s]) continue;
    const at = [s];
    seen[s] = 1;
    let small = true;
    for (let k = 0; k < at.length; k++) {
      const i = at[k]!,
        x = i % w;
      if (at.length > most) small = false;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < out.length && out[j] && !seen[j]) {
          seen[j] = 1;
          at.push(j);
        }
    }
    if (small && at.length <= most) for (const i of at) m[i] = 1;
  }
}

type Disc = { x: number; y: number };
const cover = (d: Disc, r: number, x: number, y: number) => Math.max(0, Math.min(1, r + 0.5 - Math.hypot(x + 0.5 - d.x, y + 0.5 - d.y)));

export type Field = {
  lined: boolean;
  crossed?: boolean;
  m: Uint8Array;
  q: Layers;
  set: number;
  r: number;
  depth: Float32Array;
  /** Ink too thin to be a dot: a line on its way through. It is nobody's fault that no dot covers it. */ thin: Uint8Array;
};
/** What is wrong with these discs as a picture of the ink: ink inside them that is missing, and ink close round them that they leave out. Ink of another set hides what is under it. */
function wrong(f: Field, ds: Disc[], extra = 1.6): number {
  const { w, h, who, full } = f.q;
  let l = w,
    t = h,
    r = 0,
    b = 0;
  for (const d of ds) {
    l = Math.min(l, Math.floor(d.x - f.r - extra - 1));
    r = Math.max(r, Math.ceil(d.x + f.r + extra + 1));
    t = Math.min(t, Math.floor(d.y - f.r - extra - 1));
    b = Math.max(b, Math.ceil(d.y + f.r + extra + 1));
  }
  let sum = 0;
  for (let y = Math.max(0, t); y < Math.min(h, b); y++)
    for (let x = Math.max(0, l); x < Math.min(w, r); x++) {
      const i = y * w + x,
        k = who[i]!;
      if (k && k !== f.set && k !== DARK) continue;
      let c = 0,
        by = false;
      for (const d of ds) {
        c = Math.max(c, cover(d, f.r, x, y));
        by ||= Math.hypot(x + 0.5 - d.x, y + 0.5 - d.y) < f.r + extra;
      }
      if (!by || (!c && f.lined && f.thin[i])) continue;
      const v = f.m[i] ? Math.max(full[i]!, k === f.set ? full[i]! : 1) : k === f.set ? full[i]! : 0;
      sum += Math.abs(c - v);
    }
  return sum;
}
function settle(f: Field, ds: Disc[], fixed = false): { ds: Disc[]; e: number } {
  let now = ds.map((d) => ({ ...d })),
    e = wrong(f, now);
  for (const step of [1.5, 0.7, 0.35, 0.15, 0.07])
    for (let round = 0; round < 12; round++) {
      let better = false;
      for (let k = 0; k < now.length; k++)
        for (const [dx, dy] of [
          [step, 0],
          [-step, 0],
          [0, step],
          [0, -step],
        ] as const) {
          if (fixed && dx) continue;
          const next = now.map((d, i) => (i === k ? { x: d.x + dx, y: d.y + dy } : d)),
            v = wrong(f, next);
          if (v < e - 1e-6) [now, e, better] = [next, v, true];
        }
      if (!better) break;
    }
  return { ds: now, e };
}

/** The part of a disc's ink that is there to be seen. */
export function seenOf(f: Field, d: Disc): number {
  const { w, who, full } = f.q;
  let all = 0,
    got = 0;
  for (let y = Math.max(0, Math.floor(d.y - f.r)); y <= Math.min(f.q.h - 1, d.y + f.r); y++)
    for (let x = Math.max(0, Math.floor(d.x - f.r)); x <= Math.min(w - 1, d.x + f.r); x++) {
      const c = cover(d, f.r, x, y);
      all += c;
      if (who[y * w + x] === f.set || f.m[y * w + x]) got += Math.min(c, who[y * w + x] ? full[y * w + x]! : 1);
    }
  return all ? got / all : 0;
}

export function fieldOf(q: Layers, set: number, told: { x: number; y: number }[], joined: boolean, crossed = false): Field | null {
  const m = maskOf(q, set, 0.45);
  // Where a fitted line runs over the dots, what it hides between two parts of a dot is dot too.
  const wall = crossed ? q.who.map((k) => (k && k !== set && k !== DARK ? 1 : 0)) : null;
  filled(m, q.w, q.h, Math.max(60, Math.round((q.w / 45) ** 2)), wall);
  if (wall) {
    const was = m.slice(),
      by = (i: number, step: number) => [1, 2, 3, 4, 5].some((v) => was[i + v * step]);
    for (let i = 0; i < m.length; i++) if (wall[i] && [1, q.w, q.w + 1, q.w - 1].filter((s) => by(i, s) && by(i, -s)).length >= 2) m[i] = 1;
  }
  const depth = depths(m, q.w, q.h),
    peak = (x: number, y: number) => {
      let d = 0;
      for (let Y = Math.max(0, Math.round(y) - 13); Y <= Math.min(q.h - 1, y + 13); Y++)
        for (let X = Math.max(0, Math.round(x) - 13); X <= Math.min(q.w - 1, x + 13); X++) d = Math.max(d, depth[Y * q.w + X]!);
      return d;
    };
  // How large a mark is: from the marks that stand alone, or, where a line runs through them, from how deep the ink is at each.
  const alone = blobs(m, q.w, q.h).filter(
    (b) => b.n >= 8 && Math.abs(b.r - b.l - (b.b - b.t)) <= Math.max(1.5, 0.2 * (b.r - b.l)) && b.n > 0.6 * (b.r - b.l) * (b.b - b.t),
  );
  const deep = median(told.map((t) => peak(t.x, t.y)).filter((d) => d > 0));
  if (!Number.isFinite(deep) && !alone.length) return null;
  let r = deep - 0.1;
  const same = alone.filter((b) => (b.r - b.l) / 2 < deep * 2.2 && (b.r - b.l) / 2 > deep * 0.6);
  if (same.length >= (joined ? 3 : 2)) r = Math.sqrt(median(same.map((b) => b.at.reduce((s, i) => s + (q.who[i] ? q.full[i]! : 1), 0))) / Math.PI);
  return { lined: joined, crossed, m, q, set, r: Math.max(1.8, r), depth, thin: new Uint8Array(m.length) };
}

/** `line`: the dots are the markers of one line, which has one height at each place across. */
export function dotsOf(f: Field, line = false): { dots: Dot[]; odd: number } {
  const { q, r } = f,
    core = new Uint8Array(f.m.length),
    // Beside a line, only what is clearly thicker than the line is a marker.
    ridge = median([...f.depth].filter((d, i) => d >= 1 && d < r * 0.62 && f.m[i]!).slice(0, 20000)) || 0,
    least = Math.max(r * 0.66, Math.min(ridge + 0.8, r * 0.8));
  for (let i = 0; i < core.length; i++) if (f.depth[i]! >= least) core[i] = 1;
  for (let i = 0; i < core.length; i++) f.thin[i] = f.m[i]!;
  const reach = Math.ceil(least + 1);
  for (let i = 0; i < core.length; i++) {
    if (!core[i]) continue;
    const x = i % q.w,
      y = (i - x) / q.w;
    for (let Y = Math.max(0, y - reach); Y <= Math.min(q.h - 1, y + reach); Y++)
      for (let X = Math.max(0, x - reach); X <= Math.min(q.w - 1, x + reach); X++)
        if ((X - x) ** 2 + (Y - y) ** 2 <= (least + 1) ** 2) f.thin[Y * q.w + X] = 0;
  }
  const dots: Dot[] = [];
  let odd = 0;
  const disc = Math.PI * r * r,
    // One dot's core is a small round thing. Core that lies further out than that belongs to another dot, however close.
    heart = r - least + 1.9,
    one = Math.PI * (r - least + 0.6) ** 2,
    outside = (at: number[], ds: Disc[]) =>
      f.lined ? 0 : at.filter((i) => !ds.some((d) => Math.hypot((i % q.w) + 0.5 - d.x, Math.floor(i / q.w) + 0.5 - d.y) < heart)).length / one;
  for (const b of blobs(core, q.w, q.h, f.depth)) {
    let best = settle(f, [{ x: b.x, y: b.y }]);
    const wide = Math.max(b.r - b.l, b.b - b.t);
    // Two or more that touch: one more is tried for as long as each explains a good part of a dot's worth of ink.
    for (let n = 2; n <= 8 && (best.e > disc * 0.2 || wide > r * 1.1); n++) {
      let next: { ds: Disc[]; e: number } | null = null;
      const spots = b.at
        .filter((_, k) => k % Math.max(1, Math.floor(b.at.length / 30)) === 0)
        .map((i) => ({ x: (i % q.w) + 0.5, y: Math.floor(i / q.w) + 0.5 }));
      const tries = spots
        .map((s) => ({ s, e: Math.min(...best.ds.map((d) => -Math.hypot(d.x - s.x, d.y - s.y))) }))
        .sort((x, y) => x.e - y.e)
        .slice(0, 5);
      for (const { s } of tries) {
        const g = settle(f, [...best.ds, s]);
        if (!next || g.e < next.e) next = g;
      }
      // A line that ends inside a dot leaves a crumb beside it, so there a second dot has more to explain.
      // What wasn't covered before counts too: the first disc's own surroundings are all that `wrong` looks at.
      if (next && outside(b.at, best.ds) - outside(b.at, next.ds) > 0.4) {
        best = next;
        continue;
      }
      if (!next || reached(f, b.at, best.ds) - reached(f, b.at, next.ds) + (best.e - next.e) < disc * (f.lined ? 0.48 : 0.22)) break;
      if (line && next.ds.some((d, i) => next.ds.some((o, j) => j > i && Math.abs(d.x - o.x) < r))) break;
      best = next;
    }
    // What a fitted line hides was filled in; a dot that is nearly all filling was never there.
    if (f.crossed && best.ds.every((d) => seenOf(f, d) < 0.25)) continue;
    if (best.e > disc * 0.75 * best.ds.length || outside(b.at, best.ds) > 0.6) odd++;
    for (const d of best.ds) dots.push({ set: f.set, x: d.x, y: d.y, seen: seenOf(f, d) });
  }
  if (line) return { dots, odd };
  // Ink no disc reaches, in a piece as large as a good part of a dot: a dot mostly behind its neighbour.
  const rest = new Uint8Array(f.m.length);
  for (let i = 0; i < rest.length; i++) {
    const x = i % q.w,
      y = (i - x) / q.w;
    if (
      f.m[i] &&
      !(f.lined && f.thin[i]) &&
      f.depth[i]! < least + 1 &&
      !dots.some((d) => Math.abs(d.x - x) < r + 2 && Math.abs(d.y - y) < r + 2 && Math.hypot(d.x - x - 0.5, d.y - y - 0.5) < r + 0.8)
    )
      rest[i] = 1;
  }
  for (const b of blobs(rest, q.w, q.h)) {
    if (b.n < disc * 0.2 || Math.max(b.r - b.l, b.b - b.t) > 2.3 * r) continue;
    const by = dots.filter((d) => Math.hypot(d.x - b.x, d.y - b.y) < 2 * r + 2);
    if (!by.length) continue;
    const g = settle(f, [...by, { x: b.x, y: b.y }]),
      d = g.ds[g.ds.length - 1]!;
    if (reached(f, b.at, g.ds) > b.n * 0.3) continue;
    // It has to explain more than it costs: the crumbs round a dot that was measured a little small are no second dot.
    if (wrong(f, [...by, { x: b.x, y: b.y }]) - g.e < 0 || settle(f, by).e + b.n - g.e < disc * 0.3) continue;
    // The one it was found beside may have settled in the wrong place, on the end of a line say: then one disc here does for both.
    const over = by.findIndex(
        (o, k) =>
          Math.hypot(o.x - d.x, o.y - d.y) < 1.2 * r &&
          settle(
            f,
            g.ds.filter((_, j) => j !== k),
          ).e -
            g.e <
            disc * 0.06,
      ),
      kept =
        over < 0
          ? g.ds
          : settle(
              f,
              g.ds.filter((_, j) => j !== over),
            ).ds;
    if (over >= 0) dots.splice(dots.indexOf(by[over]!), 1);
    by.filter((_, k) => k !== over).forEach((o, k) => ([o.x, o.y] = [kept[k]!.x, kept[k]!.y]));
    const last = kept[kept.length - 1]!;
    dots.push({ set: f.set, x: last.x, y: last.y, seen: seenOf(f, last) });
  }
  return { dots, odd };
}
/** How much of a blob's ink no disc reaches. */
const reached = (f: Field, at: number[], ds: Disc[]): number =>
  at.reduce((s, i) => {
    const x = i % f.q.w,
      y = Math.floor(i / f.q.w);
    return s + (ds.some((d) => cover(d, f.r + 0.7, x, y) > 0.5) ? 0 : 1);
  }, 0);

/** A marker partly behind another set's: looked for at one place across, up and down near `y`. */
export function hidden(f: Field, x: number, y: number, up: number): Dot | null {
  let best: { ds: Disc[]; e: number } | null = null;
  for (let k = -up; k <= up; k += Math.max(1, f.r / 3)) {
    const g = settle(f, [{ x, y: y + k }], true);
    if (Math.abs(g.ds[0]!.y - y) > up + 1) continue;
    if (seenOf(f, g.ds[0]!) < 0.2) continue;
    if (!best || g.e < best.e) best = g;
  }
  if (!best) return null;
  const seen = seenOf(f, best.ds[0]!);
  return best.e < Math.PI * f.r * f.r * 0.5 * seen + 2 ? { set: f.set, ...best.ds[0]!, seen } : null;
}
