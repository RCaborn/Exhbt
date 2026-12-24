import { demoExhbts } from "@/lib/exhbt";
import { draftTurn, storyOf } from "@/lib/exhbt/story";

/*
 * The example's forecasting project as its story (decision 0053), for the three new public pages that show one (0051). Every
 * word is the project's own (lib/exhbt.ts). Pure, for the server.
 */

const { doc } = demoExhbts.find((e) => e.slug === "power-demand")!;
const section = <K extends "findings" | "reflection">(kind: K) => doc.sections.find((s) => s.kind === kind) as Extract<(typeof doc.sections)[number], { kind: K }>;

/** What the winter's graph prints at each end (home/WinterPlot.tsx), so a step doesn't say it again. */
export const WINTER_ENDS = ["October", "March"] as const;

/**
 * The turn's words come from the project's reflection, which opens under them. Its place, after the last step, is the approved
 * drawing's. The project itself holds no turn, so the pages that are live today keep the steps they have.
 */
const TURN = "A clock-change bug";

export const POWER = {
  /** The question it set out to answer. */
  title: doc.title,
  /** Why it matters: the first sentence, with the rest at a press. */
  why: doc.gap,
  ...storyOf(draftTurn(doc.flow, TURN), { axis: WINTER_ENDS, reflection: section("reflection").text }),
  /** What else was found. */
  also: section("findings").items,
  skills: doc.skills,
};
