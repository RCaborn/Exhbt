/**
 * What a heading is short for. A student types "brg", "hdg" or "dirn" down a column and "bearing" in the write-up. Of the words a finder looks for, the one that the write-up uses
 * and that the heading shortens: its first letters ("azi"), or letters of it in their order from the first to the last ("brg"). Where another word of the write-up is shortened the
 * same way, nobody can tell which is meant: "str" beside a lightning strike is the strength, and "head" the headcount.
 */
export function shortFor(head: string, text: string, words: readonly string[]): string | undefined {
  const codes = head
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .replace(/[([].*$/, "")
      .split(/[^a-z]+/)
      .filter((w) => w.length > 2 && w.length < 6),
    said = [...new Set(text.toLowerCase().match(/[a-z]{4,}/g) ?? [])],
    /** The same word in another shape: "bearings". */ kin = (a: string, b: string) => a.replace(/s$/, "") === b.replace(/s$/, "");
  return words.find((w) =>
    codes.some((c) => c.length < w.length && within(c, w) && said.some((s) => kin(s, w)) && !said.some((s) => s !== c && !kin(s, w) && within(c, s))),
  );
}
/** Whether a short form is a word's first letters, or its letters in their order from the first to the last. */
const within = (short: string, word: string): boolean => {
  if (word.startsWith(short)) return true;
  const w = word.replace(/s$/, "");
  if (short[0] !== w[0] || short.at(-1) !== w.at(-1)) return false;
  let at = 0;
  return [...short].every((l) => (at = w.indexOf(l, at) + 1) > 0);
};
