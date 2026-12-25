import type { Checked } from "@/components/graphs/draw";
import { formOf, read } from "./forms";
import type { Material } from "./read-all";

/**
 * The time to halve isn't the time to leave. A half-life of three days leaves an eighth after nine, so "gone in three days" is false. The same goes for a doubling time and "full",
 * and for a time constant, at which a third is still to go. A title that says the end was reached, in the time the work gives for halving, is asked for again.
 */
const N: Record<string, number> = {
    a: 1,
    an: 1,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    fifteen: 15,
    twenty: 20,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    ninety: 90,
  },
  S: [RegExp, number][] = [
    [/^(?:ms|milliseconds?)$/i, 1e-3],
    [/^(?:s|secs?|seconds?)$/i, 1],
    [/^(?:mins?|minutes?)$/i, 60],
    [/^(?:h|hrs?|hours?)$/i, 3600],
    [/^(?:d|days?)$/i, 86400],
    [/^(?:wks?|weeks?)$/i, 604800],
    [/^months?$/i, 2629800],
    [/^(?:yrs?|years?)$/i, 31557600],
  ],
  UNIT = "ms|milliseconds?|secs?|seconds?|s|mins?|minutes?|hrs?|hours?|h|days?|d|wks?|weeks?|months?|yrs?|years?",
  TIME = new RegExp(`(?<![\\w.,/])(\\d[\\d,]*(?:\\.\\d+)?|${Object.keys(N).join("|")})(?:\\s|\u00a0|-)?(${UNIT})(?![\\w/])`, "gi");
type Time = {
  s: number;
  /** Half its last place, or an eighth of it: how near another time has to be to be the same one. */ near: number;
  at: number;
};
export const secondsIn = (unit?: string): number => S.find(([re]) => re.test((unit ?? "").trim()))?.[1] ?? 0;
export function timesIn(text: string): Time[] {
  return [...text.matchAll(TIME)].flatMap((m) => {
    const w = m[1]!.toLowerCase(),
      v = N[w] ?? Number(w.replace(/,/g, "")),
      by = secondsIn(m[2]);
    if (!by || !Number.isFinite(v) || !v) return [];
    const dp = /\.(\d+)/.exec(w)?.[1]!.length ?? 0;
    return [{ s: v * by, near: Math.max(v * 0.125, 0.5 * 10 ** -dp) * by, at: m.index }];
  });
}
type Kind = "halve" | "double" | "constant";
const SAYS: [Kind, RegExp][] = [
    [
      "halve",
      /\bhalf[- ]?li(?:fe|ves)\b|\bhalf[- ]times?\b|\bt\s?(?:1\/2|\u00bd|_?half)(?!\w)|\bhalv(?:e|es|ed|ing)\b|\b(?:by|to|lose|lost) half\b|\bhalf (?:of )?(?:it|them|the|as much)\b/i,
    ],
    ["double", /\bdoubling[- ]times?\b|\bdoubl(?:e|es|ed|ing)\b|\btwice as (?:many|much)\b/i],
    ["constant", /\btime[- ]constants?\b|\btau\b|\u03c4|\b63(?:\.2)? ?%|\b3[67](?:\.8)? ?%/i],
  ],
  NAMED = /\bhalf[- ]?li(?:fe|ves)\b|\bhalf[- ]times?\b|\bdoubling[- ]times?\b|\btime[- ]constants?\b|\btau\b|\u03c4|\bt\s?(?:1\/2|\u00bd)/i,
  /** All of it went. */ GONE =
    /\b(?:left|leaves|leave|clear(?:s|ed)?|gone|disappear(?:s|ed)?|vanish(?:es|ed)?|finish(?:es|ed)?|wore off|worn off|wears off|r[au]n out|used up|empt(?:y|ies|ied)|eliminated|died (?:out|away|off)|drain(?:s|ed)?|discharged|decayed(?: away|(?= (?:in|within|after|by)\b))|washed out|out of|run down|spent|collapsed|died down|dissolved|evaporated|(?:went|gone|goes|was|were|is|stone|run) (?:flat|cold|dead)|to (?:nothing|zero)|all\b[^,;]* (?:was|were|had been|is|are) (?:removed|lost|used|absorbed)|no\b[^,;]* (?:remained|remains|(?:was|were|is) (?:left|present|found)))\b/i,
  /** All of it came. */ FULL =
    /\b(?:full|fill(?:s|ed)?|fully|complete(?:s|d|ly)?|finish(?:es|ed)?|saturated|charged|took over|covered|(?:reach(?:es|ed)?|hit|got to) (?:its|the|their) (?:full|top|highest|final|maximum|peak|limit)|steady)\b/i,
  /** A title that says how much of it, or that it was only a part of the way, is about that part. */ PART =
    /\bhal(?:f|ves?|ved|ving)\b|\bdoubl\w*|\btwice\b|\bquarter\b|\bthird\b|\btenth\b|\d ?%|\bmost\b|\bpart(?:ly)?\b|\bconstant\b|\bfirst\b|\bnot\b|\bnever\b|n['\u2019]t\b|\bstill\b|\bbefore\b|\bevery\b|\ba dose\b/i,
  WORD: Record<Kind, string> = {
    halve: "the time to fall by half",
    double: "the time to double",
    constant: "the time constant, when about a third is still to go",
  };
/** Why a title's "gone in two hours" or "full in a day" is false, or null. `also`: times the picture or the files give for halving, in seconds. */
export function tooSoon(title: string, text: string, also: readonly { kind: Kind; s: number }[] = []): { why: string; kind: Kind } | null {
  const gone = GONE.test(title),
    full = FULL.test(title);
  if ((!gone && !full) || PART.test(title)) return null;
  const T = timesIn(title);
  if (!T.length) return null;
  /* "It was empty after six hours, and had halved in three" says two things, each with a time of its own. */ const lines = text.split(
      /(?<=[.!?;])\s+|\n+|,\s+(?=(?:and|but|while|which|then|so|or)\b)|\s+(?=(?:while|whereas|but)\b)/,
    ),
    said = lines.flatMap((q) => {
      const k = SAYS.filter(([, re]) => re.test(q)).map(([k]) => k);
      // "Halved, from two minutes to one" is a time that was halved. "Halved in two minutes" is the time it took.
      return k.length
        ? timesIn(q)
            .filter((t) => NAMED.test(q) || /\b(?:in|within|after|every|each|took|takes|about|only)\b[^,.;]{0,12}$/i.test(q.slice(0, t.at)))
            .map((t) => ({ kind: k[0]!, s: t.s }))
        : [];
    }),
    held = [...also, ...said].filter((q) => (q.kind === "double" ? full : q.kind === "halve" ? gone : true)),
    hit = held.find((q) => T.some((t) => Math.abs(t.s - q.s) <= t.near));
  // Half-time in a match is a break in the play.
  if (
    !hit ||
    (hit.kind === "halve" &&
      !/\bhalf[- ]?li(?:fe|ves)\b/i.test(text) &&
      /\bhalf[- ]time\b/i.test(text) &&
      /\b(?:match|players?|teams?|goals?|referee|kick-?off)\b/i.test(text))
  )
    return null;
  // The write-up says the end was reached by then, in a sentence of its own that has no halving in it.
  const own = lines.some((q) => {
    const at = (gone ? GONE : FULL).exec(q);
    return (
      !!at &&
      !SAYS.some(([, re]) => re.test(q)) &&
      // What follows from the halving is the same mistake once more, in the student's own words.
      !/^(?:so|which means|meaning)\b/i.test(q) &&
      !/^(?:left (?:out|over|in|on|at|blank)|out of (?:\d|the \d))/i.test(q.slice(at.index)) &&
      timesIn(q).some(
        (u) =>
          u.at > at.index &&
          /\b(?:in|within|by|after|took|inside)\b[^,;.]{0,24}$/i.test(q.slice(at.index, u.at)) &&
          T.some((t) => Math.abs(t.s - u.s) <= t.near),
      )
    );
  });
  return own ? null : { why: `your work gives that time as ${WORD[hit.kind]}`, kind: hit.kind };
}
/** The times a file or a picture gives for halving: a column that says so in its heading, and the picture's own numbers. */
export function halvings(m: Material, g?: Checked | null): { kind: Kind; s: number }[] {
  const out: { kind: Kind; s: number }[] = [];
  for (const t of m.tables)
    for (const c of t.cols) {
      const k = c.num && SAYS.find(([, re]) => re.test(`${c.name} ${c.say ?? ""}`))?.[0],
        by = secondsIn(c.unit);
      if (!k || !by) continue;
      const v = [...c.num!].filter((x, i) => Number.isFinite(x) && t.keep[i] !== 0);
      if (v.length) out.push({ kind: k, s: (v.reduce((a, b) => a + b, 0) / v.length) * by });
    }
  const f = g && formOf(g.recipe.form);
  if (f && g)
    for (const v of f.facts(read(g))) {
      const k = SAYS.find(([, re]) => re.test(v.says))?.[0],
        by = secondsIn(v.unit);
      if (k && by) out.push({ kind: k, s: v.value * by });
    }
  return out;
}
