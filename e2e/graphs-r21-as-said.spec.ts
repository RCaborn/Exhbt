import { test } from "@playwright/test";
import { counted } from "../components/graphs/draw/counted";
import { marksOf, names, partKey, steps, toldParts } from "../components/graphs/draw/asked/marks";
import { candidates, type EyePlan } from "../lib/graphs/eye";
import { read } from "../lib/graphs/forms/all";
import { isRest } from "../lib/graphs/asked-numbers";
import { longFor } from "../lib/graphs/codes";
import { paperOf } from "../lib/graphs/paper";
import { personLike } from "../lib/graphs/person";
import { ask, plan, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { PLAN, asked as asked1, project } from "./fixtures/graphs/cases/r15-eye-kit";
import { is } from "./graphs";

test("r21-as-said", async () => {
  /** What a careful look at 151 finished pictures still found in the code's own words and shapes, 26 December. */

  /* ---------- Which column holds the wholes ---------- */
  const shop: (string | number)[][] = [["respondent", "age_group", "brand", "spend"]];
  {
    const spend: Record<string, [string, number][]> = {
      "18-24": [
        ["Kestrel", 48],
        ["Merlin", 18],
        ["Other", 7],
        ["Own label", 27],
      ],
      "55+": [
        ["Kestrel", 19],
        ["Merlin", 60],
        ["Other", 4],
        ["Own label", 17],
      ],
    };
    let id = 1;
    for (const [age, parts] of Object.entries(spend)) for (const [brand, n] of parts) shop.push([`S${id++}`, age, brand, n]);
  }
  const market = await withFile(
      "spend.csv",
      shop,
      "# Who buys what\n\nMerlin has 60% of the over-55s' spend, and Kestrel 48% of the spend of people aged 18 to 24. The groups are small.",
    ),
    whole = (x: string, by: string, more: object = {}) =>
      ask(market, {
        kind: "whole",
        finding: "Merlin takes 60% of over-55s' spend, Kestrel 48% of 18-24s'.",
        title: "Over-55s spend 60% on Merlin; 18-24s 48% on Kestrel",
        measure: "Share of each age group's spend, by brand",
        file: { table: "spend.csv", y: "spend", x, by, how: "sum" },
        strong: ["18-24", "55+"],
        oneIs: "age group",
        ...more,
      });
  for (const [x, by] of [
    ["age_group", "brand"],
    ["brand", "age_group"],
  ] as const) {
    const q = whole(x, by);
    is(`the age groups are the wholes, with ${x} in x`, !!q.g && names(read(q.g)).join() === "18-24,55+", q.cant, q.g && names(read(q.g)).join());
    if (!q.g) continue;
    is(
      "each part is a share of its own age group",
      q.words.includes("60%") && q.words.includes("48%") && !q.words.includes("76%"),
      q.words.slice(0, 400),
    );
    is(
      "the parts go from the most to the least, and Other stands last",
      steps(read(q.g)).join() === "Merlin,Kestrel,Own label,Other",
      steps(read(q.g)).join(),
    );
    const G = read(q.g),
      dark = marksOf(G)
        .filter((m) => toldParts(G).has(partKey(G, m)))
        .map((m) => partKey(G, m))
        .sort();
    is("only the two parts the title gives a number for are dark", dark.join() === "18-24|Kestrel,55+|Merlin", dark.join());
  }
  {
    // Without a percentage to go by, the plan's word for a mark says which the wholes are.
    const q = whole("age_group", "brand", { finding: "Merlin leads among the over-55s.", title: "Merlin leads among the over-55s" });
    is(
      "with no number to go by the word for a mark decides",
      !!q.g && names(read(q.g)).join() === "18-24,55+",
      q.cant,
      q.g && names(read(q.g)).join(),
    );
  }
  for (const [name, yes] of [
    ["Other", true],
    ["Others", true],
    ["Other reasons", true],
    ["Something else", true],
    ["None of these", true],
    ["Other lives", false],
    ["Mother", false],
    ["Otter", false],
  ] as const)
    is(`"${name}" ${yes ? "is" : "isn't"} what is left over`, isRest(name) === yes);
  {
    const q = ask(
      await wrote(
        "# Why they left\n\n| Reason | People |\n|---|---|\n| Other | 31 |\n| Hours | 24 |\n| Pay | 12 |\n| Travel | 9 |\n\nHours were the commonest reason with a name, 24 of 76.",
      ),
      {
        kind: "dots",
        finding: "Hours were the commonest reason with a name, 24.",
        title: "Hours were the commonest named reason, 24 people",
        measure: "People giving each reason, count",
        rows: [
          ["Other", "31"],
          ["Hours", "24"],
          ["Pay", "12"],
          ["Travel", "9"],
        ],
        strong: ["Hours"],
        oneIs: "reason",
      },
    );
    const at = (w: string) => q.words.indexOf(` ${w} `);
    is(
      "Other stands at the foot of a list, whatever its size",
      !!q.g && at("Hours") < at("Pay") && at("Travel") < at("Other"),
      q.cant,
      q.words.slice(0, 300),
    );
  }

  /* ---------- Shares kept as 0.78 and spoken of as 78% ---------- */
  const run: (string | number)[][] = [["epoch", "accuracy", "val_accuracy", "loss"]];
  for (let e = 1; e <= 10; e++) run.push([e, (0.45 + 0.052 * e).toFixed(4), (0.45 + 0.0329 * e).toFixed(4), (1.4 - 0.1 * e).toFixed(3)]);
  const net = await withFile(
      "training_log.csv",
      run,
      "# A small network\n\nTraining accuracy ended at 97.0%, but validation accuracy finished at 77.9%.",
    ),
    curve = (more: object = {}, m = net) =>
      ask(m, {
        kind: "lines",
        finding: "Training scores reached 97%, while held-back photos ended at 78%.",
        title: "Training scores reached 97%, held-back photos ended at 78%",
        measure: "Share of photos labelled correctly per epoch (0 to 1)",
        file: { table: "training_log.csv", y: ["accuracy", "val_accuracy"], x: "epoch", how: "each" },
        acrossName: "Epoch",
        oneIs: "photo set",
        ...more,
      });
  {
    const q = curve();
    is("a title that says 78% of a write-up's 77.9% stands", !!q.g, q.cant);
    is("the picture's numbers are percentages", q.v.includes(97) && q.v.includes(77.9), q.v.join());
    is("and so is its scale", /labelled correctly per epoch, %/.test(q.words) && !/0 to 1/.test(q.words), q.words.slice(0, 400));
    const plain = curve({ title: "Accuracy ended at 0.97 in training, 0.78 on held-back photos", finding: "Accuracy ended at 0.97 in training." });
    is("a title that speaks of 0.97 keeps the file's own numbers", !!plain.g && plain.v.includes(0.97), plain.cant, plain.v.slice(-3).join());
    const far = curve({ title: "Training scores reached 97%, held-back photos ended at 80%" });
    is("80% is not the write-up's 77.9%", !far.g && /80%/.test(far.cant), far.cant);
  }

  /* ---------- What a line and a dot are ---------- */
  {
    const m = await withFile(
        "tracker.csv",
        [
          ["Cost tracker", "", "Planned duration (weeks)", "6"],
          ["Week", "PV", "EV", "AC"],
          [1, 10, 10, 11],
          [2, 22, 20, 23],
          [3, 35, 30, 36],
          [4, 50, 41, 52],
          [5, 66, 55, 69],
        ],
        "# Earned value\n\nFor each week I had planned value (PV), earned value (EV, the budgeted cost of the work actually finished) and actual cost (AC). In week 5 EV was £55 against £66 planned.",
      ),
      q = ask(m, {
        kind: "lines",
        finding: "In week 5 earned value stood at 55 against 66 planned.",
        title: "In week 5, 55 of work was finished and 66 planned",
        measure: "Money by project week",
        file: { table: "tracker.csv", y: ["PV", "EV", "AC"], x: "Week", how: "each" },
        acrossName: "Project week",
        oneIs: "project week",
        strong: ["EV", "PV"],
      });
    is("three measures by week are drawn", !!q.g, q.cant);
    is("a dot is one week, and no line is", /Each dot is one project week/.test(q.words) && !/Each line is one/.test(q.words), q.words.slice(0, 300));
    is(
      "EV has its name although the bracket says more",
      /Earned value/.test(q.words) && !/\bEV\b/.test(q.words.slice(0, 900)),
      q.words.slice(0, 600),
    );
  }
  is(
    "a bracket may say more than the letters",
    longFor("EV", ["planned value (PV) and earned value (EV, the budgeted cost of the work)"]) === "earned value",
  );
  is("another word's letters are nobody's", longFor("EV", ["planned value (EV, whatever that is)"]) === undefined);
  for (const [w, yes] of [
    ["ResponseId", true],
    ["participantID", true],
    ["PatientNo", true],
    ["pH", false],
    ["mRNA", false],
    ["SoilDepth", false],
  ] as const)
    is(`${w} ${yes ? "says" : "doesn't say"} whose row it is`, personLike(w) === yes);

  /* ---------- Every row that isn't drawn is told ---------- */
  {
    const rows: (string | number)[][] = [["ResponseId", "minutes", "score"]];
    for (let k = 0; k < 20; k++) rows.push([`R_${1000 + 7 * k}`, k === 3 || k === 9 ? "" : 10 + 5 * k, k === 5 ? "" : 4 + (k % 7)]);
    const q = ask(
      await withFile("survey.csv", rows, "# Phones and sleep\n\n20 students answered. Phone time and sleep score went together only weakly."),
      {
        kind: "cloud",
        finding: "Phone time and sleep score went together only weakly.",
        title: "Phone time and sleep score went together only weakly",
        measure: "Minutes on the phone (across) against sleep score (up)",
        file: { table: "survey.csv", y: "score", x: "minutes", how: "each" },
        oneIs: "student",
      },
    );
    const notes = q.g?.recipe.notes?.join(" ") ?? "";
    is("rows without their place along the bottom are told", /2 rows have nothing under \u201cMinutes\u201d/i.test(notes), notes, q.cant);
    is("and so is the one without a score", /1 row has nothing under \u201cScore\u201d/i.test(notes), notes);
  }

  /* ---------- A count that is one part stays with the others ---------- */
  {
    const l = counted("25 pupils and their average.", "25 pupils in 7B and 21 in 7D, who sat both tests", ["pupil", "pupils"], [], []);
    is("the first of two parts isn't cut off", l.test.startsWith("25 pupils in 7B"), l.test);
    const one = counted("301 readings, one dot each.", "301 readings on 43 nights, folded onto one cycle", ["reading", "readings"], [], []);
    is("a count that stands for everything still goes", one.test.startsWith("on 43 nights"), one.test);
  }

  /* ---------- A special picture on another scale ---------- */
  {
    const { paper } = paperOf(net),
      p = plan({
        kind: "lines",
        finding: "Training scores reached 97%, while held-back photos ended at 78%.",
        proof: "The training line stays above the held-back line.",
        title: "Training scores reached 97%, held-back photos ended at 78%",
        measure: "Share of photos labelled correctly per epoch (0 to 1)",
        file: { table: "training_log.csv", y: ["accuracy", "val_accuracy"], x: "epoch", how: "each" },
        acrossName: "Epoch",
        oneIs: "photo set",
      }) as unknown as EyePlan;
    const { askedGraph } = await import("../lib/graphs/eye"),
      asked = await askedGraph(net, paper, p),
      list = "g" in asked ? candidates(net, paper, { ...p, also: ["O1", "O2"] }, asked) : [];
    is("the plan's own picture is there", list[0]?.from === "asked", JSON.stringify(asked).slice(0, 200));
    is(
      "no picture stands beside it that draws the loss on a scale of shares",
      list.every((c) => !JSON.stringify(c.g.recipe.y).includes("loss")),
      list.map((c) => `${c.from} ${JSON.stringify(c.g.recipe.y)}`).join("; "),
    );
  }
  /* ---------- An average's own name isn't its records' ---------- */
  {
    const paper = await project(),
      p = { ...PLAN, measure: "Average height across all six trays, cm" },
      all = candidates(paper.m, paper, p, { g: asked1() }).find((c) => c.from === "every record"),
      name = JSON.stringify(all?.g.recipe.names);
    is("every tray is drawn", all?.g.data?.rows === 18, name);
    is("and no tray's dot is said to be across all six", !!all && !/six trays/.test(name) && /[Hh]eight/.test(name), name);
  }
});
