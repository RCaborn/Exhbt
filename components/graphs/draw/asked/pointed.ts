import { low, namesIn, titleOf, unitsAgree } from "@/lib/graphs/forms/kit";
import { inSteps } from "@/lib/graphs/in-time";
import { measured } from "@/lib/graphs/measure";
import { normaliseUnit } from "@/lib/graphs/num";
import { type Written, wordNumber, written } from "@/lib/graphs/written";
import type { Graph } from "../scene";
import { lettered, unit as withUnit } from "../text";
import {
  beside,
  along,
  clockOf,
  darkRows,
  inTime,
  isLog,
  limitOf,
  marksOf,
  midsOf,
  names,
  place,
  plain,
  said,
  shapeOf,
  stepValues,
  unitOf,
  yearSaid,
  type One,
} from "./marks";
import { endsOf, HIGH, LOW } from "./tops";

/**
 * What the title of a line graph speaks of. "October bike thefts run about three times February's" is about two of its months, and the number where the line happens to
 * end, December's, is nothing a reader looks for. So the large number of a line is one the title speaks of: a reading it gives, a place it names, or where the line
 * crosses a limit. Only a title that tells of a change and of no reading leaves the end as the thing to see.
 */
export type Told = {
  /** The marks it speaks of, and where in the title each is said. */ marks: {
    m: One;
    at: number;
    /** By its own number, and not by its place. */ own?: true;
  }[];
  /** The places where a line crosses the limit, in the title's own words: "-38 °C". */ crossed: {
    row: number;
    at: number;
    v: number;
    text: string;
    from: number;
  }[];
  /** It counts the marks on one side of the limit. */ side?: Side;
  /** Its numbers are of the limit itself, and no reading's. */ limit: boolean;
  /** How far apart two lines are at one place, in the title's own words: "30 points", or how much of the other the one is: "84% of planned value". */ gaps?: {
    a: One;
    b: One;
    text: string;
    share?: true;
  }[];
  /** How far one line moved between two of its readings: it "fell" "17 beats". "17 beats lower" would be below another line. */
  moves?: { a: One; b: One; text: string; say: string }[];
  /** A number of the title's that is nothing on the picture. */ other: boolean;
};

/** The sides of a limit, and which readings stand on each. */
export const SIDES = {
  past: (v: number, l: { low: number; high: number }) => v > l.high,
  short: (v: number, l: { low: number; high: number }) => v < l.low,
  "past:at": (v: number, l: { low: number; high: number }) => v >= l.high,
  "short:at": (v: number, l: { low: number; high: number }) => v <= l.low,
  in: (v: number, l: { low: number; high: number }) => v >= l.low && v <= l.high,
  out: (v: number, l: { low: number; high: number }) => v < l.low || v > l.high,
};
export type Side = keyof typeof SIDES;

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"],
  DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"],
  /** Things a scale counts, so that "week 11" and "15 minutes" are places along it. */
  COUNTED =
    /^(?:week|month|day|year|hour|minute|second|round|session|trial|lesson|age|stage|site|step|block|cycle|generation|pass|visit|attempt|lap|set|game|match|night|term|semester|quarter|epoch|run|level|grade|wave|phase|station|metre|meter|mile|class|scene|page|chapter|verse|floor|dose)s?$/i,
  APART = /[,;:]|\b(?:and|but|while|whereas)\b/gi;
const esc = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  one = (w: string): string => w.toLowerCase().replace(/s$/, "");

/** A step's name as a title may say it: "Feb" for "February", and the other way round. Null for a name too short to tell from a word. */
function sayRe(name: string): RegExp | null {
  const words = name.match(/[\p{L}\p{N}%.\u2212-]+/gu) ?? [],
    all = words.map((w) => {
      const l = w.toLowerCase(),
        full = [...MONTHS, ...DAYS].find((m) => m === l || (l.length === 3 && m.startsWith(l)) || (l.length === 4 && m.startsWith(l)));
      // "May" and "Sun" are words too, and as months and days they have a capital.
      return full
        ? `[${full[0]!.toUpperCase()}]${full.slice(1, 3)}(?:${full.slice(3)}|${full.slice(3, 4)})?`
        : /^\p{L}/u.test(w) && w.length > 2
          ? `[${w[0]!.toUpperCase()}${l[0]!}]${esc(w.slice(1))}`
          : esc(w);
    });
  // "Q3" is short, and no word.
  return all.length && (words.join("").length > 2 || /^[A-Z]\d$/.test(name.trim()))
    ? new RegExp(`(?<![\\p{L}\\p{N}])${all.join("[\\s\\u00a0,.-]+")}(?![\\p{L}\\p{N}])`, "gu")
    : null;
}

/** Words behind an amount that make it a size, and the headings of a scale on which that very size is a place: "5 cm apart" where the scale is the distance between two magnets. */
const SIZES: Record<string, RegExp | undefined> = {
  apart: /distance|apart|separat|spac|gap|between/i,
  wide: /width|wide|breadth/i,
  long: /length|long/i,
  thick: /thick/i,
  deep: /depth|deep|below/i,
  high: /height|high|altitude|elevation|above/i,
  tall: /height|tall/i,
  across: /diameter|width|across|distance/i,
};
const spots = new WeakMap<object, Map<string, { at: number; from: number }[]>>();
/** The places along the bottom that a title names, with where it names each. */
export function placesSaid(g: Graph, title: string): { at: number; from: number }[] {
  const by = spots.get(g.same) ?? new Map<string, { at: number; from: number }[]>(),
    out = by.get(title) ?? placesIn(g, title);
  spots.set(g.same, by.set(title, out));
  return [...out];
}
function placesIn(g: Graph, title: string): { at: number; from: number }[] {
  const c = g.col("at"),
    foot = g.name("at"),
    all = stepValues(g),
    out: { at: number; from: number }[] = [],
    low1 = title.toLowerCase(),
    // A log has thousands of places, and a title names one or two: a name is looked for only where the beginnings of all its words are in the title.
    may = (name: string): boolean => (name.match(/[\p{L}\p{N}%.\u2212-]+/gu) ?? []).every((w) => low1.includes(w.slice(0, 3).toLowerCase())),
    // "After March 2025" is where something begins, and of no reading in March.
    found = (name: string, at: number): void => {
      const re = may(name) ? sayRe(name) : null;
      for (const m of re ? title.matchAll(re) : [])
        if (!/\b(?:after|before|since|until|till|from)\s+(?:the\s+)?$/i.test(title.slice(0, m.index))) out.push({ at, from: m.index });
    };
  if (!c || !all.length || !title) return out;
  if (c.levels) for (const k of all) found(c.levels[k] ?? "", k);
  else if (c.type === "date") {
    const own = all.map((v) => ({ v, text: place(g, v) })),
      lone = (re: RegExp): Map<string, number[]> => {
        const by = new Map<string, number[]>();
        for (const q of own)
          for (const w of q.text.match(re) ?? []) {
            const had = by.get(w);
            if (had) had.push(q.v);
            else by.set(w, [q.v]);
          }
        return by;
      };
    for (const q of own) found(q.text, q.v);
    // "At 18:12", "in April" and "in 1597", where only one reading can be meant.
    if (!out.length)
      for (const [w, at] of [...lone(/\d{1,2}:\d{2}/g), ...lone(/[A-Z]\p{L}{2,}/gu), ...lone(/(?<!\d)\d{4}(?!\d)/g)])
        if (at.length === 1) found(w, at[0]!);
  }
  if (c.type === "date" || out.length) return out;
  // Numbers: "81 kVp" by its unit, "week 11" and "15 minutes" by what the scale counts, "1597" where the scale is in years.
  // "35% slag" is a place along "Replacement with slag, % by mass".
  const unit = measured(foot).unit ?? (/%|\bper ?cent\b/i.test(foot) ? "%" : undefined),
    up = unitOf(g),
    own = new Set((foot.match(/\p{L}{3,}/gu) ?? []).filter((w) => COUNTED.test(w)).map(one)),
    // The names of steps with one number in each: "Week 3", "FY2021".
    num = (k: number): number | null => {
      const l = c.levels ? (c.levels[k]!.match(/\d+(?:\.\d+)?/g) ?? []) : null;
      return l ? (l.length === 1 ? Number(l[0]) : null) : k;
    },
    steps = all.flatMap((k) => (num(k) === null ? [] : [{ k, v: num(k)! }]));
  if (c.levels) for (const w of c.levels.flatMap((l) => l.match(/\p{L}{3,}/gu) ?? [])) if (COUNTED.test(w)) own.add(one(w));
  // "Most 12 m out" of heights in metres: a place, where no height on the picture is 12.
  const lone = (w: Written): boolean =>
    steps.some((s) => Math.abs(s.v - w.v) < 1e-9) &&
    !marksOf(g).some((m) => m.v !== null && Math.abs(Math.abs(m.v) - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp);
  // Another number of the title's is the reading at this place.
  const borne = (w: Written): boolean =>
    steps.some(
      (s) =>
        Math.abs(s.v - w.v) < 1e-9 &&
        marksOf(g).some(
          (m) =>
            m.at === s.k &&
            m.v !== null &&
            written(title).some((o) => o.at !== w.at && Math.abs(Math.abs(m.v!) - Math.abs(o.v)) <= 0.5 * 10 ** -o.dp),
        ),
    );
  // "Month one": the number behind the word, in letters.
  for (const m of title.matchAll(/(\p{L}{3,})[\s\u00a0-](\p{L}{3,})\b/gu)) {
    const v = own.has(one(m[1]!)) ? wordNumber(m[2]!.toLowerCase()) : null,
      s = v ? steps.find((q) => q.v === v) : undefined;
    if (s) out.push({ at: s.k, from: m.index });
  }
  // "Going from 75 to 85 tube volts": two places at once, where no reading is either number.
  for (const m of title.matchAll(/\b(?:from|between)\s+(\d+(?:\.\d+)?)\s*(?:to|and|[-\u2013])\s*(\d+(?:\.\d+)?)(?![\d.]*\d|\s?%)/gi)) {
    const two = [Number(m[1]), Number(m[2])].map((v) => steps.find((s) => Math.abs(s.v - v) < 1e-9)),
      // "Between 80 and 96 cm": the unit is the scale's own, and none of the readings has it.
      byUnit = written(title).some(
        (w) =>
          w.at >= m.index &&
          w.at < m.index + m[0].length &&
          !!w.unit &&
          !!unit &&
          unitsAgree(w.unit, unit) &&
          !(up && normaliseUnit(up) === normaliseUnit(unit)),
      );
    if (
      two[0] &&
      two[1] &&
      two[0] !== two[1] &&
      (byUnit || !marksOf(g).some((q) => q.v !== null && [m[1], m[2]].some((t) => Math.abs(q.v! - Number(t)) < 1e-9)))
    )
      out.push({ at: two[0].k, from: m.index + m[0].indexOf(m[1]!) }, { at: two[1].k, from: m.index + m[0].lastIndexOf(m[2]!) });
  }
  if (out.length > 1 && new Set(out.map((q) => q.at)).size > 1 && /\b(?:from|between)\s+\d/i.test(title)) return out;
  const reach = steps.length > 1 ? (steps.at(-1)!.v - steps[0]!.v) / steps.length : 0;
  for (const w of written(title)) {
    const before = title.slice(0, w.at),
      after = title.slice(w.end),
      word = /(\p{L}+)[\s\u00a0-]$/u.exec(before)?.[1] ?? "",
      next = /^[\s\u00a0-]?(\p{L}+)/u.exec(after)?.[1] ?? "",
      year =
        Number.isInteger(w.v) &&
        w.v >= 1000 &&
        w.v < 2200 &&
        !w.unit &&
        steps.some((s) => s.v >= 1000 && s.v < 2200) &&
        (yearSaid(g, w.v) !== null || !!c.levels);
    // "Twenty more a week for six weeks" is how long it lasted, and not the sixth week. "Rubbed for 30 seconds, the brake reached 47 \u00b0C" is a place: the 47 stands there.
    if (
      !borne(w) &&
      /\b(?:for|lasted|took|over|throughout)\s+(?:(?:about|around|nearly|almost|only|just|the|first|next|last)\s+)*$/i.test(before) &&
      !/^of\b/.test(after.trim()) &&
      COUNTED.test(next)
    )
      continue;
    // "2.1 hours, close to the textbook two hours": what something was expected to be, and no moment of these readings. "At the usual 30 minutes" is one.
    if (
      /\b(?:textbook|published|expected|typical|usual|predicted|theoretical|quoted)\s+$/i.test(before) &&
      !/\b(?:at|in|by|after|on|from|until|before)\s+(?:the|its|an?|our|my)\s+\S+\s+$/i.test(before)
    )
      continue;
    // "8 of 12 months" and "in all 12 months" count them.
    if (!w.unit && (/\b(?:of|all|every|each|both|other)\s+(?:the\s+)?$/i.test(before) || /^\s+of\b/.test(after))) continue;
    // "Slits 0.25 mm apart" along a scale of positions: how far apart two things are, and no place on it.
    const size = SIZES[/^[\s\u00a0]+(apart|wide|long|thick|deep|high|tall|across)\b/i.exec(after)?.[1]?.toLowerCase() ?? ""];
    if (size && !size.test(foot)) continue;
    const mine =
      year ||
      (w.unit !== undefined && !!unit && unitsAgree(w.unit, unit) && (!(up && normaliseUnit(up) === normaliseUnit(unit)) || lone(w))) ||
      ((COUNTED.test(word) || COUNTED.test(next)) && (own.has(one(word)) || own.has(one(next)))) ||
      (!!unit && (unitsAgree(next, unit) || one(next) === one(unit)) && next.length > 2 && !(up && normaliseUnit(up) === normaliseUnit(unit)));
    if (!mine) continue;
    const near = steps.reduce((a, s) => (Math.abs(s.v - w.v) < Math.abs(a.v - w.v) ? s : a), steps[0]!);
    if (near && Math.abs(near.v - w.v) <= Math.max(0.5001 * 10 ** -w.dp, steps.length > 24 ? reach : 0)) out.push({ at: near.k, from: w.at });
  }
  return out;
}

/** Where a line crosses the one limit on its scale, along the straight stretch between two readings. Null where it never does, or more than once. */
export const crossingOf = (g: Graph, all: readonly One[], row: number): number | null => crossingIn(g, all, row)?.x ?? null;
/** That place, with the readings on each side of it. */
function crossingIn(g: Graph, all: readonly One[], row: number): { x: number; from: number; to: number } | null {
  const lim = limitOf(g),
    c = g.col("at");
  if (
    shapeOf(g) !== "lines" ||
    !lim ||
    lim.on !== "values" ||
    lim.low !== lim.high ||
    !c ||
    c.levels ||
    c.type === "date" ||
    clockOf(g, true) ||
    clockOf(g)
  )
    return null;
  const own = along(g, all, row).filter((m) => m.v !== null),
    wide = isLog(g, true) && (own[0]?.at ?? 0) > 0,
    high = isLog(g) && own.every((m) => m.v! > 0) && lim.low > 0,
    X = (v: number) => (wide ? Math.log(v) : v),
    Y = (v: number) => (high ? Math.log(v) : v),
    out: { x: number; from: number; to: number }[] = [];
  own.forEach((b, i) => {
    const a = own[i - 1];
    if (b.v === lim.low) out.push({ x: b.at!, from: b.at!, to: b.at! });
    else if (a && (a.v! - lim.low) * (b.v! - lim.low) < 0) {
      const at = X(a.at!) + ((Y(lim.low) - Y(a.v!)) / (Y(b.v!) - Y(a.v!))) * (X(b.at!) - X(a.at!));
      out.push({ x: wide ? Math.exp(at) : at, from: a.at!, to: b.at! });
    }
  });
  return out.length === 1 ? out[0]! : null;
}

/** The two lines a title compares: the two dark ones, or the only two there are. */
export const twoLines = (g: Graph): number[] => {
  const dark = darkRows(g);
  return dark.length === 2 ? dark : names(g).length === 2 ? [0, 1] : [];
};

/** The places at which two lines both have a reading, in order. */
export const bothAt = (g: Graph, two: readonly number[]): number[] => {
  const all = marksOf(g).filter((m) => m.v !== null && m.at !== null),
    has = two.map((r) => new Set(all.filter((m) => m.row === r).map((m) => m.at!)));
  return [...(has[0] ?? [])].filter((at) => has.every((s) => s.has(at))).sort((a, b) => a - b);
};
const GAP = /\b(?:gaps?|apart|differences?|distance|lead)\b/i;
/** The two numbers of "from 27 to 7 points". */
function fromTo(title: string): [Written, Written] | null {
  const all = written(title),
    k = all.findIndex((a, i) => {
      const b = all[i + 1];
      return b && /\bfrom\s+\S{0,2}$/i.test(title.slice(0, a.at)) && /^\s*(?:\p{L}+\s+){0,2}to\s+\S{0,2}$/iu.test(title.slice(a.end, b.at));
    });
  return k < 0 ? null : [all[k]!, all[k + 1]!];
}
/** "The gap closed from 27 to 7 points": how far apart the two lines were at first, and are at last. Not where the two numbers are places: "from 1845 to 1885". */
export function gapTurned(g: Graph, title: string): { w: Written; at: number }[] {
  const both = GAP.test(title) ? bothAt(g, twoLines(g)) : [],
    two = both.length > 1 ? fromTo(title) : null;
  return !two || placesSaid(g, title).some((p) => two.some((w) => w.at === p.from))
    ? []
    : [
        { w: two[0], at: both[0]! },
        { w: two[1], at: both.at(-1)! },
      ];
}
/** The rows a title names, and the one whose year it gives: "by 1885" of a row called "1885 window". */
export function rowsNamed(g: Graph, title: string): number[] {
  const own = names(g),
    named = namesIn(own, title).map((n) => own.indexOf(n)),
    year = own.map((n) => /(?<!\d)\d{4}(?!\d)/.exec(n)?.[0]);
  return named.length
    ? named
    : year.flatMap((y, r) => (y && year.indexOf(y) === year.lastIndexOf(y) && new RegExp(`(?<!\\d)${y}(?!\\d)`).test(title) ? [r] : []));
}
/** The same of pairs and of two sides, where the rows are the steps: how far apart the first row's two numbers are, and the last row's. */
export function gapsInRows(g: Graph, title: string): { w: Written; row: number }[] {
  const own = names(g),
    two = ["pairs", "sides"].includes(shapeOf(g)) && GAP.test(title) && inSteps(own)?.every((k, i) => k === i) ? fromTo(title) : null,
    real = two ? marksOf(g).filter((m) => m.v !== null) : [],
    rows = own.flatMap((_, r) => (real.filter((m) => m.row === r).length === 2 ? [r] : []));
  return !two || rows.length < 2 || two.some((w) => own.some((n) => written(n).some((q) => q.v === w.v)))
    ? []
    : [
        { w: two[0], row: rows[0]! },
        { w: two[1], row: rows.at(-1)! },
      ];
}

/**
 * The numbers of a title that say how far apart its two lines are at a place it names beside them: "a gap of 27 points in 1845, 7 in 1885". A percentage is left out,
 * because "30% less" is another sum than 30 points.
 */
export function gapsSaid(g: Graph, title: string): { w: Written; at: number }[] {
  const two = twoLines(g),
    unit = unitOf(g);
  if (shapeOf(g) !== "lines" || two.length !== 2 || !/\b(?:gaps?|apart|difference|behind|ahead|less|more|fewer|higher|lower|than)\b/i.test(title))
    return [];
  const turned = gapTurned(g, title);
  if (turned.length) return turned.filter(({ w }) => w.unit !== "%" && (!w.unit || unitsAgree(w.unit, unit)));
  const cuts = [0, ...[...title.matchAll(APART)].map((m) => m.index), title.length + 1],
    spots = placesSaid(g, title);
  return written(title).flatMap((w) => {
    const i = cuts.findIndex((c) => c > w.at),
      here = new Set(spots.filter((p) => p.from >= (cuts[i - 1] ?? 0) && p.from < (cuts[i] ?? title.length + 1)).map((p) => p.at));
    if (here.size !== 1 || spots.some((p) => p.from === w.at) || w.unit === "%" || (w.unit && !unitsAgree(w.unit, unit))) return [];
    return /^\s*(?:times|fold|x\b|\u00d7|of\b|out of)/i.test(title.slice(w.end)) ? [] : [{ w, at: [...here][0]! }];
  });
}

/** Words that set two readings of one line against each other. A filter's "cut-off" cuts nothing. */
const MOVED =
  /\b(?:less|more|fewer|higher|lower|quieter|louder|faster|slower|warmer|cooler|colder|hotter|larger|smaller|bigger|weaker|stronger|cuts?(?![-\s]?offs?\b)|fell|falls?|fallen|drop(?:s|ped)?|rose|rises?|risen|grew|grows?|gain(?:s|ed)?|lost|loses?|climbed|climbs?|crept|jump(?:s|ed)?|swing|swung|swings?|difference|gap|change[ds]?|reduce[ds]?|doubled|halved|tripled|times|up|down|by)\b/i;
/**
 * The pairs of readings on one line that a title may set against each other: the two at places it names, "going from 75 to 85 volts cut dose by 30%", and, for a number of
 * three figures or more, its beginning, its end, its highest and its lowest, "20.5 decibels quieter behind than in front". From the first reading to the last it is `gap:`.
 */
export function movesOf(g: Graph, title: string): { a: One; b: One; kind: "move" | "movepct" | "movetimes" }[] {
  if (shapeOf(g) !== "lines" || !MOVED.test(title)) return [];
  const all = marksOf(g).filter((m) => m.v !== null && m.at !== null),
    spots = [...new Set(placesSaid(g, title).map((p) => p.at))].sort((a, b) => a - b),
    sharp = written(title).some((w) => w.text.replace(/\D/g, "").replace(/^0+/, "").length > 2),
    dark = darkRows(g),
    rows = names(g).length === 1 ? [0] : dark;
  return rows.flatMap((r) => {
    const l = along(g, all, r),
      ends = endsOf(g, all, r),
      two = spots.length === 2 ? spots.map((at) => l.find((m) => m.at === at)) : [];
    if (l.length < 3) return [];
    if (two[0] && two[1]) {
      const [a, b] = [two[0], two[1]];
      return [{ a, b, kind: "move" as const }, ...(a.v! > 0 && b.v! > 0 ? (["movepct", "movetimes"] as const).map((kind) => ({ a, b, kind })) : [])];
    }
    if (!ends || !sharp) return [];
    const [first, last] = [l[0]!, l.at(-1)!],
      [early, late] = ends.high.at! < ends.low.at! ? [ends.high, ends.low] : [ends.low, ends.high],
      seen = new Set<string>([`${first.k}|${last.k}`]);
    return (
      [
        [first, ends.low],
        [first, ends.high],
        [ends.high, last],
        [ends.low, last],
        [early, late],
      ] as const
    ).flatMap(([a, b]) => {
      const key = `${a.k}|${b.k}`;
      // From nought to a reading is that reading itself: "from 10 to 116" isn't how far 10 stands from an empty sample elsewhere on the line.
      if (a.k === b.k || seen.has(key) || !a.v || !b.v) return [];
      seen.add(key);
      return [{ a, b, kind: "move" as const }];
    });
  });
}

/**
 * Whether a number of the title's can be meant for a reading: it is where a line begins or ends, its highest or lowest, or it stands at a place that the title or the plan
 * names. "Fell from 27% to 17%" of ten weeks' averages is borne out by some week or other as well, and that week has nothing to do with it.
 */
export function meantBy(g: Graph, title: string, all: readonly One[]): (m: One) => boolean {
  const spots = new Set(placesSaid(g, title).map((p) => p.at)),
    dark = (g.r.set?.darkAt as string[] | undefined) ?? [],
    ends = new Set(
      names(g).flatMap((_, r) => {
        const l = along(g, all, r).filter((m) => m.v !== null),
          e = endsOf(g, all, r);
        return l.length ? [l[0]!.k, l.at(-1)!.k, ...(e ? [e.high.k, e.low.k] : [])] : [];
      }),
    );
  return (m) => ends.has(m.k) || (m.at !== null && spots.has(m.at)) || dark.includes(place(g, m.at));
}

/**
 * Why the picture denies the place where a title puts its peak or its lowest, or null. "Calls peaked in March" of a line whose February is higher is no peak of any
 * kind. Only of lines whose every step can be named, and only where the title names one place beside the word.
 */
export function notThere(g: Graph, title: string): string | null {
  const c = g.col("at"),
    steps = stepValues(g);
  if (shapeOf(g) !== "lines" || !c || steps.length > 24 || steps.length < 3 || midsOf(g).length) return null;
  if (
    /\b(?:second|third|next|again|twice|both|also|not|never|no|nor|except|before|after|until|since|between|early|late|mid)\b|n['\u2019]t\b/i.test(
      title,
    )
  )
    return null;
  const words = [...title.matchAll(new RegExp(`${HIGH.source}|${LOW.source}`, "gi"))],
    said = placesSaid(g, title);
  if (words.length !== 1 || new Set(said.map((p) => p.at)).size !== 1) return null;
  // "Peaked in March", "peaked at 14 days", "highest in week 7". "A peak within two hours" and "the March peak" say something else.
  const end = words[0]!.index + words[0]![0].length,
    here = said.filter(
      (p) => p.from >= end && /^\s+(?:\p{L}+\s+){0,2}?(?:in|on|at|during)\s+(?:the\s+)?(?:\p{L}+[\s-])?$/iu.test(title.slice(end, p.from)),
    );
  if (!here.length) return null;
  const high = HIGH.test(words[0]![0]),
    all = marksOf(g),
    lines1 = names(g).map((_, r) => along(g, all, r).filter((m) => m.v !== null)),
    better = (a: One, b: One) => (high ? a.v! > b.v! : a.v! < b.v!);
  // A smaller peak beside a larger one is a peak as well, and only one reading is the highest.
  const most = !/peak|trough/i.test(words[0]![0]);
  if (lines1.some((l) => l.some((m, k) => m.at === here[0]!.at && !(most ? l : [l[k - 1], l[k + 1]]).some((o) => o && better(o, m))))) return null;
  const ends = lines1.flatMap((l) => (l.length ? [l.reduce((a, m) => (better(m, a) ? m : a))] : [])),
    own = [...new Set(ends.map((m) => place(g, m.at)))];
  return ends.length
    ? `The title puts the ${high ? "highest" : "lowest"} at ${place(g, here[0]!.at)}, and in the picture it is at ${own.slice(0, 3).join(" and ")}`
    : null;
}

/**
 * What a title says of one row of two: how far its ends are apart, by how much the one is higher or lower in percent, or how many times the other it is. The number stands
 * in the title and nowhere else, so the picture prints it at the row it is about.
 */
export function rowsSaid(g: Graph): { row: number; big: string; text: string }[] {
  const list = names(g),
    title = titleOf(g),
    facts = new Map((g.r.facts ?? []).map((f) => [f.id, f.key ?? ""])),
    all = marksOf(g),
    filled = (n: number): number => g.words(`${g.r.title.slice(0, n)}x`).length - 1;
  return [...g.r.title.matchAll(/\{(F\d+)\}/g)].flatMap((t) => {
    const [, kind, name] = /^(?:[^\s:|]{1,3}:(?=[a-z]+:))?(gap|apart|small|pctup|pct|times):([\s\S]+)$/.exec(facts.get(t[1]!) ?? "") ?? [],
      row = list.indexOf(name ?? ""),
      l = row < 0 ? [] : along(g, all, row).filter((m) => m.v !== null),
      up = (l.at(-1)?.v ?? 0) >= (l[0]?.v ?? 0);
    if (!kind || l.length < 2) return [];
    const end = filled(t.index + t[0].length),
      big = title.slice(filled(t.index), end),
      after = title.slice(end),
      // "7 stitches", where what is measured is stitches.
      thing = /^\s*(\p{L}{3,}s)\b/u.exec(after)?.[1],
      counted = thing && new RegExp(`\\b${thing}\\b`, "iu").test(g.name("v")) ? thing : undefined;
    // Dates are so many days or weeks apart. The 5 of "5 to 6 weeks" is no 5 days.
    if (g.col("v")?.type === "date" && !/^\s*(?:days?|weeks?|months?|years?)\b/i.test(after)) return [];
    const // "24 days", where the title has the word after its number.
      points =
        /^\s*(?:(?:percentage\s+)?points?|days?|weeks?|months?|years?|hours?|minutes?|seconds?)\b/i.exec(after)?.[0].trim() ??
        counted ??
        // The 28 of "from 28 to 7 points" is in points as well.
        (kind === "apart" ? "points" : undefined);
    return [
      {
        row,
        big: points ? `${big} ${points}` : big,
        text:
          kind === "pctup"
            ? "higher"
            : kind === "times"
              ? "times"
              : // A before and an after are one thing twice, and it went up or down. Two sides are only so far apart.
                kind === "pct" || (shapeOf(g) === "pairs" && !beside(g) && inTime(g) && (!points || points === counted) && !clockOf(g))
                ? up && !beside(g)
                  ? "higher"
                  : "lower"
                : "apart",
      },
    ];
  });
}

const told = new WeakMap<object, Told>();
/** What the title speaks of, worked out once for a graph. */
export function toldOf(g: Graph): Told {
  const had = told.get(g.same);
  if (had) return had;
  const out = work(g);
  told.set(g.same, out);
  return out;
}
/** "Fell from 40.1 to 39.2 \u00b0C in two hours" says how long it took, and no fall of two degrees. A wait that fell by two hours did fall by two. */
const tookSo = (title: string, from: number, to: number, g: Graph): boolean => {
  const took = /^[\s\u00a0-](second|minute|hour|day|week|month|year)s?\b/i.exec(title.slice(to))?.[1]?.toLowerCase();
  return (
    !!took &&
    g.col("v")?.type !== "date" &&
    !clockOf(g) &&
    !g.name("v").toLowerCase().includes(took) &&
    /\b(?:in|within|over|after|for|every)\s+(?:(?:about|around|just|only|nearly|almost|under|the (?:first|last|next))\s+)*$/i.test(
      title.slice(0, from),
    )
  );
};
/** Words that make a number of a title one below nought. */
const DOWN =
  /\b(?:below|under|beneath|less|fewer|lower|smaller|drop\w*|fell|fall\w*|los[est]\w*|cut\w*|down|minus|negative|short\w*|decreas\w*|declin\w*|reduc\w*|shr[aiu]nk\w*|sav\w+|worse|behind|deep\w*|cold\w*|cool\w*|quiet\w*|slow\w*|earl\w+|debts?|deficits?)\b/i;
function work(g: Graph): Told {
  const all = marksOf(g).filter((m) => m.v !== null && m.at !== null),
    list = names(g),
    title = titleOf(g),
    dark = list.length === 1 ? [0] : darkRows(g),
    facts = new Map((g.r.facts ?? []).map((f) => [f.id, f.key ?? ""])),
    marks: Told["marks"] = [],
    crossed: Told["crossed"] = [],
    add = (m: One | undefined, at: number, own?: true): void => {
      if (m && !marks.some((q) => q.m.k === m.k)) marks.push({ m, at, ...(own ? { own } : {}) });
    },
    // A space at the end would be dropped, so that something stands after it.
    filled = (n: number): number => g.words(`${g.r.title.slice(0, n)}x`).length - 1;
  let side: Told["side"],
    limit = false,
    other = false;
  const gaps: NonNullable<Told["gaps"]> = [],
    moves: NonNullable<Told["moves"]> = [];
  // The numbers the title is tied to say themselves which marks they are of.
  const own = new Map(all.map((m) => [`${list[m.row] ?? ""}|${place(g, m.at)}`, m])),
    tied: [number, number][] = [];
  for (const t of g.r.title.matchAll(/\{([FS]\d+)\}/g)) {
    const at = filled(t.index),
      end = filled(t.index + t[0].length),
      key = (facts.get(t[1]!) ?? "").replace(/^[^\s:|]{1,3}:(?=(?:v|high|low):)/, ""),
      [, kind, rest] =
        /^(v|high|low|cross|past|short|in|out|limit|apart|part|move|movepct|movetimes|gap|pct|times|small)(?::([\s\S]*))?$/.exec(
          key.replace(/^[^\s:|]{1,3}:(?=gap:)/, ""),
        ) ?? [];
    // How far a line went, and how many there are, say nothing of any one place.
    if (!kind && t[1]![0] === "F") tied.push([at, end]);
    if (!kind) continue;
    tied.push([at, end]);
    if (kind === "v") {
      const m = own.get(rest ?? "");
      // "About 20 more" is no reading of \u221220, whichever code took it for one.
      if (m && m.v! < 0 && !/[-\u2212]\s*[\u00a3$\u20ac]?$/.test(title.slice(0, at)) && !/^[-\u2212]/.test(title.slice(at)) && !DOWN.test(title))
        other = true;
      else if (m && meantBy(g, title, all)(m)) add(m, at, true);
      else other = true;
    } else if (kind === "high" || kind === "low") add(endsOf(g, all, Math.max(0, list.indexOf(rest ?? "")))?.[kind], at, true);
    else if (kind === "limit") limit = true;
    else if (kind === "apart") {
      const two = twoLines(g).map((r) => all.find((m) => m.row === r && place(g, m.at) === rest)),
        word = /^\s*(?:percentage\s+)?points?\b/i.exec(title.slice(end))?.[0].trim() ?? (/\bpoints\b/i.test(title) ? "points" : "");
      if (two[0] && two[1]) gaps.push({ a: two[0], b: two[1], text: [title.slice(at, end), word].filter(Boolean).join(" ") });
    } else if (kind === "part") {
      const [x = "", y = "", there] = (rest ?? "").split("|"),
        [a, b] = [x, y].map((n) => all.find((m) => m.row === list.indexOf(n) && place(g, m.at) === there));
      if (a && b) gaps.push({ a, b, text: `${title.slice(at, end)} of ${low(y.replace(/\s*\([^()]*\)\s*$/, ""))}`, share: true });
    } else if (/^(?:move|movepct|movetimes|gap|pct|times|small)$/.test(kind)) {
      const [row1 = "", from, to] = (rest ?? "").split("|"),
        r = list.length === 1 ? 0 : list.indexOf(row1),
        l = r < 0 ? [] : along(g, all, r),
        [a, b] = from === undefined ? [l[0], l.at(-1)] : [from, to].map((p) => l.find((m) => place(g, m.at) === p)),
        after = /^\s*(?:percentage\s+)?points?\b/i.exec(title.slice(end))?.[0].trim() ?? "",
        many = /times$/.test(kind),
        num = title.slice(at, end),
        // "By 8 to 9 mm": the 8 has its unit only after the 9, and beside its line it needs one of its own.
        u = unitOf(g),
        own1 = !after && /^(?:move|gap)$/.test(kind) && /^[\d.,]+$/.test(num) && !clockOf(g) && lettered(u) ? withUnit(num, u) : num;
      if (a && b && a.k !== b.k && !tookSo(title, at, end, g))
        moves.push({
          a,
          b,
          text: [own1, many ? "times" : after].filter(Boolean).join(" "),
          say: many ? "" : b.v! < a.v! ? "fell" : "rose",
        });
    } else if (kind === "cross") {
      const row = Math.max(0, list.indexOf(rest ?? "")),
        x = crossingOf(g, all, row);
      if (x !== null) crossed.push({ row, at: x, v: limitOf(g)!.low, text: title.slice(at, end), from: at });
    } else side = key as Side;
  }
  // A number that stands in the write-up and is one mark's as well.
  const W = written(title),
    foot = measured(g.name("at")).unit;
  W.forEach((w: Written, k) => {
    if (tied.some(([a, b]) => w.at >= a && w.at < b)) return;
    // "Cut-off measured 1084 Hz" is the write-up's own reading of where the line crosses the limit: between the same two readings as ours, and close to it. A place where
    // something was measured ("beyond 1.5 m") is no crossing.
    if (w.unit && foot && unitsAgree(w.unit, foot) && !(unitOf(g) && normaliseUnit(unitOf(g)!) === normaliseUnit(foot))) {
      const row = [...dark, ...list.map((_, r) => r)].find((r) => {
        const c = crossingIn(g, all, r);
        return !!c && w.v > c.from && w.v < c.to && Math.abs(w.v - c.x) <= 0.2 * (c.to - c.from);
      });
      if (row !== undefined && !crossed.some((c) => c.row === row)) {
        crossed.push({ row, at: w.v, v: limitOf(g)!.low, text: title.slice(w.at, w.end), from: w.at });
        return;
      }
    }
    // "At 80 to 96 cm" speaks of centimetres twice, and a reading of 80% is something else.
    const next = W[k + 1],
      unit = w.unit ?? (next && /^\s?(?:to|and|or|-|\u2013)\s?$/.test(title.slice(w.end, next.at)) ? next.unit : undefined);
    if (unit && unitOf(g) && normaliseUnit(unit) !== normaliseUnit(unitOf(g)!)) {
      // "Doubled in six months" says how long it took.
      if (!/\b(?:in|over|within|after|during)\s+(?:(?:the|just|only|about|under)\s+)*$/i.test(title.slice(0, w.at))) other = true;
      return;
    }
    const lim = limitOf(g);
    if (lim?.on === "values" && (w.v === lim.low || w.v === lim.high) && (!!unit || !unitOf(g))) {
      limit = true;
      return;
    }
    if (!(w.dp > 0 || Math.abs(w.v) >= 10)) return;
    const same = all.filter((m) => said(g, m, true) === plain(w.v, w.dp)),
      mine = same.filter((m) => dark.includes(m.row)),
      is = mine.length ? mine : same;
    if (is.length === 1 && meantBy(g, title, all)(is[0]!)) add(is[0], w.at, true);
    else if (!placesSaid(g, title).some((p) => p.from === w.at)) other = true;
  });
  if (side || gaps.length || moves.length)
    return { marks, crossed, limit, other, ...(side ? { side } : {}), ...(gaps.length ? { gaps } : {}), ...(moves.length ? { moves } : {}) };
  // The places it names, on the line it names beside each, or else on every dark one that no number of it stands on.
  const has = new Set([...marks.map((q) => q.m.row), ...crossed.map((q) => q.row)]),
    cuts = [0, ...[...title.matchAll(APART)].map((m) => m.index), title.length + 1],
    said1 = placesSaid(g, title);
  for (const p of said1) {
    const i = cuts.findIndex((c) => c > p.from),
      clause = title.slice(cuts[i - 1] ?? 0, cuts[i] ?? title.length),
      by = list.length > 1 ? namesIn(list, clause).map((n) => list.indexOf(n)) : [],
      rows = by.length === 1 ? by : dark;
    for (const r of rows)
      if (!has.has(r))
        add(
          all.find((m) => m.row === r && m.at === p.at),
          p.from,
        );
  }
  if (!marks.length && !crossed.length && !limit) {
    // The places the finding is about, where the title names none itself.
    const spots = (g.r.set?.darkAt as string[] | undefined) ?? [];
    for (const m of all) if (dark.includes(m.row) && spots.includes(place(g, m.at))) add(m, title.length + m.at!);
    if (!marks.length && HIGH.test(title)) for (const r of dark) add(endsOf(g, all, r)?.high, title.length);
  }
  return { marks, crossed, limit, other };
}
