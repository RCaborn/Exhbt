import type { Checked } from "@/components/graphs/draw";
import type { Drawn } from "./plan";
import { formOf, read } from "./forms";
import { bareTitle } from "./lifted";
import { claimsGap } from "./sure";
import { fill } from "@/components/graphs/draw/text";

/**
 * A picture that prints how far each number could be out answers for itself whether its finding could be chance. "Five of the seven trials could be chance on their own" is
 * a doubt about those five: over a picture whose row for all seven leaves "no difference" out, "a gap this size could be chance" is false, and nobody is asked about it.
 * Where the row the title speaks of takes "no difference" in, the line stands, whether or not the write-up has it.
 */
const ASKED = /^Your (?:write-up says|numbers say) (?:the|this) gap could be chance\b/;
export function settled(d: Drawn, titles: readonly (string | undefined)[]): Drawn {
  const g = d.every ?? d.plain,
    f = g && formOf(g.recipe.form);
  if (!g || !f?.sure) return d;
  const own = f.sure(read(g)),
    title = fill(g.recipe.title, g.recipe);
  if (own === null) return d;
  const put = (now: Checked) => {
    if (d.every) d.every = now;
    else d.plain = now;
  };
  if (!own) {
    if (claimsGap(title) && !g.recipe.unclear) put({ ...g, recipe: { ...g.recipe, unclear: true } });
    return d;
  }
  const { unclear: _u, chance: _c, ...r } = g.recipe,
    bare = bareTitle(r.title),
    /* A doubt the student typed is theirs to keep. */ ours = !!bare && titles.some((t) => t && !bareTitle(t));
  put({ ...g, recipe: { ...r, ...(ours ? { title: bare } : {}) } });
  d.questions = d.questions.filter((q) => !ASKED.test(q));
  if (d.first && ASKED.test(d.first)) delete d.first;
  return d;
}
