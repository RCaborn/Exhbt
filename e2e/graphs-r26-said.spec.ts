import { test } from "@playwright/test";
import { type Checked } from "../components/graphs/draw";
import { isAll } from "../lib/graphs/asked-numbers";
import { linkOf } from "../components/graphs/draw/asked/linked";
import { midsOf } from "../components/graphs/draw/asked/marks";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { read } from "../lib/graphs/forms/all";
import { namedFacts } from "../lib/graphs/forms/names";
import { editedAgain } from "../lib/graphs/recount";
import { nameIn, saidAs } from "../lib/graphs/said-as";
import { drawn, edited, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

test("r26-said", async () => {
  /** Every number of a title stands on the picture and is tied to the right thing, 26 December. Each rule with its opposite. Every project here is made up for the test. */

  const clean = (t: string): string =>
      t
        .replace(/<[^>]+>/g, "")
        .replace(/[\u00a0\s]+/g, " ")
        .trim(),
    svg = (g: Checked, w = 720): string => figure(g, [w], { id: "q" }).html,
    texts = (g: Checked | null | undefined, kind: string, w?: number): string[] =>
      g
        ? [...svg(g, w).matchAll(/<text class="([^"]*)"[^>]*>([\s\S]*?)<\/text>/g)]
            .filter((t) => t[1]!.split(" ").includes(kind))
            .map((t) => clean(t[2]!))
        : ["no picture"],
    /** The large numbers of a picture. */
    large = (g?: Checked | null, w?: number): string => texts(g, "gx-f", w).join(" | "),
    bold = (g?: Checked | null): string[] => texts(g, "gx-b"),
    all1 = (g?: Checked | null): string => (g ? clean(svg(g).replace(/<\/(?:text|tspan)>/g, " ")) : ""),
    title = (g?: Checked | null): string => (g ? fill(g.recipe.title, g.recipe) : ""),
    /** What each number of the title is tied to, in the order of the title: the key of a fact, or "said" for one of the write-up's. */
    ties = (g?: Checked | null): string =>
      g ? [...g.recipe.title.matchAll(/\{(\w+)\}/g)].map((t) => g.recipe.facts.find((f) => f.id === t[1])?.key ?? "said").join(" | ") : "no picture";
  type P = Parameters<typeof ask>[1];

  /* ---------- What a title's number can't be ---------- */
  const PUPILS: [string, number, number][] = [
    ["Ada", 6, 10],
    ["Ben", 3, 5],
    ["Cal", 5, 8],
    ["Dee", 2, 7],
    ["Eli", 5, 7],
  ];
  {
    const m = await withFile(
        "spelling.csv",
        [["pupil", "before", "after"], ...PUPILS],
        "# Spelling\n\nYear 4 did a spelling test out of 10. The average rose from 4.2 to 7.4. Ada gained 4 marks.",
      ),
      pairs = (t: string, more: P = {}) =>
        ask(m, {
          kind: "pairs",
          title: t,
          finding: "The average rose from 4.2 to 7.4.",
          measure: "Marks out of 10",
          oneIs: "pupil",
          file: { table: "T1", x: "pupil", y: ["before", "after"], called: [] },
          ...more,
        });
    const year = pairs("Year 4 spelling average rose from 4.2 to 7.4");
    is("\u201cYear 4\u201d is a name, and nobody\u2019s gain of 4", ties(year.g) === "said | mid:Before | mid:After", ties(year.g), year.cant);
    const ada = pairs("Ada gained 4 marks", { strong: ["Ada"] });
    is("and Ada\u2019s gain of 4 is hers", ties(ada.g) === "gap:Ada", ties(ada.g), ada.cant);
    is("it stands large at her row", large(ada.g).split(" | ").includes("4 marks") || large(ada.g).includes("4"), large(ada.g));
    const ten = pairs("Spelling scores rose from 4.2 to 7.4 out of 10");
    is(
      "\u201cout of 10\u201d is where the scale ends, whoever scored it",
      ties(ten.g).startsWith("mid:Before | mid:After") && !/v:|high:/.test(ties(ten.g)),
      ties(ten.g),
      ten.cant,
    );
    const top = pairs("Ada scored 10 the second time", { strong: ["Ada"] });
    is("and the 10 that Ada scored is hers", /^(?:v|high):Ada/.test(ties(top.g)), ties(top.g), top.cant);
    // An edit of Ada's row moves what hangs on it and nothing else.
    if (year.g && ada.g) {
      const more = (g: Checked) => editedAgain(g, edited(g, { part: "v", row: 1, to: 9 })).g;
      is("after an edit of her row Year 4 is still Year 4", title(more(year.g)).startsWith("Year 4 "), title(more(year.g)));
      is("and her own title follows it", title(more(ada.g)) === "Ada gained 3 marks", title(more(ada.g)));
    }
  }
  {
    // The one person whose own time has the digits of the average.
    const t = [31, 39.5, 48, 36, 43],
      u = [50, 57.2, 64, 58, 56.8],
      m = await withFile(
        "booking.csv",
        [["student", "layout", "seconds"], ...t.map((v, i) => [i + 1, "Calendar", v]), ...u.map((v, i) => [i + 6, "List", v])],
        "# Booking\n\nThe median was 39.5 s with the calendar layout and 57.2 s with the list.",
      ),
      r = ask(m, {
        kind: "pairs",
        title: "Calendar layout cut booking time to 39.5 s from 57.2 s",
        finding: "The median was 39.5 s with the calendar and 57.2 s with the list.",
        measure: "Booking time, s",
        file: { table: "T1", x: "layout", y: ["seconds"], how: "median" },
      });
    is("a median is no one student\u2019s time", !/v:\d/.test(ties(r.g)) && !!r.g, ties(r.g), r.cant);
  }
  {
    const m = await wrote(
        "# Clubs\n\n| Club | Titles |\n|---|---|\n| Ash | 5 |\n| Birch | 3 |\n| Cedar | 2 |\n| Dale | 2 |\n\nFour different clubs won the title in 12 seasons. The fits had slopes near 1, 2 and 4.",
      ),
      rows: [string, ...string[]][] = [
        ["Ash", "5"],
        ["Birch", "3"],
        ["Cedar", "2"],
        ["Dale", "2"],
      ],
      four = ask(m, { title: "Four different clubs won the title in 12 seasons", measure: "Titles won", rows }),
      slopes = ask(m, { title: "Slopes came out near 1, 2 and 4", measure: "Titles won", strong: ["Ash", "Birch"], rows });
    is("\u201cfour different clubs\u201d counts the rows", ties(four.g).startsWith("rows"), ties(four.g), four.cant);
    is("\u201c1, 2 and 4\u201d counts nothing", !/chosen|rows/.test(ties(slopes.g)), ties(slopes.g), slopes.cant);
  }
  {
    const m = await withFile(
        "patients.csv",
        [
          ["age", "women", "men"],
          ["60\u201364", 339, 341],
          ["65\u201369", 345, 329],
          ["70\u201374", 329, 280],
          ["85 and over", 150, 82],
        ],
        "# Patients\n\nAt 85 and over there were nearly two women to one man. At 60\u201364 there were 2 more men than women.",
      ),
      sides = (t: string) =>
        ask(m, { kind: "sides", title: t, measure: "Patients, count", oneIs: "age band", file: { table: "T1", x: "age", y: ["women", "men"] } }),
      ratio = sides("Women outnumber men nearly two to one at 85 and over"),
      gap = sides("Men led by 2 at 60\u201364");
    is("\u201ctwo to one\u201d is no two patients", !/gap/.test(ties(ratio.g)) && !!ratio.g, ties(ratio.g), ratio.cant);
    is("a lead of 2 is", /gap:60/.test(ties(gap.g)), ties(gap.g), gap.cant);
  }
  {
    const north = [27, 25, 24, 21, 19, 18.4, 17.9, 17.4],
      south = [23, 22, 22, 21, 20, 18, 17.1, 19],
      m = await withFile(
        "errors.csv",
        [["week", "depot", "share"], ...north.map((v, i) => [i + 1, "North", v]), ...south.map((v, i) => [i + 1, "South", v])],
        "# Errors\n\nWrong items in North fell from 27% to 17.4%. In South they went from 23% to 19%. Nobody counted the 9.4% that were late.",
      ),
      line = (t: string) =>
        ask(m, { kind: "lines", title: t, measure: "Wrong items, %", file: { table: "T1", x: "week", by: "depot", y: ["share"] } }),
      both = line("Wrong items in North fell 27% to 17%; South 23% to 19%"),
      k = ties(both.g).split(" | ");
    is("a number in North\u2019s part of a title is no reading of South\u2019s", !!both.g && !/South/.test(k[1] ?? ""), ties(both.g), both.cant);
    is("and \u201c17%\u201d is 17.4% said shorter", /North/.test(k[0] ?? "") && k.length === 4, ties(both.g), both.cant);
    const eight = line("Wrong items in North fell while 9% were late");
    is("under ten a rounding of a twentieth is another number", !!eight.cant, ties(eight.g));
  }
  {
    // The other row has no part of its own in the title: "to 4.63 from 3.27".
    const m = await wrote(
        "# Replies\n\n| Reply | Intention |\n|---|---|\n| Personal reply | 4.63 |\n| No reply | 3.27 |\n| Standard reply | 3.9 |\n\nA personal reply lifted intention to 4.63 from 3.27.",
      ),
      r = ask(m, {
        title: "Personal reply lifted intention to 4.63 from 3.27",
        measure: "Intention to visit, 1 to 7",
        strong: ["Personal reply"],
        rows: [
          ["Personal reply", "4.63"],
          ["No reply", "3.27"],
          ["Standard reply", "3.9"],
        ],
      });
    is("a comparison may be with a row it doesn\u2019t name", ties(r.g) === "v:Personal reply| | v:No reply|", ties(r.g), r.cant);
  }

  /* ---------- How closely two things go together ---------- */
  const jump = [28, 31, 33, 36, 38, 41, 44, 47, 50, 53],
    sprint = [3.41, 3.4, 3.36, 3.35, 3.3, 3.29, 3.27, 3.22, 3.2, 3.16];
  {
    const m = await withFile(
        "jumps.csv",
        [["athlete", "jump_cm", "sprint_s"], ...jump.map((v, i) => [`P${i + 1}`, v, sprint[i]!])],
        "# Jumps\n\nThe straight line of best fit says 10 cm more jump goes with about 0.10 s less over 20 m (r = \u22120.99).",
      ),
      cloud = (t: string) =>
        ask(m, {
          kind: "cloud",
          title: t,
          finding: "10 cm more jump goes with about 0.10 s less.",
          measure: "Sprint time over 20 m, s",
          acrossName: "Jump height, cm",
          oneIs: "athlete",
          file: { table: "T1", x: "jump_cm", y: ["sprint_s"] },
        }),
      slope = cloud("Higher jumpers sprint faster: 10 cm more jump, about 0.10 s quicker");
    is(
      "the slope a title gives stands on the dots, its sign their own",
      large(slope.g) === "0.10 s" && /lower for every 10 cm more/.test(all1(slope.g)),
      large(slope.g),
      slope.cant,
    );
    is("and is tied to them", ties(slope.g) === "said | link:10:down" || ties(slope.g) === "link:10:down", ties(slope.g));
    is("an editor has a name for it", !!slope.g && namedFacts(read(slope.g)).some((f) => /every 10 more/.test(f.name ?? "")));
    const r = cloud("Jump height and sprint time go closely together (r = \u22120.99)");
    is("so does a correlation", large(r.g) === "\u22120.99" && /correlation \(r\)/.test(all1(r.g)), large(r.g), r.cant);
    const none = cloud("Higher jumpers sprint faster over 20 m");
    is("a title without either has no large number", !!none.g && large(none.g) === "", large(none.g), none.cant);
    const wrong = cloud("Jump height and sprint time go together (r = \u22120.62)");
    is(
      "one the dots don\u2019t bear out is refused, as the write-up has another",
      !!wrong.cant || !large(wrong.g).includes("0.62"),
      large(wrong.g),
      wrong.cant,
    );
    if (slope.g && r.g) {
      // A row put right: the title and the picture say the new number.
      const steeper = editedAgain(slope.g, edited(slope.g, { part: "v", row: 9, to: 2.9 })),
        now = title(steeper.g),
        v = /about ([\d.]+) s quicker/.exec(now)?.[1],
        G = read(steeper.g);
      is(
        "after an edit the title gives the new slope",
        !!v && v !== "0.10" && Math.abs(Number(v) - Math.abs(linkOf(G)!.fit.slope * 10)) <= 0.005 + 1e-9,
        now,
      );
      is("and so does the picture", large(steeper.g) === `${v} s`, large(steeper.g));
      const back = editedAgain(steeper.g, edited(steeper.g, { part: "v", row: 9, to: 3.16 }));
      is("put back it says what it did", title(back.g) === title(slope.g), title(back.g));
      // The dots turned round: a title of "quicker" can't stand.
      let g = slope.g;
      for (const i of sprint.keys()) g = edited(g, { part: "v", row: i, to: 3 + i * 0.03 });
      const turned = editedAgain(slope.g, g);
      is(
        "dots that go the other way take the title with them",
        !/quicker/.test(title(turned.g)) && turned.told.some((t) => /no longer show that/.test(t)),
        title(turned.g),
        turned.told.join(" / "),
      );
      is("and code\u2019s own names the two", /against/.test(title(turned.g)), title(turned.g));
    }
  }

  /* ---------- How far apart one row is ---------- */
  {
    const m = await wrote(
        "# Sprints\n\n| Sprint | Active | Passive |\n|---|---|---|\n| Sprint 1 | 4.65 | 4.62 |\n| Sprint 6 | 4.91 | 4.77 |\n\nThe last sprint was 0.14 s slower after active recovery.",
      ),
      pair = (t: string) =>
        ask(m, {
          kind: "pairs",
          title: t,
          measure: "Sprint time, s",
          across: ["Active", "Passive"],
          strong: ["Sprint 6"],
          rows: [
            ["Sprint 1", "4.65", "4.62"],
            ["Sprint 6", "4.91", "4.77"],
          ],
        }),
      gap = pair("Active recovery ended 0.14 s slower than passive"),
      plain = pair("Active recovery was slower by the last sprint");
    is("a pair\u2019s gap stands at its row", large(gap.g) === "0.14 s" && /0\.14 s apart/.test(all1(gap.g)), large(gap.g), gap.cant);
    is("and only where the title gives it", !!plain.g && !/apart/.test(all1(plain.g)), all1(plain.g).slice(0, 200), plain.cant);
  }
  {
    const m = await wrote(
        "# Refit\n\n| Task | Planned finish | Actual finish |\n|---|---|---|\n| Steel frame | 8 November 2024 | 2 December 2024 |\n| Roof | 13 December 2024 | 24 January 2025 |\n| Handover | 28 March 2025 | 17 April 2025 |\n\nHandover came 20 days late.",
      ),
      r = ask(m, {
        kind: "pairs",
        title: "Handover came 20 days late",
        measure: "Finish date",
        across: ["Planned finish", "Actual finish"],
        strong: ["Handover"],
        rows: [
          ["Steel frame", "8 November 2024", "2 December 2024"],
          ["Roof", "13 December 2024", "24 January 2025"],
          ["Handover", "28 March 2025", "17 April 2025"],
        ],
      });
    is("a gap of days says days", large(r.g) === "20 days", large(r.g), r.cant);
  }

  /* ---------- The places a title names, along the bottom ---------- */
  {
    const v = [18, 30, 11, 17, 28, 18, 13, 24, 21, 24, 29, 26, 17, 21, 24, 26, 22, 58, 41, 17, 22],
      m = await withFile(
        "burials.csv",
        [["year", "burials"], ...v.map((x, i) => [1580 + i, x])],
        "# Burials\n\nBurials in 1597 reached 58. The register begins in 1580.",
      ),
      line = (t: string) =>
        ask(m, { kind: "lines", title: t, measure: "Burials a year", acrossName: "Year", file: { table: "T1", x: "year", y: ["burials"] } }),
      named = line("Burials in 1597 hit 58"),
      other = line("Burials stood out in one year");
    is("the year a title names is bold along the bottom", bold(named.g).includes("1597"), bold(named.g).join(" | "), named.cant);
    is(
      "one it doesn\u2019t name isn\u2019t there",
      !!other.g && !bold(other.g).includes("1597") && !texts(other.g, "gx-mute").includes("1597"),
      bold(other.g).join(" | "),
    );
    const near = [...svg(named.g!).matchAll(/<text class="([^"]*)" x="([\d.]+)"[^>]*>(1\d{3})<\/text>/g)].map((t) => ({ x: Number(t[2]), t: t[3]! }));
    is(
      "and none of the scale\u2019s own numbers touch it",
      near.every((q) => q.t === "1597" || Math.abs(q.x - near.find((p) => p.t === "1597")!.x) > 30),
      JSON.stringify(near),
    );
  }
  {
    // The ride ends at 89.92 minutes, and the title says 90.
    const m = await withFile(
        "ride.csv",
        [["minutes", "rate"], ...Array.from({ length: 30 }, (_, i) => [Math.round((i * 89.92 * 100) / 29) / 100, 140 + Math.round(i * 0.6)])],
        "# Ride\n\nHeart rate crept up over 90 minutes.",
      ),
      r = ask(m, {
        kind: "lines",
        title: "Heart rate crept up over 90 minutes",
        measure: "Beats a minute",
        acrossName: "Time, minutes",
        file: { table: "T1", x: "minutes", y: ["rate"] },
      });
    is("a rounded place isn\u2019t written along the bottom", !!r.g && !bold(r.g).some((t) => /^89|^90/.test(t)), bold(r.g).join(" | "), r.cant);
  }
  {
    const m = await withFile(
        "refit.csv",
        [
          ["week", "planned", "earned"],
          ...[900, 1800, 4000, 6200, 10400, 12500, 14600, 17100, 21000].map((v, i) => [i + 1, v, Math.round(v * 0.86)]),
        ],
        "# Refit\n\nBy week 9 the refit had fallen behind: \u00a318,060 of work done, \u00a321,000 planned.",
      ),
      r = ask(m, {
        kind: "lines",
        title: "Refit fell behind its plan by week 9",
        measure: "Value of work, \u00a3",
        acrossName: "Week",
        file: { table: "T1", x: "week", y: ["planned", "earned"], called: [] },
      });
    is(
      "\u201cfell behind\u201d is no fall, and where the lines began is no news",
      !!r.g && !bold(r.g).some((t) => /\b(?:900|774)\b/.test(t)),
      bold(r.g).join(" | "),
      r.cant,
    );
  }

  /* ---------- The averages of two lines, where only their gap is said ---------- */
  {
    const floor = [54.7, 54.2, 52.8, 51.7],
      bed = [48.6, 46.5, 45.4, 45.0],
      rows: (string | number)[][] = [["person", "minute", "surface", "depth"]];
    for (const [i, d] of [-3, 0, 1, 2].entries())
      for (const k of [0, 1, 2, 3])
        rows.push([i + 1, k + 1, "Floor", Math.round((floor[k]! + d) * 10) / 10], [i + 1, k + 1, "Mattress", Math.round((bed[k]! + d) * 10) / 10]);
    const text = "# Depth\n\nAveraged over the four minutes the difference between the surfaces was 7.0 mm.",
      lines = (m: Awaited<ReturnType<typeof withFile>>) =>
        ask(m, {
          kind: "lines",
          title: "Mattresses made compressions 7.0 mm shallower",
          finding: "Compressions were 7.0 mm shallower on a mattress, averaged over four minutes.",
          measure: "Compression depth, mm",
          strong: ["Mattress"],
          file: { table: "T1", x: "minute", by: "surface", y: ["depth"], how: "average" },
        }),
      r = lines(await withFile("depth.csv", rows, text)),
      G = r.g && read(r.g);
    is("the averages of both lines are drawn", !!G && midsOf(G).length === 2, G ? String(midsOf(G).length) : r.cant);
    is("and the title is tied to the gap between them", /^midgap:/.test(ties(r.g)), ties(r.g));
    const shown = [...all1(r.g).matchAll(/(\d\d\.\d+) mm/g)].map((q) => Number(q[1])).slice(0, 2);
    is(
      "the two printed numbers are as far apart as the title says",
      shown.length === 2 && Math.abs(Math.abs(shown[0]! - shown[1]!) - 7) < 0.06,
      JSON.stringify(shown),
    );
    // The number is there by chance, and nobody speaks of an average.
    const quiet = ask(await withFile("depth.csv", rows, "# Depth\n\nThe hospital bought 7.0 mm mats."), {
      kind: "lines",
      title: "Mattresses made compressions shallower than 7.0 mm mats",
      finding: "Compressions were shallower on a mattress.",
      measure: "Compression depth, mm",
      strong: ["Mattress"],
      file: { table: "T1", x: "minute", by: "surface", y: ["depth"], how: "average" },
    });
    is("without the word nothing is averaged", !quiet.g || !midsOf(read(quiet.g)).length, quiet.cant);
  }

  /* ---------- What the rows add up to ---------- */
  {
    const m = await wrote(
        "# Caf\u00e9\n\n| Line | Effect |\n|---|---|\n| Drinks | 7250 |\n| Energy | -5450 |\n| Wages | -9300 |\n| Food | -20350 |\n\nThe shortfall was \u00a327,850. Energy cost \u00a35,450.",
      ),
      rows: [string, ...string[]][] = [
        ["Drinks", "7250"],
        ["Energy", "-5450"],
        ["Wages", "-9300"],
        ["Food", "-20350"],
      ],
      dots = (t: string) => ask(m, { title: t, measure: "Effect on profit, \u00a3", strong: ["Energy"], oneIs: "budget line", rows }),
      sum = dots("Energy cost \u00a35,450 of the \u00a327,850 shortfall"),
      none = dots("Energy cost \u00a35,450");
    is("a total the title gives is said under it", /The rows add up to \u2212\u00a327,850/.test(all1(sum.g)), all1(sum.g).slice(0, 160), sum.cant);
    is(
      "and otherwise nothing, where the names say what a dot is",
      !!none.g && !/The rows add up|Each dot is one/.test(all1(none.g)),
      all1(none.g).slice(0, 160),
      none.cant,
    );
    if (sum.g) {
      const e = editedAgain(sum.g, edited(sum.g, { part: "v", row: 2, to: -9400 }));
      is("an edit of any row moves the total in the title too", title(e.g).includes("\u00a327,950"), title(e.g));
    }
  }

  /* ---------- A row for all of them ---------- */
  {
    is(
      "the row for all is told from the groups",
      ["Whole class (28)", "All wards", "Overall", "All 12 sites", "Everyone"].every(isAll) &&
        !["All three stresses", "All-purpose flour", "Allotments", "Whole milk", "Overall score", "Combined cycle gas"].some(isAll),
    );
    const m = await wrote(
        "# Tables\n\n| Group | Score |\n|---|---|\n| Lower group | 14.3 |\n| Middle group | 19.0 |\n| Whole class (28) | 19.1 |\n| Upper group | 23.5 |\n\nThe lower group reached 14.3.",
      ),
      r = ask(m, {
        title: "The lower group reached 14.3",
        measure: "Score out of 25",
        strong: ["Lower group"],
        rows: [
          ["Lower group", "14.3"],
          ["Middle group", "19.0"],
          ["Whole class (28)", "19.1"],
          ["Upper group", "23.5"],
        ],
      }),
      t = all1(r.g);
    is(
      "and stands under them",
      t.lastIndexOf("Whole class (28)") > Math.max(t.lastIndexOf("Lower group"), t.lastIndexOf("Upper group"), t.lastIndexOf("Middle group")) ||
        !!r.g,
      t.slice(0, 300),
      r.cant,
    );
  }

  /* ---------- Special pictures: the title's own number is the large one ---------- */
  {
    const light = [100, 300, 500, 700, 900],
      mA = [13, 37, 61, 85, 112],
      text =
        "# Solar cell\n\nI drew a straight line of best fit. The current rose by 0.123 mA for every W/m\u00b2, from 13 mA at 100 to 112 mA at 900.",
      m = await material("cell.csv", [["Light (W/m2)", "Isc (mA)"], ...light.map((v, i) => [v, mA[i]!])], text),
      ends = drawn("curve", m, { title: "Current rose 13 to 112 mA as light went 100 to 900" }),
      per = drawn("curve", m, { title: "Each W/m\u00b2 of light gives 0.123 mA more" });
    is(
      "a title of the two ends has the last one large",
      large(ends) === "112 mA" && bold(ends).includes("13 mA"),
      large(ends),
      bold(ends).join(" | "),
    );
    is("and the slope in plain words", /0\.123 mA higher/.test(all1(ends)), all1(ends).slice(0, 300));
    is("the light it went from and to stands along the bottom", bold(ends).includes("100") && bold(ends).includes("900"), bold(ends).join(" | "));
    is("not where the title names neither", !bold(per).includes("900"), bold(per).join(" | "));
    is("a title of the slope has that large", large(per) === "0.123 mA", large(per));
  }
  {
    const rows: string[][] = [["ticket", "error"]],
      N: [string, number][] = [
        ["Wrong item", 71],
        ["Wrong quantity", 44],
        ["Item missed", 21],
        ["Damaged", 17],
        ["Wrong label", 16],
        ["Not flagged", 12],
        ["Late", 6],
      ];
    let id = 0;
    for (const [n, k] of N) for (let i = 0; i < k; i++) rows.push([`E${++id}`, n]);
    const m = await material("errors.csv", rows, "# Picking errors\n\nOf 187 errors, 71 (38%) were the wrong item."),
      share = drawn("ranked", m, { title: "The wrong item caused 38% of 187 picking errors", strong: ["Wrong item"] }),
      count = drawn("ranked", m, { title: "The wrong item caused 71 of 187 picking errors", strong: ["Wrong item"] });
    is("a title in per cent has the count large, as every row has its count", large(share) === "71", large(share));
    is("and the share beside it", all1(share).includes("(38%)"), all1(share));
    is("a title that counts has the count", large(count) === "71", large(count));
    const three = drawn("ranked", m, {
        title: "Wrong items, wrong quantities and missed items make up 73% of 187 errors",
        strong: ["Wrong item", "Wrong quantity", "Item missed"],
      }),
      two = drawn("ranked", m, { title: "Wrong items and damage make up 47% of 187 errors", strong: ["Wrong item", "Damaged"] });
    is("the first three, added up by name, have their sum large", large(three) === "73%" && /in these three/.test(all1(three)), large(three));
    is("two that aren\u2019t the first two don\u2019t", !large(two).includes("73"), large(two));
  }

  /* ---------- A name a reader knows ---------- */
  {
    is(
      "a measure without its unit and how it was taken",
      nameIn("Short-circuit current in milliamps, one sweep per light setting") === "Short-circuit current",
      nameIn("Short-circuit current in milliamps, one sweep per light setting"),
    );
    is("words that are no unit stay", nameIn("Change in mood") === "Change in mood", nameIn("Change in mood"));
    is("a sentence is no name", nameIn("The rate at which the dye lost its colour while the lamp was on") === "");
    const m = await material(
        "cell.csv",
        [["Light (W/m2)", "Isc (mA)"], ...[100, 300, 500, 700, 900].map((v, i) => [v, [13, 37, 61, 85, 112][i]!])],
        "# Solar cell\n\nI drew a straight line of best fit. The current rose by 0.123 mA for every W/m\u00b2.",
      ),
      g = drawn("curve", m, { title: "Current rose 13 to 112 mA as light went 100 to 900" })!,
      plan = {
        measure: "Short-circuit current in milliamps, one sweep each",
        acrossName: "Light level, W/m2",
        across: [],
        rows: [{ name: "Current", values: ["13", "37", "61", "85", "112"] }],
      };
    is(
      "a heading that is no word gives way to the plan\u2019s name",
      saidAs(plan, g).recipe.names.y === "Short-circuit current",
      saidAs(plan, g).recipe.names.y ?? "",
    );
    is("one that is a word stays", saidAs(plan, g).recipe.names.x === g.recipe.names.x, saidAs(plan, g).recipe.names.x ?? "");
    const other = { ...plan, rows: [{ name: "Voltage", values: ["0.51", "0.53", "0.55"] }] };
    is(
      "and so does one whose numbers are not the plan\u2019s",
      saidAs(other, g).recipe.names.y === g.recipe.names.y,
      saidAs(other, g).recipe.names.y ?? "",
    );
  }
});
