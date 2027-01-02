import { test } from "@playwright/test";
import { isLimit, limitApart } from "../lib/graphs/ceiling";
import { go, type Row } from "./fixtures/graphs/cases/r14-g-kit";
import { is } from "./graphs";

/** A limit among the rows is a line across the picture, and never the finding. */
test("a limit among the rows is a line across the picture, and never the finding", async () => {
  const T: [string, string, Row[], string, string][] = [
    [
      "The workshop was louder than the legal limit",
      "Noise level, dB",
      [
        ["Workshop at noon", 91],
        ["Legal limit", 85],
      ],
      "Workshop at noon",
      "At noon the workshop measured 91 dB. The legal limit is 85 dB.",
    ],
    [
      "The lasagne held more salt than the daily target",
      "Salt, g",
      [
        ["Lasagne", 7.1],
        ["Curry", 5.2],
        ["Daily target", 6],
      ],
      "Lasagne",
      "The lasagne had 7.1 g of salt and the curry 5.2 g. The daily target is 6 g.",
    ],
    [
      "The school\u2019s absence rate went above the national average",
      "Absence, % of sessions",
      [
        ["Our school", 9.4],
        ["National average", 7.1],
      ],
      "Our school",
      "Our school had an absence rate of 9.4%. The national average was 7.1%.",
    ],
    [
      "Ticket sales passed last year\u2019s figure",
      "Tickets sold",
      [
        ["Last year", 410],
        ["This year", 532],
      ],
      "This year",
      "We sold 532 tickets this year. Last year we sold 410.",
    ],
    [
      "The well held twice the recommended nitrate",
      "Nitrate, mg/L",
      [
        ["Well", 101],
        ["Recommended maximum", 50],
      ],
      "Well",
      "The well had 101 mg/L of nitrate. The recommended maximum is 50 mg/L.",
    ],
  ];
  for (const [title, measure, rows, dark, say] of T) {
    const { d, g } = await go({ title, measure, rows, strong: [String(rows.at(-1)![0])] }, { say: `${title}. ${say}` });
    is(`a line: ${title}`, g?.recipe.guide?.kind === "level", d.show, g?.recipe.form);
    is(
      `the measured one is left: ${title}`,
      !!g && !JSON.stringify(g.data?.cols.map((c) => c.levels)).includes(String(rows.find((r) => isLimit(String(r[0]), title))![0])),
    );
    is(`it is the finding: ${title}`, !g?.recipe.strong || g.recipe.strong === dark, g?.recipe.strong);
  }
  const NOT: [string, string][] = [
    ["Homes without a limit", "Homes without a limit used more"],
    ["Shots on target", "More shots went wide than on target"],
    ["After the new limit", "Speeds fell after the new limit"],
    ["National average", "Pay in the north was the lowest of the regions"],
    ["Last year", "Rain fell on more days this spring than in any other season"],
    ["Limited edition", "Limited editions sold out first"],
    ["Target shooters", "Target shooters had the steadiest hands"],
  ];
  for (const [n, t] of NOT) is(`no limit: ${n}`, !isLimit(n, t));
  const cell = (v: number) => ({ v, dp: 0, text: String(v) }),
    base = {
      kind: "dots" as const,
      measure: "Speed, mph",
      across: [{ name: "Speed" }],
      rowIs: "road",
      rowsAre: "roads",
      strong: [],
      leftOut: [],
      from: {} as never,
    };
  is(
    "two limits are two things to compare",
    limitApart({
      ...base,
      title: "The new limit is lower than the old",
      rows: [
        { name: "Old speed limit", cells: [cell(40)] },
        { name: "Speed limit", cells: [cell(30)] },
        { name: "Legal limit", cells: [cell(20)] },
      ],
    }).rows.length === 3,
  );
});
