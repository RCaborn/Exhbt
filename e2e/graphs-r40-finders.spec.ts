import { test } from "@playwright/test";
import { offersOf } from "../lib/graphs/offers";
import { type Offer } from "../lib/graphs/forms/types";
import { readAll, type Material } from "../lib/graphs/read-all";
import { csv, file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { askedGraph, candidates, printed } from "../lib/graphs/eye";
import { paperOf } from "../lib/graphs/paper";
import { plan, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 40: the finders of the special pictures know the shape of a table and the words of its subject, whatever its headings are called. Each shape stands beside others that look
 * like it and must not be taken for it. Every project here is made up.
 */
test("round 40: the finders of the special pictures know the shape of a table and the words of its subject, whatever its headings are called", async () => {
  type Some = Parameters<typeof plan>[0];
  const seen = async (m: Material, p: Some) => {
    const { paper } = paperOf(m),
      q = plan(p);
    return candidates(paper.m, paper, q, await askedGraph(paper.m, paper, q));
  };
  const kinds = (m: Material) =>
      offersOf(m)
        .map((o) => o.form)
        .join(),
    of = (m: Material, form: string): Offer | undefined => offersOf(m).find((o) => o.form === form),
    /** Numbers that look drawn from a hat and are the same each time. */ hat = (k: number, n: number) => ((k * 7919 + 13) % 104729) % n;

  /* 1. Directions under a short heading: "brg" is a bearing where the write-up speaks of bearings and says which way they point. */
  {
    const rows = Array.from({ length: 60 }, (_, k) => [k + 1, (190 + hat(k, 70)) % 360, 20 + hat(k + 3, 300)]),
      rose = (heads: string[], text: string) => withFile("poles.csv", [heads, ...rows], `# Hop poles after the gale\n\n${text}\n`),
      SAID = "I took the compass bearing of each pole that came down. On average they fell to the south-west.";
    is("a rose of the bearings", of(await rose(["pole", "brg", "len"], SAID), "clock")?.parts.at === "brg");
    is(
      "a heading of another word is no bearing",
      !of(await rose(["pole", "dbh", "len"], SAID), "clock"),
      kinds(await rose(["pole", "dbh", "len"], SAID)),
    );
    const worn = "Each brg was run in until the bearing was warm. On average the wear was small.";
    is("and a bearing in a machine points nowhere", !of(await rose(["part", "brg", "len"], worn), "clock"));
  }

  /* 2. A signal all the way round, with the readings at each angle numbered: the number of a reading is no signal. */
  {
    const deg = Array.from({ length: 24 }, (_, k) => k * 15),
      rows = ["roof", "wall"].flatMap((p, w) =>
        deg.flatMap((d) => [1, 2, 3].map((shot) => [p, d, shot, Math.round(-60 - (w ? 20 : 5) * (1 - Math.cos((d * Math.PI) / 180)) - shot)])),
      ),
      text =
        "# A dish on a turntable\n\nI turned the dish through the whole circle and took three shots at each angle, on the roof and on the wall.\n",
      round = of(await withFile("dish.csv", [["place", "deg", "shot", "level_dBm"], ...rows], text), "round");
    is("the level goes round, not the number of the shot", round?.parts.v === "level_dBm", JSON.stringify(round?.parts));
    // A score from 1 to 5 that comes twice at an angle is a reading.
    const score = of(
      await withFile(
        "dish.csv",
        [["place", "deg", "stars"], ...rows.map(([p, d, s], k) => [p!, d!, s === 2 ? 1 : 1 + hat(Math.floor(k / 3), 3)])],
        text,
      ),
      "round",
    );
    is("a score isn't taken for the number of a reading", score?.parts.v === "stars", JSON.stringify(score?.parts));
  }
  /* 3. A review's log with a column for each step under the short headings reviewers use. */
  {
    const log = (heads: string[], cell: (k: number) => (string | number)[], text: string) =>
        withFile("log.csv", [["rec", ...heads], ...Array.from({ length: 90 }, (_, k) => [k + 1, ...cell(k)])], text),
      steps = (k: number) =>
        k < 20 ? ["1", "", "", ""] : k < 60 ? ["", "Out", "", ""] : k < 78 ? ["", "Keep", "N", ""] : ["", "Keep", "Y", k < 84 ? "N" : "Y"],
      text = "# Night feeds: a review\n\nI took out duplicates, then read titles, abstracts and full texts. Of 90 records found, 6 were included.\n",
      log1 = await log(["dup", "ti", "ab", "ft"], steps, text);
    is("a screening log is a sift", of(log1, "sift")?.set?.from === "log", kinds(log1));
    // Three questions everybody answered have the same words in them, and nobody drops out along the way.
    const asked = await log(
      ["dup", "ti", "ab", "ft"],
      (k) => [k % 2 ? "1" : "", k % 3 ? "Keep" : "Out", k % 5 ? "Y" : "N", k % 7 ? "Y" : "N"],
      "# Four yes and no questions\n\nEverybody was asked all four.\n",
    );
    is("answers that don't follow one another are none", !of(asked, "sift"), kinds(asked));
  }

  /* 4. Dated events in a log, some of the dates with a year of two figures, under "dt" and "what". */
  {
    const rows = [
        ["2024-01-08", "Slipway fenced off", "Y"],
        ["10 Jan 24", "Rowers write to the harbour board", "Y"],
        ["02.03.2024", "Public meeting", "Y"],
        ["2024-05-20", "Board turns down repair", "Y"],
        ["2024-05-21", "same story again", "N"],
        ["14 Sep 24", "Survey finds rot", "Y"],
        ["2025-02-11", "Grant awarded", "Y"],
        ["2025-06-30", "Slipway reopens", "Y"],
      ],
      text =
        "# How the slipway was won back\n\nI kept a log of events from the minutes and the local paper. Rows marked N are repeats. The slipway was fenced off on 8 January 2024 and the grant came on 11 February 2025, 400 days later. It reopened on 30 June 2025.\n",
      log = await withFile("cuttings.csv", [["dt", "what", "own?"], ...rows], text),
      asks: Some = {
        kind: "dates",
        title: "The grant came 400 days after the slipway was fenced off",
        finding: "The grant came 400 days after the slipway was fenced off.",
        measure: "Events in the log, by day",
        file: { table: "T1", x: "dt", by: "what", how: "count", step: "day", leaveOut: [{ column: "own?", values: ["N"] }] },
        strong: ["Slipway fenced off", "Grant awarded"],
        also: ["O1"],
      },
      line = (await seen(log, asks)).find((c) => c.g.recipe.form === "events");
    is("a log of events is a timeline", !!of(log, "events"), kinds(log));
    is("the days between two of them are the calendar's own", JSON.stringify(line?.g.recipe.facts).includes('"value":400'), line?.g.recipe.title);
    is("the repeat is left out, and yes on every row isn't a sort", line?.g.data?.rows === 7 && !line.g.data.cols.some((c) => c.name === "side"));
    const spent = await withFile(
      "spending.csv",
      [["dt", "what", "cost"], ...rows.map(([d, w], k) => [d!, `${w} bus fare`, 3 + k])],
      "# What I spent on buses\n\nI wrote down each fare on the day, from 8 January 2024 to 30 June 2025. The dearest was 10 pounds.\n",
    );
    is("a list of what was spent on each day is none", !of(spent, "events"), kinds(spent));
  }

  /* 5. How long things last, kept as two dates under headings that say nothing. */
  {
    const day = (n: number) => new Date(Date.UTC(2026, 2, 2) + n * 864e5),
      two = (n: number) => String(n).padStart(2, "0"),
      slash = (d: Date) => `${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`,
      short = (d: Date) => `${d.getUTCDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"][d.getUTCMonth()]}`,
      rows = Array.from({ length: 40 }, (_, k) => {
        const wax = k % 2,
          n = wax ? 40 + k * 3 : 8 + k * 2,
          gone = n < 120;
        return [
          k + 1,
          wax ? "wax" : "oil",
          slash(day(0)),
          gone ? (k % 5 ? slash(day(n)) : short(day(n))) : "",
          k === 6 ? "cut off by a mower, not a failure" : "",
        ];
      }),
      heads = ["cord", "coat", "on", "frayed", "notes"],
      text =
        "# Which coat keeps a cord whole?\n\nI tied 40 cords to a rail on 2 March 2026, 20 with wax and 20 with oil. I took the rail down on 30 June, after 120 days. A blank means the cord was still whole.\n",
      m = await withFile("rail.csv", [heads, ...rows], text),
      offer = of(m, "stay");
    is("two dates and a word on the blanks are survival", offer?.parts.from === "on" && offer.parts.to === "frayed", kinds(m));
    const drawn = (
        await seen(m, {
          kind: "dots",
          title: "Waxed cords lasted longer than oiled ones",
          finding: "Waxed cords lasted longer than oiled ones.",
          measure: "Days until a cord frayed",
          file: { table: "T1", y: "frayed", by: "coat", how: "count" },
          also: ["O1"],
        })
      ).find((c) => c.g.recipe.form === "stay"),
      days = drawn?.g.data?.cols.find((c) => c.name === "time")?.v ?? [],
      gone = drawn?.g.data?.cols.find((c) => c.name === "gone");
    is("a whole cord was watched to the last day", Math.max(...days.map((v) => v ?? 0)) === 120, Math.max(...days.map((v) => v ?? 0)));
    is("one cut off by a mower is no failure", gone?.levels?.[gone.v?.[6] ?? -1] === "Still there", gone?.levels?.join());
    const loans = await withFile(
      "loans.csv",
      [["loan", "kind", "on", "back", "notes"], ...rows],
      "# How long are tools borrowed for?\n\nA library lent 40 tools on 2 March 2026. Most came back within two months.\n",
    );
    is("loans and their returns are none", !of(loans, "stay"), kinds(loans));
  }

  /* 6. Joins in which a group goes by all who are in it, and a list of what the short names stand for. */
  {
    const joins = [
        ["Ash", "Bea", 4.1],
        ["Cob", "Dun", 6.5],
        ["Ash+Bea", "Elm", 9.2],
        ["Fir", "Cob+Dun", 12.4],
        ["Ash+Bea+Elm", "Cob+Dun+Fir", 20.8],
      ].map((r, k) => [k + 1, ...r]),
      text = "# Which glazes are alike?\n\nI joined the closest two at each step. The last join was at 20.8% different.\n",
      m = await withFile("joins.csv", [["step", "join", "with", "at"], ...joins], text);
    is("groups by their members make a tree", !!of(m, "tree"), kinds(m));
    const wrong = await withFile(
      "joins.csv",
      [["step", "join", "with", "at"], ...joins.map((r, k) => (k === 4 ? [5, "Ash+Bea+Cob", "Dun+Elm+Fir", 20.8] : r))],
      text,
    );
    is("a group nobody had joined makes none", !of(wrong, "tree"), kinds(wrong));
  }
  /* 7. A funnel prints the one answer its title gives, "up to 0.81", and no other number of a study. */
  {
    const T: [number, number][] = [
        [0.12, 0.05],
        [0.18, 0.07],
        [0.15, 0.09],
        [0.22, 0.11],
        [0.1, 0.13],
        [0.34, 0.2],
        [0.45, 0.24],
        [0.28, 0.27],
        [0.81, 0.31],
        [0.4, 0.34],
      ],
      m = await withFile(
        "studies.csv",
        [["study", "g", "SE"], ...T.map((r, k) => [`S${k + 1}`, ...r])],
        "# Does humming help choirs keep pitch?\n\nI put ten studies side by side, each with its effect size and its standard error. The smaller studies found more, up to 0.81.\n",
      ),
      asks = (title: string): Some => ({
        kind: "cloud",
        title,
        finding: title,
        measure: "Effect size against its standard error",
        file: { table: "T1", y: "g", x: "SE", how: "each" },
        also: ["O1"],
      }),
      funnel = async (title: string) => (await seen(m, asks(title))).find((c) => c.g.recipe.form === "funnel");
    const up = await funnel("Smaller humming studies found bigger effects, up to 0.81"),
      other = await funnel("Smaller humming studies found bigger effects, up to 0.45");
    is("the largest answer stands under the plan's own title", !!up && printed(up.g).on.some((w) => w.includes("0.81")), up && printed(up.g).title);
    is("another study's isn't the largest", !other || !printed(other.g).title.includes("0.45"), other && printed(other.g).title);
  }
  /* 8. The ages of two places, each with a column for women and for men and one for everybody, and a row for those who gave no age. */
  {
    const ages = ["0-9", "10-19", "20-29", "30-39", "40-49", "50-59", "60-69", "70+"],
      A = [4, 6, 60, 50, 30, 20, 10, 5],
      B = [2, 3, 6, 9, 14, 30, 24, 12],
      rows = [
        ...ages.flatMap((a, k) => [["Harbour", a, Math.ceil(A[k]! / 2), Math.floor(A[k]! / 2), A[k]!]]),
        ["Harbour", "n/s", 2, 1, 3],
        ...ages.flatMap((a, k) => [["Moor", a, Math.ceil(B[k]! / 2), Math.floor(B[k]! / 2), B[k]!]]),
        ["Moor", "n/s", 1, 1, 2],
      ],
      text = (more: string) =>
        `# Who lives in caravans?\n\nI counted everyone who slept in a caravan on two sites, the Harbour and the Moor. Of those who gave an age, 185 lived at the Harbour and 100 on the Moor. ${more}\n`,
      asks = (title: string): Some => ({
        kind: "shares",
        title,
        finding: title,
        measure: "Share of people aged 20 to 39",
        rows: [
          ["Harbour", "59%"],
          ["Moor", "15%"],
        ],
        strong: ["Harbour"],
        also: ["O1"],
      }),
      title = "At the Harbour 59% were aged 20 to 39, against 15% on the Moor",
      m = await withFile("ages.csv", [["site", "age", "F", "M", "tot"], ...rows], text(`${title}.`)),
      offer = of(m, "pyramid");
    is("two places stand back to back, everybody counted", offer?.parts.by === "site" && offer.parts.n === "tot", JSON.stringify(offer?.parts));
    const drawn = (await seen(m, { ...asks(title), also: [offer?.id ?? ""] })).find((c) => c.g.recipe.form === "pyramid"),
      a = drawn?.g.data?.cols.find((c) => c.name === "a");
    is(
      "as shares, since one is nearly twice the other",
      a?.unit === "%" && Math.abs(a.v!.reduce<number>((x, v) => x + (v ?? 0), 0) / 10 - 100) < 0.6,
      a?.unit,
    );
    is("under the plan's title, with both its numbers", !!drawn && printed(drawn.g).title === title);
    is(
      "and those with no age are left out in words",
      JSON.stringify(drawn?.g.recipe.notes ?? "").includes("n/s"),
      JSON.stringify(drawn?.g.recipe.notes),
    );
    // With no share in the write-up the counts stay counts.
    const plain = await withFile("ages.csv", [["site", "age", "F", "M", "tot"], ...rows], text("At the Harbour more people were young."));
    is("counts stay counts where nobody speaks of shares", !/shares/.test(JSON.stringify(of(plain, "pyramid")?.set ?? "")) && !!of(plain, "pyramid"));
    // Average pay at each age is no crowd.
    const pay = await withFile(
      "pay.csv",
      [
        ["site", "age", "pay"],
        ...ages.flatMap((q, k) => [
          ["Harbour", q, 100 + 13 * k],
          ["Moor", q, 90 + 11 * k],
        ]),
      ],
      "# What do people earn?\n\nAverage weekly pay in pounds at each age, on two sites. It was 191 pounds a week at the Harbour for those of 70 or over.\n",
    );
    is("pay at each age is no count of people", !of(pay, "pyramid"), kinds(pay));
  }

  /* 9. A profit and loss account of two years, with the years on a second line of headings and a code for each line. */
  {
    const lines: [string, string, number | string, number | string][] = [
        ["Honey - shops", "4000", 21000, 26500],
        ["Honey - stalls", "4010", 9400, 11200],
        ["Total sales", "", 30400, 37700],
        ["Jars", "5000", 6100, 8900],
        ["Sugar", "5010", 2300, 2150],
        ["GROSS PROFIT", "", 22000, 26650],
        ["Wages", "7000", 11800, 14300],
        ["Van", "7100", 3200, 3650],
        ["NET PROFIT before tax", "", 7000, 8700],
      ],
      text =
        "# Two years of bees\n\nNet profit before tax went from \u00a37,000 to \u00a38,700. Shops brought in \u00a35,500 more, and wages took \u00a32,500 more.\n",
      book = (head: (string | number)[], under: (string | number)[]) => withFile("accounts.csv", [head, under, ...lines], text),
      m = await book(["Name", "nom", "YE May", "YE May"], ["line", "code", 2024, 2025]);
    is("two years of accounts are a bridge from one profit to the next", !!of(m, "build"), kinds(m));
    const way = (
      await seen(m, {
        kind: "sides",
        title: "Net profit rose from \u00a37,000 to \u00a38,700, mostly on sales to shops",
        finding: "Net profit rose from \u00a37,000 to \u00a38,700.",
        measure: "Net profit, pounds",
        rows: [
          ["Honey - shops", "\u00a35,500"],
          ["Wages", "\u00a32,500"],
        ],
        also: [of(m, "build")?.id ?? ""],
      })
    ).find((c) => c.g.recipe.form === "build");
    is(
      "both totals keep their year",
      !!way && ["2024", "2025"].every((y) => printed(way.g).on.join(" ").includes(y)),
      way && printed(way.g).on.join(" | ").slice(0, 300),
    );
    // The last line of another account is no total of these.
    lines[0]![2] = 25000;
    lines[0]![3] = 28500;
    const off = await book(["Name", "nom", "YE May", "YE May"], ["line", "code", 2024, 2025]);
    is("accounts that don't add up are none", !of(off, "build"), JSON.stringify(of(off, "build")));
  }

  /* 10. Scores on two components in a file of their own. What kind each case is stands in the file they came from, as a number that a key explains. */
  {
    const n = 36,
      pots = Array.from({ length: n }, (_, k) => [`P${k + 1}`, 1 + (k % 3), 10 + hat(k, 9), 20 + hat(k + 5, 11)]),
      scores = Array.from({ length: n }, (_, k) => [`P${k + 1}`, ((k % 3) - 1) * 2 + (hat(k, 100) - 50) / 80, (hat(k + 9, 100) - 50) / 40]),
      text =
        "# Are pots from three kilns alike?\n\nI ran a principal component analysis on the measures of 36 pots. The first component took 48% of the variation and the second 21%. Pots from the river kiln stand apart from those of the hill kiln.\n",
      all = (key: boolean) =>
        readAll([
          csv("pots.csv", [["pot", "kiln", "height", "width"], ...pots]),
          csv("scores.csv", [["pot", "PC1", "PC2"], ...scores]),
          ...(key
            ? [
                csv("key.csv", [
                  ["kiln", "meaning"],
                  [1, "river kiln"],
                  [2, "marsh kiln"],
                  [3, "hill kiln"],
                ]),
              ]
            : []),
          file("report.md", text),
        ]),
      m = await all(true);
    is("the scores are placed by the kiln each pot is from", of(m, "placed")?.parts.by === "kiln", JSON.stringify(of(m, "placed")?.parts));
    const drawn = (
      await seen(m, {
        kind: "cloud",
        title: "Pots from the river kiln stand apart from those of the hill kiln",
        finding: "Pots from the river kiln stand apart from those of the hill kiln.",
        measure: "Scores on two components",
        rows: [
          ["river kiln", "-2"],
          ["hill kiln", "2"],
        ],
        also: [of(m, "placed")?.id ?? ""],
      })
    ).find((c) => c.g.recipe.form === "placed");
    is(
      "and the key says what each number stands for",
      JSON.stringify(drawn?.g.data?.cols.find((c) => c.name === "by")?.levels ?? "").includes("river kiln"),
    );
    is(
      "a number that nothing explains is no kind",
      of(await all(false), "placed")?.parts.by === undefined,
      JSON.stringify(of(await all(false), "placed")?.parts),
    );
  }
  /* 11. Two scores of the same things, with the area under each in the write-up. */
  {
    const rows = Array.from({ length: 120 }, (_, k) => {
        const bad = k % 4 === 0 ? 1 : 0;
        return [k + 1, bad, Number(((hat(k, 100) + bad * 25) / 130).toFixed(3)), Number(((hat(k + 50, 100) + bad * 45) / 150).toFixed(3))];
      }),
      area = (c: number): string => {
        const w = rows.flatMap((p) => (p[1] ? rows.flatMap((q) => (q[1] ? [] : [p[c]! > q[c]! ? 1 : p[c] === q[c] ? 0.5 : 0])) : []));
        return (w.reduce((a, b) => a + b, 0) / w.length).toFixed(2);
      },
      tiles = (a: string, b: string) =>
        withFile(
          "tiles.csv",
          [["tile", "cracked", "tap score", "light score"], ...rows],
          `# Which score finds a cracked tile?\n\nI tapped 120 tiles. A tile is 1 if it was cracked and 0 if it was sound. The area under the ROC curve was ${a} for the tap score and ${b} for the light score.\n`,
        ),
      m = await tiles(area(2), area(3)),
      both = of(m, "curve");
    is(
      "two scores have a curve each on one picture",
      both?.parts.value === "tap score" && both.parts.value2 === "light score",
      JSON.stringify(both?.parts),
    );
    const title = `The light score finds cracked tiles best, with an area of ${area(3)}`,
      drawn = (
        await seen(m, {
          kind: "lines",
          title,
          finding: title,
          measure: "Share of cracked tiles caught",
          rows: [
            ["tap score", area(2)],
            ["light score", area(3)],
          ],
          also: [both?.id ?? ""],
        })
      ).find((c) => c.g.recipe.form === "curve"),
      P = drawn && printed(drawn.g);
    is(
      "under the plan's title, with the area by each name",
      P?.title === title && ["Tap", "Light"].every((w) => P.on.join(" ").includes(`${w} score`)),
      P?.on.join(" | "),
    );
    is("and each tile counted once", !!P && !P.on.join(" ").includes("240"));
    // The write-up speaks of one area alone, or gives one the file doesn't: one curve, the one that is proven.
    const one = of(await tiles(area(2), "0.55"), "curve");
    is("an area the file doesn't bear out has no curve", one?.parts.value === "tap score" && !one.parts.value2, JSON.stringify(one?.parts));
  }
  /* 12. How long things last, with the end under a short heading that only the write-up explains. */
  {
    const life = (heads: string[], ends: [string, string], text: string) =>
        withFile(
          "boards.csv",
          [heads, ...Array.from({ length: 40 }, (_, k) => [k % 2 ? "varnish" : "oil", 2 + hat(k, 24), hat(k + 3, 10) < 7 ? ends[0] : ends[1]])],
          `# How long does a finish last?\n\n${text}\n`,
        ),
      m = await life(
        ["finish", "wks", "ev"],
        ["1", "0"],
        "I looked at 40 boards each week. ev is 1 if the finish cracked and 0 if it was still sound when I stopped.",
      );
    is(
      "a code for the end is known by what the write-up says of it",
      of(m, "stay")?.set?.gone === "1" && of(m, "stay")?.set?.did === "cracked",
      JSON.stringify(of(m, "stay")),
    );
    const lit = await life(["make", "hours", "blown"], ["y", "n"], "I ran 40 bulbs for 26 hours. Bulbs still lit at the end have an n under blown.");
    is("and so is a word for it with y and n", of(lit, "stay")?.set?.gone === "y", JSON.stringify(of(lit, "stay")));
    const out = await life(
      ["tank", "day_out", "status"],
      ["died", "alive"],
      "Fry were watched for up to 26 days, and those alive at the end were censored.",
    );
    is("the days are known where the study is one of survival", of(out, "stay")?.parts.time === "day_out", JSON.stringify(of(out, "stay")));
    // Two kinds of tile, and no end to either.
    const kinds2 = await life(
      ["maker", "weeks", "ev"],
      ["1", "0"],
      "I tested tiles of several ages. ev is 1 if the tile was cracked and 0 if it was sound.",
    );
    is("two kinds of thing are no end", !of(kinds2, "stay"), JSON.stringify(of(kinds2, "stay")));
    const exam = await life(["class", "hours", "passed"], ["y", "n"], "I asked 40 people how many hours they revised, and whether they passed.");
    is("nor is an exam that was passed after so many hours", !of(exam, "stay"), JSON.stringify(of(exam, "stay")));
  }

  /* 13. A review whose search is told in sentences alone. The file holds the papers it ended with. */
  {
    const papers = (text: string) =>
        withFile(
          "papers.csv",
          [["study", "year", "people"], ...["Ash", "Birch", "Cole", "Dean", "Eves", "Firth"].map((n, k) => [n, 2011 + k, 20 + hat(k, 60)])],
          `# Do warm baths help sleep?\n\n${text}\n`,
        ),
      SAID =
        "I searched two databases and found 384 records. After removing 71 duplicates, 313 were screened by title and abstract and 268 were excluded. I read 45 in full, excluded 33, and 12 papers were included.",
      m = await papers(SAID),
      o = of(m, "sift");
    is("a search told in sentences is a sift", o?.set?.from === "prose", kinds(m));
    const title = "Only 12 of 384 records were about warm baths and sleep",
      drawn = (
        await seen(m, {
          kind: "dates",
          title,
          finding: title,
          measure: "Records",
          rows: [
            ["Found", "384"],
            ["Included", "12"],
          ],
          also: [o?.id ?? ""],
        })
      ).find((c) => c.g.recipe.form === "sift"),
      P = drawn && printed(drawn.g);
    is(
      "every step has its count",
      ["384", "313", "45", "12", "71", "268", "33"].every((n) => new RegExp(`(?<!\\d)${n}(?!\\d)`).test(P?.on.join(" | ") ?? "")),
      P?.on.join(" | "),
    );
    is("one that doesn't add up is none", !of(await papers(SAID.replace("268 were", "258 were")), "sift"));
    // Numbers that only run down are no search.
    is(
      "papers and people counted in passing are no search",
      !of(
        await papers(
          "I read 45 papers. In all 312 people took part, and 40 had a bath each night. The abstracts were short, and 12 papers left out the age.",
        ),
        "sift",
      ),
    );
  }

  /* 14. More short spellings: years as "FY24", two instruments as letters, routes over a barrier, and days counted for each wind. */
  {
    const acc = (a: string, b: string, last = 123) =>
      withFile(
        "pl.csv",
        [
          ["line", a, b],
          ["Sales", 540, 610],
          ["Materials", 210, 255],
          ["Wages", 160, 172],
          ["Rent", 60, 60],
          ["Operating profit", 110, last],
        ],
        "# Why did profit rise?\n\nOperating profit went from 110 to 123 thousand pounds.\n",
      );
    is("FY24 and FY25 are two years", !!of(await acc("FY24", "FY25"), "build"));
    is("two shops are not", !of(await acc("Leeds", "York"), "build"), kinds(await acc("Leeds", "York")));
    const two = (text: string) =>
      withFile(
        "must.csv",
        [
          ["sample", "mA", "mB"],
          ...Array.from({ length: 30 }, (_, k) => [
            k + 1,
            10 + hat(k, 90) / 10,
            Number((10 + hat(k, 90) / 10 + hat(k + 3, 9) / 10 - 0.2).toFixed(1)),
          ]),
        ],
        `# Two meters\n\n${text}\n`,
      );
    is(
      "limits of agreement are between the two meters",
      !!of(await two("I measured each must with both meters. The limits of agreement were -0.4 and 0.7."), "agree"),
    );
    is("two numbers that go together agree on nothing", !of(await two("The two rise together, and a high mA goes with a high mB."), "agree"));
    const hill = (names: string[], text: string) =>
      withFile(
        "steps.csv",
        [["step", "plain", "helped"], ...names.map((n, k) => [n, [0, 92, 30, 70, -34][k]!, [0, 48, 21, 55, -34][k]!])],
        `# Two ways over\n\n${text}\n`,
      );
    is(
      "two routes from reactants to products are an energy profile",
      !!of(
        await hill(
          ["Reactants", "TS1", "Intermediate", "TS2", "Products"],
          "Free energies in kJ/mol. The first transition state is lower with help.",
        ),
        "levels",
      ),
    );
    is(
      "five weeks of a course are not",
      !of(
        await hill(["Week 1", "Week 2", "Week 3", "Week 4", "Week 5"], "Snacks burned, in kJ. The energy barrier to getting up was high."),
        "levels",
      ),
    );
    const wind = (head: string) =>
      withFile(
        "wind.csv",
        [["dir", head], ...["N", "NE", "E", "SE", "S", "SW", "W", "NW"].map((d, k) => [d, [12, 8, 15, 20, 41, 88, 64, 22][k]!])],
        "# Which way does the wind blow?\n\nI noted the wind direction each day. South-west was the commonest.\n",
      );
    is("days counted for each wind go round a compass", !!of(await wind("n_days"), "clock"));
    is("a speed for each wind is no count", !of(await wind("mean_speed"), "clock"), kinds(await wind("mean_speed")));
  }
  /* 15. A score judged at one cut-off, with no word on the area under a curve. */
  {
    const rows = Array.from({ length: 150 }, (_, k) => [k + 1, k % 5 ? "no fall" : "fell", 20 + hat(k, 50) + (k % 5 ? 0 : 22)] as const),
      fell = rows.filter((r) => r[1] === "fell"),
      caught = Math.round((100 * fell.filter((r) => r[2] >= 60).length) / fell.length),
      falls = (share: number) =>
        withFile(
          "falls.csv",
          [["person", "outcome", "score"], ...rows.map((r) => [...r])],
          `# Who will fall?\n\nI gave 150 people a score and noted who fell in the next year. At a cut-off of 60 the sensitivity was ${share}%.\n`,
        );
    is("a cut-off that the people bear out has the curve it stands on", of(await falls(caught), "curve")?.set?.kind === "roc", `${caught}%`);
    is("one that they don't has none", !of(await falls(caught - 9), "curve"), kinds(await falls(caught - 9)));
  }
  /* 16. A plan against what happened, under short headings, and typed dates that a plan copied. */
  {
    const jobs = ["Strip the hull", "Mend planks", "Caulk seams", "Prime", "Paint", "Fit the rudder"],
      day = (k: number) => new Date(Date.UTC(2025, 2, 3 + k)).toISOString().slice(0, 10).split("-").reverse().join("/"),
      rows = jobs.map((n, k) => [n, day(10 * k), day(10 * k + 8), day(12 * k + 2), day(12 * k + 11 + k)]),
      text =
        "# Did the boat keep to its plan?\n\nI wrote down the planned and the real dates of 6 jobs on an old rowing boat. All 6 finished late.\n",
      m = await withFile("boat.csv", [["Job", "Plan st", "Plan fin", "Act st", "Act fin"], ...rows], text),
      title = "All 6 jobs on the boat finished late",
      { paper } = paperOf(m),
      p = plan({
        kind: "pairs",
        title,
        finding: title,
        measure: "Finish date of each job",
        across: ["Planned", "Actual"],
        rows: rows.map((r) => [r[0]!, r[2]!, r[4]!]),
      }),
      L = candidates(paper.m, paper, p, await askedGraph(paper.m, paper, p));
    is("short starts and finishes with days under them are a plan and what happened", of(m, "spans")?.set?.plan === true, kinds(m));
    is(
      "and the picture stands beside dates that were typed",
      L.some((c) => c.g.recipe.form === "spans"),
      L.map((c) => c.g.recipe.form ?? "asked").join(),
    );
    const streets = await withFile(
      "roads.csv",
      [["Road", "Main st", "Side st", "Fin"], ...jobs.map((_, k) => [`Road ${k + 1}`, 30 + hat(k, 9), 12 + hat(k, 7), 40 + hat(k, 5)])],
      "# How wide are our streets?\n\nI measured 6 roads where a main street meets a side street.\n",
    );
    is("streets have no start", !of(streets, "spans"), kinds(streets));
  }
});
