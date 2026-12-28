import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

test("r41-gaps", async () => {
  /** "The gap fell from 38 to 6 points", drawn as two dots in each year. The numbers are the picture's, first year to last, and every project here is made up. */

  const years = [1901, 1911, 1921, 1931],
    town = [70.4, 74.8, 78.2, 85.1],
    village = [32.6, 50.3, 65.1, 79.9],
    m = await withFile(
      "water.csv",
      [["census", "town_pct", "village_pct"], ...years.map((y, k) => [`Census ${y}`, town[k]!, village[k]!] as (string | number)[])],
      "We read two hundred town and two hundred village entries from each census. In 1901, 70% of the town houses and 33% of the village ones had piped water, a gap of 37 points. By 1931 the two were nearly level.",
    ),
    plan = {
      kind: "sides" as const,
      measure: "Houses with piped water, percent",
      file: {
        table: "T1",
        y: ["town_pct", "village_pct"],
        by: "census",
        how: "each" as const,
        called: [
          { value: "town_pct", name: "Town" },
          { value: "village_pct", name: "Village" },
        ],
      },
    },
    try1 = (title: string) => ask(m, { ...plan, title });
  {
    const q = try1("Gap between town and village fell from 38 to 5 points");
    is("the gap at first and the gap at last are the picture's", !!q.g, q.cant);
    is(
      "and stand in it, each at its own row",
      /38 points[\s\S]{0,200}apart[\s\S]*5 points[\s\S]{0,200}apart/.test(q.words.replace(/\u00a0/g, " ")),
      q.words.slice(0, 500),
    );
  }
  {
    // The write-up took 33 from 70. The two numbers drawn are 37.8 apart.
    const q = try1("Gap between town and village fell from 37 to 5 points");
    is(
      "a gap worked out from rounded figures is said as the picture has it",
      !!q.g && /from 38 to 5 points/.test(fill(q.g.recipe.title, q.g.recipe)),
      q.cant,
    );
    is(
      "and the student is told",
      q.told.some((t) => /Your write-up says 37\./.test(t) && /38 apart/.test(t)),
      q.told.join(" | "),
    );
  }
  for (const [what, title] of [
    ["turned round", "Gap between town and village grew from 5 to 38 points"],
    ["to a year in the middle", "Gap between town and village fell from 38 to 13 points"],
    ["of a number that isn't there", "Gap between town and village fell from 38 to 9 points"],
  ] as const) {
    const q = try1(title);
    is(`${what}, it isn't drawn`, !q.g && /nowhere in the picture/.test(q.cant), q.cant);
  }
  is("one year's gap is said with its year", !!try1("Town houses led by 13 points in 1921").g, try1("Town houses led by 13 points in 1921").cant);
  is("and not with another's", !try1("Town houses led by 13 points in 1931").g);
  is(
    "a round number near the true one is answered with what to do",
    /Say the number itself, not a round one near it\./.test(try1("By 1931 the gap was under 10 points").cant),
    try1("By 1931 the gap was under 10 points").cant,
  );
  is("another loose number isn't", !/round one/.test(try1("Gap between town and village fell from 38 to 9 points").cant));
});
