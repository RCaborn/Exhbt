import { test } from "@playwright/test";
import { rowsAt } from "../lib/graphs/moment";
import { fill } from "../components/graphs/draw/text";
import { figure } from "../components/graphs/draw/figure";
import { go, type Row } from "./fixtures/graphs/cases/r14-g-kit";
import { is } from "./graphs";

/** The moment a title names is a place on the line, and the reading there is the one that is marked. */
test("the moment a title names is a place on the line, and the reading there is the one that is marked", async () => {
  const day = Date.UTC(2024, 4, 6) / 864e5,
    clock = { at: [8, 9.5, 11, 14 + 1 / 3, 16].map((h) => day + h / 24), dated: true },
    days = { at: [0, 1, 2, 3, 4, 5].map((d) => day + d), dated: true },
    metres = { at: [0, 0.5, 1, 1.5, 2, 2.5], dated: false, unit: "m", name: "Depth" },
    weeks = { at: [1, 2, 3, 4, 5, 6, 7, 8], dated: false, name: "Week" },
    mins = { at: [0, 10, 20, 30, 40], dated: false, unit: "min", name: "Time" };
  const T: [string, Parameters<typeof rowsAt>[1], number[]][] = [
    ["The silo passed its alarm at 14:20", clock, [3]],
    ["The queue was longest by 9.30 am", clock, [1]],
    ["Pollen broke the record on 9 May", days, [3]],
    ["The sand gave way at 1.5 m", metres, [3]],
    ["Takings fell in week 6", weeks, [5]],
    ["The glue had set after 40 minutes", mins, [4]],
    // Near misses: a stretch, a step, another day's hour, a size and a length of time that is no place.
    ["Takings fell from week 2 to week 6", weeks, []],
    ["The core was cut every 1.5 m", metres, []],
    ["Pollen rose between 7 May and 9 May", days, []],
    ["The queue moved until 14:20", clock, []],
    ["A 1.5 m wall kept the noise down", metres, []],
    ["Week 9 was never measured", weeks, []],
  ];
  for (const [t, l, want] of T) is(t, JSON.stringify(rowsAt(t, l)) === JSON.stringify(want), JSON.stringify(rowsAt(t, l)));

  // On the strips: the level is passed at one time and the highest reading comes later.
  const rows: Row[] = [["Time", "Silo temperature (\u00b0C)", "Humidity (%)", "Fan speed (rpm)"]];
  const HEAT = [21, 22, 24, 29, 38, 46, 52, 59, 66, 63, 58, 51, 44, 40, 37, 35, 33, 31, 30, 28, 27, 26, 25, 24];
  HEAT.forEach((v, i) => {
    const min = 500 + i * 60;
    rows.push([
      `2024-05-0${min >= 1440 ? 7 : 6} ${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`,
      v,
      60 + Math.round(v / 4),
      400 + v * 4 - (i % 3) * 7,
    ]);
  });
  const { g, offered } = await go(
    { title: "Silo temperature passed its alarm level at 14:20", takes: "tracks" },
    {
      say: "Silo temperature passed its alarm level of 50 \u00b0C at 14:20 and peaked at 66 \u00b0C at 16:20. Humidity rose with it, and the fan speed followed both.",
      csv: rows,
    },
  );
  is("the strips are offered", offered.includes("tracks"), offered.join());
  if (g?.recipe.form === "tracks") {
    const t = figure(g, [720])
      .html.replace(/<table[\s\S]*<\/table>/g, "")
      .replace(/<[^>]+>/g, " ");
    is("14:20 is marked", /52[^.]{0,8}14:20/.test(t), fill(g.recipe.title, g.recipe));
  }
});
