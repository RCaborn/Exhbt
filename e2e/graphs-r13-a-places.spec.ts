import { test } from "@playwright/test";
import { gainsaid } from "../lib/graphs/gainsaid";
import { graph, marked, needs, offered, range, read, round, spares, type File } from "./fixtures/graphs/cases/r13-a-kit";
import { placesIn, sumOf } from "../lib/graphs/forms/tracks-say";
import { is } from "./graphs";

/** The same things measured in two or three places: the places side by side on the same scales, with rain as strokes and what it comes to over the year. */
test("the same things measured in two or three places", async () => {
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    warm = (i: number, a: number, b: number) => round(a - b * Math.cos((2 * Math.PI * (i - 0.5)) / 12)),
    year = (name: string, a: string, b: string, text: string, blank = -1): File => ({
      name,
      head: ["Month", `${a} mean temp (C)`, `${a} rain (mm)`, `${b} mean temp (C)`, `${b} rain (mm)`],
      rows: range(12, (i) => [
        MON[i]!,
        i === blank ? "" : warm(i, 9, 6),
        round(150 + 60 * Math.cos((2 * Math.PI * i) / 12)),
        warm(i, 12, 9),
        round(48 + ((i * 7) % 11)),
      ]),
      text,
    });
  const a = await needs(
      year(
        "wetter",
        "Oban",
        "Lowestoft",
        "# Two climates\n\nOban had more rain than Lowestoft in every month. The mean temperature was higher in Lowestoft in summer.",
        2,
      ),
      "strips",
      "Oban had more rain than Lowestoft in every month",
    ),
    b = await needs(
      year("two_words", "Port Ellen", "Whitby", "# Two harbours\n\nPort Ellen was wetter than Whitby. Rain and temperature by month."),
      "strips",
      "Port Ellen had more rain than Whitby",
      { spare: ["edit"] },
    ),
    c = await needs(
      {
        name: "greenhouses",
        head: ["Hour", "Glass humidity (%)", "Glass temperature (C)", "Plastic humidity (%)", "Plastic temperature (C)"],
        rows: range(24, (i) => [i, 60 + (i % 7), warm(i / 2, 18, 5), 72 + (i % 5), warm(i / 2, 21, 8)]),
        text: "# Two greenhouses\n\nHumidity and temperature were logged each hour under glass and under plastic. Plastic was warmer by day.",
      },
      "strips",
      "Plastic had a higher temperature than glass",
      { spare: ["edit"] },
    ),
    d = await needs(
      {
        name: "wards",
        head: ["Week", "East admissions", "East stay (days)", "West admissions", "West stay (days)"],
        rows: range(14, (i) => [i + 1, 30 + (i % 6), round(4 + (i % 4) / 5), 22 + (i % 5), round(6 + (i % 3) / 5)]),
        text: "# Two wards\n\nAdmissions and length of stay in days each week on the east and west wards. East had more admissions.",
      },
      "strips",
      "East had more admissions than west",
      { spare: ["edit"] },
    );
  if (a) {
    const m = marked(a),
      G = graph(a);
    is("the two places stand in the file's order", placesIn(G).join() === "Oban,Lowestoft", placesIn(G).join());
    is(
      "the wetter one's rain is dark, and nothing else is",
      m.dark.length === 1 && m.S.find((s) => s.name === m.dark[0])?.place === 0 && m.dark[0] === "Rain",
      m.dark.join(),
    );
    is(
      "rain is strokes and temperature a line",
      m.S.filter((s) => s.name === "Rain").every((s) => s.way === "stem") &&
        m.S.filter((s) => s.name === "Temperature").every((s) => s.way === "line"),
    );
    is("a missing month is a gap", m.S.find((s) => s.name === "Temperature" && s.place === 0)?.v[2] === null);
    is(
      "its rain in all is the rows' own sum",
      Math.abs(sumOf(m.S.find((s) => s.name === "Rain" && s.place === 0)!) - 1800) < 1,
      sumOf(m.S.find((s) => s.name === "Rain" && s.place === 0)!),
    );
    is("the other one named first is caught", !!gainsaid(a, "Lowestoft had more rain than Oban"));
    is("drier is read as less", !!gainsaid(a, "Oban had less rain than Lowestoft"));
    is(
      "the true one stands",
      !gainsaid(a, "Oban had more rain than Lowestoft in every month"),
      String(gainsaid(a, "Oban had more rain than Lowestoft in every month")),
    );
  }
  if (b) is("a place of two words is one place", placesIn(graph(b))[0] === "Port Ellen", placesIn(graph(b)).join());
  if (c) is("places can be anything with the same things measured", placesIn(graph(c)).length === 2);
  if (d)
    is(
      "a strip without a unit keeps its name",
      marked(d).S.some((s) => s.name === "Admissions"),
      marked(d)
        .S.map((s) => s.name)
        .join(),
    );

  const none = async (f: File, why: string) =>
    is(`${f.name}: ${why}`, !offered(await read(f)).some((o) => o.set?.places), JSON.stringify(offered(await read(f))));
  await none(
    {
      name: "uneven",
      head: ["Month", "Oban rain (mm)", "Oban temp (C)", "Whitby rain (mm)"],
      rows: range(12, (i) => [MON[i]!, 90 + i, 5 + i, 40 + i]),
      text: "# Rain and temperature\n\nOban rain, Oban temp and Whitby rain by month.",
    },
    "a place with one thing missing isn't set beside the other",
  );
  await none(
    {
      name: "soils",
      head: ["Week", "Sand moisture (%)", "Clay moisture (%)", "Loam moisture (%)", "Peat moisture (%)"],
      rows: range(12, (i) => [i, 9 + i, 20 + i, 15 + i, 40 + i]),
      text: "# Four soils\n\nMoisture of sand, clay, loam and peat each week.",
    },
    "one thing in four places is lines on one scale",
  );
  await spares(
    {
      name: "unordered",
      head: ["Plot", "North yield (t)", "North height (cm)", "South yield (t)", "South height (cm)"],
      rows: ["C", "A", "F", "B", "E", "D", "H", "G"].map((p, i) => [p, 5 + (i % 3), 80 + i, 4 + (i % 3), 70 + i]),
      text: "# Plots\n\nYield and height, north and south.",
    },
    "plots have no order",
  );
  await none(
    {
      name: "engine",
      head: ["Time (s)", "Oil temperature (C)", "Oil pressure (bar)", "Coolant level (mm)", "Engine speed (rpm)"],
      rows: range(20, (i) => [i, 40 + i, round(2 + i / 9), 90 - i, 900 + 40 * i]),
      text: "# Warming up\n\nOil temperature, oil pressure, coolant level and engine speed.",
    },
    "four things about one engine aren't two places",
  );
});
