/**
 * The words on a page joined into runs, and which of them are a graph's titles and caption.
 */
import type { Axis, Box, Graph, Matrix, Pt, Run } from "./types";
import { parseNumber } from "./labels";
import { boxOf, mul, near } from "./small";

type Item = { type?: string; str?: string; transform?: number[]; width?: number };
/** Text joined into runs: str, start x y, direction (dx dy), length w, font size fs. Superscript powers are folded in as "10^3". */
export function runsOf(items: Item[], base: Matrix): Run[] {
  type Raw = Omit<Run, "start" | "mid" | "end" | "box" | "flat" | "upright">;
  const raw: Raw[] = [];
  for (const it of items) {
    if (!it.str || !it.str.trim() || !it.transform) continue;
    const m = mul(base, it.transform),
      l = Math.hypot(m[0], m[1]) || 1,
      fs = Math.hypot(m[2], m[3]) || l;
    raw.push({ str: it.str, x: m[4], y: m[5], dx: m[0] / l, dy: m[1] / l, w: it.width!, fs, n: 1 });
  }
  const runs: Raw[] = [];
  for (const r of raw) {
    const p = runs[runs.length - 1];
    if (p && near(p.dx, r.dx, 0.01) && near(p.dy, r.dy, 0.01) && near(p.fs, r.fs, 0.05 * p.fs)) {
      const vx = r.x - p.x,
        vy = r.y - p.y,
        along = vx * p.dx + vy * p.dy - p.w,
        off = -vx * p.dy + vy * p.dx;
      if (
        Math.abs(off) < 0.15 * p.fs &&
        along > -0.3 * p.fs &&
        along < 0.36 * p.fs &&
        !(along > 0.13 * p.fs && parseNumber(p.str) && parseNumber(r.str))
      ) {
        p.str += (along > 0.13 * p.fs && !/\s$/.test(p.str) ? " " : "") + r.str;
        p.w = vx * p.dx + vy * p.dy + r.w;
        continue;
      }
    }
    runs.push({ ...r });
  }
  // 10 followed by a small raised number is a power, never "101"
  for (let i = 0; i < runs.length; i++) {
    const a = runs[i];
    if (!/(^|[×x·*\s])10$/.test(a.str.trim())) continue;
    for (const j of [i + 1, i + 2, i - 1]) {
      const b = runs[j];
      if (!b || b.fs > 0.88 * a.fs || !near(a.dx, b.dx, 0.01)) continue;
      const vx = b.x - a.x,
        vy = b.y - a.y,
        along = vx * a.dx + vy * a.dy - a.w,
        off = -vx * a.dy + vy * a.dx;
      if (along > -0.15 * a.fs && along < 0.35 * a.fs && off > 0.15 * a.fs && off < 0.85 * a.fs && /^[-−–+]?\s?\d+$/.test(b.str.trim())) {
        a.str = a.str.trim() + "^" + b.str.trim().replace(/\s/g, "");
        a.w = vx * a.dx + vy * a.dy + b.w;
        a.power = true;
        b.gone = true;
        break;
      }
    }
  }
  return runs
    .filter((r) => !r.gone)
    .map((r) => {
      r.str = r.str.replace(/\s+/g, " ").trim();
      const up = 0.36 * r.fs,
        P = (t: number): Pt => [r.x + r.dx * r.w * t - r.dy * up, r.y + r.dy * r.w * t + r.dx * up];
      const c: Pt[] = [];
      for (const t of [0, 1]) for (const u of [-0.22, 0.75]) c.push([r.x + r.dx * r.w * t - r.dy * u * r.fs, r.y + r.dy * r.w * t + r.dx * u * r.fs]);
      return { ...r, start: P(0), mid: P(0.5), end: P(1), box: boxOf(c), flat: Math.abs(r.dy) < 0.02 && r.dx > 0, upright: Math.abs(r.dx) < 0.02 };
    });
}

type Line = { y: number; x0: number; x1: number; fs: number; str: string };
/** Level words joined into the lines of the page: a justified line is printed word by word. */
function linesOf(runs: Run[]): Line[] {
  const lines: Line[] = [];
  for (const r of runs.filter((q) => q.flat).sort((a, b) => b.y - a.y || a.x - b.x)) {
    const l = lines.find((q) => near(q.y, r.y, 1.5) && r.x - q.x1 < 2.5 * r.fs && r.x >= q.x1 - 3);
    if (l) {
      l.str += " " + r.str;
      l.x1 = r.x + r.w;
    } else lines.push({ y: r.y, x0: r.x, x1: r.x + r.w, fs: r.fs, str: r.str });
  }
  return lines;
}
/** The titles of a graph and of its axes. */
export function wordsFor(
  F: Box,
  g: Pick<Graph, "legend">,
  X: Pick<Axis, "runs"> | null,
  Y: Pick<Axis, "runs" | "side"> | null,
  runs: Run[],
  others: Box[] = [],
) {
  const [X0, Y0, X1, Y1] = F,
    taken = new Set([...(X?.runs ?? []), ...(Y?.runs ?? [])]),
    legend = new Set(g.legend ?? []);
  const free = runs.filter((r) => !taken.has(r) && !legend.has(r.str) && r.str.length > 1 && !/^(fig(ure)?|chart|graph|table)\.?\s*\d/i.test(r.str));
  const low = Math.min(Y0, ...(X?.runs ?? []).map((r) => r.box[1])),
    left = Math.min(X0, ...(Y?.side === "left" ? Y.runs : []).map((r) => r.box[0]));
  const body = linesOf(runs);
  // an axis title is centred on its axes, whatever is written below it; a stray line of text isn't
  const centred = (r: Run) => r.w < 0.8 * (X1 - X0) && near(r.mid[0], (X0 + X1) / 2, Math.max(1.5, 0.006 * (X1 - X0)));
  // a line of a paragraph runs past the graph, or has another as long beside it
  const ofText = (r: Run) =>
    body.some(
      (o) =>
        near(o.y, r.y, 1.5) &&
        o.x0 <= r.box[0] + 1 &&
        o.x1 >= r.box[2] - 1 &&
        o.x1 - o.x0 > 1.5 * r.w &&
        (o.x1 > X1 + 10 || o.x0 < X0 - 10) &&
        o.str.length > 40,
    ) ||
    (!centred(r) &&
      body.some(
        (o) =>
          near(o.fs, r.fs, 0.3) &&
          o.x1 - o.x0 > 0.8 * (X1 - X0) &&
          o.str.length > 24 &&
          Math.abs(o.y - r.y) < 2 * r.fs &&
          Math.abs(o.y - r.y) > 0.5 * r.fs,
      ));
  // the title of a graph underneath stands nearer to that graph than to this one
  const headsNext = (r: Run) =>
    others.some((o) => o[3] < low && r.box[1] > o[3] - 1 && r.mid[0] > o[0] - 40 && r.mid[0] < o[2] + 40 && r.box[1] - o[3] < low - r.box[3]);
  const xl = free
    .filter(
      (r) =>
        !headsNext(r) &&
        !ofText(r) &&
        r.flat &&
        r.box[3] < low + 2 &&
        r.box[3] > low - 26 &&
        r.mid[0] > X0 &&
        r.mid[0] < X1 &&
        Math.abs(r.mid[0] - (X0 + X1) / 2) < 0.3 * (X1 - X0) &&
        r.w < X1 - X0 + 20,
    )
    .sort((a, b) => b.box[3] - a.box[3])[0];
  const yl = free
    .filter((r) => r.upright && r.box[2] < left + 2 && r.box[2] > left - 40 && r.mid[1] > Y0 && r.mid[1] < Y1)
    .sort((a, b) => b.box[2] - a.box[2])[0];
  const tt = free
    .filter(
      (r) =>
        r.flat &&
        r !== xl &&
        r.box[1] > Y1 - 1 &&
        r.box[1] < Y1 + 45 &&
        r.mid[0] > X0 - 40 &&
        r.mid[0] < X1 + 40 &&
        r.w < (X1 - X0) * 1.25 &&
        !parseNumber(r.str) &&
        (Math.abs(r.mid[0] - (X0 + X1) / 2) < 0.12 * (X1 - X0) || near(r.box[0], X0, 6)) &&
        !ofText(r),
    )
    .sort((a, b) => b.fs - a.fs || a.box[1] - b.box[1])[0];
  return { xLabel: xl?.str ?? null, yLabel: yl?.str ?? null, title: tt?.str ?? null };
}
/** The caption that names a figure, over it or under it. */
export function captionFor(F: Box, runs: Run[]): string | null {
  const lines = linesOf(runs);
  let best: { d: number; l: Line } | undefined;
  for (const l of lines) {
    if (!/^(fig(ure)?s?|chart|graph|plot)\.?\s*[A-Z]?\d+/i.test(l.str)) continue;
    if (l.x0 > F[2] + 10 || l.x1 < F[0] - 40) continue;
    const below = F[1] - l.y,
      above = l.y - F[3],
      d = below > 0 ? below : above > 0 ? above + 40 : Infinity;
    if (d < 170 && (!best || d < best.d)) best = { d, l };
  }
  if (!best) return null;
  let { str, y, x0, fs } = best.l;
  for (const l of lines
    .filter((q) => q.y < y - 1)
    .sort((a, b) => b.y - a.y)
    .slice(0, 4)) {
    if (y - l.y > 1.6 * fs || !near(l.fs, fs, 0.5) || !near(l.x0, x0, 30) || str.length > 400) break;
    str += " " + l.str;
    y = l.y;
  }
  return str;
}
