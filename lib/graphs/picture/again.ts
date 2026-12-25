import type { Layers } from "./ink";
import { blobs } from "./pixels";

/** What was read, as plain shapes to be drawn again. */
export type Shape = { set: number } & (
  | { kind: "bar"; l: number; r: number; t: number; b: number }
  | { kind: "dot"; x: number; y: number; r: number }
  | { kind: "stem"; x: number; from: number; to: number }
  | {
      kind: "line";
      at: { x: number; y: number }[];
      half: number;
      loose?: boolean;
      /** Its breaks are its own, so they aren't missing ink. */ dashed?: boolean;
    }
);

/**
 * Draws the shapes again and lays them over the picture, set by set. `bare` is the share of a set's ink that nothing we read explains,
 * `empty` the share of what we drew that has no ink under it, and `lump` the largest single piece left bare, against the size of one mark.
 */
export function left(q: Layers, shapes: Shape[], spare: number): { bare: number; empty: number; lump: number } {
  const { w, h, who, full } = q;
  let bare = 0,
    empty = 0,
    lump = 0;
  for (const set of new Set(shapes.map((s) => s.set))) {
    const own = shapes.filter((s) => s.set === set),
      near = new Uint8Array(w * h),
      drawn = new Uint8Array(w * h),
      wide = 2 + spare * 0.5;
    const paint = (l: number, t: number, r: number, b: number, inside: (x: number, y: number) => number, more = 0, gaps = false) => {
      for (let y = Math.max(0, Math.floor(t - 4)); y < Math.min(h, b + 4); y++)
        for (let x = Math.max(0, Math.floor(l - 4)); x < Math.min(w, r + 4); x++) {
          const d = inside(x + 0.5, y + 0.5);
          if (d <= -0.7 && !gaps) drawn[y * w + x] = 1;
          if (d <= wide + more) near[y * w + x] = 1;
        }
    };
    // The outlines of the other sets' bars may be in this set's black.
    for (const s of shapes)
      if (s.kind === "bar" && s.set !== set)
        for (let y = Math.max(0, Math.floor(s.t - 3)); y < Math.min(h, s.b + 3); y++)
          for (let x = Math.max(0, Math.floor(s.l - 3)); x < Math.min(w, s.r + 3); x++)
            if (Math.min(x + 0.5 - s.l, s.r - x - 0.5, y + 0.5 - s.t, s.b - y - 0.5) < 3) near[y * w + x] = 1;
    let one = Infinity;
    for (const s of own) {
      if (s.kind === "bar") {
        paint(s.l, s.t, s.r, s.b, (x, y) => Math.max(s.l - x, x - s.r, s.t - y, y - s.b));
        one = Math.min(one, Math.max(30, (s.r - s.l) * 6));
      } else if (s.kind === "dot") {
        paint(s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r, (x, y) => Math.hypot(x - s.x, y - s.y) - s.r);
        one = Math.min(one, Math.PI * s.r * s.r);
      } else if (s.kind === "stem") {
        // An error bar and its cap. Its ink may be the set's own or black, so it explains ink but asks for none.
        const [t, b] = [Math.min(s.from, s.to), Math.max(s.from, s.to)];
        for (let y = Math.max(0, Math.floor(t - 3)); y < Math.min(h, b + 3); y++)
          for (let x = Math.max(0, Math.floor(s.x - 3)); x <= Math.min(w - 1, s.x + 3); x++) near[y * w + x] = 1;
        for (let y = Math.max(0, Math.floor(s.to - 3)); y < Math.min(h, s.to + 3); y++)
          for (let x = Math.max(0, Math.floor(s.x - 22)); x <= Math.min(w - 1, s.x + 22); x++) near[y * w + x] = 1;
      } else
        for (let k = 1; k < s.at.length; k++) {
          const [a, b] = [s.at[k - 1]!, s.at[k]!],
            len = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1,
            more = s.loose ? 1.2 : 0;
          paint(
            Math.min(a.x, b.x) - s.half - more,
            Math.min(a.y, b.y) - s.half - more,
            Math.max(a.x, b.x) + s.half + more,
            Math.max(a.y, b.y) + s.half + more,
            (x, y) => {
              const f = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / len));
              return Math.hypot(x - a.x - f * (b.x - a.x), y - a.y - f * (b.y - a.y)) - s.half;
            },
            more,
            s.dashed,
          );
          one = Math.min(one, 60);
        }
    }
    // A hollow mark: nothing at its middle, so only its rim has to be there, and a line that runs behind it is out of sight.
    const dots = own.flatMap((s) => (s.kind === "dot" ? [s] : [])),
      open = dots.filter((s) => [-1, 0, 1].every((v) => !who[Math.floor(s.y + v) * w + Math.floor(s.x + v)]));
    for (const s of open.length > dots.length * 0.5 ? dots : open)
      for (let y = Math.max(0, Math.floor(s.y - s.r)); y < Math.min(h, s.y + s.r); y++)
        for (let x = Math.max(0, Math.floor(s.x - s.r)); x < Math.min(w, s.x + s.r); x++)
          if (!who[y * w + x] && Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y) < s.r * 0.75) drawn[y * w + x] = 0;
    let ink = 0,
      out = 0,
      put = 0,
      none = 0;
    const rest = new Uint8Array(w * h);
    for (let i = 0; i < who.length; i++) {
      if (who[i] === set && full[i]! >= 0.5) {
        ink++;
        if (!near[i]) {
          out++;
          rest[i] = 1;
        }
      }
      if (drawn[i]) {
        put++;
        // Ink of any kind may lie on top: another set, an error bar, a grid line, a number.
        if (!who[i]) none++;
      }
    }
    // A fitted line in the dots' own colour is expected to be left over: only pieces as thick as a dot count then.
    if (spare) out = 0;
    else for (const b of blobs(rest, w, h)) lump = Math.max(lump, b.n / one);
    bare = Math.max(bare, out / Math.max(1, ink));
    empty = Math.max(empty, none / Math.max(1, put));
  }
  return { bare, empty, lump };
}
