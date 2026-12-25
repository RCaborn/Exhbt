import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { formOf, read } from "../lib/graphs/forms/all";
import { stepOrder } from "../lib/graphs/forms/step-order";
import { timesOff } from "../lib/graphs/gates";
import { readAll } from "../lib/graphs/read-all";
import { csv, file } from "./fixtures/graphs/cases/book";
import { drawn, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** What a second pair of eyes broke in part d, in shapes its own tests don't have: other headings, missing answers, uneven steps, and files that only look alike. */
test("what a second pair of eyes broke in part d, in shapes its own tests don't have", async () => {
  type Row = (string | number)[];
  type G = NonNullable<ReturnType<typeof drawn>>;
  const seen = (g: G, w = 720) =>
      figure(g, [w], { id: "v" })
        .html.replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " "),
    stands = (g: ReturnType<typeof drawn>) => !!g && g.recipe.origin !== "code",
    offered = (form: string, m: Awaited<ReturnType<typeof material>>) => m.tables.some((t) => formOf(form)!.offers(t, m).length > 0),
    /** So many of each, dealt out so that no kind stands in one block. */ dealt = <T,>(C: [T, number][]): T[] => {
      const all = C.flatMap(([v, n]) => Array.from({ length: n }, () => v));
      return all.map((_, i) => all[(i * 7919) % all.length]!);
    };

  /* sets: a question for each heading, ticks and blanks, and people who ticked nothing */
  {
    const keys = dealt<string>([
        ["1000", 71],
        ["0100", 48],
        ["0010", 22],
        ["1100", 63],
        ["1010", 17],
        ["0110", 14],
        ["0001", 9],
        ["1110", 21],
        ["1111", 34],
        ["0000", 40],
      ]),
      heads = ["Used the slide?", "Used the swings?", "Used the ropes?", "Used the hut?"],
      rows: Row[] = [["No.", "Age", ...heads], ...keys.map((k, i) => [i + 1, 3 + (i % 9), ...[...k].map((c) => (c === "1" ? "\u2713" : ""))])],
      m = await material(
        "park.csv",
        rows,
        `# Who uses what in the park\n\nI watched ${keys.length} children for a week. The overlap was small: 34 used all four and 150 used only one. 40 used none and sat with a parent.`,
      ),
      g = drawn("sets", m, { title: "Few children used all four pieces of the playground", strong: [] });
    is("sets: a question in every heading is offered", !!g);
    if (g) {
      const h = seen(g),
        N = (g.recipe.set as { sets: string[] }).sets;
      is("sets: the words every heading starts with are the question's", N.join() === "Slide,Swings,Ropes,Hut", N.join());
      is("sets: no question mark among the names", !/slide\?|swings\?/i.test(h));
      is("sets: four short names stand over their circles", /Filled circles/.test(h), h.slice(0, 300));
      is("sets: those in none are said", /40 more [a-z]+ are in none of them/.test(h), h.slice(-900));
    }
  }
  {
    const f = dealt<string>([
        ["111", 14],
        ["110", 21],
        ["100", 16],
        ["011", 7],
        ["001", 9],
        ["000", 13],
      ]),
      rows: Row[] = [
        ["Hostel", "Town", "Lockers", "Kitchen", "Lift", "Bed (£)"],
        ...f.map((k, i) => [`H${i}`, i % 2 ? "Bath" : "Wells", ...[...k].map((c) => (c === "1" ? "Yes" : "No")), 20 + (i % 9)]),
      ],
      m = await material(
        "hostels.csv",
        rows,
        "# What a hostel bed costs\n\nI priced 80 hostels. 51 have lockers, 42 a kitchen and 30 a lift, and both towns had a share of each. A bed cost more in Bath.",
      );
    is("sets: a file that only counts what each has is no overlap", !offered("sets", m));
  }

  /* levels: a protein that folds, with a stage missing from one route, and food that was burned */
  {
    const rows: Row[] = [
        ["Point on the way", "Plain enzyme (kcal/mol)", "Heated enzyme (kcal/mol)"],
        ["Open (O)", 0, 0],
        ["TS1", 5.9, 8.8],
        ["Intermediate (I)", 1.7, ""],
        ["TS2", 4.4, ""],
        ["Shut (S)", -6.9, -3.8],
      ],
      m = await material(
        "closing.csv",
        rows,
        "# What heat does to closing\n\nThe plain enzyme has a barrier of 5.9 kcal/mol to its first transition state. After heating it is 8.8 kcal/mol, with no intermediate.",
      ),
      g = drawn("levels", m, { title: "Heating raised the barrier to closing the enzyme", strong: ["Heated enzyme"] });
    is("levels: a stage one route hasn't got leaves it a route", stands(g), g?.recipe.misses?.join("; "));
    if (g) {
      const { drawings } = figure(g, [720], { id: "v" }),
        h = seen(g);
      is("levels: both routes are named on it", /Plain enzyme/.test(h) && /Heated enzyme/.test(h) && drawings.length === 1);
      is("levels: each climb is said", /5\.9 to climb|>?5\.9/.test(h) && /8\.8/.test(h));
      is("levels: folding or closing is no reaction", !/stage of the reaction/.test(h));
    }
    const lie = drawn("levels", m, { title: "Heating raised the barrier to closing to three times as much", strong: ["Heated enzyme"] });
    is("levels: three times as much gives way where it isn't", !stands(lie));
    const food = await material(
      "burned.csv",
      [
        ["Food", "Energy (kJ)"],
        ["Pasta", 610],
        ["Nuts", 2480],
        ["Dairy products", 310],
        ["Fish products", 720],
        ["Cheese", 1650],
        ["Pears", 240],
      ],
      "# Energy in food\n\nI burned a gram of each. The reaction is a combustion and its products are water and carbon dioxide. Nuts gave the most, 2480 kJ.",
    );
    is("levels: foods with an energy each are no stages", !offered("levels", food));
  }

  /* within: steps in words, listed by how many gave each, and a write-up that leaves the small town out */
  {
    const L = ["Very quiet", "Fairly quiet", "Neither", "Fairly unquiet", "Very unquiet", "Don't know"],
      towns: Record<string, number[]> = { Selby: [18, 37, 30, 61, 48, 9], Goole: [52, 70, 24, 20, 9, 6], Hessle: [6, 9, 7, 5, 4, 1] },
      all = dealt(Object.entries(towns).flatMap(([t, n]) => n.map((k, j) => [[t, L[j]!], k] as [string[], number]))),
      pct = (t: string) => {
        const n = towns[t]!.slice(0, 5);
        return Math.round((100 * (n[3]! + n[4]!)) / n.reduce((a, b) => a + b, 0));
      },
      rows: Row[] = [["resp", "Town", "How quiet is your street at night?"], ...all.map(([t, a], i) => [i + 1, t!, i % 41 === 40 ? "" : a!])],
      share = (t: string) => {
        const mine = rows.slice(1).filter((r) => r[1] === t && r[2] && r[2] !== "Don't know");
        return Math.round((100 * mine.filter((r) => /unquiet/.test(String(r[2]))).length) / mine.length);
      },
      text = `# Noise at night\n\nI asked residents of three towns how quiet their street is. In Selby ${share("Selby")}% of residents called it unquiet, against ${share("Goole")}% of residents in Goole. I had too few residents from Hessle to say.`,
      m = await material("noise.csv", rows, text),
      g = drawn("within", m, { title: "Streets felt less quiet in Selby than in Goole", strong: [] });
    is("within: the made-up shares are apart", Math.abs(pct("Selby") - pct("Goole")) > 20);
    is("within: steps in words of their own are steps, and two towns of three are enough", !!g);
    is("within: less of the other end is more of this one", stands(g), g?.recipe.misses?.join("; "));
    if (g) {
      const S = read(g).col("step")!.levels!.join();
      is("within: the steps run from one end to the other", S === "Very unquiet,Fairly unquiet,Neither,Fairly quiet,Very quiet", S);
      is(
        "within: don't know is no step, and is said",
        /answered \u201cDon['\u2019]t know\u201d, and aren\u2019t counted/.test(seen(g)),
        seen(g).slice(-700),
      );
    }
    const lie = drawn("within", m, { title: "Streets felt quieter in Selby than in Goole", strong: [] });
    is("within: quieter gives way", !stands(lie), JSON.stringify([lie?.recipe.title, lie?.recipe.misses]));
    is(
      "within: ten times as often gives way",
      !stands(drawn("within", m, { title: "Streets were unquiet ten times as often in Selby as in Goole", strong: [] })),
    );
    const loose = await material("noise.csv", rows, text.replace(/In Selby/, "In one town").replace(/ in Goole/, " in another"));
    is("within: two shares in a sentence that names no group are not enough", !offered("within", loose));
  }
  for (const [L, want] of [
    [["Fairly unsafe", "Neither", "Very safe", "Very unsafe", "Fairly safe"], "Very safe|Fairly safe|Neither|Fairly unsafe|Very unsafe"],
    [["Not very worried", "Very worried", "Not at all worried", "Fairly worried"], "Not at all worried|Not very worried|Fairly worried|Very worried"],
    [
      ["Much worse", "A little better", "About the same", "Much better", "A little worse"],
      "Much better|A little better|About the same|A little worse|Much worse",
    ],
    [["Good", "Very good", "Poor", "Fair"], "Poor|Fair|Good|Very good"],
    [
      ["Some of the time", "Never or hardly ever", "Often or always", "Occasionally"],
      "Never or hardly ever|Occasionally|Some of the time|Often or always",
    ],
    [["More than 10", "Under 5", "5 to 10"], "Under 5|5 to 10|More than 10"],
    [["Very sweet", "Fairly sour", "Neither"], null],
    [["Tea", "Coffee", "Water"], null],
    [["Very big", "Bus", "Red"], null],
  ] as [string[], string | null][]) {
    const o =
        stepOrder(L)
          ?.map((k) => L[k]!)
          .join("|") ?? null,
      turned = o?.split("|").reverse().join("|");
    is(`steps: ${L[0]} and the rest`, want === null ? o === null : o === want || turned === want, String(o));
  }

  /* an event: checks at uneven times, and a height that only runs through zero */
  const X = [-30, -10, -4, -1, 0, 1, 2, 5, 10, 30],
    Y = [0.2, -0.1, 0.1, 0, 4.4, 5.2, 3.9, 2.8, 1.2, 0.2];
  {
    const rows: Row[] = [["minutes_since_dose", "estimate_bpm", "lower_95", "upper_95"], ...X.map((x, i) => [x, Y[i]!, Y[i]! - 1.3, Y[i]! + 1.3])],
      m = await material(
        "dose.csv",
        rows,
        "# Caffeine and pulse\n\nThe difference in pulse between two groups at ten uneven checks, with 95% intervals. It was 4.4 beats at the dose.",
      ),
      g = drawn("band", m, { title: "Pulse rose at once after the dose, and the rise faded", strong: [] });
    is("event: uneven checks are drawn", stands(g), g?.recipe.misses?.join("; "));
    if (g) {
      const { html } = figure(g, [720], { id: "v" }),
        h = seen(g),
        line = Number(/class="[^"]*gx-guide[^"]*"[^>]*d="M([\d.]+)|d="M([\d.]+)[^"]*"[^>]*class="[^"]*gx-guide/.exec(html)?.slice(1).find(Boolean)),
        hits = figure(g, [720], { id: "v" }).drawings[0]!.hits.x;
      is("event: a moment is no first minute", /at the dose/.test(h) && !/first minute/.test(h), h.slice(0, 500));
      is(
        "event: its line stands between the check before it and the one after",
        line > hits[3]! && line < hits[4]!,
        `${line} between ${hits[3]} and ${hits[4]}`,
      );
      is("event: zero has its number", />0<\/text>/.test(html) || />0<\/tspan>/.test(html));
      is("event: the range is named", /95% range/.test(h));
    }
  }
  {
    const rows: Row[] = [
        ["height relative to kerb (cm)", "mean moss (%)", "lower CI", "upper CI"],
        ...Array.from({ length: 11 }, (_, i) => [-50 + i * 10, 4 + 6 * i, 1 + 6 * i, 7 + 6 * i]),
      ],
      m = await material("moss.csv", rows, "# Moss on a wall\n\nMoss cover climbed with height, from 4% to 64%. The intervals are 95%."),
      g = drawn("band", m, { title: "Moss covered more of the wall higher up", strong: [] });
    is(
      "event: a height through zero is none",
      !!g && !("first" in (g.recipe.set ?? {})) && !/first step/.test(seen(g)),
      g ? seen(g).slice(0, 400) : "not drawn",
    );
    is("band: a mean is a mean", !!g && !/\ban mean\b/.test(seen(g)));
  }

  /* a course: what is counted in each step is so many per one */
  {
    const part = (i: number) => (i < 9 ? "Morning" : i < 27 ? "Midday" : "Evening"),
      v = (i: number) => (i < 9 ? 3 : i < 27 ? 5 : 11) + ((i * 5) % 4) + (i % 3) / 2,
      rows: Row[] = [["Trip", "Part of day", "Stops"], ...Array.from({ length: 36 }, (_, i) => [i + 1, part(i), v(i)])],
      mid = (p: string) => {
        const V = Array.from({ length: 36 }, (_, i) => i)
          .filter((i) => part(i) === p)
          .map(v);
        return (V.reduce((a, b) => a + b, 0) / V.length).toFixed(1);
      },
      m = await material(
        "trips.csv",
        rows,
        `# One day on a bus\n\nI rode 36 trips. The average was ${mid("Morning")} stops in the morning, ${mid("Midday")} at midday and ${mid("Evening")} in the evening.`,
      ),
      g = drawn("course", m, { title: "Evening trips made about twice as many stops", strong: ["Evening"] });
    is("course: twice as many stands where it is", stands(g), g?.recipe.misses?.join("; "));
    is("course: stops are per trip", !!g && /Stops per trip/.test(seen(g)), g ? seen(g).slice(0, 300) : "");
    is(
      "course: ten times as many gives way",
      !stands(drawn("course", m, { title: "Evening trips made ten times as many stops", strong: ["Evening"] })),
    );
  }

  /* the gates */
  for (const [t, a, o, ok] of [
    ["Runs came twice as fast", 9.6, [4.2, 5.7, 5.3], false],
    ["Runs came three times as fast", 9.6, [4.2, 5.7], true],
    ["Shots were half as long", 1.8, [4.1, 3.8], false],
    ["The number more than doubled", 9.6, [4.2], false],
    ["Double glazing kept rooms warmer", 20, [18], false],
    ["Tested twice, the clay held", 20, [18], false],
    ["Half the parcels came late", 9, [4], false],
    ["The second half was quicker", 9, [4], false],
  ] as [string, number, number[], boolean][])
    is(`times: "${t}"`, (timesOff(t, a, o) !== null) === ok, String(timesOff(t, a, o)));
  const groups = async (text: string, more: (i: number) => Row = () => [], head: string[] = []) => {
    const rows: Row[] = [
        ["id", "grp", "score", ...head],
        ...Array.from({ length: 71 }, (_, i) => [i + 1, (i * 29) % 71 < 31 ? 1 : 2, 40 + ((i * 17) % 23), ...more(i)]),
      ],
      m = await readAll([csv("runs.csv", rows), file("report.md", `# Study\n\n${text}`)]);
    return m.tables[0]!.cols.find((c) => c.name === "grp")!.levels!.join();
  };
  is(
    "count: two arms by their sizes",
    (await groups("That left 71 (31 short breaks, 40 long breaks).")) === "Short breaks,Long breaks",
    await groups("That left 71 (31 short breaks, 40 long breaks)."),
  );
  is("count: what somebody did is no group's name", (await groups("Of the 71, 31 slept badly and 40 slept well.")) === "1,2");
  is(
    "count: groups the write-up calls by their numbers keep them",
    (await groups("Group 1 lived downstairs and group 2 above. We found 31 light eaters, 40 heavy eaters.")) === "1,2",
  );
  is(
    "count: counts another column has too are that one's",
    (await groups("There were 31 light eaters, 40 heavy eaters.", (i) => [(i * 29 + 5) % 71 < 31 ? "light" : "heavy"], ["eats"])) === "1,2",
  );
});
