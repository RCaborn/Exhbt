import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { asTheirs } from "@/lib/graphs/as-theirs";
import type { Checked } from "@/components/graphs/draw";
import type { PlotData } from "@/lib/graphs/recipe";
import { measure } from "@/lib/graphs/picture/measure";
import { readFile, type RawTable } from "@/lib/graphs/read";
import { drawnPdf, graphsOf, truth } from "./drawn-kit";
import { answerOf, load, type Truth } from "./r15-picture-kit";
import { PICTURED, SHAPED } from "./where";

export type Own = { id: string; by: "the file" | "the picture"; table: RawTable };

/** Every graph of the tests' own files that our readers can read: the drawn ones and the pictures. */
export async function everyGraph(): Promise<Own[]> {
  const out: Own[] = [];
  for (const t of truth) for (const [i, table] of graphsOf(await drawnPdf(t.id)).entries()) out.push({ id: `${t.id}#${i}`, by: "the file", table });
  const at = PICTURED;
  for (const f of readdirSync(at)
    .filter((q) => q.endsWith(".json"))
    .sort()) {
    const t = JSON.parse(readFileSync(join(at, f), "utf8")) as Truth & { file?: string; saved?: string; kind?: string };
    if (!("kind" in t)) continue;
    const file = t.file ?? `${f.slice(0, -5)}${t.saved === "png" || !t.saved ? ".png" : ".jpg"}`,
      r = measure(await load(join(at, file)), answerOf(t, true), file);
    if (r.sure) out.push({ id: f.slice(0, -5), by: "the picture", table: r.table! });
  }
  return out;
}

const reports = new Map<string, Promise<RawTable[]>>();
/** The graphs of one of the reports in test/shapes: most of them made for a fault that was found once. */
export const shaped = (name: string): Promise<RawTable[]> => {
  if (!reports.has(name))
    reports.set(
      name,
      readFile({ name: `${name}.pdf`, bytes: new Uint8Array(readFileSync(join(SHAPED, `${name}.pdf`))) }).then((r) =>
        r.tables.filter((t) => t.theirs),
      ),
    );
  return reports.get(name)!;
};
/** Every graph of those reports. */
export async function everyShaped(): Promise<Own[]> {
  const out: Own[] = [];
  for (const f of readdirSync(SHAPED)
    .filter((q) => q.endsWith(".pdf"))
    .sort())
    for (const [i, table] of (await shaped(f.slice(0, -4))).entries()) out.push({ id: `${f.slice(0, -4)}#${i}`, by: "the file", table });
  return out;
}

/** The same table with its first line broken in the middle, for no graph of the tests has a gap of its own. */
export function withGap(table: RawTable): RawTable | null {
  const T = table.theirs!,
    s = T.sets.find((q) => q.drawn.startsWith("line") && !q.path && q.rows.length >= 6);
  if (!s || T.missing?.length) return null;
  const own = T.joins.filter(([a]) => s.rows.includes(a)),
    cut = own[Math.floor(own.length / 2)];
  return cut ? { ...table, theirs: { ...T, joins: T.joins.filter((j) => j !== cut) } } : null;
}

/** The same graph with days left out here and there, so that its dates stand unevenly. Null for a graph with no dates. */
export function withFewerDays(table: RawTable): RawTable | null {
  const T = table.theirs!;
  if (T.along.scale !== "dates" || T.sets.length > 1 || T.sets[0]!.path) return null;
  const rows = T.sets[0]!.rows.filter((_, i, all) => i === 0 || i === all.length - 1 || i % 9 < 4);
  return {
    ...table,
    theirs: {
      ...T,
      sets: [{ ...T.sets[0]!, rows }],
      joins: rows.slice(1).map((r, i): [number, number] => [rows[i]!, r]),
      places: T.places.filter((p) => rows.includes(p.row)),
    },
  };
}

type Full = Checked & { data: PlotData };
type Col = PlotData["cols"][number];
const copy = (g: Full): Full => structuredClone(g) as Full,
  col = (g: Full, name: string): Col | undefined => g.data.cols.find((c) => c.name === name),
  real = (c: Col): number[] => (c.v as (number | null)[]).filter((v): v is number => v !== null).map((v) => v / 10 ** (c.dp ?? 0)),
  numbers = (g: Full): number[] => g.data.cols.filter((c) => /^(?:v|lo|hi|b\d|w\d)$/.test(c.name)).flatMap(real),
  keepRows = (g: Full, on: (i: number) => boolean) => {
    for (const c of g.data.cols) c.v = (c.v as number[]).filter((_, i) => on(i)) as never;
    g.data.rows = col(g, "name")!.v!.length;
  },
  sizeOf = (g: Full) => (g.recipe.set!.up as number[])[1]! - (g.recipe.set!.up as number[])[0]!;

/** One change each to a right redraw. Null where a graph has nothing of the kind to change. */
export const BREAKS: Record<string, (g: Full, t: RawTable) => Checked | null> = {
  "tens for plain": (g) => {
    const s = g.recipe.set!,
      all = numbers(g).filter((v) => v > 0);
    if (s.upIs !== "numbers" || (s.drawn as string[]).some((d) => /bars|pieces|bins/.test(d)) || Math.min(...numbers(g)) <= 0) return null;
    // Over a narrow stretch far from nought the two scales are the same picture.
    if (Math.max(...all) / Math.min(...all) < 1.5) return null;
    s.upIs = "tens";
    s.up = [Math.min(...all) / 1.1, Math.max(...all) * 1.1];
    return g;
  },
  "plain for tens": (g) => {
    const s = g.recipe.set!;
    if (s.upIs !== "tens" && s.alongIs !== "tens") return null;
    if (s.upIs === "tens") s.upIs = "numbers";
    else s.alongIs = "numbers";
    return g;
  },
  "two names swapped": (g) => {
    const c = [col(g, "name")!, col(g, "at")!].find((q) => (q?.levels?.length ?? 0) > 1);
    if (!c) return null;
    c.levels = [c.levels![1]!, c.levels![0]!, ...c.levels!.slice(2)];
    return g;
  },
  "the order turned round": (g) => {
    const s = g.recipe.set!,
      at = s.spots as number[] | undefined,
      spot = col(g, "spot"),
      c = col(g, "at")!;
    if (!at || at.length < 2) return null;
    if (spot) spot.v = (spot.v as number[]).map((v) => 1e5 - v);
    c.levels = [...c.levels!].reverse();
    c.v = (c.v as number[]).map((k) => c.levels!.length - 1 - k);
    s.spots = at.map((v) => 1 - v).reverse();
    return g;
  },
  "one set left out": (g) => {
    const c = col(g, "name")!,
      last = c.levels!.length - 1;
    if (last < 1) return null;
    keepRows(g, (i) => (c.v as number[])[i] !== last || false);
    c.levels = c.levels!.slice(0, -1);
    g.recipe.set!.drawn = (g.recipe.set!.drawn as string[]).slice(0, -1);
    return g;
  },
  "one reading left out": (g) => {
    if (g.data.rows < 3) return null;
    keepRows(g, (i) => i !== 1);
    return g;
  },
  "dates at even steps": (g) => evenly(g, "dates"),
  "numbers at even steps": (g) => evenly(g, "numbers"),
  "a gap joined": (g) => {
    const on = col(g, "on"),
      names = col(g, "name")!.v as number[],
      k = on ? (on.v as number[]).findIndex((v, i) => i > 0 && !v && names[i] === names[i - 1]) : -1;
    if (k < 0) return null;
    (on!.v as number[])[k] = 1;
    return g;
  },
  "a line broken": (g) => {
    const on = col(g, "on"),
      all = on ? (on.v as number[]).flatMap((v, i) => (v ? [i] : [])) : [];
    if (all.length < 2) return null;
    (on!.v as number[])[all[Math.floor(all.length / 2)]!] = 0;
    return g;
  },
  "lying for standing": (g) => {
    const s = g.recipe.set!;
    if (!(s.drawn as string[]).some((d) => /bars|pieces|bins|boxes/.test(d))) return null;
    s.lying = !s.lying;
    return g;
  },
  "bars cut": (g) => {
    const s = g.recipe.set!,
      v = numbers(g);
    if (!(s.drawn as string[]).some((d) => /^bars$|bins/.test(d)) || Math.min(...v) < 0) return null;
    const [, hi] = s.up as number[];
    s.up = [Math.max(hi! * 0.25, Math.min(...v) * 0.8), hi!];
    return g;
  },
  "a stack in another order": (g) => {
    const s = g.recipe.set!,
      c = col(g, "name")!;
    if (!(s.drawn as string[]).every((d) => d === "pieces") || c.levels!.length < 2) return null;
    const last = c.levels!.length - 1,
      rows = [...(c.v as number[]).keys()].sort((a, b) => (c.v as number[])[b]! - (c.v as number[])[a]! || a - b);
    for (const q of g.data.cols) q.v = rows.map((i) => (q.v as number[])[i]) as never;
    c.levels = [...c.levels!].reverse();
    c.v = (c.v as number[]).map((k) => last - k);
    return g;
  },
  "one reading moved a twentieth": (g) => {
    const c = col(g, "v")!,
      k = 10 ** (c.dp ?? 0),
      s = g.recipe.set!;
    if (s.upIs !== "numbers") return null;
    (c.v as number[])[0] = Math.round(
      (c.v as number[])[0]! + (sizeOf(g) / 20) * k * ((c.v as number[])[0]! / k > (s.up as number[])[0]! + sizeOf(g) / 2 ? -1 : 1),
    );
    if (!((c.v as number[])[0]! / k) || Math.abs(sizeOf(g) / 20) * k < 1) return null;
    return g;
  },
  "a scale half as long again": (g) => {
    const s = g.recipe.set!;
    if (s.upIs !== "numbers") return null;
    s.up = [(s.up as number[])[0]!, (s.up as number[])[1]! + sizeOf(g) / 2];
    return g;
  },
  "dots for lines, lines for dots": (g) => {
    const s = g.recipe.set!,
      d = s.drawn as string[];
    if (!d.some((q) => q.startsWith("line") || q === "dots")) return null;
    s.drawn = d.map((q) => (q.startsWith("line") ? "dots" : q === "dots" ? "line with marks" : q));
    return g;
  },
};

const plainly = (g: Full) => g.recipe.set!.upIs === "numbers",
  drawnAs = (g: Full) => g.recipe.set!.drawn as string[],
  onBars = (g: Full) => drawnAs(g).some((d) => /bars|pieces|bins/.test(d)),
  VALUES = ["v", "lo", "hi", "b0", "b1", "b2", "b3", "b4", "w0", "w1"],
  /** Every number of the graph changed in one way, with its scale and the lines on it left where they stand beside the readings. */
  every = (g: Full, by: (v: number, unit: number) => number): Full => {
    for (const n of VALUES) {
      const c = col(g, n);
      if (c) c.v = (c.v as (number | null)[]).map((v) => (v === null ? v : by(v, 10 ** (c.dp ?? 0)))) as never;
    }
    const s = g.recipe.set!;
    s.up = (s.up as number[]).map((v) => by(v, 1));
    return g;
  },
  /** One reading moved by a share of the scale, towards its middle. */
  nudged = (g: Full, by: number): Full | null => {
    if (!plainly(g)) return null;
    const c = col(g, "v")!,
      k = 10 ** ((c.dp ?? 0) + 2),
      v = (c.v as number[]).map((q) => q * 100),
      half = (g.recipe.set!.up as number[])[0]! + sizeOf(g) / 2;
    v[0] = Math.round(v[0]! + by * sizeOf(g) * k * (v[0]! / k > half ? -1 : 1));
    c.v = v;
    c.dp = (c.dp ?? 0) + 2;
    return g;
  };

/** What else a right redraw was changed by, once somebody had been over the safeguard. Each of these went through the first time, or could have. */
export const MORE: Record<string, (g: Full) => Checked | null> = {
  "one reading moved by a thirtieth": (g) => nudged(g, 0.033),
  "every number ten times too big": (g) => (!plainly(g) || g.recipe.set!.loose ? null : every(g, (v) => v * 10)),
  "every number fifty more": (g) =>
    // Where the scale runs over thousands, fifty is under the 2%.
    !plainly(g) || onBars(g) || g.recipe.set!.loose || sizeOf(g) > 2000 ? null : every(g, (v, unit) => v + 50 * unit),
  "one reading drawn twice": (g) => {
    for (const c of g.data.cols) c.v = [...(c.v as number[]), (c.v as number[]).at(-1)!] as never;
    g.data.rows++;
    return g;
  },
  "the scale of numbers starting a tenth later": (g) => {
    if (!plainly(g) || onBars(g)) return null;
    const s = g.recipe.set!,
      [lo, hi] = s.up as number[];
    s.up = [lo! + 0.1 * sizeOf(g), hi!];
    return g;
  },
  "the scale along starting a seventh earlier": (g) => {
    const s = g.recipe.set!;
    if (s.alongIs !== "numbers" && s.alongIs !== "dates") return null;
    const [lo, hi] = s.along as number[];
    s.along = [lo! - 0.15 * (hi! - lo!), hi!];
    return g;
  },
  "the scale of numbers upside down": (g) => {
    if (!plainly(g) || onBars(g)) return null;
    g.recipe.set!.up = [...(g.recipe.set!.up as number[])].reverse();
    return g;
  },
  "a line across it moved": (g) => {
    const s = g.recipe.set!,
      q = s.guide0 as number[] | undefined;
    if (!q) return null;
    s.guide0 = q.map((v, i) => (i % 2 ? v + (v > 0.5 ? -0.2 : 0.2) : v));
    return g;
  },
  "a line across it tilted the other way": (g) => {
    const s = g.recipe.set!,
      q = s.guide0 as number[] | undefined;
    if (!q || Math.abs(q[1]! - q[3]!) < 0.05) return null;
    s.guide0 = [q[0]!, q[3]!, q[2]!, q[1]!];
    return g;
  },
  "a line across it taken out": (g) => {
    const s = g.recipe.set!;
    if (!s.guide0 || s.guide1) return null;
    delete s.guide0;
    delete s.guideName0;
    delete s.guideDashes;
    return g;
  },
  "a line across it called something else": (g) => {
    const s = g.recipe.set!;
    if (!s.guideName0) return null;
    s.guideName0 = "Average";
    return g;
  },
  "marks on a line that had none": (g) => {
    if (!drawnAs(g).includes("line")) return null;
    g.recipe.set!.drawn = drawnAs(g).map((d) => (d === "line" ? "line with marks" : d));
    return g;
  },
  "marks off a line that had them": (g) => {
    if (!drawnAs(g).includes("line with marks")) return null;
    g.recipe.set!.drawn = drawnAs(g).map((d) => (d === "line with marks" ? "line" : d));
    return g;
  },
  "whole lines for broken ones": (g) => {
    if (!(g.recipe.set!.dashes as string[] | undefined)?.some(Boolean)) return null;
    delete g.recipe.set!.dashes;
    return g;
  },
  "touching bars half as wide": (g) => {
    const to = col(g, "to"),
      at = col(g, "at")!;
    if (!to) return null;
    to.v = (to.v as number[]).map((v, i) => Math.round(((at.v as number[])[i]! + v) / 2));
    return g;
  },
  "the last touching bar ending far later": (g) => {
    const to = col(g, "to"),
      v = to?.v as number[] | undefined,
      n = (v?.length ?? 0) - 1,
      s = g.recipe.set!;
    if (!v) return null;
    v[n] = (col(g, "at")!.v as number[])[n]! + 3 * (v[n]! - (col(g, "at")!.v as number[])[n]!);
    s.along = [(s.along as number[])[0]!, (s.along as number[])[1]! * 1.05];
    return g;
  },
  "a box's whisker a fifth longer": (g) => {
    const c = col(g, "b4");
    if (!c) return null;
    (c.v as number[])[0] = Math.round((c.v as number[])[0]! + 0.2 * sizeOf(g) * 10 ** (c.dp ?? 0));
    return g;
  },
  "the longest error bar half as long": (g) => {
    const h = col(g, "hi"),
      v = col(g, "v")!;
    if (!h) return null;
    const k = 10 ** (h.dp ?? 0),
      long = real(h).map((q, i) => q - real(v)[i]!),
      at = long.indexOf(Math.max(...long));
    // Under a twenty-fifth of the scale, half of it is under the 2%.
    if (long[at]! < 0.045 * sizeOf(g)) return null;
    (h.v as number[])[at] = Math.round((real(v)[at]! + long[at]! / 2) * k);
    return g;
  },
  "another word at the scale": (g) => {
    const s = g.recipe.set!,
      t = s.titles as string[] | undefined;
    if (!t?.[1]) return null;
    s.titles = [t[0]!, "Cost (\u00a3)"];
    return g;
  },
  "the plot a fifth wider": (g) => {
    g.recipe.set!.wide = (g.recipe.set!.wide as number) * 1.2;
    return g;
  },
};

function evenly(g: Full, scale: string): Checked | null {
  const c = col(g, "at")!;
  if (g.recipe.set!.alongIs !== scale || c.levels || g.data.cols.some((q) => q.name === "to")) return null;
  const v = c.v as number[],
    each = [...new Set(v)].sort((a, b) => a - b),
    [a, b] = [each[0]!, each.at(-1)!],
    even = each.map((_, i) => Math.round(a + (i * (b - a)) / (each.length - 1)));
  // Already at even steps, or as near as makes no difference to the eye.
  if (
    each.length < 3 ||
    !each.some(
      (q, i) => Math.abs(q - even[i]!) > 0.03 * 10 ** (c.dp ?? 0) * ((g.recipe.set!.along as number[])[1]! - (g.recipe.set!.along as number[])[0]!),
    )
  )
    return null;
  c.v = v.map((q) => even[each.indexOf(q)]!);
  return g;
}

/** The redraw of one graph with one thing wrong, or null where there's nothing of the kind on it. */
export function broken(own: Own, how: string): Checked | null {
  const q = asTheirs(own.table);
  return "cant" in q ? null : (BREAKS[how] ?? MORE[how])!(copy(q.g as Full), own.table);
}
