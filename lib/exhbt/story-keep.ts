import { storyTexts, type FlowStep } from "./blocks";

/**
 * The steps after the AI has rewritten them, with the person's own words still on them (decision 0053): each step's
 * sentence, the turn and the turn's sentence. A rewrite writes names and details and nothing else, so without this it
 * would throw those words away. Pure, and pinned by e2e/story-draft.spec.ts.
 *
 * A step whose name is unchanged keeps its own words. Otherwise they go by place: the same place where there are as many
 * steps as before (which the rewrite is asked for), and the nearest one where there aren't. Where two sentences meet on
 * one step both are kept, one after the other. With no such words, the answer is the rewritten steps as they came.
 */
export function keepStory(before: readonly FlowStep[], after: readonly FlowStep[]): FlowStep[] {
  const out = after.map((s) => ({ ...s }));
  if (!out.length || !before.some((s) => storyTexts(s).some((t) => t.trim()))) return out;
  const name = (s: FlowStep) => s.step.trim().toLowerCase();
  const same = (s: FlowStep) => {
    const at = after.flatMap((a, i) => (name(a) && name(a) === name(s) ? [i] : []));
    return at.length === 1 ? at[0]! : -1;
  };
  const place = (s: FlowStep, i: number) => {
    const named = same(s);
    if (named >= 0) return named;
    return before.length === out.length ? i : before.length < 2 ? 0 : Math.round((i * (out.length - 1)) / (before.length - 1));
  };
  before.forEach((s, i) => {
    const at = place(s, i);
    if (s.said?.trim()) out[at]!.said = [out[at]!.said, s.said].filter(Boolean).join(" ");
    if (!s.turn?.trim() && !s.turnSaid?.trim()) return;
    // The turn comes before what was found, so it doesn't land on the last step unless it was on it.
    const to = at === out.length - 1 && i < before.length - 1 ? Math.max(0, at - 1) : at;
    if (s.turn) out[to]!.turn = s.turn;
    if (s.turnSaid) out[to]!.turnSaid = s.turnSaid;
  });
  return out;
}
