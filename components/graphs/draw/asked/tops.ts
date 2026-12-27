import { namesIn } from "@/lib/graphs/forms/kit";
import { measured } from "@/lib/graphs/measure";
import { isUnit, normaliseUnit, unitFactor } from "@/lib/graphs/num";
import { type Written, written } from "@/lib/graphs/written";
import type { Graph } from "../scene";
import { along, clockOf, marksOf, midsOf, names, pooled, shapeOf, share, show, stepValues, unitOf, type One } from "./marks";

/**
 * "Load peaked at 5.7 kN" over a line of 1,368 readings. Some reading lies near any number, so a title could say that it peaked at 5.4 and have a reading to show for it.
 * What was highest and what was lowest the picture knows, so a title that says either is held to it.
 */
export type Ends = { high: One; low: One };
/** A line's highest and lowest readings, each where it first stands. Two readings have a first and a last, and no peak. */
export function endsOf(g: Graph, all: readonly One[], row: number): Ends | null {
  const own = along(g, all, row).filter((m) => m.v !== null);
  return own.length < 3 ? null : { high: own.reduce((a, m) => (m.v! > a.v! ? m : a)), low: own.reduce((a, m) => (m.v! < a.v! ? m : a)) };
}

export const HIGH = /\b(?:peak(?:s|ed|ing)?|highest|maximum|topped out)\b/i;
export const LOW = /\b(?:lowest|minimum|bottomed out|troughs?)\b/i,
  EITHER = new RegExp(`${HIGH.source}|${LOW.source}`, "gi"),
  /** The highest of some of them, the second highest, a limit, or what didn't happen: nothing the whole picture can settle. */
  OTHER =
    /\b(?:second|third|fourth|next|not|never|no|nor|except|outside|among|excluding|limit|allowed|permitted|recommended|legal|safe|theoretical|possible|expected|predicted)\b|n['\u2019]t\b/i,
  /** What may stand between "highest" and its number: a few words of the measure, and then nothing, or "at", "of" or "was". */
  TO =
    /^((?:[\s,]+\p{L}[\p{L}'\u2019-]*){0,6}?)\s*[,:(]?\s*(?:\b(at|of|was|were|is|hit|reached|reaching|with)\s+)?(?:(?:about|around|nearly|almost|just|only|roughly|some)\s+){0,2}$/iu,
  /** With one of these between them the number belongs to something else. */
  APART =
    /\b(?:and|but|while|whereas|then|before|after|when|once|until|by|from|to|than|as|times|for|with|within|over|under|above|below|between|across|per)\b/i,
  LARGE = /^\s?(?:thousand|million|billion|k\b|m\b(?!\w))/i,
  /** "Four times", "3-fold", "2.5×": how many times as high, and no height. */
  TIMES = /^[\s-]?(?:times|fold|\u00d7|x)(?![\p{L}\d])/iu;

/** "15 to 20 cm", from its first number: the second, and the unit that is both of theirs. "From a peak of 62 to 9" goes down, and is no range. */
const RANGE = /^\s*(?:to|\u2013|\u2014|-)\s*(\d+(?:\.\d+)?)\s*(\p{L}+|%)?/iu;
function rangeAt(title: string, w: Written): { to: number; unit?: string } | null {
  const m = RANGE.exec(title.slice(w.end)),
    to = Number(m?.[1]);
  return m && to > w.v ? { to, unit: m[2] } : null;
}

/** The numbers a title gives as the highest or the lowest: "peaked at 5.7 kN", "the lowest rent, £410", "5.7 kN at its peak". */
export function extremes(title: string): { high: boolean; w: Written }[] {
  if (OTHER.test(title)) return [];
  const all = written(title);
  return all.flatMap((w, k) => {
    const from = all[k - 1]?.end ?? 0,
      before = title.slice(from, w.at),
      word = [...before.matchAll(EITHER)].at(-1);
    if ((LARGE.test(title.slice(w.end)) && !w.unit) || TIMES.test(title.slice(w.end))) return [];
    if (word) {
      const gap = TO.exec(before.slice(word.index + word[0].length));
      // "The highest of 12 wards" counts the wards.
      return gap && !APART.test(gap[1]!) && !(gap[2]?.toLowerCase() === "of" && /^(?:highest|lowest)$/i.test(word[0]))
        ? [{ high: HIGH.test(word[0]), w }]
        : [];
    }
    const next = /^\s*(?:at|as)\s+(?:its|their|the)\s+(peak|highest|lowest|maximum|minimum)\b/i.exec(title.slice(w.end));
    return next ? [{ high: HIGH.test(next[1]!), w }] : [];
  });
}

const near = (v: number, w: Written): boolean => Math.abs(Math.abs(v) - Math.abs(w.v)) <= 0.5001 * 10 ** -w.dp;
/** Whether a number of the title is one of the measure's: in its unit, or without any where nothing along the bottom could be meant. */
function ofMeasure(g: Graph, w: Written, title: string): boolean {
  const own = unitOf(g),
    foot = measured(g.name("at")).unit;
  // "Lowest 12 m out" of heights in metres along a beach in metres is a place, where a step is 12 and no height is.
  if (
    w.unit &&
    foot &&
    unitFactor(w.unit, foot) === 1 &&
    stepValues(g).some((s) => near(s, w)) &&
    !marksOf(g).some((m) => m.v !== null && near(m.v, w))
  )
    return false;
  if (w.unit) return own ? normaliseUnit(w.unit) === normaliseUnit(own) || unitFactor(w.unit, own) === 1 : false;
  // "Peaked at 14 days": the word after it is a unit that code doesn't tie to a number. "Peaked 15 to 20 cm down": the unit is the first number's too.
  const range = rangeAt(title, w)?.unit;
  if (range && isUnit(range)) return own ? normaliseUnit(range) === normaliseUnit(own) || unitFactor(range, own) === 1 : false;
  const after = /^\s*(\p{L}+)/u.exec(title.slice(w.end))?.[1];
  if (own && after && isUnit(after)) return false;
  return (
    !stepValues(g).some((s) => near(s, w)) &&
    !/\b(?:week|day|month|year|hour|minute|age|site|stage|step|round|trial|session|lesson|level)\s$/i.test(title.slice(0, w.at))
  );
}

/** Why the picture denies what a title calls its highest or its lowest, or null. */
export function notTheEnd(g: Graph, title: string): string | null {
  const shape = shapeOf(g);
  if (!["lines", "dots", "pairs", "sides", "shares"].includes(shape) || clockOf(g) || g.col("v")?.type === "date") return null;
  const all = marksOf(g).filter((m) => m.v !== null),
    named = namesIn(names(g), title).map((n) => names(g).indexOf(n)),
    of = (m: One): number => (shape === "shares" ? (share(g, m) ?? NaN) : m.v!);
  for (const { high, w } of extremes(title)) {
    if (!(shape === "shares" ? w.unit === "%" : ofMeasure(g, w, title))) continue;
    const end = (l: readonly number[]): number => l.reduce((a, b) => ((high ? b > a : b < a) ? b : a), l[0]!),
      rows = named.length ? named : names(g).map((_, r) => r),
      lists = [
        // "Leeds had the highest rent" is the highest of them all, and "boys peaked at 7.4" the highest of the boys' own.
        all.map(of),
        ...(shape === "dots" || shape === "shares" ? [] : rows.map((r) => all.filter((m) => m.row === r).map(of))),
        ...(pooled(g) ? [g.val("v").filter((v): v is number => v !== null)] : []),
        midsOf(g).map((q) => q.v),
      ].filter((l) => l.length > 1);
    const range = rangeAt(title, w);
    if (!lists.length || lists.some((l) => near(end(l), w) || (range !== null && end(l) >= w.v && end(l) <= range.to))) continue;
    const own = rows.length === 1 && lists[1] ? end(lists[1]) : end(lists[0]!);
    return `The title says that the ${high ? "highest" : "lowest"} was ${title.slice(w.at, w.end).trim()}, and the picture's is ${shape === "shares" ? `${own.toFixed(w.dp)}%` : show(g, own)}`;
  }
  return null;
}
