import { test } from "@playwright/test";
import { asMany } from "../lib/graphs/as-many";
import { stepsAcross } from "../lib/graphs/asked-along";
import { measureAlone } from "../lib/graphs/asked-draw";
import { askedOf } from "../lib/graphs/asked";
import { layout, type Checked } from "../components/graphs/draw";
import { ownEnds } from "../components/graphs/draw/scale";
import { figure } from "../components/graphs/draw/figure";
import { candidates, inPlanWords } from "../lib/graphs/eye";
import { paperOf } from "../lib/graphs/paper";
import { offersOf } from "../lib/graphs/offers";
import { type Material } from "../lib/graphs/read-all";
import { is } from "./graphs";
import { drawn, material } from "./fixtures/graphs/cases/forms-kit";
import { ask, plan, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/** What a scale, a number and a mark say of themselves: names, units, both ends of a rating, and nothing that nobody explains. Every project here is made up. */
test("what a scale, a number and a mark say of themselves", async () => {
  type Some = Parameters<typeof plan>[0];
  /** The words of the drawing, as many as a narrow page has room for. */
  const wordsAt = (g: Checked, w: number): string[] =>
      [...figure(g, [w], { id: "q" }).drawings[0]!.svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((t) =>
        t[1]!
          .replace(/<[^>]+>/g, "")
          .replace(/[\s\u00a0]+/g, " ")
          .trim(),
      ),
    specials = (m: Material, p: Some, form?: string) => {
      const { paper } = paperOf(m),
        q = askedOf(paper.m, paper, plan(p));
      return candidates(
        paper.m,
        paper,
        {
          ...plan(p),
          also: offersOf(paper.m)
            .filter((o) => form && o.form === form)
            .flatMap((o) => o.id ?? []),
        },
        q,
      );
    };

  /* The scale along the bottom of two ways of measuring one thing keeps its name on a phone. */
  {
    const a = [31.2, 44.1, 28.7, 52.3, 39.8, 47.5, 35.1, 41.9, 55.2, 33.6, 49.4, 37.7, 43.2, 58.1, 30.4, 46.3],
      off = [3, 5, 1, -2, 4, 6, 0, 3, 2, 4, 5, 1, 3, 16, 2, 4],
      m = await withFile(
        "grip.csv",
        [["Climber", "Hand dial grip kg", "Soft wrist strap grip kg"], ...a.map((v, i) => [`C${i + 1}`, v, (v + off[i]!).toFixed(1)])],
        "# Grip strength by two tools\n\nDo the soft wrist strap and the hand dial agree? I measured the grip of 16 climbers with both methods. The strap read 3.6 kg higher than the dial on average.",
      ),
      c = specials(
        m,
        {
          kind: "pairs",
          title: "The soft wrist strap read climbers' grip 3.6 kg higher than the hand dial did on average",
          measure: "Grip strength, kg, by the dial and by the strap",
          file: { table: "T1", y: ["Hand dial grip kg", "Soft wrist strap grip kg"], how: "each", rowIs: "climber" },
          oneIs: "climber",
          tested: "Sixteen climbers, each measured once with both tools on one evening",
        },
        "agree",
      ),
      g = c.find((q) => q.g.recipe.form === "agree")?.g;
    is("two tools set against each other", !!g, c.map((q) => q.g.recipe.form ?? q.from).join());
    if (g) {
      const said = wordsAt(g, 340);
      is(
        "its bottom scale says what it measures",
        said.some((t) => /^Grip/.test(t)),
        said.join(" | "),
      );
    }
  }

  /* A distance between two ends has its unit, and is never a bare number. */
  {
    const m = await wrote(
        "# Knots\n\nI taught knots with a film or with a card. With the film the sailors tied 21.4 knots right out of 30 and with the card 27.9. The dancers tied 14.2 with the film and 23.2 with the card. The dancers gained 9 knots.",
      ),
      p = (title: string): Some => ({
        kind: "sides",
        title,
        measure: "Mean score, knots right out of 30",
        across: ["Film", "Card"],
        rows: [
          ["Sailors", "21.4", "27.9"],
          ["Dancers", "14.2", "23.2"],
        ],
        strong: ["Dancers"],
        oneIs: "group",
      });
    const a = ask(m, p("A card gave dancers 9 knots more than a film"));
    is("9 knots apart", /9 knots apart/.test(a.words), a.words.slice(0, 400));
    const b = ask(m, p("A card put dancers 9 ahead of a film"));
    is("a word that is no unit isn't put beside the number", !/9 ahead apart/.test(b.words), b.words.slice(0, 400));
  }
  {
    const m = await wrote(
        "# The mill\n\n| Job | Planned | Done |\n|---|---|---|\n| Clear the race | 3 March 2025 | 8 March 2025 |\n| New sluice | 7 April 2025 | 19 May 2025 |\n| Rebuild the wheel | 2 June 2025 | 7 July 2025 |\n\nThe sluice and the wheel ran 5 to 6 weeks late. The race was cleared 5 days late.",
      ),
      p = (title: string): Some => ({
        kind: "pairs",
        title,
        measure: "Finish dates, planned and done",
        across: ["Planned", "Done"],
        rows: [
          ["Clear the race", "3 March 2025", "8 March 2025"],
          ["New sluice", "7 April 2025", "19 May 2025"],
          ["Rebuild the wheel", "2 June 2025", "7 July 2025"],
        ],
        oneIs: "job",
      });
    const a = ask(m, p("The big jobs at the mill ran 5 to 6 weeks late"));
    is("the 5 of 5 to 6 weeks is no 5 days", !!a.g && !/\b5 apart/.test(a.words), a.cant || a.words.slice(0, 400));
    const b = ask(m, p("The mill race was cleared 5 days late"));
    is("5 days, said as days, stand at their own row", /5 days/.test(b.words.replace(/^.*?late/, "")), b.cant || b.words.slice(0, 400));
  }

  {
    const m = await wrote(
        "# Spelling club\n\nBefore the club the Owls got 6.2 words right out of 20 and after it 12.9. The Wrens went from 6.0 to 10.5. The Owls gained 6.7 words.",
      ),
      a = ask(m, {
        kind: "pairs",
        title: "The Owls gained 6.7 words at the spelling club",
        measure: "Mean score, words right out of 20",
        across: ["Before", "After"],
        rows: [
          ["Owls", "6.2", "12.9"],
          ["Wrens", "6.0", "10.5"],
        ],
        oneIs: "group",
      });
    is("a before and an after are so many words higher", /6\.7 words higher/.test(a.words), a.cant || a.words.slice(0, 300));
  }

  /* So much for every so many more, and more of what, on a phone as well. */
  {
    const late = Array.from({ length: 24 }, (_, i) => 4 + 1.8 * i),
      all = late.map((_, i) => 400 + 37 * (i % 7)),
      came = late.map((v, i) => Math.round((all[i]! * (72 - 0.4 * v + [2, -3, 1, 4, -2, 0, 3, -4, 2][i % 9]!)) / 100)),
      share = came.map((v, i) => (100 * v) / all[i]!),
      sum = (l: number[]) => l.reduce((a, b) => a + b, 0),
      m = await withFile(
        "clubs.csv",
        [["club", "members", "sessions_attended", "pct_late_buses"], ...late.map((v, i) => [`Club ${i + 1}`, all[i]!, came[i]!, v.toFixed(1)])],
        `# Late buses\n\nI worked out attendance as sessions attended divided by members. Across the clubs it was ${((100 * sum(came)) / sum(all)).toFixed(1)}%, ranging from ${Math.min(...share).toFixed(1)}% to ${Math.max(...share).toFixed(1)}%.\n\nThe correlation between late buses and attendance was -0.90. The fitted line suggests that every extra 10 points of late buses goes with attendance about 4 points lower.`,
      ),
      c = specials(
        m,
        {
          kind: "cloud",
          title: "Clubs with more late buses had fewer members come",
          measure: "Attendance and late buses, %",
          across: ["Late buses, %", "Attendance, %"],
          file: { table: "T1", y: "sessions_attended", over: "members", times: "100", x: "pct_late_buses", how: "each", rowIs: "club" },
          oneIs: "club",
        },
        "curve",
      ),
      g = c.find((q) => q.g.recipe.form === "curve")?.g,
      t = g ? wordsAt(g, 340).join(" ") : "";
    is("a line through the clubs", !!g, c.map((q) => q.g.recipe.form ?? q.from).join());
    is("every 10 points more of what, on a phone", /10 points more late buses/i.test(t), t);
  }

  /* The planner's own words on where a number was found are no part of a name. */
  for (const [t, want] of [
    ["Zinc found and claimed, mg per 100 g, as printed in the results table", "Zinc found and claimed, mg per 100 g"],
    ["Mean depth, m, as given in my report", "Mean depth, m"],
    ["Errors as printed in the first edition, per page", "Errors as printed in the first edition, per page"],
    ["Loans of books as listed in each branch, thousands", "Loans of books as listed in each branch, thousands"],
  ] as const)
    is(`"${t}"`, measureAlone(t) === want, measureAlone(t));

  /* Both ends of a scale, each with what it means. */
  is("5 = no wear and 1 = worn through", ownEnds("Wear grade, 5 = no wear and 1 = a hole", [2, 3.5, 4.5])?.join() === "1,5");
  is("a number off the scale shows that it isn't one", ownEnds("Wear grade, 5 = no wear and 1 = a hole", [2, 6]) === null);
  is("a grade, 1 to 5", ownEnds("Wear grade, 1 to 5 (5 is no wear)", [2, 3.5, 4.5])?.join() === "1,5");
  is("grades 1 to 5 are five classes", ownEnds("Sprint time, seconds, grades 1 to 5", [2.8, 3.5, 4.5]) === null);
  is("one number with a meaning is no scale", ownEnds("Visits a week, 1 = one trip", [1, 3, 4]) === null);
  is("1 = yes and 2 = no are codes", ownEnds("Answer, 1 = yes and 2 = no", [1, 2]) === null);

  /* A heading that is a time: "t6h" is 6 h. */
  {
    const rows = (heads: string[]) => [
        ["Jar", "Sugar", ...heads],
        ["J1", "Honey", 0.1, 0.4, 0.9, 1.6],
        ["J2", "Honey", 0.1, 0.5, 1.0, 1.7],
        ["J3", "Syrup", 0.1, 0.2, 0.5, 0.8],
        ["J4", "Syrup", 0.1, 0.3, 0.4, 0.9],
      ],
      draw = async (heads: string[], acrossName: string) =>
        ask(await withFile("mead.csv", rows(heads), "# Mead\n\nFour jars, two with honey and two with syrup. Honey made more gas."), {
          kind: "lines",
          title: "Honey made more gas than syrup",
          measure: "Gas made, litres",
          acrossName,
          file: { table: "T1", y: heads, by: "Sugar", how: "average", rowIs: "jar" },
        }),
      ticks = (q: Awaited<ReturnType<typeof draw>>) =>
        q.g
          ? [...layout(q.g, 720, { id: "q" }).svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((t) =>
              t[1]!.replace(/<[^>]+>/g, "").replace(/\u00a0/g, " "),
            )
          : [q.cant];
    const a = ticks(await draw(["t0h", "t6h", "t12h", "t24h"], "Time in the jar"));
    is("t6h stands as 6 h", a.some((t) => /^(?:6 h|6)$/.test(t)) && !a.some((t) => /^t\d/.test(t)), a.join(" | "));
    const col = (name: string) => ({ name, raw: ["1", "2"], num: Float64Array.of(1, 2), dp: 0, type: "number" }) as never,
      said = (heads: string[], name: string) => stepsAcross(heads.map(col), name, "")?.said?.join();
    is(
      "t0, t15 and t30 under a time are minutes",
      said(["t0", "t15", "t30"], "Time, minutes") === "0,15,30",
      said(["t0", "t15", "t30"], "Time, minutes"),
    );
    is(
      "T1 to T4 with no word of time stay as they are",
      said(["T1", "T2", "T3", "T4"], "Trap") === "T1,T2,T3,T4",
      said(["T1", "T2", "T3", "T4"], "Trap"),
    );
  }

  /* 2.4 times more, where it is 2.4 times as much. */
  {
    const g = (title: string, key: string, names: Record<string, string> = {}): { g: Checked } =>
        ({ g: { recipe: { title, names, facts: [{ id: "F1", text: "2.4", key }] } } }) as never,
      said = (title: string, key = "times", names = {}) => asMany([g(title, key, names)])[0]!.g.recipe.title,
      N = { x: "Bait (g)", y: "Crabs" };
    is("as much of a thing", said("The deep pots needed {F1} times more bait", "times", N) === "The deep pots needed {F1} times as much bait");
    is(
      "as many of what is counted",
      said("The deep pots held {F1} times more crabs than the rest", "x:times:Deep", N) === "The deep pots held {F1} times as many crabs as the rest",
    );
    is("as fast as", said("Oil ran {F1} times faster at 40 than at 20", "ratio:0") === "Oil ran {F1} times as fast at 40 as at 20");
    is(
      "a number nobody worked out as a ratio stays",
      said("The deep pots needed {F1} times more bait", "mean:Deep", N) === "The deep pots needed {F1} times more bait",
    );
    is("likely is no amount", said("Crabs were {F1} times more likely to stay", "times", N) === "Crabs were {F1} times more likely to stay");
    is(
      "nothing is said to be faster than what",
      said("Oil ran {F1} times faster from 20 to 40", "ratio:0") === "Oil ran {F1} times faster from 20 to 40",
    );
  }

  /* A special picture takes the plan's words where the heading of a column falls short. */
  {
    const at = (i: number, k: number) => 1 + ((i * i * 3 + k * 5 + i) % 7),
      rows = Array.from({ length: 120 }, (_, i) => [`P${i + 1}`, i % 2 ? "Plain cover" : "Drawn cover", at(i, 1), at(i, 2), at(i, 3)] as const),
      mean = (c: string) => {
        const l = rows.filter((r) => r[1] === c).map((r) => (r[2] + r[3] + r[4]) / 3);
        return (l.reduce((a, b) => a + b, 0) / l.length).toFixed(2);
      },
      draw = async (scale: string) => {
        const m = await withFile(
          "covers.csv",
          [["ReaderID", "Cond", "WR_1", "WR_2", "WR_3"], ...rows.map((r) => [...r])],
          `# Book covers\n\nI made two covers for one book. A web page showed each person one version at random. They then rated three statements${scale}, which I averaged into one reading interest score.\n\nI got 120 responses.\n\nThe mean reading interest score was ${mean("Plain cover")} for the plain cover and ${mean("Drawn cover")} for the drawn cover.`,
        );
        return specials(
          m,
          {
            kind: "dots",
            title: "A drawn cover did not clearly raise the wish to read",
            measure: "Reading interest score, average of three 1 to 7 ratings",
            file: { table: "T1", y: "Reading interest score", by: "Cond", how: "each", rowIs: "response" },
            oneIs: "response",
          },
          "marks",
        ).flatMap((c) => (c.from === "special" ? Object.values(c.g.recipe.names) : []));
      };
    const a = await draw(" from 1 to 7");
    is("ratings from 1 to 7 say so along their scale", a.includes("Reading interest score, 1 to 7"), a.join(" | "));
    const b = await draw("");
    is("a scale the write-up doesn't name isn't printed", b.includes("Reading interest score"), b.join(" | "));
  }

  /* A heading that is only a sign takes the name the plan gives that very column. */
  {
    const g = { recipe: { title: "", names: { x: "2Phi", y: "I", row: "step" } }, data: { rows: 0, cols: [] } } as never,
      p = (x: string) =>
        ({
          ...plan({ measure: "Light let through, counts", acrossName: "Angle of the crystal, degrees", file: { table: "T1", y: "I", x } }),
        }) as never,
      names = (x: string) => inPlanWords(g, p(x), { wrote: "", text: "" } as never).recipe.names;
    is(
      "I and 2Phi are named",
      names("2Phi").y === "Light let through, counts" && names("2Phi").x === "Angle of the crystal, degrees",
      JSON.stringify(names("2Phi")),
    );
    is("a sign of another column keeps its own", names("Time").x === "2Phi", JSON.stringify(names("Time")));
  }

  /* No mark on a list of people that nobody explains: grey lines stood between answers that share a shade. */
  {
    const groups: [string, number[]][] = [
        ["Cyclists", [6, 14, 38, 22]],
        ["Walkers", [16, 20, 18, 7]],
      ],
      steps = ["Never", "Rarely", "Sometimes", "Often"],
      rows = groups.flatMap(([n, l]) => l.flatMap((k, j) => Array.from({ length: k }, () => [n, steps[j]!]))),
      m = await material(
        "gloves.csv",
        [["id", "How they travel", "Lost a glove"], ...rows.map((_, i) => [i + 1, ...rows[(i * 11) % rows.length]!])],
        "# Lost gloves\n\nI asked 141 people. 75% of cyclists had lost a glove sometimes or often, against 41% of walkers.",
      ),
      g = drawn("within", m, { title: "Cyclists lost a glove more often than walkers", strong: [] });
    is("everybody is a dot under a bracket", !!g);
    if (g) {
      const { svg } = layout(g, 720, { id: "q" });
      is(
        "and no grey line stands between them",
        !/<path class="[^"]*gx-s-quiet[^"]*"/.test(svg),
        svg.match(/<path class="[^"]*gx-s-quiet[^>]*>/)?.[0],
      );
      is("the bracket that says how far the share runs stays", /<path class="[^"]*gx-s-strong[^"]*"/.test(svg));
    }
  }

  /* Two events two days apart are two dots. */
  {
    const m = await wrote(
        "# The pond\n\nThe pond wall broke on 4 May 2023. The path closed on 5 May 2023. The council met on 10 October 2023. The wall was rebuilt by 2 June 2025.",
      ),
      q = ask(m, {
        kind: "dates",
        title: "The pond wall took two years to rebuild",
        measure: "What happened, and when",
        rows: [
          ["Pond wall broke", "4 May 2023"],
          ["Path closed", "5 May 2023"],
          ["Council met", "10 October 2023"],
          ["Wall rebuilt", "2 June 2025"],
        ],
        oneIs: "event",
      }),
      hits = q.g ? layout(q.g, 340, { id: "q" }).hits : { x: [], y: [] },
      at = [...hits.x].map((x, k) => [x, hits.y[k]!] as const).sort((a, b) => a[1] - b[1]);
    is(
      "two events a day apart have a dot each",
      at.length === 4 && Math.hypot(at[0]![0] - at[1]![0], at[0]![1] - at[1]![1]) > 9,
      q.cant || JSON.stringify(at),
    );
    is("events that are far apart stay on the line", at.length === 4 && at[0]![0] === at[2]![0] && at[2]![0] === at[3]![0], JSON.stringify(at));
  }
});
