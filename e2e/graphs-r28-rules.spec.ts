import { test } from "@playwright/test";
import { type Checked } from "../components/graphs/draw";
import { midSaid, midsOf } from "../components/graphs/draw/asked/marks";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { read } from "../lib/graphs/forms/all";
import { is } from "./graphs";
import { ask, type Out, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

test("r28-rules", async () => {
  /**
   * What the rehearsal of 26 December showed on known projects: a percentage between two things side by side, the parts of a whole, one named stretch, one code in two
   * columns, rows the student took out, and people who answered one question of two. Each rule with its opposite. Every project here is made up.
   */
  const flat = (g: Checked | undefined, w = 720): string =>
      g
        ? figure(g, [w], { id: "q" })
            .html.replace(/<[^>]+>/g, " ")
            .replace(/[\s\u00a0]+/g, " ")
        : "",
    big = (g: Checked | undefined, w = 720): string[] =>
      g
        ? [...figure(g, [w], { id: "q" }).html.matchAll(/<text class="[^"]*gx-f[^"]*"[^>]*>([^<]*)/g)]
            .map((m) => m[1]!.replace(/\u00a0/g, " ").trim())
            .filter(Boolean)
        : [],
    notes = (o: Out): string => (o.g?.recipe.notes ?? []).join(" ").replace(/\u00a0/g, " "),
    title = (o: Out): string => (o.g ? fill(o.g.recipe.title, o.g.recipe) : o.cant),
    mids = (o: Out): string =>
      o.g
        ? midsOf(read(o.g))
            .map((m) => midSaid(read(o.g!), m))
            .join(" ")
        : o.cant;

  /* ---------- "Less" is of the larger, "more" of the smaller ---------- */
  {
    const text =
        "# Iron in cereal\n\n| Cereal | Iron found, mg |\n|---|---|\n| Label says | 8.0 |\n| Own brand | 6.9 |\n\nThe own brand held 6.9 mg and the label says 8.0 mg.\n",
      m = await wrote(text),
      say = (t: string) =>
        ask(m, {
          kind: "dots",
          title: t,
          finding: "The own brand held 6.9 mg of iron and its label says 8.0 mg.",
          measure: "Iron found, mg",
          rows: [
            ["Label says", "8.0"],
            ["Own brand", "6.9"],
          ],
          strong: ["Own brand"],
        });
    is(
      "14% less is of the larger: it goes through",
      !!say("The own brand held 14% less iron than its label says").g,
      say("The own brand held 14% less iron than its label says").cant,
    );
    is(
      "16% more is of the smaller: it goes through",
      !!say("The label promises 16% more iron than was there").g,
      say("The label promises 16% more iron than was there").cant,
    );
    is("16% less is neither, and stops the picture", !say("The own brand held 16% less iron than its label says").g);
    is("14% more is neither, and stops the picture", !say("The label promises 14% more iron than was there").g);
  }

  /* ---------- Letters in brackets name things, and units still are units ---------- */
  {
    const mouth = await wrote("# Mouthwash\n\nMint (A) kept a ring of 17.5 mm, clove (B) one of 12.0 mm and water (C) one of 9.5 mm.\n"),
      lettered = ask(mouth, {
        kind: "dots",
        title: "Mint kept the widest ring, 17.5 mm",
        finding: "Mint kept a ring of 17.5 mm.",
        measure: "Ring with no growth, mm",
        rows: [
          ["Mint (A)", "17.5"],
          ["Clove (B)", "12.0"],
          ["Water (C)", "9.5"],
        ],
        strong: ["Mint (A)"],
      });
    is("(A), (B) and (C) are the names of three dishes", !!lettered.g, lettered.cant);
    const mixed = await wrote(
        "# Circuit\n\n| Reading | Value |\n|---|---|\n| Current (mA) | 17.5 |\n| Voltage (V) | 12.0 |\n| Resistance (Ω) | 9.5 |\n\nThe current was 17.5 mA.\n",
      ),
      q = ask(mixed, {
        kind: "dots",
        title: "The current was 17.5 mA",
        finding: "The current was 17.5 mA.",
        measure: "Reading",
        rows: [
          ["Current (mA)", "17.5"],
          ["Voltage (V)", "12.0"],
          ["Resistance (Ω)", "9.5"],
        ],
        strong: ["Current (mA)"],
      });
    is("milliamps, volts and ohms on one scale are still sent back", !q.g && /unit/i.test(q.cant), q.cant);
  }

  /* ---------- The parts of a whole ---------- */
  {
    const seen: (string | number)[][] = [["site", "bird"]];
    for (const [site, l] of Object.entries({ Wood: [12, 5, 3], Field: [4, 10, 6] }))
      for (const [k, bird] of ["Robin", "Finch", "Crow"].entries()) for (let i = 0; i < l[k]!; i++) seen.push([site, bird]);
    const birds = await withFile("birds.csv", seen, "# Birds\n\nRobins were 60% of the birds in the wood and 20% of those in the field.\n"),
      robins = (measure: string) =>
        ask(birds, {
          kind: "whole",
          title: "Robins were 60% of the birds in the wood",
          finding: "Robins were 60% of the birds in the wood and 20% in the field.",
          measure,
          oneIs: "site",
          strong: ["Robin"],
          file: { table: "T1", x: "site", by: "bird", how: "count" },
        });
    for (const measure of ["Share of birds seen, %", "Birds seen"]) {
      const o = robins(measure);
      is(
        `counts under "${measure}" are worked out as shares`,
        flat(o.g).includes("60%") && !flat(o.g).includes("12%"),
        flat(o.g).slice(0, 400),
        o.cant,
      );
    }
    const secs: (string | number)[][] = [["channel", "topic", "seconds"]];
    for (const [c, l] of Object.entries({ "Channel A": [900, 400, 300, 200], "Channel B": [300, 300, 600, 600] }))
      for (const [k, t] of ["Politics", "World", "Crime", "Sport"].entries())
        for (let i = 0; i < 4; i++) secs.push([c, t, l[k]! / 4 + (i % 2 ? 7 : -7)]);
    const news = await withFile(
        "bulletins.csv",
        secs,
        "# Bulletins\n\nPolitics and world news took 72% of Channel A's time and 33% of Channel B's.\n",
      ),
      o = ask(news, {
        kind: "whole",
        title: "Politics and world took 72% of Channel A's time",
        finding: "Politics and world news took 72% of Channel A's time and 33% of Channel B's.",
        measure: "Share of bulletin time, %",
        oneIs: "channel",
        strong: ["Politics", "World"],
        file: { table: "T1", y: "seconds", x: "channel", by: "topic", how: "sum" },
      });
    is("seconds asked for as shares are shares of all the seconds", big(o.g).includes("72%"), big(o.g).join(" | "), o.cant);
    is("and no share is over a hundred", !/\d,\d{3}%|[2-9]\d{2}%/.test(flat(o.g)), flat(o.g).slice(0, 400));

    const typed = (a: string[], b: string[]) =>
      wrote(
        `# Reasons\n\n| Reason | 2023 | 2024 |\n|---|---|---|\n| Price | ${a[0]} | ${b[0]} |\n| Taste | ${a[1]} | ${b[1]} |\n| Habit | ${a[2]} | ${b[2]} |\n\nPrice rose from ${a[0]} to ${b[0]}.\n`,
      ).then((m) =>
        ask(m, {
          kind: "whole",
          title: `Price rose from ${a[0]} to ${b[0]}`,
          finding: `Price rose from ${a[0]} to ${b[0]}.`,
          measure: "Share of answers, %",
          oneIs: "year",
          strong: ["Price"],
          across: ["Price", "Taste", "Habit"],
          rows: [
            ["2023", ...a],
            ["2024", ...b],
          ] as [string, ...string[]][],
        }),
      );
    const over = await typed(["62%", "41%", "35%"], ["70%", "38%", "30%"]),
      short = await typed(["40%", "25%", "15%"], ["50%", "20%", "12%"]),
      whole = await typed(["45%", "30%", "25%"], ["50%", "30%", "20%"]);
    is("typed percentages that make 138% are no whole", !over.g && over.cant.includes("138%"), over.cant || flat(over.g).slice(0, 200));
    is("nor are some that make 80%", !short.g && short.cant.includes("80%"), short.cant || flat(short.g).slice(0, 200));
    is("and those that make a hundred are", !!whole.g, whole.cant);
  }

  /* ---------- The parts a title speaks of ---------- */
  {
    const table =
        "| Source | 1990 | 2024 |\n|---|---|---|\n| Coal | 59.8 | 1.0 |\n| Nuclear | 21.8 | 14.7 |\n| Oil | 10.0 | 1.1 |\n| Gas | 2.8 | 28.8 |\n| Wind | 5.6 | 54.4 |\n",
      power = (t: string, strong: string[]) =>
        wrote(`# Power\n\n${table}\nFossil fuels made 73% of electricity in 1990 and 31% in 2024.\n`).then((m) =>
          ask(m, {
            kind: "whole",
            title: t,
            finding: "Fossil fuels fell from 73% to 31% of electricity.",
            measure: "Share of electricity, %",
            oneIs: "year",
            strong,
            across: ["Coal", "Nuclear", "Oil", "Gas", "Wind"],
            rows: [
              ["1990", "59.8", "21.8", "10.0", "2.8", "5.6"],
              ["2024", "1.0", "14.7", "1.1", "28.8", "54.4"],
            ],
          }),
        ),
      fossil = await power("Fossil fuels fell from 73% to 31%", ["Coal"]);
    is(
      "fossil fuels are coal, oil and gas: only they make 73% and 31%",
      big(fossil.g).includes("73%") && big(fossil.g).includes("31%"),
      big(fossil.g).join(" | "),
      fossil.cant,
    );
    const order = read(fossil.g!).col("at")!.levels!;
    is("and those three stand first", order.slice(0, 3).sort().join(" ") === "Coal Gas Oil", order.join(" "));
    const wind = await power("Wind made 54.4% of electricity in 2024", ["Wind"]);
    is("a title about one part has nothing added up", !big(wind.g).some((t) => ["73%", "31%"].includes(t)), big(wind.g).join(" | "), wind.cant);
  }
  {
    // 40 and 60 in one year, 30 and 70 in the other: two pairs of parts would make either number, so neither is taken.
    const m = await wrote(
        "# Work\n\n| Job | 2010 | 2020 |\n|---|---|---|\n| Farm | 20 | 15 |\n| Mill | 20 | 15 |\n| Shop | 20 | 15 |\n| Office | 40 | 55 |\n\nOld trades fell from 40% to 30%.\n",
      ),
      o = ask(m, {
        kind: "whole",
        title: "Old trades fell from 40% to 30%",
        finding: "Old trades fell from 40% to 30% of jobs.",
        measure: "Share of jobs, %",
        oneIs: "year",
        strong: [],
        across: ["Farm", "Mill", "Shop", "Office"],
        rows: [
          ["2010", "20", "20", "20", "40"],
          ["2020", "15", "15", "15", "55"],
        ],
      });
    is("a group name that several sets of parts bear out makes none of them large", !big(o.g).includes("30%"), big(o.g).join(" | "), o.cant);
  }

  /* ---------- One stretch that the finding names ---------- */
  {
    const rows: (string | number)[][] = [["period", "group", "tokens"]];
    for (let t = 1; t <= 10; t++)
      for (let i = 0; i < 4; i++) {
        rows.push([t, "Fines", (t < 6 ? 8 + t : 14) + (i % 2 ? 1 : -1)]);
        rows.push([t, "No fines", (t < 6 ? 11 - t : 5) + (i % 2 ? 1 : -1)]);
      }
    const m = await withFile(
        "rounds.csv",
        rows,
        "# Sharing\n\nI compared the group averages over periods 6 to 10. These were 14.0 tokens with fines and 5.0 without.\n",
      ),
      say = (t: string, finding: string) =>
        ask(m, {
          kind: "lines",
          title: t,
          finding,
          measure: "Tokens given",
          acrossName: "Period",
          strong: ["Fines"],
          file: { table: "T1", x: "period", y: "tokens", by: "group", how: "average" },
        }),
      o = say(
        "With fines, periods 6 to 10 averaged 14.0 tokens against 5.0",
        "Over periods 6 to 10 players gave 14.0 tokens with fines and 5.0 without.",
      );
    is("the averages of the one stretch are drawn for both lines", mids(o) === "14.0 5.0" || mids(o) === "5.0 14.0", mids(o), o.cant);
    is(
      "and they are the large numbers",
      big(o.g).some((t) => t.startsWith("14.0")),
      big(o.g).join(" | "),
    );
  }
  {
    const depth: (string | number)[][] = [["depth_cm", "pieces"]];
    for (let d = 0; d <= 120; d += 4) depth.push([d, d >= 40 && d <= 56 ? [60, 90, 120, 90, 60][(d - 40) / 4]! : 8 + ((d / 4) % 3)]);
    const text = "# Charcoal\n\nBetween 40 and 56 cm down the charcoal averages 84 pieces, compared with 9 in the rest of the core.\n",
      core = await withFile("core.csv", depth, text),
      say = (t: string) =>
        ask(core, {
          kind: "lines",
          title: t,
          finding: "Charcoal averages 84 pieces between 40 and 56 cm.",
          measure: "Charcoal pieces in each sample",
          acrossName: "Depth, cm",
          file: { table: "T1", x: "depth_cm", y: "pieces", how: "each" },
        }),
      o = say("Charcoal jumps to 84 pieces between 40 and 56 cm");
    is("the only line has its average drawn over its one named stretch", mids(o) === "84", mids(o), o.cant);
    // Depth goes down the page, so the average of a stretch of it stands upright. Along a path it lies level.
    is("which one line says of itself", /The upright line is the average/.test(flat(o.g)), flat(o.g).slice(0, 300));
    const path = ask(
      await withFile("path.csv", [["distance_m", "pieces"], ...depth.slice(1)], text.replace("cm down", "m along").replace("core", "path")),
      {
        kind: "lines",
        title: "Charcoal jumps to 84 pieces between 40 and 56 m",
        finding: "Charcoal averages 84 pieces between 40 and 56 m.",
        measure: "Charcoal pieces in each sample",
        acrossName: "Distance along the path, m",
        file: { table: "T1", x: "distance_m", y: "pieces", how: "each" },
      },
    );
    is("along a path it lies level", mids(path) === "84" && /The level line is the average/.test(flat(path.g)), mids(path), path.cant);
    const peak = say("Charcoal peaks at 120 pieces, 48 cm down");
    is("a title about the peak alone has no average drawn", mids(peak) === "", mids(peak), peak.cant);
  }

  /* ---------- One code, two columns ---------- */
  {
    const rows: (string | number)[][] = [["person", "price", "frame", "intent"]];
    let k = 0;
    for (const [price, frame, v] of [
      [1, 1, 5],
      [1, 2, 4],
      [2, 1, 3],
      [2, 2, 6],
    ] as const)
      for (let i = 0; i < 6; i++) rows.push([`P${++k}`, price, frame, v + (i % 3) - 1]);
    const m = await withFile(
        "offers.csv",
        rows,
        "# Offers\n\nPrice was 1 for a low price and 2 for a high price. Frame was 1 for a percentage off and 2 for money off. For the low price a percentage off scored 5.0 against 4.0.\n",
      ),
      o = ask(m, {
        kind: "sides",
        title: "On a low price, a percentage off scored 5.0 against 4.0",
        finding: "On a low price a percentage off scored 5.0 and money off 4.0.",
        measure: "Intention to buy, 1 to 7",
        strong: ["Percentage off"],
        file: {
          table: "T1",
          x: "frame",
          by: "price",
          y: "intent",
          how: "average",
          called: [
            { value: "1", name: "Percentage off" },
            { value: "2", name: "Money off" },
            { value: "1", name: "Low price" },
            { value: "2", name: "High price" },
          ],
        },
      }),
      words = flat(o.g);
    is(
      "1 and 2 have the names of their own column",
      ["Low price", "High price", "Percentage off", "Money off"].every((n) => words.includes(n)),
      words.slice(0, 400),
      o.cant,
    );
  }

  /* ---------- Rows the student took out ---------- */
  {
    const rows: (string | number)[][] = [["person", "group", "months"]];
    for (let i = 0; i < 8; i++) rows.push([`A${i}`, "Employed", 10 + (i % 3)], [`B${i}`, "Unemployed", 12 + (i % 3)]);
    rows.push(["B9", "Unemployed", 60]);
    const text =
        "# Sentences\n\nI removed one who entered 60 months, which was outside the range given, leaving 16. The employed averaged 10.9 months and the unemployed 12.9 months.\n",
      m = await withFile("survey.csv", rows, text),
      say = (how: "average" | "each") =>
        ask(m, {
          kind: "dots",
          title: how === "average" ? "The unemployed got 12.9 months and the employed 10.9" : "Most gave between 10 and 14 months",
          finding: "The employed averaged 10.9 months and the unemployed 12.9.",
          measure: "Sentence, months",
          file: { table: "T1", x: how === "average" ? "group" : "person", y: "months", how },
        }),
      o = say("average");
    is("somebody the write-up took out isn't in the average", /12\.9/.test(title(o)) && !flat(o.g).includes("60"), title(o), notes(o));
    is("which is said behind the press", /1 row is left out, as the write-up says/.test(notes(o)), notes(o));
    const all = say("each");
    is("a picture of everybody still has them", all.v.includes(60), all.v.join(" "), all.cant);
  }
  {
    const rows: (string | number)[][] = [["case", "result"]];
    for (const [i, r] of ["pass", "pass", "pass", "pass", "pass", "pass", "pass", "fail", "fail", "blocked"].entries()) rows.push([`T${i + 1}`, r]);
    const m = await withFile(
        "cases.csv",
        rows,
        "# Testing\n\nAll 10 cases were tried. 7 passed, 2 failed and 1 was blocked: T8 was left out of the first run by mistake and failed later.\n",
      ),
      o = ask(m, {
        kind: "whole",
        title: "7 of 10 cases passed",
        finding: "7 of the 10 test cases passed.",
        measure: "Test cases",
        oneIs: "test case",
        strong: ["pass"],
        file: { table: "T1", by: "result", how: "count" },
      });
    is(
      "where the numbers only work with a row in, it stays in",
      !!o.g && o.v.reduce((a: number, v) => a + (v ?? 0), 0) === 10,
      o.v.join(" "),
      o.cant,
    );
  }

  /* ---------- People who answered one of two questions ---------- */
  {
    const rows: (string | number)[][] = [["visitor", "importance", "performance"]];
    for (let i = 0; i < 12; i++) rows.push([`V${i + 1}`, 4 + (i % 2), 2 + (i % 3)]);
    rows.push(["V13", 5, ""], ["V14", 5, ""], ["V15", "", 1]);
    const said = (a: string, b: string) => `# Signs\n\nVisitors gave the signs ${a} for importance but only ${b} for performance.\n`,
      // Everybody: importance (54 + 10) / 14 = 4.571, performance (36 + 1) / 13 = 2.846. Those who answered both: 4.50 and 3.00.
      go = async (a: string, b: string) =>
        ask(await withFile("signs.csv", rows, said(a, b)), {
          kind: "pairs",
          title: `Signs were rated ${a} for importance and ${b} for performance`,
          finding: `Signs were rated ${a} for importance and ${b} for performance.`,
          measure: "Rating, 1 to 5",
          oneIs: "visitor",
          file: {
            table: "T1",
            y: ["importance", "performance"],
            how: "each",
            called: [
              { value: "importance", name: "Importance" },
              { value: "performance", name: "Performance" },
            ],
          },
        }),
      all = await go("4.57", "2.85"),
      both = await go("4.50", "3.00");
    is("where the write-up counts everybody who answered, so does the picture", mids(all) === "4.57 2.85", mids(all), all.cant);
    is(
      "and it says that three have one number only",
      /3 rows have only one of the two numbers, and count in its average/.test(notes(all)),
      notes(all),
    );
    is("where it counts those who answered both, so does the picture", mids(both) === "4.50 3.00", mids(both), both.cant);
    is("and the three are left out and told", /3/.test(notes(both)) && !/count in its average/.test(notes(both)), notes(both));
    is("every title keeps the student's own numbers", title(all).includes("4.57") && title(both).includes("4.50"), title(all), title(both));
  }

  /* ---------- How far apart two things are is no place ---------- */
  {
    const rows = (name: string): (string | number)[][] => [
        [name, "volts"],
        ...Array.from({ length: 21 }, (_, i) => [i * 0.25 - 2.5, Math.round(100 * (2 + 2 * Math.cos((i - 10) * 0.9))) / 100]),
      ],
      go = async (heading: string, acrossName: string, t: string) =>
        ask(
          await withFile(
            "scan.csv",
            rows(heading),
            "# Slits\n\nThe slits are 0.25 mm apart, which is what the label says. The sensor read 4.00 V in the middle.\n",
          ),
          {
            kind: "lines",
            title: t,
            finding: t,
            measure: "Sensor reading, V",
            acrossName,
            file: { table: "T1", x: heading, y: "volts", how: "each" },
          },
        ),
      bold = (o: Out): string =>
        o.g ? [...figure(o.g, [720], { id: "q" }).html.matchAll(/<text class="[^"]*gx-b[^"]*"[^>]*>([^<]*)/g)].map((m) => m[1]).join(" | ") : o.cant,
      slits = await go("position_mm", "Position on the screen, mm", "The bands show slits 0.25 mm apart"),
      magnets = await go("distance_mm", "Distance between the magnets, mm", "The pull is still strong 0.25 mm apart");
    is("slits 0.25 mm apart are no place on a scale of positions", !!slits.g && !bold(slits).includes("0.25"), bold(slits));
    is("on a scale of distances between two magnets it is one", bold(magnets).includes("0.25"), bold(magnets));
  }
});
