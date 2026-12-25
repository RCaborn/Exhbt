import type { First } from "./first-all";

/*
 * The drawing code of the kinds that came first: lines, dots in strips, shares, spreads and the rest, a hundred kilobytes of it as it travels.
 * A newer kind (forms/) never calls it, so a visitor's page with one doesn't fetch it: core.ts takes it from here and touch.ts brings
 * first-all.ts for a graph that needs it. Everybody else imports index.ts, where it is all in from the start.
 */
let held: First | null = null;
export const holdFirst = (all: First): void => {
  held = all;
};
export const first = (): First => {
  if (!held) throw new Error("draw/first-all.ts isn't here yet");
  return held;
};
