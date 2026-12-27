import { cap, low, squash } from "./kit";

/**
 * What the write-up calls two sets the file has only in code: "an upland farm (farm P) and a lowland farm (Q)" makes P "Upland farm" and Q "Lowland farm".
 * The words must be of one make for all of them, a word or two before the noun itself, and different for each. A code the write-up never describes keeps its own name.
 */
export function described(noun: string, codes: readonly string[], text: string): string[] | null {
  const n = low(squash(noun)).replace(/[^\p{L} ]/gu, ""),
    t = squash(text);
  if (!n || codes.length < 2 || codes.some((c) => !/^[A-Za-z]?\d{0,2}$/.test(c) || !c)) return null;
  const out = codes.map((c) => {
    const re = new RegExp(
        `\\b(?:an?|the|one|another|and)\\s+((?:[\\p{L}-]{3,}\\s+){1,2})${n}s?\\s*\\((?:${n}|group|site|called|here)?\\s*${c}\\)`,
        "giu",
      ),
      all = [...t.matchAll(re)].map((m) => low(squash(m[1]!)));
    return new Set(all).size === 1 && !/\b(?:other|first|second|last|same|each|every|only|our|my|new)\b/.test(all[0]!) ? cap(`${all[0]} ${n}`) : "";
  });
  return out.every(Boolean) && new Set(out).size === out.length ? out : null;
}
/** The words that tell one of them from the rest, so that a title's "the upland cows" is known to be about the upland farm. */
export const tellsApart = (names: readonly string[], k: number): string[] =>
  names[k]!.toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 3 && names.every((n, j) => j === k || !n.toLowerCase().split(/\s+/).includes(w)));
