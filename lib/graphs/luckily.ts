import { rowsNamed } from "./chance";
import type { Checked } from "@/components/graphs/draw";
import { fill } from "@/components/graphs/draw/text";
import { dealt, handOf, rare, type Dealt, type Hand, type Luck } from "./luck";
import { least, mostOf, MOST, ofThemAll, oneThing, rowsIn, single, sizes } from "./luck-again";
import { disagree, LEFT, offBecause, STEPS, tooMany, tooSmall } from "./luck-told";
import { testsSaid, type Test } from "./luck-tests";
import { aloneOrNot, maybePractice } from "./luck-apart";
import { dealable, inFile, type InFile } from "./luck-asked";
import { sharedBy } from "./luck-shared";
import { TIMES } from "./luck-time";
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
 *  4. The readings are separate: nothing speaks against it (luck-shared.ts), and the write-up gives something to show it (luck-apart.ts).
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

type Col = PlotData["cols"][number];
const measured = (c?: Col): c is Col & { v: (number | null)[] } => !!c?.v && !c.levels && (c.type === "number" || c.type === "order");

/* ---------------- rule 3: what the title claims ---------------- */

/** Whether the title is about one gap and claims that it is there. */
function claims(title: string, way: Luck["way"]): boolean {
  const t = way === "signs" ? mostOf(title) : title;
  return oneThing(t) && !nullWords(t) && (claimsGap(title) || /\b(?:went with|goes with|go with|rose with|fell with|grew with)\b/i.test(t));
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
  return at(a) && at(b) && r.title.split("{").length === 3 && single(r.title);
}

/* ---------------- what would be dealt ---------------- */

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

/** The same of a graph drawn as it was asked for, whose rows were found in the file: what they are is settled by where they stand there (luck-asked.ts). */
function questionAsked(g: Checked, found: InFile, title: string): Question | null {
  const r = g.recipe,
    { own, names, heads } = found,
    words = `${title} ${r.note ? fill(r.note, r) : ""} ${r.tested ? fill(r.tested, r) : ""}`,
    by = found.data.cols.find((c) => c.name === own.by),
    nothing = [r.names.row ?? "", ...(own.way === "signs" ? [heads.at(own.by && heads.length === 2 ? 1 : 0)!] : [])].some((n) =>
      NO_THING.test(n.trim()),
    );
  if (nothing) return null;
  if (own.way === "partners") {
    const rank = /\bspearman|\brho\b|\u03c1/i.test(words),
      named1 = rank || /\bcorrelat|\br\s?=/i.test(words);
    if (!(r.set?.fit || named1) || [...heads, r.names.at ?? "", r.names.v ?? ""].some((n) => RUNS_ON.test(n.replace(/_/g, " ")))) return null;
    return { luck: { ...own, as: rank ? "rank" : named1 ? "r" : "slope" }, names };
  }
  // The average of the changes, only where the words over the graph speak of one.
  if (own.way === "signs") return { luck: { ...own, as: /\b(?:average|mean)\b/i.test(words) ? "mean" : "median" }, names };
  return by && steps({ ...by, type: r.set?.inOrder && by.levels!.length > 2 ? "order" : by.type }, by.levels!, title, names)
    ? null
    : { luck: own, names };
}

/** Set by the person at even steps, one reading at each or as many at every one: stations along a line, doses, settings. Neighbours are alike, or the goes at one step are, so the pairs aren't separate finds. */
function setInSteps(v: (number | null)[]): boolean {
  const n = new Map<number, number>();
  for (const x of v) if (x !== null) n.set(x, (n.get(x) ?? 0) + 1);
  const each = [...n.values()],
    at = [...n.keys()].sort((a, b) => a - b),
    step = at.slice(1).map((x, i) => x - at[i]!);
  if (each.some((k) => k !== each[0])) return false;
  return each[0]! > 1 || (step.length > 0 && step.every((k) => Math.abs(k - step[0]!) < 1e-9));
}

/* ---------------- all of it ---------------- */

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

export function luckily(drawn: Checked, m: Around): Asked {
  const its = rowsIn(drawn);
  if (!its) return {};
  // A graph drawn as it was asked for is judged in the file's own words, and what is kept of it is in the graph's.
  const found = drawn.recipe.form === "asked" ? inFile(drawn, its, m) : null;
  if (drawn.recipe.form === "asked" && !found) {
    const t = fill(drawn.recipe.title, drawn.recipe),
      gone = drawn.recipe.notes?.some((n) => /^Left out: /.test(n)) && drawn.recipe.set?.made && dealable(drawn, its);
    return gone && claims(t, "labels") ? { told: LEFT } : {};
  }
  const { g, data } = found ?? { g: drawn, data: its },
    r = g.recipe,
    title = fill(r.title, r),
    q = found ? questionAsked(drawn, found, title) : questionOf(g, data, title);
  if (!q) return {};
  const l: Omit<Luck, "shown"> = found ? { ...found.luck, as: q.luck.as } : q.luck,
    hand = handOf({ ...l, shown: false }, data);
  // Rule 3. A title that claims something else, or nothing, raises no such question, and the student is told nothing.
  if (!hand || !(claims(title, l.way) || (l.way === "labels" && givesBoth(g, l.a, l.b))) || r.origin === "code") return {};
  if (l.way === "signs" && !ofThemAll(title, sizes(hand)[0]!)) return {};
  if (
    l.way === "partners" &&
    (RUNS_ON.test(q.names[0]!) || RUNS_ON.test(q.names[1]!) || data.cols.some((c) => c.name === l.a && c.type !== "number"))
  )
    return {};
  if (l.way === "partners" && setInSteps(data.cols.find((c) => c.name === l.a)?.v ?? [])) return { told: STEPS };
  if ((l.way === "labels" || l.way === "shares") && [...q.names, ...(found ? [found.own.a, found.own.b] : [])].some((n) => TIMES.test(n)))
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
  const tests = [...testsSaid(g, q.names, m.sentences), ...(found?.own.by ? testsSaid(drawn, [found.own.a, found.own.b], m.sentences) : [])],
    against = tests.find((t) => !agrees(t, d));
  if (against) return { told: disagree(against, d) };
  // Rule 4 again, asked the other way round: what the write-up gives to show that the rows are separate.
  const alone = aloneOrNot(g, data, l, q.names, n, m);
  if (alone) return { told: alone };
  const shown = rare(d);
  const luck: Luck = {
    ...(found ? { ...found.own, as: l.as } : l),
    ...(l.way === "signs" && maybePractice(g, q.names, m) ? { practice: true } : {}),
    shown,
  };
  return { luck, ...(shown ? {} : { told: offBecause(d) }) };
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
