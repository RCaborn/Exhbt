/**
 * Every word of "Is this your graph?" (decision 0058), as the mock-up Rory accepted has them. The press on the page and
 * the way back are in lib/graph-redraw.ts (REDRAW_WORDS), where the rules that go with them are.
 */
const points = (n: number) => `${n} ringed ${n === 1 ? "point" : "points"}`;

export const WORDS = {
  title: "Is this your graph?",
  reading: "Reading your graph.",
  /** "We read the 63 ringed points off Figure 5. Press any of them to check it." */
  read: (n: number, figure: string) => `We read the ${points(n)} off ${figure}. Press ${n === 1 ? "it" : "any of them"} to check it.`,
  yours: "Yours",
  ours: "Ours",
  sameAxes: "on the same axes",
  /** What a screen reader hears of their picture, and of the readings it can go through. */
  alt: (n: number) => `Your graph, with a ring round ${n === 1 ? "the one point" : `each of the ${n} points`} we read`,
  readings: (n: number, figure: string) => `${n} ${n === 1 ? "reading" : "readings"} from ${figure}`,
  none: "No reading picked. Use the arrow keys to go from reading to reading.",
  names: "The names as we read them",
  keep: "Nothing changes on your page until you say yes.",
  yes: "Yes, that’s my graph",
  no: "No, keep mine",
  saving: "Putting it on your page.",
  notSaved: "We couldn’t put it on your page just now. Your picture is still there. Try again in a moment.",
  done: "Your graph is on your page in our style. Undo, or Use my picture again, puts your picture back.",
  back: "Your own picture is back on your page.",

  cantTitle: "We can’t read this one",
  stays: "Your picture stays on your page as it is.",
  keepMine: "Keep my picture",
  /** Where the report the picture came from is no longer stored, so there is nothing to read it from. */
  noReport: "The report this picture came from is no longer stored with your project.",
  failed: "Something went wrong while we read it.",
} as const;
