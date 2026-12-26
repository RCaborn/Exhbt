/*
 * The files picked for one graph. Files with the same columns are read as one table (lib/graphs/stacked.ts), so several can be picked at once,
 * up to a limit. Pure and small: the button that opens the picker loads it, and a test reads it without a page.
 */

/** As many files as one graph is read from here. */
export const MOST_FILES = 8;

/** Up to three names in full. A table with a column for every week would otherwise read out all of them. */
export const few = (names: readonly string[]): string => (names.length > 3 ? `${names[0]}, ${names[1]} and ${names.length - 2} more` : names.join(" and "));

/** The files that are read, in the order they were picked, and what to say about the ones that aren't: nothing when all of them are. */
export function readOf<T extends { name: string }>(picked: readonly T[]): { read: T[]; said: string } {
  const rest = picked.slice(MOST_FILES).map((f) => f.name);
  return { read: picked.slice(0, MOST_FILES), said: rest.length ? `Up to eight files are read together, so ${few(rest)} ${rest.length === 1 ? "was" : "were"} left out.` : "" };
}
