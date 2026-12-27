import { test } from "@playwright/test";
import { LIST } from "../lib/graphs/forms/all";
import { paperOf } from "../lib/graphs/paper";
import { type Copied } from "../lib/graphs/plan";
import { got, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import { type Checked } from "../components/graphs/draw";
import { Graph } from "../components/graphs/draw/scene";

/** Two groups piled up from one line: alike, and a jump beside a line. All of these tables are made up. */
test("the piles form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    bell = (m: number, s: number) => m + s * (rnd() + rnd() + rnd() + rnd() + rnd() + rnd() - 3) * 1.41;
  const cell = (s: string | number) => {
    const t = String(s),
      n = t.replace(/[%£,]/g, "");
    return { v: Number(n), dp: (n.split(".")[1] ?? "").length, text: t };
  };
  const plan = (o: Partial<Copied> & { title: string; measure: string }, rows: [string, string | number][]): Copied =>
    ({
      kind: "dots",
      rowIs: "",
      rowsAre: "",
      strong: [],
      across: [],
      rows: rows.map(([name, v]) => ({ name, cells: [cell(v)] })),
      from: { kind: "typed" },
      ...o,
    }) as Copied;
  const from = (p: Copied, m: Awaited<ReturnType<typeof material>>): Checked | null =>
    got(LIST.find((f) => f.id === "piles")!.fromCopied!(p, paperOf(m).paper));
  const avg = (v: number[]) => v.reduce((a, x) => a + x, 0) / v.length,
    pics: Record<string, Checked> = {},
    keep = (id: string, g: Checked | null, o: Parameters<typeof keeps>[2] = {}) => {
      if (g) pics[id] = g;
      keeps(id, g, o);
    };
  const words = (g: Checked | null) => (g ? JSON.stringify(LIST.find((f) => f.id === "piles")!.speak(new Graph(g.recipe, g.data!))) : ""),
    told = (g: Checked | null) => g?.recipe.set?.told === true;

  {
    // Music: slips on a page, with and without a metronome. The write-up ran a test.
    const A = Array.from({ length: 48 }, () => Math.max(0, Math.round(bell(9, 3)))),
      B = Array.from({ length: 48 }, () => Math.max(0, Math.round(bell(9.2, 3)))),
      rows = [...A.map((v) => ["Metronome", v]), ...B.map((v) => ["No metronome", v])].map((r, i) => [i + 1, ...r]);
    const m = await material(
      "slips.csv",
      [["Take", "Practice", "Slips"], ...rows],
      `# Metronome\n\nTakes practised with a metronome had ${avg(A).toFixed(1)} slips on average and the rest ${avg(B).toFixed(1)}. A t test found no significant difference (p = .61).\n`,
    );
    const g = from(
      plan({ title: "Practising with a metronome made no difference to slips", measure: "Slips in a take" }, [
        ["Metronome", avg(A).toFixed(1)],
        ["No metronome", avg(B).toFixed(1)],
      ]),
      m,
    );
    keep("slips", g, { spare: ["edit"] /* no number in the title */ });
    is("slips: the words of a test bring the sentence", told(g));
    is("slips: every take is a dot", g?.data?.rows === 96);
    is("slips: what both have is counted", /\d\d% of the two groups/.test(words(g)));
  }
  {
    // Languages: the same finding with no test anywhere, one group twice the other, blanks and an "about".
    const A = Array.from({ length: 74 }, () => Math.round(bell(41, 9) * 10) / 10),
      B = Array.from({ length: 160 }, () => Math.round(bell(41.5, 9) * 10) / 10),
      rows: (string | number)[][] = [...A.map((v) => ["Evening", v]), ...B.map((v) => ["Daytime", v])].map((r, i) => [`L${i + 1}`, ...r]);
    rows.push(["L900", "Daytime", ""], ["L901", "Evening", "absent"]);
    const m = await material(
      "words.csv",
      [["Learner", "Class", "Words learned"], ...rows],
      `# Classes\n\nEvening learners picked up ${avg(A).toFixed(2)} words and daytime learners ${avg(B).toFixed(2)}, which is much the same.\n`,
    );
    const g = from(
      plan({ title: "Evening learners picked up as many words as daytime ones", measure: "Words learned (mean)" }, [
        ["Evening", avg(A).toFixed(2)],
        ["Daytime", avg(B).toFixed(2)],
      ]),
      m,
    );
    is("words: a title that says it another way", g === null || !told(g));
    const h = from(
      plan({ title: "Class time made little difference to words learned", measure: "Words learned (mean)" }, [
        ["Evening", avg(A).toFixed(2)],
        ["Daytime", avg(B).toFixed(2)],
      ]),
      m,
    );
    is("words: no word on a test, so the engine's own line on chance keeps its place", h === null);
    const m2 = await material(
        "words.csv",
        [["Learner", "Class", "Words learned"], ...rows],
        `# Classes\n\nThere were 234 learners in two classes. Evening learners picked up ${avg(A).toFixed(2)} words and daytime learners ${avg(B).toFixed(2)}, t(232) = 0.4, p = 0.68.\n`,
      ),
      t2 = (tested: string) =>
        from(
          plan({ title: "Class time made little difference to words learned", measure: "Words learned (mean)", tested }, [
            ["Evening", avg(A).toFixed(2)],
            ["Daytime", avg(B).toFixed(2)],
          ]),
          m2,
        ),
      h2 = t2("234 learners, p = 0.68");
    keep("words", h2, { spare: ["edit"] });
    is("words: with a test it says so, and the p-value stays", told(h2) && h2!.recipe.tested === "234 learners, p = 0.68", h2?.recipe.tested);
    const h3 = t2("Two classes; the gap could be chance");
    is(
      "words: chance is said once, on the picture, and the rest stays",
      told(h3) &&
        !/chance/.test(h3!.recipe.tested ?? "") &&
        /Two classes/.test(h3!.recipe.tested ?? "") &&
        !!h3!.recipe.notes?.some((n) => /could be chance/.test(n)),
      `${h3?.recipe.tested} / ${h3?.recipe.notes}`,
    );
    const twice = await material(
      "words.csv",
      [
        ["Learner", "Class", "Words learned"],
        ...Array.from({ length: 60 }, (_, i) => [
          [`L${i + 1}`, "Evening", A[i]!],
          [`L${i + 1}`, "Daytime", B[i]!],
        ]).flat(),
      ],
      `# Classes\n\nSixty learners took both. Evening ${avg(A.slice(0, 60)).toFixed(2)} words, daytime ${avg(B.slice(0, 60)).toFixed(2)}, p = 0.68.\n`,
    );
    is(
      "words: the same learners in both are left to a picture of each one",
      from(
        plan({ title: "Class time made little difference to words learned", measure: "Words learned (mean)" }, [
          ["Evening", avg(A.slice(0, 60)).toFixed(2)],
          ["Daytime", avg(B.slice(0, 60)).toFixed(2)],
        ]),
        twice,
      ) === null,
    );
  }
  {
    // Geology: the title says no difference and the numbers do not.
    const A = Array.from({ length: 60 }, () => Math.round(bell(30, 5))),
      B = Array.from({ length: 60 }, () => Math.round(bell(36, 5))),
      m = await material(
        "pebbles.csv",
        [["Pebble", "Reach", "Length mm"], ...[...A.map((v) => ["Upper", v]), ...B.map((v) => ["Lower", v])].map((r, i) => [i + 1, ...r])],
        "# Pebbles\n\nTwo reaches of a stream.\n",
      );
    is(
      "pebbles: two groups that stand apart are not drawn as alike",
      from(
        plan({ title: "The reach made no difference to pebble length", measure: "Pebble length", unit: "mm" }, [
          ["Upper", avg(A).toFixed(1)],
          ["Lower", avg(B).toFixed(1)],
        ]),
        m,
      ) === null,
    );
  }
  {
    // Sport: finish times pile up just inside the hour once there were pacers. The jump is under the line.
    const A = Array.from({ length: 300 }, () => Math.round(bell(62, 8) * 10) / 10),
      B = Array.from({ length: 240 }, () => {
        const v = bell(62, 8);
        return Math.round((v > 60 && v < 64.5 && rnd() < 0.75 ? 60 - 0.1 - rnd() * 1.8 : v) * 10) / 10;
      }),
      m = await material(
        "tenk.csv",
        [
          ["Runner", "Year", "Finish time (min)"],
          ...[...A.map((v) => ["No pacers", v]), ...B.map((v) => ["Pacers", v])].map((r, i) => [i + 1, ...r]),
        ],
        `# 10K\n\nThe average time was ${avg(A).toFixed(1)} min without pacers and ${avg(B).toFixed(1)} min with them. Pacers ran at 60 min.\n`,
      );
    const g = from(
      plan(
        {
          title: `Pacers cut the average 10K to ${avg(B).toFixed(1)} minutes`,
          measure: "Average finish time",
          unit: "min",
          strong: ["Pacers"],
          limit: { v: 60, text: "60", name: "Pacers' time", on: "values" },
        } as never,
        [
          ["No pacers", avg(A).toFixed(1)],
          ["Pacers", avg(B).toFixed(1)],
        ],
      ),
      m,
    );
    keep("tenk", g);
    is("tenk: the jump is on the near side of the line", / to 60 min/.test(words(g)), words(g));
  }
  {
    // Tax: earnings kept just under a limit, in pounds, typed by hand.
    const A = Array.from({ length: 180 }, () => Math.round(Math.max(20, bell(150, 45)))),
      B = Array.from({ length: 200 }, () => {
        const v = bell(158, 45);
        return Math.round(v > 150 && v < 195 && rnd() < 0.6 ? 150 - rnd() * 9 : Math.max(20, v));
      }),
      m = await material(
        "shifts.csv",
        [
          ["Week", "Rule", "Pay"],
          ...[...A.map((v) => ["Before the rule", `£${v}`]), ...B.map((v) => ["Under the rule", `£${v}`])].map((r, i) => [i + 1, ...r]),
        ],
        `# Weekly pay\n\nPay averaged £${avg(A).toFixed(2)} before the rule and £${avg(B).toFixed(2)} under it. Benefits stop at £150 a week.\n`,
      );
    const g = from(
      plan(
        {
          title: "Weekly pay bunched under £150 once benefits stopped there",
          measure: "Weekly pay",
          unit: "£",
          limit: { v: 150, text: "£150", name: "Benefits stop", on: "values" },
        } as never,
        [
          ["Before the rule", avg(A).toFixed(2)],
          ["Under the rule", avg(B).toFixed(2)],
        ],
      ),
      m,
    );
    keep("pay", g, { spare: ["edit"] /* £150 is the rule's, not the records' */ });
    is(
      "pay: a line that nothing jumps at gives nothing",
      from(
        plan(
          {
            title: "Weekly pay hardly moved",
            measure: "Weekly pay",
            unit: "£",
            limit: { v: 60, text: "£60", name: "Travel paid", on: "values" },
          } as never,
          [
            ["Before the rule", avg(A).toFixed(2)],
            ["Under the rule", avg(B).toFixed(2)],
          ],
        ),
        m,
      )?.recipe.set?.as !== "burst",
    );
  }
  {
    // Post: a title that was refused, no limit given, and a write-up that keeps coming back to 5 kg.
    const A = Array.from({ length: 260 }, () => Math.round(Math.max(0.2, bell(4.6, 1.8)) * 100) / 100),
      B = Array.from({ length: 240 }, () => {
        const v = bell(4.6, 1.8);
        return Math.round((v > 5 && v < 6.6 && rnd() < 0.7 ? 5 - rnd() * 0.45 : Math.max(0.2, v)) * 100) / 100;
      }),
      rows = [...A.map((v) => ["Old prices", v]), ...B.map((v) => ["New prices", v])].map((r, i) => [i + 1, ...r]);
    const text = (line: string) =>
        `# Parcels\n\nParcels weighed ${avg(A).toFixed(2)} kg on average at the old prices and ${avg(B).toFixed(2)} kg at the new ones. ${line}\n`,
      p = plan({ title: "", measure: "Parcel weight", unit: "kg" }, [
        ["Old prices", avg(A).toFixed(2)],
        ["New prices", avg(B).toFixed(2)],
      ]),
      head = ["Parcel", "Prices", "Weight (kg)"];
    const g = from(
      p,
      await material(
        "parcels.csv",
        [head, ...rows],
        text("Under the new prices anything over 5 kg costs more. Several people repacked to get under 5 kg."),
      ),
    );
    keep("parcels", g, { edit: { part: "v", row: 260 + B.findIndex((v) => v > 4.6 && v < 5), to: 2 } });
    is("parcels: the line is the one the write-up comes back to", g?.recipe.set?.line === 5, JSON.stringify(g?.recipe.set));
    is(
      "parcels: a title of its own says the jump",
      /went from \d+ to \d+/.test(words(g) + (g ? LIST.find((f) => f.id === "piles")!.own(new Graph(g.recipe, g.data!)) : "")),
    );
    is(
      "parcels: with no line in the words, none is looked for",
      from(p, await material("parcels.csv", [head, ...rows], text("Prices changed in June."))) === null,
    );
  }
  {
    // Catering: ratings out of five, where one side has the whole scale and the other three steps.
    const many = (n: number[]) => n.flatMap((k, i) => Array.from({ length: k }, () => i + 1)),
      A = many([2, 4, 11, 17, 12]),
      B = many([0, 3, 13, 19, 9]),
      m = await material(
        "soup.csv",
        [
          ["Taster", "Salt", "Score (1 to 5)"],
          ...[...A.map((v) => ["Usual salt", v]), ...B.map((v) => ["Less salt", v])].map((r, i) => [`T${i + 1}`, ...r]),
        ],
        `# Soup\n\nUsual salt scored ${avg(A).toFixed(2)} and less salt ${avg(B).toFixed(2)}. The difference was not significant.\n`,
      );
    const g = from(
      plan({ title: "Tasters did not notice less salt in the soup", measure: "Score, 1 to 5" }, [
        ["Usual salt", avg(A).toFixed(2)],
        ["Less salt", avg(B).toFixed(2)],
      ]),
      m,
    );
    is('soup: "did not notice less" says it too', !!g);
    keep(
      "soup",
      from(
        plan({ title: "Less salt made no difference to the soup's score", measure: "Score, 1 to 5" }, [
          ["Usual salt", avg(A).toFixed(2)],
          ["Less salt", avg(B).toFixed(2)],
        ]),
        m,
      ),
      { spare: ["edit"] },
    );
  }
  {
    // Botany: medians, decimals under one, and eleven leaves in a group is too few.
    const A = Array.from({ length: 40 }, () => Math.round(bell(0.42, 0.06) * 1000) / 1000),
      B = Array.from({ length: 55 }, () => Math.round(bell(0.425, 0.06) * 1000) / 1000),
      mid = (v: number[]) => {
        const s = [...v].sort((a, b) => a - b),
          k = s.length >> 1;
        return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
      },
      make = (a: number[]) =>
        material(
          "leaves.csv",
          [["Leaf", "Side", "Thickness mm"], ...[...a.map((v) => ["Shaded", v]), ...B.map((v) => ["Sunny", v])].map((r, i) => [i + 1, ...r])],
          `# Leaves\n\nMedian thickness was ${mid(a).toFixed(3)} mm in shade and ${mid(B).toFixed(3)} mm in sun, no significant difference.\n`,
        );
    const p = (a: number[]) =>
        plan({ title: "Shade made no difference to leaf thickness", measure: "Median thickness", unit: "mm" }, [
          ["Shaded", mid(a).toFixed(3)],
          ["Sunny", mid(B).toFixed(3)],
        ]),
      g = from(p(A), await make(A));
    keep("leaves", g, { spare: ["edit"] });
    is("leaves: a median is said to be one", /median/.test(words(g)) || /average/.test(words(g)), words(g));
    const few = A.slice(0, 11);
    is("leaves: eleven are too few to pile up", from(p(few), await make(few)) === null);
  }
});
