import { test } from "@playwright/test";
import { askedGraph, candidates, chosen, sameLines, type EyeAnswer } from "../lib/graphs/eye";
import { figure } from "../components/graphs/draw/figure";
import { planOf } from "../lib/graphs/graph5";
import { measured } from "../lib/graphs/measure";
import { is } from "./graphs";
import { ask, plan, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/** Round 31: money said in the middle of a scale's name, one line as a share of the other, and a second drawing of the same readings that is no fuller. Every project here is made up. */
test("round 31: money said in the middle of a scale's name, one line as a share of the other, and a second drawing of the same readings that is no fuller", async () => {
  /* 1. A unit in the middle of a scale's name. */
  is("a pound sign on its own", measured("Cumulative £ by project week: planned value (PV), earned value (EV)").unit === "£");
  is("pounds in words", measured("Cumulative value in pounds at the end of each week, by line").unit === "£");
  is("a time said in the middle", measured("Mean response time in ms for correct trials").unit === "ms");
  is("a price that is part of a name is no unit", measured("£20 vouchers used each week").unit === undefined);
  is("pounds of weight are no money", measured("Weight in pounds lifted by each group").unit !== "£");
  is("one letter is a name", measured("Marks in A and in B").unit === undefined);
  is("a word that is no unit", measured("Visits in May by gate").unit === undefined);
  is("a unit at the end is read as before", measured("Time above 60 °C, minutes").unit === "min");

  /* 2. How far behind, and how much of the plan is done. */
  const WEEKS = [
      [1, 4000, 3900, 4100],
      [2, 9000, 8200, 8900],
      [3, 16000, 13100, 15000],
      [4, 25000, 20000, 23400],
    ],
    REPORT = `# A shop refit, week by week

${[
  "| Week | Planned value | Earned value | Actual cost |",
  "| --- | --- | --- | --- |",
  ...WEEKS.map(
    (w) =>
      `| ${w[0]} | £${w
        .slice(1)
        .map((v) => v.toLocaleString("en-GB"))
        .join(" | £")} |`,
  ),
].join("\n")}

By week 4 the work done was worth £20,000 against £25,000 planned, so the job was £5,000 behind and 80% of the planned work was done. Actual cost was £23,400. 80% of visitors liked the new counter.
`,
    SHOP = {
      kind: "lines" as const,
      measure: "Cumulative £ by project week",
      acrossName: "Project week",
      across: WEEKS.map((w) => String(w[0])),
      rows: ["Planned value", "Earned value", "Actual cost"].map((name, k): [string, ...string[]] => [
        name,
        ...WEEKS.map((w) => w[k + 1]!.toLocaleString("en-GB")),
      ]),
      strong: ["Planned value", "Earned value"],
    },
    shop = async (title: string) => ask(await wrote(REPORT), { ...SHOP, title, finding: title }),
    svg = (g: NonNullable<Awaited<ReturnType<typeof shop>>["g"]>, w: number): string => figure(g, [w], { id: "t" }).drawings[0]!.svg,
    texts = (s: string): string => [...s.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, " ")).join(" | ");
  const behind = await shop("By week 4 the refit was £5,000 behind plan");
  is("drawn", !!behind.g, behind.cant ?? "");
  for (const w of [720, 340])
    is(`the gap stands on it at ${w}`, !!behind.g && /£5,000/.test(texts(svg(behind.g, w))), behind.g ? texts(svg(behind.g, w)) : "");
  is("amounts carry their sign", !!behind.g && /£25,000/.test(texts(svg(behind.g, 720))));
  const done = await shop("The refit had 80% of planned work done by week 4");
  for (const w of [720, 340])
    is(
      `the share stands on it at ${w}`,
      !!done.g && /80% of planned value/.test(texts(svg(done.g, w)).replace(/ \| /g, " ")),
      done.g ? texts(svg(done.g, w)) : (done.cant ?? ""),
    );
  const other = await shop("80% of visitors liked the counter by week 4");
  is(
    "a share of something else is never put on the lines",
    !other.g || !/80%/.test(texts(svg(other.g, 720))),
    other.g ? texts(svg(other.g, 720)) : "",
  );

  /* 3. Two drawings of the same readings: Haiku's own pick. One that shows more of them goes first. */
  const HOURS = [0, 2, 4, 6, 8, 10],
    CULTURE: [string, number[]][] = [
      ["Plain broth", [0.05, 0.11, 0.3, 0.71, 1.12, 1.31]],
      ["Salt broth", [0.05, 0.07, 0.12, 0.24, 0.41, 0.6]],
    ],
    FILE = [
      "broth,flask,hours,od600",
      ...CULTURE.flatMap(([b, v]) => [1, 2, 3].flatMap((f) => HOURS.map((h, i) => `${b},${f},${h},${(v[i]! + (f - 2) * 0.02).toFixed(2)}`))),
    ].join("\n"),
    TEXT = `# Yeast in salt broth

I grew yeast in plain and in salt broth, three flasks each, and read the cloudiness (OD600) every two hours.

After 10 hours plain broth had reached 1.31 on average and salt broth 0.60.
`,
    enc = (s: string) => new TextEncoder().encode(s),
    { paper } = await planOf([
      { name: "report.md", bytes: enc(TEXT) },
      { name: "growth.csv", bytes: enc(FILE) },
    ]),
    both = async (some: Parameters<typeof plan>[0]) => {
      const p = plan({
        measure: "Cloudiness (OD600), average of three flasks",
        strong: ["Salt broth"],
        title: "After 10 hours plain broth had reached 1.31, salt broth 0.60",
        finding: "After 10 hours plain broth had reached 1.31 on average and salt broth 0.60.",
        proof: "The average at 10 hours in each broth, and how each got there.",
        ...some,
      });
      return candidates(paper.m, paper, p, await askedGraph(paper.m, paper, p));
    },
    look = (list: Awaited<ReturnType<typeof both>>, best: string): string => {
      const pictures: EyeAnswer["pictures"] = list.map((c) => ({ letter: c.letter, told: "Both broths, hour by hour.", shows: "yes", untrue: [] })),
        took = chosen(list, { pictures, best, why: "It shows both." });
      return "g" in took ? list.find((c) => c.letter === took.letter)!.from : "none";
    };
  const list = await both({
      kind: "lines",
      file: { table: "growth.csv", x: "hours", y: "od600", by: "broth", how: "average" },
      acrossName: "Hours",
      also: ["O1"],
    }),
    own = list[0]!;
  is("the plan's own draws every reading", own.from === "asked" && own.g.data?.rows === 36, String(own.g.data?.rows));
  const older = (rows: number, form: string, set: Record<string, unknown>): typeof own.g => ({
    ...own.g,
    recipe: { ...own.g.recipe, form: form as never, set: set as never },
    data: { ...own.g.data!, rows },
  });
  is(
    "lines over the same readings show nothing more",
    sameLines(older(36, "curve", { kind: "line" }), own.g) && sameLines(older(36, "time", {}), own.g),
  );
  is("over more readings they do", !sameLines(older(120, "curve", { kind: "line" }), own.g));
  is("and so does a fitted curve", !sameLines(older(36, "curve", { kind: "fitted" }), own.g));
  // So Haiku's own pick opens. Nothing is drawn in the choice, so the older drawing can be stood in for.
  const pair: typeof list = [own, { letter: "B", from: "special", g: older(36, "curve", { kind: "line" }) }];
  is("of two drawings of the same readings Haiku's pick opens", look(pair, "A") === "asked" && look(pair, "B") === "special");
});
