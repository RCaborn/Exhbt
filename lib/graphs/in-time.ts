import { stretch, stretches } from "./likeness";
import { MONTH, isUnit, monthOf, parseDay, squash } from "./num";

/**
 * Names that are steps in time by themselves: decades, years, dates, months, "Audit 1" and "Audit 2", before and after. Rows with such names stand in the order they
 * came in, whatever their sizes are: a reader follows them as a story, and a list of decades with the largest first tells none. A number that only tells things apart,
 * "Site 3", "Participant 6", "House 12", is no time.
 */
export type InTime = {
  /** The places of the names in the list given, the earliest first. */
  order: number[];
  /** The names say which came before which. Days of the week and times of day come round again, and say nothing of it. */
  story: boolean;
};

const STEP =
    /^(audit|round|week|wk|day|month|year|yr|term|semester|session|visit|wave|phase|stage|step|quarter|cycle|lap|attempt|half|shift|sprint|period|season|sweep|survey|sitting|hour|minute|time)s?\.?[\s_#-]*(\d{1,3})(?:\s*(?:-|\u2013|to)\s*\d{1,3})?(?![\d.,%])/i,
  NTH = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"],
  // "First class" and "Second floor" are no times.
  WHEN =
    /^(\p{L}+|\d{1,2}(?:st|nd|rd|th))\s+(?:half|audit|round|week|day|month|year|term|semester|session|visit|wave|phase|stage|quarter|cycle|lap|attempt|shift|sprint|period|season|survey|sitting|test|trial|measurement|reading|hour|minute|decade|century)\b/iu,
  EARLY = /^(?:before|pre|prior|baseline|start|beginning|at the start|old|original|initial)\b|\((?:before|old|pre|original|baseline)\)$/i,
  LATE =
    /^(?:after|post|end|finish|at the end|new|final|follow[\s-]?up|afterwards|now|re-?(?:audit|test|run|check|count|visit|survey|measure(?:ment|d)?)|repeat(?:ed)?)\b|\((?:after|new|post|follow[\s-]?up)\)$/i,
  YEAR = "(?:1[0-9]|20)\\d{2}",
  YEARS = new RegExp(`(?<![\\d.,/])(${YEAR})(s)?(?:\\s*(?:-|\\u2013|\\u2014|/|to|and|until)\\s*(${YEAR}|\\d{2})(?!\\d))?(?![\\d%]|[.,]\\d)`, "i"),
  WORDS = /^(?:in|the|from|since|after|before|until|till|up|to|onwards?|on|and|or|later|earlier|years?|period|c|ca|about|around)$/i,
  SEASONS = ["spring", "summer", "autumn", "winter"],
  TERMS = [
    ["autumn", "spring", "summer"],
    ["michaelmas", "hilary", "trinity"],
    ["michaelmas", "lent", "easter"],
  ],
  DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
  HOURS = ["early morning", "morning", "midday", "noon", "lunchtime", "afternoon", "evening", "night"];

const sorted = (v: readonly (number | null)[], story: boolean): InTime | null =>
  v.every((x): x is number => x !== null && !Number.isNaN(x)) && new Set(v).size === v.length
    ? { order: v.map((_, k) => k).sort((a, b) => v[a]! - v[b]!), story }
    : null;
/** Months or seasons without a year, "Nov, Dec, Jan, Feb": the order given holds where it goes round the year once, and the calendar's does otherwise. */
const round = (v: readonly number[], of: number): InTime | null => {
  if (v.some((x) => x < 0) || new Set(v).size !== v.length) return null;
  const turns = v.filter((x, i) => i && x < v[i - 1]!).length,
    // From September round to June is shorter than from January to December; from March round to February isn't.
    given = v.at(-1)! - v[0]! + of,
    calendar = Math.max(...v) - Math.min(...v);
  return turns === 1 && v.at(-1)! < v[0]! && given <= calendar ? { order: v.map((_, k) => k), story: false } : sorted(v, false);
};
/** The order of names that are steps in time or stretches of one scale, "18-24" and "25-34", from the first or the lowest. Null for names that are neither. */
export function inSteps(names: readonly string[]): number[] | null {
  const t = inTime(names);
  if (t) return t.order;
  const at = stretches([...names])?.at;
  if (at) return at.map((_, k) => k).sort((a, b) => at[a]!.lo - at[b]!.lo || at[a]!.hi - at[b]!.hi);
  // "Class A", "Class B" and "Class C" are looked up by their letters.
  const by = names.map((n) => /^(?:(.*\S)\s)?([A-H])$/.exec(squash(n))),
    letters = by.map((m) => (m ? m[2]!.charCodeAt(0) - 65 : -1));
  return names.length > 1 && by.every((m) => m && (m[1] ?? "") === (by[0]![1] ?? "")) && [...letters].sort((a, b) => a - b).every((v, k) => v === k)
    ? names.map((_, k) => k).sort((a, b) => letters[a]! - letters[b]!)
    : null;
}
const plain = (s: string): string => squash(s.replace(/[_\u2013\u2014]/g, (c) => (c === "_" ? " " : "-"))).toLowerCase();

/**
 * The order the names came in, or null where they aren't all steps in time, or two of them are the same step. Of two that come round again nobody can say which was first,
 * from the summer to the autumn or from the autumn to the next summer, so they stay as the student has them.
 */
export function inTime(names: readonly string[]): InTime | null {
  const t = steps(names);
  return t && !t.story && names.length === 2 ? { order: [0, 1], story: false } : t;
}
function steps(names: readonly string[]): InTime | null {
  if (names.length < 2) return null;
  const s = names.map(plain);
  // "12 March 2024", "2024-03-12", "March 2024", "2024 Q1".
  const day = sorted(
    s.map((n) => parseDay(n)?.d ?? null),
    true,
  );
  if (day) return day;
  // "1600-1669", "1660s", "Census 1851": the names differ in nothing but the year.
  const y = s.map((n) => YEARS.exec(n));
  if (y.every((m): m is RegExpExecArray => !!m)) {
    const rest = y.map((m, k) => squash(`${s[k]!.slice(0, m.index)} ${s[k]!.slice(m.index + m[0].length)}`.replace(/\([^)]*\)/g, " ")));
    if (new Set(rest).size === 1 && !isUnit(rest[0]!.split(" ")[0] ?? "")) {
      const all = sorted(
        y.map((m) => Number(m[1])),
        true,
      );
      if (all) return all;
    }
    // "Before 1644", "1644 to 1659", "from 1660".
    if (rest.every((r) => r.split(/[^\p{L}]+/u).every((w) => !w || WORDS.test(w)))) {
      const at = s.map(stretch);
      if (at.every((q) => q))
        return sorted(
          at.map((q) => (q!.lo === -Infinity ? -1e9 : q!.lo)),
          true,
        );
    }
  }
  // "Audit 1 (Sept)" and "Audit 2 (Nov)"; "baseline", "week 6" and "week 12"; "first half" and "second half".
  const one = s.map((n): { by: string; v: number } | null => {
    const q = STEP.exec(n),
      w = WHEN.exec(n),
      nth = w ? (/^\d/.test(w[1]!) ? parseInt(w[1]!, 10) : NTH.indexOf(w[1]!) + 1) : 0;
    return q
      ? { by: q[1]!, v: Number(q[2]) }
      : w && nth
        ? { by: "nth", v: nth }
        : EARLY.test(n)
          ? { by: "", v: -1e6 }
          : LATE.test(n)
            ? { by: "", v: 1e6 }
            : null;
  });
  if (one.every((q) => q) && new Set(one.flatMap((q) => (q!.by ? [q!.by] : []))).size < 2)
    return sorted(
      one.map((q) => q!.v),
      true,
    );
  const month = s.map((n) =>
    new RegExp(`^(?:early |mid[- ]|late )?${MONTH}\\.?$`, "i").test(n) ? monthOf(n.replace(/^(?:early |mid[- ]|late )/, "")) : -1,
  );
  if (month.every((m) => m >= 0)) return round(month, 12);
  for (const t of TERMS) {
    const v = s.map((n) => t.indexOf(n.replace(/ term$/, "")));
    if (v.every((x) => x >= 0) && s.some((n) => / term$/.test(n) || t[0] === "michaelmas")) return sorted(v, false);
  }
  const season = s.map((n) => SEASONS.indexOf(n.replace("fall", "autumn")));
  if (season.every((x) => x >= 0)) return round(season, 4);
  const week = s.map((n) => (/^(?:mon|tue|wed|thu|fri|sat|sun)(?:s|rs|nes|r|ur)?(?:days?)?\.?$/.test(n) ? DAYS.indexOf(n.slice(0, 3)) : -1));
  if (week.every((x) => x >= 0)) return sorted(week, false);
  const hour = s.map((n) => HOURS.indexOf(n.replace(/s$/, "")));
  return hour.every((x) => x >= 0) ? sorted(hour, false) : null;
}
