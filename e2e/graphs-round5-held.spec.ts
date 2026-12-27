import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- answers that don't fit their type are what this spec is about */
import { is as check } from "./graphs";
import { askAgain, graphOf, planOf } from "../lib/graphs/graph5";
import { copied } from "../lib/graphs/copied";
import { layout } from "../components/graphs/draw";
import { guess } from "../components/graphs/draw/text";
import { wordsOf } from "./fixtures/graphs/cases/clear";
import { LOOKS } from "./fixtures/graphs/cases/looks";

/** What the numbers are called, held to the source: the measure, the unit, the limit and the names. Made-up projects of our own. */
test("a wrong name, unit, sign or limit never stands beside a right number", async () => {
  test.setTimeout(120_000);
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 600));
  const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any;
  const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };
  const answer = (a: any) => ({
    kind: "dots",
    rowIs: "",
    rowsAre: "",
    across: [],
    acrossName: "",
    strong: [],
    limit: { value: "", name: "", on: "" },
    note: { text: "", on: "", at: "" },
    tested: "",
    file: none,
    ...a,
  });

  /* ---- compost heaps: a heading with its unit, a limit in words, another number that is no limit ---- */
  const heaps = file(
    "report.md",
    `# Which cover keeps a compost heap hottest?

I built three heaps in the allotment and took the core temperature on day 9 with a 40 cm probe. Weed seeds are killed at 55 °C or more, so that was my target. Each heap held 60 kg of cuttings.

| Cover | Core temperature on day 9 (°C) | Moisture (%) |
|---|---|---|
| Straw | 58.4 | 51 |
| Old carpet | 61.7 | 63 |
| No cover | 47.2 | 44 |

The carpet heap was the hottest at 61.7 °C. The bare heap never got to the target.
`,
  );
  const heap = (over: any = {}) =>
    answer({
      rowIs: "cover",
      rowsAre: "covers",
      measure: "Core temperature on day 9, °C",
      rows: [
        { name: "Straw", values: ["58.4"] },
        { name: "Old carpet", values: ["61.7"] },
        { name: "No cover", values: ["47.2"] },
      ],
      strong: ["Old carpet"],
      title: "The carpet heap was the hottest at 61.7 °C",
      limit: { value: "55", name: "Weed seeds are killed", on: "values" },
      ...over,
    });
  {
    const { paper } = await planOf([heaps]),
      read = (a: any) => copied(a, paper),
      plan = (a: any) => read(a).plan as any;
    is(
      "the heap: the right answer stands",
      askAgain(heap(), paper) === null && plan(heap()).limit?.v === 55 && plan(heap()).unit === "°C",
      plan(heap()),
    );
    is("the heap: 60 kg is no limit on a scale in °C", !plan(heap({ limit: { value: "60", name: "Safe heap", on: "values" } })).limit);
    is("the heap: 40 cm is no limit on a scale in °C", !plan(heap({ limit: { value: "40", name: "Heat limit", on: "values" } })).limit);
    is(
      "the heap: the source's unit is kept",
      plan(heap({ measure: "Core temperature on day 9, °F" })).unit === "°C",
      plan(heap({ measure: "Core temperature on day 9, °F" })).unit,
    );
    const odd = read(heap({ measure: "Earthworm weight, g" }));
    is("the heap: a measure the source never names goes back", !!odd.ask?.measure && (odd.plan as any)?.measure === "Core temperature on day 9", [
      odd.ask,
      (odd.plan as any)?.measure,
    ]);
    is(
      "the heap: and the message says so",
      /never says "earthworm"/i.test(askAgain(heap({ measure: "Earthworm weight, g" }), paper) ?? ""),
      askAgain(heap({ measure: "Earthworm weight, g" }), paper),
    );
    const d = graphOf(paper.m, paper, heap({ measure: "Earthworm weight, g" }), heap({ measure: "Earthworm weight, g" }));
    is("the heap: twice, and the graph has the table's own heading", !/earthworm/i.test(JSON.stringify([d.plain, d.every])), d.plain?.recipe);
  }
  /* ---- a limit in two units ---- */
  const pond = file(
    "report.md",
    `# Phosphate in the school pond

The guideline is 0.31 mg/l of phosphate. My kit reads phosphate as P, and in those units the guideline is 0.10 mg/l. Everything below is mg/l as P.

| Place | Phosphate (mg/l as P) |
|---|---|
| Inlet | 0.14 |
| Middle | 0.09 |
| Outlet | 0.06 |

Only the inlet was over the guideline.
`,
  );
  {
    const { paper } = await planOf([pond]),
      a = (v: string) =>
        answer({
          rowIs: "place",
          rowsAre: "places",
          measure: "Phosphate, mg/l as P",
          rows: [
            { name: "Inlet", values: ["0.14"] },
            { name: "Middle", values: ["0.09"] },
            { name: "Outlet", values: ["0.06"] },
          ],
          title: "Only the inlet was over the guideline",
          limit: { value: v, name: "Guideline", on: "values" },
        });
    is("the pond: the guideline in the scale's own units is drawn", (copied(a("0.10"), paper).plan as any).limit?.v === 0.1);
    is("the pond: the one in the other units isn't", !(copied(a("0.31"), paper).plan as any).limit);
  }
  /* ---- a unit that stands only in the write-up ---- */
  const crane = file(
    "report.md",
    `# How long does the tower crane take to turn?

We timed a quarter turn ten times at each load. An empty hook took 18.6 seconds and a 2 tonne load took 27.3 seconds. The site manager wanted every turn done in 30 seconds or under.

| Load | Median |
|---|---|
| Empty hook | 18.6 |
| 1 tonne | 22.4 |
| 2 tonnes | 27.3 |

The heavier the load, the slower the turn.
`,
  );
  {
    const { paper } = await planOf([crane]),
      a = (o: any = {}) =>
        answer({
          rowIs: "load",
          rowsAre: "loads",
          measure: "Time for a quarter turn, minutes",
          rows: [
            { name: "Empty hook", values: ["18.6"] },
            { name: "1 tonne", values: ["22.4"] },
            { name: "2 tonnes", values: ["27.3"] },
          ],
          title: "A 2 tonne load took the longest to turn",
          ...o,
        });
    const p = copied(a(), paper).plan as any;
    is("the crane: seconds in the write-up win over minutes in the answer", p.unit === "s", [p.unit, p.tail]);
    is(
      "the crane: under 30 seconds is a limit",
      (
        copied(a({ measure: "Time for a quarter turn, seconds", limit: { value: "30", name: "Site manager's limit", on: "values" } }), paper)
          .plan as any
      ).limit?.v === 30,
    );
    is(
      "the crane: ten goes isn't",
      !(copied(a({ measure: "Time for a quarter turn, seconds", limit: { value: "10", name: "Fast turn", on: "values" } }), paper).plan as any).limit,
    );
  }
  /* ---- where the measuring stopped ---- */
  {
    const { paper } = await planOf([
      file(
        "report.md",
        `# Which knot slips last?\n\nI hung a bucket from each knot and timed it. A knot still holding after five minutes was written as 300+.\n\n| Knot | Time held (s) |\n|---|---|\n| Reef | 42 |\n| Bowline | 300+ |\n| Sheet bend | 118 |\n\nThe bowline held for longest.\n`,
      ),
    ]);
    const p = copied(
      answer({
        rowIs: "knot",
        rowsAre: "knots",
        measure: "Time held, s",
        rows: [
          { name: "Reef", values: ["42"] },
          { name: "Bowline", values: ["300+"] },
          { name: "Sheet bend", values: ["118"] },
        ],
        title: "The bowline held for longest",
        limit: { value: "300", name: "Five-minute cut-off", on: "values" },
      }),
      paper,
    ).plan as any;
    is("the knots: 300+ is where the measuring stopped", p.limit?.v === 300, p.limit);
  }
  /* ---- names nobody wrote ---- */
  {
    const { paper } = await planOf([heaps]),
      names = (a: any) => (copied(a, paper).plan as any).rows.map((r: any) => r.name),
      swap = heap({
        rows: [
          { name: "Straw", values: ["58.4"] },
          { name: "Thrumwick", values: ["61.7"] },
          { name: "No cover", values: ["47.2"] },
        ],
        strong: ["Thrumwick"],
      });
    is("the heap: a made-up row takes the table's own name", names(swap).join() === "Straw,Old carpet,No cover", names(swap));
    is("the heap: the right names stay as they are", names(heap()).join() === "Straw,Old carpet,No cover", names(heap()));
    const p = copied(heap({ rowIs: "submarine", rowsAre: "submarines" }), paper).plan as any;
    is("the heap: nothing is counted as submarines", !/submarine/i.test(JSON.stringify(p)), [p.rowIs, p.rowsAre]);
  }
  {
    const { paper } = await planOf([
      file(
        "report.md",
        `# Does a longer soak make softer chickpeas?\n\nI pressed twenty chickpeas from each batch under a 1 kg weight and measured how flat they went.\n\n| Soak (hours) | Squash (mm) |\n|---|---|\n| 4 | 1.2 |\n| 8 | 2.6 |\n| 12 | 3.9 |\n| 24 | 4.1 |\n\nAfter 12 hours a longer soak made little difference.\n`,
      ),
    ]);
    const p = copied(
      answer({
        kind: "lines",
        rowIs: "",
        rowsAre: "",
        measure: "Squash, mm",
        across: ["4", "8", "12", "24"],
        acrossName: "Altitude, m",
        rows: [{ name: "Chickpeas", values: ["1.2", "2.6", "3.9", "4.1"] }],
        title: "After 12 hours a longer soak made little difference",
      }),
      paper,
    );
    is("the chickpeas: the scale along the bottom has the table's own heading", (p.plan as any).acrossName === "Soak", [
      (p.plan as any).acrossName,
      (p.plan as any).acrossUnit,
    ]);
    is("the chickpeas: and the answer goes back", !!p.ask?.names.some((n) => n.name === "Altitude, m"), p.ask);
  }
  /* ---- two rows with each other's numbers, and a table code can't read by itself ---- */
  {
    const t = file(
        "report.md",
        `# Which paint lasts longest on a window box?\n\nFour paints on the same box, one year outside.\n\n| Paint | Peeled (cm²) |\n|---|---|\n| Eggshell | 14.6 |\n| Exterior gloss | 3.2 |\n| Chalk | 41.9 |\n| Milk | 27.5 |\n\nExterior gloss peeled least.\n`,
      ),
      { paper } = await planOf([t]);
    const a = answer({
      rowIs: "paint",
      rowsAre: "paints",
      measure: "Peeled, cm²",
      rows: [
        { name: "Eggshell", values: ["14.6"] },
        { name: "Exterior gloss", values: ["41.9"] },
        { name: "Chalk", values: ["3.2"] },
        { name: "Milk", values: ["27.5"] },
      ],
      title: "Exterior gloss peeled least",
    });
    const c = copied(a, paper);
    is("the paint: both ends of a swap go back", c.ask?.numbers.length === 2, c.ask?.numbers);
    const d = graphOf(paper.m, paper, a, a),
      all = JSON.stringify(d.plain?.data ?? d.plain ?? {});
    is("the paint: said twice, and neither is drawn", !d.plain || (!/41\.9/.test(all) && !/"3\.2"|:3\.2\b/.test(all)), all.slice(0, 300));
  }
  {
    const { paper } = await planOf([
      file(
        "report.md",
        `# Which tram is late most?\n\n| | | |\n|---|---|---|\n| 3 | Harbour | (2.1) |\n| 14 | Museum | (4.6) |\n| 27 | Hilltop | (0.9) |\n\nThe Museum tram was late most, by 4.6 minutes on average.\n`,
      ),
    ]);
    const d = graphOf(paper.m, paper, {}, {});
    is(
      "the trams: with no answer, code never draws the tram's own number",
      !/\b14\b/.test(JSON.stringify((d.plain ?? d.every)?.recipe ?? {})) || d.show === "none",
      (d.plain ?? d.every)?.recipe,
    );
  }
  /* ---- a title that says every, and a row that says otherwise and wasn't copied ---- */
  {
    const { paper } = await planOf([
      file(
        "report.md",
        `# Do shoppers buy more fruit at eye level?\n\nWe moved the fruit to eye level in seven corner shops for a week.\n\n| Shop | Before (kg) | After (kg) |\n|---|---|---|\n| Alma Road | 31 | 44 |\n| Bridge Street | 27 | 35 |\n| Canal Walk | 40 | 52 |\n| Dock Lane | 22 | 30 |\n| Elm Parade | 36 | 29 |\n| Fore Street | 19 | 25 |\n| Garth Hill | 45 | 61 |\n\nSix of the seven shops sold more fruit after the move.\n`,
      ),
    ]);
    const rows = [
        ["Alma Road", "31", "44"],
        ["Bridge Street", "27", "35"],
        ["Canal Walk", "40", "52"],
        ["Dock Lane", "22", "30"],
        ["Fore Street", "19", "25"],
        ["Garth Hill", "45", "61"],
      ].map(([name, ...values]) => ({ name, values })),
      a = (title: string, all = false) =>
        answer({
          kind: "pairs",
          rowIs: "shop",
          rowsAre: "shops",
          measure: "Fruit sold, kg",
          across: ["Before", "After"],
          rows: all ? [...rows, { name: "Elm Parade", values: ["36", "29"] }] : rows,
          title,
        });
    const every = a("Every shop sold more fruit after the move"),
      back = askAgain(every, paper);
    is("the shops: every shop, and the one that fell was left out", /Elm Parade/.test(back ?? "") && /against your title/.test(back ?? ""), back);
    is(
      "the shops: and said twice it isn't the title",
      !/Every/.test(graphOf(paper.m, paper, every, every).plain?.recipe.title ?? ""),
      graphOf(paper.m, paper, every, every).plain?.recipe.title,
    );
    is(
      "the shops: six of seven stands",
      askAgain(a("Six of the seven shops sold more fruit after the move", true), paper) === null,
      askAgain(a("Six of the seven shops sold more fruit after the move", true), paper),
    );
  }
  /* ---- two steps left out of a line ---- */
  {
    const { paper } = await planOf([
      file(
        "report.md",
        `# Does the sourdough starter rise every day?\n\nI fed one jar at 8 am and marked its height at noon.\n\n| Day | Height (cm) |\n|---|---|\n| 1 | 4.1 |\n| 2 | 5.6 |\n| 3 | 3.2 |\n| 4 | 2.9 |\n| 5 | 6.4 |\n| 6 | 7.8 |\n| 7 | 8.3 |\n\nIt sank on days 3 and 4 and then rose to 8.3 cm by day 7.\n`,
      ),
    ]);
    const a = (title: string) =>
        answer({
          kind: "lines",
          measure: "Height at noon, cm",
          across: ["1", "2", "5", "6", "7"],
          acrossName: "Day",
          rows: [{ name: "Starter", values: ["4.1", "5.6", "6.4", "7.8", "8.3"] }],
          title,
        }),
      r = copied(a("The starter rose to 8.3 cm by day 7"), paper).plan as any;
    is(
      "the starter: days 3 and 4 keep their place",
      r.across.map((x: any) => x.name).join() === "1,2,3,4,5,6,7" && r.rows[0].cells[2] === null && r.rows[0].cells[3] === null,
      r.across,
    );
    is(
      "the starter: a true title stands",
      askAgain(a("The starter rose to 8.3 cm by day 7"), paper) === null,
      askAgain(a("The starter rose to 8.3 cm by day 7"), paper),
    );
    is(
      "the starter: it didn't rise every day",
      askAgain(a("The starter rose every day"), paper) !== null,
      askAgain(a("The starter rose every day"), paper),
    );
  }
  /* ---- a title that stops before the end, and a note that says nothing new ---- */
  {
    const { paper } = await planOf([
      file(
        "report.md",
        `# Do later trains run later?\n\nI timed every train from one platform for a week.\n\n| Hour | Late trains | Trains |\n|---|---|---|\n| 6 to 7 | 3 | 30 |\n| 8 to 9 | 6 | 40 |\n| 10 to 11 | 9 | 36 |\n| 12 to 13 | 14 | 35 |\n| 14 to 15 | 24 | 40 |\n\nThe share that ran late rose through the day.\n`,
      ),
    ]);
    const a = (title: string) =>
      answer({
        kind: "shares",
        rowIs: "hour",
        rowsAre: "hours",
        measure: "Late trains, of trains",
        across: ["Late trains", "Trains"],
        rows: [
          ["6 to 7", "3", "30"],
          ["8 to 9", "6", "40"],
          ["10 to 11", "9", "36"],
          ["12 to 13", "14", "35"],
          ["14 to 15", "24", "40"],
        ].map(([name, ...values]) => ({ name, values })),
        title,
      });
    is(
      "the trains: from 10% to 40% stops an hour early",
      /60%/.test(askAgain(a("Late trains rose through the day, from 10% to 40%"), paper) ?? ""),
      askAgain(a("Late trains rose through the day, from 10% to 40%"), paper),
    );
    is(
      "the trains: from 10% to 60% is the whole of it",
      askAgain(a("Late trains rose through the day, from 10% to 60%"), paper) === null,
      askAgain(a("Late trains rose through the day, from 10% to 60%"), paper),
    );
  }
  {
    const { paper } = await planOf([
      file(
        "report.md",
        `# Queues at two tills\n\nWe changed the layout at three shops and timed the queue. The aim was to be under 5 minutes.\n\n| Shop | Before (min) | After (min) |\n|---|---|---|\n| North | 8.2 | 4.7 |\n| Middle | 7.4 | 7.4 |\n| South | 6.1 | 3.3 |\n\nTwo of the three shops got under 5 minutes.\n`,
      ),
    ]);
    const a = (note: string) =>
      answer({
        kind: "pairs",
        rowIs: "shop",
        rowsAre: "shops",
        measure: "Queue, min",
        across: ["Before", "After"],
        rows: [
          ["North", "8.2", "4.7"],
          ["Middle", "7.4", "7.4"],
          ["South", "6.1", "3.3"],
        ].map(([name, ...values]) => ({ name, values })),
        title: "Two of three shops got under 5 minutes",
        limit: { value: "5", name: "Aim", on: "values" },
        note: { text: note, on: "North", at: "After" },
      });
    const d = graphOf(paper.m, paper, a("Fell from 8.2 to 4.7")),
      g = d.plain!;
    is("the tills: a note that says the two numbers again is left off", !g.recipe.note, g.recipe.note);
    for (const w of [340, 720]) {
      const L = layout(g, w, { look: LOOKS[0]!.look }),
        t = wordsOf(L.svg, guess(LOOKS[0]!.look.wide)),
        at = (x: string) => t.filter((q) => q.t === x),
        guide = Number(/<(?:path|line)[^>]*gx-guide[^>]*d="M([\d.]+)/.exec(L.svg)?.[1] ?? /d="M([\d.]+)[^"]*"[^>]*gx-guide/.exec(L.svg)?.[1] ?? NaN);
      is(`the tills at ${w}: 7.4 twice is printed once`, at("7.4").length === 1, at("7.4"));
      const own = at("4.7")[0];
      is(`the tills at ${w}: 4.7 stays on its own side of the aim`, !!own && Number.isFinite(guide) && own.x + own.w <= guide + 1, [own, guide]);
    }
  }
  /* ---- two rows with the same number are picked out together, and a number the title never speaks of isn't printed large ---- */
  {
    const { paper } = await planOf([
      file(
        "report.md",
        `# Did the ponies lose weight on the summer grass?\n\nWe weighed five ponies in April and in August.\n\n| Pony | Weight lost (kg) |\n|---|---|\n| Biscuit | 11 |\n| Clover | 8 |\n| Dapple | 6 |\n| Ember | 3 |\n| Fern | 3 |\n\nEvery pony lost weight, from 3 kg to 11 kg.\n`,
      ),
    ]);
    const d = graphOf(
      paper.m,
      paper,
      answer({
        rowIs: "pony",
        rowsAre: "ponies",
        measure: "Weight lost, kg",
        rows: [
          ["Biscuit", "11"],
          ["Clover", "8"],
          ["Dapple", "6"],
          ["Ember", "3"],
          ["Fern", "3"],
        ].map(([name, v]) => ({ name, values: [v] })),
        title: "Ponies lost 3 kg to 11 kg on the summer grass",
        strong: ["Biscuit", "Ember"],
      }),
    );
    const t = wordsOf(layout(d.plain!, 720, { look: LOOKS[0]!.look }).svg, guess(LOOKS[0]!.look.wide)),
      of = (n: string) => t.filter((q) => q.t.startsWith(n) && /gx-f/.test(q.cls));
    is(
      "the ponies: both that lost 3 kg are picked out",
      of("3").length === 2,
      t.map((q) => [q.t, q.cls]),
    );
  }
  {
    const { paper } = await planOf([
      file(
        "report.md",
        `# Salt along the estuary\n\nI measured salt at six places going down the estuary.\n\n| Distance (km) | Salt (g/l) |\n|---|---|\n| 0 | 0.4 |\n| 2 | 1.9 |\n| 4 | 6.8 |\n| 6 | 5.1 |\n| 8 | 14.6 |\n| 10 | 27.3 |\n\nThe water got saltier towards the sea. At 6 km a stream comes in and the salt dips.\n`,
      ),
    ]);
    const a = (title: string) =>
      graphOf(
        paper.m,
        paper,
        answer({
          kind: "lines",
          rowIs: "",
          rowsAre: "",
          measure: "Salt, g/l",
          across: ["0", "2", "4", "6", "8", "10"],
          acrossName: "Distance, km",
          rows: [{ name: "Salt", values: ["0.4", "1.9", "6.8", "5.1", "14.6", "27.3"] }],
          title,
          note: { text: "A stream comes in here", on: "Salt", at: "6" },
        }),
      );
    const size = (title: string) => {
      const t = wordsOf(layout(a(title).plain!, 720, { look: LOOKS[0]!.look }).svg, guess(LOOKS[0]!.look.wide));
      return [
        t.find((q) => /^5\.1(?: g\/l)?$/.test(q.t))?.size ?? 0,
        Math.max(0, ...t.filter((q) => /^(?:0\.4|1\.9|6\.8|14\.6)$/.test(q.t)).map((q) => q.size)),
      ];
    };
    const quiet = size("Water got saltier towards the sea"),
      loud = size("Salt dips to 5.1 g/l at 6 km, where a stream comes in");
    is(
      "the estuary: 5.1 is marked and no larger than the rest when the title is about something else",
      quiet[0]! > 0 && quiet[0]! <= quiet[1]! + 1,
      quiet,
    );
    is("the estuary: and large when the title gives it", loud[0]! > loud[1]! + 4, loud);
  }
  /* ---- a name the source has no word for: it stands, nobody is asked again, and the page is told it is the answer's own ---- */
  {
    const { paper } = await planOf([
        file("report.md", "# Getting in\n\nI asked my class how they get to school and how long it takes.\n"),
        file("ways.csv", "How,Mean\nBus,31\nWalk,14\nBike,11\n"),
      ]),
      a = (o: any = {}) =>
        answer({
          rowIs: "way",
          rowsAre: "ways",
          measure: "Journey, minutes",
          rows: [
            { name: "Bus", values: ["31"] },
            { name: "Walk", values: ["14"] },
            { name: "Bike", values: ["11"] },
          ],
          title: "The bus took longest",
          ...o,
        }),
      r = copied(a(), paper);
    is("the way in: the measure stands", (r.plan as any)?.measure === "Journey", r);
    is("the way in: nobody is asked again", !r.ask && askAgain(a(), paper) === null, r.ask);
    is("the way in: the page is told the word isn't the source's", r.doubt?.ours === "Journey", r.doubt);
  }
  /* ---- a formula is its name ---- */
  {
    const { paper } = await planOf([
        file("report.md", "# Stuffy rooms\n\nThe hall was the stuffiest.\n"),
        file("co2.csv", "Room,CO\u2082 (ppm)\nHall,1420\nLibrary,880\nGym,640\n"),
      ]),
      a = (m: string) =>
        answer({
          rowIs: "room",
          rowsAre: "rooms",
          measure: m,
          rows: [
            { name: "Hall", values: ["1420"] },
            { name: "Library", values: ["880"] },
            { name: "Gym", values: ["640"] },
          ],
          title: "The hall had the most",
        });
    is("the rooms: carbon dioxide is CO\u2082", !copied(a("Carbon dioxide, ppm"), paper).ask);
    is("the rooms: and radon isn't", !!copied(a("Radon, ppm"), paper).ask?.measure, copied(a("Radon, ppm"), paper));
  }
  /* ---- a row the write-up says it left out doesn't count against the title, and any other does ---- */
  {
    const dogs = (said: string) => [
        file("report.md", `# Does a radio settle the dogs?\n\nI tested six dogs with the radio off and on. ${said} The rest are in the results.\n`),
        file("dogs.csv", "Dog,Radio off (s),Radio on (s)\nMoss,75,47\nTilly,282,154\nKip,212,284\nOlive,46,30\nRex,173,179\nNell,88,85\n"),
      ],
      a = answer({
        kind: "pairs",
        rowIs: "dog",
        rowsAre: "dogs",
        measure: "Time barking, s",
        across: ["Radio off", "Radio on"],
        rows: [
          { name: "Moss", values: ["75", "47"] },
          { name: "Tilly", values: ["282", "154"] },
          { name: "Kip", values: ["212", "284"] },
          { name: "Olive", values: ["46", "30"] },
        ],
        title: "Only Kip barked longer with the radio on",
      });
    const out = await planOf(dogs("Rex and Nell are deaf, so the radio could not reach them. I left them out.")),
      all = await planOf(dogs("Rex and Nell are deaf."));
    is("the dogs: Rex was left out, so Rex isn't held against it", !/Rex/.test(askAgain(a, out.paper) ?? ""), askAgain(a, out.paper));
    is("the dogs: nobody said Rex was left out, so Rex is", /Rex/.test(askAgain(a, all.paper) ?? ""), askAgain(a, all.paper));
  }
  /* ---- what goes back to the model and what is the person's to say ---- */
  {
    const { paper } = await planOf([heaps]),
      t = (title: string) => askAgain(heap({ title }), paper);
    is(
      "the heap: a number nobody wrote goes back",
      /73 isn.t in the source/.test(t("The carpet heap was the hottest and killed 73 weeds") ?? ""),
      t("The carpet heap was the hottest and killed 73 weeds"),
    );
    is("the heap: a cause nobody wrote goes back", !!t("The carpet caused the hottest heap"), t("The carpet caused the hottest heap"));
    is("the heap: a title the rows deny goes back", !!t("The straw heap was the hottest"));
  }
  /* ---- every reading behind five averages: what one mark is, what runs along the bottom, and which weeks are picked out ---- */
  {
    const W = [
        [33, 29, 34, 30, 32, 28, 31],
        [31, 28, 33, 30, 29, 32, 27],
        [29, 27, 28, 25, 24, 26, 23],
        [24, 22, 23, 20, 21, 23, 21],
        [21, 19, 22, 20, 18, 21, 19],
      ],
      D = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      means = ["31", "30", "26", "22", "20"];
    const kitchen = (how: string, head = "Week,Night,Waste (kg)", week = (i: number) => `Week ${i + 1}`) => [
      file(
        "report.md",
        `# How much food does the halls kitchen throw away?\n\n${how} At the start of week 3 the kitchen cut the lunch portions.\n\n| Week | Waste a night, mean (kg) |\n|---|---|\n${means.map((v, i) => `| Week ${i + 1} | ${v} |`).join("\n")}\n\nWaste fell from 31 kg a night to 20 kg.\n`,
      ),
      file("bins.csv", `${head}\n${W.flatMap((w, i) => w.map((v, j) => `${week(i)},${D[j]},${v}`)).join("\n")}\n`),
    ];
    const a = answer({
      kind: "lines",
      measure: "Waste a night, kg",
      across: means.map((_, i) => `Week ${i + 1}`),
      rows: [{ name: "Waste", values: means }],
      note: { text: "Portions cut here", on: "Waste", at: "Week 3" },
      title: "Waste fell from 31 kg a night to 20 kg",
    });
    const seen = async (files: any[]) => {
      const { paper } = await planOf(files),
        g = graphOf(paper.m, paper, a).every;
      if (!g) return { words: "", dark: 0 };
      const L = layout(g, 720, { look: LOOKS[0]!.look }),
        t = wordsOf(L.svg, guess(LOOKS[0]!.look.wide)).map((q) => q.t);
      return {
        words: [...t, ...((L as any).each ? [(L as any).each] : []), JSON.stringify((g.recipe as any).names ?? {})].join("|"),
        dark: L.hits?.shade.filter((x: string) => x === "strong").length ?? 0,
      };
    };
    const one = await seen(kitchen("I weighed the bins every night for five weeks.")),
      two = await seen(kitchen("I weighed the bins every night for five weeks.", "Week,Day,Waste (kg)", (i) => String(i + 1))),
      three = await seen(kitchen("I weighed the bins for the whole of the autumn term."));
    // 25 rows and five values under Night: nothing tells 25 nights apart, so they are readings (ASKED.md, B2).
    is("the kitchen: a row under Week and Night is a reading, however long it went on", /"row":"reading"/.test(one.words), one.words);
    is("the kitchen: and where the column says Day", /"row":"reading"/.test(two.words), two.words);
    is("the kitchen: and where the write-up counts nothing", /"row":"reading"/.test(three.words), three.words);
    for (const [n, q] of [
      ["in words", one],
      ["in numbers", two],
      ["with nothing counted", three],
    ] as const)
      is(`the kitchen, ${n}: the scale is named Week and never Group`, /(?:^|\|)Week(?:\||$)/.test(q.words) && !/\bGroup\b/.test(q.words), q.words);
    is("the kitchen: both weeks the title gives are picked out, and the one the note is on isn't", one.dark >= 14 && one.dark < 21, one.dark);
  }
});
