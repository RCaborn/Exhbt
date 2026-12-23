import type { ExhbtDoc, FlowStep } from "./blocks";
import { flowShown } from "./formats";

/** Group work: the steps a person marked as theirs ("Mine" on the flowchart, decision 0048). Only a person's tap sets a mark. */

/** At least one step is marked and at least one isn't. All marked is drawn as none. */
export function someMarked(flow: FlowStep[]): boolean {
  return flow.some((s) => s.mine) && flow.some((s) => !s.mine);
}

/** The flowchart's steps by name, in order, as the drafting page shows them. Empty when the layout draws none. */
export const stepNames = (doc: ExhbtDoc): string[] => (flowShown(doc) ? doc.flow.map((s) => s.step) : []);

/**
 * The doc with these steps marked and the rest not. A draft from a group's report says "I" throughout, and once some of
 * the steps are theirs that claims the others too. So on a draft with `checks`, going from none or all marked to some asks
 * the person to look at the words (`checks.we`), and going back takes the question away. Marking one more step later
 * doesn't bring it back once they have answered.
 */
export function withMarks(doc: ExhbtDoc, mine: number[]): ExhbtDoc {
  const flow = doc.flow.map((s, i) => {
    const step: FlowStep = { ...s };
    delete step.mine;
    return mine.includes(i) ? { ...step, mine: true as const } : step;
  });
  const next: ExhbtDoc = { ...doc, flow };
  if (!doc.checks || someMarked(flow) === someMarked(doc.flow)) return next;
  const checks = { ...doc.checks };
  delete checks.we;
  return { ...next, checks: someMarked(flow) ? { ...checks, we: true } : checks };
}
