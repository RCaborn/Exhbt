import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";
import "../lib/graphs/asked-paper";
import "../lib/graphs/graph5";

/** Round 32: a line's name on a phone, a day said once, a reading left out on purpose, two columns of one name, and a column that code made. Every project here is made up. */
test("round 32: a line's name on a phone, a day said once, a reading left out on purpose, two columns of one name, and a column that code made", async () => {
  type Got = Awaited<ReturnType<typeof ask>>;
  const texts = (s: string): string => [...s.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, " ")).join(" | "),
    drawn = (r: Got, w: number): string => (r.g ? texts(figure(r.g, [w], { id: "t" }).drawings[0]!.svg) : `refused: ${r.cant ?? ""}`),
    whole = (r: Got): string =>
      r.g
        ? figure(r.g, [720], { id: "t" })
            .html.replace(/<svg[\s\S]*?<\/svg>/g, " ")
            .replace(/<[^>]+>/g, " ")
        : `refused: ${r.cant ?? ""}`;

  /* Two towns' rents, year by year, with a bridge that opened in between. "rent_m2" stands beside "rent". */
  const rents: string[][] = [["date", "town", "rent", "size_m2", "rent_m2"]];
  for (let y = 2018; y <= 2023; y++)
    for (let k = 0; k < 6; k++)
      for (const [town, base] of [
        ["Harle", 9],
        ["Penwick", 8.6],
      ] as const) {
        const size = 50 + 3 * k,
          rate = base + (y - 2018) * 0.7 + (k % 3) * 0.1;
        rents.push([
          `${y}-0${k + 2}-11`,
          town,
          String(Math.round(size * rate)),
          k === 5 && y === 2020 ? "" : String(size),
          k === 5 && y === 2020 ? "" : rate.toFixed(2),
        ]);
      }
  const TEXT = `# Did the bridge raise rents in Harle?

The bridge between Harle and the city opened on 14 June 2021. Penwick has no bridge. We compared the rent per square metre of ${rents.length - 1} lettings from 2018 to 2023. Two homes in 2020 have no size, so their rent per square metre isn't known. Rents rose together in both towns, before and after the opening.
`,
    m = await withFile("rents.csv", rents, TEXT),
    LINES = {
      kind: "lines" as const,
      title: "Harle's rents rose no faster than Penwick's after the bridge opened",
      finding: "Harle's rents rose no faster than Penwick's after the bridge opened",
      measure: "Mean rent per square metre, £ a month",
      file: { table: "rents.csv", y: "rent_m2", x: "date", by: "town", how: "average" as const, step: "year" },
      acrossName: "Year",
      limit: { low: "2021-06-14", high: "2021-06-14", name: "Bridge opens June 2021", on: "across" as const },
    },
    lines = await ask(m, LINES);
  is("drawn", !!lines.g, lines.cant ?? "");
  for (const w of [720, 340, 312]) {
    const t = drawn(lines, w).replace(/ \| /g, " ");
    is(
      `the upright line has its name at ${w}`,
      /Bridge opens June 2021/.test(t) ||
        /The upright line: Bridge opens June 2021/.test(lines.g ? figure(lines.g, [w], { id: "t" }).drawings.at(-1)!.said.join(" ") : ""),
      t,
    );
    is(`its month is said once, and not cut short, at ${w}`, !/14 June 2021/.test(t) && !/\u2026/.test(t), t);
  }
  const named = await ask(m, { ...LINES, limit: { ...LINES.limit, name: "Bridge opens" } });
  is("a name without a month gets the day", /Bridge opens, 14 June 2021/.test(drawn(named, 720).replace(/ \| /g, " ")), drawn(named, 720));
  is(
    "rows without a size are told by the heading of the file",
    /nothing under \u201crent_m\u00b2\u201d|nothing under \u201crent_m2\u201d/.test(whole(lines)) &&
      !/nothing under \u201crent\u201d/i.test(whole(lines)),
    whole(lines).slice(-700),
  );

  /* A titre that the write-up throws away stands in the file. */
  const titres = [
      ["day", "place", "titre 1", "titre 2", "titre 3"],
      ["0", "fridge", "12.4", "12.5", "12.3"],
      ["2", "fridge", "12.0", "12.1", "12.1"],
      ["4", "fridge", "11.6", "11.7", "11.6"],
      ["0", "shelf", "12.4", "12.4", "12.5"],
      ["2", "shelf", "13.9", "11.8", "11.7"],
      ["4", "shelf", "10.9", "10.8", "10.8"],
    ],
    juice = {
      kind: "lines" as const,
      title: "Juice on the shelf lost more vitamin C",
      finding: "Juice on the shelf lost more vitamin C",
      measure: "Titre, cm³",
      file: {
        table: "titres.csv",
        y: ["titre 1", "titre 2", "titre 3"],
        x: "day",
        by: "place",
        how: "average" as const,
        leaveOut: [{ column: "titre 1", values: ["13.9"] }],
      },
      acrossName: "Day",
    },
    vitamin =
      "# Vitamin C in juice\n\nWe titrated juice from the fridge and from the shelf on days 0, 2 and 4, three times each. The first titre on day 2 from the shelf overshot, and we left it out.\n",
    over = await ask(await withFile("titres.csv", titres, vitamin), juice);
  is(
    "a reading left out on purpose isn't missing from the file",
    !!over.g && !/has no number for/.test(whole(over)) && /Left out/.test(whole(over)),
    whole(over).slice(-600),
  );
  const blank = await ask(
    await withFile(
      "titres.csv",
      titres.map((r) => r.map((c) => (c === "13.9" ? "" : c))),
      vitamin,
    ),
    { ...juice, file: { ...juice.file, leaveOut: [] } },
  );
  is("a blank one is", !!blank.g && /has no number for 1 of the 18 readings/.test(whole(blank)), whole(blank).slice(-600));

  /* Before and after the day itself: the card offers the two sides of a date as a column, and they can be asked for. */
  const sides = (await import("../lib/graphs/asked-paper")).askedPaper(
      (
        await (
          await import("../lib/graphs/graph5")
        ).planOf([
          { name: "report.md", bytes: new TextEncoder().encode(TEXT) },
          { name: "rents.csv", bytes: new TextEncoder().encode(rents.map((r) => r.join(",")).join("\n")) },
        ])
      ).paper.m,
    ),
    made = /"?([\w ]*side)"?[^\n]*before 14 Jun/i.exec(sides)?.[1]?.trim();
  is("the card offers the two sides of the day as a column", !!made, sides.slice(-900));
  if (made) {
    const pairs = await ask(m, {
      ...LINES,
      kind: "pairs",
      title: "Rents rose in both towns after the bridge opened",
      finding: "Rents rose in both towns after the bridge opened",
      file: { ...LINES.file, x: made, step: "" },
      acrossName: "",
      limit: undefined,
    });
    is("a column that code made can be drawn", !!pairs.g && /Harle/.test(drawn(pairs, 720)), pairs.cant ?? drawn(pairs, 720));
  }
});
