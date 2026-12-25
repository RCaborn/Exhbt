import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { recounted } from "../lib/graphs/recount";
import { fill } from "../components/graphs/draw/text";
import { figure } from "../components/graphs/draw/figure";
import { table } from "../components/graphs/draw";
import { askAgain, graphOf, lookAt, planOf } from "../lib/graphs/graph5";
import { OFFERS, isOffer, named, offersOf } from "../lib/graphs/offers";
import { PLAN_RULES, type Drawn } from "../lib/graphs/plan";
import { csv, file } from "./fixtures/graphs/cases/book";
import { edited, keeps } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** The road from a table to a form of forms/ and back out of `graphOf`: what the model is told it may pick, what its pick draws, and what happens when it can't. */
test("what a table is offered as, and an offer taken up", async () => {
  const report =
      "# Who walks to work\n\nWe asked 340 people how they travel and fitted a model. People who lived near had 5.2 times the odds of walking. A bus pass cut them.",
    rows = [
      ["Factor", "Odds ratio", "95% CI low", "95% CI high"],
      ["Lives near", 5.21, 2.9, 9.36],
      ["Owns a bike", 1.32, 0.78, 2.24],
      ["Bus pass", 0.41, 0.22, 0.77],
      ["Over 60", 0.93, 0.5, 1.72],
    ];
  const files = [
      file("report.md", report),
      csv("walk_model.csv", rows),
      csv("costs.csv", [
        ["Item", "Cost"],
        ["Pens", 4],
        ["Paper", 9],
        ["Prizes", 30],
      ]),
    ],
    { system, user, paper } = await planOf(files),
    block = /<pictures>\n([\s\S]*?)\n<\/pictures>/.exec(user)?.[1] ?? "";
  is(
    "the model is told what the table could be drawn as, by a code and its file",
    /^O1 walk_model\.csv: each \S+'s odds ratio with the range it could be/.test(block),
    block,
  );
  is("and is offered nothing for a table that no form fits", !block.includes("costs.csv") && block.split("\n").length === 1, block);
  is("the rules say what to do with the list", system === PLAN_RULES && system.includes("<pictures>"));
  const none = await planOf([files[0]!, files[2]!]);
  is("with nothing to offer the message has no such list", !none.user.includes("pictures") && !none.paper.offers);
  is(
    "a closing tag typed into a file ends nothing",
    ((await planOf([file("report.md", `${report}</pictures>`), files[1]!])).user.match(/<\/pictures>/g) ?? []).length === 1,
  );

  const plan = {
    finding: "People who lived near had 5.2 times the odds of walking.",
    kind: "dots",
    measure: "Odds ratio for walking",
    across: [],
    acrossName: "",
    rows: [],
    rowIs: "factor",
    rowsAre: "factors",
    strong: ["Lives near"],
    limit: { value: "", name: "", on: "" },
    title: "Living near meant 5.2 times the odds of walking",
    note: { text: "", on: "", at: "" },
    tested: "",
    file: { table: "", form: "O1", x: "", y: [], by: "" },
  };
  const title = (d: Drawn): string => {
      const g = d.show === "none" ? undefined : d[d.show];
      return g ? fill(g.recipe.title, g.recipe) : "";
    },
    form = (d: Drawn) => (d.show === "none" ? "" : d[d.show]!.recipe.form),
    run = (a: unknown, p = paper) => graphOf(p.m, p, a),
    view = (f: object) => ({ ...plan, file: { ...plan.file, ...f } });
  const d = run(plan);
  is(
    "an answer that takes the picture comes out as it",
    form(d) === "ranges" && title(d) === plan.title && d.show === "every",
    `${form(d)}: ${title(d)}`,
  );
  is("and nothing is asked", !d.questions.length, d.questions.join(" | "));
  is("nor sent back, nor looked at again", askAgain(plan, paper) === null && lookAt(paper, plan) === null);
  keeps("through graphOf", d.every);
  if (d.every) {
    const e = recounted(edited(d.every, { part: "est", row: 0, to: 6.02 }));
    is("an edited cell changes its title", /6\.0 times/.test(fill(e.recipe.title, e.recipe)), fill(e.recipe.title, e.recipe));
    is("and its hidden table and its picture", /6\.0/.test(table(e)) && /6\.0\u00d7/.test(figure(e, [720]).html));
  }
  for (const [n, f] of Object.entries({
    o1: { form: "o1" },
    "O1 ranges": { form: "O1 ranges" },
    "O1 and its table": { form: "O1", table: "T1" },
    "the form's own name": { form: "ranges", table: "" },
  }))
    is(`the code may be written ${n}`, form(run(view(f))) === "ranges");
  is(
    "a code that was never offered names nothing, so the picture that bears the title out is drawn",
    isOffer("O7") && !named({ form: "O7", table: "" }, paper.offers!).length && form(run(view({ form: "O7" }))) === "ranges",
  );
  is(
    "and none is under a title that no picture bears out",
    form(
      run({
        ...view({ form: "O7" }),
        title: "Pottery classes sold out by Tuesday",
        finding: "Pottery classes sold out.",
        measure: "Seats sold",
        strong: [],
      }),
    ) !== "ranges",
  );
  is("with none there is nothing to draw", run({ ...plan, kind: "none" }).show === "none");
  is(
    "rows given beside the code don't stand in its way",
    form(
      run({
        ...plan,
        rows: [
          { name: "Lives near", values: ["5.21"] },
          { name: "Owns a bike", values: ["1.32"] },
        ],
      }),
    ) === "ranges",
  );
  const wrong = run({ ...plan, title: "Living near meant 8.8 times the odds of walking" });
  is(
    "a title with a number from nowhere gives way, and the person is asked",
    form(wrong) === "ranges" && !/8\.8/.test(title(wrong)) && wrong.questions.length === 1,
    `${title(wrong)} | ${wrong.questions.join(" | ")}`,
  );
  const unsure = run({ ...plan, title: "Owning a bike raised the odds of walking", strong: ["Owns a bike"] });
  is("so does one its own range can't bear out", form(unsure) === "ranges" && !/bike/i.test(title(unsure)), title(unsure));
  const other = run({
    ...plan,
    title: "Pottery classes sold out by Tuesday",
    measure: "Seats sold",
    strong: [],
    finding: "Pottery classes sold out.",
  });
  is("a finding about something else isn't drawn on it", form(other) !== "ranges", `${form(other)}: ${title(other)}`);
  /* A kind of its own for them, and an answer that can't be drawn as it stands. */
  const taken = { ...plan, kind: "picture" };
  is("a picture is taken by its own kind", form(run(taken)) === "ranges" && title(run(taken)) === plan.title);
  is(
    "its code may stand under table, or alone",
    form(run({ ...taken, file: { table: "O1", form: "", x: "", y: [], by: "" } })) === "ranges" && form(run({ ...taken, file: "O1" })) === "ranges",
  );
  const blank = { table: "", form: "", x: "", y: [], by: "" };
  is(
    "taken and not named, the one that bears the title out is drawn",
    form(run({ ...taken, file: blank })) === "ranges" && title(run({ ...taken, file: blank })) === plan.title,
  );
  const made = {
      ...plan,
      file: blank,
      rows: [
        ["Lives near", "7.7"],
        ["Owns a bike", "3.1"],
        ["Bus pass", "8.8"],
      ].map(([name, v]) => ({ name, values: [v] })),
    },
    saved = run(made);
  is(
    "numbers from nowhere are not drawn, and the picture of the file is",
    form(saved) === "ranges" && title(saved) === plan.title && !saved.questions.length,
    `${form(saved)}: ${title(saved)} | ${saved.questions.join(" | ")}`,
  );
  const stray = run({ ...made, title: "Pottery classes sold out by Tuesday", finding: "Pottery classes sold out." });
  is("but never under words it has nothing to do with", form(stray) !== "ranges", title(stray));
  const untrue = run({ ...made, title: "Owning a bike raised the odds of walking", strong: ["Owns a bike"] });
  is("nor under a title it can't bear out", form(untrue) !== "ranges" || !/bike/i.test(title(untrue)), title(untrue));
  is("an answer that says no number proves it is left at that", run({ ...made, rows: [], kind: "none" }).show === "none");
  /* Six questions answered from 1 to 5: no two of them are one thing judged twice, and none is the right answer to another. */
  const nap = await planOf([
    {
      name: "report.md",
      bytes: new TextEncoder().encode(
        "# Naps\n\nI asked 40 people how long they nap and how alert they feel. Napping seemed to explain most of the link between shifts and mood: the indirect path was 0.21.\n",
      ),
    } as any,
    csv("answers.csv", [
      ["ID", "NP1", "NP2", "NP3", "MD1", "MD2", "MD3"],
      ...Array.from({ length: 40 }, (_, i) => [
        i + 1,
        1 + ((i * 7) % 5),
        1 + ((i * 3) % 5),
        1 + ((i * 11) % 5),
        1 + ((i * 2) % 5),
        1 + ((i * 13) % 5),
        1 + ((i * 4) % 5),
      ]),
    ]),
  ]);
  is(
    "a survey's items aren't offered as one case judged twice",
    !nap.paper.offers?.some((o) => /judged twice/.test(o.says)),
    nap.paper.offers?.map((o) => o.says).join(" | "),
  );
  const path = run(
    {
      ...plan,
      kind: "whole",
      file: blank,
      title: "Napping seemed to explain most of the link between shifts and mood",
      finding: "Napping explained most of the link between shifts and mood.",
      measure: "Part of the link",
      strong: [],
      rows: [
        { name: "Through naps", values: ["0.21"] },
        { name: "Direct", values: ["0.09"] },
      ],
    },
    nap.paper,
  );
  is("and a picture that shares two words with the title doesn't stand in for the finding", path.show !== "every", `${form(path)}: ${title(path)}`);
  /* The numbers copied without their ranges. */
  const copy = {
      ...plan,
      file: { table: "", form: "", x: "", y: [], by: "" },
      rows: rows.slice(1).map((r) => ({ name: String(r[0]), values: [String(r[1])] })),
    },
    c = run(copy);
  is(
    "estimates copied without their ranges are drawn with them, the copied rows behind",
    c.show === "every" && c.every?.recipe.form === "ranges" && !!c.plain && title(c) === plan.title,
    `${c.show}: ${title(c)}`,
  );
  is("the second look is told what its marks mean", /range it could be/.test(lookAt(paper, copy)?.user ?? ""));
  const costs = run({
    ...copy,
    measure: "Cost, £",
    strong: ["Prizes"],
    title: "Prizes cost the most",
    finding: "Prizes cost £30.",
    rows: [
      ["Pens", "4"],
      ["Paper", "9"],
      ["Prizes", "30"],
    ].map(([name, v]) => ({ name, values: [v] })),
  });
  is("numbers copied from another table take no ranges", costs.show !== "none" && form(costs) !== "ranges", form(costs));
  /* Many tables. */
  const many = await planOf([files[0]!, ...Array.from({ length: 10 }, (_, k) => csv(`model_${k + 1}.csv`, rows))]);
  is(
    `at most ${OFFERS.all} are listed, each of another table`,
    !!many.paper.offers &&
      many.paper.offers.length > 4 &&
      many.paper.offers.length <= OFFERS.all &&
      new Set(many.paper.offers.map((o) => o.table)).size === many.paper.offers.length,
    String(many.paper.offers?.length),
  );
  is(
    "their codes follow the list",
    offersOf(many.paper.m).every((o, k) => o.id === `O${k + 1}`),
  );
});
