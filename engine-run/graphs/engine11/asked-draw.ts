import type { Numbers } from "./asked-numbers";
import { type AskedPlan, bare, type Cant, isCant, listed, meant } from "./asked-plan";
import { fromFile } from "./asked-file";
import { fromRows } from "./asked-rows";
import type { Checked } from "./draw";
import { marksOf, share, type Shape } from "./draw/asked/marks";
import { stepsOf } from "./draw/order";
import { number } from "./draw/text";
import { akin, asked as form } from "./forms/asked";
import { read } from "./forms";
import { callings, low, Ties } from "./forms/kit";
import type { Vouched } from "./forms/types";
import { PLOT_LIMITS } from "./limits";
import { afterNumber, measured } from "./measure";
import { esc, fitLine, isUnit, parseDay, squash } from "./num";
import { type Paper, paperOf } from "./paper";
import type { RawTable } from "./read";
import type { Material } from "./read-all";
import type { Settled } from "./card";
import { type PlotData, type Recipe, RecipeSchema } from "./recipe";
import { cellNumbers, type Written, written } from "./written";

/** What Haiku is sent to plan a graph from: the write-up, the small tables and a card for each long file. No pictures to choose from and no numbers code worked out. */
export function askedPaper(m: Material | Settled): string {
  return paperOf(m)
    .user.replace(/\n*<pictures>[\s\S]*?<\/pictures>/, "")
    .replace(/\nFacts, worked out by code[\s\S]*?(?=\n<\/long_files>)/, "");
}

/** Words that speak of a scale in steps of tens or doublings. A half-life or a doubling time is a result, and says nothing of a scale. */
const SPOKEN =
  /\b(?:log(?:arithmic)?[\s-]?(?:scaled?|scales|axis|axes|plots?|plotted|log)|semi-?log|logarithmic(?:ally)?|log\s?(?:10|2)|powers of ten|orders? of magnitude|scales? (?:of|in) (?:tens|doublings))\b|\blog[\u2081\u2082]/i;
/** On a plain scale a value a thousand times smaller than the largest lies on the floor. */
const wideApart = (all: readonly (number | null)[]): boolean => {
  const v = all.filter((q): q is number => q !== null && q > 0);
  return v.length > 1 && Math.max(...v) / Math.min(...v) > 1000;
};

/**
 * The graph a plan asks for, or one plain line on why it can't be drawn. `differs` lists the numbers of the finding that the picture's own don't bear out.
 *
 * It opens on plain scales. A scale of tens stands at once only where the write-up speaks of one, where the student's own graph in the report has one (`theirs`), or
 * where the values run over more than a thousandfold. Otherwise the picture on that scale comes back as `how`, for "How it was done".
 */
export function askedOf(
  m: Material | Settled,
  paper: Paper,
  p0: AskedPlan,
  theirs: readonly RawTable[] = [],
): { g: Checked; differs: string[]; how?: Checked } | Cant {
  // "Before (%)" and "After (%)" over a measure in % say their unit twice.
  const p = {
    ...p0,
    across: p0.across.map((a) => a.replace(/\s*\((?:%|[^\d\s()]{1,3})\)$/, "")),
    title: squash(p0.title).replace(/(?<![.\d])\.$/, ""),
  };
  if (p.kind === "none") return { cant: "The plan says that no number proves the finding." };
  const text = ("wrote" in m ? m.wrote : undefined) ?? m.text,
    copied = p.rows.some((r) => r.values.some((v) => squash(v))) || !p.file.table,
    n = copied ? fromRows(p, paper) : fromFile(p, paper);
  if (isCant(n)) return n;
  n.names = n.names.map(capital);
  if (n.at?.steps) n.at.steps = n.at.steps.map(capital);
  const few = tooFew(p.kind, n);
  if (few) return { cant: few };
  const less = p.kind === "whole" ? n.v.findIndex((v) => v !== null && v < 0) : -1;
  if (less >= 0) return { cant: `A part of a whole can't be less than nought, and ${n.at?.steps?.[n.at.v[less]!] ?? "one"} is. Ask for "dots".` };
  const lim = limitIn(p, n, text, paper);
  if (lim && isCant(lim)) return lim;

  const unit = n.days ? undefined : (n.unit ?? shortUnit(p, n.column)),
    shares = p.kind === "shares",
    dp = (shares && !n.pct) || n.days ? 0 : figuresOf(n, text, unit),
    data = dataOf(n),
    strong = [...new Set(p.strong.map((s) => meant(n.names, s)).filter((k) => k >= 0))],
    sides = n.at?.steps ?? [],
    darkAt = [...new Set(p.strong.map((s) => meant(sides, s)).filter((k) => k >= 0))],
    // Two lines that the finding tells apart by nothing are still two: the later one is dark.
    dark = p.kind === "lines" && n.names.length === 2 && !strong.length ? [1] : first(n.names, strong, p.title),
    // Along a scale the places the finding names are numbers, days or months: "October".
    spots =
      n.at && !n.at.steps && p.kind === "lines" ? (n.at.said ?? [...new Set(n.at.v)].filter((v) => v !== null).map((v) => number(v, n.at!.dp))) : [],
    along =
      p.kind === "lines"
        ? p.strong.map((q) => (spots.length ? spots : sides)[meant(spots.length ? spots : sides, q)]).filter((q): q is string => !!q)
        : [],
    // Of the two numbers of a pair, the later one is dark unless the finding is about the other.
    parts =
      p.kind === "whole"
        ? darkAt
        : p.kind === "lines"
          ? []
          : p.kind === "pairs" && darkAt.length === sides.length
            ? [sides.length - 1]
            : first(sides, darkAt, p.title);
  const tens = /^log/.test(p.scale),
    atOnce =
      SPOKEN.test(text) ||
      theirs.some((t) => t.theirs?.up.scale === "tens" || t.theirs?.along.scale === "tens") ||
      wideApart(n.v) ||
      (/^log both$/.test(p.scale) && wideApart(n.at?.v ?? []));
  const set: NonNullable<Recipe["set"]> = {
    shape: p.kind as Shape,
    dp,
    inOrder: n.inOrder || runs(n.names),
    ...(n.how ? { how: n.how } : {}),
    ...(unit ? { unit } : {}),
    ...(n.pct ? { pct: true } : {}),
    ...(tens && atOnce ? { log: p.scale } : {}),
    ...(n.at?.said ? { stepsSaid: n.at.said } : {}),
    ...(parts.length ? { darkAt: parts.map((k) => sides[k]!) } : along.length ? { darkAt: along } : {}),
    ...(lim ? { low: lim.low, high: lim.high, limit: squash(p.limit.name), limitOn: lim.on } : {}),
    ...(p.kind === "cloud" && FITS.test(text) ? { fit: true } : {}),
  };
  if (tens && atOnce && n.v.some((v) => v !== null && v <= 0))
    return { cant: "A log scale can't show a number that is nought or less, and there is one." };

  const cloud = p.kind === "cloud",
    // "Sprint time (s) against jump height (cm)" names the two scales, the upright one first.
    [up, along2] = cloud ? p.measure.split(/\s+(?:against|versus|vs\.?)\s+/i) : [],
    names = {
      v: capital(cloud ? p.across[1] || (along2 && up) || n.called?.v || p.measure : p.measure),
      at: capital(p.acrossName || (cloud ? p.across[0] || along2?.replace(/,\s*(?:one|each)\b.*$/i, "") || n.called?.at : n.called?.at) || ""),
      row: squash(p.oneIs).replace(/^(?:one|an?|each|every)\s+(?=\S)/i, ""),
    };
  if (p.kind === "lines") Object.assign(set, eachIs(p, n, names, paper));
  const base: Recipe = {
    v: 1,
    form: "asked",
    set,
    table: "T1",
    y: ["v"],
    by: "name",
    names,
    title: "",
    minis: [],
    facts: [],
    stated: [],
    from: n.from,
    origin: "ai",
    misses: [],
    ...(n.notes.length ? { notes: n.notes } : {}),
    // Everything dark is nothing dark: where the finding is about them all, the one the title names first is.
    ...(dark.length ? { strongs: dark.map((k) => n.names[k]!) } : {}),
  };
  Object.assign(set, noteAt(p, n));
  if (p.kind === "whole" && parts.length > 1) {
    const mine = { recipe: base, data },
      sum = form.facts(read(mine)).find((f) => f.key.startsWith("sum:"));
    if (sum && written(`${p.finding}. ${p.title}`).some((w) => Math.abs(w.v - sum.value) <= 0.5 * 10 ** -(w.dp ?? 0) + 1e-9)) set.together = true;
  }

  const said = worded(base, data, { title: p.title, note: p.note.text, tested: p.tested }, n, text, paper);
  if (isCant(said)) return said;
  const recipe = said.recipe;
  const g: Checked = { recipe, data };
  const second = tens && !atOnce && n.v.every((v) => v === null || v > 0);
  return {
    g,
    differs: copied ? [] : differing(p, g, unit),
    ...(second ? { how: { recipe: { ...recipe, set: { ...recipe.set, log: p.scale } }, data } } : {}),
  };
}

/** The words of a graph, tied to its numbers: the title, the note its settings hold and the line on what was tested. The title that says a number nobody can show stops the graph. */
export function worded(
  base: Recipe,
  data: PlotData,
  w: { title: string; note: string; tested: string },
  n: Pick<Numbers, "names" | "v" | "at" | "of">,
  text: string,
  paper: Paper | null,
): { recipe: Recipe } | Cant {
  const set = base.set!;
  // The words last: every number in them is the picture's own or the write-up's, or the words can't stand.
  const words = w.title.trim().split(/\s+/).length;
  if (!w.title.trim()) return { cant: "The plan has no title." };
  if (words > PLOT_LIMITS.titleMost) return { cant: `The title has ${words} words, and ${PLOT_LIMITS.titleWords} is the most.` };
  const ties = new Ties(
      bearing(form.facts(read({ recipe: { ...base, title: w.title }, data })), `${w.title}. ${w.note}`, text),
      `${text}\n${Object.values(base.names).join(". ")}\n${paper ? cardsText(paper) : ""}`,
      "T1",
      callings(data),
    ),
    title = ties.tie(squash(w.title));
  if (title.loose.length) return { cant: `The title says ${listed(title.loose)}, which is nowhere in the picture or the write-up.` };
  const note = set.noteText ? ties.tie(String(set.noteText)) : null,
    tested = squash(w.tested) && w.tested.trim().split(/\s+/).length <= PLOT_LIMITS.testedWords ? unproven(w.tested, n, text, paper) : true;
  delete set.noteText;
  const recipe: Recipe = {
    ...base,
    title: title.words,
    ...(note && !note.loose.length ? { note: note.words } : {}),
    ...(squash(w.tested) && !tested ? { tested: squash(w.tested) } : {}),
    facts: ties.facts.slice(0, PLOT_LIMITS.facts),
    stated: ties.stated,
  };
  const good = RecipeSchema.safeParse(recipe);
  if (!good.success) return { cant: `The plan doesn't fit a graph: ${good.error.issues[0]?.path.join(".")}, ${good.error.issues[0]?.message}.` };
  return { recipe };
}

/** What the plan calls one may be the line or the dot on it: a "station" is the dot where the lines are the species found at each. */
function eachIs(p: AskedPlan, n: Numbers, names: { at: string; row: string }, paper: Paper): { each?: string } {
  const one = names.row;
  // "Company A" and "Company B" are the companies.
  if ((p.file.by && akin(one, p.file.by)) || (n.names.length > 1 && n.names.every((q) => akin(one, q)))) return {};
  if (n.names.length < 2 || akin(one, names.at) || /\b(?:mean|average|median|total|reading|error)\b/i.test(one)) return { each: "dot" };
  // "Patient", where patients are what is counted, is neither the line nor the dot.
  const place = names.at.split(/[,(]/)[0]!.trim();
  if (akin(one, p.measure) && place && place.split(" ").length < 4) {
    names.row = low(place);
    return { each: "dot" };
  }
  const heads = paper.grids.flatMap((g) =>
    g.cells
      .slice(0, 4)
      .flatMap((top, i) =>
        top.flatMap((h, c) => (h.split(" ").length < 4 && akin(one, h) ? [g.cells.slice(i + 1).map((r) => bare(r[c] ?? ""))] : [])),
      ),
  );
  return heads.length && !heads.some((c) => n.names.some((q) => c.includes(bare(q)))) ? { each: "dot" } : {};
}

/** The picture's numbers that words may be tied to. "Below 1" beside a value of 1.12 is the 1 the write-up speaks of, and not that value rounded. */
function bearing(facts: Vouched[], words: string, text: string): Vouched[] {
  const there = written(text),
    whole = written(words).filter((w) => w.dp === 0 && there.some((t) => t.v === w.v && t.dp === 0));
  return facts.filter((f) => !whole.some((w) => Math.abs(f.value - w.v) > 0.03 * Math.abs(w.v) && Math.abs(f.value - w.v) <= 0.5));
}
/** Whether the line on how much was measured holds a number that nobody can show: neither the write-up's, nor one code can count in the tables and the picture, nor two others of the line added up. */
function unproven(line: string, n: Pick<Numbers, "names" | "v" | "at" | "of">, text: string, paper: Paper | null): boolean {
  const lost = new Set(new Ties([], text).tie(line).loose.map((t) => written(t)[0]?.v ?? NaN)),
    all = written(line).map((w) => w.v),
    known = all.filter((v) => !lost.has(v)),
    sum = (l: readonly (number | null)[]) => l.reduce<number>((a, v) => a + (v ?? 0), 0),
    counts = new Set([
      ...(paper?.m.tables.map((t) => t.n) ?? []),
      ...(paper?.grids.map((g) => g.n) ?? []),
      n.names.length,
      n.v.filter((v) => v !== null).length,
      new Set(n.at?.v ?? []).size,
      ...(n.of ? [sum(n.of)] : []),
      ...known.flatMap((a, i) => known.slice(i + 1).map((b) => a + b)),
    ]);
  return [...lost].some((v) => !counts.has(v));
}

/** A straight line is drawn where the write-up speaks of one. */
const FITS =
  /\b(?:(?:best|straight|fitted|regression|trend)[\s-]*(?:fit(?:ting)?\s*)?line|line of best fit|linear (?:fit|regression|model)|regression(?! test)|least squares|trend ?line|(?:gradient|slope) (?:of|was|is) (?:(?:the|a|this|that|our|my) )?(?:line|fit|graph|plot|[-\u2212]?\d))/i;
export const capital = (t: string): string => squash(t).replace(/^[a-z](?=[a-z]+(?:['\u2019][a-z]+)?(?:[\s,-]|$))/, (c) => c.toUpperCase());
const cardsText = (paper: Paper): string =>
  paper.grids
    .map((g) =>
      g.cells
        .slice(0, 80)
        .map((r) => r.join(" "))
        .join("\n"),
    )
    .join("\n")
    .slice(0, 60_000);

function tooFew(kind: AskedPlan["kind"], n: Numbers): string | null {
  const marks = new Set(n.v.flatMap((v, i) => (v === null && kind !== "dates" ? [] : [`${n.row[i]}|${n.at?.v[i] ?? ""}`]))).size,
    places = new Set(n.at?.v.filter((_, i) => n.v[i] !== null) ?? []).size;
  if (kind === "lines" && places < 2) return "A line needs two places along the bottom or more, and there is one.";
  if (kind === "lines" && n.names.length > 8) return `There are ${n.names.length} lines, and eight is the most.`;
  if ((kind === "pairs" || kind === "sides") && (n.at?.steps?.length ?? 0) > 3)
    return `Each row has ${n.at!.steps!.length} numbers, and ${kind} have two or three.`;
  if (kind === "dots" && n.names.length > 40) return `There are ${n.names.length} rows, and 40 is the most a list can hold.`;
  if ((kind === "cloud" || kind === "dates") && marks < 3)
    return `There ${marks === 1 ? "is one mark" : `are ${marks} marks`}, too few for ${kind === "cloud" ? "a cloud" : "a line of dates"}.`;
  return null;
}
/** The unit as it follows a number: "%", "J", "mm". Words of the trade and long units stay on the scale's name alone. */
function shortUnit(p: AskedPlan, column?: string): string | undefined {
  const measure = p.measure,
    // "Heart rate (bpm) and power (W)", or a row each: a number of one can't wear the unit of the other.
    own = new Set([measure, ...p.rows.map((r) => r.name)].flatMap((t) => (t === measure ? inBrackets(t) : (measured(t).unit ?? []))));
  if (own.size > 1) return undefined;
  // "Mean impact energy absorbed, J, at each temperature": a unit between two commas, or the file's own where the measure says it too.
  const inside = measure
      .split(/[,(]\s*/)
      .map((t) => t.replace(/\).*$/, "").trim())
      .find((t) => isUnit(t)),
    m = measured(measure),
    // Beside a scale in "mg per 100 g" a number stands bare: "8.6 mg" would be half the unit.
    u = m.unit ? afterNumber(m) : (inside ?? (column && new RegExp(`(?<!\\w)${esc(column)}(?!\\w)`).test(measure) ? column : undefined));
  return u && (/^[%£$€°]/.test(u) || (u.length <= 5 && !/^(?:times|out|per|n|no|mean|number|count|score)$/i.test(u))) ? u : undefined;
}
const inBrackets = (t: string): string[] => [...t.matchAll(/\(([^()]+)\)/g)].map((m) => m[1]!.trim()).filter(isUnit);
/** Names that are steps, ages or amounts, already going one way. */
export function runs(names: readonly string[]): boolean {
  const at = stepsOf(names);
  return !!at && (at.every((v, i) => !i || v > at[i - 1]!) || at.every((v, i) => !i || v < at[i - 1]!));
}
/** Of the names the finding is about, those drawn dark: all of them where others stand beside them, and otherwise the one the title says first. */
export function first(names: readonly string[], strong: readonly number[], title: string): number[] {
  if (strong.length < names.length || names.length < 2) return strong.slice(0, 2);
  const T = ` ${bare(title)} `,
    own = names.map((n) =>
      bare(n)
        .split(" ")
        .filter((w) => names.filter((o) => ` ${bare(o)} `.includes(` ${w} `)).length === 1),
    ),
    at = own.map((w) => Math.min(...[...w, Infinity].map((q) => (typeof q === "string" && T.includes(` ${q}`) ? T.indexOf(` ${q}`) : Infinity))));
  return [strong.reduce((a, k) => (at[k]! < at[a]! ? k : a))];
}

/** How many decimals the picture prints: as many as the write-up gives these very numbers, and otherwise no more than about three figures. */
export function figuresOf(n: Numbers, text: string, unit?: string): number {
  const V = middles(n),
    votes = new Map<number, number>();
  for (const w of written(text))
    if ((w.dp > 0 || Math.abs(w.v) >= 10) && (!w.unit || !unit || w.unit === unit) && V.some((v) => Math.abs(v - w.v) <= 0.5 * 10 ** -w.dp + 1e-9))
      votes.set(w.dp, (votes.get(w.dp) ?? 0) + (w.unit ? 3 : 1));
  const best = [...votes].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0],
    top = Math.max(...V.map(Math.abs), 0),
    plain = top >= 100 ? 0 : top >= 10 ? 1 : top >= 1 ? 2 : 3;
  return Math.min(best ?? plain, n.how ? n.dp + 2 : n.dp, 6);
}
/** The numbers as drawn: the middle of the readings where there are several. */
function middles(n: Numbers): number[] {
  const g = read({
    recipe: {
      form: "asked",
      set: { shape: "dots", ...(n.how ? { how: n.how } : {}) },
      facts: [],
      stated: [],
      names: {},
      title: "",
      y: ["v"],
    } as unknown as Recipe,
    data: dataOf(n),
  });
  return marksOf(g).flatMap((m) => (m.v === null ? [] : [m.v]));
}
function dataOf(n: Numbers): PlotData {
  const real = n.v.filter((v): v is number => v !== null && v !== 0).map(Math.abs),
    // Decimals enough to keep four figures of the smallest.
    keep = Math.min(100, Math.max(n.dp, real.length && Math.min(...real) < 0.001 ? 4 - Math.floor(Math.log10(Math.min(...real))) : 0)),
    say = n.said?.map((t) => (t && figures(t) <= 4 ? t : ""));
  return {
    rows: n.v.length,
    cols: [
      { name: "name", type: "group", levels: n.names, v: n.row },
      ...(n.at
        ? [
            n.at.steps
              ? { name: "at", type: "group" as const, levels: n.at.steps, v: n.at.v }
              : n.at.date
                ? { name: "at", type: "date" as const, v: n.at.v }
                : { name: "at", type: "number" as const, dp: n.at.dp, v: n.at.v.map((v) => (v === null ? null : Math.round(v * 10 ** n.at!.dp))) },
          ]
        : []),
      {
        name: "v",
        type: n.days ? "date" : "number",
        dp: keep,
        v: n.v.map((v) => (v === null ? null : Math.round(v * 10 ** keep))),
        ...(say?.some(Boolean) ? { say } : {}),
      },
      ...(n.of ? [{ name: "of", type: "number" as const, dp: 0, v: n.of }] : []),
    ],
  };
}
const figures = (t: string): number => t.replace(/e.*$/i, "").replace(/\D/g, "").replace(/^0+/, "").length;

/** The limit's two ends, each of them in the source. */
function limitIn(p: AskedPlan, n: Numbers, text: string, paper: Paper): { low: number; high: number; on: "values" | "across" } | Cant | null {
  const { low, high, on } = p.limit;
  if (!squash(low) && !squash(high)) return null;
  const across = on === "across",
    at = (t: string): number | null => {
      if (across && n.at?.date) return parseDay(squash(t))?.d ?? null;
      const k = across && n.at?.steps ? meant(n.at.steps, t) : -1;
      return k >= 0 ? k : (cellNumbers(t)[0]?.v ?? written(t)[0]?.v ?? null);
    },
    a = at(low || high),
    b = at(high || low);
  if (a === null || b === null) return { cant: `The limit "${low || high}" holds no number.` };
  if (across && n.at?.steps && (meant(n.at.steps, low || high) < 0 || meant(n.at.steps, high || low) < 0))
    return { cant: `The limit is at "${low || high}", which is no place along the bottom.` };
  if (across ? !n.at?.steps && !n.at?.date : true) {
    const there = [...written(`${text}\n${p.measure}`), ...paper.grids.flatMap((g) => g.cells.flat().flatMap((c) => cellNumbers(c)))].map((w) =>
        Math.abs(w.v),
      ),
      lost = [a, b].find((v) => !there.some((w) => Math.abs(w - Math.abs(v)) < 1e-9));
    if (lost !== undefined) return { cant: `The limit ${number(lost, 0) === String(lost) ? lost : low || high} is nowhere in the source.` };
  }
  return { low: Math.min(a, b), high: Math.max(a, b), on: across ? "across" : "values" };
}

/** Which mark the note is on: its row, its place along the bottom, and, where the note is about one reading behind an average, that reading. With no such mark there is no note. */
export function noteAt(p: Pick<AskedPlan, "note" | "kind">, n: Numbers): NonNullable<Recipe["set"]> {
  const { text, on, at } = p.note;
  if (!squash(text) || squash(text).split(" ").length > PLOT_LIMITS.noteWords + 2) return {};
  let row = n.names.length === 1 ? 0 : meant(n.names, on),
    place: number | undefined;
  const steps = n.at?.steps,
    // "FY2025" stands at 2025 along the bottom.
    named = n.at?.said ? [...new Set(n.at.v)].filter((v): v is number => v !== null).sort((a, b) => a - b)[meant(n.at.said, at)] : undefined,
    said = named ?? cellNumbers(at)[0]?.v ?? written(at)[0]?.v;
  // The note may be on one of the places or sides, and not on a row.
  if (row < 0 && steps && meant(steps, on) >= 0) {
    place = meant(steps, on);
    if (n.names.length === 1) row = 0;
  }
  // On a part of several wholes, the number says which of them.
  if (row < 0 && place !== undefined && said !== undefined) row = n.row[n.v.findIndex((v, i) => v === said && n.at!.v[i] === place)] ?? -1;
  if (row < 0) return {};
  if (place === undefined && n.at) {
    const step = steps ? meant(steps, at) : -1;
    if (step >= 0) place = step;
    else if (n.at.date) {
      const day = parseDay(squash(at))?.d;
      place = day !== undefined && n.at.v.includes(day) ? day : undefined;
    } else if (!steps && said !== undefined && n.at.v.some((v, i) => v === said && n.row[i] === row)) place = said;
  }
  const mine = n.v.flatMap((v, i) => (v !== null && n.row[i] === row && (place === undefined || !n.at || n.at.v[i] === place) ? [i] : [])),
    // "97 J kept in the mean", or "600": a number of the note's own that is one of the readings behind this mark.
    told = [...written(text).map((w) => w.v), ...(said === undefined || said === place ? [] : [said])],
    reading = n.how ? mine.find((i) => told.some((v) => Math.abs(v - n.v[i]!) < 1e-9)) : undefined,
    mark = reading ?? (place === undefined && said !== undefined ? mine.find((i) => Math.abs(n.v[i]! - said) < 1e-9) : undefined);
  // A line and a cloud have many marks for one name, and the note is about one of them.
  if (reading === undefined && mark === undefined && place === undefined && mine.length > 1 && ["lines", "cloud"].includes(p.kind)) return {};
  if (!mine.length) return {};
  const where = place ?? (mark === undefined ? undefined : (n.at?.v[mark] ?? undefined));
  return {
    noteText: squash(text),
    noteRow: n.names[row]!,
    ...(where === undefined ? {} : { noteAt: where }),
    ...(reading === undefined ? {} : { noteReading: reading }),
  };
}

/** The numbers of the finding, in the measure's own unit, that no mark of the picture gives. Only for a picture code worked out: the eye is told of them. */
function differing(p: AskedPlan, g: Checked, unit: string | undefined): string[] {
  const G = read(g),
    pct = p.kind === "shares",
    all = marksOf(G).filter((m) => m.v !== null),
    // How closely the dots of a cloud keep to a line is a number of the picture's too.
    r =
      p.kind === "cloud"
        ? fitLine(
            all.map((m) => m.at!),
            all.map((m) => m.v!),
          )?.r
        : undefined,
    V = [...all.flatMap((m) => (pct ? [share(G, m) ?? NaN, m.v!] : [m.v!])), ...(r === undefined ? [] : [r])],
    want = written(p.finding).filter(
      (w: Written) => !callings(g.data).some((t) => t.includes(w.text)) && (pct ? w.unit === "%" : unit ? w.unit === unit : w.dp > 0),
    );
  if (!want.length || want.some((w) => V.some((v) => Math.abs(v - w.v) <= 0.5 * 10 ** -w.dp + 1e-9))) return [];
  return want.map((w) => w.text);
}
