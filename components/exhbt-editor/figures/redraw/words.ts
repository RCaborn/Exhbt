import { REDRAW_WORDS } from "@/lib/graph-redraw";

/**
 * The words of the sheet "Is this your graph?" (decision 0058), as the accepted mock-up has them, fetched with the sheet's
 * contents. The few the editor itself carries (the two presses on the page, the sheet's name) are REDRAW_WORDS in
 * lib/graph-redraw.ts.
 */
const points = (n: number) => `${n} ringed ${n === 1 ? "point" : "points"}`;

export const WORDS = {
  title: REDRAW_WORDS.title,
  reading: REDRAW_WORDS.reading,
  /** "We read the 63 ringed points off Figure 5. Press any of them to check it." */
  read: (n: number, figure: string) => `We read the ${points(n)} off ${figure}. Press ${n === 1 ? "it" : "any of them"} to check it.`,
  /** What to do when a ring is wrong, said before anything is pressed. */
  wrong: "If one is wrong, press “No, keep mine” and your picture stays. After a yes you can still go back to it.",
  /** What a screen reader hears once the graph is read. */
  heard: (n: number) => `Read. ${n} ${n === 1 ? "point" : "points"} to check.`,
  /** Where the caption under their picture couldn't be ours' title. */
  titled: (title: string) => `We couldn’t use your caption as its title, so ours is called “${title}”. A title can’t be long, or hold a number that isn’t on the graph.`,
  /** Where ours would take the page past its word limit. */
  tooLong: (n: number, most: number) => `With this graph your page would have ${n} words, and ${most} is the most. You can say yes and trim before you publish.`,
  /** The picture's own tick (decision 0017), asked here where the picture hasn't been ticked: ours shows what the figure showed. */
  may: "I may share this figure on my exhbt",
  mayFirst: "Tick that you may share this figure first.",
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

  cantTitle: "We can’t read this one",
  stays: "Your picture stays on your page as it is.",
  keepMine: "Keep my picture",
  /** Where the report the picture came from is no longer stored, so there is nothing to read it from. */
  noReport: "The report this picture came from is no longer stored with your project.",
  failed: "Something went wrong while we read it.",
} as const;
