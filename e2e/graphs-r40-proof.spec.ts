import { test } from "@playwright/test";
import { readAll } from "../lib/graphs/read-all";
import { csv, file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { ask, type Out, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 40, numbers that a plan typed and no source prints: they are drawn where the file gives every one of them, one way for all, and refused where it doesn't.
 * Every project here is made up.
 */
test("round 40, numbers that a plan typed and no source prints", async () => {
  const notes = (o: Out): string => o.g?.recipe.notes?.join(" ") ?? "",
    made = (o: Out): string => String(o.g?.recipe.set?.made ?? "");

  /* The average of three pots for each feed and week, each pot a row and each week a column. */
  {
    const pots: (string | number)[][] = [
        ["pot", "W0", "W1", "W2", "W3"],
        ["A1", 4.1, 6.2, 9.7, 14.9],
        ["A2", 4.4, 6.9, 10.4, 15.8],
        ["A3", 3.9, 6.4, 9.1, 13.6],
        ["B1", 4.2, 5.1, 6.6, 8.3],
        ["B2", 4.0, 5.4, 7.1, 9.4],
        ["B3", 4.5, 4.9, 6.2, 8.1],
      ],
      text =
        "I grew basil in nettle feed (A) and in tap water (B), three pots of each, and measured the height of every pot once a week for three weeks.",
      m = await withFile("basil.csv", pots, text),
      // A: 4.13, 6.50, 9.73, 14.77. B: 4.23, 5.13, 6.63, 8.60.
      p = {
        kind: "lines" as const,
        title: "Basil grew taller in nettle feed than in tap water",
        measure: "Average height, cm",
        acrossName: "Week",
        across: ["Week 0", "Week 1", "Week 2", "Week 3"],
      },
      good = ask(m, {
        ...p,
        rows: [
          ["Nettle feed", "4.13", "6.50", "9.73", "14.77"],
          ["Tap water", "4.23", "5.13", "6.63", "8.60"],
        ],
      });
    is("averages of pots and weeks are drawn", good.v.join() === "4.133,6.5,9.733,14.767,4.233,5.133,6.633,8.6", good.cant || good.v.join());
    is("with every pot behind them", good.g?.data?.rows === 24 && good.g.recipe.set?.how === "average", good.g?.data?.rows);
    is(
      "and how they were worked out",
      /average of one column of the file, for each .pot./.test(notes(good)) && made(good) === "average",
      notes(good),
    );
    is("and which letter is which", /.A. is Nettle feed and .B. is Tap water/.test(notes(good)), notes(good));
    is("printed to the decimals that were typed", good.words.includes("14.77"), good.words);
    const slip = ask(m, {
      ...p,
      rows: [
        ["Nettle feed", "4.13", "6.50", "9.93", "14.77"],
        ["Tap water", "4.23", "5.13", "6.63", "8.60"],
      ],
    });
    is("one number wrong is refused by name", /^9\.93, given for Nettle feed, Week 2, should be 9\.73/.test(slip.cant), slip.cant);
    const other = ask(m, {
      ...p,
      rows: [
        ["Tap water", "4.13", "6.50", "9.73", "14.77"],
        ["Nettle feed", "4.23", "5.13", "6.63", "8.60"],
      ],
    });
    is("right numbers under each other's names are refused", /is nowhere in the source/.test(other.cant), other.cant || other.v.join());
    const median = ask(m, {
      ...p,
      measure: "Median height, cm",
      rows: [
        ["Nettle feed", "4.13", "6.50", "9.73", "14.77"],
        ["Tap water", "4.23", "5.13", "6.63", "8.60"],
      ],
    });
    is("averages that the plan calls medians are refused", !!median.cant, median.v.join());
    const nobody = ask(await withFile("basil.csv", pots, "I grew basil in two feeds, three pots of each, and measured every pot once a week."), {
      ...p,
      rows: [
        ["Nettle feed", "4.13", "6.50", "9.73", "14.77"],
        ["Tap water", "4.23", "5.13", "6.63", "8.60"],
      ],
    });
    is("and where nothing says which letter is which", /is nowhere in the source/.test(nobody.cant), nobody.cant || nobody.v.join());
    const again = ask(await withFile("basil.csv", [...pots.slice(0, 3), ["A2 again", "", 6.9, "", ""], ...pots.slice(3)], text), {
      ...p,
      rows: [
        ["Nettle feed", "4.13", "6.50", "9.73", "14.77"],
        ["Tap water", "4.23", "5.13", "6.63", "8.60"],
      ],
    });
    is(
      "a pot measured twice stands once in its average",
      /Left out: .A2 again., measured a second time/.test(notes(again)),
      again.cant || notes(again),
    );
  }

  /* The largest of several readings, which a picture can't show by itself. */
  {
    const log: (string | number)[][] = [["street", "hour", "dB"]];
    [
      [61.2, 74.8, 68.3, 71.9],
      [55.4, 58.9, 63.7, 60.1],
      [48.6, 52.3, 50.8, 49.5],
      [66.7, 69.2, 72.4, 77.6],
      [57.1, 54.2, 56.8, 59.3],
    ].forEach((l, k) => l.forEach((v, i) => log.push([["Mill Lane", "Park Road", "Church Walk", "High Street", "Station Hill"][k]!, 8 + i, v])));
    const m = await withFile("noise.csv", log, "I stood in five streets for four hours each and wrote down how loud each hour was."),
      rows: [string, ...string[]][] = [
        ["Mill Lane", "74.8"],
        ["Park Road", "63.7"],
        ["Church Walk", "52.3"],
        ["High Street", "77.6"],
        ["Station Hill", "59.3"],
      ],
      p = { kind: "dots" as const, title: "High Street was the loudest of five streets", rows },
      good = ask(m, { ...p, measure: "Loudest hour, highest reading in dB" }),
      bad = ask(m, { ...p, measure: "Noise in each street, dB" });
    // Every one of these stands in the file itself, so both are the file's own; other numbers have to be named for what they are.
    is("the largest reading under a measure that says so", !good.cant, good.cant);
    is("a number that stands in the file is no sum", !bad.cant && !/total|average/.test(notes(bad)), bad.cant || notes(bad));
    const sums: [string, ...string[]][] = [
        ["Mill Lane", "276.2"],
        ["Park Road", "238.1"],
        ["Church Walk", "201.2"],
        ["High Street", "285.9"],
        ["Station Hill", "227.4"],
      ],
      total = ask(m, { ...p, rows: sums, measure: "Total of the four hours, dB" }),
      mean = ask(m, { ...p, rows: sums, measure: "Average of the four hours, dB" });
    is(
      "totals under a measure that says total",
      /total of .dB. in the file, for each .street./.test(notes(total)) && made(total) === "sum",
      total.cant || notes(total),
    );
    is("and no average is a total", /is nowhere in the source/.test(mean.cant), mean.cant || mean.v.join());
  }

  /* Several runs in one cell of a json file, and their medians. */
  {
    const runs = [
        ["loop", 50, [3121, 3345, 3207]],
        ["loop", 500, [31877, 35214, 32950]],
        ["loop", 5000, [331904, 329881, 402117]],
        ["index", 50, [901, 944, 987]],
        ["index", 500, [1312, 1288, 1401]],
        ["index", 5000, [2077, 2103, 2991]],
      ].map(([way, size, took]) => ({ way, size, took })),
      m = await readAll([
        file("times.json", JSON.stringify({ machine: "laptop", runs })),
        file("report.md", "I timed two ways of finding a book, with a loop and with an index, three runs at each size."),
      ]),
      p = {
        kind: "lines" as const,
        title: "The index stayed quick as the library grew",
        measure: "Median time to find a book, µs",
        acrossName: "Books in the library",
        across: ["50", "500", "5,000"],
        scale: "log both",
      },
      good = ask(m, {
        ...p,
        rows: [
          ["Loop", "3207", "32950", "331904"],
          ["Index", "944", "1312", "2103"],
        ],
      });
    is(
      "the median of the runs in one cell",
      good.v.join() === "3207,32950,331904,944,1312,2103" && good.g?.data?.rows === 18,
      good.cant || good.v.join(),
    );
    const bad = ask(m, {
      ...p,
      rows: [
        ["Loop", "3207", "32950", "331904"],
        ["Index", "944", "1312", "2390"],
      ],
    });
    is("but not one that is their average", /^2390, given for Index, 5,000, should be 2,103/.test(bad.cant), bad.cant);
  }

  /* Everything that isn't named. */
  {
    const count: [string, number][] = [
        ["Buses", 143],
        ["Cars", 98],
        ["Vans", 61],
        ["Lorries", 37],
        ["Taxis", 24],
        ["Milk floats", 9],
      ],
      line = (n: number) => [
        ["no", "seen", "remark"],
        ...count
          .flatMap(([w, k]) => Array.from({ length: k }, (_, i) => [w, i < n && w === "Buses" ? "counted twice" : ""]))
          .map((r, i) => [i + 1, ...r]),
      ],
      text = "I sat by the ring road for a morning and wrote down everything that went past. There were 143 buses and 98 cars. Vans came to 61.",
      p = {
        kind: "whole" as const,
        title: "Buses were the most common sight on the ring road",
        measure: "Vehicles that went past",
        across: ["Buses", "Cars", "Vans", "Other 3 kinds"],
      },
      good = ask(await withFile("road.csv", line(0), text), { ...p, rows: [["Went past", "143", "98", "61", "70"]] });
    is(
      "the sum of all the others",
      /.Other 3 kinds. is every other seen, taken together/.test(notes(good)) && made(good) === "count",
      good.cant || notes(good),
    );
    const four = ask(await withFile("road.csv", line(0), text), {
      ...p,
      across: [...p.across.slice(0, 3), "Other 4 kinds"],
      rows: [["Went past", "143", "98", "61", "70"]],
    });
    is("but there are three others, and not four", /is nowhere in the source/.test(four.cant), four.cant || four.v.join());
    const less = ask(await withFile("road.csv", line(5), text), { ...p, rows: [["Went past", "138", "98", "61", "70"]] });
    is("rows left out by one value of one column", /Left out: 5 rows where .remark. is .counted twice./.test(notes(less)), less.cant || notes(less));
    // People may tick several answers, so what a total leaves over is nobody's number.
    const left = ask(await wrote("I asked 372 people why they came by bus. 143 said the price, 98 the time it saves and 61 the parking."), {
      ...p,
      title: "Price was the most common reason",
      measure: "People who gave each reason",
      across: ["Price", "Time", "Parking", "Others"],
      rows: [["People", "143", "98", "61", "70"]],
    });
    is("what is left of a total is no number of the file's", /is nowhere in the source/.test(left.cant), left.cant || left.v.join());
  }

  /* Two columns added up. */
  {
    const rows: (string | number)[][] = [
        ["school", "score", "boys", "girls"],
        ["Ash", 61, 214, 198],
        ["Birch", 54, 87, 101],
        ["Cedar", 72, 340, 322],
        ["Elm", 58, 121, 96],
        ["Fir", 66, 255, 271],
        ["Hazel", 49, 63, 58],
        ["Larch", 70, 301, 287],
      ],
      m = await withFile("schools.csv", rows, "I asked whether bigger primary schools score better at reading, in seven schools near me."),
      p = {
        kind: "cloud" as const,
        title: "Bigger schools scored higher at reading",
        measure: "Reading score",
        across: ["Children in the school", "Reading score"],
      },
      of = (off: number) =>
        rows.slice(1).map(([n, s, b, g], i): [string, ...string[]] => [String(n), String(Number(b) + Number(g) + (i === 4 ? off : 0)), String(s)]),
      good = ask(m, { ...p, rows: of(0) });
    is(
      "boys and girls added up for each school",
      /.Children in the school. is .boys. and .girls. added up/.test(notes(good)),
      good.cant || notes(good),
    );
    const bad = ask(m, { ...p, rows: of(10) });
    is("one school out by ten is refused", !!bad.cant, bad.v.join());
  }

  /* The steps of a log. */
  {
    const log: (string | number)[][] = [["app", "form", "tel", "int"]];
    for (let i = 0; i < 187; i++)
      log.push([i + 1, i < 92 ? "No" : "Yes", i < 92 ? "" : i < 143 ? "No" : "Yes", i < 143 ? "" : i < 170 ? "No" : "Offer"]);
    const m = await withFile(
        "log.csv",
        log,
        "Our society had 187 applications for committee places. I followed each of them from the form to the interview.",
      ),
      p = {
        kind: "whole" as const,
        title: "Half of the applications went out at the form",
        measure: "Applications",
        across: ["Out at the form", "Out at telephone call", "Out at interview", "Given a place"],
      },
      good = ask(m, { ...p, rows: [["All applications", "92", "51", "27", "17"]] });
    is(
      "each step is one value of its own column",
      /Out at the form is .No. under .form./.test(notes(good)) && made(good) === "count",
      good.cant || notes(good),
    );
    const bad = ask(m, { ...p, rows: [["All applications", "51", "92", "27", "17"]] });
    is("two steps in each other's places are refused", !!bad.cant, bad.v.join());
  }

  /* Bands of ages, with the whole they are of. */
  {
    const ages = ["0-9", "10-19", "20-29", "30-39", "40-49", "50-59", "60-69", "70+"],
      east = [31, 28, 77, 92, 54, 40, 23, 12],
      west = [12, 9, 21, 26, 38, 67, 81, 59],
      rows = [["pool", "age", "swimmers"], ...ages.map((a, i) => ["East", a, east[i]!]), ...ages.map((a, i) => ["West", a, west[i]!])],
      m = await withFile("pools.csv", rows, "I counted who swims at two pools on one Saturday, by their age."),
      p = {
        kind: "shares" as const,
        title: "Half the swimmers at East were 20 to 39",
        measure: "Swimmers aged 20 to 39",
        across: ["Aged 20 to 39", "All swimmers"],
      },
      good = ask(m, {
        ...p,
        rows: [
          ["East pool", "169", "357"],
          ["West pool", "47", "313"],
        ],
      });
    is(
      "two bands of ten years for one of twenty",
      /where .age. is .20-29. and .30-39., added up/.test(notes(good)) && made(good) === "share",
      good.cant || notes(good),
    );
    const bad = ask(m, {
      ...p,
      rows: [
        ["East pool", "169", "357"],
        ["West pool", "59", "313"],
      ],
    });
    is("a part that is another band's is refused", !!bad.cant, bad.v.join());
  }

  /* Too few numbers to be sure of. */
  {
    const m = await withFile(
        "checks.csv",
        [["check", "result"], ...["ok", "ok", "ok", "late", "ok", "ok", "late", "ok", "ok"].map((r, i) => ["abcdefghi"[i]!, r])],
        "I ran every check on the kiln once a day.",
      ),
      few = ask(m, {
        kind: "dots",
        title: "Most checks were on time",
        measure: "Checks",
        rows: [
          ["Ok", "7"],
          ["Late", "2"],
        ],
      });
    is("two small numbers prove nothing", /is nowhere in the source/.test(few.cant), few.cant || few.v.join());
  }
});
