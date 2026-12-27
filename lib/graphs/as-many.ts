import type { Checked } from "@/components/graphs/draw";

/** "2.4 times more" of two amounts of which the one is 2.4 times the other: that is 2.4 times as much, and only 1.4 times more. */
const RATIO = /(?:^|:)(?:(?:move)?times2?|ratiox?|twice)(?::|$)/,
  PLAIN: Record<string, string> = {
    faster: "fast",
    higher: "high",
    larger: "large",
    bigger: "big",
    longer: "long",
    greater: "great",
    heavier: "heavy",
    stronger: "strong",
  };
/** The titles of pictures of the same numbers, put right in all of them where one of them has worked the number out as so many times the other. */
export function asMany<T extends { g: Checked }>(all: T[]): T[] {
  const worked = all.some(({ g }) => {
    const id = /\{(F\d+)\} times\b/.exec(g.recipe.title)?.[1];
    return RATIO.test((g.recipe.facts ?? []).find((f) => f.id === id)?.key ?? "");
  });
  if (!worked) return all;
  // What follows "more" is a thing where the pictures have it among their names. "3 times more likely" is no amount of anything.
  const things = new Set(
    all.flatMap(({ g }) =>
      Object.values(g.recipe.names).flatMap(
        (n) =>
          String(n)
            .toLowerCase()
            .match(/\p{L}+/gu) ?? [],
      ),
    ),
  );
  return all.map((c) => {
    const [, to, how, rest] = /^(.*\} times) (more \p{L}+|\p{L}+er)\b(.*)$/u.exec(c.g.recipe.title) ?? [],
      than = / than /.test(rest ?? ""),
      thing = how?.startsWith("more ") ? how.slice(5) : "",
      plain = thing ? (things.has(thing.toLowerCase()) ? `${/[^s]s$/.test(thing) ? "many" : "much"} ${thing}` : "") : than ? PLAIN[how ?? ""] : "";
    if (!plain) return c;
    return { ...c, g: { ...c.g, recipe: { ...c.g.recipe, title: `${to} as ${plain}${rest!.replace(" than ", " as ")}` } } };
  });
}
