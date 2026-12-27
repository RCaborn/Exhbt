import { layout, speak } from "@/components/graphs/draw";
import { figure } from "@/components/graphs/draw/figure";
import { sketch } from "@/components/graphs/draw/sketch";
import { isProtected, type Chart } from "./exhbt/charts";
import type { ExhbtDoc, SectionOf } from "./exhbt/blocks";
import { GraphAskSchema, isSaid, plainLeft, readRecipe, recipesIn, rightMark, rowsFileOf, withoutRecipe, type GraphAsk } from "./graph-recipe";
import { less } from "./graph-as-read";
import { heldBack } from "./graph-values";
import { looseNumbers } from "./graph-words";
import { markOf, protectedTwin, twinOf } from "./graph-twin";
import { formOf } from "./graphs/forms";
import { PLOT_LIMITS, PlotDataSchema, RecipeSchema, type PlotData, type Recipe } from "./graphs/recipe";
import { recheck } from "./graphs/recheck";
import { sameJson, stableJson } from "./json";

/**
 * What the server does with a graph recipe before it is kept (decision 0046). The browser sends a recipe and its
 * rows, and neither is taken on trust: the shape, the sizes and the text are checked, every number is worked out
 * again from the rows, and the tile's drawing and the plain twin are made here. Pure, so the stores and the tests
 * share it. lib/graph-store.ts adds the storage.
 */

/** The most a recipe may hold. The largest real one is 2.6 KB without its rows. */
export const RECIPE_LIMITS = {
  /** Characters of JSON, rows left out. */
  recipeChars: 12_000,
  /** Characters of JSON in rows kept inside the project. Wider or longer rows go to a file. */
  inlineChars: 30_000,
  /** Any one piece of text. */
  textChars: 400,
  /** Decimal places a column may keep. */
  places: 24,
} as const;

export type GraphChecked = {
  ok: true;
  /** As sent, with the server's own sketch, only the columns it uses, and no rows. */
  recipe: Recipe;
  /** The rows, or none for a graph of a few stated numbers. */
  rows?: PlotData;
  /** Whether the rows have to go in a file. */
  long: boolean;
  chart: Chart;
  /** Words on the graph with a number that could be true and that nothing sent with it proves: for the person to look at (GraphAsk.marked). */
  look: string[];
};
export type GraphRefused = { ok: false; why: string };
const no = (why: string): GraphRefused => ({ ok: false, why });

/** Characters nothing honest needs: controls, marks that turn text round or hide in it, and half a character. */
const HOSTILE = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u061c\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\uffff]/;
const bad = (s: string) => HOSTILE.test(s) || !s.isWellFormed();

/**
 * The largest number a graph holds. A column keeps its values in units of its last decimal place, so an error that shrinks from 0.2 to a millionth of a billionth
 * is stored as numbers past what a whole number holds exactly. They are drawn as the file has them; what is further off than this comes from no file.
 */
const MOST = 1e30;

/** The first thing wrong with any text or number in `v`, however deep, or null. */
function wrongIn(v: unknown, depth = 0): string | null {
  if (typeof v === "string") return bad(v) ? "It holds characters that can't be shown." : v.length > RECIPE_LIMITS.textChars ? "One of its texts is too long." : null;
  if (typeof v === "number") return Math.abs(v) <= MOST ? null : "One of its numbers can't be drawn.";
  if (!v || typeof v !== "object") return null;
  if (depth > 6) return "It isn't in the right shape.";
  for (const [k, q] of Object.entries(v)) {
    const wrong = (Array.isArray(v) ? null : k === "__proto__" ? "It isn't in the right shape." : wrongIn(k)) ?? wrongIn(q, depth + 1);
    if (wrong) return wrong;
  }
  return null;
}

/** The first field in `v` that the schema doesn't know, by its path, unless one of the stored recipes `had` holds the same thing in the same place. */
function unknownIn(v: unknown, read: unknown, had: readonly unknown[], path = ""): string | null {
  if (!v || typeof v !== "object") return null;
  for (const [k, q] of Object.entries(v)) {
    if (q === undefined) continue;
    const at = `${path}${k}`, own = (o: unknown) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined);
    if (own(read) === undefined) {
      if (!had.some((h) => own(h) !== undefined && sameJson(own(h), q))) return at;
    } else {
      const deeper = unknownIn(q, own(read), had.map(own), `${at}.`);
      if (deeper) return deeper;
    }
  }
  return null;
}

/** The columns the recipe names, by themselves or in a slice. A column nothing draws would be the person's data on show for no reason. */
function onlyUsed(recipe: Recipe, rows: PlotData): PlotData {
  const said: string[] = [];
  const read = (v: unknown) => {
    if (typeof v === "string") said.push(v.toLowerCase());
    else if (v && typeof v === "object") Object.values(v).forEach(read);
  };
  read({ ...recipe, data: 0, names: 0, misses: 0, notes: 0, title: 0, note: 0, tested: 0, chance: 0, stated: 0, from: 0, sketch: 0 });
  const cols = rows.cols.filter((c) => c.type === "label" || said.some((s) => s === c.name.toLowerCase() || (/[=<>]/.test(s) && s.includes(c.name.toLowerCase()))));
  if (cols.length === rows.cols.length) return rows;
  const less = { ...rows, cols }, still = recheck(recipe, less);
  return still.ok && !still.unread.length ? less : rows;
}

/**
 * Checks a recipe and its rows. `rows` is needed when they aren't inside the recipe: an answer from the engine
 * (Outcome.graph), or a recipe whose rows are in a file.
 *
 * `quotes` are the sentences of the write-up the graph's words were made from (quotesFor, lib/graph-words.ts). A
 * number typed into the words that nothing in the graph and no sentence has is named in `look`, and with `strict` the
 * graph is refused. `had` is the recipes as they are stored, for a field that a later release wrote and this copy
 * doesn't know: it may stay as it is, and no other such field gets in.
 */
export function checkGraph(raw: unknown, rowsRaw?: unknown, { quotes, strict = false, had = [] }: { quotes?: readonly string[]; strict?: boolean; had?: readonly unknown[] } = {}): GraphChecked | GraphRefused {
  try {
    const recipe = readRecipe(raw);
    if (!recipe) return no("The graph isn't in the right shape.");
    const { data, sketch: _drawn, ...bare } = recipe;
    void _drawn;
    // The mark of the rows as they were read is code's own, and takes none of the room for words.
    if (JSON.stringify({ ...bare, asRead: undefined }).length > RECIPE_LIMITS.recipeChars) return no("The graph holds too much text.");
    const rows = rowsRaw ?? (data && "in" in data ? data.in : undefined);
    const wrong = wrongIn(bare) ?? wrongIn(rows);
    if (wrong) return no(wrong);
    const odd = unknownIn(bare, RecipeSchema.parse(bare), had) ?? (rows === undefined ? null : unknownIn(rows, PlotDataSchema.safeParse(rows).data ?? rows, []));
    if (odd) return no(`The graph holds something nobody here knows: ${odd.slice(0, 60)}.`);
    if (rows !== undefined && new TextEncoder().encode(JSON.stringify(rows)).length > PLOT_LIMITS.fileBytes) return no("The graph has too many rows to keep.");

    const read = recheck(bare, rows);
    if (!read.ok) return no(read.why);
    const kept = read.graph.data;
    // The rows settle every number unless they were cut down from a longer file, which only happens past what a project holds.
    const cut = bare.thin && bare.thin.of > bare.thin.shown;
    if (bare.thin && (!kept || bare.thin.shown !== kept.rows || (cut && kept.rows <= PLOT_LIMITS.inlineRows))) return no("The graph says it was cut down, and its rows don't agree.");
    if (read.unread.length && !cut) return no(`The rows can't settle ${read.unread.join(", ")}.`);
    if (kept?.cols.some((c) => c.dp !== undefined && (c.dp < 0 || c.dp > RECIPE_LIMITS.places))) return no("A column has too many decimal places.");

    const loose = looseNumbers(bare, kept, quotes);
    if (strict && loose.length) return no(`Nothing in the write-up or the rows has ${[...new Set(loose.map((q) => q.words))].join(", ")}.`);

    // A fact the check let go of (a smallest value nothing refers to) isn't kept either.
    const facts = new Set(read.graph.recipe.facts.map((f) => f.id));
    if (facts.size < bare.facts.length) bare.facts = bare.facts.filter((f) => facts.has(f.id));
    const own = formOf(bare.form);
    // Each column of a form that is a module of its own is a part it reads by name, whether or not the recipe says so.
    const used = kept && bare.form !== "few" ? (own ? kept : onlyUsed(bare, kept)) : undefined;
    // Columns nothing draws are let go of here, which nobody did by hand.
    if (bare.asRead !== undefined && kept && used && used !== kept) bare.asRead = less(bare.asRead, kept, used);
    const graph = { recipe: { ...read.graph.recipe, data: undefined }, data: used };
    // Rows can pass every check and still leave nowhere to stand a mark.
    if (/="[^"]*(?:NaN|Infinity)/.test(layout(graph, 320).svg)) return no("The graph can't be drawn.");
    // A form draws a wide page by other rules than a narrow one, and its words are its own: all of it is tried before it is kept.
    if (own) {
      if (/="[^"]*(?:NaN|Infinity)/.test(layout(graph, 680).svg)) return no("The graph can't be drawn.");
      figure(graph, [680], { id: "c" });
      speak(graph);
    }
    return {
      ok: true,
      recipe: { ...bare, sketch: sketch(graph) },
      ...(used ? { rows: used } : {}),
      long: !!used && (used.rows > PLOT_LIMITS.inlineRows || JSON.stringify(used).length > RECIPE_LIMITS.inlineChars),
      chart: twinOf(bare, used),
      look: [...new Set([...read.look, ...loose.map((q) => q.words)])],
    };
  } catch (e) {
    // Anything the drawing trips over is refused here, and never reaches a page.
    console.error("graph refused", (e as Error).message);
    return no("The graph can't be drawn.");
  }
}

/** The checked recipe with its rows, or with where they are. */
export const recipeKept = (g: GraphChecked, data: Recipe["data"]): Recipe => (data ? { ...g.recipe, data } : g.recipe);
/** A graph section holding this recipe, its plain chart and that chart's mark. `data` says where the rows are. Nobody is asked about it: that is newGraphSection. */
export const graphSection = (id: string, g: GraphChecked, data: Recipe["data"]): SectionOf<"graph"> => ({
  id,
  kind: "graph",
  chart: g.chart,
  recipe: recipeKept(g, data),
  twin: markOf(g.chart),
});
/** The same for a graph nobody has said is right yet, with what the page asks about it and the other graph of its pair. */
export const newGraphSection = (id: string, g: GraphChecked, data: Recipe["data"], more: { other?: Recipe; ask?: GraphAsk } = {}): SectionOf<"graph"> => ({
  ...graphSection(id, g, data),
  ...(more.other ? { other: more.other } : {}),
  said: "",
  ask: more.other ? askOf(more.ask, g.look) : withoutToldOther(askOf(more.ask, g.look)),
});
/** With no other graph there is nothing to say of one. */
const withoutToldOther = (ask: GraphAsk): GraphAsk => (ask.toldOther ? (Object.fromEntries(Object.entries(ask).filter(([k]) => k !== "toldOther")) as GraphAsk) : ask);
/** What the page asks, with these words added to the ones to look at. Anything that isn't in the right shape, or holds hidden characters, is left out. */
export function askOf(ask: unknown, look: readonly string[] = []): GraphAsk {
  const own = GraphAskSchema.safeParse(ask), kept: GraphAsk = own.success && !wrongIn(own.data) ? own.data : { questions: [], marked: [] };
  return { ...kept, marked: [...new Set([...kept.marked, ...look.map((t) => t.slice(0, 120))])].slice(0, 12) };
}

/** The recipe without the drawing the server adds, for asking whether two are the same. */
const bareJson = (r: Recipe) => stableJson({ ...r, sketch: undefined });

/**
 * The doc with no recipe on a graph whose numbers are protected, and none of its figures in the title code wrote.
 * The other graph of the pair, the questions, the marked words and the sentences behind them go with it.
 * Both stores do this first, before anything else is asked of a recipe.
 */
export function protectGraphs(doc: ExhbtDoc): ExhbtDoc {
  const at = (s: ExhbtDoc["sections"][number]) => s.kind === "graph" && !!(s.recipe || s.twin || s.other || s.ask || s.said !== undefined) && isProtected(s.chart);
  if (!doc.sections.some(at)) return doc;
  return { ...doc, sections: doc.sections.map((s) => (s.kind === "graph" && at(s) ? plainLeft(s, s.recipe ? protectedTwin(s.chart, s.recipe) : s.chart) : s)) };
}

/**
 * The doc with every graph recipe checked, for the one place each store writes a doc. Saving is never blocked: a
 * recipe that doesn't hold up is taken out, its plain chart stays, and the rest of the save goes through.
 *
 *  - numbers protected: the recipe goes, so nothing of the rows is kept (protectGraphs);
 *  - the recipe lost before anyone said the graph is right: its plain chart waits for the same yes (plainLeft);
 *  - the plain chart changed by hand since it was made (its mark no longer fits): the person's chart wins;
 *  - the same recipe as the one stored: the stored graph is kept, with nothing worked out again, so an autosave
 *    costs nothing;
 *  - otherwise checked against its rows, with the twin and the sketch made again.
 *
 * The other graph of the pair is checked the same way and under the same limits, and goes by itself if it fails.
 * The person's yes is kept as it was sent. A graph that comes with none is one nobody has said is right, unless the
 * stored project holds a graph that says the same thing: then what that one has stands, and one kept before the
 * question existed goes on counting as said.
 * A yes is taken off a graph that holds a value that can't be, or whose own sums don't agree (lib/graph-values.ts).
 *
 * `rowsOf` reads a stored rows file, or answers null when it isn't this project's.
 */
export async function checkGraphs(
  doc: ExhbtDoc,
  stored: ExhbtDoc | null | undefined,
  rowsOf: (fileId: string) => Promise<unknown>,
): Promise<ExhbtDoc> {
  doc = protectGraphs(doc);
  const looksAt = (s: SectionOf<"graph">) => !!(s.recipe || s.twin || s.said === "");
  if (!doc.sections.some((s) => s.kind === "graph" && looksAt(s))) return doc;
  const before = (stored?.sections ?? []).flatMap((s) => (s.kind === "graph" && s.recipe ? [s] : []));
  const kept = new Map(before.flatMap((s) => recipesIn(s).flatMap((r) => (r.sketch ? [[bareJson(r), r] as const] : []))));
  /** The recipe checked, with its rows where they were, or null. */
  const check = async (r: Recipe, quotes?: readonly string[]) => {
    const file = rowsFileOf(r), rows = file ? await rowsOf(file) : undefined;
    // Numbers in the words that nothing proves are for the person to look at: a save never loses a graph over one.
    const g: GraphChecked | GraphRefused = file && !rows ? no("The graph's rows aren't there.") : checkGraph(r, rows, { quotes, had: before.flatMap(recipesIn) });
    // Rows sent inside the project stay there or go: only lib/graph-store.ts writes a file.
    if (g.ok && (file || !g.long)) return { g, data: file && r.data && "file" in r.data ? { ...r.data, rows: g.rows?.rows ?? 0 } : g.rows && { in: g.rows } };
    console.error("graph recipe not kept", g.ok ? "its rows belong in a file" : g.why);
    return null;
  };
  /** The yes a graph that was sent with none has: what the stored graph that says the same thing has, or nobody's. */
  const saidOf = (r: Recipe) => {
    const mark = rightMark(r), alike = before.find((b) => rightMark(b.recipe!) === mark);
    return alike ? alike.said : "";
  };
  const had = new Map((stored?.sections ?? []).flatMap((s) => (s.kind === "graph" && s.recipe?.sketch && s.twin ? [[bareJson(s.recipe), s] as const] : [])));
  const sections = await Promise.all(
    doc.sections.map(async (s) => {
      if (s.kind !== "graph" || !looksAt(s)) return s;
      if (!s.recipe) return plainLeft(s);
      if (s.twin && s.twin !== markOf(s.chart)) return withoutRecipe(s);
      const same = had.get(bareJson(s.recipe)), fresh = same ? null : await check(s.recipe, s.ask?.quotes);
      if (!same && !fresh) {
        // The chart of a graph they had said is right is right still.
        const known = before.some((b) => isSaid(b) && sameJson(b.chart, s.chart));
        return known ? withoutRecipe(s) : plainLeft({ ...s, said: s.said ?? saidOf(s.recipe) });
      }
      const base = same ?? graphSection(s.id, fresh!.g, fresh!.data);
      const known = s.other && kept.get(bareJson(s.other)), pair = !s.other || known ? null : await check(s.other, s.ask?.quotes), other = known ?? (pair && recipeKept(pair.g, pair.data));
      const said = s.said ?? saidOf(base.recipe!);
      const ask = s.ask || fresh?.g.look.length ? askOf(s.ask, fresh?.g.look) : same?.ask;
      // The picture it was read from stays with it (decision 0058): it says nothing, and only its owner is ever sent it.
      const out = { id: s.id, kind: "graph" as const, chart: base.chart, recipe: base.recipe, twin: base.twin, ...(other ? { other } : {}), ...(said === undefined ? {} : { said }), ...(ask ? { ask } : {}), ...(s.mine ? { mine: s.mine } : {}) };
      // A yes that is new is only for a graph that can be so. The editor holds the button back, and a request from anywhere else is held to the same.
      if (!isSaid(out) || (same && isSaid(same))) return out;
      const file = rowsFileOf(out.recipe), rows = fresh ? fresh.g.rows : file ? ((await rowsOf(file)) as PlotData | null) : out.recipe?.data && "in" in out.recipe.data ? out.recipe.data.in : undefined;
      return rows && heldBack(out.recipe!, rows) ? { ...out, said: "" } : out;
    }),
  );
  return { ...doc, sections };
}
