import type { Layers } from "./ink";

/** One line of one ink, followed from left to right: its middle in every column where it can be seen. */
export type Trace = { set: number; from: number; /** NaN where another line covers it. */ y: Float64Array; half: number };

export function traceOf(q: Layers, set: number): Trace | null {
  const { w, h, who, full } = q;
  type Run = { y: number; n: number; t: number; b: number };
  const cols: Run[][] = [];
  for (let x = 0; x < w; x++) {
    const runs: Run[] = [];
    let s = 0,
      at = 0,
      t = -1;
    for (let y = 0; y <= h; y++) {
      const v = y < h && who[y * w + x] === set ? full[y * w + x]! : 0;
      if (v > 0.15) {
        if (t < 0) [t, s, at] = [y, 0, 0];
        s += v;
        at += v * (y + 0.5);
      } else if (t >= 0) {
        if (s > 0.6) runs.push({ y: at / s, n: s, t, b: y });
        t = -1;
      }
    }
    cols.push(runs);
  }
  const from = cols.findIndex((c) => c.length),
    to = cols.length - 1 - [...cols].reverse().findIndex((c) => c.length);
  if (from < 0 || to - from < 8) return null;
  // The way through the columns that jumps least. A column may be passed over where the line is hidden, at a small price each.
  const out = new Float64Array(to - from + 1).fill(NaN);
  type Way = { cost: number; run: Run; x: number; back: Way | null; slope: number };
  let live: Way[] = [];
  let best: Way | null = null;
  for (let x = from; x <= to; x++) {
    const next: Way[] = [];
    for (const r of cols[x]!) {
      let b: Way = { cost: (x - from) * 3 + 3, run: r, x, back: null, slope: 0 };
      for (const l of live) {
        const dx = x - l.x,
          want = l.run.y + l.slope * dx,
          // Past a stretch where it is hidden, a line comes out about where it was heading.
          reach = Math.min(Math.max(0, r.t - l.run.b, l.run.t - r.b), dx > 2 ? Math.max(0, r.t - want, want - r.b) + 2 : Infinity),
          c = l.cost + (dx - 1) * 1.5 + Math.min(reach, 8) * 0.5 + Math.max(0, reach - 8) * 1.2 + Math.min(Math.abs(r.y - want), 40) * 0.12;
        if (c < b.cost) b = { cost: c, run: r, x, back: l, slope: 0.6 * l.slope + 0.4 * ((r.y - l.run.y) / dx) };
      }
      next.push(b);
    }
    live = [...live.filter((l) => x - l.x < w * 0.12), ...next].sort((a, b) => a.cost + (x - a.x) * 1.5 - b.cost - (x - b.x) * 1.5).slice(0, 14);
    for (const n of next) if (!best || n.cost + (to - n.x) * 3 < best.cost + (to - best.x) * 3) best = n;
  }
  const thick: number[] = [];
  for (let l: Way | null = best; l; l = l.back) {
    out[l.x - from] = l.run.y;
    thick.push(l.run.n);
  }
  thick.sort((a, b) => a - b);
  return { set, from, y: out, half: Math.max(0.5, (thick[Math.floor(thick.length * 0.15)] ?? 1) / 2) };
}

/** Whether a line is dashed or dotted: many short breaks with nothing at all in them, none so long that the line may have stopped there. */
export function dashed(q: Layers, t: Trace): boolean {
  let bare = 0,
    breaks = 0,
    run = 0,
    most = 0;
  for (let k = 0; k < t.y.length; k++) {
    if (!Number.isNaN(t.y[k]!)) {
      if (run) breaks++;
      run = 0;
      continue;
    }
    const y = heightAt(t, t.from + k + 0.5, q.w);
    if (y !== null && q.who[Math.min(q.h - 1, Math.max(0, Math.floor(y))) * q.w + t.from + k]) continue;
    bare++;
    most = Math.max(most, ++run);
  }
  return breaks >= 5 && bare > t.y.length * 0.08 && most < Math.max(12, q.w * 0.03);
}

/** The line's height at a place across. Between two columns that can be seen it goes straight; past its ends there is nothing to read. */
export function heightAt(t: Trace, x: number, most: number): number | null {
  const k = x - 0.5 - t.from;
  let a = Math.floor(k),
    b = Math.ceil(k);
  // The last column of a line is half filled, so its end may stand a pixel or two beyond it.
  if (k < 0 && k > -3) a = b = 0;
  if (k > t.y.length - 1 && k < t.y.length + 2) a = b = t.y.length - 1;
  while (a >= 0 && Number.isNaN(t.y[a]!)) a--;
  while (b < t.y.length && Number.isNaN(t.y[b]!)) b++;
  const l = t.y[a],
    r = t.y[b];
  if (l === undefined && r === undefined) return null;
  if (l === undefined || r === undefined) {
    const e = l === undefined ? b : a;
    return Math.abs(k - e) <= 3 ? t.y[e]! : null;
  }
  if (b - a > most) return null;
  return a === b ? l : l + ((r - l) * (k - a)) / (b - a);
}

/** The last few pixels of a line that ends on the frame are hidden by it: the line goes on as it was going. */
export function pastEnd(t: Trace, x: number): number | null {
  const end = x < t.from ? t.from : t.from + t.y.length,
    way = x < t.from ? 1 : -1;
  if (Math.abs(x - end) > 8) return null;
  const pts: { x: number; y: number }[] = [];
  for (let k = 1; k <= 14; k++) {
    const y = t.y[end + way * k - t.from];
    if (y !== undefined && !Number.isNaN(y)) pts.push({ x: end + way * k + 0.5, y });
  }
  if (pts.length < 8) return null;
  const mx = pts.reduce((n, q) => n + q.x, 0) / pts.length,
    my = pts.reduce((n, q) => n + q.y, 0) / pts.length,
    m = pts.reduce((n, q) => n + (q.x - mx) * (q.y - my), 0) / pts.reduce((n, q) => n + (q.x - mx) ** 2, 0);
  return pts.every((q) => Math.abs(my + m * (q.x - mx) - q.y) < 1 + Math.abs(m)) ? my + m * (x - mx) : null;
}

/** Where the straight stretch that leaves a mark at `from` meets the place across at `to`, going by the columns between them. null when it isn't straight or too short. */
export function straightTo(t: Trace, from: number, to: number, r0: number, r1: number): number | null {
  const way = Math.sign(to - from),
    pts: { x: number; y: number }[] = [];
  for (let x = Math.floor(Math.min(from, to)); x <= Math.max(from, to); x++) {
    const y = t.y[x - t.from];
    if (y !== undefined && !Number.isNaN(y) && (x + 0.5 - from) * way > r0 && (to - x - 0.5) * way > r1) pts.push({ x: x + 0.5, y });
  }
  const fit = (v: typeof pts) => {
    const mx = v.reduce((n, q) => n + q.x, 0) / v.length,
      my = v.reduce((n, q) => n + q.y, 0) / v.length,
      m = v.reduce((n, q) => n + (q.x - mx) * (q.y - my), 0) / v.reduce((n, q) => n + (q.x - mx) ** 2, 0);
    return { m, at: (x: number) => my + m * (x - mx) };
  };
  if (pts.length < 8) return null;
  // A cap or another line may pull a few columns aside. What is left without them has to be most of it, and straight.
  const all = fit(pts),
    good = pts.filter((q) => Math.abs(all.at(q.x) - q.y) < 1.5 + Math.abs(all.m));
  if (good.length < Math.max(8, pts.length * 0.7)) return null;
  const line = fit(good);
  if (good.some((q) => Math.abs(line.at(q.x) - q.y) > 1.2 + Math.abs(line.m) * 0.7)) return null;
  return line.at(to);
}

/** The corners of a line that is straight between its points. More than `most` corners means it is a curve, and there are none to name. */
export function cornersOf(t: Trace, slack: number, most: number): { x: number; y: number }[] | null {
  const pts: { x: number; y: number }[] = [];
  t.y.forEach((y, k) => !Number.isNaN(y) && pts.push({ x: t.from + k + 0.5, y }));
  const keep = new Set([0, pts.length - 1]),
    todo: [number, number][] = [[0, pts.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop()!,
      A = pts[a]!,
      B = pts[b]!,
      len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
    let far = 0,
      at = -1;
    for (let k = a + 1; k < b; k++) {
      const d = Math.abs((B.x - A.x) * (pts[k]!.y - A.y) - (B.y - A.y) * (pts[k]!.x - A.x)) / len;
      if (d > far) [far, at] = [d, k];
    }
    if (far > slack && at > 0) {
      keep.add(at);
      if (keep.size > most) return null;
      todo.push([a, at], [at, b]);
    }
  }
  const at = [...keep].sort((a, b) => a - b);
  // A corner is where the two straight pieces beside it meet, which is steadier than the one column that stood out furthest.
  const line = (a: number, b: number) => {
    const cut = Math.min(4, Math.floor((b - a) / 4)),
      q = pts.slice(a + cut, b - cut + 1),
      mx = q.reduce((s, p) => s + p.x, 0) / q.length,
      my = q.reduce((s, p) => s + p.y, 0) / q.length,
      sxx = q.reduce((s, p) => s + (p.x - mx) ** 2, 0);
    const m = sxx ? q.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx : 0;
    return { m, c: my - m * mx };
  };
  return at.map((k, i) => {
    if (i === 0 || i === at.length - 1) return pts[k]!;
    const a = line(at[i - 1]!, k),
      b = line(k, at[i + 1]!);
    if (Math.abs(a.m - b.m) < 0.02) return pts[k]!;
    const x = (b.c - a.c) / (a.m - b.m);
    return Math.abs(x - pts[k]!.x) <= 4 ? { x, y: a.m * x + a.c } : pts[k]!;
  });
}
