import { test } from "@playwright/test";
import { planOf } from "../lib/graphs/paper";
import { graphOf } from "../lib/graphs/graph5";
import { figure } from "../components/graphs/draw/figure";
import { layout } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";
import { type Drawn } from "../lib/graphs/plan";
import { unnamed } from "../lib/graphs/scales";
import { covered, faults } from "./fixtures/graphs/cases/clear";
import { LOOKS } from "./fixtures/graphs/cases/looks";
import { is as check } from "./graphs";

/** What a graph's scales, keys and marks are called, and the numbers a table has that an answer left out: M3, M5, M6, M9 and M10 of round seven. */
test("what a graph's scales, keys and marks are called, and the numbers a table has that an answer left out", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : (typeof got === "string" ? got : (JSON.stringify(got) ?? String(got))).slice(0, 700));
  const enc = new TextEncoder(),
    none = { value: "", name: "", on: "" },
    blank = { table: "", form: "", x: "", y: [], by: "" };
  type Said = Record<string, unknown>;
  const answer = (a: Said): Said => ({
    finding: "",
    kind: "dots",
    measure: "",
    across: [],
    acrossName: "",
    rows: [],
    rowIs: "",
    rowsAre: "",
    strong: [],
    limit: none,
    title: "",
    note: { text: "", on: "", at: "" },
    tested: "",
    file: blank,
    ...a,
  });
  const rows = (l: [string, ...string[]][]) => l.map(([name, ...values]) => ({ name, values }));
  async function draw(files: Record<string, string>, a: Said): Promise<Drawn & { text: string }> {
    const { paper } = await planOf(Object.entries(files).map(([name, t]) => ({ name, bytes: enc.encode(t) })));
    paper.looks = true;
    const d = graphOf(paper.m, paper, answer(a)),
      g = d.show === "none" ? undefined : d[d.show];
    return {
      ...d,
      text: g
        ? figure(g, [720])
            .html.replace(/<style[\s\S]*?<\/style>/g, "")
            .replace(/<details[\s\S]*?<\/details>/g, "")
            .replace(/<[^>]+>/g, " ")
            .replace(/&#39;|&rsquo;/g, "'")
            .replace(/\s+/g, " ")
        : "",
    };
  }
  const shown = (d: Drawn) => (d.show === "none" ? undefined : d[d.show]);

  /* ---- M10: a ratio has its line at 1 ---- */
  {
    const report =
      "Who came back to choir?\n\nI asked 180 people who had left a choir whether they had come back. The odds of coming back were 3.1 times higher for people with a friend in it, with everything else held the same. People who drove were at 1.2 and people on night shifts at 0.4.\n\n| Factor | Odds ratio |\n|---|---|\n| Friend in the choir | 3.1 |\n| Drives | 1.2 |\n| Night shifts | 0.4 |\n";
    const a = {
      kind: "dots",
      measure: "Odds ratio for coming back",
      rows: rows([
        ["Friend in the choir", "3.1"],
        ["Drives", "1.2"],
        ["Night shifts", "0.4"],
      ]),
      rowIs: "factor",
      rowsAre: "factors",
      strong: ["Friend in the choir"],
      title: "A friend in the choir tripled the odds of coming back",
    };
    const d = await draw({ "report.md": report }, a),
      g = shown(d);
    is(
      "odds ratios get their line at 1, though nobody asked for it",
      g?.recipe.guide?.kind === "level" && /no difference/i.test(g.recipe.guide.name ?? ""),
      [g?.recipe.guide, d.misses],
    );
    is("and it is named on the picture", /No difference/.test(d.text), d.text);
    const e = await draw({ "report.md": report }, { ...a, limit: { value: "1", name: "Same odds either way", on: "values" } });
    is("the answer's own line at 1 stands without the write-up", shown(e)?.recipe.guide?.kind === "level", e.misses);
    const f = await draw(
      { "report.md": report.replace(/Odds ratio/g, "Score").replace(/odds/g, "chances") },
      { ...a, measure: "Score for coming back", title: "A friend in the choir scored highest for coming back" },
    );
    is("a score has no such line", !shown(f)?.recipe.guide, shown(f)?.recipe.guide);
  }

  /* ---- M3: what the table has isn't said to be missing ---- */
  {
    const report =
        "Late trains home\n\nI timed four stations. Norton ran worst.\n\n| Station | Morning (min) | Evening (min) |\n|---|---|---|\n| Norton | 6.2 | 14.1 |\n| Saxby | 3.4 | 9.3 |\n| Welham | 2.1 | 7.7 |\n| Thorpe | | 5.8 |\n",
      a = {
        kind: "pairs",
        measure: "Average delay, minutes",
        across: ["Morning", "Evening"],
        rows: rows([
          ["Norton", "6.2", "14.1"],
          ["Saxby", "3.4", ""],
          ["Welham", "2.1", "7.7"],
          ["Thorpe", "", "5.8"],
        ]),
        rowIs: "station",
        rowsAre: "stations",
        strong: ["Norton"],
        title: "Norton had the longest delays, morning and evening",
      };
    const d = await draw({ "report.md": report }, a);
    is("an empty cell stays empty, though the table has its number", !/9\.3/.test(d.text) && !/No Evening/i.test(d.text), d.text);
    is("a gap in the table stays a gap, and no words are said of it", /Thorpe/.test(d.text) && !/No Morning/i.test(d.text), d.text);
  }
  {
    const report =
        "Loft conversion, planned and real\n\nThe joists were 9 days late, then the floor and after it the windows, which both finished 16 days late. Paint was 7 days late.\n\n| Job | Planned finish | Actual finish |\n|---|---|---|\n| Strip out | 02/05/2025 | 02/05/2025 |\n| Joists | 09/05/2025 | 18/05/2025 |\n| Floor | 16/05/2025 | 01/06/2025 |\n| Windows and vents | 20/05/2025 | 05/06/2025 |\n| Paint | 06/06/2025 | 13/06/2025 |\n",
      a = {
        kind: "dots",
        measure: "Days finished late",
        rows: rows([
          ["Strip out", ""],
          ["Joists", "9"],
          ["Floor", "16"],
          ["Windows and vents", "16"],
          ["Paint", "7"],
        ]),
        rowIs: "job",
        rowsAre: "jobs",
        strong: ["Joists"],
        title: "The late joists pushed every later job back",
      };
    const d = await draw({ "report.md": report }, a),
      g = shown(d),
      v = g?.data?.cols.find((c) => c.type === "number")?.v;
    is("days between two dates are the table's own where they were asked for, and a blank stays one", JSON.stringify(v) === "[null,9,16,16,7]", [
      v,
      d.misses,
    ]);
    is("and nobody is asked which number is right", !d.questions.some((q) => /Which number/.test(q)), d.questions);
  }

  /* ---- M9: a dated event that is picked out says what it did ---- */
  {
    const essay =
        "Why did the town get its tramway in 1903? The harbour strike of May 1889 emptied the horse buses. In 1894 the council bought the power station, which gave it cheap current. A trial line opened in 1899. The Tramways Order passed in June 1901, and the first tram ran in 1903.\n",
      list = rows([
        ["Harbour strike", "May 1889"],
        ["Council buys the power station", "1894"],
        ["Trial line opens", "1899"],
        ["Tramways Order", "June 1901"],
        ["First tram runs", "1903"],
      ]);
    const a = {
      kind: "dates",
      measure: "Date of each event",
      rows: list,
      rowIs: "event",
      rowsAre: "events",
      strong: ["Council buys the power station"],
      title: "Cheap power came years before the first tram",
    };
    const told = await draw(
      { "essay.md": essay },
      { ...a, rows: list.map((r) => (r.name.startsWith("Council") ? { ...r, values: ["1894", "gave it cheap current"] } : r)) },
    );
    is("the few words of the event are printed with it", /Gave it cheap current/.test(told.text), [told.text, told.misses]);
    is("and nothing is asked", !told.first, told.questions);
    const bare = await draw({ "essay.md": essay }, a);
    is("with no such words the graph waits, and asks", /What did .*Council buys/.test(bare.first ?? ""), [bare.first, bare.questions]);
    const made = await draw(
      { "essay.md": essay },
      { ...a, rows: list.map((r) => (r.name.startsWith("Council") ? { ...r, values: ["1894", "bankrupted the gasworks"] } : r)) },
    );
    is("words the write-up hasn't got are left out", !/bankrupted/i.test(made.text) && !!made.first, made.text);
    const named = await draw({ "essay.md": essay }, { ...a, title: "The power station made trams cheap; the Order made them legal" });
    is("a title that says it is enough", /Made trams cheap/.test(named.text) && !named.first, [named.text, named.first]);
  }
  {
    const law =
        "Seat belts and their rules\n\nI coded eight rules by whether each gave drivers more or less choice.\n\n| Year | Rule | Choice |\n|---|---|---|\n| 1931 | Road Code | Less |\n| 1944 | Blackout Order | More |\n| 1957 | Lamps Act | More |\n| 1968 | Belts Fitted Act | Less |\n| 1983 | Belts Worn Act | Less |\n| 1991 | Rear Belts Act | Less |\n| 2003 | Phones Act | Less |\n| 2006 | Child Seats Act | Less |\n",
      l = [
        ["Road Code", "1931", "less"],
        ["Blackout Order", "1944", "more"],
        ["Lamps Act", "1957", "more"],
        ["Belts Fitted Act", "1968", "less"],
        ["Belts Worn Act", "1983", "less"],
        ["Rear Belts Act", "1991", "less"],
        ["Phones Act", "2003", "less"],
        ["Child Seats Act", "2006", "less"],
      ];
    const d = await draw(
        { "law.md": law },
        {
          kind: "dates",
          measure: "Year of each rule",
          rows: l.map(([n, y, c]) => ({ name: `${n}, ${c}`, values: [y!] })),
          rowIs: "rule",
          rowsAre: "rules",
          strong: ["Belts Fitted Act, less"],
          title: "Every rule since 1968 has taken choice away",
        },
      ),
      g = shown(d);
    is(
      "a word that ends every name is a sort, and no name keeps it",
      /More choice/.test(d.text) && /Less choice/.test(d.text) && !/, (?:more|less)\b/.test(d.text),
      d.text,
    );
    const hits = g ? layout(g, 720).hits : null;
    is("all from that year on are the dark ones", hits?.shade?.filter((s) => s === "strong").length === 5, hits?.shade);
  }

  /* ---- M6: no scale is called what a file calls its column ---- */
  {
    const line = (i: number) => {
        const j = 21 + ((i * 7) % 23) + (i % 3) * 0.4,
          t = 4.1 - j * 0.02 + ((i * 5) % 7) * 0.02;
        return [`K${10 + i}`, j.toFixed(1), i === 17 ? "6.42" : t.toFixed(2)];
      },
      all = Array.from({ length: 80 }, (_, i) => line(i)),
      csv = (h: string) => `${h}\n${all.map((r) => r.join(",")).join("\n")}\n`;
    const report =
        "Do rowers with a stronger grip start faster?\n\nI tested 80 rowers. Each squeezed a dial and then rowed a standing start. One rower caught a crab and took 6.42 s, so I took him out. The stronger the grip, the quicker the start.\n",
      view = (h: string[]) => ({ table: "T1", form: "cloud", x: h[1]!, y: [h[2]!], by: "" });
    const h = "rower,hgs_max_kg,ssq10_best_s",
      a = {
        kind: "cloud",
        measure: "Grip strength, kg, and start time, s",
        across: ["Grip strength, kg", "Start time, s"],
        rowIs: "rower",
        rowsAre: "rowers",
        title: "Rowers with a stronger grip started faster",
        file: view(h.split(",")),
      };
    const d = await draw({ "report.md": report, "tests.csv": csv(h) }, a);
    is("the answer's words name both scales", /Grip strength/.test(d.text) && /Start time/.test(d.text) && !/hgs|ssq/i.test(d.text), [
      d.text,
      d.misses,
    ]);
    is("the start he was taken out for isn't drawn", !!shown(d)?.data && !shown(d)!.data!.cols.some((c) => c.v?.includes(642)), shown(d)?.data?.rows);
    const u = await draw({ "report.md": report, "tests.csv": csv(h) }, { ...a, across: ["Start time, s", "Grip strength, kg"] }),
      g = shown(u);
    is("given the wrong way round, their units put them right", g?.recipe.names[g.recipe.x ?? ""] === "Grip strength", g?.recipe.names);
    const n = await draw({ "report.md": report, "tests.csv": csv(h) }, { ...a, across: [], measure: "" });
    is(
      "with no words for them nothing is drawn, and the person is asked",
      n.show === "none" && /What does .hgs_max_kg. measure/.test(n.questions[0] ?? ""),
      [n.show, n.questions, n.text],
    );
    const w = await draw(
      { "report.md": report, "tests.csv": csv("rower,Grip strength (kg),Start time (s)") },
      { ...a, across: ["Squeeze, kg", "Go, s"], file: view(["rower", "Grip strength (kg)", "Start time (s)"]) },
    );
    is("a heading in plain words keeps them", /Grip strength/.test(w.text) && !/Squeeze/.test(w.text), w.text);
  }
  {
    const kinds = ["Ash", "Elm", "Oak"],
      csv = `leaf,tree,PC1,PC2\n${Array.from({ length: 90 }, (_, i) => `L${i},${kinds[i % 3]},${((i % 3 === 0 ? -2.5 : 1.2) + ((i * 7) % 11) / 8).toFixed(3)},${(((i * 5) % 13) / 5 - 1.2).toFixed(3)}`).join("\n")}\n`;
    const d = await draw(
      {
        "report.md":
          "Leaf shapes\n\nI measured nine lengths on 90 leaves and used principal component analysis. The first component holds 61% of the variation and the second 17%. Ash stands apart from elm and oak.\n",
        "scores.csv": csv,
      },
      {
        kind: "cloud",
        measure: "Principal component scores",
        rowIs: "leaf",
        rowsAre: "leaves",
        title: "Nine lengths set ash apart from elm and oak",
        file: { table: "T1", form: "cloud", x: "PC1", y: ["PC2"], by: "tree" },
      },
    );
    is(
      "a component is called what the write-up says of it",
      /First component, 61% of the variation/.test(d.text) && /Second component, 17% of the variation/.test(d.text) && !/PC\d/.test(d.text),
      [d.text, d.misses],
    );
    is("the group the title sets apart is the dark one", shown(d)?.recipe.strong === "Ash", shown(d)?.recipe.strong);
  }

  void layout;
  void fill;
  /* A code is asked about, and a plain word isn't, whether or not the write-up uses it. */
  for (const [h, n, asks] of [
    ["hgs_max_kg", "Hgs highest", true],
    ["cmj_best_cm", "Cmj best", true],
    ["wait_min", "Wait", false],
    ["run_s", "Run", false],
    ["parcel_weight_kg", "Parcel weight", false],
  ] as const)
    is(
      `${h} ${asks ? "needs a word" : "is plain enough"}`,
      !!unnamed(
        { cols: [{ name: h, num: new Float64Array(3), type: "number" }] } as never,
        [h],
        { [h]: n },
        "None of these words is in the write-up.",
      ) === asks,
    );

  /* ---- M5: two measures in two units stand one over the other ---- */
  {
    const wave = (i: number) => ((i * 7) % 5) - 2,
      N = 240,
      at = (i: number) => (i >= 60 && i < 90 ? 0 : i >= 210 ? 1 : 2),
      sound = Array.from({ length: N }, (_, i) => [40, 55, 47][at(i)]! + wave(i)),
      warm = Array.from({ length: N }, (_, i) => [21, 18, 20][at(i)]! + wave(i) / 10);
    const log = `Logger: hall 2\n\nelapsed_min,sound_db,room_temp_c\n${sound.map((v, i) => `${i},${v},${warm[i]!.toFixed(1)}`).join("\n")}\n`;
    const report =
      "The hall at night\n\nI logged sound and temperature for four hours. I compared the 30 minutes between 60 and 89 minutes with the rest. Between 60 and 89 minutes the sound averaged 40.0 dB and the temperature averaged 21.0 \u00b0C.\n";
    const a = {
      measure: "Sound, dB, and room temperature, \u00b0C",
      acrossName: "Time since doors, min",
      title: "The hall was quietest when it was warmest",
      file: { table: "T1", form: "time", x: "elapsed_min", y: ["sound_db", "room_temp_c"], by: "" },
    };
    const d = await draw({ "report.md": report, "hall.csv": log }, a),
      g = shown(d);
    is("two units over one time are both drawn", g?.recipe.form === "time" && g.recipe.y.length === 2, [g?.recipe.y, d.misses]);
    is("each has its own scale and name", /Sound, dB/.test(d.text) && /emp[a-z]*, \u00b0C/.test(d.text), d.text);
    is(
      "the stretch the write-up averages is named once, with both averages",
      !!g && (layout(g, 720).svg.match(/60 to 89 minutes/g) ?? []).length === 1 && /40\.0 dB average/.test(d.text) && /21\.0 ?\u00b0C/.test(d.text),
      d.text,
    );
    const wrong1 = g
      ? LOOKS.flatMap((l) =>
          [290, 320, 340, 390, 640, 720].flatMap((w) => {
            const L = layout(g, w, { look: l.look });
            return [...faults(L, l.look.wide), ...covered(L, l.look.wide)].map((t) => `${l.name} at ${w}: ${t}`);
          }),
        )
      : ["nothing"];
    is("no word lies on another, on a line or past an edge, in every theme at six widths", !wrong1.length, wrong1);
    is(
      "the hidden table names the stretch as the picture does",
      !!g && /60 to 89 minutes/.test(figure(g, [720]).html.match(/<table[\s\S]*?<\/table>/)?.[0] ?? ""),
    );
    const small = g
      ? (
          [
            [300, 200],
            [340, 260],
            [420, 300],
          ] as const
        ).flatMap(([w, height]) =>
          [true, false].flatMap((words) => {
            const L = layout(g, w, { brief: true, words, height });
            return [...faults(L), ...(L.height > height + 90 || !L.hits.x.length ? [`${w} by ${height} came out ${L.height} high`] : [])];
          }),
        )
      : ["nothing"];
    is("a tile holds both, with words and without", !small.length, small);
    const wrong = await draw({ "report.md": report.replace("40.0 dB", "44.0 dB").replace("21.0", "25.0"), "hall.csv": log }, a);
    is(
      "an average the file doesn't give is not drawn, and with no number left the person is asked for the finding",
      wrong.questions.length === 1 && !/44\.0|25\.0/.test(wrong.text),
      [wrong.text, wrong.misses, wrong.questions, wrong.show],
    );
    const same = await draw(
      {
        "report.md": report.replace("the temperature averaged", "the street averaged").replace("\u00b0C", "dB"),
        "hall.csv": log.replace("sound_db,room_temp_c", "hall_db,street_db"),
      },
      { ...a, measure: "Sound, dB", title: "The hall was quietest when the street was loudest", file: { ...a.file, y: ["hall_db", "street_db"] } },
    );
    is("two measures in one unit still share a scale", shown(same)?.recipe.form === "time" && !/60 to 89 minutes/.test(same.text), [
      same.text,
      same.misses,
      same.questions,
    ]);
  }
});
