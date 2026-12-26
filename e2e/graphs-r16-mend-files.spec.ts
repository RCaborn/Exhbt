import { test } from "@playwright/test";
import { rightWords } from "../lib/graphs/proven";
import { candidates, type EyePlan } from "../lib/graphs/eye";
import { paperOf } from "../lib/graphs/paper";
import { ask, plan, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { is } from "./graphs";

test("r16-mend-files", async () => {
  /** Rates, rows left out, words for a mark, notes and scales: each on a small file of its own. */
  // Two soils, readings of one and of three minutes: the two ways of averaging a rate part.
  const soak: (string | number)[][] = [
      ["soil", "minutes", "drop_mm"],
      ["Sand", 1, 9],
      ["Sand", 3, 9],
      ["Clay", 1, 4],
      ["Clay", 3, 3],
    ],
    rate = async (text: string, how: "average" | "sum" = "average") =>
      ask(await withFile("soak.csv", soak, text), {
        title: "Sand took in water faster",
        measure: "Rate, mm per minute",
        file: { table: "soak.csv", y: "drop_mm", over: "minutes", x: "soil", how },
      });
  const own = await rate("# Soak\n\nI timed two soils.");
  is("an average of rates is of the rows' own", own.v.includes(6) && own.v.includes(2.5), own.cant || own.v.join());
  is(
    "and what that is is said",
    /average of those/.test(String(own.g?.recipe.notes)) && /gives other numbers/.test(String(own.g?.recipe.notes)),
    String(own.g?.recipe.notes),
  );
  const total = await rate("# Soak\n\nSand took in 4.50 mm a minute and clay 1.75.");
  is("the student's own numbers say it was total over total", total.v.includes(4.5) && total.v.includes(1.75), total.cant || total.v.join());
  is("and that is said", /total of drop.* divided by the total of minutes/i.test(String(total.g?.recipe.notes)), String(total.g?.recipe.notes));
  is("a sum is total over total", (await rate("# Soak\n\nI timed two soils.", "sum")).v.includes(4.5));

  // A cloud with two readings left out, and the picture of the same table that has them.
  const cloud: (string | number)[][] = [["plot", "rain_mm", "yield_kg"]];
  for (let i = 0; i < 24; i++) cloud.push([`P${i + 1}`, 20 + i * 3, i > 21 ? 90 : 10 + i + (i % 3)]);
  const land = await withFile("plots.csv", cloud, "# Plots\n\nYield rose with rain. I fitted a straight line."),
    { paper } = paperOf(land),
    both = (leaveOut: { column: string; values: string[] }[]) => {
      const p = plan({
        kind: "cloud",
        title: "Wetter plots gave more",
        measure: "Yield, kg",
        acrossName: "Rain, mm",
        file: { table: "plots.csv", x: "rain_mm", y: "yield_kg", how: "each", leaveOut },
      }) as unknown as EyePlan;
      const g = ask(land, p as never);
      return g.g ? candidates(paper.m, paper, p, { g: rightWords(g.g, paper.m) }).length : -1;
    },
    all = both([]),
    some = both([{ column: "plot", values: ["P23", "P24"] }]);
  is("a second picture with the rows the plan leaves out is no candidate", some === 1 && all >= 1, `${all} and ${some}`);

  const light = await wrote(
      "# Light\n\n| Where | Daylight factor (%) |\n|---|---|\n| Whole room | 3.0 |\n| Back two metres | 1.2 |\n\nWe ran 12 test cases, and 11 of them passed.",
    ),
    room = (more: object) =>
      ask(light, {
        title: "The back of the room is dark",
        measure: "Daylight factor, %, averages over the grid",
        oneIs: "room zone",
        rows: [
          ["Whole room", "3.0"],
          ["Back two metres", "1.2"],
        ],
        ...more,
      }).words;
  is("an average is not one of the things it averages", !/one room zone/.test(room({})));
  is(
    "a count of tests is not one test",
    !/one test case/.test(
      room({
        title: "Eleven tests passed",
        measure: "Test cases, count",
        oneIs: "test case",
        rows: [
          ["Run", "12"],
          ["Passed", "11"],
        ],
      }),
    ),
  );
  is(
    "what a plan says to code is no name of a measure",
    !/code must|this graph/i.test(room({ measure: "Daylight factor, % (code must work out the average); lux is not on this graph" })),
  );

  const gym: (string | number)[][] = [["offer", "weeks"]];
  for (let i = 0; i < 40; i++) gym.push([i % 2 ? "Free month" : "Free lesson", 1 + (i % 10)]);
  const left = ask(await withFile("gym.csv", gym, "# Gym\n\nForty people joined."), {
    kind: "lines",
    title: "Members stay longer after a free lesson",
    measure: "Share of members still there, %",
    acrossName: "Weeks",
    file: { table: "gym.csv", x: "weeks", by: "offer", how: "count" },
  });
  is("a count of rows never stands under the name of a share", /count of the file's rows is not that/.test(left.cant), left.cant);

  // Readings every five minutes for four days from Monday 2 February 2026, with half an hour lost early on the Wednesday.
  const air: (string | number)[][] = [["time", "co2_ppm"]];
  for (let i = 0; i < 4 * 96; i++) {
    const t = new Date(Date.UTC(2026, 1, 2) + i * 9e5);
    if (t.getUTCDate() === 4 && t.getUTCHours() === 1) continue;
    air.push([t.toISOString().slice(0, 16).replace("T", " "), 420 + 100 * Math.round(5 * Math.sin(i / 15) ** 2)]);
  }
  const gap = async (at: string, text = "Logger gap") =>
    ask(await withFile("air.csv", air, "# Air\n\nThere is a gap early on Wednesday."), {
      kind: "lines",
      title: "The air was worst by day",
      measure: "CO2, ppm",
      acrossName: "Date and time",
      file: { table: "air.csv", x: "time", y: "co2_ppm", how: "each" },
      note: { text, on: "CO2, ppm", at },
    });
  const there = await gap("early Wednesday");
  is(
    "a note about a gap stands at the gap",
    there.note === "Logger gap" && Number(there.g?.recipe.set?.noteAt) % 1 < 0.05,
    there.cant || String(there.g?.recipe.set?.noteAt),
  );
  const lost = await gap("some time in spring", "Window left open");
  is(
    "a note about no reading is kept with how the data was read",
    !lost.note && /Window left open \(some time in spring\)/.test(String(lost.g?.recipe.notes)),
    String(lost.g?.recipe.notes),
  );

  const power = ask(await wrote("# Rates\n\n| Temperature | k (10^-3 per s) |\n|---|---|\n| 20 | 1.4 |\n| 30 | 3.4 |\n| 40 | 6.7 |"), {
    kind: "lines",
    title: "The rate rose with warmth",
    measure: "Rate constant, 10^-3 per second",
    across: ["20", "30", "40"],
    acrossName: "Temperature, °C",
    rows: [["k (10^-3 per s)", "1.4", "3.4", "6.7"]],
  });
  is("a power is raised", /10\u207b\u00b3 per second/.test(power.words) && !/\^/.test(power.words), power.cant || power.words.slice(0, 300));

  is(
    "what a measure says already isn't said again",
    !/Each dot is one/.test(room({ measure: "Daylight factor, %, one row per part of the room", oneIs: "part of the room" })),
  );
  const rooms = async (dark: string) =>
    ask(
      await withFile(
        "rooms.csv",
        [
          ["room", "metres", "light"],
          ...[1, 2, 3, 4].flatMap((m) => [
            ["Front room", m, 9 - m],
            ["Rear room", m, 6 - m],
          ]),
        ],
        "# Light\n\nTwo rooms.",
      ),
      {
        kind: "lines",
        title: dark,
        measure: "Light, cm2 of film",
        acrossName: "Metres from the window",
        strong: ["Front room", "Rear room"],
        file: { table: "rooms.csv", x: "metres", y: "light", by: "room", how: "each" },
      },
    );
  const back = await rooms("The back room is darker than the front room");
  is(
    "a title's back room is the file's rear room",
    String(back.g?.recipe.strongs) === "Rear room",
    back.cant || JSON.stringify(back.g?.recipe).slice(0, 400),
  );
  is("square units are raised", /cm\u00b2 of film/.test(back.words));
});
