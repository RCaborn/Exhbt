import { readAll } from "@/lib/graphs/read-all";
import type { Copied, Stat } from "@/lib/graphs/plan";
import type { Table } from "@/lib/graphs/table";
/** Made-up files and made-up numbers, for finding out how often a match is only luck. Nothing here is anybody's data. */
export type Rng = () => number;
export const rng = (seed: number): Rng => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const pick = <T,>(r: Rng, a: readonly T[]): T => a[Math.floor(r() * a.length)]!,
  int = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1)),
  normal = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const some = <T,>(r: Rng, a: readonly T[], k: number): T[] => {
  const q = [...a];
  for (let i = q.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [q[i], q[j]] = [q[j]!, q[i]!];
  }
  return q.slice(0, k);
};
export const GROUPS: [string, string[]][] = [
  ["Condition", ["Control", "Low dose", "High dose", "Placebo"]],
  ["Site", ["North", "South", "East", "West", "Centre"]],
  ["Material", ["Oak", "Pine", "Ash", "Beech"]],
  ["Method", ["A", "B", "C"]],
  ["Session", ["Morning", "Afternoon"]],
  ["Year group", ["Year 1", "Year 2", "Year 3"]],
  ["Gender", ["F", "M"]],
  ["Shift", ["Day", "Night"]],
  ["Brand", ["Acme", "Bolt", "Crest", "Dune", "Elm"]],
  ["Round", ["1", "2", "3", "4"]],
  ["Bin", ["Glass", "Paper", "Food"]],
  ["Route", ["7", "12", "40"]],
];
export const MEASURES: [string, string, number, number, number][] = [
  ["Weight", "g", 520, 60, 0],
  ["Height", "cm", 171, 9, 0],
  ["Time", "s", 41, 9, 1],
  ["Score", "", 24, 6, 0],
  ["Temperature", "°C", 19, 3, 1],
  ["Force", "N", 312, 44, 0],
  ["Speed", "m/s", 3.2, 0.7, 2],
  ["Length", "mm", 88, 11, 1],
  ["Cost", "£", 14, 5, 2],
  ["Voltage", "V", 11.8, 0.4, 2],
  ["Noise", "dB", 62, 7, 1],
  ["Visits", "", 5, 3, 0],
  ["Heart rate", "bpm", 82, 12, 0],
  ["Yield", "kg", 4.1, 1.1, 2],
];
export const FLAGS = ["Passed", "Repaired", "On time", "Late", "Local", "Replied", "Has garden", "Owns a bike"];
const ODD = [
  "Alder Street",
  "Brook Lane",
  "Group one",
  "Pilot",
  "Main study",
  "Before",
  "After",
  "Winter",
  "Summer",
  "Upper",
  "Lower",
  "Children",
  "Adults",
  "Blue",
  "Green",
];
export type File = { table: string; n: number };
/** A file of 20 to 2,000 rows: a label, two to four groups, two to six measures, up to two yes-or-no columns, now and then a date and a running number. */
export async function randomFile(r: Rng, n = Math.round(20 * 10 ** (2 * r())), wide = 0) {
  const groups = some(r, GROUPS, wide ? 4 : int(r, 2, 4)).map(([name, l]) => ({ name, levels: l.slice(0, int(r, 2, l.length)) })),
    measures = some(r, MEASURES, wide ? wide - 7 : int(r, 2, 6)),
    flags = some(r, FLAGS, wide ? 2 : int(r, 0, 2)),
    dated = r() < 0.3 || !!wide,
    head = ["ID", ...(dated ? ["Date"] : []), ...groups.map((g) => g.name), ...measures.map(([m, u]) => (u ? `${m} (${u})` : m)), ...flags],
    off = groups.map((g) => g.levels.map(() => normal(r) * 0.5)),
    odds = flags.map(() => 0.1 + 0.8 * r());
  const lines = [head.join(",")];
  for (let i = 0; i < n; i++) {
    const at = groups.map((g) => Math.floor(r() * g.levels.length));
    lines.push(
      [
        `R${String(i + 1).padStart(4, "0")}`,
        ...(dated ? [new Date(Date.UTC(2024, 0, 1 + Math.floor((i * 300) / n))).toISOString().slice(0, 10)] : []),
        ...groups.map((g, k) => g.levels[at[k]!]),
        ...measures.map(([, , mean, sd, dp], k) => (r() < 0.01 ? "" : Math.max(0, mean + sd * (normal(r) + (k ? 0 : off[0]![at[0]!]!))).toFixed(dp))),
        ...odds.map((p) => (r() < p ? "yes" : "no")),
      ].join(","),
    );
  }
  const m = await readAll([
    { name: "results.csv", bytes: new TextEncoder().encode(lines.join("\n")) },
    {
      name: "report.md",
      bytes: new TextEncoder().encode("# Report\n\nThis is a short report on what I measured and how. The results are in the file.\n"),
    },
  ]);
  return m;
}
export type Null = "any" | "range" | "shuffled";
/**
 * Numbers that have nothing to do with the file, in three ways, each harder to tell from the real thing:
 * any: two to four figures from nowhere, under names from nowhere or the file's own;
 * range: numbers the file's own column could have given, under the file's own names;
 * shuffled: the averages, totals or shares of a real split, after the rows were dealt out again by luck.
 */
export function randomCopied(r: Rng, t: Table, how: Null): Copied | null {
  const kind = pick(r, ["dots", "pairs", "lines", "shares", "dots", "pairs"] as const),
    groups = t.cols.filter((c) => c.levels && !c.made && c.levels.length >= 2 && c.levels.length <= 6 && !/^(?:yes|no)$/i.test(c.levels[0]!)),
    nums = t.cols.filter((c) => c.type === "number" && c.num && !c.made),
    flags = t.cols.filter((c) => c.levels?.length === 2 && /^(?:yes|no)$/i.test(c.levels[0]!));
  if (!groups.length || !nums.length) return null;
  const g = pick(r, groups),
    g2 =
      groups.length > 1
        ? pick(
            r,
            groups.filter((q) => q !== g),
          )
        : null,
    own = how !== "any" || r() < 0.5,
    x = pick(r, nums),
    names = own ? g.levels! : some(r, ODD, int(r, 2, 6)),
    across = kind === "shares" ? ["Yes", "All"] : kind === "dots" ? [] : own && g2 ? g2.levels! : some(r, ODD, int(r, 2, kind === "pairs" ? 2 : 5));
  if (kind === "pairs" && across.length > 3) return null;
  const C = Math.max(1, across.length),
    R = names.length,
    stat: Stat = kind === "shares" ? "share" : pick(r, ["mean", "mean", "mean", "total", "median"] as const),
    dp = int(r, 0, 2),
    same = how !== "any" || r() < 0.3;
  let v: number[][];
  if (how === "any") {
    const figs = int(r, 2, 4),
      top = 10 ** figs;
    v = names.map(() =>
      Array.from({ length: C }, () =>
        kind === "shares" ? int(r, 1, 60) : Math.floor(top / 10 + r() * (top * 0.9)) / 10 ** (figs > 2 ? dp : Math.min(1, dp)),
      ),
    );
    if (kind === "shares") for (const q of v) if (q[0]! > q[1]!) q.reverse();
  } else {
    // The rows dealt out again: the same group sizes, other rows.
    const order = Array.from({ length: t.n }, (_, i) => i);
    for (let i = t.n - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    const f = flags.length ? pick(r, flags) : null;
    if (kind === "shares" && !f) return null;
    const yes = f ? f.levels!.findIndex((l) => /^yes$/i.test(l)) : 0;
    v = names.map((_, i) =>
      Array.from({ length: C }, (_, j) => {
        const rows = order.filter((_, q) => g.lv![q] === i && (kind === "shares" || !g2 || !across.length || g2.lv![q] === j));
        if (kind === "shares")
          return j
            ? how === "range"
              ? int(r, 5, t.n / 2)
              : rows.length
            : how === "range"
              ? int(r, 1, 5)
              : rows.filter((q) => f!.lv![q] === yes).length;
        const q = rows
            .map((k) => x.num![k]!)
            .filter((w) => !Number.isNaN(w))
            .sort((a, b) => a - b),
          n = q.length;
        if (!n) return NaN;
        const sum = q.reduce((a, b) => a + b, 0),
          mean = sum / n;
        if (how === "range") {
          const all = [...x.num!].filter((w) => !Number.isNaN(w)),
            m = all.reduce((a, b) => a + b, 0) / all.length,
            sd = Math.sqrt(all.reduce((a, b) => a + (b - m) ** 2, 0) / all.length);
          return m + (normal(r) * sd * 1.2) / Math.sqrt(n);
        }
        return stat === "mean" ? mean : stat === "total" ? sum : (q[(n - 1) >> 1]! + q[n >> 1]!) / 2;
      }),
    );
    if (v.flat().some((q) => Number.isNaN(q))) return null;
  }
  const places = kind === "shares" ? 0 : how === "any" ? (Number.isInteger(v[0]![0]!) ? 0 : dp) : stat === "total" ? x.dp : x.dp + int(r, 0, 1),
    word = stat === "mean" ? "Mean " : stat === "total" ? "Total " : stat === "median" ? "Median " : "",
    say = same ? x.short.replace(/\s*\(.*\)$/, "") : pick(r, ["Growth", "Output", "Result", "Level"]);
  return {
    kind,
    measure: kind === "shares" ? (flags[0]?.name ?? "Yes") : `${word}${word ? say.toLowerCase() : say}`,
    ...(kind !== "shares" && same && x.unit ? { unit: x.unit } : {}),
    across: across.map((name) => ({ name })),
    ...(across.length && kind !== "shares" ? { acrossName: own && g2 ? g2.name : "part" } : {}),
    rows: names.map((name, i) => ({
      name,
      cells: v[i]!.map((q) => {
        const s = q.toFixed(places);
        return { v: Number(s), dp: places, text: s };
      }),
    })),
    rowIs: own ? g.name.toLowerCase() : "group",
    rowsAre: "groups",
    strong: [],
    title: "One stood above the rest",
    from: { kind: "typed", file: "report.md" },
    leftOut: [],
  };
}
