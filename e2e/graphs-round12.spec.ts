import { test } from "@playwright/test";
import { anothers } from "../lib/graphs/anothers";
import { fill } from "../components/graphs/draw/text";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { offersOf } from "../lib/graphs/offers";
import { type Offer } from "../lib/graphs/forms/types";
import { type Table } from "../lib/graphs/table";
import { csv, file } from "./fixtures/graphs/cases/book";
import { drawn, material } from "./fixtures/graphs/cases/forms-kit";
import { chance, mean, type Cells } from "./fixtures/graphs/cases/made-worked";
import { is } from "./graphs";

/** What the last join brought out: a column known by its code or by its words, a slope said in round words, a fitted line before a plain one, a scale's name that is another column's, and a "highest" in rows that share a name. */
test("what the last join brought out", async () => {
  const works = (t: Table) => t.cols.filter((c) => c.work),
    list = (o: Offer[]) => o.map((q) => `${q.id} ${q.form} ${q.table}: ${q.says}`).join(" | "),
    r2 = (v: number, d = 2) => Number(v.toFixed(d));

  /* ---- 1. A sum may use a column's code, or the words the write-up gives for it: either is the column, and neither has to be both. */
  {
    const r = chance(17),
      paint = (seed: number, code: string, long: string, other: string, unit: string, says: (a: string) => string): [Cells, string] => {
        const rows: Cells = [["Brand", `${code} (${unit})`, `${other} (m2)`]],
          q = chance(seed);
        for (let i = 0; i < 24; i++) rows.push([["Elm", "Oak", "Fir", "Yew"][i % 4]!, r2(3 + q() * 3 + (i % 4)), r2(9 + q() * 2 + (i % 4) * 1.5, 1)]);
        const of = (b: string) =>
          mean(
            rows
              .slice(1)
              .filter((x) => x[0] === b)
              .map((x) => Number(x[2]) ** 2 / Number(x[1])),
          );
        return [
          rows,
          `# Which paint goes furthest?\n\nI painted a wall six times with each brand. Cost was noted as ${long} (${code}). ${says(code)}\n\nThe mean value score was ${of("Elm").toFixed(1)} for Elm, ${of("Oak").toFixed(1)} for Oak, ${of("Fir").toFixed(1)} for Fir and ${of("Yew").toFixed(1)} for Yew.\n`,
        ];
      };
    for (const [n, code, long, says] of [
      ["by its code", "PPL", "price per litre", (c: string) => `The value score was coverage squared divided by ${c}.`],
      ["by its words", "PPL", "price per litre", () => "The value score was coverage squared divided by price per litre."],
      ["by another code", "CPT", "cost per tin", (c: string) => `The value score was coverage squared divided by ${c}.`],
    ] as [string, string, string, (c: string) => string][]) {
      const [rows, report] = paint(5, code, long, "Coverage", "£", says),
        m = await material("paint.csv", rows, report),
        w = works(m.tables[0]!)[0];
      is(
        `a sum that names a column ${n} is worked out`,
        !!w && /value score/i.test(w.name),
        `${m.tables[0]!.cols.map((c) => `${c.name} [${c.say ?? ""}] ${c.alias ?? ""}`).join(", ")}`,
      );
      if (w) is(`${n}: the first row`, Math.abs(w.num![0]! - Number(rows[1]![2]) ** 2 / Number(rows[1]![1])) < 0.01, w.num![0]);
    }
    const [rows, report] = paint(5, "PPL", "price per litre", "Coverage", "£", () => "The value score was gloss squared divided by drying time."),
      m = await material("paint.csv", rows, report);
    is(
      "a sum of two things that aren't in the file isn't",
      !works(m.tables[0]!).length,
      works(m.tables[0]!)
        .map((c) => c.work!.sum)
        .join(),
    );
    void r;
  }

  /* ---- 2. "Nearly 4 more words a minute for every hour" says 3.7, and the sentence names what it is. A number that isn't the slope in any rounding names no line. */
  const spread = (seed: number, n: number, x: [number, number], line: (v: number) => number, noise: number, d = 1): [number, number][] => {
    const r = chance(seed);
    return Array.from({ length: n }, () => {
      const a = r2(x[0] + r() * (x[1] - x[0]), d);
      return [a, r2(line(a) + (r() - 0.5) * noise, d)] as [number, number];
    });
  };
  const slopeOf = (p: [number, number][]) => {
    const mx = mean(p.map((q) => q[0])),
      my = mean(p.map((q) => q[1]));
    return p.reduce((s, q) => s + (q[0] - mx) * (q[1] - my), 0) / p.reduce((s, q) => s + (q[0] - mx) ** 2, 0);
  };
  {
    const P = spread(3, 60, [0, 12], (v) => 88 + 3.9 * v, 16),
      k = slopeOf(P),
      rOf = (() => {
        const mx = mean(P.map((q) => q[0])),
          my = mean(P.map((q) => q[1]));
        return (
          P.reduce((a, q) => a + (q[0] - mx) * (q[1] - my), 0) /
          Math.sqrt(P.reduce((a, q) => a + (q[0] - mx) ** 2, 0) * P.reduce((a, q) => a + (q[1] - my) ** 2, 0))
        );
      })(),
      rows: Cells = [["Reader", "Hours practised", "Words read a minute"], ...P.map(([a, b], i): (string | number)[] => [`R${i + 1}`, a, b])],
      told = (s: string) =>
        `# Does practice make faster readers?\n\nSixty people said how many hours they had practised, and I timed them reading. The slope of the fitted line was ${s}, with r = ${rOf.toFixed(2)}.\n`,
      fits = async (s: string) =>
        offersOf(await material("reading.csv", rows, told(s))).filter((o) => o.form === "curve" && o.set?.kind === "fitted");
    const up = Math.ceil(k);
    is("the made-up slope is just under a whole number", up - k > 0.05 && up - k < 0.5, k);
    is(
      `"nearly ${up} words a minute per hour" is the fitted line for ${k.toFixed(2)}`,
      (await fits(`nearly ${up} words a minute per hour practised`)).length === 1,
      list(offersOf(await material("reading.csv", rows, told(`nearly ${up} words a minute per hour practised`)))),
    );
    is(`and so is "${k.toFixed(1)}"`, (await fits(`${k.toFixed(1)} words a minute per hour practised`)).length === 1);
    is(`"${up + 2}" isn't`, !(await fits(`${up + 2} words a minute per hour practised`)).length);
    is(`nor is "${(k + 0.4).toFixed(1)}"`, !(await fits(`${(k + 0.4).toFixed(1)} words a minute per hour practised`)).length);
  }

  /* ---- 3. The line the write-up fitted comes first, and no plain line or cloud of the same readings stands beside it. Without a fit they stay. */
  {
    const make = (
      seed: number,
      name: string,
      heads: [string, string, string],
      line: (v: number) => number,
      x: [number, number],
      noise: number,
      what: (k: string) => string,
    ): [string, Cells, string] => {
      const P = spread(seed, 48, x, line, noise),
        rows: Cells = [heads, ...P.map(([a, b], i): (string | number)[] => [`${heads[0]} ${i + 1}`, a, b])];
      return [name, rows, what(slopeOf(P).toFixed(name === "kiln.csv" ? 4 : 2))];
    };
    const CASES = [
      make(
        9,
        "wards.csv",
        ["Ward", "Homes with no car (%)", "Bus trips per person"],
        (v) => 20 + 1.4 * v,
        [8, 62],
        22,
        (k) =>
          `# Who takes the bus?\n\nI set bus trips against homes with no car for 48 wards. The slope of the fitted line was ${k} trips per point, so wards with fewer cars made more trips.\n`,
      ),
      make(
        12,
        "kiln.csv",
        ["Tile", "Firing temperature (C)", "Shrinkage (%)"],
        (v) => 0.0196 * v - 12,
        [900, 1180],
        2.4,
        (k) =>
          `# How far do tiles shrink?\n\nForty-eight tiles were fired and measured. The slope of the fitted line was ${(Number(k) * 100).toFixed(2)}% for every 100 degrees, and hotter firing shrank them more.\n`,
      ),
    ];
    for (const [f, rows, report] of CASES) {
      const m = await material(f, rows, report),
        o = offersOf(m);
      is(`${f}: the fitted line is offered first`, o[0]?.form === "curve" && o[0].set?.kind === "fitted", list(o));
      is(
        `${f}: and no plain line or cloud of the same`,
        !o.slice(1).some((q) => q.view?.form === "cloud" || (q.form === "curve" && q.set?.kind === "line" && !q.set.cuts && !q.set.months)),
        list(o),
      );
      const plain = offersOf(await material(f, rows, report.replace(/The slope of the fitted line was [^,]*,/, "I drew them on one chart,")));
      is(`${f}: with no fit in the write-up none is offered`, !plain.some((q) => q.set?.kind === "fitted"), list(plain));
    }
  }

  /* ---- 4. An answer's name for a scale isn't written beside another column's readings. */
  {
    const r = chance(29),
      rows: Cells = [["Voltage", "Repeat", "Insert signal", "Background signal", "Noise ratio"]];
    for (const v of [60, 70, 80, 90])
      for (let k = 1; k <= 3; k++)
        rows.push([v, k, r2(1400 + v * 2 + r() * 40, 0), r2(1300 + v + r() * 30, 0), r2(4 + (80 - Math.abs(80 - v)) / 40 + r(), 2)]);
    const m = await material(
        "beam.csv",
        rows,
        "# Which voltage is best?\n\nWe took three pictures at each voltage and read the signal and the noise.\n",
      ),
      t = m.tables[0]!,
      made = (mid: string): Offer => ({
        form: "boxes",
        table: t.id,
        parts: { mid, name: "Voltage" },
        says: `${mid.toLowerCase()}, each repeat's average`,
      });
    for (const [measure, col, want] of [
      ["Noise ratio", "Insert signal", true],
      ["Insert signal, counts", "Insert signal", false],
      ["Signal from the insert", "Insert signal", false],
      ["Background signal", "Noise ratio", true],
      ["Brightness", "Insert signal", false],
      ["Average value", "Insert signal", false],
      ["Noise", "Noise ratio", false],
      ["Score", "Noise ratio", false],
      [undefined, "Noise ratio", false],
    ] as [string | undefined, string, boolean][])
      is(`"${measure}" over ${col} is ${want ? "another column's" : "let stand"}`, anothers(measure, made(col), m) === want);
  }

  /* ---- 5. "Highest at 81": three rows are 81, and they stand together by their average. */
  {
    const rows: Cells = [
        ["Kiln", "Strength mean (MPa)", "Strength SD (MPa)", "n"],
        ["Cool, a", 31.2, 2.1, 12],
        ["Cool, b", 30.4, 1.9, 12],
        ["Warm, a", 38.9, 2.6, 12],
        ["Warm, b", 40.1, 2.2, 12],
        ["Fierce, a", 41.0, 4.4, 12],
        ["Fierce, b", 33.0, 4.0, 12],
      ],
      report =
        "# How hot should the kiln be?\n\nTwelve tiles from each of two firings at each temperature were broken. The table has their average strength and standard deviation.\n",
      m = await material("kilns.csv", rows, report);
    for (const [title, stands] of [
      ["The highest average strength came from the warm kiln", true],
      ["The highest average strength came from the fierce kiln", false],
      ["The lowest average strength came from the cool kiln", true],
      ["The lowest average strength came from the fierce kiln", false],
      ["Nearly the highest average strength came from the fierce kiln", true],
      ["Strength from the fierce kiln varied most", true],
    ] as [string, boolean][]) {
      const g = drawn("boxes", m, { title, measure: "Strength", rowIs: "firing", rowsAre: "firings", strong: [] });
      is(
        `"${title}" ${stands ? "stands" : "gives way"}`,
        !!g && (g.recipe.origin !== "code") === stands,
        g ? `${fill(g.recipe.title, g.recipe)} | ${g.recipe.misses?.join("; ")}` : "nothing drawn",
      );
    }
  }

  /* ---- 6. The whole road: an answer that calls a scale by another column's name keeps its picture, and the scale keeps its own name. */
  {
    const rows: Cells = [
        ["Mix", "Strength mean (MPa)", "Strength SD (MPa)", "Cost index"],
        ["Plain", 31.2, 2.1, 1.0],
        ["Glass powder", 34.8, 1.9, 1.3],
        ["Rice husk ash", 38.9, 2.6, 0.9],
        ["Both", 36.1, 4.4, 1.2],
      ],
      files = [
        file(
          "report.md",
          "# Greener concrete\n\nTwelve cubes of each mix were crushed at 28 days. The table has their average strength and standard deviation, and what each costs beside plain concrete.\n",
        ),
        csv("mixes.csv", rows),
      ],
      { paper } = await planOf(files),
      o = paper.offers?.find((q) => q.form === "boxes");
    is("the spread of each mix is offered", !!o, list(paper.offers ?? []));
    if (o) {
      const a = {
          finding: "Rice husk ash made the strongest concrete.",
          kind: "picture",
          measure: "Cost index",
          across: [],
          acrossName: "",
          rows: [],
          rowIs: "mix",
          rowsAre: "mixes",
          strong: ["Rice husk ash"],
          limit: { value: "", name: "", on: "" },
          title: "Rice husk ash made the strongest concrete",
          note: { text: "", on: "", at: "" },
          tested: "",
          file: { table: "", form: o.id!, x: "", y: [], by: "" },
        },
        d = graphOf(paper.m, paper, a),
        g = d.show === "none" ? undefined : d[d.show];
      is(
        "its scale is never called a cost",
        !!g && !Object.values(g.recipe.names ?? {}).some((n) => /cost/i.test(n)),
        JSON.stringify(g?.recipe.names),
      );
    }
  }
});
