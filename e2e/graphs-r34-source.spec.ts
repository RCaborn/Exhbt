import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { redrawn } from "../lib/graphs/first";
import { partOf } from "../lib/graphs/pdf-drawn";
import { type Source } from "../lib/graphs/recipe";
import { sourceSaid, unnamed, whereFrom } from "../lib/graphs/source";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";
import { shaped } from "./fixtures/graphs/cases/r16-shape-kit";

/** Where a graph's numbers came from, as anybody may read it: never by a file's own name, which may be a person's name or a candidate number. Every project here is made up. */
test("where a graph's numbers came from, as anybody may read it", async () => {
  const NAMED = "Anna Bell B1234567 final";
  /* The same inside a sentence, "Time comes from the data file", beside the table of the numbers. */
  for (const [from, says] of [
    [{ kind: "typed", file: `${NAMED}.docx` }, "the write-up"],
    [{ kind: "csv", file: `${NAMED}.csv` }, "the data file"],
    [{ kind: "csv", file: `${NAMED} 1.csv and ${NAMED} 2.csv` }, "the data files"],
    [{ kind: "sheet", file: `${NAMED}.xlsx`, part: "Trips" }, "the sheet \u201cTrips\u201d of the data file"],
    [{ kind: "sheet", file: `${NAMED}.xlsx`, part: "Costs and sales" }, "the sheet \u201cCosts and sales\u201d of the data file"],
    [
      { kind: "sheet", file: `${NAMED}.xlsx`, part: "\u201cSpring\u201d and \u201cAutumn\u201d" },
      "the sheets \u201cSpring\u201d and \u201cAutumn\u201d of the data file",
    ],
    [{ kind: "sheet", file: `${NAMED}.xlsx`, part: "\u201cSpring\u201d and 3 more" }, "the sheets \u201cSpring\u201d and 3 more of the data file"],
    [{ kind: "sheet", file: `${NAMED}.xlsx` }, "the data file"],
    [{ kind: "notebook", file: `${NAMED}.ipynb` }, "the notebook"],
    [{ kind: "doc-table", file: `${NAMED}.docx`, part: "table 2" }, "table 2 of the report"],
    [{ kind: "doc-table", file: `${NAMED}.docx`, part: "table of" }, "the report"],
    [{ kind: "pdf-table", file: `${NAMED}.pdf`, part: "table 3 on page 4" }, "table 3 on page 4 of the report"],
    [{ kind: "pdf-figure", file: `${NAMED}.pdf`, part: "figure 5 on page 2" }, "figure 5 on page 2 of the report"],
    [{ kind: "pdf-figure", file: `${NAMED}.pdf` }, "a graph in the report"],
    [{ kind: "picture", file: `${NAMED}.png` }, "a picture"],
    [{ kind: "picture", file: `${NAMED}.docx`, part: "figure 2" }, "a picture in the report"],
    [{ kind: "references", file: `${NAMED}.bib` }, "the references"],
  ] as [Source, string][]) {
    is(`comes from ${says}`, whereFrom(from) === says, whereFrom(from));
    is(`and the visitor's copy says the same: ${says}`, whereFrom(unnamed(from)) === says, whereFrom(unnamed(from)));
  }
  for (const [from, says] of [
    [{ kind: "typed", file: `${NAMED}.docx` }, "Read from the write-up."],
    [{ kind: "typed", file: "" }, "Read from the write-up."],
    [{ kind: "csv", file: `${NAMED}.csv` }, "Read from the data file."],
    [{ kind: "csv", file: `${NAMED}.csv`, part: "Autumn" }, "Read from the data file, Autumn."],
    [{ kind: "csv", file: `${NAMED} 1.csv and ${NAMED} 2.csv` }, "Read from the data files."],
    [{ kind: "csv", file: `${NAMED} 1.csv, 2.csv and 3.csv` }, "Read from the data files."],
    [{ kind: "csv", file: `${NAMED} 1.csv and 5 more` }, "Read from the data files."],
    [{ kind: "csv", file: "salt and sand.csv" }, "Read from the data file."],
    [{ kind: "sheet", file: `${NAMED}.xlsx`, part: "Trips" }, "Read from the data file, Trips."],
    [{ kind: "sheet", file: `${NAMED}.xlsx`, part: "2025" }, "Read from the data file, sheet 2025."],
    [
      { kind: "sheet", file: `${NAMED}.xlsx`, part: "\u201cSpring\u201d and \u201cAutumn\u201d" },
      "Read from the data file, \u201cSpring\u201d and \u201cAutumn\u201d.",
    ],
    [{ kind: "notebook", file: `${NAMED}.ipynb` }, "Read from the notebook."],
    [{ kind: "doc-table", file: `${NAMED}.docx`, part: "table 2" }, "Read from the report, table 2."],
    [{ kind: "doc-table", file: `${NAMED}.docx`, part: "table of" }, "Read from the report."],
    [{ kind: "pdf-table", file: `${NAMED}.pdf`, part: "table 3 on page 4" }, "Read from the report, table 3 on page 4."],
    [{ kind: "pdf-figure", file: `${NAMED}.pdf`, part: "figure 5 on page 2" }, "Read off figure 5 on page 2 of the report."],
    [{ kind: "pdf-figure", file: `${NAMED}.pdf`, part: "page 1" }, "Read off page 1 of the report."],
    [{ kind: "pdf-figure", file: `${NAMED}.pdf` }, "Read off a graph in the report."],
    [{ kind: "picture", file: `${NAMED}.png` }, "Read off a picture."],
    [{ kind: "picture", file: `${NAMED}.docx`, part: "figure 2" }, "Read off a picture in the report, figure 2."],
    [{ kind: "references", file: `${NAMED}.bib` }, "Read from the references."],
  ] as [Source, string][]) {
    is(says, sourceSaid(from) === says, sourceSaid(from));
    const bare = unnamed(from);
    is(`${says} And without the name`, sourceSaid(bare) === says && !/Anna|B123/.test(JSON.stringify(bare)), JSON.stringify(bare), sourceSaid(bare));
  }

  /* A whole graph, from one file and from two. */
  const rows: (string | number)[][] = [
    ["Pot", "Pouring time (s)"],
    ["Clay", 158.1],
    ["Clay", 159.5],
    ["Tin", 121.2],
    ["Tin", 119.9],
  ];
  {
    const r = ask(await withFile(`${NAMED}.csv`, rows, "# Pots\n\nClay pots took 158.8 seconds on average to pour and tin ones 120.6.\n"), {
        kind: "dots",
        measure: "Pouring time, s",
        file: { table: `${NAMED}.csv`, y: ["Pouring time (s)"], by: "Pot", how: "average" },
        title: "Clay pots took longer to pour than tin ones",
        finding: "Clay pots took 158.8 seconds on average to pour and tin ones 120.6.",
      }),
      html = r.g ? figure(r.g, [720, 360]).html : "";
    is("a graph from a file is drawn", !!r.g, r.cant);
    is("and nothing on it is the file's name", !!html && !/Anna|B1234567/.test(html), /[^<>]*(?:Anna|B1234567)[^<>]*/.exec(html)?.[0]);
    is("it says where the numbers came from", html.includes("Read from the data file."), /Read [^<]*/.exec(html)?.[0]);
  }

  /* Which figure of a report a graph is. */
  for (const [caption, want] of [
    ["Figure 1: Figure 5. Tides at the pier", "figure 5 on page 2"],
    ["Fig. 2. Figure 7: Tides", "figure 7 on page 2"],
    ["Figure 3: Tides at the pier", "figure 3 on page 2"],
    ["Figure 3: Tides at the pier, as in Figure 7", "figure 3 on page 2"],
    ["Figure 4.2 Tides", "figure 4.2 on page 2"],
    ["Tides at the pier", "page 2"],
    [null, "page 2"],
  ] as const)
    is(
      `${caption}: ${want}`,
      partOf({ page: 2, caption } as Parameters<typeof partOf>[0]) === want,
      partOf({ page: 2, caption } as Parameters<typeof partOf>[0]),
    );

  /* A graph drawn in a report, drawn again: nothing a visitor reads names the file or speaks to the student. */
  for (const name of ["a07-errorline", "v1-rings-over", "v2-row-over", "v3-box-widths", "a08-sns-hist"]) {
    const [t] = await shaped(name),
      d = redrawn({ ...t!, from: { ...t!.from, file: `${NAMED}.pdf` } }, { title: "Tides at the pier" }, null);
    is(`${name}: it is drawn again`, "g" in d, "cant" in d ? d.cant : "");
    if (!("g" in d)) continue;
    const html = figure(d.g, [720, 360], { id: "s" }).html,
      words = `${html.replace(/<style[^>]*>[^]*?<\/style>/g, " ").replace(/<[^>]*>/g, " ")} ${(d.g.recipe.notes ?? []).join(" ")}`;
    is(
      `${name}: it says it was read off the report`,
      /Read off (?:figure [\d.]+ on )?page \d+ of the report\./.test(html),
      /Read [^<]*/.exec(html)?.[0],
    );
    is(`${name}: no file's name`, !/Anna|B1234567/.test(html), /[^<>]*(?:Anna|B1234567)[^<>]*/.exec(html)?.[0]);
    is(
      `${name}: nothing said to the student`,
      !/\b(?:you|your|yours|ours)\b/i.test(words),
      /[^.]*\b(?:you|your|yours|ours)\b[^.]*/i.exec(words)?.[0],
    );
  }
});
