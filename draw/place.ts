/**
 * Where words go. Two rules hold for every label on every graph: it never touches another label,
 * and it never touches a mark that is picked out. Everything else is a preference, scored: stay
 * near what it names, sit where there are fewest dots, keep its line short and clear.
 *
 * When nothing fits, `place` returns null. The drawing then makes room above the plot and starts
 * again, and if that fails too the words go in the line under the graph. They are never squeezed in.
 */
export type Box = { x: number; y: number; w: number; h: number };
export type Kind = "label" | "mark" | "line";
export type Held = Box & { kind: Kind; /** A limit's line, which a short line to a mark may cross when there is no other way to it. */ guide?: boolean };

export const hit = (a: Box, b: Box, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;

/** Whether a line from one point to another passes through a box. The first line settles most of them, and most of a slow drawing's time was spent here. */
export function cuts(x1: number, y1: number, x2: number, y2: number, b: Box): boolean {
  if (Math.max(x1, x2) < b.x || Math.min(x1, x2) > b.x + b.w || Math.max(y1, y2) < b.y || Math.min(y1, y2) > b.y + b.h) return false;
  let t0 = 0, t1 = 1;
  for (const [p, q] of [[x1 - x2, x1 - b.x], [x2 - x1, b.x + b.w - x1], [y1 - y2, y1 - b.y], [y2 - y1, b.y + b.h - y1]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; }
    else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); if (t0 > t1) return false; }
  }
  return true;
}

export class Room {
  held: Held[] = [];
  private grid = new Map<number, number>();
  constructor(readonly w: number, readonly h: number) {}
  hold(b: Box, kind: Kind, guide = false) { this.held.push({ ...b, kind, ...(guide ? { guide } : {}) }); }
  /** A mark that isn't picked out: words may sit over it if they must, at a cost. */
  dot(x: number, y: number, weight = 1) { const k = Math.floor(y / 8) * 1000 + Math.floor(x / 8); this.grid.set(k, (this.grid.get(k) ?? 0) + weight); }
  under(b: Box): number {
    let n = 0;
    for (let j = Math.floor(b.y / 8); j <= Math.floor((b.y + b.h) / 8); j++) for (let i = Math.floor(b.x / 8); i <= Math.floor((b.x + b.w) / 8); i++) n += this.grid.get(j * 1000 + i) ?? 0;
    return n;
  }
  free(b: Box, pad = 4, line = 1) { return !this.held.some((h) => hit(b, h, h.kind === "line" ? line : pad)); }

  /** The best clear spot for a box of `w` by `h` near `to`, with the point its line should end on. */
  place(sizes: { w: number; h: number }[], to: { x: number; y: number; r: number }, within: Box, o: { far?: number; near?: number; prefer?: [number, number]; line?: boolean; clean?: boolean; pad?: number; /** Its line may not cross another, and its words keep clear of every line. With "guides" it may cross a limit. */ strict?: boolean | "guides" } = {}): (Box & { size: number; from: [number, number]; end: [number, number]; long: number }) | null {
    let best: (Box & { size: number; from: [number, number]; end: [number, number]; long: number }) | null = null, cost = Infinity;
    const gaps = [0, 6, 14, 24, 36, 52, 72, 96, 124, 156, 192, 232, 280, 330].map((g) => g + (o.near ?? 6)).filter((g) => g <= (o.far ?? 240));
    sizes.forEach((s, size) => {
      for (const g of gaps) for (let a = 0; a < 24; a++) {
        const th = (a / 24) * 2 * Math.PI, cx = Math.cos(th), cy = Math.sin(th), reach = to.r + g;
        // The box touches the ring of radius `reach` with its nearest side or corner.
        const x0 = to.x + cx * reach + (Math.abs(cx) < 0.13 ? -s.w / 2 : cx > 0 ? 0 : -s.w), x = Math.abs(cy) > 0.27 ? Math.max(within.x, Math.min(within.x + within.w - s.w, x0)) : x0, y = to.y + cy * reach + (Math.abs(cy) < 0.27 ? -s.h / 2 : cy > 0 ? 0 : -s.h);
        const b = { x, y, w: s.w, h: s.h };
        if (x < within.x || y < within.y || x + s.w > within.x + within.w || y + s.h > within.y + within.h || !this.free(b, o.pad ?? 5, o.strict ? 3 : 1)) continue;
        // Kept inside the edge, a box could slide back over the mark it names.
        if (Math.hypot(Math.max(x - to.x, 0, to.x - x - s.w), Math.max(y - to.y, 0, to.y - y - s.h)) < to.r + 1) continue;
        const over = this.under({ x: x - 3, y: y - 2, w: s.w + 6, h: s.h + 4 });
        if (o.clean && over) continue;
        const from: [number, number] = [Math.max(x - 4, Math.min(x + s.w + 4, to.x)), Math.max(y - 1, Math.min(y + s.h + 1, to.y))];
        if (to.y > y && to.y < y + s.h) from[0] = to.x < x ? x - 5 : x + s.w + 5; else from[0] = Math.max(x + 6, Math.min(x + s.w - 6, to.x));
        const dx = to.x - from[0], dy = to.y - from[1], long = Math.hypot(dx, dy), end: [number, number] = [to.x - (dx / (long || 1)) * to.r, to.y - (dy / (long || 1)) * to.r];
        const drawn = long - to.r;
        if (o.line && drawn > 9 && this.held.some((h) => h.kind !== "line" && !(to.x >= h.x - 1 && to.x <= h.x + h.w + 1 && to.y >= h.y - 1 && to.y <= h.y + h.h + 1) && cuts(from[0], from[1], end[0], end[1], { x: h.x - 2, y: h.y - 2, w: h.w + 4, h: h.h + 4 }))) continue;
        const p = o.prefer ? 1 - (cx * o.prefer[0] + cy * o.prefer[1]) : 0;
        const crossed = o.line && drawn > 9 ? this.held.filter((h) => h.kind === "line" && !(Math.abs(to.x - h.x) < to.r + 5 && Math.abs(to.y - h.y) < to.r + 5) && cuts(from[0], from[1], end[0], end[1], h)).length : 0;
        if (o.strict && crossed && !(o.strict === "guides" && this.held.every((h) => h.kind !== "line" || h.guide || (Math.abs(to.x - h.x) < to.r + 5 && Math.abs(to.y - h.y) < to.r + 5) || !cuts(from[0], from[1], end[0], end[1], h)))) continue;
        const c = over * 9 + Math.min(3, crossed) * 34 + g * 0.55 + p * 14 + size * 9;
        if (c < cost) { cost = c; best = { ...b, size, from, end, long: drawn }; }
      }
    });
    return best;
  }
}
