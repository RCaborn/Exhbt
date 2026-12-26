import { test } from "@playwright/test";
import { formOf, read } from "../lib/graphs/forms/all";
import { layout } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { keeps } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

test("r15-asked-draw", async () => {
  /** Every shape of forms/asked.ts at three widths, in all eight looks, as a tile, under a press, in the hidden table and after an edit. */
  const m = await wrote(`# The kiln

| Hour | Old kiln | New kiln |
|---|---|---|
| 0 | 20 | 21 |
| 1 | 240 | 310 |
| 2 | 460 | 590 |
| 3 | 640 | 840 |

| Glaze | Cracked | Fired | Before | After |
|---|---|---|---|---|
| Ash | 6 | 40 | 6.2 | 4.1 |
| Tin | 12 | 48 | 5.0 | 5.6 |
| Iron | 3 | 60 | 7.4 | 3.9 |
| Lead free | 9 | 36 | 6.6 | 4.8 |

The safe limit is 800 degrees. The new kiln reached 840 degrees and the old one 640.
It was bought in 1988, moved in 2003 and relined in 2019.`);
  const G = {
    lines: ask(m, {
      kind: "lines",
      title: "The new kiln reached 840 °C",
      measure: "Temperature, °C",
      across: ["0", "1", "2", "3"],
      acrossName: "Hours since lighting",
      rows: [
        ["Old kiln", "20", "240", "460", "640"],
        ["New kiln", "21", "310", "590", "840"],
      ],
      strong: ["New kiln"],
      limit: { low: "800", high: "800", name: "Safe limit", on: "values" },
      note: { text: "Door left open", on: "Old kiln", at: "2" },
      oneIs: "kiln",
    }),
    dots: ask(m, {
      title: "Tin cracked most often, 12 times",
      measure: "Pots that cracked",
      rows: [
        ["Ash", "6"],
        ["Tin", "12"],
        ["Iron", "3"],
        ["Lead free", "9"],
      ],
      strong: ["Tin"],
      oneIs: "glaze",
      note: { text: "One shelf fell", on: "Tin" },
    }),
    shares: ask(m, {
      kind: "shares",
      title: "A quarter of tin pots cracked, 25%",
      measure: "Pots that cracked, out of those fired",
      rows: [
        ["Ash", "6", "40"],
        ["Tin", "12", "48"],
        ["Iron", "3", "60"],
        ["Lead free", "9", "36"],
      ],
      strong: ["Tin"],
      oneIs: "glaze",
    }),
    pairs: ask(m, {
      kind: "pairs",
      title: "Iron fell furthest, by 3.5",
      measure: "Fault score",
      across: ["Before", "After"],
      rows: [
        ["Ash", "6.2", "4.1"],
        ["Tin", "5.0", "5.6"],
        ["Iron", "7.4", "3.9"],
        ["Lead free", "6.6", "4.8"],
      ],
      strong: ["Iron"],
      oneIs: "glaze",
    }),
    sides: ask(m, {
      kind: "sides",
      title: "Iron scored 3.9 after the change",
      measure: "Fault score",
      across: ["Before", "After"],
      rows: [
        ["Ash", "6.2", "4.1"],
        ["Tin", "5.0", "5.6"],
        ["Iron", "7.4", "3.9"],
        ["Lead free", "6.6", "4.8"],
      ],
      strong: ["Iron"],
      oneIs: "glaze",
    }),
    whole: ask(m, {
      kind: "whole",
      title: "Tin was 40% of the cracked pots",
      measure: "Pots that cracked",
      across: ["Ash", "Tin", "Iron", "Lead free"],
      rows: [["Cracked pots", "6", "12", "3", "9"]],
      strong: ["Tin"],
    }),
    cloud: ask(m, {
      kind: "cloud",
      title: "Pots fired and pots cracked, with 12 at most",
      measure: "Pots cracked",
      across: ["Pots fired", "Pots cracked"],
      rows: [
        ["Ash", "40", "6"],
        ["Tin", "48", "12"],
        ["Iron", "60", "3"],
        ["Lead free", "36", "9"],
      ],
      strong: ["Tin"],
      oneIs: "glaze",
    }),
    dates: ask(m, {
      kind: "dates",
      title: "The kiln was relined after a long life",
      rows: [
        ["Bought", "1988"],
        ["Moved", "2003"],
        ["Relined", "2019"],
      ],
      strong: ["Relined"],
      oneIs: "event",
    }),
  };
  for (const [k, o] of Object.entries(G)) {
    is(`${k}: is drawn`, !!o.g, o.cant);
    if (o.g) keeps(k, o.g, k === "dates" ? { spare: ["edit"] /* a list of dates has no number to change, and its days are its places */ } : {});
  }

  const heads = (g: (typeof G)["lines"]["g"]) => formOf("asked")!.table(read(g!)).heads.join("|");
  is("a table is no wider than it needs to be", heads(G.lines.g) === "Hours since lighting|Old kiln|New kiln", heads(G.lines.g));
  is("a share is said with its count", /12 of 48 \(25%\)/.test(formOf("asked")!.speak(read(G.shares.g!))), formOf("asked")!.speak(read(G.shares.g!)));

  /* Readings behind their averages, and averages that aren't hidden by them. */
  const rows: (string | number)[][] = [["glaze", "score"]];
  for (let i = 0; i < 80; i++) rows.push([i % 2 ? "Ash" : "Tin", 40 + ((i * 13) % 29) + (i % 2) * 6]);
  const f = await withFile("scores.csv", rows, "# Scores\n\nAsh had the higher average."),
    avg = ask(f, {
      title: "Ash scored higher than tin",
      measure: "Score",
      oneIs: "glaze",
      strong: ["Ash"],
      file: { table: "scores.csv", y: "score", x: "glaze", how: "average" },
    });
  is("averages: is drawn", !!avg.g, avg.cant);
  if (avg.g) {
    const svg = layout(avg.g, 720, { id: "a" }).svg;
    is("the single readings are faint", /gx-faded/.test(svg));
    is(
      "the averages are drawn over them",
      svg.lastIndexOf("gx-faded") < svg.lastIndexOf("gx-s-strong"),
      svg.lastIndexOf("gx-faded"),
      svg.lastIndexOf("gx-s-strong"),
    );
    keeps("averages", avg.g, { spare: ["edit"] /* the title gives no number */ });
  }

  /* A page over its words may be cut elsewhere, but its measure keeps its thousands, and nothing is told twice behind the press. */
  for (const [k, o] of Object.entries(G)) {
    if (!o.g) continue;
    const full = { ...o.g, recipe: { ...o.g.recipe, names: { ...o.g.recipe.names, v: "Average monthly footfall, thousands of visits" } } };
    full.recipe.set = { ...full.recipe.set, measure: full.recipe.names.v! };
    if (k === "lines")
      is("the measure is whole however many words are cut", /thousands of|of visits/.test(layout(full, 720, { id: "t", thrift: 3 }).svg));
    const told = [...figure(o.g, [720, 340], { id: "p" }).html.matchAll(/<li>(.*?)<\/li>/g)].map((q) => q[1]);
    is(`${k}: nothing is told twice`, new Set(told).size === told.length, told.join(" | "));
  }
});
