import type { PageEditorProps } from "../context";

/**
 * What the publish step is called: the top bar's last button, the title of the sheet it opens, and the first-draft
 * notice's "then press …". One source, so the three never disagree.
 *
 * "Review and publish" (decision 0026), except on a plan that can't publish while payments aren't open (lib/stripe.ts
 * paymentsOpen) at the steps switch. Nobody there can publish, so it is "Review": the sheet is Free's ending
 * (sheets/PublishSheet.tsx, FreeEnding), which reviews the exhbt (what there is to fix, or "Nothing to fix.") and says
 * it is saved. At the portfolio switch the step is the finish's Free version, which says nothing about the work, so
 * the button keeps its name there.
 */
export type ReviewFacts = Pick<PageEditorProps, "canGoLive" | "paymentsOpen" | "portfolioFirst">;

/** True where nobody can publish now and the step reviews and saves only (above). */
export const reviewOnly = (env: ReviewFacts): boolean => !env.canGoLive && env.paymentsOpen === false && !env.portfolioFirst;

/** The step's name for this person now. */
export const reviewName = (env: ReviewFacts): string => (reviewOnly(env) ? "Review" : "Review and publish");
