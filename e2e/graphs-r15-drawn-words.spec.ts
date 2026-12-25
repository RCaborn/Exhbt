import { test } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { sideOf } from "../lib/graphs/drawn/axes";
import { UNSURE, hasSentence, whyNot } from "../lib/graphs/drawn/reasons";
import { signOf } from "../lib/graphs/drawn/signs";
import { runsOf } from "../lib/graphs/drawn/words";
import { figureTable, setsCalled } from "../lib/graphs/pdf-drawn";
import { drawnPdf, graphsOf, truth } from "./fixtures/graphs/cases/drawn-kit";
import { is } from "./graphs";
import { READER } from "./fixtures/graphs/cases/where";

/** What a student is told and shown of a graph in a PDF: what its columns are called, what was left out, and why a graph stays as it is. */
test("what a student is told and shown of a graph in a PDF", async () => {
  const head = async (id: string, k = 0) => graphsOf(await drawnPdf(id))[k]?.head.join(" | ") ?? "";
  const heads: [string, string, string][] = [
    ["p10-grouped", "Name | Pupils (%) | Travel", "the key's own title"],
    ["p20-lines", "Week | Growth (mm) | Temperature", "names that are all degrees"],
    ["p26-log", "Hours | CFU/mL | Strain", "the word all the names start with"],
    [
      "r05-gg-box-hue",
      "Dose (mg/day) | Supplement | Tooth length lowest | Tooth length lower quarter | Tooth length median | Tooth length upper quarter | Tooth length highest",
      "five numbers under one heading",
    ],
    ["r10-barplot", "Name | Value | Sex", "men and women"],
    ["l01-columns", "Name | Trees (thousands) | Year", "names that are all years"],
    ["l06-lines", "Name | Value (°C) | Set", "a title that is only a unit"],
    ["r14-facet", "wt | mpg", "titles that stand once for six panels"],
    ["s01-minus-painted", "Angle θ (rad) | ΔE (μV) | Set", "letters painted as shapes"],
    ["s02-raised-title", "λ | log₁₀ dose (g m⁻²)", "a letter by itself, and raised and lowered numbers"],
    ["p44-caption-close", "Distance from west end (m) | Long axis (mm)", "a caption as large as the title, straight under it"],
  ];
  for (const [id, want, why] of heads) is(`${id}: ${why}`, (await head(id)) === want, await head(id));

  is("dates", setsCalled(["16 October", "20 February"], undefined, null, []) === "Date");
  is("light", setsCalled(["100 W/m²", "900 W/m²"], undefined, null, []) === "Light");
  is("the caption's own word", setsCalled(["V1", "V2"], undefined, "Figure 2: Concentration for each volunteer", []) === "Volunteer");
  {
    // The report's own table can say what the names in the key are.
    const g = {
        page: 1,
        status: "read",
        confidence: 1,
        x: { scale: "linear" },
        y: { scale: "linear" },
        xLabel: "Time (h)",
        yLabel: "Dose",
        notes: [],
        series: ["V1", "V2"].map((name) => ({
          name,
          kind: "line",
          points: [
            [0, 1],
            [1, 2],
          ],
        })),
      } as unknown as Parameters<typeof figureTable>[0],
      table = (head: string[], rows: string[][]) => ({ from: { kind: "doc-table" as const, file: "a.pdf", part: "page 1" }, head, rows }),
      people = table(
        ["Volunteer", "Peak"],
        [
          ["V1", "3"],
          ["V2", "4"],
        ],
      );
    is("a table that lists them", figureTable(g, "a.pdf", [people])?.head[2] === "Volunteer");
    is(
      "two tables that say different things",
      figureTable(g, "a.pdf", [
        people,
        table(
          ["Tank", "Depth"],
          [
            ["V1", "3"],
            ["V2", "4"],
          ],
        ),
      ])?.head[2] === "Set",
    );
    const bare = { ...g, series: g.series.map((s) => ({ ...s, name: null })) } as typeof g;
    is(
      "lines with no names are numbered",
      figureTable(bare, "a.pdf")
        ?.rows.map((r) => r[2])
        .join() === "Line 1,Line 1,Line 2,Line 2" && figureTable(bare, "a.pdf")?.head[2] === "Line",
    );
  }
  {
    // A set with no name that says only what another set says is counted once; two the key leaves out stay two.
    const base = {
        page: 1,
        status: "read",
        confidence: 1,
        x: { scale: "linear" },
        y: { scale: "linear" },
        xLabel: "Hours",
        yLabel: "Dose",
        notes: [],
      },
      at = [
        [0.1, 0.5],
        [0.2, 0.4],
        [0.3, 0.2],
      ],
      points = [
        [0, 1],
        [1, 2],
        [2, 4],
      ],
      graph = (series: unknown[]) => figureTable({ ...base, series } as unknown as Parameters<typeof figureTable>[0], "a.pdf"),
      line = { name: null, kind: "line", points, at };
    const picked = graph([line, { name: null, kind: "points", points: points.slice(1), at: at.slice(1) }]);
    is("dots picked out are counted once", picked?.rows.length === 3 && picked.head.length === 2, picked?.rows.length);
    is("and it is said", !!picked?.notes?.some((n) => /counted once/.test(n)));
    const moved = at.map(([x, y]) => [x!, y! + 0.01]),
      apart = graph([line, { name: null, kind: "points", points: points.map(([x, y]) => [x!, y! - 0.1]), at: moved }]);
    is("dots of their own stay", apart?.rows.length === 6, apart?.rows.length);
    const three = graph([
      { ...line, name: "A" },
      { ...line, at: moved },
      { ...line, at: moved.map(([x, y]) => [x!, y! + 0.1]) },
    ]);
    is("two unnamed lines stay two", new Set(three?.rows.map((r) => r[2])).size === 3, three?.rows.map((r) => r[2]).join());
  }
  is("nothing said", setsCalled(["V1", "V2"], undefined, "Figure 2: Concentration against time", []) === "Set");
  is("never a heading twice", setsCalled(["20 °C", "30 °C"], undefined, null, ["Temperature"]) === "Set");
  is("never a long sentence", setsCalled(["a", "b"], "All the readings that were taken on the second day", null, []) === "Set");

  // No table is made of the numbers along a graph's own axes.
  for (const id of ["p20-lines", "p21-lines-under-key", "p31-lines-err", "p32-bar-labels", "p36-twin"]) {
    const r = await drawnPdf(id);
    is(
      `${id}: its lettering is no table`,
      r.tables.every((t) => t.from.kind === "pdf-figure"),
      r.tables.length,
    );
  }
  // A graph left alone has its place and one sentence.
  const SENTENCE = /^[A-Z][^:;\u2014]{20,130}\.$/;
  for (const t of truth) {
    const r = await drawnPdf(t.id);
    for (const s of r.stays ?? []) {
      is(`${t.id}: one plain sentence`, SENTENCE.test(s.why), s.why);
      is(`${t.id}: and its place`, s.page === 1 && s.box[0] < s.box[2] && s.box[1] < s.box[3]);
      is(
        `${t.id}: said to the student`,
        r.problems.some((p) => p.includes(s.why)),
      );
    }
    for (const g of graphsOf(r))
      is(
        `${t.id}: notes are sentences`,
        !!g.notes?.length && g.notes.every((n) => /^(?:[A-Z]|\d+ ).*\.$/.test(n) && !/\u2014/.test(n)),
        g.notes?.join(" "),
      );
  }
  is(
    "two scales",
    (await drawnPdf("p36-twin")).stays?.[0]?.why === "This graph has two different scales, and nothing on it says which line goes with which.",
  );
  is("nothing for no reason", whyNot([]) === UNSURE);

  // Every reason in the reader has its own sentence: a new one without a sentence fails here.
  const blunt: string[] = [];
  let reasons = 0;
  for (const f of readdirSync(READER).filter((q) => q.endsWith(".ts") && q !== "reasons.ts")) {
    const src = readFileSync(join(READER, f), "utf8");
    for (const m of src.matchAll(/(?:blockers\.push|fail)\(\s*((?:[^()]|\([^()]*\))*)\)/g))
      for (const q of m[1]!.matchAll(/"((?:[^"\\]|\\.){12,})"|`((?:[^`\\]|\\.){12,})`/g)) {
        const said = (q[1] ?? q[2]!)
          .replace(/\$\{cutOff.*?\} off/, "bars run off")
          .replace(/\$\{un\.length > 1.*?\}/, "marks")
          .replace(/\$\{(?:nm|n)\} (ax|lab)/g, "x $1")
          .replace(/\$\{[^}]*\}/g, "3");
        reasons++;
        if (!hasSentence(said)) blunt.push(`${f}: ${said}`);
      }
  }
  is("reasons were found", reasons > 40, reasons);
  is("every reason has a sentence", !blunt.length, blunt.join("\n     "));

  // What was left behind is said.
  const notes = async (id: string) => graphsOf(await drawnPdf(id))[0]!.notes!.join(" ");
  is("stems aren't errors", graphsOf(await drawnPdf("s03-stems"))[0]?.head.join() === "Lag,Autocorrelation");
  is(
    "names in pieces",
    [...new Set(graphsOf(await drawnPdf("s04-two-unnamed"))[0]?.rows.map((r) => r[2]))].join() === "T_A,Fitted g⁽¹⁾(t),Line 3,Line 4",
  );
  is(
    "years between the marks",
    (await drawnPdf("s05-between-ticks")).stays?.[0]?.why ===
      "The numbers along an axis stand between its marks, so we can't tell where each one starts.",
  );
  {
    // The numbers up the side go on past the box: 0, 10, 20 beside it and 30, 40 over it.
    const item = (str: string, y: number) => ({ str, transform: [8, 0, 0, 8, 20, y], width: 9 }),
      side = (tops: number[], high = 97) =>
        sideOf(
          [36, 100, 200, 160],
          "left",
          runsOf([...[0, 10, 20].map((v) => item(String(v), 97 + 3 * v)), ...tops.map((v) => item(String(v), high + 3 * v))], [1, 0, 0, 1, 0, 0]),
          { v: [], h: [] },
        );
    is("a box that isn't the whole graph", side([30, 40])?.beyond === true);
    is("a box that is", !side([])?.beyond);
    is("a number over it on another scale", !side([30], 105)?.beyond);
  }
  {
    // A level bar the size of a letter is a minus in any font; the same bar in a form too small to be a font's isn't lettering.
    const d = [0, 106, 355, 1, 732, 355, 1, 732, 272, 1, 106, 272, 4],
      bar = signOf([0.01, 0, 0, 0.01, 50, 50], [-1021, -463, 1793, 1232], d);
    is("a painted minus", bar?.str === "\u2212", bar?.str);
  }
  is("loose dots", /loose dots stand beyond the lines of the boxes/.test(await notes("p01-box")));
  is("colours left out are said", /differ in colour too/.test(await notes("s14-colour-and-shape")));
  is("a fitted line", /line drawn through the readings is left out/.test(await notes("p16-fit")));
  is("a limit", /"Legal limit" stands at 10 and is left out/.test(await notes("p34-limit")), await notes("p34-limit"));
  is("readings off the edge", /At least 3 readings run off the edge/.test(await notes("p21-lines-under-key")));
});
