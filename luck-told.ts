import type { Dealt, Luck } from "./luck";
import type { Test } from "./luck-tests";

/** What the student alone is told of "Could it be luck?": why readers aren't offered it, or why it starts switched off. Kept apart from the readers' words, since an editor's page carries these. */
const count = (n: number): string => n.toLocaleString("en-GB"),
  NOT = "so readers aren\u2019t offered \u201cCould it be luck?\u201d";
export const tooSmall = (way: Luck["way"], n: number, least: number): string =>
  way === "signs"
    ? `There are ${n} pairs of readings here and luck can only be judged from ${least} or more, ${NOT}.`
    : way === "partners"
      ? `There are ${n} points here and luck can only be judged from ${least} or more, ${NOT}.`
      : `One of the two groups has only ${n} ${way === "shares" ? "in it" : "readings"} and luck can only be judged from ${least} or more, ${NOT}.`;
export const tooMany = (most: number): string =>
  `There are more than ${count(most)} readings here, too many to deal out on a reader\u2019s phone, ${NOT}.`;
/** The student's test and the deals don't say the same. */
export const disagree = (t: Test, d: Pick<Dealt, "as" | "dealt" | "every">): string =>
  `Your write-up gives ${t.said}, and when the readings are dealt out again at random ${d.as ? count(d.as) : "none"} of ${count(d.dealt.length)} deals ${d.as === 1 ? "does" : "do"} as well, which doesn\u2019t fit it, ${NOT}.`;
/** It is kept, switched off. */
export const offBecause = (d: Dealt): string =>
  `${d.every ? `${count(d.as)} of the ${count(d.dealt.length)} ways to deal the readings out again did` : `When the readings were dealt out again at random, ${count(d.as)} of 1,000 deals did`} as well as what you found, so luck alone could do this. \u201cCould it be luck?\u201d starts switched off for readers.`;
/** After an edit. */
export const offAfter = (why: string): string => `${why}, so readers aren\u2019t shown \u201cCould it be luck?\u201d any more.`;
/** Rows were added or taken away, so the student's yes was about other rows. */
export const askAgain = `There are more or fewer rows than when you said that each one stands by itself. Say so again, and readers can ask \u201cCould it be luck?\u201d.`;
export const LEFT = `Some lines of your file are left out of this graph, and luck can only be tried on all of them, ${NOT}.`;
export const STEPS = `What runs across was set in steps, and readings from the same step or the next one can be alike for that reason alone, ${NOT}.`;
