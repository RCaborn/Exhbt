import { test } from "@playwright/test";
import { centreSaid } from "../lib/graphs/centre";
import { offersOf } from "../lib/graphs/offers";
import { namesRow, placesRow } from "../lib/graphs/serial";
import { spell } from "../lib/graphs/reader";
import { parted } from "../lib/graphs/parted";
import { moves } from "../lib/graphs/claims";
import { type Col, type Table } from "../lib/graphs/table";
import { type View } from "../lib/graphs/choose";
import { material } from "./fixtures/graphs/cases/forms-kit";
import { NOT_WORKED, WORKED, chance, mean, median, type Cells } from "./fixtures/graphs/cases/made-worked";
import { is } from "./graphs";

/** A column worked out from others, which average a graph joins, serial numbers, a unit for a heading, and a sentence in two halves. */
test("a column worked out from others, which average a graph joins, serial numbers, a unit for a heading, and a sentence in two halves", async () => {
  const col = (t: Table, n: string): Col => t.cols.find((c) => c.name === n)!,
    works = (t: Table) => t.cols.filter((c) => c.work);

  /* A sum the write-up describes, held to the write-up's own numbers. */
  for (const c of WORKED) {
    const m = await material(c.file, c.rows, c.report),
      t = m.tables[0]!,
      w = works(t)[0];
    is(`${c.name}: has its worked column`, !!w && c.want!.test(w.name), t.cols.map((q) => q.name).join());
    if (!w) continue;
    is(`${c.name}: the first row's sum`, Math.abs(w.num![0]! - c.first!) < 0.006 * Math.max(1, Math.abs(c.first!)), `${w.num![0]} for ${c.first}`);
    is(`${c.name}: which average`, w.work!.centre === c.centre, w.work!.centre);
    is(`${c.name}: each row says its sum`, w.work!.each.length === t.n && /\d.* \S+ .*\d/.test(w.work!.each[0]!), w.work!.each[0]);
    const o = offersOf(m).filter((q) => q.view);
    is(`${c.name}: is offered with its own picture`, o.length > 0 && o[0]!.view!.y[0] === w.name, JSON.stringify(o[0]));
    is(
      `${c.name}: is offered in 16 words at most`,
      o.every((q) => q.says.split(/\s+/).length <= 16),
      o[0]?.says,
    );
  }
  for (const c of NOT_WORKED) {
    const m = await material(c.file, c.rows, c.report);
    is(
      `${c.name}: gains no column`,
      !m.tables.some((t) => works(t).length),
      m.tables.flatMap((t) => works(t).map((q) => `${q.name}: ${q.work!.sum}`)).join(),
    );
  }

  /* A change given as a percentage of where each row began. */
  const moved = (
    seed: number,
    thing: string,
    unit: string,
    by: string,
    a: string,
    b: string,
    ks: [number, number],
    heads: [string, string],
    word: string,
    middle: (v: number[]) => number,
  ): [string, Cells, string, number] => {
    const r = chance(seed),
      rows: Cells = [[by, `${heads[0]} (${unit})`, `${heads[1]} (${unit})`]];
    for (let i = 0; i < 44; i++) {
      const x = Math.round(10 * (50 + 40 * r())) / 10;
      rows.push([i % 2 ? a : b, x, Math.round(10 * x * (1 + (i % 2 ? ks[0] : ks[1]) + 0.05 * (r() - 0.5))) / 10]);
    }
    const down = /loss|drop/.test(word),
      of = (g: string) =>
        rows
          .slice(1)
          .filter((q) => q[0] === g)
          .map((q) => ((Number(q[2]) - Number(q[1])) / Number(q[1])) * 100 * (down ? -1 : 1));
    return [
      `${thing}.csv`,
      rows,
      `# ${thing}\n\nEach was measured twice. I worked out the percentage ${word} for each one.\n\nThe ${middle === median ? "median" : "mean"} ${word} was ${middle(of(a)).toFixed(1)}% for ${a} and ${middle(of(b)).toFixed(1)}% for ${b}.\n`,
      of(b)[0]!,
    ];
  };
  const MOVES = [
    moved(5, "Drying timber", "kg", "Shed", "Open", "Closed", [-0.21, -0.12], ["Mass before", "Mass after"], "mass loss", mean),
    moved(6, "Seedlings", "mm", "Tray", "Lit", "Dark", [0.34, 0.11], ["Initial height", "Final height"], "growth", median),
    moved(8, "Shop rents", "£", "Street", "High", "Back", [0.16, 0.05], ["Rent 2015", "Rent 2023"], "increase", mean),
    moved(9, "Tyre pressure", "psi", "Valve", "Metal", "Rubber", [-0.06, -0.14], ["Start pressure", "End pressure"], "drop", median),
  ];
  for (const [f, rows, report, first] of MOVES) {
    const m = await material(f, rows, report),
      w = works(m.tables[0]!)[0];
    is(`${f}: has its change`, !!w && w.unit === "%", m.tables[0]!.cols.map((q) => q.name).join());
    if (w) {
      is(`${f}: the first row's change`, Math.abs(w.num![0]! - first) < 1e-6, `${w.num![0]} for ${first}`);
      is(`${f}: says from what to what`, /^from [\d.£]+.* to /.test(w.work!.each[0]!), w.work!.each[0]);
      is(
        `${f}: is offered`,
        offersOf(m).some((q) => q.view?.y[0] === w.name),
        offersOf(m)
          .map((q) => q.says)
          .join(),
      );
    }
  }
  {
    const [f, rows, report] = MOVES[0]!,
      none = async (n: string, r: string, cells: Cells = rows) => {
        const m = await material(f, cells, r);
        is(
          `${n}: no change is worked out`,
          !works(m.tables[0]!).length,
          works(m.tables[0]!)
            .map((q) => `${q.name}: ${q.work!.sum}`)
            .join(),
        );
      };
    await none("other numbers", report.replace(/was [\d.]+% for Open and [\d.]+%/, "was 41.7% for Open and 63.2%"));
    await none("no percentage", "# Drying timber\n\nEach board was weighed twice. Boards in the open shed ended lighter.\n");
    await none(
      "a file that has it",
      report,
      rows.map((q, i) => [...q, i ? (((Number(q[1]) - Number(q[2])) / Number(q[1])) * 100).toFixed(1) : "Loss (%)"]),
    );
    await none(
      "two things that are no before and after",
      report,
      rows.map((q, i) => (i ? q : [q[0]!, "Oak (kg)", "Pine (kg)"])),
    );
  }

  /* A running share, cut into classes where the write-up cuts them. */
  const ranked = (
    seed: number,
    n: number,
    thing: string,
    meas: string,
    say: (c: number[]) => string,
    cut: [number, number] = [80, 95],
  ): [string, Cells, string, number[]] => {
    const r = chance(seed),
      v = Array.from({ length: n }, (_, i) => Math.round(9000 * Math.exp(-i / (n / 4.4)) * (0.8 + r() * 0.4)) + 5),
      rows: Cells = [[thing, meas], ...v.map((x, i) => [`${thing[0]}${String((i * 37) % 997).padStart(3, "0")}`, x])],
      all = v.reduce((a, b) => a + b, 0),
      c = [0, 0, 0];
    let s = 0;
    for (const x of [...v].sort((a, b) => b - a)) {
      s += x;
      const p = (100 * s) / all;
      c[p <= cut[0] ? 0 : p <= cut[1] ? 1 : 2]!++;
    }
    return [`${thing.toLowerCase()}.csv`, rows, say(c), c];
  };
  const GRADED: [string, ReturnType<typeof ranked>][] = [
    [
      "parts by cost",
      ranked(
        3,
        90,
        "Part",
        "Yearly cost (£)",
        (c) =>
          `# Parts in the store\n\nI ranked the parts by yearly cost and ran a cumulative total. Class A is the first 80% of cost, B the next 15% and C the rest.\n\nThat gave ${c[0]} A parts, ${c[1]} B parts and ${c[2]} C parts.\n`,
      ),
    ],
    [
      "species by count",
      ranked(
        8,
        40,
        "Species",
        "Birds counted",
        (c) =>
          `# Which birds make up the count\n\nSpecies were ranked by birds counted and added up from the top. Group A is the top 70% of birds counted, B takes the next 20% and C the remaining ones: ${c[0]}, ${c[1]} and ${c[2]} species.\n`,
        [70, 90],
      ),
    ],
    [
      "faults by hours",
      ranked(
        12,
        60,
        "Fault",
        "Hours lost",
        (c) =>
          `# What stops the line\n\nA Pareto ranking of faults by hours lost. Tier 1 is not used here: A covers the first 80 per cent of hours lost, B the next 15 per cent and C the rest.\n\nThere are ${c[0]} faults in A and ${c[1]} in B.\n`,
      ),
    ],
    [
      "books by loans",
      ranked(
        21,
        120,
        "Book",
        "Loans",
        (c) =>
          `# Stock that moves\n\nBooks were ranked by loans with a running total. Fast movers make the first 75% of loans, medium movers the next 15% and slow movers the rest.\n\nThere were ${c[0]} fast, ${c[1]} medium and ${c[2]} slow movers.\n`,
        [75, 90],
      ),
    ],
  ];
  for (const [n, [f, rows, report, c]] of GRADED) {
    const m = await material(f, rows, report),
      t = m.tables[0]!,
      y = t.cols.find((q) => q.work?.runs);
    is(`${n}: has its running share`, !!y, t.cols.map((q) => q.name).join());
    if (!y) continue;
    is(
      `${n}: cut where the write-up cuts it`,
      y.work!.runs!.cuts[0]![2] === c[0] && y.work!.runs!.cuts[1]![2] === c[1],
      JSON.stringify(y.work!.runs!.cuts),
    );
    is(`${n}: ends at the whole`, Math.abs(Math.max(...y.num!) - 100) < 1e-6);
    is(`${n}: is offered as a curve`, offersOf(m)[0]?.form === "curve" && /running share/.test(offersOf(m)[0]!.says), offersOf(m)[0]?.says);
  }
  for (const [n, to] of [
    ["counts that don't fit", (r: string) => r.replace(/That gave .*/, "That gave 3 A parts, 71 B parts and 44 C parts.")],
    ["no ranking", (r: string) => r.replace(/I ranked the parts by yearly cost and ran a cumulative total\./, "The store holds many parts.")],
    ["no cuts", (r: string) => r.replace(/Class A is .*?rest\./, "Most of the cost sits in a few parts.")],
    ["cuts of a hundred", (r: string) => r.replace("next 15%", "next 20%")],
  ] as const) {
    const [f, rows, report] = GRADED[0]![1],
      m = await material(f, rows, to(report));
    is(`${n}: no running share`, !m.tables[0]!.cols.some((q) => q.work?.runs), report);
  }

  /* Which average: the one the write-up's numbers are. */
  const skewed = (
    seed: number,
    name: string,
    a: string,
    b: string,
    middle: (v: number[]) => number,
    dp: number,
    words = "",
  ): [string, Cells, string] => {
    const r = chance(seed),
      rows: Cells = [["Group", "Step", name]];
    for (let i = 0; i < 80; i++)
      rows.push([i % 2 ? a : b, 1 + ((i >> 1) % 4), Math.round(10 * (5 + (i % 2 ? 8 : 3) * r() ** 3 * 4 + ((i >> 1) % 4))) / 10]);
    const of = (g: string, s: number) =>
      middle(
        rows
          .slice(1)
          .filter((q) => q[0] === g && q[1] === s)
          .map((q) => Number(q[2])),
      ).toFixed(dp);
    return [
      `${name.toLowerCase().replace(/\W+/g, "-")}.csv`,
      rows,
      `# ${name}\n\nTwo groups were followed over four steps.${words} At step 1, ${a} stood at ${of(a, 1)} and ${b} at ${of(b, 1)}. By step 4 it was ${of(a, 4)} for ${a} and ${of(b, 4)} for ${b}.\n`,
    ];
  };
  for (const [seed, name, a, b, kind] of [
    [5, "Queue time (min)", "Card", "Cash", "mean"],
    [7, "Pages read", "Paper", "Screen", "median"],
    [13, "Grip (kg)", "Climbers", "Rowers", "mean"],
    [17, "Noise (dB)", "Road", "Park", "median"],
  ] as const) {
    const m = await material(...skewed(seed, name, a, b, kind === "mean" ? mean : median, 2)),
      t = m.tables[0]!,
      y = t.cols.find((c) => c.name.startsWith(name.split(" ")[0]!))!;
    is(
      `${name}: joins the ${kind}s`,
      centreSaid(t, y, [col(t, "Step"), col(t, "Group")], m.said, m.sentences) === kind,
      String(centreSaid(t, y, [col(t, "Step"), col(t, "Group")], m.said, m.sentences)),
    );
  }
  // Numbers that are neither, no numbers at all, a word alone for the mean, and rows that give both the same.
  {
    const [f, rows, report] = skewed(5, "Queue time (min)", "Card", "Cash", mean, 2),
      say = async (r: string, cells = rows) => {
        const m = await material(f, cells, r),
          t = m.tables[0]!;
        return centreSaid(t, t.cols.find((c) => c.name.startsWith("Queue"))!, [col(t, "Step"), col(t, "Group")], m.said, m.sentences);
      };
    is("numbers that are neither settle nothing", (await say("# Queues\n\nAt step 1 card stood at 91.44 and cash at 87.31.\n")) === null);
    is("no numbers and no words settle nothing", (await say("# Queues\n\nCard was slower than cash.\n")) === null);
    is("the word mean alone leaves the graph as it was", (await say("# Queues\n\nMean queue times were compared.\n")) === null);
    const flat = rows.map((q, i) => (i ? [q[0]!, q[1]!, 5] : q));
    is("rows that give both the same settle nothing", (await say("# Queues\n\nAt step 1 card stood at 5.00 and cash at 5.00.\n", flat)) === null);
    is("the write-up's own numbers go before its word", (await say(`${report}\nThe median was looked at too.\n`)) === "mean");
  }

  /* A number that names its row, or says where it stands, is never what was measured. */
  const table = async (rows: Cells) => (await material("log.csv", rows, "# Log\n\nReadings were taken in turn.\n")).tables[0]!,
    r1 = chance(23),
    many = (head: string[], row: (i: number) => (string | number)[]): Cells => [head, ...Array.from({ length: 40 }, (_, i) => row(i))];
  for (const [n, rows, c] of [
    ["a test's id", many(["Test ID", "Load (N)"], (i) => [i + 1, Math.round(r1() * 900)]), "Test ID"],
    ["a site's number", many(["Site no", "Moss cover (%)"], (i) => [1 + (i % 8), Math.round(r1() * 100)]), "Site no"],
    ["an order's number", many(["order_id", "Weight (g)"], (i) => [3100 + i, Math.round(r1() * 900)]), "order_id"],
    ["a plot's number", many(["Plot number", "Yield (kg)"], (i) => [1 + i, Math.round(r1() * 90) / 10]), "Plot number"],
  ] as [string, Cells, string][]) {
    const t = await table(rows),
      q = t.cols.find((x) => x.name.toLowerCase().startsWith(c.toLowerCase().slice(0, 4)));
    is(`${n} names its row`, !!q && (!q.num || namesRow(t, q)), `${q?.name} ${q?.type}`);
  }
  for (const [n, rows, c] of [
    [
      "a week beside its date",
      many(["Date", "Week", "Litter (kg)"], (i) => [
        new Date(Date.UTC(2025, 0, 6 + i)).toISOString().slice(0, 10),
        1 + Math.floor(i / 7),
        Math.round(r1() * 90),
      ]),
      "Week",
    ],
    [
      "a round every player has",
      many(["Player", "Round", "Points"], (i) => [`P${1 + Math.floor(i / 5)}`, 1 + (i % 5), Math.round(r1() * 90)]),
      "Round",
    ],
  ] as [string, Cells, string][]) {
    const t = await table(rows),
      q = col(t, c);
    is(`${n} says where the row stands`, !q.num || placesRow(t, q), `${q.name} ${q.type}`);
  }
  for (const [n, rows, c] of [
    ["weeks spent waiting", many(["Clinic", "Weeks"], (i) => [i % 2 ? "Elm" : "Oak", 1 + Math.floor(r1() * 9)]), "Weeks"],
    ["cycles to failure", many(["Steel", "Cycles"], (i) => [i % 2 ? "Plain" : "Notched", 100 + Math.round(r1() * 900)]), "Cycles"],
    ["how many sites", many(["Town", "Number of sites"], (i) => [i % 2 ? "Elm" : "Oak", 1 + Math.floor(r1() * 9)]), "Number of sites"],
    ["an age", many(["Person", "Age"], (i) => [`P${i}`, 18 + Math.floor(r1() * 50)]), "Age"],
  ] as [string, Cells, string][]) {
    const t = await table(rows),
      q = t.cols.find((x) => x.name.startsWith(c.slice(0, 5)))!;
    is(`${n} is a measure`, !!q && !namesRow(t, q) && !placesRow(t, q), q?.name);
  }

  /* A heading that is only a unit is what the write-up sets in it. */
  const said = (text: string) => [{ text, low: text.toLowerCase() }] as never;
  for (const [h, text, want] of [
    ["rpm", "The mill was run at fan speeds from 300 to 900 rpm.", "fan speed, rpm"],
    ["kPa", "We tried four tyre pressures of 180, 200, 220 and 240 kPa on each bike.", "tyre pressure, kPa"],
    ["mA", "Each cell was charged with a current of 50 mA.", "current, mA"],
    ["psi", "Bars were cast at mould pressures between 20 and 90 psi.", "mould pressure, psi"],
  ] as const)
    is(`${h} is ${want}`, spell(h, said(text)) === want, spell(h, said(text)));
  for (const [h, text] of [
    ["rpm", "The flask was stirred at 200 rpm."],
    ["kPa", "Pressure was logged by hand."],
    ["Site", "Two sites from 1 to 4 were seen."],
    ["mA", "The current rose, and the lamp failed after 50 mA had been reached."],
  ] as const)
    is(`${h} keeps its heading: ${text}`, !/,/.test(spell(h, said(text))), spell(h, said(text)));

  /* "The fed plants grew while the others shrank": each half against its own line. */
  const two = async (a: string, b: string, up: number, down: number) => {
      const r = chance(31),
        rows: Cells = [["Group", "Week", "Height (cm)"]];
      for (let i = 0; i < 80; i++)
        rows.push([i % 2 ? a : b, 1 + ((i >> 1) % 5), Math.round(10 * (20 + (i % 2 ? up : down) * ((i >> 1) % 5) + r())) / 10]);
      return material("h.csv", rows, "# Heights\n\nHeights were read each week.\n");
    },
    holdTo = async (a: string, b: string, up: number, down: number, s: string) => {
      const m = await two(a, b, up, down),
        t = m.tables[0]!,
        v = {
          table: t.id,
          form: "time",
          x: "Week",
          y: [t.cols.find((c) => c.name.startsWith("Height"))!.name],
          by: "Group",
          only: [],
          score: 0,
        } as View;
      return parted(
        t,
        v,
        s,
        moves(s),
        (p) => {
          const hit = [a, b].filter((l) => p.toLowerCase().includes(l.toLowerCase()));
          return hit.length === 1 ? hit[0]! : null;
        },
        m.said,
        m.sentences,
      );
    };
  for (const [a, b, s] of [
    ["Fed", "Unfed", "Fed plants rose while unfed ones fell"],
    ["Shade", "Sun", "Heights went up in shade but fell in sun"],
    ["COV", "NOCOV", "Covering kept heights up while they fell without it"],
    ["Peat", "Sand", "Peat went up, and the others went down"],
  ] as const)
    is(`"${s}" stands`, (await holdTo(a, b, 2, -2, s)) === true, String(await holdTo(a, b, 2, -2, s)));
  for (const [a, b, u, d, s] of [
    ["Fed", "Unfed", -2, 2, "Fed plants rose while unfed ones fell"],
    ["Shade", "Sun", 2, 2, "Heights went up in shade but fell in sun"],
    ["COV", "NOCOV", -1, -2, "Covering kept heights up while they fell without it"],
  ] as const)
    is(`"${s}" gives way over ${u} and ${d}`, typeof (await holdTo(a, b, u, d, s)) === "string", String(await holdTo(a, b, u, d, s)));
  is("a sentence that names neither line settles nothing", (await holdTo("Peat", "Sand", 2, -2, "Some rose while others fell")) === undefined);
});
