import { expect, test } from "@playwright/test";
import { hangFor, MEDIUM, nextHang, readHang, showsOf, sizeOf, type TileShows, type TileSize } from "../lib/tiles/hang";
import { bands, BANDS, canShow, capFor, corners, deals, kindOf, nearest, phone, showing, sizesOf, type Kind, type Spot } from "../lib/tiles/lay";

// The wall's sums (decision 0050): every order of sizes for one to eight projects, and 200,000 drawn at random for nine
// and ten, on a laptop and a phone. No page is opened.

const full = (tiles: readonly Spot[], columns: number): boolean => {
  const seen = new Set<number>();
  let rows = 0;
  for (const t of tiles) {
    rows = Math.max(rows, t.r + t.h - 1);
    for (let r = t.r; r < t.r + t.h; r++) {
      for (let c = t.c; c < t.c + t.w; c++) {
        const k = r * 100 + c;
        if (c > columns || seen.has(k)) return false;
        seen.add(k);
      }
    }
  }
  return seen.size === rows * columns;
};
const inOrder = (tiles: readonly Spot[]) => tiles.every((t, i) => !i || t.r > tiles[i - 1]!.r || t.c > tiles[i - 1]!.c);
const area = (t: Spot) => t.w * t.h;

const GAP = 16;
const COLUMN = (1120 + GAP) / 12;
const TALL = [128, 158, 272, 452, 640];
const NUDGES = [[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20], [14, 14], [-14, -14]] as const;

test("no order or mix of sizes leaves a hole, and a corner pulled to a size gives that size", () => {
  test.setTimeout(180_000);
  const wrong: string[] = [];
  const used = new Set<string>();
  const note = (what: string, s: readonly number[]) => {
    if (wrong.length < 20) wrong.push(`${what}: ${s.join("")}`);
  };
  const look = (s: TileSize[], pull: boolean) => {
    const a = bands(s);
    const b = phone(s);
    if (a.length !== s.length || b.length !== s.length || !full(a, 12) || !full(b, 2)) note("a hole or an overlap", s);
    if (!inOrder(a) || !inOrder(b)) note("out of order", s);
    for (const t of a) used.add(t.band);
    s.forEach((z, i) => {
      if (z === 4) return;
      const up = [...s];
      up[i] = (z + 1) as TileSize;
      if (area(bands(up)[i]!) <= area(a[i]!)) note(`tile ${i} a size up is no bigger`, s);
    });
    if (!pull) return;
    s.forEach((z, i) => {
      for (const wide of [true, false]) {
        const t = (wide ? a : b)[i]!;
        const col = wide ? COLUMN : 181;
        const gap = wide ? GAP : 12;
        const at = corners(s, i, { wide, col, row: 118, gapX: gap, gapY: gap, room: (wide ? 1120 : 350) - (t.c - 1) * col, tall: TALL });
        for (const [x, y] of NUDGES) if (nearest(at, z, at[z].x + x, at[z].y + y) !== z) note(`a nudge resized tile ${i}`, s);
        for (const q of [1, 2, 3, 4] as const) if (nearest(at, z, at[q].x, at[q].y) !== q) note(`tile ${i} can't be pulled to ${q}`, s);
      }
    });
  };
  for (let k = 1; k <= 8; k++) for (let m = 0; m < 4 ** k; m++) look(Array.from({ length: k }, (_, i) => (((m >> (2 * i)) & 3) + 1) as TileSize), k <= 5);
  let seed = 7;
  const random = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 200_000; i++) look(Array.from({ length: 9 + (i & 1) }, () => (1 + Math.floor(random() * 4)) as TileSize), i < 400);
  expect(wrong).toEqual([]);
  expect(BANDS.map((b) => b.of).filter((of) => !used.has(of))).toEqual([]);
});

test("a wall is dealt whole, each unlike the last, and nothing with only words is dealt large", () => {
  test.setTimeout(120_000);
  const kinds: Kind[] = ["graph", "picture", "quote", "number", "words", "bare"];
  let seed = 3;
  const random = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let k = 1; k <= 10; k++) {
    const sets: Kind[][] = [Array(k).fill("bare"), Array(k).fill("graph")];
    for (let i = 0; i < k; i++) sets.push(Array.from({ length: k }, (_, j) => (j === i ? "bare" : "graph")), Array.from({ length: k }, (_, j) => (j === i ? "graph" : "bare")));
    for (let i = 0; i < 40; i++) sets.push(Array.from({ length: k }, () => kinds[Math.floor(random() * kinds.length)]!));
    for (const set of sets) {
      const dealt = deals(set);
      expect(dealt.length, set.join()).toBeGreaterThan(0);
      expect(new Set(dealt.map((d) => d.join())).size).toBe(dealt.length);
      for (const d of dealt) {
        expect(d.length === k && full(bands(d), 12) && set.every((q, i) => q !== "bare" || d[i]! <= 2), `${set} dealt ${d.join("")}`).toBe(true);
      }
    }
  }
  expect(deals([])).toEqual([]);
  // The first deal is the one the design was approved with.
  expect(deals(["graph", "graph", "graph", "graph"])[0]!.join("")).toBe("4321");
});

test("a size is the student's, else Medium, or its place on a page for a job, and never more than a project can fill", () => {
  const ids = ["a", "b", "c", "d"];
  expect(sizesOf(ids, {})).toEqual([2, 2, 2, 2]);
  expect([1, 2, 3, 4].map((n) => sizesOf(ids.slice(0, n), {}, true).join(""))).toEqual(["4", "43", "431", "4311"]);
  expect(sizesOf(ids, { c: 2 }, true)).toEqual([4, 3, 2, 1]);
  expect(sizesOf(["constructor"], {})).toEqual([2]);

  expect([capFor(["words"]), capFor(["number", "words"]), capFor(["graph", "words"])]).toEqual([2, 4, 4]);
  // Two steps are something to look at, so a project told in words alone can be Large and Full once it has them.
  expect([capFor(["words"], 1), capFor(["words"], 2), capFor(["words"], 6), capFor(["number", "words"], 0)]).toEqual([2, 4, 4, 4]);
  const stored = { b: 4 } as const;
  expect(sizesOf(["a", "b"], stored, false, (id) => (id === "b" ? 2 : 4))).toEqual([2, 2]);
  expect(stored).toEqual({ b: 4 });
});

test("a tile shows what was chosen while it can, and the best it has when it can't", () => {
  const has: TileShows[] = ["graph", "number", "words"];
  expect(showing(has, 2)).toBe("graph");
  expect(showing(has, 3, "number")).toBe("number");
  // Small has no room for a graph; a quote that has gone gives way.
  expect(showing(has, 1, "graph")).toBe("number");
  expect(showing(has, 1, "words")).toBe("words");
  expect(showing(has, 2, "quote")).toBe("graph");
  expect(showing([], 2)).toBe("words");
  expect(canShow(["graph", "words"], 1)).toEqual(["words"]);
  expect([kindOf(has), kindOf(has, "number"), kindOf(["number", "words"]), kindOf(["words"])]).toEqual(["graph", "number", "bare", "bare"]);
  expect([kindOf(["words"], undefined, 1), kindOf(["words"], undefined, 2), kindOf(["number", "words"], undefined, 4), kindOf(has, undefined, 4)]).toEqual(["bare", "words", "bare", "graph"]);
});

test("a hang is read piece by piece, kept by a save that says nothing of it, and cleared only when asked", () => {
  for (const none of [undefined, null, "x", 3, []]) expect(readHang(none)).toBeUndefined();
  expect(readHang({})).toEqual({ size: {}, shows: {} });
  const raw = { size: { a: 3, b: 9, c: "2", d: 0 }, shows: { a: "graph", b: "film" }, later: 1 };
  expect(readHang(raw)).toEqual({ size: { a: 3 }, shows: { a: "graph" } });
  expect(Object.keys(readHang({ size: Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`p${i}`, 1])) })!.size).length).toBeLessThanOrEqual(40);

  const stored = readHang({ size: { a: 3, gone: 4 }, shows: { a: "words" } })!;
  expect(nextHang(stored, undefined, ["a", "b"])).toEqual(stored);
  expect(nextHang(stored, null, ["a", "b"])).toBeUndefined();
  expect(nextHang(undefined, undefined, ["a"])).toBeUndefined();
  expect(nextHang(stored, { size: { b: 1, theirs: 4 }, shows: {} }, ["a", "b"])).toEqual({ size: { b: 1 }, shows: {} });
  expect(hangFor(stored, ["a"])).toEqual({ size: { a: 3 }, shows: { a: "words" } });
  expect([sizeOf(stored, "a"), sizeOf(stored, "b"), sizeOf(undefined, "a"), sizeOf(stored, "constructor")]).toEqual([3, MEDIUM, MEDIUM, MEDIUM]);
  expect([showsOf(stored, "a"), showsOf(stored, "b"), showsOf(undefined, "a")]).toEqual(["words", undefined, undefined]);
});
