import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import JSZip from "jszip";
import { readAll } from "../lib/graphs/read-all";
import { readFile, type RawTable, type ReadFile } from "../lib/graphs/read";
import { is as check } from "./graphs";
import { SMALL } from "./fixtures/graphs/cases/where";

/** Files made by the programs students use, in test/files, read back: Office charts and slides, SPSS, Stata, R, MATLAB, old Excel, OpenDocument and JSON. Then the same files cut short and lied about. */
test("files from Office, SPSS, Stata, R, MATLAB, old Excel, OpenDocument and JSON, whole, cut short and lied about", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 900));
  const raw = (name: string): Uint8Array<ArrayBuffer> => new Uint8Array(readFileSync(join(SMALL, name))),
    read = (name: string, bytes: Uint8Array = raw(name)): Promise<ReadFile> => readFile({ name, bytes });
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b),
    part = (r: ReadFile, p: string) => r.tables.find((t) => t.from.part === p),
    col = (t: RawTable | undefined, head: string) => {
      const i = t?.head.indexOf(head) ?? -1;
      return i < 0 ? undefined : t!.rows.map((q) => q[i]);
    };
  /** A zip with some of its parts changed. */
  async function rezip(name: string, edit: (z: JSZip) => Promise<void> | void): Promise<Uint8Array<ArrayBuffer>> {
    const z = await JSZip.loadAsync(raw(name));
    await edit(z);
    return new Uint8Array(await z.generateAsync({ type: "uint8array", compression: "DEFLATE" }));
  }

  /* ---- charts and slides ---- */
  {
    const r = await read("deck.pptx"),
      bed = part(r, "chart on slide 1"),
      light = part(r, "chart on slide 2"),
      ward = part(r, "slide 3"),
      two = part(r, "slide 4"),
      rent = part(r, "chart on slide 5");
    is("deck: nothing is wrong with it", r.problems.length === 0, r.problems);
    is(
      "deck: a column chart's names and both its lines",
      same(bed?.head, ["Bed", "Yield / Compost (kg)", "Yield / No compost (kg)"]) &&
        same(bed?.rows, [
          ["Bed A", "4.2", "3.1"],
          ["Bed B", "5.1", "3.3"],
          ["Bed C", "4.8", "2.9"],
        ]),
      bed,
    );
    is("deck: its title", bed?.caption === "Yield by bed", bed);
    is(
      "deck: a scatter with its own places for each line",
      same(light?.head, ["Light (klx)", "Growth (cm)", "Set"]) && light!.rows.length === 7 && same(light!.rows[6], ["55", "3.6", "Mint"]),
      light,
    );
    is("deck: a chart with no title takes the slide's", light?.caption === "Light and growth", light);
    is(
      "deck: a slide's table",
      same(ward?.head, ["Ward", "Before", "After"]) && same(ward!.rows[3], ["Elm & Oak", "11", "4"]) && ward!.caption === "Falls on four wards",
      ward,
    );
    is(
      "deck: joined headings over two rows",
      same(two?.head, ["Group", "2023 / Test 1", "2023 / Test 2", "2024 / Test 1", "2024 / Test 2"]) && two!.rows.length === 2,
      two,
    );
    is("deck: bubbles keep their size", same(rent?.rows[1], ["20", "4.1", "9"]) && same(rent!.head, ["Distance (km)", "Rent", "Size"]), rent);
    is(
      "deck: the sheet behind each chart isn't read twice",
      r.tables.length === 5,
      r.tables.map((t) => t.from.part),
    );
    is(
      "deck: the words on the slides and in the notes",
      /Compost raised the yield/.test(r.text) && /dropped on three of the four wards/.test(r.text),
      r.text,
    );
  }
  {
    const r = await read("report-charts.docx"),
      by = part(r, "chart 1"),
      run = part(r, "chart 2"),
      went = part(r, "chart 3"),
      under = part(r, "a sheet kept inside it");
    is(
      "report: charts are counted down the page",
      by?.caption === "Visitors by season" && run?.caption === "Mean sprint time by warm-up",
      r.tables.map((t) => [t.from.part, t.caption]),
    );
    is(
      "report: names in two rows under the axis",
      same(by?.head, ["Year", "Name", "Visitors"]) &&
        same(by?.rows, [
          ["2023", "Spring", "120"],
          ["2023", "Summer", "340"],
          ["2024", "Spring", "150"],
          ["2024", "Summer", "410"],
        ]),
      by,
    );
    is(
      "report: error bars are a column",
      same(run?.head, ["Warm-up", "Sprint time (s)", "Error"]) && same(run!.rows[2], ["15 min", "4.4", "0.15"]),
      run,
    );
    const m = await readAll([{ name: "report-charts.docx", bytes: raw("report-charts.docx") }]),
      w = m.tables.find((t) => t.from.part === "chart 2");
    is(
      "report: error bars are no readings, and a group called None is a name",
      w?.cols.find((c) => c.name === "Error")?.errorOf === "Sprint time (s)" &&
        w.cols.find((c) => c.name === "Error")!.type === "other" &&
        w.cols[0]!.type !== "number" &&
        w.cols[0]!.raw[0] === "None" &&
        w.cols[0]!.gaps === 0,
      w?.cols.map((c) => [c.name, c.type, c.errorOf, c.gaps]),
    );
    is(
      "report: dates and percentages as the chart shows them",
      same(went?.rows[1], ["2024-02-01", "84.5%", "90%"]) && went!.head[0] === "Month",
      went,
    );
    is("report: the readings behind a chart of means", under?.rows.length === 12 && same(under.head, ["Runner", "Warm-up", "Sprint (s)"]), under);
    is("report: its words still come first", /Twelve runners/.test(r.text) && r.problems.length === 0, r.problems);
  }
  {
    const r = await read("charts.xlsx"),
      hid = part(r, "chart 2");
    is(
      "workbook: a chart of a sheet that was read isn't read twice",
      r.tables.length === 2 && !part(r, "chart 1"),
      r.tables.map((t) => t.from.part),
    );
    is(
      "workbook: a chart of a hidden sheet is",
      same(hid?.head, ["Caffeine (mg)", "Reaction (ms)", "Error up", "Error down"]) && same(hid!.rows[0], ["0", "412", "11", "9"]),
      hid,
    );
  }
  {
    // openpyxl and Google write a chart with no letters before its tags, and box plots have a form of their own.
    const strip = await rezip("deck.pptx", async (z) => {
      for (const n of Object.keys(z.files).filter((q) => /charts\/chart\d+\.xml$/.test(q)))
        z.file(n, (await z.file(n)!.async("string")).replace(/<(\/?)c:/g, "<$1"));
    });
    is("a chart with no letters before its tags", same(part(await read("deck.pptx", strip), "chart on slide 1")?.rows[0], ["Bed A", "4.2", "3.1"]));
    const box = `<cx:chartSpace xmlns:a="a" xmlns:cx="cx"><cx:chartData><cx:data id="0"><cx:strDim type="cat"><cx:lvl ptCount="4"><cx:pt idx="0">Oak</cx:pt><cx:pt idx="1">Oak</cx:pt><cx:pt idx="2">Ash</cx:pt><cx:pt idx="3">Ash</cx:pt></cx:lvl></cx:strDim><cx:numDim type="val"><cx:lvl ptCount="4" formatCode="General"><cx:pt idx="0">12.5</cx:pt><cx:pt idx="1">14</cx:pt><cx:pt idx="2">9.25</cx:pt><cx:pt idx="3">8</cx:pt></cx:lvl></cx:numDim></cx:data></cx:chartData><cx:chart><cx:title><cx:tx><cx:rich><a:p><a:r><a:t>Girth of trees</a:t></a:r></a:p></cx:rich></cx:tx></cx:title><cx:plotArea><cx:plotAreaRegion><cx:series layoutId="boxWhisker"><cx:tx><cx:txData><cx:v>Girth (cm)</cx:v></cx:txData></cx:tx><cx:dataId val="0"/></cx:series></cx:plotAreaRegion></cx:plotArea></cx:chart></cx:chartSpace>`;
    const t = (
      await read(
        "report-charts.docx",
        await rezip("report-charts.docx", (z) => {
          z.file("word/charts/chartEx1.xml", box);
        }),
      )
    ).tables.find((q) => q.caption === "Girth of trees");
    is("a box plot keeps its readings", same(t?.head, ["Group", "Girth (cm)"]) && same(t!.rows[2], ["Ash", "9.25"]), t);
  }
  {
    const chart = "ppt/charts/",
      first = (z: JSZip) =>
        Object.keys(z.files)
          .filter((n) => n.startsWith(chart) && n.endsWith(".xml") && !n.includes("rels"))
          .sort()[0]!;
    const gone = part(
      await read(
        "deck.pptx",
        await rezip("deck.pptx", async (z) => {
          for (const n of Object.keys(z.files).filter((q) => /charts\/chart\d+\.xml$/.test(q))) {
            const x = await z.file(n)!.async("string");
            if (x.includes("Basil"))
              z.file(
                n,
                x.replace(/<c:pt idx="\d+">\s*<c:v>[\d.]+<\/c:v>\s*<\/c:pt>/g, (m, at: number) => (at < x.indexOf("Mint") ? "" : m)),
              );
          }
        }),
      ),
      "chart on slide 2",
    );
    is(
      "a line with no numbers is said to have none",
      gone?.rows.length === 4 && gone.notes?.[0] === '"Basil" is in the chart, and the file holds no numbers for it.',
      gone,
    );
    const lied = await read(
      "deck.pptx",
      await rezip("deck.pptx", async (z) => {
        const n = first(z);
        z.file(
          n,
          (await z.file(n)!.async("string")).replace(/ptCount val="\d+"/g, 'ptCount val="4000000000"').replace(/idx="2"/g, 'idx="3999999999"'),
        );
      }),
    );
    is("a chart that claims four billion points", (lied.tables.find((t) => t.caption === "Yield by bed")?.rows.length ?? 0) <= 3, lied.tables.length);
    const open = await read(
      "deck.pptx",
      await rezip("deck.pptx", (z) => {
        z.file(first(z), "<c:chartSpace><c:plotArea>" + '<c:barChart><c:ser><c:val><c:pt idx="0">'.repeat(80_000));
      }),
    );
    is("a chart of tags that never close loses that chart alone", open.tables.length >= 4, open.tables.length);
    const t0 = performance.now(),
      lots = await read(
        "deck.pptx",
        await rezip("deck.pptx", (z) => {
          z.file("ppt/slides/slide1.xml", "<p:sp><a:p><a:fld><a:t>".repeat(100_000));
        }),
      );
    is(
      "a slide of tags that never close is quick",
      performance.now() - t0 < 4000 && lots.tables.length >= 3,
      `${(performance.now() - t0).toFixed(0)} ms, ${lots.tables.length}`,
    );
    const deep = await read(
      "report-charts.docx",
      await rezip("report-charts.docx", async (z) => {
        const inner = await rezip("charts.xlsx", (y) => {
          y.file("xl/embeddings/again.xlsx", raw("charts.xlsx"));
          y.file("word/embeddings/again.xlsx", raw("charts.xlsx"));
        });
        z.file("word/embeddings/Microsoft_Excel_Sheet1.xlsx", inner);
      }),
    );
    is(
      "a zip in a zip is read one deep",
      deep.tables.length <= 5,
      deep.tables.map((t) => t.from.part),
    );
    const bomb = await read(
      "deck.pptx",
      await rezip("deck.pptx", (z) => {
        z.file(first(z), new Uint8Array(60_000_000));
      }),
    );
    is(
      "a chart that unpacks to 60 MB is left out, and said",
      bomb.tables.length >= 4 && bomb.problems.some((p) => /couldn't be read/.test(p)),
      bomb.problems,
    );
    for (const name of ["deck.pptx", "report-charts.docx", "charts.xlsx"]) {
      const b = raw(name),
        r = await read(name, b.subarray(0, b.length >> 1));
      is(`${name} cut in half is refused in words`, !r.tables.length && r.problems.length === 1 && r.problems[0]!.includes(name), r.problems);
    }
  }

  /* ---- SPSS, Stata and R ---- */
  const LIKERT = ["Strongly disagree", "Disagree", "Neither", "Agree", "Strongly agree"];
  {
    const all = await Promise.all(["survey.sav", "survey-packed.sav", "survey.zsav"].map((n) => read(n))),
      t = all[0]!.tables[0];
    is(
      "SPSS: the question is the heading, and its short name is kept beside it",
      same(t?.head.slice(0, 5), [
        "ID",
        "Year of study",
        "I feel ready for placement",
        "I feel confident talking to patients",
        "Study time (hours)",
      ]) &&
        t!.codes?.[2] === "Q7_1" &&
        t!.codes[3] === "Q7_2_confidence_talking",
      t?.head,
    );
    is(
      "SPSS: coded answers are words, in the file's order",
      same(col(t, "I feel ready for placement")?.slice(0, 5), ["Agree", "Strongly agree", "Neither", "Agree", "Disagree"]) &&
        same(t!.order?.[2], LIKERT) &&
        same(t!.order?.[3], LIKERT),
      t?.order,
    );
    is(
      "SPSS: an answer marked as missing is a gap, and said",
      col(t, "I feel confident talking to patients")![5] === "" &&
        t!.notes!.some((n) => /10 answers the file marks as missing, such as "Prefer not to say"/.test(n)),
      t?.notes,
    );
    is(
      "SPSS: a scale with words at its ends keeps its numbers",
      col(t, "Enjoyment")![6] === "7" && t!.notes!.some((n) => n.includes('runs from 1 ("Not at all") to 7 ("Very much")')),
      t?.notes,
    );
    is(
      "SPSS: dates, blanks and long text",
      col(t, "Started")![1] === "2024-09-02" &&
        col(t, "Study time (hours)")![0] === "" &&
        col(t, "Home town")![2] === "Bradford-on-Avon" &&
        col(t, "Comment")![1] === "é" + "long words ".repeat(40).trim(),
      t?.rows[1],
    );
    is(
      "SPSS: packed, zipped and plain read alike",
      all.every((r) => same(r.tables[0]?.rows, t!.rows) && r.tables[0]!.rows.length === 60 && !r.problems.length),
      all.map((r) => r.problems),
    );
    const m = await readAll([{ name: "survey.sav", bytes: raw("survey.sav") }]),
      ready = m.tables[0]?.cols.find((c) => c.name === "I feel ready for placement");
    is(
      "SPSS: the engine puts the answers in order and knows the short name",
      same(ready?.levels, ["Disagree", "Neither", "Agree", "Strongly agree"]) && ready!.ordered === true && ready!.code === "Q7_1",
      ready && { ...ready, raw: 0, lv: 0 },
    );
  }
  {
    const like = (await read("survey.sav")).tables[0]!;
    for (const v of [10, 12, 13, 14, 15]) {
      const r = await read(`survey-stata${v}.dta`),
        t = r.tables[0];
      is(
        `Stata ${v}: the same table as SPSS's`,
        same(
          t?.rows.map((q) => [q[0], q[1], q[2], q[4], q[5], q[6], q[7]]),
          like.rows.map((q) => [q[0], q[1], q[2], q[4], q[5], q[6], q[7]]),
        ) &&
          same(t?.order?.[2], LIKERT) &&
          t!.codes?.[2] === "q7_1",
        t?.rows.slice(0, 2),
      );
    }
    const wet = "wet ".repeat(700).trim(),
      of = async (n: string) => (await read(n)).tables[0];
    const a = await of("plots-114.dta"),
      b = await of("plots-117.dta"),
      c = await of("plots-118.dta"),
      d = await of("plots-119.dta");
    is(
      "Stata: written the other way round",
      same(a?.rows, [
        ["1", "2024-01-01", "1.25"],
        ["2", "2024-01-29", "2.5"],
        ["3", "2024-02-26", ""],
      ]),
      a?.rows,
    );
    is(
      "Stata: long text and months, 117",
      same(
        b?.rows.map((r) => r[3]),
        ["dry", wet, "naïve"],
      ) && b!.rows[1]![1] === "2024-02-01",
      b?.rows[2],
    );
    is(
      "Stata: long text and quarters, 118",
      same(
        c?.rows.map((r) => r[3]),
        ["dry", wet, "naïve"],
      ) && c!.rows[2]![1] === "2024-01-01",
      c?.rows[2],
    );
    is(
      "Stata: long text and days, 119, the other way round",
      same(
        d?.rows.map((r) => r[3]),
        ["dry", wet, "naïve"],
      ) && d!.rows[2]![1] === "2024-03-01",
      d?.rows[2],
    );
  }
  {
    const t = (await read("plots.rds")).tables[0];
    is(
      "R: factors, dates, times, yes and no, and gaps",
      same(t?.rows[4], ["5", "Compost", "Agree", "", "2024-03-05", "no", "Mill Lane", "2024-05-01T13:30:00"]) &&
        t!.rows[1]![6] === "Café garden" &&
        t!.rows[2]![5] === "" &&
        t!.rows.length === 24,
      t?.rows[4],
    );
    is(
      "R: a factor's own order",
      same(t?.order?.[1], ["None", "Compost", "Liquid feed"]) && same(t?.order?.[2], ["Disagree", "Neither", "Agree"]),
      t?.order,
    );
    for (const n of ["plots-v2.rds", "plots-plain.rds", "tibble.rds"]) is(`R: ${n} reads alike`, same((await read(n)).tables[0]?.rows, t?.rows));
    const w = await read("work.RData"),
      cars = part(w, "cars");
    is(
      "R: a workspace gives every table in it and none of a model's workings",
      same(
        w.tables.map((q) => q.from.part),
        ["cars", "counts", "odds, first", "likert", "plots"],
      ) && !w.problems.length,
      [w.tables.map((q) => q.from.part), w.problems],
    );
    is(
      "R: row names are the first column",
      same(cars?.head, ["", "mpg", "cyl", "disp", "hp"]) && same(cars!.rows[2], ["Datsun 710", "22.8", "4", "108", "93"]),
      cars?.rows[2],
    );
    is(
      "R: a table of counts",
      same(part(w, "counts")?.rows, [
        ["Café garden", "4", "4", "4"],
        ["Mill Lane", "4", "4", "4"],
      ]),
      part(w, "counts"),
    );
    is(
      "R: labels that came from SPSS",
      same(part(w, "likert"), {
        head: ["I feel ready"],
        rows: [["Strongly disagree"], ["Disagree"], ["Disagree"], ["Strongly agree"], ["Agree"], ["Agree"]],
        order: [LIKERT],
        codes: ["q1"],
        from: { kind: "csv", file: "work.RData", part: "likert" },
      }),
      part(w, "likert"),
    );
    is("R: the older workspace", same((await read("one-v2.RData")).tables[0]?.rows, cars?.rows));
    is(
      "R: times by the clock they were taken on",
      same(col((await read("london.rds")).tables[0], "at"), ["2024-07-01T09:30:00", "2024-12-01T09:30:00"]),
      (await read("london.rds")).tables[0]?.rows,
    );
    for (const [n, how] of [
      ["plots-bz.rds", "bzip2"],
      ["plots-xz.rds", "xz"],
    ] as const)
      is(
        `R: ${how} is refused by name`,
        (await read(n)).problems[0] ===
          `${n} is packed with ${how}, which can't be opened here. In R, run write.csv() on the table you need and add that file.`,
        (await read(n)).problems,
      );
    is(
      "R: an object that isn't a table",
      /has no data frame in it/.test((await read("numbers.rds")).problems[0] ?? ""),
      (await read("numbers.rds")).problems,
    );
    const m = await readAll([{ name: "plots.rds", bytes: raw("plots.rds") }]),
      fed = m.tables[0]?.cols.find((c) => c.name === "treatment");
    is(
      "R: a group called None stays a group, in its place",
      same(fed?.levels, ["None", "Compost", "Liquid feed"]) && fed!.gaps === 0,
      fed && { levels: fed.levels, gaps: fed.gaps },
    );
  }

  /* ---- MATLAB, old Excel, OpenDocument and JSON ---- */
  {
    const a = await read("decay.mat"),
      b = await read("decay-packed.mat"),
      s = await read("structs.mat"),
      t = a.tables[0];
    is(
      "MATLAB: vectors of one length stand side by side",
      same(t?.head, ["time_s", "voltage_V", "on"]) && t!.rows.length === 21 && same(t!.rows[1], ["0.5", "4.2324", "no"]) && a.tables.length === 1,
      t?.rows.slice(0, 2),
    );
    is(
      "MATLAB: packed reads alike",
      same(
        b.tables,
        a.tables.map((q) => ({ ...q, from: { ...q.from, file: "decay-packed.mat" } })),
      ),
    );
    is(
      "MATLAB: a struct of columns",
      same(part(s, "results")?.head, ["subject", "group", "reaction_ms"]) &&
        same(part(s, "results")!.rows[3], ["4", "Caffeine", "371"]) &&
        part(s, "results")!.rows[5]![2] === "",
      part(s, "results"),
    );
    is("MATLAB: a list of structs", same(part(s, "trials")?.rows[1], ["2", "right", "0.51"]), part(s, "trials"));
    is(
      "MATLAB: what importdata makes",
      same(part(s, "imported.data")?.head, ["Day", "Temp (C)"]) && same(part(s, "imported.data")!.rows[1], ["2", "21.25"]),
      part(s, "imported.data"),
    );
    is(
      "MATLAB: a matrix takes the names kept beside it",
      same(part(s, "grid")?.head, ["Low", "Mid", "High"]) && same(part(s, "grid")!.rows[3], ["9", "10", "11"]),
      part(s, "grid"),
    );
    is(
      "MATLAB: 7.3 is refused by name",
      /^new\.mat is a version 7\.3 file/.test((await read("new.mat")).problems[0] ?? ""),
      (await read("new.mat")).problems,
    );
  }
  {
    const r = await read("rain.xls"),
      t = r.tables[0],
      two = r.tables[1],
      g = r.grids![0]!,
      lo = (await read("runs.xls")).tables[0],
      ods = (await read("runs.ods")).tables[0];
    is(
      "xls: joined headings over two rows",
      same(t?.head, ["Month", "Rain (mm) / Mill Lane", "Rain (mm) / Weir", "Days wet", "Checked"]) && t!.rows.length === 12,
      t?.head,
    );
    is("xls: dates, numbers, yes and no", same(t?.rows[1], ["2024-02-01", "43.5", "39", "0.129032258065", "yes"]), t?.rows[1]);
    is("xls: its cells as the sheet shows them", g.cells[3]?.[3] === "13%" && g.name === 'rain.xls, sheet "Rainfall"', g.cells[3]);
    is(
      "xls: a hidden sheet is left out",
      r.tables.length === 2 && two?.from.part === "Notes & sums",
      r.tables.map((q) => q.from.part),
    );
    is(
      "xls: words that break off and go on in the next record",
      two?.rows.length === 200 &&
        two.rows.every(
          (q, i) =>
            q[0] === `Pupil ${String(i).padStart(3, "0")} \u2014 ${i % 2 ? "caf\u00e9" : "plain"} group with a long name` && Number(q[1]) === i / 4,
        ),
      two?.rows[150],
    );
    is(
      "xls: from LibreOffice, with a formula's last value",
      same(lo?.rows[1], ["2024-03-05", "5.5", "1899-12-30T00:26:30", "0.82", "11", "tired"]),
      lo?.rows[1],
    );
    is("ods: from LibreOffice", same(ods?.rows[1], ["2024-03-05", "5.5", "00:26:30", "0.82", "11", "tired"]) && ods!.rows.length === 5, ods?.rows[1]);
    const b = (await read("bakes.ods")).tables[0];
    is(
      "ods: joined headings, cells said twice, and a comment that isn't the cell",
      same(b?.head, ["Loaf", "Rise (cm) / One hour", "Rise (cm) / Two hours", "Oven (C)"]) &&
        same(b!.rows, [
          ["White", "4.5", "7.25", "220"],
          ["Rye", "3", "3", "220"],
          ["Spelt", "3.75", "6", "220"],
        ]),
      b,
    );
    const page = await read(
        "export.xls",
        new TextEncoder().encode(
          "<html><TABLE><TR><TH>Day</TH><TH>Sales</TH></TR><TR><TD>Mon</TD><TD>12</TD></TR><TR><TD>Tue</TD><TD>15</TD></TR></TABLE></html>",
        ),
      ),
      tabs = await read("meter.xls", new TextEncoder().encode("Time\tVolts\n0\t1.2\n1\t1.4\n2\t1.9\n")),
      newer = await read("really-new.xls", raw("charts.xlsx"));
    is(
      "xls: a web page's table under that name",
      same(page.tables[0]?.rows, [
        ["Mon", "12"],
        ["Tue", "15"],
      ]),
      page.tables,
    );
    is("xls: tabs under that name", same(tabs.tables[0]?.head, ["Time", "Volts"]), tabs.tables);
    is("xls: a newer workbook under that name", newer.tables.length === 2, newer.problems);
  }
  {
    const want = [
      ["1", "2.1", "A"],
      ["2", "3.4", "B"],
      ["3", "5.2", "A"],
      ["4", "7.7", "B"],
      ["5", "9", "A"],
      ["6", "", "B"],
    ];
    for (const how of ["columns", "records", "split"]) {
      const t = (await read(`plants-${how}.json`)).tables[0];
      is(`JSON: pandas, ${how}`, same(t?.head, ["week", "height_cm", "bed"]) && same(t!.rows, want), t);
    }
    is(
      "JSON: pandas, index",
      same(
        (await read("plants-index.json")).tables[0]?.rows.map((r) => r.slice(1)),
        want,
      ),
    );
    is("JSON: lists of one length", same((await read("plants-lists.json")).tables[0]?.rows[3], ["4", "7.7"]));
    const g = (await read("sites.geojson")).tables[0];
    is(
      "GeoJSON: a row for each place, and an area's middle",
      same(g?.head, ["name", "ph", "Latitude", "Longitude"]) &&
        same(g!.rows, [
          ["Pond", "6.8", "53.8008", "-1.5491"],
          ["Wood", "5.5", "53.81", "-1.59"],
          ["Moor", "4.9", "53.95", "-1.75"],
          ["Lost", "", "", ""],
        ]),
      g,
    );
  }

  /* ---- files that are cut short, that lie, or that are nonsense ---- */
  const BINARY = [
    "survey.sav",
    "survey-packed.sav",
    "survey.zsav",
    "survey-stata10.dta",
    "survey-stata13.dta",
    "plots-118.dta",
    "plots.rds",
    "plots-plain.rds",
    "work.RData",
    "decay.mat",
    "decay-packed.mat",
    "structs.mat",
    "rain.xls",
    "runs.xls",
    "runs.ods",
    "bakes.ods",
  ];
  {
    /** Nothing thrown, words for what went wrong, and an answer soon. */
    const fair = (r: ReadFile, ms: number) =>
      ms < 3000 &&
      (r.tables.length > 0 || r.problems.length > 0) &&
      r.tables.every((t) => t.rows.length <= 200_000 && t.head.length <= 60) &&
      r.problems.every((p) => /[.!)]$/.test(p) && !/undefined|NaN|\[object|%$/.test(p));
    let seed = 11;
    const next = (n: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed % n;
    };
    for (const name of BINARY) {
      const whole = raw(name);
      let bad = "",
        slow = 0;
      const go = async (what: string, b: Uint8Array<ArrayBuffer>) => {
        const t0 = performance.now();
        let r: ReadFile;
        try {
          r = await read(name, b);
        } catch (e) {
          bad ||= `${what}: threw ${(e as Error).message}`;
          return;
        }
        const ms = performance.now() - t0;
        slow = Math.max(slow, ms);
        if (!fair(r, ms)) bad ||= `${what}: ${ms.toFixed(0)} ms, ${r.tables.length} tables, ${r.problems.join(" ")}`;
      };
      for (let k = 0; k < 24; k++) await go(`cut at ${k}/24`, whole.slice(0, Math.floor((whole.length * k) / 24)));
      for (let k = 0; k < 160; k++) {
        const b = whole.slice();
        const at = next(b.length);
        if (k % 2) b[at] = next(256);
        else b.fill(255, at, at + 4);
        await go(`changed at ${at}`, b);
      }
      for (let k = 0; k < 60; k++) {
        const b = whole.slice(),
          at = next(Math.min(b.length - 4, 700));
        new DataView(b.buffer).setUint32(at, [1_000_000_000, 0x7fffffff, 0xffffffff][k % 3]!, k % 2 === 0);
        await go(`a billion at ${at}`, b);
      }
      is(`${name}: cut, spoilt or lying, it is answered in words and soon`, !bad, `${bad} (slowest ${slow.toFixed(0)} ms)`);
    }
  }
  {
    const set = (name: string, at: number, n: number) => {
      const b = raw(name);
      new DataView(b.buffer).setInt32(at, n, true);
      return b;
    };
    const sav = await read("survey.sav", set("survey.sav", 80, 1_000_000_000)),
      packed = await read("survey-packed.sav", set("survey-packed.sav", 80, 1_000_000_000)),
      dta = await read("survey-stata10.dta", set("survey-stata10.dta", 6, 1_000_000_000));
    for (const [n, r] of [
      ["SPSS", sav],
      ["packed SPSS", packed],
      ["Stata", dta],
    ] as const)
      is(
        `${n} that claims a billion rows is refused in words`,
        !r.tables.length && /stops part of the way through/.test(r.problems[0] ?? ""),
        r.problems,
      );
    const { gzipSync, deflateSync } = await import("node:zlib"),
      nought = Buffer.alloc(200_000_000);
    const t0 = performance.now(),
      bomb = await read("bomb.rds", new Uint8Array(gzipSync(Buffer.concat([Buffer.from("X\n"), nought]))));
    is(
      "R: 200 MB packed into 200 KB is refused",
      /too big to read here/.test(bomb.problems[0] ?? "") && performance.now() - t0 < 8000,
      bomb.problems,
    );
    const z = deflateSync(nought),
      head = Buffer.from(raw("decay-packed.mat").subarray(0, 128)),
      tag = Buffer.alloc(8);
    tag.writeUInt32LE(15, 0);
    tag.writeUInt32LE(z.length, 4);
    const mat = await read("bomb.mat", new Uint8Array(Buffer.concat([head, tag, z])));
    is("MATLAB: the same", /too big to read here/.test(mat.problems[0] ?? ""), mat.problems);
    // A list in a list in a list, ten thousand deep.
    const deep = Buffer.alloc(14 + 80_000);
    deep.write("X\n", 0);
    deep.writeInt32BE(2, 2);
    for (let i = 0; i < 10_000; i++) {
      deep.writeInt32BE(19, 14 + i * 8);
      deep.writeInt32BE(1, 18 + i * 8);
    }
    const d = await read("deep.rds", new Uint8Array(deep));
    is("R: lists ten thousand deep are refused", /packed too deeply/.test(d.problems[0] ?? ""), d.problems);
    const ring = raw("runs.xls"),
      v = new DataView(ring.buffer),
      fat = (v.getUint32(76, true) + 1) * 512;
    for (let i = 0; i < 128; i++) v.setUint32(fat + i * 4, i ^ 1, true);
    is("xls: a chain that goes round in a ring", (await read("ring.xls", ring)).problems.length === 1);
    const rows = await rezip("bakes.ods", async (q) => {
        q.file(
          "content.xml",
          (await q.file("content.xml")!.async("string")).replace(/<table:table-row>/g, '<table:table-row table:number-rows-repeated="1000000000">'),
        );
      }),
      many = await read("rows.ods", rows);
    is("ods: a row said a billion times over", (many.tables[0]?.rows.length ?? 0) <= 200_001, many.tables[0]?.rows.length);
    const nest = await read("deep.json", new TextEncoder().encode("[".repeat(200_000) + "]".repeat(200_000)));
    is("JSON: brackets two hundred thousand deep", nest.tables.length === 0, nest.problems);
    const empty = await Promise.all(
      ["a.sav", "a.dta", "a.rds", "a.RData", "a.mat", "a.xls", "a.ods", "a.pptx", "a.json", "a.geojson"].map((n) => read(n, new Uint8Array(0))),
    );
    is(
      "an empty file of each kind is answered in words",
      empty.every((r) => !r.tables.length && r.problems.length === 1),
      empty.map((r) => [r.name, r.problems]),
    );
  }
});
