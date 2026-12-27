import { test } from "@playwright/test";
import { is as says } from "./graphs";
import { readCsv } from "../lib/graphs/read";
import { readAll } from "../lib/graphs/read-all";
import { toTable, type Table } from "../lib/graphs/table";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";
import { book, type Put } from "./fixtures/graphs/cases/book";

/**
 * Round 40, the odd files tried a second time: each case looks like one that the rules of this round are for, and is something else. Beside it stands the real one, so that no
 * mend takes the rule away. Every file here is made up.
 */
test("round 40, the odd files tried a second time", async () => {
  const is = (name: string, ok: boolean, got?: unknown) => says(name, ok, typeof got === "string" ? got : JSON.stringify(got)),
    all = (...l: string[]): Table[] => readCsv(l.join("\n"), "a.csv").map((t, k) => toTable(t, `T${k + 1}`, [])!),
    one = (...l: string[]): Table => all(...l)[0]!,
    nums = (t: Table, c: number): string => [...(t.cols[c]!.num ?? [])].map((v) => (Number.isNaN(v) ? "-" : v)).join();

  /* Rows under the table. */
  {
    const pots = ["quay,pots,kg", "Apple Row,12,3.4", "Bridge St,15,2.9", "Canal Rd,9,4.1", "Dock End,20,3.3"];
    is("a starred last row with its readings is a row", one(...pots, "*Ferry Gate,31,5.2").n === 5);
    is("what the star means is none", one(...pots, "* hauled twice, once in fog").n === 4, one(...pots, "* hauled twice, once in fog").cols[0]!.raw);
    is(
      "a place with a long name and no readings is a place",
      one("tower,bells,note", "Ash,6,ok", "Bow,8,ok", "Cole,5,ok", "Dene,10,ok", "", "St Mary at the Hill,silent,cracked").n === 5,
    );
    is("a sentence cut up by its commas is a note", one(...pots, "", "Pots were counted by eye, twice, in the north light.").n === 4);
    is(
      "where every name has a colon, the last is a row too",
      one("pot,glaze,cracks", "a:,ash,3", "b:,tin,4", "c:,salt,5", "d:,ash,2", "", "e:,,6").n === 5,
    );
    is("250 among 240, 250 and 260 is a stall that gave no name", one("stall,buns", "A,240", "B,250", "C,260", "D,250", ",250").n === 5);
    is("an average with a decimal more than the rows is worked out", one("stall,buns", "A,240", "B,251", "C,260", "D,250", ",250.25").n === 4);
  }
  /* Names on lines of their own, and names written once. */
  {
    const boats = (a: string, b: string) =>
      one("boat,crew,hours", `${a},,`, "Boat B,3,5", "Boat C,4,6", "Boat D,3,7", `${b},,`, "Boat F,3,4", "Boat G,4,8", "Boat H,3,6");
    is(
      "a boat that never left is no group of the boats under it",
      !boats("Boat A", "Boat E").cols.some((c) => c.name === "group"),
      boats("Boat A", "Boat E").cols.map((c) => c.raw),
    );
    is(
      "two harbours over their boats are",
      boats("Harbour 1", "Harbour 2").cols.at(-1)!.levels?.join() === "Harbour 1,Harbour 2",
      boats("Harbour 1", "Harbour 2").cols.map((c) => c.raw),
    );
    const sky = one("site,sky,eggs", "A,windy,1", "B,,2", "C,,3", "D,calm,1", "E,,2", "F,,3");
    is("the sky over one site is said of that site alone", sky.cols[1]!.raw.join() === "windy,,,calm,,", sky.cols[1]!.raw);
    const feed = one("plot,feed,dose,cm", "1,Straw,0,5.2", "2,,5,6.1", "3,,10,7.0", "4,Kelp,0,5.1", "5,,5,7.7", "6,,10,8.8");
    is(
      "a feed written once over the same three doses is all of theirs",
      feed.cols[1]!.raw.join() === "Straw,Straw,Straw,Kelp,Kelp,Kelp",
      feed.cols[1]!.raw,
    );
  }
  /* One table and several. */
  {
    const eels = ["day,eels,crabs", "Mon,3,4", "Tue,5,2", "Wed,2,6", ""];
    is("Thursday after an empty line is a day and no heading", all(...eels, "Thu,none,seen", "Fri,4,4", "Sat,6,1").length === 1);
    is("other headings after an empty line are another table's", all(...eels, "weir,litres,hours", "X,120,3", "Y,150,4", "Z,90,2").length === 2);
    const rain = ["gauge,mm,days", "A,12,3", "B,15,4", "C,9,2", "", "gauge,mm,days"];
    is(
      "the same headings again over other gauges go on with the table",
      all(...rain, "D,13,3", "E,16,4", "F,8,2")
        .map((t) => t.n)
        .join() === "6",
      all(...rain, "D,13,3", "E,16,4", "F,8,2").map((t) => t.n),
    );
    is(
      "over the same gauges they are a second table",
      all(...rain, "A,13,3", "B,16,4", "C,8,2")
        .map((t) => t.n)
        .join() === "3,3",
    );
    const seals = one(
      "week,seals,pups,,watcher,sky",
      "1,12,3,,Jo,calm",
      "2,14,4,,Al,wind",
      "3,11,5,,Jo,calm",
      "4,16,6,,,",
      "5,17,8,,,",
      "6,15,9,,,",
      "7,12,9,,,",
    );
    is(
      "who watched in the first weeks stays beside those weeks",
      seals.cols.some((c) => c.name === "watcher"),
      seals.cols.map((c) => c.name),
    );
    const birds = one("Week 1", "bird,seen", "wren,3", "robin,5", "tit,6", "", "Week 2", "bird,seen", "wren,4", "robin,7", "tit,2");
    is(
      "two weeks of a list of two columns are two weeks",
      birds.n === 6 && birds.cols.at(-1)!.levels?.join() === "Week 1,Week 2",
      birds.cols.map((c) => c.raw),
    );
  }
  /* Headings. */
  {
    const rows: Put[][] = [
        ["Eel", 14, 28, 15, 33],
        ["Bream", 9, 31, 10, 30],
        ["Perch", 11, 25, 13, 27],
      ],
      sheet = async (l: Put[][], merged: string[]) => (await readAll([await book("fish.xlsx", [{ name: "Sheet1", rows: l, merged }])])).tables[0]!,
      none = await sheet([[null, "Mill", null, "Weir", null], [null, 12, 30, 14, 35], ...rows], ["B1:C1", "D1:E1"]),
      two = await sheet([["Fish", "Mill", null, "Weir", null], [null, 5, 10, 5, 10], ...rows], ["B1:C1", "D1:E1"]);
    is(
      "a first row that somebody gave no name keeps its readings",
      none.n === 4,
      none.cols.map((c) => c.name),
    );
    is(
      "numbers that come back under both groups are headings",
      two.n === 3 && /Mill.*5/.test(two.cols[1]!.name),
      two.cols.map((c) => c.name),
    );
    const house = await sheet(
      [
        ["Greenhouse", "Temperature", null],
        [null, "Mon", "Tue"],
        ["Fern", 18.2, 19.1],
        ["Palm", 22.5, 23],
        ["Moss", 15.1, 15.9],
      ],
      ["B1:C1", "A1:A2"],
    );
    is(
      "a name joined down over the names is their heading",
      house.cols[0]!.name === "Greenhouse",
      house.cols.map((c) => c.name),
    );
  }
  /* Cells. */
  {
    const flown = (...d: string[]) => one("day,kites", ...d.map((s, i) => `${s},${3 + i}`)).cols[0]!,
      full = ["1 Mar 2025", "12 Apr 2025", "9 May 2025", "20 Jun 2025", "2 Aug 2025", "15 Sep 2025", "9 Nov 2025", "14 Dec 2025"];
    is("10 Feb under December is the next year's, which nobody wrote", Number.isNaN(flown(...full, "10 Feb").num![8]!), flown(...full, "10 Feb").raw);
    is("20 Dec under 14 December is this year's", !Number.isNaN(flown(...full, "20 Dec").num![8]!));
    const pair = (...l: string[]) => one("game,score", ...l.map((s, i) => `${i + 1},"${s}"`)).cols[1]!;
    is(
      "21,15 and 21,18 are the scores of two games",
      !pair("21,15", "21,18", "19,21", "21,12", "22,20", "21,17").num,
      pair("21,15", "21,18", "19,21", "21,12", "22,20", "21,17").type,
    );
    is("10,12 and 11,14 are two rooms each", !pair("10,12", "11,12", "10,14", "12,13", "11,15", "10,11").num);
    is("12,5 and 11,9 are decimals", pair("12,5", "13,1", "11,9", "10,2", "12,7").num?.[2] === 11.9);
    const semi = (...l: string[]) => nums(one("thing;amount;price", ...l), 1);
    is(
      "1.421 down a column of densities has a decimal point",
      semi("Heather;1.421;12,5", "Lime;1.392;11,8", "Clover;1.405;10,9", "Ivy;1.433;12,2") === "1.421,1.392,1.405,1.433",
      semi("Heather;1.421;12,5", "Lime;1.392;11,8", "Clover;1.405;10,9", "Ivy;1.433;12,2"),
    );
    is(
      "and so have masses from 2 g to 25 g",
      semi("r1;2.105;12,5", "r2;12.340;11,8", "r3;25.118;10,9", "r4;3.018;13,1") === "2.105,12.34,25.118,3.018",
    );
    is(
      "beside a plain 980 the dot parts thousands",
      semi("Ulm;1.421;12,5", "Hof;980;11,8", "Jena;2.310;10,9", "Kiel;3.018;13,1") === "1421,980,2310,3018",
    );
  }
  is("1.200,5 can only be twelve hundred and a half", nums(one("day;amount", "1;1,5", "2;2,5", "3;1.200,5", "4;3,5"), 1) === "1.5,2.5,1200.5,3.5");
  /* What a plan leaves out. */
  {
    const m = await withFile(
        "jars.csv",
        [
          ["jar", "height"],
          [1, 12.5],
          [2, 13.1],
          [3, 12.9],
          [4, 41.2],
          [5, 12.7],
          [6, 13.4],
        ],
        "# Dough\n\nJar 4 was read wrong.",
      ),
      left = (column: string, v: string) =>
        ask(m, {
          kind: "dots",
          title: "Dough rose about 13 cm",
          measure: "Height, cm",
          file: { table: "jars.csv", y: "height", x: "jar", leaveOut: [{ column, values: [v] }] },
        });
    is("17 that nobody measured is a wrong number, and is sent back", /has no "17"/.test(left("height", "17").cant), left("height", "17").cant);
    for (const v of ["42.1", "41", "4.12", "max", "the tall one"])
      is(`"${v}" may be meant for 41.2, and is sent back`, !!left("height", v).cant, left("height", v).words.slice(0, 80));
    is('"four" may be jar 4', !!left("jar", "four").cant);
    is("99 that nobody typed leaves nothing out", left("height", "99").v.length === 6, left("height", "99").cant);
    is("and neither does a total that isn't there", left("jar", "TOTAL").v.length === 6, left("jar", "TOTAL").cant);
  }
  /* Shares and events. */
  {
    const rows = (empty: string) => [
        ["who", "liked"],
        ...Array.from({ length: 30 }, (_, i) => [`p${i + 1}`, i < 18 ? "yes" : i < 27 ? "no" : empty]),
      ],
      share = async (empty: string, text: string) =>
        ask(await withFile("walk.csv", rows(empty), `# Walk\n\n${text}`), {
          kind: "shares",
          title: "Most liked the walk",
          measure: "Share who liked it, %",
          file: { table: "walk.csv", y: "liked", how: "share", values: ["yes"] },
        }).words;
    for (const text of ["A survey of 30 people.", "People were asked, n = 30.", "It was a walk of 30 minutes."])
      is(`"${text}" says nothing of what a share is out of`, /18 of 27/.test(await share("n/a", text)), await share("n/a", text));
    is('"18 of 30" does', /18 of 30/.test(await share("n/a", "18 of 30 liked it.")));
    is(
      "and counts empty cells too, which is said",
      /18 of 30/.test(await share("", "18 of 30 liked it.")) &&
        /3 answers are left empty in the file, and are counted/.test(await share("", "18 of 30 liked it.")),
      await share("", "18 of 30 liked it."),
    );
    is("where nothing says so, an empty cell is no answer", /18 of 27/.test(await share("", "Most people liked it.")));
    const finds = async (head: string[]) =>
      ask(
        await withFile(
          "finds.csv",
          [
            head,
            ["2025-03-01", "flint", "Ann Moss"],
            ["2025-03-08", "sherd", "Bo Lark"],
            ["2025-04-02", "flint", "Cy Reed"],
            ["2025-05-19", "coin", "Di Frost"],
            ["2025-06-11", "sherd", "Ed Vale"],
          ],
          "# Finds\n\nFinds came all spring.",
        ),
        { kind: "dates", title: "Finds came all spring", file: { table: "finds.csv", x: "found" } },
      );
    is(
      "a flint isn't called by the name of who found it",
      !!(await finds(["found", "what", "found by"])).cant,
      (await finds(["found", "what", "found by"])).words.slice(0, 200),
    );
    is(
      "a column of names that belong to the events names them",
      !(await finds(["found", "what", "label"])).cant,
      (await finds(["found", "what", "label"])).cant,
    );
  }
  /* The two scales of a cloud, and days along the bottom. */
  {
    const m = await withFile(
        "buoys.csv",
        [
          ["depth (m)", "cost (£)"],
          [5, 900],
          [9, 700],
          [14, 650],
          [20, 400],
          [26, 380],
        ],
        "# Buoys\n\nDeeper buoys cost less.",
      ),
      cloud = (across: string[], called: { value: string; name: string }[] = []) => {
        const a = ask(m, {
          kind: "cloud",
          title: "Deeper buoys cost less",
          measure: "Cost and depth",
          across,
          file: { table: "buoys.csv", y: "cost (£)", x: "depth (m)", called },
        });
        return a.cant || a.words;
      },
      right = /£1,000 Cost, £ .*25 Depth, m/;
    is("names given the wrong way round stand at their own scales", right.test(cloud(["Cost, £", "Depth, m"])), cloud(["Cost, £", "Depth, m"]));
    is("names given the right way round stay", right.test(cloud(["Depth, m", "Cost, £"])));
    is(
      "the plan's own names for the columns say it too",
      /£1,000 How dear, £ .*25 How deep, m/.test(
        cloud(
          ["How dear", "How deep"],
          [
            { value: "depth (m)", name: "How deep" },
            { value: "cost (£)", name: "How dear" },
          ],
        ),
      ),
    );
    const d = await withFile(
        "oven.csv",
        [
          ["day", "oven"],
          ["2025-03-01", 200],
          ["2025-03-05", 210],
          ["2025-04-02", 204],
          ["2025-04-20", 220],
          ["2025-05-03", 230],
        ],
        "# Oven\n\nIt got hotter.",
      ),
      days = ask(d, { kind: "cloud", title: "The oven got hotter", measure: "Oven", file: { table: "oven.csv", y: "oven", x: "day" } }).words;
    is("a cloud over days has days along the bottom", /Mar Apr May/.test(days) && !/20,1\d\d/.test(days), days);
  }
});
