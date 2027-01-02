import { test } from "@playwright/test";
import { planOf } from "../lib/graphs/graph5";
import { exported } from "../lib/graphs/exported";
import { is } from "./graphs";

/** What a logger, a lab machine or a program saves as plain text is its data file, and none of it is the write-up. What a person typed stays the write-up, tables and all. */
test("what a logger, a lab machine or a program saves as plain text is its data file, and none of it is the write-up", async () => {
  const bytes = (s: string) => new TextEncoder().encode(s),
    report = `# What I found\n\nThe trap by the hedge caught more moths than the one by the road on every night I ran them, 31 against 12 in all.\n`,
    read = async (name: string, text: string, more: { name: string; text: string }[] = [{ name: "report.md", text: report }]) => {
      const m = (await planOf([...more, { name, text }].map((f) => ({ name: f.name, bytes: bytes(f.text) })))).paper.m;
      return { m, t: m.tables.filter((t) => t.from.file === name && !t.made), wrote: m.wrote ?? m.text };
    },
    heads = (t: { cols: { name: string }[] } | undefined) => t?.cols.map((c) => c.name).join("|") ?? "",
    nums = (t: { cols: { name: string; num?: ArrayLike<number> }[] } | undefined, name: string) => [
      ...Array.from(t?.cols.find((c) => c.name === name)?.num ?? []),
    ],
    hours = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i));

  /* 1. Parted by semicolons, with four lines over the headings that no mark sets apart. */
  const door = await read(
    "door_export.txt",
    [
      "DOOR COUNTER export",
      "site: library, east door",
      "interval: 60 min; hours with nobody aren't written",
      "date;time;people",
      ...hours(12, (i) => `03/02/2026;${String(8 + i).padStart(2, "0")}:00;${4 + ((i * 7) % 11)}`),
    ].join("\n"),
  );
  is(
    "one table with the file's own headings",
    door.t.length === 1 && heads(door.t[0]) === "date|time|people" && door.t[0]!.n === 12,
    heads(door.t[0]),
  );
  is("read as a data file", door.t[0]?.from.kind === "csv");
  is("its rows are no write-up", !/03\/02\/2026/.test(door.wrote) && /31 against 12/.test(door.wrote), door.wrote.slice(0, 200));

  /* 2. Tabs, remarks, and a decimal comma: 7,400 beside 0,98 is seven and a bit. */
  const salt = await read(
    "meter.txt",
    [
      "# hand meter ; one reading a jar",
      "# site: 1 = verge, 2 = field",
      "site\tjar\tsalt (dS/m)\ttemp",
      ...hours(10, (i) => `${1 + (i % 2)}\t${i + 1}\t${i < 5 ? "0,9" + i : "7,40" + (i - 5)}\t9,${i}`),
    ].join("\n"),
  );
  is("tabs and remarks", heads(salt.t[0]).startsWith("site|jar|salt (dS/m)|temp"), heads(salt.t[0]));
  is(
    "a decimal comma holds for the whole file",
    nums(salt.t[0], "salt (dS/m)")[0] === 0.9 && nums(salt.t[0], "salt (dS/m)")[5] === 7.4,
    nums(salt.t[0], "salt (dS/m)").join(),
  );
  is("a remark names the codes", /verge/i.test(JSON.stringify(salt.t[0]?.cols[0])) && /field/i.test(JSON.stringify(salt.t[0]?.cols[0])));
  is("and is no write-up either", !/hand meter/.test(salt.wrote));
  const pop = await read("towns.txt", ["town\tpeople", ...hours(8, (i) => `Town ${i + 1}\t${i + 1},${200 + i}`)].join("\n"));
  is("where every comma parts thousands they stay thousands", nums(pop.t[0], "people")[0] === 1200, nums(pop.t[0], "people").join());

  /* 3. Columns that only blanks keep apart. */
  const wide = await read(
    "energies.txt",
    [
      "# summary pulled from the output files",
      "job            E_elec     G298  nimag",
      ...[
        "water   -76.4199  -76.4045  0",
        "ammonia  -56.4556  -56.4440  0",
        "ts_one  -244.9973  -244.9470  1",
        "ts_two  -321.4158  -321.3671  2   # not a transition state, done again",
        "acid  -245.0419  -245.0123  0",
        "complex  -321.4486 -321.4126 0",
      ],
    ].join("\n"),
  );
  is(
    "one table, also where one blank parts two numbers",
    wide.t.length === 1 && wide.t[0]!.n === 6 && heads(wide.t[0]).startsWith("job|E_elec|G298|nimag"),
    heads(wide.t[0]),
  );
  is(
    "what stands after a row is a column of notes",
    /Note/.test(heads(wide.t[0])) && wide.t[0]!.cols.find((c) => c.name === "Note")!.raw[3] === "not a transition state, done again",
  );
  const rows = await read("fit.txt", ["      height  mass", ...hours(7, (i) => `${i + 1}  ${150 + i}.5  ${50 + i}`)].join("\n"));
  is(
    "row names with no heading of their own",
    rows.t[0]?.n === 7 && nums(rows.t[0], "height")[0] === 150.5 && nums(rows.t[0], "mass")[6] === 56,
    heads(rows.t[0]),
  );
  const stamp = await read("well.txt", ["Timestamp  Depth  Temp", ...hours(9, (i) => `2026-04-1${i} 06:00  2.3${i}  9.${i}`)].join("\n"));
  is(
    "a day and its hour under one heading are one cell",
    stamp.t[0]?.n === 9 && heads(stamp.t[0]).startsWith("Timestamp|Depth|Temp") && nums(stamp.t[0], "Depth")[0] === 2.3,
    heads(stamp.t[0]),
  );
  const bare = await read("labels.txt", hours(8, (i) => `${(i * 8.5).toFixed(6)}\t${(i * 8.5 + 7.2).toFixed(6)}\tpart ${"ABCDEFGH"[i]}`).join("\n"));
  is("no headings at all: the first row is a row", bare.t[0]?.n === 8, `${bare.t[0]?.n} ${heads(bare.t[0])}`);

  /* 4. A machine's remarks that open with a semicolon. */
  const xray = await read(
    "scan.txt",
    ["; export", "; Start: 22,00  Stop: 38,00  Step: 0,01", "; angle\tcounts", ...hours(20, (i) => `${22 + i},0${i % 10}\t${170 + i}`)].join("\n"),
  );
  is(
    "a semicolon in front is a remark where tabs part the cells",
    heads(xray.t[0]).startsWith("angle|counts") && xray.t[0]!.n === 20,
    heads(xray.t[0]),
  );

  /* 5. What a person wrote. */
  const typed = `Moths by the hedge\n\nI ran two traps for six nights in June and counted what each had caught in the morning. The hedge trap did better every time.\nThe weather was dry until the last night, when it rained from two o'clock and I took both traps in early.\nI think the road lamps are why, because they draw moths away from a trap that has a weaker light.\n\nNight\tHedge\tRoad\n${hours(6, (i) => `${i + 1}\t${3 + i}\t${1 + (i % 3)}`).join("\n")}\n`;
  is("a report in a text file is a report", exported(typed) === null);
  const alone = await read("moths.txt", typed, []);
  is("its table is found", alone.t.length === 1 && heads(alone.t[0]).startsWith("Night|Hedge|Road"), heads(alone.t[0]));
  is("and it is the write-up", /The hedge trap did better every time/.test(alone.wrote));
  const long = `Water\n\n${"The river stood high in week 3, and low again by week 7, when I took 12 samples from the bank.\n".repeat(9)}`;
  is("sentences with commas and numbers are no table", exported(long) === null);
  const list = ["Oak 12", "Silver birch 14", "Ash 9", "Wild service tree 3", "Hazel 21", "Holly 6", "Rowan 8"].join("\n");
  is("a list of names of any length isn't cut at its blanks", exported(list) === null);
  const md = `| Lamp | Height |\n| --- | --- |\n${hours(9, (i) => `| L${i} | ${10 + i} |`).join("\n")}\n`;
  is("a table in Markdown is a person's", (await read("notes.md", `# Lamps\n\n${md}`, [])).wrote.includes("| L3 | 13 |"));
  const few = ["time\ttemp", "09:00\t11", "10:00\t12", "11:00\t14"].join("\n");
  is("four rows aren't taken for a machine's file", exported(few) === null);

  /* 6. A title with more commas than the rows have tabs. */
  const words = await read(
    "counts.tsv",
    [
      "adverts, copied in Nov 2025, and once more, by hand",
      "rab = 46 adverts, 3,418 words\tdog = 71 adverts, 7,962 words",
      "",
      "word\trab\tdog",
      ...hours(9, (i) => `word${i}\t${20 + i}\t${40 - i}`),
    ].join("\n"),
  );
  is("the rows say what parts the cells", heads(words.t[0]).startsWith("word|rab|dog") && words.t[0]!.n === 9, heads(words.t[0]));
  const marks = await read(
    "eggs.tsv",
    [
      "# rig scores, run of 08/11/2026, one egg a row",
      "# crk: 1 = cracked, 0 = sound",
      "egg\tcrk\tscore",
      ...hours(12, (i) => `${i + 1}\t${i % 3 ? 0 : 1}\t0.${10 + i}`),
    ].join("\n"),
  );
  is("so they do under remarks", heads(marks.t[0]).startsWith("egg|crk|score") && marks.t[0]!.n === 12, heads(marks.t[0]));

  /* 7. A list of readings inside each record of a JSON file is as many rows. */
  const bench = await read(
    "bench.json",
    JSON.stringify({
      unit: "ms",
      runs: ["loop", "set", "sort"].flatMap((m, k) => [10, 100].map((n) => ({ m, n, ms: [k + 1, k + 2, k + 3], at: { cpu: 40 + k, fan: "on" } }))),
    }),
  );
  is(
    "a row for each reading, the rest of its record beside it",
    bench.t[0]?.n === 18 && nums(bench.t[0], "ms").slice(0, 4).join() === "1,2,3,1",
    `${bench.t[0]?.n} ${heads(bench.t[0])}`,
  );
  is("values one step down come up beside the others", nums(bench.t[0], "at cpu")[0] === 40, heads(bench.t[0]));
  const trees = await read(
    "trees.json",
    JSON.stringify({ Oak: { height: 12.5, n: 4 }, Ash: { height: 9.5, n: 6 }, Elm: { height: 7, n: 3 }, Yew: { height: 5, n: 2 } }),
  );
  is(
    "records under their own names keep them",
    trees.t[0]?.n === 4 && trees.t[0]!.cols[0]!.raw.includes("Oak") && nums(trees.t[0], "height")[0] === 12.5,
    heads(trees.t[0]),
  );
  const setup = await read("setup.json", JSON.stringify({ camera: { lens: 50 }, light: { lux: 300 }, table: { height: 72 } }));
  is("settings that share no field are no table", setup.t.length === 0);
});
