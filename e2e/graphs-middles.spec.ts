import { test } from "@playwright/test";
import { layout, table, type Checked } from "../components/graphs/draw";
import { forEach } from "../components/graphs/draw/text";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { offersOf } from "../lib/graphs/offers";
import { nounOf } from "../lib/graphs/reader";
import { stepped } from "../lib/graphs/steps";
import { wayOf } from "../lib/graphs/worked";
import { csv, file } from "./fixtures/graphs/cases/book";
import { WORKED, chance, mean, median, type Cells } from "./fixtures/graphs/cases/made-worked";
import { seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** What a graph of a worked column says in the end: its marks, its line, the middle it joins, the way a score runs and the sum behind a pressed mark. */
test("what a graph of a worked column says in the end", async () => {
  const all = (text: string) => text.split(/(?<=\.)\s+/).map((q) => ({ text: q, low: q.toLowerCase(), numbers: [], under: "" })) as never;
  /** The road a real answer takes: the write-up and the file read, the offer named, the graph drawn. */
  async function road(
    name: string,
    rows: Cells,
    report: string,
    pick: RegExp | { table: string; form: string; x: string; y: string[]; by: string },
    a: { title: string; finding: string; measure?: string; strong?: string[] },
  ): Promise<Checked | undefined> {
    const { paper } = await planOf([file("report.md", report), csv(name, rows)]),
      own = pick instanceof RegExp ? null : pick,
      o = pick instanceof RegExp ? offersOf(paper.m).find((q) => pick.test(q.says)) : null;
    if (!o && !own) {
      is(
        `${name}: has the offer ${pick}`,
        false,
        offersOf(paper.m)
          .map((q) => q.says)
          .join(" / "),
      );
      return;
    }
    const d = graphOf(paper.m, paper, {
      finding: a.finding,
      kind: "picture",
      measure: a.measure ?? "",
      across: [],
      acrossName: "",
      rows: [],
      rowIs: "",
      rowsAre: "",
      strong: a.strong ?? [],
      limit: { value: "", name: "", on: "" },
      title: a.title,
      note: { text: "", on: "", at: "" },
      tested: "",
      file: own ?? { table: "", form: o!.id, x: "", y: [], by: "" },
    });
    return d.every ?? undefined;
  }
  const presses = (g: Checked): string[] => {
    const L = layout(g, 720, { id: "a" });
    return L.hits.x.map((_, k) => JSON.stringify(L.hits.read(k)));
  };

  /* Each worked column is drawn, pressed and read out with its own sum. */
  const SAYS: Record<string, [string, string, RegExp]> = {
    loaves: ["Quayside threw away a larger share of its bread", "Waste was higher at Quayside than at Mill Lane.", / of /],
    vans: ["Old vans burned more fuel for the distance", "Old vans had a higher fuel rate than new vans.", / over /],
    leaves: ["Shade leaves were wider for their length", "Shade leaves had a higher ratio than sun leaves.", / mm over .* mm/],
    worry: ["Final years scored higher on exam worry", "Final years had a higher worry score than first years.", /\d/],
  };
  for (const c of WORKED) {
    const [title, finding, sum] = SAYS[c.name]!,
      g = await road(c.file, c.rows, c.report, c.want!, { title, finding });
    is(`${c.name}: is drawn`, !!g);
    if (!g) continue;
    const p = presses(g),
      n = c.rows.length - 1;
    is(`${c.name}: a mark for every row`, p.length === n, `${p.length} of ${n}`);
    is(
      `${c.name}: a pressed mark says its sum`,
      p.every((q) => sum.test(q)),
      p[0],
    );
    if (n <= 120) is(`${c.name}: the hidden table has every sum`, (table(g).match(/colspan="5"/g) ?? []).length >= n);
    const w = seen(g);
    is(
      `${c.name}: says which middle is marked`,
      c.centre === "median" ? /\bmedian/.test(w) && !/\baverage/.test(w) : /\baverage/.test(w) && !/\bmedian/.test(w),
      w.slice(0, 260),
    );
    is(`${c.name}: keeps the title`, w.startsWith(title), w.slice(0, 90));
  }

  /* Many places with a reading or two at most of the ends: a fitted line. A few steps with several readings each: their middles. */
  {
    const r = chance(77),
      at = (n: number, f: () => number) => Array.from({ length: n }, f);
    is("minutes typed in fives keep a cloud", !stepped(at(100, () => 5 * Math.round((24 * (r() + r())) / 2))));
    is("ages keep a cloud", !stepped(at(60, () => 18 + Math.floor(20 * r() ** 2))));
    is("miles in tens keep a cloud", !stepped([...Array.from({ length: 12 }, (_, i) => at(6, () => 10 * i)).flat(), 130, 150, 170, 190]));
    is("a number of its own for every row keeps a cloud", !stepped(at(40, r)));
    is("five doses are steps", stepped(Array.from({ length: 30 }, (_, i) => i % 5)));
    is("three readings at each of five are steps", stepped(Array.from({ length: 15 }, (_, i) => 60 + 10 * (i % 5))));
    is("twenty weeks of six are steps", stepped(Array.from({ length: 120 }, (_, i) => i % 20)));
    is("eight steps, one of them thin, are steps", stepped([...Array.from({ length: 28 }, (_, i) => i % 7), 9]));
  }

  /* Which way a score runs, from the answer, held to the write-up. */
  for (const [n, m, text] of [
    ["Worry score", "Worry score, higher is worse", "A higher score means more problems."],
    ["Mood score", "Mood score, 0 to 10, higher is better", "Higher scores indicate a better mood."],
    ["Pain score", "Pain score, lower is better", "On this scale a higher number means worse pain."],
    ["Balance index", "Balance index, higher is better", "A lower index shows weaker balance."],
  ] as const)
    is(`${m}: is said`, wayOf(n, m, all(text)) !== "", wayOf(n, m, all(text)));
  for (const [n, m, text] of [
    ["Worry score", "Worry score, higher is worse", "Scores were added up."],
    ["Mood score", "Mood score, higher is worse", "Higher scores indicate a better mood."],
    ["Height", "Height, higher is taller", "A higher score means more problems."],
    ["Mood score", "Mood score, 0 to 10", "Higher scores indicate a better mood."],
  ] as const)
    is(`${m} by "${text}": isn't said`, wayOf(n, m, all(text)) === "", wayOf(n, m, all(text)));

  /* What a step along the foot is called where the heading has its unit as a word, and what one row is where the heading is an id. */
  for (const [s, u, h, want] of [
    [10, undefined, "Minutes on hold", "for each 10 minutes"],
    [1, undefined, "Hours of light", "for each hour"],
    [5, undefined, "Age in years", "for each 5 years"],
    [2, undefined, "Distance (miles) walked", "for each 2 miles"],
    [10, "kg", "Weeks of feed", "for each 10 kg"],
    [10, undefined, "Shade", "for each 10"],
    [1, undefined, "Height", "for each 1 more"],
    [1, undefined, "Sheets", "for each sheet"],
  ] as const)
    is(`${h} by ${s}: ${want}`, forEach(s, u, false, h) === want, forEach(s, u, false, h));
  for (const [h, want] of [
    ["sessionid", "session"],
    ["ParticipantID", "person"],
    ["Order id", "Order"],
    ["patientId", "person"],
    ["Grid", "Grid"],
    ["Orchid", "Orchid"],
    ["Hybrid", "Hybrid"],
    ["Acid", "Acid"],
  ] as const)
    is(`${h} is a ${want}`, nounOf(h).toLowerCase() === want.toLowerCase() || (h === "patientId" && nounOf(h) === "patient"), nounOf(h));

  /* Two groups over steps: the middle the write-up uses is the one joined, and the ends say from what to what. */
  for (const [kind, middle] of [
    ["averages", mean],
    ["medians", median],
  ] as const) {
    const r = chance(kind === "averages" ? 9 : 19),
      rows: Cells = [["Class", "Lesson", "Marks"]];
    for (let i = 0; i < 160; i++)
      rows.push([i % 2 ? "Paired" : "Alone", 1 + ((i >> 1) % 5), Math.round(30 + (i % 2 ? 4 : -2) * ((i >> 1) % 5) + 40 * r() ** 3)]);
    const of = (g: string, s: number) =>
        middle(
          rows
            .slice(1)
            .filter((q) => q[0] === g && q[1] === s)
            .map((q) => Number(q[2])),
        ).toFixed(1),
      g = await road(
        "marks.csv",
        rows,
        `# Working in pairs\n\nTwo classes sat five lessons. In lesson 1 the paired class scored ${of("Paired", 1)} and the other ${of("Alone", 1)}. By lesson 5 it was ${of("Paired", 5)} for the paired class and ${of("Alone", 5)} for those alone.\n`,
        { table: "T1", form: "time", x: "Lesson", y: ["Marks"], by: "Class" },
        { title: "Paired marks rose while marks alone fell", finding: "Marks rose in the paired class and fell in the other." },
      );
    if (g) {
      const w = seen(g);
      is(`the ${kind} are joined`, w.includes(`Lines join the ${kind}`), w.slice(0, 400));
      is(
        `the ${kind} at both ends are printed`,
        w.includes(`${of("Paired", 1)} to ${of("Paired", 5)}`) && w.includes(`${of("Alone", 1)} to ${of("Alone", 5)}`),
        w.slice(0, 400),
      );
      is(`the ${kind}: two shades`, new Set(layout(g, 720, { id: "a" }).hits.shade).size === 2);
    }
  }

  /* Curves with several readings at each place: a pin says each curve's own number there, by the middle the write-up uses. */
  {
    const r = chance(51),
      rows: Cells = [["Tyre", "Speed (km/h)", "Grip (N)"]];
    for (const [b, k] of [
      ["Winter", 0.4],
      ["Summer", 1.1],
    ] as const)
      for (let x = 10; x <= 90; x += 10)
        for (let i = 0; i < 5; i++) rows.push([b, x, Math.round(10 * (190 - k * x + (i === 4 ? 24 : 4) * r())) / 10]);
    const of = (b: string, x: number) =>
        median(
          rows
            .slice(1)
            .filter((q) => q[0] === b && q[1] === x)
            .map((q) => Number(q[2])),
        ).toFixed(1),
      g = await road(
        "grip.csv",
        rows,
        `# Grip on a wet road\n\nI plotted grip against speed. Each setting was run five times and medians are given. At 60 km/h the winter tyre had ${of("Winter", 60)} N of grip and the summer tyre ${of("Summer", 60)} N.\n`,
        /curve for each/i,
        { title: "Winter tyres kept more grip as speed rose", finding: "Winter tyres kept more grip than summer tyres as speed rose." },
      );
    if (g && g.recipe.form === "curve") {
      const w = seen(g);
      is("curves join the medians", w.includes("Lines join the medians"), w.slice(0, 300));
      is("each curve has its own number at the place", w.includes(of("Winter", 60)) && w.includes(of("Summer", 60)), w.slice(0, 400));
    } else is("the tyres are curves", false, g?.recipe.form);
  }

  /* A running share cut into classes: the curve, its two cuts and the way it was made. */
  {
    const r = chance(3),
      v = Array.from({ length: 80 }, (_, i) => Math.round(5000 * Math.exp(-i / 18) * (0.8 + r() * 0.4)) + 5),
      tot = v.reduce((a, b) => a + b, 0),
      c = [0, 0, 0];
    let run = 0;
    for (const x of [...v].sort((a, b) => b - a)) {
      run += x;
      const p = (100 * run) / tot;
      c[p <= 80 ? 0 : p <= 95 ? 1 : 2]!++;
    }
    const rows: Cells = [["Part", "Yearly cost (£)"], ...v.map((x, i) => [`P${(i * 37) % 97}`, x]), ["P900", ""]],
      g = await road(
        "parts.csv",
        rows,
        `# Parts in the store\n\nI ranked the parts by yearly cost and ran a cumulative total. Class A is the first 80% of cost, B the next 15% and C the rest.\n\nThat gave ${c[0]} A parts, ${c[1]} B parts and ${c[2]} C parts.\n`,
        /running share/i,
        { title: "A few parts hold most of the cost", finding: `${c[0]} parts hold 80% of the yearly cost.` },
      );
    if (g) {
      const w = seen(g);
      is("a running share is a curve", g.recipe.form === "curve");
      is(
        "its cuts are marked",
        w.includes("80%") && w.includes("95%") && w.includes(`${c[0]} `) && /class A/.test(w) && /classes A and B/.test(w),
        w.slice(0, 400),
      );
      is("how it was added up is said", JSON.stringify(g.recipe.notes).includes("added up from the most"), JSON.stringify(g.recipe.notes));
      is(
        "the part with no cost is said",
        /One Part has no number|1 Part has no number/i.test(JSON.stringify(g.recipe.notes)),
        JSON.stringify(g.recipe.notes),
      );
      const y = layout(g, 720, { id: "a" }).hits;
      is("it climbs", y.y.at(-1)! < y.y[0]!);
    }
  }
});
