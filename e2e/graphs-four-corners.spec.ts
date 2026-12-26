import { test } from "@playwright/test";
import { ofOne } from "../lib/graphs/entire";
import { setAside } from "../lib/graphs/headline";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { rightNouns } from "../lib/graphs/proven";
import { material } from "./fixtures/graphs/cases/forms-kit";
import { type Copied } from "../lib/graphs/plan";
import { type Paper } from "../lib/graphs/paper";
import { type Checked } from "../components/graphs/draw";
import { file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";

/** Two scores of each thing stand in four corners, once each; and small words about one reading and many. None is one of the sixty. */
test("two scores of each thing stand in four corners, once each; and small words about one reading and many", async () => {
  type Row = [string, string, string];
  const drawn = async (head: [string, string], rows: Row[], title: string, copied = rows, thing = "thing") => {
    const text = `Survey\n\nFifty people gave each ${thing} two scores from 1 to 5.\n\n| ${thing} | ${head[0]} | ${head[1]} |\n|---|---|---|\n${rows.map((r) => `| ${r.join(" | ")} |`).join("\n")}\n`,
      { paper } = await planOf([file("report.md", text)]);
    return graphOf(paper.m, paper, {
      finding: title,
      kind: "sides",
      measure: "Average score, 1 to 5",
      across: head,
      acrossName: "",
      rows: copied.map(([name, ...values]) => ({ name, values })),
      rowIs: thing,
      rowsAre: `${thing}s`,
      strong: [],
      limit: { value: "", name: "", on: "" },
      title,
      note: { text: "", on: "", at: "" },
      tested: "",
      file: { table: "", form: "", x: "", y: [], by: "" },
    });
  };
  const form = (d: { every?: Checked }) => d.every?.recipe.form ?? "none",
    names = (d: { every?: Checked }) => (d.every?.data?.cols.find((c) => c.name === "name")?.levels ?? []).length;
  const gym: Row[] = [
    ["Showers", "4.6", "2.4"],
    ["Free weights", "3.9", "4.2"],
    ["Classes", "4.1", "3.8"],
    ["Juice bar", "1.9", "3.6"],
    ["Lockers", "3.4", "2.7"],
    ["Music", "2.2", "2.9"],
  ];
  {
    const d = await drawn(["Importance", "Performance"], gym, "Showers mattered to members but were done badly", gym.slice(0, 2), "feature");
    is(
      "six features of a gym, two of them copied",
      form(d) === "quarters" && names(d) === 6,
      `${form(d)} ${names(d)} ${d.misses.map((m) => m.what).join(" | ")}`,
    );
  }
  {
    const d = await drawn(
      ["Importance", "Satisfaction"],
      [
        ["Seats", "4.2", "2.1"],
        ["Punctual", "4.8", "2.6"],
        ["Wifi", "2.4", "3.9"],
        ["Price", "4.5", "2.2"],
        ["Staff", "3.1", "4.4"],
      ],
      "Price mattered to passengers but left them unhappy",
      undefined,
      "feature",
    );
    is("five features of a train", form(d) === "quarters", form(d));
  }
  {
    const d = await drawn(
      ["Impact", "Effort"],
      [
        ["New sign", "3.2", "1.4"],
        ["Bike rack", "4.1", "2.2"],
        ["Rewire", "4.4", "4.8"],
        ["Mural", "2.0", "3.9"],
        ["Bins", "3.6", "1.8"],
      ],
      "The bike rack would do much for little work",
      undefined,
      "idea",
    );
    is("five ideas by impact and effort", form(d) === "quarters", form(d));
  }
  {
    const d = await drawn(
      ["Power", "Interest"],
      [
        ["Council", "4.7", "2.2"],
        ["Tenants", "1.8", "4.8"],
        ["Builders", "3.3", "3.1"],
        ["Bank", "4.4", "3.9"],
        ["School", "2.1", "2.4"],
      ],
      "Tenants cared a lot and had little say",
      undefined,
      "group",
    );
    is("five groups by power and interest", form(d) === "quarters", form(d));
  }
  for (const [why, head, rows, title] of [
    ["two features are a comparison", ["Importance", "Performance"], gym.slice(0, 2), "Showers mattered but were done badly"],
    ["men and women are no two scores of one kind", ["Men", "Women"], gym, "Men and women differed over the showers"],
    ["before and after are none", ["Before", "After"], gym, "Showers scored lower after the change"],
    ["three things have no map", ["Importance", "Performance"], gym.slice(0, 3), "Showers mattered but were done badly"],
  ] as const)
    is(why, form(await drawn(head as unknown as [string, string], rows as Row[], title, undefined, "feature")) !== "quarters");

  const about = (text: string) => ({ text }) as Paper;
  is(
    "people who hadn't used the lift don't take it out",
    !setAside("Lift", about("Many people had not used the lift, so its score rests on 40 answers.")),
  );
  is("nor those who have not used it", !setAside("Pool", about("Half of them have not used the pool.")));
  is("we have not used the shed's readings", setAside("Shed", about("We have not used the shed because its logger failed.")));
  is("the shed was not used", setAside("Shed", about("The shed was not used in the averages.")));
  is("the pine was left out", setAside("Pine", about("Pine was left out.")));

  const p = (text: string, measure: string) =>
    ({
      kind: "dots",
      measure,
      across: [],
      rows: [],
      rowIs: "",
      rowsAre: "",
      strong: [],
      title: "",
      note: { text, on: "Kitchen" },
      leftOut: [],
    }) as unknown as Copied;
  for (const [t, m] of [
    ["One reading far too high", "Median noise, dB"],
    ["A single test failed", "Mean load, N"],
    ["One slow run", "Average time, s"],
    ["One odd score, a typing slip", "Average score"],
  ] as const) {
    const q = ofOne(p(t, m), null);
    is(`"${t}" isn't hung on the middle of several`, !q.note && /^Kitchen: /.test(q.leftOut.join()), JSON.stringify(q.leftOut));
  }
  for (const [t, m] of [
    ["One reading far too high", "Noise, dB"],
    ["One in three failed", "Median load, N"],
    ["Highest of the five", "Average time, s"],
    ["Tests were one week apart", "Average score"],
  ] as const)
    is(`"${t}" stays, on ${m}`, !!ofOne(p(t, m), null).note);

  const three = [1, 1, 1, 2, 2, 2, 3, 3, 3],
    said = async (rows: string, x: string, v: number[], text = "", file = x) => {
      const y = v.map((q, i) => q * 2 + (i % 3)),
        m = await material("plot.csv", [[file, "Yield"], ...v.map((q, i) => [q, y[i]!])], `# Yield\n\n${text || "It went up."}`),
        g = {
          recipe: {
            form: "marks",
            title: "It went up",
            x: "x",
            y: ["y"],
            names: { rows, row: rows.replace(/s$/, ""), x, y: "Yield" },
            facts: [],
            stated: [],
            minis: [],
            notes: [],
            misses: [],
          },
          data: {
            rows: v.length,
            cols: [
              { name: "x", type: "number", v },
              { name: "y", type: "number", v: y },
            ],
          },
        } as unknown as Checked;
      return rightNouns(g, m).recipe.names.rows;
    };
  is("nine readings at three depths", (await said("depths", "Depth, m", three)) === "readings");
  is("nine at three doses", (await said("doses", "Dose, mg", three)) === "readings");
  is("nine at three heights", (await said("heights", "Height above the floor", three)) === "readings");
  is("nine at three speeds", (await said("speeds", "Speed, km/h", three)) === "readings");
  is(
    "nine plants at three depths are plants where the write-up counts nine",
    (await said("plants", "Depth, m", three, "I grew nine plants.")) === "plants",
  );
  is("and readings where nothing does", (await said("plants", "Depth, m", three)) === "readings");
  is("a depth each is a depth each", (await said("depths", "Depth, m", [1, 2, 3, 4])) === "depths");
  is(
    "days are counted by day where a day has one row",
    (await said("days", "Hours of sun", three, "", "Day")) === "readings" && (await said("days", "Hours of sun", [1, 2, 3, 4], "", "Day")) === "days",
  );
  is("readings stay readings", (await said("readings", "Reading, V", three)) === "readings");
});
