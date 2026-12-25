import type { Said, Sentence } from "./text";

/** Where a write-up says what it found. */
const FOUND =
    /summ|abstract|conclu|result|\bfindings\b|discussion|overview|key point|outcome|evaluation|did it work|what (?:i|we) (?:found|learn)|in short|takeaway/i,
  SETUP = /method|introduc|background|aim|appendi|reference|bibliograph|acknowledg|limitation|equipment|materials|literature/i;
/** Whether the write-up gives this number where it says what it found. A write-up with no headings of that kind counts as a whole. */
export function found(m: { sentences: Sentence[] }, s: Said): boolean {
  let at = PLACES.get(m.sentences);
  if (!at) {
    // "3.1 Size" under "3 Results" is still where the results are: a heading of no known kind goes with the one before it.
    const kind = new Map<string, boolean>();
    let now: boolean | null = null;
    for (const w of m.sentences) {
      if (!w.under || w.under === "table" || kind.has(w.under)) {
        if (w.under && kind.has(w.under)) now = kind.get(w.under)!;
        continue;
      }
      now = FOUND.test(w.under) ? true : SETUP.test(w.under) ? false : now;
      kind.set(w.under, now ?? false);
    }
    PLACES.set(m.sentences, (at = { kind, heads: [...kind.values()].some(Boolean) }));
  }
  const { kind, heads } = at;
  return (
    s.role !== "test" &&
    s.role !== "error" &&
    s.where.some(
      (w) => (heads ? !!w.under && kind.get(w.under) === true : w.under !== "table" && !SETUP.test(w.under ?? "")) || (w.under === "table" && !!s.of),
    )
  );
}
const PLACES = new WeakMap<Sentence[], { kind: Map<string, boolean>; heads: boolean }>();
