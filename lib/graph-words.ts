import { Graph } from "@/components/graphs/draw/scene";
import { fill } from "@/components/graphs/draw/text";
import { formOf } from "./graphs/forms";
import { Ties } from "./graphs/forms/kit";
import type { PlotData, Recipe } from "./graphs/recipe";
import { written } from "./graphs/written";

/**
 * The numbers somebody typed into a graph's words: "40 runs", "at 28 days", "over the 11.3 limit". A number the engine
 * put there is a fact and is worked out again from the rows (lib/graphs/recheck.ts). One that was typed has to be
 * found somewhere: in the graph's own facts and names, or in a sentence of the write-up. Pure, so the browser can ask
 * the same questions as the server (lib/graph-check.ts).
 */

/** The most sentences of the write-up kept with a graph, and the most characters of one. */
export const QUOTES = { most: 12, chars: 400 } as const;

const SPELT = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** ".006" is a number too, as a p-value is written. */
const FIGURE = /\d+(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|(?<![\d\p{L}])\.\d+/gu;
const figures = (s: string) => [...s.matchAll(FIGURE)].map((m) => ({ n: Number(m[0].replace(/,/g, "")), at: m.index, text: m[0] }));
/** Every number in a text, those in words too: "seven", "Eighteen students". */
const numbers = (s: string) => [...figures(s).map((f) => f.n), ...written(s).map((w) => w.v), ...[...s.toLowerCase().matchAll(/[a-z]+/g)].flatMap((w) => { const k = SPELT.indexOf(w[0]); return k < 0 ? [] : [k]; })];

/** The graph's own words, by the field each is in. */
const wordsOf = (r: Recipe): [field: "title" | "note" | "chance" | "tested" | "only" | "guide", text: string][] => [
  ["title", r.title],
  ["note", r.note ?? ""],
  ["chance", r.chance ?? ""],
  ["tested", r.tested ?? ""],
  ["only", r.only ?? ""],
  ["guide", r.guide?.name ?? ""],
];

/** The numbers the graph itself bears out. A title or a note may only use the name of a row the graph points at: "3% psyllium" when that is the row drawn strong, and never "4%". */
function borne(r: Recipe, rows: PlotData | undefined, strict: boolean): Set<number> {
  const out = new Set<number>(), read = (...s: (string | undefined)[]) => s.forEach((t) => t && numbers(t).forEach((n) => out.add(n)));
  for (const f of r.facts) {
    read(f.text, f.say, f.where);
    if (f.of !== undefined) out.add(f.of);
  }
  for (const s of r.stated) {
    read(s.text, s.quote, s.name);
    if (s.of !== undefined) out.add(s.of);
  }
  read(r.strong, r.noteOn, r.holds, ...(r.strongs ?? []));
  for (const c of rows?.cols ?? []) read(c.name, r.names[c.name], c.unit);
  if (rows) out.add(rows.rows);
  if (r.thin) out.add(r.thin.of);
  if (!strict)
    for (const c of rows?.cols ?? []) {
      read(...(c.levels ?? []), ...(c.say ?? []));
      if (c.levels) out.add(c.levels.length);
    }
  // Where the points stand along the bottom: "at 60 degrees", "at 16 and 64 items".
  const x = rows?.cols.find((c) => c.name === r.x);
  if (x?.levels && r.form !== "marks") read(...x.levels);
  else if (x?.v && x.type !== "date") for (const v of x.v) if (v !== null) out.add(v / 10 ** (x.dp ?? 0));
  return out;
}

export type LooseNumber = { field: "title" | "note" | "chance" | "tested" | "only" | "guide" | "stated"; n: number; /** The number and the word after it, as the text has them. */ words: string };

/**
 * What the line on how much was measured may count without a sentence: how many the graph shows, all its wholes together, and two other numbers of the
 * line added up ("30 samples: 16 top field, 14 river field", "13 samples, seven by the sea and six in town"). The engine wrote the line by the same rule (unproven, lib/graphs/asked-draw.ts).
 */
function counts(rows: PlotData, borneOut: readonly number[]): Set<number> {
  const col = (name: string) => rows.cols.find((c) => c.name === name), v = col("v")?.v ?? [], of = col("of");
  return new Set([
    rows.rows,
    v.filter((x) => x !== null).length,
    ...rows.cols.flatMap((c) => (c.levels ? [c.levels.length] : [])),
    new Set(col("at")?.v ?? []).size,
    ...(of?.v ? [of.v.reduce<number>((a, x) => a + (x ?? 0), 0) / 10 ** (of.dp ?? 0)] : []),
    ...borneOut.flatMap((a, i) => borneOut.slice(i + 1).map((b) => a + b)),
  ]);
}

/** Each number typed into the graph's words, or taken from the write-up without its sentence, that neither the graph nor one of these sentences bears out. */
export function looseNumbers(recipe: Recipe, rows?: PlotData, quotes: readonly string[] = []): LooseNumber[] {
  const said = new Set(quotes.flatMap(numbers)), of = [borne(recipe, rows, true), borne(recipe, rows, false)] as const;
  // "day 4" in a graph of Day 1 and Day 2 is no day of it, whatever else is 4.
  const levels = (rows?.cols ?? []).flatMap((c) => c.levels ?? []).map((l) => l.toLowerCase()), stems = new Set(levels.flatMap((l) => /^([a-z]+) \d+$/.exec(l)?.[1] ?? []));
  const noLevel = (text: string, at: number, figure: string) => {
    const w = /([a-z]+) $/i.exec(text.slice(0, at))?.[1]!.toLowerCase();
    return w !== undefined && stems.has(w) && !levels.includes(`${w} ${figure}`);
  };
  // A number of the write-up's that came without its sentence, as a limit does.
  const quoted = new Set(recipe.stated.flatMap((s) => numbers(s.quote)));
  const stated = recipe.stated.flatMap((s): LooseNumber[] => (s.quote.trim() ? [] : figures(s.text).slice(0, 1).flatMap((f) => (said.has(f.n) || quoted.has(f.n) ? [] : [{ field: "stated", n: f.n, words: s.text }]))));
  // A form that is a module of its own says what it vouches for, in the words a title would use: "week 26", "3 of 5".
  const own = formOf(recipe.form);
  if (own && rows) {
    const ties = new Ties(own.facts(new Graph(recipe, rows)), [...quotes, ...recipe.stated.map((s) => s.quote), ...Object.values(recipe.names)].join("\n"), recipe.table);
    return stated.concat(wordsOf(recipe).flatMap(([field, text]) => {
      // A number of the write-up's ("{S1}") has its own sentence, which the check reads by itself (recheck). A table's row there has no unit: that stands in its head.
      const words = fill(text.replace(/\{S\w+\}/g, " "), recipe), unborne = ties.tie(words).loose, loose = unborne.flatMap((t) => figures(t).slice(0, 1).map((f) => ({ field, n: f.n, words: t })));
      if (field !== "tested" || !loose.length) return loose;
      // "Seven" and "six" bear 13 out only where a sentence has them. Where none is with it, they are asked for too, so that quotesFor finds it.
      const spelt = unborne.filter((t) => !figures(t).length).flatMap((t) => written(t).slice(0, 1).map((w) => ({ field, n: w.v, words: t })));
      const lost = new Set([...loose, ...spelt].map((q) => q.n)), may = counts(rows, written(words).map((w) => w.v).filter((n) => !lost.has(n))), left = loose.filter((q) => !may.has(q.n));
      return left.length ? [...left, ...spelt] : [];
    }));
  }
  return stated.concat(wordsOf(recipe).flatMap(([field, text]) => {
    // "{F1}" is filled in by code.
    const bare = text.replace(/\{\w+\}/g, (m) => " ".repeat(m.length)), known = of[field === "title" || field === "note" || field === "chance" || field === "guide" ? 0 : 1];
    return figures(bare).flatMap((f) => ((known.has(f.n) || said.has(f.n)) && !noLevel(bare, f.at, f.text) ? [] : [{ field, n: f.n, words: /^\S*(?: [^\s{]+)?/.exec(text.slice(f.at))![0].replace(/[.,;:]+$/, "") }]));
  }));
}

/**
 * The sentences of the write-up that bear out the numbers in the graph's words, for the browser to send with a new graph
 * and to keep in `ask.quotes`. A number no sentence has is left for the person to look at (looseNumbers).
 */
export function quotesFor(recipe: Recipe, rows: PlotData | undefined, writeUp: string): string[] {
  const loose = looseNumbers(recipe, rows);
  if (!loose.length) return [];
  const all = writeUp.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim().slice(0, QUOTES.chars)).filter(Boolean).map((s) => ({ s, has: new Set(numbers(s)) }));
  // "30 seconds apart" is borne out by the sentence with "30 seconds" in it, where there is one: "starting at 21:30" only has the figure.
  const holds = (q: LooseNumber) => { const some = all.filter((a) => a.has.has(q.n)), same = some.filter((a) => a.s.includes(q.words)); return new Set((same.length ? same : some).map((a) => a.s)); };
  let left = loose.map(holds);
  const out: string[] = [];
  while (out.length < QUOTES.most) {
    const best = all.map(({ s }) => ({ s, k: left.filter((l) => l.has(s)).length })).reduce((a, b) => (b.k > a.k ? b : a), { s: "", k: 0 });
    if (!best.k) break;
    out.push(best.s);
    left = left.filter((l) => !l.has(best.s));
  }
  return out;
}
