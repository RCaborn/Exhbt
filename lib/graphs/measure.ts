import { book, isUnit, normaliseUnit, squash } from "./num";
import { saysUnit } from "./unit-said";

/**
 * The unit of a measure as the model writes it: "Time above 60 °C, minutes" is a time, in minutes. A short unit is
 * printed after each number; a long one ("syllables a second") goes on the axis, once.
 */
export type Measured = {
  name: string;
  /** Printed after a number: "%", "s", "MPa". */ unit?: string;
  /** For the axis alone: "£ a day", "weeks". */ tail?: string;
};

const SHORT: Record<string, string> = book({
  minute: "min",
  minutes: "min",
  mins: "min",
  second: "s",
  seconds: "s",
  secs: "s",
  sec: "s",
  hour: "h",
  hours: "h",
  hrs: "h",
  hr: "h",
  millisecond: "ms",
  milliseconds: "ms",
  microseconds: "µs",
  metres: "m",
  meters: "m",
  centimetres: "cm",
  millimetres: "mm",
  kilometres: "km",
  grams: "g",
  kilograms: "kg",
  kilos: "kg",
  newtons: "N",
  watts: "W",
  volts: "V",
  amps: "A",
  joules: "J",
  percent: "%",
  "per cent": "%",
  percentage: "%",
  pounds: "£",
  gbp: "£",
  pence: "p",
  degrees: "°",
  decibels: "dB",
});
/** Units with a name of their own that nobody writes as a mark. */
const LONG =
  /^(?:days?|weeks?|months?|years?|marks?|points?|pages?|words?|people|pupils|students|visits?|items?|steps|reps|litres?|miles?|stars?|percentage points)$/i;
const MORE = /^(?:µs|μs|us|kJ|k?J\/mol|kJ\s?mol[⁻-]¹|kPa|mol\/dm³|cfu|dBA|dB\(A\)|km²|mg\/dl|ng\/ml|pts)$/,
  AXIS = /^(?:ΔE|dE|pH|a\.?u\.?|arbitrary units)$/;
/** "count", "number": the numbers are a count and need no mark. */
const COUNTED = /^(?:[Cc]ounts?|[Nn]umbers?|[Nn]o\.?|n|[Tt]otal|[Ff]requency|[Uu]nits?|[Ss]cores?|[Vv]alues?|[Rr]atio|as a count)$/;
const POWERS = /^(?:[A-Za-zµ°Ω]{1,4}[⁻⁰¹²³⁴-⁹\d^-]*)(?:[\s·./]\s?[A-Za-zµ°Ω]{1,4}[⁻⁰¹²³⁴-⁹\d^-]*){1,4}$/;
const pretty = (u: string) =>
  u
    .replace(/([A-Za-z])2$/, "$1²")
    .replace(/([A-Za-z])3$/, "$1³")
    .replace(/\^2/, "²")
    .replace(/\^3/, "³");

/** One piece of a measure that is a unit and nothing else, or a unit with a few words of what it is of. */
export function unitIn(piece: string): { unit?: string; tail?: string } | null {
  const p = squash(piece).replace(/^(?:in|as)\s+/i, "");
  if (!p) return null;
  const low = p.toLowerCase();
  // "£000s" and "£ million": thousands and millions of pounds, printed "£214k" and "£3.1m".
  const big = /^£\s?('?000s?|k|thousands?|m|millions?|bn|billions?)$/i.exec(p);
  if (big) return { unit: normaliseUnit(`£${big[1]}`) };
  const mark = SHORT[low] ?? (isUnit(p) || MORE.test(p) ? pretty(/^(?:gbp|pounds?|pct|percent)$/i.test(p) ? normaliseUnit(p) : p) : undefined);
  if (mark) return mark.length <= 5 ? { unit: mark } : { tail: mark };
  if (AXIS.test(p)) return { tail: p };
  if (LONG.test(p)) return { tail: low };
  if (POWERS.test(p) && /[⁻\d²³]/.test(p)) return { tail: p };
  // "% of revenue", "£ a day", "mg/l as N", "ms per request", "£ (brackets mean a loss)"
  const q = /^(\S+)\s+((?:of|an?|per|as|each|for each|for every|excluding|including|\/)\b.*|\(.*\))$/i.exec(p),
    u = q ? (SHORT[q[1]!.toLowerCase()] ?? (isUnit(q[1]!) || MORE.test(q[1]!) ? pretty(q[1]!) : undefined)) : undefined;
  if (u) return /^\(/.test(q![2]!) ? { unit: u } : u.length <= 5 ? { unit: u, tail: p } : { tail: p };
  return /^[a-z]+s?\s+(?:per|an?|each|every)\s+[a-z]+/i.test(p) && p.split(" ").length < 7 ? { tail: p } : null;
}
const RATED = /^\S+\s+(?:(?:(?:in|for|on)\s+)?(?:per|an?|each|every)\s+\S|\/)/i,
  SIGN = /^(?:%|[£$€]\S*|p)$/;
/**
 * What stands right after a number: its unit, or nothing where the scale goes on to say per what. "61.2 mg" beside a scale in "mg per 100 g" gives
 * half the unit, so the number stands bare and the scale says the whole. A sign stays with its number: "£161" beside "£ a week", and "12%".
 */
export const afterNumber = (m: { unit?: string; tail?: string }): string | undefined =>
  m.unit && m.tail && RATED.test(m.tail) && !SIGN.test(m.unit) ? undefined : m.unit;
/** The unit a scale says, whole: "mg per kg" and "£ per m²", and not the "mg" or the "£" it opens with. */
export const wholeUnit = (m: { unit?: string; tail?: string }): string | undefined => (m.tail && RATED.test(m.tail) ? m.tail : (m.unit ?? m.tail));
/** What a writer may put after a number on such a scale: "20 mg" as well as "20 mg per kg". */
export const shortUnit = (u: string | undefined): string | undefined => (u && RATED.test(u) ? u.split(" ")[0] : u);
const TRITE =
    /^(?:longer is slower|shorter is (?:faster|quicker)|higher is more|more is (?:more|higher)|lower is (?:less|fewer)|fewer is less|less is less)$/i,
  CLOCKED =
    /^(?:in )?(?:h{1,2}:mm(?::ss)?|m{1,2}:ss|(?:hours?|mins?|minutes?)\s?:\s?(?:mins?|minutes?|secs?|seconds?)(?:\s?:\s?(?:secs?|seconds?))?)$/i;
/**
 * The measure as it stands over the scale: one sentence, with nothing in it the graph says already. "Sales in January and
 * August" under dots called January and August is sales, "longer is slower" tells nobody anything, and the way a time is
 * typed goes last, where its unit is read.
 */
export function tidied(text: string, across: readonly string[]): string {
  const first = /^(.{6,}?(?:[^\s.]{2,}|,\s\S))\.\s+[A-Z\u00c0-\u00de]/.exec(squash(text)),
    s = first && / /.test(first[1]!) ? first[1]! : squash(text),
    kept = pieces(s).filter((p, i) => !i || !TRITE.test(p)),
    clock = kept.findIndex((p, i) => i > 0 && CLOCKED.test(p)),
    l = clock > 0 ? [...kept.slice(0, clock), ...kept.slice(clock + 1), kept[clock]!] : kept,
    t = l.join(", ");
  if (across.length !== 2 || across.some((a) => a.trim().length < 3)) return t;
  const [a, b] = across.map((x) => measured(x).name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    JOIN = "\\s*(?:,|and|or|against|versus|vs\\.?|to|/|&)\\s*(?:the\\s+)?";
  const both = new RegExp(
      `[\\s,:;(\u2013-]+(?:(?:in|of|for|at|on|by|with|under|during|between|both|from|the)\\s+)*(?:${a}${JOIN}${b}|${b}${JOIN}${a})\\)?(?=$|,)`,
      "i",
    ),
    less = t.replace(both, "");
  return less !== t && /[A-Za-z]{3}/.test(less.split(",")[0]!) ? less : t;
}
/** Commas outside brackets part a measure from its unit. */
export function pieces(s: string): string[] {
  const out = [""];
  let deep = 0;
  for (const [i, c] of [...s].entries()) {
    if (c === "(" || c === "[") deep++;
    if (c === ")" || c === "]") deep = Math.max(0, deep - 1);
    if (c === "," && !deep && /\s/.test(s[i + 1] ?? "")) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map(squash).filter(Boolean);
}

const HEAVY = /\b(?:weigh\w*|mass|lift\w*|load\w*|force|thrust|body|squat\w*|deadlift\w*|press\w*|pull\w*)\b/i;
/** "The list layout (A) against the calendar layout (B)": letters that name two things, and are no amps. */
export const lettered = (s: string): boolean => /[([]A[)\]]/.test(s) && /[([]B[)\]]/.test(s);
export function measured(text: string): Measured {
  const s = squash(text),
    p = pieces(s);
  for (let k = p.length - 1; k > 0; k--) {
    const rest = [...p.slice(0, k), ...p.slice(k + 1)].join(", ");
    if (COUNTED.test(p[k]!)) return { ...measured(rest) };
    const u = unitIn(p[k]!);
    if (u) return { name: rest, ...u };
    // "Rubs before the first hole, in rubs", "Pages read, number of pages": what is counted, said again.
    const again = /^(?:in |(?:count|number|total) of )?([a-z]{3,})$/.exec(p[k]!)?.[1];
    if (again && saysUnit(rest, again)) return measured(rest);
  }
  // A unit in brackets at the end, or before the last few words: "Distance along the beach (m)".
  const b = /^(.{2,}?)\s*[([]([^()[\]]{1,24})[)\]]\s*(.*)$/.exec(s),
    u = b && !(b[2] === "A" && lettered(s)) ? unitIn(b[2]!) : null;
  if (b && COUNTED.test(b[2]!)) return { name: squash(`${b[1]} ${b[3]}`) };
  if (b && u) return { name: squash(`${b[1]} ${b[3]}`), ...u };
  const end = /^(.{3,}\S)\s+in\s+(\S+)$/i.exec(s),
    v = end ? unitIn(end[2]!) : null;
  if (end && v?.unit) return { name: end[1]!, ...v };
  // "Cumulative £ by project week", "Value in pounds at the end of each week": money, said in the middle of the measure. Pounds of weight are no money.
  const sign = /(?:^|[\s(])([£$€])(?=[\s,;:)]|$)/.exec(s)?.[1] ?? (/\bin pounds\b/i.test(s) && !HEAVY.test(s) ? "£" : undefined);
  if (sign) return { name: s, unit: sign };
  // "Mean response time in ms for correct trials".
  const inside = /\bin\s+(%|[^\s,;:()]{2,})(?=\s*[,;:(]|\s+(?:at|by|for|on|over|each|from|after|before|during|across|against|with|to|of)\b)/i.exec(s),
    own = inside ? unitIn(inside[1]!) : null;
  if (own?.unit) return { name: s, unit: own.unit };
  if (/^(?:percentage|percent|per cent|%)\s+\w|\b(?:as|in) (?:an? |the )?(?:percentage|percent|per cent|%) of\b|\bas % of\b/i.test(s))
    return { name: s, unit: "%" };
  return { name: s };
}
/** How many times the graph's own number a typed one is: "£42,000" over a column in £k is 1,000 times what stands there, and "£42k" is itself. */
export function scaleOf(typed?: string, graph?: string): number {
  const a = /^([£$€])(k|m|bn)?$/.exec(typed ?? ""),
    b = /^([£$€])(k|m|bn)?$/.exec(graph ?? ""),
    S: Record<string, number> = { k: 1e3, m: 1e6, bn: 1e9 };
  return a && b && a[1] === b[1] ? (S[b[2] ?? ""] ?? 1) / (S[a[2] ?? ""] ?? 1) : 1;
}
