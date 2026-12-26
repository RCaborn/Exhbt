import { test } from "@playwright/test";
import { formOf } from "../lib/graphs/forms/all";
import { drawn, keeps, material, read, seen, type Rows, whole } from "./fixtures/graphs/cases/r14-h-kit";
import { is } from "./graphs";

test("r14-h-turns", async () => {
  /* A run counted in turns, one reading each: night 1, week 2, lap 3. The readings go along it in order, with the averages the write-up compares. */
  const run = (x: string, y: string, v: number[]): Rows => [[x, y], ...v.map((q, i) => [i + 1, q])];
  const near = [0.2, -0.3, 0.1, 0.3, -0.2, -0.1];
  const about = (n: number, m: number, dp = 1) => Array.from({ length: n }, (_, i) => Number((m + near[i % 6]!).toFixed(dp)));

  const needs: [string, Rows, string, string, string[]][] = [
    [
      "weeks",
      run("Week", "Litres of milk", [...about(6, 21), ...about(6, 27.5)]),
      "# Feeding the herd more\n\nThe cows were given richer feed from week 7. Milk averaged 21.0 litres in weeks 1 to 6 and 27.5 litres in weeks 7 to 12.",
      "Milk rose from 21.0 to 27.5 litres on the richer feed",
      ["21.0", "27.5", "One dot a week"],
    ],
    [
      "laps",
      run("Lap no.", "Lap time (s)", [...about(6, 94), ...about(6, 97.2), ...about(6, 91.1)]),
      "# Tyres over a race\n\nI changed tyres after lap 12. Lap time averaged 94.0 s over the first six laps, 97.2 s on laps 7 to 12 and 91.1 s over the last six laps.",
      "Fresh tyres took lap time from 97.2 to 91.1 s",
      ["94.0", "97.2", "91.1", "One dot a lap"],
    ],
    [
      "shifts",
      run("shift", "Broken plates", [9, 11, 10, 10, 9, 11, 10, 4, 3, 5, 4, 4, 4, 4]),
      "# Rubber mats by the sink\n\nBroken plates averaged 10 a shift on shifts 1 to 7. Mats went down and broken plates averaged 4 from shift 8.",
      "Broken plates fell from 10 to 4 a shift with mats",
      ["10", "One dot a shift"],
    ],
    [
      "days",
      run("Day", "Sleep (hours)", [...about(7, 6.1), ...about(9, 7.4)]),
      "# No screens after nine\n\nMy sleep averaged 6.1 hours until day 7 and 7.5 hours over days 8 to 13, once the phone stayed downstairs.",
      "Sleep went from 6.1 to 7.4 hours without a phone",
      ["6.1", "One dot a day"],
    ],
  ];
  for (const [what, rows, report, title, words] of needs) {
    const m = await material(`${what}.csv`, rows, report),
      o = m.tables.flatMap((t) => formOf("curve")!.offers(t, m));
    is(`${what}: is offered along its turns`, !!o[0]?.set?.turn, JSON.stringify(o));
    const g = drawn("curve", m, { title });
    is(`${what}: is drawn`, !!g);
    if (!g) continue;
    const w = seen(g);
    for (const q of words) is(`${what}: says ${q}`, w.includes(q), w);
    is(`${what}: never says 'at ${what}'`, !/undefined|NaN/.test(w));
    keeps(what, g);
    void read;
  }

  /* Numbers that only say which one, or that are asked of now and then. */
  const leaves: [string, Rows, string][] = [
    [
      "patients",
      run("Patient", "Pulse", about(20, 70)),
      "# Resting pulse\n\nPulse averaged 70.0 over patients 1 to 10 and 70.0 over patients 11 to 20.",
    ],
    ["plots", run("Plot no", "Yield (kg)", about(16, 5)), "# Yield by plot\n\nYield averaged 5.0 kg on plots 1 to 8."],
    [
      "looked now and then",
      [["Week", "Weight (kg)"], ...[1, 4, 8, 12, 16, 20, 26, 32, 38, 44, 48, 52].map((w, i) => [w, 80 - i])],
      "# A year of weight\n\nWeight averaged 79.0 kg in weeks 1 to 8.",
    ],
    [
      "two people a week",
      [["Week", "Name", "Runs"], ...Array.from({ length: 24 }, (_, i) => [Math.floor(i / 2) + 1, i % 2 ? "Ade" : "Bo", 10 + (i % 5)])],
      "# Runs\n\nRuns averaged 12 in weeks 1 to 6.",
    ],
    [
      "no stretch told",
      run(
        "Day",
        "Steps",
        about(14, 80, 0).map((v) => v * 100),
      ),
      "# Steps\n\nI counted steps for two weeks and most days looked alike.",
    ],
  ];
  for (const [what, rows, report] of leaves) {
    const m = await material(`${what}.csv`, rows, report),
      o = m.tables.flatMap((t) => formOf("curve")!.offers(t, m));
    is(`${what}: is no run of turns`, !o.some((q) => q.set?.turn), JSON.stringify(o));
  }

  /* An answer that names a picture nobody offered still gets the run, in order, under its own title. */
  const lost = { kind: "picture", finding: "", file: { table: "T1", form: "O1", x: "", y: [], by: "" }, rows: [], title: "" };
  for (const [x, y] of [
    ["Day", "Steps"],
    ["Session", "Weight lifted (kg)"],
    ["visit", "score"],
    ["Month", "Rent paid (£)"],
  ] as const) {
    const v = about(16, 60, 0).map((q, i) => q + i),
      d = await whole(`${x}.csv`, run(x, y, v), `# ${y}\n\nI wrote ${y.toLowerCase()} down every ${x.toLowerCase()}.`, lost);
    is(
      `${x}: an answer for a picture that isn't there draws the run`,
      d.every?.recipe.form === "time" && d.show === "every",
      d.show,
      d.every?.recipe.form,
    );
  }
  for (const [x, y] of [
    ["Patient", "Pulse"],
    ["Sample", "pH"],
    ["Plot", "Yield (kg)"],
    ["Order no", "Cost (£)"],
  ] as const) {
    const d = await whole(`${x}.csv`, run(x, y, about(16, 60, 0)), `# ${y}\n\nI wrote ${y.toLowerCase()} down.`, lost);
    is(`${x}: which one it was is no order to run a line along`, d.every?.recipe.form !== "time", d.show);
  }
});
