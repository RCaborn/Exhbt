import type { Numbers } from "./asked-numbers";
import { madeOf } from "./stages-made";
import { type AskedPlan, bare, type Cant, isCant, listed, meant } from "./asked-plan";
import { fromFile } from "./asked-file";
import { timeOf, timeSaid } from "./clock";
import { fromRows } from "./asked-rows";
import type { Checked } from "./draw";
import { marksOf, share, type Shape } from "./draw/asked/marks";
import { stepsOf } from "./draw/order";
import { median } from "./draw/scale";
import { number } from "./draw/text";
import { limitSide, multiplying, noLine, runsDown, twoNames, unsaid } from "./asked-axes";
import { momentOf } from "./asked-moment";
import { markOf } from "./asked-one";
import { raisedWords } from "./raised-words";
import { akin, asked as form } from "./forms/asked";
import { read } from "./forms";
import { callings, low, Ties } from "./forms/kit";
import type { Vouched } from "./forms/types";
import { PLOT_LIMITS } from "./limits";
import { afterNumber, measured, pieces } from "./measure";
import { esc, fitLine, isUnit, parseDay, squash } from "./num";
import type { Paper } from "./paper";
import type { RawTable } from "./read";
import type { Material } from "./read-all";
import type { Settled } from "./card";
import { type PlotData, type Recipe, RecipeSchema } from "./recipe";
import { cellNumbers, type Written, written } from "./written";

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
    // The two of a cloud are the names of its scales, and keep theirs.
    across: p0.kind === "cloud" ? p0.across.map(squash) : p0.across.map((a) => a.replace(/\s*\((?:%|[^\d\s()]{1,3})\)$/, "")),
    measure: unsaid(measureAlone(p0.measure)),
    acrossName: unsaid(p0.acrossName),
    title: squash(p0.title).replace(/(?<!\.)\.$/, ""),
  };
  if (p.kind === "none") return { cant: "The plan says that no number proves the finding." };
  const text = ("wrote" in m ? m.wrote : undefined) ?? m.text,
    copied = p.rows.some((r) => r.values.some((v) => squash(v))) || !p.file.table,
    n = copied ? fromRows(p, paper) : fromFile(p, paper);
  if (isCant(n)) return n;
  // A cloud's measure names both its scales, and that is how they are told apart.
  if (p.kind !== "cloud")
    p.measure = measureOver(
      p.measure,
      [p.acrossName, p.kind === "lines" ? (n.called?.at ?? "") : ""],
      !copied && ["average", "median"].includes(p.file.how) ? readingsEach(n) : [],
    );
  if (
    !copied &&
    !["shares", "whole"].includes(p.kind) &&
    (p.file.how === "count" || (!p.file.how && !p.file.y.length)) &&
    NO_COUNT.test(p.measure) &&
    !A_COUNT.test(p.measure)
  )
    return {
      cant: `The measure is "${squash(p.measure)}", and a count of the file's rows is not that. Ask for the number the measure names, or name what is counted.`,
    };
  n.names = n.names.map(capital);
  if (n.at?.steps) n.at.steps = n.at.steps.map(capital);
  // A mark may be named by the file's code or by the name the plan gives that code.
  if (!copied && p.file.called.length) {
    const as = (s: string): string => p.file.called.find((c) => bare(c.value) === bare(s) && meant(n.names, s) < 0)?.name ?? s;
    p.strong = p.strong.map(as);
    p.note = { ...p.note, on: as(p.note.on) };
  }
  if (n.moments) {
    // A note on "4 March" at "10:13" is on that moment, and the scale is no longer of the hour alone.
    const day = (s: string): string => p0.file.called.find((c) => bare(c.name) === bare(s))?.value ?? s;
    if (parseDay(squash(day(p0.note.on)))) p.note = { ...p.note, on: "", at: `${squash(day(p0.note.on))} ${squash(p.note.at)}` };
    if (/\b(?:hours?|time|clock)\b/i.test(p.acrossName)) p.acrossName = "";
    if (squash(p.oneIs) && /^(?:day|date)$/i.test(squash(p.oneIs))) p.oneIs = "";
  }
  if (n.codes) {
    const called = (q: string): string => (/^[01]$/.test(squash(q)) ? n.codes![squash(q) as "0" | "1"] : q);
    p.strong = p.strong.map(called);
    p.note = { ...p.note, on: called(p.note.on) };
  }
  if (n.codeOf) {
    const at = (s: string): string => n.codeOf![bare(s)] ?? s;
    p.strong = p.strong.map(at);
    // A note that says somebody's code would put it on the page.
    const told = p.note.text.split(/[^\p{L}\p{N}]+/u).some((w) => w && n.codeOf![bare(w)] && /[a-z]/i.test(w));
    p.note = told ? { text: "", on: "", at: "" } : { ...p.note, on: at(p.note.on) };
  }
  const few = tooFew(p.kind, n);
  if (few) return { cant: few };
  // "Heart rate, bpm" and "Power, W" can't stand on one scale.
  const own = p.kind === "whole" || p.kind === "shares" ? [] : ownUnits(n.names);
  if (own.length > 1)
    return { cant: `The rows are in different units (${listed(own)}), and one scale can't hold them. Draw the one that proves the finding.` };
  const units = (l: readonly string[]) => (l.length > 1 && l.every((q) => measured(q).unit) ? [...new Set(l.map((q) => measured(q).unit!))] : []),
    mixed = p.kind === "cloud" || p.kind === "dates" ? [] : [units(n.names), units(n.at?.steps ?? [])].find((u) => u.length > 1);
  if (mixed?.length)
    return { cant: `The numbers are in different units (${listed(mixed)}), and one scale can't hold them. Draw the one that proves the finding.` };
  const less = p.kind === "whole" ? n.v.findIndex((v) => v !== null && v < 0) : -1;
  if (less >= 0) return { cant: `A part of a whole can't be less than nought, and ${n.at?.steps?.[n.at.v[less]!] ?? "one"} is. Ask for "dots".` };
  const lim = limitIn(p, n, text, paper);
  if (lim && isCant(lim)) return lim;
  const nowhere =
    p.kind === "lines" && n.at && !n.at.steps
      ? n.names.filter((_, r) => {
          const own = [...n.row.keys()].filter((i) => n.row[i] === r && n.at!.v[i] !== null);
          return noLine(
            own.map((i) => n.at!.v[i]!),
            own.map((i) => n.v[i] ?? null),
            /^log/.test(p.scale),
          );
        })
      : [];
  if (nowhere.length)
    return {
      cant: `The line for ${nowhere[0]} jumps up and down hundreds of times, so it would be a solid block. Ask for "cloud", with a dot for each.`,
    };

  const upright =
      p.kind === "cloud"
        ? (p.across[1] ?? twoNames(p.measure, n.called?.at && n.called.v ? { up: n.called.v, along: n.called.at } : undefined)?.up)
        : undefined,
    // Of a cloud's two measures the upright one's unit is the numbers' own.
    unit = n.days || n.clock ? undefined : (n.unit ?? shortUnit(upright ? { ...p, measure: upright, rows: [] } : p, n.column)),
    shares = p.kind === "shares",
    dp = (shares && !n.pct) || n.days ? 0 : n.clock ? n.dp : figuresOf(n, text, unit),
    data = dataOf(n),
    strong = [...new Set(p.strong.map((s) => meant(n.names, s)).filter((k) => k >= 0))],
    sides = n.at?.steps ?? [],
    darkAt = [...new Set(p.strong.map((s) => meant(sides, s)).filter((k) => k >= 0))],
    // Two lines that the finding tells apart by nothing are still two: the later one is dark.
    dark = p.kind === "lines" && n.names.length === 2 && !strong.length ? [1] : first(n.names, strong, p.title, middleOf(n)),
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
          : ["sides", "pairs"].includes(p.kind) && (!darkAt.length || darkAt.length === sides.length)
            ? found(sides, titled(sides, p.title), !darkAt.length ? [] : p.kind === "pairs" ? [sides.length - 1] : first(sides, darkAt, p.title))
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
    inOrder: !n.unnamed && (n.inOrder || runs(n.names)),
    ...(n.unnamed ? { unnamed: true } : {}),
    ...(n.how ? { how: n.how } : {}),
    ...(n.readingIs ? { readingIs: n.readingIs } : {}),
    ...(unit ? { unit } : {}),
    ...(n.pct ? { pct: true } : {}),
    ...(n.clock ? { clock: n.clock } : {}),
    ...(n.clockAt ? { clockAt: n.clockAt } : {}),
    ...(tens && atOnce ? { log: p.scale } : {}),
    ...(n.at?.said ? { stepsSaid: n.at.said } : {}),
    ...(parts.length ? { darkAt: parts.map((k) => sides[k]!) } : along.length ? { darkAt: along } : {}),
    ...(lim
      ? { low: lim.low, high: lim.high, limit: lim.name ?? squash(p.limit.name), limitOn: lim.on, ...(lim.name ? { limitDay: true } : {}) }
      : {}),
    ...(p.kind === "cloud" && FITS.test(text) ? { fit: true } : {}),
  };
  if (tens && atOnce && n.v.some((v) => v !== null && v <= 0))
    return { cant: "A log scale can't show a number that is nought or less, and there is one." };

  const cloud = p.kind === "cloud",
    // "Sprint time (s) against jump height (cm)" names the two scales, the upright one first.
    two = cloud ? twoNames(p.measure, n.called?.at && n.called.v ? { up: n.called.v, along: n.called.at } : undefined) : null,
    names = {
      v: capital(cloud ? p.across[1] || two?.up || n.called?.v || p.measure : p.measure),
      at: capital(p.acrossName || (cloud ? p.across[0] || two?.along || n.called?.at : n.called?.at) || ""),
      row: "",
    },
    mark = markOf(p, n, names.at, paper);
  names.row = mark.row;
  if (n.clock) names.v = timeSaid(names.v, n.clock);
  if (n.clockAt) names.at = timeSaid(names.at, n.clockAt);
  set.measure = names.v;
  if (mark.each) set.each = mark.each;
  const made = madeOf(p, n, copied, Math.max(0, ...paper.m.tables.map((t) => t.n)));
  if (made) set.made = made;
  if (cloud && lim) set.limitOn = limitSide(p.limit.name, p.measure, names.v, names.at) ?? lim.on;
  // Octaves and dilutions stand an even step apart, as the names of steps do, and the scale says so.
  if (p.kind === "lines" && !p.scale && n.at && !n.at.steps && !n.days && multiplying(n.at.v.filter((v): v is number => v !== null)))
    set.log = "along";
  const base: Recipe = {
    v: 1,
    form: "asked",
    set,
    table: "T1",
    y: ["v"],
    by: "name",
    names,
    ...(cloud && runsDown(names.v, text) ? { flip: true } : {}),
    title: "",
    minis: [],
    facts: [],
    stated: [],
    from: n.from,
    origin: "ai",
    misses: [],
    ...(n.notes.length || lim?.note ? { notes: [...n.notes, ...(lim?.note ? [lim.note] : [])] } : {}),
    // Everything dark is nothing dark: where the finding is about them all, the one the title names first is.
    ...(dark.length ? { strongs: dark.map((k) => n.names[k]!) } : {}),
  };
  const { noteWrong, ...noted } = noteAt(p, n);
  Object.assign(set, noted);
  if (p.kind === "whole" && parts.length > 1) {
    const mine = { recipe: base, data },
      sum = form.facts(read(mine)).find((f) => f.key.startsWith("sum:"));
    if (sum && written(`${p.finding}. ${p.title}`).some((w) => Math.abs(w.v - sum.value) <= 0.5 * 10 ** -(w.dp ?? 0) + 1e-9)) set.together = true;
  }

  const said = worded(base, data, { title: p.title, note: p.note.text, tested: p.tested }, n, text, paper);
  if (isCant(said)) return said;
  const recipe = said.recipe;
  // A note about no one mark of the picture is still the student's own word on the numbers, and is kept with how they were read.
  if (
    squash(p.note.text) &&
    !noted.noteText &&
    !noteWrong &&
    !new Ties(form.facts(read({ recipe: base, data })), text, "T1", callings(data)).tie(squash(p.note.text)).loose.length
  ) {
    const where = [p.note.on, p.note.at].map(squash).filter((w, k, all) => w && !(k === 0 && all[1] && n.names.length === 1));
    recipe.notes = [...(recipe.notes ?? []), `${squash(p.note.text).replace(/\.$/, "")}${where.length ? ` (${where.join(", ")})` : ""}.`];
  }
  const g = raisedWords({ recipe, data }, copied);
  const second = tens && !atOnce && n.v.every((v) => v === null || v > 0);
  return {
    g,
    differs: [...(noteWrong ? [squash(p.note.text)] : []), ...(copied || n.clock ? [] : differing(p, g, unit))],
    ...(second ? { how: { recipe: { ...g.recipe, set: { ...g.recipe.set, log: p.scale } }, data: g.data } } : {}),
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
  // "1:39" is one time, which the ties above pass by.
  const times = (w.title.match(/(?<![\d:])\d{1,3}:[0-5]\d(?::[0-5]\d)?(?![\d:])/g) ?? []).filter(
    (t) => !`${text}\n${paper ? cardsText(paper) : ""}`.includes(t) && !data.cols.some((c) => c.say?.includes(t)),
  );
  if (times.length) return { cant: `The title says ${listed(times)}, which is nowhere in the picture or the write-up.` };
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
/** What a plan says to code, or about the picture itself, inside the name of its measure: "(code must run the survival method)", "CNR is not on this graph". A reader gets the measure alone. */
const TO_CODE =
  /^\W*(?:the )?code (?:must|should|will|needs?|has to|counts?|sums?|adds?|shows?|works?|runs?|draws?|computes?|calculates?|splits?)\b|\b(?:not|isn't|aren't) (?:shown )?(?:on|in) (?:this|the) (?:graph|chart|picture|plot|figure)\b/i;
export function measureAlone(t: string): string {
  const out = t
    .replace(/\s*\(([^()]*)\)/g, (all, inside: string) => (TO_CODE.test(inside) ? "" : all))
    .split(/(?<=[.;])\s+(?=\p{L})/u)
    .filter((s) => !TO_CODE.test(s))
    .join(" ")
    .trim();
  return /\p{L}{3}/u.test(out) ? (out === t.trim() ? t : out.replace(/[;.,]$/, "")) : t;
}
/** How many readings stand behind each average or median. */
const readingsEach = (n: Numbers): number[] => {
  const all = new Map<string, number>();
  if (n.how) n.v.forEach((v, i) => v !== null && all.set(`${n.row[i]}|${n.at?.v[i] ?? ""}`, (all.get(`${n.row[i]}|${n.at?.v[i] ?? ""}`) ?? 0) + 1));
  return [...all.values()];
};
const AGAINST = /^(?:by|against|versus|vs\.?|at (?:each|every)|for (?:each|every)|per)\s+(?:the\s+)?/i,
  /** Two and up. */ COUNTS = ["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"],
  MIDDLE = /^(?:the )?(?:average|mean|median)s? (?:of|from|over|across|per|for)\b/i;
/**
 * The measure without what the picture says in its own place. "By pNPP substrate in mM" is the scale along the bottom, and gave the enzyme's rates its mM. "Median of
 * three readings per point" stands under the title, counted from the file: one of the points had two.
 */
export function measureOver(t: string, across: readonly string[], each: readonly number[]): string {
  const parts = pieces(squash(t)),
    names = across.flatMap((a) => [bare(measured(a).name), bare(squash(a.split(/[,(]/)[0]!))]).filter((a) => /\p{L}{3}/u.test(a)),
    said = (s: string): boolean => {
      const what = bare(measured(s).name);
      return names.some((a) => a === what || akin(a, what));
    },
    // "Average of three answers from 1 to 7" is how one student's score is made, and stays: there are 60 students in each average, and no three of anything.
    ours = (s: string): boolean => {
      const n = COUNTS.flatMap((w, k) => (new RegExp(`\\b${w}\\b`, "i").test(s) ? [k + 2] : [])).concat(
        (s.match(/(?<![\d.])\d{1,4}(?![\d.])/g) ?? []).map(Number),
      );
      return n.every((v) => v >= Math.min(...each) && v <= Math.max(...each));
    },
    over = (s: string): boolean => AGAINST.test(s) && said(s.replace(AGAINST, "")),
    units = across.flatMap((a) => [measured(a).unit, measured(a).tail]).filter(Boolean),
    kept = parts.filter(
      (s, i) =>
        !i ||
        !(
          over(s) ||
          // "Against lead thickness, mm": the unit goes with what it is of.
          (over(parts[i - 1]!) && units.includes(measured(`x, ${s}`).unit ?? measured(`x, ${s}`).tail)) ||
          (each.length > 0 && MIDDLE.test(s) && !measured(`x, ${s}`).unit && ours(s))
        ),
    );
  // "Reaction rate against substrate concentration", in one piece.
  const m = /^(.{4,}?)\s+(?:against|versus|vs\.?)\s+(?:the\s+)?(.+)$/i.exec(kept[0]!);
  if (m && names.length && said(m[2]!) && (m[1]!.match(/\(/g)?.length ?? 0) === (m[1]!.match(/\)/g)?.length ?? 0)) kept[0] = m[1]!;
  return kept.length === parts.length && kept[0] === parts[0] ? t : kept.join(", ");
}
/** A count of rows under the name of a share, or of an average, is another number than the scale says. */
const NO_COUNT = /^\W*(?:[\p{L}'\u2019-]+\s){0,2}(?:share|percentage|proportion|per ?cent|mean|average|median)\b/iu,
  A_COUNT = /\b(?:counts?|numbers? of|total|how many|tally)\b/i;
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
      .map((t) => t.replace(/[);].*$/, "").trim())
      .find((t) => isUnit(t)),
    m = measured(measure),
    // Beside a scale in "mg per 100 g" a number stands bare: "8.6 mg" would be half the unit.
    u = m.unit ? afterNumber(m) : (inside ?? (column && new RegExp(`(?<!\\w)${esc(column)}(?!\\w)`).test(measure) ? column : undefined));
  return u && (/^[%£$€°]/.test(u) || (u.length <= 5 && !/^(?:times|out|per|n|no|mean|number|count|score)$/i.test(u))) ? u : undefined;
}
/** "Profit (£)" beside "Lamps sold (units)": the ends of the names, where every one has its own in brackets and one of them at least is a unit. */
function ownUnits(names: readonly string[]): string[] {
  const ends = names.map((n) => /\(([^()\d]{1,14})\)$/.exec(n)?.[1]?.trim() ?? "");
  return ends.every(Boolean) && ends.some(isUnit) ? [...new Set(ends)] : [];
}
const inBrackets = (t: string): string[] => [...t.matchAll(/\(([^()]+)\)/g)].map((m) => m[1]!.trim()).filter(isUnit);
/** Names that are steps, ages or amounts, already going one way. */
export function runs(names: readonly string[]): boolean {
  const at = stepsOf(names);
  return !!at && (at.every((v, i) => !i || v > at[i - 1]!) || at.every((v, i) => !i || v < at[i - 1]!));
}
/** Words a title and a file use for one thing. */
const SAME = [
  ["back", "rear"],
  ["women", "female", "females", "woman"],
  ["men", "male", "males", "man"],
  ["children", "child", "kids"],
];
/** Of the names the finding is about, those drawn dark: all of them where others stand beside them, and otherwise the one the title says first. */
export function first(names: readonly string[], strong: readonly number[], title: string, v: readonly (number | null)[] = []): number[] {
  if (strong.length < names.length || names.length < 2) return strong.slice(0, 2);
  // Of a before and an after, the finding is what came of it.
  const was = names.map((n) => /^(?:before|pre|baseline|start|old)\b/i.test(n));
  if (names.length === 2 && was[0] !== was[1]) return [was[0] ? 1 : 0];
  const T = ` ${bare(title)} `,
    own = names.map((n) =>
      bare(n)
        .split(" ")
        .filter((w) => names.filter((o) => ` ${bare(o)} `.includes(` ${w} `)).length === 1),
    ),
    // "Back room" is the one the file calls "Rear room".
    says = (q: string): number =>
      Math.min(...[q, ...SAME.filter((l) => l.includes(q)).flat()].map((w) => T.indexOf(` ${w}`)).filter((k) => k >= 0), Infinity),
    at = own.map((w) => Math.min(...w.map(says), Infinity));
  // The title names none of them in their own words. "Repaid a bit more" is about the highest, and "slowest" about the lowest where that is what it says.
  if (at.every((k) => k === Infinity) && v.length === names.length && v.every((q) => q !== null)) {
    const up = /\b(?:more|most|higher|highest|longer|longest|bigger|biggest|larger|largest|greater|greatest|above|heavier|taller)\b/i.test(title),
      down = /\b(?:less|least|fewer|fewest|lower|lowest|shorter|shortest|smaller|smallest|below|lighter)\b/i.test(title);
    if (up !== down) return [strong.reduce((a, k) => ((up ? v[k]! > v[a]! : v[k]! < v[a]!) ? k : a))];
  }
  return [strong.reduce((a, k) => (at[k]! < at[a]! ? k : a))];
}
/** The one number of each name, in the order of the names, for a list that has one each. */
function middleOf(n: Numbers): (number | null)[] {
  return n.names.map((_, r) => {
    const l = n.v.filter((v, i): v is number => v !== null && n.row[i] === r);
    return l.length && (l.length === 1 || n.how) ? (n.how === "median" ? median(l) : l.reduce((a, b) => a + b, 0) / l.length) : null;
  });
}
/** Of what was found and what it is held against, a label, a plan or a textbook's number, the first is the finding's. */
function found(sides: readonly string[], said: number[], other: number[]): number[] {
  if (said.length) return said;
  if (other.length) return other;
  const held = sides.map((q) =>
    /\b(?:label(?:led)?|target|planned|budget(?:ed)?|expected|predicted|theor(?:y|etical)|textbook|formula|published|reference|standard|forecast|claimed|accepted)\b/i.test(
      q,
    ),
  );
  if (sides.length !== 2) return [];
  if (held[0] !== held[1]) return [held[0] ? 1 : 0];
  const got = sides.map((q) => /\b(?:meas(?:ured)?|found|observed|actual|fitted|recorded)\b/i.test(q));
  return got[0] !== got[1] ? [got[0] ? 0 : 1] : [];
}

/** Words that join two states in a title, "fell after the change", and name neither of the two sides. */
const JOINS = /^(?:before|after|then|first|second|third|with|without|the|and|for|per|not)$/,
  /** Sides that are one thing with it and without it. */
  FACING: [RegExp, RegExp][] = [
    [/\bon\b/, /\boff\b/],
    [/\bwith\b/, /\bwithout\b/],
    [/\bin(?:side)?\b/, /\bout(?:side)?\b/],
    [/\byes\b/, /\bno\b/],
  ];
/**
 * The one side that the title speaks of: by its whole name, "clay" of clay and sand; by a word that no other side has, "swearing" for "Swear word"; or, of a thing
 * and its absence ("On path" and "Off path"), the thing itself, unless the title says the other.
 */
export function titled(sides: readonly string[], title: string): number[] {
  const T = ` ${bare(title)} `,
    said = sides.flatMap((q, k) => (T.includes(` ${bare(measured(q).name).replace(/ %$/, "")} `) ? [k] : []));
  if (said.length) return said.length === 1 ? said : [];
  const words = (t: string) => bare(t).split(" "),
    told = words(title),
    own = sides.flatMap((q, k) =>
      words(measured(q).name).some(
        (w) =>
          w.length > 2 &&
          /^\p{L}+$/u.test(w) &&
          !JOINS.test(w) &&
          !sides.some((o, i) => i !== k && words(o).includes(w)) &&
          told.some((t) => t === w || (w.length > 3 && t.length > 3 && (t.startsWith(w) || w.startsWith(t)))),
      )
        ? [k]
        : [],
    );
  if (own.length) return own.length === 1 ? own : [];
  const [a, b] = sides.map(bare);
  if (sides.length !== 2) return [];
  for (const [is, not] of FACING) {
    const k = is.test(a!) && not.test(b!) ? 0 : is.test(b!) && not.test(a!) ? 1 : -1;
    if (k < 0) continue;
    const rest = (t: string, w: RegExp) => t.replace(w, "").trim();
    if (rest([a!, b!][k]!, is) !== rest([a!, b!][1 - k]!, not)) continue;
    // "The mug without a lid": the title says the absence itself.
    if (not.test(T)) return [1 - k];
    return rest([a!, b!][k]!, is)
      .split(" ")
      .some((w) => w && told.includes(w))
      ? [k]
      : [];
  }
  return [];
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
    say = n.said?.map((t) => (t && (n.clock || figures(t) <= 4) ? t : ""));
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
function limitIn(
  p: AskedPlan,
  n: Numbers,
  text: string,
  paper: Paper,
): { low: number; high: number; on: "values" | "across"; name?: string; note?: string } | Cant | null {
  const { low, high, on } = p.limit;
  if (!squash(low) && !squash(high)) return null;
  const across = on === "across",
    at = (t: string): number | null => {
      if (across && n.at?.date) return parseDay(squash(t))?.d ?? null;
      const k = across && n.at?.steps ? meant(n.at.steps, t) : -1;
      const as = across ? n.clockAt : n.clock,
        time = as ? timeOf(t, as) : null;
      if (time !== null) return time;
      return k >= 0 ? k : (cellNumbers(t)[0]?.v ?? written(t)[0]?.v ?? null);
    },
    a = at(low || high),
    b = at(high || low);
  // A moment among years or months stands at its own day, where the write-up gives one.
  const day =
    across && p.kind === "lines" && squash(low || high) === squash(high || low)
      ? momentOf(n, p.limit.name, low || high, a ?? NaN, text, `${p.acrossName} ${p.measure}`)
      : null;
  if (day)
    return {
      low: day.at,
      high: day.at,
      on: "across",
      name: `${squash(p.limit.name) || "This day"}, ${day.said}`,
      note: `The point for each ${day.kind} stands at the middle of it, and the upright line at ${day.said}.`,
    };
  if (a === null || b === null) return { cant: `The limit "${low || high}" holds no number.` };
  if (across && n.at?.steps && (meant(n.at.steps, low || high) < 0 || meant(n.at.steps, high || low) < 0))
    return { cant: `The limit is at "${low || high}", which is no place along the bottom.` };
  if (across ? !n.at?.steps && !n.at?.date : true) {
    const there = [
        ...written(`${text}\n${p.measure}`),
        ...paper.grids.flatMap((g) => g.cells.flat().flatMap((c) => cellNumbers(c, false, across ? n.clockAt : n.clock))),
      ].map((w) => Math.abs(w.v)),
      // Nought is where a loss begins, and 100% is the very thing that others are a percentage of.
      plainly = (v: number) =>
        !across &&
        (v === 0 ||
          (v === 100 &&
            (n.unit === "%" || measured(p.measure).unit === "%" || /(?:\bper ?cent(?:age)?|%) of\b/i.test(`${p.measure} ${p.across.join(" ")}`))) ||
          // "Half lost": the half of a number that the source gives, where the limit's own name says half.
          PARTS.some(([word, k]) => word.test(p.limit.name) && there.some((w) => w > 0 && sameTo(w * k, v, low || high)))),
      lost = [a, b].find((v) => !plainly(v) && !there.some((w) => Math.abs(w - Math.abs(v)) < 1e-9));
    if (lost !== undefined) return { cant: `The limit ${number(lost, 0) === String(lost) ? lost : low || high} is nowhere in the source.` };
  }
  const some = n.v.filter((v): v is number => v !== null),
    least = Math.min(...some);
  // "-6.7 to 11.8" beside knees bent by 90 to 160 degrees: the limits of the differences, which stand on another scale.
  if (!across && p.kind !== "cloud" && Math.min(a, b) < 0 && some.length && least > 0 && Math.max(a, b) < least)
    return {
      cant: `The limit ${number(Math.min(a, b))} to ${number(Math.max(a, b))} is one of differences, and the values run from ${number(least)} up. Draw the differences, or leave the limit out.`,
    };
  return { low: Math.min(a, b), high: Math.max(a, b), on: across ? "across" : "values" };
}

/** The shares of a number that have a word of their own. */
const PARTS: readonly (readonly [RegExp, number])[] = [
  [/\bhal(?:f|ved?)\b/i, 0.5],
  [/\b(?:a|one) third\b/i, 1 / 3],
  [/\b(?:a|one) quarter\b/i, 0.25],
  [/\b(?:a|one) tenth\b/i, 0.1],
  [/\b(?:twice|double[ds]?)\b/i, 2],
];
/** Whether a number worked out is the one that was written, to as many figures as it was written with. */
const sameTo = (v: number, w: number, raw: string): boolean => {
  const dp = /\.(\d+)/.exec(raw)?.[1]?.length ?? 0;
  return Math.abs(Math.abs(v) - Math.abs(w)) <= 0.5 * 10 ** -dp + 1e-9;
};
/** The one reading that "very low reading, maybe a sensor fault" is about: the one that stands twice as far from the middle as any other. */
function alone(text: string, mine: readonly number[], v: Numbers["v"]): number | undefined {
  if (mine.length < 3 || !/\breading\b/i.test(text) || /\b(?:missing|lost|left out|blank|no)\b/i.test(text)) return undefined;
  const mid = median(mine.map((i) => v[i]!)),
    far = (i: number) => Math.abs(v[i]! - mid),
    [a, b] = [...mine].sort((p, q) => far(q) - far(p));
  return far(a!) > 2 * far(b!) ? a : undefined;
}

/** Whether a day, counted from 1970, is the one that words without a year speak of: "10 November", and at "02:00" where they give an hour. */
function dayFits(v: number, said: string): boolean {
  const t = new Date(Math.round(v * 1440) * 60_000),
    month = t.toLocaleString("en-GB", { month: "short", timeZone: "UTC" }).slice(0, 3),
    day = new RegExp(`(?<!\\d|:)0?${t.getUTCDate()}(?:st|nd|rd|th)?(?: of)? ${month}|${month}[a-z]* 0?${t.getUTCDate()}(?!\\d|:)`, "i").test(said),
    hour = /(?<!\d)(\d{1,2}):(\d{2})/.exec(said);
  return day && (!hour || (Number(hour[1]) === t.getUTCHours() && Number(hour[2]) === t.getUTCMinutes()));
}
const GAP = /\b(?:gaps?|missing|no (?:data|readings?|records?)|lost|stopped|break|off|dropped out|failed)\b/i,
  DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
/** The last reading before a gap that a note is about. "Early Wednesday" is no reading's own time, and one stretch of that day has no readings in it. */
function gapAt(n: Numbers, row: number, text: string, at: string): number | undefined {
  const l = [...new Set(n.at!.v.filter((v, i): v is number => v !== null && n.v[i] !== null && n.row[i] === row))].sort((a, b) => a - b),
    steps = l.slice(1).map((v, i) => v - l[i]!),
    usual = [...steps].sort((a, b) => a - b)[steps.length >> 1] ?? 0,
    day = DAYS.findIndex((d) => new RegExp(`\\b${d}\\b`, "i").test(at)),
    date = parseDay(squash(at))?.d;
  if (!GAP.test(text) || steps.length < 5 || (day < 0 && date === undefined)) return undefined;
  const on = (v: number) => (date !== undefined ? Math.floor(v) === Math.floor(date) : new Date(Math.round(v * 864e5)).getUTCDay() === day),
    holes = steps.flatMap((s, i) => (s > 1.8 * usual && (on(l[i]!) || on(l[i + 1]!)) ? [{ at: l[i]!, s }] : [])).sort((a, b) => b.s - a.s);
  return holes.length && (holes.length === 1 || holes[0]!.s > 1.5 * holes[1]!.s) ? holes[0]!.at : undefined;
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
    said = named ?? (n.clock ? timeOf(at, n.clock) : null) ?? cellNumbers(at)[0]?.v ?? written(at)[0]?.v;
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
      const day = parseDay(squash(at))?.d,
        // "02:00, 10 November" leaves the year to the picture, where only one day and hour can be meant.
        days = [...new Set(n.at.v.filter((v): v is number => v !== null))],
        told = days.filter((v) => dayFits(v, at));
      place = day !== undefined && n.at.v.includes(day) ? day : told.length === 1 ? told[0] : gapAt(n, row, text, at);
    } else if (!steps && said !== undefined && n.at.v.some((v, i) => v === said && n.row[i] === row)) place = said;
  }
  const mine = n.v.flatMap((v, i) => (v !== null && n.row[i] === row && (place === undefined || !n.at || n.at.v[i] === place) ? [i] : [])),
    // "97 J kept in the mean", or "600": a number of the note's own that is one of the readings behind this mark.
    told = [...written(text).map((w) => w.v), ...(said === undefined || said === place ? [] : [said])],
    reading = n.how ? (mine.find((i) => told.some((v) => Math.abs(v - n.v[i]!) < 1e-9)) ?? alone(text, mine, n.v)) : undefined,
    // "Near 0.8" is the one reading that rounds to it, where there is only one.
    nearly =
      n.how && reading === undefined && /\b(?:near|about|around|roughly|almost)\b/i.test(text)
        ? written(text).flatMap((w) => {
            const l = mine.filter((i) => Math.abs(n.v[i]! - w.v) <= 0.5 * 10 ** -w.dp + 1e-9);
            return l.length === 1 ? l : [];
          })[0]
        : undefined,
    mark = reading ?? nearly ?? (place === undefined && said !== undefined ? mine.find((i) => Math.abs(n.v[i]! - said) < 1e-9) : undefined);
  // A line and a cloud have many marks for one name, and the note is about one of them.
  if (reading === undefined && mark === undefined && place === undefined && mine.length > 1 && ["lines", "cloud"].includes(p.kind)) return {};
  // Its number is a blank ("still going on"): the row has another that the note can stand by.
  const blank =
    !mine.length &&
    place !== undefined &&
    ["pairs", "sides", "lines"].includes(p.kind) &&
    n.at?.v.includes(place) &&
    n.v.some((v, i) => v !== null && n.row[i] === row);
  if (!mine.length && !blank) return {};
  // "Only 44 people in this group" beside "22 of 45": one of the two is wrong, and the picture can't say which.
  if (
    n.of &&
    mine.some((i) =>
      written(text).some(
        (w) =>
          w.dp === 0 && !w.unit?.includes("%") && w.v >= 10 && n.of![i] !== null && w.v !== n.of![i] && Math.abs(w.v - n.of![i]!) <= 0.1 * n.of![i]!,
      ),
    )
  )
    return { noteWrong: true };
  const where = place ?? (mark === undefined ? undefined : (n.at?.v[mark] ?? undefined));
  return {
    noteText: squash(text),
    noteRow: n.names[row]!,
    ...(where === undefined ? {} : { noteAt: where }),
    ...((reading ?? nearly) === undefined ? {} : { noteReading: (reading ?? nearly)! }),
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
