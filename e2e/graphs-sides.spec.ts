import { test } from "@playwright/test";
import { layout, speak, type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { sketch } from "../components/graphs/draw/sketch";
import { plain } from "../lib/graphs/plain";
import { type Cell, type Copied } from "../lib/graphs/plan";
import { PlotDataSchema, RecipeSchema } from "../lib/graphs/recipe";
import { faults } from "./fixtures/graphs/cases/clear";
import { is } from "./graphs";

/** Two things measured side by side: two lines from nothing in each row, no line between them, and the one the title is about dark. */
test("two things measured side by side", async () => {
  const cell = (t: string): Cell | null => {
    if (!t) return null;
    const m = /-?[\d,.]+/.exec(t)![0].replace(/,/g, "");
    return { v: Number(m), dp: (m.split(".")[1] ?? "").length, text: t };
  };
  type Rows = [string, string[]][];
  const S = (o: Partial<Omit<Copied, "rows" | "across">> & { across: [string, string]; rows: Rows }): Checked =>
    plain({
      kind: "sides",
      measure: "",
      rowIs: "",
      rowsAre: "",
      strong: [],
      title: "",
      from: { kind: "typed", file: "" } as Copied["from"],
      leftOut: [],
      ...o,
      across: o.across.map((name) => ({ name })),
      rows: o.rows.map(([name, v]) => ({ name, cells: v.map(cell) })),
    });
  const page = (g: Checked, w = 720) => figure(g, [w], { id: "q" }).html;
  function sound(name: string, g: Checked): void {
    is(`${name}: it holds`, RecipeSchema.safeParse(g.recipe).success && PlotDataSchema.safeParse(g.data).success && g.recipe.small === "sides");
    for (const w of [340, 480, 720]) {
      const l = layout(g, w, { id: "a" }),
        f = faults(l);
      is(`${name}: nothing touches at ${w}`, f.length === 0, f.join(" | "));
    }
    const l = layout(g, 720, { id: "a" });
    is(`${name}: no line joins the two`, !/gx-span|gx-gap/.test(l.svg));
    is(
      `${name}: every number can be pressed`,
      l.hits.x.length === g.data!.cols.filter((c) => c.type === "number").reduce((n, c) => n + c.v!.filter((v) => v !== null).length, 0),
    );
    // Every line starts from nothing: from one and the same place.
    const from = new Set([...l.svg.matchAll(/class="gx-l gx-run[^"]*" d="M(-?[\d.]+) /g)].map((m) => m[1]));
    is(`${name}: every line starts from nothing`, from.size <= 1, [...from].join());
    const k = sketch(g);
    is(`${name}: the small drawing has both shades`, k.soft.length > 0 && k.strong.length > 0);
  }
  const space = S({
    measure: "Share of members and share of court time, %",
    unit: "%",
    across: ["Share of members", "Share of court time"],
    rows: [
      ["Juniors", ["45%", "18%"]],
      ["Adults", ["38%", "61%"]],
      ["Over 60s", ["17%", "21%"]],
    ],
    rowIs: "group",
    rowsAre: "groups",
    strong: ["Adults"],
    title: "Adults had 61% of the court time",
  });
  sound("shares of two things", space);
  const at = layout(space, 720, { id: "a" }),
    dark = at.hits.x.flatMap((_, i) => (at.hits.shade[i] === "strong" ? [at.hits.read(i).rows[0]!.text] : []));
  is("the one the title is about is dark", dark.length === 1 && /^Adults, .*court time$/.test(dark[0]!), dark.join(" | "));
  is(
    "the rows it leaves out go grey",
    at.hits.shade.filter((q) => q === "quiet").length === 4 && at.hits.shade.filter((q) => q === "soft").length === 1,
    at.hits.shade.join(),
  );
  is("the two names stand once at the top", (at.svg.match(/>Share of members</g) ?? []).length === 1);
  is("the number the title says is the large one", /class="[^"]*gx-f[^"]*"[^>]*>61%</.test(at.svg));
  is(
    "each number is printed",
    ["45%", "18%", "38%", "61%", "17%", "21%"].every((t) => at.svg.includes(`>${t}<`)),
  );
  is(
    "the table says the same",
    ["45%", "61%", "Over 60s"].every((t) => (/<table[^]*?<\/table>/.exec(page(space))?.[0] ?? "").includes(t)),
  );
  is("it can be heard", speak(space).startsWith("Adults had 61% of the court time."), speak(space));
  const first = S({
      measure: "Share who cycle, %",
      unit: "%",
      across: ["Village", "Town"],
      rows: [
        ["To school", ["62%", "24%"]],
        ["To work", ["11%", "19%"]],
      ],
      rowIs: "trip",
      strong: ["To school"],
      title: "Cycling to school: 62% against 24%",
    }),
    F = layout(first, 720, { id: "a" });
  sound("two numbers in the title", first);
  is(
    "the one said first is dark, and both are large",
    F.hits.read(F.hits.shade.indexOf("strong")).rows[0]!.text.endsWith("village") && /gx-f[^>]*>62%</.test(F.svg) && /gx-f[^>]*>24%</.test(F.svg),
    JSON.stringify(F.hits.read(F.hits.shade.indexOf("strong"))),
  );
  sound(
    "a blank",
    S({
      measure: "Yield",
      unit: "kg",
      across: ["Shaded bed", "Open bed"],
      rows: [
        ["Beans", ["3.2", "4.1"]],
        ["Peas", ["", "2.6"]],
        ["Kale", ["5.0", "4.4"]],
      ],
      rowIs: "crop",
      title: "The open bed did better for beans",
    }),
  );
  sound(
    "below nothing",
    S({
      measure: "Change in savings",
      unit: "£",
      across: ["Renters", "Owners"],
      rows: [
        ["2021", ["-120", "340"]],
        ["2022", ["-310", "95"]],
        ["2023", ["-60", "210"]],
      ],
      rowIs: "year",
      title: "Renters lost savings every year",
    }),
  );
  sound(
    "nothing at all",
    S({
      measure: "Goals",
      across: ["Home", "Away"],
      rows: [
        ["Reds", ["0", "0"]],
        ["Blues", ["3", "0"]],
      ],
      rowIs: "team",
      title: "Blues scored only at home",
    }),
  );
  const many = S({
    measure: "Minutes",
    across: ["Weekday", "Weekend"],
    rows: Array.from({ length: 14 }, (_, i): [string, string[]] => [
      `Something people do at home ${i + 1}`,
      [String(10 + i * 7), String(120 - i * 5)],
    ]),
    rowIs: "thing",
    title: "Weekends went on other things",
  });
  sound("many rows with long names", many);
  sound("one row", S({ measure: "Height", unit: "cm", across: ["Oak", "Ash"], rows: [["Tree", ["412", "388"]]], title: "The oak stood higher" }));
  sound(
    "a limit",
    S({
      measure: "Noise",
      unit: "dB",
      across: ["Front room", "Back room"],
      rows: [
        ["Morning", ["48", "41"]],
        ["Evening", ["66", "52"]],
        ["Night", ["57", "39"]],
      ],
      rowIs: "time",
      limit: { v: 55, text: "55", name: "Limit", on: "values" },
      title: "The front room went over the limit",
    }),
  );
  const twelve = S({
    measure: "Minutes to the door, fewer is better",
    unit: "min",
    across: ["Bus", "Bike"],
    rows: Array.from({ length: 12 }, (_, i): [string, string[]] => [`Street ${i + 1}`, [String(30 - i), String(9 + i)]]),
    rowIs: "street",
    note: { text: "The furthest apart", on: "Street 1" },
    title: "The bike beats the bus on ten of twelve streets",
  });
  for (const [w, height] of [
    [300, 230],
    [520, 260],
  ] as const)
    for (const [n, g] of [
      ["space", space],
      ["first", first],
      ["twelve", twelve],
    ] as const) {
      const f = faults(layout(g, w, { height, id: "t" }));
      is(`${n}: nothing touches on a tile of ${w}`, f.length === 0, f.join(" | "));
    }
});
