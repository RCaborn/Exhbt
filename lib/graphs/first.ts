import { asTheirs, type Redrawn, type Says } from "./as-theirs";
import type { Cant } from "./asked-plan";
import { type Checked, layout } from "@/components/graphs/draw";
import { marksOf, names, shapeOf, stepValues } from "@/components/graphs/draw/asked/marks";
import { read } from "./forms/all";
import type { Paper } from "./paper";
import type { RawTable } from "./read";
import type { Theirs } from "./rings";
import { keepsShape } from "./shape";
import { readingsOf } from "./theirs";

/**
 * Which picture opens first. Where we have the student's own graph, the first one keeps its shape, and any other view of the same readings waits behind a press for
 * "How it was done".
 */

/** Every size a graph is shown at: the page on a laptop, the page at half its width, three widths of phone and a small tile. */
export const SIZES = [{ width: 720 }, { width: 520 }, { width: 340 }, { width: 320 }, { width: 280 }, { width: 340, height: 210 }] as const;

/** What is wrong with a drawing beside the student's own graph, at any size it is shown at. Nothing when it keeps the shape at them all. */
export function offShape(theirs: RawTable, g: Checked): string[] {
  const out = new Set<string>();
  for (const { width, ...o } of SIZES) for (const line of keepsShape(theirs, layout(g, width, { id: "check", ...o }))) out.add(line);
  return [...out];
}

/**
 * The student's own graph drawn again in its own shape, and looked at before anybody sees it. Where the drawing doesn't keep the shape there is no redraw. Call this
 * and not `asTheirs`, which draws and doesn't look.
 */
export function redrawn(theirs: RawTable, says: Says = {}, paper: Paper | null = null): Redrawn | (Cant & { off?: string[] }) {
  const q = asTheirs(theirs, says, paper);
  if ("cant" in q) return q;
  const off = offShape(theirs, q.g);
  return off.length ? { cant: "Our drawing didn't keep the shape of your graph, so it stays as your own picture.", off } : q;
}

type Point = { name: string; step: string; at: number | null; v: number };
const plain = (t: string): string =>
    t
      .toLowerCase()
      .replace(/[\s\u00a0]+/g, " ")
      .trim(),
  /** The readings a picture is about to show, with an average as the one mark it is drawn as. */
  pointsOf = (g: Checked): Point[] => {
    const G = read(g),
      steps = G.col("at")?.levels;
    return marksOf(G).flatMap((m) =>
      m.v === null
        ? []
        : [
            {
              name: plain(names(G)[m.row] ?? ""),
              step: steps && m.at !== null ? plain(steps[m.at] ?? "") : "",
              at: steps ? null : m.at,
              v: m.v,
            },
          ],
    );
  };

/** How far a number of ours may be from theirs and still be the same one: as far as their graph can be read, and never less than the last figure of what it was read as. */
function closeTo(theirs: RawTable): { off: (v: number) => number; aside: (v: number) => number } {
  const T = theirs.theirs!,
    size = Math.abs(T.up.ends[1] - T.up.ends[0]),
    long = Math.abs(T.along.ends[1] - T.along.ends[0]),
    fine = theirs.rings?.fine ?? {};
  return {
    off: (v) => (T.up.scale === "tens" ? 0.03 * Math.abs(v) : Math.max(1.6 * (fine.y ?? 0), 0.004 * size)),
    aside: (v) => (T.along.scale === "tens" ? 0.03 * Math.abs(v) : Math.max(1.6 * (fine.x ?? 0), 0.004 * long)),
  };
}

/** Which of their readings each of ours is, by place in `ours`, or -1. */
function met(ours: readonly Point[], theirs: RawTable): number[] {
  const T = theirs.theirs!,
    all = readingsOf(theirs) ?? [],
    { off, aside } = closeTo(theirs),
    left = new Set(all.keys());
  return ours.map((p) => {
    let best = -1,
      near = Infinity;
    for (const i of left) {
      const r = all[i]!,
        by = Math.abs(r.v - p.v),
        set = plain(T.sets[r.set]!.name);
      if (by > off(r.v) || by >= near) continue;
      if (T.along.scale === "names") {
        // A bar's name can be the thing compared in ours, or the step it stands at.
        const step = plain(r.says);
        if (p.name !== step && p.step !== step) continue;
        if (T.sets.length > 1 && set !== p.name && set !== p.step) continue;
      } else if (p.at === null || Math.abs(r.at - p.at) > aside(r.at)) continue;
      // Two lines that cross have one place and two names.
      else if (T.sets.length > 1 && T.sets.some((s) => plain(s.name) === p.name) && set !== p.name) continue;
      best = i;
      near = by;
    }
    if (best >= 0) left.delete(best);
    return best;
  });
}

/** Two readings the same are chance. Three and four fifths of all of them are the same graph. */
const LEAST = 3,
  SHARE = 0.8;

/** How many of their readings are in the rows a picture is drawn from, whatever its form: their number and its place along the axis, in one row. */
function inRows(g: Checked, theirs: RawTable, up: number, along: number): number {
  if (!g.data || !("cols" in g.data)) return 0;
  const T = theirs.theirs!,
    all = readingsOf(theirs) ?? [],
    { off, aside } = closeTo(theirs),
    { cols, rows: n } = g.data,
    numbers = cols.filter((c) => !c.levels),
    words = cols.filter((c) => c.levels),
    val = (c: (typeof cols)[number], i: number) => Number(c.v?.[i] ?? NaN) / 10 ** (c.type === "date" ? 0 : (c.dp ?? 0)),
    left = new Set(Array(n).keys()),
    // A dozen of them from all along say soon enough that this is another graph.
    step = Math.max(1, Math.floor(all.length / 12)),
    order = [...all.filter((_, i) => i % step === 0), ...all.filter((_, i) => i % step)],
    few = Math.ceil(all.length / step);
  let hits = 0;
  for (const [k, r] of order.entries()) {
    if (k === few && hits < few / 2) return 0;
    const set = plain(T.sets[r.set]!.name),
      says = plain(r.says);
    for (const i of left) {
      const own = words.map((c) => plain(c.levels![(c.v?.[i] ?? -1) as number] ?? "")),
        v = numbers.find((c) => Math.abs(val(c, i) - r.v * up) <= off(r.v) * up);
      if (!v) continue;
      const there =
        T.along.scale === "names"
          ? own.includes(says) || plain(v.name) === says
          : numbers.some((c) => c !== v && Math.abs(val(c, i) - r.at * along) <= aside(r.at) * along);
      // Two lines that cross have one place and two names. A name the file spells another way proves nothing.
      if (!there || (T.sets.length > 1 && T.sets.some((s) => own.includes(plain(s.name))) && !own.includes(set))) continue;
      left.delete(i);
      hits++;
      break;
    }
  }
  return hits;
}

/** Their graph in another unit is the same graph: a file in kilograms and a report in grams. Each is tried only where the plain numbers aren't found. */
const POWERS = [-9, -6, -3, -2, -1, 1, 2, 3, 6, 9];

type Same = { t: RawTable; /** The file's numbers are theirs in another unit. */ unit: boolean };
function sameGraph(picture: Checked, graphs: readonly RawTable[]): Same | null {
  const ours = picture.recipe.form === "asked" ? pointsOf(picture) : null,
    of = (count: (t: RawTable) => { hits: number; ours: number }, unit: boolean): Same | null => {
      let best: { t: RawTable; share: number } | null = null;
      for (const t of graphs) {
        const all = t.theirs && readingsOf(t);
        if (!all?.length) continue;
        const { hits, ours } = count(t);
        if (hits < LEAST || hits < SHARE * ours) continue;
        // Of two graphs that hold these numbers, the one with the fewest others.
        const share = hits / all.length;
        if (!best || share > best.share) best = { t, share };
      }
      return best && { t: best.t, unit };
    },
    // Where a picture's rows hold most of a graph of theirs, it is about that graph, however it draws it.
    rows = (up: number, along: number) => (t: RawTable) => ({ hits: inRows(picture, t, up, along), ours: readingsOf(t)!.length });
  const plainly = (ours && of((t) => ({ hits: met(ours, t).filter((i) => i >= 0).length, ours: ours.length }), false)) ?? of(rows(1, 1), false);
  if (plainly) return plainly;
  for (const p of POWERS) {
    const found = of(rows(10 ** p, 1), true) ?? of(rows(1, 10 ** p), true);
    if (found) return found;
  }
  return null;
}
/** The student's own graph of the numbers a picture is about to show, among the graphs read from the report, or null where there is none. */
export const sameAsTheirs = (picture: Checked, graphs: readonly RawTable[]): RawTable | null => sameGraph(picture, graphs)?.t ?? null;

/** What the page says where the report holds graphs and none of them could be told to be this one. */
export const UNMATCHED = "We couldn't match this to a graph in your report, so we haven't checked it against one.";

/** Their graph with the names our file has for the same things, so that "V1" in one and "Volunteer 1" in the other are one line. */
function calledAsOurs(picture: Checked, theirs: RawTable): RawTable {
  const T = theirs.theirs!,
    G = read(picture),
    ours = pointsOf(picture),
    own = names(G),
    rows = marksOf(G).filter((m) => m.v !== null),
    all = readingsOf(theirs)!,
    votes = T.sets.map(() => new Map<string, number>());
  met(ours, theirs).forEach((i, k) => {
    if (i < 0) return;
    const name = own[rows[k]!.row] ?? "",
      set = votes[all[i]!.set]!;
    set.set(name, (set.get(name) ?? 0) + 1);
  });
  // A cloud of dots with no groups is one set, whatever each dot is called.
  const single = T.sets.length === 1 && shapeOf(G) === "cloud",
    called = T.sets.map((s, k) => (single ? "" : ([...votes[k]!].sort((a, b) => b[1] - a[1])[0]?.[0] ?? s.name)));
  if (new Set(called).size < called.length) return theirs;
  return { ...theirs, theirs: { ...T, sets: T.sets.map((s, k): Theirs["sets"][number] => ({ ...s, name: called[k]! })) } };
}

/** A picture of ours put in the frame of theirs: the plot's proportions, and the ends of both scales. */
function inFrame(g: Checked, T: Theirs): Checked {
  if (!["lines", "cloud"].includes(shapeOf(read(g))) || T.lying) return g;
  // The step of a name is its place in the row of them, and has no end.
  const along = T.along.scale === "names" ? [0, Math.max(1, stepValues(read(g)).length - 1)] : [...T.along.ends];
  return { ...g, recipe: { ...g.recipe, set: { ...g.recipe.set, wide: T.wide, along, up: [...T.up.ends] } } };
}

export type View = { g: Checked; view: "first" | "how"; /** What the page says beside it, in a sentence each. */ told: string[] };
/**
 * The pictures of one finding in the order the page shows them, given the ones we would draw from the data file, the best first, and the graphs read from the
 * report. With no graph of theirs of the same readings they come back as they were, and where the report holds graphs the page says that none was checked. With one, the
 * first keeps its shape: the best of ours that does, or else their own graph drawn again. The others are marked "how". Where not even that can be drawn, `cant` says why and nothing opens first but the student's own picture.
 */
export function firstView(
  pictures: readonly Checked[],
  graphs: readonly RawTable[],
  says: Says = {},
): { views: View[]; theirs?: RawTable; /** The report holds graphs, and none was matched to these pictures. */ unchecked?: true } & Partial<Cant> {
  const same = pictures.map((g) => sameGraph(g, graphs)).find((t) => t),
    theirs = same?.t;
  if (!same || !theirs) {
    const some = graphs.some((t) => t.theirs);
    return {
      views: pictures.map((g, i) => ({ g, view: i ? "how" : "first", told: some && !i ? [UNMATCHED] : [] })),
      ...(some ? { unchecked: true as const } : {}),
    };
  }
  const shown = pictures.map((g) => {
      const mine = inFrame(g, theirs.theirs!);
      // A picture in another unit has other numbers on its scale than their graph has.
      return { g, mine, keeps: !same.unit && g.recipe.form === "asked" && !offShape(calledAsOurs(g, theirs), mine).length };
    }),
    at = shown.findIndex((q) => q.keeps),
    rest = shown.flatMap(({ g }, i): View[] => (i === at ? [] : [{ g, view: "how", told: [] }]));
  if (at >= 0) return { theirs, views: [{ g: shown[at]!.mine, view: "first", told: [] }, ...rest] };
  const q = redrawn(theirs, says);
  return "cant" in q ? { theirs, views: rest, cant: q.cant } : { theirs, views: [{ g: q.g, view: "first", told: q.told }, ...rest] };
}
