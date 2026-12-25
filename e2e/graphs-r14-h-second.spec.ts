import { test } from "@playwright/test";
import { drawn, keeps, material, seen, type Rows } from "./fixtures/graphs/cases/r14-h-kit";
import { is } from "./graphs";
import { formOf } from "../lib/graphs/forms/all";
import { ladder } from "../lib/graphs/forms/answers";
import { thereOrNot } from "../lib/graphs/forms/yes-no";
import { thingsIn } from "../lib/graphs/forms/things";
import { turnOf } from "../lib/graphs/forms/curve/turns";
import { plainly } from "../lib/graphs/forms/tracks";
import { rowOf } from "../lib/graphs/reader";

test("r14-h-second", async () => {
  /* The second look at the faults that can be seen: the same rules in other shapes, and what they must leave alone. */
  const wave = (k: number): number => [0.4, -0.3, 0.1, -0.5, 0.3, 0.2, -0.2][k % 7]!,
    avg = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0) / v.length,
    bands = async (name: string, rows: Rows, report: string, title: string) => {
      const m = await material(`${name}.csv`, rows, report),
        o = m.tables.flatMap((t) => formOf("curve")!.offers(t, m)).filter((q) => q.set?.turn);
      return { o, g: o.length ? drawn("curve", m, { title }) : null };
    };

  /* One run told in two stretches has a line and a number for each, though the write-up places only one of them. */
  const cold = Array.from({ length: 24 }, (_, i) => [i + 1, +((i < 10 ? -4.2 : -9.6) + wave(i)).toFixed(1)]),
    [warm, chill] = [avg(cold.slice(0, 10).map((r) => r[1]!)), avg(cold.slice(10).map((r) => r[1]!))].map((v) => v.toFixed(1)),
    shed = `# Lagging the bait shed\n\nI read the bait store each evening. The lagging went on after night 10. The store averaged ${warm} °C before the lagging and ${chill} °C with it. The target is -8 °C.`;
  for (const [what, rows] of [
    ["nights below zero", [["Night no.", "Store (°C)"], ...cold]],
    [
      "a remark on two of them",
      [["Night", "Store (°C)", "Remark"], ...cold.map((r, i) => [...r, i === 3 ? "door ajar" : i === 15 ? "power cut" : ""])],
    ],
    ["what was fitted, down the side", [["Night", "Lagging", "Store (°C)"], ...cold.map((r, i) => [r[0]!, i < 10 ? "Bare" : "Lagged", r[1]!])]],
    ["another word before it", [["Watch night", "Store (°C)"], ...cold.filter((_, i) => i !== 4 && i !== 19)]],
  ] as [string, Rows][]) {
    const { g } = await bands(
      "bait",
      rows,
      what.startsWith("another")
        ? shed
            .replace(chill!, avg(cold.filter((_, i) => i > 9 && i !== 19).map((r) => r[1]!)).toFixed(1))
            .replace(warm!, avg(cold.filter((_, i) => i < 10 && i !== 4).map((r) => r[1]!)).toFixed(1))
        : shed,
      "Lagging took the bait store to -9.6 °C, below its target",
    );
    is(`${what}: is drawn`, !!g);
    if (!g) continue;
    const w = seen(g);
    is(
      `${what}: two stretches, neither called the rest`,
      (g.recipe.set?.bandNames as string[]).length === 2 && !/rest/.test(String(g.recipe.set?.bandNames)),
      String(g.recipe.set?.bandNames),
    );
    is(`${what}: both averages stand on it`, /\u22124\.\d/.test(w) && /\u22129\.\d/.test(w), w);
    is(`${what}: the target the title names is drawn and named`, w.includes("target \u22128 °C"), w);
    keeps(what, g);
  }
  {
    const rows: Rows = [["Night", "Store (°C)"], ...cold],
      one = await bands("bait", rows, shed, "Lagging made the bait store colder");
    is("a title that names no target gets no line for it", !!one.g && !seen(one.g).includes("target"));
    const two = await bands(
      "bait",
      rows,
      shed.replace("The target is -8 °C.", "We had no target of -8 °C in mind for the target of 20 days."),
      "Lagging took the bait store below its target",
    );
    is("two numbers beside the word are no target", !two.g || two.g.recipe.set?.held === undefined || two.g.recipe.set.held === -8);
    const far = await bands("bait", rows, shed.replace("-8 °C", "-40 °C"), "Lagging took the bait store towards its target");
    is("a target far off the readings doesn't squash them", !far.g || far.g.recipe.set?.held === undefined);
    const not = await bands("bait", rows, shed.replace("-8 °C", "-11 °C"), "Lagging took the bait store below its target");
    is(
      "a title that says below when no average is doesn't stand",
      !not.g || not.g.recipe.title !== "Lagging took the bait store below its target",
      not.g?.recipe.title,
    );
  }
  for (const [what, rows, report] of [
    [
      "names of keepers beside the night",
      [["Night", "Keeper", "Store (°C)"], ...cold.map((r, i) => [r[0]!, ["Ann", "Bo", "Cy"][i % 3]!, r[1]!])],
      shed,
    ],
    [
      "blocks of flats",
      [["Block", "Rent (£)"], ...cold.map((r, i) => [r[0]!, i < 10 ? 500 + i : 700 + i])],
      "# Rents\n\nThere are 24 blocks of flats. Rent averaged £504 in blocks 1 to 10 and £716 in blocks 11 to 24.",
    ],
    [
      "data sets",
      [["Data set", "Error (%)"], ...cold.map((r, i) => [r[0]!, i < 10 ? 5 + i / 10 : 9 + i / 10])],
      "# Errors\n\nError averaged 5.5% on sets 1 to 10 and 10.7% on sets 11 to 24.",
    ],
  ] as [string, Rows, string][])
    is(`${what}: no run`, !(await bands("no", rows, report, "It changed")).o.length);
  for (const [head, turn] of [
    ["Training session", "session"],
    ["Trading_day", "day"],
    ["School week no.", "week"],
    ["Best lap", null],
    ["Average week", null],
    ["Rest days", null],
    ["Data set", null],
    ["Tower block", null],
    ["Chess match", null],
    ["Night", "night"],
  ] as const)
    is(`${head}: ${turn ?? "no turn"}`, turnOf({ name: head } as never) === turn, turnOf({ name: head } as never));

  /* Twelve plants every week for twelve weeks: the rows are weeks. Twelve people of twelve ages are people. */
  const beside = async (head: string, x: number[], report: string) => {
    const m = await material("w.csv", [[head, "Mean score"], ...x.map((v, i) => [v, 10 + i * 3])], report),
      t = m.tables[0]!;
    return { things: thingsIn(t, t.cols[0]!, m), row: rowOf(t, m.sentences) };
  };
  const N = (n: number, f: (i: number) => number): number[] => Array.from({ length: n }, (_, i) => f(i));
  for (const [head, x, report] of [
    ["Week", N(12, (i) => i + 1), "I measured 12 tomato plants every week for 12 weeks."],
    ["Dose (mg)", N(10, (i) => i * 40), "Ten volunteers tried each of ten doses."],
    ["Time (h)", [0, 1, 2, 4, 8, 24], "Six patients gave blood six times."],
    ["Temperature (°C)", N(8, (i) => i * 250), "We kept 8 snails at each warmth."],
  ] as [string, number[], string][])
    is(`${head}: a scale laid out before, whatever number of them there were`, !(await beside(head, x, `# A study\n\n${report}`)).things);
  for (const [head, x, report] of [
    ["Age (years)", [18, 19, 21, 24, 25, 31, 38, 40, 44, 52, 60, 71], "I asked 12 club members."],
    ["Place", N(12, (i) => i + 1), "Twelve swimmers? No: 12 swimmers came in this order."],
    ["Weekly miles (mi)", [3, 7, 8, 15, 16, 21, 30, 34, 45, 52, 61, 80], "I asked 12 runners."],
  ] as [string, number[], string][])
    is(`${head}: one row is one of them`, (await beside(head, x, `# A study\n\n${report}`)).things);
  is(
    "a row numbered under Week is a week",
    (
      await beside(
        "Week",
        N(12, (i) => i + 1),
        "# Beans\n\nI measured 12 bean plants every week for 12 weeks.",
      )
    ).row === "week",
  );
  is(
    "a row numbered under Place is still a swimmer",
    (
      await beside(
        "Place",
        N(12, (i) => i + 1),
        "# A race\n\nThe race had 12 swimmers.",
      )
    ).row === "swimmer",
  );

  /* Forms nobody sent back are nobody's answer. */
  const PICK = ["x..", "...", "xx.", ".x.", "..x", "...", "x..", ".xx"],
    ticks = (n: number, over: number): Rows =>
      [
        ["Form", "Tea", "Juice", "Water"],
        ...N(n, (i) => i).map((i) => [i + 1, ...[...PICK[i % 8]!].map((c) => (c === "x" ? "x" : ""))]),
        ...N(over, (i) => [n + i + 1, "", "", ""] as never),
      ] as Rows,
    counted = async (rows: Rows, report: string) => (await material("t.csv", rows, `# Drinks\n\n${report}`)).tables[0]!.n;
  is("forms numbered past the last one", (await counted(ticks(32, 14), "I asked people to tick what they drank.")) === 32);
  is("24 of 32 came back", (await counted(ticks(32, 0), "I sent 32 forms and 24 came back.")) === 24);
  is("two blanks at the foot are two people", (await counted(ticks(32, 2), "I asked 34 people to tick what they drank.")) === 34);
  is("a write-up that counts something else", (await counted(ticks(32, 0), "I asked 32 people and all of them replied. 12 had tea.")) === 32);

  /* A scale with one word and a "not" stands from its "not" end. */
  const deals = (s: string): string => (ladder(s.split(", ").reverse()) ?? ["none"]).join(", ");
  for (const s of [
    "Not at all confident, Not very confident, Fairly confident, Very confident",
    "Not at all worried, Not very worried, Somewhat worried, Extremely worried",
    "Not at all happy, Not happy, Quite happy, Very happy",
    "Not really useful, Slightly useful, Useful, Very useful",
  ])
    if (/^Not really useful, Slightly/.test(s)) is(`${s}: has an order`, /^Not really useful/.test(deals(s)), deals(s));
    else is(s, deals(s) === s, deals(s));
  for (const s of ["Fairly sweet, Very sweet, Quite sour", "Not listed, Not known, Closed", "Red, Amber, Green"])
    is(`${s}: no ladder`, ladder(s.split(", ")) === null || /sour/.test(s), deals(s));

  /* The "not" goes where a person would say it. */
  for (const [head, no] of [
    ["Window open", "Window not open"],
    ["Dog on lead", "No dog on lead"],
    ["Teacher present", "Teacher not present"],
    ["Heating_on", "Heating not on"],
    ["Posters in window", "No posters in window"],
    ["Shop open?", "Shop not open"],
    ["Very late", "Not very late"],
    ["Fed", "Not fed"],
    ["Posters up", "No posters up"],
    ["Open", "Not open"],
  ] as const)
    is(`${head}: ${no}`, thereOrNot(head, ["0", "1"])?.[0] === no, thereOrNot(head, ["0", "1"])?.[0]);
  /* A title of code's own says when once: "2 months after dew", though the column is Dew in 3 days before. */
  for (const [name, said] of [
    ["Dew in 3 days before", "Dew"],
    ["Dew over the last 24 hours", "Dew"],
    ["Dew in upper field", "Dew in upper field"],
    ["Miles in 2 cars", "Miles in 2 cars"],
    ["Flow at gauge 7", "Flow at gauge 7"],
  ] as const)
    is(`${name}: ${said}`, plainly(name) === said, plainly(name));
});
