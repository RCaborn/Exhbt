import { test } from "@playwright/test";
import { LIST, formOf } from "../lib/graphs/forms/all";
import { bind, portionAgain } from "../lib/graphs/forms/kit";
import { fill } from "../components/graphs/draw/text";
import { recounted } from "../lib/graphs/recount";
import { drawn, edited, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** The forms that are modules of their own: that each keeps the contract's shape, and `ranges`, the worked example, through all of it. */
test("the forms that are modules of their own", async () => {
  is("every form is listed once", new Set(LIST.map((f) => f.id)).size === LIST.length && LIST.every((f) => formOf(f.id) === f));

  /* numbers in words */
  const V = [
      { key: "a", value: 4.408, dp: 3, says: "times in a society" },
      { key: "b", value: 4.41, dp: 2, says: "times in halls" },
      { key: "c", value: 3, dp: 0, of: 5, says: "factors clear" },
      { key: "d", value: 61.4, dp: 1, unit: "%", says: "still members at week 26" },
    ],
    b = (t: string, text = "") => bind(t, V, text),
    key = (t: string, text = "") =>
      b(t, text)
        .facts.map((f) => f.key)
        .join();
  is(
    "a number is tied at the precision it has",
    key("Society members had 4.4 times the odds") === "a",
    key("Society members had 4.4 times the odds"),
  );
  is("of two that would do, the words round it choose", key("Those in halls had 4.4 times the odds") === "b");
  is("3 of 5 is one count", key("3 of 5 factors stood clear") === "c" && !b("3 of 5 factors stood clear").loose.length);
  is("a small number in words is tied too", key("Only three factors stood clear") === "c");
  is("the name of a week is no number", key("By week 26, 61% were still members") === "d", JSON.stringify(b("By week 26, 61% were still members")));
  is("a per cent is never tied to a bare number", key("It was 3% of them") === "");
  is("a number from nowhere is loose", b("It rose 9.7 times").loose.join() === "9.7");
  is("a number the write-up gives stands as written", b("It took 9.7 hours", "It took 9.7 hours in all.").stated[0]?.text.startsWith("9.7"));
  is(
    "the words read as they were typed",
    fill(b("Society members had 4.4 times the odds").words, b("Society members had 4.4 times the odds")) === "Society members had 4.4 times the odds",
  );

  /* shares said in words */
  const W = [
      { key: "kept", value: 61.4, dp: 1, unit: "%", says: "still members at week 26" },
      { key: "agree", value: 31, dp: 0, unit: "%", says: "agreed they had time to get skills signed off" },
      { key: "no", value: 49.6, dp: 1, unit: "%", says: "disagreed they had time to get skills signed off" },
      { key: "links", value: 15, dp: 0, of: 20, says: "links between the offices held by one adviser" },
    ] as Parameters<typeof bind>[1],
    p = (t: string, text = "") => bind(t, W, text),
    pk = (t: string, text = "") =>
      p(t, text)
        .facts.map((f) => f.key)
        .join(),
    same = (t: string) => fill(p(t).words, p(t)) === t;
  for (const [t, k] of [
    ["Half of them disagreed they had time for skills", "no"],
    ["Nearly a third agreed they had time to get skills signed off", "agree"],
    ["Three in ten agreed they had time for skills", "agree"],
    ["Three quarters of the links between the offices were one adviser\u2019s", "links"],
    ["One adviser held three in four links between the offices", "links"],
    ["Six in ten were still members at week 26", "kept"],
    ["About three fifths were still members at week 26", "kept"],
  ] as const)
    is(`"${t}" is tied to its number, and reads as it was typed`, pk(t) === k && same(t), `${pk(t)} | ${JSON.stringify(p(t))}`);
  for (const t of [
    "Members fell by half over the year",
    "Time for skills came in the first half of the placement",
    "They agreed half an hour of skills was enough",
    "Skills took half as long",
    "The third week had most members",
    "Half the price, and still members",
  ])
    is(`"${t}" gives no share`, !pk(t) && !p(t).loose.length, JSON.stringify(p(t)));
  is(
    "a share no number bears out is loose",
    p("Two thirds of nurses agreed they had time for skills").loose.join() === "Two thirds",
    JSON.stringify(p("Two thirds of nurses agreed they had time for skills")),
  );
  {
    const f = W[1]!,
      at = (v: number) => ({ ...f, value: v });
    is("after an edit the words stay while they hold", portionAgain("a third", at(34), true) === "a third");
    is("then the number takes their place before \u201cof\u201d", portionAgain("A third", at(58), true) === "58%");
    is("and elsewhere the title has to go", portionAgain("a third", at(58), false) === null);
    is("a number in figures is no share in words", portionAgain("31%", at(58), true) === undefined);
  }

  /* ratios with their ranges */
  const walk = await material(
    "walk_model.csv",
    [
      ["Factor", "Odds ratio", "95% CI low", "95% CI high"],
      ["Lives near", 5.21, 2.9, 9.36],
      ["Owns a bike", 1.32, 0.78, 2.24],
      ["Bus pass", 0.41, 0.22, 0.77],
      ["Over 60", 0.93, 0.5, 1.72],
    ],
    "# Who walks to work\n\nPeople who lived under a mile away had 5.2 times the odds of walking (95% CI 2.9 to 9.4). A bus pass cut them.",
  );
  const g = drawn("ranges", walk, {
    title: "Living near meant 5.2 times the odds of walking",
    strong: ["Lives near"],
    measure: "Odds ratio for walking",
    rowIs: "factor",
    rowsAre: "factors",
  });
  keeps("walk", g);
  if (g) {
    const low = recounted(edited(g, { part: "est", row: 0, to: 6.02 })),
      none = recounted(edited(g, { part: "low", row: 0, to: 0.8 }));
    is(
      "an edited cell changes the number in the title",
      fill(low.recipe.title, low.recipe).includes("6.0 times"),
      fill(low.recipe.title, low.recipe),
    );
    is(
      "a title the rows no longer bear out gives way",
      !/near meant/.test(fill(none.recipe.title, none.recipe)),
      fill(none.recipe.title, none.recipe),
    );
  }
  /* differences, round nought */
  const sleep = await material(
    "effects.csv",
    [
      ["Change", "Difference in minutes", "Lower 95%", "Upper 95%"],
      ["No phone in bed", 23.4, 11.2, 35.6],
      ["Darker curtains", 6.1, -4.8, 17],
      ["No coffee after four", 12.7, 1.9, 23.5],
    ],
    "# Sleep\n\nKeeping phones out of bed gave 23 more minutes of sleep.",
  );
  keeps(
    "sleep",
    drawn("ranges", sleep, {
      title: "Phones out of bed gave 23 more minutes of sleep",
      strong: ["No phone in bed"],
      measure: "Extra sleep, minutes",
    }),
  );
  const flat = drawn("ranges", sleep, { title: "Darker curtains gave 6 more minutes", strong: ["Darker curtains"] });
  is(
    "a title its own range can't bear out gives way to code's",
    !!flat && !/curtains/i.test(fill(flat.recipe.title, flat.recipe)),
    flat ? fill(flat.recipe.title, flat.recipe) : "",
  );
  /* tables that are nothing of the kind */
  for (const [n, rows] of Object.entries({
    temps: [
      ["Town", "Mean", "Low", "High"],
      ["Ayr", 9, 2, 31],
      ["Ely", 11, 1, 29],
      ["Rye", 10, 3, 33],
    ],
    prices: [
      ["Shop", "Price", "Sold"],
      ["A", 3, 40],
      ["B", 4, 31],
      ["C", 5, 22],
    ],
  }))
    is(`${n}: no ranges are offered`, drawn("ranges", await material(`${n}.csv`, rows, "# A\n\nWords."), { title: "x" }) === null);
});
