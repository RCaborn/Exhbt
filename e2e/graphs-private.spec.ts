import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { graphRoad } from "../lib/graph-maker/road";
import { graphSteps, type Pictures } from "../lib/graph-maker/steps";
import { fitPaper } from "../lib/graph-wire";
import type { AskedPlan } from "../lib/graphs/asked-plan";
import { planOf } from "../lib/graphs";
import { askedGraph, candidates } from "../lib/graphs/eye";
import { pngOf, ROAD_PLANS } from "./graph-roads";
import { filesOf, FIXTURES } from "./graphs";

// A picture can't be cleaned as words are, so a graph that would print somebody's email address, phone number or student
// number is never drawn, not even with the address cut short (lib/graph-maker/private.ts, decision 0046).

const enc = new TextEncoder(), NOBODY = /This graph would print people's email addresses, phone numbers or student numbers/;
const REPORT = "I scored five people on a typing test at my sixth form and wrote up what I saw. The best score was 80 words a minute. I timed each person for one minute on the same passage.\n";
const SCORES = [41, 72, 55, 63, 80];
const by = (file: Partial<AskedPlan["file"]>, rows: AskedPlan["rows"] = []): AskedPlan => {
  const base = ROAD_PLANS["gym-members-staying"]!;
  return { ...base, finding: "The best score was 80 words a minute", title: "The best score was 80 words a minute", measure: "Words a minute", rows, file: { ...base.file, table: rows.length ? "" : "T1", y: [], x: "", how: "", ...file } };
};
const filesWith = (csv: string, report = REPORT) => [{ name: "report.txt", bytes: enc.encode(report) }, { name: "scores.csv", bytes: enc.encode(csv) }];
async function made(files: { name: string; bytes: Uint8Array }[], plan: AskedPlan): Promise<{ paper: string; came: Pictures }> {
  const steps = graphSteps(), paper = (await steps.paper(files))!;
  return { paper, came: await steps.pictures(plan) };
}

const PEOPLE: [what: string, heading: string, cells: string[]][] = [
  ["emails", "Student email", ["jo.bell", "sam.lee", "ade.cole", "kit.rowe", "mia.hart"].map((n) => `${n}@student.ac.uk`)],
  ["names with an email beside them", "Person", ["Jo jo@x.ac.uk", "Sam sam@x.ac.uk", "Ade ade@x.ac.uk", "Kit kit@x.ac.uk", "Mia mia@x.ac.uk"]],
  ["mobile numbers", "Person", [1, 2, 3, 4, 5].map((n) => `07700 90012${n}`)],
  ["student numbers", "Student number", [1, 2, 3, 4, 5].map((n) => `2101234${n}`)],
  ["ID numbers", "ID", [1, 2, 3, 4, 5].map((n) => `2101234${n}`)],
  ["four-digit candidate numbers", "Candidate number", [1, 2, 3, 4, 5].map((n) => `701${n}`)],
];
for (const [what, heading, cells] of PEOPLE) {
  test(`a graph with ${what} for its rows is never drawn, from the file's columns or from copied rows`, async () => {
    const files = filesWith([`${heading},Room,Score`, ...cells.map((c, i) => `${c},${"AB"[i % 2]},${SCORES[i]}`)].join("\n"));
    for (const plan of [by({ y: ["Score"], x: heading }), by({}, cells.map((name, i) => ({ name, values: [`${SCORES[i]}`] })))]) {
      const { paper, came } = await made(files, plan);
      for (const c of cells) expect(paper).not.toContain(c);
      expect(JSON.stringify(came)).toMatch(NOBODY);
      // The reason goes back to Haiku, so it holds none of them either.
      for (const c of cells) expect(JSON.stringify(came)).not.toContain(c);
    }
    // The same file still gives a graph of its rooms.
    const { came } = await made(files, by({ y: ["Score"], x: "Room", how: "average" }));
    expect("shown" in came && came.question.pictures[0]!.words.on).toEqual(expect.arrayContaining(["Room A", "Room B"]));
    for (const c of cells) expect(JSON.stringify(came)).not.toContain(c);
  });
}

test("names, room numbers and years are nobody's details, and are drawn", async () => {
  for (const [heading, cells] of [["Person", ["Jo", "Sam", "Ade", "Kit", "Mia"]], ["Room", ["R101", "R102", "R103", "R104", "R105"]], ["Mobile", ["iPhone", "Pixel", "Galaxy", "Fairphone", "Nokia"]], ["Year", ["2020", "2021", "2022", "2023", "2024"]]] as const) {
    const { came } = await made(filesWith([`${heading},Score`, ...cells.map((c, i) => `${c},${SCORES[i]}`)].join("\n")), by({ y: ["Score"], x: heading }));
    expect(JSON.stringify("shown" in came ? came.question.pictures[0]!.words.on : came), heading).toContain(cells[0]!);
  }
});

test("a candidate number over the table, and an email's open rate, cost nobody their graph", async () => {
  const report = "I kept the yearly sales of a shop. Sales rose to 15,500 in 2020 and fell to 9,800 the year after.\n";
  for (const top of ["", "Candidate number,40213\n", "Candidate number,40213\n\n"]) {
    const { paper, came } = await made(filesWith(`${top}Year,Sales\n2019,12000\n2020,15500\n2021,9800\n2022,11200\n`, report), {
      ...by({}, [{ name: "Sales", values: ["12000", "15500", "9800", "11200"] }]),
      kind: "lines", finding: "Sales rose to 15,500 in 2020", title: "Sales rose to 15,500 in 2020", measure: "Sales", across: ["2019", "2020", "2021", "2022"],
    });
    expect(paper, top).not.toContain("40213");
    expect(paper, top).toMatch(/2020\t15500/);
    expect("shown" in came ? came.shown.length : JSON.stringify(came), top).toBeGreaterThan(0);
  }
  const { paper, came } = await made(filesWith("Week,Email open rate\n1,23.4\n2,25.1\n3,26.2\n4,27.9\n", "The email open rate rose from 23.4 to 27.9 in four weeks.\n"), {
    ...by({}, [{ name: "Email open rate", values: ["23.4", "25.1", "26.2", "27.9"] }]),
    kind: "lines", finding: "The email open rate rose from 23.4 to 27.9", title: "The email open rate rose from 23.4 to 27.9", measure: "Email open rate", across: ["1", "2", "3", "4"],
  });
  expect(paper).toContain("27.9");
  expect("shown" in came ? came.shown.length : JSON.stringify(came)).toBeGreaterThan(0);
});

test("none of the eleven projects' own pictures is held back by this", async () => {
  test.setTimeout(120_000);
  for (const [name, plan] of Object.entries(ROAD_PLANS)) {
    const files = filesOf(name, join(FIXTURES, "roads")), { paper } = await planOf(files), all = candidates(paper.m, paper, plan, await askedGraph(paper.m, paper, plan));
    const { came } = await made(files, plan);
    expect(all.length, name).toBeGreaterThan(0);
    expect("shown" in came && came.shown.length, name).toBe(all.length);
  }
});

test("a network of emails or mobiles isn't drawn, even where a long address would be cut short, and the other picture takes its letter", async () => {
  const files = filesOf("advice-network", join(FIXTURES, "roads"));
  const as = (to: (n: string) => string) => files.map((f) => (f.name.endsWith("csv") ? { name: f.name, bytes: enc.encode(new TextDecoder().decode(f.bytes).replace(/\bS\d\d\b/g, to)) } : f));
  const plan = ROAD_PLANS["advice-network"]!, pictures = async (to: (n: string) => string) => {
    const { came } = await made(as(to), plan);
    if (!("shown" in came)) throw new Error(JSON.stringify(came));
    return came;
  };
  expect((await pictures((n) => n)).shown.map((s) => s.g.recipe.form)).toContain("net");
  for (const to of [(n: string) => `person${n.slice(1)}@housing.org.uk`, (n: string) => `07700 9001${n.slice(1)}`]) {
    const { shown, question } = await pictures(to);
    expect(shown.map((s) => s.letter)).toEqual(["A"]);
    expect(question.pictures.map((p) => p.letter)).toEqual(["A"]);
    expect(shown[0]!.g.recipe.form).not.toBe("net");
    expect(JSON.stringify([shown, question.pictures])).not.toMatch(/person\d\d|housi|07700/);
  }
});

test("a file with nothing else to draw by: Haiku is told once, no picture is ever sent, and there is no graph", async () => {
  const steps = graphSteps(), [, heading, cells] = PEOPLE[0]!, sent: string[] = [];
  const paper = (await steps.paper(filesWith([`${heading},Score`, ...cells.map((c, i) => `${c},${SCORES[i]}`)].join("\n"))))!;
  const came = await graphRoad({
    paper,
    pictures: steps.pictures,
    choose: steps.choose,
    last: steps.last,
    title: steps.title,
    retitle: steps.retitle,
    pick: steps.pick,
    photos: async (shown) => shown.map(() => pngOf(720, 400)),
    ask: async (asked) => {
      sent.push(asked.step);
      expect(JSON.stringify(asked)).not.toContain("@");
      if (asked.step === "again") expect(asked.reason).toMatch(NOBODY);
      return { answer: by({ y: ["Score"], x: heading }) };
    },
  });
  expect([sent, came]).toEqual([["plan", "again"], "none"]);
});

test("the card of a long file leaves out who its rows are, and keeps what was measured", async () => {
  for (const [heading, of] of [
    ["Student number", (i: number) => `${21012000 + i * 7}`],
    ["Student ID", (i: number) => `s${2101200 + i}`],
    ["Student email", (i: number) => `person${i}@student.ac.uk`],
    ["Mobile", (i: number) => `07700 9${String(i).padStart(5, "0")}`],
  ] as const) {
    const csv = [`${heading},Desk,Contact hours`, ...Array.from({ length: 300 }, (_, i) => `${of(i)},${["North", "Main"][i % 2]},${40 + ((i * 7) % 31) + (i % 2) * 9}`)].join("\n");
    const { paper, came } = await made(filesWith(csv), { ...by({ y: ["Contact hours"], x: "Desk", how: "average" }), measure: "Contact hours" });
    // What a look is sent holds the facts code worked out as well.
    for (const words of [paper, "shown" in came ? came.question.paper : ""]) {
      expect(words, heading).toContain('"Contact hours" number, hours, 40 to 79');
      expect(words).toContain('"Desk" group: North (150), Main (150)');
      expect(words).toMatch(/first row: {2}\| North \| 40/);
      expect(words.replace(/,/g, "")).not.toMatch(/21012\d\d\d|s?2101\d{3}|person\d|07700/);
    }
    const eye = "shown" in came ? came.question.paper : "";
    expect(eye).toMatch(/mean Contact, Main against North/);
    expect(eye).not.toMatch(new RegExp(`^ {2}F\\d.*${heading}[;\\]]`, "m"));
    expect(fitPaper(eye, ["write_up", "small_tables", "long_files"]), "cleaning it again changes nothing").toBe(eye);
  }
});
