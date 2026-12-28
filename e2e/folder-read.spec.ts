import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import { openFolder } from "../lib/folder/client";
import { makeProject, sending } from "../lib/folder/edit";
// The page loads this when it needs it. Loaded here first, because Playwright only finds "@/" files for what a spec imports itself.
import "../lib/folder/engine";
import { csvTable, readWhole, xlsxTable } from "../lib/folder/material";
import { dataLine, printsRows, saysConfidential, tidyForSending, tidyName } from "../lib/folder/tidy";
import type { Picked } from "../lib/folder/types";
import { LEFT_OUT, MAX_MATERIAL_CHARS } from "../lib/material";
import { pickedFolder } from "./fixtures/folder/load";

/** What is read of a project's files once Draft is pressed, and what is taken out first (spec 6.2 and 6.3 of decision 0048's build), with no browser. */

const file = (name: string, body: BlobPart) => new File([body], name, { lastModified: Date.parse("2025-03-01") });
const read = async (name: string, body: BlobPart) => (await readWhole(name, file(name, body))).text;
const zipped = (parts: Record<string, string>) => Object.entries(parts).reduce((z, [n, x]) => z.file(n, x), new JSZip()).generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
const para = (t: string) => `<w:p><w:r><w:t>${t}</w:t></w:r></w:p>`;
const word = (body: string, more: Record<string, string> = {}) => zipped({ "word/document.xml": `<w:document><w:body>${body}</w:body></w:document>`, ...more });
const cell = (source: string, ...outputs: object[]) => ({ cell_type: "code", source: [source], outputs });
const printed = (text: string) => ({ output_type: "stream", name: "stdout", text: [text] });

/** Puts these files in one project, and reads what its "Sends" line names. */
async function project(files: Record<string, BlobPart>) {
  const work = openFolder();
  const picked: Picked[] = Object.entries(files).map(([path, body]) => ({ path, file: file(path.split("/").pop()!, body) }));
  const sorted = await work.sort(picked, null, () => {});
  const all = makeProject(sorted, [...sorted.piles.flatMap((p) => p.stacks.map((s) => s[0]!)), ...sorted.left.flatMap((g) => g.ids)]);
  const send = sending(all, all.piles.at(-1)!.id);
  return { names: [...send.words, ...send.headings].map((id) => all.files[id]!.name), got: await work.material(send) };
}

test("a notebook gives its notes, code and short results, and no errors, HTML, pictures or rows", async () => {
  const text = await read(
    "tide.ipynb",
    JSON.stringify({
      cells: [
        { cell_type: "markdown", source: ["# Tides\n", "![chart](attachment:chart.png) We timed them. <img src='data:image/png;base64,AAAABBBB'>"] },
        cell("print('RMSE', rmse)", printed("\u001b[31mRMSE 3.4\u001b[0m\n"), { output_type: "stream", name: "stderr", text: ["a warning"] }),
        cell("df.head()", { output_type: "execute_result", data: { "text/plain": ["  name  age\n0 Ana 21"], "text/html": ["<table>Ana</table>"] } }),
        cell("survey", { output_type: "execute_result", data: { "text/plain": ["0 Bo 22\n[240 rows x 8 columns]"] } }),
        cell("plot()", { output_type: "display_data", data: { "image/png": "QUJD", "text/plain": ["<Figure size 640x480 with 1 Axes>"] } }),
        cell("broken()", { output_type: "error", ename: "NameError", traceback: ["NameError: no"] }),
        cell("for i in range(40): print(i)", printed(Array.from({ length: 40 }, (_, i) => `line ${i}`).join("\n"))),
        cell("print(long)", printed("9".repeat(3000))),
      ],
    }),
  );
  expect(text).toContain("# Tides\n We timed them.");
  expect(text).toContain("Code:\nprint('RMSE', rmse)\n\nOutput:\nRMSE 3.4\n\nCode:\ndf.head()\n\nCode:\nsurvey\n\nCode:\nplot()\n\nCode:\nbroken()");
  for (const no of ["Ana", "Bo 22", "warning", "table", "QUJD", "AAAA", "attachment", "Figure", "NameError", "\u001b", "line 12", "9".repeat(801)]) expect(text, no).not.toContain(no);
  expect(text).toContain("line 11");
  // The older format keeps its cells one level down.
  expect(await read("old.ipynb", JSON.stringify({ worksheets: [{ cells: [{ cell_type: "code", input: "x = 1", outputs: [] }] }] }))).toBe("Code:\nx = 1");
  // Rows are known by how they are printed, whatever printed them. Summaries, whose lines open with a word, are kept.
  const people = "    name  score\n0  Lena     43\n1  Tom      50";
  for (const source of ["df", "print(df)", "display(df)", "df.dropna()", "df.sort_values('score')", "print(df.head())\nprint(len(df))"]) expect(printsRows(source, people), source).toBe(true);
  expect(printsRows("df[df.score > 40]", "    name  score\n12  Lena     43\n40  Tom      50")).toBe(true);
  for (const said of ["         score\ncount  3.000000\nmean  43.0", "       score  age\ngroup            \na        3.4   21", "year\n2019    3.4\n2020    3.5", "0    52\n1    48\nName: passed", "   precision  recall  support\n\n0       0.90    0.91       50", "RMSE 3.4\nMAE 2.2"]) expect(printsRows("print(x)", said), said).toBe(false);
  for (const [source, said, rows] of [["for r in df.values:\n  print(r)", "['Lena' 43]", true], ["df.sample(5)", "0 Ana", true], ["for i, r in df.iterrows():\n  print(r)", "Ana", true], ["print(x)", "ana@uni.ac.uk", true], ["# df.head()\nprint(n)", "240", false]] as const) expect(printsRows(source, said), source).toBe(rows);
});

test.describe("data", () => {
  test("gives its headings and how many rows, and none of its rows", async () => {
    const [planets] = pickedFolder("tidy").filter((p) => p.path.endsWith("hourly_demand.csv"));
    expect((await readWhole("hourly_demand.csv", planets!.file)).text).toMatch(/^\d+ rows, 3 columns: time, demand_mw, temperature_c$/);
    expect(await read("rota.csv", 'Rota for May\nName,Shift,"Note, if any"\nAna,Mon,"two\nlines"\nBen,Tue,\n\n')).toBe("2 rows, 3 columns: Name, Shift, Note, if any");
    // Somebody's details where the headings should be: only the size.
    for (const first of ["Ana Lee,ana@x.org,21", "Ana Lee,07700 900123,Leeds", "Ana Lee,201412345,Leeds", "2024-01-01,Ana,Leeds"]) expect(await read("people.csv", `${first}\nBen,b,22`), first).toBe("2 rows, 3 columns");
    expect(await read("empty.csv", "\n\n")).toBe("");
    expect(dataLine({ rows: [["hour", "load"], ["1", "2"]], more: 98 })).toBe("99 rows, 2 columns: hour, load");
  });

  test("a first row that could be somebody's answers is never sent as headings", async () => {
    for (const rows of ["Priya,Anxiety,Leeds\nTom,Low mood,York\nAmy,None,Hull", "Patient,Zoe Canary\nWard,Four\ntime,score\n1,2", "Name,Sarah Jones\nDiagnosis,Anxiety\nDate,Score", "Name,Sarah Jones\nReaction,21\nRecall,4", "Name,Sarah Jones,Ward,Four\nReaction,5,Bed,3", "Patient: Sarah Jones,Ward 4\ntime,bp\n1,2", 'Q1,"Very stressed, my dad died",Yes\nQ2,ok,No', "Anna,3 May 1999,F\nBen,4 May 1998,M", "Priya,NA,Leeds\nTom,5,York", "Name,Leeds"]) expect(await read("answers.csv", rows), rows).toMatch(/^\d+ rows?, \d+ columns$/);
    for (const [rows, heads] of [["planet,radius,period\nb,1.2,3", "planet, radius, period"], ["kepid,koi_period\n10797460,9.48", "kepid, koi_period"], ["site,species,count\nA,fox,3", "site, species, count"], ["Participant,Q1,Q2\nP1,4,5", "Participant, Q1, Q2"], ["name,score\nAna,", "name, score"]] as const) expect(await read("sheet.csv", rows)).toBe(`1 row, ${heads.split(", ").length} columns: ${heads}`);
  });

  test("a long one is counted a slice at a time", async () => {
    const rows = 200_000;
    const t = await csvTable(new Blob(["place,said\r\n", ...Array.from({ length: rows }, (_, i) => `é${i},"one, two\n${i}"\r\n`)]));
    expect([t.rows[0], t.rows.length + t.more]).toEqual([["place", "said"], rows + 1]);
    expect(dataLine(t)).toBe(`${rows} rows, 2 columns: place, said`);
    // Saved by an older Excel.
    expect(dataLine(await csvTable(new Blob([new Uint8Array([0x43, 0x61, 0x66, 0xe9, 0x2c, 0x62, 0x0a, 0x31, 0x2c, 0x32])])))).toBe("1 row, 2 columns: Café, b");
  });

  test("Excel: the first sheet in its own order, with the words it keeps apart", async () => {
    const sheet = (rows: string) => `<worksheet><sheetData>${rows}</sheetData></worksheet>`;
    const row = (n: number, ...cells: string[]) => `<row r="${n}">${cells.join("")}</row>`;
    const book = await zipped({
      "xl/workbook.xml": '<workbook><sheets><sheet name="Rota" sheetId="2" r:id="rId7"/><sheet name="Old" sheetId="1" r:id="rId1"/></sheets></workbook>',
      "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId7" Target="worksheets/sheet2.xml"/></Relationships>',
      "xl/worksheets/sheet1.xml": sheet(row(1, '<c t="inlineStr"><is><t>wrong</t></is></c>', "<c><v>1</v></c>")),
      "xl/worksheets/sheet2.xml": sheet([row(1, '<c r="A1" t="s"><v>1</v></c>', '<c r="B1" t="s"><v>0</v></c>', '<c r="C1" s="4"/>'), ...Array.from({ length: 5000 }, (_, i) => row(i + 2, `<c r="A${i}" t="s"><v>2</v></c>`, `<c><v>${i}</v></c>`)), row(5002, '<c s="4"/>')].join("")),
      "xl/sharedStrings.xml": "<sst><si><t>Shift &amp; hour</t></si><si><r><t>Na</t></r><r><t>me</t></r></si><si><t>Ana</t></si></sst>",
    });
    const t = await xlsxTable(new Blob([book]));
    expect(t.rows[1]).toEqual(["Ana", "0"]);
    expect(await read("rota.xlsx", book)).toBe("5000 rows, 2 columns: Name, Shift & hour");
  });
});

test.describe("what is taken out first", () => {
  test("passwords, keys, addresses, mobiles and student numbers go, and results stay", async () => {
    const code = await read("settings.py", 'n = 1\nAPI_KEY = "abcd1234efgh"\n-----BEGIN RSA PRIVATE KEY-----\nMIIE\n-----END RSA PRIVATE KEY-----\nmail("ana@uni.ac.uk")\nx = 2');
    expect(code).toBe('n = 1\n\nmail("")\nx = 2');
    const report = await read("report.docx", await word(["By Ana, ana.lee@uni.ac.uk, 07700 900123", "Student number: 201412345", "Group: B7654321", "Model | RMSE", "SARIMA | 10234.5", "n = 1234567, p = 0.0312"].map(para).join("")));
    expect(report).toBe("By Ana, ,\nStudent number:\nGroup:\nModel | RMSE\nSARIMA | 10234.5\nn = 1234567, p = 0.0312");
    // Mobiles however they are spaced.
    for (const mobile of ["07123456789", "0712 345 6789", "07 123 456 789", "07123 45 67 89", "07123.456.789", "07123–456–789", "(07123) 456789", "0044 7123 456789", "+44 7123 45 67 89", "+44 (0) 7123 456 789", "(+44) 7123 456 789", "+44-7123-456-789", "447123456789"]) expect(tidyForSending(`Ring ${mobile} now`, false), mobile).toBe("Ring  now");
    for (const number of ["Student ID number: 21012345", "Student number (URN): 6543210", "SID: 500123456", "Candidate number: 1234", "Student Number: 21 012 345", "Student: 21012345", "Student number is 21012345", "Matriculation No. s1234567", "Banner ID: B00812345", "NHS number 943 476 5919", "Matric no: 2345678S", "Matric. No 2345678", "Student Number (21012345)", "Student ID (21012345)", "Candidate No (40213)", "University number: 21012345", "Student ref: 21012345"]) expect(tidyForSending(number, false), number).not.toMatch(/\d/);
    // The words of the ones that go, and of ones that only look like them.
    const gone = { "Student ID 7654321": "Student ID ", "Candidate No. 12345": "Candidate No. ", "Student numbers: 20141234 and 20145678": "Student numbers: ", "Candidate 45312": "Candidate ", "Student number (8 digits): 21012345": "Student number (8 digits): ", "Ring 07700 900123 or +44 7700 900456": "Ring  or ", "Group: B7654321, s1234567": "Group: , " };
    for (const [from, to] of Object.entries(gone)) expect(tidyForSending(from, false)).toBe(to);
    for (const stays of ["We surveyed 201412345 cells", "a sample of 14,200 people in 2019", "Student numbers rose to 14,200", "Student numbers fell from 10400 in 2010", "Student number (n = 120)", "Student numbers (2019 to 2023) rose", "The student number in 2019 was 12,500", "NHS reference costs, 2019 to 2020", "grid ref TQ299808", "£1,250.50", "library 1234567 visits a year", "Exam numbers 20000 to 30000", "gene P1234567 was up", "student id cards 25000 issued", "0.07123456789", "tokens = text.split()", "password_field.click()", "for token in doc:", "key = lambda r: r[1]", "url = 'https://example.org/data.csv'", "07-12-2019 100 200", "Seen 07/12/2019 at 10:30", "RMSE 0.71 23 45 67 89", "Candidate 4 won 1234 votes", "primary_key='planet_name'", "df.merge(b, on='key')", "sort(key='radius')", "https://example.org/page?id=20190712", "login(request)", "author('Smith')"]) expect(tidyForSending(stays, true)).toBe(stays);
    // The cells of a row are numbers of their own, whatever they come to together. A mobile inside one still goes.
    for (const row of ["Ward 07\t12235\t4874\t26.0", "16\t20/07\t10\t12\t5\t11\t1\t3\t1\t1", "0044\t7123\t456789"]) expect(tidyForSending(row, false), row).toBe(row);
    expect(tidyForSending("Ana\t07700 900123\t07700900456\t12", false)).toBe("Ana\t\t\t12");
    for (const line of ['password = "hunter22"', "DB_PASSWORD: s3cret!", 'token <- "9f8e7d6c5b"', 'engine = create_engine("postgresql://ana:pa55word@db.host/uni")', 'k = "AKIAIOSFODNN7EXAMPLE"', "Authorization: Bearer abcdef123456", 'PASSWORD = "my dog rex"', 'KEY = "b6907d289e10d714a6e88b30761fae22"', 'x = "b6907d289e10d714a6e88b30761fae22"', 'os.environ["OPENAI_KEY"] = "abc123def456"', "SECRET_KEY_BASE=abcdefghij", 'url = "https://api.example.org/data?appid=b6907d289e10"', 'db = connect("localhost", "root", "hunter2!")', 'login("ana", "Hunter2!")', 'user, pw = "ana", "Hunter2!"', 'password = (\n    "hunter2"\n)', 'api_key = \\\n  "abcd1234efgh"', 'db = mysql.connect(\n  host="h",\n  user="ana",\n  passwd="hunter2",\n)']) expect(tidyForSending(`a = 1\n${line}\nb = 2`, true)).toBe("a = 1\nb = 2");
    expect(["report 201412345.docx", "ana@uni.ac.uk essay.pdf", "201412345.pdf", "essay (2).docx", "2025-03-01 notes.md", "07123 456789 cv.docx", "CV +44 7700 900 456.pdf"].map(tidyName)).toEqual(["report.docx", "essay.pdf", "file.pdf", "essay (2).docx", "2025-03-01 notes.md", "cv.docx", "CV.pdf"]);
  });

  test("a line that says a file isn't to be shared is known from a sentence with the word in it", () => {
    const yes = ["CONFIDENTIAL", "Strictly Private and Confidential", "Private & Confidential", "Commercial in Confidence", "COMMERCIAL-IN-CONFIDENCE", "Internal use only", "For internal use only", "Company confidential - do not distribute", "Confidential: Northgate Foods Ltd", "Proprietary and confidential", "Confidential and proprietary", "NOT FOR DISTRIBUTION", "Not for onward circulation", "Do not share outside the team", "Subject to NDA", "*** Confidential ***", "Confidential | Q3 pricing review"];
    const no = ["All responses were kept confidential.", "Confidentiality was maintained throughout", "Confidence intervals", "95% confidence", "Confidence", "Breach of confidence", "Proprietary estoppel", "Confidential information in employment law", "Confidential interviews with nurses", "Participants were told the study was confidential", "Internal validity", "Do not reject the null hypothesis", "Private and public goods", "The report was marked confidential by the company in 2019", "Not for profit organisations", "Internal use of force"];
    expect(yes.filter((l) => !saysConfidential(`Pricing review\n${l}\nPrepared by J. Smith`))).toEqual([]);
    expect(no.filter((l) => saysConfidential(`An essay\n${l}\nBy a student`))).toEqual([]);
  });

  test("one line of a million letters is tidied without a wait", () => {
    const from = Date.now();
    for (const line of ["a".repeat(1e6), "ACGT".repeat(250_000), "a.".repeat(500_000), "0 7".repeat(300_000), `"${"aA1".repeat(300_000)}`, "student ".repeat(125_000), "connect(".repeat(125_000), 'key="'.repeat(200_000), "+44 7".repeat(200_000), "07 ".repeat(300_000), "?key=".repeat(200_000), "student id number ".repeat(50_000)]) tidyForSending(line, true);
    expect(Date.now() - from).toBeLessThan(5_000);
  });
});

test("code keeps its indentation and stops at 400 lines, and a minified file is never named", async () => {
  const lines = ["def tide(h):", "    if h:", "\treturn 1", ...Array.from({ length: 600 }, (_, i) => `x${i} = ${i}`)];
  const { names, got } = await project({ "Tide/tide.py": lines.join("\r\n"), "Tide/README.md": "# Tide\nWhen the harbour fills. ".repeat(20), "Tide/tide.min.js": `var a=1;${"b=2;".repeat(4000)}` });
  expect(names).toEqual(["README.md", "tide.py"]);
  expect(got.texts.map((t) => t.name)).toEqual(names);
  expect(got.texts[1]!.text.split("\n").slice(0, 4)).toEqual(["def tide(h):", "    if h:", "\treturn 1", "x0 = 0"]);
  expect(got.texts[1]!.text.split("\n")).toHaveLength(400);
  expect(got.unread).toEqual([]);
});

test("a log far too long to send is read from its two ends", async () => {
  const text = await read("readings.txt", `Set up at 06:50.\n${"The sensor read 12.5 at 07:00 and I wrote it down.\n".repeat(400_000)}Taken down at 19:10.`);
  expect(text.length).toBeLessThanOrEqual(4_000_000);
  expect(text.slice(0, 16)).toBe("Set up at 06:50.");
  expect(text.slice(-20)).toBe("Taken down at 19:10.");
  expect(text.split(LEFT_OUT)).toHaveLength(2);
});

test("a long report isn't cut when big code is beside it", async () => {
  const report = Array.from({ length: 15_000 }, (_, i) => `Finding ${i}.`).join(" ");
  const code = Array.from({ length: 400 }, (_, i) => `row_${i} = "${"a tide table line ".repeat(8)}"`).join("\n");
  const { got } = await project({ "Tide/report.docx": await word(para(report)), ...Object.fromEntries([1, 2, 3].map((n) => [`Tide/part${n}.py`, `# ${n}\n${code}`])) });
  expect(report.length).toBeGreaterThan(200_000);
  // Compared as a yes or no: a miss would print the whole report twice.
  expect([got.texts[0]!.name, got.texts[0]!.text === report]).toEqual(["report.docx", true]);
  expect(got.texts.slice(1).some((t) => t.text.includes(LEFT_OUT))).toBe(true);
  expect(got.texts.reduce((n, t) => n + t.text.length, 0)).toBeLessThan(MAX_MATERIAL_CHARS);
});

test("Word, PowerPoint and PDF are read whole", async () => {
  const slide = (t: string) => `<p:sld><a:p><a:r><a:t>${t}</a:t></a:r></a:p></p:sld>`;
  const docx = await word(`${para("The body.")}<mc:AlternateContent><mc:Choice>${para("A box.")}</mc:Choice><mc:Fallback>${para("A box.")}</mc:Fallback></mc:AlternateContent>`, { "word/footnotes.xml": `<w:footnotes>${para("A footnote.")}</w:footnotes>`, "word/header1.xml": para("Sam Reed") });
  expect((await read("a.docx", docx)).split("\n").filter(Boolean)).toEqual(["The body.", "A box.", "A footnote."]);
  // A damaged file: half a million start tags and no end. One pass reads it; looking for each one's end would take minutes.
  const began = Date.now();
  expect((await read("b.docx", await word(para("The body.") + "<mc:Fallback>".repeat(500_000)))).trim()).toBe("The body.");
  expect(Date.now() - began).toBeLessThan(20_000);
  const deck = await zipped({ "ppt/slides/slide10.xml": slide("Ten"), "ppt/slides/slide2.xml": slide("Two"), "ppt/notesSlides/notesSlide2.xml": slide("Say this") });
  expect(await read("a.pptx", deck)).toBe("Slide 2\nTwo\nNotes: Say this\n\nSlide 10\nTen");
  const pdf = pickedFolder("tidy").find((p) => p.path.endsWith("small-planets-final.pdf"))!;
  expect((await readWhole(pdf.path, pdf.file)).text).toContain("Finding small planets in noisy starlight");
});

test("only the version on top is read, and one that has gone stops the rest being sent", async () => {
  const opened = new Set<string>();
  let gone = false;
  const files = pickedFolder("tidy").map((p) => {
    const slice = p.file.slice.bind(p.file);
    return { ...p, file: Object.assign(p.file, { slice: (...a: Parameters<File["slice"]>) => (opened.add(p.file.name), gone ? ({ arrayBuffer: () => Promise.reject(new DOMException("gone", "NotReadableError")) } as unknown as Blob) : slice(...a)) }) };
  });
  const work = openFolder();
  const s = await work.sort(files, null, () => {});
  const send = sending(s, s.piles.find((p) => p.name === "Small planets")!.id);
  opened.clear();
  const got = await work.material(send);
  expect([...opened]).toEqual(["small-planets-final.pdf"]);
  expect(got.texts.map((t) => t.name)).toEqual(["small-planets-final.pdf"]);
  expect(got.words).toBeGreaterThan(20);
  expect(work.file(send.words[0]!).name).toBe("small-planets-final.pdf");
  // The words come back in the order they were asked for: the write-ups and notebooks, then the data.
  const power = await work.material(sending(s, s.piles.find((p) => p.name === "Power demand")!.id));
  expect([power.texts.map((t) => t.name), power.unread]).toEqual([["demand-forecast.ipynb", "hourly_demand.csv"], []]);
  expect(power.words).toBeGreaterThan(20);
  gone = true;
  expect(await work.material(send)).toEqual({ texts: [], words: 0, unread: ["small-planets-final.pdf"] });
});
