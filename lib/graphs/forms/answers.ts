/*
 * Columns that are a question, and the answers to it. "How well do you sleep?" is no word for the things in its rows, and "Very badly", "Badly", "Well" stand in one order
 * whatever number of people gave each.
 */
const DEGREE: [RegExp, number][] = [
  [/^not at all\s+/i, -3],
  [/^not (?:very|so|that|particularly|really|too)\s+/i, -1],
  [/^(?:very|strongly|extremely|completely|totally|really|much)\s+/i, 3],
  [/^(?:fairly|quite|rather|somewhat|slightly|a little|a bit|mostly|tend to)\s+/i, 1],
];
const NEITHER = /^(?:neither|neutral|in the middle|no difference|(?:about )?the same)\b/i,
  ASIDE = /^(?:don['\u2019]?t know|do not know|not sure|unsure|prefer not to say|other|n\/?a)$/i,
  OFTEN = ["never", "rarely", "seldom", "occasionally", "sometimes", "often", "usually", "always"],
  PAIRS =
    "bad good|badly well|poor good|low high|worse better|difficult easy|hard easy|cold hot|weak strong|dislike like|against for|oppose support|decreased increased"
      .split("|")
      .map((p) => p.split(" ") as [string, string]);

/** A heading that asks something. */
export const isQuestion = (name: string): boolean =>
  /\?\s*$/.test(name) ||
  /^(?:how|what|which|why|when|where|who|do|does|did|are|is|have|has|would|could|should|can)\s+(?:\S+\s+){2,}\S+$/i.test(name.trim());

/** Which of two words is the other's opposite, if either is: "unsafe" of "safe", "badly" of "well". */
const against = (a: string, b: string): boolean =>
  [`un${b}`, `dis${b}`, `in${b}`, `im${b}`, `not ${b}`].includes(a) || PAIRS.some(([bad, good]) => bad === a && good === b);

/** The answers of one scale from its bad end to its good one, those outside it last. Null for names that make no scale. */
export function ladder(names: readonly string[]): string[] | null {
  const inside = names.filter((n) => !ASIDE.test(n.trim())),
    aside = names.filter((n) => ASIDE.test(n.trim()));
  if (inside.length < 3) return null;
  const at = inside.map((n) => OFTEN.indexOf(n.trim().toLowerCase()));
  if (at.every((v) => v >= 0)) return [...inside].sort((a, b) => at[inside.indexOf(a)]! - at[inside.indexOf(b)]!).concat(aside);
  const step = inside.map((n) => {
      const low = n.trim().toLowerCase(),
        d = DEGREE.find(([re]) => re.test(low));
      return NEITHER.test(low) ? null : { core: d ? low.replace(d[0], "") : low, by: d ? d[1] : 2 };
    }),
    cores = [...new Set(step.flatMap((s) => (s ? [s.core] : [])))];
  // "Very", "fairly", "not very" and "not at all" confident have one word between them, and the "not" says which end.
  const lone = cores.length === 1 && step.some((s) => s && s.by < 0),
    bad = cores.length !== 2 ? null : against(cores[0]!, cores[1]!) ? cores[0]! : against(cores[1]!, cores[0]!) ? cores[1]! : null;
  if (!bad && !lone) return null;
  const v = step.map((s) => (s ? s.by * (s.core === bad ? -1 : 1) : 0));
  if (new Set(v).size < v.length) return null;
  return [...inside].sort((a, b) => v[inside.indexOf(a)]! - v[inside.indexOf(b)]!).concat(aside);
}
