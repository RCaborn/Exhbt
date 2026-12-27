import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { is } from "./graphs";
import { ask, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/** Round 32: "7" of "1,579" is a count or a percentage, and the write-up says which. Every project here is made up. */
test("Round 32: '7' of '1,579' is a count or a percentage, and the write-up says which", async () => {
  const texts = (s: string): string => [...s.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, " ")).join(" | "),
    shares = async (text: string, measure: string, rows: [string, string, string][], title: string, across = ["Part", "Whole"]): Promise<string> => {
      const r = await ask(await wrote(text), { kind: "shares", measure, across, rows, title, finding: title });
      return r.g ? texts(figure(r.g, [720], { id: "t" }).drawings[0]!.svg) : `refused: ${r.cant ?? ""}`;
    };

  /* 1. Counts beside wholes above a thousand, under a scale that speaks of per cent. */
  const PARISH = `# Baptisms in Lent

In 1600 to 1669 Lent held 7 of 613 baptisms, 1.1%. In 1670 to 1799 it held 99 of 1,579, or 6.3%.

| Period | Lent | All baptisms |
| --- | --- | --- |
| 1600-1669 | 7 | 613 |
| 1670-1799 | 99 | 1,579 |
`,
    parish = await shares(
      PARISH,
      "Share of all baptisms held in Lent, %, by period",
      [
        ["1600-1669", "7", "613"],
        ["1670-1799", "99", "1,579"],
      ],
      "Baptisms in Lent rose from 1% to 6%",
    );
  is("seven of 613 are 1%", /(^|\D)1%/.test(parish) && /(^|\D)6%/.test(parish) && !/7%|99%/.test(parish), parish);
  is("and the counts stand beside them", /7 of 613/.test(parish) && /99 of 1,579/.test(parish), parish);

  /* 2. The opposite: percentages without their sign, beside how many were asked. */
  const WARD = `# Confidence on the ward

Of 120 nurses 37% felt confident, and of 130 doctors 52% did.

| Group | Felt confident | Asked |
| --- | --- | --- |
| Nurses | 37 | 120 |
| Doctors | 52 | 130 |
`,
    ROWS: [string, string, string][] = [
      ["Nurses", "37", "120"],
      ["Doctors", "52", "130"],
    ];
  for (const [name, measure] of [
    ["with", "Share who felt confident, %"],
    ["without", "People who felt confident"],
  ] as const) {
    const ward = await shares(WARD, measure, ROWS, "Doctors felt more confident than nurses, 52% against 37%");
    is(`37 stays 37%, ${name} a sign on the scale`, /37%/.test(ward) && /52%/.test(ward) && !/31%|40%/.test(ward), ward);
  }

  /* 3. No percentage in the write-up: the heading says it, and else they are counts. */
  const bare = (head: string): string => `# Confidence on the ward

We asked nurses and doctors whether they felt confident.

| Group | ${head} | Asked |
| --- | --- | --- |
| Nurses | 37 | 120 |
| Doctors | 52 | 130 |
`,
    headed = await shares(bare("Felt confident (%)"), "Share who felt confident, %", ROWS, "Doctors felt more confident than nurses"),
    counted = await shares(bare("Felt confident"), "Share who felt confident, %", ROWS, "Doctors felt more confident than nurses");
  is("a heading of per cent", /37%/.test(headed) && !/31%/.test(headed), headed);
  is("no word of per cent: counts", /31%/.test(counted) && /40%/.test(counted) && !/37%/.test(counted), counted);

  /* 4. A number larger than its whole can't be a count of it. */
  const small = await shares(
    "# Two classes\n\nIn class A 63% passed and in class B 48% did; 24 and 31 pupils sat the test.\n",
    "Pupils who passed, %",
    [
      ["Class A", "63", "24"],
      ["Class B", "48", "31"],
    ],
    "Class A passed more often, 63% against 48%",
  );
  is("63 of 24 is 63%", /63%/.test(small) && /48%/.test(small), small);
  /* 5. Less than one in a hundred is something, and is printed so. */
  const rare = await shares(
    "# Faulty valves\n\nOf 1,250 valves from plant A 4 were faulty, and of 980 from plant B 51.\n",
    "Valves that were faulty",
    [
      ["Plant A", "4", "1,250"],
      ["Plant B", "51", "980"],
    ],
    "Plant B made far more faulty valves",
  );
  is("four of 1,250 are under 1%, not none", /under 1%/.test(rare) && /4 of 1,250/.test(rare) && !/(^|\D)0%/.test(rare), rare);
  const wrong = await shares(
    PARISH,
    "Share of all baptisms held in Lent, by period",
    [
      ["1600-1669", "7", "613"],
      ["1670-1799", "99", "1,579"],
    ],
    "Baptisms in Lent rose from 2% to 6%",
  );
  is("a title with another number is still refused", /^refused/.test(wrong), wrong);
});
