import { test } from "@playwright/test";
import { is } from "./graphs";
import { ask, type Out, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

test("r42-left-out", async () => {
  /** What a picture goes without is said in view, by the student's own word for it. Every project here is made up. */

  const view = (q: Out): string => q.words.split("How the data was read")[0]!.replace(/\s+/g, " "),
    behind = (q: Out): string => q.words.split("How the data was read")[1] ?? "",
    has = (name: string, q: Out, re: RegExp) => is(name, !!q.g && re.test(view(q)), q.cant || view(q)),
    hasnt = (name: string, q: Out, re: RegExp) => is(name, !!q.g && !re.test(view(q)), q.cant || view(q));

  /* ---------------- things with a name ---------------- */
  const kiln = (last: (string | number)[][] = []): (string | number)[][] => [
      ["Mug", "wall mm", "hours warm"],
      ...Array.from({ length: 14 }, (_, i) => [i + 1, 3 + i * 0.5, 20 + i * 3 + (i % 3)]),
      ...last,
    ],
    cloud = {
      kind: "cloud" as const,
      title: "Thicker mugs kept tea warm for longer",
      measure: "Minutes warm against wall thickness",
      across: ["Wall thickness, mm", "Minutes warm"],
      oneIs: "mug",
    },
    mugs = (leave: string[], text: string, last?: (string | number)[][]) =>
      withFile("mugs.csv", kiln(last), text).then((m) =>
        ask(m, {
          ...cloud,
          file: {
            table: "T1",
            y: "hours warm",
            x: "wall mm",
            how: "each",
            rowIs: "mug",
            leaveOut: leave.length ? [{ column: "Mug", values: leave }] : [],
          },
        }),
      ),
    mugText = "I threw 14 mugs and timed how long tea stayed warm in each. I left out mug 9 because its glaze had cracked.";
  {
    const one = await mugs(["9"], mugText);
    has("one row that has a name goes by it", one, /Mug 9 left out\./);
    is("and the write-up's reason waits behind the press", /its glaze had cracked/.test(behind(one)), behind(one));
    const three = await mugs(["9", "10", "11"], "I threw 14 mugs and timed them. Mugs 9, 10 and 11 were left out.");
    has("several are counted, by the student's own word", three, /3 of 14 mugs left out\./);
    const all = await mugs([], mugText.split(" I left")[0]!);
    hasnt("nothing is said where nothing is left out", all, /left out|not drawn/i);
    const total = await mugs(["AVERAGE"], "I threw 14 mugs and timed them.", [["AVERAGE", 6.25, 40.4]]);
    hasnt("the file's own row of averages is nobody's mug", total, /left out|not drawn/i);
    const both = await mugs(["9", "AVERAGE"], mugText, [["AVERAGE", 6.25, 40.4]]);
    has("and isn't counted beside one that is left out", both, /Mug 9 left out\./);
  }

  /* ---------------- a reading ---------------- */
  {
    const rows = (far: number | string): (string | number)[][] => [
        ["pupil", "walk_mins", "score"],
        ...Array.from({ length: 12 }, (_, i) => [`N${i + 10}`, 5 + i * 2, 30 + ((i * 7) % 11)]),
        ["N40", far, 31],
      ],
      walk = async (leave: AskedLeave) =>
        ask(await withFile("walk.csv", rows(400), "Twelve pupils walked to school, and one typed 400 minutes. I took that answer out."), {
          ...cloud,
          title: "A longer walk made no clear difference to the score",
          measure: "Score against minutes walked",
          across: ["Minutes walked", "Score"],
          oneIs: "pupil",
          file: { table: "T1", y: "score", x: "walk_mins", how: "each", rowIs: "pupil", leaveOut: leave },
        }),
      q = await walk([{ column: "walk_mins", values: ["400"] }]);
    has("one reading is said with its unit", q, /One reading left out: 400 min\./);
    hasnt("and never by a person's code", q, /N40/);
  }
  type AskedLeave = { column: string; values: string[] }[];

  /* ---------------- whole groups, and blanks ---------------- */
  {
    const shop = (blank: number): (string | number)[][] => [
        ["shop", "visit", "wait mins"],
        ...["Hill", "Quay", "Mill", "Park", "Yard"].flatMap((s, i) =>
          [1, 2, 3, 4, 5, 6].map((v) => [s, v, i === 1 && v <= blank ? "" : 4 + i * 2 + (v % 3)]),
        ),
      ],
      shops = async (leave: string[], o: { blank?: number; how?: "average" | "sum" } = {}) =>
        ask(await withFile("shops.csv", shop(o.blank ?? 0), "I timed the wait in five shops on six visits each. The wait was longest at Yard."), {
          title: "The wait was longest at Yard",
          measure: "Wait, minutes",
          file: {
            table: "T1",
            y: "wait mins",
            by: "shop",
            how: o.how ?? "average",
            rowIs: "visit",
            leaveOut: leave.length ? [{ column: "shop", values: leave }] : [],
          },
        });
    has("whole groups go by their names", await shops(["Hill", "Park"]), /Not drawn: Hill and Park\./);
    hasnt("and no row of theirs is counted as well", await shops(["Hill", "Park"]), /12 of/);
    has("a blank that an average passes over is said", await shops([], { blank: 2 }), /2 of 30 \w+ left out/);
    hasnt("an average with every reading says nothing", await shops([]), /left out|not drawn/i);
  }
  {
    // 9 is no answer in one of three questions: the answer goes, and the walker stays.
    const said = (nines: number): (string | number)[][] => [
        ["walker", "path", "signs", "gates"],
        ...Array.from({ length: 20 }, (_, i) => [
          i + 1,
          i % 3 ? "agree" : "disagree",
          i < nines ? 9 : i % 2 ? "agree" : "disagree",
          i % 5 ? "agree" : "disagree",
        ]),
      ],
      share = async (nines: number) =>
        ask(
          await withFile(
            "walkers.csv",
            said(nines),
            "Twenty walkers answered three questions, and 9 means no answer. Most agreed that the gates were good.",
          ),
          {
            kind: "shares",
            title: "Most walkers agreed that the gates were good",
            measure: "Share who agreed, %",
            file: {
              table: "T1",
              y: ["path", "signs", "gates"],
              how: "share",
              values: ["agree"],
              rowIs: "walker",
              leaveOut: nines ? [{ column: "signs", values: ["9"] }] : [],
            },
          },
        );
    has("a code for no answer in one of several questions leaves out that answer", await share(2), /2 of 60 answers left out/);
    hasnt("and nothing where everybody answered", await share(0), /left out/i);
  }
  {
    // A line of single readings shows its own gap.
    const day = (blank: boolean): (string | number)[][] => [
        ["day", "height cm"],
        ...Array.from({ length: 12 }, (_, i) => [i + 1, blank && i === 5 ? "" : 3 + i * 2 + (i % 2)]),
      ],
      line = async (how: "each" | "average") =>
        ask(await withFile("bean.csv", day(true), "I measured a bean every day for twelve days. It grew from 3 cm to 26 cm."), {
          kind: "lines",
          title: "The bean grew from 3 cm to 26 cm",
          measure: "Height, cm",
          acrossName: "Day",
          file: { table: "T1", y: "height cm", x: "day", how, rowIs: "day" },
        });
    hasnt("a gap in a line of single readings needs no words", await line("each"), /left out/i);
  }

  {
    // Three swatches make one dye's number, and one that went missing leaves the other two.
    const dye = (gap: boolean): (string | number)[][] => [
        ["dye", "cloth", "swatch A", "swatch B", "swatch C"],
        ...["Weld", "Woad", "Onion"].flatMap((d, i) =>
          ["wool", "silk", "linen"].map((c, k) => [d, c, 2 + i, 3 + i, gap && !i && !k ? "" : 2 + i + k]),
        ),
      ],
      fade = async (gap: boolean) =>
        ask(
          await withFile(
            "fade.csv",
            dye(gap),
            "I left three swatches of each dye and cloth in a window. Onion kept its colour best. One swatch of weld on wool was lost.",
          ),
          {
            title: "Onion kept its colour best",
            measure: "Colour kept, 1 to 5, average",
            file: {
              table: "T1",
              y: ["swatch A", "swatch B", "swatch C"],
              by: "dye",
              how: "average",
              rowIs: "cloth",
              leaveOut: gap ? [{ column: "swatch C", values: [""] }] : [],
            },
          },
        );
    has("one of the three readings behind a row's number is one reading", await fade(true), /1 of 27 readings left out/);
    hasnt("and no row is said to be gone", await fade(true), /cloths? left out|of 9 /);
    hasnt("nothing is said where all three are there", await fade(false), /left out/i);
  }
  {
    // "x" is a mark for whatever has no name.
    const plays: (string | number)[][] = [
        ["tune", "minutes"],
        ...["Heron", "Gannet", "x"].flatMap((t, i) => Array.from({ length: 5 + i }, (_, k) => [t, 3 + ((k + i) % 4)])),
      ],
      tunes = async (leave: string) =>
        ask(await withFile("tunes.csv", plays, "I logged 18 plays. Whatever I could not name is marked x and left out."), {
          title: "Heron and Gannet were played",
          measure: "Minutes a play, average",
          file: { table: "T1", y: "minutes", by: "tune", how: "average", rowIs: "play", leaveOut: [{ column: "tune", values: [leave] }] },
        });
    has("rows marked x are counted, and x is no tune", await tunes("x"), /7 of 18 plays left out/);
    const swims = await withFile(
      "swims.csv",
      [
        ["age_group", "minutes"],
        ...["Under 30", "30 and over", "n/s"].flatMap((a, i) => Array.from({ length: 6 }, (_, k) => [a, 20 + i * 3 + (k % 4)])),
      ],
      "I timed 18 swimmers. Those who gave no age are left out.",
    );
    has(
      "a register's n/s is written out",
      ask(swims, {
        title: "Older swimmers took longer",
        measure: "Minutes a mile, average",
        file: { table: "T1", y: "minutes", by: "age_group", how: "average", rowIs: "swimmer", leaveOut: [{ column: "age_group", values: ["n/s"] }] },
      }),
      /Not drawn: age group not stated\./,
    );
    has("a tune with a name goes by it", await tunes("Gannet"), /Not drawn: Gannet\./);
  }

  /* ---------------- rows of the plan's own table that it passed over ---------------- */
  const table = (rows: string[][], text = "I counted what was borrowed.") => withFile("lent.csv", rows, text),
    lent = [
      ["Kind", "Autumn", "Spring"],
      ["Novels", "412", "398"],
      ["Comics", "230", "341"],
      ["Maps", "57", "49"],
      ["Records", "88", "61"],
    ],
    pairs = (names: number[], from = lent, o: { oneIs?: string } = {}) => ({
      kind: "pairs" as const,
      title: "Comics went out far more often in spring",
      measure: "Times borrowed, by kind",
      across: ["Autumn", "Spring"],
      oneIs: o.oneIs ?? "kind",
      rows: names.map((k) => [from[k]![0]!, from[k]![1]!, from[k]![2]!] as [string, ...string[]]),
    });
  {
    has("two rows of the table that nobody drew are named", ask(await table(lent), pairs([1, 2])), /Not drawn: Maps and Records\./);
    hasnt("a plan with all of them says nothing", ask(await table(lent), pairs([1, 2, 3, 4])), /not drawn/i);
    hasnt("nor does the table's own total count for a row", ask(await table([...lent, ["Total", "787", "849"]]), pairs([1, 2, 3, 4])), /not drawn/i);
    hasnt("by whatever name it goes", ask(await table([...lent, ["Whole library", "787", "849"]]), pairs([1, 2, 3, 4])), /not drawn/i);
    const many = [lent[0]!, ...lent.slice(1), ["Games", "31", "35"], ["Films", "120", "99"]];
    has("more than three are counted", ask(await table(many), pairs([1, 2])), /Not drawn: 4 of 6 kinds\./);
    const years = [["Kind", "2023", "2024"], ...lent.slice(1)];
    has(
      "a heading of years is no kind",
      ask(await table(years), { ...pairs([1, 2], years), title: "Comics went out far more often in 2024", across: ["2023", "2024"] }),
      /Not drawn: Maps and Records\./,
    );
    // The lines of an account aren't a list of things of one kind.
    const account = [
      ["", "Plan", "Actual"],
      ["Sales", "900", "960"],
      ["Clay", "210", "260"],
      ["Rent", "300", "300"],
      ["Wages", "150", "190"],
      ["Profit", "240", "210"],
    ];
    hasnt(
      "two lines of an account leave no others out",
      ask(await table(account), { ...pairs([1, 5], account), across: ["Plan", "Actual"] }),
      /not drawn/i,
    );
  }
  {
    // The rows are kinds in a column of the file, and the numbers are in the write-up alone.
    const log = [
        ["loan", "type", "days"],
        ...["Novels", "Comics", "Maps", "Records"].flatMap((t, i) =>
          Array.from({ length: 6 + i }, (_, k) => [`L${i}${k}`, t, String(3 + ((k * 5 + i) % 17))]),
        ),
      ],
      text = "Novels were kept for 11.2 days in autumn and 9.4 in spring. Comics went from 6.1 to 4.8.",
      p = {
        ...pairs([1, 2]),
        title: "Comics came back sooner in spring",
        measure: "Days kept on average, by kind",
        rows: [
          ["Novels", "11.2", "9.4"],
          ["Comics", "6.1", "4.8"],
        ] as [string, ...string[]][],
      };
    has("kinds of the file that the plan has no row for are named", ask(await withFile("loans.csv", log, text), p), /Not drawn: Maps and Records\./);
    hasnt(
      "a file that has only those two leaves none out",
      ask(await withFile("loans.csv", [log[0]!, ...log.filter((r) => ["Novels", "Comics"].includes(r[1]!))], text), p),
      /not drawn/i,
    );
  }
  {
    const whole = (name: string, measure = "Times borrowed") => ({
        kind: "whole" as const,
        title: "Novels went out far more than maps",
        measure,
        across: ["Novels", "Comics", "Maps"],
        rows: [[name, "412", "230", "57"]] as [string, ...string[]][],
      }),
      m = await table(lent, "In all 787 things went out in autumn, 412 of them novels.");
    has("parts that come to less than the whole say so", ask(m, whole("All loans, 787")), /The rows add up to 699 of the 787/);
    has("and each share is one of that whole", ask(m, whole("All loans, 787")), /412 \(52%\)/);
    has("a whole without a number of its own is what its parts come to", ask(m, whole("All loans")), /412 \(59%\)/);
    has("a whole without its own number has only its sum", ask(m, whole("All loans")), /The rows add up to 699(?! of)/);
    has("a year is no number of loans", ask(m, whole("Loans in 1998")), /The rows add up to 699(?! of)/);
    for (const name of [
      ...["Loans (787)", "Loans (n = 787)", "All 787 loans", "Loans: 787", "787 loans", "The 787 loans", "All of the 787 loans"],
      ...["Autumn, 787 loans", "Week 12 (787 loans)", "787 Year 9 loans", "Sample of 787", "787 in all"],
    ])
      has(`"${name}" says its number too`, ask(m, whole(name)), /The rows add up to 699 of the 787/);
    // A number that is part of a name counts nothing, though it is a little more than the parts come to.
    for (const name of [
      ...["Week 787", "Aged 700 to 787", "Site 787", "Branch, 787 High Street", "787 weeks", "787 day loans", "All 787 days", "787 metres"],
      ...["787 bus", "787 plus", "Week 787 loans"],
    ])
      has(`the number in "${name}" is no number of loans`, ask(m, whole(name)), /The rows add up to 699(?! of)/);
    has("weeks are a number of things where it's weeks that the parts are", ask(m, whole("787 weeks", "Weeks, by what was borrowed most")), /The rows add up to 699 of the 787/);
  }
  {
    // A year that was left out has a total among its rows, and that one is no reading.
    const years = Array.from({ length: 12 }, (_, i) => 2012 + i),
      visits = [
        ["year", "region", "visits"],
        ...years.flatMap((y, i) => ["North", "South", "Total"].map((r, k) => [y, r, k < 2 ? 100 + i * 3 + k * 20 : 220 + i * 6])),
      ],
      q = ask(await withFile("visits.csv", visits, "I drew the years from 2018, because the counting changed in 2017."), {
        kind: "lines",
        title: "Visits by region since 2018",
        measure: "Visits, thousands",
        acrossName: "Year",
        file: {
          table: "T1",
          x: "year",
          y: "visits",
          by: "region",
          how: "each",
          leaveOut: [
            { column: "year", values: ["2012", "2013", "2014", "2015", "2016", "2017"] },
            { column: "region", values: ["Total"] },
          ],
        },
      });
    has("the totals of the years that were left out are none of the readings", q, /12 of 24 readings left out/);
  }
});
