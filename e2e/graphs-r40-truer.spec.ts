import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { together } from "../components/graphs/draw/asked/line-ends";
import { spanOf } from "../components/graphs/draw/asked/lines";
import { inPlace, leadOf, marksOf, said, steps } from "../components/graphs/draw/asked/marks";
import { placesSaid, rowsSaid } from "../components/graphs/draw/asked/pointed";
import { read } from "../lib/graphs/forms/all";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 40, where the new drawing rules said more than was so: a reading rounded onto the limit it fell short of, three groups of customers drawn as one average with its
 * range, seven singers spread along the scale, "First class" told as what came later. Each has its opposite beside it. Every project here is made up.
 */
test("round 40, where the new drawing rules said more than was so", async () => {
  type Got = ReturnType<typeof ask>;
  type Plan = Parameters<typeof ask>[1];
  const G = (r: Got) => read(r.g!),
    printed = (r: Got): string =>
      r.g
        ? marksOf(G(r))
            .map((m) => said(G(r), m, true))
            .join(" ")
        : r.cant,
    words = (r: Got, w = 720): string[] =>
      r.g
        ? [...layout(r.g, w, { id: "t" }).svg.matchAll(/<text[^>]*>(.*?)<\/text>/g)].map((m) =>
            m[1]!
              .replace(/<[^>]+>/g, "")
              .replace(/\u00a0/g, " ")
              .trim(),
          )
        : [r.cant],
    dark = (r: Got) => (r.g ? steps(G(r))[leadOf(G(r))] : r.cant);

  /* How many decimals. */
  {
    const pads = await wrote(
        "# Which brake pads pass?\n\nThe rule is at least 5 mm of pad. The front left pad was 4.96 mm, the front right 8 mm, the rear left 12 mm and the rear right 7 mm. In short, about 5, 8, 12 and 7 mm.",
      ),
      r = ask(pads, {
        kind: "dots",
        title: "One pad is thinner than the 5 mm rule",
        measure: "Thickness of each pad, mm",
        rows: [
          ["Front left", "4.96"],
          ["Front right", "8"],
          ["Rear left", "12"],
          ["Rear right", "7"],
        ],
        strong: ["Front left"],
        limit: { low: "5", high: "5", name: "Rule: 5 mm", on: "values" },
      });
    is("4.96 under a rule of 5 is never printed as 5", printed(r) === "4.96 8 12 7", printed(r));
    const skis = await wrote(
        "# Does waxing make skis quicker?\n\nAna took 16.8 seconds unwaxed and 15.24 seconds waxed, 1.56 seconds less. Ben took 18.45 seconds unwaxed and 17.9 seconds waxed.",
      ),
      runs = (title: string): Got =>
        ask(skis, {
          kind: "pairs",
          title,
          measure: "Time down the slope, seconds",
          across: ["Unwaxed", "Waxed"],
          rows: [
            ["Ana", "16.8", "15.24"],
            ["Ben", "18.45", "17.9"],
          ],
          strong: ["Ana"],
        });
    is(
      "a gap of 1.56 stands between numbers that make 1.56",
      printed(runs("Wax took 1.56 seconds off Ana's run")) === "16.8 15.24 18.45 17.9",
      printed(runs("Wax took 1.56 seconds off Ana's run")),
    );
    is(
      "and 18.45, which rounds either way, stays as it is written",
      !/18\.4\b/.test(printed(runs("Waxed skis were quicker for both"))),
      printed(runs("Waxed skis were quicker for both")),
    );
    const pools = ask(
      await wrote(
        "# How salty are the rock pools?\n\nThe lowest pool had 34 g of salt per litre, the middle pool 36.7 g and the top pool 41.25 g per litre.",
      ),
      {
        kind: "dots",
        title: "The top pool was the saltiest",
        measure: "Salt in each pool, g per litre",
        rows: [
          ["Lowest", "34"],
          ["Middle", "36.7"],
          ["Top", "41.25"],
        ],
        strong: ["Top"],
      },
    );
    is("34 isn't 34.00: nobody weighed it so finely", printed(pools) === "34 36.7 41.25", printed(pools));
    const bees = ask(
      await wrote(
        "# Do bees like blue?\n\nOn the blue dish I counted 6.25 bees an hour at noon and 2.6 at dusk. On the white dish 3.15 at noon and 2.05 at dusk.",
      ),
      {
        kind: "sides",
        title: "Blue had more bees an hour",
        measure: "Bees an hour",
        across: ["Noon", "Dusk"],
        rows: [
          ["Blue", "6.25", "2.6"],
          ["White", "3.15", "2.05"],
        ],
        strong: ["Blue"],
      },
    );
    is("one missing nought is still written", printed(bees) === "6.25 2.60 3.15 2.05", printed(bees));
  }
  {
    const late = (blue: number[]) =>
      withFile(
        "bus.csv",
        [
          ["route", "late"],
          ...blue.map((v): (string | number)[] => ["Blue", v]),
          ...[2, 4, 5, 6, 7, 7, 8, 9, 3, 5, 6].map((v): (string | number)[] => ["Red", v]),
        ],
        "# Which bus is late?\n\nI timed two routes. The red route was later on a typical trip.",
      );
    const plan: Plan = {
        kind: "dots",
        title: "Red buses ran later on a typical trip",
        measure: "Minutes late: median for each route",
        strong: ["Red"],
        file: { table: "bus.csv", y: ["late"], x: "route", how: "median", rowIs: "trip" },
      },
      whole = ask(await late([1, 2, 2, 3, 4, 5, 3]), plan),
      half = ask(await late([1, 2, 2, 3, 4, 5]), plan);
    is("medians of 3 and 6 minutes are 3 and 6", printed(whole) === "3 6", printed(whole));
    is("and one of 2.5 keeps its half", /^2\.50? 6\.00?$/.test(printed(half)), printed(half));
  }

  /* An average with its range, and three things. */
  {
    const three = async (names: [string, string, string], strong: string) =>
        ask(
          await withFile(
            "three.csv",
            [
              ["name", "week", "amount"],
              ...names.flatMap((n, k) => [1, 2, 3, 4, 5, 6].map((t): (string | number)[] => [n, t, 10 + k * 25 + t * (k + 1)])),
            ],
            "# What rose?\n\nI wrote three numbers down each week for six weeks, and all of them rose.",
          ),
          {
            kind: "lines",
            title: "The numbers rose over six weeks",
            measure: "Amount",
            acrossName: "Week",
            strong: strong ? [strong] : [],
            file: { table: "three.csv", y: ["amount"], x: "week", by: "name", how: "each", rowIs: "week" },
          },
        ),
      span = async (...a: Parameters<typeof three>): Promise<boolean> => {
        const r = await three(...a);
        is(`${a[0].join(", ")}: drawn`, !!r.g, r.cant);
        return !!r.g && !!spanOf(G(r));
      };
    is(
      "low value, average and high value customers are three lines",
      !(await span(["Low value customers", "Average customers", "High value customers"], "")),
    );
    is("so are a low, a middle and a high shelf", !(await span(["Low", "Middle", "High"], "")));
    is("and a low, an average and a high group", !(await span(["Low", "Average", "High"], "")));
    is("a low, a mean and a high are one", await span(["Low", "Mean", "High"], ""));
    is(
      "so are the limits of an estimate, with the percentage they are for",
      await span(["Lower 95% limit", "Estimate", "Upper 95% limit"], "Estimate"),
    );
    is("a highest that the finding is about stays a line of its own", !(await span(["Lowest", "Average", "Highest"], "Highest")));
  }

  /* Which side is dark, and what came after what. */
  {
    const fruit = await wrote(
        "# Is loose fruit cheaper?\n\nPre-packed apples cost 2.40 pounds a kilo and loose ones 1.90. Pre-packed pears cost 2.90 pounds a kilo and loose ones 2.10.",
      ),
      r = ask(fruit, {
        kind: "sides",
        title: "Pre-packed fruit costs more than loose fruit",
        measure: "Price, pounds a kilo",
        across: ["Pre-packed", "Loose"],
        rows: [
          ["Apples", "2.40", "1.90"],
          ["Pears", "2.90", "2.10"],
        ],
        strong: ["Pears"],
      });
    is("\u201cPre-packed\u201d is no before", dark(r) === "Pre-packed", dark(r));
    const quiz = ask(
      await wrote(
        "# Did the talk help?\n\nThe morning class scored 11 on the pre-test and 16 on the post-test. The evening class scored 12 and then 15.",
      ),
      {
        kind: "sides",
        title: "Scores rose from the pre-test in both classes",
        measure: "Average score",
        across: ["Pre-test", "Post-test"],
        rows: [
          ["Morning", "11", "16"],
          ["Evening", "12", "15"],
        ],
        strong: ["Morning"],
      },
    );
    is("a pre-test is one", dark(quiz) === "Post-test", dark(quiz));
    const pubs = ask(
      await wrote("# Which pub is louder?\n\nOn Friday The Fox was 81 dB and Moon Boat 88 dB. On Sunday The Fox was 62 dB and Moon Boat 71 dB."),
      {
        kind: "sides",
        title: "The louder night was Friday",
        measure: "Sound level, dB",
        across: ["The Fox", "Moon Boat"],
        rows: [
          ["Friday", "81", "88"],
          ["Sunday", "62", "71"],
        ],
        strong: ["Friday"],
      },
    );
    is("a title's \u201cThe\u201d isn't The Fox", dark(pubs) === "Moon Boat", dark(pubs));
    const coast = async (a: string, b: string, title: string) =>
        ask(
          await wrote(`# Which is louder?\n\nOn the coast line ${a} was 66 dB and ${b} 58 dB, 8 dB apart. In town ${a} was 70 dB and ${b} 61 dB.`),
          {
            kind: "pairs",
            title,
            measure: "Sound level, dB",
            across: [a, b],
            rows: [
              ["Coast", "66", "58"],
              ["Town", "70", "61"],
            ],
            strong: ["Coast"],
          },
        ),
      gap = (r: Got) =>
        r.g
          ? rowsSaid(G(r))
              .map((q) => `${q.big} ${q.text}`)
              .join()
          : r.cant;
    is(
      "second class and first class are 8 dB apart",
      gap(await coast("Second class", "First class", "On the coast they were 8 dB apart")) === "8 dB apart",
      gap(await coast("Second class", "First class", "On the coast they were 8 dB apart")),
    );
    is(
      "a before and an after are 8 dB lower",
      gap(await coast("Before", "After", "On the coast it fell by 8 dB")) === "8 dB lower",
      gap(await coast("Before", "After", "On the coast it fell by 8 dB")),
    );
  }

  /* Whose order is their place. */
  {
    const tales = async (oneIs: string) => {
      const r = ask(await wrote("# What was asked for again?\n\nOf 30 children 9 chose the first, 21 the second and 5 the third."), {
        kind: "dots",
        title: "Most children chose the second",
        measure: "Children who chose it",
        rows: [
          ["Fox", "9"],
          ["Moon", "21"],
          ["Well", "5"],
        ],
        strong: ["Moon"],
        oneIs,
      });
      return !!r.g && inPlace(G(r));
    };
    is("a storey has its place in the house", await tales("storey"));
    is("a story and an act at a festival go by size", !(await tales("story")) && !(await tales("act")));
  }

  /* Lengths of time that are places along the bottom. */
  {
    const line = async (title: string) => {
        const r = ask(
          await withFile(
            "shoot.csv",
            [["day", "cm"], ...[2, 5, 9, 14, 18, 21, 22, 25, 29].map((v, i): (string | number)[] => [i + 1, v])],
            "# How fast does a shoot grow?\n\nKept in the dark for 4 days, the shoot stood 14 cm tall. By day 9 it was 29 cm.",
          ),
          {
            kind: "lines",
            title,
            measure: "Height, cm",
            acrossName: "Day",
            file: { table: "shoot.csv", y: ["cm"], x: "day", how: "each", rowIs: "day" },
          },
        );
        return { r, at: r.g ? placesSaid(G(r), title).length : -1 };
      },
      stood = await line("Kept in the dark for 4 days, the shoot stood 14 cm tall"),
      grew = await line("The shoot grew fast for 4 days"),
      usual = await line("At the usual 4 days the shoot stood 14 cm tall"),
      near = await line("The shoot took 14 cm of string, not the usual 4 days");
    is(
      "\u201cfor 4 days\u201d is a place where the title's 14 cm stands there",
      stood.at === 1 && words(stood.r).includes("14 cm"),
      words(stood.r).join(" | "),
    );
    is("and a length of time where it doesn't", grew.at === 0, grew.at);
    is("\u201cat the usual 4 days\u201d is a place", usual.at === 1 && words(usual.r).includes("14 cm"), words(usual.r).join(" | "));
    is("\u201cnot the usual 4 days\u201d is none", near.at < 1, near.at);
  }

  /* Dots at one place. */
  {
    const choir = async (three: number) => {
        const at: [number, number][] = [
          [1, 9],
          ...Array.from({ length: three }, (): [number, number] => [3, 6]),
          [4, 5],
          [5, 4],
          [6, 2],
          [6, 3],
          [7, 1],
        ];
        return ask(
          await withFile(
            "choir.csv",
            [["singer", "rehearsals", "mistakes"], ...at.map((p, i): (string | number)[] => [`S${i + 1}`, ...p])],
            "# Do rehearsals cut mistakes?\n\nSingers with more rehearsals made fewer mistakes.",
          ),
          {
            kind: "cloud",
            title: "Singers with more rehearsals made fewer mistakes",
            measure: "Mistakes in the concert",
            acrossName: "Rehearsals",
            oneIs: "singer",
            file: { table: "choir.csv", y: ["mistakes"], x: "rehearsals", how: "each", rowIs: "singer" },
          },
        );
      },
      seven = await choir(7),
      two = await choir(2),
      reach = (r: Got, w: number): number => {
        const { hits } = layout(r.g!, w, { id: "t" }),
          own = hits.x.filter((_, i) => i > 0 && Math.abs(hits.y[i]! - hits.y[1]!) < 1);
        return Math.max(...own) - Math.min(...own);
      };
    for (const w of [720, 340]) {
      is(
        `seven singers with 3 rehearsals stand at 3, and \u00d77 says how many, at ${w}`,
        !!seven.g && reach(seven, w) < 1 && words(seven, w).includes("\u00d77"),
        words(seven, w).join(" | "),
      );
      is(
        `two stand side by side at ${w}`,
        !!two.g && reach(two, w) > 5 && reach(two, w) < 12 && !words(two, w).some((t) => t.startsWith("\u00d7")),
        words(two, w).join(" | "),
      );
    }
  }

  is(
    "\u201cUnder 5\u201d and \u201cUnder 18\u201d keep both their words",
    together(["Under 5", "Under 18"]) === "Under 5 and Under 18",
    together(["Under 5", "Under 18"]),
  );
});
