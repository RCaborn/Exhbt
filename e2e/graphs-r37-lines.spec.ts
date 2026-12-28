import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { marksOf, names, steps } from "../components/graphs/draw/asked/marks";
import { read } from "../lib/graphs/forms/all";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 37, what a line joins and says: each line of two times is one thing, a line breaks where nobody counted, a number of an average points at its own level line, and a unit
 * that the scale's name says isn't said again at every step. Every project here is made up.
 */
test("round 37, what a line joins and says", async () => {
  type Got = ReturnType<typeof ask>;
  const refused = (r: Got): string => (r.g ? `drawn: ${r.words.slice(0, 220)}` : r.cant),
    rows = (r: Got): string[] => (r.g ? names(read(r.g)) : []),
    ends = (r: Got): string[] => (r.g ? steps(read(r.g)) : []),
    texts = (r: Got, w: number): string[] =>
      [...layout(r.g!, w, { id: "t" }).svg.matchAll(/<text[^>]*>(.*?)<\/text>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, "").trim()),
    same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));

  /* Noise in two halls of a leisure centre, before and after panels went up. */
  const HALLS: (string | number)[][] = [["hall", "time", "noise"]];
  for (const [hall, time, mid] of [
    ["Pool", "Before", 78],
    ["Pool", "After", 70],
    ["Gym", "Before", 74],
    ["Gym", "After", 73],
  ] as const)
    for (let i = 0; i < 6; i++) HALLS.push([hall, time, mid + (i % 2 ? 0.5 : -0.5) * (1 + (i >> 1))]);
  {
    const m = await withFile(
        "halls.csv",
        HALLS,
        "# Do ceiling panels make a leisure centre quieter?\n\nI took 24 readings. In the pool the noise fell from 78 dB to 70 dB. In the gym it hardly changed, 74 dB before and 73 dB after.",
      ),
      PLAN = (x: string, by: string) => ({
        kind: "pairs" as const,
        title: "Panels made the pool 8 dB quieter",
        finding: "In the pool the noise fell from 78 dB to 70 dB.",
        measure: "Average noise, dB",
        strong: ["Pool"],
        oneIs: "hall",
        file: { table: "halls.csv", y: ["noise"], x, by, how: "average" as const, rowIs: "reading" },
      }),
      right = ask(m, PLAN("time", "hall")),
      crossed = ask(m, PLAN("hall", "time"));
    is("each line is one hall, from before to after", same(rows(right), ["Pool", "Gym"]) && same(ends(right), ["Before", "After"]), refused(right));
    is(
      "asked for with the two times as its rows, it is the same picture",
      same(rows(crossed), ["Pool", "Gym"]) && same(ends(crossed), ["Before", "After"]),
      refused(crossed),
    );
    // With one reading for each hall and time the lines are all there is, and what a line is has to be true.
    const four = ask(
      await withFile(
        "halls.csv",
        [
          ["hall", "time", "noise"],
          ["Pool", "Before", 78],
          ["Pool", "After", 70],
          ["Gym", "Before", 74],
          ["Gym", "After", 73],
        ],
        "# Do ceiling panels make a leisure centre quieter?\n\nIn the pool the noise fell from 78 dB to 70 dB. In the gym it hardly changed, 74 dB before and 73 dB after.",
      ),
      {
        ...PLAN("hall", "time"),
        measure: "Noise, dB",
        file: { ...PLAN("hall", "time").file, how: "each" as const },
      },
    );
    is("and each line is a hall, by its name", !/each line is one/i.test(four.words) && same(rows(four), ["Pool", "Gym"]), refused(four));
    // Two kinds of day are no times. Where the title sets one hall against the other, the halls stay the ends of the lines.
    const days = HALLS.map((r, i) => (i ? [r[0]!, r[1] === "Before" ? "Weekday" : "Weekend", r[2]!] : ["hall", "day", "noise"])),
      d = ask(
        await withFile(
          "halls.csv",
          days,
          "# Which hall is louder?\n\nI took 24 readings. At weekends the pool was at 70 dB and on weekdays at 78 dB. The gym was at 74 and 73 dB.",
        ),
        {
          ...PLAN("hall", "day"),
          title: "The pool was 4 dB louder than the gym on weekdays",
          finding: "On weekdays the pool was at 78 dB and the gym at 74 dB.",
          strong: [],
          oneIs: "",
        },
      );
    is("two halls as the ends of the lines stay so where the rows are no times", !d.g || same(ends(d), ["Pool", "Gym"]), refused(d));
  }

  /* Letters to a paper, counted year by year, with two years whose pages are lost. */
  {
    const L: Record<number, string> = { 1911: "41", 1912: "48", 1913: "", 1914: "77", 1915: "63", 1916: "", 1917: "52", 1918: "80" },
      T =
        "# Letters about the harbour, 1911 to 1918\n\nI counted the letters in eight years of one paper. They rose from 41 in 1911 to 80 in 1918. The pages of 1913 and 1916 are missing.",
      m = await withFile("letters.csv", [["year", "letters"], ...Object.entries(L)], T),
      P = (leaveOut: { column: string; values: string[] }[], kind: "lines" | "dots" = "lines") => ({
        kind,
        title: "Letters about the harbour rose from 41 to 80",
        finding: "They rose from 41 in 1911 to 80 in 1918.",
        measure: "Letters printed in the year",
        acrossName: "Year",
        file: { table: "letters.csv", y: ["letters"], x: "year", how: "each" as const, rowIs: "year", leaveOut },
        oneIs: "year",
      }),
      gaps = (r: Got): number[] => (r.g ? marksOf(read(r.g)).flatMap((q) => (q.v === null && q.at !== null ? [q.at!] : [])) : []),
      plain = ask(m, P([])),
      left = ask(m, P([{ column: "letters", values: [""] }]));
    is("a year without its pages is a break in the line", gaps(plain).length === 2, gaps(plain).join() || refused(plain));
    is("also where the plan leaves the empty years out", gaps(left).length === 2, gaps(left).join() || refused(left));
    if (left.g) {
      const d = [...layout(left.g, 720, { id: "gap" }).svg.matchAll(/<path[^>]* d="([^"]+)"/g)].map((q) => q[1]!),
        moves = Math.max(...d.map((q) => (q.match(/M/g) ?? []).length));
      is("and the drawing lifts its pen there", moves >= 2 || d.length >= 3, d.map((q) => q.slice(0, 60)).join(" | "));
    }
    // A year that somebody counted and left out for a reason is not on the line at all, and is told.
    const one = ask(m, P([{ column: "year", values: ["1914"] }]));
    is("a year with a count can still be left out", !!one.g && !one.v.includes(77), refused(one));
    is("and is told", /1914|left out/i.test(one.words), one.words.slice(0, 260));
  }

  /* A lift's two speeds: a level line for the average of each half, and the number of each at its own line. */
  {
    const T: (string | number)[][] = [["minute", "temp"]],
      A = [21.2, 20.8, 21.4, 20.6, 21.3, 20.7, 21.1, 20.9, 21.2, 20.8],
      B = [26.6, 25.2, 27.4, 24.8, 26.9, 25.3, 27.8, 24.6, 28.4, 23.0];
    [...A, ...B].forEach((v, i) => T.push([i + 1, v]));
    const m = await withFile(
        "oven.csv",
        T,
        "# A small oven with its fan off and on\n\nI read the oven for 20 minutes. It averaged 21.0 °C from minute 1 to 10 and 26.0 °C from minute 11 to 20, once the fan was off.",
      ),
      r = ask(m, {
        kind: "lines",
        title: "The room averaged 21.0 °C, then 26.0 °C with the fan off",
        finding: "It averaged 21.0 °C from minute 1 to 10 and 26.0 °C from minute 11 to 20.",
        measure: "Temperature, °C",
        acrossName: "Minute",
        file: { table: "oven.csv", y: ["temp"], x: "minute", how: "each", rowIs: "minute" },
        oneIs: "minute",
      });
    is(
      "two averages, each over its own ten minutes",
      !!r.g && Array.isArray(r.g.recipe.set?.midIs) && (r.g.recipe.set!.midIs as number[]).length === 2,
      refused(r),
    );
    if (r.g) {
      const { svg } = layout(r.g, 720, { id: "lv" }),
        num = (s: string, k: string) => Number(new RegExp(` ${k}="(-?[\\d.]+)"`).exec(s)?.[1] ?? NaN),
        // The 23.0 that the line ends on is far from the 26.0 that is its average: 26.0 stands at the height of the level line, or a pointer goes there.
        said = [...svg.matchAll(/<text([^>]*)>(.*?)<\/text>/g)].map((q) => ({ y: num(q[1]!, "y"), t: q[2]!.replace(/<[^>]+>/g, "") })),
        at26 = said.find((q) => /^26\.0/.test(q.t)),
        level = [...svg.matchAll(/<(?:line|path)([^>]*)>/g)]
          .map((q) => q[1]!)
          .flatMap((a) => {
            const p = /d="M\s*(-?[\d.]+)[ ,](-?[\d.]+)\s*(?:H\s*(-?[\d.]+)|L\s*(-?[\d.]+)[ ,](-?[\d.]+))\s*"/.exec(a);
            if (p)
              return p[3] || Math.abs(Number(p[2]) - Number(p[5])) < 0.2
                ? [{ y: Number(p[2]), w: Math.abs(Number(p[3] ?? p[4]) - Number(p[1])) }]
                : [];
            const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((k) => num(a, k));
            return Math.abs(y1! - y2!) < 0.2 ? [{ y: y1!, w: Math.abs(x2! - x1!) }] : [];
          }),
        last = marksOf(read(r.g)).at(-1)!.v!;
      is("the line itself ends at 23.0", last === 23, String(last));
      is("26.0 is on the page", !!at26, said.map((q) => q.t).join(" | "));
      const near = at26 ? Math.min(...level.filter((l) => l.w > 60).map((l) => Math.abs(l.y - at26.y))) : NaN;
      is("and stands at its level line, not at the reading the line ends on", near < 30, `${near}, ${JSON.stringify(level.slice(0, 8))}`);
    }
  }

  /* A unit that the scale's own name says. */
  {
    const m = await wrote(
        "# How far does a lamp light a desk?\n\nI measured one lamp. At 30 cm it gave 940 lux, at 45 cm 410 lux, at 60 cm 218 lux and at 75 cm 130 lux.",
      ),
      L = (across: string[], acrossName: string) =>
        ask(m, {
          kind: "lines",
          title: "Light fell from 940 lux to 130 lux as the lamp moved away",
          finding: "At 30 cm it gave 940 lux and at 75 cm 130 lux.",
          measure: "Light on the desk, lux",
          across,
          acrossName,
          rows: [["Lamp", "940", "410", "218", "130"]],
          oneIs: "lamp",
        }),
      CM = ["30 cm", "45 cm", "60 cm", "75 cm"],
      shown = (r: Got) =>
        texts(r, 360)
          .map((t) => t.replace(/\u00a0/g, " "))
          .filter((t) => /^(?:30|45|60|75)(?: cm)?$/.test(t)),
      once = L(CM, "Distance from the lamp, cm"),
      each = L(CM, "Distance from the lamp");
    is(
      "the scale's name says cm, and its steps are numbers",
      same(shown(once), ["30", "45", "60", "75"]),
      `${shown(once).join(" | ")} ${refused(once).slice(0, 120)}`,
    );
    is(
      "without the unit in the name every step keeps its own",
      shown(each).length > 1 && shown(each).every((t) => /cm$/.test(t)),
      shown(each).join(" | "),
    );
    const pressed = once.g ? JSON.stringify(layout(once.g, 360, { id: "p" }).hits.read(0)) : "";
    is("a reader who presses a mark still reads 30 cm", /30\s?cm/.test(pressed.replace(/\u00a0/g, " ")), pressed);
    // Two units along one scale are both needed.
    const two = L(["30 cm", "45 cm", "60 cm", "0.75 m"], "Distance from the lamp, cm");
    is(
      "steps in two units keep them",
      !two.g || texts(two, 720).some((t) => /0\.75\s?m/.test(t.replace(/\u00a0/g, " "))),
      refused(two).slice(0, 200),
    );
  }
});
