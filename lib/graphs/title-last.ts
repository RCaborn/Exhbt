import type { Checked } from "@/components/graphs/draw";
import { fill } from "@/components/graphs/draw/text";
import { askedGraph, candidates, type Candidate, type EyePlan } from "./eye";
import type { Paper } from "./paper";
import type { Material } from "./read-all";
import { plainly } from "./title-ask";

/**
 * The title is written last, by somebody who sees the finished picture (title-ask.ts). It goes the whole way again that the plan's own title went: its numbers are tied
 * to the picture's, its words are held against the marks, and a title that doesn't hold is refused. So nothing about it is taken on trust, and the picture under it is
 * the one that was looked at, mark for mark.
 */

/** What a graph draws, whatever words stand round it: its form and its numbers. */
export const marksKey = ({ recipe, data }: Pick<Checked, "recipe" | "data">): string =>
  JSON.stringify([
    recipe.form,
    recipe.set?.shape,
    (data?.cols ?? [])
      .filter((c) => c.v && !c.levels)
      .map((c) =>
        c
          .v!.map((v) => (v === null ? Number.NaN : v / 10 ** (c.dp ?? 0)))
          .sort((a, b) => a - b)
          .join(),
      )
      .sort(),
  ]);

/** The same picture under another title, with what the student is told about it; or why that title can't stand over it. */
export async function retitled(
  all: Material,
  paper: Paper,
  plan: EyePlan,
  was: Pick<Checked, "recipe" | "data">,
  title: string,
): Promise<{ shown: Candidate; lines: readonly string[] } | { cant: string }> {
  const again = { ...plan, title },
    asked = await askedGraph(all, paper, again),
    key = marksKey(was),
    shown = candidates(all, paper, again, asked).find((c) => marksKey(c.g) === key);
  if (!shown) return { cant: "cant" in asked ? asked.cant : "That title can't stand over the picture that was taken." };
  // Some pictures have a title that code writes for them where the plan's own won't do. That one was not what was asked for.
  if (plainly(fill(shown.g.recipe.title, shown.g.recipe)) !== plainly(title)) return { cant: "The picture would carry another title than that." };
  return { shown, lines: "cant" in asked ? [] : (asked.told ?? []) };
}
