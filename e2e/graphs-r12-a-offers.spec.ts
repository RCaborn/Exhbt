import { test } from "@playwright/test";
import { split } from "../lib/graphs/splitting";
import { type Offer } from "../lib/graphs/forms/types";
import { material } from "./fixtures/graphs/cases/forms-kit";
import { go } from "./fixtures/graphs/cases/r12-a-kit";
import { is } from "./graphs";

/** An offer that draws everybody as one line says so, and a title that sets one group against another gets the picture that has a line for each. */
test("an offer that draws everybody as one line says so, and a title that sets one group against another gets the picture that has a line for each", async () => {
  /** People who started, how long they stayed and whether they left, in two or three groups. */
  const stays = (who: string, group: string, levels: string[], unit: string, gone: string): (string | number)[][] => {
    const rows: (string | number)[][] = [[who, group, `${unit} followed`, gone]];
    let n = 1;
    levels.forEach((l, g) => {
      for (let i = 0; i < 22; i++) {
        const left = i % 5 < 2 + g;
        rows.push([`${who[0]}${n++}`, l, left ? 2 + ((i * 3 + g) % 20) : 24, left ? "yes" : "no"]);
      }
    });
    return rows;
  };
  const SETS: [string, (string | number)[][], string, string, string][] = [
    [
      "library",
      stays("Reader", "Card type", ["Paper card", "Phone card"], "Weeks", "Left"),
      "# Which card keeps readers?\n\nI followed 44 readers for 24 weeks and noted who left.",
      "Paper card kept more readers than phone card",
      "Readers left steadily over the 24 weeks",
    ],
    [
      "bulbs",
      stays("Bulb", "Maker", ["Lumo", "Brite"], "Months", "Failed"),
      "# Which bulbs last?\n\nI ran 44 bulbs for 24 months and noted which failed.",
      "Lumo bulbs outlasted Brite",
      "Bulbs went on failing all through the test",
    ],
    [
      "choir",
      stays("Singer", "Night", ["Monday", "Thursday", "Sunday"], "Weeks", "Left"),
      "# Which night keeps singers?\n\nI followed 66 singers for 24 weeks and noted who left.",
      "Monday kept more singers than Sunday",
      "Singers kept leaving until the last week",
    ],
    [
      "seedlings",
      stays("Seedling", "Compost", ["Peat", "Bark"], "Days", "Died"),
      "# Which compost keeps seedlings alive?\n\nI watched 44 seedlings for 24 days and noted which died.",
      "Fewer seedlings died in peat than in bark",
      "Seedlings died at an even rate over 24 days",
    ],
  ];
  for (const [name, table, report, two, all] of SETS) {
    const m = await go([table], report, { title: two, take: "stay" }),
      offers = m.offers.filter((o) => o.form === "stay"),
      one = offers.findIndex((o) => !o.parts.name),
      by = offers.findIndex((o) => !!o.parts.name);
    is(`${name}: both pictures are offered`, one >= 0 && by >= 0, m.offers.map((o) => o.says).join(" | "));
    is(
      `${name}: one line for everybody is called that`,
      /everybody together as one line/.test(offers[one]?.says ?? "") && !/a line for each/.test(offers[one]?.says ?? ""),
      offers[one]?.says,
    );
    is(`${name}: and a line for each group is called that`, /a line for each /.test(offers[by]?.says ?? ""), offers[by]?.says);
    const a = await go([table], report, { title: two, take: "stay", which: one }),
      b = await go([table], report, { title: all, take: "stay", which: one });
    is(
      `${name}: "${two}" is drawn with a line for each`,
      a.g?.recipe.form === "stay" && (a.g.data?.cols.find((c) => c.name === "name")?.levels?.length ?? 0) > 1,
      a.why,
    );
    is(
      `${name}: "${all}" keeps the one line it took`,
      !b.g || b.g.recipe.form !== "stay" || (b.g.data?.cols.find((c) => c.name === "name")?.levels?.length ?? 1) < 2,
      JSON.stringify(b.g?.data?.cols.map((c) => [c.name, c.levels])),
    );
  }
  /* Near misses, held to the hook itself. */
  {
    const m = await material(
        "stay.csv",
        stays("Reader", "Card type", ["Paper card", "Phone card"], "Weeks", "Left"),
        "# Cards\n\nI followed 44 readers.",
      ),
      T = m.tables[0]!,
      offer = (form: string, parts: Record<string, string>, table = T.id): Offer => ({ form, table, parts, set: {}, says: "" }) as unknown as Offer,
      one = offer("stay", { time: "Weeks followed" }),
      by = offer("stay", { time: "Weeks followed", name: "Card type" }),
      first = (l: Offer[], t: string) => split(l, t, m)[0];
    is("two groups named: the split goes first", first([one, by], "Paper card kept more readers than phone card") === by);
    is("one group named against the rest: the split goes first", first([one, by], "Paper card kept readers longer") === by);
    is("no group named: the one line stays", first([one, by], "More readers left in the first month than later") === one);
    is("one group named and nothing set against it: the one line stays", first([one, by], "Readers with a paper card signed up at the desk") === one);
    is(
      "the other form of picture is never swapped in",
      first([one, offer("marks", { name: "Card type" })], "Paper card kept more readers than phone card") === one,
    );
    is(
      "nor a picture of another table",
      first([one, offer("stay", { name: "Card type" }, "T9")], "Paper card kept more readers than phone card") === one,
    );
    is("a picture that is split already stays as it is", first([by, one], "Paper card kept more readers than phone card") === by);
  }
});
