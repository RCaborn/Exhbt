import { test } from "@playwright/test";
import { cutOff, enoughDp, middleSaid, namedPlaces, spoiled } from "../lib/graphs/forms/curve/spots";
import { heading, usable } from "../lib/graphs/recast/shared";
import { linksOf } from "../lib/graphs/forms/linked";
import { figure } from "../components/graphs/draw/figure";
import { type Offer } from "../lib/graphs/forms/types";
import { formOf } from "../lib/graphs/forms/all";
import { read } from "../lib/graphs/forms";
import { drawn, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { r, up, wob } from "./fixtures/graphs/cases/recast-cases";
import { is } from "./graphs";

/** What a picture says of its own accord once a file is read: which middle it joins, the places with a name, a reading a sentence spoils, where a filter cuts off, the wells left out, the curves a title leaves out, and names that stay. Four made-up cases that need each rule and four near misses. */
test("what a picture says of its own accord once a file is read", async () => {
  const none = [
      ["a", "b"],
      ["x", 1],
      ["y", 2],
    ] as (string | number)[][],
    said = (t: string) => material("a.csv", none, t);

  /* ---------------- the middle the write-up went by ---------------- */
  {
    const X = [1, 1, 1, 2, 2, 2, 3, 3, 3],
      Y = [10.1, 10.3, 14, 8.2, 8.4, 12.1, 6.1, 6.6, 9.9];
    for (const t of [
      "I took the median at each pond: 10.3 at the first, 8.4 at the second.",
      "The median pH was 8.4 and then 6.6 further on.",
      "Medians of three: 10.3, 8.4, 6.6.",
      "Because one sample is often off I used medians. They fell from 10.3 g to 6.6 g.",
    ])
      is(`medians: ${t.slice(0, 30)}`, middleSaid(X, Y, null, await said(`# Ponds\n\n${t}`)) === "median");
    for (const t of [
      "The mean at the first was 11.5 and at the second 9.6.",
      "The median house price in the town is 10.3 times a wage.",
      "Averages: 11.5, 9.6 and 7.5. A median would be lower.",
      "They fell from 10.3 to 6.6.",
    ])
      is(`not medians: ${t.slice(0, 30)}`, middleSaid(X, Y, null, await said(`# Ponds\n\n${t}`)) === "");
  }
  /* ---------------- a place with a name ---------------- */
  {
    const m = await material(
        "walk.csv",
        [["stop", "km", "noise", "spot"], ...up(8).map((i) => [i + 1, i, 60 - i, i === 3 ? "School" : i === 5 ? "Bridge" : "Street"])],
        "# Noise on a walk\n\nNoise fell along the walk.",
      ),
      t = m.tables[0]!,
      rows = up(8),
      X = rows,
      o: Offer = { form: "curve", table: t.id, parts: { x: "km", y: "noise", where: "spot" }, says: "" },
      at = (title: string, strong: string[] = []) =>
        namedPlaces(t, o, { title, strong }, rows, X, 0)
          .map((q) => `${q.words} ${q.at}`)
          .join();
    is("a place the title names", at("It was quietest by the school") === "the school 3");
    is("a place made strong", at("It was quieter further out", ["Bridge"]) === "the bridge 5");
    is("two places", at("The bridge was louder than the school") === "the school 3,the bridge 5");
    is(
      "a place in the note",
      namedPlaces(t, o, { title: "Quieter further out", strong: [], note: { text: "the school was shut", on: "" } } as never, rows, X, 0).length ===
        1,
    );
    is("a kind of place in many spots has no one place", at("The street was loud") === "");
    is("nothing named, nothing marked", at("Noise fell along the walk") === "");
    is("part of a word is no place", at("Preschools were quiet") === "");
    is("no column of places", !namedPlaces(t, { ...o, parts: { x: "km", y: "noise" } }, { title: "By the school", strong: [] }, rows, X, 0).length);
  }
  /* ---------------- one reading a sentence explains ---------------- */
  {
    const X = up(24).map((i) => Math.floor(i / 6)),
      Y = up(24).map((i) => r(20 - Math.floor(i / 6) + wob(i, 0.2))),
      odd = Y.map((v, i) => (i === 9 ? v + 6 : v)),
      at = async (Y: number[], t: string) =>
        spoiled(X, Y, null, await said(`# Readings\n\n${t}`), 1)
          .map((q) => `${q.at} ${q.words}`)
          .join();
    for (const [t, w] of [
      ["One reading jumped (a lorry was passing).", "a lorry was passing"],
      ["There is one outlier (the lid was open) that I kept.", "the lid was open"],
      ["It spiked once (someone opened a door near me).", "someone opened a door"],
      ["A stray value (wet probe) is still in the file.", "wet probe"],
    ] as const)
      is(`spoiled: ${w}`, (await at(odd, t)) === `9 ${w}`, await at(odd, t));
    is("no reading stands out", (await at(Y, "One reading jumped (a lorry was passing).")) === "");
    is("no reason given", (await at(odd, "One reading jumped and I don't know why.")) === "");
    is("brackets about something else", (await at(odd, "I walked the route (4 km) six times.")) === "");
    is(
      "two far readings are no single one",
      (await at(
        odd.map((v, i) => (i === 20 ? v + 5.5 : v)),
        "One reading jumped (a lorry was passing).",
      )) === "",
    );
  }
  /* ---------------- where a filter cuts off ---------------- */
  {
    const X = up(18).map((i) => Math.round(10 * 1.6 ** i)),
      low = (fc: number, hi = false) => X.map((f) => -10 * Math.log10(1 + (hi ? fc / f : f / fc) ** 2)),
      at = async (Y: number[], unit: string, t: string) => cutOff(X, Y, unit, await said(`# A filter\n\n${t}`)).length;
    const cross = (Y: number[], L = -3, pass = 0) => {
      for (let k = 1; k < X.length; k++)
        if ((Y[k - 1]! - pass - L) * (Y[k]! - pass - L) <= 0)
          return Math.round(X[k - 1]! * (X[k]! / X[k - 1]!) ** ((L + pass - Y[k - 1]!) / (Y[k]! - Y[k - 1]!)));
      return 0;
    };
    const a = low(700),
      b = low(300, true),
      c = low(2500),
      d = low(90, true);
    for (const [n, Y] of Object.entries({ a, b, c, d }))
      is(`cut-off ${n} is found where the write-up put it`, (await at(Y, "dB", `The measured cut-off was ${cross(Y)} Hz.`)) === 1, String(cross(Y)));
    is("only the design is written", (await at(a, "dB", "The cut-off should be 1200 Hz by design.")) === 0);
    is("not in decibels", (await at(a, "V", `The cut-off was ${cross(a)} Hz.`)) === 0);
    is("no cut-off spoken of", (await at(a, "dB", `Mains hum sits at 50 Hz and ${cross(a)} Hz is the note I played.`)) === 0);
    is(
      "never falls so far",
      (await at(
        X.map(() => -0.5),
        "dB",
        "The cut-off was 700 Hz.",
      )) === 0,
    );
  }
  /* ---------------- a row the write-up left out ---------------- */
  {
    const go = async (t: string) => {
      const m = await material(
          "wells.csv",
          [["well", "dose", "light"], ...up(24).map((i) => [`${"ABCD"[Math.floor(i / 6)]}${(i % 6) + 1}`, i % 6, 10 + i])],
          `# Plate\n\n${t}`,
        ),
        u = usable(m.tables[0]!, m);
      return `${u.rows.length} ${[...u.note, ...m.tables[0]!.notes].filter((n) => /left out/.test(n)).join()}`;
    };
    for (const t of [
      "Well C4 had a bubble so I left it out.",
      "I excluded C4, which was empty.",
      "C4 was cracked. I did not use it.",
      "The reading in C4 was discarded after the plate was knocked.",
    ])
      is(`left out: ${t.slice(0, 28)}`, /^23 Well C4 (?:is )?left out, as (?:in the write-up|the write-up says)\.$/.test(await go(t)), await go(t));
    for (const t of [
      "Well C4 gave the brightest light.",
      "I left out the controls. Well C4 was fine.",
      "Well C4 was brighter than C3, and the lid stayed on.",
      "Nothing was excluded.",
    ])
      is(`kept: ${t.slice(0, 28)}`, (await go(t)) === "24 ", await go(t));
  }
  /* ---------------- the curves a title leaves out ---------------- */
  {
    const kinds = ["Pine", "Oak", "Ash", "Elm"],
      rows = (n: number) =>
        kinds.slice(0, n).flatMap((k, j) => up(9).map((i) => [k, i * 10, r(5 + i * (3 - j * 0.6) + j * 4 + wob(i + j * 9, 0.2))])),
      pic = async (n: number, title: string, strong: string[]) => {
        const m = await material(
          "trees.csv",
          [["tree", "distance (m)", "light (lux)"], ...rows(n)],
          "# Light under trees\n\nLight against distance from the trunk, a curve for each tree.",
        );
        return drawn("curve", m, { title, strong });
      },
      grey = (g: NonNullable<Awaited<ReturnType<typeof pic>>>) => (figure(g, [720], { id: "v" }).html.match(/gx-s-quiet/g) ?? []).length;
    for (const [n, t, s] of [
      [3, "Light rose faster under pine than under ash", ["Pine"]],
      [4, "Oak let in more light than elm", ["Oak"]],
      [4, "Pine let in more light than oak and ash", ["Pine"]],
      [3, "Ash started brighter than pine", ["Ash"]],
    ] as const) {
      const g = await pic(n, t, [...s]);
      is(`grey: ${t}`, !!g && grey(g) > 0, g ? String(grey(g)) : "");
      if (n === 3) keeps(`grey, ${t}`, g, { spare: ["edit"] /* no number in the title to change */ });
    }
    for (const [n, t, s] of [
      [3, "Pine let in the most light", ["Pine"]],
      [3, "Oak let in less light than the others", ["Oak"]],
      [3, "Pine let in more light than oak and ash", ["Pine"]],
      [3, "Light rose with distance", []],
    ] as const) {
      const g = await pic(n, t, [...s]);
      is(`no grey: ${t}`, !!g && grey(g) === 0, g ? String(grey(g)) : "");
    }
  }
  {
    const pic = async (names: string[], lead: string) => {
      const m = await material(
          "plates.csv",
          [
            ["plate", "time (h)", "growth (mm)"],
            ...names.flatMap((k, j) => up(9).map((i) => [k, i * 4, r(2 + i * (3 - j * 0.5) + wob(i + j * 9, 0.2))])),
          ],
          "# Mould on bread\n\nGrowth against time, a curve for each plate.",
        ),
        g = drawn("curve", m, { title: `Mould grew at its own pace on ${lead}`, strong: [lead] });
      return g ? (figure(g, [720], { id: "v" }).html.match(/gx-s-quiet/g) ?? []).length : -1;
    };
    for (const [n, l] of [
      [["Reference", "Rye", "Oat"], "Oat"],
      [["Control", "Salted", "Dried"], "Dried"],
      [["Wheat", "Placebo spray", "Vinegar"], "Vinegar"],
      [["White loaf", "Seeded", "Untreated"], "Seeded"],
    ] as const)
      is(`yardstick grey: ${n.join(", ")}`, (await pic([...n], l)) > 0);
    for (const [n, l] of [
      [["Rye", "Oat", "Wheat"], "Oat"],
      [["Control", "Salted", "Dried"], "Control"],
      [["Remote", "Local", "Standardised"], "Local"],
      [["Reference", "Rye", "Oat"], "Reference"],
    ] as const)
      is(`no yardstick to grey: ${n.join(", ")}`, (await pic([...n], l)) === 0);
  }
  /* ---------------- a reading of one curve against another's at the same place ---------------- */
  {
    const F = formOf("curve")!,
      pins = async (a: string, b: string, f: (x: number, k: number) => number, words: string) => {
        const m = await material(
            "runs.csv",
            [
              ["kind", "distance (m)", "speed (km/h)"],
              ...[a, b].flatMap((k, j) => up(13).flatMap((x) => up(2).map((i) => [k, x, r(f(x, j) + (i ? 0.2 : -0.2))]))),
            ],
            `# Up a hill\n\nSpeed against distance for each, a curve for both. ${words}`,
          ),
          g = drawn("curve", m, { title: `The ${a} held its speed uphill`, strong: [a] });
        return g
          ? F.facts(read(g))
              .filter((v) => /^at \d/.test(v.says) && !/:other$/.test(v.key))
              .map((v) => v.value)
          : null;
      };
    for (const [a, b, x] of [
      ["tandem", "scooter", 7],
      ["mule", "pony", 8],
      ["tram", "trolley", 4],
      ["walker", "runner", 10],
    ] as const) {
      const f = (v: number, k: number) => 20 - v * (k ? 1.7 : 0.4),
        got = await pins(a, b, f, `At ${x} m the ${a} did ${f(x, 0).toFixed(1)} km/h and the ${b} did ${f(x, 1).toFixed(1)} km/h.`);
      is(`both marked at ${x} m: ${a}, ${b}`, got?.length === 2, JSON.stringify(got));
    }
    const f = (v: number, k: number) => 20.4 - v * (k ? 1.7 : 0.4);
    for (const [n, t] of [
      ["one alone", `At 4 m the tandem did ${f(4, 0).toFixed(1)} km/h.`],
      ["both at the start, as good as level", "At 0 m the tandem did 20.4 km/h and the scooter did 20.4 km/h."],
      ["each at a place of its own", `At 2 m the tandem did ${f(2, 0).toFixed(1)} km/h. At 8 m the scooter did ${f(8, 1).toFixed(1)} km/h.`],
      ["no numbers", "The scooter slowed down."],
    ] as const) {
      const got = await pins("tandem", "scooter", f, t);
      is(`not marked: ${n}`, got?.length === 0, JSON.stringify(got));
    }
  }
  /* ---------------- averages before and after, fine enough to take away ---------------- */
  {
    for (const [n, a, b] of [
      ["waits", [12.04, 9.46], [11.96, 11.94]],
      ["rents", [50.06, 54.14], [48.84, 50.26]],
      ["sick days", [4.26, 3.14], [4.34, 4.26]],
      ["queues", [20.15, 26.24], [21.25, 22.14]],
    ] as [string, [number, number], [number, number]][])
      is(`one place finer: ${n}`, enoughDp(a, b, 1) === 2, String(enoughDp(a, b, 1)));
    for (const [n, a, b] of [
      ["whole tenths", [12, 9.5], [11.9, 12.1]],
      ["nothing moved", [8.31, 8.31], [7.72, 7.72]],
      ["rounds the same way", [30.12, 34.13], [29.11, 30.12]],
      ["one set still", [6.02, 9.01], [5.5, 5.5]],
    ] as [string, [number, number], [number, number]][])
      is(`left as it is: ${n}`, enoughDp(a, b, 1) === 1, String(enoughDp(a, b, 1)));
  }
  /* ---------------- times are nobody ---------------- */
  {
    const net = async (f: (i: number) => string, a = "from", b = "to") =>
      linksOf(
        (await material("n.csv", [["n", a, b], ...up(20).map((i) => [i, f(i), f(i + 1)])], "# Who is linked to whom\n\nA network of links."))
          .tables[0]!,
        await said("# Links"),
      );
    const two = (v: number) => String(v).padStart(2, "0");
    for (const [n, f] of Object.entries({
      clips: (i: number) => `00:${two(i)}:10`,
      laps: (i: number) => `${two(i)}:30`,
      frames: (i: number) => `01:00:${two(i)}:12`,
      splits: (i: number) => `${two(i)}:12.4`,
    }))
      is(`no links between times: ${n}`, (await net(f)) === null);
    const who = ["Ada", "Bo", "Cy", "Di", "Ed", "Flo", "Gus", "Hal", "Ivy"];
    for (const [n, f] of Object.entries({
      people: (i: number) => who[(i * 4 + Math.floor(i / 9)) % 9]!,
      stops: (i: number) => `Stop ${"ABCDEFGHI"[(i * 4 + Math.floor(i / 9)) % 9]}`,
      codes: (i: number) => `K${10 + ((i * 4 + Math.floor(i / 9)) % 9)}`,
      mixed: (i: number) => ["A:1", "B:2", "C:3", "D:4", "E:5", "F:6", "G:7", "H:8", "I:9"][(i * 4 + Math.floor(i / 9)) % 9]!,
    }))
      is(`links stay links: ${n}`, (await net(f)) !== null);
  }
  /* ---------------- the names of a short list stay ---------------- */
  {
    const go = async (n: number, many: number) => {
      const m = await material(
          "trials.csv",
          [
            ["Study", "Risk ratio (95% CI)"],
            ...up(n).map((i) => [
              `${["Harbour", "Mill", "Orchard", "Station", "Castle", "Garden", "Quarry", "Priory", "Chapel", "Market"][i % 10]} ${many ? "clinic group" : "trial"} ${i + 1}`,
              `${(0.7 + wob(i, 0.1)).toFixed(2)} (${(0.5 + wob(i, 0.05)).toFixed(2)} to ${(0.93 + wob(i, 0.05)).toFixed(2)})`,
            ]),
          ],
          "# Trials\n\nA forest plot of the mean difference with its 95% confidence interval.",
        ),
        g = drawn("ranges", m, { title: "Every trial found a fall", strong: [] });
      return g
        ? {
            all: up(n).every(
              (i) =>
                seen(g).includes(`${i + 1}`) &&
                seen(g, 340).includes(["Harbour", "Mill", "Orchard", "Station", "Castle", "Garden", "Quarry", "Priory", "Chapel", "Market"][i % 10]!),
            ),
          }
        : null;
    };
    for (const n of [5, 6, 7, 8]) is(`${n} trials keep their names`, (await go(n, 1))?.all === true);
  }
  /* ---------------- a fall that is larger than another ---------------- */
  {
    const m = await material(
        "moves.csv",
        [
          ["Activity", "Mean difference (bpm)", "95% CI lower", "95% CI upper"],
          ["Swimming", -6.1, -8.4, -3.8],
          ["Yoga", -4.2, -7.1, -1.3],
          ["Cycling", -5.0, -9.2, -0.8],
          ["Walking", -3.3, -5.9, -0.7],
        ],
        "# Pulse at rest\n\nThe mean difference in pulse with its 95% confidence interval, each activity against sitting.",
      ),
      F = formOf("ranges")!,
      faults = (title: string, on: string) => {
        const g = drawn("ranges", m, { title, strong: [on] });
        return g ? F.means(read(g), { title }).length : -1;
      };
    for (const [t, on] of [
      ["Swimming lowered pulse 6.1 bpm more than sitting", "Swimming"],
      ["Yoga reduced pulse more than sitting", "Yoga"],
      ["Cycling cut pulse more than sitting did", "Cycling"],
      ["Pulse fell more with walking than with sitting", "Walking"],
    ] as const)
      is(`a larger fall: ${t}`, faults(t, on) === 0, String(faults(t, on)));
    for (const [t, on] of [
      ["Swimming raised pulse more than sitting", "Swimming"],
      ["Yoga gave a higher pulse than sitting", "Yoga"],
      ["Cycling increased pulse", "Cycling"],
      ["Pulse was greater with walking", "Walking"],
    ] as const)
      is(`no rise: ${t}`, faults(t, on) === 1, String(faults(t, on)));
  }
  /* ---------------- a chemist's small letter ---------------- */
  for (const [n, w] of [
    ["p-cresol (mM)", "p-cresol (mM)"],
    ["m-xylene (%)", "m-xylene (%)"],
    ["o-toluidine (mM)", "o-toluidine (mM)"],
    ["n-hexane (ml)", "n-hexane (ml)"],
    ["sugar (g)", "Sugar (g)"],
    ["re-use rate (%)", "Re-use rate (%)"],
    ["x-ray count (%)", "X-ray count (%)"],
    ["pressure (kPa)", "Pressure (kPa)"],
  ] as const) {
    const m = await material("a.csv", [["id", n], ...up(8).map((i) => [`a${i}`, i + 0.5])], "# A");
    is(
      `heading ${n}`,
      heading(m.tables[0]!.cols.find((c) => c.name !== "id" && !c.made)!) === w,
      heading(m.tables[0]!.cols.find((c) => c.name !== "id" && !c.made)!),
    );
  }
});
