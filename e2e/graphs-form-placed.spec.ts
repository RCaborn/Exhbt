import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { formOf } from "../lib/graphs/forms/all";
import { read } from "../lib/graphs/forms";
import { find, holdsIn } from "../lib/graphs/forms/placed-read";
import { recounted } from "../lib/graphs/recount";
import { drawn, edited, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { NOT, TABLES } from "./fixtures/graphs/cases/placed/tables";
import { is } from "./graphs";
import "./fixtures/graphs/cases/book";
import "../lib/graphs/graph5";

/** Cases placed by two worked-out numbers: found by their headings alone, never offered for a table of what each measure adds, and each picture through everything a form keeps. */
test("the placed form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const F = formOf("placed")!,
    title = (g: NonNullable<ReturnType<typeof drawn>>) => fill(g.recipe.title, g.recipe);
  const all = Object.fromEntries(
    await Promise.all(
      Object.entries(TABLES).map(async ([k, v]) => {
        const m = await material(`${k}.csv`, v.rows, v.report);
        return [k, { v, m, g: drawn("placed", m, { strong: [], ...v }), p: m.tables.flatMap((t) => find(t, m) ?? [])[0] }] as const;
      }),
    ),
  );
  const fact = (k: string, key: string) => F.facts(read(all[k]!.g!)).find((f) => f.key === key);

  /* what is found */
  is("the shares of a PCA from its own headings", all.leaves!.p?.first === "First component" && all.leaves!.p.holds?.join() === "48.2,21.7");
  is(
    "notes on top, a gap and a word in capitals",
    all.soil!.p?.parts.by === "land use" && fact("soil", "n")!.value === 33 && fact("soil", "groups")!.value === 4,
  );
  is("a map has no share and no name of a scale", all.cells!.p?.way === "map" && !all.cells!.p.holds && fact("cells", "groups")!.value === 7);
  is(
    "the vowels, the second resonance along",
    all.tokens!.p?.way === "vowel" && all.tokens!.p.parts.x === "F2" && all.tokens!.p.parts.by === "Vowel",
  );
  is("the same vowels twice", all.speakers!.p?.joined === true && all.speakers!.p.parts.name === "word");
  is("a table with no groups", !all.cities!.p?.parts.by && all.cities!.p?.holds?.join() === "41,19");
  for (const [t, want] of [
    ["The first component holds 52% of the variation and the second 13%.", "52,13"],
    ["PC1 (48.2 %) and PC2 (21 %) were kept.", "48.2,21"],
    ["Variance explained: PC1 52.1%, PC2 13.0%", "52.1,13"],
    ["The first two components hold 61% and 12%.", "61,12"],
    ["Axis 1: 31.2%, Axis 2: 18%", "31.2,18"],
    ["52% of tracks were folk and 13% house.", ""],
  ] as const)
    is(`the shares in "${t}"`, (holdsIn(t)?.join() ?? "") === want, String(holdsIn(t)));
  {
    const m = await material(
        "a.csv",
        [
          ["id", "kind", "PC1", "PC2"],
          ...[
            [0, 0],
            [2, 0],
            [1, 1],
            [0, 1],
            [9.1, 0],
          ].map(([x, y], i) => [`a${i}`, "Loud", x!, y!]),
          ...[
            [10, 0],
            [12, 0],
            [11, 1],
            [10, 1],
            [11, 2],
          ].map(([x, y], i) => [`b${i}`, "Quiet", x!, y!]),
        ],
        "# Sounds\n\nA PCA of ten sounds. One loud sound, a4, landed with the quiet ones.",
      ),
      g = drawn("placed", m, { title: "9 of 10 sounds sit nearest their own kind", strong: [] })!,
      V = F.facts(read(g));
    is(
      "how many stand nearest their own middle, by hand",
      V.find((f) => f.key === "own")!.value === 9 && V.find((f) => f.key === "to:Loud:Quiet")!.value === 1 && /^9 of 10/.test(title(g)),
      title(g),
    );
    is("the one that strayed has its name", /\ba4\b/.test(seen(g)), seen(g));
  }

  /* what places nothing */
  for (const [k, v] of Object.entries(NOT)) {
    const m = await material(`${k}.csv`, v.rows, v.report),
      o = m.tables.flatMap((t) => F.offers(t, m));
    is(`${k}: nothing is offered`, !o.length, o.map((q) => q.says).join());
  }
  for (const [k, v] of Object.entries(all)) {
    const o = v.m.tables.flatMap((t) => F.offers(t, v.m));
    is(`${k}: one offer of 14 words at most`, o.length === 1 && o[0]!.says.split(/\s+/).length <= 14, o.map((q) => q.says).join());
  }

  /* each picture, under each title a student could give, and never under one that isn't so */
  for (const [k, { v, m, g }] of Object.entries(all)) {
    keeps(k, g, { spare: ["edit"] /* one case can't turn a title round that has none of the picture's numbers */ });
    is(`${k}: the title given stands`, !!g && title(g) === v.title, g ? `${title(g)} ${g.recipe.misses?.join()}` : "");
    for (const t of v.also) {
      const q = drawn("placed", m, { strong: [], ...v, title: t });
      is(`${k}: "${t}" stands`, !!q && title(q) === t, q ? `${title(q)} | ${q.recipe.misses?.join()}` : "");
    }
    for (const t of v.not) {
      const q = drawn("placed", m, { strong: [], ...v, title: t });
      is(`${k}: "${t}" doesn't`, !!q && title(q) !== t, q?.recipe.misses?.join());
    }
  }
  {
    const g = drawn("placed", all.soil!.m, { strong: [], ...all.soil!.v, title: "32 of 33 cores sit nearest their own group's middle" })!;
    keeps("a count in the title", g);
    const G = read(g),
      i = Array.from({ length: G.n }, (_, k) => k).find((k) => G.col("by")!.v![k] === 0)!,
      e = recounted(edited(edited(g, { part: "x", row: i, to: -9 }), { part: "y", row: i, to: -9 }));
    is("a case moved far off is counted again", !/^32 of 33/.test(title(e)), title(e));
  }
  /* a finished table in the write-up alone, and from an answer that names the offer, through graphOf, as a real one arrives */
  {
    const { file } = await import("./fixtures/graphs/cases/book"),
      { graphOf, planOf } = await import("../lib/graphs/graph5"),
      cell = (v: unknown) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? "")),
      md = ([h, ...r]: (string | number)[][]) => [h!, h!.map(() => "---"), ...r].map((q) => `| ${q.join(" | ")} |`).join("\n");
    const road = async (k: string, files: Parameters<typeof planOf>[0], v: (typeof TABLES)[string]) => {
      const { paper } = await planOf(files),
        offer = (paper.offers ?? []).find((o) => o.form === "placed"),
        d = graphOf(paper.m, paper, {
          finding: v.title,
          kind: "dots",
          measure: v.measure ?? "",
          across: [],
          acrossName: "",
          rows: [],
          rowIs: v.rowIs ?? "",
          rowsAre: v.rowsAre ?? "",
          strong: v.strong ?? [],
          limit: { value: "", name: "", on: "" },
          title: v.title,
          note: { text: "", on: "", at: "" },
          tested: "",
          file: { table: "", form: offer?.id ?? "", x: "", y: [], by: "" },
        }),
        g = d.show === "none" ? null : d[d.show];
      is(
        `${k}: from the answer to the picture`,
        !!g && g.recipe.form === "placed" && fill(g.recipe.title, g.recipe) === v.title,
        `${d.show} ${g?.recipe.form} ${g ? fill(g.recipe.title, g.recipe) : ""}`,
      );
    };
    for (const [k, v] of Object.entries(TABLES))
      await road(k, [file(`${k}.csv`, v.rows.map((r) => r.map(cell).join(",")).join("\n")), file("report.md", v.report)], v);
    for (const k of ["cities", "speakers"]) {
      const v = TABLES[k]!;
      await road(`${k}, in the write-up alone`, [file("report.md", `${v.report}\n\n${md(v.rows)}\n\nThat is every one of them.`)], v);
    }
  }
});
