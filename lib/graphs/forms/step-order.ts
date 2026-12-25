import { squash } from "./kit";

/**
 * Answers in steps as they run from one end to the other, however the file lists them: "very safe, fairly safe, neither, fairly unsafe, very unsafe", "never" to "always",
 * "low" to "high". A file has them by how many gave each or by the alphabet, and shares can only be added up from an end.
 */
const OFTEN: [RegExp, number][] = [
    [/\bnever|\bnone of\b|\bnot at all\b/, 0],
    [/\bhardly ever\b|\balmost never\b/, 1],
    [/\brarely\b|\bseldom\b/, 2],
    [/\boccasional\w*|\bnow and (?:then|again)\b/, 3],
    [/\bsometimes\b|\bsome\b|\bat times\b/, 4],
    [/\boften\b|\bregularly\b|\bfrequently\b|\bmost\b/, 5],
    [/\busually\b|\b(?:nearly|almost) (?:always|every)\b/, 6],
    [/\balways\b|\bevery\b|\ball (?:of|the)\b/, 7],
  ],
  SIZE: [RegExp, number][] = [
    [/^(?:no|none|nil|zero)\b/, 0],
    [/^very (?:low|mild|small|light|little)\b/, 1],
    [/^(?:low|mild|small|light|minor|a little|a bit)\b/, 2],
    [/^(?:medium|moderate|average|middling|some)\b/, 3],
    [/^(?:high|severe|large|heavy|major|a lot|lots)\b/, 4],
    [/^very (?:high|severe|large|heavy)\b|^extreme\b/, 5],
  ],
  WORTH: [RegExp, number][] = [
    [/^(?:very (?:poor|bad)|terrible|awful)\b/, 0],
    [/^(?:poor|bad)\b/, 1],
    [/^(?:fair|average|ok(?:ay)?|adequate|satisfactory|acceptable)\b/, 2],
    [/^good\b/, 3],
    [/^very good\b/, 4],
    [/^(?:excellent|outstanding|great)\b/, 5],
  ],
  MIDDLE = /^(?:neither\b.*|neutral|no (?:change|difference|opinion|preference)|(?:about|much) the same|unchanged|in between|mixed|undecided)$/,
  FAR = /^(?:very|strongly|extremely|totally|completely|much|a lot|highly|really)\s+/,
  NEAR = /^(?:fairly|quite|somewhat|slightly|a little|a bit|mostly|mainly|rather|moderately|tend to|partly)\s+/,
  NO = /^not (at all |very |really |particularly |so )?/,
  OPPOSITE: [string, string][] = [
    ["agree", "disagree"],
    ["better", "worse"],
    ["easy", "difficult"],
    ["easy", "hard"],
    ["more", "less"],
    ["good", "bad"],
    ["good", "poor"],
    ["easier", "harder"],
  ];
const opposed = (a: string, b: string): boolean =>
  ["un", "in", "im", "dis", "ir"].some((p) => a === p + b || b === p + a) || OPPOSITE.some((o) => o.includes(a) && o.includes(b));
/** "Fairly unsafe" is a little way along towards "unsafe", and "neither" is in the middle. */
function between(L: readonly string[]): number[] | null {
  const Q = L.map((l) => {
      if (MIDDLE.test(l)) return { pole: "", by: 0 };
      const no = NO.exec(l);
      if (no) return { pole: l.slice(no[0].length), by: !no[1] ? -2 : no[1] === "at all " ? -3 : -1 };
      return FAR.test(l) ? { pole: l.replace(FAR, ""), by: 3 } : NEAR.test(l) ? { pole: l.replace(NEAR, ""), by: 1 } : { pole: l, by: 2 };
    }),
    poles = [...new Set(Q.map((q) => q.pole).filter(Boolean))];
  if (!Q.some((q) => Math.abs(q.by) !== 2 && q.by) || poles.length > 2 || (poles.length === 2 && !opposed(poles[0]!, poles[1]!))) return null;
  return Q.map((q) => (q.pole === poles[1] ? -q.by : q.by));
}
const by = (L: readonly string[], S: readonly [RegExp, number][]): number[] | null => {
  const R = L.map((l) => S.filter(([re]) => re.test(l)).map(([, n]) => n));
  return R.every((r) => r.length) ? R.map((r) => r.reduce((a, b) => a + b, 0) / r.length) : null;
};
/** "Under 5", "5 to 10" and "more than 10" by the first number in each. */
const counted = (L: readonly string[]): number[] | null => {
  const R = L.map((l) => {
    const n = /\d+(?:\.\d+)?/.exec(l.replace(/,/g, ""))?.[0];
    return n === undefined
      ? /^(?:none|never|no\b|zero)/.test(l)
        ? -1
        : NaN
      : Number(n) + (/\b(?:under|below|less|fewer|up to)\b|</.test(l) ? -0.5 : /\b(?:over|above|more)\b|>|\+/.test(l) ? 0.5 : 0);
  });
  return R.some(Number.isNaN) ? null : R;
};
/** The places of the steps in their order, or null where the words don't give one. */
export function stepOrder(levels: readonly string[]): number[] | null {
  const L = levels.map((l) => squash(l.replace(/\([^)]*\)/g, " ").replace(/^\d+\s*[-.:=)]\s*(?=[a-z])/i, "")).toLowerCase());
  for (const R of [between(L), by(L, WORTH), by(L, SIZE), by(L, OFTEN), counted(L)])
    if (R && new Set(R).size === R.length) return R.map((_, k) => k).sort((a, b) => R[a]! - R[b]!);
  return null;
}
/** The words are a scale of answers, whatever else they are: not the ages or the years of a list. */
export const inWords = (levels: readonly string[]): boolean => !levels.some((l) => /\d/.test(l)) && stepOrder(levels) !== null;
/** "Don't know" and "prefer not to say" are no step of anything. */
export const UNSAID =
  /^(?:don['\u2019]?t know|do not know|not sure|unsure|no (?:answer|response|reply)|not (?:stated|answered|applicable)|n\/?a|prefer not to (?:say|answer)|refused|skipped|other)$/i;
