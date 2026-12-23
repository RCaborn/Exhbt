import { plainLetters } from "@/lib/link-suggest";

/** A list to suggest from, with the short names people type for some of its entries ("ucl", "maths"). */
export type Suggestable = { list: readonly string[]; also: Readonly<Record<string, readonly string[]>> };

const words = (s: string) => ` ${plainLetters(s).replace(/[^a-z0-9]+/g, " ").trim()}`;

/**
 * What to suggest as someone types: from the second character, the entries with a word that starts with what they typed,
 * those that start with it first. A short name for an entry counts as its start. Nothing once the entry is typed in full.
 */
export function suggest({ list, also }: Suggestable, typed: string, max = 3): string[] {
  const q = words(typed);
  if (q.length < 3) return [];
  const rank = (entry: string) => {
    if (words(entry) === q) return 3;
    if (words(entry).startsWith(q) || also[entry]?.some((a) => words(a).startsWith(q))) return 0;
    return words(entry).includes(q) ? 1 : 3;
  };
  return list
    .map((entry, i) => ({ entry, i, rank: rank(entry) }))
    .filter((x) => x.rank < 3)
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .slice(0, max)
    .map((x) => x.entry);
}
