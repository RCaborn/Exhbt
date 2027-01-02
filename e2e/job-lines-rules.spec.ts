import { expect, test } from "@playwright/test";
import { linkOfRanking, rankingOf } from "../lib/job-link-edit";
import { allText, cardKey, CARDS_KEPT, cardText, dropLine, LINE_CHARS, LINES_A_CARD, partsOf, readCards, sameCards, takeBack, typeLine, withAnswer } from "../lib/jobs/cards";
import { sendable } from "../lib/jobs/line-project";
import { ASK_CHARS, askIn, CARDS, GAPS, LINE_WORDS, lineFault, LINES, LINES_EACH, mockLines, saidAlready, startsWithVerb, tidyLines, UNDER, type JobCard, type LeftOut, type LineProject, type RawLines } from "../lib/jobs/lines";
import { asStored, on, STORES, tables } from "./graphs-stores";

/*
 * Lines for a job (decision 0067): what a line is held to, what is kept and in what order, how it is stored and read back, and what
 * a person's own hand does to it. No page is opened and no AI is called. The lines are real answers from the trials, and so is most
 * of what is refused.
 */

const AUDIT = `Title: Do more fluid charts get finished with a line on the handover sheet?
What it was: A clinical audit of fluid charts on an acute medical ward, with a practice supervisor
Did: Audited 40 fluid charts on the ward in September against the ward's own standard
Did: Added one line to the handover sheet, and briefed two safety huddles on it
Did: Audited 40 charts again in November and tested the rise with a statistical test
Found: Balances worked out rose from 17 to 22 of 40, which could be chance
Would do next: Keep the line, which costs nothing, and run a third audit in the spring with more charts`;
const under = (line: string, facts = AUDIT, ask = "") => lineFault(line, { facts, ask, thing: "", under: true });
const whole = (line: string, thing: string, facts = AUDIT, ask = "") => lineFault(line, { facts, ask, thing });

test.describe("What of somebody's files is sent", () => {
  test("a column of student numbers, emails and phones goes, whoever they belong to, and what was measured stays", () => {
    const sheet = ["Student number | Email            | Mobile       | Hours slept", "21012345       | sj1@example.org  | 07700 900123 | 6.5", "21054321       |                  | 07700900456  | 7", "2 more rows not shown"];
    const text = `File: sleep.csv\n${sheet.join("\n")}\n\nFile: totals.csv\nWeek | Steps\n1 | 21054321\n\nNotes: ten of us`;
    const sent = sendable(text);
    expect(sent).not.toMatch(/21012345|sj1|07700|900123|900456/);
    expect(sent).toContain("Student number | Email            | Mobile       | Hours slept");
    expect(sent.split("\n").filter((l) => /\| (?:6\.5|7)$/.test(l))).toHaveLength(2);
    // The heading holds for its own table alone: the same digits under "Steps" are a count.
    expect(sent).toContain("1 | 21054321");
    expect(sent.split("\n")).toHaveLength(text.split("\n").length);
  });

  test("a number beside its heading goes, as in a form, and the years and results under it stay", () => {
    for (const gap of [[], [" | "]]) {
      const sent = sendable(["File: sales.csv", "Candidate number | 40213", ...gap, "Year | Sales (£)", "2019 | 12000", "2020 | 15500"].join("\n"));
      expect(sent).not.toContain("40213");
      for (const row of ["Year | Sales (£)", "2019 | 12000", "2020 | 15500"]) expect(sent).toContain(row);
    }
    expect(sendable("Student number | 21012345 | Module | BIO2034")).toBe("Student number | | Module | BIO2034");
    expect(sendable("Student ID | 21012345 | 21054321\nMark | 61 | 66")).toMatch(/^Student ID \| +\| *\nMark \| 61 \| 66$/);
    // Years beside "Student ID" are headings of their own, and the ID stands below them.
    expect(sendable("Student ID | 2019 | 2020\n21012345 | 61 | 66")).toMatch(/^Student ID \| 2019 \| 2020\n +\| 61 \| 66$/);
    // A second table in the same column: its years stay, and a long number still goes.
    const two = sendable("Student ID | Mark\n21012345 | 61\n | \nYear | Entries\n2019 | 120\n21054321 | 3");
    expect(two).toContain("2019 | 120");
    expect(two).not.toMatch(/21012345|21054321/);
  });

  test("a heading written the way a program writes it counts, and an email's open rate is nobody's address", () => {
    for (const heading of ["student_id", "StudentID", "Matric no.", "Student ref", "University number", "Candidate No"]) expect(sendable(`${heading} | score\n21012345 | 67\nn/a | 60\n21054321 | 71`), heading).not.toMatch(/21012345|21054321/);
    for (const rows of ["Week | Email open rate\n1 | 23.4%\n2 | 27.9%", "Email | Sent at | Opens\n | 10.30 | 4", "sample_id | Mass\n100234 | 4.1"]) expect(sendable(rows)).toBe(rows);
  });

  test("a number in a file's name goes, and two files that differ by nothing else keep names of their own", () => {
    const sent = sendable("File: 21012345_dissertation.pdf\nStudent number: 21012345\nThe bus was late 21 times.\n\nFile: 40213.csv\nDay | Late\nMon | 3\n\nFile: 40214.csv\nDay | Late\nTue | 4");
    expect(sent.split("\n").filter((l) => l.startsWith("File: "))).toEqual(["File: dissertation.pdf", "File: file.csv", "File: file 2.csv"]);
    expect(sent).not.toMatch(/21012345|4021/);
    expect(sent).toContain("The bus was late 21 times.");
    expect(sent).toContain("Mon | 3");
  });

  test("a line with a password goes whole, and text with neither files nor tables comes back as it was", () => {
    expect(sendable("Notes\npassword = 'hunter2'\nTwelve loaves a day")).toBe("Notes\nTwelve loaves a day");
    expect(sendable("I counted the unsold bread each night for a month.\n\nIt fell by a third.")).toBe("I counted the unsold bread each night for a month.\n\nIt fell by a third.");
    expect(sendable("")).toBe("");
  });
});

test.describe("What a line is held to", () => {
  test("a real line passes", () => {
    expect(whole("Audited 40 fluid charts on a ward before and after a handover sheet line; balances worked out rose from 17 to 22, which could be chance.", "fluid charts on a ward")).toBeNull();
    expect(under("Tested the rise with a statistical test and found it could be chance.")).toBeNull();
  });

  for (const [why, stopped, passes] of [
    ["empty", "", "Audited 40 charts again in November."],
    ["exclamation", "Audited 40 charts again in November!", "Audited 40 charts again in November."],
    ["words", `Audited 40 charts ${"on the ward and ".repeat(8)}again in November.`, "Audited 40 charts on the ward and again in November."],
    ["sentences", "Audited 40 charts. Audited 40 again in November.", "Audited 40 charts, then 40 again in November."],
    ["person", "Audited 40 charts on the ward myself, which kept each one the same.", "Audited 40 charts on the ward against the ward's own standard."],
    ["verb", "Clinical audit of 40 fluid charts on a ward.", "Independently audited 40 fluid charts on a ward."],
    ["figure", "Audited 60 charts again in November.", "Audited 40 charts again in November."],
    ["figure", "Audited 40 charts, and the balances worked out doubled.", "Audited 40 charts twice, in September and in November."],
    ["house word", "Leveraged one line on the handover sheet across two safety huddles.", "Added one line to the handover sheet and briefed two safety huddles."],
    ["claim", "Led two safety huddles on the handover sheet.", "Briefed two safety huddles on the handover sheet."],
    ["claim", "Audited 40 charts on the ward, a perfect match for the team.", "Audited 40 charts on the ward."],
    ["name", "Tested the rise in SPSS with a statistical test.", "Tested the rise with a statistical test in November."],
    ["name", "Tested the rise with test_fluid_charts in November.", "Tested the rise in November."],
  ] as const)
    test(`"${why}" stops ${JSON.stringify(stopped.slice(0, 60))} and lets its neighbour through`, () => {
      expect(under(stopped)).toBe(why);
      expect(under(passes)).toBeNull();
    });

  test("a word taken over from what the advert asks, which the project never uses, stops a line", () => {
    const ask = "be able to name what's in front of you";
    const facts = "Did: Recorded vegetation height 1 m and 5 m from path edge\nFound: heather and bilberry stood higher up";
    expect(under("Recorded vegetation height 1 m and 5 m from path edge, and named heather and bilberry higher up.", facts, ask)).toBe("advert's word");
    expect(under("Recorded vegetation height 1 m and 5 m from path edge, with heather and bilberry higher up.", facts, ask)).toBeNull();
    // The same line, where the project does say it.
    expect(under("Recorded vegetation height 1 m and 5 m from path edge, and named heather and bilberry higher up.", `${facts}\nDid: named each plant`, ask)).toBeNull();
  });

  test("a project's first line says what the work was on, and points back at nothing", () => {
    expect(whole("Tested the rise with a statistical test and found it could be chance.", "fluid charts on a ward")).toBe("about what?");
    expect(whole("Audited the two charts again in November.", "fluid charts on a ward")).toBe("about what?");
    // Standing under a line that has said so, both are fine.
    expect(under("Tested the rise with a statistical test and found it could be chance.")).toBeNull();
    expect(whole("Audited 40 fluid charts again in November.", "fluid charts on a ward")).toBeNull();
  });

  test("a result is called chance only where the project speaks of it", () => {
    const line = "Measured vitamin C in one carton of juice over 7 days, a gap chance may explain.";
    const said = (more: string) => lineFault(line, { facts: `Measured vitamin C in one carton of juice over 7 days. The gap is small and may have a reason. ${more}`, ask: "", thing: "" });
    expect(said("")).toBe("claim");
    expect(said("It could be chance.")).toBeNull();
    expect(said("The gap was not significant.")).toBeNull();
  });

  test("a line starts with what was done", () => {
    for (const ok of ["Surveyed ten sites", "Independently planned a survey", "Hand-sewed the hem", "Re-ran the main result three ways", "Built a spreadsheet"]) expect(startsWithVerb(ok), ok).toBe(true);
    for (const no of ["Survey of ten sites", "Ten sites surveyed", "Early in the year", "The hem was sewn", ""]) expect(startsWithVerb(no), no).toBe(false);
  });

  test("a line that says again what one before it said is known, and one that says something new isn't", () => {
    const first = "Counted 2,192 weddings from 1600 to 1799 by month in one parish and found the share in March rose from 1.2% before 1644 to 6.3% from 1670.";
    expect(saidAlready("Counted parish weddings by month and found the March share rose from 1.2% before 1644 to 6.3% from 1670.", [first])).toBe(true);
    expect(saidAlready("Checked typed copies of parish registers against the originals, one year in ten.", [first])).toBe(false);
  });
});

const ADVERT = `Clinical Audit Assistant at Harrowfield Hospital

You will be taking part in clinical audit and collecting data to a set method. You'll present findings to ward staff.
You'll learn to use our own database.

What we're looking for
- Accurate record keeping
- Good knowledge of statistics
- Experience of pivot tables and lookups
- Confident use of Tableau
- A degree in a health subject
You don't need to know Kotlin. Figma would be nice.`;
const JOB = { company: "Harrowfield Hospital", roleTitle: "Clinical Audit Assistant" };
const project = (id: string, over: Partial<LineProject> = {}): LineProject => ({ id, title: id, page: AUDIT, source: "", on: true, steps: ["Audited 40 fluid charts"], skills: [], finding: "", ...over });

test.describe("What an ask is found by", () => {
  test("the advert's own words, in its own spelling and up to a whole line of its list", () => {
    expect(askIn(ADVERT, "accurate record  keeping", JOB)).toBe("Accurate record keeping");
    expect(askIn(ADVERT, "Experience of pivot tables and lookups", JOB)).toBe("Experience of pivot tables and lookups");
    expect(askIn(ADVERT, "taking part in clinical audit and collecting data to a set method", JOB)).toBeNull(); // eleven words
  });
  test("refused: not there, reworded, a qualification, the job itself, and what the advert would teach or doesn't want", () => {
    for (const no of ["stakeholder management", "accurate records", "A degree in a health subject", JOB.roleTitle, JOB.company, "use our own database", "know Kotlin", "you", ""]) expect(askIn(ADVERT, no, JOB), no).toBeNull();
  });
});

const line = (text: string, ask = "", more: Partial<RawLines["work"][number]["lines"][number]> = {}) => ({ ask, line: text, ...more });
const FIRST = "Audited 40 fluid charts on a ward before and after a handover sheet line; balances worked out rose from 17 to 22, which could be chance.";
const NEXT = "Tested the rise with a statistical test in November and found it could be chance.";
const LAST = "Briefed two safety huddles on one new line for the handover sheet.";
const tidy = (raw: Partial<RawLines>, projects = [project("a")], left?: LeftOut[]) => tidyLines({ work: [], missing: [], ...raw }, ADVERT, projects, JOB, left && ((l) => left.push(l)));
const work = (from: string, ...lines: RawLines["work"][number]["lines"][number][]) => ({ from, thing: "fluid charts on a ward", lines });

test.describe("What is kept of an answer", () => {
  test("a card for each project, its first line first, each under the advert's own words", () => {
    expect(tidy({ work: [work("a", line(FIRST, "taking part in clinical audit"), line(NEXT, "good knowledge of statistics"), line(LAST))] })).toEqual([
      { from: "a", lines: [{ text: FIRST, ask: "taking part in clinical audit" }, { text: NEXT, ask: "Good knowledge of statistics" }, { text: LAST }] },
    ]);
  });

  test("no card without its first line, whatever stands under it", () => {
    const left: LeftOut[] = [];
    expect(tidy({ work: [work("a", line("Audited 60 fluid charts on a ward."), line(NEXT))] }, undefined, left)).toEqual([]);
    expect(left.map((l) => l.why)).toEqual(["figure"]);
    expect(tidy({ work: [work("a", line(""), line(NEXT))] })).toEqual([]);
    // One that only says too little of what the work was on is still better than no card.
    expect(tidy({ work: [work("a", line("Added one line to the handover sheet in September."), line(NEXT))] })).toHaveLength(1);
  });

  test("the line as it was first written is used where the last reading spoils it", () => {
    const spoiled = "Audited 60 fluid charts on a ward in September and in November.";
    expect(tidy({ work: [work("a", line(spoiled, "", { was: FIRST }))] })[0]!.lines).toEqual([{ text: FIRST }]);
    // A first line taken out altogether comes back too, because the others lean on it; one under it that was left out on purpose stays out.
    expect(tidy({ work: [work("a", line("", "", { was: FIRST }), line("", "", { was: NEXT }))] })[0]!.lines).toEqual([{ text: FIRST }]);
  });

  test("a doubt the project has about its result stays in the line, whatever its last reading made of it", () => {
    const sure = "Audited 40 fluid charts on a ward before and after a handover sheet line, and 17 then 22 had the balance worked out.";
    const surer = "Tested the rise with a statistical test in November.";
    expect(tidy({ work: [work("a", line(sure, "", { was: FIRST }), line(surer, "", { was: NEXT, doubt: "unclear" }))] })[0]!.lines.map((l) => l.text)).toEqual([FIRST, NEXT]);
    // Where the first writing can't be used, one under the first is left out, and the first stands, because the others lean on it.
    const left: LeftOut[] = [];
    const wrong = "Tested the rise in 60 charts in November and found it could be chance.";
    expect(tidy({ work: [work("a", line(sure, "", { was: FIRST.replace("40", "60") }), line(surer, "", { was: wrong }))] }, undefined, left)[0]!.lines.map((l) => l.text)).toEqual([sure]);
    expect(left).toEqual([{ ask: "", line: surer, why: "in doubt" }]);
    // One its reader called wrong isn't brought back for its doubt.
    expect(tidy({ work: [work("a", line(sure, "", { was: FIRST, doubt: "wrong" }))] })[0]!.lines.map((l) => l.text)).toEqual([sure]);
  });

  test("a project that isn't on this job's page has a card only when it answers something the advert asks for", () => {
    const left: LeftOut[] = [];
    const [on, off] = [project("a"), project("b", { on: false })];
    const other = "Briefed two safety huddles on fluid charts on a ward.";
    expect(tidy({ work: [work("a", line(FIRST)), work("b", line(other))] }, [on, off], left).map((c) => c.from)).toEqual(["a"]);
    expect(left).toEqual([{ ask: "", line: other, why: "answers nothing" }]);
    expect(tidy({ work: [work("a", line(FIRST)), work("b", line(other, "Accurate record keeping"))] }, [on, off]).map((c) => c.from)).toEqual(["b", "a"]);
    // With nothing better there is, it is still there.
    expect(tidy({ work: [work("b", line(other))] }, [on, off]).map((c) => c.from)).toEqual(["b"]);
  });

  test("a line its last reader called wrong is left out though it was put right, unless it is the first; one they stumbled over goes last", () => {
    const left: LeftOut[] = [];
    expect(tidy({ work: [work("a", line(FIRST, "", { doubt: "wrong" }), line(NEXT, "", { doubt: "wrong" }), line(LAST))] }, undefined, left)[0]!.lines.map((l) => l.text)).toEqual([FIRST, LAST]);
    expect(left).toEqual([{ ask: "", line: NEXT, why: "in doubt" }]);
    expect(tidy({ work: [work("a", line(FIRST), line(NEXT, "", { doubt: "unclear" }), line(LAST))] })[0]!.lines.map((l) => l.text)).toEqual([FIRST, LAST, NEXT]);
  });

  test("only their own projects, each once", () => {
    const left: LeftOut[] = [];
    expect(tidy({ work: [work("b", line(FIRST)), work("a", line(FIRST)), work("a", line(NEXT))] }, undefined, left)).toHaveLength(1);
    expect(left.map((l) => l.why)).toEqual(["no such project", "no such project"]);
  });

  test("the cards run in the advert's order, then what nobody shows, then what answers nothing by name", () => {
    const cards = tidy(
      {
        work: [work("a", line(FIRST)), work("b", line("Timed 16 students' hands in ice water, and swearing kept them in 9.9 seconds longer.", "Good knowledge of statistics")), work("c", line("Weighed food waste at a café for three weeks, and got it to bake twice a day.", "collecting data to a set method"))],
        missing: ["Experience of pivot tables and lookups"],
      },
      [project("a"), project("b", { page: "Timed 16 students' hands in ice water, swearing kept them in 9.9 seconds longer" }), project("c", { page: "Weighed food waste at a café for three weeks and got it to bake twice a day" })],
    );
    expect(cards.map((c) => c.from ?? c.ask)).toEqual(["c", "b", "Experience of pivot tables and lookups", "a"]);
    expect(cards[2]).toEqual({ ask: "Experience of pivot tables and lookups", lines: [] });
  });

  test("nobody is told they lack a thing their files use, that the advert doesn't ask for, or more than a few of them", () => {
    const left: LeftOut[] = [];
    const missing = ["Confident use of Tableau", "know Kotlin", "Experience of pivot tables and lookups", "Accurate record keeping", "Good knowledge of statistics"];
    const cards = tidy({ missing }, [project("a", { source: "The charts were drawn in Tableau." })], left);
    expect(cards.map((c) => c.ask)).toEqual(["Experience of pivot tables and lookups", "Accurate record keeping"]);
    expect(cards).toHaveLength(GAPS);
    expect(left.map((l) => l.why)).toEqual(["one shows it", "not in the advert", "too many"]);
  });

  test("no more than are read: projects, lines, lines to one ask, and every project's first before any project's second", () => {
    const subjects = ["owls", "ferries", "bakers", "teapots", "wheelchairs", "violins", "glaciers"];
    const places = ["barns", "harbours", "kitchens", "museums", "stations", "churches", "valleys"];
    const lines = (s: string, i: number) => ["Counted", "Drew", "Sorted", "Sold"].map((did) => `${did} ${s} in ${places[i]} by ${did === "Counted" ? "hand" : did === "Drew" ? "lamplight" : did === "Sorted" ? "colour" : "auction"}`);
    const projects = subjects.map((s, i) => project(s, { page: lines(s, i).join("\n") }));
    const cards = tidy({ work: subjects.map((s, i) => ({ from: s, thing: s, lines: lines(s, i).map((l) => line(l, "Accurate record keeping")) })) }, projects);
    const all = cards.flatMap((c) => c.lines);
    expect(cards).toHaveLength(CARDS);
    expect(all).toHaveLength(LINES);
    expect(cards.every((c) => c.lines.length >= 1 && c.lines.length <= 1 + UNDER)).toBe(true);
    expect(all.filter((l) => l.ask)).toHaveLength(LINES_EACH);
    // What is on the job's own page comes first where there isn't room for everything.
    const off = tidy({ work: subjects.map((s, i) => ({ from: s, thing: s, lines: [line(lines(s, i)[0]!)] })) }, projects.map((p, i) => ({ ...p, on: i > 1 })));
    expect(off.map((c) => c.from)).toEqual(subjects.slice(2));
  });

  test("the stand-in's answer goes through the same checks", () => {
    const p = project("a", { steps: ["Audited 40 fluid charts on the ward", "Briefed two safety huddles"], skills: ["Clinical audit"] });
    expect(tidyLines(mockLines(ADVERT, [p], JOB), ADVERT, [p], JOB)[0]).toEqual({ from: "a", lines: [{ text: "Audited 40 fluid charts on the ward.", ask: "Clinical Audit" }, { text: "Briefed two safety huddles." }] });
  });
});

const CARD: JobCard = { from: "a", lines: [{ text: "Audited 40 charts.", ask: "clinical audit" }, { text: "Briefed two huddles." }] };
const GAP: JobCard = { ask: "pivot tables", lines: [] };
const OWN: JobCard = { from: "b", lines: [{ text: "Ran the stall." }], mine: true };

test.describe("Reading them back", () => {
  test("nothing written is not the same as an answer with nothing in it", () => {
    for (const never of [undefined, null, "", "lines", 0, {}, true]) expect(readCards(never)).toBeUndefined();
    expect(readCards([])).toEqual([]);
  });

  test("rubbish is passed over and never throws; what is good beside it stays", () => {
    const long = "x".repeat(LINE_CHARS + 1), longest = "y".repeat(LINE_CHARS);
    const rubbish = [
      null, 7, "card", [], [[CARD]], {}, { lines: "no" }, { from: "a" }, { from: "a", lines: [] }, { lines: [{ text: "Nobody's." }] }, { from: 3, lines: [{ text: "Of a number." }] }, { from: "f".repeat(65), lines: [{ text: "Too long a name." }] },
      { ...CARD, lines: [null, 3, "text", {}, { text: "" }, { text: "   " }, { text: 4 }, { text: long }, { text: "\ud800" }, ...CARD.lines, { text: longest, ask: long }], hidden: "<script>", mine: "yes" },
      { ...CARD, lines: [{ text: "The same project again." }] },
      { ...GAP, mine: true }, { ask: "Pivot  Tables", lines: [] }, { ask: long, lines: [] },
      { ...OWN, lines: [{ text: "  Ran\n the\tstall. ", ask: " market  stalls ", colour: "red" }] },
    ];
    expect(readCards(rubbish)).toEqual([{ from: "a", lines: [...CARD.lines, { text: longest }] }, GAP, { from: "b", lines: [{ text: "Ran the stall.", ask: "market stalls" }], mine: true }]);
    expect(readCards(Object.create(null))).toBeUndefined();
  });

  test("no more than a link keeps, which is all an answer can hold and the person's own beside it", () => {
    expect(readCards(Array.from({ length: 60 }, (_, i) => ({ from: `p${i}`, lines: Array(9).fill({ text: "Sold cakes." }) })))!.map((c) => c.lines.length)).toEqual(Array(CARDS_KEPT).fill(LINES_A_CARD));
    expect(CARDS + GAPS).toBeLessThanOrEqual(CARDS_KEPT);
    expect(1 + UNDER).toBe(LINES_A_CARD);
    expect(ASK_CHARS).toBeLessThan(LINE_CHARS);
    // The longest line the AI is let write, in ordinary words.
    expect(LINE_WORDS.most * 9).toBeLessThanOrEqual(LINE_CHARS);
  });

  test("they are the last entry of a link's `ranking`, and nothing else in it moves", () => {
    const picks = [{ exhbtId: "a", reason: "Fits.", asks: "clinical audit", by: "Audited", yes: true }];
    const before = { matched: ["a", "b"], missing: "pivot tables", kept: { b: { size: 2 as const } } };
    const without = rankingOf(picks, { a: "Fits.", b: "Once." }, before), with_ = rankingOf(picks, { a: "Fits.", b: "Once." }, { ...before, lines: [CARD, GAP] });
    expect(without).toEqual([picks[0], { exhbtId: "b", reason: "Once.", size: 2 }, { matched: ["a", "b"], missing: "pivot tables" }]);
    expect(with_).toEqual([...without.slice(0, -1), { matched: ["a", "b"], missing: "pivot tables", lines: [CARD, GAP] }]);
    expect(linkOfRanking(["a"], asStored(with_))).toEqual({ ...linkOfRanking(["a"], without), lines: [CARD, GAP] });
    // On a link made before tiles they are the entry's only word, and an empty answer is kept as one.
    expect(rankingOf([], {}, { lines: [] })).toEqual([{ lines: [] }]);
    expect(linkOfRanking([], [{ lines: [] }]).lines).toEqual([]);
    expect("lines" in linkOfRanking(["a"], without)).toBe(false);
  });

  for (const which of STORES)
    test(`the ${which} store gives back what was written, leaves it alone when a save says nothing of it, and keeps none of the rubbish`, async () => {
      tables.clear();
      const { store } = on(which);
      const userId = crypto.randomUUID();
      const made = { userId, company: "Harrowfield", roleTitle: "Audit Assistant", slug: `h-${which}`, slugStyle: "clean" as const, intro: "", picks: [{ exhbtId: "a", reason: "" }], listingText: ADVERT, listingUrl: null };
      const id = await store.createJobLink({ ...made, matched: ["a"], missing: "pivot tables" });
      const lines = async () => (await store.getJobLink(id))!.lines;
      expect("lines" in (await store.getJobLink(id))!).toBe(false);
      await store.updateJobLink(id, userId, { lines: [CARD, GAP, OWN, { junk: true } as unknown as JobCard] });
      expect(await lines()).toEqual([CARD, GAP, OWN]);
      await store.updateJobLink(id, userId, { intro: "Hello.", picks: [] });
      expect(await lines()).toEqual([CARD, GAP, OWN]);
      expect((await store.getJobLink(id))!).toMatchObject({ intro: "Hello.", matched: ["a"], missing: "pivot tables" });
      await store.updateJobLink(id, userId, { lines: undefined });
      expect((await store.listJobLinks(userId))[0]!.lines).toEqual([CARD, GAP, OWN]);
      await store.updateJobLink(id, userId, { lines: [] });
      expect((await store.getJobLinkBySlug(userId, `h-${which}`))!.lines).toEqual([]);
      const second = await store.createJobLink({ ...made, slug: "second", lines: [CARD, 4 as unknown as JobCard] });
      expect((await store.getJobLink(second))!.lines).toEqual([CARD]);
      // What a person downloads of their account has them: they are theirs.
      expect(JSON.stringify(await store.exportUserData(userId, "x@example.com"))).toContain("Briefed two huddles.");
    });
});

test.describe("The person's own hand", () => {
  test("a line typed in is theirs, and so is one under something no project shows", () => {
    expect(typeLine([CARD, GAP], cardKey(CARD), 1, "Briefed three huddles.")).toEqual([{ ...CARD, lines: [CARD.lines[0], { text: "Briefed three huddles." }], mine: true }, GAP]);
    expect(typeLine([CARD, GAP], cardKey(GAP), 0, "Built pivot tables at work.")).toEqual([CARD, { ask: "pivot tables", lines: [{ text: "Built pivot tables at work." }], mine: true }]);
  });

  test("a card whose last line goes stands for what is asked again, or goes too", () => {
    const one = dropLine([CARD], cardKey(CARD), 1);
    expect(one).toEqual([{ from: "a", lines: [CARD.lines[0]], mine: true }]);
    expect(dropLine(one, cardKey(CARD), 0)).toEqual([{ from: "a", ask: "clinical audit", lines: [] }]);
    expect(dropLine([OWN, GAP], cardKey(OWN), 0)).toEqual([GAP]);
    // What stood with it is still under what it showed, and what shows something of its own is not.
    const three: JobCard = { from: "a", lines: [{ text: "One.", ask: "clinical audit" }, { text: "Two." }, { text: "Three.", ask: "teaching" }] };
    expect(dropLine([three], cardKey(three), 0)[0]!.lines).toEqual([{ text: "Two.", ask: "clinical audit" }, three.lines[2]]);
    expect(dropLine([{ ...three, lines: three.lines.slice(1) }, GAP], cardKey(three), 0)[0]!.lines).toEqual([three.lines[2]]);
    expect(dropLine([{ ...three, lines: [three.lines[0]!, three.lines[2]!] }], cardKey(three), 0)[0]!.lines).toEqual([three.lines[2]]);
    expect(dropLine([three], cardKey(three), 1)[0]!.lines).toEqual([three.lines[0], three.lines[2]]);
    const filled = typeLine([GAP], cardKey(GAP), 0, "Mine.");
    expect(dropLine(filled, cardKey(GAP), 0)).toEqual([GAP]);
    // A place for a line under a project it is from is filled like any other.
    expect(typeLine([{ from: "a", ask: "clinical audit", lines: [] }], cardKey(CARD), 0, "Again.")).toEqual([{ from: "a", ask: "clinical audit", lines: [{ text: "Again." }], mine: true }]);
  });

  test("an answer leaves their own cards where they are and answers nothing of theirs again", () => {
    const own: JobCard = { ask: "Pivot tables", lines: [{ text: "Built them at work." }], mine: true };
    const now = [CARD, OWN, { from: "z", lines: [{ text: "Old." }] }, own];
    const came: JobCard[] = [
      { from: "a", lines: [{ text: "New for a." }, { text: "Shows pivot tables.", ask: "pivot tables" }] },
      { from: "b", lines: [{ text: "Not again." }] },
      { from: "c", lines: [{ text: "For their ask.", ask: "pivot  tables" }] },
      GAP,
      { from: "d", lines: [{ text: "New for d." }] },
      { from: "e", lines: [{ text: "New for e." }] },
    ];
    expect(withAnswer(now, came)).toEqual([{ from: "a", lines: [{ text: "New for a." }] }, OWN, { from: "d", lines: [{ text: "New for d." }] }, own, { from: "e", lines: [{ text: "New for e." }] }]);
    expect(withAnswer(undefined, came.slice(0, 1))).toEqual(came.slice(0, 1));
    expect(withAnswer([], [])).toEqual([]);
    const many = Array.from({ length: CARDS_KEPT }, (_, i): JobCard => ({ from: `m${i}`, lines: [{ text: "Mine." }], mine: true }));
    expect(withAnswer(many, came)).toEqual(many);
  });

  test("a change taken back leaves what was typed since", () => {
    // A line taken out, then the one over it typed in.
    const out = dropLine([CARD, GAP], cardKey(CARD), 1);
    expect(takeBack(out, [CARD, GAP], out)).toEqual([CARD, GAP]);
    expect(takeBack(typeLine(out, cardKey(CARD), 0, "Typed since."), [CARD, GAP], out)).toEqual([{ from: "a", lines: [{ text: "Typed since.", ask: "clinical audit" }, CARD.lines[1]], mine: true }, GAP]);
    // A card that went.
    expect(takeBack([GAP], [OWN, GAP], [GAP])).toEqual([OWN, GAP]);
    // An answer, with a card of it typed in since and one of theirs changed.
    const came: JobCard[] = [{ from: "a", lines: [{ text: "New for a." }] }, { from: "d", lines: [{ text: "New for d." }] }], next = withAnswer([CARD, OWN, GAP], came);
    expect(takeBack(next, [CARD, OWN, GAP], next)).toEqual([CARD, OWN, GAP]);
    const typed = typeLine(typeLine(next, "from d", 0, "Mine now."), cardKey(OWN), 0, "Ran two stalls.");
    expect(takeBack(typed, [CARD, OWN, GAP], next)).toEqual([CARD, { ...OWN, lines: [{ text: "Ran two stalls." }] }, GAP, { from: "d", lines: [{ text: "Mine now." }], mine: true }]);
    // The first answer: there is nothing to go back to but an empty list, which the server can be told.
    expect(takeBack(came, undefined, came)).toEqual([]);
  });

  test("two lists are the same when they would be kept as the same", () => {
    expect(sameCards([CARD], [{ lines: [...CARD.lines, { text: " " }], from: "a" }])).toBe(true);
    expect(sameCards([CARD], [{ ...CARD, mine: true }])).toBe(false);
    expect(sameCards(undefined, [])).toBe(false);
    expect(sameCards(undefined, undefined)).toBe(true);
  });
});

test.describe("What is copied", () => {
  test("a card's lines, one a row, with nothing before them", () => {
    expect(cardText({ ...CARD, lines: [...CARD.lines, { text: " " }] })).toBe("Audited 40 charts.\nBriefed two huddles.");
  });
  test("all of them: what is asked, the lines, an empty row between cards, no gaps, those that answer nothing last, and the link", () => {
    const both: JobCard = { from: "c", lines: [{ text: "One.", ask: "record keeping" }, { text: "Two.", ask: "Record keeping" }, { text: "Three.", ask: "statistics" }] };
    const text = "Clinical audit\nAudited 40 charts.\nBriefed two huddles.\n\nRecord keeping\nOne.\nTwo.\nStatistics\nThree.\n\nRan the stall.";
    expect(allText([OWN, CARD, GAP, both])).toBe(text);
    expect(allText([OWN, CARD, GAP, both], "https://sam.exhbt.co.uk/harrowfield")).toBe(`${text}\n\nhttps://sam.exhbt.co.uk/harrowfield`);
    expect(partsOf({ ask: "pivot tables", lines: [{ text: "Mine." }], mine: true })).toEqual([{ ask: "pivot tables", lines: [{ text: "Mine.", at: 0 }] }]);
  });
});
