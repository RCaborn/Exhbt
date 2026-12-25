/**
 * The key: words with a small piece of the marks beside each.
 */
import type { Box, Key, Run, Shape, Shapes } from "./types";
import { parseNumber } from "./labels";
import { isStroke, markerShape } from "./markers";
import { cy, inside, lum, near, uniq } from "./small";

/** The key of a graph, or null. `blockers` gets a line when a key is there and can't be told apart. */
/** The words that head a key: over its first line, and in its box where it has one. */
export function keyTitle(legend: Key[], sh: Shapes, runs: Run[], used: Set<Run>): Run | undefined {
  const top = legend.reduce((a, b) => (b.y > a.y ? b : a)),
    fs = top.t.fs,
    x0 = Math.min(...legend.flatMap((e) => [e.t.box[0], ...e.keys.map((k) => k.box[0])])),
    x1 = Math.max(...legend.flatMap((e) => [e.t.box[2], ...e.keys.map((k) => k.box[2])]));
  const plate = sh.shapes.filter((s) => s.closed && inside(top.t.box, s.box, 1.5) && s.w < x1 - x0 + 60 && s.h > 7);
  return runs
    .filter(
      (r) =>
        !used.has(r) &&
        r.flat &&
        r.mid[1] > top.y + 0.7 * fs &&
        r.mid[1] < top.y + 3 * fs &&
        r.box[0] > x0 - 12 &&
        r.mid[0] < x1 + 12 &&
        r.box[2] - r.box[0] < Math.max(90, x1 - x0 + 24) &&
        r.fs < 1.6 * fs &&
        /[a-z]/i.test(r.str) &&
        (!plate.length || plate.some((s) => inside(r.box, s.box, 1.5))),
    )
    .sort((a, b) => a.mid[1] - b.mid[1])[0];
}

export function legendOf(F: Box, sh: Shapes, runs: Run[], used: Set<Run>, blockers: string[]): Key[] | null {
  const [X0, Y0, X1, Y1] = F,
    W = X1 - X0;
  const texts = runs.filter(
    (r) => !used.has(r) && r.flat && r.box[0] < X1 + 190 && r.box[2] > X0 - 10 && r.mid[1] > Y0 - 75 && r.mid[1] < Y1 + 60 && r.str.length < 60,
  );
  const around = sh.shapes.filter(
    (s) => s.w < 60 && s.h < 26 && s.box[0] > X0 - 40 && s.box[2] < X1 + 190 && s.box[1] > Y0 - 80 && s.box[3] < Y1 + 65,
  );
  // a key's own background: a pale or empty box round its words
  const plates = sh.shapes.filter(
    (s) => s.closed && s.w > 14 && s.h > 7 && s.w < 0.9 * W && s.pts.length >= 4 && (s.fill ? lum(s.fill) > 0.9 : true),
  );
  const entriesOn = (right: boolean) => {
    const out: Key[] = [];
    for (const t of texts) {
      const y = t.mid[1],
        fs = t.fs,
        edge = right ? t.box[2] : t.box[0];
      const beside = around.filter(
        (s) =>
          (right
            ? s.box[0] >= edge - 0.5 && s.box[0] < edge + 9 * fs && s.box[2] < edge + 14 * fs
            : s.box[2] <= edge + 0.5 && s.box[2] > edge - 2.4 * fs && s.box[0] > edge - 5.5 * fs) &&
          Math.abs(cy(s) - y) < 0.55 * fs &&
          s.h < 2.2 * fs &&
          !texts.some(
            (o) =>
              o !== t &&
              Math.abs(o.mid[1] - y) < 0.4 * fs &&
              (right ? o.box[0] > edge && o.box[2] <= s.box[0] + 0.5 : o.box[2] < edge && o.box[0] >= s.box[2] - 0.5),
          ),
      );
      if (!beside.length) continue;
      const keys = ofTheKey(beside, t, plates);
      const k0 = Math.min(...keys.map((s) => s.box[0])),
        k1 = Math.max(...keys.map((s) => s.box[2]));
      if (k1 - k0 > (right ? 7 : 5) * fs) continue;
      out.push({ name: t.str, t, keys, kx: (k0 + k1) / 2, y, in: inside([k0, y, k1, y], F, 0) });
    }
    return out;
  };
  const keyStyle = (e: Key) => {
    const k = e.keys.filter((s) => lum(s.fill) < 0.93 || s.stroke);
    return (
      uniq(k.map((s) => (s.fill && lum(s.fill) < 0.97 ? s.fill : s.stroke))).join("+") +
      "|" +
      uniq(k.map((s) => (isStroke(s) ? (s.dash ? "dash" + s.dash : "line") : (markerShape(s)?.shape ?? "box")))).join("+")
    );
  };
  const groupOf = (entries: Key[]) => {
    const col = entries.map((e) =>
        entries.filter(
          (o) => (near(o.t.box[0], e.t.box[0], 1.5) || near(o.t.box[2], e.t.box[2], 1.5)) && near(o.kx, e.kx, 1.5) && near(o.t.fs, e.t.fs, 0.3),
        ),
      ),
      rowE = entries.map((e) => entries.filter((o) => near(o.y, e.y, 1) && near(o.t.fs, e.t.fs, 0.3)));
    const gs = [...col, ...rowE].filter((g) => g.length > 1 && uniq(g.map(keyStyle)).length === g.length).sort((a, b) => b.length - a.length);
    // several columns of the same legend
    const g = gs[0];
    if (!g) return null;
    const whole = entries.filter((e) => g.includes(e) || (g.some((o) => near(o.y, e.y, 1)) && near(e.t.fs, g[0].t.fs, 0.3)));
    return uniq(whole.map(keyStyle)).length === whole.length ? whole : g;
  };
  const entries = entriesOn(false);
  const entriesR = entriesOn(true);
  let legend = groupOf(entries);
  const legendR = groupOf(entriesR);
  if (legendR && (!legend || legendR.length >= legend.length)) {
    if (!legend || legendR.length > legend.length) legend = legendR;
    else {
      // both sides line up: the layout starts with whichever comes first
      const tx = Math.min(...[...legend, ...legendR].map((e) => e.t.box[0])),
        kx0 = Math.min(...[...legend, ...legendR].flatMap((e) => e.keys.map((k) => k.box[0])));
      if (tx < kx0) legend = legendR;
    }
  }
  if (!legend && Math.max(entries.length, entriesR.length) > 1) {
    const lined = (en: Key[]) =>
      en.some((e) =>
        en.some(
          (o) =>
            o !== e &&
            near(o.kx, e.kx, 1.5) &&
            near(o.t.fs, e.t.fs, 0.3) &&
            Math.abs(o.y - e.y) < 3 * e.t.fs &&
            !parseNumber(o.name) &&
            !parseNumber(e.name) &&
            o.keys.concat(e.keys).every((k) => isStroke(k) || k.rect),
        ),
      );
    if (lined(entries) || lined(entriesR)) blockers.push("there's a key, but two of its lines look the same");
  }
  if (!legend && entries.length === 1) {
    const named = entries.filter((q) => !parseNumber(q.name)),
      e =
        named.filter((q) => plates.some((b) => inside(q.t.box, b.box, 1.5) && q.keys.every((k) => inside(k.box, b.box, 0.5) && k !== b)))[0] ??
        named.find((q) => !q.in && q.keys.some((k) => isStroke(k) || (k.rect && near(k.w, k.h, 1))));
    if (e) legend = [e];
  }
  return legend;
}

/**
 * A reading can lie under the key and beside one of its words (the key is laid over the graph). Of the shapes beside a word, the key's own
 * pieces are the ones drawn after the key's background, and they aren't cut off at the edge of the axes as readings are.
 */
function ofTheKey(beside: Shape[], t: Run, plates: Shape[]): Shape[] {
  if (beside.length < 2) return beside;
  const plate = Math.max(-1, ...plates.filter((b) => inside(t.box, b.box, 1.5) && !beside.includes(b)).map((b) => b.seq)),
    over = beside.filter((s) => s.seq > plate);
  const own = over.length ? over : beside,
    free = own.filter((s) => !s.clip);
  return free.length && free.length < own.length ? free : own;
}
