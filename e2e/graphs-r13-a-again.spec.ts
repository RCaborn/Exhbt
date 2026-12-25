import { test } from "@playwright/test";
import { gainsaid } from "../lib/graphs/gainsaid";
import { called, covers, kiteCols, levelsOf, lineOf, wideOf } from "../lib/graphs/forms/tracks-read";
import { stretchIn, stripsOf } from "../lib/graphs/forms/tracks-say";
import { bedsIn, namedBeds, spanOf } from "../lib/graphs/forms/tracks-beds";
import { seen } from "./fixtures/graphs/cases/forms-kit";
import { graph, hump, marked, needs, offered, range, read, round, spares, type File, type Row } from "./fixtures/graphs/cases/r13-a-kit";
import { is } from "./graphs";

/** The second pair of eyes on `tracks`: files laid out in ways the first tests never tried. What needs a rule and what sits near it stand side by side. */
test("The second pair of eyes on 'tracks'", async () => {
  const file = (name: string, head: Row, rows: Row[], text: string): File => ({ name, head, rows, text: `# ${name}\n\n${text}` });

  /* a unit written after a heading with no brackets is taken whole */
  for (const [h, name, unit] of [
    ["nitrate mg/L", "Nitrate", "mg/L"],
    ["Cortisol nmol/L", "Cortisol", "nmol/L"],
    ["spores cells/ml", "Spores", "cells/ml"],
    ["Pumping L/min", "Pumping", "L/min"],
    // Near: a rate that is the thing itself, a pair of words, a share, and an ordinary heading.
    ["Input/output", "Input output", undefined],
    ["Pass/fail ratio", "Pass fail ratio", undefined],
    ["Light", "Light", undefined],
    ["pH", "pH", undefined],
  ] as const) {
    const m = await read(
        file(
          "Units",
          ["Day", h],
          range(9, (i) => [i, round(3 + hump(i, 4, 2))]),
          "Read each day.",
        ),
      ),
      c = called(m.tables[0]!.cols[1]!, m);
    is(`${h}: ${name}, ${unit ?? "no unit"}`, c.name === name && c.unit === unit, JSON.stringify(c));
  }
  /* a line headed by its unit alone, by paces, or by the step it counts */
  {
    const m = await read(
      file(
        "A kiln",
        ["mins", "Kiln (C)", "Draught (Pa)"],
        range(9, (i) => [i * 20 - 20, round(20 + 90 * i), round(4 + hump(i, 4, 2))]),
        "The kiln and its draught.",
      ),
    );
    is(
      "mins is the time in minutes",
      JSON.stringify(called(m.tables[0]!.cols[0]!, m)) === '{"name":"Time","unit":"min"}',
      JSON.stringify(called(m.tables[0]!.cols[0]!, m)),
    );
    const p = await read(
      file(
        "A path",
        ["Paces from the gate", "Nettles"],
        range(9, (i) => [i * 3, i]),
        "Nettles along a path.",
      ),
    );
    is(
      "paces are a distance",
      called(p.tables[0]!.cols[0]!, p).unit === "paces" && lineOf(p.tables[0]!)?.kind === "way",
      JSON.stringify(called(p.tables[0]!.cols[0]!, p)),
    );
  }

  /* a level is what something follows from, and never a reading that a sentence sets beside it */
  const V = range(12, (i) => [round(10 + 30 * hump(i, 6, 3))]).map((r) => Number(r[0])),
    lv = async (text: string, alone = true) => {
      const m = await read(
        file(
          "Dough",
          ["Hour", "Dough (C)"],
          V.map((v, i) => [i, v]),
          text,
        ),
      );
      return levelsOf("Dough", "\u00b0C", V, [], m, alone)
        .map((l) => `${l.name} ${l.v} ${l.side}`)
        .join();
    };
  for (const [text, want] of [
    [`By noon the dough was back under the threshold at ${V[8]} \u00b0C.`, ""],
    [`The threshold is 27 \u00b0C. By noon it was back under the threshold at ${V[8]} \u00b0C.`, "Threshold 27 1"],
    [`The threshold of ${V[4]} \u00b0C comes from the recipe.`, `Threshold ${V[4]} 1`],
    ["Yeast needs the dough to reach at least 24 \u00b0C before it rises.", "Needed 24 1"],
    ["The guidance says to stay under 35 \u00b0C.", "Limit 35 1"],
    ["Yeast needs 25 \u00b0C or more.", "Needed 25 1"],
    // Near: what only happened, a gap, a limit in another unit and a level far off the scale.
    ["It was at least 24 \u00b0C on most days.", ""],
    ["The dough warmed by at least 24 \u00b0C.", ""],
    ["The limit is 24 hours.", ""],
    ["The oven must reach at least 200 \u00b0C.", ""],
  ] as const) {
    const got = await lv(text);
    is(`level: ${text}`, got === want, got || "none");
  }

  /* rows that are things in order, and rows that are steps along a line */
  const sixteen = (k: number) =>
    range(16, (i) => [`Q${i + 1}`, round(20 + i * 2.3 + (i % 3)), 20 + ((i * 7) % 30), round(60 - i + ((i * 5) % 7)), round(3 + ((i * k) % 5), 1)]);
  for (const [name, h0, h1, thing] of [
    ["Cyclists", "Rider", "Finish time (min)", true],
    ["Patients", "Patient", "Minutes", true],
    ["Trees", "Tree", "Tree height (m)", true],
    ["Parcels", "Parcel", "Delivery time (hours)", true],
    // Near: stops, samples, visits and a gauge's own readings.
    ["Stops", "Station", "Distance (km)", false],
    ["Samples", "Sample", "Depth (m)", false],
    ["Visits", "Visit", "Day", false],
    ["Mast", "Reading", "Height (m)", false],
    ["Genes", "Gene", "Position (cm)", false],
  ] as const) {
    const f = file(
      name,
      [h0, h1, "Age", "Load (kg)", "Oxygen (mg/L)"],
      sixteen(3).map((r, i) => [r[0]!, h1 === "Day" ? i * 3 + (i % 2) : 20 + i * 4, ...r.slice(2)]),
      "Age, load and oxygen were written down for each, over 60 m deep.",
    );
    const m = await read(f);
    is(`${name}: ${thing ? "nothing was measured along them" : "they are a line"}`, !lineOf(m.tables[0]!) === thing, h1);
    if (thing) {
      await spares(f, "no strips through things in order");
    }
  }

  /* two places one under another in a file */
  const long = (places: string[], off = 0): Row[] =>
      places.flatMap((p, k) =>
        range(14, (i) => [
          p,
          i + 1 + off * k,
          round(12 + (k ? 9 : 3) * hump(i, 7, 4)),
          round((k ? 9.5 : 9.8) - (k ? 6.4 : 1.4) * hump(i, 9, 3)),
          Math.round(40 + (k ? 900 : 90) * hump(i, 8, 2)),
        ]),
      ),
    HEAD = ["tank", "week", "water temp", "oxygen (mg/L)", "snails"],
    said = "I read water temperature (\u00b0C), oxygen and snails each week. Oxygen fell furthest in the west tank. Newts need 5 mg/L or more.";
  const tanks = file("Tanks", HEAD, long(["East", "West"]), said),
    T = await needs(tanks, "strips", "Oxygen in the west tank fell below the 5 mg/L newts need", { spare: ["edit"] });
  if (T) {
    const S = marked(T);
    is(
      "tanks: the west one's lowest reading is marked",
      S.marks.length === 1 && S.marks[0]!.s.place === 1 && S.marks[0]!.s.v[S.marks[0]!.i] === S.marks[0]!.s.lo,
      JSON.stringify(S.marks.map((m) => [m.s.name, m.i])),
    );
    is("tanks: the level has its name once", (seen(T).match(/Needed, 5 mg\/L/g) ?? []).length === 1, seen(T));
    is(
      "tanks: a unit in the write-up's brackets is used",
      stripsOf(graph(T)).some((s) => s.name === "Water temperature" && s.unit === "\u00b0C"),
    );
  }
  await needs(
    file("Three tanks", HEAD, long(["East", "West", "North"]), said),
    "strips",
    "Oxygen in the west tank fell below the 5 mg/L newts need",
    {
      spare: ["edit"],
    },
  );
  {
    const first = async (text: string) => offered(await read(file("Order", HEAD, long(["East", "West"]), text)))[0]?.set?.first === true;
    is("tanks: a level puts the strips first", await first(said));
    is(
      "tanks: and so does one peak after another",
      await first("Water temperature, oxygen and snails each week. Snails peaked a week after the water temperature did."),
    );
    is("tanks: with neither, they stand behind the others", !(await first("Water temperature, oxygen and snails each week in two tanks.")));
    is("tanks: nor do they for a mean", !(await first("The oxygen and the water temperature had a mean of 9 in both tanks.")));
  }
  for (const [n, f] of [
    ["at other times than each other", file("Shifted", HEAD, long(["East", "West"], 9), said)],
    ["four of them", file("Four", HEAD, long(["East", "West", "North", "South"]), said)],
    [
      "one thing only",
      file(
        "One",
        ["tank", "week", "oxygen (mg/L)"],
        long(["East", "West"]).map((r) => [r[0]!, r[1]!, r[3]!]),
        said,
      ),
    ],
    [
      "people who each came once",
      file(
        "Once",
        ["club", "week", "age", "score"],
        long(["East", "West"]).map((r, i) => [r[0]!, 1 + ((i * 5) % 6), r[4]!, r[3]!]),
        "Age and score of everybody at two clubs.",
      ),
    ],
  ] as const) {
    const m = await read(f);
    is(`no places side by side: ${n}`, !wideOf(m.tables[0]!, m) && !offered(m).some((o) => o.set?.long), JSON.stringify(offered(m)));
  }

  /* a log that gives the depths each layer starts and ends at */
  const cores = (shift = 0): Row[] =>
      [
        [0, 0.6, "Topsoil", "silt"],
        [0.6, 2.1, "Fill", "gravel"],
        [2.1, 3.4, "Lake bed", "clay"],
        [3.4, 6.2, "Moraine", "coarse sand"],
        [6.2, 9.8, "Moraine", "gravel"],
        [9.8, 12, "Shale", "clay"],
      ].map((r, i) => [Number(r[0]) + (i ? shift : 0), Number(r[1]), r[2]!, r[3]!]),
    LOG = ["Top (m)", "Bottom (m)", "Layer", "Grain size"],
    core = file("A trial pit", LOG, cores(), "Each layer of one pit. Firm gravel starts 6.2 m down."),
    B = await needs(core, "beds", "Firm gravel starts 6.2 m down", { spare: ["edit"] });
  if (B) {
    const g = graph(B),
      L = bedsIn(g);
    is("pit: the last layer is at the foot", L[0]!.rock === "Shale" && L.at(-1)!.rock === "Topsoil", L.map((b) => b.rock).join());
    is(
      "pit: depths are the file's own",
      spanOf(g, L[1]!)
        .map((v) => round(v, 2))
        .join() === "6.2,9.8",
      spanOf(g, L[1]!).join(),
    );
    is(
      "pit: depth down the side, and the layer the title means",
      /Depth, m/.test(seen(B)) && /6\.2 to 9\.8 m/.test(seen(B)) && !/0\.6 to 2\.1/.test(seen(B)),
      seen(B),
    );
    is("pit: two gravels go by that name", namedBeds(L, "Firm gravel starts deep down").length === 2);
    is("pit: a title of coarsening names no layer", namedBeds(L, "Gravel beds coarsen upwards").length === 0);
  }
  for (const [n, head, rows] of [
    ["layers that leave gaps", LOG, cores(0.2)],
    [
      "no grain size",
      LOG.map((h) => (h === "Grain size" ? "Colour" : h)),
      cores().map((r, i) => [...r.slice(0, 3), ["red", "blue", "grey"][i % 3]!]),
    ],
    ["hours a shop opens", ["From", "To", "Day", "Staff"], range(7, (i) => [9, 17 + (i % 3), `D${i}`, i + 2])],
    ["pay from and to", ["From", "To", "Grade", "People"], range(7, (i) => [20 + i * 2, 25 + i * 3, `G${i}`, 9 - i])],
  ] as const)
    await spares(
      file(
        n.replace(/\W+/g, "_"),
        [...head],
        rows.map((r) => [...r]),
        "What was written down.",
      ),
      "no section",
      "beds",
    );

  /* a stretch of the line that the title names */
  const cast = file(
      "A dive",
      ["Alt (m)", "Temp (C)", "RH (%)", "Wind (knots)"],
      range(120, (i) => [
        i * 25,
        round(i < 40 ? 8 - i * 0.2 : i < 56 ? (i - 40) * 0.25 : 4 - (i - 56) * 0.17),
        Math.round(90 - 40 * hump(i, 60, 30)),
        round(5 + i * 0.2),
      ]),
      "A balloon read the altitude in m, the air temperature, relative humidity and wind up to 2,975 m. The air got warmer between 1,000 m and 1,400 m.",
    ),
    D = await needs(cast, "core", "The air got warmer between 1,000 m and 1,400 m", { spare: ["edit"] });
  if (D) {
    const g = graph(D),
      s = stripsOf(g)[0]!,
      at = (t: string) => stretchIn(g, s, t).length;
    is(
      "cast: 17 levels are in it",
      at("The air got warmer between 1,000 m and 1,400 m") === 17,
      at("The air got warmer between 1,000 m and 1,400 m"),
    );
    is("cast: from and to say it too", at("It warmed from 1,000 to 1,400 m") === 17);
    // Near: a stretch of the thing itself, no stretch, one past the end, and all of it.
    is("cast: degrees are no stretch of height", at("The air went between 1 \u00b0C and 4 \u00b0C") === 0);
    is("cast: one height is no stretch", at("The air was coldest at 1,000 m") === 0);
    is("cast: a stretch that isn't in the file", at("It warmed between 5,000 m and 6,000 m") === 0);
    is("cast: all of it is no stretch", at("It cooled between 0 m and 2,975 m") === 0);
  }

  /* how long after, where the other thing goes by a name no heading has */
  const milk = file(
      "Milk",
      ["mins", "ghrelin pg/ml", "leptin ng/ml", "Appetite score"],
      [0, 10, 20, 40, 60, 90, 120].map((v, i) => [v, [90, 110, 160, 130, 100, 80, 70][i]!, [4, 4, 5, 9, 7, 6, 5][i]!, [2, 3, 3, 4, 8, 5, 3][i]!]),
      "Three readings after a meal. Leptin peaked 20 minutes after the first hormone and the appetite score 20 minutes after that.",
    ),
    M = await needs(milk, "strips", "Leptin peaked 20 minutes after the hunger hormone did", { spare: ["edit"] });
  if (M) {
    is(
      "milk: the gap is drawn from the one strip it fits",
      marked(M).lag?.by === 20 && marked(M).lag?.a.s.name === "Ghrelin",
      JSON.stringify(marked(M).lag?.a.s.name),
    );
    is("milk: and said in minutes", /20 minutes/.test(seen(M)), seen(M));
    for (const t of [
      "Leptin peaked 35 minutes after the hunger hormone did",
      "Leptin peaked 20 ng/ml after the meal",
      "Leptin peaked long after the meal",
      "Leptin was highest at 40 minutes",
    ]) {
      const g = { ...M, recipe: { ...M.recipe, title: t } };
      is(`milk: no gap for "${t}"`, marked(g).lag === null, JSON.stringify(marked(g).lag?.by));
    }
  }

  /* "widest where it was deepest": both have to stand at one place */
  {
    const bank = file(
        "A lane",
        ["Distance (km)", "Width (m)", "Depth of ruts (cm)", "Traffic (carts)"],
        range(20, (i) => [i / 2, round(3 + 2 * hump(i, 6, 3)), round(4 + 8 * hump(i, 6.4, 3)), Math.round(10 + 40 * hump(i, 15, 3))]),
        "Width, ruts and traffic along a lane.",
      ),
      L = await needs(bank, "strips", "The lane was widest where the ruts were deepest", { spare: ["edit"] });
    if (L)
      for (const [t, ok] of [
        ["The lane was widest where the ruts were deepest", true],
        ["The lane was widest where traffic was highest", false],
        ["Ruts were deepest where traffic was heaviest", false],
        ["The ruts were deepest where the lane was narrowest", false],
        // Near: no second end, one thing twice, a comparison with no place, and an end that is only a word.
        ["The lane was widest where the mill stood", true],
        ["The lane was widest 3 km along", true],
        ["Traffic was highest near the west end where the lane goes on", true],
        ["The lane was wide where traffic was light", true],
      ] as const)
        is(`lane: "${t}" ${ok ? "stands" : "is gainsaid"}`, (gainsaid(L, t) === null) === ok, String(gainsaid(L, t)));
  }

  /* covers headed by the plant alone are percentages only where the write-up gives two of them so */
  const shore = (text: string, last = "Moss"): File =>
    file(
      "A wall",
      ["Metres along the wall", "Ivy", "Lichen", last],
      range(10, (i) => [i, Math.round(62 * hump(i, 2, 1.5)), Math.round(48 * hump(i, 5, 1.5)), Math.round(33 * hump(i, 8, 1.4))]),
      `Cover of three plants in quadrats. ${text}`,
    );
  for (const [n, f, want] of [
    ["two highest given in %", shore("Ivy reached 62% at 2 m and lichen 48% at 5 m."), true],
    ["per cent in words", shore("Ivy reached 62 per cent and moss 33 per cent."), true],
    ["only one of them", shore("Ivy reached 62% at 2 m."), false],
    ["counts", shore("Ivy reached 62 and lichen 48."), false],
    ["one heading says count", shore("Ivy reached 62% and lichen 48%.", "Snail count"), false],
    ["other numbers in %", shore("About 20% of the wall was dry and 30% was damp."), false],
  ] as const) {
    const m = await read(f),
      t = m.tables[0]!;
    is(`covers: ${n}`, covers(kiteCols(t, lineOf(t)!, m), m) === want);
  }
});
