import { test } from "@playwright/test";
import { gainsaid } from "../lib/graphs/gainsaid";
import { lagSaid } from "../lib/graphs/forms/tracks-say";
import { hump, marked, needs, range, round, spares, type File } from "./fixtures/graphs/cases/r13-a-kit";
import { is } from "./graphs";

/** Two things with units of their own along one line: a strip each, and how far apart their peaks are where a title says one came after the other. */
test("two things with units of their own along one line", async () => {
  const clock = (i: number, step = 60) => `${String(Math.floor((i * step) / 60)).padStart(2, "0")}:${String((i * step) % 60).padStart(2, "0")}`,
    day = (i: number) => `2024-05-${String(i + 1).padStart(2, "0")}`;
  const run: File = {
      name: "sprint",
      head: ["Time (min)", "Heart rate (bpm)", "Lactate (mmol/L)"],
      rows: range(16, (i) => [i, Math.round(70 + 110 * hump(i, 4, 3)), round(1.2 + 9 * hump(i, 8, 4))]),
      text: "# Lactate after a sprint\n\nOne runner sprinted and I measured heart rate and lactate every minute. Heart rate peaked at 4 minutes. Lactate peaked at 8 minutes, four minutes after heart rate.",
    },
    field: File = {
      name: "field",
      head: ["Date", "Rain (mm)", "Soil moisture (%)"],
      rows: range(24, (i) => [day(i), i === 6 ? 22 : i === 7 ? 9 : i % 5 === 0 ? 1.4 : 0, round(18 + 14 * hump(i, 9, 3))]),
      text: "# How a field wets up\n\nDaily rain and soil moisture from one probe. The soil moisture was highest three days after the heaviest rain.",
    },
    oven: File = {
      name: "loaf",
      head: ["timestamp", "Oven temperature (C)", "Core temperature of loaf (C)", "Steam (g)"],
      rows: range(20, (i) => [
        `2024-02-03 ${clock(i + 40, 15)}`,
        Math.round(20 + 200 * hump(i, 6, 5)),
        round(20 + 75 * hump(i, 11, 5)),
        round(40 * hump(i, 3, 2)),
      ]),
      text: "# Inside a loaf\n\nI logged the oven temperature, the core temperature of the loaf and the steam every 15 minutes. The core lagged the oven.",
    },
    tide: File = {
      name: "estuary",
      head: ["Distance (km)", "Salinity (psu)", "Turbidity (NTU)", "Depth of water (m)"],
      rows: range(18, (i) => [i, round(33 * hump(i, 0, 8)), round(6 + 80 * hump(i, 11, 3)), round(9 - i / 3)]),
      text: "# Up an estuary\n\nSalinity and turbidity were measured every kilometre. Turbidity was highest 11 km up, where salinity had nearly gone.",
    };
  const g1 = await needs(run, "strips", "Lactate peaked four minutes after heart rate"),
    g2 = await needs(field, "strips", "Soil moisture was highest three days after the heaviest rain"),
    g3 = await needs(oven, "strips", "The core temperature peaked over an hour after the oven temperature", { spare: ["edit"] }),
    g4 = await needs(tide, "strips", "Turbidity was highest 11 km up the estuary");
  for (const [g, said, b] of [
    [g1, "4 minutes", "Lactate"],
    [g2, "3 days", "Soil moisture"],
  ] as const) {
    if (!g) continue;
    const m = marked(g);
    is(`${b}: the gap between the peaks is marked`, !!m.lag && lagSaid(m.lag) === said, m.lag && lagSaid(m.lag));
    is(`${b}: what the title is about is dark`, m.dark[0] === b, m.dark.join());
  }
  if (g3) is("loaf: a gap that is no whole hour is said in minutes", marked(g3).lag?.by === 75, JSON.stringify(marked(g3).lag?.by));
  if (g4)
    is(
      "estuary: the top is marked and no gap is",
      !marked(g4).lag && marked(g4).marks[0]?.i === 11,
      JSON.stringify(marked(g4).marks.map((q) => q.i)),
    );
  if (g1) {
    is("a title the wrong way round is caught", !!gainsaid(g1, "Lactate peaked four minutes before heart rate"), "nothing said");
    is(
      "the right one isn't",
      !gainsaid(g1, "Lactate peaked four minutes after heart rate"),
      String(gainsaid(g1, "Lactate peaked four minutes after heart rate")),
    );
    is("nor one that turns", !gainsaid(g1, "Lactate didn't peak before heart rate"));
  }
  if (g2)
    is(
      "a fall told as a rise is caught nowhere it can't be told",
      !gainsaid(g2, "Soil moisture followed the rain"),
      String(gainsaid(g2, "Soil moisture followed the rain")),
    );

  await spares(
    {
      name: "shops",
      head: ["Week", "North shop (£)", "South shop (£)"],
      rows: range(14, (i) => [i + 1, 400 + i * 12, 380 + i * 9]),
      text: "# Two shops\n\nWeekly takings at the north shop and the south shop.",
    },
    "two of one unit are lines on one scale",
  );
  await spares(
    {
      name: "two_calm",
      head: ["Time (min)", "Heart rate (bpm)", "Lactate (mmol/L)"],
      rows: run.rows,
      text: "# On a bike\n\nHeart rate and lactate every minute.",
    },
    "two on one clock with nothing between them have a picture already",
  );
  await spares(
    {
      name: "pull",
      head: ["Time (s)", "Load (kN)", "Extension (mm)"],
      rows: range(20, (i) => [i, round(12 * (1 - Math.exp(-i / 5))), round(i * 0.3)]),
      text: "# Pulling a bar\n\nLoad and extension each second. The load was highest after the extension passed 3 mm.",
    },
    "a sample pulled till it breaks is load against stretch",
  );
  await spares(
    {
      name: "search",
      head: ["Search depth", "Nodes (thousands)", "Time (s)"],
      rows: range(8, (i) => [i + 1, 2 ** i, round(0.1 * 2 ** i, 2)]),
      text: "# A game player\n\nHow long each depth of search took. Time grew with depth.",
    },
    "how deep a search goes is no depth of ground",
  );
  await spares(
    {
      name: "settings",
      head: ["When", "Threads", "Time (ms)", "Memory (MB)"],
      rows: range(48, (i) => [`2024-02-01 ${clock(i, 10)}`, 2 ** (1 + (i % 4)), 900 - 100 * (i % 4) + i, 200 + 30 * (i % 4)]),
      text: "# Threads\n\nTime and memory for 2, 4, 8 and 16 threads, twelve runs each.",
    },
    "tests run one after another are no readings through time",
  );
  await spares(
    {
      name: "kettle",
      head: ["Time (s)", "Temperature (C)"],
      rows: range(14, (i) => [i * 10, 20 + i * 5]),
      text: "# A kettle\n\nTemperature every ten seconds.",
    },
    "one thing is one curve",
  );
  await spares(
    {
      name: "towns",
      head: ["Town", "Rain (mm)", "Temperature (C)"],
      rows: ["Ayr", "Bude", "Crewe", "Deal", "Ely", "Frome", "Goole", "Hove"].map((t, i) => [t, 600 + ((i * 97) % 400), 8 + (i % 5)]),
      text: "# Eight towns\n\nYearly rain and mean temperature in eight towns.",
    },
    "places have no order to run a line through",
  );
  await spares(
    {
      name: "runners",
      head: ["Age", "Distance (km)", "Pace (min/km)"],
      rows: range(16, (i) => [20 + ((i * 7) % 31), 3 + ((i * 5) % 9), round(4 + ((i * 3) % 7) / 3)]),
      text: "# Sixteen runners\n\nAge, distance and pace for each runner.",
    },
    "a row a person is a scatter",
  );
});
