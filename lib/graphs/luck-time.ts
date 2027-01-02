/** Kept by itself, since the words beside a graph ask for it too (luck-says.ts), and they bring none of the engine's readers with them. */
/** Names of stretches of time. Two of them aren't two groups: whatever else changed went with them, and readings side by side in time are alike. */
export const TIMES =
  /\b(?:before|after|pre|post|baseline|during|since|until|earlier|later|first|second|last|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|autumn|winter|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|weekdays?|weekends?|mornings?|afternoons?|evenings?|nights?|days?|weeks?|months?|years?|terms?|terms|q[1-4])\b|\b(?:1[5-9]|20)\d\d\b/i;
const LENGTH =
    "(?:\\d+(?:\\.\\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve)[\\s-]+(?:second|minute|hour|day|week|month|year|term)s?",
  WITHIN = new RegExp(`\\b(?:with)?in\\s+(?:the\\s+)?(?:first\\s+|last\\s+|next\\s+|past\\s+)?${LENGTH}\\b`, "gi"),
  LENGTHS = new RegExp(`\\b${LENGTH}\\b`, "gi");
/**
 * Whether two groups are two stretches of time, by what they are called. "Fell within 6 months" and "didn't fall within 6 months" aren't: a length of time after "within", or one that both have, says how long
 * everybody was watched and not which came first. "After 6 months" and "after 12 months" are, and so are "week 1" and "week 7".
 */
export function twoTimes(names: readonly string[]): boolean {
  const low = names.map((n) => n.toLowerCase().replace(WITHIN, " ")),
    all = low.map((n): string[] => n.match(LENGTHS) ?? []),
    both = (all[0] ?? []).filter((q) => all.every((l) => l.includes(q)));
  return low.some((n) => TIMES.test(both.reduce((s, q) => s.replaceAll(q, " "), n)));
}
