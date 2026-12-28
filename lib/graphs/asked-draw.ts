import { backed } from "./backed";
import { isAll, isRest, type Numbers } from "./asked-numbers";
import { dayFits } from "./asked-day";
import { madeOf } from "./stages-made";
import { type AskedPlan, bare, type Cant, isCant, listed, meant, mostLines, tooMany } from "./asked-plan";
import { fromFile, otherWay, splitBoth } from "./asked-file";
import { misplaced } from "./asked-places";
import { asWritten, roundTheCompass, upTo, workedOut } from "./asked-proof";
import { placeOf, plain, timeOf, timeSaid } from "./clock";
import { fromRows, unsaid as unsaidDay } from "./asked-rows";
import type { Checked } from "@/components/graphs/draw";
import { along, darkRows, marksOf, midsOf, names, place, shapeOf, share, type Shape, unitOf } from "@/components/graphs/draw/asked/marks";
import { linksSaid } from "@/components/graphs/draw/asked/linked";
import { gapsInRows, gapsSaid, gapTurned, meantBy, placesSaid, rowsNamed, twoLines } from "@/components/graphs/draw/asked/pointed";
import { CHANGED } from "@/components/graphs/draw/asked/lines";
import { endsOf } from "@/components/graphs/draw/asked/tops";
import { stepsOf } from "@/components/graphs/draw/order";
import { median } from "@/components/graphs/draw/scale";
import type { Graph } from "@/components/graphs/draw/scene";
import { number, unit as withUnit } from "@/components/graphs/draw/text";
import { inSteps, inTime } from "./in-time";
import { downIn, fromTop } from "./asked-down";
import { crammed, inOwnUnit, limitSide, multiplying, noLine, runsDown, says, twoNames, unitOfHeading, unsaid, unshared } from "./asked-axes";
import { momentOf } from "./asked-moment";
import { inItsCapitals, markOf } from "./asked-one";
import { raisedWords } from "./raised-words";
import { akin, asked as form } from "./forms/asked";
import { middleSaid } from "./asked-middle";
import { read } from "./forms";
import { callings, low, namesIn, Ties, unitsAgree } from "./forms/kit";
import type { Vouched } from "./forms/types";
import { PLOT_LIMITS } from "./limits";
import { afterNumber, lettered, measured, pieces } from "./measure";
import { LEFT_IN_VIEW } from "./left-said";
import { passedOver } from "./passed-over";
import { esc, fitLine, isUnit, normaliseUnit, parseDay, squash, unitFactor } from "./num";
import type { Paper } from "./paper";
import type { RawTable } from "./read";
import type { Material } from "./read-all";
import type { Settled } from "./card";
import { type PlotData, type Recipe, RecipeSchema } from "./recipe";
import { cellNumbers, isDistance, wordNumber, type Written, written } from "./written";

/** Words that speak of a scale in steps of tens or doublings. A half-life or a doubling time is a result, and says nothing of a scale. */
const SPOKEN =
  /\b(?:log(?:arithmic)?[\s-]?(?:scaled?|scales|axis|axes|plots?|plotted|log)|semi-?log|logarithmic(?:ally)?|log\s?(?:10|2)|powers of ten|orders? of magnitude|scales? (?:of|in) (?:tens|doublings))\b|\blog[\u2081\u2082]/i;
/** On a plain scale a value a thousand times smaller than the largest lies on the floor. */
/**
 * A cloud's two columns may be named together. Which of them runs along the bottom is said by the measure, "brightness against colour", or by the names given for the scales,
 * and else it is the first. Where nothing names the scales they have the names that the plan gives the columns.
 */
function twoScales(p: AskedPlan): AskedPlan {
  const { x, y, called } = p.file,
    given = (c: string): string => squash(called.find((q) => bare(q.value) === bare(c))?.name ?? ""),
    measure = twoNames(p.measure),
    two = p.across.length === 2 ? { along: p.across[0]!, up: p.across[1]! } : measure;
  let file = p.file;
  if (!squash(x) && y.length === 2) {
    const [a, b] = y as [string, string],
      fit = (along: string, up: string): number => (two ? says(two.along, `${along} ${given(along)}`) + says(two.up, `${up} ${given(up)}`) : 0);
    file = fit(b, a) > fit(a, b) ? { ...p.file, x: b, y: [a] } : { ...p.file, x: a, y: [b] };
  }
  const names = [file.x, file.y[0] ?? ""].map(given);
  return { ...p, file, ...(!two && file.y.length === 1 && names.every(Boolean) ? { across: names } : {}) };
}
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
  /** The numbers, where code has worked them out for the plan's rows and the ones beside them (asked-rest.ts). */
  given?: Numbers,
):
  | {
      g: Checked;
      differs: string[];
      how?: Checked;
      /** For the student. */ told?: string[];
      /** The title as it stands, where a number in it is the file's now. */ title?: string;
    }
  | Cant {
  const one = askedOnce(m, paper, p0, theirs, given);
  if (!isCant(one) || !/^The title says /.test(one.cant)) return one;
  const { x, by } = p0.file;
  if (!["pairs", "sides"].includes(p0.kind) || !squash(p0.file.table) || !squash(x) || !squash(by)) return one;
  const other = askedOnce(m, paper, { ...p0, across: [], file: otherWay(p0.file) }, theirs);
  return isCant(other) ? one : other;
}
/**
 * The names of a cloud's two scales, the one along the bottom first. A plan that calls "wc_m" the walking distance and puts that name second has only their order wrong, and so
 * has one that names pounds along the bottom and metres up the side of a file whose columns are the other way round.
 */
function rightWay(p: AskedPlan, n: Numbers): string[] {
  if (p.across.length !== 2) return p.across;
  const is = (column: string) => squash(p.file.called.find((c) => squash(c.value) === squash(column))?.name ?? "").toLowerCase(),
    turned = (x?: string, y?: string, a?: string, b?: string): boolean => !!x && !!y && x !== y && a === y && b === x,
    [first, second] = p.across as [string, string];
  return turned(is(p.file.x), is(p.file.y[0] ?? ""), squash(first).toLowerCase(), squash(second).toLowerCase()) ||
    turned(unitOfHeading(n.called?.at), unitOfHeading(n.called?.v), measured(first).unit, measured(second).unit)
    ? [second, first]
    : p.across;
}
/**
 * The plan as it stands. "Songs cut recall by 3.3 words, and for patterns by only 0.7": how much a song took away can only be seen where each task has a row of its own, so a
 * title whose numbers are nowhere gets a second look with the rows across (above). The numbers are the same ones either way.
 */
function askedOnce(
  m: Material | Settled,
  paper: Paper,
  p0: AskedPlan,
  theirs: readonly RawTable[] = [],
  given?: Numbers,
):
  | {
      g: Checked;
      differs: string[];
      how?: Checked;
      /** For the student. */ told?: string[];
      /** The title as it stands, where a number in it is the file's now. */ title?: string;
    }
  | Cant {
  const split = splitBoth(p0, paper);
  if (isCant(split)) return split;
  p0 = split;
  if (p0.kind === "cloud" && squash(p0.file.table)) p0 = twoScales(p0);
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
    n0 = given ?? (copied ? fromRows(p, paper) : fromFile(p, paper)),
    // Numbers that no source prints may be the file's all the same, worked out by the planner.
    proof = copied && !given && isCant(n0) ? workedOut(p, paper, n0.cant) : null;
  if (proof && isCant(proof)) return proof;
  let n = proof?.n ?? n0;
  if (isCant(n)) return n;
  const bearings = copied || given ? null : roundTheCompass(p, paper, n, text);
  if (bearings && isCant(bearings)) return bearings;
  // Numbers copied out of a table that has more rows than these.
  const others = copied || given ? passedOver(p0, paper) : [];
  if (others.length) n = { ...n, notes: [...others, ...n.notes] };
  // The write-up may have left out rows that the plan counts.
  const theirRows = copied || given || bearings ? null : asWritten(p, paper, n, text);
  if (theirRows && isCant(theirRows)) return theirRows;
  if (bearings) n = bearings;
  if (theirRows) {
    p.file = theirRows.file;
    n = theirRows.n;
  }
  // "Up to 4.2 cm" over averages of readings that go further.
  const asked = p.title,
    most = upTo(p, n, text);
  if (most && isCant(most)) return most;
  if (most) p.title = most.title;
  const cents = inPercent(p, n);
  if (cents) Object.assign(p, { measure: cents });
  if (!copied) {
    const { how, over, times } = p.file,
      made = how === "count" || how === "share" || squash(over) || squash(times) || p.kind === "shares" || n.days || n.clock || n.of;
    if (p.kind !== "cloud" && !made) p.measure = inOwnUnit(p.measure, n.column ?? unitOfHeading(n.called?.v));
    if (p.acrossName && n.at && !n.at.steps && !n.at.date && !n.clockAt) p.acrossName = inOwnUnit(p.acrossName, unitOfHeading(n.called?.at));
    if (p.kind === "cloud") p.across = rightWay(p, n);
    if (p.kind === "cloud" && !cents)
      p.across = [n.called?.at, n.called?.v].map((h, k) => (p.across[k] ? inOwnUnit(p.across[k]!, unitOfHeading(h)) : (p.across[k] ?? "")));
  }
  // A cloud's measure names both its scales, and that is how they are told apart.
  if (p.kind !== "cloud")
    p.measure = measureOver(
      p.measure,
      [p.acrossName, p.kind === "lines" ? (n.called?.at ?? "") : ""],
      !copied && ["average", "median"].includes(p.file.how) ? readingsEach(n) : [],
      readingsEach(n, true),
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
  const cut = new Map<string, string>(),
    shorter = (l: string[]): string[] => {
      // The names that the plan gives are its own words.
      const given = l.some((q) => p.file.called.some((c) => bare(c.name) === bare(q))),
        to = copied || given ? null : unshared(l, p.measure);
      to?.forEach((q, k) => cut.set(bare(l[k]!), capital(q)));
      return (to ?? l).map(capital);
    };
  n.names = n.unnamed ? n.names.map(capital) : shorter(n.names);
  if (p.kind !== "cloud" && !n.unnamed) p.measure = notOnesOwn(p.measure, n.names);
  // The scale of a share prints percentages: "stayed up, count" is what they were worked out from.
  if (p.kind === "shares")
    p.measure = p.measure.replace(/\s*(?:,\s*(?:count|number)s?(?=\s*(?:,|$))|\(\s*(?:count|number)s?\s*\))/gi, "").trim() || p.measure;
  if (n.at?.steps) n.at.steps = shorter(n.at.steps);
  inTurn(n, p.oneIs);
  // A mark may be named by the file's code or by the name the plan gives that code.
  if (!copied && p.file.called.length) {
    const given = p.file.called,
      // A name the code couldn't take, as it left out a number of the file's own, still says which row the plan means.
      as = (s: string): string =>
        meant(n.names, s) >= 0 ? s : (given.find((c) => bare(c.value) === bare(s))?.name ?? given.find((c) => bare(c.name) === bare(s))?.value ?? s);
    p.strong = p.strong.map(as);
    p.note = { ...p.note, on: as(p.note.on) };
  }
  if (n.placed) {
    const { as: to, unit: u } = n.placed;
    if (to) p.note = { ...p.note, at: to[bare(p.note.at)] ?? p.note.at };
    else if (measured(p.acrossName).unit === u) p.acrossName = "";
  }
  if (n.headed) {
    const as = (s: string): string => n.headed![bare(s)] ?? s;
    p.strong = p.strong.map(as);
    p.note = { ...p.note, on: as(p.note.on) };
  }
  if (cut.size) {
    const as = (s: string): string => cut.get(bare(s)) ?? s;
    p.strong = p.strong.map(as);
    p.note = { ...p.note, on: as(p.note.on), at: as(p.note.at) };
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
  if (!copied) leftOutToo(p, n, text);
  const moved = copied ? null : misplaced(n, paper);
  if (moved) return { cant: moved };
  const few = tooFew(p.kind, n, p.strong) ?? lone(p, n) ?? (copied ? null : coded(n));
  if (few) return { cant: few };
  const whole1 = p.kind === "shares" ? asShares(p, n) : null;
  if (whole1) return { cant: whole1 };
  // "Heart rate, bpm" and "Power, W" can't stand on one scale.
  const own = p.kind === "whole" || p.kind === "shares" ? [] : ownUnits(n.names);
  if (own.length > 1)
    return { cant: `The rows are in different units (${listed(own)}), and one scale can't hold them. Draw the one that proves the finding.` };
  const units = (l: readonly string[]) => (l.length > 1 && l.every((q) => measured(q).unit) ? [...new Set(l.map((q) => measured(q).unit!))] : []),
    mixed = p.kind === "cloud" || p.kind === "dates" ? [] : [units(n.names), units(n.at?.steps ?? [])].find((u) => u.length > 1);
  if (mixed?.length)
    return { cant: `The numbers are in different units (${listed(mixed)}), and one scale can't hold them. Draw the one that proves the finding.` };
  const parted = partsAre(p, n, copied);
  if (isCant(parted)) return parted;
  const { amounts } = parted;
  if (p.kind === "whole" && n.at?.steps) inFront(n, p);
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
        ? p.across[1] || twoNames(p.measure, n.called?.at && n.called.v ? { up: n.called.v, along: n.called.at } : undefined)?.up
        : undefined,
    // Of a cloud's two measures the upright one's unit is the numbers' own.
    unit =
      n.days || n.clock || amounts ? undefined : (n.unit ?? shortUnit(upright ? { ...p, measure: upright, rows: [] } : p, n.column, n.called?.at)),
    shares = p.kind === "shares",
    dp = (shares && !n.pct) || n.days ? 0 : n.clock ? n.dp : (proof?.dp ?? figuresOf(n, text, unit, p.title)),
    data = dataOf(n),
    picked = [...new Set(p.strong.map((s) => meant(n.names, s)).filter((k) => k >= 0))],
    strong = ["dots", "shares"].includes(p.kind) ? withEquals(n, picked, p.title, shares && !n.pct ? 0 : dp) : picked,
    sides = n.at?.steps ?? [],
    darkAt = [...new Set(p.strong.map((s) => meant(sides, s)).filter((k) => k >= 0))],
    // Where the plan picks none out, the title's own words may: "Bladder wrack peaks 12 m up the shore, channelled wrack 24 m".
    named = strong.length || !["lines", "dots"].includes(p.kind) ? [] : namesIn(n.names, p.title).map((q) => n.names.indexOf(q)),
    ends = strong.length || !["lines", "dots"].includes(p.kind) ? strong : numbersOf(n, p.title, p.kind === "lines"),
    // Two lines that the finding tells apart by nothing are still two: the later one is dark.
    dark =
      p.kind === "lines" && n.names.length === 2 && !strong.length
        ? [named.length === 1 ? named[0]! : 1]
        : first(n.names, ends.length ? ends : named.length < 3 ? named : [], p.title, middleOf(n)),
    // Along a scale the places the finding names are numbers, days or months: "October".
    spots =
      n.at && !n.at.steps && p.kind === "lines" ? (n.at.said ?? [...new Set(n.at.v)].filter((v) => v !== null).map((v) => number(v, n.at!.dp))) : [],
    along =
      p.kind === "lines"
        ? p.strong
            // "20 February" is one of the two lines, and no place 20 m out.
            .filter((q) => meant(n.names, q) < 0)
            .map((q) => (spots.length ? spots : sides)[meant(spots.length ? spots : sides, q)])
            .filter((q): q is string => !!q)
        : [],
    // Of the two numbers of a pair, the later one is dark unless the finding is about the other.
    parts =
      p.kind === "whole"
        ? allOf(n, darkAt, `${p.title}. ${p.finding}`)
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
    ...(n.best ? { best: n.best } : {}),
    ...(n.readingIs ? { readingIs: inItsCapitals(n.readingIs, paper.text) } : {}),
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
  names.row = inItsCapitals(mark.row, paper.text);
  if (n.clock) names.v = timeSaid(names.v, n.clock);
  if (n.clockAt) names.at = timeSaid(names.at, n.clockAt);
  set.measure = names.v;
  if (mark.each) set.each = mark.each;
  const made = proof ? proof.made : madeOf(p, n, copied, Math.max(0, ...paper.m.tables.map((t) => t.n)));
  if (made) set.made = made;
  if (cloud && lim) set.limitOn = limitSide(p.limit.name, p.measure, names.v, names.at) ?? lim.on;
  // Octaves and dilutions stand an even step apart, as the names of steps do, and the scale says so.
  const feet = p.kind === "lines" && !set.log && n.at && !n.at.steps && !n.at.date && !n.days ? n.at.v.filter((v): v is number => v !== null) : [];
  // A Bode plot has its frequencies on a scale of tens, whatever else the write-up says of it.
  if (
    feet.length &&
    (multiplying(feet) ||
      crammed(feet, /both/.test(p.scale)) ||
      (/\bbode\b/i.test(text) && Math.min(...feet) > 0 && Math.max(...feet) / Math.min(...feet) >= 100))
  )
    set.log = "along";
  // A line down a core or up a mast is read upright, and its depths are to scale.
  const down =
    p.kind === "lines" && n.at && !n.at.date && !n.clockAt && !n.moments && set.log !== "log both"
      ? downIn(names.at, n.called?.at ?? "", n.at.v, n.at.steps, text)
      : null;
  if (down) {
    set.down = down;
    if (set.log === "along") delete set.log;
  }
  // The parts of one whole that lie on one another, thicknesses in a section or soil by its depths, stay as the student has them.
  if (
    p.kind === "whole" &&
    n.names.length === 1 &&
    n.at?.steps &&
    (/\bthickness(?:es)?\b/i.test(names.v) || fromTop(n.at.steps, `${p.oneIs} ${names.at}`))
  )
    set.stacked = true;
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
    ...(dark.length && !(p.kind === "whole" && n.names.length > 1 && parts.length > 1) ? { strongs: dark.map((k) => n.names[k]!) } : {}),
  };
  const { noteWrong, ...noted } = noteAt(p, n);
  Object.assign(set, noted);
  // The averages the finding speaks of are drawn over the records they are averages of.
  const middle = middleSaid(p, n, text);
  if (middle) Object.assign(set, middle);
  if (middle?.mid === "overall") data.cols.push(weights(n.per!));
  if (p.kind === "whole" && parts.length > 1) {
    const mine = { recipe: base, data },
      sum = form.facts(read(mine)).find((f) => f.key.startsWith("sum:"));
    if (sum && written(`${p.finding}. ${p.title}`).some((w) => Math.abs(w.v - sum.value) <= 0.5 * 10 ** -(w.dp ?? 0) + 1e-9)) set.together = true;
  }

  if (p.kind === "lines" || p.kind === "cloud") inTitleTime(base, data, `${p.title}. ${p.finding}`);
  const G1 = read({ recipe: base, data }),
    gap1 = byTheGap(p.title, G1, text),
    file1 = copied ? { title: gap1.title, told: [] } : byTheFile(gap1.title, G1, text),
    own1 = { title: file1.title, told: [...gap1.told, ...file1.told, ...(copied ? roundedApart(file1.title, G1) : [])] },
    said = worded(base, data, { title: own1.title, note: p.note.text, tested: p.tested }, n, text, paper);
  if (isCant(said)) return said;
  const recipe = said.recipe;
  // A note about no one mark of the picture is still the student's own word on the numbers, and is kept with how they were read.
  if (
    squash(p.note.text) &&
    !noted.noteText &&
    !noteWrong &&
    !new Ties(form.facts(read({ recipe: base, data })), text, "T1", callings(data)).tie(squash(p.note.text)).loose.length
  ) {
    const on = meant(n.names, p.note.on),
      // A plan writes "2" for the row that the page calls "Floor 2".
      where = [on < 0 ? p.note.on : n.names[on]!, p.note.at].map(squash).filter((w, k, all) => w && !(k === 0 && all[1] && n.names.length === 1)),
      // The line in view has said how many are left out, and this is the reason.
      why = LEFT_OUT.test(p.note.text) && (recipe.notes ?? []).some((t) => LEFT_IN_VIEW.test(t));
    recipe.notes = [
      ...(recipe.notes ?? []),
      `${why ? "Why: " : ""}${squash(p.note.text).replace(/\.$/, "")}${where.length ? ` (${where.join(", ")})` : ""}.`,
    ];
  }
  const g = raisedWords({ recipe, data }, copied);
  const second = tens && !atOnce && n.v.every((v) => v === null || v > 0);
  return {
    g,
    differs: [...(noteWrong ? [squash(p.note.text)] : []), ...(copied || n.clock ? [] : differing(p, g, unit))],
    ...(second ? { how: { recipe: { ...g.recipe, set: { ...g.recipe.set, log: p.scale } }, data: g.data } } : {}),
    ...(own1.told.length ? { told: own1.told } : {}),
    // Every other picture of this plan stands under the same title.
    ...(own1.title !== asked ? { title: own1.title } : {}),
  };
}

/**
 * Two figures rounded first and taken from each other afterwards: 62.5 and 34.5 are 28 points apart, and "62% and 35%" would make it 27. The title says the gap that its
 * own picture shows, and the student is told.
 */
function byTheGap(title: string, G: Graph, text: string): { title: string; told: string[] } {
  const told: string[] = [];
  let out = title;
  const all = marksOf(G),
    said = [
      ...gapsSaid(G, title).map(({ w, at }) => ({
        w,
        name: place(G, at),
        two: twoLines(G).map((r) => all.find((m) => m.row === r && m.at === at)?.v),
      })),
      ...gapsInRows(G, title).map(({ w, row }) => ({
        w,
        name: names(G)[row]!,
        two: all.filter((m) => m.row === row && m.v !== null).map((m) => m.v),
      })),
    ];
  for (const { w, name, two } of said.reverse()) {
    const [a, b] = two,
      was = /\d[\d,]*(?:\.\d+)?/.exec(title.slice(w.at, w.end)),
      step = 10 ** -w.dp;
    if (typeof a !== "number" || typeof b !== "number" || !was) continue;
    const by = Math.abs(a - b),
      off = Math.abs(by - Math.abs(w.v));
    if (off <= 0.5 * step + 1e-9 || off > step + 1e-9) continue;
    out = out.slice(0, w.at + was.index) + number(by, w.dp) + out.slice(w.at + was.index + was[0].length);
    if (backed(w, title, text, (q) => Math.abs(q.v) === Math.abs(w.v) && q.dp === w.dp))
      told.unshift(
        `Your write-up says ${was[0]}. The two figures for ${name} are ${number(by, w.dp)} apart, so the title says that. Check which is right.`,
      );
  }
  return { title: out, told };
}

/**
 * "1.6 cm higher" above 32.1 and 33.6. The gap may have been worked out before the two were rounded, or be a slip, and only the student can say which. A reader sees 1.5
 * and wonders, so the student hears of it first.
 */
function roundedApart(title: string, G: Graph): string[] {
  const gaps = form.facts(G).filter((f) => f.key.startsWith("gap:")),
    off = (f: Vouched, w: Written): number => Math.abs(Math.abs(f.value) - Math.abs(w.v)) / 10 ** -w.dp;
  return written(title).flatMap((w) => {
    if (gaps.some((f) => off(f, w) <= 0.5 + 1e-6)) return [];
    const f = gaps.find((q) => off(q, w) <= 1 + 1e-6 && (!w.unit || !q.unit || unitsAgree(w.unit, q.unit)));
    if (!f || !isDistance(title, w, { unit: f.unit, measure: G.name("v") })) return [];
    return [
      `Your title says ${w.text}, and the two numbers drawn are ${withUnit(number(Math.abs(f.value), w.dp), f.unit)} apart. That can be rounding. Check it.`,
    ];
  });
}

/**
 * A number of the title that the file all but gives: "1155 ms" where its own average is 1,153. The picture prints the file's, and a title beside it that says another
 * is the first thing a reader would catch. So the title says the file's as well, and the student is told which two numbers of theirs don't agree.
 */
function byTheFile(title: string, G: Graph, text: string): { title: string; told: string[] } {
  const every = form.facts(G),
    all = every.filter((f) => /^(?:v|mid):/.test(f.key)),
    // Among many readings some lies near any number, so there only the ends, the highest, the lowest and the averages can be the one that was meant.
    sizes = all.map((f) => f.value),
    own =
      all.length <= 12
        ? all
        : all.filter(
            (f, k) => f.key.startsWith("mid:") || !k || k === all.length - 1 || f.value === Math.max(...sizes) || f.value === Math.min(...sizes),
          ),
    unit = own[0]?.unit,
    measure = G.name("v"),
    told: string[] = [];
  let out = title;
  for (const w of written(title).reverse()) {
    const mine = /\d[\d,]*(?:\.\d+)?/.exec(title.slice(w.at, w.end)),
      near1 = (f: Vouched, by: number) => Math.abs(Math.abs(f.value) - Math.abs(w.v)) <= by;
    if (!mine || mine[0].replace(/\D/g, "").replace(/^0+/, "").length < 3 || (w.unit && unit && !unitsAgree(w.unit, unit))) continue;
    // Said as it is, in whatever figures: 1.2 thousand of 1,153 is no clash.
    if (every.some((f) => near1(f, 0.5 * 10 ** -w.dp + 1e-9))) continue;
    const close = [...new Set(own.filter((f) => near1(f, 0.005 * Math.abs(w.v))).map((f) => number(Math.abs(f.value), w.dp)))];
    // A year is what it is, "20.5 dB quieter" is how far apart two of them are, and two readings that both lie near say nothing.
    if (close.length !== 1 || close[0] === mine[0] || (!w.unit && w.dp === 0 && w.v > 1900 && w.v < 2100) || isDistance(title, w, { unit, measure }))
      continue;
    const at = w.at + mine.index;
    out = out.slice(0, at) + close[0] + out.slice(at + mine[0].length);
    // A slip of the planner's own is put right without a word: only what the student wrote is theirs to check.
    if (backed(w, title, text, (q) => Math.abs(q.v) === Math.abs(w.v) && q.dp === w.dp))
      told.unshift(
        `Your write-up says ${withUnit(mine[0], unit)}. Your file gives ${withUnit(close[0]!, unit)}, so the title says that. Check which is right.`,
      );
  }
  return { title: out, told };
}

/**
 * A file that keeps a share as 0.78 beside a write-up that says 78%: the picture's numbers become percentages, so that its scale and its title speak of the same thing.
 * Only where the title or the finding gives one of them so, and none as the file has it. Hands back the measure in its new unit.
 */
function inPercent(p: Pick<AskedPlan, "kind" | "title" | "finding" | "measure" | "limit">, n: Numbers): string | null {
  const real = n.v.filter((v): v is number => v !== null);
  if (["cloud", "dates", "shares", "whole"].includes(p.kind) || n.clock || n.days || n.of || n.unit || n.column || p.limit.low || p.limit.high)
    return null;
  if (!real.length || real.some((v) => v < 0 || v > 1) || real.every(Number.isInteger)) return null;
  const said = written(`${p.title}. ${p.finding}`),
    has = (w: (typeof said)[number], times: number) => real.some((v) => Math.abs(v * times - w.v) <= 0.5001 * 10 ** -w.dp);
  if (!said.some((w) => w.unit === "%" && has(w, 100)) || said.some((w) => !w.unit && w.dp > 0 && has(w, 1))) return null;
  const dp = Math.max(0, n.dp - 2),
    bare1 = squash(
      p.measure
        .replace(/[,;]?\s*[([]?\s*(?:from )?0\s*(?:to|[-\u2013])\s*1\s*[)\]]?/gi, " ")
        // "The fraction of the bed covered" is a share of it still, and "cover, as a fraction" is cover alone.
        .replace(/\b(?:decimal )?fraction(?=\s+(?:of|that|which)\b)/gi, "share")
        .replace(/[,;]?\s*[([]?\b(?:as )?(?:an? )?(?:fraction|decimal)\b[)\]]?/gi, " "),
    ).replace(/\s+(?=[,;.])/g, "");
  n.v = n.v.map((v) => (v === null ? null : Number((v * 100).toFixed(dp))));
  n.dp = dp;
  n.unit = "%";
  if (n.said) delete n.said;
  return /%/.test(bare1) ? bare1 : `${bare1.replace(/[\s,;]+$/, "")}, %`;
}

/**
 * Shares that a file holds as percentages already, "agree_pct", or that come out of a rate, 100 times the sand over all that was swept up. Neither has a whole beside
 * it, and a share of nothing was once printed as "0%". A column that is neither has to say what it is a share of.
 */
function asShares(p: Pick<AskedPlan, "title" | "finding" | "measure" | "file">, n: Numbers): string | null {
  if (n.of || n.pct) return null;
  const real = n.v.filter((v): v is number => v !== null),
    said = written(`${p.title}. ${p.finding}`).filter((w) => w.unit === "%"),
    named = [n.unit, n.column, measured(p.measure).unit].includes("%") || /%|\bper ?cent(?:age)?s?\b/i.test(p.measure);
  // "0.24" for the 24% of the title, and one column over another without its hundred.
  if (
    real.length &&
    real.every((v) => v >= 0 && v <= 1) &&
    (said.some((w) => w.v > 1 && real.some((v) => Math.abs(v * 100 - w.v) <= 0.5001 * 10 ** -w.dp)) ||
      (squash(p.file.over) && !(Number(p.file.times) > 1)))
  ) {
    const dp = Math.max(0, n.dp - 2);
    n.v = n.v.map((v) => (v === null ? null : Number((v * 100).toFixed(dp))));
    n.dp = dp;
    if (n.said) delete n.said;
  } else if (!named || real.some((v) => v < 0 || v > 100.5))
    return `Nothing says what each number is a share of. Put the column that holds the whole in "over" with "times" 100, or ask for "dots".`;
  n.pct = true;
  return null;
}

/** "90 minutes" over a scale that runs to 5,395 seconds: the scale along the bottom is given in the unit the title speaks in. */
function inTitleTime(r: Recipe, d: PlotData, said: string): void {
  const c = d.cols.find((q) => q.name === "at"),
    foot = r.names?.at ?? "",
    unit = measured(foot).unit,
    set = r.set!;
  if (!c || c.type !== "number" || !unit || set.stepsSaid || set.clockAt || set.log) return;
  for (const [small, large, words] of [
    ["s", "min", "minutes"],
    ["min", "h", "hours"],
  ] as const) {
    const speaks = (u: string) => written(said).some((w) => !!w.unit && unitsAgree(w.unit, u));
    if (!unitsAgree(unit, small) || !speaks(large) || speaks(small)) continue;
    const own = (c.v ?? []).filter((v): v is number => v !== null).map((v) => v / 10 ** (c.dp ?? 0));
    if (Math.max(...own) - Math.min(...own) < 180) return;
    const to = (v: number) => Number((v / 60).toFixed(2)),
      name = foot.replace(/\b(?:seconds?|secs?|s|minutes?|mins?|min)\b(?!.*\b(?:seconds?|secs?|s|minutes?|mins?|min)\b)/i, words);
    if (name === foot || new Set(own.map(to)).size < new Set(own).size) return;
    c.v = (c.v ?? []).map((v) => (v === null ? null : Math.round(to(v / 10 ** (c.dp ?? 0)) * 100)));
    c.dp = 2;
    r.names = { ...r.names, at: name };
    if (set.limitOn === "across") for (const k of ["low", "high"] as const) if (typeof set[k] === "number") set[k] = to(set[k]);
    if (typeof set.noteAt === "number") set.noteAt = to(set.noteAt);
    for (const k of ["midFrom", "midTo"] as const) if (Array.isArray(set[k])) set[k] = (set[k] as number[]).map(to);
    return;
  }
}

/** The words of a graph, tied to its numbers: the title, the note its settings hold and the line on what was tested. The title that says a number nobody can show stops the graph. */
export function worded(
  base: Recipe,
  data: PlotData,
  w: { title: string; note: string; tested: string },
  n: Pick<Numbers, "names" | "v" | "at" | "of" | "row" | "how">,
  text: string,
  paper: Paper | null,
): { recipe: Recipe } | Cant {
  const set = base.set!;
  // The words last: every number in them is the picture's own or the write-up's, or the words can't stand.
  const words = w.title.trim().split(/\s+/).length;
  if (!w.title.trim()) return { cant: "The plan has no title." };
  if (words > PLOT_LIMITS.titleMost) return { cant: `The title has ${words} words, and ${PLOT_LIMITS.titleWords} is the most.` };
  const shown = read({ recipe: { ...base, title: w.title }, data }),
    wrong = form.means(shown, { title: squash(w.title) })[0]?.what;
  if (wrong) return { cant: `${wrong}. Say the one it is, or say something else.` };
  const ties = new Ties(
      bearing(amongMany(shown, likelier(shown, form.facts(shown), w.title, text), `${w.title}. ${w.note}`), `${w.title}. ${w.note}`, text),
      text,
      "T1",
      callings(data),
      barred(shown),
      [Object.values(base.names).join(". "), paper ? cardsText(paper) : "", placesOn(shown, w.title)].join("\n\n"),
    ),
    title = ties.tie(squash(w.title));
  // "1:39" is one time, which the ties above pass by.
  const times = (w.title.match(/(?<![\d:])\d{1,3}:[0-5]\d(?::[0-5]\d)?(?![\d:])/g) ?? []).filter(
    (t) => !`${text}\n${paper ? cardsText(paper) : ""}`.includes(t) && !data.cols.some((c) => c.say?.includes(t)),
  );
  if (times.length) return { cant: `The title says ${listed(times)}, which is nowhere in the picture or the write-up.` };
  if (title.loose.length) {
    // "Gained under 0.5 t": true or not, a reader can't look 0.5 up in the picture.
    const bound = title.loose.some((t) =>
      new RegExp(
        `\\b(?:under|below|over|above|within|less than|more than|at least|at most|up to|nearly|almost)\\s+\\S{0,1}${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
        "i",
      ).test(w.title),
    );
    return {
      cant: `The title says ${listed(title.loose)}, which is nowhere in the picture or the write-up.${bound ? " Say the number itself, not a round one near it." : ""}`,
    };
  }
  const note = set.noteText ? ties.tie(String(set.noteText)) : null,
    tested =
      squash(w.tested) && w.tested.trim().split(/\s+/).length <= PLOT_LIMITS.testedWords
        ? unproven(w.tested, n, text, paper) || miscounted(w.tested, readingsEach(n), readingsEach(n, true))
        : true;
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

/**
 * Among the hundreds of readings of a long line some lies near any number, and would bear out a title that is wrong. There a number of the title's can be the line's
 * first, last, highest or lowest, one that stands where the words say ("5.3 kN at 1 mm", "in April 2020"), or an average; any other has to stand in the write-up.
 */
const MANY = 24;
/** Of two readings that bear a number out alike, the one at a place the title names comes first, and then the one a line ends or begins with: "13.6 tokens by round 10" of rounds 8 and 10. */
function likelier(g: Graph, facts0: Vouched[], title: string, text: string): Vouched[] {
  if (shapeOf(g) !== "lines") return facts0;
  // A reading in the middle of a line that a number of the write-up's falls on by chance is left to the write-up.
  const every = marksOf(g),
    meant1 = meantBy(g, title, every),
    byChance = new Set(every.filter((m) => m.v !== null && !meant1(m)).map((m) => `v:${names(g)[m.row] ?? ""}|${place(g, m.at)}`)),
    given = written(title).filter((w) => backed(w, title, text)),
    facts = facts0.filter(
      (f) =>
        !byChance.has(f.key.replace(/^[^\s:|]{1,3}:(?=v:)/, "")) ||
        !given.some((w) => Math.abs(Math.abs(f.value) - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp + 1e-9),
    );
  const spots = new Set(placesSaid(g, title).map((q) => place(g, q.at))),
    all = marksOf(g).filter((m) => m.v !== null),
    ends = new Set(
      names(g).flatMap((name, r) => {
        const l = along(g, all, r);
        return l.length ? [`v:${name}|${place(g, l[0]!.at)}`, `v:${name}|${place(g, l.at(-1)!.at)}`] : [];
      }),
    ),
    rank = (f: Vouched): number => (!f.key.startsWith("v:") ? 1 : spots.has(f.key.slice(f.key.lastIndexOf("|") + 1)) ? 0 : ends.has(f.key) ? 1 : 2);
  // The others keep their places, so only readings change theirs, among themselves.
  const own = facts.filter((f) => f.key.startsWith("v:")).sort((a, b) => rank(a) - rank(b));
  let k = 0;
  return facts.map((f) => (f.key.startsWith("v:") ? own[k++]! : f));
}
function amongMany(g: Graph, facts: Vouched[], words: string): Vouched[] {
  if (shapeOf(g) !== "lines") return facts;
  const all = marksOf(g).filter((m) => m.v !== null),
    said = ` ${bare(words)} `,
    foot = measured(g.name("at")).unit,
    // "2 kN" is no place along a scale in mm.
    numbers = written(words).filter((w) => !w.unit || (!!foot && normaliseUnit(w.unit) === normaliseUnit(foot))),
    out = new Set<string>();
  for (const [row] of names(g).entries()) {
    const own = along(g, all, row);
    if (own.length <= MANY) continue;
    const e = endsOf(g, all, row)!,
      keep = new Set<number>([own[0]!.k, own.at(-1)!.k, e.high.k, e.low.k]),
      by = !g.col("at")?.levels && g.col("at")?.type !== "date";
    // The reading nearest a place that the words name, as near as they name it.
    for (const w of by ? numbers : []) {
      const m = own.reduce((a, q) => (Math.abs(q.at! - w.v) < Math.abs(a.at! - w.v) ? q : a));
      if (Math.abs(m.at! - w.v) <= Math.max(0.5 * 10 ** -w.dp, (own.at(-1)!.at! - own[0]!.at!) / own.length)) keep.add(m.k);
    }
    for (const m of own)
      if (keep.has(m.k) || (!by && placeSaid(place(g, m.at), said))) continue;
      else out.add(`v:${names(g)[row] ?? ""}|${place(g, m.at)}`);
  }
  return out.size ? facts.filter((f) => !out.has(f.key.replace(/^\w+:(?=v:)/, ""))) : facts;
}
/** Words with a number after them that is a name or a place: "Year 4", "Studio 3", "by round 10". */
const NAMING =
  /(?<![\p{L}])(?:key stage|years?|rounds?|weeks?|days?|months?|terms?|minutes?|hours?|sessions?|lessons?|trials?|visits?|studio|room|floor|ward|town|site|class|group|team|grade|level|stage|phase|step|part|section|chapter|book|act|figure|table|type|model|version|batch|mix|sample|plot|block|zone|bay|line|route|platform|unit|study|experiment|test|question|item|task|case|cohort|wave|tier|layer|module|paper|season|game|match|heat|lap)[\s\u00a0-]$/iu;
/**
 * Which of the picture's numbers one number of a title can't be, however well it fits. "Year 4" is a name, and no pupil's gain of 4 marks. The 10 of "7.4 out of 10" is
 * where the scale ends, whatever anybody scored. And an average isn't the one person's own reading that has the same digits, unless the title names that person.
 */
/** Which way a title's words take a percentage: "14% less", "cut by 14%", "16% more than". */
const LESSER =
    "less|lower|fewer|smaller|below|under|cheaper|shorter|slower|lighter|weaker|thinner|narrower|quieter|cooler|colder|down|short|fell|falls?|drop(?:s|ped)?|cuts?|lost|loses?|reduc\\p{L}+|decreas\\p{L}+",
  GREATER =
    "more|higher|greater|larger|bigger|above|longer|faster|heavier|stronger|thicker|wider|louder|warmer|hotter|dearer|up|rose|rises?|gain\\p{L}*|increas\\p{L}+|extra";
const wayOf = (words: string, w: Written): "up" | "down" | null => {
  const after = new RegExp(`^\\s*%?\\s*(?:\\p{L}+\\s+){0,2}?(?:(${LESSER})|(${GREATER}))(?!\\p{L})`, "iu").exec(words.slice(w.end)),
    before = new RegExp(`(?<!\\p{L})(?:(${LESSER})|(${GREATER}))(?:\\s+[^\\s.,;:]+){0,4}\\s+$`, "iu").exec(words.slice(0, w.at)),
    m = after ?? before;
  return m ? (m[1] ? "down" : "up") : null;
};
/** Facts that count something of the picture: its rows, its steps, or how many of them are past a limit. */
const COUNTED = /^(?:rows|steps|chosen|up|down|in|out|past|short|past:at|short:at)$/;
/** Whether a bare number stands beside one with a unit, joined to it by "against", "and" or "to", with nothing after it that it could count: "24 bpm, against 16 for the others". */
function sharesUnit(words: string, w: Written): boolean {
  const last = written(words)
    .filter((q) => q.end < w.at)
    .at(-1);
  return (
    !!last?.unit &&
    /^[\s,;]*(?:(?:and|but|or|to|against|versus|vs\.?|compared (?:with|to)|rather than|instead of|not|than|while|where|only|just|about|around|nearly|almost|over)\s+)+$/i.test(
      words.slice(last.end, w.at),
    ) &&
    /^\s*(?:$|[,.;:)]|(?:for|in|at|with|on|by|when|where|from|after|before|during|under|over|without|among|between|elsewhere|otherwise)(?!\p{L}))/iu.test(
      words.slice(w.end),
    )
  );
}
const barred = (g: Graph): ((f: Vouched, w: Written, words: string) => boolean) => {
  const measure = low(g.name("v")),
    uppers = new Set(form.facts(g).flatMap((f) => (/pctup:/.test(f.key) ? [f.key] : []))),
    mids = midsOf(g),
    rows = names(g),
    // The unit of the scale along the bottom, where the numbers up the side have none.
    foot = shapeOf(g) === "lines" && !unitOf(g) ? measured(g.name("at")).unit : undefined,
    // "Grade 4" is a reading where grades are what was measured. "Tokens per round" measures no round.
    counts = (word: string): boolean =>
      new RegExp(`(?<!\\b(?:per|by|each|every|of|in|at)\\s(?:\\p{L}+\\s)?)\\b${word.replace(/s$/, "")}s?(?=\\s*(?:[,(:]|\\d|$))`, "u").test(measure);
  return (f, w, words) => {
    // "Near the 1 kHz aim" along a scale in Hz is a place on it. The ratio that falls from 1.01 to 0.01 falls by no kilohertz.
    if (foot && w.unit && !f.unit && unitFactor(w.unit, foot) !== null) return true;
    const before = words.slice(0, w.at),
      word = NAMING.exec(before)?.[0].trim().toLowerCase();
    if (word && Number.isInteger(w.v) && !w.unit && !/^\s?(?:%|\u00d7|(?:times|fold|of|out of)\b)/i.test(words.slice(w.end)) && !counts(word))
      return true;
    // "Rhythm practice added 16", "cut it by 8": an amount, and no count of the readings that happen to be past a limit.
    if (
      /^(?:rows|steps|chosen|up|down|in|out|past|short|past:at|short:at)$/.test(f.key) &&
      /\b(?:add(?:s|ed)?|gain(?:s|ed)?|lost|loses?|rose|rises?|fell|falls?|dropp?(?:ed|s)?|cuts?|grew|grows?|by|up|down|from|to)\s+(?:(?:about|around|just|only|nearly|almost|over)\s+)*$/i.test(
        before,
      ) &&
      !/^\s+(?:out\s+)?of\b/i.test(words.slice(w.end))
    )
      return true;
    // "Gained 24 bpm, against 16 for rhythm variations": the 16 are beats as well, and no count of the readings that happen to be under a limit.
    if (COUNTED.test(f.key) && !w.unit && sharesUnit(words, w)) return true;
    // The two of "two of four questions" counts the rows of the picture, and is no reading that happens to be near two.
    const whole = /^\s+(?:out\s+)?of\s+(?:(?:the|its|all|these|those|our|my)\s+)*([\p{L}\d]+)/iu.exec(words.slice(w.end))?.[1]?.toLowerCase() ?? "",
      all = /^\d+$/.test(whole) ? Number(whole) : wordNumber(whole);
    if (
      rows.length > 1 &&
      all === rows.length &&
      Number.isInteger(w.v) &&
      !w.unit &&
      f.of !== all &&
      !/^(?:rows|steps|chosen|up|down|in|out|past|short|past:at|short:at)$/.test(f.key)
    )
      return true;
    // The 5 of "4.5 out of 5" is where the scale ends, and not the five rows that went up.
    if (/^(?:up|down|in|out|past|short|past:at|short:at)$/.test(f.key) && /\d\)?\s+(?:out\s+)?of\s+(?:(?:a|the|possible|maximum)\s+)*$/i.test(before))
      return true;
    // How many rows or steps there are is a count of something: "four different clubs", "in six minutes". In "slopes near 1, 2 and 4" nothing is counted.
    if (/^(?:rows|steps|chosen)$/.test(f.key))
      return !/^[\s\u00a0-](?!(?:and|or|to|in|at|of|per|by|for|from|with|than|was|were|is|are)\b)(?:[\p{L}'\u2019-]+\s){0,2}[\p{L}'\u2019-]*(?:s|people|children|men|women|staff)\b/iu.test(
        words.slice(w.end),
      );
    const kind = /^(?:[^\s:|]{1,3}:(?=[a-z]+:))?([a-z]+):/.exec(f.key)?.[1];
    if (
      !kind ||
      !/^(?:v|at|high|low|gap|small|pct|pctup|times|share|apart|part|move|movepct|movetimes|mid|midgap|midpct|midpctup|midtimes)$/.test(kind)
    )
      return false;
    // "From 28 to 7 points" is the gap at first and the gap at last, and never the other way round.
    if (kind === "apart" || kind === "gap") {
      const turned = [
          ...gapTurned(g, words).map((q) => ({ w: q.w, at: place(g, q.at) })),
          ...gapsInRows(g, words).map((q) => ({ w: q.w, at: rows[q.row]! })),
        ].find((q) => q.w.at === w.at),
        own = f.key.slice(f.key.indexOf(`${kind}:`) + kind.length + 1);
      if (turned && (kind === "apart" || shapeOf(g) !== "lines") && turned.at !== own) return true;
    }
    // "84% of planned work" is a share of the line it names, and of nothing else.
    if (kind === "part") {
      const of = /^\s*%?\s+of\s+((?:\S+\s*){1,5})/i.exec(words.slice(w.end))?.[1]?.toLowerCase(),
        other = f.key.split("|")[1] ?? "";
      return !of || !(other.toLowerCase().match(/\p{L}{4,}/gu) ?? []).some((t) => of.includes(t.slice(0, Math.max(4, t.length - 2))));
    }
    // "27% of patients" is a share of them, and never how far one number is from another. "Cut 27% of the waste" is.
    if (
      /pct(?:up)?$/.test(kind) &&
      /^\s*%?\s*of\b/i.test(words.slice(w.end)) &&
      !/\b(?:cuts?|cutting|los(?:t|es?|ing)|sav(?:ed?|es|ing)|gain(?:s|ed)?|remov\p{L}+|t(?:ook|akes?)|shed|add(?:s|ed)?|drop(?:s|ped)?)\s+(?:(?:about|around|just|only|nearly|almost|over|up to)\s+)*$/iu.test(
        before,
      )
    )
      return true;
    // "14% less" is of the larger of the two, and "16% more" of the smaller.
    if (/^(?:mid)?pct(?:up)?$/.test(kind) && uppers.has(f.key.replace(/pct(?:up)?:/, "pctup:"))) {
      const goes = wayOf(words, w);
      if (goes && (goes === "up") !== kind.endsWith("up")) return true;
    }
    const row1 = f.key.slice(f.key.indexOf(`${kind}:`) + kind.length + 1).split("|")[0]!;
    // "North fell 27% to 17%; South 23% to 19%": what stands in North's part of the title is no reading of South's, which has a part of its own.
    if (rows.length > 1 && /^(?:v|high|low|gap|small|pct|pctup|times|move|movepct|movetimes)$/.test(kind) && rows.includes(row1)) {
      const said = partOf(words, w),
        named = namesIn(rows, said);
      if (named.length && !named.includes(row1) && namesIn(rows, words).includes(row1)) return true;
    }
    // "Fell from 19% to 15%" is what one line did, where it has both numbers itself: neither is then another line's, it didn't come to where it begins, nor leave where it ends.
    const lead = /\b(from|to)\s+(?:(?:about|around|just|only|nearly|almost|over|under|some)\s+)*$/i.exec(before)?.[1]?.toLowerCase();
    if (shapeOf(g) === "lines" && lead && /^(?:v|high|low|mid)$/.test(kind) && CHANGED.test(words)) {
      const its = rows.findIndex((r) => row1 === r || row1.startsWith(`${r}, `)),
        named = namesIn(rows, words).map((n) => rows.indexOf(n)),
        told = named.length ? named : darkRows(g),
        real = marksOf(g).filter((m) => m.v !== null),
        is = (v: number, q: Written): boolean => Math.abs(Math.abs(v) - Math.abs(q.v)) <= 0.5 * 10 ** -q.dp + 1e-9,
        ends = (r: number): number[] => {
          const l = along(g, real, r);
          return l.length ? [l[0]!.v!, l.at(-1)!.v!] : [];
        };
      if (
        rows.length > 1 &&
        its >= 0 &&
        !told.includes(its) &&
        told.some((r) => [...mids.filter((q) => q.row === r).map((q) => q.v), ...ends(r)].some((v) => is(v, w)))
      )
        return true;
      const l = along(g, real, Math.max(0, its)),
        end = lead === "to" ? l[0] : l.at(-1),
        here = kind === "v" ? place(g, end?.at ?? null) === f.key.slice(f.key.indexOf("|") + 1) : !!end && Math.abs(end.v! - f.value) < 1e-9,
        // "From 571 to 151 mA" as the lamp moved is one reading of each of two lines.
        other = written(words)
          .filter((q) => (lead === "to" ? q.end < w.at : q.at > w.end))
          .at(lead === "to" ? -1 : 0),
        across = !!other && rows.some((_, r) => r !== its && ends(r).some((v) => is(v, other)));
      if (kind !== "mid" && l.length > 2 && here && !across) return true;
    }
    // "Two to one" is how many times the other one is, and no two patients.
    if (/^\s?(?:to\s(?:one|1)\b|:\s?1\b)/i.test(words.slice(w.end)) && !/\bfrom\s+(?:about\s+)?$/i.test(before)) return !/times$/.test(kind);
    if (/\d\)?\s+(?:out\s+)?of\s+(?:(?:a|the|possible|maximum)\s+)*$/i.test(before)) return true;
    if (!/^(?:v|high|low|gap|pct|times)$/.test(kind) || !mids.some((q) => Math.abs(Math.abs(q.v) - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp + 1e-9))
      return false;
    const row = f.key.slice(f.key.indexOf(`${kind}:`) + kind.length + 1).split("|")[0]!;
    return !/\p{L}{2}/u.test(row) || !namesIn([row], words).length;
  };
};
/** The part of a title that a number stands in: from one comma, semicolon or "and" to the next. A comma inside a number parts nothing. */
function partOf(words: string, w: Written): string {
  const cuts = [...words.matchAll(/[;:]|,(?!\d)|\b(?:and|but|while|whereas|against|than)\b/gi)].map((m) => m.index),
    from = Math.max(0, ...cuts.filter((k) => k < w.at).map((k) => k + 1)),
    to = Math.min(words.length, ...cuts.filter((k) => k >= w.end));
  return words.slice(from, to);
}
/** "At 0.5 mm": the places along the bottom that a title names and that a reading stands at. The picture's own scale has them, whether the write-up does or not. */
function placesOn(g: Graph, title: string): string {
  const at = g.col("at"),
    foot = measured(g.name("at")).unit;
  // "By round 10", "week 9": the scale's own words with a number after them.
  const named =
    shapeOf(g) === "lines"
      ? placesSaid(g, title).map((p) => /^\S+(?:[\s\u00a0]\S*\d\S*)?/.exec(title.slice(p.from))?.[0] ?? "")
      : // And "in 1921" of a row called "Census 1921".
        rowsNamed(g, title).map((r) => names(g)[r]!);
  if (!["lines", "cloud"].includes(shapeOf(g)) || !at || at.levels || at.type === "date") return named.join(". ");
  const v = g.val("at").filter((x): x is number => x !== null);
  return written(title)
    .filter((w) => w.unit && foot && normaliseUnit(w.unit) === normaliseUnit(foot) && v.some((x) => Math.abs(x - w.v) <= 0.5 * 10 ** -w.dp))
    .map((w) => title.slice(w.at, w.end))
    .concat(named)
    .join(". ");
}
/** Whether words name a step or a day: "April 2020", or its month or its year alone. */
const placeSaid = (at: string, said: string): boolean => {
  const own = bare(at);
  return !!own && (said.includes(` ${own} `) || own.split(" ").some((w) => /^(?:\p{L}{3,}|\d{4})$/u.test(w) && said.includes(` ${w} `)));
};

/** The picture's numbers that words may be tied to. "Below 1" beside a value of 1.12 is the 1 the write-up speaks of, and not that value rounded. */
function bearing(facts: Vouched[], words: string, text: string): Vouched[] {
  const said = written(words),
    whole = said.filter((w) => w.dp === 0 && backed(w, words, text, (t) => t.v === w.v && t.dp === 0)),
    // "Round-10 contributions at 10.5 tokens": the reading is said itself, with its decimals, and the 10 is no rounding of it.
    exact = (f: Vouched) => said.some((w) => w.dp > 0 && Math.abs(Math.abs(f.value) - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp + 1e-9);
  return facts.filter((f) => exact(f) || !whole.some((w) => Math.abs(f.value - w.v) > 0.03 * Math.abs(w.v) && Math.abs(f.value - w.v) <= 0.5));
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
/** Where a number was found is said under the picture, by code. "As the write-up prints it", in the name of a measure, is the planner talking to us. */
const FOUND_IN =
  /[,;]?\s*\(?\b(?:(?:means? |averages? |figures? |numbers? )?as (?:the )?write-?up (?:prints?|gives?|has|says?|states?|reports?) (?:it|them)|(?:means? |averages? |figures? |numbers? )?as (?:printed|given|stated|shown|listed|reported) in (?:the|my|our) (?:[a-z]+ )?(?:write-?up|report|tables?|spreadsheet|appendix)|(?:means? |averages? |figures? |numbers? )?as (?:printed|given|stated)|(?:from )?(?:the )?write-?up (?:means?|averages?|table|figures?|numbers?))\)?(?=$|[.,;)])|\s+in the write-?up\b(?=$|[.,;)])|\s*\([^()]*\bwrite-?up\b(?!'s)(?! *[,;)])[^()]*\)/gi;
/** "The 5.2 in the title is the fitted gain": a remark about the title that the planner hangs on the name of the scale. */
const ON_TITLE = /[;,]\s+[^;,]*\b(?:in|of|from) the title\b(?! page)[^;,]*/gi;
export function measureAlone(t: string): string {
  const out = t
    .replace(ON_TITLE, "")
    .replace(/\s*\(([^()]*)\)/g, (all, inside: string) => (TO_CODE.test(inside) ? "" : all))
    .split(/(?<=[.;])\s+(?=\p{L})/u)
    .filter((s) => !TO_CODE.test(s))
    .join(" ")
    .replace(FOUND_IN, "")
    .replace(/\bthe write-?up's\b/gi, "the")
    .trim();
  return /\p{L}{3}/u.test(out) ? (out === t.trim() ? t : out.replace(/[;.,]$/, "")) : t;
}
/**
 * "Sporormiella per 100 marker spores" over five lines, each another fossil: the scale is all of theirs, so it doesn't carry the name of one. Only a name in front, with a
 * unit or a "per" right after it, and only where the measure names none of the others.
 */
export function notOnesOwn(measure: string, all: readonly string[]): string {
  const names = [...new Set(all.map((s) => squash(s.replace(/\s*\([^()]*\)\s*$/, ""))).filter((s) => /\p{L}{2}/u.test(s)))];
  if (names.length < 2) return measure;
  const has = (s: string): RegExpExecArray | null => new RegExp(`(?<![\\p{L}\\d])${esc(s)}(?![\\p{L}\\d])`, "iu").exec(measure),
    named = names.filter(has);
  if (named.length !== 1 || has(named[0]!)!.index) return measure;
  const rest = measure.slice(named[0]!.length),
    out = /^\s+per\s/i.test(rest) ? squash(rest) : /^\s*[,(]/.test(rest) ? squash(rest.replace(/^\s*,/, "").replace(/^\s*\(([^()]*)\)/, "$1")) : "";
  return /\p{L}{3}|%/u.test(out) || (out && isUnit(out)) ? capital(out) : measure;
}
/** How many readings stand behind each average or median. */
const readingsEach = (n: Pick<Numbers, "v" | "row" | "at" | "how">, blanks = false): number[] => {
  const all = new Map<string, number>();
  if (n.how)
    n.v.forEach(
      (v, i) => (v !== null || blanks) && all.set(`${n.row[i]}|${n.at?.v[i] ?? ""}`, (all.get(`${n.row[i]}|${n.at?.v[i] ?? ""}`) ?? 0) + 1),
    );
  return [...all.values()];
};
const AGAINST = /^(?:by|against|versus|vs\.?|at (?:each|every)|for (?:each|every)|per)\s+(?:the\s+)?/i,
  /** Two and up. */ COUNTS = ["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"],
  MIDDLE = /^(?:the )?(?:average|mean|median)s? (?:of|from|over|across|per|for)\b/i,
  EACH = /\b(?:per|(?:at|for|in|from) (?:each|every)|each|apiece)\b/i;
/** Words that own up to the one that is short: "one station missing", "(two at 75%, 28 days)". */
const EXCEPTED = /\b(?:missing|except|but|lost|apart from|other than|only|failed|dropped|gone|blank)\b|\(\s*(?:one|two|three|four|five|\d+)\b/i;
/** Whether words give one count for the readings behind every average, "three specimens per temperature", that isn't the count of each of them. `rows` counts the blank ones too: a ring that leaked is still one of three. */
export function miscounted(s: string, each: readonly number[], rows: readonly number[]): boolean {
  if (EXCEPTED.test(s)) return false;
  const m = /\b(\d{1,3}|\p{L}+)\s+(?:\p{L}+[\s-]){0,2}?\p{L}+s\s+(?:per|(?:at|for|in|from) (?:each|every)|each|apiece)\b/iu.exec(s),
    n = m ? (/^\d/.test(m[1]!) ? Number(m[1]) : wordNumber(m[1]!.toLowerCase())) : null,
    [lo, hi] = [Math.min(...each), Math.max(...each)];
  // Only a count that nearly holds is about these readings: "three shots" of an average of 48 is about something else.
  return !!n && n > 1 && lo !== hi && n >= lo && n <= hi && !rows.every((k) => k === n);
}
/**
 * The measure without what the picture says in its own place. "By pNPP substrate in mM" is the scale along the bottom, and gave the enzyme's rates its mM. "Median of
 * three readings per point" stands under the title, counted from the file: one of the points had two.
 */
export function measureOver(t: string, across: readonly string[], each: readonly number[], rows: readonly number[] = each): string {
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
          (each.length > 0 && MIDDLE.test(s) && !measured(`x, ${s}`).unit && ours(s)) ||
          // "Three specimens per temperature", where one temperature has two.
          (each.length > 0 && !measured(`x, ${s}`).unit && EACH.test(s) && miscounted(s, each, rows))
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
    // A blank line between two tables, so that neither's head is read as the other's.
    .join("\n\n")
    .slice(0, 60_000);

/** The codes a survey gives its questions, "I_Q3" and "Q7", say nothing to a reader. "Q1" to "Q4" may be the quarters of a year. */
function coded(n: Numbers): string | null {
  const own = [...n.names, ...(n.at?.steps ?? [])].map(squash).filter((t) => /^(?:[A-Za-z]{1,3}[_ ])?Q\d{1,3}[a-z]?$/i.test(t));
  if (!own.length || own.every((t) => /^Q[1-4]$/i.test(t))) return null;
  return `The picture would call ${listed(own.slice(0, 4))} by ${own.length > 1 ? "their codes, which no reader knows. Give each a name" : "its code, which no reader knows. Give it a name"} in "called".`;
}
/** "11 of 12 tests passed" over an 11 and a 1: a whole in two parts, whatever the picture is called. "45 birds in the wood and 12 on the heath" is two numbers. */
function halves(title: string, v: Numbers["v"]): boolean {
  const own = v.filter((x) => x !== null),
    W = written(title);
  return (
    own.length === 2 &&
    W.some(
      (w, i) =>
        own.includes(w.v) &&
        W[i + 1]?.v === own[0]! + own[1]! &&
        /^\s*(?:out of|of|in|\/)\s*(?:all|the|my|our|its|their)?\s*(?:the|my|our|its|their)?\s*$/i.test(title.slice(w.end, W[i + 1]!.at)),
    )
  );
}
/** One number by itself is no picture, and the title says it already. It is one beside a guideline, a plan or a share of a whole. */
function lone(p: Pick<AskedPlan, "kind" | "limit" | "title">, n: Numbers): string | null {
  // "5 of 6 found it, against 1 of 6 before": two shares of two groups, each with its own whole, though the counts add up to six.
  if (p.kind === "whole" ? n.v.filter((v) => v).length < 3 : !n.of?.some((o) => o !== null) && halves(p.title, n.v))
    return "A whole in two parts is one number, and the title says that already. Draw what is compared with it, or every trial or person by what was measured.";
  if (p.kind !== "dots" || n.how || n.v.filter((v) => v !== null).length !== 1) return null;
  const [low, high] = [p.limit.low, p.limit.high].map((t) => (squash(t) ? (written(t)[0]?.v ?? null) : null));
  // How sure the number is, drawn as a band round it, is nothing it can be held against.
  if (low !== null && high !== null && low === high) return null;
  if ((low === null) !== (high === null)) return null;
  return "The picture has one number, and the title says that already. Draw what it is made of, every trial or every person, or what it is compared with.";
}
/**
 * "Fossil fuels fell from 72% to 31%": coal, oil and gas, and no part is called so. The parts that bear out two of the title's numbers, each for another whole, where
 * one set of them alone does. Where a part by itself bears one out, that is what the title is about.
 */
function bySums(
  sides: readonly string[],
  wholes: number,
  dark: readonly number[],
  W: readonly Written[],
  share: (r: number, ks: readonly number[]) => number,
  is: (v: number, w: Written) => boolean,
): number[] | null {
  const rows = Array.from({ length: wholes }, (_, r) => r),
    borne = (ks: readonly number[]) => new Set(rows.flatMap((r) => W.find((w) => is(share(r, ks), w))?.v ?? [])).size,
    some = sides.map((_, k) => k).filter((k) => rows.some((r) => share(r, [k]) > 0));
  if (wholes < 2 || some.length < 3 || some.length > 8 || (dark.length && borne(dark)) || some.some((k) => borne([k]))) return null;
  const sets: number[][] = [];
  for (let m = 1; m < 2 ** some.length - 1; m++) {
    const ks = some.filter((_, i) => m & (1 << i));
    if (ks.length > 1 && borne(ks) > 1) sets.push(ks);
  }
  return sets.length === 1 && (!dark.length || sets[0]!.some((k) => dark.includes(k))) ? sets[0]! : null;
}
/**
 * What the numbers of a whole's parts are. "Share of bulletin time, %" over the file's own seconds: they are amounts, the picture works each share out from them, and
 * none of them wears a "%". Percentages that a table gives have to make a whole: of answers where a person could tick three, 62%, 41% and 35% are parts of nothing.
 */
function partsAre(p: AskedPlan, n: Numbers, copied: boolean): { amounts: boolean } | Cant {
  if (p.kind !== "whole" || n.days || n.clock || (n.unit ?? shortUnit(p, n.column)) !== "%") return { amounts: false };
  if (!copied && p.file.how !== "share" && (p.file.how === "count" || !p.file.y.length || n.column !== "%")) return { amounts: true };
  const total = n.names.map((_, r) => n.v.reduce<number>((a, v, i) => a + (n.row[i] === r ? (v ?? 0) : 0), 0)),
    slack = Math.max(0.5, 0.5 * 10 ** -n.dp * (n.at?.steps?.length ?? 1)) + 1e-9,
    off = total.findIndex((t) => Math.abs(t - 100) > slack);
  return off < 0
    ? { amounts: false }
    : {
        cant: `The parts of "${n.names[off]}" add up to ${number(total[off]!, Math.min(n.dp, 1))}%, and those of a whole make 100%. If the numbers are counts, leave the % out of the measure, and each share is worked out from them. If they are percentages, give every part, or ask for "sides" or "dots", which compare each number by itself.`,
      };
}
/** The parts the finding is about stand first, side by side and all from the same edge. Parts that a table lists in an order of its own keep it. */
function inFront(n: Numbers, p: AskedPlan): void {
  const sides = n.at!.steps!,
    said = [...new Set(p.strong.map((s) => meant(sides, s)).filter((k) => k >= 0))],
    dark = allOf(n, said, `${p.title}. ${p.finding}`);
  if (!dark.length || dark.length === sides.length || n.names.length < 2 || (!n.at!.loose && (dark.length < 2 || runs(sides)))) return;
  const order = [...dark, ...sides.map((_, k) => k).filter((k) => !dark.includes(k))],
    to = new Map(order.map((k, i) => [k, i]));
  n.at = {
    ...n.at!,
    steps: order.map((k) => sides[k]!),
    v: n.at!.v.map((v) => (v === null ? null : to.get(v)!)),
    ...(n.at!.said ? { said: order.map((k) => n.at!.said![k]!) } : {}),
  };
}
/**
 * The parts of a whole that the title adds up. "Stock, wrong items and orders not ready: 84%" of a plan that picked out two of the three: the third is the one that makes
 * the 84. And "fossil fuels fell from 72% to 31%" is of coal, oil and gas, which stand side by side in both years.
 */
function allOf(n: Numbers, dark: number[], said: string): number[] {
  const sides = n.at?.steps ?? [],
    W = written(said).filter((w) => w.unit === "%"),
    share = (r: number, ks: readonly number[]): number => {
      const own = n.v.map((v, i) => ({ v: v ?? 0, at: n.at!.v[i], row: n.row[i] })).filter((q) => q.row === r),
        all = own.reduce((a, q) => a + q.v, 0);
      return all ? (100 * own.filter((q) => ks.includes(q.at!)).reduce((a, q) => a + q.v, 0)) / all : NaN;
    },
    is = (v: number, w: Written) => Math.abs(v - w.v) <= 0.5 * 10 ** -w.dp + 1e-9;
  if (!sides.length || !W.length) return dark;
  if (n.names.length === 1) {
    if (!dark.length || W.some((w) => is(share(0, dark), w))) return dark;
    const more = sides.map((_, k) => k).filter((k) => !dark.includes(k) && W.some((w) => is(share(0, [...dark, k]), w)));
    return more.length === 1 ? [...dark, more[0]!].sort((a, b) => a - b) : dark;
  }
  if (n.names.length > 4) return dark;
  const byName = bySums(sides, n.names.length, dark, W, share, is);
  if (dark.length || byName) return byName ?? dark;
  // "Politics and world" are two parts that the title names, and 58% is what they make together.
  const together = namesIn(sides, said).map((q) => sides.indexOf(q));
  if (together.length > 1 && together.length < sides.length && n.names.some((_, r) => W.some((w) => is(share(r, together), w))))
    return together.sort((a, b) => a - b);
  const runs1: number[][] = [];
  for (let a = 0; a < sides.length; a++)
    for (let b = a + 2; b <= sides.length && b - a < sides.length; b++) {
      const ks = Array.from({ length: b - a }, (_, i) => a + i),
        hit = n.names.map((_, r) => W.findIndex((w) => is(share(r, ks), w)));
      if (hit.every((h) => h >= 0) && new Set(hit).size === hit.length) runs1.push(ks);
    }
  // A part of its own that bears the numbers out is what they are of.
  const alone1 = sides.some((_, k) => n.names.every((_, r) => W.some((w) => is(share(r, [k]), w))));
  return runs1.length === 1 && !alone1 ? runs1[0]! : dark;
}

function tooFew(kind: AskedPlan["kind"], n: Numbers, strong: readonly string[]): string | null {
  const marks = new Set(n.v.flatMap((v, i) => (v === null && kind !== "dates" ? [] : [`${n.row[i]}|${n.at?.v[i] ?? ""}`]))).size,
    places = new Set(n.at?.v.filter((_, i) => n.v[i] !== null) ?? []).size;
  if (kind === "lines" && places < 2) return "A line needs two places along the bottom or more, and there is one.";
  if (kind === "lines" && n.names.length > mostLines(n.names, strong))
    return `There are ${n.names.length} lines, and there can be ${tooMany(n.names, strong)}.`;
  if ((kind === "pairs" || kind === "sides") && (n.at?.steps?.length ?? 0) > 3)
    return `Each row has ${n.at!.steps!.length} numbers, and ${kind} have two or three.`;
  if (kind === "dots" && n.names.length > 40) return `There are ${n.names.length} rows, and 40 is the most a list can hold.`;
  if ((kind === "cloud" || kind === "dates") && marks < 3)
    return `There ${marks === 1 ? "is one mark" : `are ${marks} marks`}, too few for ${kind === "cloud" ? "a cloud" : "a line of dates"}.`;
  return null;
}
/** The unit as it follows a number: "%", "J", "mm". Words of the trade and long units stay on the scale's name alone. */
function shortUnit(p: AskedPlan, column?: string, along?: string): string | undefined {
  // "Output over input (no unit), by frequency in Hz": the hertz are the scale's along the bottom.
  if (/\b(?:no|without an?y?) units?\b|\b(?:unitless|dimensionless)\b/i.test(p.measure)) return undefined;
  const foot = [p.acrossName, along ?? ""].flatMap((t) => measured(t).unit ?? []),
    measure = p.measure.replace(
      /[,;]?\s*\b(?:by|against|versus|vs\.?|as a function of|(?:at|for) (?:each|every|different))\s+[^,;()]*?(?:\s+in\s+|\s*\()([^\s,;()]+)\)?(?=\s*(?:[,;.]|$))/gi,
      (all, u: string) => (foot.some((f) => normaliseUnit(f) === normaliseUnit(u)) ? "" : all),
    ),
    // "Heart rate (bpm) and power (W)", or a row each: a number of one can't wear the unit of the other.
    own = new Set([measure, ...p.rows.map((r) => r.name)].flatMap((t) => (t === measure ? inBrackets(t) : (measured(t).unit ?? []))));
  if (own.size > 1) return undefined;
  // "Mean impact energy absorbed, J, at each temperature": a unit between two commas, or the file's own where the measure says it too.
  const inside = measure
      .split(/[,(]\s*/)
      .map((t) => t.replace(/[);].*$/, "").trim())
      .find((t) => isUnit(t) && !(/^[A-D]$/.test(t) && lettered(measure))),
    m = measured(measure),
    // Beside a scale in "mg per 100 g" a number stands bare: "8.6 mg" would be half the unit.
    u = m.unit ? afterNumber(m) : (inside ?? (column && new RegExp(`(?<!\\w)${esc(column)}(?!\\w)`).test(measure) ? column : undefined));
  return u && (/^[%£$€°]/.test(u) || (u.length <= 5 && !/^(?:times|out|per|n|no|mean|number|count|score)$/i.test(u))) ? u : undefined;
}
/** "Profit (£)" beside "Lamps sold (units)": the ends of the names, where every one has its own in brackets and one of them at least is a unit. */
function ownUnits(names: readonly string[]): string[] {
  const ends = names.map((n) => /\(([^()\d]{1,14})\)$/.exec(n)?.[1]?.trim() ?? ""),
    initials = names.every((n, k) => /^\p{Lu}$/u.test(ends[k]!) && squash(n).charAt(0).toUpperCase() === ends[k] && !/^(?:volt|amp)/i.test(n));
  // "Chlorhexidine (A)", "CPC (B)": the letters are labels, and no amperes.
  return ends.every(Boolean) && !initials && !lettered(names.join(" ")) && ends.some(isUnit) ? [...new Set(ends)] : [];
}
const inBrackets = (t: string): string[] =>
  [...t.matchAll(/\(([^()]+)\)/g)].map((m) => m[1]!.trim()).filter((u) => isUnit(u) && !(/^[A-D]$/.test(u) && lettered(t)));
/** Rows that are steps in time or stretches of a scale go from the first to the last, whatever their sizes are, and so do the numbers of a row. A row for the rest of them, or for them all, stays at the foot. */
function inTurn(n: Numbers, one: string): void {
  const turn = (names: readonly string[]): number[] | null => {
    const foot = names.map((q) => isRest(q) || isAll(q)),
      own = names.flatMap((_, k) => (foot[k] ? [] : [k])),
      real = own.map((k) => names[k]!),
      by = fromTop(real, one) ?? inSteps(real);
    return by && [...by.map((k) => own[k]!), ...names.flatMap((_, k) => (foot[k] ? [k] : []))];
  };
  const rows = n.unnamed ? null : turn(n.names);
  if (rows) {
    n.names = rows.map((k) => n.names[k]!);
    n.row = n.row.map((r) => rows.indexOf(r));
    n.inOrder = true;
  }
  const steps = n.at?.steps && turn(n.at.steps);
  if (steps) {
    n.at = { ...n.at!, steps: steps.map((k) => n.at!.steps![k]!), v: n.at!.v.map((v) => (v === null ? v : steps.indexOf(v))) };
    delete n.at.loose;
  }
}
/** Names that are steps, ages or amounts, already going one way. */
export function runs(names: readonly string[]): boolean {
  if (inSteps(names)?.every((k, i) => k === i)) return true;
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
/** "Rose from 1% to 6%", "fell from 37 to 11 of 50", "37 to 11". */
const TURNED = /\bfrom\b[^,;]*\d[^,;]*\bto\b[^,;]*\d|\d\S*\s+to\s+[\u00a3$\u20ac\u2212-]?\d/i;
/** Of the names the finding is about, those drawn dark: all of them where others stand beside them, and otherwise the one the title says first. */
export function first(names: readonly string[], strong: readonly number[], title: string, v: readonly (number | null)[] = []): number[] {
  // Of a before and an after, the finding is what came of it: "rose from 43% to 55%" is about the second audit, whichever of the two was picked out.
  const when = names.length === 2 ? inTime(names) : null,
    [was, came] = when?.story ? when.order : [-1, -1];
  if (came! >= 0 && (strong.length === 2 || (strong.length === 1 && strong[0] === was && TURNED.test(title)))) return [came!];
  if (strong.length < names.length || names.length < 2) return strong.slice(0, 2);
  const early = names.map((n) => /^(?:before|pre|baseline|start|old)\b/i.test(n));
  if (names.length === 2 && early[0] !== early[1]) return [early[0] ? 1 : 0];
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
    // "\u00a320,620 of losses beat \u00a312,000 of gains" is about the first of the two numbers.
    for (const w of written(title)) {
      const is = strong.filter((k) => Math.abs(Math.abs(v[k]!) - Math.abs(w.v)) <= 0.5001 * 10 ** -w.dp);
      if (is.length === 1) return is;
    }
  }
  return [strong.reduce((a, k) => (at[k]! < at[a]! ? k : a))];
}
/** The one or two whose own number the title gives: "\u00a317,730 of \u00a321,000" are where the earned and the planned value ended. A number that two of them share names neither. */
function numbersOf(n: Numbers, title: string, ends: boolean): number[] {
  const last = n.names.map((_, r) => {
      const l = n.v
        .map((v, i) => ({ v, at: n.at?.v[i] ?? i, row: n.row[i] }))
        .filter((q): q is { v: number; at: number; row: number } => q.row === r && q.v !== null)
        .sort((a, b) => a.at - b.at);
      return l.length && (ends || l.length === 1) ? l.at(-1)!.v : null;
    }),
    hit = written(title).flatMap((w) => {
      const is = last.flatMap((v, k) => (v !== null && Math.abs(Math.abs(v) - Math.abs(w.v)) <= 0.5001 * 10 ** -w.dp ? [k] : []));
      return is.length === 1 ? is : [];
    }),
    two = [...new Set(hit)];
  return two.length < 3 && two.length < n.names.length ? two : [];
}
/**
 * "71% of owners against 55% of renters", where private and social renters both stand at 55%: a title that calls them by the word they share is about them both, and one dark
 * and one pale would show a difference that isn't there. So both are pale where something else is dark, and else both are dark. A row the title names in full is meant by itself.
 */
function withEquals(n: Numbers, strong: readonly number[], title: string, dp: number): number[] {
  const says = n.names.map((_, r) => {
      const l = n.v.flatMap((v, i) => (v !== null && n.row[i] === r ? [n.of && !n.pct ? (n.of[i] ? (100 * v) / n.of[i]! : NaN) : v] : []));
      return l.length === 1 ? l[0]!.toFixed(dp) : null;
    }),
    words = n.names.map((q) => bare(q).split(" ")),
    T = ` ${bare(title)} `,
    inFull = (k: number): boolean => words[k]!.every((w) => T.includes(` ${w} `)),
    told = new Set(written(title).map((w) => w.v.toFixed(dp))),
    twins = (k: number): number[] =>
      inFull(k) || says[k] === null || !told.has(says[k]!)
        ? []
        : n.names.flatMap((_, j) =>
            !strong.includes(j) &&
            !inFull(j) &&
            says[k] === says[j] &&
            words[k]!.some((w) => w.length > 3 && words[j]!.includes(w) && T.includes(` ${w} `))
              ? [j]
              : [],
          ),
    alone = strong.filter((k) => !twins(k).length);
  return alone.length ? alone : [...new Set(strong.flatMap((k) => [k, ...twins(k)]))];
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
export function figuresOf(n: Numbers, text: string, unit?: string, title = ""): number {
  const V = middles(n),
    votes = new Map<number, number>(),
    /** "25 mm" of a bore whose readings run from 24.99 to 25.02 would print every one of them alike. */
    kinds = (dp: number): number => new Set(V.map((v) => v.toFixed(dp))).size,
    tells = (dp: number): boolean => kinds(dp) >= Math.min(3, kinds(9));
  // "42.8 to 33.3 MPa" over a mark that says 43: the marks print what the title gives, where that still tells them apart.
  const own = written(title).filter(
      (w) =>
        (w.dp > 0 || Math.abs(w.v) >= 10) && (!w.unit || !unit || w.unit === unit) && V.some((v) => Math.abs(v - w.v) <= 0.5 * 10 ** -w.dp + 1e-9),
    ),
    // A whole number without the picture's unit may be a count of something else, and one of two that go together isn't.
    sure = own.some((w) => w.dp > 0 || (!!unit && w.unit === unit)) || own.length > 1,
    dpT = Math.max(...own.map((w) => w.dp));
  if (sure && Math.max(...V) - Math.min(...V) >= 10 * 10 ** -dpT) return Math.min(dpT, n.how ? n.dp + 2 : n.dp, 6);
  for (const w of written(text))
    if (
      (w.dp > 0 || Math.abs(w.v) >= 10) &&
      (!w.unit || !unit || w.unit === unit) &&
      tells(w.dp) &&
      V.some((v) => Math.abs(v - w.v) <= 0.5 * 10 ** -w.dp + 1e-9)
    )
      votes.set(w.dp, (votes.get(w.dp) ?? 0) + (w.unit ? 3 : 1));
  const best = [...votes].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0],
    top = Math.max(...V.map(Math.abs), 0),
    plain = Math.max(top >= 100 ? 0 : top >= 10 ? 1 : top >= 1 ? 2 : 3, [0, 1, 2, 3, 4, 5].find(tells) ?? 6);
  let dp = Math.min(best ?? plain, n.how ? n.dp + 2 : n.dp, 6);
  // Medians of 2, 3 and 6 minutes that the write-up gives as they are aren't 2.00, 3.00 and 6.00.
  while (n.how && best === undefined && dp > 0 && V.every((v) => /0$/.test(v.toFixed(dp)))) dp--;
  // From 3.6 and 3.7 to 4 and 4 would say less than either.
  return n.how && dp > 1 && kinds(dp - 1) === kinds(dp) && roundedFirst(V, text, dp, unit) ? dp - 1 : dp;
}
/**
 * The write-up says 4.40 and the file, whose own scores are rounded to one decimal, gives 4.41: one average, rounded at two times. The picture then prints what both agree
 * on, 4.4. Only where every number drawn is in the write-up, none more than a step away. (3.25 is as well 3.2 as 3.3, and no step.)
 */
function roundedFirst(V: readonly number[], text: string, dp: number, unit?: string): boolean {
  const step = 10 ** -dp,
    said = written(text)
      .filter((w) => w.dp === dp && (!w.unit || !unit || w.unit === unit))
      .map((w) => Math.abs(w.v)),
    of = V.map((v) => {
      const near = [...said].sort((a, b) => Math.abs(a - Math.abs(v)) - Math.abs(b - Math.abs(v)))[0],
        off = near === undefined ? Infinity : Math.abs(near - Math.abs(v)) / step;
      return { off, agree: near !== undefined && near.toFixed(dp - 1) === Math.abs(v).toFixed(dp - 1) };
    });
  return V.length > 1 && of.every((q) => q.off <= 1.5 && q.agree) && of.some((q) => q.off > 0.5 + 1e-6);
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
    // A share worked out for each row and rounded there makes an average that is off: 14.35, 18.96 and 11.80 come to 15.0, and 14.4, 19.0 and 11.8 to 15.1.
    longer = !!n.how && real.some((v) => Math.abs(v * 10 ** n.dp - Math.round(v * 10 ** n.dp)) > 1e-6),
    // Decimals enough to keep four figures of the smallest.
    keep = Math.min(
      100,
      Math.max(longer ? n.dp + 2 : n.dp, real.length && Math.min(...real) < 0.001 ? 4 - Math.floor(Math.log10(Math.min(...real))) : 0),
    ),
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
/** What each rate was divided by, for the rate of a whole stretch together. */
function weights(per: readonly (number | null)[]): PlotData["cols"][number] {
  const dp = Math.min(6, Math.max(0, ...per.map((v) => (String(v ?? 0).split(".")[1] ?? "").length)));
  return { name: "per", type: "number", dp, v: per.map((v) => (v === null ? null : Math.round(v * 10 ** dp))) };
}
const figures = (t: string): number => t.replace(/e.*$/i, "").replace(/\D/g, "").replace(/^0+/, "").length;

/** Whether a place is halfway between two neighbours of which one is the last of a line and the other the first of another: "talk partners start" between lessons 5 and 6. */
function changesAt(n: Numbers, x: number): boolean {
  const own = n.names
      .map((_, r) => n.row.flatMap((q, k) => (q === r && n.v[k] !== null && typeof n.at?.v[k] === "number" ? [n.at.v[k]!] : [])))
      .filter((l) => l.length),
    places = [...new Set(own.flat())].sort((a, b) => a - b),
    k = places.findIndex((q) => q > x),
    before = places[k - 1],
    after = places[k];
  return (
    before !== undefined &&
    after !== undefined &&
    Math.abs((before + after) / 2 - x) < 1e-9 &&
    own.some((l) => Math.max(...l) === before) &&
    own.some((l) => Math.min(...l) === after)
  );
}
/** The limit's two ends, each of them in the source. */
const MONTH_YEAR = /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (?:1[5-9]|20)\d\d\b/i;
function limitIn(
  p: AskedPlan,
  n: Numbers,
  text: string,
  paper: Paper,
): { low: number; high: number; on: "values" | "across"; name?: string; note?: string } | Cant | null {
  const { low, high, on } = p.limit;
  if (!squash(low) && !squash(high)) return null;
  // "Points at or above 2%" of a floor: the 2% is what was counted, and no height on the scale of how many.
  if (["shares", "whole"].includes(p.kind) && [low, high].every((t) => !squash(t) || inWords(t, `${p.across.join(". ")}. ${p.measure}`))) return null;
  const across = on === "across",
    at = (t: string): number | null => {
      if (across ? n.at?.date : n.days) return parseDay(squash(t))?.d ?? null;
      const k = across && n.at?.steps ? meant(n.at.steps, t) : -1;
      const as = across ? n.clockAt : n.clock,
        time = as ? (as === "day" ? placeOf(t, as, n.at?.v ?? []) : timeOf(t, as)) : null;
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
      // "Station reopens Dec 2021" needs no "12 December 2021" after it.
      name: MONTH_YEAR.test(p.limit.name) ? squash(p.limit.name) : `${squash(p.limit.name) || "This day"}, ${day.said}`,
      note: `The point for each ${day.kind} stands at the middle of it, and the upright line at ${day.said}.`,
    };
  if (a === null || b === null) return { cant: `The limit "${low || high}" holds no ${(across ? n.at?.date : n.days) ? "date" : "number"}.` };
  const gone = !across && n.days ? unsaidDay([low, high].map(squash).filter(Boolean), paper) : null;
  if (gone) return { cant: gone };
  if (across && n.at?.steps && (meant(n.at.steps, low || high) < 0 || meant(n.at.steps, high || low) < 0))
    return { cant: `The limit is at "${low || high}", which is no place along the bottom.` };
  if (across ? !n.at?.steps && !n.at?.date : !n.days) {
    const there = [
        ...written(`${text}\n${p.measure}`),
        ...paper.grids.flatMap((g) => g.cells.flat().flatMap((c) => cellNumbers(c, false, across ? plain(n.clockAt) : n.clock))),
      ].map((w) => Math.abs(w.v)),
      inPct = n.unit === "%" || measured(p.measure).unit === "%" || /\bper ?cent(?:age)?\b|%/i.test(p.measure),
      // Nought is where a loss begins, and 100% is the very thing that others are a percentage of.
      plainly = (v: number) =>
        !across &&
        (v === 0 ||
          (v === 100 &&
            (n.unit === "%" || measured(p.measure).unit === "%" || /(?:\bper ?cent(?:age)?|%) of\b/i.test(`${p.measure} ${p.across.join(" ")}`))) ||
          // "The -3 dB point" is 70.7% of an amplitude, and half of a power: the very level the write-up names, on the scale of the picture.
          written(text).some(
            (w) => /^db$/i.test(w.unit ?? "") && [20, 10].some((k) => Math.abs((inPct ? 100 : 1) * 10 ** (w.v / k) - v) <= 0.003 * Math.abs(v)),
          ) ||
          // "Half lost": the half of a number that the source gives, where the limit's own name says half.
          // And "half still members" is 50 on a scale of percentages.
          PARTS.some(
            ([word, k]) => word.test(p.limit.name) && [...there, ...(inPct ? [100] : [])].some((w) => w > 0 && sameTo(w * k, v, low || high)),
          )),
      allowed = !across && toleranceOf(text, a, b),
      lost = [a, b].find(
        (v) => !allowed && !plainly(v) && !(across && a === b && changesAt(n, v)) && !there.some((w) => Math.abs(w - Math.abs(v)) < 1e-9),
      );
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

/** "I took 10 \u00b1 0.2 mm as acceptable": the size that is wanted and what is allowed on each side give both limits. "The mean was 10.1 \u00b1 0.4" is a spread and gives none. */
const toleranceOf = (text: string, a: number, b: number): boolean =>
  a !== b &&
  text
    .split(/(?<=[.!?])\s+(?=[\p{Lu}\d(])|\n+/u)
    .filter((s) =>
      /\b(?:toleran\w*|accept\w*|allow\w*|permitted|within|targets?|nominal|spec\w*|drawing|asks? for|limits?|should (?:hold|weigh|measure|have|contain|be(?= \d)))\b/i.test(
        s,
      ),
    )
    .filter((s) => !/\b(?:means?|averag\w*|medians?|sd|se|standard (?:deviation|error)s?)\b/i.test(s))
    .some((s) =>
      written(s).some((w) => {
        // "220 ohms \u00b1 5%" allows a share of it.
        const by = w.pm === undefined ? 0 : w.unit !== "%" && s.slice(w.at, w.end + 2).includes("%") ? (Math.abs(w.v) * w.pm) / 100 : w.pm;
        return by > 0 && Math.abs(Math.min(a, b) - (w.v - by)) < 1e-9 && Math.abs(Math.max(a, b) - (w.v + by)) < 1e-9;
      }),
    );
/** Whether a number stands in some words, with a word before it that makes it a mark to be reached: "at or above 2%", "over 50 mg". */
const inWords = (t: string, words: string): boolean => {
  const v = written(t)[0]?.v ?? cellNumbers(t)[0]?.v;
  return (
    v !== undefined &&
    written(words).some(
      (w) =>
        Math.abs(w.v - v) < 1e-9 &&
        /\b(?:above|over|below|under|least|most|reach(?:es|ed|ing)?|pass(?:es|ed|ing)?|meets?|than|past|within|up to)\s*$/i.test(
          words.slice(0, w.at),
        ),
    )
  );
};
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
/** Words about one of the readings behind an average: "one cube failed low", "not seated square; still in the mean". */
const ABOUT_ONE =
    /\b(?:reading|(?:one|this|that|a single) \p{L}{3,}|(?:still|kept|left|counted|included) in|in (?:the )?(?:mean|average|median))\b/iu,
  NOT_THERE =
    /\b(?:miss(?:ed|ing)|lost|left (?:it |this |that )?out|excluded|blank|no|spilt|spoilt|spoiled|absent|broken?|untested|un(?:recorded|measured)|not (?:recorded|tested|measured|taken|read|available|given))\b/i,
  LEFT_OUT =
    /\b(?:left (?:it |this |that |them |one )?out|leav(?:e|es|ing) (?:it |this |that )?out|exclud(?:ed?|ing)|omitted|discarded|dropped|removed|not (?:used|counted|included))\b/i;
/** The one reading that "very low reading, maybe a sensor fault" is about: the one that stands twice as far from the middle as any other. */
function alone(text: string, mine: readonly number[], v: Numbers["v"]): number | undefined {
  if (mine.length < 3 || !ABOUT_ONE.test(text) || NOT_THERE.test(text)) return undefined;
  return farOff(mine, v);
}
function farOff(mine: readonly number[], v: Numbers["v"]): number | undefined {
  const mid = median(mine.map((i) => v[i]!)),
    far = (i: number) => Math.abs(v[i]! - mid),
    [a, b] = [...mine].sort((p, q) => far(q) - far(p));
  return far(a!) > 2 * far(b!) ? a : undefined;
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
/**
 * A reading that the note and the write-up both say was left out, "one pasture reading at 9 minutes was far higher, so I left it out", leaves the average it stands behind
 * too. Which one it is shows by itself: it stands twice as far from the middle as any other there.
 */
function leftOutToo(p: AskedPlan, n: Numbers, text: string): void {
  if (!n.how || !LEFT_OUT.test(p.note.text)) return;
  const to = noteAt({ kind: p.kind, note: { ...p.note, text: "One reading" } }, n),
    row = n.names.indexOf(String(to.noteRow ?? "")),
    at = typeof to.noteAt === "number" ? to.noteAt : undefined,
    mine = n.v.flatMap((v, i) => (v !== null && n.row[i] === row && (at === undefined || n.at?.v[i] === at) ? [i] : [])),
    i = mine.length > 2 ? farOff(mine, n.v) : undefined;
  if (row < 0 || i === undefined) return;
  // The write-up says so in the same breath as the place or the row.
  const lines = text.split(/(?<=[.!?])\s+|\n+/),
    words = [...(bare(n.names[row]!).match(/\p{L}{4,}/gu) ?? []), ...(p.note.at.match(/\d+(?:\.\d+)?/g) ?? [])],
    told = lines.some(
      (s, k) => LEFT_OUT.test(s) && words.some((w) => new RegExp(`(?<![\\p{L}\\d.])${esc(w)}`, "iu").test(`${lines[k - 1] ?? ""} ${s}`)),
    );
  if (!told) return;
  const off = Number(n.v[i]!.toFixed(2)),
    value = withUnit(number(off, (String(off).split(".")[1] ?? "").length), measured(p.measure).unit ?? n.unit ?? n.column),
    others = n.notes.findIndex((t) => /^[\d,]+ of [\d,]+ .* left out\.$/.test(t));
  // "1 of 117 readings left out" was a blank, and this one makes two.
  n.notes = [
    ...(others < 0
      ? [`One reading left out: ${value}.`, ...n.notes]
      : n.notes.map((t, k) =>
          k === others ? t.replace(/^[\d,]+/, (d) => number(Number(d.replace(/,/g, "")) + 1)).replace(/\.$/, `, one of them at ${value}.`) : t,
        )),
    `Left out as the write-up says: ${value} (${[n.names[row], squash(p.note.at)].filter(Boolean).join(", ")}).`,
  ];
  n.v = n.v.map((v, k) => (k === i ? null : v));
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
    // "03:30" of a log that ran on past midnight. An hour it has on both days is nobody's place.
    timed = n.clockAt && n.at && timeOf(at, n.clockAt) !== null ? { v: placeOf(at, n.clockAt, n.at.v) } : null,
    said = named ?? (timed ? (timed.v ?? undefined) : ((n.clock ? timeOf(at, n.clock) : null) ?? cellNumbers(at)[0]?.v ?? written(at)[0]?.v));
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
  // "One athlete slipped on this sprint" is about one of the readings, and a pointer at the average of them all would say it of that.
  if (n.how && mine.length > 1 && reading === undefined && nearly === undefined && ABOUT_ONE.test(text) && !NOT_THERE.test(text)) return {};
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
    V = [
      ...all.flatMap((m) => (pct ? [share(G, m) ?? NaN, m.v!] : [m.v!])),
      ...(r === undefined ? [] : [r]),
      ...linksSaid(G, p.finding).map((q) => q.value),
      ...midsOf(G).map((q) => q.v),
    ],
    want = written(p.finding).filter(
      (w: Written) => !callings(g.data).some((t) => t.includes(w.text)) && (pct ? w.unit === "%" : unit ? w.unit === unit : w.dp > 0),
    );
  if (!want.length || want.some((w) => V.some((v) => Math.abs(v - w.v) <= 0.5 * 10 ** -w.dp + 1e-9))) return [];
  return want.map((w) => w.text);
}
