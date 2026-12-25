/**
 * One graph, step by step. Anything that doesn't add up becomes a blocker, in words, and the graph is "not sure".
 */
import type { Axis, Box, Graph, Run, Shapes, Work } from "./types";
import { offsetOf } from "./axes";
import { barsOf } from "./bars";
import { boxesOf } from "./boxes";
import { laidOver } from "./laid-over";
import { areasOf, linesOf } from "./lines";
import { marksOf } from "./marks";
import { namesOf } from "./names";
import { tidy } from "./scales";
import { markerSets } from "./sets";
import { near, sig, uniq } from "./small";
import { strokesOf } from "./strokes";
import { unnamedOf } from "./unnamed";
import { valuesOf } from "./values";

/** Bars drawn as blocks have a slanted lid each, as wide as the bar and right on top of it. A lid isn't a reading, and it hides where the bar ends. */
function inDepth({ g, M, series }: Work) {
  const bars = M.bars.filter((b) => b.w > 2 && b.h > 2),
    lid = (c: number[], size: number) =>
      bars.some((b) => size > 0.8 * b.w && c[0]! > b.box[0] && c[0]! < b.box[2] + size && c[1]! > b.box[3] - 0.5 && c[1]! < b.box[3] + size);
  if (bars.length > 2)
    for (const s of series)
      if (s.shape && s.at.length > 2 && s.size && s.at.filter((c) => lid(c, s.size!)).length >= 0.9 * s.at.length)
        g.blockers.push("bars drawn with a lid and a side, as in a 3-D graph");
}

export function graphOf(F: Box, X: Axis | null, Y: Axis | null, sh: Shapes, runs: Run[], pageNo: number): Graph {
  const g: Graph = { page: pageNo, box: F.map((v) => sig(v, 5)), blockers: [], notes: [], series: [] };
  const used = new Set([...(X?.runs ?? []), ...(Y?.runs ?? [])]);
  const ox = X?.fit ? offsetOf(F, true, runs, used) : null,
    oy = Y?.fit ? offsetOf(F, false, runs, used) : null;
  for (const [ax, o, nm] of [
    [X, ox, "x"],
    [Y, oy, "y"],
  ] as const)
    if (o) {
      used.add(o.run);
      if (o.mult) {
        ax!.fit = { ...ax!.fit!, mult: o.mult };
        g.notes.push(`${nm} values multiplied by ${o.mult.toExponential(0)}, printed at the end of the axis`);
      } else if (o.word) g.notes.push(`${nm} axis is in ${o.word}`);
      else g.blockers.push(`"${o.odd}" by the ${nm} axis changes its values in a way we can't work out`);
    }
  for (const [A, nm] of [
    [X, "x"],
    [Y, "y"],
  ] as const)
    if (A?.fit && A.runs.length > 1) {
      const joined = A.runs.filter((r) =>
        runs.some(
          (o) =>
            o !== r &&
            !A.runs.includes(o) &&
            o.flat &&
            /^[-−–]?\d+$/.test(o.str.replace(/\s/g, "")) &&
            Math.abs(o.box[2] - r.box[0]) < 0.35 * o.fs &&
            Math.min(o.box[3], r.box[3]) - Math.max(o.box[1], r.box[1]) > 0.2 * r.fs,
        ),
      ).length;
      if (joined > 0.4 * A.runs.length) g.blockers.push(`the numbers on the ${nm} axis look like powers, printed in two pieces`);
    }
  const M = marksOf(F, sh, runs, used, X, Y);
  g.blockers.push(...uniq(M.blockers));
  g.notes.push(...M.notes);
  const vx = X?.fit ? tidy(X.fit, F[0], F[2]) : null,
    vy = Y?.fit ? tidy(Y.fit, F[1], F[3]) : null;
  const said = M.notes.length,
    boxInfo = boxesOf(M, F, X, Y, g);
  g.notes.push(...M.notes.slice(said));
  const barInfo = M.bars.length ? barsOf(M.bars, F, X, Y, vx, vy, g) : null;
  const w: Work = {
    F,
    sh,
    runs,
    used,
    X,
    Y,
    vx,
    vy,
    g,
    M,
    series: [],
    barInfo,
    boxInfo,
    off: 0,
    lineS: [],
    errs: [],
    ends: [],
    arrows: [],
    ruled: new Map(),
    cutLine: 0,
  };
  for (const step of [markerSets, inDepth, strokesOf, linesOf, areasOf, namesOf, valuesOf, unnamedOf, laidOver]) step(w);
  return g;
}
