import type { Shape } from "./again";
import type { Level } from "./axes";
import { DARK, type Layers } from "./ink";
import { blobs, chroma, far, type Blob, type Box, type Picture } from "./pixels";

/**
 * Ink on the graph that belongs to no set we were told of. The redraw is laid over each set's own ink, so a third line, or a dot in a colour of
 * its own, that Haiku never mentioned would go missing without a word. `mark` is one that looks like a reading; `rule` is a line that isn't one:
 * a level or upright line across the graph, or a line through a cloud of dots.
 */
export function strayIn(
  p: Picture,
  q: Layers,
  box: Box,
  key: Box | null,
  level: Level[],
  stands: Level[],
  shapes: Shape[],
  kind: string,
): { mark: boolean; rule: boolean } {
  const { w, h, who } = q,
    near = new Uint8Array(w * h),
    reach = 3,
    [l, t, r, b] = [
      Math.max(0, Math.ceil(box.l) + 4),
      Math.max(0, Math.ceil(box.t) + 4),
      Math.min(w, Math.floor(box.r) - 4),
      Math.min(h, Math.floor(box.b) - 4),
    ],
    cover = (L: number, T: number, R: number, B: number) => {
      for (let y = Math.max(0, Math.floor(T)); y < Math.min(h, B); y++)
        near.fill(1, y * w + Math.max(0, Math.floor(L)), y * w + Math.min(w, Math.ceil(R)));
    };
  // The soft edges where two inks meet are nobody's colour.
  for (let y = t; y < b; y++)
    for (let x = l; x < r; x++) if (who[y * w + x] && who[y * w + x] !== DARK) cover(x - reach, y - reach, x + reach + 1, y + reach + 1);
  // The axes, the frame and the grid.
  for (const v of level) cover(v.l - 2, v.y - 2, v.r + 2, v.y + 3);
  for (const v of stands) cover(v.y - 2, v.l - 2, v.y + 3, v.r + 2);
  if (key) cover(key.l - 6, key.t - 6, key.r + 6, key.b + 6);
  for (const s of shapes) {
    if (s.kind === "stem") {
      cover(s.x - 4, Math.min(s.from, s.to) - 4, s.x + 4, Math.max(s.from, s.to) + 4);
      cover(s.x - 24, s.to - 4, s.x + 24, s.to + 4);
    } else if (s.kind === "bar") cover(s.l - 4, s.t - 4, s.r + 4, s.b + 4);
  }
  const lively = new Uint8Array(w * h),
    dark = new Uint8Array(w * h);
  for (let y = t; y < b; y++)
    for (let x = l; x < r; x++) {
      const i = y * w + x;
      if (near[i]) continue;
      const c = p.at(x, y),
        off = far(c, q.ground);
      if (!who[i] && chroma(c) > 45 && off > 60) lively[i] = 1;
      else if (off > 110 && (who[i] === DARK || !who[i])) dark[i] = 1;
    }
  const wide = r - l,
    tall = b - t,
    dots = shapes.filter((s) => s.kind === "dot"),
    disc = dots.length ? 2 * (dots[0] as { r: number }).r : 0,
    bars = shapes.filter((s) => s.kind === "bar"),
    bar = bars.length ? Math.min(...bars.map((s) => s.r - s.l)) : 0,
    size = (o: Blob) => [o.r - o.l, o.b - o.t] as const,
    straight = (o: Blob) => size(o)[1] <= 5 || size(o)[0] <= 5,
    long = (o: Blob) => Math.max(size(o)[0] / wide, size(o)[1] / tall) > 0.2,
    round = (o: Blob) => size(o).every((v) => v > disc * 0.7 && v < disc * 1.5) && o.n > 0.6 * size(o)[0] * size(o)[1];
  const out = { mark: false, rule: false },
    all = blobs(lively, w, h).filter((o) => o.n >= 8),
    black = blobs(dark, w, h).filter((o) => o.n >= 8);
  if (kind.startsWith("dots")) {
    out.mark = disc > 0 && [...all, ...black].some(round);
    out.rule = [...all, ...black].some((o) => long(o) && !round(o));
  } else if (kind === "lines") {
    // A line crossed by others is left in pieces, so its pieces are counted together.
    const pieces = all.filter((o) => !straight(o) || !long(o));
    out.mark = pieces.reduce((n, o) => n + o.n, 0) > Math.max(40, wide * 0.12) || black.some((o) => !straight(o) && size(o)[0] > wide * 0.25);
    out.rule = !out.mark && [...all, ...black].some((o) => straight(o) && long(o));
  } else {
    const block = (o: Blob) => size(o)[0] > bar * 0.4 && size(o)[1] >= 3 && o.n > 0.6 * size(o)[0] * size(o)[1] && !straight(o),
      over = (o: Blob) => size(o)[0] > bar * 1.3 && !straight(o) && o.n < 0.5 * size(o)[0] * size(o)[1] && size(o)[0] > wide * 0.2;
    out.mark = all.some(block) || (kind !== "histogram" && [...all, ...black].some(over));
    out.rule = !out.mark && (all.some((o) => straight(o) && long(o)) || (kind === "histogram" && [...all, ...black].some(over)));
  }
  return out;
}
