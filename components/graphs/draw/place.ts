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
export type Held = Box & {
  kind: Kind;
  /** A limit's line, which a short line to a mark may cross when there is no other way to it. */ guide?: boolean;
  /** The average of one step among its own readings: no wider than they are, so more a mark than a line with a name. */ bar?: boolean;
  /** A line's own two ends and half its thickness. Its box is only the frame round them. */ ends?: readonly [number, number, number, number];
  half?: number;
  /** The same line a little longer at both ends, so nothing slips past its last point. */ past?: readonly [number, number, number, number];
};

export const hit = (a: Box, b: Box, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;

/** Whether a line from one point to another passes through a box. The first line settles most of them, and most of a slow drawing's time was spent here. */
export function cuts(x1: number, y1: number, x2: number, y2: number, b: Box): boolean {
  if (Math.max(x1, x2) < b.x || Math.min(x1, x2) > b.x + b.w || Math.max(y1, y2) < b.y || Math.min(y1, y2) > b.y + b.h) return false;
  let t0 = 0,
    t1 = 1;
  for (let i = 0; i < 4; i++) {
    const p = i === 0 ? x1 - x2 : i === 1 ? x2 - x1 : i === 2 ? y1 - y2 : y2 - y1,
      q = i === 0 ? x1 - b.x : i === 1 ? b.x + b.w - x1 : i === 2 ? y1 - b.y : b.y + b.h - y1;
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) t0 = Math.max(t0, r);
      else t1 = Math.min(t1, r);
      if (t0 > t1) return false;
    }
  }
  return true;
}

const side = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px));
/** Whether two lines cross. Two that only share an end, or run along each other, don't. */
export function meet(a: readonly [number, number, number, number], b: readonly [number, number, number, number]): boolean {
  const x1 = a[0],
    y1 = a[1],
    x2 = a[2],
    y2 = a[3],
    x3 = b[0],
    y3 = b[1],
    x4 = b[2],
    y4 = b[3];
  return side(x1, y1, x2, y2, x3, y3) * side(x1, y1, x2, y2, x4, y4) < 0 && side(x3, y3, x4, y4, x1, y1) * side(x3, y3, x4, y4, x2, y2) < 0;
}

/** How far a point is from a line between two ends. */
const off = (x: number, y: number, [x1, y1, x2, y2]: readonly [number, number, number, number]) => {
  const dx = x2 - x1,
    dy = y2 - y1,
    t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - x1 - t * dx, y - y1 - t * dy);
};

/** Up to this many marks can be told apart, so no joining line should run over one that isn't its own. */
export const EACH = 120;
/** Up to this many are known one by one, so a box can be held against each of them. Beyond it the grid has to do. */
export const KNOWN = 1200;
/** What a place close to a mark costs over one with air all round it: it is only taken when there is no such place. */
export const CLOSE = 45;
/** Within this much of the end of a level line, words at its height look like its name. */
const BESIDE = 30;
/** Words that begin within this much of the start of a line of the grid stand by its own number. */
export const NUMBER = 30;
/** How far apart two pieces of text stand on one row. */
const SIDE = 12;
/** Words that stand off their own line with a pointer to it are read as belonging to a dot within this much of them. */
const AIR = 24;
/** They are read as the name of another level line that runs within this much over or under them: a name stands less than half as far from its own. */
const RULE = 12;

export class Room {
  held: Held[] = [];
  private grid = new Map<number, number>();
  /** How many marks have been set down, and where each of them stands while they are few enough to be told apart. */
  marks = 0;
  private each: [number, number, number][] = [];
  constructor(
    readonly w: number,
    readonly h: number,
  ) {}
  hold(b: Box, kind: Kind, guide = false) {
    this.held.push({ ...b, kind, ...(guide ? { guide } : {}) });
  }
  /** A line, from one end to the other. Words keep off it, and no line that joins words to a mark may cross it. */
  line(a: readonly [number, number], b: readonly [number, number], half = 2, guide = false, bar = false) {
    const n = (half + 2) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1),
      ux = (b[0] - a[0]) * n,
      uy = (b[1] - a[1]) * n;
    this.held.push({
      x: Math.min(a[0], b[0]) - half,
      y: Math.min(a[1], b[1]) - half,
      w: Math.abs(a[0] - b[0]) + 2 * half,
      h: Math.abs(a[1] - b[1]) + 2 * half,
      kind: "line",
      ends: [a[0], a[1], b[0], b[1]],
      half,
      past: [a[0] - ux, a[1] - uy, b[0] + ux, b[1] + uy],
      ...(guide ? { guide } : {}),
      ...(bar ? { bar } : {}),
    });
  }
  /** A mark that isn't picked out: words may sit over it if they must, at a cost. */
  dot(x: number, y: number, weight = 1) {
    if (weight >= 1) this.marks++;
    if (this.each.length < KNOWN) this.each.push([x, y, weight]);
    const k = Math.floor(y / 8) * 1000 + Math.floor(x / 8);
    this.grid.set(k, (this.grid.get(k) ?? 0) + weight);
  }
  /** The marks a line would run over, on its way from its words to its own mark, or within `wide` of a dot. None are counted among a great many: there it can't be helped. */
  met(x1: number, y1: number, x2: number, y2: number, wide = 3): number {
    if (this.each.length > EACH) return 0;
    const dx = x2 - x1,
      dy = y2 - y1,
      n = dx * dx + dy * dy || 1;
    return this.each.filter(([x, y, w]) => {
      const k = ((x - x1) * dx + (y - y1) * dy) / n;
      return k > 0 && k < 1 && Math.hypot(x - x1 - k * dx, y - y1 - k * dy) < (w < 1 ? 3 : wide);
    }).length;
  }
  /** Whether a box has clear air all round it: a mark's own half and a little more. */
  clear(b: Box): boolean {
    return this.each.length < KNOWN
      ? !this.each.some(([x, y, n]) => {
          const own = n > 1 ? 2 : 0;
          return x > b.x - 8 - own && x < b.x + b.w + 8 + own && y > b.y - 5 - own && y < b.y + b.h + 5 + own;
        })
      : !this.under({ x: b.x - 4, y: b.y - 4, w: b.w + 8, h: b.h + 8 });
  }
  /** Whether words in a box would lie over a mark, to the pixel, while there are few enough marks to tell apart. */
  over(b: Box, most = EACH): boolean {
    return this.each.length <= most && this.each.some(([x, y]) => x > b.x - 2 && x < b.x + b.w + 2 && y > b.y && y < b.y + b.h);
  }
  /** The grid's level lines: from where, to where and how high. Words may lie over one, as each has its own gap in it. */
  readonly grids: (readonly [number, number, number])[] = [];
  /** Whether words lie across a line of the grid, or so close to one that they would read as its name. With `from`, only within that much of where the line starts. */
  onGrid(b: Box, pad = 0, from = Infinity): boolean {
    return this.grids.some(([x0, x1, y]) => x0 < b.x + b.w && x1 > b.x && b.x - x0 < from && y > b.y - pad && y < b.y + b.h + pad);
  }
  /** Whether nothing stands within this much of a point on a level line, so that a pointer to it can't be read as a pointer to something else. */
  open(x: number, y: number, r: number, from = 0): boolean {
    return (
      !this.each.some(([a, b]) => Math.hypot(a - x, b - y) < r) &&
      !this.held.some((h) =>
        h.kind !== "line"
          ? hit({ x: x - r, y: y - r, w: 2 * r, h: 2 * r }, h) && !(from && h.kind === "label" && (from > 0 ? h.y + h.h <= y : h.y >= y))
          : !!h.ends && Math.abs(h.ends[1] - y) + Math.abs(h.ends[3] - y) > 2 && off(x, y, h.ends) < r,
      )
    );
  }
  /** How far words run on towards a level line that starts or ends beside them at their own height, where they would read as that line's name. Nought for none. With `far`, the short bar of an average counts only when it is nearer than that. */
  beside(b: Box, flat: readonly Held[] = this.held, far = Infinity): number {
    let n = 0;
    for (const { ends: e, bar } of flat) {
      if (!e || Math.abs(e[1] - e[3]) > 1 || Math.abs(e[0] - e[2]) < 20 || e[1] < b.y - 2 || e[1] > b.y + b.h + 2) continue;
      const gap = Math.max(Math.min(e[0], e[2]) - b.x - b.w, b.x - Math.max(e[0], e[2]));
      if (gap >= 0 && gap < BESIDE && !(bar && gap >= far)) n = Math.max(n, BESIDE - gap);
    }
    return n;
  }
  /** How far short other words on the same row are of standing well clear: 13.2 mm beside "brief, 15 mm" reads as one line of words. */
  abreast(b: Box): number {
    let n = 0;
    for (const h of this.held) {
      if (h.kind !== "label" || Math.min(b.y + b.h, h.y + h.h) - Math.max(b.y, h.y) < 0.3 * Math.min(b.h, h.h)) continue;
      const gap = Math.max(h.x - b.x - b.w, b.x - h.x - h.w);
      if (gap >= 0) n = Math.max(n, BESIDE - gap);
    }
    return n;
  }
  /** What it costs words that stand off their own line, `y` high, to be near what they aren't about: a dot, whose number they would seem to be, or another level line, whose name they would. */
  astray(b: Box, y: number): number {
    const gap = (x0: number, y0: number, x1 = x0, y1 = y0) => [Math.max(b.x - x1, 0, x0 - b.x - b.w), Math.max(b.y - y1, 0, y0 - b.y - b.h)] as const;
    let near = AIR,
      c = 0;
    if (this.each.length < KNOWN) for (const [px, py, n] of this.each) if (n >= 1) near = Math.min(near, Math.hypot(...gap(px, py)));
    for (const h of this.held) {
      if (h.kind === "mark") {
        const r = Math.min(h.w, h.h) / 2;
        near = Math.min(near, Math.hypot(...gap(h.x + r, h.y + r, h.x + h.w - r, h.y + h.h - r)));
        continue;
      }
      const e = h.ends;
      if (!e || Math.abs(e[1] - e[3]) > 1 || Math.abs(e[1] - y) < 2) continue;
      const [dx, dy] = gap(Math.min(e[0], e[2]), e[1], Math.max(e[0], e[2]));
      if (dy < RULE && dx < BESIDE) c = Math.max(c, 20 + BESIDE - dx);
    }
    return c + (AIR - near) * 2;
  }
  under(b: Box): number {
    let n = 0;
    const x1 = Math.min(b.x + b.w, this.w + 400),
      y1 = Math.min(b.y + b.h, this.h + 400);
    for (let j = Math.floor(Math.max(-400, b.y) / 8); j <= Math.floor(y1 / 8); j++)
      for (let i = Math.floor(Math.max(-400, b.x) / 8); i <= Math.floor(x1 / 8); i++) n += this.grid.get(j * 1000 + i) ?? 0;
    return n;
  }
  /** Words on one row keep further apart sideways than one over the other, or two of them would read as one line. `own` is the number they stand beside and belong to. */
  free(b: Box, pad = 4, line = 1, own?: Box) {
    return !this.held.some((h) => {
      if (own && h.x === own.x && h.y === own.y && h.w === own.w && h.h === own.h) return false;
      if (h.kind !== "line")
        return h.kind === "label" && pad < SIDE ? hit({ x: b.x - SIDE + pad, y: b.y, w: b.w + 2 * (SIDE - pad), h: b.h }, h, pad) : hit(b, h, pad);
      if (!hit(b, h, line)) return false;
      const e = h.ends,
        k = line + (h.half ?? 0);
      return !e || cuts(e[0], e[1], e[2], e[3], { x: b.x - k, y: b.y - k, w: b.w + 2 * k, h: b.h + 2 * k });
    });
  }

  /**
   * The best clear spot for a box of `w` by `h` near `to`, with the point its line should end on. The line that joins them crosses
   * no other line but a limit's, and not that either with `strict`: a place that would need it to is no place.
   */
  place(
    sizes: { w: number; h: number }[],
    to: { x: number; y: number; r: number },
    within: Box,
    o: {
      far?: number;
      near?: number;
      prefer?: [number, number];
      line?: boolean;
      /** Clear of every mark, with air to spare. "close" is enough for one short name or number: it may stand as near to a mark as it can without touching. */ clean?:
        | boolean
        | "close";
      /** The most marks the words may lie over: a picked-out one counts as six. */ most?: number;
      pad?: number;
      /** Its line crosses nothing at all, and its words keep well clear of every line. With "guides" the line may cross a limit. */ strict?:
        | boolean
        | "guides";
      /** Its line stands upright. */ upright?: boolean;
      /** What it costs to lie across a line of the grid, or so close to one that the words would read as its name. */ grid?: number;
      /** Other marks these words could be read as: a place nearer to one of them than to its own is no place. */ others?: readonly (readonly [
        number,
        number,
      ])[];
      /** The same with a pointer: a short one between two dots is easily missed. */ nearest?: boolean;
      /** How far its line keeps from the middle of every other mark, or there is no place. */ wide?: number;
      /** Words off the level line they name, with a pointer to it. They keep well clear of all else they could be about, and with "hung" they hang straight over or under their point, with -1 only over it and with 1 only under. */ off?:
        | boolean
        | "hung"
        | -1
        | 1;
    } = {},
  ): (Box & { size: number; from: [number, number]; end: [number, number]; long: number; cost: number }) | null {
    let best: (Box & { size: number; from: [number, number]; end: [number, number]; long: number; cost: number }) | null = null,
      cost = Infinity;
    const gaps = [0, 6, 14, 24, 36, 52, 72, 96, 124, 156, 192, 232, 280, 330].map((g) => g + (o.near ?? 6)).filter((g) => g <= (o.far ?? 240)),
      lines = this.held.filter((h) => h.kind === "line"),
      flat = lines.filter(({ ends: e }) => e && Math.abs(e[1] - e[3]) <= 1),
      solid = this.held.filter((h) => h.kind !== "line" && !(to.x >= h.x - 1 && to.x <= h.x + h.w + 1 && to.y >= h.y - 1 && to.y <= h.y + h.h + 1));
    // A limit can run straight past a mark, half over it and half under. The mark is on one side of it all the same, so to its middle is how far that line can be crossed. A line that ends at the mark is its own.
    const past = (h: Held) =>
      !!h.guide &&
      !!h.ends &&
      (h.ends[1] === h.ends[3] || h.ends[0] === h.ends[2]) &&
      [0, 2].every((k) => Math.hypot(h.ends![k]! - to.x, h.ends![k + 1]! - to.y) > to.r);
    sizes.forEach((s, size) => {
      for (const g of gaps)
        for (let a = 0; a < 24; a++) {
          // Words that hang from an upright line stand anywhere along themselves under it, best in the middle.
          const th = (a / 24) * 2 * Math.PI,
            slid = (a >> 1) / 11,
            hung = !!o.off && o.off !== true,
            cx = hung ? 0 : Math.cos(th),
            cy = hung ? (o.off === "hung" ? (a & 1 ? -1 : 1) : (o.off as number)) : Math.sin(th),
            reach = to.r + g,
            own = g * 0.55 + (o.prefer ? 1 - (cx * o.prefer[0] + cy * o.prefer[1]) : 0) * 14 + (hung ? Math.abs(slid - 0.5) * 8 : 0) + size * 9;
          if (own >= cost) continue;
          // The box touches the ring of radius `reach` with its nearest side or corner.
          const x0 = hung ? to.x - 6 - (s.w - 12) * slid : to.x + cx * reach + (Math.abs(cx) < 0.13 ? -s.w / 2 : cx > 0 ? 0 : -s.w),
            x = !hung && Math.abs(cy) > 0.27 ? Math.max(within.x, Math.min(within.x + within.w - s.w, x0)) : x0,
            y = to.y + cy * reach + (Math.abs(cy) < 0.27 ? -s.h / 2 : cy > 0 ? 0 : -s.h);
          const b = { x, y, w: s.w, h: s.h };
          if (
            x < within.x ||
            y < within.y ||
            x + s.w > within.x + within.w ||
            y + s.h > within.y + within.h ||
            !this.free(b, o.pad ?? 5, o.strict ? 3 : 1)
          )
            continue;
          // Kept inside the edge, a box could slide back over the mark it names.
          if (Math.hypot(Math.max(x - to.x, 0, to.x - x - s.w), Math.max(y - to.y, 0, to.y - y - s.h)) < to.r + 1) continue;
          const over = this.under({ x: x - 3, y: y - 2, w: s.w + 6, h: s.h + 4 });
          if (o.clean ? over > 0 && (o.clean !== "close" || !this.clear(b)) : over > (o.most ?? Infinity)) continue;
          const from: [number, number] = [Math.max(x - 4, Math.min(x + s.w + 4, to.x)), Math.max(y - 1, Math.min(y + s.h + 1, to.y))];
          if (to.y > y && to.y < y + s.h) from[0] = to.x < x ? x - 5 : x + s.w + 5;
          // A line that would run all but flat along the foot of the words, like something ruled under them, goes to their near side.
          else if ((to.x < x - 4 || to.x > x + s.w + 4) && Math.abs(to.y - from[1]) < 0.35 * Math.abs(to.x - from[0])) {
            from[0] = to.x < x ? x - 5 : x + s.w + 5;
            from[1] = to.y < y ? y + 8 : y + s.h - 8;
          } else from[0] = Math.max(x + 6, Math.min(x + s.w - 6, to.x));
          const dx = to.x - from[0],
            dy = to.y - from[1],
            long = Math.hypot(dx, dy),
            end: [number, number] = [to.x - (dx / (long || 1)) * to.r, to.y - (dy / (long || 1)) * to.r];
          const drawn = long - to.r;
          // A mark far outside the picture (a map sent with a width below nothing) is nowhere a line could go, and walking there would never end.
          if (!(drawn <= this.w + this.h)) continue;
          const led = !!o.off && drawn > 9,
            air = led ? RULE : 4;
          let c =
            own +
            over * 9 +
            (over && o.clean ? CLOSE : 0) +
            (flat.length ? this.beside(b, flat) * 1.5 : 0) +
            (o.grid && this.onGrid(b, air) ? (this.onGrid(b, air, NUMBER) ? 2 : 1) * o.grid : 0);
          if (c >= cost) continue;
          if (led && (c += this.astray(b, to.y)) >= cost) continue;
          // With no line to say whose they are, words belong to the mark they stand nearest to.
          if (o.others?.length && (o.nearest || !(o.line && drawn > 9))) {
            const away = (px: number, py: number) => Math.hypot(Math.max(x - px, 0, px - x - s.w), Math.max(y - py, 0, py - y - s.h)),
              mine = away(to.x, to.y);
            if (o.others.some(([px, py]) => away(px, py) < mine + 5)) continue;
          }
          if (o.upright && Math.abs(dx) > 3) continue;
          if (o.line && drawn > 9) {
            if (solid.some((h) => cuts(from[0], from[1], end[0], end[1], { x: h.x - 2, y: h.y - 2, w: h.w + 4, h: h.h + 4 }))) continue;
            const run = [from[0], from[1], end[0], end[1]] as const,
              crossed = lines.filter((h) => (h.past ? meet(past(h) ? [from[0], from[1], to.x, to.y] : run, h.past) : cuts(...run, h)));
            if (crossed.some((h) => !h.guide || o.strict === true)) continue;
            // A joining line that runs along another line, a hair's breadth from it, reads as part of it.
            const back = Math.min(0.6, 16 / drawn),
              nx = end[0] + (from[0] - end[0]) * back,
              ny = end[1] + (from[1] - end[1]) * back;
            if (lines.some((h) => h.ends && off(nx, ny, h.ends) < 5)) {
              if (o.strict && !o.upright) continue;
              c += 60;
            }
            const others = this.met(from[0], from[1], end[0], end[1], o.off ? 9 : Math.max(3, o.wide ?? 0));
            if (others && (o.strict === true || o.wide)) continue;
            // Each mark its line would run over counts against a place too, so a long one is only drawn where it can be followed.
            let met = 0;
            for (let k = 8; k < drawn - 4; k += 8)
              met += Math.min(
                2,
                this.grid.get(
                  Math.floor((from[1] + ((end[1] - from[1]) * k) / drawn) / 8) * 1000 + Math.floor((from[0] + ((end[0] - from[0]) * k) / drawn) / 8),
                ) ?? 0,
              );
            c += Math.min(3, crossed.length) * 34 + met * 3 + Math.min(3, others) * 30;
          }
          // Words with a line between them and their own mark are read as that line's.
          else {
            const px = Math.max(x, Math.min(x + s.w, to.x)),
              py = Math.max(y, Math.min(y + s.h, to.y));
            if (lines.some((h) => h.ends && meet([to.x, to.y, px, py], h.ends))) {
              if (o.clean) continue;
              c += 80;
            }
          }
          if (c < cost) {
            cost = c;
            best = { ...b, size, from, end, long: drawn, cost };
          }
        }
    });
    return best;
  }
}
