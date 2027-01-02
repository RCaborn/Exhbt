import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { onlyNames } from "../lib/graphs/forms/one-mark";
import { onlyNamesSized, rightlyCounted, wrongMark } from "../lib/graphs/mark-noun";
import { codedPeople } from "../lib/graphs/person";
import { readAll } from "../lib/graphs/read-all";
import { ofSerial } from "../lib/graphs/serial";
import { csv } from "./fixtures/graphs/cases/book";
import { go, type Row } from "./fixtures/graphs/cases/r14-g-kit";
import { is } from "./graphs";

/** What a mark is called is counted; a person's code is nobody's name; a number that only names is no amount. */
test("what a mark is called is counted; a person's code is nobody's name; a number that only names is no amount", async () => {
  // Sixty answers from twelve people, five each.
  const answers = (who: string, what: string): Row[] => [
    [who, "Round", what],
    ...Array.from(
      { length: 60 },
      (_, i): Row => [`${who} ${String.fromCharCode(65 + (i % 12))}`, `Round ${1 + Math.floor(i / 12)}`, 20 + ((i * 37) % 23) + (i % 12)],
    ),
  ];
  for (const [who, many, what] of [
    ["Singer", "singers", "Range (semitones)"],
    ["Tree", "trees", "Ring width (mm)"],
    ["Shop", "shops", "Queue (people)"],
    ["Violin", "violins", "Loudness (dB)"],
  ] as const) {
    const m = await readAll([csv("data.csv", answers(who, what))]),
      t = m.tables[0]!,
      v = t.cols.at(-1)!,
      g = {
        recipe: {
          v: 1,
          table: t.id,
          title: "It varied",
          minis: [],
          facts: [],
          stated: [],
          from: { kind: "file", file: "data.csv" },
          origin: "ai",
          misses: [],
          form: "marks",
          y: [v.name],
          names: { row: who.toLowerCase(), rows: many, [v.name]: what },
        },
        data: { rows: 60, cols: [{ name: v.name, type: "number", dp: 0, v: [...v.num!] }] },
      } as never;
    const w = wrongMark(g, m, "I took 60 readings.");
    is(`60 marks are not ${many}`, w?.rows === "readings", JSON.stringify(w));
    const html = figure(rightlyCounted(g, m, "I took 60 readings."), [720]).html;
    is(`and it says so: ${many}`, !new RegExp(`60 ${many}, one`).test(html) && /60 readings/.test(html));
    const one = await readAll([
      csv("data.csv", [
        [who, what],
        ...answers(who, what)
          .slice(1, 13)
          .map((r): Row => [r[0]!, r[2]!]),
      ]),
    ]);
    is(
      `12 marks are ${many}`,
      wrongMark(
        { ...(g as object), data: { rows: 12, cols: [{ name: v.name, type: "number", dp: 0, v: [...one.tables[0]!.cols.at(-1)!.num!] }] } } as never,
        one,
        "",
      ) === null,
    );
  }

  // Seventeen bridges by year in a file that calls them by name: nothing in it says that a mark is anything but a bridge.
  {
    const heads: Row = ["Name", "Opened", "Rail or road"],
      rows = Array.from(
        { length: 17 },
        (_, i): Row => [`${["Upper", "Old", "Market", "Quay"][i % 4]} crossing ${i + 1}`, 1890 + i * 7, i % 3 ? "Rail" : "Road"],
      ),
      m = await readAll([csv("data.csv", [heads, ...rows])]),
      g = {
        recipe: {
          v: 1,
          table: m.tables[0]!.id,
          title: "Rail came first",
          minis: [],
          facts: [],
          stated: [],
          from: { kind: "file", file: "data.csv" },
          origin: "ai",
          misses: [],
          form: "marks",
          y: ["Opened"],
          names: { row: "bridge", rows: "bridges", Opened: "Year opened" },
        },
        data: { rows: 17, cols: [{ name: "Opened", type: "number", dp: 0, v: rows.map((r) => r[1] as number) }] },
      } as never;
    is("bridges stay bridges", wrongMark(g, m, "") === null && /17 bridges/.test(figure(g, [720]).html));
  }

  is("players by code", codedPeople(["P01", "P02", "P14"], "player"));
  is("pupils by number", codedPeople(["Pupil 1", "Pupil 2"], "pupil"));
  is("runners by letter and number", codedPeople(["R7", "R12"], "runner"));
  is("volunteers", codedPeople(["V1", "V2", "V3"], "volunteer"));
  is("rivers keep their codes", !codedPeople(["R1", "R2"], "site"));
  is("people keep their names", !codedPeople(["Ann", "Bo"], "person"));
  is("one real name is enough", !codedPeople(["P1", "Bo"], "person"));
  is("a road is no person", !codedPeople(["A30", "A303"], "road"));
  is("a school year is no person", !codedPeople(["Year 7", "Year 8"], "year group"));

  const pairs = await go(
    {
      title: "Breath-hold times went up after the course",
      kind: "pairs",
      measure: "Breath hold, s",
      across: ["Before", "After"],
      rows: [
        ["D01", 41, 58],
        ["D02", 63, 71],
        ["D03", 38, 52],
        ["D04", 55, 69],
        ["D05", 47, 49],
      ],
      rowIs: "diver",
    },
    {
      say: "Five divers held their breath before and after the course.",
      csv: [
        ["Diver", "Before", "After"],
        ["D01", 41, 58],
        ["D02", 63, 71],
        ["D03", 38, 52],
        ["D04", 55, 69],
        ["D05", 47, 49],
      ],
    },
  );
  const seen = pairs.g
    ? figure(pairs.g, [340, 720])
        .html.replace(/<table[\s\S]*?<\/table>/g, "")
        .replace(/<[^>]+>/g, " ")
    : "D01";
  is("no code on the pairs", !/\bD0\d\b/.test(seen), /.{20}\bD0\d\b.{20}/.exec(seen)?.[0]);
  is("it says what a line is", /5 divers, one (?:thin )?line each/.test(seen));

  const t = (
      await readAll([
        csv("m.csv", [
          ["Heat", "Shirt no", "Match", "Laps", "Match rating"],
          ...Array.from({ length: 12 }, (_, i): Row => [1 + Math.floor(i / 3), 3 + ((i * 5) % 17), 1 + Math.floor(i / 2), 20 + (i % 5), 3 + (i % 7)]),
        ]),
      ])
    ).tables[0]!,
    c = (n: string) => t.cols.find((q) => q.name === n)!;
  for (const n of ["Heat", "Shirt no", "Match"]) {
    is(`${n} only names`, onlyNames(t, c(n)));
    is(`${n} is no size on a map or a scale`, ofSerial(t, { form: "places", table: t.id, parts: { size: n }, set: {}, says: "" } as never));
  }
  for (const n of ["Laps", "Match rating"])
    is(`${n} is measured`, !onlyNames(t, c(n)) && !ofSerial(t, { form: "places", table: t.id, parts: { size: n }, set: {}, says: "" } as never));
  is("drawn as an amount, it is refused", onlyNamesSized({ recipe: { table: t.id, y: ["Shirt no"] } } as never, { tables: [t] } as never) !== null);
  is("laps are not", onlyNamesSized({ recipe: { table: t.id, y: ["Laps"] } } as never, { tables: [t] } as never) === null);
  // A reading that is missing is one person's, and the line under the picture doesn't call them by a code nobody can see.
  {
    const { g } = await go(
        {
          title: "Most divers held on for longer after the course",
          kind: "pairs",
          measure: "Breath hold, s",
          across: ["Before", "After"],
          rows: [
            ["D01", 41, 58],
            ["D02", 63, 71],
            ["D03", 38, 52],
            ["D04", 55, 69],
            ["D05", 47, 49],
          ],
          rowIs: "diver",
        },
        {
          say: "Divers held their breath before and after the course.",
          csv: [
            ["Diver", "Before", "After"],
            ["D01", 41, 58],
            ["D02", 63, 71],
            ["D03", 38, 52],
            ["D04", 55, 69],
            ["D05", 47, 49],
            ["D06", 44, ""],
          ],
        },
      ),
      html = g
        ? figure(g, [340, 720])
            .html.replace(/<table[\s\S]*?<\/table>/g, "")
            .replace(/<[^>]+>/g, " ")
        : "D06";
    is("no code in the lines under it", !/D06/.test(html), /.{30}D06.{20}/.exec(html)?.[0]);
  }
});
