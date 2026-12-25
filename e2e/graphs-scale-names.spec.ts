import { test } from "@playwright/test";
import { turnOf, whenOf } from "../components/graphs/draw/order";
import { counted } from "../components/graphs/draw/counted";
import { readAnswers, shapeOf } from "../lib/graphs/forms/steps";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { twice } from "../lib/graphs/twice";
import { file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import "../components/graphs/draw/figure";

/**
 * Answers on a scale: letters for the steps, the lines of a tally, the statement a title is about, and a check that is done again. Four that need each rule
 * and four that must be left alone. None is one of the sixty.
 */
test("answers on a scale", async () => {
  const read = async (csv: string, text = "A survey.") => {
    const { paper } = await planOf([file("report.md", text), file("tally.csv", csv)]),
      t = paper.m.tables[0]!,
      s = shapeOf(t, paper.m);
    return s ? readAnswers(t, paper.m, s) : null;
  };
  /* ---------------- letters ---------------- */
  {
    const a = await read(
      "Statement,SD,D,N,A,SA,blank\nThe hall was warm,1,3,4,10,6,0\nI could hear the band,0,2,2,12,7,1\nTickets cost too much,5,9,5,3,2,0\n",
    );
    is(
      "SD to SA are the five answers",
      a?.steps.join() === "Strongly disagree,Disagree,Neither,Agree,Strongly agree" && a.mid === 2,
      JSON.stringify(a),
    );
    is("those who left it blank are counted once, as people", a?.people === 24 && /left a line blank/.test(a.notes.join()), JSON.stringify(a));
    is("and the numbers are the file's", a?.n[2]!.join() === "5,9,5,3,2");
    const b = await read("Question,SD,D,A,SA\nThe path is clear,2,4,15,9\nThe bench is useful,1,1,20,8\nDogs are a problem,12,10,5,3\n");
    is("with no middle there is none", b?.steps.length === 4 && b.mid === -1, JSON.stringify(b));
    const c = await read("Statement,SA,A,U,D,SD\nLunch is long enough,3,8,4,12,6\nThe queue is fair,2,9,9,8,5\nI bring my own food,14,9,1,5,4\n");
    is(
      "the other way round, lowest first",
      c?.steps[0] === "Strongly disagree" && c.steps[2] === "Undecided" && c.n[0]!.join() === "6,12,4,8,3",
      JSON.stringify(c),
    );
    const d = await read(
      "Statement,SD,D,N,A,SA\nQ1. The app was quick,1,3,4,10,6\nQ2. The icons were clear,0,2,3,12,7\nQ3. I would pay for it,5,9,5,3,2\n,,,,,\nHow often did you open it,,,,,\nnever,3,,,,\nonce a day,14,,,,\nmore,7,,,,\n",
    );
    is(
      "a second list under the tally is no statement, and Q1 is no part of a name",
      d?.names.join("|") === "The app was quick|The icons were clear|I would pay for it",
      JSON.stringify(d?.names),
    );
    is("a standard deviation is no answer", (await read("Site,Mean,SD,N\nBeck,4.1,0.6,12\nMoor,3.2,0.8,12\nWood,5.0,0.7,11\n")) === null);
    is("two letters alone are no scale", (await read("Team,D,A\nReds,4,7\nBlues,6,2\nGreens,3,3\n")) === null);
    is("grades are none", (await read("School,A,B,C,D\nNorth,12,20,14,6\nSouth,9,22,17,8\nEast,15,18,11,4\n")) === null);
    is("blood groups are none", (await read("Clinic,A,B,AB,O\nHigh St,40,11,4,45\nQuay,38,9,3,50\nPark,44,12,5,39\n")) === null);
  }
  /* ---------------- the statement a title is about ---------------- */
  const lines = ["The bus stops near my work", "I trust the bus to be on time", "I can afford the bus fare", "The buses are clean"],
    steps = [
      [2, 4, 3, 12, 9],
      [11, 9, 4, 4, 2],
      [3, 6, 6, 10, 5],
      [1, 3, 8, 13, 5],
    ];
  const dark = async (names: string[], title: string) => {
    const csv = `Statement,Strongly disagree,Disagree,Neither,Agree,Strongly agree\n${names.map((n, i) => [n, ...steps[i]!].join(",")).join("\n")}\n`,
      { paper } = await planOf([file("report.md", "I asked thirty commuters."), file("tally.csv", csv)]),
      o = (paper.offers ?? []).find((q) => q.form === "scale"),
      g =
        o &&
        graphOf(paper.m, paper, {
          finding: title,
          kind: "picture",
          measure: "People, %",
          across: [],
          acrossName: "",
          rows: [],
          rowIs: "statement",
          rowsAre: "statements",
          strong: [],
          limit: { value: "", name: "", on: "" },
          title,
          note: { text: "", on: "", at: "" },
          tested: "",
          file: { table: "", form: (o as { code?: string; id?: string }).code ?? (o as { id?: string }).id ?? "O1", x: "", y: [], by: "" },
        }),
      p = g?.every ?? g?.plain;
    const { figure } = await import("../components/graphs/draw/figure"),
      html = p ? figure(p, [420], { id: "a" }).html : "";
    return names.filter((n) =>
      new RegExp(
        `font-weight="?(?:6|7)\\d\\d[^>]*>[^<]*${n.split(" ").slice(0, 4).join(" ")}|class="[^"]*gx-(?:f|b|strong)[^"]*"[^>]*>[^<]*${n.split(" ").slice(0, 3).join(" ")}`,
      ).test(html),
    );
  };
  is(
    "the fare is the dark one",
    (await dark(lines, "Commuters who took the bus could mostly afford the fare")).join() === lines[2],
    (await dark(lines, "Commuters who took the bus could mostly afford the fare")).join("|"),
  );
  is(
    "not the word that three lines share",
    (await dark(lines, "Few bus users trust it to be on time")).join() === lines[1],
    (await dark(lines, "Few bus users trust it to be on time")).join("|"),
  );
  const work = ["Workers get enough breaks", "I feel safe working at height", "My tools are looked after", "There is time to tidy the site"];
  is(
    "\u201cworkers\u201d is who was asked, and no statement\u2019s own word",
    (await dark(work, "Builders said time to tidy the site was short")).join() === work[3],
    (await dark(work, "Builders said time to tidy the site was short")).join("|"),
  );
  is(
    "the clean buses",
    (await dark(lines, "Most people found the buses clean")).join() === lines[3],
    (await dark(lines, "Most people found the buses clean")).join("|"),
  );
  /* ---------------- a dash for each answer ---------------- */
  const said = (over: string, test: string, rows: string[]) => counted(over, test, rows, [], []).over;
  is(
    "the rows are statements and the dashes are answers",
    said("37 cooks, one dash for each answer.", "37 cooks answered six statements", ["cook", "cooks"]) === "One dash for each answer.",
    said("37 cooks, one dash for each answer.", "37 cooks answered six statements", ["cook", "cooks"]),
  );
  is("a dot each stays a dot each", /one dot each/.test(said("64 students, one dot each.", "64 students, 32 per group", ["student", "students"])));
  /* ---------------- a check done again ---------------- */
  for (const [a, b] of [
    ["Audit", "Re-audit"],
    ["Baseline", "Retest"],
    ["Survey", "Re-survey"],
    ["First count", "Second count"],
  ] as const) {
    is(`${a} comes before ${b}`, whenOf([a, b])?.join() === "0,1" && turnOf([b, a])?.join() === "1,0", String(whenOf([a, b])));
    is(`${a} and ${b} are one thing measured twice`, twice({ across: [{ name: a }, { name: b }], rowIs: "ward" }));
  }
  for (const [a, b] of [
    ["Audit", "Inspection"],
    ["Research", "Teaching"],
    ["Reception", "Year 1"],
    ["Test", "Coursework"],
  ] as const)
    is(
      `${a} and ${b} are in no order`,
      whenOf([a, b]) === null && !twice({ across: [{ name: a }, { name: b }], rowIs: "school" }),
      String(whenOf([a, b])),
    );
});
