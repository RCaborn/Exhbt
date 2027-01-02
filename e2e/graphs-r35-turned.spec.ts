import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { read } from "../lib/graphs/forms/all";
import { marksOf, names, steps } from "../components/graphs/draw/asked/marks";
import { inSteps } from "../lib/graphs/in-time";
import { inOwnUnit } from "../lib/graphs/asked-axes";
import { readAll } from "../lib/graphs/read-all";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 35: several things asked before and after, or with the old and the new, are all rows of one picture; what a reading behind an average is called; notes about one
 * reading; names that go by letters. Every project here is made up.
 */
test("r35-turned", async () => {
  type Got = ReturnType<typeof ask>;
  const said = (r: Got): string => (r.g ? r.words : `refused: ${r.cant}`),
    rowsOf = (r: Got): string => (r.g ? names(read(r.g)).join(" | ") : `refused: ${r.cant}`),
    sidesOf = (r: Got): string => (r.g ? steps(read(r.g)).join(" | ") : ""),
    at = (r: Got, row: string, side: string): number | null => {
      if (!r.g) return null;
      const g = read(r.g),
        m = marksOf(g).find((q) => names(g)[q.row] === row && steps(g)[q.at ?? -1] === side);
      return m?.v === undefined || m.v === null ? null : Math.round(m.v * 10) / 10;
    };

  /* Five checks on a school kitchen's fridges, in two rounds, with a column for each check. */
  const checks: string[][] = [["fridge", "round", "K1", "K2", "K3", "K4", "K5"]];
  for (let i = 0; i < 40; i++)
    checks.push([
      `F${i + 1}`,
      i < 20 ? "before" : "after",
      i % 20 < (i < 20 ? 8 : 15) ? "1" : "0",
      i % 20 < (i < 20 ? 18 : 17) ? "1" : "0",
      i % 20 < (i < 20 ? 6 : 12) ? "1" : "0",
      i % 20 < (i < 20 ? 14 : 10) ? "1" : "0",
      i % 20 < (i < 20 ? 11 : 19) ? "1" : "0",
    ]);
  const FRIDGES =
      "# Fridge checks in school kitchens\n\nI audited 20 fridges before the new log sheet and 20 after it, with five checks: temperature logged, door closed, food dated, raw food at the bottom, and thermometer present. Figure 1 shows the five checks before and after.",
    fridges = await withFile("fridges.csv", checks, FRIDGES),
    CALLED = [
      { value: "K1", name: "Temperature logged" },
      { value: "K2", name: "Door closed" },
      { value: "K3", name: "Food dated" },
      { value: "K4", name: "Raw food at the bottom" },
      { value: "K5", name: "Thermometer present" },
      { value: "before", name: "Before" },
      { value: "after", name: "After" },
    ],
    FIVE = {
      kind: "pairs" as const,
      title: "Temperatures were logged for 75% of fridges, up from 40%",
      finding: "Temperatures were logged for 75% of fridges after the new sheet, up from 40%.",
      measure: "Share of fridges that passed each check, %",
      file: {
        table: "fridges.csv",
        y: ["K1", "K2", "K3", "K4", "K5"],
        by: "round",
        how: "share" as const,
        times: "100",
        values: ["1"],
        called: CALLED,
      },
      strong: ["Temperature logged"],
      oneIs: "check",
    },
    five = ask(fridges, FIVE);
  is(
    "all five checks are rows",
    rowsOf(five).split(" | ").length === 5 && CALLED.slice(0, 5).every((c) => rowsOf(five).includes(c.name)),
    rowsOf(five),
  );
  is("before and after stand side by side", sidesOf(five) === "Before | After", sidesOf(five));
  is(
    "each with its own share",
    at(five, "Temperature logged", "After") === 75 && at(five, "Raw food at the bottom", "After") === 50,
    `${at(five, "Temperature logged", "After")}`,
  );
  is("the two that went down are there too", at(five, "Door closed", "Before") === 90 && at(five, "Door closed", "After") === 85);
  is(
    "three of five got better, and the title may say so",
    !!ask(fridges, { ...FIVE, title: "Three of the five checks rose after the new sheet" }).g,
    ask(fridges, { ...FIVE, title: "Three of the five checks rose after the new sheet" }).cant,
  );
  is("four of five is false", !ask(fridges, { ...FIVE, title: "Four of the five checks rose after the new sheet" }).g);
  is("in x instead of by it is the same picture", rowsOf(ask(fridges, { ...FIVE, file: { ...FIVE.file, by: "", x: "round" } })) === rowsOf(five));

  /* The other way about: the columns are the steps, and each group is a row that runs along them. */
  const jumps: string[][] = [["athlete", "team", "before_cm", "after_cm"]];
  for (let i = 0; i < 24; i++)
    jumps.push([`A${i + 1}`, ["Rowers", "Netball", "Hockey"][i % 3]!, String(30 + (i % 7)), String(33 + (i % 7) + (i % 3))]);
  const teams = ask(
    await withFile(
      "jumps.csv",
      jumps,
      "# Jump height\n\nEight rowers, eight netball players and eight hockey players jumped before and after six weeks of training.",
    ),
    {
      kind: "pairs",
      title: "All three teams jumped higher after six weeks of training",
      finding: "All three teams jumped higher after training.",
      measure: "Average jump height, cm",
      file: {
        table: "jumps.csv",
        y: ["before_cm", "after_cm"],
        by: "team",
        how: "average",
        called: [
          { value: "before_cm", name: "Before" },
          { value: "after_cm", name: "After" },
        ],
      },
      oneIs: "team",
    },
  );
  is("the teams stay the rows", /Rowers/.test(rowsOf(teams)) && rowsOf(teams).split(" | ").length === 3, rowsOf(teams));
  is("and before and after its two numbers", sidesOf(teams) === "Before | After", sidesOf(teams));

  /* A list that says what each column is. */
  const book = await readAll([
    {
      name: "ward.csv",
      bytes: new TextEncoder().encode(
        [
          "chart,period,C1,C2,C3",
          ...Array.from({ length: 30 }, (_, i) => `W${i + 1},${i < 15 ? "Before" : "After"},${i % 2},${i % 3 ? 1 : 0},${i % 5 ? 1 : 0}`),
        ].join("\n"),
      ),
    },
    {
      name: "key.csv",
      bytes: new TextEncoder().encode("Code,Criterion,Standard\nC1,Name on chart,100%\nC2,Date recorded,100%\nC3,Running total kept,100%"),
    },
    { name: "report.md", bytes: new TextEncoder().encode("# Ward charts\n\nI audited 15 charts before and 15 after against three criteria.") },
  ]);
  is(
    "each column is called what the list calls it",
    (book.tables[0]!.cols.find((c) => c.name === "C1")?.say ?? "") === "Name on chart" &&
      (book.tables[0]!.cols.find((c) => c.name === "C3")?.say ?? "") === "Running total kept",
    JSON.stringify(book.tables[0]!.cols.map((c) => [c.name, c.say])),
  );

  /* What a reading behind an average is called. */
  const rulings: string[][] = [["ref", "town", "came", "award_pct"]];
  for (let i = 0; i < 36; i++) rulings.push([`R${i + 1}`, ["Harle", "Penwick"][i % 2]!, i % 3 ? "yes" : "no", String(50 + ((i * 7) % 31))]);
  const court = await withFile(
      "rulings.csv",
      rulings,
      "# What tribunals award\n\nI read 36 tribunal decisions and noted the award as a share of the most that could be claimed.",
    ),
    award = (rowIs: string): string =>
      said(
        ask(court, {
          kind: "dots",
          title: "Awards were about the same whether the landlord came or not",
          finding: "Awards were about the same.",
          measure: "Award, % of the most that could be claimed, median",
          file: {
            table: "rulings.csv",
            y: "award_pct",
            x: "came",
            how: "median",
            called: [
              { value: "yes", name: "Landlord came" },
              { value: "no", name: "Landlord absent" },
            ],
            rowIs,
          },
          oneIs: "group",
        }),
      );
  is("the plan's own word stands", /are the 12 to 24 decisions behind each median/.test(award("decision")), award("decision").slice(0, 300));
  is("with one before it", /12 to 24 tribunal decisions behind/.test(award("one tribunal decision")), award("one tribunal decision").slice(0, 300));
  is("a word the project never uses doesn't", /12 to 24 readings behind/.test(award("patient")), award("patient").slice(0, 300));
  is("nor a word for any row at all", /12 to 24 readings behind/.test(award("row")), award("row").slice(0, 300));
  is("nor a plural", /12 to 24 readings behind/.test(award("decisions")), award("decisions").slice(0, 300));
  const runs: string[][] = [["pupil", "week", "minutes"]];
  for (let i = 0; i < 48; i++) runs.push([`P${(i % 12) + 1}`, String(Math.floor(i / 12) + 1), String(10 + ((i * 5) % 9))]);
  const club = await withFile("runs.csv", runs, "# A running club\n\nTwelve pupils each ran a mile in four weeks."),
    lap = (x: string, title: string): string =>
      said(
        ask(club, {
          kind: x ? "lines" : "dots",
          title,
          finding: title,
          measure: "Average time for a mile, minutes",
          file: { table: "runs.csv", y: "minutes", x: x || "pupil", how: "average", rowIs: "pupil" },
          acrossName: x ? "Week" : "",
          oneIs: "week",
        }),
      );
  is(
    "twelve pupils stand behind each week",
    /12 pupils behind each average/.test(lap("week", "A mile took the club about as long each week")),
    lap("week", "A mile took the club about as long each week").slice(0, 300),
  );
  is(
    "four runs of one pupil are not four pupils",
    !/pupils behind each/.test(lap("", "Some pupils ran the mile faster than others")),
    lap("", "Some pupils ran the mile faster than others").slice(0, 300),
  );

  /* Shares: what each thin line is, and one kind of line in every row. */
  const calls = (n: number): string[][] => [
      ["caller", "line", "answered"],
      ...Array.from({ length: n }, (_, i) => [`Q${i + 1}`, i % 3 ? "Day" : "Night", (i * 7) % 10 < (i % 3 ? 7 : 4) ? "yes" : "no"]),
    ],
    share = async (n: number): Promise<Got> =>
      ask(await withFile("calls.csv", calls(n), `# Calls to a helpline\n\nI rang the helpline ${n} times by day and by night and noted each call.`), {
        kind: "shares",
        title: "The day line answered more often than the night line",
        finding: "The day line answered more often.",
        measure: "Share of calls answered, %",
        file: { table: "calls.csv", y: "answered", x: "line", how: "share", values: ["yes"], rowIs: "call" },
        strong: ["Day"],
        oneIs: "line",
      }),
    few = await share(60),
    many = await share(180);
  is("each thin line is one call", /Each thin line is one call; the coloured ones make up the share/.test(said(few)), said(few).slice(0, 300));
  is("with more than a hundred in one row each line is 1% in both", /Each thin line is 1%/.test(said(many)), said(many).slice(0, 300));
  if (many.g) {
    const svg = figure(many.g, [720], { id: "t" }).drawings[0]!.svg,
      // The upright strokes of a row, by where they stand: its share and the rest of it.
      rows = new Map<string, Set<string>>();
    for (const q of svg.matchAll(/<path[^>]* d="((?:M[\d.]+ [\d.]+V[\d.]+)+)"/g))
      for (const t of q[1]!.matchAll(/M([\d.]+) ([\d.]+)V/g)) rows.set(t[2]!, (rows.get(t[2]!) ?? new Set()).add(t[1]!));
    const each = [...rows.values()].map((r) => r.size);
    is("a hundred lines in each row, whatever its size", each.length === 2 && each.every((n) => n === 100), each.join(", "));
  }

  /* A note about one reading behind an average. */
  const taps: string[][] = [["tap", "minute", "litres"]];
  for (const [tap, base] of [
    ["Kitchen", 40],
    ["Garden", 70],
  ] as const)
    for (const minute of [2, 4, 6, 8])
      for (const go of [0, 1, 2]) taps.push([tap, String(minute), String(tap === "Garden" && minute === 6 && go === 1 ? 160 : base - minute + go)]);
  const TAPS = (more: string): string => `# How fast two taps run\n\nI measured the flow of two taps three times at each of four minutes.${more}`,
    TAP = {
      kind: "lines" as const,
      title: "The garden tap ran faster than the kitchen tap throughout",
      finding: "The garden tap ran faster than the kitchen tap.",
      measure: "Average flow, litres an hour",
      file: { table: "taps.csv", y: "litres", x: "minute", by: "tap", how: "average" as const },
      acrossName: "Minutes since opening",
      oneIs: "tap",
    },
    LEFT = " One garden reading at 6 minutes was far higher than the rest. The hose had slipped off, so I left it out.",
    left = await withFile("taps.csv", taps, TAPS(LEFT)),
    kept = await withFile("taps.csv", taps, TAPS(" One garden reading at 6 minutes was far higher than the rest.")),
    six = (r: Got): number | null => {
      if (!r.g) return null;
      const g = read(r.g),
        m = marksOf(g).find((q) => names(g)[q.row] === "Garden" && q.at === 6);
      return m?.v === undefined || m.v === null ? null : Math.round(m.v * 10) / 10;
    },
    slipped = ask(left, { ...TAP, note: { text: "Hose slipped; reading left out", on: "Garden", at: "6" } });
  is("a reading that note and write-up both leave out is out of the average", six(slipped) === 65, String(six(slipped)));
  is(
    "and that is told",
    /One reading left out: 160\./.test(said(slipped)) && /Left out as the write-up says: 160 \(Garden, 6\)/.test(said(slipped)),
    said(slipped).slice(-500),
  );
  is("without the note it stays in", six(ask(left, TAP)) === 96.7, String(six(ask(left, TAP))));
  is(
    "and so it does where the write-up leaves nothing out",
    six(ask(kept, { ...TAP, note: { text: "Hose slipped; reading left out", on: "Garden", at: "6" } })) === 96.7,
  );
  const high = ask(kept, { ...TAP, note: { text: "One reading far higher; still in the mean", on: "Garden", at: "6" } });
  is(
    "a note about one reading points at that reading",
    typeof high.g?.recipe.set?.noteReading === "number",
    JSON.stringify(high.g?.recipe.set ?? high.cant).slice(0, 300),
  );
  const dull = ask(kept, { ...TAP, note: { text: "One visitor slipped here; kept in", on: "Kitchen", at: "4" } });
  is("where no reading stands out, the note points at no average", !!dull.g && !dull.g.recipe.note, JSON.stringify(dull.g?.recipe.note ?? dull.cant));
  const gap = ask(kept, { ...TAP, note: { text: "One reading missed, average of two", on: "Kitchen", at: "4" } });
  is("a note on a missing reading stays at its average", !!gap.g?.recipe.note, JSON.stringify(gap.g?.recipe.set ?? gap.cant).slice(0, 300));

  /* Names by letter, and a unit said once. */
  is("Mix A, Mix B, Mix C", inSteps(["Mix C", "Mix A", "Mix B"])?.join() === "1,2,0");
  is("A, B, C and D", inSteps(["B", "A", "D", "C"])?.join() === "1,0,3,2");
  is("no order in Vitamin D, K and A", inSteps(["Vitamin D", "Vitamin K", "Vitamin A"]) === null);
  is("nor in Mix A and Paste B", inSteps(["Mix A", "Paste B"]) === null);
  is("kg N/ha is kg/ha", inOwnUnit("Nitrogen rate, kg N/ha", "kg/ha") === "Nitrogen rate, kg N/ha", inOwnUnit("Nitrogen rate, kg N/ha", "kg/ha"));
  is("a scale without its unit gets it", inOwnUnit("Nitrogen rate", "kg/ha") === "Nitrogen rate, kg/ha", inOwnUnit("Nitrogen rate", "kg/ha"));
});
