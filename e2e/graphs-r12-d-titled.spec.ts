import { test } from "@playwright/test";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { fill } from "../components/graphs/draw/text";
import { leaves } from "../lib/graphs/titled";
import { readAll } from "../lib/graphs/read-all";
import { csv, file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { type Files } from "./fixtures/graphs/cases/r12-d-kit";

/** A picture code finds by itself holds everything the title names. An answer that can't be drawn leaves code to look, which is when the rule is asked. */
test("r12-d-titled", async () => {
  type Rows = (string | number)[][];
  const wob = (i: number) => Math.sin(i * 12.9898),
    /** Two things sorted by, one number measured: by the second the averages lie alike. */
    make = (a: string, A: (string | number)[], b: string, B: string[], y: string, f: (i: number) => number, each = 5): Rows => [
      ["No", a, b, y],
      ...A.flatMap((p, i) =>
        B.flatMap((q, j) =>
          Array.from({ length: each }, (_, k) => [`${i}${j}${k}`, p, q, Number((f(i) + j * 0.6 + wob(i * 31 + j * 7 + k)).toFixed(1))]),
        ),
      ),
    ],
    bare = (title: string) => ({
      finding: title,
      kind: "dots",
      measure: "",
      across: [],
      acrossName: "",
      rows: [],
      rowIs: "",
      rowsAre: "",
      strong: [],
      limit: { value: "", name: "", on: "" },
      title,
      note: { text: "", on: "", at: "" },
      tested: "",
      file: { table: "", form: "", x: "", y: [], by: "" },
    }),
    /** Every picture that comes out of an answer with nothing to draw. */
    road = async (files: Files, title: string) => {
      const { paper } = await planOf(files),
        d = graphOf(paper.m, paper, bare(title));
      return { d, m: paper.m, g: [d.every, d.plain].filter((g) => !!g) };
    };
  const CASES: Record<string, { files: Files; title: string; names: string[] }> = {
    "screws of two lengths, in three walls": {
      files: [
        csv(
          "pull.csv",
          make("Screw length (mm)", [35, 50], "Wall", ["Brick", "Plaster", "Block"], "Force (N)", (i) => 200 + i * 60),
        ),
        file("report.md", "# Screws\n\nI pulled thirty screws out of three walls. The force was higher for 50 mm than for 35 mm."),
      ],
      title: "50 mm screws held more force than 35 mm ones",
      names: ["35", "50"],
    },
    "two breeds, at three farms": {
      files: [
        csv(
          "milk.csv",
          make("Breed", ["Jersey", "Holstein"], "Farm", ["Hill", "Vale", "Moor"], "Fat (%)", (i) => 5 - i),
        ),
        file("report.md", "# Milk\n\nI tested milk fat on three farms. Jersey milk had more fat than Holstein."),
      ],
      title: "Jersey milk had more fat than Holstein milk",
      names: ["Jersey", "Holstein"],
    },
    "two inks on three papers": {
      files: [
        csv(
          "fade.csv",
          make("Ink", ["Pigment", "Dye-based"], "Paper", ["Cotton", "Bamboo", "Wood"], "Loss (%)", (i) => 4 + i * 6),
        ),
        file("report.md", "# Inks\n\nThe loss was greater for dye-based ink than for pigment ink on all three papers."),
      ],
      title: "Pigment ink lost less than dye-based ink",
      names: ["Pigment", "Dye-based"],
    },
    "two seat heights, for three riders": {
      files: [
        csv(
          "power.csv",
          make("Seat height", ["72 cm", "76 cm"], "Rider", ["Ada", "Ben", "Cal"], "Power (W)", (i) => 180 + i * 25),
        ),
        file("report.md", "# Seat height\n\nThree riders rode at two heights. Power was higher at 76 cm than at 72 cm."),
      ],
      title: "Riders made more power at 76 cm than at 72 cm",
      names: ["72 cm", "76 cm"],
    },
  };
  const P = (names: Record<string, string>, cols: unknown[], title: string) =>
    ({ recipe: { title, names, facts: [], stated: [], y: ["y"] }, data: { rows: 6, cols } }) as unknown as Parameters<typeof leaves>[0];
  for (const [n, c] of Object.entries(CASES)) {
    const { d, m, g } = await road(c.files, c.title);
    for (const q of g)
      is(
        `${n}: what is drawn under the title shows what it names`,
        fill(q.recipe.title, q.recipe) !== c.title || !leaves(q, m).length,
        `${leaves(q, m).join(", ")} | ${d.misses.map((x) => x.what).join(" | ")}`,
      );
    const col = m.tables[0]!.cols[2]!,
      wrong = P({ y: "Reading", by: col.name }, [{ name: "by", type: "group", levels: [...new Set(col.raw)] }], c.title),
      right = P(
        { y: "Reading", by: m.tables[0]!.cols[1]!.name },
        [{ name: "by", type: "group", levels: [...new Set(m.tables[0]!.cols[1]!.raw)] }],
        c.title,
      );
    is(
      `${n}: the same readings by the other thing leave them out`,
      c.names.every((w) => leaves(wrong, m).includes(w)),
      leaves(wrong, m).join(", "),
    );
    is(`${n}: by the thing itself they are there`, !leaves(right, m).length, leaves(right, m).join(", "));
  }
  {
    // Nothing in the answer can be drawn. Code used to put every screw's own length under this title, with nothing that was measured.
    const rows: Rows = [
        ["Screw", "Length (mm)", "Wall", "Force 1 (N)", "Force 2 (N)", "Force 3 (N)"],
        ...[35, 50].flatMap((l, i) =>
          ["Brick", "Plaster", "Block"].map((w, j) => [
            `S${i * 3 + j}`,
            l,
            w,
            ...[0, 1, 2].map((k) => 200 + i * 60 + j * 20 + Math.round(wob(i * 9 + j * 3 + k) * 5)),
          ]),
        ),
      ],
      title = "50 mm screws held more than 35 mm ones",
      { d, m, g } = await road(
        [csv("pull.csv", rows), file("report.md", `# Screws\n\nI pulled six screws three times. ${title}. Force was 260 N against 200 N.`)],
        title,
      );
    is(
      "the lengths by themselves aren't drawn under a title about what they held",
      g.every((q) => !leaves(q, m).length) && d.misses.some((x) => /the title names 35 and 50/.test(x.what)),
      d.misses.map((x) => x.what).join(" | "),
    );
  }
  const m = await readAll(CASES["screws of two lengths, in three walls"]!.files),
    by = [{ name: "by", type: "group", levels: ["Brick", "Plaster", "Block"] }];
  is("a title about neither is let stand", !leaves(P({ y: "Force" }, by, "Longer screws held more force"), m).length);
  is("a number that isn't one of the sizes is no size", !leaves(P({ y: "Force" }, by, "Block held 8 N more than brick"), m).length);
  is(
    "the size's number without its unit is only a number",
    !leaves(P({ y: "Force" }, by, "All 50 screws came out of brick, plaster and block"), m).length,
  );
  is(
    "lengths along the bottom are on the picture",
    !leaves(
      P({ y: "Force", x: "Screw length" }, [{ name: "x", type: "number", v: [35, 50, 35, 50] }], "50 mm screws held more force than 35 mm ones"),
      m,
    ).length,
  );
  is(
    "a level said on the picture as part of a longer name is there",
    !leaves(P({ y: "Force" }, [{ name: "by", type: "group", levels: ["Brick, 50 mm", "Brick, 35 mm"] }], "50 mm screws held more than 35 mm ones"), m)
      .length,
  );
  {
    const m2 = await readAll([
      csv("ropes.csv", [
        ["Rope", "Weight (g/m)", "Load (kg)"],
        ...["Hemp", "Sisal", "Nylon", "Jute", "Cotton", "Dyneema"].map((r, i) => [r, 60 - i * 4, 300 + i * 90]),
      ]),
    ]);
    is(
      "a name only one row has is a mark of its own there",
      !leaves(P({ y: "Load", x: "Weight" }, [{ name: "x", type: "number", v: [60, 56, 52, 48, 44, 40] }], "Dyneema rope held the most, 750 kg"), m2)
        .length,
    );
  }
});
