import { test } from "@playwright/test";
import { type Checked } from "../components/graphs/draw";
import { Graph } from "../components/graphs/draw/scene";
import { LIST } from "../lib/graphs/forms/all";
import { personIn } from "../lib/graphs/forms/people-read";
import { paperOf } from "../lib/graphs/paper";
import { type Copied } from "../lib/graphs/plan";
import { figure } from "../components/graphs/draw/figure";
import { got, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** What a second pair of eyes tried on people, their scores and the rows left out. All of these projects are made up. */
test("what a second pair of eyes tried on people, their scores and the rows left out", async () => {
  let seed = 19;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    bell = () => rnd() + rnd() + rnd() - 1.5,
    avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const cell = (s: string | number) => ({ v: Number(s), dp: (String(s).split(".")[1] ?? "").length, text: String(s) });
  const plan = (o: Partial<Copied> & { title: string }, across: string[], rows: [string, ...(string | number)[]][]): Copied =>
    ({
      kind: across.length ? "pairs" : "dots",
      measure: "",
      rowIs: "group",
      rowsAre: "groups",
      strong: [],
      across: across.map((name) => ({ name })),
      rows: rows.map(([name, ...v]) => ({ name, cells: v.map(cell) })),
      leftOut: [],
      from: { kind: "typed" },
      ...o,
    }) as unknown as Copied;
  type M = Awaited<ReturnType<typeof material>>;
  const form = LIST.find((f) => f.id === "people")!,
    from = (p: Copied, m: M): Checked | null => got(form.fromCopied!(p, paperOf(m).paper)),
    people = (g: Checked) => new Graph(g.recipe, g.data!).val("who"),
    kept = (m: M) => m.tables[0]!.keep.reduce((a, b) => a + b, 0),
    mids = (g: Checked | null) =>
      g
        ? form
            .facts(new Graph(g.recipe, g.data!))
            .filter((f) => f.key.startsWith("mid:"))
            .map((f) => f.value.toFixed(f.dp))
            .join(" ")
        : "";

  /* 1. Many goes a person, and each person in one group only: a dot for everybody's own average, in the write-up's unit. */
  {
    const rows: (string | number)[][] = [],
      own: Record<string, number[]> = { drums: [], none: [] };
    for (let p = 0; p < 25; p++) {
      const g = p < 16 ? "drums" : "none",
        b = (g === "drums" ? 310 : 420) + bell() * 90,
        v = Array.from({ length: 20 }, () => Math.round(b + bell() * 80));
      v.forEach((q, k) => rows.push([`M${p + 3}`, g, k + 1, q]));
      own[g]!.push(avg(v));
    }
    const [a, b] = [avg(own.drums!) / 1000, avg(own.none!) / 1000].map((v) => v.toFixed(3)) as [string, string];
    const m = await material(
      "taps.csv",
      [["Musician", "Plays", "Tap", "Gap (ms)"], ...rows],
      `# Tapping in time\n\nSixteen drummers and nine other musicians tapped 20 times each. Drummers left ${a} seconds between a click and a tap and the others ${b} seconds, each the mean of the musicians' own means.\n`,
    );
    const g = from(
      plan(
        { title: "Drummers tapped sooner after the click than other musicians", measure: "Gap, seconds", unit: "s" } as never,
        [],
        [
          ["Drummers", a],
          ["Others", b],
        ],
      ),
      m,
    );
    is("taps: everybody is a dot", !!g && g.recipe.set?.as === "dots" && new Set(people(g)).size === 25, JSON.stringify(g?.recipe.set));
    is("taps: the averages are the write-up's, in seconds", mids(g) === `${a} ${b}`, mids(g));
    if (g) {
      is("taps: it says a dot is a person's own average", /own average/.test(form.count(new Graph(g.recipe, g.data!), false)), "");
      is("taps: no code is drawn", !/\bM\d+\b/.test(seen(g)), "");
      keeps("taps", g, { spare: ["edit"] }); // Its title gives no number for an edit to change.
    }
  }
  /* 2. Three visits side by side, and the averages of those who came to all three. */
  {
    const rows: (string | number)[][] = [],
      all: Record<string, number[][]> = { Yoga: [], Walking: [] };
    for (let i = 0; i < 30; i++) {
      const g = i < 18 ? "Yoga" : "Walking",
        b = 12 + bell() * 5,
        v = [b, b + 2 + bell(), b + (g === "Yoga" ? 5 : 2) + bell()].map((q) => Number(q.toFixed(1)));
      const gap = i === 4 || i === 20 ? 2 : i === 9 ? 1 : -1;
      if (gap < 0) all[g]!.push(v);
      rows.push([`N${i + 1}`, g, ...v.map((q, k) => (k === gap ? "" : q))]);
    }
    const say = (g: string) => [0, 1, 2].map((k) => avg(all[g]!.map((v) => v[k]!)).toFixed(1)),
      y = say("Yoga"),
      w = say("Walking");
    const m = await material(
      "reach.csv",
      [["Volunteer", "Group", "Reach start (cm)", "Reach week 4 (cm)", "Reach week 8 (cm)"], ...rows],
      `# Reaching further\n\nThirty volunteers did yoga or walked. Three missed a visit and aren't counted. Yoga went ${y.join(", ")} cm and walking ${w.join(", ")} cm.\n`,
    );
    const g = from(
      plan(
        { title: "Volunteers who did yoga reached further by week eight", measure: "Reach, cm", unit: "cm" } as never,
        ["Start", "Week 4", "Week 8"],
        [
          ["Yoga", ...y],
          ["Walking", ...w],
        ],
      ),
      m,
    );
    is("reach: a line for each of the 27", !!g && g.recipe.set?.as === "lines" && new Set(people(g)).size === 27, JSON.stringify(g?.recipe.set));
    is(
      "reach: those who were left out are counted",
      /3 volunteers left out/.test(g?.recipe.notes?.join(" ") ?? ""),
      g?.recipe.notes?.join(" ") ?? "",
    );
    if (g) {
      const t = seen(g);
      is("reach: over two panels the unit is on the scale and not run into the next number", !/\d cm \d+\.\d cm/.test(t.replace(/\s+/g, " ")), "");
      keeps("reach", g);
    }
  }
  /* Two groups that both number their people from 1: 26 people, and never 13 who did both. */
  for (const both of [false, true]) {
    const rows: (string | number)[][] = [],
      own: Record<string, number[]> = { gum: [], none: [] };
    for (const g of ["gum", "none"])
      for (let p = 1; p <= 13; p++) {
        const b = (g === "gum" ? 540 : 500) + bell() * 70,
          v = Array.from({ length: 8 }, () => Math.round(b + bell() * 60));
        v.forEach((q) => rows.push([p, g, q]));
        own[g]!.push(avg(v));
      }
    const [a, b] = [avg(own.gum!).toFixed(1), avg(own.none!).toFixed(1)],
      m = await material(
        "gum.csv",
        [["Participant", "Chewing", "Time (ms)"], ...rows],
        `# Chewing gum\n\n${both ? "Thirteen students each did the task twice, once with gum" : "Twenty-six students took part, 13 with gum and 13 without"}. The mean of their means was ${a} ms with gum and ${b} ms without.\n`,
      ),
      g = from(
        plan(
          { title: "Students chewing gum answered more slowly", measure: "Time to answer, ms", unit: "ms" } as never,
          [],
          [
            ["Gum", a],
            ["No gum", b],
          ],
        ),
        m,
      );
    is(
      `gum, ${both ? "the same" : "different"} people`,
      !!g && g.recipe.set?.as === (both ? "lines" : "dots") && new Set(people(g)).size === (both ? 13 : 26),
      JSON.stringify(g?.recipe.set),
    );
  }
  /* 3. Statements written out, answered in words or in numbers, one of them turned round by what it says. */
  const Q = [
      "I look forward to rehearsals",
      "I know the names of the people near me",
      "I usually go home feeling lonely",
      "I would miss it if it stopped",
    ],
    W = ["Strongly disagree", "Disagree", "Neither agree nor disagree", "Agree", "Strongly agree"];
  for (const worded of [true, false]) {
    const own: Record<string, number[]> = { choir: [], band: [] },
      rows = Array.from({ length: 44 }, (_, i) => {
        const g = i < 28 ? "choir" : "band",
          b = (g === "choir" ? 4 : 3.2) + bell() * 0.8,
          v = Q.map(() => Math.max(1, Math.min(5, Math.round(b + bell()))));
        own[g]!.push(avg(v));
        const said = v.map((q, k) => (k === 2 ? 6 - q : q));
        return [`2025-02-${String(3 + (i % 20)).padStart(2, "0")} 18:0${i % 10}`, g, ...said.map((q) => (worded ? W[q - 1]! : q))];
      });
    const m = await material(
      "form.csv",
      [["Timestamp", "Which do you belong to?", ...Q], ...rows],
      `# Company in a choir\n\nI had 44 replies from people in a choir or a band. The four statements were scored 1 to 5, the one about going home lonely was reversed, and I averaged the four into a company score. The mean company score was ${avg(own.choir!).toFixed(2)} in the choir and ${avg(own.band!).toFixed(2)} in the band.\n`,
    );
    const c = m.tables[0]!.cols.find((q) => q.made && q.work);
    is(
      `company, ${worded ? "words" : "numbers"}: each reply has its score, with the third turned round`,
      /average of 4 answers, with item 3 turned round/.test(c?.made ?? ""),
      `${c?.made}`,
    );
  }
  /* Two scores out of one questionnaire, each of its own statements, and a row is a pupil. */
  {
    const S = [
        "I felt sure of the steps",
        "I knew what to do when stuck",
        "I could teach it to a friend",
        "I worried about being wrong",
        "I felt sick before the test",
        "I wanted the lesson to end",
      ],
      own: Record<string, [number, number][]> = { Tutored: [], Usual: [] },
      rows = Array.from({ length: 46 }, (_, i) => {
        const g = i < 19 ? "Tutored" : "Usual",
          v = S.map((_, k) => Math.max(1, Math.min(5, Math.round((k < 3 === (g === "Tutored") ? 3.9 : 2.9) + bell() * 1.6))));
        own[g]!.push([avg(v.slice(0, 3)), avg(v.slice(3))]);
        return [g, ...v.map((q) => W[q - 1]!)];
      }),
      say = (g: string, k: 0 | 1) => avg(own[g]!.map((v) => v[k])).toFixed(2),
      m = await material(
        "q.csv",
        [["Lessons", ...S], ...rows],
        `# Peer tutoring\n\n46 Year 8 pupils answered. The first three statements make a confidence score and the last three a worry score, each the average of three answers from 1 to 5. Mean confidence was ${say("Tutored", 0)} with tutoring and ${say("Usual", 0)} without, and the worry score ${say("Tutored", 1)} against ${say("Usual", 1)}.\n`,
      ),
      made = m.tables[0]!.cols.filter((c) => c.made && c.work).map((c) => c.name);
    is("tutoring: a score for each half of the questionnaire", made.includes("Confidence score") && made.includes("Worry score"), made.join(", "));
    is("tutoring: a row is a pupil and no answer", m.tables[0]!.rowName === "pupil", m.tables[0]!.rowName);
  }
  /* Somebody who skipped one question keeps a score where the write-up counts them in, and has none where it doesn't. */
  for (const inIt of [true, false]) {
    const rows = Array.from({ length: 44 }, (_, i) => {
        const v = [0, 1, 2].map(() => Math.max(1, Math.min(7, Math.round((i < 20 ? 3.4 : 5) + bell() * 1.4))));
        return [i < 20 ? "Plain" : "Photo", ...v] as (string | number)[];
      }),
      whole = (g: string) => rows.filter((r) => r[0] === g && !r.includes("")).map((r) => avg(r.slice(1) as number[]));
    // The one who skipped sits on the average, so either way gives the averages back and only the count tells.
    const a = whole("Photo"),
      m0 = Math.round(avg(a.slice(0, -1)));
    rows[43] = ["Photo", m0, "", m0];
    const says = (g: string) => avg(whole(g)).toFixed(2),
      m = await material(
        "ad.csv",
        [["Advert", "Want 1", "Want 2", "Want 3"], ...rows],
        `# Photos in adverts\n\n${inIt ? 44 : 43} people rated an advert on three questions from 1 to 7, which I averaged into one wanting score. The mean wanting score was ${says("Photo")} with a photo and ${says("Plain")} without.\n`,
      ),
      t = m.tables[0]!,
      c = t.cols.find((q) => q.made && q.work);
    is(
      `advert, ${inIt ? "counted in" : "counted out"}`,
      !!c && Array.from(c.num!).filter((v) => !Number.isNaN(v)).length === (inIt ? 44 : 43),
      c?.name ?? "no score",
    );
  }
  /* 4. A rule with no count: the averages come back only once the wrong answers are out. */
  for (const [name, said, out] of [
    ["left out", "Goes with a wrong answer were left out before averaging.", true],
    ["kept in", "I thought about leaving out goes with a wrong answer but kept them in.", false],
  ] as const) {
    const sums: Record<string, Map<number, number[]>> = { map: new Map(), list: new Map() },
      rows: (string | number)[][] = [];
    for (let p = 0; p < 12; p++)
      for (const c of ["map", "list"])
        for (let k = 0; k < 14; k++) {
          const ok = rnd() < 0.85,
            v = Math.round(1200 + (c === "map" ? -150 : 0) + p * 20 + bell() * 300 + (ok ? 0 : 700));
          rows.push([`V${p + 1}`, c, v, ok ? "yes" : "no"]);
          if (ok || !out) (sums[c]!.get(p) ?? sums[c]!.set(p, []).get(p)!).push(v);
        }
    const [a, b] = ["map", "list"].map((c) => avg([...sums[c]!.values()].map(avg)).toFixed(0)),
      bad = rows.filter((r) => r[3] === "no").length;
    const m = await material(
      "stops.csv",
      [["Visitor", "Shown", "Time (ms)", "Correct"], ...rows],
      `# Finding a stop\n\nTwelve visitors looked for a bus stop. ${out ? "" : `There were ${bad} wrong answers. `}${said} The mean of their means was ${a} ms with a map and ${b} ms with a list.\n`,
    );
    is(`stops, ${name}`, kept(m) === (out ? rows.length - bad : rows.length), `${kept(m)} of ${rows.length}, ${bad} wrong`);
  }
  /* 5. "Started but did not finish" is a rule, however like a change of mind it reads. */
  {
    const rows = Array.from({ length: 60 }, (_, i) => [`${i + 1}`, i % 12 === 5 ? "No" : "Yes", i % 2 ? "blue" : "red", 1 + Math.floor(rnd() * 7)]);
    const m = await material(
      "f.csv",
      [["Respondent", "Finished", "Cover", "Would read it (1 to 7)"], ...rows],
      "# Two covers\n\nI removed anyone who started but did not finish, which left 55 people.\n",
    );
    is("covers: those who did not finish are out", kept(m) === 55, `${kept(m)}`);
  }
  /* Near misses. A ball that was dropped and a core that was taken out are what was measured. */
  {
    const balls = Array.from({ length: 40 }, (_, i) => [`Drop ${i + 1}`, Number((0.4 + i * 0.05).toFixed(2)), Math.round(300 + i * 9 + bell() * 20)]),
      high = balls.filter((r) => (r[1] as number) > 2).length;
    const m = await material(
      "drops.csv",
      [["Drop", "Height (m)", "Bounce (mm)"], ...balls],
      `# How high a ball bounces\n\nI dropped a ball 40 times, ${high} of them from over 2 m, and measured the bounce.\n`,
    );
    is("near miss: a ball dropped from over 2 m stays", kept(m) === 40, `${kept(m)}`);
    const cores = Array.from({ length: 36 }, (_, i) => [`C${i + 1}`, i % 3 ? "field" : "wood", 5 + i * 2, Number((3 + bell()).toFixed(2))]),
      low = cores.filter((r) => (r[2] as number) < 30).length;
    const n = await material(
      "cores.csv",
      [["Core", "Where", "Depth (cm)", "Carbon (%)"], ...cores],
      `# Carbon in soil\n\nI took out 36 cores of soil, ${low} of them from less than 30 cm down.\n`,
    );
    is("near miss: a core taken out of the ground stays", kept(n) === 36, `${kept(n)}`);
  }
  /* Near misses. A name is a bridge's or a country's as often as a person's. */
  {
    const bridges = Array.from({ length: 30 }, (_, i) => {
        const a = 50 + Math.round(rnd() * 40);
        return [["Ash", "Mill", "Low", "Long", "Abbey"][i % 5]! + ` Bridge ${"ABCDEF"[i % 6]}`, a, a - 3 - Math.round(rnd() * 5)];
      }),
      a = avg(bridges.map((r) => r[1] as number)).toFixed(1),
      b = avg(bridges.map((r) => r[2] as number)).toFixed(1);
    const m = await material(
      "bridges.csv",
      [["Name", "Score 2018", "Score 2024"], ...bridges],
      `# Bridges are wearing out\n\nThe council scores 30 bridges out of 100. The average went from ${a} to ${b}. People who live nearby have complained.\n`,
    );
    is("near miss: bridges are no people", personIn(m.tables[0]!) === null, "");
    is("near miss: no line for each person where the rows are bridges", form.offers(m.tables[0]!, m).length === 0, "");
    const g = from(plan({ title: "Bridges scored lower in 2024", measure: "Score" }, ["2018", "2024"], [["Average", a, b]]), m);
    is("near miss: nor behind copied averages", g === null, "");
    const lands = "Austria Belgium Bulgaria Croatia Denmark Estonia Finland France Germany Greece Hungary Ireland".split(" ").map((n) => {
      const q = 5 + Math.round(rnd() * 200) / 10;
      return [n, q, Number((q + 4 + rnd() * 6).toFixed(1))];
    });
    const l = await material(
      "members.csv",
      [["Member", "Wind 2010 (%)", "Wind 2022 (%)"], ...lands],
      `# Wind power\n\nThe average member went from ${avg(lands.map((r) => r[1] as number)).toFixed(1)}% to ${avg(lands.map((r) => r[2] as number)).toFixed(1)}%.\n`,
    );
    is("near miss: a member that is a country is nobody", personIn(l.tables[0]!) === null, "");
    const cases = Array.from({ length: 20 }, (_, i) => [
        `Case ${i + 1}`,
        i % 2 ? "LED" : "Halogen",
        Number((48 + rnd() * 6).toFixed(1)),
        Number((50 + (i % 2 ? 0 : 9) + rnd() * 5).toFixed(1)),
      ]),
      mean = (l: string, k: number) => avg(cases.filter((r) => r[1] === l).map((r) => r[k] as number)).toFixed(1);
    const c = await material(
      "cases.csv",
      [["Case", "Lamp", "Before (%)", "After (%)"], ...cases],
      `# Lamps\n\nI measured the air in 20 display cases before and after the lamps were on, and took out 12 thermometers that visitors could see. Halogen went from ${mean("Halogen", 2)}% to ${mean("Halogen", 3)}% and LED from ${mean("LED", 2)}% to ${mean("LED", 3)}%.\n`,
    );
    is(
      "near miss: a display case is nobody",
      from(
        plan(
          { title: "Air got damper under halogen lamps", measure: "Humidity, %", unit: "%" } as never,
          ["Before", "After"],
          [
            ["Halogen", mean("Halogen", 2), mean("Halogen", 3)],
            ["LED", mean("LED", 2), mean("LED", 3)],
          ],
        ),
        c,
      ) === null,
      "",
    );
    // And a list of people under the same heading still is one.
    const pupils = Array.from({ length: 24 }, (_, i) => [
      `${["Ada", "Ben", "Cai", "Dee"][i % 4]} ${"ABCDEF"[i % 6]}`,
      10 + Math.round(rnd() * 9),
      14 + Math.round(rnd() * 9),
    ]);
    const p = await material(
      "spelling.csv",
      [["Name", "Words before", "Words after"], ...pupils],
      `# Spelling games\n\nI worked with 24 pupils. They spelled ${avg(pupils.map((r) => r[1] as number)).toFixed(1)} words before and ${avg(pupils.map((r) => r[2] as number)).toFixed(1)} after.\n`,
    );
    is("a list of pupils under Name is people", personIn(p.tables[0]!)?.c.name === "Name", "");
  }
  /* Children by their first names, copied row by row: a line each, and no name anywhere. A player everyone has heard of keeps theirs. */
  for (const [head, drawnToo] of [
    ["Child", true],
    ["Player", false],
  ] as const) {
    const names = ["Ines", "Omar", "Kit", "Beth", "Ravi", "Zoe", "Hugo", "Nell", "Sana", "Theo"],
      rows = names.map((n, i) => [n, 9 + i, 12 + i + Math.round(rnd() * 4)] as [string, number, number]),
      m = await material(
        "goals.csv",
        [[head, "Autumn", "Spring"], ...rows],
        `# Goals\n\nI counted what 10 ${head === "Child" ? "children" : "players"} scored in autumn and in spring. The average went from ${avg(rows.map((r) => r[1])).toFixed(1)} to ${avg(rows.map((r) => r[2])).toFixed(1)}.\n`,
      ),
      g = from(
        plan(
          {
            title: "More goals went in during spring",
            measure: "Goals",
            rowIs: head.toLowerCase(),
            from: { kind: "file", file: "goals.csv" },
          } as never,
          ["Autumn", "Spring"],
          rows,
        ),
        m,
      );
    is(
      `goals, ${head}: ${drawnToo ? "a line each" : "left to the pairs with their names"}`,
      drawnToo ? g?.recipe.set?.as === "lines" : g === null,
      "",
    );
    if (g)
      is(
        `goals, ${head}: no name is said`,
        !names.some((n) => (seen(g) + JSON.stringify(g.recipe) + form.speak(new Graph(g.recipe, g.data!))).includes(n)),
        "",
      );
  }
  /* A wobble in the middle of three averages isn't the largest number on the page, and a real turn is. */
  {
    const make = async (mid: number) => {
      const rows = Array.from({ length: 20 }, (_, i) => {
        const b = 50 + bell() * 10;
        return [`R${i}`, Number(b.toFixed(1)), Number((b + mid + bell()).toFixed(1)), Number((b + 6 + bell()).toFixed(1))];
      });
      const v = [1, 2, 3].map((k) => avg(rows.map((r) => r[k] as number)).toFixed(1));
      const m = await material(
        "r.csv",
        [["Runner", "Pulse May", "Pulse June", "Pulse July"], ...rows],
        `# Pulse\n\nTwenty runners: ${v.join(", ")}.\n`,
      );
      return { g: from(plan({ title: "Pulse went up by July", measure: "Pulse" }, ["May", "June", "July"], [["Average", ...v]]), m)!, v };
    };
    for (const [mid, turned] of [
      [6.6, false],
      [15, true],
    ] as const) {
      const { g, v } = await make(mid),
        html = figure(g, [720], { id: "p" }).html,
        size = (n: string) => Number(new RegExp(`font-size="(\\d+)"[^>]*>${n}<`).exec(html)?.[1] ?? 0);
      is(
        `pulse: ${turned ? "a real turn is large" : "a wobble is no turn"}`,
        turned ? size(v[1]!) > size(v[0]!) : size(v[1]!) < size(v[2]!),
        `${v} ${size(v[0]!)} ${size(v[1]!)} ${size(v[2]!)}`,
      );
    }
  }
});
