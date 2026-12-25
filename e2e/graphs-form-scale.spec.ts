import { test } from "@playwright/test";
import { formOf } from "../lib/graphs/forms/all";
import { standing } from "../lib/graphs/forms/steps";
import { fill } from "../components/graphs/draw/text";
import { Graph } from "../components/graphs/draw/scene";
import { recounted } from "../lib/graphs/recount";
import { type Checked } from "../components/graphs/draw";
import * as Z from "./fixtures/graphs/cases/zc-data";
import { drawn, edited, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** The form `scale`: answers on a scale to several statements, as words, codes, counts, shares and long tables, and the tables that are nothing of the kind. */
test("the scale form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const form = formOf("scale")!,
    title = (g: Checked | null) => (g ? fill(g.recipe.title, g.recipe) : ""),
    G = (g: Checked) => new Graph(g.recipe, g.data!),
    names = (g: Checked) => g.data!.cols[0]!.levels!,
    counts = (g: Checked, n: string): number[] => {
      const q = G(g),
        i = names(g).indexOf(n);
      return (g.recipe.set!.steps as string[]).map((_, k) => q.val(`s${k + 1}`)[i]!);
    },
    make = async (d: [string, Z.Cell[][], string], told: { title: string; strong?: string[] }) => drawn("scale", await Z.of(...d), told);

  /* what an answer means */
  const up = (...w: string[]) => w.map((x) => standing(x)!.at).every((v, i, a) => !i || v > a[i - 1]!);
  is(
    "answers stand in their own order",
    up("Strongly disagree", "Disagree", "Slightly disagree", "Neither agree nor disagree", "Somewhat agree", "Agree", "Strongly agree") &&
      up("Very dissatisfied", "Dissatisfied", "Neutral", "Satisfied", "Very satisfied") &&
      up("Never", "Rarely", "Sometimes", "Often", "Always") &&
      up("Very poor", "Poor", "Fair", "Good", "Very good") &&
      up("1 - Strongly disagree", "2 - Disagree", "4 - Agree"),
  );
  is(
    "words that are no answer stand nowhere",
    ["N/A", "Prefer not to say", "Leeds", "Male", "", "The staff were good and the food was not bad at all"].every((x) => standing(x) === null),
  );

  /* a form's export */
  const form1 = await make(Z.form(), {
    title: "More than half did not trust it with their card details",
    strong: ["I trusted it with my card details"],
  });
  keeps("form", form1, { edit: { part: "s5", row: 3, to: 60 } });
  if (form1) {
    const rows = Z.form()[1],
      j = rows[0]!.findIndex((h) => String(h).includes("card details")),
      S = form1.recipe.set!.steps as string[];
    is(
      "form: each count is the file's own",
      JSON.stringify(counts(form1, "I trusted it with my card details")) ===
        JSON.stringify(S.map((w) => rows.slice(1).filter((r) => r[j] === w).length)),
    );
    is(
      "form: a statement is named by itself and not by the question over them all",
      names(form1).every((n) => !/How far/.test(n)),
    );
    is(
      "form: a blank is out of the share, and said",
      (form1.recipe.notes ?? []).some((n) => /out of those who did/.test(n)),
    );
  }
  /* finished counts, the agreeing end first */
  const counted = await make(Z.counted(), { title: "Only 25% have a parent who helps with homework", strong: ["My parents help me with it"] });
  keeps("counted", counted);
  if (counted) {
    is(
      "counted: the steps run from disagreeing to agreeing",
      (counted.recipe.set!.steps as string[])[0] === "Strongly disagree" && counts(counted, "My parents help me with it").join() === "21,34,20,19,6",
    );
    is(
      "counted: the statement that is a complaint is marked",
      JSON.stringify(counted.recipe.set!.bad) === JSON.stringify(["I get too much homework"]),
    );
    const b = recounted(edited(counted, { part: "s4", row: 3, to: 60 }));
    is("counted: an edited count changes the title's share", !title(b).includes("25%"), title(b));
  }
  /* shares alone */
  const shares = await make(Z.shares(), { title: "Only 26% were satisfied with the waiting time", strong: ["Waiting time"] });
  keeps("shares", shares);
  is("shares: one dash is one in a hundred", !!shares && /every 1%/.test(form.count(G(shares), false)), shares ? form.count(G(shares), false) : "");
  {
    const m = await Z.of(...Z.shares());
    is("shares: the same table turned round isn't offered again", m.tables.flatMap((t) => form.offers(t, m)).length === 1);
  }
  /* codes */
  const seven = await make(Z.seven(), { title: "Most staff disagreed that their pay was fair", strong: ["fair_pay"] });
  keeps("seven", seven, { edit: { part: "s7", row: 3, to: 60 } });
  is("seven: 4 is neither", seven?.recipe.set!.mid === 3);
  is(
    "seven: how the numbers are read is said",
    (seven?.recipe.notes ?? []).some((n) => /1 is read as strongly disagree and 7 as strongly agree/.test(n)),
    JSON.stringify(seven?.recipe.notes),
  );
  is(
    "seven: most, on the wrong side of the line, gives way",
    !/rested/.test(title(await make(Z.seven(), { title: "Most staff felt rested", strong: ["rested"] }))) &&
      /proud/.test(title(await make(Z.seven(), { title: "Most staff felt proud", strong: ["proud"] }))),
  );
  {
    const m = await Z.sheeted(),
      g = drawn("scale", m, { title: "Most students can't get hold of the books", strong: ["I can get hold of the books"] });
    keeps("sheeted", g, { edit: { part: "s5", row: g ? names(g).indexOf("I can get hold of the books") : 0, to: 60 } });
    is(
      "sheeted: the key names the statements, and 9 is no answer",
      !!g &&
        names(g).includes("Feedback comes back in time") &&
        (g.recipe.set!.steps as string[]).length === 5 &&
        (g.recipe.notes ?? []).some((n) => /9 as no answer/.test(n)),
      JSON.stringify(g?.recipe.notes),
    );
  }
  {
    const [f, rows] = Z.seven(),
      g = await make([f, rows, "# Why staff leave\n\n48 people scored five statements from 1 (strongly agree) to 7 (strongly disagree)."], {
        title: "Hardly anybody felt proud",
        strong: ["proud"],
      }),
      k = rows[0]!.indexOf("proud");
    is("seven: a scale that runs the other way is turned", !!g && counts(g, "Proud")[6] === rows.slice(1).filter((r) => r[k] === 1).length);
  }
  {
    const [f, rows] = Z.seven(),
      m = await Z.of(f, rows, "# Why staff leave\n\n48 people scored five statements from 1 to 7.");
    is(
      "seven: with no word for either end nothing is offered",
      m.tables.every((t) => !form.offers(t, m).length),
    );
  }
  /* a line for each answer, and no middle */
  const often = await make(Z.often(), { title: "Hardly anybody uses a thermometer", strong: ["Uses a thermometer"] });
  keeps("often", often, { edit: { part: "s4", row: 3, to: 60 } });
  is("often: there is no middle to straddle the line", often?.recipe.set!.mid === -1 && often.recipe.set!.cut === 2);
  /* steps down the side */
  const down = await make(
    [
      "visits.csv",
      [
        ["Answer", "Tea room", "Shop", "Garden"],
        ["Very poor", 3, 1, 0],
        ["Poor", 14, 6, 2],
        ["Fair", 20, 18, 5],
        ["Good", 9, 21, 30],
        ["Very good", 4, 4, 13],
      ],
      "# What visitors thought\n\n50 visitors rated each part. The garden did best.",
    ],
    { title: "86% thought the garden was good or very good", strong: ["Garden"] },
  );
  keeps("down", down);
  is("down: a column is a statement", !!down && names(down)[0] === "Garden" && counts(down, "Shop").join() === "1,6,18,21,4");
  /* claims */
  const A5 = ["1 - Strongly disagree", "2 - Disagree", "3 - Neutral", "4 - Agree", "5 - Strongly agree"],
    sheet5: [string, (string | number)[][], string] = [
      "module.csv",
      [
        ["Name", "Lectures were clear", "Marking was fair", "The room was warm enough"],
        ...Array.from({ length: 33 }, (_, i) => [`P${i + 1}`, A5[2 + (i % 3)]!, A5[1 + (i % 4)]!, A5[i % 3]!]),
      ],
      "# Module feedback\n\n33 people answered.",
    ],
    coded5 = await make(sheet5, { title: "Two thirds disagreed that the room was warm enough", strong: ["The room was warm enough"] });
  keeps("module", coded5);
  is(
    "module: a code in front of an answer isn't part of it",
    coded5?.recipe.set!.middle === "neutral" && (coded5?.recipe.set!.steps as string[])[4] === "Strongly agree",
  );
  is(
    "module: every answer is counted",
    !!coded5 && [0, 1, 2].every((i) => [1, 2, 3, 4, 5].reduce((a, k) => a + (G(coded5).val(`s${k}`)[i] ?? 0), 0) === 33),
  );
  const halls: [string, (string | number)[][], string] = [
      "halls.csv",
      [["ref", "B1", "B2", "B3"], ...Array.from({ length: 30 }, (_, i) => [i + 1, 1 + (i % 5), 1 + (i % 4), 4 + (i % 2)])],
      "# Living in halls\n\n30 students answered. 1 = strongly agree, 5 = strongly disagree.\n\nB1: I feel safe in my room\nB2: The kitchen is clean\nB3: Repairs are done within a week\n\nNobody was happy with the repairs.",
    ],
    hall = await make(halls, { title: "Nobody said repairs were done within a week", strong: ["Repairs are done within a week"] });
  keeps("halls", hall, { edit: { part: "s5", row: 2, to: 60 } });
  is("halls: a statement with only two kinds of answer is still one of the set", !!hall && hall.data!.cols[0]!.levels!.length === 3);
  is(
    "most has to be most",
    !/^Most/.test(title(await make(Z.counted(), { title: "Most pupils think homework helps them learn", strong: ["Homework helps me learn"] }))),
    title(await make(Z.counted(), { title: "Most pupils think homework helps them learn", strong: ["Homework helps me learn"] })),
  );
  is(
    "the lowest has to be the lowest",
    !/lowest/.test(title(await make(Z.counted(), { title: "Understanding what to do scored lowest", strong: ["I understand what to do"] }))),
  );
  /* tables of nothing of the kind */
  const none: Record<string, (string | number)[][]> = {
    shops: [
      ["Shop", "Good", "Sold"],
      ["A", 3, 40],
      ["B", 4, 31],
      ["C", 5, 22],
    ],
    people: [
      ["id", "year", "sex", "town"],
      ...Array.from({ length: 20 }, (_, i) => [i + 1, 1 + (i % 3), i % 2 ? "Male" : "Female", ["Leeds", "Hull", "York"][i % 3]!]),
    ],
    one: [["id", "answer"], ...Array.from({ length: 20 }, (_, i) => [i + 1, ["Agree", "Disagree", "Neutral"][i % 3]!])],
    dice: [["throw", "die1", "die2"], ...Array.from({ length: 30 }, (_, i) => [i + 1, 1 + (i % 6), 1 + ((i * 5) % 6)])],
  };
  for (const [n, rows] of Object.entries(none)) {
    const m = await material(`${n}.csv`, rows, "# A\n\nWords about it.");
    is(
      `${n}: no scale is offered`,
      m.tables.every((t) => !form.offers(t, m).length),
      JSON.stringify(m.tables.flatMap((t) => form.offers(t, m))),
    );
  }
});
