import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { is } from "./graphs";

test("r18-each-record", async () => {
  /**
   * A graph drawn from the student's own file shows every record: rows that have no name, or only somebody's code, the one reading far from all the others, the days of
   * a list of events, and in the line under the title how many readings stand behind each average, and whose they are.
   */
  const flat = (g: NonNullable<ReturnType<typeof ask>["g"]>, wide = 720): string =>
      figure(g, [wide], { id: "q" })
        .html.replace(/<[^>]+>/g, " ")
        .replace(/[\s\u00a0]+/g, " "),
    names = (o: ReturnType<typeof ask>): string[] => o.g?.data?.cols.find((c) => c.name === "name")?.levels ?? [];

  /* ---------- Two numbers a row, and nobody's name ---------- */
  const pre = [5, 4, 5, 3, 6, 3, 6, 3, 3, 3, 2, 2, 5, 6, 5, 5, 4, 4, 4, 5, 2, 5, 8, 6, 5, 3, 6],
    post = [10, 9, 10, 7, 10, 7, 10, 7, 7, 7, 6, 6, 9, 9, 8, 8, 7, 7, 7, 7, 4, 7, 10, 7, 6, 3, 5],
    quiz = (head: string[], more: (string | number)[][] = []) => [
      head,
      ...pre.map((a, i) => (head.length === 3 ? [`S${String(i + 1).padStart(2, "0")}`, a, post[i]!] : [a, post[i]!])),
      ...more,
    ],
    text = "# A quiz\n\n27 students sat the quiz before and after the session. 25 of 27 scored higher afterwards, and one, S27, scored lower.",
    two = async (rows: (string | number)[][], file: object, more: object = {}) =>
      ask(await withFile("quiz.csv", rows, text), {
        kind: "pairs",
        title: "25 of 27 students scored higher on the quiz afterwards",
        measure: "Quiz score out of 10, before and after the session",
        oneIs: "student",
        file: { table: "quiz.csv", how: "each", ...file },
        ...more,
      });
  {
    const bare = await two(quiz(["PRE_SCORE", "POST_SCORE"]), { y: ["PRE_SCORE", "POST_SCORE"] });
    is("27 rows without a name are 27 rows of the picture", names(bare).length === 27, bare.cant || names(bare).length);
    is("each is said to be one student", /Each line is one student /.test(bare.words), bare.words.slice(0, 160));
    is(
      "columns called PRE_SCORE and POST_SCORE are Before and After",
      / Before After /.test(bare.words) && !/SCORE/.test(bare.words),
      bare.words.slice(0, 260),
    );
    is("a score out of 10 has its scale to 10", / 0 1 2 3 4 5 6 7 8 9 10 /.test(bare.words), bare.words.slice(0, 320));

    const coded = await two(quiz(["student_id", "pre", "post"]), { y: ["pre", "post"], by: "student_id" });
    is("a student's code names no row", names(coded).length === 27 && !/S\d\d/.test(coded.words), coded.cant || coded.words.slice(0, 260));
    is("nor in the drawing at a phone's width", !/S\d\d/.test(flat(coded.g!, 340)));
    const noted = await two(
      quiz(["student_id", "pre", "post"]),
      { y: ["pre", "post"], by: "student_id" },
      { note: { text: "scored lower", on: "S27", at: "" } },
    );
    is("a note on a code finds its row", /scored lower/.test(noted.words) && !/S27/.test(noted.words), noted.note || noted.words.slice(0, 260));
    const names2 = await two(
      quiz(["student_id", "pre", "post"]),
      { y: ["pre", "post"], by: "student_id" },
      { note: { text: "S27 fell", on: "S27", at: "" } },
    );
    is("and one that says the code is left off", !!names2.g && !/S27/.test(names2.words), names2.words.slice(0, 260));

    const short = quiz(["student_id", "pre", "post"]).slice(0, 13);
    is(
      "twelve codes are kept off the picture too",
      !/S\d\d/.test((await two(short, { y: ["pre", "post"], by: "student_id" }, { title: "Every student scored higher afterwards" })).words),
    );
    const tasks = [
        ["task", "planned", "actual"],
        ...["Survey", "Permit", "Drawings", "Order", "Build", "Snags"].map((n, i) => [n, 3 + i, 4 + 2 * i]),
      ],
      named = await two(
        tasks,
        { y: ["planned", "actual"], by: "task" },
        { title: "The later tasks ran over most", measure: "Days taken", oneIs: "task" },
      );
    is(
      "a row with a name a reader knows keeps it",
      /Drawings/.test(named.words) && names(named).includes("Snags"),
      named.cant || named.words.slice(0, 200),
    );

    const half = await two(
      quiz(
        ["PRE", "POST"],
        [
          [4, ""],
          ["", 7],
        ],
      ),
      { y: ["PRE", "POST"] },
    );
    is("a row with one of its two numbers is left out", names(half).length === 27, half.cant || names(half).length);
    is(
      "and counted",
      (half.g!.recipe.notes ?? []).some((n) => /Left out: 2 with only one of the two numbers\./.test(n)),
      (half.g!.recipe.notes ?? []).join(" | "),
    );

    // The order is that of the change: what a reader sees first is how many rows go one way.
    const at = [...bare.g!.recipe.title].length;
    is("the title is the student's own", at > 10);
  }

  /* ---------- A value left out in one of several columns ---------- */
  {
    const rows = [
        ["site", "spring", "autumn"],
        ["Mill", 4.1, 6.2],
        ["Weir", 3.9, "<LOQ"],
        ["Ford", 5.0, 7.7],
        ["Lock", 4.4, 6.9],
      ],
      m = await withFile(
        "river.csv",
        rows,
        "# River\n\nAutumn samples held more nitrate at three sites. At Weir the autumn sample was below the limit of quantification.",
      );
    const got = ask(m, {
      kind: "pairs",
      title: "Nitrate was higher in autumn at three sites",
      measure: "Nitrate, mg/L",
      oneIs: "site",
      file: { table: "river.csv", y: ["spring", "autumn"], by: "site", how: "each", leaveOut: [{ column: "autumn", values: ["<LOQ"] }] },
    });
    is(
      "a value below the limit is left out by itself",
      names(got).includes("Weir") && got.v.filter((v) => v === null).length <= 1,
      got.cant || got.v.join(),
    );
    is("and the row's other number stands", got.v.includes(3.9), got.v.join());
  }

  /* ---------- Two things in five rooms ---------- */
  {
    const rows: (string | number)[][] = [["room", "band", "mbit"]],
      rooms = ["Living room", "Kitchen", "Bedroom", "Landing", "Loft"];
    rooms.forEach((r, i) => {
      for (let k = 0; k < 10; k++) rows.push([r, "2.4 GHz", 90 - 14 * i + (k % 4)], [r, "5 GHz", 210 - 46 * i + (k % 5)]);
    });
    const m = await withFile("wifi.csv", rows, "# Wifi\n\n5 GHz was faster in four of five rooms. Ten runs in each room and band."),
      o = ask(m, {
        kind: "sides",
        title: "5 GHz beat 2.4 GHz in four of five rooms",
        measure: "Download speed, Mbit/s, median of runs",
        oneIs: "room",
        file: { table: "wifi.csv", y: "mbit", x: "room", by: "band", how: "median" },
      });
    is("the five rooms are the rows and the two bands their sides", names(o).length === 5 && names(o).includes("Loft"), o.cant || names(o).join());
    is(
      "the line under the title counts the readings",
      /(?:Small dots|Dots) are the 10 readings behind each median/.test(o.words),
      o.words.slice(0, 200),
    );
  }

  /* ---------- Dated events ---------- */
  {
    const rows = [
        ["event", "date"],
        ["Boycott of buses", "1955-12-05"],
        ["Sit-ins", "1960-02-01"],
        ["March on Washington", "1963-08-28"],
        ["Voting act", "1965-08-06"],
        ["Selma march", "1965-03-07"],
      ],
      m = await withFile("events.csv", rows, "# Rights\n\nTen years lay between the bus boycott and the voting act."),
      o = ask(m, {
        kind: "dates",
        title: "Ten years from the bus boycott to the voting act",
        measure: "",
        oneIs: "event",
        file: { table: "events.csv", x: "date", by: "event" },
      });
    is("a file of events needs no number", names(o).length === 5, o.cant || names(o).join());
    is(
      "and each keeps its name",
      ["Sit-ins", "Selma march", "Voting act"].every((n) => o.words.includes(n)),
      o.words.slice(0, 300),
    );
  }

  /* ---------- One reading far off ---------- */
  {
    const guess = (far: number[]) => {
        const rows: (string | number)[][] = [["person", "anchor", "guess"]];
        for (let i = 0; i < 28; i++) rows.push([`P${i + 1}`, "High (140)", 32 + ((i * 7) % 60)], [`Q${i + 1}`, "Low (9)", 20 + ((i * 5) % 45)]);
        far.forEach((v, i) => rows.push([`F${i}`, "High (140)", v]));
        return rows;
      },
      draw = async (far: number[], how: "median" | "average" = "median") =>
        ask(await withFile("guess.csv", guess(far), "# Anchors\n\nPeople who saw 140 first guessed higher."), {
          kind: "dots",
          title: "Seeing 140 first lifted the guesses",
          measure: `Guess at the number of countries, ${how}`,
          oneIs: "group",
          file: { table: "guess.csv", y: "guess", x: "anchor", how },
        }),
      // The numbers under the scale stand before the names of the rows.
      ticks = (w: string) =>
        (/ 0((?: [\d,]+(?= ))+) (?:\d+, off|High)/.exec(w)?.[1] ?? "")
          .trim()
          .split(" ")
          .map((t) => Number(t.replace(/,/g, "")));
    const one = await draw([603]);
    is("one guess of 603 is named at the edge, off the scale", /603, off the scale/.test(one.words), one.cant || one.words.slice(0, 260));
    is("and the scale serves the rest", Math.max(...ticks(one.words)) <= 200 && ticks(one.words).length > 1, ticks(one.words).join());
    is("it still counts in the median", /the 28 to 29 people behind each median/.test(one.words), one.words.slice(0, 200));
    const some = await draw([603, 580, 610, 590]);
    is(
      "four of them are no slip, and the scale holds them",
      !/off the scale/.test(some.words) && Math.max(...ticks(some.words)) >= 600,
      some.words.slice(0, 260),
    );
    const none = await draw([]);
    is("with none far off nothing is said of it", !/off the scale/.test(none.words));
  }

  /* ---------- Whose the readings are ---------- */
  {
    const rows: (string | number)[][] = [["pupil", "method", "mark", "sitting"]];
    for (let i = 0; i < 40; i++) rows.push([`Pupil ${i + 1}`, i % 2 ? "Cards" : "Reading", 10 + (i % 7) + (i % 2) * 3, 1]);
    const twice = [...rows, ...rows.slice(1).map((r) => [r[0]!, r[1]!, +r[2]! + 1, 2])],
      draw = async (l: (string | number)[][]) =>
        ask(await withFile("marks.csv", l, "# Marks\n\nPupils who used cards scored higher."), {
          kind: "dots",
          title: "Pupils who used cards scored higher",
          measure: "Mark, average",
          oneIs: "method",
          file: { table: "marks.csv", y: "mark", x: "method", how: "average" },
        });
    is("each reading is one pupil's", /are the 20 pupils behind each average/.test((await draw(rows)).words), (await draw(rows)).words.slice(0, 160));
    is(
      "a pupil measured twice makes them readings",
      /are the 40 readings behind each average/.test((await draw(twice)).words),
      (await draw(twice)).words.slice(0, 160),
    );
  }

  /* ---------- What one mark is ---------- */
  {
    const m = await wrote(
        "# Words\n\nThe picture group recalled 19.4 of 30 on average, the list group 14.1 and the control group 11.8. Three students did it alone: Ann had 12, Bo 14 and Cy 19.",
      ),
      of = (oneIs: string, measure: string, rows: [string, ...string[]][]) =>
        ask(m, { kind: "dots", title: "Pictures helped the most", measure, oneIs, rows }).words,
      groups: [string, ...string[]][] = [
        ["Picture", "19.4"],
        ["List", "14.1"],
        ["Control", "11.8"],
      ];
    is(
      "a group's average is called that",
      /Each dot is one group’s average/.test(of("group", "Mean words recalled out of 30", groups)),
      of("group", "Mean words recalled out of 30", groups).slice(0, 160),
    );
    is("a class's too", /Each dot is one class’s average/.test(of("class", "Words recalled, average of each class", groups)));
    is("a median is no average", /Each dot is one group’s median/.test(of("group", "Median words recalled", groups)));
    const three = of("student", "Words recalled, mean of three goes", [
      ["Ann", "12"],
      ["Bo", "14"],
      ["Cy", "19"],
    ]);
    is("nobody is called an average", /Words recalled/.test(three) && !/student’s average/.test(three), three.slice(0, 200));
    is(
      "an average that is only compared with is not the mark's own",
      /Words recalled against the class average/.test(of("group", "Words recalled against the class average", groups)) &&
        !/’s average/.test(of("group", "Words recalled against the class average", groups)),
      of("group", "Words recalled against the class average", groups).slice(0, 160),
    );
  }
  {
    const m = await wrote("# Faults\n\nOf 187 picking errors, 98 were a wrong item, 54 a wrong count and 35 a wrong label."),
      w = ask(m, {
        kind: "whole",
        title: "Half the picking errors were a wrong item",
        measure: "Picking errors, count",
        oneIs: "error type",
        across: ["Wrong item", "Wrong count", "Wrong label"],
        rows: [["Errors", "98", "54", "35"]],
      });
    is("the parts of a whole say what they add up to", /The rows add up to 187/.test(w.words), w.cant || w.words.slice(0, 200));
  }
  {
    const m = await wrote(
        "# Claims\n\n28 of 40 claims with a lawyer succeeded, and 12 of 50 without. 30 of 40 staff agreed, and 21 of 50 visitors agreed.",
      ),
      of = (measure: string, rows: [string, ...string[]][]) =>
        ask(m, { kind: "shares", title: "A lawyer made the difference", measure, oneIs: "group", across: ["Part", "Whole"], rows }).words;
    is(
      "nobody said that a claim is a case, so the line says only what the coloured ones are",
      /The coloured lines make up the share/.test(
        of("Claims that succeeded", [
          ["With a lawyer", "28", "40"],
          ["Without", "12", "50"],
        ]),
      ),
    );
    is(
      "and an opinion an answer",
      /Each thin line is one answer; the coloured ones make up the share/.test(
        of("People who agreed", [
          ["Staff", "30", "40"],
          ["Visitors", "21", "50"],
        ]),
      ),
    );
  }

  /* ---------- What stands on the scales ---------- */
  {
    const m = await wrote(
        "# Replies\n\nIntention to visit was 4.63 of 7 after a personal reply, 3.54 after a standard one and 3.27 with none. Sales were £4,200, £3,100 and £900. Iron came to 68% of the reference value, fibre 73% and vitamin D 26%.",
      ),
      replies: [string, ...string[]][] = [
        ["Personal reply", "4.63"],
        ["Standard reply", "3.54"],
        ["No reply", "3.27"],
      ],
      rated = (measure: string) =>
        ask(m, { kind: "dots", title: "A personal reply raised the wish to visit", measure, oneIs: "reply", rows: replies }).words;
    is(
      "a rating on a scale of 1 to 7 has its own ends",
      / 1 2 3 4 5 6 7 /.test(rated("Intention to visit, on a scale of 1 to 7")),
      rated("Intention to visit, on a scale of 1 to 7").slice(0, 300),
    );
    const answers: (string | number)[][] = [["reply", "intent"]];
    for (let i = 0; i < 30; i++) answers.push([i % 2 ? "Personal" : "None", (i % 2 ? 4 : 2) + (i % 3)]);
    const each = ask(await withFile("intent.csv", answers, "# Replies\n\nA personal reply raised the wish to visit."), {
      kind: "dots",
      title: "A personal reply raised the wish to visit",
      measure: "Intention to visit, 1 to 7, average",
      oneIs: "reply",
      file: { table: "intent.csv", y: "intent", x: "reply", how: "average" },
    });
    is("and so has one whose answers are all whole numbers", / 1 2 3 4 5 6 7 /.test(each.words), each.cant || each.words.slice(0, 300));
    const part = ask(m, {
      kind: "dots",
      title: "Vitamin D came to 26% of the recommended amount",
      measure: "Average daily intake as % of the UK reference value",
      oneIs: "nutrient",
      strong: ["Vitamin D"],
      rows: [
        ["Fibre", "73"],
        ["Iron", "68"],
        ["Vitamin D", "26"],
      ],
      limit: { low: "100", high: "100", name: "UK reference value", on: "values" },
    });
    is(
      "the whole of a percentage may be the limit, printed nowhere",
      !!part.g && /UK reference value, 100%/.test(part.words),
      part.cant || part.words.slice(0, 300),
    );
    is("and every number wears its sign", /73%/.test(part.words) && /26%/.test(part.words), part.words.slice(0, 300));
  }
  {
    const m = await wrote(
        "# Dye\n\nThe dye faded from 49.7 to 31.0 at noon and to 12.2 by evening. The phone read knees at 131, 118 and 142 degrees, and the limits of agreement were −6.7 to 11.8.",
      ),
      faded = (name: string) =>
        ask(m, {
          kind: "dots",
          title: "The dye had faded by evening",
          measure: "Colour, units",
          oneIs: "time",
          rows: [
            ["Morning", "49.7"],
            ["Noon", "31.0"],
            ["Evening", "12.2"],
          ],
          limit: { low: "24.85", high: "24.85", name, on: "values" },
        });
    is(
      "half of a number of the write-up may be the limit, when it's called half",
      /Half gone/.test(faded("Half gone").words),
      faded("Half gone").cant || faded("Half gone").words.slice(0, 200),
    );
    is("and under another name it's a number from nowhere", !/24\.85/.test(faded("Safe level").words), faded("Safe level").words.slice(0, 200));
    const apart = ask(m, {
      kind: "pairs",
      title: "The phone read knees much as the gauge did",
      measure: "Knee bend, degrees",
      oneIs: "person",
      across: ["Phone", "Gauge"],
      rows: [
        ["Ann", "131", "118"],
        ["Bo", "118", "131"],
        ["Cy", "142", "131"],
      ],
      limit: { low: "-6.7", high: "11.8", name: "Limits of agreement", on: "values" },
    });
    is("limits of the differences don't stand on a scale of the angles", /one of differences/.test(apart.cant), apart.cant || "drawn");
  }
  {
    const rows: (string | number)[][] = [["hours", "level"]];
    [0.25, 0.5, 1, 1.5, 2, 4, 8].forEach((h, i) => rows.push([h, [12, 24, 43, 38, 30, 14, 4][i]!]));
    const o = ask(await withFile("blood.csv", rows, "# Dose\n\nThe level peaked at 43 mg/L after one hour."), {
      kind: "lines",
      title: "The level peaked after one hour",
      measure: "Level in the blood, mg/L",
      acrossName: "Time after the dose, hours",
      oneIs: "sample",
      file: { table: "blood.csv", y: "level", x: "hours", how: "each" },
    });
    const drawn = o.words.split("How the data was read")[0]!;
    is(
      "steps along the foot are as long as they are",
      / 0\.25 (?:0\.5 )?1 1\.5 2 4 8 /.test(drawn) && !/\d\.\d0 /.test(drawn),
      o.cant || drawn.slice(0, 260),
    );
  }
});
