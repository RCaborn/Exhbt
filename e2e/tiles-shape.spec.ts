import { expect, test } from "@playwright/test";
import type { BuilderState } from "../app/(app)/portfolio/steps";
import { H } from "../components/portfolio-editor/tiles/hand-words";
import { draftWith, firstWall, movedTo, nextView, pageWith, rehung, reshaped, resized, showsNow, sizesNow, sizing, viewing, wallOfDraft, type Known, type Shaped } from "../components/portfolio-editor/tiles/shape";
import { applyUndo, entryFor } from "../components/portfolio-editor/undo";
import type { TileShows, TileSize } from "../lib/tiles/hang";
import { deals, kindOf } from "../lib/tiles/lay";

// Shaping a wall by hand (decision 0050): the rules with no page in them. What the hand feels is e2e/tiles-hand.spec.ts's.

const HAS: Record<string, readonly TileShows[]> = {
  a: ["graph", "number", "words"],
  b: ["graph", "words"],
  c: ["quote", "words"],
  d: ["number", "words"],
  e: ["words"],
};
const page: Known = { has: (id) => HAS[id] ?? ["words"], job: false };
const job: Known = { ...page, job: true };
const wall = (order: string, size: Shaped["size"] = {}, shows: Shaped["shows"] = {}): Shaped => ({ order: [...order], size, shows });

const state = (a: Partial<BuilderState["arrangement"]>) => ({ profile: {}, arrangement: { order: ["a", "b", "c", "d"], hidden: [], featured: null, sections: ["featured", "work"], tiles: {}, hang: null, ...a } }) as unknown as BuilderState;

test("a size is given to one tile, and no other tile's size changes", () => {
  const w = wall("abcd", { a: 4, b: 2, c: 3, d: 1 });
  for (const id of w.order) {
    for (const z of [1, 2, 3, 4] as const) {
      const next = resized(w, page, id, z);
      for (const q of w.order) if (q !== id) expect(next.size[q]).toBe(w.size[q]);
      expect(next.order).toEqual(w.order);
      if (sizing(w, page, id, z) !== "ok") expect(next).toBe(w);
    }
  }
});

test("the ends and a project with only words say why, and change nothing", () => {
  const w = wall("ae", { a: 4, e: 1 });
  expect(sizing(w, page, "a", 5)).toBe("large");
  expect(sizing(w, page, "e", 0)).toBe("small");
  expect(sizing(w, page, "e", 3)).toBe("words");
  expect(sizing(w, page, "e", 2)).toBe("ok");
  expect(sizing(w, page, "a", 4)).toBe("same");
});

test("a move puts a tile at a place and keeps every size and view", () => {
  const w = wall("abcd", { a: 4 }, { a: "number" });
  expect(movedTo(w, "d", 0).order.join("")).toBe("dabc");
  expect(movedTo(w, "a", 2).order.join("")).toBe("bcad");
  expect(movedTo(w, "a", 2).size).toBe(w.size);
  for (const to of [-1, 0, 4]) expect(movedTo(w, "a", to)).toBe(w);
});

test("what a tile shows goes round what it has, and a Small one's view comes back when it grows", () => {
  let w = wall("ab", { a: 3, b: 1 });
  expect(nextView(w, page, "a")).toBe("number");
  w = viewing(w, "a", "number");
  expect(nextView(w, page, "a")).toBe("words");
  expect(nextView(viewing(w, "a", "words"), page, "a")).toBe("graph");
  // A Small tile without a number has its title and nothing else.
  expect(nextView(w, page, "b")).toBeNull();
  const small = resized(viewing(w, "a", "graph"), page, "a", 1);
  expect(showsNow(small, page, "a")).toBe("number");
  expect(small.shows.a).toBe("graph");
  expect(showsNow(small, page, "a", 2)).toBe("graph");
});

test("Rehang goes round the sets that suit, keeps the order and the views, and comes back to the first", () => {
  const order = "abcd";
  const all = deals([...order].map((id) => kindOf(HAS[id]!, id === "a" ? "number" : undefined)));
  expect(all.length).toBeGreaterThan(1);
  let w: Shaped = { ...wall(order, {}, { a: "number" }), size: { a: 2, b: 2, c: 1, d: 2 } };
  const seen: string[] = [];
  for (let i = 0; i < 12; i++) {
    const next = rehung(w, page);
    expect(next.order).toEqual(w.order);
    expect(next.shows).toBe(w.shows);
    expect(sizesNow(next, page).join("")).not.toBe(sizesNow(w, page).join(""));
    w = next;
    seen.push(sizesNow(w, page).join(""));
  }
  // Every set, in turn, before any comes round again.
  expect(new Set(seen.slice(0, all.length)).size).toBe(all.length);
  expect(seen[all.length]).toBe(seen[0]);
});

test("a page's first wall has the starred project first, writes every size down, and suits one to eight projects", () => {
  const w = firstWall(["a", "b", "c", "d"], page, "c");
  expect(w.order.join("")).toBe("cabd");
  expect(Object.keys(w.size).sort().join("")).toBe("abcd");
  for (let n = 1; n <= 8; n++) {
    const ids = Array.from({ length: n }, (_, i) => `p${i}`);
    const many: Known = { has: () => ["graph", "number", "words"], job: false };
    expect(Object.keys(firstWall(ids, many, null).size)).toHaveLength(n);
  }
  expect(firstWall([], page, null)).toEqual({ order: [], size: {}, shows: {} });
});

test("the first wall takes the star off, keeps a hidden project's place, and one Undo puts the page back as it was", () => {
  const before = state({ hidden: ["b"], featured: "d" });
  const w = firstWall(["a", "c", "d"], page, "d");
  const after = pageWith(before, ["a", "b", "c", "d"], w);
  expect(after.arrangement.order).toEqual(["d", "b", "a", "c"]);
  expect(after.arrangement.featured).toBeNull();
  expect(after.arrangement.hang!.size).toEqual(w.size);
  const back = applyUndo(after, entryFor("made a large", before, after)!);
  expect(back.arrangement).toEqual(before.arrangement);
});

test("Undo takes back a size, a view, a move and a rehang, newest first, and leaves the rest", () => {
  const ids = ["a", "b", "c", "d"];
  const s0 = pageWith(state({}), ids, firstWall(ids, page, null));
  const of = (s: BuilderState): Shaped => ({ order: s.arrangement.order, ...s.arrangement.hang! });
  const acts: ((w: Shaped) => Shaped)[] = [(w) => resized(w, page, "b", sizesNow(w, page)[1] === 1 ? 2 : 1), (w) => viewing(w, "a", "words"), (w) => movedTo(w, "d", 0), (w) => rehung(w, page)];
  const states = [s0];
  const entries = acts.map((act) => {
    const s = states.at(-1)!;
    const next = pageWith(s, ids, act(of(s)));
    expect(next).not.toBe(s);
    states.push(next);
    return entryFor("x", s, next)!;
  });
  let s = states.pop()!;
  for (const e of entries.reverse()) {
    s = applyUndo(s, e);
    const want = states.pop()!;
    expect(s.arrangement.order).toEqual(want.arrangement.order);
    expect(JSON.parse(JSON.stringify(s.arrangement.hang))).toEqual(JSON.parse(JSON.stringify(want.arrangement.hang)));
  }
});

test("the same wall written again is the same page, so nothing is saved and there is no Undo step", () => {
  const ids = ["a", "b", "c", "d"];
  const s = pageWith(state({}), ids, firstWall(ids, page, null));
  expect(pageWith(s, ids, { order: ids, ...s.arrangement.hang! })).toBe(s);
});

test("on a page for a job, place decides until the student does, and a pick no longer live keeps its place", () => {
  const picks = ["a", "x", "b", "c"].map((exhbtId) => ({ exhbtId, reason: `why ${exhbtId}`, ...(exhbtId === "b" ? { asks: "one thing", yes: true } : {}) }));
  const d = { picks, intro: "Hello" };
  const w = wallOfDraft(d, (id) => id !== "x");
  expect(sizesNow(w, job)).toEqual([4, 3, 1]);
  const next = draftWith(d, resized(movedTo(w, "c", 0), job, "b", 2));
  expect(next.picks.map((p) => p.exhbtId)).toEqual(["c", "x", "a", "b"]);
  expect(next.picks[3]).toEqual({ exhbtId: "b", reason: "why b", asks: "one thing", yes: true, size: 2 });
  expect(next.picks[1]).toBe(picks[1]);
  expect(draftWith(d, w)).toBe(d);
  // Sizes and views taken away again are gone, not left behind.
  const plain = draftWith(next, { order: ["a", "b", "c"], size: {}, shows: {} });
  expect(plain.picks.every((p) => !("size" in p) && !("shows" in p))).toBe(true);
});

test("what is said: the size, who made room, and what comes back", () => {
  const w = wall("abcd", { a: 4, b: 2, c: 2, d: 2 });
  const next = resized(w, page, "b", 1 as TileSize);
  const others = reshaped(w, next, page, true, "b");
  expect(others).toBeGreaterThan(0);
  expect(H.resized(1, "words", 2, "graph")).toBe("Small, the title. Two other tiles changed shape. The graph comes back at Medium.");
  expect(H.resized(4, "graph", 0, null)).toBe("Full, the graph and the steps.");
  // True of a plain chart as well as of a graph that answers a finger.
  expect(H.resized(3, "graph", 0, null)).toBe("Large, the whole graph.");
  expect(H.dealt([4, 2, 2, 1])).toBe("One full, two medium, one small");
  expect(H.tile("Shorter queues", 4, 1, 4)).toBe("Shorter queues. Full, first of four");
});
