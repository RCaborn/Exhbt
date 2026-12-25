import { test } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { getResolvedPDFJS } from "unpdf";
import { drawnOf, numberOf, outOfText, readPages } from "../lib/graphs/pdf-tables";
import { headed, htmlTables, readFile } from "../lib/graphs/read";
import { is } from "./graphs";
import { PDFS } from "./fixtures/graphs/cases/where";

/**
 * Tables in a PDF, read by where their words stand (pdf-tables.ts). First the files under test/pdf, printed by four programs, against what was
 * put into them. Then small pages drawn here, four that want each rule and four near misses it must leave alone. Then a Word file's words
 * without its tables, and how long a crowded page takes.
 */
test("tables in a PDF, read by where their words stand (pdf-tables.ts)", async () => {
  const { OPS } = await getResolvedPDFJS(),
    ops = OPS as unknown as Record<string, number>,
    tidy = (s = "") => s.replace(/\s+/g, " ").trim(),
    show = (t: { head: string[]; rows: string[][] }) => [t.head, ...t.rows].map((r) => r.map(tidy).join("|")).join("\n");

  /* ---------------- files other programs printed ---------------- */

  type Want = { caption?: string; head: string[]; rows: string[][] };
  for (const f of readdirSync(PDFS)
    .filter((x) => x.endsWith(".pdf"))
    .sort()) {
    const want = (JSON.parse(readFileSync(join(PDFS, f.replace(".pdf", ".json")), "utf8")) as { tables: Want[] }).tables,
      got = await readFile({ name: f, bytes: new Uint8Array(readFileSync(join(PDFS, f))) }),
      tables = got.tables.filter((t) => t.from.kind === "doc-table");
    is(
      `${f}: ${want.length} tables and no more`,
      got.tables.filter((t) => t.from.kind !== "pdf-figure").length === want.length,
      tables.map(show).join("\n--\n"),
    );
    for (const [i, w] of want.entries()) {
      const t = tables.find((q) => show(q) === show(w));
      is(`${f}: table ${i + 1}, every cell`, !!t, `${show(w)}\n--\n${tables[i] ? show(tables[i]!) : "nothing"}`);
      if (t) is(`${f}: table ${i + 1}, its name`, tidy(t.caption) === tidy(w.caption) || !w.caption, `${w.caption} | ${t.caption}`);
      if (t && w.caption && numberOf(w.caption)) is(`${f}: table ${i + 1}, its number`, t.from.part === numberOf(w.caption), t.from.part);
    }
    if (f.startsWith("scan"))
      is(
        `${f}: we say it's a scan`,
        got.problems.some((p) => /scan/.test(p)),
        got.problems.join(" "),
      );
  }

  /* ---------------- pages drawn here ---------------- */

  /** How wide each sign is set, in thousandths of the type size: about what a sans face does. */
  const WIDE = (ch: string) =>
    /[ijl.,:;'|!]/.test(ch) ? 250 : /[ ftrI()\-]/.test(ch) ? 310 : /[mwMW%]/.test(ch) ? 840 : /[A-Z]/.test(ch) ? 690 : 556;
  const FS = 10,
    STEP = 5.56;
  /**
   * A page from its picture. Two spaces or more part two pieces of text, and a piece stands where it stands in the picture. A line that starts with
   * "^" is set close under the one before, as the next line of the same cell is, and one that starts with "~" half a line under it. A run of "=" is a ruled line, and "\u00a6" a wall between two cells.
   */
  function page(text: string): { items: unknown[]; list: { fnArray: number[]; argsArray: unknown[] } } {
    const items: unknown[] = [],
      list = { fnArray: [] as number[], argsArray: [] as unknown[] };
    let y = 800;
    for (const raw of text.replace(/^\n|\n *$/g, "").split("\n")) {
      if (/^ *=[= ]*$/.test(raw)) {
        for (const m of raw.matchAll(/=+/g)) {
          list.fnArray.push(ops.constructPath!);
          list.argsArray.push([ops.stroke, [[0, 40 + m.index * STEP, y - 5, 1, 40 + (m.index + m[0].length) * STEP, y - 5]], null]);
        }
        continue;
      }
      y -= raw.startsWith("~") ? 6 : raw.startsWith("^") ? 11.5 : 17;
      const l = raw.replace(/^[\^~]|\u00a6/g, " ");
      for (const m of raw.matchAll(/\u00a6/g)) {
        list.fnArray.push(ops.constructPath!);
        list.argsArray.push([
          ops.stroke,
          [
            [
              0,
              40 + (raw[0] === "^" && m.index === 1 ? 0 : m.index) * STEP,
              y - 5,
              1,
              40 + (raw[0] === "^" && m.index === 1 ? 0 : m.index) * STEP,
              y + (raw.startsWith("^") ? 6.5 : 12),
            ],
          ],
          null,
        ]);
      }
      for (const m of l.matchAll(/\S+(?: \S+)*/g))
        items.push({
          str: m[0],
          transform: [FS, 0, 0, FS, 40 + m.index * STEP, y],
          width: ([...m[0]].reduce((q, ch) => q + WIDE(ch), 0) / 1000) * FS,
          hasEOL: false,
          fontName: "f1",
        });
      if (items.length) (items.at(-1) as { hasEOL: boolean }).hasEOL = true;
    }
    return { items, list };
  }
  async function read(...pages: string[]) {
    const made = pages.map(page);
    return readPages(
      {
        numPages: made.length,
        getPage: async (n: number) => ({
          getTextContent: async () => ({ items: made[n - 1]!.items }),
          getOperatorList: async () => made[n - 1]!.list,
        }),
      },
      ops,
      "a.pdf",
    );
  }
  /** Every table of these pages, as its rows, each after its caption where it has one. */
  const said = async (...pages: string[]) =>
    (await read(...pages)).tables
      .map((t) => (/^(?:table|figure)/i.test(t.raw.caption ?? "") ? `${t.raw.caption}\n` : "") + show(t.raw))
      .join("\n--\n");
  async function gives(rule: string, want: string, ...pages: string[]) {
    const got = await said(...pages),
      w = want
        .trim()
        .split("\n")
        .map((l) => l.trim())
        .join("\n");
    is(rule, got === w, `wanted\n${w}\ngot\n${got || "nothing"}`);
  }

  /* 1. Columns by the gaps between them, however the cells are set. */
  await gives(
    "columns: names and numbers set left",
    "Soil|Water|Days\nSand|11|2\nLoam|27|5\nClay|41|9",
    `
Soil        Water     Days
Sand        11        2
Loam        27        5
Clay        41        9`,
  );
  await gives(
    "columns: numbers set right",
    "Shop|Sales|Staff\nLeeds|1,204|9\nHull|880|12\nYork|12,015|104",
    `
Shop         Sales     Staff
Leeds        1,204         9
Hull           880        12
York        12,015       104`,
  );
  await gives(
    "columns: cells set in the middle",
    "Drug|Dose (mg)|Change\nOne|5|-1.2\nTwo|10|-0.75\nThree|2.5|0.1",
    `
Drug       Dose (mg)      Change
One            5           -1.2
Two           10           -0.75
Three         2.5           0.1`,
  );
  await gives(
    "columns: numbers held at the point, and an empty cell",
    "Metal|Mass|Loss\nIron|7.874|0.2\nTin|17.31|\nLead|211.3|10.45",
    `
Metal        Mass       Loss
Iron          7.874      0.2
Tin          17.31
Lead        211.3       10.45`,
  );
  await gives(
    "columns, near miss: a list with its minutes",
    "",
    `
1.  Weigh the sample and write it down
2.  Heat it for 30 minutes
3.  Let it cool for 45 minutes`,
  );
  await gives(
    "columns, near miss: lines set to both edges with one wide space",
    "",
    `
We asked 40 people in the first round and  12 of them said
yes, against 9 of 38 the year before, so the  share went up
from 24 per cent to 30, which is a rise of 6  points in all`,
  );
  await gives(
    "columns, near miss: words beside words",
    "",
    `
CI        Confidence interval
ED        Emergency department
GP        General practitioner`,
  );
  await gives(
    "columns, near miss: one line of numbers",
    "",
    `
The two rounds gave these counts.
Total     41      27      19
We go on to say what each of them means.`,
  );

  /* 2. Headings that wrap are joined column by column. */
  await gives(
    "headings of two lines",
    "Damper frequency (Hz)|Mean sway (mm)\n1.7|29.3\n1.9|19.7\n2.1|13.2",
    `
Damper          Mean sway
^frequency (Hz)  (mm)
1.7             29.3
1.9             19.7
2.1             13.2`,
  );
  await gives(
    "headings of three lines, some shorter",
    "Direction|Ultimate strength (MPa)|Strain at break (%)\nFlat|48.8|4.6\nOn edge|43.7|4.0\nUpright|17.0|1.3",
    `
Direction    Ultimate      Strain at
^             strength      break (%)
^             (MPa)
Flat         48.8          4.6
On edge      43.7          4.0
Upright      17.0          1.3`,
  );
  await gives(
    "headings that stand on the line, the long one over them",
    "Site|Mean depth of the water (m)|Fish\nWeir|1.2|14\nFord|0.4|3\nLock|2.9|21",
    `
              Mean depth
^              of the
^Site          water (m)    Fish
Weir          1.2          14
Ford          0.4          3
Lock          2.9          21`,
  );
  await gives(
    "headings with a ruled line under them",
    "Name|Marks before|Marks after\nAnn|41|55\nBen|38|61\nCat|50|58",
    `
Name       Marks        Marks
^           before       after
================================
Ann        41           55
Ben        38           61
Cat        50           58`,
  );
  await gives(
    "headings, near miss: a sentence just over them",
    "Name|Before|After\nAnn|41|55\nBen|38|61\nCat|50|58",
    `
These are the marks of the three who sat both of the papers.
Name       Before       After
Ann        41           55
Ben        38           61
Cat        50           58`,
  );
  await gives(
    "headings, near miss: a first row of words and numbers",
    "Name|Before|After\nAnn|41|55\nBen|38|61\nCat|absent|58",
    `
Name       Before       After
Ann        41           55
Ben        38           61
Cat        absent       58`,
  );
  await gives(
    "headings, near miss: none at all, and none made up",
    "|Column 2|Column 3\nAnn|41|55\nBen|38|61\nCat|50|58",
    `
Ann        41           55
Ben        38           61
Cat        50           58`,
  );
  await gives(
    "headings, near miss: years over the columns are headings",
    "|2023|2024|2025\nLeeds|41|55|60\nHull|38|61|64\nYork|50|58|71",
    `
           2023     2024     2025
Leeds      41       55       60
Hull       38       61       64
York       50       58       71`,
  );

  /* 3. One heading over several. */
  await gives(
    "spanning: two over four",
    "School|Autumn / Cards|Autumn / Talk|Spring / Cards|Spring / Talk\nHill|54|61|58|66\nLake|49|50|52|57\nMoor|62|64|60|69",
    `
               Autumn                 Spring
============   ==================     ==================
School         Cards      Talk        Cards      Talk
Hill           54         61          58         66
Lake           49         50          52         57
Moor           62         64          60         69`,
  );
  await gives(
    "spanning: the same few headings again and again, with no line",
    "Group|Before / Mean|Before / s.d.|After / Mean|After / s.d.\nA|54|6|58|7\nB|49|5|52|5\nC|62|9|60|8",
    `
                 Before                  After
Group         Mean     s.d.         Mean      s.d.
A             54       6            58        7
B             49       5            52        5
C             62       9            60        8`,
  );
  await gives(
    "spanning: one over some of the columns",
    "Ward|Beds|Falls / Day|Falls / Night\nOak|24|3|7\nElm|18|2|4\nAsh|30|5|11",
    `
                          Falls
                    =================
Ward       Beds     Day        Night
Oak        24       3          7
Elm        18       2          4
Ash        30       5          11`,
  );
  await gives(
    "spanning: over three",
    "Site|Count in each month / Jan|Count in each month / Feb|Count in each month / Mar\nWeir|14|19|25\nFord|3|8|9\nLock|21|22|30",
    `
             Count in each month
           =======================
Site       Jan       Feb       Mar
Weir       14        19        25
Ford       3         8         9
Lock       21        22        30`,
  );
  await gives(
    "spanning, near miss: a heading of two lines over its own column",
    "Site|Count in June|Depth (m)\nWeir|14|1.9\nFord|3|0.8\nLock|21|2.2",
    `
Site       Count         Depth
^           in June       (m)
Weir       14            1.9
Ford       3             0.8
Lock       21            2.2`,
  );
  await gives(
    "spanning, near miss: the unit alone on the second line",
    "Metal|Density (g/cm3)|Melts at (K)\nIron|7.9|1811\nTin|7.3|505\nLead|11.3|601",
    `
Metal      Density       Melts at
^           (g/cm3)       (K)
Iron       7.9           1811
Tin        7.3           505
Lead       11.3          601`,
  );
  await gives(
    "spanning, near miss: the table's name isn't a heading",
    "Table 1. Fish counted\nSite|June|July\nWeir|14|19\nFord|3|8\nLock|21|22",
    `
Table 1. Fish counted
Site       June      July
Weir       14        19
Ford       3         8
Lock       21        22`,
  );
  await gives(
    "spanning, near miss: headings that repeat without one over them",
    "Pair|Left|Right\nOne|14|19\nTwo|3|8\nThree|21|22",
    `
Pair       Left      Right
One        14        19
Two        3         8
Three      21        22`,
  );

  /* 4. A cell that wraps joins its row. */
  await gives(
    "a name of two lines, its numbers beside the first",
    "Reason|Women|Men\nToo tired after a night shift|14|19\nNo bus|3|8\nIll|21|22",
    `
Reason             Women     Men
Too tired after    14        19
^a night shift
No bus             3         8
Ill                21        22`,
  );
  await gives(
    "a remark of two lines at the end of the row",
    "Test|Load (N)|What happened\n1|120|Nothing to see\n2|240|A creak at the left end, then quiet\n3|360|Broke at the joint",
    `
Test     Load (N)    What happened
1        120         Nothing to see
2        240         A creak at the left
^                     end, then quiet
3        360         Broke at the joint`,
  );
  await gives(
    "a name of two lines, its numbers beside the last",
    "Reason|Women|Men\nToo tired after a night shift|14|19\nNo bus|3|8\nIll|21|22",
    `
Reason             Women     Men
Too tired after
^a night shift      14        19
No bus             3         8
Ill                21        22`,
  );
  await gives(
    "a cell of two lines at the end of the table",
    "Reason|Women|Men\nNo bus|3|8\nIll|21|22\nToo tired after a night shift|14|19",
    `
Reason             Women     Men
No bus             3         8
Ill                21        22
Too tired after    14        19
^a night shift

The rest gave no reason, and we left them out of the count here.`,
  );
  await gives(
    "wrapped, near miss: a row with no numbers yet is a row",
    "Item|Planned|Spent\nTravel|120|96\nPrinting||\nFood|45|51\nRoom|80|80",
    `
Item        Planned    Spent
Travel      120        96
Printing
Food        45         51
Room        80         80`,
  );
  await gives(
    "wrapped, near miss: the name of a group of rows",
    "Class|Before|After\nYear 1||\nAnn|41|55\nBen|38|61\nYear 2||\nCat|50|58\nDan|44|47",
    `
Class      Before     After
Year 1
Ann        41         55
Ben        38         61
Year 2
Cat        50         58
Dan        44         47`,
  );
  await gives(
    "wrapped, near miss: the sentence that follows the table",
    "Item|Planned|Spent\nTravel|120|96\nFood|45|51\nRoom|80|80",
    `
Item        Planned    Spent
Travel      120        96
Food        45         51
Room        80         80
That left us 18 pounds under what we had planned to spend.`,
  );
  await gives(
    "wrapped, near miss: two rows of numbers set close",
    "Item|Planned|Spent\nTravel|120|96\nFood|45|51\nRoom|80|80",
    `
Item        Planned    Spent
^Travel      120        96
^Food        45         51
^Room        80         80`,
  );

  /* 5. Notes under a table aren't rows. */
  for (const [k, note] of [
    "* p < 0.05, ** p < 0.01",
    "Note: two forms were lost.",
    "Source: the hospital's own records",
    "n = 212; s.d. in brackets",
  ].entries())
    await gives(
      `a note under the table, ${k + 1}`,
      "Item|Planned|Spent\nTravel|120*|96\nFood|45|51\nRoom|80|80",
      `
Item        Planned    Spent
Travel      120*       96
Food        45         51
Room        80         80
${note}`,
    );
  for (const [k, name] of ["Notes and pens", "Source water", "Total", "n"].entries())
    await gives(
      `note, near miss: a row called ${k + 1}`,
      `Item|Planned|Spent\nTravel|120|96\nFood|45|51\n${name}|80|80`,
      `
Item             Planned    Spent
Travel           120        96
Food             45         51
${name.padEnd(17)}80         80`,
    );

  /* 6. The words that name a table. */
  const small = `
Site       June      July
Weir       14        19
Ford       3         8
Lock       21        22`,
    asRead = "Site|June|July\nWeir|14|19\nFord|3|8\nLock|21|22";
  await gives("a name over the table", `Table 3. Fish counted\n${asRead}`, `Table 3. Fish counted${small}`);
  await gives("a name under the table", `Table 3: Fish counted\n${asRead}`, `${small}\n\nTable 3: Fish counted`);
  await gives(
    "a name of two lines",
    `Table A2. Fish counted at three places on the river in June and July\n${asRead}`,
    `Table A2. Fish counted at three places on the river
^in June and July${small}`,
  );
  await gives(
    "two tables, each with its own name over it",
    `Table 1. Fish\n${asRead}\n--\nTable 2. Birds\n${asRead.replace("14|19", "9|12")}`,
    `Table 1. Fish${small}\n\nTable 2. Birds${small.replace("14        19", "9         12")}`,
  );
  {
    const part = async (t: string) => (await read(t)).tables.map((q) => `${q.raw.from.part}, ${q.grid.name}`).join("; ");
    is(
      "the number a table goes by",
      (await part(`Table 3. Fish counted${small}`)) === "table 3, a.pdf, table 3",
      await part(`Table 3. Fish counted${small}`),
    );
    is("a table with no name goes by its page", (await part(small)) === "page 1, a.pdf, page 1", await part(small));
    const said3 = await part(`Table 3 shows what we counted at each of the places by the river.${small}`);
    is(
      "name, near miss: a sentence about the table",
      !(await read(`As we said in Table 3, the count rose.${small}`)).tables[0]?.raw.from.part?.startsWith("table"),
      said3,
    );
    const twice = await part(`Table 1. Fish${small}\n\nTable 1. Birds${small}`);
    is("name, near miss: two that go by one number are told apart", new Set(twice.split("; ")).size === 2, twice);
  }

  /* 7. A table that goes on over the page. */
  const names = "Ann Ben Cat Dan Eve Fay Guy Hal Ivy Jan Kit Lee".split(" "),
    marks = names.map((n, i) => `${n}        ${30 + ((i * 7) % 19)}         ${41 + ((i * 5) % 17)}`),
    all = `Pupil|Before|After\n${names.map((n, i) => `${n}|${30 + ((i * 7) % 19)}|${41 + ((i * 5) % 17)}`).join("\n")}`,
    top = "Pupil      Before     After",
    prose = "The marks went up for most of the class in the spring term.\nWe say why in the next part, with what the teachers told us.";
  await gives(
    "over the page, headings again",
    `Table 2. Marks\n${all}`,
    `${prose}\nTable 2. Marks\n${top}\n${marks.slice(0, 6).join("\n")}`,
    `${top}\n${marks.slice(6).join("\n")}\n\n${prose}`,
  );
  await gives(
    "over the page, no headings again",
    `Table 2. Marks\n${all}`,
    `${prose}\nTable 2. Marks\n${top}\n${marks.slice(0, 6).join("\n")}`,
    `${marks.slice(6).join("\n")}\n\n${prose}`,
  );
  await gives(
    "over the page, with (continued)",
    `Table 2. Marks\n${all}`,
    `${prose}\nTable 2. Marks\n${top}\n${marks.slice(0, 6).join("\n")}`,
    `Table 2 (continued)\n${top}\n${marks.slice(6).join("\n")}\n\n${prose}`,
  );
  await gives(
    "over three pages",
    `Table 2. Marks\n${all}`,
    `Table 2. Marks\n${top}\n${marks.slice(0, 4).join("\n")}`,
    `${top}\n${marks.slice(4, 8).join("\n")}`,
    `${top}\n${marks.slice(8).join("\n")}`,
  );
  const first6 = all.split("\n").slice(0, 7).join("\n"),
    last6 = `Pupil|Before|After\n${all.split("\n").slice(7).join("\n")}`;
  await gives(
    "over the page, near miss: a new name is a new table",
    `Table 2. Marks\n${first6}\n--\nTable 3. More marks\n${last6}`,
    `Table 2. Marks\n${top}\n${marks.slice(0, 6).join("\n")}`,
    `Table 3. More marks\n${top}\n${marks.slice(6).join("\n")}`,
  );
  await gives(
    "over the page, near miss: words between them",
    `Table 2. Marks\n${first6}\n--\n${last6}`,
    `Table 2. Marks\n${top}\n${marks.slice(0, 6).join("\n")}\n\n${prose}`,
    `${prose}\n\n${top}\n${marks.slice(6).join("\n")}`,
  );
  await gives(
    "over the page, near miss: other headings",
    `Table 2. Marks\n${first6}\n--\n${last6.replace("Before|After", "Height|Weight")}`,
    `Table 2. Marks\n${top}\n${marks.slice(0, 6).join("\n")}`,
    `Pupil      Height     Weight\n${marks.slice(6).join("\n")}\n\n${prose}`,
  );
  await gives(
    "over the page, near miss: another number of columns",
    `Table 2. Marks\n${first6}\n--\n${asRead}`,
    `Table 2. Marks\n${top}\n${marks.slice(0, 6).join("\n")}`,
    `${small.trim()}\n\n${prose}`,
  );

  /* 8. What is no table of readings. Said nothing of, and not handed on as one either. */
  const none: Record<string, string> = {
    "a contents page": `
Contents
1    Introduction                       2
2    What others have found             5
3    How the forms were counted         8
4    Results of the first round        11
5    What it means                     14`,
    "a contents page with dots": `
Introduction ..............................    2
What others have found ....................    5
How the forms were counted ................    8
Results ...................................   11`,
    "a list of references": `
[1]    Hale, R. (2019) Counting falls on a ward, 12(3), pp. 44-51.
[2]    Osei, K. (2021) Bars printed flat, 8(1), pp. 3-19.
[3]    Marsh, T. (2017) Soil and slope. 2nd edn. Fold Press.
[4]    Vega, L. (2022) Sleep in term time, 31(4), pp. 210-222.`,
    "a marking grid": `
Criterion           Marks available     Marks awarded
Argument            30
Use of evidence     30
Writing             20
Referencing         20`,
    "a cover sheet": `
Student number      20418833
Module              BIO3021
Word count          4,982
Date submitted      12 May 2026`,
    "a scale to ring": `
                           Never    Rarely    Often    Always
I felt safe on the ward    1        2         3        4
I knew who to ask          1        2         3        4
I slept well               1        2         3        4
I would come back          1        2         3        4`,
    "a calendar": `
Mon    Tue    Wed    Thu    Fri    Sat    Sun
1      2      3      4      5      6      7
8      9      10     11     12     13     14
15     16     17     18     19     20     21
22     23     24     25     26     27     28`,
    "equations with their numbers": `
F = ma                             (1)
v = u + at                         (2)
P = IV                             (3)
R = V/I                            (4)`,
    "the numbers along a graph's edge": `
0       5       10      15      20      25
0.0     0.5     1.0     1.5     2.0     2.5`,
    "numbered lines of a program": `
1    library(dplyr)
2    d <- read.csv(counts)
3    d$rate <- d$n / 12
4    m <- lm(rate ~ dose)
5    summary(m)`,
  };
  for (const [what, text] of Object.entries(none)) await gives(`no table: ${what}`, "", text);
  {
    const { rest } = await read(none["a calendar"]!);
    is("what was left alone isn't handed on to be read line by line", !/22\s+23/.test(rest), rest);
  }
  await gives(
    "no table, near miss: counts that only go up",
    "Week|Seeds up|Tallest (mm)\n1|2|5\n2|5|11\n3|8|24\n4|11|40",
    `
Week     Seeds up     Tallest (mm)
1        2            5
2        5            11
3        8            24
4        11           40`,
  );
  await gives(
    "no table, near miss: answers counted at each point of a scale",
    "|Never|Rarely|Often|Always\nI felt safe on the ward|1|4|13|9\nI knew who to ask|3|2|11|11\nI slept well|12|9|4|2",
    `
                           Never    Rarely    Often    Always
I felt safe on the ward    1        4         13       9
I knew who to ask          3        2         11       11
I slept well               12       9         4        2`,
  );
  await gives(
    "no table, near miss: marks that were given",
    "Criterion|Marks available|Marks awarded\nArgument|30|21\nUse of evidence|30|18\nWriting|20|16",
    `
Criterion           Marks available     Marks awarded
Argument            30                  21
Use of evidence     30                  18
Writing             20                  16`,
  );
  await gives(
    "no table, near miss: rooms, their floors and their size",
    "Room|Floor|Size (m2)\nHall|0|41\nStudy|1|12\nLoft|2|30",
    `
Room      Floor     Size (m2)
Hall      0         41
Study     1         12
Loft      2         30`,
  );

  /* 9. Two tables beside each other, and a page of two columns. */
  const beside = (a: string[], b: string[], w = 38) => a.map((l, i) => `${l.padEnd(w)}${b[i] ?? ""}`).join("\n"),
    A = ["Soil      Water    Days", "Sand      11       2", "Loam      27       5", "Clay      41       9"],
    B = ["Bird       Seen     Heard", "Wren       4        19", "Rook       31       28", "Tit        12       15"],
    bar = (l: string[]) => l.map((q) => q.trim().replace(/ {2,}/g, "|")).join("\n");
  await gives(
    "side by side, each with its name",
    `Table 1. Soils\n${bar(A)}\n--\nTable 2. Birds\n${bar(B)}`,
    beside(["Table 1. Soils", ...A], ["Table 2. Birds", ...B]),
  );
  await gives(
    "side by side, a line under the headings of each",
    `${bar(A)}\n--\n${bar(B)}`,
    beside([A[0]!, "=".repeat(25), ...A.slice(1)], [B[0]!, "=".repeat(26), ...B.slice(1)]),
  );
  await gives("side by side, three rows against two", `${bar(A)}\n--\n${bar(B.slice(0, 3))}`, beside(A, B.slice(0, 3)));
  await gives("side by side, one name over both", `Table 1. Soils and birds\n${bar(A)}\n--\n${bar(B)}`, `Table 1. Soils and birds\n${beside(A, B)}`);
  await gives(
    "side by side, near miss: a wide gap before the last column",
    "Soil|Water|Days\nSand|11|2\nLoam|27|5\nClay|41|9",
    `
Soil      Water                              Days
Sand      11                                 2
Loam      27                                 5
Clay      41                                 9`,
  );
  await gives(
    "side by side, near miss: a remark at the end of each row",
    "Soil|Water|Remark\nSand|11|dried first\nLoam|27|never cracked\nClay|41|still wet at the end",
    `
Soil      Water                  Remark
Sand      11                     dried first
Loam      27                     never cracked
Clay      41                     still wet at the end`,
  );
  await gives(
    "side by side, near miss: one table of five columns",
    "Soil|Water|Days|Wren|Rook\nSand|11|2|4|31\nLoam|27|5|9|28\nClay|41|9|12|15",
    `
Soil      Water    Days     Wren     Rook
Sand      11       2        4        31
Loam      27       5        9        28
Clay      41       9        12       15`,
  );
  {
    const left = [
        "We asked every pupil in the year to",
        "keep a diary of the hours they slept",
        "and what they had to drink after six.",
        "Most of them did so for two weeks and",
        "some of them for three weeks or more.",
        "",
        ...A,
        "",
        "The sand dried first in every one of",
        "the trays, as we had thought it would,",
        "and the clay was still wet at the end.",
      ],
      right = [
        "The second round began in the spring",
        "when the days were longer and the beds",
        "had been moved nearer to the window.",
        "We counted birds from there each day",
        "before school and again at the end of",
        "it, and wrote the counts on a sheet.",
        "The rooks were there in most weeks and",
        "the wrens were heard but seldom seen,",
        "which is what the book told us to look",
        "out for at that time of the year here.",
        "Nobody saw a hawk in all of that time.",
        "We would start in the winter if we did",
        "it again and go on until the summer.",
        "",
      ];
    await gives("two columns of words, with a table in one of them", bar(A), beside(left, right, 46));
    await gives(
      "two columns, near miss: words alone",
      "",
      beside(
        left.map((l, i) => (i > 5 && i < 10 ? left[i - 6]! : l)),
        right,
        46,
      ),
    );
  }

  /* 9b. A row drawn with no walls between its cells, as headings in white on a dark band are. */
  const RULE = "=".repeat(39),
    boxed = (...l: string[]) => [RULE, ...l.flatMap((q) => [q, RULE])].join("\n"),
    ROWS = [
      "\u00a6 Oak        \u00a6 24         \u00a6 3         \u00a6",
      "\u00a6 Elm        \u00a6 18         \u00a6 2         \u00a6",
      "\u00a6 Ash        \u00a6 30         \u00a6 5         \u00a6",
    ],
    THREE = "Oak|24|3\nElm|18|2\nAsh|30|5";
  await gives("no walls: headings set left", `Ward|Beds|Falls\n${THREE}`, boxed("\u00a6 Ward         Beds         Falls     \u00a6", ...ROWS));
  await gives(
    "no walls: headings set in the middle",
    `Ward|Beds|Falls\n${THREE}`,
    boxed("\u00a6    Ward         Beds        Falls   \u00a6", ...ROWS),
  );
  await gives(
    "no walls: headings of two lines",
    `Ward|Beds in use|Falls\n${THREE}`,
    boxed("\u00a6 Ward         Beds in      Falls     \u00a6\n^\u00a6              use                   \u00a6", ...ROWS),
  );
  await gives("no walls: the first heading empty", `|Beds|Falls\n${THREE}`, boxed("\u00a6              Beds         Falls     \u00a6", ...ROWS));
  await gives(
    "no walls, near miss: one heading over two columns",
    `Ward|In June / Beds|In June / Falls\n${THREE}`,
    boxed("\u00a6 Ward       \u00a6        In June         \u00a6", "\u00a6            \u00a6 Beds       \u00a6 Falls     \u00a6", ...ROWS),
  );
  await gives(
    "no walls, near miss: the name of a group across the table",
    "Ward|Beds|Falls\nNorth wing||\nOak|24|3\nElm|18|2\nAsh|30|5",
    boxed("\u00a6 Ward       \u00a6 Beds       \u00a6 Falls     \u00a6", "\u00a6 North wing                          \u00a6", ...ROWS),
  );
  await gives(
    "no walls, near miss: every wall drawn",
    `Ward|Beds|Falls\n${THREE}`,
    boxed("\u00a6 Ward       \u00a6 Beds       \u00a6 Falls     \u00a6", ...ROWS),
  );
  await gives(
    "no walls, near miss: a remark across the last two cells",
    "Ward|Beds|Falls\nOak|24|3\nElm|shut in June|\nAsh|30|5",
    boxed(
      "\u00a6 Ward       \u00a6 Beds       \u00a6 Falls     \u00a6",
      ROWS[0]!,
      "\u00a6 Elm        \u00a6 shut in June           \u00a6",
      ROWS[2]!,
    ),
  );

  /* 9c. The title that runs along the top of every page is no part of a table. */
  await gives(
    "running title over a table that goes on",
    `Table 2. Marks\n${all}`,
    `Ward audit                              Final report\n\n\nTable 2. Marks\n${top}\n${marks.slice(0, 6).join("\n")}\n\n\nPage 1`,
    `Ward audit                              Final report\n\n\n${top}\n${marks.slice(6).join("\n")}\n\n\nPage 2`,
  );
  await gives(
    "running title, no headings again",
    `Table 2. Marks\n${all}`,
    `Ward audit                              Final report\n\n\nTable 2. Marks\n${top}\n${marks.slice(0, 6).join("\n")}\n\n\n1`,
    `Ward audit                              Final report\n\n\n${marks.slice(6).join("\n")}\n\n\n2`,
  );

  /* 9d. A heading with nothing under it is a form still to be filled in. */
  for (const [k, h] of ["Your answer", "Marks awarded", "Signed", "Comment"].entries())
    await gives(
      `a form, ${k + 1}`,
      "",
      `\nPart                Worth     ${h}\nReading             30\nMethod              25\nWriting             20\nLayout              25`,
    );
  for (const [k, h] of ["Seats", "Marks", "Cost", "Pages"].entries())
    await gives(
      `a form, near miss: ${k + 1}`,
      `Part|${h}\nReading|30\nMethod|25\nWriting|20\nLayout|18`,
      `\nPart                ${h}\nReading             30\nMethod              25\nWriting             20\nLayout              18`,
    );

  /* 10. Signs come out as they were set. */
  await gives(
    "signs",
    "Star|Mass|Change (%)|p\nHD 44|1.94 ± 0.05|−13.4|<0.001\nHD 55|0.88 ± 0.03|+4.1|0.31\nHD 61|2,410.5 ± 1.1|–|n.s.",
    `
Star       Mass              Change (%)      p
HD 44      1.94 ± 0.05       −13.4           <0.001
HD 55      0.88 ± 0.03       +4.1            0.31
HD 61      2,410.5 ± 1.1     –               n.s.`,
  );
  await gives(
    "signs: a comma for the point, money and shares",
    "Item|Price|Share|Weight\nTea|£1,200|56%|7,87\nRice|£880|33%|11,34\nOil|(£2,700)|9.0%|0,4",
    `
Item       Price        Share      Weight
Tea        £1,200       56%        7,87
Rice       £880         33%        11,34
Oil        (£2,700)     9.0%       0,4`,
  );

  /* 11. When it can't be told which number stands under which heading, nothing is said. */
  {
    const over = (rows: [string, number][][]) => {
      const items: unknown[] = [];
      rows.forEach((r, i) =>
        r.forEach(([s, x], k) =>
          items.push({
            str: s,
            transform: [FS, 0, 0, FS, x, 700 - i * 17],
            width: ([...s].reduce((q, ch) => q + WIDE(ch), 0) / 1000) * FS,
            hasEOL: k === r.length - 1,
            fontName: "f1",
          }),
        ),
      );
      return readPages(
        {
          numPages: 1,
          getPage: async () => ({ getTextContent: async () => ({ items }), getOperatorList: async () => ({ fnArray: [], argsArray: [] }) }),
        },
        ops,
        "a.pdf",
      );
    };
    const rows = (x: number): [string, number][][] => [
        [
          ["River", 40],
          ["County", 140],
          ["Sites", x],
          ["Mean pH", 330],
        ],
        [
          ["Aire", 40],
          ["West Yorkshire", 140],
          ["12", x],
          ["7.4", 330],
        ],
        [
          ["Wharfe", 40],
          ["North Yorkshire", 140],
          ["9", x],
          ["7.8", 330],
        ],
        [
          ["Don", 40],
          ["South Yorkshire", 140],
          ["14", x],
          ["7.1", 330],
        ],
      ],
      bad = await over(rows(200)),
      good = await over(rows(260));
    is("numbers printed over the word beside them are left alone", bad.tables.length === 0, JSON.stringify(bad.tables));
    is(
      "printed over, near miss: the same table with room for its words",
      good.tables.length === 1 &&
        show(good.tables[0]!.raw) ===
          "River|County|Sites|Mean pH\nAire|West Yorkshire|12|7.4\nWharfe|North Yorkshire|9|7.8\nDon|South Yorkshire|14|7.1",
      JSON.stringify(good.tables),
    );
  }

  /* ---------------- what is drawn ---------------- */
  {
    const path = (paint: string, d: number[]) => [ops.constructPath!, [ops[paint], [d], null]] as const,
      of = (...l: (readonly [number, unknown])[]) => drawnOf({ fnArray: l.map((q) => q[0]), argsArray: l.map((q) => q[1]) }, ops, 0);
    const box = [0, 10, 10, 1, 110, 10, 1, 110, 40, 1, 10, 40, 4];
    const s = of(path("stroke", box));
    is("a box is two lines across and two down", s.h.length === 2 && s.v.length === 2, JSON.stringify(s));
    const thin = of(path("fill", [0, 10, 10, 1, 110, 10, 1, 110, 10.7, 1, 10, 10.7, 4]));
    is("a thin filled bar is a ruled line", thin.h.length === 1 && !thin.bands.length, JSON.stringify(thin));
    const band = of([ops.setFillRGBColor!, ["#dde8e4"]], path("fill", box));
    is("a filled box is a band", band.bands.length === 1 && !band.h.length, JSON.stringify(band));
    is("a white one is nothing", of([ops.setFillRGBColor!, ["#ffffff"]], path("fill", box)).bands.length === 0);
    const cut = of(path("stroke", [0, 10, 10, 1, 60, 10]), path("stroke", [0, 60, 10, 1, 110, 10]));
    is("a line drawn cell by cell is one line", cut.h.length === 1 && Math.round(cut.h[0]!.b - cut.h[0]!.a) === 100, JSON.stringify(cut));
    is("a curve is no line", of(path("stroke", [0, 10, 10, 2, 20, 30, 40, 50, 110, 10])).h.length === 0);
    const moved = of(
      [ops.save!, null],
      [ops.transform!, [2, 0, 0, 2, 5, 5]],
      path("stroke", [0, 10, 10, 1, 60, 10]),
      [ops.restore!, null],
      path("stroke", [0, 10, 10, 1, 60, 10]),
    );
    is(
      "a page drawn at twice its size",
      moved.h.some((q) => Math.round(q.a) === 25 && Math.round(q.b) === 125) && moved.h.length === 2,
      JSON.stringify(moved),
    );
  }

  /* ---------------- a Word file's words without its tables ---------------- */
  {
    const words = (...l: string[]) => l.join("\n\n"),
      cells = ["Site", "June", "Weir", "14", "Ford", "3"],
      t = cells.join(""),
      out = (text: string, ...tables: string[]) => outOfText(text, tables);
    const a = out(words("We counted.", "Table 3. Fish", ...cells, "It rose."), t);
    is("word: the table's cells are out of the words", !/Weir|14/.test(a.rest) && /We counted\./.test(a.rest) && /It rose\./.test(a.rest), a.rest);
    is("word: the name over it", a.captions[0] === "Table 3. Fish", String(a.captions));
    const b = out(words("We counted.", ...cells, "Table 3. Fish"), t);
    is("word: the name under it", b.captions[0] === "Table 3. Fish", String(b.captions));
    const c = out(words("Table 1. Fish", ...cells, "Table 2. Birds", ...cells), t, t);
    is("word: two alike, each with its own name", String(c.captions) === "Table 1. Fish,Table 2. Birds", String(c.captions));
    const d = out(words("Weir was the best site.", "June was wet.", ...cells), t);
    is("word, near miss: a sentence that begins as a cell does stays", /Weir was the best site\./.test(d.rest) && !/Ford/.test(d.rest), d.rest);
    const e = out(words("We counted."), t);
    is("word, near miss: a table that isn't in the words", e.rest === "We counted." && e.captions[0] === undefined, JSON.stringify(e));
    const f = out(words("Table 1. Fish", ...cells, "Table 2. Birds", "Wren", "4"), t);
    is(
      "word, near miss: the name of the next table isn't taken",
      f.captions[0] === "Table 1. Fish" && /Table 2\. Birds/.test(f.rest),
      JSON.stringify(f),
    );
    is("word, near miss: no tables, nothing changed", out("a\n\nb").rest === "a\n\nb");
    is(
      "a table's number",
      numberOf("Table A2: Fish") === "table a2" && numberOf("Table 4.1. Bars") === "table 4.1" && numberOf("Fish in June") === undefined,
    );
  }

  /* ---------------- how long it takes ---------------- */
  {
    const many = (n: number, f: (i: number) => [string, number, number]) => {
      const items = Array.from({ length: n }, (_, i) => {
        const [s, x, y] = f(i);
        return { str: s, transform: [5, 0, 0, 5, x, y], width: s.length * 2.6, hasEOL: i % 9 === 8, fontName: "f1" };
      });
      return async () => {
        const t = process.cpuUsage();
        await readPages(
          {
            numPages: 1,
            getPage: async () => ({ getTextContent: async () => ({ items }), getOperatorList: async () => ({ fnArray: [], argsArray: [] }) }),
          },
          ops,
          "a.pdf",
        );
        const u = process.cpuUsage(t);
        return (u.user + u.system) / 1e6;
      };
    };
    const slow: Record<string, () => Promise<number>> = {
      "three thousand rows of eight": many(24_000, (i) => [
        i % 8 ? String((i * 37) % 999) : `row ${i >> 3}`,
        20 + (i % 8) * 70,
        14_000 - (i >> 3) * 4.6,
      ]),
      "words anywhere on the page": many(12_000, (i) => [["a", "12", "4.5", "Table 1.", "the", "-3"][i % 6]!, (i * 7919) % 580, (i * 104_729) % 830]),
      "a page of single numbers": many(9_600, (i) => [String((i * 7) % 10), 5 + (i % 60) * 9.7, 835 - Math.floor(i / 60) * 5.1]),
      "lines of a hundred thousand signs": many(5, (i) => [["a1 ", "9", "-", ". ", "Table 1 "][i]!.repeat(20_000), 5, 400 - i * 20]),
    };
    for (const [what, run] of Object.entries(slow)) {
      const s = await run();
      is(`a crowded page: ${what}`, s < 5, `${s.toFixed(1)} s`);
    }
  }
  /* ---------------- what a second reader found, in files of their own ---------------- */

  /* Numbers that are headings: over words, inside a bracket, and under a heading's first line. */
  await gives(
    "heading numbers: years over halves",
    "Region|Shop|2023 / H1|2023 / H2|2024 / H1|2024 / H2\nNorth|Leeds|204|356|298|467\nNorth|York|842|901|866|954\nSouth|Bath|713|768|702|741",
    `
Region    Shop        2023                2024
                   H1       H2         H1       H2
North     Leeds    204      356        298      467
North     York     842      901        866      954
South     Bath     713      768        702      741`,
  );
  await gives(
    "heading numbers: temperatures over what was measured",
    "Metal|25 \u00b0C / Rate|25 \u00b0C / Fit|35 \u00b0C / Rate|35 \u00b0C / Fit\nIron|0.21|0.98|0.40|0.97\nZinc|0.15|0.99|0.31|0.99",
    `
Metal        25 \u00b0C                 35 \u00b0C
           Rate       Fit        Rate       Fit
Iron       0.21       0.98       0.40       0.97
Zinc       0.15       0.99       0.31       0.99`,
  );
  await gives(
    "heading numbers: doses over before and after",
    "Rat|10 mg / Before|10 mg / After|20 mg / Before|20 mg / After\nA|41|38|44|29\nB|39|37|42|30\nC|45|40|41|27",
    `
Rat          10 mg                  20 mg
         Before     After       Before     After
A        41         38          44         29
B        39         37          42         30
C        45         40          41         27`,
  );
  await gives(
    "heading numbers: how many were asked, its bracket closed on the next line",
    "Answer|Women (n = 212)|Men (n = 143)\nYes|61|48\nNo|30|41\nUnsure|9|11",
    `
Answer      Women (n     Men (n
^           = 212)       = 143)
Yes         61           48
No          30           41
Unsure      9            11`,
  );
  await gives(
    "heading numbers: only the number on the next line",
    "Answer|Women (n = 212)|Men (n = 143)\nYes|61|48\nNo|30|41\nUnsure|9|11",
    `
Answer      Women (n =     Men (n =
^            212)          143)
Yes         61             48
No          30             41
Unsure      9              11`,
  );
  await gives(
    "heading numbers: the years of a plan, over the ruled line",
    "|Year 0|Year 1|Year 2\nSales|0|420|610\nCosts|850|310|355\nLeft|12|110|255",
    `
           Year      Year      Year
^          0         1         2
=====================================
Sales      0         420       610
Costs      850       310       355
Left       12        110       255`,
  );
  await gives(
    "heading numbers: weeks, over the ruled line",
    "Plant|Week 2|Week 4|Week 6\nCress|14|31|48\nPea|9|22|40\nBean|11|27|39",
    `
Plant      Week      Week      Week
^          2         4         6
=====================================
Cress      14        31        48
Pea        9         22        40
Bean       11        27        39`,
  );
  await gives(
    "heading numbers: columns numbered (1), (2), (3) under one heading",
    "|Weekly rent / (1)|Weekly rent / (2)|Weekly rent / (3)\nDistance|-4.21|-3.87|-3.90\nHousemates|-2.40|-2.15|-2.09\nConstant|142.6|151.3|149.0",
    `
                     Weekly rent
              (1)        (2)        (3)
Distance      -4.21      -3.87      -3.90
Housemates    -2.40      -2.15      -2.09
Constant      142.6      151.3      149.0`,
  );
  await gives(
    "heading numbers, near miss: a first row with a name of its own",
    "|Boys|Girls\nAsked|12|14\nReplied|9|13\nLate|2|1",
    `
           Boys      Girls
Asked      12        14
===========================
Replied    9         13
Late       2         1`,
  );
  await gives(
    "heading numbers, near miss: a ruled line under every row",
    "Boys|Girls\n12|14\n9|13\n7|8",
    `
Boys      Girls
^12        14
====================
9         13
====================
7         8
====================`,
  );
  await gives(
    "heading numbers, near miss: brackets that close where they open",
    "Group|Cases (n)|Share (%)\nA|12 (3)|40 (5)\nB|14 (4)|46 (6)\nC|4 (1)|14 (2)",
    `
Group      Cases (n)     Share (%)
A          12 (3)        40 (5)
B          14 (4)        46 (6)
C          4 (1)         14 (2)`,
  );
  await gives(
    "heading numbers, near miss: words that wrap under a first row of numbers",
    "Site|Fish|Weather|Seen by\nWeir|14|Dry and bright|Two of us\nFord|3|Rain|One of us\nLock|21|Dry|Two of us",
    `
Site      Fish      Weather        Seen by
Weir      14        Dry and        Two of
^                    bright         us
Ford      3         Rain           One of us
Lock      21        Dry            Two of us`,
  );
  await gives(
    "heading numbers, near miss: money lost, in brackets, is no column's number",
    "Shop|June|July|August\nLeeds|(1)|(3)|(2)\nHull|4|6|1\nYork|2|(5)|7",
    `
Shop       June      July      August
Leeds      (1)       (3)       (2)
Hull       4         6         1
York       2         (5)       7`,
  );

  /* Money going out, in brackets: a row of its own, unlike a spread under its number. */
  for (const [rule, a, b, c] of [
    ["money out", "Sales       120       135", "Costs       (80)      (92)", "Profit      40        43"],
    ["money out, beside money in", "Opening     10        (4)", "Out         (69)      (70)", "Closing     (4)       6"],
    ["money out, two rows of it", "Sales       120       135", "Wages       (50)      (61)", "Rent        (30)      (31)"],
    [
      "money out, with its sign",
      "Grant       \u00a34,000    \u00a34,500",
      "Travel      (\u00a3310)    (\u00a3295)",
      "Left        \u00a33,690    \u00a34,205",
    ],
  ] as const) {
    const cells = (l: string) =>
      l
        .trim()
        .split(/\s{2,}/)
        .join("|");
    await gives(rule, `|2024|2025\n${cells(a)}\n${cells(b)}\n${cells(c)}`, `\n            2024      2025\n${a}\n${b}\n${c}`);
  }
  await gives(
    "money out, near miss: a spread under its number, beside the rest of the name",
    "|Model 1|Model 2\nDistance from campus (km)|-4.21 (0.62)|-3.87 (0.70)\nHousemates|-2.40 (0.31)|-2.15 (0.33)\nIncome|0.12 (0.04)|0.10 (0.05)",
    `
                 Model 1      Model 2
Distance from    -4.21        -3.87
^campus (km)      (0.62)       (0.70)
Housemates       -2.40        -2.15
^                 (0.31)       (0.33)
Income           0.12         0.10
^                 (0.04)       (0.05)`,
  );
  await gives(
    "money out, near miss: how many answered, under each share",
    "Answer|Women|Men\nYes|61% (129)|48% (69)\nNo|30% (64)|41% (59)",
    `
Answer     Women       Men
Yes        61%         48%
^           (129)       (69)
No         30%         41%
^           (64)        (59)`,
  );

  /* Cells set level with the middle of their row. */
  await gives(
    "middles: a name of two lines round its numbers",
    "Statement|Agree|Disagree\nI know who to ask when I am stuck|33|12\nMy work is hard|21|30\nI feel at home|40|9",
    `
Statement              Agree     Disagree
I know who to ask
~                       33        12
~when I am stuck
My work is hard        21        30
I feel at home         40        9`,
  );
  await gives(
    "middles: words of two lines in the last column",
    "Theme|Said by|Example\nMoney|11|Rent took all that I had\nFamily|6|Mum rang every Sunday\nHome|9|I ate alone most nights",
    `
Theme       Said by     Example
                        Rent took all
~Money       11
~                        that I had
                        Mum rang every
~Family      6
~                        Sunday
                        I ate alone
~Home        9
~                        most nights`,
  );
  await gives(
    "middles: shares under their counts in some of the cells",
    "Lunch|Never|Often|Always\nSoup|21 (18%)|52 (43%)|6 (5%)\nRoll|33 (28%)|49 (41%)|7 (6%)\nSalad|9 (8%)|31 (26%)|13 (11%)",
    `
Lunch      Never         Often     Always
                         52
~Soup       21 (18%)                6 (5%)
~                        (43%)
                         49
~Roll       33 (28%)                7 (6%)
~                        (41%)
                         31
~Salad      9 (8%)                  13 (11%)
~                        (26%)`,
  );
  await gives(
    "middles, near miss: rows set close are rows all the same",
    "Site|Fish|Depth\nWeir|14|1.9\nFord|3|0.8\nLock|21|2.2",
    `
Site       Fish      Depth
^Weir      14        1.9
^Ford      3         0.8
^Lock      21        2.2`,
  );
  await gives(
    "middles, near miss: the name of a group just over its first row",
    "Site|Fish|Depth\nUpstream||\nWeir|14|1.9\nFord|3|0.8\nDownstream||\nLock|21|2.2\nMouth|30|4.1",
    `
Site       Fish      Depth
Upstream
Weir       14        1.9
Ford       3         0.8
Downstream
Lock       21        2.2
Mouth      30        4.1`,
  );

  /* Lines numbered down the side, matrices, and tables with nothing over them. */
  await gives(
    "not a table: verse with its lines numbered",
    "",
    `
The river took the bridge that year          1
and no one built another there               2
by boat or on the coldest days               3
on foot with sacking round our shoes         4`,
  );
  await gives(
    "not a table: verse numbered in fives",
    "",
    `
The river took the bridge that year          5
and no one built another there               10
by boat or on the coldest days               15`,
  );
  await gives(
    "not a table: a matrix in an equation",
    "",
    `
      1      4      7
A =   2      5      8
      3      6      9`,
  );
  await gives(
    "numbered lines, near miss: counts that only happen to rise",
    "Site|Fish\nWeir|1\nFord|2\nLock|3",
    `
Site       Fish
Weir       1
Ford       2
Lock       3`,
  );

  /* The first column's name on a line of its own, over the ruled line. */
  await gives(
    "the first column's name under the others",
    "city|rides|minutes\nLeeds|412|18.2\nHull|288|16.7\nYork|530|21.4",
    `
           rides     minutes
city
===============================
Leeds      412       18.2
Hull       288       16.7
York       530       21.4`,
  );
  await gives(
    "the first column's name, near miss: the name of a group under the ruled line",
    "|rides|minutes\nNorth||\nLeeds|412|18.2\nHull|288|16.7\nYork|530|21.4",
    `
           rides     minutes
===============================
North
Leeds      412       18.2
Hull       288       16.7
York       530       21.4`,
  );

  /* "Continued on next page" under a table, and "(continued)" over the rest of it. */
  {
    const top = "Table 1: Scores\nCode       Before     After",
      a = "P1         41         55\nP2         38         61",
      b = "P3         50         58\nP4         47         49",
      both = "Table 1: Scores\nCode|Before|After\nP1|41|55\nP2|38|61\nP3|50|58\nP4|47|49";
    await gives(
      "goes on: said under it and over it",
      both,
      `${top}\n${a}\nContinued on next page`,
      `Table 1 (continued)\nCode       Before     After\n${b}`,
    );
    await gives(
      "goes on: said under it in brackets",
      both,
      `${top}\n${a}\n(continued overleaf)`.replace("overleaf", "on the next page"),
      `Code       Before     After\n${b}`,
    );
    await gives(
      "goes on, near miss: words under it that begin the same way",
      "Table 1: Scores\nCode|Before|After\nP1|41|55\nP2|38|61\n--\nCode|Before|After\nP3|50|58\nP4|47|49",
      `${top}\n${a}\n\nContinued practice at home made the most of the change we saw in June and July.`,
      `Code       Before     After\n${b}`,
    );
  }

  /* Pieces of text set small, raised, or spread to both edges of a cell. */
  type Bit = [s: string, x: number, y: number, fs?: number, w?: number];
  const bits = async (l: Bit[], info: { Creator?: string } = {}) =>
    (
      await readPages(
        {
          numPages: 1,
          getMetadata: async () => ({ info }),
          getPage: async () => ({
            getTextContent: async () => ({
              items: l.map(([str, x, y, fs = 10, w], k) => ({
                str,
                transform: [fs, 0, 0, fs, x, y],
                width: w ?? ([...str].reduce((q, ch) => q + WIDE(ch), 0) / 1000) * fs,
                hasEOL: Math.abs((l[k + 1]?.[2] ?? 0) - y) > 6,
                fontName: "f1",
              })),
            }),
            getOperatorList: async () => ({ fnArray: [], argsArray: [] }),
          }),
        },
        ops,
        "a.pdf",
      )
    ).tables
      .map((t) => show(t.raw))
      .join("\n--\n");
  const BODY: Bit[] = [
    ["Weir", 50, 680],
    ["14", 150, 680],
    ["1.9", 250, 680],
    ["Ford", 50, 663],
    ["3", 150, 663],
    ["0.8", 250, 663],
  ];
  const over2 = async (rule: string, head: string, ...l: Bit[]) => {
    const got = await bits([["Site", 50, 700], ...l, ["Depth", 250, 700], ...BODY]);
    is(rule, got === `Site|${head}|Depth\nWeir|14|1.9\nFord|3|0.8`, got);
  };
  await over2("raised: a ring after its number", "At 25\u00b0C", ["At 25", 150, 700, 10, 25], ["\u25e6", 175, 704, 7, 4], ["C", 179, 700]);
  await over2(
    "raised: a ring after a space, touching the letter",
    "At 25 \u00b0C",
    ["At 25", 150, 700, 10, 25],
    ["\u25e6", 179, 704, 7, 4],
    ["C", 183, 700],
  );
  await over2(
    "raised: a power hardly smaller than its word",
    "Area (m\u00b2)",
    ["Area (m", 150, 700, 10, 34],
    ["2", 184, 704.4, 8.9, 5],
    [")", 189, 700],
  );
  await over2(
    "raised: a charge after a lowered number",
    "SO4\u00b2\u207b",
    ["SO", 150, 700, 10, 14],
    ["4", 164, 698.5, 7, 4],
    ["2\u2212", 168, 704, 7, 8],
  );
  await over2("raised: stars drawn as signs of a sum", "Fish**", ["Fish", 150, 700, 10, 20], ["\u2217\u2217", 170, 704, 7, 8]);
  await over2("raised: an isotope's number before its letter", "\u00b9\u2074C (Bq)", ["14", 150, 704, 9, 9], ["C (Bq)", 159, 700, 10, 32]);
  await over2("raised: an isotope's number, hardly smaller", "\u00b9\u00b3\u00b9I dose", ["131", 150, 704.5, 9.7, 16], ["I dose", 166, 700, 10, 30]);
  await over2("raised, near miss: a number before a word that is no element", "14 Cats", ["14", 150, 700, 10, 11], ["Cats", 165, 700]);
  await over2("raised, near miss: a note's number after a number", "In 2024", ["In 2024", 150, 700, 10, 34], ["1", 184, 704, 7, 4]);
  await over2("raised, near miss: a number of full size on the same line", "Lake 2", ["Lake", 150, 700, 10, 22], ["2", 175, 700]);
  {
    const row = (y: number, name: Bit[], a: string, b: string): Bit[] => [...name, [a, 250, y], [b, 320, y]],
      head: Bit[] = [
        ["Check", 50, 700],
        ["May", 250, 700],
        ["June", 320, 700],
      ];
    // Two lines filled to the same edge, at 170, and each goes on under itself.
    const spread = [
      ...head,
      ...row(
        683,
        [
          ["Falls", 50, 683, 10, 24],
          ["risk", 98, 683, 10, 18],
          ["scored", 140, 683, 10, 30],
        ],
        "13",
        "20",
      ),
      ["within six hours", 50, 671, 10, 72] as Bit,
      ...row(
        654,
        [
          ["Blood pressure", 50, 654, 10, 70],
          ["read", 150, 654, 10, 20],
        ],
        "8",
        "17",
      ),
      ["taken twice", 50, 642, 10, 52] as Bit,
      ...row(625, [["Bell in reach", 50, 625, 10, 58]], "18", "22"),
    ];
    const got = await bits(spread);
    is(
      "spread: names set to both edges are one cell each",
      got === "Check|May|June\nFalls risk scored within six hours|13|20\nBlood pressure read taken twice|8|17\nBell in reach|18|22",
      got,
    );
    const apart = await bits([
      ["Region", 50, 700],
      ["Shop", 130, 700],
      ["May", 250, 700],
      ...row(
        683,
        [
          ["North", 50, 683, 10, 28],
          ["Leeds", 130, 683, 10, 28],
        ],
        "13",
        "",
      ).slice(0, 3),
      ...row(
        666,
        [
          ["North", 50, 666, 10, 28],
          ["York", 130, 666, 10, 24],
        ],
        "8",
        "",
      ).slice(0, 3),
      ...row(
        649,
        [
          ["South", 50, 649, 10, 28],
          ["Bath", 130, 649, 10, 22],
        ],
        "18",
        "",
      ).slice(0, 3),
    ]);
    is("spread, near miss: two columns of names stay two", apart === "Region|Shop|May\nNorth|Leeds|13\nNorth|York|8\nSouth|Bath|18", apart);
  }
  {
    const cut = (a: string, b: string, more: Bit[] = []): Bit[] => [
      ...more,
      ["Check", 50, 700],
      ["May", 200, 700],
      ["June", 260, 700],
      [a, 50, 683],
      ["13", 200, 683],
      ["20", 260, 683],
      [b, 50, 671],
      ["Bell", 50, 654],
      ["8", 200, 654],
      ["17", 260, 654],
    ];
    const first = async (l: Bit[], info?: { Creator?: string }) => (await bits(l, info)).split("\n")[1]!.split("|")[0]!,
      TEX = { Creator: "TeX" };
    const list: [string, string, string][] = [
      ["Risk com-", "pleted", "Risk completed"],
      ["Form docu-", "mented", "Form documented"],
      ["Low self-", "esteem", "Low self-esteem"],
      ["Any part-", "time work", "Any part-time work"],
    ];
    for (const [a, b, want] of list) {
      const got = await first(cut(a, b), TEX);
      is(`cut words, from TeX: ${want}`, got === want, got);
    }
    const plain = await first(cut("A nurse-", "led clinic"));
    is("cut words, near miss: another program's hyphen is the writer's own", plain === "A nurse-led clinic", plain);
    const seen = await first(cut("Risk com-", "pleted", [["Each form was completed by the ward.", 50, 760]]));
    is("cut words: the whole word stands elsewhere", seen === "Risk completed", seen);
  }
  {
    const sheet = (notes: string[]): Bit[] => [
      ["Site", 50, 700],
      ["Lead (mg)", 110, 700, 10, 48],
      ["Notes", 171, 700],
      ...notes.flatMap((t, k): Bit[] => [
        ["Weir", 50, 685 - k * 15],
        [`${k + 4}.1 ${t}`, 155, 685 - k * 15],
      ]),
    ];
    const got = await bits(sheet(["clear", "low water", "after rain", "clear"]));
    is(
      "a printed sheet: a number against the words of the next cell",
      got === "Site|Lead (mg)|Notes\nWeir|4.1|clear\nWeir|5.1|low water\nWeir|6.1|after rain\nWeir|7.1|clear",
      got,
    );
    const unit = await bits(sheet(["mg", "mg", "mg", "mg"]));
    is("a printed sheet, near miss: a unit after its number", !/\|4\.1\|mg/.test(unit), unit);
  }

  /* A Word file's cells: powers, lowered figures, words half in bold, and headings over two rows. */
  {
    const cell = (s: string) => htmlTables(`<table><tr><td><p>${s}</p></td></tr><tr><td>x</td></tr></table>`)[0]![0]![0]!;
    for (const [html, want] of [
      ["Volume (cm<sup>3</sup>)", "Volume (cm\u00b3)"],
      ["Rate (s<sup>\u22121</sup>)", "Rate (s\u207b\u00b9)"],
      ["MnO<sub>2</sub>", "MnO2"],
      ["<strong>To</strong>tal", "Total"],
      ["0.42<sup>**</sup>", "0.42**"],
      ["1,204<sup>1</sup>", "1,204"],
      ["<p>May</p><p>June</p>", "May June"],
      ["a<br />b", "a b"],
    ] as const)
      is(`word cell: ${want}`, cell(html) === want, cell(html));
    const grid = [
        ["Metal", "25 \u00b0C", "", "35 \u00b0C"],
        ["", "Rate", "Fit", "Rate", "Fit"],
        ["Iron", "0.21", "0.98", "0.40", "0.97"],
        ["Zinc", "0.15", "0.99", "0.31", "0.99"],
        ["Tin", "0.11", "0.97", "0.22", "0.98"],
      ],
      merged = (r: number, c: number) => (r ? undefined : c === 1 || c === 2 ? "25 \u00b0C" : c === 3 || c === 4 ? "35 \u00b0C" : undefined);
    const w = headed(grid, { kind: "doc-table", file: "a.docx" }, { merged })[0]!;
    is(
      "word: headings over two rows, the last of them too",
      w.head.join("|") === "Metal|25 \u00b0C / Rate|25 \u00b0C / Fit|35 \u00b0C / Rate|35 \u00b0C / Fit" && w.rows.length === 3,
      w.head.join("|"),
    );
    const title = headed(
      [["Fish in June"], ["Site", "Fish"], ["Weir", "14"], ["Ford", "3"]],
      { kind: "doc-table", file: "a.docx" },
      {
        merged: (r) => (r ? undefined : "Fish in June"),
      },
    )[0]!;
    is("word, near miss: a title across the whole table is no heading", title.head.join("|") === "Site|Fish", title.head.join("|"));
  }
});
