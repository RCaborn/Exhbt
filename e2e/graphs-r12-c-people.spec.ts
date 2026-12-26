import { test } from "@playwright/test";
import { type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { Graph } from "../components/graphs/draw/scene";
import { LIST } from "../lib/graphs/forms/all";
import { paperOf } from "../lib/graphs/paper";
import { type Copied } from "../lib/graphs/plan";
import { drawn, got, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** Everybody who took part: a line for each person, or a dot, with the average over them. All of these projects are made up. */
test("everybody who took part", async () => {
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    bell = () => rnd() + rnd() + rnd() - 1.5,
    avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const cell = (s: string | number) => {
    const t = String(s),
      n = t.replace(/[%£,]/g, "");
    return { v: Number(n), dp: (n.split(".")[1] ?? "").length, text: t };
  };
  const plan = (o: Partial<Copied> & { title: string }, across: (string | number)[], rows: [string, ...(string | number)[]][]): Copied =>
    ({
      kind: "pairs",
      measure: "",
      rowIs: "group",
      rowsAre: "groups",
      strong: [],
      across: across.map((name) => ({ name: String(name), ...(typeof name === "number" ? { at: name } : {}) })),
      rows: rows.map(([name, ...v]) => ({ name, cells: v.map(cell) })),
      leftOut: [],
      from: { kind: "typed" },
      ...o,
    }) as unknown as Copied;
  type M = Awaited<ReturnType<typeof material>>;
  const form = LIST.find((f) => f.id === "people")!,
    from = (p: Copied, m: M): Checked | null => got(form.fromCopied!(p, paperOf(m).paper)),
    as = (g: Checked | null) => g?.recipe.set?.as,
    mids = (g: Checked | null): string =>
      g
        ? form
            .facts(new Graph(g.recipe, g.data!))
            .filter((f) => f.key.startsWith("mid:"))
            .map((f) => f.value.toFixed(f.dp))
            .join(" ")
        : "";
  /** Everything a reader, a press or a screen reader could be given. */
  const all = (g: Checked): string => {
    const G = new Graph(g.recipe, g.data!);
    return [
      seen(g),
      form.speak(G),
      JSON.stringify(form.table(G)),
      ...Array.from({ length: g.data!.rows }, (_, k) => JSON.stringify(form.press(G, k))),
      JSON.stringify(g.recipe),
    ].join("\n");
  };

  /* 1. Many goes a person along a scale: each person's own average, and the average of those. */
  {
    const loads = [0, 5, 10, 20],
      rows = Array.from({ length: 14 }, (_, p) =>
        loads.flatMap((l) =>
          Array.from({ length: 6 - (p % 3) }, () => [`Climber ${p + 31}`, l, Number((9 + p * 0.2 + l * 0.35 + bell()).toFixed(2))]),
        ),
      ).flat(),
      own = (l: number) =>
        avg(Array.from({ length: 14 }, (_, p) => avg(rows.filter((r) => r[0] === `Climber ${p + 31}` && r[1] === l).map((r) => r[2] as number)))),
      v = loads.map((l) => own(l).toFixed(2)),
      m = await material(
        "rucksack.csv",
        [["Climber", "Load (kg)", "Climb time (s)"], ...rows],
        `# Rucksacks\n\nFourteen climbers went up with each load several times. I averaged each climber's times first. The means were ${v.join(", ")} s at 0, 5, 10 and 20 kg.\n`,
      ),
      g = from(
        plan(
          {
            kind: "lines",
            title: "Climbing slowed as the rucksack got heavier",
            measure: "Mean climb time",
            unit: "s",
            acrossName: "Load",
            acrossUnit: "kg",
            rowIs: "line",
          },
          loads,
          [["Mean climb time", ...v]],
        ),
        m,
      );
    is("rucksack: a line for each climber", as(g) === "lines" && new Set(g!.data!.cols[0]!.v).size === 14, `${as(g)}`);
    is("rucksack: the averages are the write-up's", mids(g) === v.join(" "), `${mids(g)} for ${v.join(" ")}`);
    is("rucksack: no line is called dark, for in the dark look it is the bright one", !!g && !/\bdark\b/i.test(all(g)));
    is("rucksack: no climber is named", !!g && !/Climber \d/.test(all(g)));
    keeps("rucksack", g, { spare: ["edit"] }); // Its title gives no number for an edit to change.
    const o = drawn("people", m, { title: "Climbing slowed as the rucksack got heavier", measure: "Climb time" });
    is("rucksack: it is offered from the file as well", as(o) === "lines" && mids(o) === v.join(" "), mids(o));
    keeps("rucksack offered", o, { spare: ["edit"] });
  }
  /* 2. Two columns of the same people, copied row by row with their codes. */
  const before = Array.from({ length: 18 }, () => 30 + Math.round(8 * bell())),
    after = before.map((b, i) => (i % 9 === 4 ? b - 2 : b + 3 + Math.round(2 * rnd())));
  {
    const m = await material(
        "balance.csv",
        [["Dancer", "Balance before (s)", "Balance after (s)", "Age"], ...before.map((b, i) => [`D${i + 1}`, b, after[i]!, 19 + (i % 5)])],
        `# Balance\n\nEighteen dancers held a balance before and after four weeks. The average went from ${avg(before).toFixed(1)} s to ${avg(after).toFixed(1)} s.\n`,
      ),
      p = plan(
        {
          title: "Balance held longer for 16 of 18 dancers",
          measure: "Balance held",
          unit: "s",
          rowIs: "dancer",
          rowsAre: "dancers",
          from: m.tables[0]!.from,
        },
        ["Before", "After"],
        before.map((b, i) => [`D${i + 1}`, b, after[i]!] as [string, number, number]),
      ),
      g = from(p, m);
    is("balance: a line for each dancer", as(g) === "lines", `${as(g)}`);
    is("balance: the title is tied to the lines", !!g && /\{F/.test(g.recipe.title), g?.recipe.title);
    is("balance: the averages as the write-up says them", mids(g) === `${avg(before).toFixed(1)} ${avg(after).toFixed(1)}`, mids(g));
    is("balance: no code and no age", !!g && !/\bD\d+\b|\bage\b/i.test(all(g)));
    is("near miss: one set of people has one thick line, the average of them all", !!g && /The thick line is the average of them all\./.test(all(g)));
    is("balance: those who went the other way are counted", !!g && /grey/.test(all(g)));
    keeps("balance", g);
    is("near miss: a title that is about one of them", from({ ...p, title: "D7 gained the most balance" }, m) === null);
    is("near miss: an every that isn't so gives way", !/every/i.test(from({ ...p, title: "Every dancer held longer" }, m)?.recipe.title ?? ""));
  }
  /* 3. Two sets of people, each measured twice: a panel for each. */
  {
    const R = Array.from({ length: 40 }, (_, i) => {
        const a = 50 + 6 * bell(),
          s = i % 2 ? "Swimming" : "Cycling";
        return [i + 1, s, Number(a.toFixed(1)), Number((a - (i % 2 ? 8 : 2) + 2 * bell()).toFixed(1))];
      }),
      of = (s: string, k: number) => avg(R.filter((r) => r[1] === s).map((r) => r[k] as number)).toFixed(2),
      m = await material(
        "pulse.csv",
        [["Participant", "Class", "Resting pulse week 0 (bpm)", "Resting pulse week 10 (bpm)"], ...R],
        `# Resting pulse\n\nForty adults did ten weeks. With swimming the mean went from ${of("Swimming", 2)} to ${of("Swimming", 3)} bpm, with cycling from ${of("Cycling", 2)} to ${of("Cycling", 3)} bpm.\n`,
      ),
      g = from(
        plan(
          {
            title: "Resting pulse fell further with swimming than with cycling",
            measure: "Mean resting pulse",
            unit: "bpm",
            rowIs: "class",
            rowsAre: "classes",
          },
          ["Week 0", "Week 10"],
          [
            ["Swimming", of("Swimming", 2), of("Swimming", 3)],
            ["Cycling", of("Cycling", 2), of("Cycling", 3)],
          ],
        ),
        m,
      );
    is(
      "pulse: each thick line is its own set's average, and the page doesn't call them one line",
      !!g && /The thick lines are each group\u2019s average\./.test(all(g)) && !/of them all/.test(all(g)),
      g ? all(g).slice(0, 300) : "",
    );
    is("pulse: two panels of people", as(g) === "lines" && g!.data!.cols.some((c) => c.name === "by" && c.levels?.length === 2), `${as(g)}`);
    keeps("pulse", g, { spare: ["edit"] }); // The same.
  }
  /* 4. Four different sets of people, and what is best turns over. */
  const four = Array.from({ length: 88 }, (_, i) => {
      const s = i % 2 ? "Small shop" : "Supermarket",
        l = i % 4 < 2 ? "Handwritten sign" : "Printed sign";
      return [i + 1, s, l, Number((5 + ((s === "Small shop") === (l === "Handwritten sign") ? 1.4 : 0) + bell()).toFixed(1))] as [
        number,
        string,
        string,
        number,
      ];
    }),
    mean4 = (s: string, l: string) => avg(four.filter((r) => r[1] === s && r[2] === l).map((r) => r[3])).toFixed(2),
    signs = await material(
      "signs.csv",
      [["Respondent", "Shop", "Sign", "Trust (0 to 10)"], ...four],
      `# Shop signs\n\nEighty-eight people each saw one picture. In the small shop trust was ${mean4("Small shop", "Handwritten sign")} with a handwritten sign and ${mean4("Small shop", "Printed sign")} with a printed one. In the supermarket it was ${mean4("Supermarket", "Handwritten sign")} and ${mean4("Supermarket", "Printed sign")}.\n`,
    ),
    signPlan = plan(
      {
        kind: "sides",
        title: "Handwritten signs won trust in small shops, printed ones in supermarkets",
        measure: "Trust, 0 to 10",
        rowIs: "shop",
        rowsAre: "shops",
      },
      ["Handwritten sign", "Printed sign"],
      [
        ["Small shop", mean4("Small shop", "Handwritten sign"), mean4("Small shop", "Printed sign")],
        ["Supermarket", mean4("Supermarket", "Handwritten sign"), mean4("Supermarket", "Printed sign")],
      ],
    );
  {
    const g = from(signPlan, signs);
    is(
      "signs: a dot for each person, a panel for each shop",
      as(g) === "dots" && g!.data!.cols.find((c) => c.name === "by")?.levels?.[0] === "Small shop",
      `${as(g)} ${g?.data!.cols.find((c) => c.name === "by")?.levels}`,
    );
    is("signs: the scale runs from 0 to 10 as it was asked", !!g && /\b10\b/.test(seen(g)));
    keeps("signs", g, { spare: ["edit"] }); // Its title gives no number for an edit to change.
  }
  /* 5. Times typed as a stopwatch shows them, a gap that is large beside the people, and the file's own row of averages. */
  {
    const a = Array.from({ length: 12 }, (_, i) => 300 + 6 * i + Math.round(8 * rnd())),
      b = a.map((v, i) => v - (i === 3 ? -9 : 40 + Math.round(10 * rnd()))),
      st = (v: number) => `${Math.floor(v / 60)}:${(v % 60).toFixed(1).padStart(4, "0")}`,
      m = await material(
        "canoe.csv",
        [
          ["Paddler", "Old boat time (min:sec)", "New boat time (min:sec)", "Years paddling"],
          ...a.map((v, i) => [`P${i + 1}`, st(v), st(b[i]!), 2 + (i % 5)]),
          ["Mean", st(avg(a)), st(avg(b)), 3.8],
        ],
        "# Two canoes\n\nTwelve paddlers did the same course in both boats.\n",
      ),
      p = plan(
        {
          title: "The new boat was quicker for 11 of 12 paddlers",
          measure: "Course time",
          rowIs: "paddler",
          rowsAre: "paddlers",
          from: m.tables[0]!.from,
        },
        ["Old boat", "New boat"],
        [],
      );
    p.rows = a.map((v, i) => ({ name: `P${i + 1}`, cells: [v, b[i]!].map((q) => ({ v: q / 60, dp: 2, text: st(q) })) }));
    const g = from(p, m);
    is("canoe: a time is said as it was typed", !!g && seen(g).includes(st(avg(a))) && seen(g).includes(st(avg(b))), g ? seen(g) : "");
    is("canoe: the file's row of averages is nobody left out", !!g && !/left out/.test(seen(g)), g ? seen(g) : "");
    keeps("canoe", g);
    // The same people with next to nothing between the boats: each one's own change has to be seen, and level lines hide it.
    const q = {
      ...p,
      title: "The new boat was a little quicker",
      rows: a.map((v, i) => ({ name: `P${i + 1}`, cells: [v, v - 3 + (i % 4)].map((x) => ({ v: x / 60, dp: 2, text: st(x) })) })),
    } as Copied;
    is("near miss: a dozen lines that would all look level", from(q, m) === null);
  }
  /* Near misses. */
  {
    const wrong = {
      ...signPlan,
      rows: signPlan.rows.map((r, i) => ({ ...r, cells: r.cells.map((c, j) => (i || j ? c : { ...c!, v: c!.v + 0.31 })) })),
    } as Copied;
    is("near miss: an average the people don't give back", from(wrong, signs) === null);
    const m = await material(
      "bridges.csv",
      [["Bridge", "Span before (m)", "Span after (m)"], ...before.map((b, i) => [`B${i + 1}`, b, after[i]!])],
      "# Bridges\n\nEighteen bridges were measured twice.\n",
    );
    is(
      "near miss: rows that are bridges and no people",
      from(
        plan(
          { title: "Bridges sagged", measure: "Span", rowIs: "bridge", rowsAre: "bridges", from: m.tables[0]!.from },
          ["Before", "After"],
          before.map((b, i) => [`B${i + 1}`, b, after[i]!] as [string, number, number]),
        ),
        m,
      ) === null,
    );
    is("near miss: bridges aren't offered as people", !m.tables.some((t) => form.offers(t, m).length));
    // "A" and "B" say nothing to a reader; names that do are offered.
    for (const [one, two, yes] of [
      ["Heard before", "Heard after", true],
      ["A_heard", "B_heard", false],
    ] as [string, string, boolean][]) {
      const h = Array.from({ length: 14 }, (_, i) => [20 + i, 24 + i + (i % 3)]),
        m2 = await material(
          "hearing.csv",
          [["Volunteer", one, two], ...h.map((r, i) => [`V${i + 1}`, ...r])],
          `# Hearing\n\nFourteen volunteers. The averages were ${avg(h.map((r) => r[0]!)).toFixed(2)} and ${avg(h.map((r) => r[1]!)).toFixed(2)} decibels.\n`,
        );
      is(
        `${yes ? "hearing" : "near miss"}: ${one} and ${two} ${yes ? "are" : "aren't"} offered`,
        m2.tables.some((t) => form.offers(t, m2).length > 0) === yes,
      );
    }
    // Every wrong answer left out: a yes-or-no picture of the ones that stay would be all yes.
    {
      const trials = Array.from({ length: 300 }, (_, i) => [
          `V${1 + (i % 15)}`,
          i % 2 ? "Near" : "Far",
          400 + ((i * 37) % 190),
          i % 25 === 0 ? 0 : 1,
        ]),
        hits = trials.filter((r) => r[3] === 1).length;
      for (const [said, all] of [
        [`Wrong answers were left out, which leaves ${hits} trials.`, false],
        ["Most answers were right.", true],
      ] as [string, boolean][]) {
        const m3 = await material(
            "aim.csv",
            [["volunteer", "target", "rt_ms", "correct"], ...trials],
            `# Aiming\n\nFifteen volunteers did 300 trials. ${said}\n`,
          ),
          got = LIST.find((f) => f.id === "cases")!.offers(m3.tables[0]!, m3);
        is(
          `aim: right or not is ${all ? "" : "not "}offered`,
          got.some((o) => o.parts.yes === "correct") === all,
          JSON.stringify(got) + m3.tables[0]!.keep?.length,
        );
      }
    }
    const few = await material(
      "duo.csv",
      [
        ["Player", "Goals home", "Goals away"],
        ["P1", 4, 2],
        ["P2", 5, 3],
        ["P3", 1, 2],
      ],
      "# Goals\n\nThree players.\n",
    );
    is(
      "near miss: three people are their own rows",
      from(
        plan(
          { title: "Goals came at home", measure: "Goals", rowIs: "player", rowsAre: "players", from: few.tables[0]!.from },
          ["Home", "Away"],
          [
            ["P1", 4, 2],
            ["P2", 5, 3],
            ["P3", 1, 2],
          ],
        ),
        few,
      ) === null,
    );
    // One reading a person, and groups that keep their order: the engine's own strips have these already.
    const calm = signPlan.rows.map((r) => ({ ...r }));
    const same = await material(
      "tea.csv",
      [["Volunteer", "Drink", "Calm (0 to 10)"], ...four.map((r, i) => [r[0], i % 2 ? "Tea" : "Water", r[3]])],
      `# Tea\n\nTea scored ${avg(four.filter((_, i) => i % 2).map((r) => r[3])).toFixed(2)} and water ${avg(four.filter((_, i) => !(i % 2)).map((r) => r[3])).toFixed(2)}.\n`,
    );
    is(
      "near miss: two sets of people with nothing turning over",
      !!calm &&
        from(
          plan(
            { kind: "dots", title: "Tea and water came out alike", measure: "Calm", rowIs: "drink", rowsAre: "drinks" },
            [""],
            [
              ["Tea", avg(four.filter((_, i) => i % 2).map((r) => r[3])).toFixed(2)],
              ["Water", avg(four.filter((_, i) => !(i % 2)).map((r) => r[3])).toFixed(2)],
            ],
          ),
          same,
        ) === null,
    );
  }

  /* A full page: the title has said the groups are alike, so the picture says what its shades are, in words that hold in the light and the dark look. */
  {
    const flour = Array.from(
        { length: 120 },
        (_, i) => [i % 2 ? "Rye" : "Wheat", Math.round((6 + 3 * (rnd() + rnd() + rnd() - 1.5) + (i % 2 ? 0.2 : 0)) * 1)] as [string, number],
      ),
      side = (k: string) => avg(flour.filter((r) => r[0] === k).map((r) => r[1])),
      m = await material(
        "loaves.csv",
        [["Flour", "Rise (cm)"], ...flour],
        `# Loaves\n\nRye rose ${side("Rye").toFixed(2)} cm and wheat ${side("Wheat").toFixed(2)} cm, p = 0.44.\n`,
      ),
      of = (title: string, measure: string) =>
        got(
          LIST.find((f) => f.id === "piles")!.fromCopied!(
            {
              kind: "dots",
              title,
              measure,
              rowIs: "flour",
              rowsAre: "flours",
              strong: [],
              across: [],
              rows: ["Rye", "Wheat"].map((name) => ({ name, cells: [{ v: Number(side(name).toFixed(2)), dp: 2, text: side(name).toFixed(2) }] })),
              leftOut: [],
              from: { kind: "typed" },
            } as unknown as Copied,
            paperOf(m).paper,
          ),
        ),
      short = of("Rye flour did not raise the loaves", "Rise, cm"),
      long = of(
        "Rye flour did not clearly raise the loaves we baked in the village hall over the winter",
        "Rise of a tin loaf above the rim after forty minutes in the oven, cm, higher is lighter",
      );
    is("loaves: with room, the doubt is on the picture", !!short && /can\u2019t be told apart/.test(seen(short)), short ? seen(short) : "");
    // Who was left out is counted; a mill or a date still goes by its name.
    const left = (note: string): string => {
      const g = short!;
      return figure({ ...g, recipe: { ...g.recipe, notes: [note] } }, [720], { id: "n" })
        .html.replace(/<div class="gx-sr">[\s\S]*$/, "")
        .replace(/<[^>]+>/g, " ");
    };
    for (const [note, yes, no] of [
      ["Ppt K4 and Ppt K19 are left out, as the file says.", /2 participants left out/, /K4|K19/],
      ["Child 7 is left out.", /1 child left out/, /Child 7/],
      ["Pupils 3, 8 and 11 are left out.", /3 pupils left out/, /Pupils 3/],
      ["Volunteer V2 is left out.", /1 volunteer left out/, /V2/],
      ["Mill 7 is left out.", /Mill 7|1 row left out/, /1 mill/],
      ["3 pupils left out, each with a number missing.", /3 pupils/, /1 pupil /],
      ["Subject lines are left out.", /Subject lines|row left out/, /participant/],
      ["The \u201cChild total\u201d row is left out.", /Child total|row/, /1 child/],
    ] as [string, RegExp, RegExp][])
      is(`left out: ${note}`, yes.test(left(note)) && !no.test(left(note)), left(note).slice(-260));
    is(
      "loaves: a full page says what the shades are",
      !!long && /Strongest where both\s*groups match|both groups match/.test(seen(long)),
      long ? seen(long) : "",
    );
  }
});
