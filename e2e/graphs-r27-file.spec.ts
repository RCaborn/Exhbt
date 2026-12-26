import { test } from "@playwright/test";
import { midsOf } from "../components/graphs/draw/asked/marks";
import { fill } from "../components/graphs/draw/text";
import { read } from "../lib/graphs/forms/all";
import { paperOf } from "../lib/graphs/paper";
import { is } from "./graphs";
import { ask, type Out, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

test("r27-file", async () => {
  /** How a file's numbers are taken, 26 December: several questions, somebody's own average, a column for each step, the same thing measured again. Each rule with its opposite. Every project here is made up for the test. */

  const title = (o: Out): string => (o.g ? fill(o.g.recipe.title, o.g.recipe) : o.cant),
    notes = (o: Out): string => (o.g?.recipe.notes ?? []).join(" ").replace(/\u00a0/g, " "),
    mids = (o: Out): string =>
      o.g
        ? midsOf(read(o.g))
            .map((m) => m.v.toFixed(2))
            .join(" ")
        : o.cant,
    col = (o: Out, name: string) => o.g?.data!.cols.find((c) => c.name === name);

  /* ---------- Several questions that are one score ---------- */
  {
    const rows: (string | number)[][] = [
        ["person", "group", "BI1", "BI2", "BI3"],
        ["P1", "app", 6, 7, 5],
        ["P2", "app", 5, 6, 7],
        ["P3", "app", 7, 7, 4],
        ["P4", "app", 6, 6, ""],
        ["P5", "leaflet", 3, 4, 2],
        ["P6", "leaflet", 4, 4, 4],
        ["P7", "leaflet", 2, 3, 4],
        ["P8", "leaflet", 3, 3, 3],
      ],
      m = await withFile(
        "intention.csv",
        rows,
        "# Reminders\n\nIntention to go back was the average of three questions from 1 to 7. The app group averaged 6.0 and the leaflet group 3.25.",
      ),
      score = (more: object = {}) =>
        ask(m, {
          kind: "dots",
          title: "The app group averaged 6.0 for going back, the leaflet group 3.3",
          finding: "The app group averaged 6.0 and the leaflet group 3.25.",
          measure: "Intention to go back, 1 to 7",
          file: {
            table: "T1",
            x: "group",
            y: ["BI1", "BI2", "BI3"],
            how: "average",
            called: [
              { value: "BI1", name: "Intention" },
              { value: "BI2", name: "Intention" },
              { value: "BI3", name: "Intention" },
            ],
          },
          ...more,
        }),
      one = score();
    is(
      "three questions about one thing are one number for each person",
      one.v.length === 2 || (col(one, "v")?.v?.length ?? 0) === 8,
      one.cant,
      one.v.join(" "),
    );
    is("and the note says so, with who left one blank", /average of BI1, BI2 and BI3\. 1 has only some of them\./.test(notes(one)), notes(one));
    const apart = score({
      title: "The app group scored 6.0 on the first question",
      file: {
        table: "T1",
        x: "group",
        y: ["BI1", "BI2", "BI3"],
        how: "average",
        called: [
          { value: "BI1", name: "Would go back" },
          { value: "BI2", name: "Would tell a friend" },
          { value: "BI3", name: "Would pay" },
        ],
      },
      strong: ["Would go back"],
    });
    is("three questions with names of their own are not", !/average of BI1, BI2 and BI3/.test(notes(apart)), notes(apart));
  }

  /* ---------- Each person's own average first ---------- */
  {
    // Ana tried twice as often as Bo, so that the average of all the tries isn't the average of the two people.
    const rows: (string | number)[][] = [["student", "angle", "ms"]];
    for (const [who, n, a, b] of [
      ["ana", 6, 500, 900],
      ["bo", 2, 700, 1300],
      ["cy", 2, 660, 1260],
    ] as const)
      for (let k = 0; k < n; k++) rows.push([who, 0, a + (k % 2 ? 10 : -10)], [who, 180, b + (k % 2 ? 10 : -10)]);
    const say = (text: string, t: string) =>
        withFile("turns.csv", rows, `# Turned letters\n\n${text}`).then((m) =>
          ask(m, {
            kind: "lines",
            title: t,
            finding: text,
            measure: "Response time, ms",
            file: { table: "T1", x: "angle", y: "ms", how: "average" },
          }),
        ),
      people = await say(
        "Response time rose from 620 ms upright to 1,153 ms upside down.",
        "Response time rose from 620 ms upright to 1,153 ms upside down",
      ),
      tries = await say(
        "Response time rose from 572 ms upright to 1,052 ms upside down.",
        "Response time rose from 572 ms upright to 1,052 ms upside down",
      );
    is(
      "the write-up's numbers are the averages of each person's own",
      people.v.map((v) => Math.round(v!)).join(" ") === "620 1153",
      people.v.join(" "),
      people.cant,
    );
    is("and the note says that", /Each student\u2019s own average comes first/.test(notes(people)), notes(people));
    is(
      "where they are the averages of every try, every try counts",
      tries.v.map((v) => Math.round(v!)).join(" ") === "572 1052" && !/own average/.test(notes(tries)),
      tries.v.join(" "),
      notes(tries),
    );
  }

  /* ---------- A column for each step of time ---------- */
  {
    const rows: (string | number)[][] = [
        ["cream", "tube", "5 min", "10 min", "20 min", "40 min"],
        ["old", 1, 4, 9, 15, 22],
        ["old", 2, 6, 11, 17, 24],
        ["new", 1, 9, 18, 30, 41],
        ["new", 2, 11, 20, 32, 43],
      ],
      m = await withFile("release.csv", rows, "# Cream\n\nAfter 40 minutes the new cream had let out 42% of the drug and the old one 23%."),
      plan = {
        title: "The new cream lets out 42% in 40 minutes, the old 23%",
        finding: "The new cream had let out 42% and the old one 23%.",
        measure: "Drug let out, %",
        acrossName: "Time, minutes",
      },
      wide = ask(m, { kind: "lines", ...plan, file: { table: "T1", y: ["5 min", "10 min", "20 min", "40 min"], by: "cream", how: "average" } });
    is(
      "\u201c5 min\u201d to \u201c40 min\u201d run along the bottom",
      wide.v.length === 8 && col(wide, "at")?.v?.length === 16,
      wide.cant,
      String(wide.v.length),
    );
    is("each line is one cream", col(wide, "name")?.levels?.join(" ") === "Old New", String(col(wide, "name")?.levels));
    is("and the title's numbers are its last ones", /42%/.test(title(wide)) && /23%/.test(title(wide)) && !wide.cant, title(wide));
    const no = ask(
      await withFile(
        "shops.csv",
        [
          ["shop", "Trust", "Price", "Range"],
          ["A", 3, 4, 5],
          ["B", 2, 5, 4],
          ["C", 4, 3, 3],
        ],
        "# Shops\n\nShoppers trust C most, 4 out of 5.",
      ),
      {
        kind: "lines",
        title: "Shoppers trust C most",
        measure: "Score, 1 to 5",
        file: { table: "T1", y: ["Trust", "Price", "Range"], by: "shop", how: "average" },
      },
    );
    is(
      "\u201cTrust\u201d, \u201cPrice\u201d and \u201cRange\u201d are no steps of anything",
      /needs a column in x/.test(no.cant),
      no.cant,
      String(no.v.length),
    );
    const q = paperOf(
      await withFile(
        "release.csv",
        [...rows, ...rows.slice(1).map((r) => ["mid", ...r.slice(1)]), ...rows.slice(1).map((r) => ["dry", ...r.slice(1)])],
        "# Cream\n\nIt works.",
      ),
      { marks: true },
    );
    is(
      "a table typed out whole still has a name that a plan can point at",
      /Table T1, 12 rows, from release\.csv/.test(q.user),
      q.user.slice(0, 200),
    );
  }

  /* ---------- The same thing measured again, or things of their own ---------- */
  {
    const wells: (string | number)[][] = [["well", "salt", "dose", "rate"]];
    for (const [k, dose] of [1, 2, 4, 8].entries())
      for (const salt of [0, 5]) for (const j of [0, 1]) wells.push([`${"ABCD"[k]}${salt + j + 1}`, salt, dose, (salt ? 8 : 12) * dose + j]);
    const plan = (m: Awaited<ReturnType<typeof wrote>>, by: string, y: string, x: string) =>
        ask(m, {
          kind: "lines",
          title: "Salt slows it at every dose",
          finding: "Salt slows it at every dose.",
          measure: "Rate",
          file: { table: "T1", x, y, by, how: "each" },
        }),
      again = plan(await withFile("plate.csv", wells, "# Salt\n\nSalt slowed the reaction at every dose."), "salt", "rate", "dose");
    is(
      "two wells at each dose are one thing measured twice, so the line is their average",
      again.g?.recipe.set?.how === "average" && again.v.length === 8,
      again.cant,
      String(again.g?.recipe.set?.how),
    );
    is("both wells are still drawn", (col(again, "v")?.v?.length ?? 0) === 16, String(col(again, "v")?.v?.length));
    const bars: (string | number)[][] = [["specimen", "angle", "stretch", "load"]];
    for (const angle of [0, 90])
      for (const s of [1, 2]) for (const x of [0, 1, 2, 3, 4]) bars.push([`${angle}-${s}`, angle, x, x * (angle ? 20 : 35) + s]);
    const own = plan(await withFile("pull.csv", bars, "# Printed bars\n\nBars printed across the pull were weaker."), "angle", "load", "stretch");
    is(
      "two specimens are two things, and a refusal names the column that tells them apart",
      /put "specimen", which tells them apart, in "by"/.test(own.cant),
      own.cant,
    );
  }

  /* ---------- Averages where the finding's own numbers are those ---------- */
  {
    const rows: (string | number)[][] = [
        ["set", "group", "words"],
        [1, "music", 11],
        [2, "music", 14],
        [3, "music", 14],
        [1, "quiet", 16],
        [2, "quiet", 19],
        [3, "quiet", 19],
      ],
      text = "# Lists\n\nWith music people kept 13 words, and in quiet 18.",
      m = await withFile("lists.csv", rows, text),
      each = (finding: string, t: string) =>
        ask(m, { kind: "dots", title: t, finding, measure: "Words kept", file: { table: "T1", x: "group", y: "words", how: "each" } }),
      meant = each("With music people kept 13 words, and in quiet 18.", "People kept 13 words with music and 18 in quiet"),
      not = each("Quiet helped.", "Quiet helped people keep words");
    is("one mark each gives way where the finding gives the averages", meant.g?.recipe.set?.how === "average", meant.cant, title(meant));
    is("and is sent back where it gives none", /share one place/.test(not.cant), not.cant, title(not));
  }

  /* ---------- "37" of "100" ---------- */
  {
    const plan = {
        kind: "shares" as const,
        title: "37% of bins held food, against 12% in May",
        measure: "Share of bins",
        rows: [
          ["June", "37", "100"],
          ["May", "12", "100"],
        ] as [string, ...string[]][],
      },
      pct = ask(await wrote("# Bins\n\nIn June 37% of bins held food, against 12% in May."), plan),
      of100 = ask(await wrote("# Bins\n\nIn June 37 of 100 bins held food, against 12 of 100 in May."), {
        ...plan,
        title: "37 of 100 bins held food in June, 12 in May",
      });
    is(
      "a share typed out of 100 beside a write-up in per cent is that percentage",
      !/37 of 100/.test(pct.words) && /37%/.test(pct.words),
      pct.cant,
      pct.words.slice(0, 200),
    );
    is("a hundred bins are still a hundred bins", /37 of 100/.test(of100.words), of100.cant, of100.words.slice(0, 200));
  }

  /* ---------- A rate over a whole stretch ---------- */
  {
    const rows: (string | number)[][] = [
        ["day", "wrong_kg", "all_kg"],
        [1, 1, 10],
        [2, 6, 20],
        [3, 2, 10],
        [4, 1, 10],
        [5, 3, 30],
        [6, 1, 5],
      ],
      say = async (text: string, t: string) =>
        ask(await withFile("bins.csv", rows, `# Bins\n\n${text}`), {
          kind: "lines",
          title: t,
          finding: text,
          measure: "Wrong items, % of weight",
          file: { table: "T1", x: "day", y: "wrong_kg", over: "all_kg", times: "100", how: "each" },
          limit: { low: "4", high: "", name: "New signs", on: "across" },
        }),
      all = await say(
        "Wrong items fell from 22.5% by weight on days 1 to 3 to 11.1% on days 4 to 6.",
        "Wrong items fell from 22.5% to 11.1% after the signs",
      ),
      avg = await say(
        "Wrong items fell from an average of 20% on days 1 to 3 to 13.3% on days 4 to 6.",
        "Wrong items fell from 20% to 13.3% after the signs",
      );
    is("\u201cby weight\u201d is all that was wrong over all that was weighed", mids(all) === "22.50 11.11", mids(all), title(all));
    is("an average of the days is an average of the days", mids(avg) === "20.00 13.33", mids(avg), title(avg));
  }

  /* ---------- What is left out, and what is empty ---------- */
  {
    const rows: (string | number)[][] = [
        ["zone", "class"],
        ["near", "A"],
        ["near", "B"],
        ["near", "A"],
        ["far", "B"],
        ["far", ""],
        ["far", "A"],
        ["far", "B"],
      ],
      o = ask(await withFile("lines.csv", rows, "# Stock\n\nIn the near zone 2 of 3 lines were class A."), {
        kind: "shares",
        title: "Two thirds of the near zone is class A",
        measure: "Share that is class A",
        file: { table: "T1", x: "zone", y: "class", how: "share", values: ["A"] },
      });
    is("a row with nothing in it is told", /1 row has nothing under \u201cClass\u201d, and isn\u2019t counted\./i.test(notes(o)), notes(o), o.cant);
  }
});
