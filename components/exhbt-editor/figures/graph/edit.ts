import { conditions, match } from "@/components/graphs/draw/slice";
import { layout, type Checked } from "@/components/graphs/draw";
import { Graph } from "@/components/graphs/draw/scene";
import { date, number, plural, unit as withUnit } from "@/components/graphs/draw/text";
import { partName, rowsCalled } from "@/components/graphs/called";
import { slicer } from "@/components/graphs/numbers";
import type { SectionOf } from "@/lib/exhbt/blocks";
import { askOf, checkGraph, recipeKept } from "@/lib/graph-check";
import { looseNumbers } from "@/lib/graph-words";
import { readCell, wantsCell } from "@/lib/graph-cells";
import { rowsFileOf } from "@/lib/graph-recipe";
import { markOf } from "@/lib/graph-twin";
import { cantIn, counts, refusal, rowFault, rowNote, unsettled } from "@/lib/graph-values";
import { formOf, read } from "@/lib/graphs/forms";
import { columnName, namedFacts } from "@/lib/graphs/forms/names";
import type { MoreForm } from "@/lib/graphs/limits";
import { saidCant } from "@/lib/graphs/cant";
import { luckAgain } from "@/lib/graphs/luck-again";
import { dealt, handOf, rare } from "@/lib/graphs/luck";
import { askAgain } from "@/lib/graphs/luck-told";
import { editedAgain, recounted } from "@/lib/graphs/recount";
import { asWritten } from "@/lib/graphs/retell";
import { stillChance } from "@/lib/graphs/still-chance";
import { stats } from "@/lib/graphs/num";
import { isForm, PLOT_LIMITS, type Fact, type PlotData, type Recipe, type Source, type Stated } from "@/lib/graphs/recipe";
import { kinOf, named, renamedIn } from "./names";
import { printed, wordsOf as wordsIn } from "./words";

/*
 * Every change a person can make to a graph drawn from their own rows, as one function each (decision 0046). None of
 * them writes a drawing: a change gives a new recipe or new rows, `remade` puts it through the same check the server
 * makes when the project is saved, and only what passes reaches the project. The server takes a recipe that fails out
 * without a word, so a change it would refuse has to be refused here, where the person can see why. Pure: no page.
 */

/*
 * The newer forms are each a module of their own (lib/graphs/forms), and say for themselves what their numbers are and
 * how their rows read. Their code has to be here first: GraphBody.tsx waits for it (components/graphs/form-code.ts).
 */

type PlotColumn = PlotData["cols"][number];
export type GraphSection = SectionOf<"graph">;
/** `told` is what the change did besides what was asked, in a sentence or two: the title gave way, or a row is off the graph. */
export type Made = { ok: true; section: GraphSection; told?: string } | { ok: false; why: string };

/** The rows kept inside the project, or none when they are in a file or there are none. */
export const rowsOf = (r?: Recipe): PlotData | undefined => (r?.data && "in" in r.data ? r.data.in : undefined);
const colOf = (d: PlotData | undefined, n?: string) => d?.cols.find((c) => c.name === n);
/** The recipe without some of its fields. */
export const lessOf = (r: Recipe, keys: readonly (keyof Recipe)[]): Recipe => Object.fromEntries(Object.entries(r).filter(([k]) => !(keys as readonly string[]).includes(k))) as Recipe;
const nameOf = (r: Recipe, n = "") => r.names[n]?.trim() || n;
/** Whether the graph is in one of the newer forms. */
const isOwn = (r: Recipe): boolean => !isForm(r.form);
/** The columns a person reads and types in, with the name each goes by. A newer form can have two of one name, the act and its short name, and they are told apart. */
export const gridCols = (r: Recipe, rows: PlotData): { col: PlotColumn; name: string }[] => {
  const seen = new Set<string>(), G = isOwn(r) ? new Graph(r, rows) : null;
  return rows.cols.flatMap((col) => {
    // A column with no name of the file's is the form's own to keep, a place on the map or the like. The rest go by the engine's word for them.
    const said = G ? partName(r, col.name) && (columnName(G, col.name) || partName(r, col.name)) : nameOf(r, col.name);
    if (col.type === "other" || said === null) return [];
    const name = !isOwn(r) ? said : seen.has(upper(said)) ? `${upper(said)}, second column` : upper(said);
    seen.add(name);
    return [{ col, name }];
  });
};

/* ---------------- Checked, and put back in the project ---------------- */

/** What the check says, in words for the person whose graph it is. */
function plainly(why: string): string {
  if (/^Nothing in the graph is called|row that isn't there/.test(why)) return "The words are about a row that would go. Change them under Words first, and then take the row out.";
  if (/doesn't suit|no name|doesn't have a value|share a name/.test(why)) return "These numbers can't be drawn as this graph.";
  if (/rows don't give|prints as|can't settle|doesn't hold|said of rows|past every row|says .*write-up says/.test(why)) return "A number in the words can't be worked out from these rows.";
  if (/too much text|too long/.test(why)) return "That's too long for a graph.";
  if (/too many rows/.test(why)) return "That's more rows than a graph keeps.";
  if (/characters that can't be shown/.test(why)) return "That has a character that can't be shown.";
  if (/isn't a number this graph gives/.test(why)) return "The words use a number these rows no longer give. Change the words first, then the row.";
  if (/hang from one of its own/.test(why)) return "A branch can't hang from itself or from a branch under it. Choose another branch for it.";
  if (/too many columns/.test(why)) return "That's more columns than a graph keeps.";
  return "The graph can't be drawn from the numbers this leaves, so nothing was changed. Look for a gap in the row, or start another graph from your file.";
}

/**
 * The section with this recipe and these rows, its plain chart and that chart's mark, or why not. `rows` is given for a
 * graph whose rows are in a file; they stay there unless they are the ones changed (`fresh`).
 */
export function remade(s: GraphSection, recipe: Recipe, rows: PlotData | undefined = rowsOf(recipe), fresh = false): Made {
  const { data, ...bare } = recipe, g = checkGraph(bare, rows, { quotes: s.ask?.quotes, had: [s.recipe, s.other] });
  if (!g.ok) return { ok: false, why: plainly(g.why) };
  const file = rowsFileOf(recipe);
  if (!file && g.long) return { ok: false, why: "That's more rows than a project keeps. Put them in a file and use that." };
  if (file && fresh) return { ok: false, why: "These rows are kept in a file. Change the file and use it again." };
  const next = recipeKept(g, file ? data : g.rows && { in: g.rows });
  // Words that were marked because nothing bore them out are marked for as long as that is so. The rest stay.
  const had = s.recipe ? looseNumbers(s.recipe, rowsOf(s.recipe) ?? rows, s.ask?.quotes).map((q) => q.words) : [], now = new Set(g.look);
  const ask = s.ask && { ...s.ask, marked: s.ask.marked.filter((w) => !had.includes(w) || now.has(w)) };
  return { ok: true, section: { ...s, chart: g.chart, recipe: next, twin: markOf(g.chart), ...(ask || g.look.length ? { ask: askOf(ask, g.look) } : {}) } };
}

/* ---------------- What it stands on ---------------- */

export type Stand = {
  id: string;
  /** The number as it prints on the graph. */
  text: string;
  /** What it is, in a few words. */
  what: string;
  /** Where it was copied from: "Table 2 in report.md, row 3%", or the sentence itself. */
  from: string;
  /** The sentence, when that is where it is from. */
  quoted?: boolean;
  /** Nothing the person gave has it. */
  lost?: boolean;
  /** Whether the words or the marked point say it. The rest are only drawn. */
  said: boolean;
};

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "Table 1 in report.md", "Sheet1 in results.xlsx", "results.csv". Numbers with no file are ones our AI copied out of the write-up's own words, and nobody typed them in. */
export function placeOf(from: Source): string {
  const part = from.part?.trim() ?? "", file = from.file.trim();
  if (!file) return "Your write-up";
  if (part) return `${from.kind === "sheet" ? part : upper(part)} in ${file}`;
  return file;
}

/**
 * Whether the rows were read from several files as one table: "before.csv and after.csv", "a.csv, b.csv and c.csv", "a.csv and 3 more" (lib/graphs/stacked.ts).
 * One file may be called "salt and pepper.csv", so the name before the "and" has to end as a file's does, and so has the one after it. A name may have a
 * comma of its own ("Results, May.csv"), so nothing is read off the commas. Sheets read together are still one file.
 */
export const fromSeveral = (from: Source): boolean => from.kind !== "sheet" && /\.[A-Za-z]\w{0,5} and (?:.*\.[A-Za-z]\w{0,5}|\d+ more)$/.test(from.file.trim());

const shown = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? date(Date.parse(v) / 864e5, "day") : v);
/** The row a copied number is in, "row 3%", for a table of a few rows. */
function rowSaid(r: Recipe, d: PlotData, where?: string): string {
  const cs = conditions(where, d.cols.map((c) => c.name)) ?? [], n = match(d, where)?.filter(Boolean).length ?? 0;
  if (!cs.length || !cs.every((c) => c.op === "=") || !(r.small || r.form === "shares" || n === 1)) return "";
  return `, ${n === 1 ? "row" : "rows"} ${cs.map((c) => shown(c.value)).join(", ")}`;
}
/** What a number worked out from many rows is: "Average of 43 days in “Before the card”", "107 of 166 clips in “Hedgehog”, before midnight". */
function madeOf(r: Recipe, d: PlotData, f: Fact): string {
  const G = new Graph(r, d), cs = conditions(f.where, d.cols.map((c) => c.name)) ?? [], within = cs.filter((c) => c.op === "=" && G.col(c.col)?.levels && !/: /.test(G.called(c.value, c.col))), rest = slicer(G)(cs.filter((c) => !within.includes(c)));
  const row = r.names.row ?? "row", rows = (n: number) => (n === 1 ? row : r.names.rows ?? plural(row, n)), n = match(d, f.where)?.filter(Boolean).length ?? 0, whole = !(r.thin && r.thin.of > r.thin.shown);
  // The graph may have its own name for these rows: “Team nursing”, Apr to Sep.
  const own = r.names[f.id], on = own ? ` in “${own}”${rowsCalled(G, f.id, cs, slicer(G)(cs)).slice(own.length)}` : `${within.length ? ` in ${within.map((c) => `“${G.called(c.value, c.col)}”`).join(" and ")}` : ""}${rest ? `, ${/^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/.test(rest) ? rest : rest.charAt(0).toLowerCase() + rest.slice(1)}` : ""}`, these = `${whole ? `${number(n)} ${rows(n)}` : rows(2)}${on}`;
  const many = r.form !== "shares" && whole;
  switch (f.kind) {
    case "count":
    case "rows":
      return `${upper(rows(f.value))}${on}`;
    case "share":
      return f.of === undefined ? `Share of ${rows(2)}${on}` : many ? `${number(n)} of ${number(f.of)} ${rows(f.of)}${on}` : `Share of ${number(f.of)}${on}`;
    case "p95":
      return `95 in 100 were under this, of ${these}`;
    case "mean":
    case "median":
    case "sum":
    case "min":
    case "max":
      return `${{ mean: "Average", median: "Middle", sum: "Total", min: "Smallest", max: "Largest" }[f.kind]} of ${these}${r.y.length > 1 ? `, ${nameOf(r, f.cols[0])}` : ""}`;
    default:
      return `${KIND[f.kind] ?? "Worked out"}, ${nameOf(r, f.cols[0])}${on}`;
  }
}
const KIND: Partial<Record<Fact["kind"], string>> = { change: "Change from first to last", slope: "Slope of the line", fit: "How well the line fits", link: "How closely they go together", top: "Of the largest", tail: "Past the limit" };

const clockOf = (t: string) => (/^midnight$/i.test(t) ? "00:00 on the clock" : /^\d/.test(t) ? "The time of day" : "12:00 on the clock");

/** Where rows are read by code, cell by cell, and the most copied ones a person is shown. */
const FILES = new Set<Source["kind"]>(["csv", "sheet"]), COPIED = 60, FIRST = 4;

const COUNTED = "Worked out from your rows";

/** Every number the graph says, with where it was copied from: the ones in its words first, in the order they are read, then the rest it marks. For a few rows, every number drawn. */
export function standsOn(r: Recipe, rows: PlotData | undefined = rowsOf(r), quotes: readonly string[] = []): Stand[] {
  const place = placeOf(r.from), say = printed(r), out: Stand[] = [], cells = new Set<string>();
  const own = rows && formOf(r.form), G = own && read({ recipe: r, data: rows }), says = new Map(G ? namedFacts(G).map((v) => [v.key, upper(v.name!.trim())]) : []);
  const facts = new Map(r.facts.map((f) => [f.id, f])), stated = new Map(r.stated.map((q) => [q.id, q]));
  const add = (id: string, said: boolean) => {
    if (out.some((q) => q.id === id)) return;
    const f = facts.get(id), q = stated.get(id), text = say.get(id) ?? "";
    // A time of day a line stands at is read off the clock, so it needs no sentence of theirs.
    if (q && !q.quote && /^(?:midnight|midday|noon|\d\d:\d\d)$/i.test(q.text) && colOf(rows, r.guide?.axis === "x" ? r.x ?? r.y[0] : r.y[0])) return void out.push({ id, text, what: clockOf(q.text), from: place, said });
    if (q) return void out.push(fromWords(q, text, said, quotes));
    if (!f) return;
    const parts = (f.parts ?? []).map((p) => facts.get(p)).filter((p): p is Fact => !!p), what = nameOf(r, f.cols[0]);
    if (parts.length) {
      out.push({ id, text, what: `Worked out from ${parts.map((p) => p.say ?? p.text).join(" and ")}${f.against ? ` and ${say.get(f.against) ?? ""}` : ""}`, from: "", said });
      parts.forEach((p) => add(p.id, said));
      return;
    }
    if (!rows) return void out.push({ id, text, what, from: place, said });
    // A newer form knows each of its numbers by a name of its own, and what it is in words.
    if (f.key) return void out.push({ id, text, what: says.get(f.key) ?? COUNTED, from: place, said });
    if (f.where && f.kind === "value") cells.add(`${f.cols[0]} ${f.where}`);
    out.push(f.kind === "value" ? { id, text, what, from: `${place}${rowSaid(r, rows, f.where)}`, said } : { id, text, what: madeOf(r, rows, f), from: place, said });
  };
  for (const t of [r.title, r.note ?? "", r.tested ?? ""]) for (const m of t.matchAll(/\{([FSN]\d+)\}/g)) add(m[1]!, true);
  if (r.mark) add(r.mark, true);
  if (r.guide?.at) add(r.guide.at, true);
  r.minis.forEach((m) => add(m.fact, true));
  if (r.form === "few") r.y.forEach((id) => add(id, true));
  (r.steps ?? []).forEach((id) => add(id, false));
  // Rows copied out of a write-up are looked at one by one, as the form itself reads them out. The ones taken straight from a file are the file's: where the
  // words have no number of the graph's in them, a few stand here all the same, so there is always something to hold it up against.
  if (G) {
    const copied = !FILES.has(r.from.kind) && rows.rows <= COPIED;
    if (copied || !out.length) {
      const sheet = own.table(G), lines = copied ? sheet.rows.map((_, i) => i) : firstOf(sheet.rows, r.strongs ?? []);
      for (const i of lines) out.push({ id: `row:${i}`, ...lineOf(sheet.heads, sheet.rows[i]!, !!r.set?.unnamed), from: place, said: false });
    }
  }
  // A few rows are all numbers somebody copied, so each is there to be looked at.
  if (rows && (r.small || r.form === "shares") && rows.rows <= COPIED)
    for (let i = 0; i < rows.rows; i++)
      for (const y of r.y) {
        const c = colOf(rows, y), v = cellText(c, i);
        if (!c || !v || c.levels) continue;
        const keys = [r.by, r.x].filter((k): k is string => !!k && k !== y), where = keys.map((k) => `${k} = ${cellText(colOf(rows, k), i)}`).join(" and ");
        if (out.some((q) => { const f = facts.get(q.id); return f?.kind === "value" && f.cols[0] === y && match(rows, f.where)?.[i]; }) || cells.has(`${y} ${where}`)) continue;
        out.push({ id: `${y}:${i}`, text: withUnit(c.say?.[i]?.trim() || (c.v && c.type !== "date" ? number(Number(v), c.dp ?? 0) : v), c.unit), what: nameOf(r, y), from: `${place}, row ${keys.map((k) => cellText(colOf(rows, k), i)).filter(Boolean).join(", ") || i + 1}`, said: false });
      }
  return out;
}
/** The few rows of a long table worth a look: the ones the title picks out, its two ends, and then from the top. In the table's own order. */
function firstOf(rows: string[][], strongs: readonly string[]): number[] {
  // A row with nothing beside its first cell is a line of words under the table.
  const all = rows.flatMap((l, i) => (l.filter((t) => t.trim()).length > 1 ? [i] : [])), named = all.filter((i) => strongs.includes(rows[i]![0] ?? ""));
  return [...new Set([...named, ...all.slice(0, 1), ...all.slice(-1), ...all])].slice(0, FIRST).sort((a, b) => a - b);
}
/** A row of the form's own table as a line of the list, every number as the graph prints it. Where the table has one column of them its heading is over the graph. In a file of people without names a row starts with its first number. */
function lineOf(heads: string[], l: string[], unnamed: boolean): Pick<Stand, "text" | "what"> {
  const named = !!l[0]?.trim() && !(unnamed && heads[0]), one = named && heads.length === 2;
  const cells = l.flatMap((t, k) => (t.trim() ? [`${one ? "" : heads[k] ?? ""} ${t}`.trim()] : []));
  return { text: named ? l[0]! : cells[0] ?? "", what: cells.slice(1).join(", ") };
}
function fromWords(q: Stated, text: string, said: boolean, quotes: readonly string[]): Stand {
  const bare = q.text.replace(/[^\d.]/g, ""), own = wholeQuote(q.quote.replace(/^\s*(?:[-*\u2022]\s+)?/, "").trim(), bare);
  const sentence = own || (bare && quotes.find((s) => new RegExp(`(?<![\\d.])${bare.replace(/\./g, "\\.")}(?!\\.?\\d)`).test(s.replace(/,(?=\d{3})/g, "")))) || "";
  return { id: q.id, text, what: q.name ?? "", from: sentence || "Not found in your files. Check it.", ...(sentence ? { quoted: true } : { lost: true }), said };
}

/** How many letters either side of a number the engine may keep of the write-up (lib/graphs/forms/kit.ts keeps 60), less what joining its lines takes off. */
const CUT = 45;
/**
 * A piece of the write-up as it can stand between quotation marks. The engine keeps so many letters either side of the number, so a piece can begin inside
 * a word and run into the next sentence: "k it on the ones I'd kept. The people who later fell took 15.7 seconds, and the oth". This keeps the sentence the
 * number is in, and where a sentence was cut it ends at a whole word with "…", which says there was more.
 */
export function wholeQuote(quote: string, number: string): string {
  // The number as the write-up has it, with or without commas in its thousands, and never a part of a longer one.
  const digits = number.replace(/[^\d.]/g, ""), found = digits ? new RegExp(`(?<![\\d.,])${[...digits].map((c) => (c === "." ? "\\." : c)).join(",?")}(?![\\d]|[.,]\\d)`).exec(quote) : null;
  // A piece that was cut starts in the middle of a word: the rest of that word goes, and "…" says there was more.
  const fromWord = (t: string, long: boolean) => (long && /^\p{Ll}/u.test(t) && /\s/.test(t) ? `\u2026 ${t.replace(/^\S*\s+/, "")}` : t);
  const toWord = (t: string, long: boolean) => (long && /[\p{L}\d]$/u.test(t) && /\s/.test(t) ? `${t.replace(/\s+\S*$/, "")} \u2026` : t);
  // A number spelt out ("Twelve") isn't found: every sentence stays, and only the cut ends go.
  if (!found) return toWord(fromWord(quote, quote.length >= 2 * CUT), quote.length >= 2 * CUT);
  let before = quote.slice(0, found.index), after = quote.slice(found.index + found[0].length);
  const starts = [...before.matchAll(/[.!?]["\u201d\u2019)\]]?\s+(?=["\u201c\u2018(\[]?[\p{Lu}\d])/gu)].at(-1);
  before = starts ? before.slice(starts.index + starts[0].length) : fromWord(before, before.length >= CUT);
  const ends = /[.!?]["\u201d\u2019)\]]?(?=\s|$)/.exec(after);
  after = ends ? after.slice(0, ends.index + ends[0].length) : toWord(after, after.length >= CUT);
  return (before + found[0] + after).trim();
}

/* ---------------- Pick something out ---------------- */

/** The rows, lines or shares that can be drawn darker, by name: none on a graph with one line or one group. */
export function pickable(r: Recipe, rows: PlotData | undefined = rowsOf(r)): string[] {
  const c = colOf(rows, r.by ?? (r.form === "shares" ? r.x : undefined));
  const used = new Set(c?.v ?? []), names = (c?.levels ?? []).filter((_, i) => used.has(i));
  return names.length > 1 && names.length <= 60 ? names : [];
}
/** What is drawn darker now. */
export function pickedNow(r: Recipe, rows: PlotData | undefined = rowsOf(r)): string[] {
  if (r.strongs?.length) return r.strongs;
  if (r.strong !== undefined) return r.strong ? [r.strong] : [];
  if (!rows || r.form === "few") return [];
  const col = r.by ?? r.x, where = r.facts.find((f) => f.id === r.mark)?.where, on = conditions(where, rows.cols.map((c) => c.name))?.find((q) => q.col === col && q.op === "=");
  return on ? pickable(r, rows).filter((n) => n.toLowerCase() === on.value.toLowerCase()) : [];
}
/** The graph with these drawn darker: none, one or two. */
export function pickOut(r: Recipe, names: readonly string[]): Recipe {
  const rest = lessOf(r, ["strong", "strongs"]);
  // A newer form knows only the list of names.
  if (isOwn(r)) return { ...rest, ...(names.length ? { strongs: names.slice(0, 2) } : {}) };
  return names.length > 1 ? { ...rest, strongs: names.slice(0, 2) } : { ...rest, strong: names[0] ?? "" };
}

/* ---------------- Another graph of the same rows ---------------- */

export type Other = { id: string; name: string; recipe: Recipe };
const OWN_LOOK: Record<MoreForm, string> = { ranges: "The range each could be", stay: "Who was left", spans: "From start to finish", grid: "One list against another", scale: "Answers either side", curve: "The whole curve", places: "A map", sift: "Where each one went", net: "Who is linked to whom", clock: "Round a circle", build: "How the total was made", thirds: "Three parts of a whole", field: "Where each was measured", tree: "A tree", path: "What leads to what", cases: "One mark a case", piles: "In piles", panels: "Side by side", agree: "Where the two differ", placed: "Placed by likeness", ranked: "Largest first", events: "Along a time line", control: "Inside its limits", boxes: "The middle half of each", volcano: "Size and certainty", quarters: "Four quarters", pyramid: "Two sides, back to back", orbit: "A path through time", prices: "Day by day", classes: "How many in each step", band: "From lowest to highest", evens: "How evenly it is shared", people: "Each person", course: "In the order they came", sets: "In several sets at once", levels: "Step by step", within: "Shares within each group", tracks: "Strips side by side", skyline: "Every test at its place", funnel: "Each study by how exact it was", spots: "Where each one happened", round: "All the way round", stars: "Colour and brightness", vowels: "Vowels by where they are made", family: "A curve for each", asked: "As it was planned" };
/** A graph drawn as the plan asked for it goes by its shape. */
const ASKED_LOOK: Record<string, string> = { lines: "Lines", dots: "A dot for each", pairs: "Two dots joined", sides: "Groups side by side", whole: "The whole, split up", shares: "Shares", cloud: "One against the other", dates: "Along a time line" };
const LOOK: Record<string, string> = { ...OWN_LOOK, names: "A dot for each", pair: "Two dots joined", run: "A line", points: "One against the other", marks: "Every reading", time: "A line", cloud: "One against the other", calendar: "By date", shares: "Shares", spreads: "Spread", nothing: "No difference", tail: "The extremes", dated: "Along a time line", few: "A few numbers" };
export const lookName = (r: Recipe): string => (r.form === "asked" ? ASKED_LOOK[String(r.set?.shape)] : undefined) ?? LOOK[r.small ?? r.form]!;

/**
 * Whether the first of a pair's two graphs is named first, whichever of them is on show. Each name keeps its place, so the one a person presses is the one
 * that is picked: the fuller picture first, then the one drawn as the plan asked, then an earlier form, and by name where that doesn't tell them apart.
 */
export function namedFirst(a: Recipe, b: Recipe): boolean {
  const rank = (r: Recipe) => (isForm(r.form) ? 2 : r.form === "asked" ? 1 : 0);
  return (rank(a) - rank(b) || lookName(a).localeCompare(lookName(b)) || String(a.form).localeCompare(String(b.form)) || JSON.stringify(a).localeCompare(JSON.stringify(b))) <= 0;
}

/** The other ways these same columns can be drawn. Each has been through the check, and none asks anything of a model. */
export function otherGraphs(s: GraphSection, rows: PlotData | undefined = rowsOf(s.recipe)): Other[] {
  const r = s.recipe;
  if (!r || !rows || r.form === "few" || r.form === "dated" || isOwn(r)) return [];
  const rest = lessOf(r, ["small", "x", "by", "guide", "log", "flip", "window", "clamp", "steps"]);
  const c = (n?: string) => colOf(rows, n), key = r.by ?? (c(r.x)?.levels || c(r.x)?.type === "date" ? r.x : undefined), across = r.x && r.x !== key ? r.x : undefined;
  const ys = r.y.filter((y) => c(y) && !c(y)!.levels), tries: Partial<Recipe>[] = [];
  const once = !!key && new Set(c(key)?.v).size === rows.rows;
  if (r.small || once) {
    const inOrder = c(key)?.type === "date" || c(key)?.type === "order" || !!c(key)?.levels?.every((l) => /\d/.test(l));
    if (ys.length === 1 && key && once) tries.push({ form: "marks", small: "names", by: key, y: ys }, ...(inOrder ? [{ form: "time" as const, small: "run" as const, x: key, y: ys }] : []));
    if (ys.length === 2 && key && once) tries.push({ form: "marks", small: "pair", by: key, y: ys }, { form: "cloud", small: "points", by: key, x: ys[0], y: [ys[1]!] }, ...(inOrder ? [{ form: "time" as const, small: "run" as const, x: key, y: ys }] : []));
    if (r.small === "points" && key && c(r.x)?.unit === c(ys[0])?.unit) tries.push({ form: "marks", small: "pair", by: key, y: [r.x!, ys[0]!] });
  } else {
    const by = r.by ? { by: r.by } : {};
    if (ys.length === 1) tries.push({ form: "marks", y: ys, ...by }, { form: "spreads", y: ys, ...by }, { form: "tail", y: ys, ...by });
    if (ys.length === 1 && across) tries.push({ form: "cloud", x: across, y: ys, ...by }, { form: "time", x: across, y: ys, ...by });
  }
  const now = lookName(r), seen = new Set([now]), out: Other[] = [];
  for (const t of tries) {
    const name = LOOK[t.small ?? t.form!]!;
    if (seen.has(name)) continue;
    // As it stands, then without what belonged to the graph it was: a note's place, a line of averages, a picked-out row the other can't show.
    for (const drop of [[], ["noteOn"], ["noteOn", "strong", "strongs"]] as const) {
      const recipe = lessOf({ ...rest, ...t, origin: "person" }, drop);
      if (!remade(s, recipe, rows).ok) continue;
      seen.add(name);
      out.push({ id: `${t.form}-${t.small ?? ""}`, name, recipe });
      break;
    }
  }
  return out;
}

/* ---------------- The axes ---------------- */

export type Axis = { col: string; label: string; name: string };
/** The names a person can change: what runs across, what is measured, and what the rows are called. */
export function axesOf(r: Recipe): Axis[] {
  if (r.form === "few") return [];
  const say = (n: string | undefined, label: string) => (n && !(isOwn(r) && !r.names[n]) ? [{ col: n, label, name: nameOf(r, n) }] : []);
  return [...say(r.x, "Across"), ...r.y.flatMap((y, i) => say(y, r.y.length > 1 ? `Measured ${i + 1}` : "Measured")), ...say(r.by, "Rows")].filter((a, i, all) => all.findIndex((b) => b.col === a.col) === i);
}
/** An empty name goes back to the heading in the file. */
export const renamed = (r: Recipe, col: string, name: string): Recipe => ({ ...r, names: { ...r.names, [col]: name.trim() || col } });

/* ---------------- The rows ---------------- */

/** A cell as the person reads and types it: a number with its decimals or the way they wrote it ("25:02"), a group's name, a day. "" for a gap. */
export function cellText(c: PlotColumn | undefined, i: number): string {
  if (!c) return "";
  if (!c.v) return c.text?.[i] ?? "";
  const v = c.v[i];
  if (v === null || v === undefined) return "";
  if (c.levels) return c.levels[v] ?? "";
  if (c.type === "date") return new Date(v * 864e5).toISOString().slice(0, v % 1 ? 16 : 10).replace("T", " ");
  return c.say?.[i]?.trim() || (v / 10 ** (c.dp ?? 0)).toFixed(c.dp ?? 0);
}
/** A typed number, or null when it isn't one. */
export function typedNumber(t: string): number | null {
  const s = t.trim().replace(/\u2212/g, "-").replace(/,(?=\d{3}(?:\D|$))/g, "").replace(/^([-+]?)[£$€]/, "$1").replace(/\s*%$/, "");
  return /^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null;
}

/** A kept value is a whole number, except where the decimals drawn can't hold it: 8:49 is 8.8167 minutes. */
const whole = (x: number): number => (Math.abs(Math.round(x) - x) < 1e-6 * Math.max(1, Math.abs(x)) ? Math.round(x) : Number(x.toPrecision(12)));

const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The recipe with one name changed wherever it points at a row by it. */
function pointed(r: Recipe, col: string, was: string, now: string): Recipe {
  const at = new RegExp(`(${escaped(col)} (?:=|!=) )${escaped(was)}(?=$| and )`, "gi"), where = <T extends string | undefined>(w: T) => (w ? (w.replace(at, (_m, a: string) => a + now) as T) : w);
  const one = (s: string) => (s.toLowerCase() === was.toLowerCase() ? now : s);
  return {
    ...r,
    // A newer form finds a number by its own key, which has the row's name in it: "est:In a society".
    facts: r.facts.map((f) => ({ ...f, ...(f.where ? { where: where(f.where) } : {}), ...(f.key && isOwn(r) ? { key: f.key.split(":").map((k, i) => (i ? one(k) : k)).join(":") } : {}) })),
    ...(r.noteOn ? { noteOn: r.noteOn.toLowerCase() === was.toLowerCase() ? now : where(r.noteOn) } : {}),
    ...(r.strong ? { strong: one(r.strong) } : {}),
    ...(r.strongs ? { strongs: r.strongs.map(one) } : {}),
    ...(r.set ? { set: Object.fromEntries(Object.entries(r.set).map(([k, v]) => [k, typeof v === "string" ? one(v) : Array.isArray(v) ? (v.map((q) => (typeof q === "string" ? one(q) : q)) as string[] | number[]) : v])) } : {}),
    ...(r.guide?.where ? { guide: { ...r.guide, where: where(r.guide.where) } } : {}),
  };
}

/** Rows with a gap that are looked at one by one, to say whether the graph has them. A long table with many gaps is as it was read. */
const LOOKED = 12;
/** What the grid says beside each row, "" for most: a value that can't be, or that the graph leaves the row out. */
export function rowsSaid(r: Recipe, rows: PlotData): string[] {
  const bare = copyAt(rows), copy = (i: number) => (isCopy(rows, i) ? "This row is still a copy of the one above. Type its own numbers, or remove it." : i === bare ? COPIED_ROW : "");
  if (!isOwn(r)) return Array.from({ length: rows.rows }, (_, i) => copy(i));
  const seen = gridCols(r, rows).filter(({ col }) => col.v);
  // What a row can't hold, said beside it however it came: the engine's own reason, the first of each row's.
  const cant = new Map(cantIn(r, rows).filter(({ part, row }) => rows.cols.some((c) => c.name === part && c.v?.[row] !== null)).map((q) => [q.row, q.why] as const).reverse());
  let left = r.form === "net" ? 0 : LOOKED;
  return Array.from({ length: rows.rows }, (_, i) => {
    const said = cant.get(i) || rowFault(r, rows, i) || copy(i) || rowNote(r, rows, i);
    if (said || !seen.some(({ col }) => col.v![i] === null) || left-- <= 0 || counts(r, rows, i)) return said;
    return OFF;
  });
}
const OFF = "This row isn't on the graph. Fill in its empty cells, or remove it.";

export type Edited = { ok: true; recipe: Recipe; rows: PlotData } | { ok: false; why: string };
const swapAt = <T,>(a: readonly T[], i: number, v: T): T[] => a.map((q, k) => (k === i ? v : q));

/** The most letters in a name of a newer form: "Increase of Rent and Mortgage Interest (War Restrictions) Act" is 62. */
const STATEMENT = 90;
/** And in what is kept beside a row, which can be a sentence of the write-up's. */
const SENTENCE = 400;
/** Whether each row has a name in this column that no other has. */
const eachItsOwn = (c: PlotColumn): boolean => { const v = c.v!.filter((q) => q !== null); return new Set(v).size === v.length; };

/** One cell changed. A number may bring more decimals than its column has. A name of a row that is alone in its group is the group's new name. */
export function withCell(r: Recipe, rows: PlotData, col: string, i: number, text: string): Edited {
  const e = typedOver(r, rows, col, i, text);
  if (!e.ok || !isOwn(r)) return e;
  // A value that can't be is refused. One that was there already, in their own file, doesn't stand in the way of the rest of the row.
  const cant = refusal(r, rows, e.recipe, e.rows), why = rowFault(e.recipe, e.rows, i);
  return cant ? { ok: false, why: cant } : why && why !== rowFault(r, rows, i) ? { ok: false, why } : e;
}
/** The section with one cell changed, or why not. A change that takes the row off the graph says so. */
export function cellIn(s: GraphSection, col: string, i: number, text: string): Made {
  const r = s.recipe!, rows = rowsOf(r);
  if (!rows) return { ok: false, why: "These rows are kept in a file. Change the file and use it again." };
  const e = withCell(r, rows, col, i, text);
  if (!e.ok) return e;
  const m = withRows(s, e.recipe, e.rows);
  if (!m.ok || !isOwn(r) || !text.trim() || !counts(r, rows, i)) return m;
  // A value that can't stand yet, one of three shares, has its reason beside the row. One the graph drops with no word is refused.
  const after = m.section.recipe!, now = rowsOf(after)!;
  return counts(after, now, i) || rowsSaid(after, now)[i] !== OFF ? m : { ok: false, why: "The graph can't show this row with that value, so it wasn't changed." };
}
function typedOver(r: Recipe, rows: PlotData, col: string, i: number, text: string): Edited {
  const c = colOf(rows, col), t = text.trim();
  if (!c) return { ok: false, why: "That column isn't there." };
  const put = (next: PlotColumn): PlotData => ({ ...rows, cols: rows.cols.map((q) => (q.name === col ? next : q)) });
  if (!c.v) return { ok: true, recipe: r, rows: put({ ...c, text: swapAt(c.text ?? [], i, t.slice(0, 40)) }) };
  if (!t && c.levels && isOwn(r) && col !== r.by && c.levels.length > 2 && kinOf(r, rows, col).length < 2 && !(r.form === "tree" && col === "up")) return { ok: true, recipe: r, rows: tidy(put({ ...c, v: swapAt(c.v, i, null) }), r, rows) };
  if (!t) return c.levels ? { ok: false, why: "A row needs its name." } : { ok: true, recipe: r, rows: put({ ...c, v: swapAt(c.v, i, null), ...(c.say ? { say: swapAt(c.say, i, "") } : {}) }) };
  if (c.levels) {
    const old = c.v[i], k = c.levels.findIndex((l) => l.toLowerCase() === t.toLowerCase()), alone = old !== null && old !== undefined && c.v.filter((v) => v === old).length === 1;
    // A statement people were asked about is a name too, and longer than most: it may be as long as the longest the graph came with.
    if (t.length > Math.max(PLOT_LIMITS.nameChars, isOwn(r) ? Math.max(STATEMENT, ...c.levels.map((l) => l.length), ...(col !== r.by && kinOf(r, rows, col).length < 2 ? [SENTENCE] : [])) : 0)) return { ok: false, why: "That name is too long." };
    if (r.form === "tree" && col === "up" && k !== old) {
      if (k < 0) return { ok: false, why: `Nothing in the graph is called ${t}.` };
      const who = colOf(rows, "name")!, me = who.v![i]!;
      // Followed up from there, it must not come back to this one.
      for (let at: number | null = k, n = 0; at !== null && n <= rows.rows; at = c.v[who.v!.indexOf(at)] ?? null, n++) if (at === me) return { ok: false, why: `${who.levels![me]} can't hang from ${me === k ? "itself" : `${c.levels[k]}, which hangs from it`}.` };
    }
    if (k >= 0 && k !== old) return alone && (r.small || (isOwn(r) && col === r.by && r.form !== "path" && eachItsOwn(c))) ? { ok: false, why: `There's a row called ${c.levels[k]} already.` } : { ok: true, recipe: r, rows: tidy(put({ ...c, v: swapAt(c.v, i, k) }), r, rows) };
    if (alone || k === old) return { ok: true, recipe: pointed(r, col, c.levels[old!]!, t), rows: renamedIn(r, rows, col, old!, t) };
    return { ok: true, recipe: r, rows: tidy(named(r, put({ ...c, v: swapAt(c.v, i, c.levels.length), at: undefined }), col, [...c.levels, t]), r, rows) };
  }
  if (c.type === "date") {
    const say = c.say ? { say: swapAt(c.say, i, "") } : {};
    const day = /^\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2})?$/.test(t) ? Date.parse(`${t.replace(" ", "T")}${t.length > 10 ? ":00Z" : ""}`) / 864e5 : NaN;
    return Number.isFinite(day) ? { ok: true, recipe: r, rows: put({ ...c, v: swapAt(c.v, i, day), ...say }) } : { ok: false, why: "Type a date as 2026-03-31." };
  }
  const got = readCell(c, i, t, typedNumber(t));
  if (!got) return { ok: false, why: wantsCell(c) };
  const dp = got.say ? (c.dp ?? 0) : Math.min(10, Math.max(c.dp ?? 0, /\.(\d+)/.exec(t)?.[1]!.length ?? 0)), up = 10 ** (dp - (c.dp ?? 0));
  const v = swapAt(c.v.map((q) => (q === null ? null : whole(q * up))), i, whole(got.n * 10 ** dp));
  return v.some((q) => q !== null && Math.abs(q) > Number.MAX_SAFE_INTEGER) ? { ok: false, why: "That number is too large." } : { ok: true, recipe: r, rows: put({ ...c, dp, v, ...(c.say ? { say: swapAt(c.say, i, got.say ?? "") } : {}) }) };
}
/**
 * Names no row has any more are let go. Columns whose names are one list keep one list (names.ts). In a newer form a
 * name's place in its list can mean something (the first of two sides stands on the left), so only a name some row had
 * before the change, `was`, is ever let go, and never one of a pair. In the older ones a name stays while it stands at a
 * place of its own along the axis.
 */
function tidy(d: PlotData, r: Recipe | undefined, was: PlotData): PlotData {
  const own = !!r && isOwn(r), had = (c: PlotColumn, k: number) => (colOf(was, c.name)?.v ?? []).includes(k) || k >= (colOf(was, c.name)?.levels?.length ?? 0);
  // A newer form can hold a number for each name, in the names' own order (Recipe.set).
  const steps = r?.set ? Object.values(r.set).flatMap((v) => (Array.isArray(v) && typeof v[0] === "number" ? [v.length] : [])) : [];
  return {
    ...d,
    cols: d.cols.map((c) => {
      if (!c.levels || !c.v || c.at || steps.includes(c.levels.length) || (own && c.levels.length <= 2)) return c;
      const kin = kinOf(r, d, c.name).flatMap((n) => colOf(d, n) ?? []);
      const kept = c.levels.map((_, k) => kin.some((q) => q.v?.includes(k)) || (own && !kin.some((q) => had(q, k))));
      if (kept.every(Boolean)) return c;
      const to = c.levels.map((_, k) => kept.slice(0, k).filter(Boolean).length);
      return { ...c, levels: c.levels.filter((_, k) => kept[k]), v: c.v.map((v) => (v === null ? null : to[v]!)) };
    }),
  };
}
const without = (rows: PlotData, out: ReadonlySet<number>): PlotData => {
  const cut = <T,>(a?: T[]) => a?.filter((_, k) => !out.has(k));
  return { rows: rows.rows - out.size, cols: rows.cols.map((c) => ({ ...c, ...(c.v ? { v: cut(c.v) } : {}), ...(c.text ? { text: cut(c.text) } : {}), ...(c.say ? { say: cut(c.say) } : {}) })) };
};
export const withoutRow = (rows: PlotData, i: number, r?: Recipe): PlotData => tidy(without(rows, new Set([i])), r, rows);
/** The section with a row taken out. A person in a network takes their links with them, and a branch that others hang from stays until they have gone. */
export function rowOut(s: GraphSection, i: number): Made {
  const r = s.recipe!, rows = rowsOf(r);
  if (!rows) return { ok: false, why: "These rows are kept in a file. Change the file and use it again." };
  // A column called "name" is a list of names in a tree or a network. In a newer form it can be plain numbers or words, and then nobody is called anything.
  const name = colOf(rows, "name"), who = name?.v?.[i], called = who === null || who === undefined ? "" : (name!.levels?.[who] ?? "");
  if (r.form === "tree" && called) {
    const on = colOf(rows, "up")!.v!.filter((v) => v === who).length;
    if (on) return { ok: false, why: `${number(on)} ${on === 1 ? "row hangs" : "rows hang"} from ${called}. Move ${on === 1 ? "it" : "them"} to another branch or remove ${on === 1 ? "it" : "them"}, and then this row can go.` };
  }
  const links = r.form === "net" && called ? ["from", "to"].flatMap((n) => (colOf(rows, n)?.v ?? []).flatMap((v, k) => (v === who ? [k] : []))) : [], out = new Set([i, ...links]);
  if (rows.rows - out.size < 1) return { ok: false, why: "A graph needs at least one row." };
  const left = tidy(without(rows, out), r, rows), still = new Set(left.cols.flatMap((c) => c.levels?.filter((_, k) => c.v?.includes(k)).map((l) => l.toLowerCase()) ?? []));
  // Words that point at the row go with it: a name drawn darker, and a note beside it.
  const strongs = r.strongs?.filter((n) => still.has(n.toLowerCase())), bare = isOwn(r) && called && !still.has(called.toLowerCase()) ? { ...lessOf(r, ["strongs", ...(r.noteOn?.toLowerCase() === called.toLowerCase() ? (["note", "noteOn"] as const) : [])]), ...(strongs?.length ? { strongs } : {}) } : r;
  const m = withRows(s, bare, left, (k) => (out.has(k) ? -1 : k - [...out].filter((q) => q < k).length));
  return m.ok && out.size > 1 ? { ...m, told: [`${called} has gone, with ${out.size === 2 ? "the 1 link" : `the ${number(out.size - 1)} links`} they had.`, m.told].filter(Boolean).join(" ") } : m;
}
/** What a row can't be typed into: a newer form keeps where a place stands on its map, or the like, in columns nobody sees. */
const unseen = (r: Recipe, rows: PlotData) => (r.form === "places" && rows.cols.some((c) => c.name === "x" || c.name === "y") ? "The map takes where each place stands from your file. Add the place there and use the file again." : "");
/**
 * One more row at the end. A newer form gets an empty one, which is off the graph until it is typed in, wherever an
 * empty row leaves the graph as it was. Otherwise it reads as the last one does, so there is something to type over,
 * and a row that has a name of its own gets a new one.
 */
export function withRow(r: Recipe, rows: PlotData): PlotData {
  if (isOwn(r)) {
    const bare: PlotData = { rows: rows.rows + 1, cols: rows.cols.map((c) => ({ ...c, ...(c.v ? { v: [...c.v, null] } : {}), ...(c.text ? { text: [...c.text, ""] } : {}), ...(c.say ? { say: [...c.say, ""] } : {}) })) };
    if (!counts(r, bare, rows.rows) && drawsAlike(r, rows, bare)) return bare;
  }
  const last = rows.rows - 1;
  let next: PlotData = {
    rows: rows.rows + 1,
    cols: rows.cols.map((c) => {
      const more = { ...(c.text ? { text: [...c.text, ""] } : {}), ...(c.say ? { say: [...c.say, ""] } : {}) };
      if (!c.v) return { ...c, ...more };
      return { ...c, ...more, v: [...c.v, c.levels || c.name === r.x || c.type === "date" || isOwn(r) ? c.v[last]! : r.y.includes(c.name) ? c.v[last]! : null] };
    }),
  };
  for (const c of rows.cols)
    if (c.levels && c.v && new Set(c.v).size === c.v.length) {
      let n = c.levels.length + 1;
      while (c.levels.some((l) => l.toLowerCase() === `row ${n}`)) n++;
      const levels = [...c.levels, `Row ${n}`];
      next = named(r, next, c.name, levels);
      next = { ...next, cols: next.cols.map((q) => (q.name === c.name ? { ...q, levels, v: [...c.v!, c.levels!.length], at: undefined } : q)) };
    }
  return next;
}
/** Whether a graph with an empty row at its end draws, and says what it said. */
function drawsAlike(r: Recipe, was: PlotData, now: PlotData): boolean {
  try {
    const say = (d: PlotData) => { const g = recounted({ recipe: { ...r, data: undefined }, data: d }).recipe; return JSON.stringify([g.title, g.note, g.facts.map((f) => f.text)]); };
    return say(was) === say(now) && !/NaN|undefined/.test(layout({ recipe: { ...r, data: undefined }, data: now }, 680).svg);
  } catch {
    return false;
  }
}
/** The section with a row more at the end. */
export function rowMore(s: GraphSection): Made {
  const r = s.recipe!, rows = rowsOf(r), why = rows ? unseen(r, rows) : "These rows are kept in a file. Change the file and use it again.";
  if (why) return { ok: false, why };
  const more = withRow(r, rows!), m = withRows(s, r, more);
  if (m.ok && copied(more, rows!.rows)) noteCopy(rowsOf(m.section.recipe), rows!.rows);
  // A row that starts as a copy is on the graph with numbers nobody measured, so it is said at once.
  return m.ok && more.cols.some((c) => c.v && c.v[rows!.rows] !== null) ? { ...m, told: [STARTS_AS, m.told].filter(Boolean).join(" ") } : m;
}
const COPIED_ROW = "This new row is a copy of the one above. Type its own numbers, or remove it.";
const STARTS_AS = "The new row is on the graph as a copy of the last one. Type its own numbers, or remove it.";
/** The first row that was added as a copy of the one above it ("Row 5") and has none of its own numbers yet, or -1. */
export const copiedRow = (rows: PlotData): number => {
  for (let i = 1; i < rows.rows; i++) if (isCopy(rows, i)) return i;
  return -1;
};
/** Whether the last row holds every number of the one above it. */
const copied = (d: PlotData, i: number) => i > 0 && d.cols.some((c) => c.v && !c.levels && c.v[i] !== null) && d.cols.every((c) => !c.v || c.levels || c.v[i] === c.v[i - 1]);
function isCopy(rows: PlotData, i: number): boolean {
  const mine = rows.cols.filter((c) => c.levels && c.v && /^Row \d+$/.test(c.levels[c.v[i]!] ?? ""));
  // In a table whose rows are all called that, a row like the one above it can be what was measured.
  if (i < 1 || !mine.length || mine.some((c) => /^Row \d+$/.test(c.levels![c.v![i - 1]!] ?? ""))) return false;
  const rest = rows.cols.filter((c) => c.v && !mine.includes(c));
  return rest.some((c) => !c.levels && c.v![i] !== null) && rest.every((c) => c.v![i] === c.v![i - 1]);
}

const PLACES = (t: string) => /\.(\d+)/.exec(t)?.[1]!.length ?? 0;
/** The ways a number can have been counted from its rows, so the way that gave the old one gives the new one. */
function waysOf(f: Fact, r: Recipe): ((d: PlotData) => { value: number; of?: number } | null)[] {
  const on = (d: PlotData, where = f.where) => match(d, where)?.flatMap((k, i) => (k ? [i] : [])) ?? [];
  const values = (d: PlotData) => { const c = colOf(d, f.cols[0]); return c?.v && !c.levels ? on(d).flatMap((i) => (c.v![i] === null ? [] : [c.v![i]! / (c.type === "date" ? 1 : 10 ** (c.dp ?? 0))])) : []; };
  const sum = (d: PlotData, n: string | undefined, is: number[]) => { const c = colOf(d, n); return c?.v ? is.reduce((a, i) => a + (c.v![i] ?? 0), 0) / 10 ** (c.dp ?? 0) : NaN; };
  switch (f.kind) {
    case "mean":
    case "median":
    case "min":
    case "max":
    case "p95": {
      const k = f.kind;
      return [(d) => { const s = stats(values(d)); return s && { value: s[k] }; }];
    }
    case "sum":
      return [(d) => ({ value: sum(d, f.cols[0], on(d)) })];
    case "rows":
      return [(d) => ({ value: d.rows })];
    case "count":
      return [(d) => ({ value: on(d).length, of: d.rows }), (d) => ({ value: sum(d, f.cols[0], on(d)) }), ...partly(f, on, false)];
    case "share":
      return [(d) => { const a = sum(d, r.y[0], on(d)), b = sum(d, r.y[1], on(d)); return b ? { value: (100 * a) / b, of: b } : null; }, ...partly(f, on, true)];
    case "change":
      return [(d) => { const x = colOf(d, r.x), v = colOf(d, f.cols[0]); if (!x?.v || !v?.v) return null; const is = on(d).filter((i) => x.v![i] !== null && v.v![i] !== null).sort((a, b) => x.v![a]! - x.v![b]!); return is.length > 1 ? { value: (v.v[is.at(-1)!]! - v.v[is[0]!]!) / 10 ** (v.dp ?? 0) } : null; }];
    default:
      return [];
  }
}
/** Out of the rows that are left when one of its conditions is let go. */
const partly = (f: Fact, on: (d: PlotData, where?: string) => number[], pct: boolean) =>
  (f.where ?? "").split(" and ").map((_, k, all) => (d: PlotData) => {
    const of = on(d, all.filter((_q, i) => i !== k).join(" and ")).length, n = on(d).length;
    return of ? { value: pct ? (100 * n) / of : n, of } : null;
  });
const near = (a: number, b: number, t: string) => Math.abs(a - b) <= 10 ** -PLACES(t) * 0.51 + 1e-9 * Math.abs(b);

/** Words quoted inside a quoted title take single marks, as they do in print. */
const single = (t: string): string => {
  let deep = 0;
  return t.replace(/[\u201c\u201d]/g, (q) => (q === "\u201c" ? (deep++ ? "\u2018" : q) : (deep = Math.max(0, deep - 1)) ? "\u2019" : q));
};
/** The same words with another number in them, to as many places, and a year still a year. */
const retold = (t: string, v: number) => t.replace(/[-\u2212]?\d[\d,]*(?:\.\d+)?/, (old) => asWritten(old, number(/[-\u2212]\d/.test(t) ? v : Math.abs(v), PLACES(t))));

/** A length of time as the text beside it is written: "13:08", "07:13.8". */
function clock(v: number, like: string): string {
  const m = /^(\d+):\d\d(\.\d+)?$/.exec(like), places = m?.[2] ? m[2].length - 1 : 0;
  if (!m || v < 0) return "";
  const small = Math.round(v * 60 * 10 ** places) / 10 ** places, big = Math.floor(small / 60 + 1e-9);
  return `${String(big).padStart(m[1]!.startsWith("0") ? m[1]!.length : 1, "0")}:${Math.max(0, small - big * 60).toFixed(places).padStart(places ? 3 + places : 2, "0")}`;
}

/**
 * The recipe with its numbers worked out again from changed rows. Each is counted the way that gave the old number from
 * the old rows. A number of the write-up's that the rows used to bear out stays as it was written, and the words now
 * say the one the rows give. What can't be counted again is left, and the check says so.
 */
export function refigured(r: Recipe, was: PlotData, now: PlotData): Recipe {
  // What the rows gave before and give now, unrounded, for the numbers counted straight from them.
  const exact = new Map<string, [number, number]>();
  const base = r.facts.map((f): Fact => {
    if (f.kind === "value" || f.parts?.length || (f.kind === "share" && r.form === "shares" && r.y.length > 1)) return f;
    const way = waysOf(f, r).find((w) => { const v = w(was); return v && near(v.value, f.value, f.text) && (f.of === undefined || v.of === undefined || v.of === f.of); }), v = way?.(now), before = way?.(was);
    if (v && before) exact.set(f.id, [before.value, v.value]);
    if (!v || !before || !Number.isFinite(v.value) || (Math.abs(v.value - before.value) < 1e-12 && (f.of === undefined || v.of === undefined || v.of === f.of))) return f;
    const c = colOf(now, f.cols[0]), again = (t: string) => retold(t, v.value);
    if (/\d:\d/.test(f.text)) return { ...f, value: v.value, ...(clock(before.value, f.text) === f.text ? { text: clock(v.value, f.text) } : {}), ...(f.say ? { say: f.say.replace(/\d+ min \d+ s/, clock(v.value, "0:00").replace(/(\d+):0?(\d+)/, "$1 min $2 s")) } : {}) };
    if (c?.type === "date" && (f.kind === "min" || f.kind === "max")) return { ...f, value: v.value, text: date(v.value, "day") };
    return { ...f, value: v.value, text: again(f.text), ...(f.say ? { say: again(f.say) } : {}), ...(f.of !== undefined && v.of !== undefined ? { of: v.of } : {}) };
  });
  const counted = recounted({ recipe: { ...r, facts: base }, data: now }).recipe;
  // A difference is taken the way round it was: "14 ms slower" counts from the same end whatever the cells say.
  const next = { ...counted, facts: counted.facts.map((f, i): Fact => {
    const old = r.facts[i]!, [a, b] = f.kind === "diff" && f.parts?.length === 2 ? f.parts.map((id) => exact.get(id)) : [];
    if (!a || !b || f.value === old.value) return f;
    const value = (Math.sign(a[0] - b[0]) === Math.sign(old.value) ? 1 : -1) * (a[1] - b[1]);
    return { ...f, value, text: retold(old.text, value), ...(old.say ? { say: retold(old.say, value) } : {}) };
  }) };
  const moved = new Map<string, string>(), facts = next.facts.map((f, i) => {
    const old = r.facts[i]!;
    if (f.agrees === undefined || (f.text === old.text && f.value === old.value)) return f;
    moved.set(f.agrees, f.id);
    const { agrees: _a, ...rest } = f;
    void _a;
    return rest;
  });
  const words = (t: string) => t.replace(/\{(S\d+)\}/g, (m, id: string) => (moved.has(id) ? `{${moved.get(id)}}` : m));
  return { ...next, facts, title: words(next.title), ...(next.note ? { note: words(next.note) } : {}), ...(next.mark && moved.has(next.mark) ? { mark: moved.get(next.mark) } : {}) };
}

/** Whether the rows can be edited here: they are in the project, there are few enough, and none was left out of the drawing. */
export const canEditRows = (r?: Recipe): boolean => !!rowsOf(r) && rowsOf(r)!.rows <= PLOT_LIMITS.inlineRows && !(r!.thin && r!.thin.of > r!.thin.shown);

/**
 * The words a graph had before code put a title of its own in the place of the person's, by what the graph says now and the rows it says it of. A
 * number is typed a figure at a time ("1", "18", "186"), so a title is untrue for a moment and true again, and a row
 * can be added and taken out. Whenever the rows bear the person's own words out again, those words come back. Kept while
 * the page is open: the project holds only what is on the graph.
 */
type Before = {
  recipe: Recipe;
  rows: PlotData;
  /** The cells code changed after an edit, a total worked out again or a sentence taken off, each with what the person's rows had there. */ ours?: Cell[];
  renamed?: boolean;
};
type Cell = { col: string; row: number; had: number | string | null };
const BEFORE = new Map<string, Before>(), HELD = 200;
/**
 * The rows that were added as a copy of the last one and have no name to say so ("Row 5"), by the rows they are in: two readings that came out the same are real data,
 * so nothing in the rows themselves tells a copy from one. It is said beside the row until one of its cells is typed in, for as long as the page is open.
 */
const COPIES = new Map<string, number>(), rowsKey = (d: PlotData) => JSON.stringify(d.cols);
const copyAt = (d: PlotData): number => COPIES.get(rowsKey(d)) ?? -1;
const noteCopy = (d: PlotData | undefined, i: number) => {
  if (!d || i < 0) return;
  COPIES.set(rowsKey(d), i);
  if (COPIES.size > HELD) COPIES.delete(COPIES.keys().next().value!);
};
const wordsKey = (r: Recipe) => JSON.stringify([r.from, r.table, r.asRead, r.title, r.note, r.tested, r.chance, r.strong, r.strongs, r.facts, r.stated, rowsOf(r)?.cols]);
const sameRows = (a: PlotData, b: PlotData) => a.rows === b.rows && JSON.stringify(a.cols) === JSON.stringify(b.cols);
/** What a cell holds whatever its column's decimals and list of names: a number, a name, or nothing. */
const heldIn = (d: PlotData, col: string, row: number): number | string | null => {
  const c = colOf(d, col), v = c?.v?.[row];
  return v === null || v === undefined ? null : c!.levels ? c!.levels[v]! : c!.type === "date" ? v : v / 10 ** (c!.dp ?? 0);
};
/** The rows with these cells as the person's own rows had them. */
const given = (d: PlotData, cells: readonly Cell[]): PlotData =>
  cells.reduce((all, { col, row, had }) => {
    const c = colOf(all, col);
    if (!c?.v || row >= all.rows) return all;
    const levels = typeof had === "string" && c.levels && !c.levels.includes(had) ? [...c.levels, had] : c.levels;
    const v = had === null ? null : typeof had === "string" ? (levels?.indexOf(had) ?? null) : c.type === "date" ? had : whole(had * 10 ** (c.dp ?? 0));
    return { ...all, cols: all.cols.map((q) => (q === c ? { ...q, ...(levels ? { levels } : {}), v: swapAt(c.v!, row, v) } : q)) };
  }, d);
/** The cells of one that aren't what the other holds there. */
const unlike = (a: PlotData, b: PlotData): Cell[] =>
  a.rows !== b.rows ? [] : a.cols.flatMap((c) => (c.v ? c.v.flatMap((_, row) => { const had = heldIn(a, c.name, row); return had === heldIn(b, c.name, row) ? [] : [{ col: c.name, row, had }]; }) : []));
/** The rows with no more decimals in a column than it had or its numbers need. A 5.25 typed over a 5 and put back would leave every other number of the column with two. */
const noFiner = (d: PlotData, had: PlotData): PlotData => ({
  ...d,
  cols: d.cols.map((c) => {
    const least = colOf(had, c.name)?.dp ?? 0;
    if (!c.v || c.levels || c.type === "date" || (c.dp ?? 0) <= least) return c;
    let { v } = c, dp = c.dp!;
    for (; dp > least && v.every((q) => q === null || q % 10 === 0); dp--) v = v.map((q) => (q === null ? null : q / 10));
    return dp === c.dp ? c : { ...c, dp, v };
  }),
});
const remember = (r: Recipe, b: Before | null) => {
  const key = wordsKey(r);
  BEFORE.delete(key);
  if (b) BEFORE.set(key, b);
  if (BEFORE.size > HELD) BEFORE.delete(BEFORE.keys().next().value!);
};

/* ---------------- Could it be luck? (decision 0057) ---------------- */

const NOT_ASKED = "Readers can't be offered that question for this graph.";
/**
 * The question as readers may be asked it, or undefined where they may not. A title that stopped claiming the gap switches it off, and the project can be saved and
 * opened again before the title claims it once more. So where it is off, the title and the tries are looked at as they stand, and it comes back only by the
 * student's own hand (`letAsk`). A gap that an edit has turned round stays off.
 */
export function mayAsk(recipe: Recipe, rows: PlotData | undefined): NonNullable<Recipe["luck"]> | undefined {
  const { luck } = recipe;
  if (!luck || luck.shown || !rows) return luck?.shown ? luck : undefined;
  const now = asStands(recipe, rows).g.recipe.luck;
  return now?.shown ? now : undefined;
}
const asStands = (recipe: Recipe, rows: PlotData) =>
  luckAgain({ recipe: { ...recipe, title: "" }, data: BEFORE.get(wordsKey(recipe))?.rows ?? rows }, { recipe: unsaid({ ...recipe, luck: { ...recipe.luck!, shown: true } }), data: rows });
/** Why readers may not be asked it, for the student. */
export function whyNotAsk(recipe: Recipe, rows: PlotData): string {
  const hand = handOf(recipe.luck!, rows), { told = "" } = asStands(recipe, rows);
  if (hand && !rare(dealt(hand))) return "Luck alone could do this, so readers aren\u2019t offered the question.";
  return hand && told.startsWith("The graph no longer claims") ? "Readers aren\u2019t offered the question, because the title doesn\u2019t say which of the two is more or less. When it does, you can offer it here." : told;
}
/** The student's yes, that every row stands by itself, or their taking it back. Nothing else ever says it for them. */
export function letAsk(s: GraphSection, yes: boolean, rows: PlotData | undefined = rowsOf(s.recipe)): Made {
  // Only the student's own press comes here with a yes.
  const luck = yes ? s.recipe && mayAsk(s.recipe, rows) : s.recipe?.luck;
  return luck ? { ok: true, section: { ...s, recipe: { ...s.recipe!, luck: saidOf(luck, yes) } } } : { ok: false, why: NOT_ASKED };
}
const saidOf = (luck: NonNullable<Recipe["luck"]>, yes?: boolean): NonNullable<Recipe["luck"]> => {
  const { apart: _was, ...rest } = luck;
  void _was;
  return yes ? { ...rest, apart: true } : rest;
};
/**
 * The recipe without the yes. An edit is worked out from the graph as it was before the edits it is in the middle of, whose rows aren't the ones the yes was given for,
 * so the engine is never shown the yes: `retitled` and `withRows` say what becomes of it.
 */
const unsaid = (r: Recipe): Recipe => (r.luck?.apart === undefined ? r : { ...r, luck: saidOf(r.luck) });
/** The yes put back on what came of an edit that left it standing. */
const stillSaid = (m: Made, yes?: boolean): Made => (yes && m.ok && m.section.recipe?.luck ? { ...m, section: { ...m.section, recipe: { ...m.section.recipe, luck: saidOf(m.section.recipe.luck, true) } } } : m);
/**
 * What the question was about before a title was typed, by the rows it is asked of. A title is typed a word at a time, and halfway it claims nothing, so readers
 * wouldn't be offered the question any more, for good. Whenever the title says again which side is more or less, they are. The same where an edit of the rows
 * left the title untrue and the person puts it right. A title changes no row, so a yes goes on standing.
 */
const ASKED = new Map<string, Checked>();
export function retitled(s: GraphSection, recipe: Recipe, rows: PlotData | undefined = rowsOf(recipe)): Made {
  const here = s.recipe!, yes = here.luck?.apart;
  if (!here.luck || !rows) return remade(s, recipe, rows);
  const key = JSON.stringify([here.from, here.luck.a, here.luck.b, rows.cols]), first = ASKED.get(key) ?? BEFORE.get(wordsKey(here)), was: Checked = first?.recipe.luck ? { recipe: unsaid(first.recipe), data: "rows" in first ? first.rows : first.data } : { recipe: unsaid(here), data: rows };
  ASKED.set(key, was);
  if (ASKED.size > HELD) ASKED.delete(ASKED.keys().next().value!);
  const next = luckAgain(was, { recipe: { ...recipe, luck: was.recipe.luck }, data: rows }), { luck } = next.g.recipe;
  const made = stillSaid(remade(s, { ...recipe, luck }, rows), yes), told = next.told ?? (!luck!.shown && mayAsk({ ...recipe, luck }, rows) ? OFFER_AGAIN : undefined);
  return made.ok && told && yes ? { ...made, told } : made;
}
const OFFER_AGAIN = "The title says which side is more or less again. To let readers ask \u201cCould it be luck?\u201d, tick its box once more.";

/** What a graph was before the edits it is in the middle of, or as it is now. */
const before = (here: Recipe, rows: PlotData): Before => {
  const b = BEFORE.get(wordsKey(here));
  return b ? { ...b, recipe: unsaid(b.recipe) } : { recipe: here, rows };
};

/**
 * The section with its rows changed: every number that depends on them is worked out again. `moved` says where a row went when some were taken out, or -1.
 * The student's yes was about these rows, each by itself: a row more or less takes it away, and another number in a row doesn't.
 */
export function withRows(s: GraphSection, recipe: Recipe, now: PlotData, moved?: (row: number) => number): Made {
  const was = rowsOf(s.recipe), yes = s.recipe?.luck?.apart, bare = yes === undefined ? s : { ...s, recipe: unsaid(s.recipe!) };
  const m = changedRows(bare, recipe === s.recipe ? bare.recipe! : unsaid(recipe), now, moved);
  if (!m.ok || !yes || rowsOf(m.section.recipe)?.rows === was?.rows) return stillSaid(m, yes);
  return m.section.recipe?.luck?.shown ? { ...m, told: single([m.told, askAgain].filter(Boolean).join(" ")) } : m;
}
function changedRows(s: GraphSection, recipe: Recipe, now: PlotData, moved?: (row: number) => number): Made {
  const was = rowsOf(s.recipe);
  if (!was || now.rows < 1) return { ok: false, why: "A graph needs at least one row." };
  now = noFiner(now, BEFORE.get(wordsKey(s.recipe!))?.rows ?? was);
  // A copy goes on being one while other rows are changed.
  const copy = copyAt(was), still = copy < 0 ? -1 : (moved?.(copy) ?? copy), kept = still >= 0 && was.cols.every((c) => heldIn(was, c.name, copy) === heldIn(now, c.name, still));
  const m = isOwn(recipe) ? ownRows(s, recipe, was, now, moved) : oldRows(s, recipe, was, now);
  if (m.ok && kept) noteCopy(rowsOf(m.section.recipe), still);
  return m;
}
/** The same for one of the older forms. The line that a gap could be chance goes with the numbers it was worked out from (lib/graphs/still-chance.ts). */
function oldRows(s: GraphSection, recipe: Recipe, was: PlotData, now: PlotData): Made {
  const had = before(s.recipe!, was), back = sameRows(had.rows, now);
  const next = back ? { g: { recipe: had.recipe }, told: [] } : stillChance({ recipe: had.recipe, data: had.rows }, { recipe: { ...refigured(recipe, was, now), ...(had.recipe.chance ? { chance: had.recipe.chance } : {}) }, data: now });
  const asked = back ? { g: next.g } : luckAgain({ recipe: had.recipe, data: had.rows }, { recipe: { ...next.g.recipe, ...(had.recipe.luck ? { luck: had.recipe.luck } : {}) }, data: now });
  const made = finished(s, asked.g.recipe, recipe, now);
  if (!made.ok) return made;
  remember(made.section.recipe!, back ? null : had);
  const told = [...next.told, ...("told" in asked && asked.told ? [asked.told] : [])];
  return told.length ? { ...made, told: single(told.join(" ")) } : made;
}
const finished = (s: GraphSection, r: Recipe, { names }: Recipe, rows: PlotData): Made => remade(s, { ...r, ...(r.thin ? { thin: { ...r.thin, shown: rows.rows, of: rows.rows } } : {}), names, data: { in: rows } }, rows);
/**
 * The same for a newer form, which the engine puts right (lib/graphs/recount.ts): totals that were the sum of the rows, the numbers in the words, a title that no
 * longer holds, the lines under it and the write-up's own sentences, each said to the person in a sentence of the engine's.
 *
 * It is always worked out from the graph as the person last had it and the rows as they have typed them, never from what an edit half typed had left. So a number
 * put back brings back the words, the total and the sentences that went with it.
 */
function ownRows(s: GraphSection, recipe: Recipe, was: PlotData, now: PlotData, moved: (row: number) => number = (k) => k): Made {
  const bare = (r: Recipe): Recipe => lessOf(r, ["data"]), here = s.recipe!, had = before(here, was);
  const renamed = had.renamed || recipe !== here;
  // A cell of code's own that the person has now typed in is theirs.
  const ours = (had.ours ?? []).flatMap((c) => { const row = moved(c.row); return row < 0 || heldIn(was, c.col, c.row) !== heldIn(now, c.col, row) ? [] : [{ ...c, row }]; });
  const theirs = noFiner(given(now, ours), had.rows);
  if (sameRows(theirs, had.rows)) {
    const names = { ...recipe.names, ...(had.recipe.names.said ? { said: had.recipe.names.said } : {}) }, back = finished(s, had.recipe, { ...recipe, names }, had.rows);
    if (back.ok) {
      remember(back.section.recipe!, null);
      return here.title === had.recipe.title ? back : { ...back, told: "Your title fits these numbers again, so it is back." };
    }
  }
  /** What the engine makes of the rows as they are typed, from one graph or another. */
  const from = (base: Checked, typed: Checked): (Made & { ours?: Cell[] }) => {
    const e = editedAgain(base, typed), out = e.g.recipe, rows = e.g.data!, made = finished(s, out, out, rows);
    if (!made.ok) return made;
    // What the graph asks about its own sums is said above the rows for as long as it is so (`unsettled`).
    // And what a row added since still has to be given is said beside it.
    const added = e.cant.filter((c) => c.row >= base.data!.rows && heldIn(rows, c.part, c.row) === null), asks = [unsettled(out, rows), ...saidCant(added)];
    const said = e.told.filter((t) => !asks.includes(t)), title = fillsOf(out);
    // A title with only its number worked out again is a change to it too, which the engine leaves to us to say.
    const told = [...said, ...(fillsOf(base.recipe) === title ? [] : said.some((t) => t.includes(`\u201c${title}\u201d`)) ? ["You can write your own title under Words."] : [`The title now reads \u201c${title}\u201d. You can write your own under Words.`])].join(" ");
    return { ...made, ...(told ? { told: single(told) } : {}), ours: unlike(typed.data!, rows) };
  };
  const names = { ...recipe.names, ...(had.recipe.names.said ? { said: had.recipe.names.said } : {}) };
  let made: Made & { ours?: Cell[] } = { ok: false, why: "" };
  if (!renamed) made = from({ recipe: bare(had.recipe), data: had.rows }, { recipe: { ...bare(had.recipe), names }, data: theirs });
  // A row that is only called something else has the numbers it had, so the graph before is this one under the new name.
  if (!made.ok) made = from(recipe !== here && was.rows === now.rows ? { recipe: bare(recipe), data: now } : { recipe: bare(recipe), data: was }, { recipe: bare(recipe), data: now });
  if (!made.ok) return made;
  const { ours: mine = [], ...rest } = made;
  remember(rest.section.recipe!, { ...had, renamed, ours: [...ours.filter((c) => renamed && !mine.some((q) => q.col === c.col && q.row === c.row)), ...mine] });
  return rest;
}
const fillsOf = (r: Recipe) => wordsIn(r.title, r).text;
