import { z } from "zod";
import { RecipeSchema, type Recipe } from "./graphs/recipe";
import { unnamed } from "./graphs/source";
import { stableJson } from "./json";
import type { Sketch } from "@/components/graphs/draw/sketch";

/**
 * A graph recipe as a project keeps it (decision 0046, "How one is kept"). Pure and small: lib/exhbt/blocks.ts
 * reads every stored project through this, in the browser too.
 */

type Obj = Record<string, unknown>;
const isObject = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * The recipe, or nothing when this copy of the code can't read it, so the plain `chart` beside it draws. The
 * object itself comes back, never the parsed copy: a field a later release added is still there after a save.
 */
export const readRecipe = (v: unknown): Recipe | undefined => (isObject(v) && RecipeSchema.safeParse(v).success ? (v as Recipe) : undefined);

/* ---------------- The pair, the questions and the person's yes ---------------- */

const line = (most: number) => z.string().max(most);
/** What the page asks when it asks whether a graph is right. The owner's alone, like the other graph of the pair and the yes. */
export const GraphAskSchema = z.object({
  /** The questions still open, in plain words. */
  questions: z.array(line(300)).max(3),
  /** The one of them that matters most. */
  first: line(300).optional(),
  /** Words on the graph to look at: nobody could bear them out, or they were put right on the way. */
  marked: z.array(line(120)).max(12),
  /** The sentences of the write-up that bear out the numbers typed into the graph's words (quotesFor, lib/graph-words.ts). */
  quotes: z.array(line(400)).max(12).optional(),
  /** What the engine says to the person alone about the graph on show: a number of theirs that gave way, why readers aren't offered "Could it be luck?". Read before the yes. */
  told: z.array(line(400)).max(4).optional(),
  /** The same about the other graph of the pair, for when it is on show. */
  toldOther: z.array(line(400)).max(4).optional(),
});
export type GraphAsk = z.infer<typeof GraphAskSchema>;

/** What a graph section keeps beside its plain chart. */
export type GraphExtras = { recipe?: Recipe; twin?: string; other?: Recipe; said?: string; ask?: GraphAsk; /** The student's own picture it was read from (decision 0058). */ mine?: object };
const EXTRAS = ["recipe", "twin", "other", "said", "ask"] as const;
/** The ones no visitor is ever sent. */
const OWN = ["other", "said", "ask", "mine"] as const;
const without = <T extends object>(section: T, keys: readonly string[]): T => (keys.some((k) => k in section) ? (Object.fromEntries(Object.entries(section).filter(([k]) => !keys.includes(k))) as T) : section);

/** A graph section as it was before recipes: its plain chart alone. The other graph, the yes, the questions and the marked words go too. */
export const withoutRecipe = <T extends GraphExtras>(section: T): T => without(section, EXTRAS);
/** A graph's recipe without the name of the person's file, which one published before 26 December 2026 still holds. The same object comes back when there is none. */
const nameless = (recipe: Recipe): Recipe => {
  const from = unnamed(recipe.from);
  return from.file === recipe.from.file ? recipe : { ...recipe, from };
};
/** A graph section without what is the owner's alone. The same object comes back when there is none of it. */
export function withoutOwn<T extends GraphExtras>(section: T): T {
  const s = without(section, OWN), recipe = s.recipe && nameless(luckForReaders(s.recipe));
  return recipe === s.recipe ? s : { ...s, recipe };
}

/** A graph section without the student's own picture it was read from (decision 0058), which no visitor is ever sent. The plain chart may keep it in the working copy, so this is asked apart from the recipe. */
export const withoutMine = <T extends object>(section: T): T => without(section, ["mine"]);

/** A graph section without the other graph of its pair. */
export const withoutOther = <T extends GraphExtras>(section: T): T => without(section, ["other"]);

/** A short mark of any data: the same for the same data, whatever order its keys come back in. */
export function hashOf(v: unknown): string {
  const s = stableJson(v);
  let a = 5381, b = 52711;
  for (let i = 0; i < s.length; i++) {
    a = (a * 33) ^ s.charCodeAt(i);
    b = (b * 31) ^ s.charCodeAt(i);
  }
  return `${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}

/** Looks and housekeeping: a change to one of these alone doesn't change what the graph says. Whether readers may ask "Could it be luck?" is a yes of its own (decision 0057). */
const LOOKS = { luck: undefined, sketch: undefined, origin: undefined, misses: undefined, strong: undefined, strongs: undefined, flip: undefined, log: undefined, window: undefined };
/** The mark of what a graph says: its numbers, its rows and its words. */
export const rightMark = (recipe: Recipe): string => hashOf({ ...recipe, ...LOOKS });

/**
 * Whether the person has said this graph is right. `said` is the mark of the graph they said it about, so a change to the
 * numbers, the rows or the words takes the yes away by itself, and putting the change back brings it back. A graph with no
 * `said` was kept before the question was asked, and counts as said. So does a plain chart, unless it is what is left of a
 * graph that was waiting: that keeps the empty `said`.
 */
export const isSaid = (s: GraphExtras): boolean => s.said === undefined || (s.recipe ? s.said === rightMark(s.recipe) : s.said !== "");
/** The section with the person's yes to the graph it shows now. A plain chart needs no mark of it. */
export const sayRight = <T extends GraphExtras>(section: T): T => (section.recipe ? { ...section, said: rightMark(section.recipe) } : withoutRecipe(section));
/** The section with the other graph of the pair on show, and the one that was on show kept as the other. The plain chart follows when the project is saved. */
export const swapPair = <T extends GraphExtras>(section: T): T =>
  section.recipe && section.other ? { ...section, recipe: section.other, other: section.recipe, said: section.said ?? rightMark(section.recipe), ...(section.ask ? { ask: toldSwapped(section.ask) } : {}) } : section;
/** What the person is told goes with its graph. */
function toldSwapped({ told, toldOther, ...ask }: GraphAsk): GraphAsk {
  return { ...ask, ...(toldOther?.length ? { told: toldOther } : {}), ...(told?.length ? { toldOther: told } : {}) };
}
/**
 * What the person is told about the graph in front of them, for as long as they haven't said it's right. It is about the graph as it was made,
 * so it goes once they change a row by hand: "so the title says that" isn't true of a title that the new rows have rewritten. A line about
 * the title also goes once the title they are reading (`title`, as it reads) no longer has the number the line says it has.
 */
export const toldNow = (ask: GraphAsk | undefined, waiting: boolean, byHand: boolean, title?: string): string[] =>
  waiting && !byHand ? [...new Set(ask?.told ?? [])].filter((t) => title === undefined || titleBears(t, title)) : [];

/**
 * The engine's lines about a number of the title that gave way to the file's end the same way (byTheFile and byTheGap, lib/graphs/asked-draw.ts):
 * "Your file gives 1,153 ms, so the title says that. Check which is right." The engine gives them no kind, so this reads its words; e2e/graph-told-shown.spec.ts
 * holds the two together.
 */
const TITLE_SAYS = /^([\s\S]*), so the title says that\b/;
/** And one about a number of the title that only the write-up has: "The title says 25.1 s. That is in your write-up, and this graph doesn't show it." (eye.ts) */
const NOT_SHOWN = /^The title says ([\s\S]*?)\. That is in your write-up, and this graph doesn\u2019t show it\./;
const figures = (s: string): string[] => (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, ""));
/** Whether a line is about the title: every picture of a pair stands under the one title, so such a line is true of each of them. */
export const aboutTitle = (told: string): boolean => TITLE_SAYS.test(told);
/** Whether a title, as it reads, still has the number a line says it has. A line that says nothing of the title is true of any title. */
export function titleBears(told: string, title: string): boolean {
  const n = figures((TITLE_SAYS.exec(told) ?? NOT_SHOWN.exec(told))?.[1] ?? "").at(-1);
  return n === undefined || figures(title).includes(n);
}
/** A graph's stored words as they read: each "{F1}" is the number tied there. */
export const asItReads = (stored: string, r: Pick<Recipe, "facts" | "stated">): string =>
  stored.replace(/\{([FSN]\d+)\}/g, (_, id: string) => {
    const q = [...r.facts, ...r.stated].find((f) => f.id === id);
    return q ? (q.say ?? q.text) : "";
  });

/** The mark of a plain chart, whether or not its numbers are protected: protecting one says nothing about whether it is right. */
const plainMark = (chart: object): string => hashOf({ ...chart, protect: undefined });
/**
 * A graph section that has lost its recipe: the plain chart alone. If nobody had said the graph is right, the chart waits for
 * the same yes (`said` is empty) until they give it, or change the chart by hand, which `twin` shows.
 */
export function plainLeft<C extends object, T extends GraphExtras & { chart: C }>(s: T, chart: C = s.chart): T {
  const bare = { ...withoutRecipe(s), chart };
  return isSaid(s) || (!s.recipe && s.twin && s.twin !== plainMark(s.chart)) ? bare : { ...bare, twin: plainMark(chart), said: "" };
}
/** The section with the plain chart as the person has just typed it. Theirs is the last word, so a chart that waited waits no more; protecting its numbers changes nothing it says. */
export const retyped = <C extends object, T extends GraphExtras & { chart: C }>(s: T, chart: C): T => (plainMark(chart) === plainMark(s.chart) ? { ...s, chart } : { ...withoutRecipe(s), chart });

/** The recipes a graph section holds: the one it shows, and the other of the pair. */
export const recipesIn = (section: GraphExtras): Recipe[] => [section.recipe, section.other].filter((r): r is Recipe => !!r);

/** The stored file a recipe's rows are in, when there are too many to keep inside the project. */
export function rowsFileOf(recipe: unknown): string | null {
  const data = isObject(recipe) ? recipe.data : undefined;
  return isObject(data) && !("in" in data) && typeof data.file === "string" && data.file ? data.file : null;
}

/**
 * Whether readers may ask "Could it be luck?" under this graph: the deals allow it and the person has said that every row
 * stands by itself (decision 0057). The engine's own word for it is `forReaders` in lib/graphs/luck.ts, whose sums a page
 * loads only on a press, so it isn't called from here, where every page would carry them. A test holds the two together.
 */
export const luckOffered = (recipe?: Pick<Recipe, "luck">): boolean => recipe?.luck?.shown === true && recipe.luck.apart === true;
/** The recipe as anyone but its owner may have it: with no trace of the question where readers can't ask it. The same object comes back when there is nothing to leave out. */
export function luckForReaders<R extends Pick<Recipe, "luck">>(recipe: R): R {
  if (!("luck" in recipe) || luckOffered(recipe)) return recipe;
  const { luck: _own, ...rest } = recipe;
  void _own;
  return rest as R;
}

/**
 * The recipe as the live page keeps it. The checks it failed on the way and the sentences it was read against
 * are the person's own business: nothing draws them, so nobody else is sent them. Nor is "Could it be luck?" until they
 * have let readers ask it, nor what their file is called: people name one after themselves, or put a candidate number in it.
 */
export function publicRecipe(recipe: Recipe): Recipe {
  return { ...luckForReaders(recipe), from: unnamed(recipe.from), misses: [], stated: recipe.stated.map((s) => ({ ...s, quote: "" })) };
}

/** The tile's small drawing, as the server stored it (lib/graph-check.ts works it out when a project is saved). Null when there isn't one. */
export function sketchOf(section: { chart: { protect?: unknown } | object; recipe?: Recipe }): Sketch | null {
  if ("protect" in section.chart && section.chart.protect) return null;
  const s = readRecipe(section.recipe)?.sketch;
  // Path data and nothing else: it is written into the page's SVG as it is.
  return s && [s.soft, s.strong, s.quiet, s.guide].every((d) => /^[MLHVCSQTAZmlhvcsqtaz\d\s.,-]*$/.test(d)) ? s : null;
}

/**
 * Whether a doc sent by the page is too long to be read. Its words get the 60,000 characters they always had. A
 * graph's recipe and rows have limits of their own (lib/graph-check.ts), so they are counted apart, with a ceiling
 * for all of it: a project of two graphs at their largest fits, each with the other graph of its pair.
 */
export const docTooLong = (raw: unknown): boolean => {
  const chars = (...left: string[]) => JSON.stringify(raw ?? null, (key, v) => (left.includes(key) ? undefined : v)).length;
  return chars() > 290_000 || chars("other") > 200_000 || chars("recipe", "other", "ask") > 60_000;
};
