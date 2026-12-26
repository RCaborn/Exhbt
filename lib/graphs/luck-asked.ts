import { rowsNamed } from "./chance";
import type { Checked } from "@/components/graphs/draw";
import { fill } from "@/components/graphs/draw/text";
import type { Luck } from "./luck";
import type { Around } from "./luckily";
import { sideOf } from "./luck-shared";
import type { PlotData } from "./recipe";
import type { Col, Table } from "./table";

/**
 * "Could it be luck?" of a graph drawn as it was asked for (forms/asked.ts). Its columns are called `name`, `at`, `v` and `of` whatever the file calls them, and what it
 * draws may be a reading, an average, a total or a number copied from a report. So the drawn rows are looked for in the file they were read from first:
 * all of them have to be there one for one, under one heading and in the same groups, and the file may have no others. Where that fails, nothing is asked. What is found comes back in the file's
 * own words, and luckily.ts puts every one of its rules to that.
 */
export type InFile = {
  /** The same graph in the file's own words, for the rules that look a column or a group up. It is never drawn or kept. */
  g: Checked;
  data: PlotData;
  luck: Omit<Luck, "shown">;
  names: string[];
  /** The headings of the columns used. */ heads: string[];
  /** What is kept on the graph: the same question in the graph's own words. */
  own: Omit<Luck, "shown">;
};
type Drawn = PlotData["cols"][number];

const low = (s: string) => s.trim().toLowerCase(),
  /** What the file has in a column of names, on one of its lines. */
  word = (c: Col, i: number): string => (c.levels && c.lv ? (c.levels[c.lv[i]!] ?? "") : (c.raw[i] ?? "")).trim(),
  /** What a drawn row is called in one of the drawing's columns of names. */
  called = (c: Drawn, i: number): string => c.levels?.[c.v?.[i] ?? -1] ?? "",
  real = (c: Drawn, i: number): number | null => (typeof c.v?.[i] === "number" ? c.v[i]! / 10 ** (c.dp ?? 0) : null);

/**
 * The drawn rows on the lines of a file: the columns of numbers hold the drawn numbers in the same order, line by line, and each name of the drawing stands for one name of the
 * file and no other. Lines with a gap in one of the columns aren't drawn. With `others`, the file may have groups in the first column of names that the picture leaves out whole. Null where it isn't so, and otherwise which of the file's names each drawn one is.
 */
function onLines(
  t: Table,
  rows: readonly number[],
  numbers: readonly [Col, Drawn][],
  words: readonly [Col, Drawn][],
  others = false,
): Map<string, string>[] | null {
  const to = words.map(() => new Map<string, string>()),
    back = words.map(() => new Map<string, string>()),
    out = new Set<string>();
  let k = 0;
  for (let i = 0; i < t.n; i++) {
    if (!numbers.every(([c]) => Number.isFinite(c.num?.[i])) || !words.every(([c]) => word(c, i))) continue;
    const row = rows[k],
      its = others ? word(words[0]![0], i) : "";
    if (
      row === undefined ||
      out.has(its) ||
      !numbers.every(([c, d]) => Math.abs(c.num![i]! - real(d, row)!) <= 0.5001 * 10 ** -(d.dp ?? 0)) ||
      (others && !back[0]!.has(its) && to[0]!.has(called(words[0]![1], row)))
    ) {
      if (!others || back[0]!.has(its)) return null;
      out.add(its);
      continue;
    }
    k++;
    for (const [q, [c, d]] of words.entries()) {
      const [a, b] = [called(d, row), word(c, i)];
      if ((to[q]!.get(a) ?? b) !== b || (back[q]!.get(b) ?? a) !== a) return null;
      to[q]!.set(a, b);
      back[q]!.set(b, a);
    }
  }
  return k === rows.length ? to : null;
}

/** Whether what is drawn is of a kind that can be dealt, wherever its rows are. */
export function dealable(g: Checked, data: PlotData): boolean {
  const { shape, how, made } = g.recipe.set ?? {},
    groups = new Set(data.cols.find((c) => c.name === "name")?.v ?? []).size;
  return ((how || shape === "shares") && groups === 2) || ((shape === "cloud" || shape === "pairs" || shape === "sides") && made === "each" && !how);
}

export function inFile(g: Checked, data: PlotData, m: Around): InFile | null {
  const { from, set } = g.recipe;
  // `made` is there only where the numbers came out of the file. Which sheet of it is the one that holds them.
  if (!set?.made || !from) return null;
  for (const t of m.tables)
    if (t.from.file === from.file && t.from.part === from.part && t.from.kind !== "doc-table" && !t.made) {
      const found = inTable(g, data, t);
      if (found) return found;
    }
  return null;
}
function inTable(g: Checked, data: PlotData, t: Table): InFile | null {
  const r = g.recipe,
    set = r.set ?? {},
    col = (n: string) => data.cols.find((c) => c.name === n),
    name = col("name"),
    at = col("at"),
    v = col("v"),
    // "" is what a row is called where the plan has no word for it.
    { row, ...rest } = r.names;
  if (!name?.levels || !v?.v) return null;
  const rows = Array.from({ length: data.rows }, (_, i) => i).filter((i) => real(v, i) !== null),
    seen = (c: Drawn) => c.levels!.filter((_, k) => c.v?.includes(k)),
    numbers = t.cols.filter((c) => !!c.num && !c.errorOf),
    words = t.cols.filter((c) => !c.errorOf),
    /** The two groups a title is about: the only two there are, or the two it names. */
    two = (l: string[]): string[] => {
      const k = l.length > 2 ? [...rowsNamed(fill(r.title, r), l)] : [];
      return l.length === 2 ? l : k.length === 2 ? k.map((q) => l[q]!) : [];
    },
    /** The graph in the file's words: the headings for the names of its columns, and the file's names for those of its groups. */
    said = (
      names: Record<string, string>,
      groups: Partial<Record<"name" | "at", Map<string, string>>>,
      own: Omit<Luck, "shown">,
      heads: string[],
    ): InFile => {
      const its = (c: string | undefined, n: string) => groups[c as "name" | "at"]?.get(n) ?? n,
        d: PlotData = {
          ...data,
          cols: data.cols.map((c) => (c.levels ? { ...c, levels: c.levels.map((l) => its(c.name, l)) } : c)),
        },
        luck = own.by ? { ...own, a: its(own.by, own.a), b: its(own.by, own.b) } : own;
      return {
        g: { ...g, data: d, recipe: { ...r, names: { scale: r.names.v ?? "", ...rest, ...(row ? { row } : {}), ...names } } },
        data: d,
        luck,
        names: own.by ? [luck.a, luck.b] : [names[own.a] ?? "", names[own.b] ?? ""],
        heads,
        own,
      };
    };

  // Two groups of readings, with the average or the middle of each drawn over them.
  if ((set.how === "average" || set.how === "median") && !at && !col("of")) {
    const l = two(seen(name));
    for (const by of l.length ? words : [])
      for (const y of numbers) {
        const to = y !== by && onLines(t, rows, [[y, v]], [[by, name]], true);
        if (to)
          return said(
            { v: y.name, name: by.name },
            { name: to[0]! },
            { way: "labels", as: set.how === "average" ? "mean" : "median", a: l[0]!, b: l[1]!, by: "name", y: ["v"] },
            [y.name, by.name],
          );
      }
    return null;
  }
  if (set.how) return null;

  // Two measures of each thing.
  if (set.shape === "cloud") {
    if (!at?.v || at.type !== "number" || set.made !== "each" || seen(name).length > 1) return null;
    const both = rows.filter((i) => real(at, i) !== null);
    for (const x of numbers)
      for (const y of numbers)
        if (
          x !== y &&
          onLines(
            t,
            both,
            [
              [x, at],
              [y, v],
            ],
            [],
          )
        )
          return said({ at: x.name, v: y.name }, {}, { way: "partners", as: "slope", a: "at", b: "v" }, [x.name, y.name]);
    return null;
  }

  // How many of each group gave an answer: the whole of each has to be everybody the file has in it.
  if (set.shape === "shares") {
    const of = col("of"),
      l = two(seen(name)),
      by = l.length ? sideOf(t, l) : undefined;
    if (!of?.v || set.pct || set.made !== "share" || !by) return null;
    const all = (k: string) => rows.filter((i) => called(name, i) === k).reduce((a, i) => a + (real(of, i) ?? 0), 0),
      its = new Map(l.map((k) => [k, by.levels!.find((q) => low(q) === low(k))!])),
      asked = words.find((c) => c !== by && l.every((k) => c.raw.filter((q, i) => !!q.trim() && word(by, i) === its.get(k)).length === all(k)));
    return asked
      ? said({ name: by.name }, { name: its }, { way: "shares", a: l[0]!, b: l[1]!, by: "name", y: ["v", "of"] }, [asked.name, by.name])
      : null;
  }

  // The same things measured twice: two columns side by side, or a line for each time.
  if ((set.shape === "pairs" || set.shape === "sides") && at?.levels && set.made === "each") {
    const l = seen(at);
    if (l.length !== 2 || seen(name).length < 2) return null;
    const luck = { way: "signs" as const, as: "median" as const, a: l[0]!, b: l[1]!, by: "at", who: "name", y: ["v"] };
    for (const by of words)
      for (const who of words)
        for (const y of by === who ? [] : numbers) {
          const to =
            y !== by &&
            y !== who &&
            onLines(
              t,
              rows,
              [[y, v]],
              [
                [by, at],
                [who, name],
              ],
            );
          if (to) return said({ v: y.name }, { at: to[0]!, name: to[1]! }, luck, [y.name, who.name]);
        }
    const [one, two] = l.map((k) => rows.filter((i) => called(at, i) === k));
    for (const who of words)
      for (const a of numbers) {
        const to = a !== who && onLines(t, one!, [[a, v]], [[who, name]]),
          b = to && numbers.find((c) => c !== a && c !== who && onLines(t, two!, [[c, v]], [[who, name]]));
        if (to && b) return said({ v: a.name, [l[0]!]: a.name, [l[1]!]: b.name }, { name: to[0]! }, luck, [who.name, a.name, b.name]);
      }
  }
  return null;
}
