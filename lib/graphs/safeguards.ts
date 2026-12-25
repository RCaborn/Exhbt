/**
 * The ten safeguards every graph goes through, and a way for a test to hear which of them did something. Nothing listens on a site.
 *  1 the measure of the title (subject-measure)   2 the file's own picture (fuller)   3 a limit is a line (ceiling)
 *  4 the time to halve (halved)   5 the moment named (moment)   6 both that move (both)   7 what a mark is (mark-noun)
 *  8 side by side (facing)   9 room for words (draw/roomy, test/clear)   10 a number that only names (mark-noun, person)
 */
export type Heard = { no: number; did: "stopped" | "changed"; what: string };
export const watch: { on: ((h: Heard) => void) | null } = { on: null };
export const tell = (no: number, did: Heard["did"], what: string): void => watch.on?.({ no, did, what });
/** The same thing back, told of when it isn't what went in. */
export const swapped = <T,>(no: number, what: string, was: T, is: T): T => {
  if (watch.on && is !== was) tell(no, "changed", what);
  return is;
};
