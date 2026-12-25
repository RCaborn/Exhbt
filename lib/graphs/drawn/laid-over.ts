/**
 * The last check: lay what was read back over the page. Every sloping line drawn inside the axes has to be under
 * something that was read, and every joined pair of readings has to have a drawn line under it.
 */
import type { Lot, Mark, Pt, Work } from "./types";
import { CROWDED, MOST } from "./reasons";
import { cut, inside, lum, overlap } from "./small";

type Cells = Map<string, [Pt, Pt][]>;

export function laidOver(w: Work) {
  const { F, g, sh, M, series, arrows } = w;
  // a graph with more points than can be drawn again has no table, and laying them all over the page takes far too long
  if (series.reduce((n, s) => n + (s.kind === "line" || s.kind === "points" || s.bare ? s.at.length : 0), 0) > MOST) {
    g.blockers.push(CROWDED);
    return;
  }
  const C = 6,
    box = (cells: Cells, p: Pt, q: Pt) => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]),
        n = Math.ceil(L / 3) || 1,
        seg: [Pt, Pt] = [p, q];
      let last = "";
      for (let i = 0; i <= n; i++) {
        const a = Math.floor((p[0] + ((q[0] - p[0]) * i) / n) / C),
          b = Math.floor((p[1] + ((q[1] - p[1]) * i) / n) / C),
          k = a + "," + b;
        if (k === last) continue;
        last = k;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k)!.push(seg);
      }
    };
  const hit = (cells: Cells, p: Pt, tol: number) => {
    const a = Math.floor(p[0] / C),
      b = Math.floor(p[1] / C);
    for (let i = a - 1; i <= a + 1; i++)
      for (let j = b - 1; j <= b + 1; j++)
        for (const [u, v] of cells.get(i + "," + j) ?? []) {
          const dx = v[0] - u[0],
            dy = v[1] - u[1],
            L = dx * dx + dy * dy,
            t = L ? Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / L)) : 0;
          if (Math.hypot(p[0] - u[0] - t * dx, p[1] - u[1] - t * dy) <= tol) return true;
        }
    return false;
  };
  const inF = (p: Pt, m: number) => p[0] > F[0] + m && p[0] < F[2] - m && p[1] > F[1] + m && p[1] < F[3] - m;
  const ink: Cells = new Map(),
    read: Cells = new Map(),
    told: [Lot, boolean][] = [];
  const add = (cells: Cells, pts: Pt[]) => {
    for (let i = 1; i < pts.length; i++) box(cells, pts[i - 1], pts[i]);
  };
  for (const s of series) {
    if (s.kind !== "line" && !s.bare) continue;
    const own = s.path?.length ? s.path : (s.joins ?? []).map((b) => b.pts);
    own.forEach((p) => add(ink, p));
    // where a line leaves the axes, its last stretch has no reading at the far end
    const out = (p: Pt) => !inF(p, 0.8);
    for (const p of own) for (let i = 1; i < p.length; i++) if (out(p[i - 1]) !== out(p[i])) box(read, p[i - 1], p[i]);
    if (s.smoothed) {
      own.forEach((p) => add(read, p));
      told.push([s, true]);
    } else {
      add(read, s.at);
      told.push([s, false]);
    }
  }
  // 1. every joined pair has ink under it
  let gaps = 0;
  for (const [s, smooth] of told)
    if (!smooth) {
      const joined = !s.path?.length,
        cut = joined ? s.size! * 1.2 + 4 : 0; // a line that stops short of its markers
      for (let i = 1; i < s.at.length; i++) {
        const p = s.at[i - 1],
          q = s.at[i],
          L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (L < 1.5 || L < 2 * cut) continue;
        for (const t of [0.35, 0.5, 0.65]) {
          const m: Pt = [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
          if (!hit(ink, m, 0.8)) {
            (s.breaks ??= []).push(i);
            break;
          }
        }
      }
      if (s.breaks) {
        const fwd = s.at.every((p, i) => !i || p[0] >= s.at[i - 1][0] - 0.1),
          few = s.breaks.length <= Math.max(2, 0.34 * s.at.length) || (g.offAxis && s.breaks.length < s.at.length);
        if (fwd && few && s.out) {
          s.out.breaks = s.breaks.filter((i) => i > 0);
          g.notes.push("a line has gaps, so the readings on each side of a gap aren't joined");
        } else gaps++;
      }
    } else if ((s.path?.length ?? 0) > 1) {
      // a curve in pieces
      const e = s.path;
      for (let i = 1; i < e!.length; i++) {
        const p = e![i - 1][e![i - 1].length - 1],
          q = e![i][0];
        if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 1.5 && inF(p, 1) && inF(q, 1)) gaps++;
      }
    }
  if (gaps) g.gaps = gaps;
  // 2. every sloping stroke inside the axes is under something that was read
  for (const p of arrows) add(read, p);
  for (const e of M.legend ?? []) for (const k of e.keys) add(read, k.closed ? [...k.pts, k.pts[0]] : k.pts);
  const marksAt = new Map<string, Mark[]>();
  for (const m of M.marks) {
    const k = Math.floor(m.c[0] / 30) + "," + Math.floor(m.c[1] / 30);
    if (!marksAt.has(k)) marksAt.set(k, []);
    marksAt.get(k)!.push(m);
  }
  const inMark = (p: Pt) => {
    const a = Math.floor(p[0] / 30),
      b = Math.floor(p[1] / 30);
    for (let i = a - 1; i <= a + 1; i++)
      for (let j = b - 1; j <= b + 1; j++)
        for (const m of marksAt.get(i + "," + j) ?? [])
          if (Math.abs(p[0] - m.c[0]) <= m.s.w / 2 + 0.6 && Math.abs(p[1] - m.c[1]) <= m.s.h / 2 + 0.6) return true;
    return false;
  };
  let lost = 0;
  const D = Math.hypot(F[2] - F[0], F[3] - F[1]);
  for (const s of sh.shapes) {
    if (!s.stroke || s.fill || s.closed || s.rect || lum(s.stroke) > 0.97) continue;
    if (s.w < 0.15 || s.h < 0.15) continue;
    const v = s.clip ? cut(s.clip, F) : F;
    if (v[2] <= v[0] || v[3] <= v[1] || overlap(s.box, v) <= 0) continue;
    if (!(s.clip && inside(s.clip, F, 3)) && !inside(s.box, F, 14)) continue;
    let bad = 0;
    for (let i = 1; i < s.pts.length; i++) {
      const p = s.pts[i - 1],
        q = s.pts[i],
        L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (!L) continue;
      const n = Math.min(60, Math.ceil(L / 4));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n,
          m: Pt = [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
        if (m[0] > v[0] + 1 && m[0] < v[2] - 1 && m[1] > v[1] + 1 && m[1] < v[3] - 1 && !hit(read, m, 1) && !inMark(m)) bad += L / n;
      }
    }
    lost += bad;
  }
  if (g.gaps) g.blockers.push("what we read joins points that the page doesn't join, so a line has gaps or isn't one line");
  if (lost > 0.03 * D) g.blockers.push("part of a line drawn in the graph isn't in what we read");
  delete g.gaps;
}
