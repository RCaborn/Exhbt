import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { read } from "../lib/graphs/forms/all";
import { marksOf, names, steps } from "../components/graphs/draw/asked/marks";
import { crammed } from "../lib/graphs/asked-axes";
import { readAll } from "../lib/graphs/read-all";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 36: names and numbers go together. Codes that two columns share, places another table tells, averages across numbered columns, a scale of tens where readings
 * would stand on one another, a unit beside how far a line moved, and a nought for whoever has no row. Every project here is made up.
 */
test("round 36: names and numbers go together", async () => {
  type Got = ReturnType<typeof ask>;
  const enc = new TextEncoder(),
    files = (l: Record<string, string>) => readAll(Object.entries(l).map(([name, t]) => ({ name, bytes: enc.encode(t) }))),
    csv = (rows: (string | number)[][]) => rows.map((r) => r.join(",")).join("\n"),
    refused = (r: Got): string => (r.g ? `drawn: ${r.words.slice(0, 200)}` : r.cant),
    // The average printed where a row and a side meet, whichever of the two is the row.
    meet = (r: Got, a: string, b: string): number | null => {
      if (!r.g) return null;
      const g = read(r.g),
        l = marksOf(g).filter((q) => {
          const w = [names(g)[q.row], steps(g)[q.at ?? -1]];
          return w.includes(a) && w.includes(b);
        });
      return l.length === 1 ? Math.round(l[0]!.v! * 100) / 100 : null;
    },
    rowOf = (r: Got, name: string): number | null => {
      if (!r.g) return null;
      const g = read(r.g),
        l = marksOf(g).filter((q) => names(g)[q.row] === name);
      return l.length === 1 ? l[0]!.v : null;
    };

  /* Tips in a cafe, by greeting and by day, both typed as 1 and 2. */
  const MIDDLE: Record<string, number> = { "1|1": 10, "1|2": 14, "2|1": 7, "2|2": 9 },
    tips: (string | number)[][] = [["bill", "greet", "day", "tip"]];
  Object.entries(MIDDLE).forEach(([k, m], c) => {
    for (let i = 0; i < 6; i++) tips.push([c * 6 + i + 1, ...k.split("|"), m + (i % 2 ? 0.5 : -0.5) * (1 + (i >> 1))]);
  });
  const TABLE = "\n\n| Tip, pounds | Weekday | Weekend |\n|---|---|---|\n| By name | 10.0 | 14.0 |\n| No greeting | 7.0 | 9.0 |\n",
    CAFE =
      "# Do servers who greet by name get larger tips?\n\nI noted 24 bills in one cafe. Tables that were greeted by name tipped more on weekdays and at weekends. The difference was 3 pounds on weekdays and 5 pounds at weekends.",
    KEY = "greet: 1=by name, 2=no greeting\nday: 1=weekday, 2=weekend\n",
    GREET = [
      { value: "1", name: "By name" },
      { value: "2", name: "No greeting" },
    ],
    DAY = [
      { value: "1", name: "Weekday" },
      { value: "2", name: "Weekend" },
    ],
    TIPS = (x: string, by: string, called: { value: string; name: string }[], kind: "dots" | "sides" | "pairs" = "dots") => ({
      kind,
      title: "Tables greeted by name tipped more",
      finding: "Tables greeted by name tipped more on weekdays and at weekends.",
      measure: "Average tip, pounds",
      file: { table: "tips.csv", y: ["tip"], x, by, how: "average" as const, called },
      oneIs: "bill",
    }),
    right = (r: Got): boolean =>
      meet(r, "By name", "Weekday") === 10 &&
      meet(r, "By name", "Weekend") === 14 &&
      meet(r, "No greeting", "Weekday") === 7 &&
      meet(r, "No greeting", "Weekend") === 9;
  {
    const m = await files({ "tips.csv": csv(tips), "report.md": CAFE });
    for (const kind of ["dots", "sides", "pairs"] as const) {
      const a = ask(m, TIPS("greet", "day", [...GREET, ...DAY], kind)),
        b = ask(m, TIPS("day", "greet", [...DAY, ...GREET], kind));
      is(`${kind}: the names of x come first and those of by after, and each average stands under its own two`, right(a), refused(a));
      is(`${kind}: the same with the two columns the other way round`, right(b), refused(b));
    }
    // With the project's own key the order of the names in the plan says nothing: the key does.
    const keyed = await files({ "tips.csv": csv(tips), "codebook.txt": KEY, "report.md": CAFE }),
      c = ask(keyed, TIPS("greet", "day", [...DAY, ...GREET])),
      d = ask(keyed, TIPS("greet", "day", [...GREET, ...DAY]));
    is("names in the wrong order are put right by the project's own key", right(c), refused(c));
    is("and names in the right order stay", right(d), refused(d));
    // Without one, the write-up's own table does.
    const told = await files({ "tips.csv": csv(tips), "report.md": CAFE + TABLE }),
      e = ask(told, TIPS("greet", "day", [...DAY, ...GREET])),
      f = ask(told, TIPS("greet", "day", [...GREET, ...DAY]));
    is(
      "without a key, names in the wrong order are sent back by the write-up's own table",
      !e.g && /^The write-up's own table has /.test(e.cant) && /14|7/.test(e.cant),
      refused(e),
    );
    is("and names in the right order are drawn beside that table", right(f), refused(f));
    // A table of something else, of fewer rows, or with numbers of its own stops nothing.
    for (const [what, t] of [
      ["bills counted", "\n\n| Bills | Weekday | Weekend |\n|---|---|---|\n| By name | 6 | 6 |\n| No greeting | 6 | 6 |\n"],
      ["one row alone", "\n\n| Tip, pounds | Weekday | Weekend |\n|---|---|---|\n| By name | 10.0 | 14.0 |\n"],
      ["last year's", "\n\n| Tip last year | Weekday | Weekend |\n|---|---|---|\n| By name | 8.1 | 11.3 |\n| No greeting | 6.2 | 9.0 |\n"],
      ["one slip of the pen", "\n\n| Tip, pounds | Weekday | Weekend |\n|---|---|---|\n| By name | 10.0 | 14.0 |\n| No greeting | 7.0 | 7.0 |\n"],
    ] as const) {
      const g = ask(await files({ "tips.csv": csv(tips), "report.md": CAFE + t }), TIPS("greet", "day", [...GREET, ...DAY]));
      is(`a table of ${what} stops nothing`, right(g), refused(g));
    }
  }

  /* Five situations, whose questions are numbered in the headings. */
  {
    const rows: (string | number)[][] = [["id", "age", "Q1_shop", "Q2_doctor", "Q3_neighbour", "Q4_boss"]];
    for (let i = 0; i < 40; i++)
      rows.push([i + 1, i < 20 ? "young" : "old", ...[4, 9, 6, 7].map((n, k) => (i % 20 < n + (i < 20 ? 0 : 5 + k) ? 2 : 1))]);
    const m = await withFile(
        "forms.csv",
        rows,
        "# Who says the formal you?\n\n40 people said which word they would use in four situations. Older speakers used the formal word more in all four.",
      ),
      r = ask(m, {
        kind: "sides",
        title: "Older speakers used the formal word more in all four situations",
        finding: "Older speakers used the formal word more in all four situations.",
        measure: "Share who chose the formal word, %",
        strong: ["2"],
        file: {
          table: "forms.csv",
          y: ["Q1_shop", "Q2_doctor", "Q3_neighbour", "Q4_boss"],
          by: "age",
          how: "share",
          times: "100",
          values: ["2"],
          called: [
            { value: "young", name: "Aged 18 to 30" },
            { value: "old", name: "Aged 50 and over" },
            { value: "Q1_shop", name: "Shop assistant" },
            { value: "Q2_doctor", name: "Doctor" },
            { value: "Q3_neighbour", name: "Neighbour" },
            { value: "Q4_boss", name: "Boss" },
          ],
        },
      });
    const own = r.g ? [...names(read(r.g)), ...steps(read(r.g))] : [];
    is(
      "a question's number at the head of a column needn't stand in its name",
      ["Doctor", "Boss", "Shop assistant", "Neighbour"].every((n) => own.includes(n)),
      own.join(" | ") || r.cant,
    );
    is("and a bare code names no column", r.g !== undefined && !own.includes("2"), own.join(" | "));
  }

  /* Four parts measured in each batch. */
  {
    const batches = (heads: string[]) => [
        ["batch", ...heads],
        ...Array.from({ length: 16 }, (_, b) => [b + 1, ...[0, 1, 2, 3].map((k) => (20 + (b > 9 ? 0.4 : 0) + k * 0.1).toFixed(1))]),
      ],
      TEXT =
        "# Does the lathe drift?\n\nFour parts were measured in each of 16 batches. The mean diameter rose from 20.2 mm to 20.6 mm after batch 10.",
      drift = (some: object, called: string[], heads = ["d1", "d2", "d3", "d4"]) => ({
        kind: "lines" as const,
        title: "Mean diameter rose after batch 10",
        finding: "The mean diameter rose after batch 10.",
        measure: "Mean diameter, mm",
        file: { table: "lathe.csv", y: heads, x: "batch", how: "average" as const, called: heads.map((value, k) => ({ value, name: called[k]! })) },
        ...some,
      }),
      m = await withFile("lathe.csv", batches(["d1", "d2", "d3", "d4"]), TEXT),
      a = ask(m, drift({}, ["Part 1", "Part 2", "Part 3", "Part 4"]));
    is("the average of numbered parts is across them: one line", !!a.g && names(read(a.g)).length === 1, refused(a));
    is("with the average of each batch's four", !!a.g && Math.abs((marksOf(read(a.g)).find((q) => q.at === 12)?.v ?? 0) - 20.55) < 1e-9, refused(a));
    const w = await withFile("lathe.csv", batches(["w1", "w2", "w3", "w4"]), TEXT),
      b = ask(w, drift({}, ["Week 1", "Week 2", "Week 3", "Week 4"], ["w1", "w2", "w3", "w4"])),
      c = ask(m, drift({ strong: ["Part 3"] }, ["Part 1", "Part 2", "Part 3", "Part 4"])),
      d = ask(m, drift({}, ["North lathe", "South lathe", "East lathe", "West lathe"]));
    is("four weeks are four lines", !b.g || names(read(b.g)).length === 4, refused(b));
    is("and so are four lathes with names of their own", !d.g || names(read(d.g)).length === 4, refused(d));
    is(
      "parts of which the plan picks one out are the things compared",
      !c.g || names(read(c.g)).length === 4 || names(read(c.g)).length === 1,
      refused(c),
    );
  }

  /* A filter tried from 20 Hz to 200 kHz. */
  {
    const hz = [20, 50, 100, 200, 400, 700, 900, 1100, 1500, 2500, 5000, 20000, 90000, 200000],
      sweep = (at: number[]) =>
        withFile(
          "sweep.csv",
          [["freq_Hz", "gain_pc"], ...at.map((f) => [f, (100 / Math.sqrt(1 + (f / 1000) ** 2)).toFixed(1)])],
          "# A simple filter\n\nThe output was measured at 14 frequencies. It fell to 74.3% of the input at 900 Hz.",
        ),
      ASK = {
        kind: "lines" as const,
        title: "Output fell to 74.3% of the input at 900 Hz",
        finding: "Output fell to 74.3% of the input at 900 Hz.",
        measure: "Output, % of the input",
        file: { table: "sweep.csv", y: ["gain_pc"], x: "freq_Hz", how: "each" as const },
      },
      a = ask(await sweep(hz), ASK);
    is("readings over ten thousandfold, most of them at the foot, stand on a scale of tens", a.g?.recipe.set?.log === "along", refused(a));
    is("and the page says so", !!a.g && /log scale/.test(figure(a.g, [680, 326]).html), refused(a));
    is("a zero has no place on it", !crammed([0, ...hz]));
    is("nor do readings over a hundredfold need one", !crammed([1, 2, 3, 5, 8, 20, 60, 100]));
    is("nor readings that are spread out as they are", !crammed([1, 2000, 4000, 6000, 8000, 10000, 12000]));
    is("nor four of them", !crammed([1, 10, 100, 5000]));
  }

  /* Depth pressed, minute by minute. */
  {
    const rows: (string | number)[][] = [["minute", "surface", "depth_mm"]];
    for (const [s, from, by] of [
      ["Floor", 56, 1.7],
      ["Stretcher", 54, 1.6],
    ] as const)
      for (let i = 0; i < 6; i++) rows.push([i + 1, s, (from - by * i).toFixed(1)]);
    const m = await withFile(
        "depth.csv",
        rows,
        "# Tired hands\n\nCompressions grew shallower: by 8.5 mm on the floor and 8.0 mm on the stretcher between minute 1 and minute 6.",
      ),
      r = ask(m, {
        kind: "lines",
        title: "Compressions grew shallower by 8.5 mm on the floor in six minutes",
        finding: "Compressions grew shallower by 8.5 mm on the floor.",
        measure: "Compression depth, mm",
        acrossName: "Minute",
        strong: ["Floor"],
        file: { table: "depth.csv", y: ["depth_mm"], x: "minute", by: "surface", how: "each" },
      }),
      page = r.g ? figure(r.g, [680, 326]).html.replace(/<[^>]+>/g, "|") : "";
    is("how far a line fell has its unit", /8\.5\smm lower/.test(page), page.match(/[^|]*lower[^|]*/)?.[0] ?? refused(r));
  }

  /* Twelve stops of a walk, whose distances stand in another file. */
  {
    const far = [0, 0.4, 0.8, 1.3, 1.7, 2.2, 3.9, 6.1],
      warm = [21.6, 21.1, 21, 20.6, 18.9, 19.9, 18.6, 17.3],
      walk = csv([["Stop", "Temp_C"], ...warm.map((t, i) => [i + 1, t])]),
      stops = csv([["stop", "distance_km", "land"], ...far.map((d, i) => [i + 1, d.toFixed(1), i % 2 ? "street" : "park"])]),
      WALK =
        "# Is the town warmer than the fields?\n\nI walked out of town one evening with a thermometer and stopped eight times. It was 21.6 C in the centre and 17.3 C in the last field.",
      PLAN = (called: string[]) => ({
        kind: "lines" as const,
        title: "Air was 21.6 C in the centre and 17.3 C in the last field",
        finding: "Air was 21.6 C in the centre and 17.3 C in the last field.",
        measure: "Air temperature, C",
        acrossName: "Distance from the centre, km",
        note: { text: "In the park", on: "", at: "5" },
        file: {
          table: "walk.csv",
          y: ["Temp_C"],
          x: "Stop",
          how: "each" as const,
          called: called.map((name, i) => ({ value: String(i + 1), name })),
        },
      }),
      KM = far.map((d) => `${d} km`),
      both = await files({ "walk.csv": walk, "stops.csv": stops, "report.md": WALK }),
      a = ask(both, PLAN(KM)),
      g = a.g && read(a.g);
    is("stops stand at the distances another table has for them", !!g && g.val("at").join() === far.join(), g ? g.val("at").join() : a.cant);
    is("the scale is named by them", !!g && /km/.test(g.name("at")), g?.name("at"));
    is("and a note on stop 5 is at 1.7 km", !a.note || /1\.7/.test(a.note) || !/\b5\b/.test(a.note), a.note);
    const wrong = ask(both, PLAN(KM.map((d, i) => (i === 3 ? "1.4 km" : d)))),
      alone = ask(await files({ "walk.csv": walk, "report.md": WALK }), PLAN(KM)),
      plain = ask(both, PLAN(far.map((_, i) => `Stop ${i + 1}`)));
    for (const [what, r] of [
      ["one of them is wrong", wrong],
      ["no table has them", alone],
    ] as const) {
      const q = r.g && read(r.g);
      is(
        `where ${what}, they stand at 1 to 8, and the scale isn't said to be in km`,
        !!q && q.val("at").join() === "1,2,3,4,5,6,7,8" && !/km/.test(q.name("at")),
        q ? `${q.val("at").join()} ${q.name("at")}` : r.cant,
      );
    }
    is("names that say no distance change nothing", !!plain.g && read(plain.g).val("at").join() === "1,2,3,4,5,6,7,8", refused(plain));
  }

  /* Two ways of learning, tested twice, with a column for each test. */
  {
    const rows = (a: string, b: string) => [
        ["pupil", "way", a, b],
        ...Array.from({ length: 24 }, (_, i) => [`P${i + 1}`, i < 12 ? 1 : 2, 20 + (i % 3), (i < 12 ? 17 : 12) + (i % 3)]),
      ],
      TEXT =
        "# Does testing yourself help?\n\n24 pupils learned a passage by testing themselves or by rereading it. They wrote down what they knew twice. In the later test the first group knew 18 ideas and the second 13.",
      PLAN = (a: string, b: string, one: string, two: string) => ({
        kind: "lines" as const,
        title: "Pupils who tested themselves knew 18 ideas, the others 13",
        finding: "Pupils who tested themselves knew 18 ideas in the later test, the others 13.",
        measure: "Ideas written down",
        file: {
          table: "recall.csv",
          y: [a, b],
          by: "way",
          how: "average" as const,
          called: [
            { value: a, name: one },
            { value: b, name: two },
            { value: "1", name: "Tested themselves" },
            { value: "2", name: "Reread" },
          ],
        },
      }),
      m = await withFile("recall.csv", rows("recall_5min", "recall_1wk"), TEXT),
      a = ask(m, PLAN("recall_5min", "recall_1wk", "After 5 minutes", "After 1 week"));
    is(
      "a line of two points for each group, with a column for either time, is drawn first and later",
      !!a.g && a.g.recipe.set?.shape === "pairs",
      refused(a),
    );
    is(
      "each average at its own",
      meet(a, "Tested themselves", "After 5 minutes") === 21 &&
        meet(a, "Tested themselves", "After 1 week") === 18 &&
        meet(a, "Reread", "After 5 minutes") === 21 &&
        meet(a, "Reread", "After 1 week") === 13,
      refused(a),
    );
    const b = ask(await withFile("recall.csv", rows("facts", "dates"), TEXT), PLAN("facts", "dates", "Facts", "Dates"));
    is("two columns that are no times are no first and later", !b.g && /needs a column in x/.test(b.cant), refused(b));
  }

  /* Who is asked for advice, from a file of links. */
  {
    const staff = Array.from({ length: 12 }, (_, i) => `S${String(i + 1).padStart(2, "0")}`),
      links: string[][] = [["from", "to"]];
    staff.slice(0, 11).forEach((s, i) => staff.slice(0, 11 - i).forEach((f) => links.push([f, s])));
    const list = csv([["code", "role"], ...staff.map((s, i) => [s, i % 3 ? "adviser" : "manager"])]),
      TEXT = "# Who do colleagues ask?\n\nAll 12 staff said whom they had asked for advice in one week. S01 was asked by 11 colleagues.",
      PLAN = (leave: string[] = []) => ({
        kind: "dots" as const,
        title: "S01 was asked by 11 colleagues",
        finding: "S01 was asked by 11 colleagues.",
        measure: "Colleagues who asked each member of staff",
        file: { table: "links.csv", y: [], by: "to", how: "count" as const, leaveOut: leave.length ? [{ column: "to", values: leave }] : [] },
      }),
      a = ask(await files({ "links.csv": csv(links), "staff.csv": list, "report.md": TEXT }), PLAN()),
      b = ask(await files({ "links.csv": csv(links), "report.md": TEXT }), PLAN()),
      c = ask(await files({ "links.csv": csv(links), "staff.csv": list, "report.md": TEXT }), PLAN(["S11"])),
      long = csv([["code", "role"], ...Array.from({ length: 40 }, (_, i) => [`S${String(i + 1).padStart(2, "0")}`, "adviser"])]),
      d = ask(await files({ "links.csv": csv(links), "staff.csv": long, "report.md": TEXT }), PLAN());
    is("somebody on the project's list whom nobody asked stands at nought", rowOf(a, "S12") === 0 && rowOf(a, "S01") === 11, refused(a));
    is(
      "and the page says why",
      !!a.g && /S12 is on the project\u2019s own list of 12 and has no row here/.test(JSON.stringify(a.g.recipe)),
      refused(a),
    );
    is("without the list nobody is added", !!b.g && rowOf(b, "S12") === null, refused(b));
    is("somebody left out on purpose is left out, and no nought", !!c.g && rowOf(c, "S11") === null && rowOf(c, "S12") === 0, refused(c));
    is("a list that is mostly of others adds nobody", !!d.g && names(read(d.g)).length === 11, refused(d));
  }
});
