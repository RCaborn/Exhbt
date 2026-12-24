import { z } from "zod/v4";
import { AimSchema, fitAim } from "./aim";
import { isSeen } from "./link-suggest";
import { layoutFromSections, LineSchema, sectionsOf, withAim, withHang, type PortfolioLayout, type PublicLayout } from "./portfolio-layout";
import { ProfileDraftSchema } from "./portfolio-profile";

/** What the start's answers put on an account. Pure: app/(start)/build/server.ts reads and writes, and e2e/start-save.spec.ts tests this. */

/** The answers as sent. A roadmap's job can be longer than an aim holds, so it is cut between words, never refused. */
export const StartAnswersSchema = z.object({
  name: ProfileDraftSchema.shape.name.refine((n) => !n || isSeen(n), "Type your name to carry on.").optional(),
  aim: z.string().max(1000).transform(fitAim).pipe(AimSchema).optional(),
  /** One line, as it will read under Education: "BSc Physics, Leeds, 2027". */
  studyLine: LineSchema.optional(),
});
export type StartAnswers = z.output<typeof StartAnswersSchema>;

/** What was written. `about`: they had taken About you off their page, and it is back, since that is where studies show. */
export type StartWrote = { name: boolean; aim: boolean; studies: boolean; about: boolean };

/**
 * The layout with their aim and their studies where each was empty. It is made by the layout's own functions, from its
 * sections: a new account's layout has no slots, and a tile put straight into it is dropped the next time it is read. The
 * sizes of its tiles go back on after, because sections don't hold them.
 */
export function startLayout(stored: PublicLayout, storedAim: string, answers: StartAnswers): { layout: PortfolioLayout; wrote: Omit<StartWrote, "name"> } {
  const education = stored.tiles.education;
  const studies = Boolean(answers.studyLine) && !education?.lines.some((l) => l.trim());
  const aim = Boolean(answers.aim) && !storedAim;
  const sections = sectionsOf(stored);
  const about = studies && !sections.includes("about");
  // After the work, where a page has it from the start (DEFAULT_SECTIONS).
  if (about) sections.splice(Math.max(sections.indexOf("work"), sections.indexOf("featured")) + 1, 0, "about");
  const tiles = studies ? { ...stored.tiles, education: { ...education, lines: [answers.studyLine!] } } : stored.tiles;
  const layout = withAim(layoutFromSections(sections, tiles, stored.header), aim ? answers.aim! : storedAim);
  return { layout: withHang(layout, stored.hang), wrote: { aim, studies, about } };
}
