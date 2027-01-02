import { test } from "@playwright/test";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 40, answers and events: a blank is nobody's answer unless the write-up counts it, a code that the plan names isn't a stranger among worded answers, and the one
 * column that names every dated event names them. Every project here is made up.
 */
test("round 40, answers and events", async () => {
  /* Forty walkers were asked two things about a path; two wrote "n/a" under the second. */
  {
    const rows = Array.from({ length: 40 }, (_, i) => [i + 1, i % 5 < 3 ? 1 : 4, i === 6 ? "n/a" : i === 21 ? "n/a" : i % 8 < 3 ? 2 : 5]),
      draw = async (text: string) => {
        const m = await withFile("path.csv", [["walker", "Q1", "Q2"], ...rows], `# The path\n\n${text}`);
        return ask(m, {
          kind: "shares",
          title: "Fewer walkers felt safe after dark",
          measure: "Share who agreed, %",
          oneIs: "question",
          file: {
            table: "path.csv",
            y: ["Q1", "Q2"],
            how: "share",
            values: ["1", "2"],
            called: [
              { value: "Q1", name: "Safe by day" },
              { value: "Q2", name: "Safe after dark" },
            ],
          },
        });
      },
      asked = await draw("I asked 40 walkers coming off the path."),
      all = await draw("Shares are out of all 40 walkers, those who wrote n/a included.");
    is(
      "the number asked is no number of answers",
      /of 38/.test(asked.words) && /24 of 40/.test(asked.words),
      asked.cant || asked.words.slice(0, 300),
    );
    is(
      "unless the write-up gives its shares out of everybody",
      /of 40 39%|15 of 40/.test(all.words) && !/of 38/.test(all.words),
      all.cant || all.words.slice(0, 300),
    );
  }
  /* Beds of beans under three kinds of cover, kept as codes. */
  {
    const rows = Array.from({ length: 24 }, (_, i) => [`B${i + 1}`, (i % 3) + 1, 20 + (i % 3) * 6 + (i % 4)]),
      m = await withFile("beans.csv", [["bed", "cov", "height_cm"], ...rows], "# Beans\n\nBeans grew tallest under fleece."),
      beans = (called: { value: string; name: string }[], strong: string[]) =>
        ask(m, {
          kind: "dots",
          title: "Beans grew tallest under fleece",
          measure: "Height, cm",
          oneIs: "bed",
          strong,
          file: { table: "beans.csv", y: "height_cm", by: "cov", how: "average", called },
        }),
      two = beans(
        [
          { value: "1", name: "Bare soil" },
          { value: "2", name: "Straw" },
          { value: "3", name: "Fleece, 3 layers" },
        ],
        ["Fleece, 3 layers"],
      );
    is("codes that the plan names one by one are drawn by those names", /Bare soil/.test(two.words) && /Fleece, 3 layers/.test(two.words), two.cant);
    // A file that answers in words, and holds a 9 beside them.
    const mixed = await withFile(
        "sleep.csv",
        [["who", "slept", "hours"], ...Array.from({ length: 30 }, (_, i) => [i + 1, i % 10 === 9 ? "9" : i % 2 ? "Badly" : "Well", 5 + (i % 4)])],
        "# Sleep\n\nPeople who slept well slept longer.",
      ),
      slept = ask(mixed, {
        kind: "dots",
        title: "Good sleepers slept longer",
        measure: "Hours slept",
        oneIs: "person",
        file: { table: "sleep.csv", y: "hours", by: "slept", how: "average" },
      });
    is("a 9 among answers in words is still asked about", /holds 9 among its worded answers/.test(slept.cant), slept.cant);
  }
  /* A log of what happened to a hall roof. */
  {
    const what = ["Slates slip", "Rain comes in", "Hall shuts", "Quote for the roof", "Raffle night", "Work begins", "Hall opens"],
      log = (more: (i: number) => string) => [
        ["when", "event", "source", "extra"],
        ...what.map((w, i) => [`${String(3 + i * 3).padStart(2, "0")}/0${i + 2}/2024`, w, i % 2 ? "minutes" : "newsletter", more(i)]),
      ],
      draw = async (more: (i: number) => string) =>
        ask(await withFile("roof.csv", log(more), "# The roof\n\nThe hall shut in April 2024 and opened again in August."), {
          kind: "dates",
          title: "The hall was shut from April to August",
          measure: "Dated events",
          file: { table: "roof.csv", x: "when", how: "count", step: "month" },
        }),
      one = await draw((i) => (i === 2 ? "after the storm" : "")),
      two = await draw((i) => `told by neighbour ${"abcdefg"[i]}${"abcdefg"[i]}${"abcdefg"[i]}`);
    is("the one column with its own words on every row names the events", /Slates slip/.test(one.words) && /Work begins/.test(one.words), one.cant);
    is("each on its own day", /12 Apr/.test(one.words) || /9 Apr/.test(one.words), one.words.slice(0, 300));
    is("with two such columns the plan is asked which", /names each event/.test(two.cant), two.cant || "drawn");
  }
});
