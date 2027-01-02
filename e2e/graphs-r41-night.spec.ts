import { test } from "@playwright/test";
import { placeOf } from "../lib/graphs/clock";
import { nightOf } from "../lib/graphs/asked-day";
import { read } from "../lib/graphs/forms/all";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

test("r41-night", async () => {
  /** A log that runs on past midnight, a place that shares its number with a heading, and a row with an empty cell. Every project here is made up. */

  /* 18:00 to 23:00, then 00:00 to 08:00: one line, with a clock under it. */
  const hours = [18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 3.5, 4, 5, 6, 7, 8],
    at = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}`,
    temp = [21, 19.5, 18, 16.5, 15.5, 14.5, 13.5, 13, 12.5, 12, 11.8, 11.9, 12.4, 13.6, 15.2, 17],
    shed = (rows: (string | number)[][]) =>
      withFile(
        "shed_log.csv",
        [["time", "temp_C"], ...rows],
        "We left a logger in the lambing shed from six in the evening until eight the next morning. It was coldest at 03:30, at 11.8 °C, when the door had blown open.",
      ),
    night = await shed(hours.map((h, k) => [at(h), temp[k]!])),
    plan = {
      kind: "lines" as const,
      finding: "The shed was coldest at 03:30, at 11.8 °C.",
      title: "The lambing shed was coldest at 03:30, at 11.8 °C",
      measure: "Temperature, °C",
      acrossName: "Time of day",
      oneIs: "reading",
      file: { table: "T1", y: ["temp_C"], x: "time", how: "each" as const },
    };
  {
    const q = ask(night, plan);
    is("a night's log is drawn along one line", !!q.g, q.cant);
    if (q.g) {
      const g = read(q.g),
        places = [...g.val("at")] as number[];
      is(
        "the small hours stand after the evening",
        places.every((v, i) => !i || v > places[i - 1]!),
        places.join(),
      );
      is("half past three is 27.5 hours from the first midnight", places.includes(27.5), places.join());
      is("the clock under it goes on past midnight", /18:00[\s\S]*21:00[\s\S]*00:00[\s\S]*03:00[\s\S]*06:00/.test(q.words), q.words.slice(0, 600));
      is("no hour is written 24 or more", !/\b(?:2[4-9]|3\d):\d\d/.test(q.words), q.words.slice(0, 600));
    }
  }
  {
    const q = ask(night, { ...plan, note: { text: "The door had blown open", on: "temp_C", at: "03:30" } });
    is("a note finds its hour of the night", q.g?.recipe.set?.noteAt === 27.5, JSON.stringify(q.g?.recipe.set ?? q.cant).slice(0, 400));
  }
  is("an hour the log has on both days is nobody's place", placeOf("18:00", "day", [18, 20, 42]) === null);
  is("an hour it has once is that one", placeOf("03:30", "day", [18, 27.5]) === 27.5 && placeOf("18:00", "day", [18, 27.5]) === 18);
  {
    // Three nights with no dates: the same hours come back, and one line would tell nothing.
    const l = [...hours, ...hours, ...hours].map(at),
      c = { name: "time", short: "time", type: "text", raw: l } as unknown as Parameters<typeof nightOf>[0];
    is("three nights are no single line", nightOf(c) === null);
  }
  {
    // Lengths of time and times that jump about are left as they are.
    const jumbled = await shed([5, 0, 9, 3, 12, 7, 1, 15, 2].map((k) => [at(hours[k]!), temp[k]!]));
    const q = ask(jumbled, plan);
    is("times in no order aren't taken for a night", !q.g || !("clockAt" in (q.g.recipe.set ?? {})) || q.g.recipe.set?.clockAt !== "day", q.cant);
  }

  /* "1 kHz" is a place along the bottom, and no "Position 1". */
  const room = await withFile(
      "room.csv",
      [
        ["Band (Hz)", "Panels", "Position 1", "Position 2", "Position 3"],
        ...[125, 250, 500, 1000, 2000].flatMap((hz, k) => [
          [hz, "before", 0.9 - k * 0.04, 0.88 - k * 0.04, 0.95 - k * 0.04],
          [hz, "after", 0.8 - k * 0.11, 0.78 - k * 0.11, 0.83 - k * 0.11],
        ]),
      ],
      "We measured the decay time of a practice room at three positions before and after hanging panels. Time is in seconds, and the median of the three is used.",
    ),
    bands = {
      kind: "lines" as const,
      title: "Panels cut the practice room's decay most at 2 kHz",
      measure: "Decay time, seconds, median of three positions",
      acrossName: "Band, Hz",
      file: {
        table: "T1",
        y: ["Position 1", "Position 2", "Position 3"],
        x: "Band (Hz)",
        by: "Panels",
        how: "median" as const,
        called: [
          { value: "1000", name: "1 kHz" },
          { value: "2000", name: "2 kHz" },
        ],
      },
    };
  is("a place named beside the lines leaves the positions goes at one reading", !!ask(room, { ...bands, strong: ["1 kHz", "2 kHz"] }).g);
  is("a position named there compares them", !ask(room, { ...bands, strong: ["Position 1"] }).g);

  /* A month with litres and no butterfat has no dot, where the farm's own table has none either. */
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"],
    litres = ["1,448", "1,826", "2,882", "3,805", "3,971", "3,693", "3,169", "2,028", "1,432"],
    fat = ["4.19%", "4.33%", "3.95%", "3.93%", "3.59%", "3.30%", "3.31%", "-", "4.06%"],
    told = "Months with more milk had less butterfat.\n\n",
    down = await wrote(
      `${told}| Month | Litres | Butterfat |\n|---|---|---|\n${months.map((m, k) => `| ${m} | ${litres[k]} | ${fat[k]} |`).join("\n")}\n`,
    ),
    across = await wrote(
      `${told}| | ${months.join(" | ")} |\n|---|${months.map(() => "---").join("|")}|\n| Litres | ${litres.join(" | ")} |\n| Butterfat | ${fat.join(" | ")} |\n`,
    ),
    cloud = (gone: number, empty = "") => ({
      kind: "cloud" as const,
      title: "Months with more milk had less butterfat",
      measure: "Litres of milk, and butterfat",
      across: ["Litres", "Butterfat, %"],
      rows: months.map((name, k) => [name, litres[k]!, k === gone ? empty : fat[k]!] as [string, ...string[]]),
      oneIs: "month",
    });
  for (const [way, m] of [
    ["down", down],
    ["across", across],
  ] as const) {
    const q = ask(m, cloud(7));
    is(`with the months ${way} the page, the empty one has no dot`, !!q.g && q.v.length === 8, q.cant || String(q.v.length));
    is(`and that is said (${way})`, /No dot for Aug: the table has no number there under .Butterfat/.test((q.g?.recipe.notes ?? []).join(" ")));
    // March's butterfat stands in the table, so a plan that leaves it blank has missed it.
    const bad = ask(m, { ...cloud(2), rows: cloud(2).rows.filter((_, k) => k !== 7) });
    is(`a number the table has can't be left out (${way})`, !bad.g && /There is no number for Mar/.test(bad.cant), bad.cant);
  }

  /* Two columns and two groups are two numbers beside each other in each row, and the answer says how to ask for that. */
  {
    const scores = await withFile(
      "recall.csv",
      [
        ["who", "group", "five_min", "one_week"],
        ...Array.from({ length: 12 }, (_, k) => [`P${k + 1}`, k % 2 ? "Reread" : "Tested", 20 + (k % 5), 12 + (k % 4)]),
      ],
      "Twelve students read a passage. Half were tested on it and half read it again.",
    );
    const q = ask(scores, {
      kind: "dots",
      title: "Testing beat rereading after a week",
      measure: "Ideas recalled out of 30",
      file: { table: "T1", y: ["five_min", "one_week"], x: "group", how: "average" },
    });
    is("dots split twice are turned away with the way to ask", /Two or three numbers beside each other in each row are "sides"/.test(q.cant), q.cant);
  }
});
