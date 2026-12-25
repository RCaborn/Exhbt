import { MEDIUM, type TileShows, type TileSize } from "./hang";

/**
 * Where tiles go (decision 0050). Nothing here touches a page, so the server, the editor and the tests share it.
 * The order never changes. A page is a stack of bands, and every band below fills its rows from edge to edge, so no
 * set of sizes can leave a hole. Pinned by e2e/tiles-lay.spec.ts, for every order of one to eight projects.
 */

/** A tile's place: its first column, how many columns, its first row, how many rows. Columns and rows count from 1. */
export type Spot = { c: number; w: number; r: number; h: number };
/** On a laptop, with the band it is in. */
export type WideSpot = Spot & { band: string };

type Tile = readonly [column: number, columns: number, row: number, rows: number];
/** The sizes it takes in reading order, how far they are from their best shape, and a place for each. */
type Band = { of: string; cost: number; tiles: readonly Tile[] };
const band = (of: string, cost: number, ...tiles: Tile[]): Band => ({ of, cost, tiles });

/** The most rows a Full tile may take. It is drawn as tall as what is in it (components/portfolio/tiles/Wall.tsx). */
export const FULL = 5;
export const BANDS: readonly Band[] = [
  band("4", 0, [1, 12, 1, FULL]),
  band("311", 0, [1, 8, 1, 4], [9, 4, 1, 2], [9, 4, 3, 2]),
  band("113", 0.05, [1, 4, 1, 2], [1, 4, 3, 2], [5, 8, 1, 4]),
  band("322", 0, [1, 7, 1, 4], [8, 5, 1, 2], [8, 5, 3, 2]),
  band("223", 0.05, [1, 5, 1, 2], [1, 5, 3, 2], [6, 7, 1, 4]),
  band("3211", 0, [1, 6, 1, 4], [7, 6, 1, 2], [7, 3, 3, 2], [10, 3, 3, 2]),
  band("3112", 0, [1, 6, 1, 4], [7, 3, 1, 2], [10, 3, 1, 2], [7, 6, 3, 2]),
  band("2113", 0.05, [1, 6, 1, 2], [1, 3, 3, 2], [4, 3, 3, 2], [7, 6, 1, 4]),
  band("1123", 0.05, [1, 3, 1, 2], [4, 3, 1, 2], [1, 6, 3, 2], [7, 6, 1, 4]),
  band("31111", 0.1, [1, 6, 1, 4], [7, 3, 1, 2], [10, 3, 1, 2], [7, 3, 3, 2], [10, 3, 3, 2]),
  band("11113", 0.15, [1, 3, 1, 2], [4, 3, 1, 2], [1, 3, 3, 2], [4, 3, 3, 2], [7, 6, 1, 4]),
  band("321", 0.1, [1, 7, 1, 4], [8, 5, 1, 3], [8, 5, 4, 1]),
  band("312", 0.15, [1, 7, 1, 4], [8, 5, 1, 1], [8, 5, 2, 3]),
  band("213", 0.15, [1, 5, 1, 3], [1, 5, 4, 1], [6, 7, 1, 4]),
  band("123", 0.2, [1, 5, 1, 1], [1, 5, 2, 3], [6, 7, 1, 4]),
  band("33", 0.3, [1, 6, 1, 4], [7, 6, 1, 4]),
  band("32", 0.2, [1, 8, 1, 3], [9, 4, 1, 3]),
  band("23", 0.25, [1, 4, 1, 3], [5, 8, 1, 3]),
  band("31", 0.8, [1, 9, 1, 3], [10, 3, 1, 3]),
  band("13", 0.85, [1, 3, 1, 3], [4, 9, 1, 3]),
  band("3", 0.7, [1, 12, 1, 3]),
  band("222", 0, [1, 4, 1, 3], [5, 4, 1, 3], [9, 4, 1, 3]),
  band("22", 0.4, [1, 6, 1, 3], [7, 6, 1, 3]),
  band("2", 1.6, [1, 12, 1, 2]),
  band("211", 0.3, [1, 6, 1, 2], [7, 3, 1, 2], [10, 3, 1, 2]),
  band("112", 0.3, [1, 3, 1, 2], [4, 3, 1, 2], [7, 6, 1, 2]),
  band("121", 0.6, [1, 3, 1, 2], [4, 6, 1, 2], [10, 3, 1, 2]),
  band("21", 0.8, [1, 8, 1, 2], [9, 4, 1, 2]),
  band("12", 0.8, [1, 4, 1, 2], [5, 8, 1, 2]),
  band("1111", 0, [1, 3, 1, 2], [4, 3, 1, 2], [7, 3, 1, 2], [10, 3, 1, 2]),
  band("111", 0.2, [1, 4, 1, 2], [5, 4, 1, 2], [9, 4, 1, 2]),
  band("11", 1, [1, 6, 1, 1], [7, 6, 1, 1]),
  band("1", 2.2, [1, 12, 1, 1]),
];
/** How many rows a band is deep. */
const deepOf = (b: Band) => Math.max(...b.tiles.map(([, , r, h]) => r + h - 1));

/** On a laptop, twelve columns: the cheapest stack of bands for these sizes in this order. */
export function bands(sizes: readonly TileSize[]): WideSpot[] {
  const s = sizes.join("");
  const best: ({ cost: number; from: number; b?: Band } | undefined)[] = [{ cost: 0, from: -1 }];
  for (let i = 1; i <= sizes.length; i++) {
    for (const b of BANDS) {
      const from = i - b.of.length;
      const before = best[from];
      if (from < 0 || !before || !s.startsWith(b.of, from)) continue;
      const cost = before.cost + b.cost + 0.05;
      const now = best[i];
      if (!now || cost < now.cost - 1e-9) best[i] = { cost, from, b };
    }
  }
  const chain: Band[] = [];
  for (let i = sizes.length; i > 0; i = best[i]!.from) chain.unshift(best[i]!.b!);
  const out: WideSpot[] = [];
  let row = 1;
  for (const b of chain) {
    for (const [c, w, r, h] of b.tiles) out.push({ c, w, r: row + r - 1, h, band: b.of });
    row += deepOf(b);
  }
  return out;
}

/** On a phone, two columns: Small tiles pair up; an odd one, and everything else, takes the whole width. */
export function phone(sizes: readonly TileSize[]): Spot[] {
  const out: Spot[] = [];
  for (let i = 0, r = 1; i < sizes.length; i++, r++) {
    if (sizes[i] === 1 && sizes[i + 1] === 1) {
      out.push({ c: 1, w: 1, r, h: 1 }, { c: 2, w: 1, r, h: 1 });
      i++;
    } else out.push({ c: 1, w: 2, r, h: 1 });
  }
  return out;
}

/** The fewest steps that fill the foot of a Large tile. */
export const ACROSS = 2;
/**
 * How large a project may be drawn, from what it has to show and how many steps it tells. One with nothing but a heading
 * stops at Medium, because a heading can't fill the room of a Large tile. With steps it can be any size: they run along the
 * foot. The size stored for it is kept, and is used as soon as it has more.
 */
export const capFor = (has: readonly string[], steps = 0): TileSize => (steps >= ACROSS || has.some((q) => q !== "words") ? 4 : 2);

/** On a page made for a job, place decides a pick's size until the student sizes it: the closest project is the largest. */
const PLACE: readonly (readonly TileSize[])[] = [[], [4], [4, 3], [4, 3, 1], [4, 3, 1, 1]];

/** Each project's size in this order: the one stored, else Medium (or its place, on a page for a job), and never over its cap. */
export function sizesOf(order: readonly string[], size: Readonly<Record<string, TileSize | undefined>>, job = false, cap: (id: string) => TileSize = () => 4): TileSize[] {
  return order.map((id, i) => {
    const own = Object.prototype.hasOwnProperty.call(size, id) ? size[id] : undefined;
    return Math.min(cap(id), own ?? (job ? (PLACE[Math.min(4, order.length)]![i] ?? 1) : MEDIUM)) as TileSize;
  });
}

/** The best thing a project has to show. `bare`: no graph, picture, quote or number at all, and no steps to stand in their place. */
export type Kind = "bare" | "graph" | "picture" | "quote" | "number" | "words";
/**
 * How badly each size suits each kind (index 1 to 4): a picture is lost at Small, a number alone is wasted at Full. A
 * `bare` project is only ever dealt Small or Medium. A wall that has a graph, a picture or a quote shows one of them large.
 */
const FIT: Record<Kind, readonly number[]> = {
  bare: [0, 0.5, 0, 99, 99],
  graph: [0, 0.45, 0.3, 0.1, 0.5],
  picture: [0, 1.4, 0, 0.3, 1.4],
  quote: [0, 2.4, 0.2, 0.2, 1.5],
  number: [0, 0, 0.5, 1.6, 2.4],
  words: [0, 0.6, 0.35, 0.05, 1.3],
};

type Try = { i: number; cost: number; last: string; flat: boolean; full: number; from: Try | null };
const like = (s: string) => [...s].sort().join("");
/** What `deals` asks of each band, worked out once. Two bands of one make read as rows, and so do two in which every tile is as tall as the next (`flat`). */
const DEALT = BANDS.map((b) => {
  const deep = deepOf(b);
  const sizes = [...b.of].map(Number) as TileSize[];
  return { of: b.of, sizes, make: like(b.of), flat: b.tiles.every(([, , , h]) => h === deep), cost: b.cost * 1.5, thin: deep === 1 ? 0.6 : 0, full: sizes.filter((z) => z === 4).length };
});
const MAKE = new Map(DEALT.map((b) => [b.of, b.make]));
/** The bands of an arrangement, joined: each one's sizes, in order. */
const sizesAlong = (t: Try): TileSize[] => {
  let s = "";
  for (let q: Try | null = t; q; q = q.from) s = q.last + s;
  return [...s].map(Number) as TileSize[];
};

/** Good arrangements for these projects in this order, best first, each unlike the ones before it. The first is what a new page gets; Rehang deals the next. */
export function deals(kinds: readonly Kind[], many = 8): TileSize[][] {
  const n = kinds.length;
  const drawn = kinds.map((k) => k === "graph" || k === "picture" || k === "quote");
  const done: { cost: number; sizes: TileSize[] }[] = [];
  let beam: Try[] = n ? [{ i: 0, cost: 0, last: "", flat: false, full: 0, from: null }] : [];
  while (beam.length) {
    const next: Try[] = [];
    for (const q of beam) {
      const make = MAKE.get(q.last);
      for (const b of DEALT) {
        if (q.i + b.sizes.length > n) continue;
        let cost = q.cost + b.cost + (b.make === make ? 1.2 : 0) + (b.flat && q.flat && q.last !== "4" ? 0.6 : 0) + b.thin;
        for (let j = 0; j < b.sizes.length; j++) {
          const z = b.sizes[j]!;
          const at = q.i + j;
          const place = z === 4 ? (at ? 0.9 + q.full * 0.6 : -1.6) : at === 0 && z < 3 ? 1.5 - 0.6 * (z - 1) : 0;
          cost += FIT[kinds[at]!][z]! + place;
        }
        next.push({ i: q.i + b.sizes.length, cost, last: b.of, flat: b.flat, full: q.full + b.full, from: q });
      }
    }
    const by = new Map<number, Try[]>();
    for (const m of next) {
      const g = by.get(m.i);
      if (g) g.push(m);
      else by.set(m.i, [m]);
    }
    for (const m of by.get(n) ?? []) {
      const sizes = sizesAlong(m);
      done.push({ sizes, cost: m.cost + ((drawn.includes(true) && !sizes.some((z, k) => z > 2 && drawn[k]) ? 1.5 : 0) - 0.4 * new Set(sizes).size) });
    }
    by.delete(n);
    const best = [...by.values()].map((g) => g.sort((a, b) => a.cost - b.cost).slice(0, 60));
    beam = best.sort((a, b) => a[0]!.cost - b[0]!.cost).flat();
  }
  const out: TileSize[][] = [];
  const top = done.sort((a, b) => a.cost - b.cost);
  const apart = (a: readonly TileSize[], b: readonly TileSize[]) => a.filter((z, i) => z !== b[i]).length;
  for (const m of top) {
    if (m.cost > top[0]!.cost + 2.6) break;
    if (out.every((o) => apart(o, m.sizes) >= Math.min(2, n))) out.push(m.sizes);
    if (out.length === many) break;
  }
  return out;
}

/* ---------- pulling the corner ---------- */

/** The least distance between two sizes' corners, in pixels: a thumb's width, so a nudge changes nothing. */
export const THUMB = 64;
/** A size's corner (x, y) and the size to draw while it is pulled (w, h). */
export type Corner = { x: number; y: number; w: number; h: number };
/** The four sizes' corners. There is no size 0, so the first is null. */
export type Corners = readonly [null, Corner, Corner, Corner, Corner];
export type Wall = {
  /** Twelve columns, or a phone's two. */
  wide: boolean;
  /** A column and a row, each with its gap. */
  col: number;
  row: number;
  gapX: number;
  gapY: number;
  /** How far right the corner can go. */
  room: number;
  /** On a phone, how tall each size is; the first is a Small one on a row of its own. */
  tall: readonly number[];
  /** The tile's corner as it stands now, which sits exactly under the hand. */
  mine?: { x: number; y: number };
};

/** Where tile `i`'s corner would be at each size, in this wall. */
export function corners(sizes: readonly TileSize[], i: number, { wide, col, row, gapX, gapY, room, tall, mine }: Wall): Corners {
  const now = sizes[i]!;
  const box = (q: TileSize): Corner => {
    const t = (wide ? bands : phone)(sizes.map((v, j) => (j === i ? q : v)))[i]!;
    const w = t.w * col - gapX;
    const h = wide ? t.h * row - gapY : tall[q === 1 && t.w === 2 ? 0 : q]!;
    return { x: Math.min(room, w), y: h, w, h };
  };
  const at: [null, Corner, Corner, Corner, Corner] = [null, box(1), box(2), box(3), box(4)];
  const apart = (a: Corner, b: Corner) => Math.hypot(a.x - b.x, a.y - b.y) >= THUMB;
  if (mine) at[now] = { ...mine, w: mine.x, h: mine.y };
  for (let q = now + 1; q <= 4; q++) {
    const here = at[q as TileSize];
    const less = at[(q - 1) as TileSize];
    if (!apart(here, less) || (here.x <= less.x && here.y <= less.y)) here.y = less.y + THUMB;
  }
  for (let q = now - 1; q >= 1; q--) {
    const here = at[q as TileSize];
    const more = at[(q + 1) as TileSize];
    if (!apart(here, more) || (here.x >= more.x && here.y >= more.y)) here.y = more.y - THUMB;
  }
  return at;
}

/** The size whose corner is nearest the hand; the size it has now wins a tie. */
export function nearest(at: Corners, now: TileSize, x: number, y: number): TileSize {
  let best = now;
  let low = Math.hypot(x - at[now].x, y - at[now].y) - 0.5;
  for (const q of [1, 2, 3, 4] as const) {
    const d = Math.hypot(x - at[q].x, y - at[q].y);
    if (d < low) {
      low = d;
      best = q;
    }
  }
  return best;
}

/* ---------- what a tile shows ---------- */

/** What a tile can show at a size, best first. A Small one has no room for a graph, a picture or a quote: it has the number, or the title. */
export const canShow = (has: readonly TileShows[], z: TileSize): TileShows[] => (z === 1 ? [...(has.includes("number") ? ["number" as const] : []), "words"] : has.length ? [...has] : ["words"]);
/** What it shows: what the person chose while the project still has it, else the best thing there is. What was chosen is kept in the hang whatever is drawn. */
export function showing(has: readonly TileShows[], z: TileSize, chosen?: TileShows): TileShows {
  const can = canShow(has, z);
  return chosen && can.includes(chosen) ? chosen : can[0]!;
}
/** What `deals` is told of a project. */
export const kindOf = (has: readonly TileShows[], chosen?: TileShows, steps = 0): Kind =>
  has.some((q) => q === "graph" || q === "picture" || q === "quote") ? (chosen && has.includes(chosen) ? chosen : has[0]!) : steps >= ACROSS && !has.includes("number") ? "words" : "bare";
