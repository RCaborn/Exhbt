import { rowsNamed } from "./chance";
import type { Checked } from "./draw";
import { fill } from "./draw/text";
import { dealt, handOf, rare, type Dealt, type Hand, type Luck } from "./luck";
import { disagree, tooMany, tooSmall } from "./luck-says";
import { testsSaid, type Test } from "./luck-tests";
import { sharedBy } from "./luck-shared";
import type { PlotData } from "./recipe";
import { claimsGap } from "./sure";
import { nullWords, type Sentence } from "./text";
import type { Table } from "./table";

/**
 * Whether "Could it be luck?" may be asked of a graph at all. It is decided once, where a graph is finished from its file, with the whole
 * table and the write-up at hand. A wrong "it isn't luck" is worse than no button, so every rule has to hold and a doubt
 * settles it: the button isn't offered. Six rules, in the order they are asked:
 *
 *  1. Every reading is in the graph's rows: no averages, no ± typed beside them, nothing thinned.
 *  2. Enough of them: 5 in each group, 6 pairs (10 where the middle change is what is measured), 8 points, 10 answers in each share, and no more than 5,000.
 *  3. The title claims the very gap, change or link that would be dealt, and nothing else.
 *  4. The readings are separate (luck-shared.ts).
 *  5. The write-up names no design that a plain deal would get wrong (luck-shared.ts).
 *  6. The student's own test, where they give one, and the deals say the same (luck-tests.ts).
 */

/** What the files hold, as much of it as is asked for here. */
export type Around = { tables: Table[]; sentences: Sentence[] };
export type Asked = {
  /** What is kept on the recipe. Absent: readers aren't offered it. */
  luck?: Luck;
  /** For the student, in one sentence: why it isn't offered though they might look for it, or why it starts switched off. */
  told?: string;
};

export const LEAST = { labels: 5, signs: 6, partners: 8, shares: 10 } as const,
  MOST = 5000,
  /** The middle of a few changes hardly moves when half of them are turned round: of nine that all fell, 32 of the 512 ways do as well. No middle of fewer than ten can come under 1 in 20. */
  MIDDLE = 10,
  least = (l: Pick<Luck, "way" | "as">): number => (l.way === "signs" && l.as !== "mean" ? MIDDLE : LEAST[l.way]);

type Col = PlotData["cols"][number];
const rowsIn = (g: Checked): PlotData | undefined => g.data ?? (g.recipe.data && "in" in g.recipe.data ? g.recipe.data.in : undefined),
  measured = (c?: Col): c is Col & { v: (number | null)[] } => !!c?.v && !c.levels && (c.type === "number" || c.type === "order");

/* ---------------- rule 3: what the title claims ---------------- */

/** A title of two halves that say two things: only one of them would be dealt. */
const HALVES =
  /[;:]\s|,?\s(?:but|while|whereas|although|though|yet|except|unless|until|once|apart from|then|not)\s|\bonly\b|,\s(?:and|with|especially|mostly|mainly|most|least)\s/i;
/** What stands furthest out of several, a peak, a limit, a part of the readings, a run or a shape: none of it is the gap between two groups. */
const OTHER =
    /\b(?:peak(?:s|ed)?|(?:high|low|great|small|larg|bigg|fast|slow|quick|long|short|tall|warm|cool|cold|hott|strong|weak|heavi|light|rich|poor|cheap|dear|old|young|clos|wid|deep|loud|quiet)est|best|worst|most|fewest|least|limits?|targets?|threshold|under|within|past the|above the|below the|spread|vari(?:ed|able|ation)|consistent|steadi(?:er|ly)|steady|per cent of|half of|cluster(?:s|ed)?|pattern|shape|curved?|flatten(?:s|ed)|plateau|level(?:led)? off|everywhere|nowhere|twice as|too|enough)\b/i,
  /** "Most dogs", "the most of 16": how many of the pairs went that way, which the middle change is about too. */ MOST_OF =
    /\bmost (?=[a-z]+s\b|of\b|people\b|children\b)/gi,
  UNSURE = /\b(?:not clearly|no clear|did not|didn['\u2019]t|does not|could not|barely|hardly|hint|perhaps|maybe|may|might|seem(?:s|ed)?|unclear)\b/i;
/** "Ten of 12", "all seven": how many of the things the title speaks of. */
const WORDS =
    "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" "),
  asNumber = (w: string): number => (/^\d+$/.test(w) ? Number(w) : WORDS.indexOf(w.toLowerCase()) + 1),
  COUNT = `(\\d+|${WORDS.join("|")})`,
  OUT_OF = new RegExp(`\\b(?:of|all)\\s+(?:the\\s+|its\\s+|our\\s+)?${COUNT}\\b(?!\\s?(?:%|per cent))`, "gi");
/** The title speaks of every pair that is drawn, or of so many of them. */
const ofThemAll = (title: string, n: number): boolean => [...title.matchAll(OUT_OF)].every((m) => asNumber(m[1]!) === n);

/** Whether the title is about one gap and claims that it is there. */
function claims(title: string, way: Luck["way"]): boolean {
  const t = way === "signs" ? title.replace(MOST_OF, "") : title;
  return (
    !HALVES.test(t) &&
    !OTHER.test(t) &&
    !UNSURE.test(t) &&
    !nullWords(t) &&
    (claimsGap(title) || /\b(?:went with|goes with|go with|rose with|fell with|grew with)\b/i.test(t))
  );
}
/** "Upright bars broke at 17 MPa; flat bars at 48.8": no word of more or less, and both groups' own middles. */
function givesBoth(g: Checked, a: string, b: string): boolean {
  const r = g.recipe,
    at = (n: string) =>
      r.facts.some(
        (f) =>
          (f.kind === "mean" || f.kind === "median") &&
          r.title.includes(`{${f.id}}`) &&
          !!f.where &&
          f.where.endsWith(` = ${n}`) &&
          !/ and /.test(f.where),
      );
  return at(a) && at(b) && r.title.split("{").length === 3 && !OTHER.test(r.title) && !UNSURE.test(r.title);
}

/* ---------------- what would be dealt ---------------- */

/** Names of stretches of time. Two of them aren't two groups: whatever else changed went with them, and readings side by side in time are alike. */
const TIMES =
  /\b(?:before|after|pre|post|baseline|during|since|until|earlier|later|first|second|last|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|autumn|winter|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|weekdays?|weekends?|mornings?|afternoons?|evenings?|nights?|days?|weeks?|months?|years?|terms?|terms|q[1-4])\b|\b(?:1[5-9]|20)\d\d\b/i;
/** A measure that runs on in time or along a way, or was set in steps. */
const RUNS_ON =
  /\b(?:time of day|clock|date|day|week|month|year|hours? since|elapsed|order|trial|round|session|depth|distance (?:from|along|out|to)|along|height (?:up|above)|position|km out|chapters?|page)\b/i;
/** Rows that are measures, kinds or times of something, and no sample of anything. */
const NO_THING =
  /^(?:standards?|criteri(?:on|a)|measures?|questions?|statements?|categor(?:y|ies)|types?|kinds?|months?|years?|quarters?|weeks?|days?|hours?|fuels?|sources?|stages?|steps?|themes?|topics?|reasons?|age(?:s| groups?| bands?)?|groups?|bands?|sizes?|levels?|settings?|frequenc(?:y|ies)|bands?|parts?|items?|lines?|averages?|totals?|readings?|scores?|percentiles?|chapters?|regions?|countr(?:y|ies)|results?)$/i;

/** Groups in steps, from none to a lot: a title over all of them is about the run, and its two ends alone are the best picked of several gaps. */
const steps = (c: Col, seen: string[], title: string, l: string[]): boolean =>
  seen.length > 2 && (c.type === "order" || seen.filter((s) => /\d/.test(s)).length > 1) && rowsNamed(title, l).size < 2;

type Question = { luck: Omit<Luck, "shown">; names: string[] };
/** The question a graph's title would raise, from what is drawn. Null where there is none of the four in it. */
export function questionOf(g: Checked, data: PlotData, title: string): Question | null {
  const r = g.recipe,
    col = (n?: string) => data.cols.find((c) => c.name === n),
    y = r.y[0] ?? "",
    set = r.set ?? {},
    middle = (v: unknown): "mean" | "median" => (v === "mean" ? "mean" : "median"),
    // The average, only where the words over the graph give one: otherwise the middle of the changes.
    byWords = (): "mean" | "median" =>
      r.facts.some(
        (f) =>
          (f.kind === "mean" || (f.kind === "diff" && f.parts?.some((p) => r.facts.find((q) => q.id === p)?.kind === "mean"))) &&
          [r.mark, r.noteOn].concat(r.title.match(/[FS]\d+/g) ?? []).includes(f.id),
      )
        ? "mean"
        : "median",
    two = (names: string[]): [string, string] | null => {
      if (names.length === 2) return [names[0]!, names[1]!];
      const said = [...rowsNamed(title, names)];
      return said.length === 2 ? [names[said[0]!]!, names[said[1]!]!] : null;
    },
    seen = (c?: Col) => (c?.levels ?? []).filter((_, i) => c!.v?.includes(i));
  // The same things measured twice.
  if ((r.small === "pair" || r.small === "sides") && r.y.length === 2 && r.y.every((n) => measured(col(n))) && !NO_THING.test(r.names.row ?? ""))
    return { luck: { way: "signs", as: byWords(), a: r.y[0]!, b: r.y[1]! }, names: r.y.map((n) => r.names[n] ?? n) };
  if (r.small) return r.small === "points" ? partner(g, data) : null;
  if (r.form === "cloud") {
    if (r.guide?.kind === "same" && r.x && measured(col(r.x)) && measured(col(y)))
      return { luck: { way: "signs", as: middle(r.centre), a: r.x, b: y }, names: [r.names[r.x] ?? r.x, r.names[y] ?? y] };
    return partner(g, data);
  }
  if (r.form === "people" && set.as === "lines" && r.by === "at" && !col("by")) {
    const l = seen(col("at"));
    return l.length === 2 && measured(col("v"))
      ? { luck: { way: "signs", as: middle(set.mid), a: l[0]!, b: l[1]!, by: "at", who: "who", y: ["v"] }, names: l }
      : null;
  }
  if (r.form === "curve") return set.kind === "fitted" && set.fam === "straight" ? partner(g, data) : null;
  if (r.form === "agree")
    return set.kind === "two" && measured(col("was")) && measured(col("now"))
      ? { luck: { way: "signs", as: "mean", a: "was", b: "now" }, names: [r.names.was ?? "", r.names.now ?? ""] }
      : null;
  if (r.form === "shares") {
    const x = col(r.x),
      l = two(r.strongs?.length === 2 ? r.strongs : seen(x)),
      yes = col(y);
    if (!l || !x?.levels || steps(x, seen(x), title, l)) return null;
    if (yes?.levels?.length === 2 && r.y.length === 1)
      return { luck: { way: "shares", a: l[0], b: l[1], by: r.x!, y: [y], yes: yes.levels[1]! }, names: l };
    return r.y.length === 2 && r.y.every((n) => measured(col(n)))
      ? { luck: { way: "shares", a: l[0], b: l[1], by: r.x!, y: [...r.y] }, names: l }
      : null;
  }
  const as =
      r.form === "marks" ? middle(r.centre) : r.form === "piles" ? middle(set.mid) : r.form === "boxes" || r.form === "spreads" ? "median" : null,
    by = col(r.by);
  if (!as || r.y.length !== 1 || !by?.levels || !measured(col(y)) || col("set") || col("under")) return null;
  const l = two(seen(by));
  return l && !steps(by, seen(by), title, l) ? { luck: { way: "labels", as, a: l[0], b: l[1], by: r.by!, y: [y] }, names: l } : null;
}
/** Two measures of one thing, with a line through them or a link by name. */
function partner(g: Checked, data: PlotData): Question | null {
  const r = g.recipe,
    col = (n?: string) => data.cols.find((c) => c.name === n),
    x = r.form === "curve" ? "x" : r.x,
    y = r.y[0] ?? "",
    words = `${fill(r.title, r)} ${r.note ? fill(r.note, r) : ""}`,
    rank = /\bspearman|\brho\b|\u03c1/i.test(`${words} ${r.tested ?? ""}`),
    named1 = rank || /\bcorrelat|\br\s?=/i.test(words);
  if (
    !x ||
    r.y.length !== 1 ||
    !measured(col(x)) ||
    !measured(col(y)) ||
    (r.log?.length ?? 0) > 0 ||
    (r.form === "cloud" && r.small !== "points" && r.guide?.kind !== "fit" && !named1)
  )
    return null;
  if (r.by && r.by !== "name" && new Set(col(r.by)?.v ?? []).size < data.rows) return null;
  if (NO_THING.test(r.names.row ?? "")) return null;
  return { luck: { way: "partners", as: rank ? "rank" : named1 ? "r" : "slope", a: x, b: y }, names: [r.names[x] ?? x, r.names[y] ?? y] };
}

/* ---------------- all of it ---------------- */

const sizes = (h: Hand): number[] =>
  h.way === "labels" ? [h.a.length, h.b.length] : h.way === "signs" ? [h.d.length] : h.way === "partners" ? [h.x.length] : [h.a[1], h.b[1]];
/** A number typed with its spread is an average, and so is one that code or the source worked out from several. The file's own cells are looked at too: a drawing may have left the spread behind. */
const averages = (g: Checked, data: PlotData, l: Omit<Luck, "shown">, m: Around): boolean => {
  const used = [l.a, l.b, ...(l.y ?? [])],
    called = used.map((n) => g.recipe.names[n] ?? n).concat(used);
  return (
    !!g.recipe.thin ||
    !!g.recipe.each ||
    data.cols.some((c) => used.includes(c.name) && (!!c.out || !!c.typed?.some(Boolean))) ||
    (g.recipe.notes ?? []).some((n) => /\baverage of \w+ (?:goes|readings|repeats|runs|tests|trials)\b/i.test(n)) ||
    m.tables.some(
      (t) =>
        t.from.file === g.recipe.from?.file &&
        t.cols.some(
          (c) =>
            called.includes(c.name) &&
            (c.raw.some((v) => /\d\s*(?:\u00b1|\+\/-)/.test(v)) || /\b(?:mean|average|avg|median)\b.*\b(?:of|n\s?=)\s?\w/i.test(c.name)),
        ),
    )
  );
};

export function luckily(g: Checked, m: Around): Asked {
  const r = g.recipe,
    data = rowsIn(g);
  if (!data) return {};
  const title = fill(r.title, r),
    q = questionOf(g, data, title);
  if (!q) return {};
  const l = q.luck,
    hand = handOf({ ...l, shown: false }, data);
  // Rule 3. A title that claims something else, or nothing, raises no such question, and the student is told nothing.
  if (!hand || !(claims(title, l.way) || (l.way === "labels" && givesBoth(g, l.a, l.b))) || r.origin === "code") return {};
  if (l.way === "signs" && !ofThemAll(title, sizes(hand)[0]!)) return {};
  if (
    l.way === "partners" &&
    (RUNS_ON.test(q.names[0]!) || RUNS_ON.test(q.names[1]!) || data.cols.some((c) => c.name === l.a && c.type !== "number"))
  )
    return {};
  if ((l.way === "labels" || l.way === "shares") && q.names.some((n) => TIMES.test(n)))
    return {
      told: "Before and after, or two times of year, aren\u2019t two separate groups: other things change with time too. So readers aren\u2019t offered \u201cCould it be luck?\u201d here.",
    };
  // Rule 1.
  if (averages(g, data, l, m))
    return {
      told: "Each mark here stands for several readings, and luck can only be tried on the readings themselves. So readers aren\u2019t offered \u201cCould it be luck?\u201d.",
    };
  // Rule 2.
  const n = sizes(hand);
  if (Math.min(...n) < least(l)) return { told: tooSmall(l.way, Math.min(...n), least(l)) };
  if (n.reduce((a, b) => a + b, 0) > MOST) return { told: tooMany(MOST) };
  // Rules 4 and 5.
  const why = sharedBy(g, data, l, q.names, m);
  if (why) return { told: why };
  const d = dealt(hand);
  if (!d.real || !Number.isFinite(d.real)) return {};
  // Rule 6.
  const tests = testsSaid(g, q.names, m.sentences),
    against = tests.find((t) => !agrees(t, d));
  if (against) return { told: disagree(against, d) };
  const shown = rare(d);
  return { luck: { ...l, shown }, ...(shown ? {} : { told: offBecause(d) }) };
}
/** Both of a file's graphs asked, at the very end of the making of them. What the student is told is about the one the page shows first. */
export function askLuck<D extends { every?: Checked; plain?: Checked; show: string; luck?: string }>(d: D, m: Around): D {
  for (const k of ["every", "plain"] as const) {
    const g = d[k];
    if (!g) continue;
    const { luck, told } = luckily(g, m);
    if (luck) d[k] = { ...g, recipe: { ...g.recipe, luck } };
    if (told && d.show === k) d.luck = told;
  }
  return d;
}
/** After an edit: worked out again from the rows as they now stand. The question stays the one the file allowed; where it can't be asked any more, or the gap has gone past 1 in 20, readers aren't shown it. */
export function luckAgain(g: Checked): { g: Checked; told?: string } {
  const l = g.recipe.luck,
    data = rowsIn(g);
  if (!l || !data) return { g };
  const off = (told?: string) => ({ g: { ...g, recipe: { ...g.recipe, luck: { ...l, shown: false } } }, ...(told && l.shown ? { told } : {}) }),
    title = fill(g.recipe.title, g.recipe),
    q = questionOf(g, data, title),
    hand = handOf(l, data),
    same = !!q && (["way", "a", "b", "by", "yes"] as const).every((k) => q.luck[k] === l[k]);
  if (!hand || !same || !(claims(title, l.way) || (l.way === "labels" && givesBoth(g, l.a, l.b))))
    return off("The graph no longer claims the gap that \u201cCould it be luck?\u201d was about, so readers aren\u2019t shown it any more.");
  const n = sizes(hand);
  if (Math.min(...n) < least(l)) return off(tooSmall(l.way, Math.min(...n), least(l)));
  if (n.reduce((a, b) => a + b, 0) > MOST) return off(tooMany(MOST));
  const d = dealt(hand);
  if (!d.real || !rare(d)) return off(`${offBecause(d).split(". ")[0]}. So readers aren\u2019t shown \u201cCould it be luck?\u201d any more.`);
  return { g };
}
const offBecause = (d: Dealt): string =>
  `${d.every ? `${d.as} of the ${d.dealt.length} ways to deal the readings out again did` : `When the readings were dealt out again at random, ${d.as.toLocaleString("en-GB")} of 1,000 deals did`} as well as what you found, so luck alone could do this. \u201cCould it be luck?\u201d starts switched off for readers.`;

/** Whether the student's own test and the deals fall on the same side of 1 in 20, and within three times of each other. */
export function agrees(t: Test, d: Pick<Dealt, "as" | "dealt" | "every">): boolean {
  const n = d.dealt.length,
    ours = d.as / n,
    // A thousand deals can't tell 1 in 1,000 from 1 in 10,000, so none is read as fewer than one.
    near = d.every ? ours : (d.as + 1) / (n + 1),
    under = ours < 0.05;
  if (t.says === "could") {
    if (under) return false;
  } else if (!under) return false;
  if (t.p === undefined) return true;
  if (t.op === "<") return ours <= Math.max(3 * t.p, 0.002);
  if (t.op === ">") return near * 3 >= t.p;
  return (t.p < 0.002 && ours < 0.002) || (near <= 3 * t.p && t.p <= 3 * near);
}
