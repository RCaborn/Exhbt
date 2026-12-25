import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { is as check } from "./graphs";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { bestStep, momentAt, stepsBy } from "../components/graphs/draw/aims";
import { layout, type Checked } from "../components/graphs/draw";
import { about, namesIn } from "../lib/graphs/forms/kit";
import { aboutRest } from "../lib/graphs/forms/orbit-lie";
import { aloneIn } from "../lib/graphs/forms/net";
import { byHalves, hadIt } from "../lib/graphs/forms/halves";
import { inOrder } from "../components/graphs/draw/order";
import { explained, explains } from "../lib/graphs/explained";

/**
 * What the title names is what is dark and what has its number: a year or a step on the bottom scale, the best by our own numbers, each half of a title, and the group
 * that had the thing. Every project here is made up for this file. Each rule has cases that need it and near misses that must not set it off.
 */
test("what the title names is what is dark and what has its number", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : (JSON.stringify(got) ?? String(got)).slice(0, 700));
  const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any;
  const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };
  const answer = (a: any) => ({
    kind: "lines",
    finding: "",
    rowIs: "",
    rowsAre: "",
    across: [],
    acrossName: "",
    strong: [],
    limit: { value: "", name: "", on: "" },
    note: { text: "", on: "", at: "" },
    tested: "",
    file: none,
    ...a,
  });
  const graph = async (files: any[], a: any) => {
    const { paper } = await planOf(files);
    return graphOf(paper.m, paper, answer(a));
  };
  /** The words of a picture that are printed large. */
  const words = (g: Checked, w: number) =>
    [...layout(g, w).svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].map((q) => ({
      cls: q[1]!,
      size: Number(/font-size[:=]"?([\d.]+)/.exec(q[1]!)?.[1] ?? 0),
      t: q[2]!.replace(/<[^>]+>/g, "").trim(),
    }));

  /* ---- a year or a step on the bottom scale ---- */
  {
    const years = Array.from({ length: 13 }, (_, i) => String(1890 + i)),
      ships = [31, 28, 33, 30, 29, 32, 27, 64, 41, 30, 28, 31, 33],
      boats = [44, 41, 43, 46, 42, 40, 43, 17, 22, 39, 38, 37, 35];
    const log = file("harbour.csv", `Year,Wrecks,Launches\n${years.map((y, i) => `${y},${ships[i]},${boats[i]}`).join("\n")}\n`),
      note = file("report.md", "# Harbour books\n\nWrecks reached 64 in 1897, and only 17 boats were launched that year.\n"),
      rows = [
        { name: "Wrecks", values: ships.map(String) },
        { name: "Launches", values: boats.map(String) },
      ];
    const d = await graph([log, note], {
        measure: "Wrecks and launches a year",
        across: years,
        acrossName: "Year",
        rows,
        strong: ["Wrecks"],
        title: "Wrecks jumped in 1897 while launches fell",
        finding: "Wrecks reached 64 in 1897.",
      }),
      g = d.plain ?? d.every;
    is("1897 is drawn", !!g, d.misses);
    if (g)
      for (const w of [340, 720]) {
        const t = words(g, w).map((q) => q.t);
        is(`${w}: both readings of the year the title names are printed`, t.includes("64") && t.includes("17"), t);
        is(`${w}: the two ends give way to it`, !t.includes("33") && !t.includes("35"), t);
      }
    is("in a year is a moment", momentAt("Wrecks jumped in 1897", "1897"));
    is("at a dose", momentAt("Growth was best at 30 mg", "30"));
    is("up to a dose is a stretch", !momentAt("Growth held up to 30 mg", "30"));
    is("until a year", !momentAt("Wrecks kept falling until 1897", "1897"));
    is("up to a named step", !momentAt("Queues stayed short up to gate 11", "11"));
    is("from a year", !momentAt("Wrecks fell from 1897", "1897"));
    const by = (t: string, steps: string[], axis = "Year", unit?: string) => stepsBy(t, steps, axis, unit).map((k) => steps[k]);
    is("a year with in", by("Eel catches collapsed in 1983", ["1981", "1982", "1983", "1984"]).join() === "1983");
    is("a length of time with the scale's unit", by("Dough was softest at 40 minutes", ["20", "40", "60"], "Rest, minutes").join() === "40");
    is(
      "a warmth",
      by("Yeast slowed at 45 °C", ["25", "35", "45"], "Bath, °C").join() === "45",
      by("Yeast slowed at 45 °C", ["25", "35", "45"], "Bath, °C"),
    );
    is("degrees", by("The bridge sagged most at 90 degrees", ["0", "90", "180"], "Turn, degrees").join() === "90");
    // Near misses: a number that is a size, a start or somebody else's measure.
    is("twenty minutes longer is a size", by("Buses took 20 minutes longer in rain", ["20", "40", "60"], "Rest, minutes").length === 0);
    is("from a year on is a stretch", by("Eel catches fell from 1982", ["1981", "1982", "1983", "1984"]).length === 0);
    is("a share isn't a place on a scale of minutes", by("Sales rose by 20%", ["20", "40", "60"], "Rest, minutes").length === 0);
    is("the upright scale's own unit", by("Pressure fell by 40 kPa", ["20", "40", "60"], "Depth, m", "kPa").length === 0);
    is("a count of things", by("40 divers rested between dives", ["20", "40", "60"], "Depth, m").length === 0);
  }

  /* ---- the best is the extreme by our own numbers ---- */
  {
    const S = ["10", "20", "30", "40"];
    is(
      "highest, with the runners-up named after",
      S[bestStep("Grip was highest at 30 mm (8.1), above 20 mm (7.7) and 40 mm (7.4).", S, [6.1, 7.7, 8.1, 7.4]) ?? -1] === "30",
    );
    is("lowest", S[bestStep("Wear was lowest at 20 mm.", S, [6.1, 2.2, 8.1, 7.4]) ?? -1] === "20");
    is("best", S[bestStep("The best sound came at 40 mm.", S, [6.1, 7.1, 7.2, 9.4]) ?? -1] === "40");
    is("peaked", S[bestStep("Yield peaked at 20 mm and then fell.", S, [6.1, 9.1, 7.2, 5.4]) ?? -1] === "20");
    is("a place that is no extreme", bestStep("Grip was best at 20 mm.", S, [6.1, 7.7, 8.1, 7.4]) === null);
    is("no ranking word", bestStep("We chose 30 mm for the final part.", S, [6.1, 7.7, 8.1, 7.4]) === null);
    is("no place in the sentence", bestStep("Grip was highest in the middle.", S, [6.1, 7.7, 8.1, 7.4]) === null);
    is("nothing said", bestStep("", S, [6.1, 7.7, 8.1, 7.4]) === null);
  }

  /* ---- each half of a title names its own ---- */
  {
    const two = (n: string[], t: string) => about(n, t).join("+");
    is(
      "a scene and a name",
      two(["Opening march", "Garden waltz", "Night song", "Finale"], "Waltz bars got slower; the finale's got faster") === "Garden waltz+Finale",
      two(["Opening march", "Garden waltz", "Night song", "Finale"], "Waltz bars got slower; the finale's got faster"),
    );
    is(
      "but",
      two(["North field", "Mill lane", "Orchard", "Weir"], "The orchard dried out, but the mill stayed wet") === "Orchard+Mill lane",
      two(["North field", "Mill lane", "Orchard", "Weir"], "The orchard dried out, but the mill stayed wet"),
    );
    is(
      "while",
      two(["Oak bench", "Pine shelf", "Ash stool"], "The bench held 90 kg while the pine split early") === "Oak bench+Pine shelf",
      two(["Oak bench", "Pine shelf", "Ash stool"], "The bench held 90 kg while the pine split early"),
    );
    is(
      "whereas",
      two(["Night bus", "Tram", "Ferry line"], "The tram ran on time whereas the ferry often didn't") === "Tram+Ferry line",
      two(["Night bus", "Tram", "Ferry line"], "The tram ran on time whereas the ferry often didn't"),
    );
    // Near misses.
    is("one thing said of one name", byHalves(["Oak", "Pine", "Ash"], "Oak bent most; it never broke in any test", namesIn) === null);
    is("the same name twice", byHalves(["Oak", "Pine", "Ash"], "Oak bent most, but oak also sprang back", namesIn) === null);
    is("two names in one half", byHalves(["Oak", "Pine", "Ash"], "Oak and pine both bent; ash snapped at once", namesIn) === null);
    is("no halves", byHalves(["Oak bench", "Pine shelf", "Ash stool"], "The oak bench outlasted the pine shelf", namesIn) === null);
    is("only two names there are", byHalves(["Oak", "Pine"], "Oak bent a lot; pine snapped at once", namesIn) === null);
  }

  /* ---- the group that had it ---- */
  {
    is("no and a dose", hadIt(["No salt", "5 g salt"], "Salt slowed the rusting") === "5 g salt");
    is("no lime", hadIt(["No lime", "2 t lime"], "Lime raised the barley yield") === "2 t lime");
    is("off and on", hadIt(["Fan off", "Fan on"], "Fans kept the greenhouse cooler") === "Fan on");
    is("without and with", hadIt(["Without captions", "With captions"], "Captions helped people remember the talk") === "With captions");
    is("the order they stand in", hadIt(["Mulch", "No mulch"], "Mulching halved the weeds") === "Mulch");
    is("the title goes without it", hadIt(["Fan off", "Fan on"], "Turning the fan off let mould grow") === null);
    is("no is the finding", hadIt(["No mulch", "Mulch"], "Plots with no mulch lost most water") === null);
    is("two things", hadIt(["No jacket", "Boots"], "Jackets kept walkers warm") === null);
    is("three groups", hadIt(["No lime", "1 t lime", "2 t lime"], "Lime raised the barley yield") === null);
    is("a title that says neither", hadIt(["Fan off", "Fan on"], "Seedlings grew at much the same speed") === null);
    const d = await graph(
        [
          file("beds.csv", "Bed,Weeds\nNo mulch,48\nMulch,21\n"),
          file("report.md", "# Beds\n\nThe bed with mulch had 21 weeds and the bare bed 48.\n"),
        ],
        {
          kind: "dots",
          measure: "Weeds",
          rows: [
            { name: "No mulch", values: ["48"] },
            { name: "Mulch", values: ["21"] },
          ],
          rowIs: "bed",
          rowsAre: "beds",
          title: "Mulching cut the weeds by more than half",
        },
      ),
      g = d.plain ?? d.every;
    is("the mulched bed is the dark one", g?.recipe.strong === "Mulch", [g?.recipe.strong, g?.recipe.mark, d.misses]);
  }

  /* ---- rows that are readings at the steps of one measure ---- */
  {
    const put = (n: string[], v: number[]) => inOrder(n, (i) => v[i]!).map((i) => n[i]),
      grid = (a: string[], b: string[]) => a.flatMap((x) => b.map((y) => `${x}, ${y}`)),
      down = (n: string[]) => n.map((_, i) => (i * 7) % n.length);
    for (const [what, n] of [
      ["depths and cores", grid(["10 cm", "20 cm", "40 cm"], ["core 1", "core 2"])],
      ["doses and dishes", grid(["5 mg", "15 mg", "45 mg", "135 mg"], ["dish A", "dish B"])],
      ["speeds and runs", grid(["30 mph", "50 mph", "70 mph"], ["run 1", "run 2", "run 3"])],
      ["warmths and trays", grid(["4 °C", "20 °C", "37 °C"], ["left", "right"])],
    ] as [string, string[]][])
      is(`${what} keep their order`, put(n, down(n)).join("|") === n.join("|"), put(n, down(n)));
    for (const [what, n] of [
      ["plots and weeks", grid(["Plot 3", "Plot 7", "Plot 9"], ["wet", "dry"])],
      ["towns", grid(["Whitby", "Hull", "Goole"], ["inner", "outer"])],
      ["two steps only", grid(["10 cm", "20 cm"], ["core A", "core B", "core C"])],
      ["one reading a step, and a word", ["10 cm, clay", "20 cm, sand", "Surface, peat", "40 cm, loam"]],
    ] as [string, string[]][]) {
      const v = down(n),
        by = n.map((_, i) => i).sort((a, b) => v[b]! - v[a]! || a - b);
      is(`${what} go by size`, put(n, v).join("|") === by.map((i) => n[i]).join("|"), put(n, v));
    }
  }

  /* ---- a term the write-up explains ---- */
  {
    is(
      "in brackets, with its letters",
      explains("We logged standing load (SL, the power drawn when everything is off) for a week.", "Standing load (SL)") ===
        "the power drawn when everything is off",
    );
    is("in brackets", explains("Yield strength (the pull at which it stays bent) fell.", "Yield strength") === "the pull at which it stays bent");
    is("in a sentence", explains("Dwell time is how long a bus stands at a stop. We timed 40.", "Dwell time") === "how long a bus stands at a stop");
    is(
      "means",
      explains("Here net draw means the water taken less the water put back, in litres.", "Net draw") === "the water taken less the water put back",
    );
    is(
      "said as a sentence",
      explained("Standing load (SL)", "the power drawn when everything is off") === "Standing load is the power drawn when everything is off.",
    );
    // Near misses.
    is("letters alone", explains("Standing load (SL) was high.", "Standing load (SL)") === null);
    is("a number in the brackets", explains("Yield strength (the mean of 3 pulls) fell.", "Yield strength") === null);
    is("where to look", explains("Dwell time (see the table below for all) fell.", "Dwell time") === null);
    is("a label", explains("Group B (the ones who slept badly) fell behind.", "Group B") === null);
    is("another term", explains("Peak load (the most drawn at once) fell and standing load rose.", "Standing load") === null);
    is("a finding", explains("Dwell time is longer on Fridays than on Mondays.", "Dwell time") === null);
  }

  /* ---- one name that holds two groups together ---- */
  {
    const names = ["Asha", "Ben", "Cy", "Dot", "Eli", "Fay"],
      net = (pairs: string) =>
        ({
          names,
          cross: pairs.split(" ").map((p) => ({ a: names.findIndex((n) => n[0] === p[0]), b: names.findIndex((n) => n[0] === p[1]), n: 1 })),
        }) as any,
      star = net("AD AE AF BD AE"),
      who = (t: string, q = star) => names[aloneIn(t, q)] ?? "";
    is("one nurse", who("One nurse was at one end of most links between the wards") === "Asha");
    is("a single tutor", who("A single tutor connected the two schools, with most of the calls") === "Asha");
    is("only one", who("Only one player carried half the passes across the pitch") === "Asha");
    is("just one", who("Just one clerk connected the teams in nearly all cases") === "Asha");
    is("shared between two", who("One nurse was at one end of most links between the wards", net("AD AE BD BE CF CD")) === "");
    is("one of them", who("One of the links between the wards mattered most") === "");
    is("one link", who("One link between the wards carried most notes") === "");
    is("nobody singled out", who("Most links between the wards were short") === "");
    is("too few to say", who("One nurse was at one end of most links between the wards", net("AD AE")) === "");
  }

  /* ---- the one start that stayed between two ends ---- */
  {
    is("one of", aboutRest("Only one of 144 starts kept both plankton", 1, 144));
    is("in numbers", aboutRest("Just 2 of 400 starts let both firms survive", 2, 400));
    is("neither", aboutRest("In one of 100 goes neither magnet won", 1, 100));
    is("a thousand", aboutRest("Three of 1,600 starts stayed balanced", 3, 1600));
    is("the winners' count", !aboutRest("Grass won from 90 of 144 starts", 1, 144));
    is("another whole", !aboutRest("Only one of 12 ponds kept both plankton", 1, 144));
    is("no number of its own", !aboutRest("Both plankton rarely survived together", 1, 144));
    is("one start that fell to a side", !aboutRest("One of 144 starts took the longest to settle", 1, 144));
  }
});
