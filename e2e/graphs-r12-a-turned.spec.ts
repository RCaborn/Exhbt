import { test } from "@playwright/test";
import { tilted } from "../lib/graphs/forms/curve/tilt";
import { type Around, type Graph } from "../lib/graphs/forms/types";
import { is } from "./graphs";
import { go } from "./fixtures/graphs/cases/r12-a-kit";

/** A title that says the plain opposite of what is drawn, with no number in it and nobody named: it gives way. One that can't be told stands. */
test("a title that says the plain opposite of what is drawn, with no number in it and nobody named", async () => {
  type Row = (string | number)[];
  /** The same wobble every run, so that a reading isn't the line it is about. */
  const off = (i: number) => [0.4, -0.7, 0.2, 0.9, -0.5, -0.3, 0.6, -0.6][i % 8]!;

  /* 1. Many people at every step, and the thing itself said to have gone the way it didn't. */
  const run = (who: string[], groups: string[], from: number[], by: number[], size: number, steps = 6): Row[] => {
    const out: Row[] = [];
    let i = 0;
    groups.forEach((g, k) => {
      for (const p of who)
        for (let s = 1; s <= steps; s++) out.push([`${g[0]}${p}`, g, s, (from[k]! + by[k]! * (s - 1) + off(i++) * size).toFixed(1)]);
    });
    return out;
  };
  const P = ["01", "02", "03", "04", "05"];
  for (const [name, y, x, group, groups, from, by, right, wrong] of [
    [
      "rowers",
      "stroke_length_cm",
      "piece",
      "boat",
      ["single", "pair"],
      [140, 152],
      [-3, -2.5],
      "Stroke length fell over the six pieces",
      "Stroke length rose over the six pieces",
    ],
    [
      "choir",
      "breath_seconds",
      "week",
      "part",
      ["alto", "tenor"],
      [14, 17],
      [2, 1.8],
      "Breath grew over the six weeks",
      "Breath shrank over the six weeks",
    ],
    [
      "soil",
      "moisture_pct",
      "day",
      "plot",
      ["mulched", "bare"],
      [44, 41],
      [-2.4, -4],
      "Moisture dropped over the six days",
      "Moisture climbed over the six days",
    ],
    [
      "typing",
      "errors_made",
      "session",
      "keyboard",
      ["split", "flat"],
      [31, 27],
      [-3.2, -2.8],
      "Errors fell across the six sessions",
      "Errors rose across the six sessions",
    ],
  ] as [string, string, string, string, string[], number[], number[], string, string][]) {
    const T: Row[] = [["id", group, x, y], ...run(P, groups, from, by, 1)],
      text = `# ${name}\n\nTen of them were measured at each ${x}, five to each ${group}. The file has every reading, ${y.replace(/_/g, " ")}, at each ${x}.\n`,
      say = (title: string) =>
        go([T], text, {
          kind: "lines",
          title,
          measure: y.replace(/_/g, " "),
          acrossName: x,
          file: { table: "T1", form: "time", x, y: [y], by: group },
        }),
      a = await say(right),
      b = await say(wrong);
    is(`1 ${name}: "${right}" stands`, a.stands, a.why);
    is(`1 ${name}: "${wrong}" gives way`, !b.stands, b.why);
  }
  // What can't be told: one line of the two went as said, it ended about where it began, a stretch is named, or the verb is about something that isn't drawn.
  for (const [name, from, by, title] of [
    ["one of the two", [40, 50], [3, -3], "Grip fell over the six holds"],
    ["about level", [40, 50], [0.02, -0.01], "Grip rose over the six holds"],
    ["a stretch", [40, 50], [-3, -3], "Grip rose between the first hold and the second"],
    ["somebody else", [40, 50], [-3, -3], "Climbers with less grip rose through the grades"],
  ] as [string, number[], number[], string][]) {
    const T: Row[] = [["id", "wall", "hold", "grip_kg"], ...run(P, ["indoor", "outdoor"], from, by, 1)],
      a = await go(
        [T],
        "# Climbing\n\nTen climbers held on six times, five at each wall. The file has the grip, kg, at each hold, and their grades.\n",
        {
          kind: "lines",
          title,
          measure: "Grip, kg",
          acrossName: "hold",
          file: { table: "T1", form: "time", x: "hold", y: ["grip_kg"], by: "wall" },
        },
      );
    is(`1 near miss, ${name}: "${title}" isn't turned down for going the other way`, !/other way/.test(a.why), a.why);
  }
  /* 2. Dots of one measure against another, and what the title says of the two together. */
  for (const [name, y, x, from, by, step, right, wrong, near] of [
    [
      "orchards",
      "yield_kg",
      "shade_pct",
      60,
      -0.5,
      4,
      "Yield was lower in orchards with more shade",
      "Yield was higher in orchards with more shade",
      "Yield was not higher in orchards with more shade",
    ],
    [
      "libraries",
      "loans_a_week",
      "opening_hours",
      20,
      2.1,
      3,
      "Loans were higher in libraries with longer opening hours",
      "Loans were lower in libraries with longer opening hours",
      "Loans were higher in libraries with more chairs",
    ],
    ["glaciers", "melt_metres", "height_m", 70, -0.4, 5, "Melt fell as height rose", "Melt rose as height rose", "Melt rose in the summer"],
    [
      "bakers",
      "crumb_softness",
      "water_pct",
      10,
      0.8,
      3,
      "Crumb was greater with more water",
      "Crumb was smaller with more water",
      "Crumb was smaller in the oven",
    ],
  ] as [string, string, string, number, number, number, string, string, string][]) {
    const X = Array.from({ length: 30 }, (_, i) => 10 + i * step * 0.6),
      Y = X.map((v, i) => from + by * (v - 10) + off(i) * 5),
      g = {
        n: 30,
        r: {},
        val: (p: string) => (p === "x" ? X : Y),
        col: (p: string) => (p === "name" ? undefined : { name: p }),
        name: (p: string) => (p === "x" ? x : y).replace(/_/g, " "),
      } as unknown as Graph,
      why = (title: string) => tilted(g, { title } as Around).map((q) => q.what);
    is(`2 ${name}: "${right}" stands`, !why(right).length, why(right).join());
    is(`2 ${name}: "${wrong}" gives way`, why(wrong).length === 1, "nothing said");
    is(`2 near miss, ${name}: "${near}" isn't turned down by the dots`, !why(near).length, why(near).join());
  }

  /* 3. Curves side by side, and which of two stood higher. */
  const curve = (names: string[], tops: number[], n = 40): Row[] =>
    names.flatMap((q, k) =>
      Array.from({ length: n }, (_, i): Row => [q, i * 2, (12 + tops[k]! * Math.exp(-(((i - 14) / 7) ** 2)) + off(i + k) * 0.2).toFixed(2)]),
    );
  for (const [name, by, names, tops, y, x, right, wrong, near] of [
    [
      "kettles",
      "kettle",
      ["Steel kettle", "Glass kettle"],
      [30, 18],
      "outside_temp_C",
      "minutes",
      "Steel climbed higher than glass",
      "Steel stayed lower than glass",
      "Steel started lower than glass at first",
    ],
    [
      "horns",
      "horn",
      ["Long horn", "Short horn"],
      [22, 40],
      "loudness_dB",
      "distance_cm",
      "Short stood higher than long",
      "Long stood higher than short",
      "Long stood higher than short after the bend",
    ],
    [
      "springs",
      "spring",
      ["Coil spring", "Leaf spring"],
      [35, 20],
      "force_N",
      "travel_mm",
      "Coil pushed higher than leaf",
      "Leaf pushed higher than coil",
      "Neither pushed higher than the leaf",
    ],
    [
      "dyes",
      "dye",
      ["Madder", "Woad", "Weld"],
      [15, 33, 24],
      "absorbance_units",
      "wavelength_step",
      "Woad reached higher than madder",
      "Madder reached higher than woad",
      "Madder reached higher than the plain water",
    ],
  ] as [string, string, string[], number[], string, string, string, string, string][]) {
    const T: Row[] = [[by, x, y], ...curve(names, tops)],
      text = `# ${name}\n\nI drew ${y.replace(/_/g, " ")} against ${x.replace(/_/g, " ")} for each ${by}: ${names.join(", ")}.\n`,
      say = (title: string) => go([T], text, { kind: "picture", title, measure: y.replace(/_/g, " "), take: "curve" }),
      [a, b, c] = [await say(right), await say(wrong), await say(near)];
    is(
      `3 ${name}: a curve picture is offered`,
      a.offers.some((o) => o.form === "curve"),
      a.offers.map((o) => o.form).join(),
    );
    is(`3 ${name}: "${right}" stands`, a.stands, a.why);
    is(`3 ${name}: "${wrong}" gives way`, !b.stands, b.why);
    is(`3 near miss, ${name}: "${near}" isn't turned down by the curves`, !/and it stood/.test(c.why), c.why);
  }
});
