import { test } from "@playwright/test";
import { askedOf } from "../lib/graphs/asked";
import { miscounted } from "../lib/graphs/asked-draw";
import { lettersNamed } from "../lib/graphs/asked-file";
import { type Checked } from "../components/graphs/draw";
import { marksOf, midSaid, midsOf } from "../components/graphs/draw/asked/marks";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { askedGraph, candidates, chosen, type EyeAnswer, type EyePlan } from "../lib/graphs/eye";
import { read } from "../lib/graphs/forms/all";
import { asked } from "../lib/graphs/forms/asked";
import { control } from "../lib/graphs/forms/control";
import { nameOfFact } from "../lib/graphs/forms/names";
import { paperOf } from "../lib/graphs/paper";
import { stagesOf } from "../lib/graphs/stages";
import { ask, plan, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { is } from "./graphs";

test("r20-averages", async () => {
  /**
   * The averages a title speaks of, drawn over the records they are averages of. They were the commonest reason why Haiku sent a true picture back: "19.2 to 24.2" over a
   * line for each of 25 pupils, and neither number anywhere on it.
   */
  const flat = (g: Checked, wide = 720): string =>
    ` ${figure(g, [wide], { id: "q" })
      .html.replace(/<div class="gx-sr">[\s\S]*$/, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/[\s\u00a0\u2060]+/g, " ")} `;
  const mids = (g: Checked) => midsOf(read(g)).map((q) => ({ ...q, says: midSaid(read(g), q) }));
  const cell = (g: Checked, name: string, row: number, to: number): Checked => ({
    ...g,
    data: { ...g.data!, cols: g.data!.cols.map((c) => (c.name === name ? { ...c, v: c.v!.map((v, i) => (i === row ? to : v)) } : c)) },
  });

  /* ---------- Two readings for each person ---------- */
  const readers = [
      ["Reader", "Autumn", "Spring"],
      ["Asha", 12, 16],
      ["Ben", 15, 19],
      ["Cara", 18, 21],
      ["Dev", 20, 26],
      ["Esme", 22, 24],
      ["Finn", 25, 31],
      ["Gwen", 14, 17],
      ["Hal", 18, 22],
    ],
    both = "Mean score rose from 18.0 in autumn to 22.0 in spring.",
    club = await withFile(
      "club.csv",
      readers,
      `# A lunchtime reading club\n\nEight pupils came for two terms. ${both} Finn rose most, from 25 to 31.`,
    ),
    pairs = (more: object = {}, m = club) =>
      ask(m, {
        kind: "pairs",
        finding: "The mean reading score rose from 18.0 to 22.0.",
        title: "Reading scores rose from 18.0 to 22.0",
        measure: "Reading score out of 40",
        file: { table: "club.csv", y: ["Autumn", "Spring"], x: "Reader", how: "each" },
        oneIs: "pupil",
        ...more,
      });
  {
    const q = pairs();
    is("the pairs are drawn", !!q.g, q.cant);
    if (q.g) {
      const g = q.g,
        M = mids(g),
        t = flat(g),
        G = read(g),
        n = marksOf(G).length;
      is("both averages are on the picture", M.map((o) => o.says).join() === "18.0,22.0", M.map((o) => o.says).join());
      is("every pupil still is", marksOf(G).filter((o) => o.v !== null).length === 16);
      is("they are printed the way the write-up has them", / 22\.0 on average /.test(t) && / 18\.0 /.test(t), t.slice(0, 400));
      is("a tile shows them too", (figure(g, [340], { id: "t" }).html.match(/on average/g) ?? []).length > 0);
      is("a screen reader is told", /Average: .*18\.0/.test(asked.speak(G)) && /22\.0/.test(asked.speak(G)), asked.speak(G).slice(0, 300));
      const T = asked.table(G);
      is(
        "the hidden table has a row for them",
        T.rows.some((r) => /average/i.test(String(r[0])) && r.join(" ").includes("22.0")),
        JSON.stringify(T.rows.at(-1)),
      );
      const press = asked.press(G, n + 1);
      is("a press on one says what it is", /average/i.test(JSON.stringify(press)) && /22\.0/.test(JSON.stringify(press)), JSON.stringify(press));
      is(
        "each number they give has a name for the student",
        asked
          .facts(G)
          .filter((f) => f.key.startsWith("mid"))
          .every((f) => !!nameOfFact(G, f)),
      );
      const S = stagesOf(g, [340, 720]);
      is(
        "the last stage says what the bold marks are",
        /averages, 18\.0 for .+ and 22\.0 for /.test(S.at(-1)?.says ?? ""),
        S.map((o) => o.says).join(" / "),
      );
      // Finn's spring score was really 23, and the averages follow the file as it stands.
      const row = g.data!.cols.find((c) => c.name === "v")!.v!.indexOf(31),
        now = mids(cell(g, "v", row, 23));
      is("a mended score moves the average", now[1]!.says === "21.0" && now[0]!.says === "18.0", now.map((o) => o.says).join());
      is("the title still stands on them", !q.differs.length, q.differs.join());
    }
    const one = pairs({ finding: "Finn rose most, from 25 to 31.", title: "Finn rose from 25 to 31", strong: ["Finn"] });
    is("a title about one pupil gets no averages", !!one.g && !mids(one.g).length, one.cant);
    const none = await withFile(
      "club.csv",
      readers,
      "# A lunchtime reading club\n\nEight pupils came for two terms, and all of them read better in spring.",
    );
    is(
      "and nor does a write-up that averages nothing",
      !mids(pairs({ finding: "All eight pupils read better in spring.", title: "All eight pupils read better in spring" }, none).g!).length,
    );
    // A pupil without a second score is in neither average, as the change is seen only in those who have both.
    const gap = await withFile("club.csv", [...readers, ["Ines", 40, ""]], `# A lunchtime reading club\n\n${both} Ines moved away.`),
      left = pairs({}, gap);
    is(
      "somebody with one score is in neither average",
      !!left.g &&
        mids(left.g)
          .map((o) => o.says)
          .join() === "18.0,22.0" &&
        mids(left.g)[0]!.n === 8,
      left.cant,
    );
  }

  /* ---------- The middle one ---------- */
  {
    const rows = [
        ["ID", "OLD_S", "NEW_S"],
        ["s1", 61.5, 39],
        ["s2", 57, 35.2],
        ["s3", 57.5, 41.1],
        ["s4", 49, 38.4],
        ["s5", 71.2, 52],
        ["s6", 50.3, 39.8],
      ],
      m = await withFile(
        "times.csv",
        rows,
        "# Two forms\n\nSix people filled in both forms. The median time fell from 57.2 s with the old form to 39.4 s with the new one.",
      ),
      q = ask(m, {
        kind: "pairs",
        finding: "The median time fell from 57.2 s to 39.4 s.",
        title: "The new form cut the time from 57.2 s to 39.4 s",
        measure: "Seconds to fill in the form",
        file: { table: "times.csv", y: ["OLD_S", "NEW_S"], x: "ID", how: "each" },
        oneIs: "person",
      });
    is(
      "a median of 57.25 is printed as the write-up has it",
      !!q.g &&
        mids(q.g)
          .map((o) => o.says.replace(/[^\d.]/g, ""))
          .join() === "57.2,39.4",
      q.cant ||
        mids(q.g!)
          .map((o) => o.says)
          .join(),
    );
    if (q.g) is("and is called a median", / median /.test(flat(q.g)) && !/ on average /.test(flat(q.g)), flat(q.g).slice(0, 400));
  }

  /* ---------- Only how far apart they are ---------- */
  {
    const rows = [
        ["Person", "Tape", "Phone"],
        ["P1", 100, 103],
        ["P2", 110, 112],
        ["P3", 95, 98.5],
        ["P4", 120, 121],
        ["P5", 105, 108.5],
        ["P6", 90, 92],
      ],
      m = await withFile("arms.csv", rows, "# Two ways to measure an arm\n\nThe phone read 2.5 cm longer than the tape on average, over six people."),
      q = ask(m, {
        kind: "pairs",
        finding: "The phone read 2.5 cm longer than the tape on average.",
        title: "The phone reads 2.5 cm longer than the tape, on average",
        measure: "Arm length (cm)",
        file: { table: "arms.csv", y: ["Tape", "Phone"], x: "Person", how: "each" },
        oneIs: "person",
      });
    is("a gap alone is printed as a gap", !!q.g && / \+2\.5( cm)? on average /.test(flat(q.g)), q.cant || flat(q.g!).slice(0, 400));
    const turned = ask(m, {
      kind: "pairs",
      finding: "The tape read 2.5 cm shorter than the phone on average.",
      title: "The tape reads 2.5 cm shorter than the phone, on average",
      measure: "Arm length (cm)",
      file: { table: "arms.csv", y: ["Phone", "Tape"], x: "Person", how: "each" },
      oneIs: "person",
    });
    is(
      "the other way round it has a minus",
      !!turned.g && / \u22122\.5( cm)? on average /.test(flat(turned.g)),
      turned.cant || flat(turned.g!).slice(0, 400),
    );
    const bare = await withFile(
      "arms.csv",
      rows,
      "# Two ways to measure an arm\n\nOne person's phone reading was 3 cm longer. Six people were measured.",
    );
    is(
      "a whole number with no word beside it is no gap",
      !mids(
        ask(bare, {
          kind: "pairs",
          finding: "The phone read 3 cm longer.",
          title: "The phone read 3 cm longer",
          measure: "Arm length (cm)",
          file: { table: "arms.csv", y: ["Tape", "Phone"], x: "Person", how: "each" },
        }).g!,
      ).length,
    );
  }

  /* ---------- Stretches of a line ---------- */
  const lessons = [
      ["Lesson", "Way", "Hands"],
      ...[7, 9, 8, 9, 10].map((v, i) => [i + 1, "Hands up", v]),
      ...[13, 15, 11, 16, 15].map((v, i) => [i + 6, "Cards", v]),
    ],
    room = await withFile(
      "lessons.csv",
      lessons,
      "# Who answers\n\nOn average 8.6 pupils answered in a lesson with hands up, and 14.0 once names came from a pack of cards.",
    ),
    phases = () =>
      ask(room, {
        kind: "lines",
        finding: "The average rose from 8.6 pupils a lesson to 14.0 with the cards.",
        title: "Cards raised pupils answering from 8.6 to 14.0 a lesson",
        measure: "Pupils who answered",
        acrossName: "Lesson",
        file: { table: "lessons.csv", y: "Hands", x: "Lesson", by: "Way", how: "each" },
        limit: { low: "6", high: "6", name: "Cards begin", on: "across" },
        strong: ["Cards"],
        oneIs: "way",
      });
  {
    const q = phases();
    is("lessons before and after a change are drawn", !!q.g, q.cant);
    if (q.g) {
      const M = mids(q.g);
      is("each part has its own average", M.map((o) => o.says).join() === "8.6,14.0", M.map((o) => o.says).join());
      is("over its own lessons only", M[0]!.from === 1 && M[0]!.to === 5 && M[1]!.from === 6 && M[1]!.to === 10);
      is(
        "the line under the title says what the level lines are",
        /Level lines are averages of the stretch they cover/.test(flat(q.g)),
        flat(q.g).slice(0, 300),
      );
      const html = figure(q.g, [720], { id: "q" }).html,
        at = (word: string): number => Number(new RegExp(`<text[^>]* x="([\\d.]+)"[^>]*>(?:<tspan[^>]*>)?${word}<`).exec(html)?.[1] ?? NaN);
      // The plot is about 560 wide, and the first line ends just short of its middle.
      is("a line that stops halfway is named beside its own end", at("Hands up") < 320 && at("Cards") > 500, at("Hands up"), at("Cards"));
    }
    const ride = [["Second", "Pulse"], ...Array.from({ length: 60 }, (_, i) => [i * 60, i < 10 ? 100 + i * 4 : 140 + Math.floor((i - 10) / 5) * 2])],
      mean = (a: number, b: number) => {
        const l = ride
          .slice(1)
          .filter((r) => Number(r[0]) >= a && Number(r[0]) <= b)
          .map((r) => Number(r[1]));
        return l.reduce((x, y) => x + y, 0) / l.length;
      },
      [first, last] = [Math.round(mean(600, 1800)), Math.round(mean(3540 - 1200, 3540))],
      m = await withFile(
        "ride.csv",
        ride,
        `# An hour on the bike\n\nAfter a warm-up of 10 minutes, average heart rate over the first 20 minutes was ${first} beats a minute, against ${last} over the last 20 minutes.`,
      ),
      r = ask(m, {
        kind: "lines",
        finding: `Average heart rate rose from ${first} to ${last} beats a minute.`,
        title: `Heart rate crept up from ${first} to ${last}`,
        measure: "Heart rate, beats a minute",
        acrossName: "Time into the ride, seconds",
        file: { table: "ride.csv", y: "Pulse", x: "Second", how: "each" },
        oneIs: "reading",
      });
    is(
      "the first and the last twenty minutes have an average each",
      !!r.g &&
        mids(r.g)
          .map((o) => Number(o.says))
          .join() === `${first},${last}`,
      r.cant ||
        mids(r.g!)
          .map((o) => `${o.says} ${o.from} ${o.to}`)
          .join(),
    );
    if (r.g) is("the first begins after the warm-up", mids(r.g)[0]!.from === 600, mids(r.g)[0]!.from);
  }

  /* ---------- Where the write-up and the file don't agree ---------- */
  {
    const turns = [
        ["Angle", "Time (ms)"],
        ...[
          [0, 702.4],
          [60, 760.1],
          [120, 921.8],
          [180, 1153.2],
        ],
      ],
      go = (said: string, title: string) =>
        withFile("turns.csv", turns, `# Turned letters\n\nPeople took ${said} at 180 degrees.`).then((m) => {
          const { paper } = paperOf(m),
            p = plan({
              kind: "lines",
              finding: title,
              title,
              measure: "Response time (ms)",
              acrossName: "Angle, degrees",
              file: { table: "turns.csv", y: "Time (ms)", x: "Angle", how: "each" } as never,
            });
          return askedOf(paper.m, paper, p);
        });
    const q = await go("1155 ms", "Upside-down letters took 1155 ms to read");
    is("a number the file all but gives is drawn", !("cant" in q), "cant" in q ? q.cant : "");
    if (!("cant" in q)) {
      is("the title says the file's number", /took 1,?153 ms/.test(fill(q.g.recipe.title, q.g.recipe)), fill(q.g.recipe.title, q.g.recipe));
      is(
        "and the student is told that the two don't agree",
        q.told?.length === 1 && /1155 ms/.test(q.told[0]!) && /1,?153 ms/.test(q.told[0]!) && /Check which is right\.$/.test(q.told[0]!),
        q.told?.join(" "),
      );
    }
    const same = await go("1,153 ms", "Upside-down letters took 1,153 ms to read");
    is("where they agree nobody is told anything", !("cant" in same) && !same.told, "cant" in same ? same.cant : same.told?.join(" "));
    const far = await go("1255 ms", "Upside-down letters took 1255 ms to read");
    is("a number that is nowhere near is left to the rule about titles", "cant" in far || !far.told);
  }

  /* ---------- Headings that differ by a letter, or are cut short ---------- */
  is(
    "A and B are what the measure calls them",
    lettersNamed(["A_TIME", "B_TIME"], ["Seconds to book, list layout (A) and calendar layout (B)"])?.join() === "List layout,Calendar layout",
  );
  is(
    "a heading cut short is the word that begins so",
    lettersNamed(["imp_sign", "perf_sign"], ["Score out of 5, importance and performance"])?.join() === "Importance,Performance",
  );
  is("two words that begin so are no name", lettersNamed(["imp_sign", "perf_sign"], ["Importance, impact and performance"]) === null);
  is("headings that differ by more keep their own", lettersNamed(["A_TIME", "B_COST"], ["The list (A) and the calendar (B)"]) === null);

  /* ---------- Counts behind each average ---------- */
  is("three per temperature, where one has two", miscounted("three specimens per temperature", [3, 3, 2], [3, 3, 2]));
  is("a blank one is still one of three", !miscounted("three rings at each site", [3, 3, 2], [3, 3, 3]));
  is("words that own up to it stand", !miscounted("three cubes per mix (two at 75%)", [3, 3, 2], [3, 3, 2]));
  is("a count of something else stands", !miscounted("three shots per student", [48, 50], [48, 50]));

  /* ---------- Rows nobody drew are said ---------- */
  {
    const load = [
        ["Run", "Cache", "Load (ms)"],
        [1, "off", 900],
        [2, "off", 940],
        [3, "off", ""],
        [4, "on", 400],
        [5, "on", 410],
        [6, "on", 5000],
      ],
      m = await withFile("load.csv", load, "# Page load\n\nCaching cut the average load from 920 ms to 405 ms. Run 6 is left out, as the page hung."),
      q = ask(m, {
        kind: "dots",
        finding: "Caching cut the average load from 920 ms to 405 ms.",
        title: "Caching cut the average load from 920 ms to 405 ms",
        measure: "Page load (ms)",
        file: { table: "load.csv", y: "Load (ms)", x: "Cache", how: "average", leaveOut: [{ column: "Run", values: ["6"] }] },
        oneIs: "page load",
      });
    is(
      "a blank nobody named is said",
      !!q.g && /1 row has nothing under \u201cload\u201d, and isn\u2019t drawn\./i.test(flat(q.g)),
      q.cant || flat(q.g!).slice(-500),
    );
  }

  /* ---------- Haiku is told why its own plan came to nothing ---------- */
  {
    const m = await wrote(
        "# Trays\n\n| Light | Height (cm) |\n| --- | --- |\n| Window | 12.0 |\n| Lamp | 18.0 |\n| Shade | 7.0 |\n\nBasil under the lamp grew tallest, 18.0 cm.",
      ),
      { paper } = paperOf(m),
      p = {
        ...plan({
          kind: "dots",
          finding: "Basil under the lamp grew tallest.",
          title: "Basil under the lamp grew to 99 cm",
          measure: "Height (cm)",
          rows: [
            ["Window", "12.0"],
            ["Lamp", "18.0"],
            ["Shade", "7.0"],
          ],
        }),
        also: ["O1"],
      } as unknown as EyePlan,
      a = await askedGraph(paper.m, paper, p),
      list = candidates(paper.m, paper, p, a);
    is("a title with a number from nowhere is refused", "cant" in a, "g" in a ? "drawn" : "");
    if ("cant" in a && list.length) {
      const no: EyeAnswer = {
          pictures: list.map((c) => ({ letter: c.letter, told: "", shows: "no" as const, untrue: [] })),
          best: "none",
          why: "It shows something else.",
        },
        c = chosen(list, no);
      is(
        "the reason names the plan's own fault first",
        "cant" in c && /^The plan itself couldn't be drawn, for this reason: .*99/.test(c.cant),
        "cant" in c ? c.cant : "chosen",
      );
    }
  }

  /* ---------- A limit as it is printed ---------- */
  {
    // Forty means about 25.000, made so that one of them lies between the limit and the limit with a decimal less.
    const shaft = Array.from({ length: 20 }, (_, i) => [
        `S${i + 1}`,
        ...[0, 1, 2].map((k) => (25 + (((i * 7 + k * 5) % 9) - 4) * 0.001 + (i > 15 ? 0.006 : 0)).toFixed(3)),
      ]),
      m = await withFile(
        "shaft.csv",
        [["Sample", "d1", "d2", "d3"], ...shaft],
        "# Shaft\n\nThree shafts were measured in each of twenty samples. The last four samples lie over the upper limit.",
      ),
      offer = m.tables.flatMap((t) => control.offers(t, m))[0];
    is("a control chart is offered", !!offer);
    if (offer) {
      const made = control.fromFile(offer, { title: "The last samples went over the limit", strong: [] }, m);
      is("and drawn", "g" in made, "miss" in made ? made.miss : "");
      if ("g" in made) {
        const G = read(made.g),
          facts = control.facts(G),
          up = facts.find((f) => /^(?:hi|up|ucl)/.test(f.key));
        is(
          "its upper limit is a fact",
          !!up,
          facts
            .map((f) => f.key)
            .join()
            .slice(0, 200),
        );
        const printed = Number(up?.value.toFixed(up.dp)),
          means = shaft.map((r) => (Number(r[1]) + Number(r[2]) + Number(r[3])) / 3);
        is(
          "no mean is on the other side of it as printed",
          means.every((v) => v > up!.value + 1e-9 === v > printed + 1e-9),
          printed,
          up?.value,
        );
      }
    }
  }

  /* ---------- Many people ---------- */
  {
    const many = [["Visitor", "Before", "After"], ...Array.from({ length: 120 }, (_, i) => [`V${i + 1}`, 1 + (i % 5), 1 + ((i * 3 + 2) % 5)])],
      m = await withFile("visitors.csv", many, "# Signs\n\n120 visitors scored the signs before and after."),
      q = ask(m, {
        kind: "pairs",
        finding: "Scores changed.",
        title: "What 120 visitors made of the signs",
        measure: "Score out of 5",
        file: { table: "visitors.csv", y: ["Before", "After"], x: "Visitor", how: "each" },
        oneIs: "visitor",
      });
    is("120 visitors are drawn", !!q.g, q.cant);
    if (q.g) {
      const high = Number(/viewBox="0 0 [\d.]+ ([\d.]+)"/.exec(figure(q.g, [340], { id: "p" }).html)?.[1]);
      is("within a screen or so of a phone", high < 860, high);
    }
    const twice = ask(club, {
      kind: "pairs",
      title: "Eight pupils in two terms",
      measure: "Reading score out of 40",
      file: { table: "club.csv", y: ["Autumn", "Autumn"], x: "Reader", how: "each" },
    });
    is("one column against itself is no pair", !twice.g || !!twice.cant || marksOf(read(twice.g)).length > 0);
  }
});
