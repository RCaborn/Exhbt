import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { measureOver } from "../lib/graphs/asked-draw";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";
import { is } from "./graphs";

test("r18-by-the-eye", async () => {
  /**
   * What a careful look at 155 finished pictures found that wasn't so: a scale from 3 to 14 for April to March, two days of a patient drawn over one another by the
   * hour alone, enzyme rates in the unit of what they were fed, and a line of 1,080 readings of which each was called one ride.
   */
  const flat = (g: NonNullable<ReturnType<typeof ask>["g"]>, wide = 720): string =>
    ` ${figure(g, [wide], { id: "q" })
      .html.replace(/<div class="gx-sr">[\s\S]*$/, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/[\s\u00a0]+/g, " ")} `;

  const col = (o: ReturnType<typeof ask>, name: string) => o.g?.data?.cols.find((c) => c.name === name);

  /* ---------- Months stand by their names ---------- */
  const MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
    money = [-594, -92, 411, 787, 662, 536, -28, -499, -1159, -1285, -1033, -406],
    shop = async (rows: [string, number][], more: object = {}) =>
      ask(
        await withFile(
          "plan.csv",
          [["Month", "Profit"], ...rows],
          "# A repair round\n\nThe plan fails to cover its costs in 8 of 12 months, and is best in July.",
        ),
        {
          kind: "lines",
          title: "The plan is at its best in July",
          measure: "Profit, £",
          acrossName: "Month of year one",
          file: { table: "plan.csv", y: "Profit", x: "Month", how: "each" },
          ...more,
        },
      );
  {
    const all = MONTHS.map((m, i): [string, number] => [m, money[i]!]),
      year = await shop(all);
    is(
      "April to March are named, from April",
      / Apr May Jun Jul Aug Sep Oct Nov Dec Jan Feb Mar /.test(flat(year.g!)),
      year.cant || flat(year.g!).slice(0, 300),
    );
    is("and no scale of numbers stands in for them", !/ 3 4 5 6 7 /.test(flat(year.g!)));
    const lost = await shop(all.filter(([m]) => m !== "Aug"));
    is("a month that is missing keeps its place and its name", col(lost, "at")?.levels?.join() === MONTHS.join(), col(lost, "at")?.levels?.join());
    const odd = await shop([...all].reverse());
    is(
      "a file that runs backwards is drawn forwards",
      / Apr May Jun Jul Aug Sep Oct Nov Dec Jan Feb Mar /.test(flat(odd.g!)),
      flat(odd.g!).slice(0, 300),
    );
    const weeks = ask(
      await withFile(
        "weeks.csv",
        [["Week", "Miles"], ...[4, 6, 7, 9, 11].map((v, i): [string, number] => [`Week ${[1, 2, 3, 5, 6][i]}`, v])],
        "# Running\n\nI ran 4 miles in week 1 and 11 in week 6.",
      ),
      {
        kind: "lines",
        title: "From 4 miles a week to 11",
        measure: "Miles",
        acrossName: "Week",
        file: { table: "weeks.csv", y: "Miles", x: "Week", how: "each" },
      },
    );
    is(
      "weeks that say their own number stay a scale, with a gap for the fourth",
      / 1 2 3 5 6 /.test(flat(weeks.g!)),
      weeks.cant || flat(weeks.g!).slice(0, 300),
    );
  }

  /* ---------- A day in one column and a time in the next are one moment ---------- */
  const obs: [string, string, number][] = [
      ["03/03/2025", "06:00", 0],
      ["03/03/2025", "10:01", 0],
      ["03/03/2025", "14:17", 1],
      ["03/03/2025", "18:12", 6],
      ["03/03/2025", "20:18", 8],
      ["03/03/2025", "21:12", 17],
      ["03/03/2025", "22:06", 12],
      ["03/03/2025", "23:05", 10],
      ["04/03/2025", "00:14", 8],
      ["04/03/2025", "02:20", 7],
      ["04/03/2025", "04:05", 3],
      ["04/03/2025", "10:13", 3],
      ["04/03/2025", "14:02", 0],
      ["05/03/2025", "02:01", 0],
      ["05/03/2025", "06:06", 0],
    ],
    ward = "# One patient\n\nThe score passed 5 at 18:12 on 3 March and peaked at 17. On 4 March at 10:13 the temperature was missing.",
    score = async (file: object, more: object = {}) =>
      ask(await withFile("obs.csv", [["date", "time", "score"], ...obs], ward), {
        kind: "lines",
        title: "The score passed 5 at 18:12 and peaked at 17",
        measure: "Early warning score",
        acrossName: "Hour of the day (24-hour clock)",
        oneIs: "day",
        file: { table: "obs.csv", y: "score", how: "each", ...file },
        ...more,
      });
  for (const [name, file] of [
    ["the time, split by the day", { x: "time", by: "date" }],
    ["the time alone", { x: "time" }],
    ["the day alone", { x: "date" }],
  ] as const) {
    const got = await score(file),
      at = col(got, "at"),
      v = at?.v as number[];
    is(`${name}: one line over the two days`, !!got.g && at?.type === "date" && new Set(v).size === obs.length, got.cant || at?.type);
    is(`${name}: 18:12 and 20:18 stand 126 minutes apart`, !!v && Math.abs((v[4]! - v[3]!) * 1440 - 126) < 0.2, v?.slice(3, 5).join());
    is(`${name}: the days are named at midnight, with hours between`, / 12:00 18:00 4 Mar 06:00 /.test(flat(got.g!)), flat(got.g!).slice(0, 320));
    is(`${name}: the scale isn't called the hour of the day`, / Date and time /.test(flat(got.g!)) && !/Hour of the day/.test(flat(got.g!)));
    is(`${name}: no day is said to be a mark`, !/one day|Each day/.test(flat(got.g!)));
  }
  {
    const noted = await score(
      { x: "time", by: "date", called: [{ value: "04/03/2025", name: "4 March" }] },
      { note: { text: "temperature missing", on: "4 March", at: "10:13" } },
    );
    is("a note on 4 March at 10:13 finds its reading", / temperature missing /.test(flat(noted.g!)), noted.note || flat(noted.g!).slice(0, 320));
    // The same hours come back every day: there the days are compared.
    const hours = ["08:00", "10:00", "12:00", "14:00", "16:00"],
      bus = [
        ["day", "time", "people"],
        ...["03/03/2025", "04/03/2025", "05/03/2025"].flatMap((d, k) => hours.map((h, i) => [d, h, [40, 22, 30, 24, 55][i]! + k * 5])),
      ],
      same = ask(await withFile("bus.csv", bus, "# A bus stop\n\nThe stop is busiest at 16:00 on each of three days."), {
        kind: "lines",
        title: "The stop is busiest at 16:00 on each day",
        measure: "People waiting",
        acrossName: "Time of day",
        file: { table: "bus.csv", y: "people", x: "time", by: "day", how: "each" },
      });
    is("the same hours on three days are three lines", (col(same, "name")?.levels?.length ?? 0) === 3, same.cant);
    is("named by their hours", / 08:00 10:00 12:00 14:00 16:00 /.test(flat(same.g!)), flat(same.g!).slice(0, 300));
    // One day at odd times: to scale, and the clock's own numbers along the bottom.
    const one = ask(
      await withFile("day.csv", [["time", "score"], ...obs.slice(0, 8).map(([, t, s]) => [t, s])], "# One day\n\nThe score peaked at 17 at 21:12."),
      {
        kind: "lines",
        title: "The score peaked at 17 at 21:12",
        measure: "Score",
        acrossName: "Time of day",
        file: { table: "day.csv", y: "score", x: "time", how: "each" },
      },
    );
    const v = col(one, "at")?.v as number[];
    is("odd times of one day stand to scale", !!v && Math.abs((v[4]! - v[3]!) / 1e4 - 2.1) < 0.001, one.cant || v?.join());
    is("and are printed as a clock", / 14:17 18:12 /.test(flat(one.g!)) && !/ 18\.2 /.test(flat(one.g!)), flat(one.g!).slice(0, 300));
  }

  /* ---------- The measure doesn't say what the picture says in its own place ---------- */
  const over = (t: string, across: string[] = [], each: number[] = []): string => measureOver(t, across, each);
  is(
    "what stands along the bottom goes, with its unit",
    over("Reaction rate, mOD/min (rise per minute), average of triplicate wells, by pNPP substrate in mM", ["pNPP substrate, mM"], [3, 3, 2]) ===
      "Reaction rate, mOD/min (rise per minute)",
    over("Reaction rate, mOD/min (rise per minute), average of triplicate wells, by pNPP substrate in mM", ["pNPP substrate, mM"], [3, 3, 2]),
  );
  is(
    "and a unit after a comma goes with it",
    over("Count rate, per second, against lead thickness, mm", ["lead thickness, mm"]) === "Count rate, per second",
    over("Count rate, per second, against lead thickness, mm", ["lead thickness, mm"]),
  );
  is(
    "in one piece too",
    over("Panel current (mA) against voltage", ["Voltage, V"]) === "Panel current (mA)",
    over("Panel current (mA) against voltage", ["Voltage, V"]),
  );
  is("what isn't along the bottom stays", over("Yield, t per ha, by nitrogen rate", ["Weeks since sowing"]) === "Yield, t per ha, by nitrogen rate");
  is(
    "three answers behind one student's score stay",
    over("Intention, average of three 1-to-7 answers, per student", [], [60, 67]) === "Intention, average of three 1-to-7 answers, per student",
  );
  is(
    "three readings a point go where the file has two or three",
    over("Daylight factor, median of three readings per point", ["Distance, m"], [3, 2, 3]) === "Daylight factor",
  );
  is(
    "an average that is the measure itself stays",
    over("Average reaction time, ms, by angle", ["Angle, degrees"], [20]) === "Average reaction time, ms",
  );
  {
    const rate = ask(
      await withFile(
        "plate.csv",
        [
          ["pNPP_mM", "inhibitor_mM", "rate_mOD_per_min"],
          ...[0.5, 1, 2, 4, 8].flatMap((s) => [0, 2].flatMap((i) => [0, 1, 2].map((k) => [s, i, Math.round((200 * s) / (s + 0.8 + i * 0.6)) + k]))),
        ],
        "# An enzyme\n\nPhosphate slows the enzyme most when its substrate is scarce. Rates are in mOD per minute.",
      ),
      {
        kind: "lines",
        title: "Phosphate slows the enzyme most when its substrate is scarce",
        measure: "Reaction rate, mOD/min, average of triplicate wells, by pNPP substrate in mM",
        acrossName: "pNPP substrate, mM",
        oneIs: "phosphate level",
        file: {
          table: "plate.csv",
          y: "rate_mOD_per_min",
          x: "pNPP_mM",
          by: "inhibitor_mM",
          how: "average",
          called: [
            { value: "0", name: "No phosphate" },
            { value: "2", name: "2 mM phosphate" },
          ],
        },
      },
    );
    is(
      "the enzyme's rates aren't in mM",
      !!rate.g && !/ \d+ mM /.test(flat(rate.g).replace(/ 2 mM phosphate /g, " ")),
      rate.cant || flat(rate.g!).slice(0, 400),
    );
    is("their own unit stands over the scale once", (flat(rate.g!).match(/mOD\/min/g) ?? []).length === 1, flat(rate.g!).slice(0, 400));
  }

  /* ---------- What each point is ---------- */
  {
    const ride = ask(
      await withFile(
        "ride.csv",
        [
          ["time_s", "heart_rate_bpm"],
          ...Array.from({ length: 300 }, (_, i): [number, number] => [i * 5, Math.round(96 + 55 * (1 - Math.exp(-i / 60)) + ((i * 7) % 5))]),
        ],
        "# One ride\n\nMy heart rate climbed over one turbo ride, from 96 beats a minute.",
      ),
      {
        kind: "lines",
        title: "Heart rate climbed over the ride",
        measure: "Heart rate, beats per minute",
        acrossName: "Time into the ride, seconds",
        oneIs: "ride",
        file: { table: "ride.csv", y: "heart_rate_bpm", x: "time_s", how: "each" },
      },
    );
    is("a reading of a ride is no ride", !!ride.g && !/one ride/.test(flat(ride.g)), ride.cant || flat(ride.g!).slice(0, 200));
    const grow = ask(
      await withFile(
        "grow.csv",
        [["week", "height_cm"], ...[4, 7, 11, 15, 22, 30].map((v, i): [number, number] => [i + 1, v])],
        "# Beans\n\nThe beans grew from 4 to 30 cm in six weeks.",
      ),
      {
        kind: "lines",
        title: "The beans grew from 4 to 30 cm",
        measure: "Height, cm",
        acrossName: "Weeks since planting",
        oneIs: "week",
        file: { table: "grow.csv", y: "height_cm", x: "week", how: "each" },
      },
    );
    is("a week on a scale of weeks is one week", / one week /.test(flat(grow.g!)), grow.cant || flat(grow.g!).slice(0, 200));
  }
});
