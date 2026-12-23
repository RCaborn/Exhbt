import { filledFlow, type FlowStep } from "@/lib/exhbt/blocks";
import { someMarked } from "@/lib/exhbt/marks";

/**
 * "Mine" under a step's words, for group work (decision 0048). Its own small part, so whatever draws the flowchart can
 * wear it: put `data-mine` on the step's box, which takes the look's highlight (app/globals.css, .xp-flow-box[data-mine]),
 * and this last inside it. Real text, so it is there in print, to a screen reader and in forced colours.
 */
export const MineMark = () => <span className="xp-mine block text-[0.8125rem] leading-snug font-semibold">Mine</span>;

/** Whether a flowchart shows its marks: some of the steps a visitor sees are the person's and some aren't. */
export const marksShown = (steps: FlowStep[]): boolean => someMarked(filledFlow(steps));
