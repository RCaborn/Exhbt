import { layout, type Checked } from "@/components/graphs/draw";

/**
 * Two pictures of one finding, the copied rows and every reading, can come out the same: fifty seeds are fifty circles,
 * whether they were copied as "43 of 50" or counted in the file. A button from one to the other would give a reader nothing,
 * so there is one picture.
 */

/** What every mark says of itself, "43 of 50, Thick card", with whether it is filled. How strongly a row is drawn, and what the filled ones are called, make no other mark. */
function marks(g: Checked, width: number): string {
  const { hits } = layout(g, width),
    whose = (rows: { text: string }[]) => (g.recipe.form === "shares" ? rows[0] : rows.at(-1))?.text ?? "";
  return hits
    ? hits.x
        .map((_, k) => {
          const q = hits.read(k);
          return `${q.title}|${whose(q.rows)}|${hits.shade?.[k] === "quiet"}`;
        })
        .sort()
        .join("\n")
    : "";
}
/** Whether both draw the same marks for the same rows, on a page and on a phone. */
const alike = (a: Checked, b: Checked): boolean =>
  a.recipe.form === b.recipe.form &&
  (a.recipe.form === "shares" || a.data?.rows === b.data?.rows) &&
  [720, 340].every((w) => {
    const m = marks(a, w);
    return !!m && m === marks(b, w);
  });

/** The pictures worth having: both, or the one that is shown first where they are the same. It keeps the rows the other picked out, where it picked out none. */
export function kept(
  every: Checked | undefined,
  plain: Checked | undefined,
  show: "every" | "plain",
): { every?: Checked; plain?: Checked; one?: true } {
  if (!every || !plain || !alike(every, plain)) return { ...(every ? { every } : {}), ...(plain ? { plain } : {}) };
  const [g, other] = show === "every" ? [every, plain] : [plain, every],
    { strong, strongs } = other.recipe,
    bare = !g.recipe.strong && !g.recipe.strongs?.length;
  return {
    [show]:
      bare && (strong || strongs?.length)
        ? { ...g, recipe: { ...g.recipe, ...(strong ? { strong } : {}), ...(strongs?.length ? { strongs } : {}) } }
        : g,
    one: true,
  };
}
