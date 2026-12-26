/**
 * What is left on the graph that nothing explains: marks, words that may be a key, letters, and rules right across.
 */
import type { Pt, Run, Work } from "./types";
import { clusters, cx, cy, inside, lum, near, sig } from "./small";

export function unnamedOf(w: Work) {
  const { F, X, Y, vx, vy, g, M, runs, used, series, barInfo } = w,
    [X0, Y0, X1, Y1] = F;
  const nice = <T,>(v: T) => (typeof v === "number" ? sig(v, 12) : v) as T;
  const un = M.unexplained.filter((s) => {
    const c = [cx(s), cy(s)];
    // A histogram's empty bin can leave its outline lying flat on the axis.
    if (s.box[3] - s.box[1] < 0.15 && barInfo && near(c[1]!, barInfo.basePx, 0.8) && g.series.some((q) => q.kind === "histogram")) return false;
    return c[0] > X0 - 1 && c[0] < X1 + 1 && c[1] > Y0 - 1 && c[1] < Y1 + 1;
  });
  if (un.length) g.blockers.push(`${un.length} ${un.length > 1 ? "marks" : "mark"} in the graph we can't name`);
  // a mark level with loose text inside the plot might be a key, not a reading
  const inText = runs.filter((r) => !used.has(r) && r.flat && inside(r.box, F, 1));
  const words = runs.filter((r) => !used.has(r) && r.str.trim() && inside([r.mid[0], r.mid[1], r.mid[0], r.mid[1]], F, 0));
  // A row of labels over the plot, one for each thing in it, belongs to the graph as much as the words inside it.
  const over = runs.filter(
      (r) =>
        !used.has(r) &&
        r.flat &&
        r.box[1] > Y1 - 1 &&
        r.box[1] < Y1 + 45 &&
        r.mid[0] > X0 &&
        r.mid[0] < X1 &&
        /[^\d\s.,−-]/.test(r.str) &&
        /\d/.test(r.str),
    ),
    kindOf = (t: string) => t.replace(/[\d.,\s]+/g, "#");
  words.push(...over.filter((r) => over.some((o) => o !== r && near(o.y, r.y, 1.5) && o.str !== r.str && kindOf(o.str) === kindOf(r.str))));
  if (words.length) g.words = words.map((r) => ({ text: r.str.trim(), at: [r.mid[0], r.mid[1]] }));
  const beside: Run[] = [];
  for (const t of inText)
    for (const s of series)
      if (
        s.shape &&
        s.at.some(
          (c) =>
            near(c[1], t.mid[1], 0.3 * t.fs) &&
            ((c[0] < t.box[0] && t.box[0] - c[0] < 3.2 * t.fs) || (c[0] > t.box[2] && c[0] - t.box[2] < 3.2 * t.fs)),
        )
      )
        beside.push(t);
  if (
    beside.length >= 4 &&
    clusters(
      beside.map((t) => t.box[0]),
      2,
    ).length >
      0.7 * beside.length
  )
    g.notes.push("words beside the points look like their names, which aren't read");
  else if (beside.length) g.maybeKey = beside[0].str;
  if (g.maybeKey) g.blockers.push(`a mark beside the words "${g.maybeKey}" could be a key or a reading`);
  const spots = [...series.flatMap((s) => (s.shape ? s.at : [])), ...(barInfo?.mids ?? []).map((m) => (m.vert ? [m.at, m.end] : [m.end, m.at]))];
  const chars = inText.filter(
    (t) => t.str.length <= 2 && !spots.some((c) => Math.abs(c[0] - t.mid[0]) < 2.6 * t.fs && Math.abs(c[1] - t.mid[1]) < 2 * t.fs),
  );
  if (chars.length >= 3) g.blockers.push(`${chars.length} letters or symbols in the graph may be data points`);
  if (M.legend && g.series.some((s) => !s.name)) g.notes.push("some sets of marks aren't in the key, so they have no name");
  if (!M.legend && g.series.filter((s) => s.kind !== "straight line").length > 1) g.notes.push("no legend was found, so the sets have no names");
  for (const r of M.rules)
    if (w.ruled.has(r) || r.stroke || r.fill) {
      const h = r.w > r.h,
        at = h ? cy(r) : cx(r),
        T = (h ? Y : X)?.ticks?.some((t) => near(t.pos, at, 1));
      const c = r.stroke ?? r.fill,
        like = M.rules.filter(
          (o) => o.w > o.h === h && (o.stroke ?? o.fill) === c && (o.dash || false) === (r.dash || false) && near(o.lw, r.lw, 0.05),
        ).length;
      if (
        like <= 3 &&
        (!T ||
          M.rules.some(
            (o) =>
              o !== r &&
              (o.stroke ?? o.fill) === c &&
              (o.dash || false) === (r.dash || false) &&
              near(o.lw, r.lw, 0.05) &&
              o.w > o.h === h &&
              !(h ? Y : X)?.ticks?.some((t) => near(t.pos, h ? cy(o) : cx(o), 1)),
          ) ||
          (like === 1 && saturated(c))) &&
        lum(c) < 0.8 &&
        (h ? vy : vx) &&
        (h ? at > Y0 + 1 && at < Y1 - 1 : at > X0 + 1 && at < X1 - 1)
      )
        (g.rules ??= []).push({
          [h ? "y" : "x"]: nice((h ? vy! : vx!)(at)),
          colour: c!,
          ...(w.ruled.has(r) ? { name: w.ruled.get(r)! } : {}),
          ...(r.dash ? { dash: String(r.dash) } : {}),
        });
    }
  if (g.rules)
    g.notes.push(`${g.rules.length} straight ${g.rules.length > 1 ? "lines run" : "line runs"} right across the graph, listed apart from the data`);
}

const saturated = (c: string | null) => {
  if (!/^#[0-9a-f]{6}$/.test(c ?? "")) return false;
  const v = [1, 3, 5].map((i) => parseInt(c!.slice(i, i + 2), 16));
  return Math.max(...v) - Math.min(...v) > 60 || Math.max(...v) < 70;
};
