import { test } from "@playwright/test";
import { gainsaid } from "../lib/graphs/gainsaid";
import { bedsIn, runsIn } from "../lib/graphs/forms/tracks-beds";
import { graph, needs, range, spares, type File, type Row } from "./fixtures/graphs/cases/r13-a-kit";
import { is } from "./graphs";

/** A section: beds at their true thickness with the lowest at the foot, as wide as their grains are coarse, and the runs that coarsen or fine upwards. */
test("a section: beds at their true thickness with the lowest at the foot, as wide as their grains are coarse, and the runs that coarsen or fine upwards", async () => {
  const G = ["clay", "silt", "very fine sand", "fine sand", "medium sand", "coarse sand", "gravel"],
    ROCK = ["Clay", "Silt", "Sand", "Sand", "Sand", "Sand", "Gravel"],
    log = (name: string, sizes: number[], text: string, head: Row = ["Bed", "Thickness (m)", "Lithology", "Grain size"], per = 1): File => ({
      name,
      head,
      rows: sizes.map((s, i) => [i + 1, Number(((0.4 + ((i * 7) % 5) / 4) * per).toFixed(2)), ROCK[s]!, G[s]!]),
      text,
    });
  const a = await needs(
      log("delta", [0, 1, 3, 4, 0, 2, 3, 5], "# A delta section\n\nBed 1 is the lowest. Beds coarsen upwards twice."),
      "beds",
      "The delta beds coarsen upwards twice",
      { spare: ["edit"] },
    ),
    b = await needs(
      log("river", [6, 5, 3, 1, 0, 5, 4, 1, 0], "# A river bank\n\nBed 1 is the lowest. Each channel fill fines upwards."),
      "beds",
      "River beds fine upwards twice",
      { spare: ["edit"] },
    ),
    c = await needs(
      log(
        "borehole",
        [5, 4, 2, 0, 3, 1, 0],
        "# A borehole\n\nBed 1 is the top bed. Thickness was measured on the core.",
        ["Unit", "Thickness (cm)", "Sediment", "Grain size"],
        100,
      ),
      "beds",
      "The borehole goes from clay to coarse sand",
      { spare: ["edit"] },
    ),
    d = await needs(
      log("cliff", [0, 1, 0, 2, 1, 3, 0], "# A cliff\n\nBeds logged by eye from the beach up."),
      "beds",
      "Seven beds, from clay to fine sand",
      { spare: ["edit"] },
    );
  if (a) {
    const B = bedsIn(graph(a));
    is(
      "delta: beds stand on one another",
      B.every((q, i) => i === 0 || Math.abs(q.from - B[i - 1]!.to) < 1e-9),
    );
    is(
      "delta: two runs, and their beds",
      runsIn(B)
        .map((r) => `${r[0]!.name}-${r.at(-1)!.name}`)
        .join() === "1-4,5-8",
      runsIn(B)
        .map((r) => `${r[0]!.name}-${r.at(-1)!.name}`)
        .join(),
    );
    is("delta: a title that they fine upwards is caught", !!gainsaid(a, "The delta beds fine upwards"));
  }
  if (b)
    is(
      "river: runs that get finer are found",
      runsIn(bedsIn(graph(b)), -1).length === 2 && !gainsaid(b, "River beds fine upwards twice"),
      String(gainsaid(b, "River beds fine upwards twice")),
    );
  if (c) {
    const B = bedsIn(graph(c));
    is(
      "borehole: the bed called the top one is at the top, and centimetres add up to metres",
      B.at(-1)!.name === "1" && B.at(-1)!.to < 10,
      `${B.at(-1)!.name} ${B.at(-1)!.to}`,
    );
  }
  if (d) is("cliff: a wobble of a size or two is no run", runsIn(bedsIn(graph(d))).length === 0);
  await spares(
    {
      ...log("no_grain", [0, 1, 2, 3, 4, 5], "# Beds\n\nBeds and how thick."),
      head: ["Bed", "Thickness (m)", "Lithology", "Notes"],
      rows: range(6, (i) => [i + 1, 0.5 + i, ROCK[i]!, "wet"]),
    },
    "no grain size, no section",
  );
  await spares(
    {
      ...log("sieves", [0, 1, 2, 3, 4, 5], "# Sieves\n\nMass kept on each sieve by grain size."),
      head: ["Sieve", "Mass (g)", "Material", "Grain size"],
    },
    "grain sizes without a thickness are something else",
  );
  await spares(
    {
      name: "paint",
      head: ["Coat", "Thickness (mm)", "Type", "Finish"],
      rows: range(8, (i) => [i + 1, 0.2 + i / 10, "Gloss", i % 2 ? "matt" : "silk"]),
      text: "# Coats of paint\n\nHow thick each coat was.",
    },
    "a thickness of paint has no grains",
  );
  await spares(log("three", [0, 2, 4], "# Three beds\n\nBed 1 is the lowest."), "three beds are a sentence");
});
