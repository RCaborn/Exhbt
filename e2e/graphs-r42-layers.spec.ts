import { test } from "@playwright/test";
import { layout, type Checked } from "../components/graphs/draw";
import { ask, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { is } from "./graphs";

/** Layers lie on one another, so their rows stay in the order they lie in: slices by their depths, and the parts of a section as the student has them. */
test("layers lie on one another, so their rows stay in the order they lie in", async () => {
  /** The names of the rows from the top of the picture, as many of `names` as it has. */
  const fromTheTop = (g: Checked | undefined, names: string[], w: number): string =>
      !g
        ? "none"
        : [...layout(g, w, { id: "t" }).svg.matchAll(/<text class="[^"]*" x="[-\d.]+" y="([-\d.]+)"[^>]*>([\s\S]*?)<\/text>/g)]
            .map((m) => ({
              y: Number(m[1]),
              t: m[2]!
                .replace(/<[^>]+>/g, "")
                .replace(/[\s\u00a0]+/g, " ")
                .trim(),
            }))
            .filter((q) => names.includes(q.t))
            .sort((a, b) => a.y - b.y)
            .map((q) => q.t)
            .join(" | "),
    slices = ["0\u201310 cm", "10\u201330 cm", "30\u201360 cm"],
    both = (what: string, q: { g?: Checked; cant: string }, names: string[]) => {
      for (const w of [720, 340]) is(`${what} at ${w}`, fromTheTop(q.g, names, w) === names.join(" | "), `${q.cant} ${fromTheTop(q.g, names, w)}`);
    };

  /* 1. Slices of soil in a table that begins at the bottom, in dots, pairs and shares. */
  const soil = await wrote(
    "# Roots in the orchard\n\n| Slice | Roots | Before | After | Stones | Pieces |\n|---|---|---|---|---|---|\n| 30-60 cm | 22 | 14 | 22 | 30 | 60 |\n| 0-10 cm | 9 | 8 | 9 | 6 | 60 |\n| 10-30 cm | 41 | 12 | 41 | 12 | 60 |\n\nMost roots, 41, were between 10 and 30 cm. Stones were 30 of 60 pieces at the bottom.\n",
  );
  both(
    "slices in dots",
    ask(soil, {
      title: "Most roots, 41, were between 10 and 30 cm",
      finding: "Most roots, 41, were between 10 and 30 cm",
      measure: "Roots counted",
      oneIs: "soil slice",
      rows: [
        ["30-60 cm", "22"],
        ["0-10 cm", "9"],
        ["10-30 cm", "41"],
      ],
      strong: ["10-30 cm"],
    }),
    slices,
  );
  both(
    "slices in pairs",
    ask(soil, {
      kind: "pairs",
      title: "Roots grew most between 10 and 30 cm, from 12 to 41",
      finding: "Roots grew from 12 to 41 between 10 and 30 cm",
      measure: "Roots counted",
      oneIs: "soil depth",
      across: ["Before", "After"],
      rows: [
        ["30-60 cm", "14", "22"],
        ["0-10 cm", "8", "9"],
        ["10-30 cm", "12", "41"],
      ],
      strong: ["10-30 cm"],
    }),
    slices,
  );
  both(
    "slices as parts of one whole",
    ask(soil, {
      kind: "whole",
      title: "Most roots, 41, were between 10 and 30 cm",
      finding: "Most roots, 41, were between 10 and 30 cm",
      measure: "Roots counted",
      oneIs: "pit",
      acrossName: "Soil depth",
      across: ["30-60 cm", "0-10 cm", "10-30 cm"],
      rows: [["Orchard", "22", "9", "41"]],
    }),
    slices,
  );

  const kiln = await wrote(
    "# Pots in the kiln\n\n| Layer | Whole | Broken |\n|---|---|---|\n| Layer 1 | 14 | 6 |\n| Layer 2 | 19 | 1 |\n| Layer 3 | 8 | 12 |\n| Layer 4 | 16 | 4 |\n\nLayer 3 lost most, 12 of 20.\n",
  );
  both(
    "numbered layers in sides",
    ask(kiln, {
      kind: "sides",
      title: "Layer 3 lost most pots, 12 against 1 in layer 2",
      finding: "Layer 3 lost most pots, 12",
      measure: "Pots",
      oneIs: "layer",
      across: ["Whole", "Broken"],
      rows: [
        ["Layer 1", "14", "6"],
        ["Layer 2", "19", "1"],
        ["Layer 3", "8", "12"],
        ["Layer 4", "16", "4"],
      ],
      strong: ["Layer 3"],
    }),
    ["Layer 1", "Layer 2", "Layer 3", "Layer 4"],
  );

  /* 2. Named layers, with nothing in their names to say which lies over which: as the student has them. */
  const wall = await wrote(
      "# A wall in section\n\n| Layer | Thickness (mm) |\n|---|---|\n| Render | 15 |\n| Blockwork | 100 |\n| Insulation | 80 |\n| Plaster | 12 |\n\nThe wall is 207 mm thick.\n",
    ),
    parts = (measure: string) =>
      ask(wall, {
        kind: "whole",
        title: "The wall is 207 mm thick",
        finding: "The wall is 207 mm thick",
        measure,
        oneIs: "wall",
        across: ["Render", "Blockwork", "Insulation", "Plaster"],
        rows: [["Wall", "15", "100", "80", "12"]],
      });
  both("thicknesses that lie on one another", parts("Thickness, mm"), ["Render", "Blockwork", "Insulation", "Plaster"]);

  /* 3. Their opposites: the parts of any other whole go by size, and so do things that only have a thickness. */
  const spent = await wrote(
    "# What the club spent\n\n| On | Pounds |\n|---|---|\n| Kit | 15 |\n| Hall | 100 |\n| Travel | 80 |\n| Prizes | 12 |\n\nThe club spent 207 pounds.\n",
  );
  both(
    "money by size",
    ask(spent, {
      kind: "whole",
      title: "The club spent £207",
      finding: "The club spent £207",
      measure: "Spent, £",
      oneIs: "club",
      across: ["Kit", "Hall", "Travel", "Prizes"],
      rows: [["Club", "15", "100", "80", "12"]],
    }),
    ["Hall", "Travel", "Kit", "Prizes"],
  );
  const paint = await wrote(
    "# Paint on four panels\n\n| Paint | Film thickness (um) |\n|---|---|\n| Alkyd | 40 |\n| Epoxy | 95 |\n| Acrylic | 30 |\n| Zinc | 70 |\n\nEpoxy was thickest at 95.\n",
  );
  both(
    "paints by their film's thickness",
    ask(paint, {
      title: "Epoxy left the thickest film, 95 µm",
      finding: "Epoxy left the thickest film, 95",
      measure: "Film thickness, um",
      oneIs: "paint",
      rows: [
        ["Alkyd", "40"],
        ["Epoxy", "95"],
        ["Acrylic", "30"],
        ["Zinc", "70"],
      ],
      strong: ["Epoxy"],
    }),
    ["Epoxy", "Zinc", "Alkyd", "Acrylic"],
  );
});
