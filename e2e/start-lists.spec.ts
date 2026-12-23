import { expect, test } from "@playwright/test";
import { AIM_MAX_CHARS } from "../lib/aim";
import { usernameClaimProblem } from "../lib/hosts";
import { LINK_MAX, linkShape, linksToCheck, nameState, suggestLinks, tidyLink } from "../lib/link-suggest";
import { TILE_LIMITS } from "../lib/portfolio-layout";
import { countsLine, FILES_MAX, keptFiles, leftOutLine, shortName, whyUnread, worthReading } from "../lib/start/files";
import { aimFrom } from "../lib/start/headings";
import { inAppBrowser } from "../lib/start/in-app";
import { PLACES } from "../lib/start/places";
import { finishYears, NO_STUDY, studyLine, studyProblem, type Study } from "../lib/start/study-line";
import { SUBJECTS } from "../lib/start/subjects";
import { suggest } from "../lib/start/suggest";

/** The start's plain functions and lists (decision 0045): links, studies, headings, folders and in-app browsers. */

/** SPEC's table of names, each with its subject and year, and what suggestLinks gives. The chip comes after the bar. */
const LINKS: [string, { subject?: string; year?: string }, string][] = [
  ["Priya Shah", { subject: "Physics", year: "2027" }, "priyashah, priya-shah, pshah, shah, priya-physics, priya-27, priyas | priya"],
  ["Priya Shah", {}, "priyashah, priya-shah, pshah, shah, priyas | priya"],
  // alexmcneil and alex-mcneil: whatever lib/hosts.ts keeps back is never offered.
  ["Alex McNeil", {}, "alexmcneil, amcneil, mcneil, alexm | alex"],
  ["Siobhán O'Brien", {}, "siobhanobrien, siobhan-obrien, sobrien, obrien, siobhano | siobhan"],
  ["Zoë Ćwikła", {}, "zoecwikla, zoe-cwikla, zcwikla, cwikla, zoec | zoe"],
  ["Anne-Marie Okafor", {}, "okafor, aokafor, anne-marieokafor, anne-marie-okafor, anne-marieo | anne-marie"],
  ["Alexandra Featherstone-Hughes", {}, "featherstone-hughes, afeatherstone-hughes, alexandrafeatherstone-hughes, alexandra-featherstone-hughes, alexandraf | alexandra"],
  ["Madonna", { subject: "Physics", year: "2027" }, "madonna-physics, madonna-27 | madonna"],
  ["Madonna", {}, " | madonna"],
  ["Li Wei", {}, "liwei, li-wei, lwei, wei, liw | "],
  ["李雷", {}, " | "],
];

test.describe("Links from a name, no browser", () => {
  for (const [name, extras, want] of LINKS) {
    test(`${name}${extras.subject ? ` with ${extras.subject}` : ""}`, () => {
      const ideas = suggestLinks(name, extras);
      expect(`${ideas.names.join(", ")} | ${ideas.chip ?? ""}`).toBe(want);
    });
  }

  test("every one can be claimed, fits, has no bare number and is said once, whatever the name", () => {
    const names = ["admin exhbt", "Exhbt", "Support Team", "A B", "Jo Ng", "O'", "-- --", "Bartholomew-Christopher Featherstonehaugh-Cholmondeley", "José María de la Cruz", "ß ø", "Alex", "alex alex", "9 Lives", "  Sam   Lee  ", ""];
    for (const name of names) {
      const { names: all, chip } = suggestLinks(name, { subject: "Philosophy, Politics", year: "2029" });
      for (const n of [...all, ...(chip ? [chip] : [])]) {
        expect(usernameClaimProblem(n), `${name}: ${n}`).toBeNull();
        expect(n.length).toBeLessThanOrEqual(LINK_MAX);
        expect(n).not.toMatch(/[a-z]\d+$/);
      }
      expect(new Set([...all, chip]).size).toBe(all.length + 1);
      expect(all).not.toContain(chip);
      expect(linksToCheck({ names: all, chip }).length).toBeLessThanOrEqual(4);
    }
  });

  test("the year only counts when it is four digits", () => {
    expect(suggestLinks("Priya Shah", { year: "27" }).names).not.toContain("priya-27");
    expect(suggestLinks("Priya Shah", { year: "2027" }).names).toContain("priya-27");
  });

  test("the field tidies itself as they type", () => {
    const cases: [string, string][] = [
      ["Priya", "priya"], ["priya shah", "priya-shah"], ["priya.shah_2", "priya-shah-2"], ["priya--shah", "priya-shah"], ["-priya", "priya"],
      ["priya-", "priya-"], ["zoë", "zoe"], ["Łukasz", "lukasz"], ["o'brien", "obrien"], ["priya!?", "priya"], ["李", ""], ["a".repeat(40), "a".repeat(30)],
    ];
    for (const [typed, want] of cases) expect(tidyLink(typed), typed).toBe(want);
    for (const [typed] of cases) expect(tidyLink(tidyLink(typed))).toBe(tidyLink(typed));
  });

  test("its shape: three characters, and no hyphen at the end", () => {
    expect(linkShape("ab")).toBe("A link needs at least 3 characters.");
    expect(linkShape("abc-")).toBe("A link can’t end with a hyphen.");
    expect(linkShape("abc")).toBeNull();
  });

  test("a typed name gives an address that could be claimed, or says why not", () => {
    expect(nameState("  Priya   Shah ", 40)).toEqual({ name: "Priya Shah", address: "priya-shah", why: null });
    expect(nameState("Jo", 40).why).toContain("at least three");
    expect(nameState("李雷", 40).why).toContain("a to z");
    expect(nameState("admin", 40).address).toBeNull();
    expect(nameState("", 40)).toEqual({ name: "", address: null, why: null });
    expect(nameState("a".repeat(80), 60).name).toHaveLength(60);
  });
});

const NOW = new Date("2026-12-22T12:00:00Z");
const study = (s: Partial<Study>): Study => ({ ...NO_STUDY, ...s });

test.describe("The studies line, no browser", () => {
  const LINES: [Partial<Study>, string][] = [
    [{ level: "undergrad", subject: "Physics", place: "University of Edinburgh", year: "2027" }, "Physics, University of Edinburgh, 2027"],
    [{ level: "masters", subject: "physics", year: "2027" }, "Master’s in Physics, 2027"],
    [{ level: "masters", subject: "MSc Finance" }, "MSc Finance"],
    [{ level: "masters", subject: "Mathematics" }, "Master’s in Mathematics"],
    [{ level: "masters", subject: "Marketing" }, "Master’s in Marketing"],
    [{ level: "phd", subject: "Marine Biology", place: "University of Plymouth" }, "PhD in Marine Biology, University of Plymouth"],
    [{ level: "phd", subject: "PhD Chemistry" }, "PhD Chemistry"],
    [{ level: "apprentice", subject: "software engineering" }, "Software engineering apprenticeship"],
    [{ level: "apprentice", subject: "Degree apprenticeship in nursing" }, "Degree apprenticeship in nursing"],
    [{ level: "other", subject: "a bootcamp in data", year: "2026" }, "A bootcamp in data, 2026"],
    [{ level: null, subject: "  Law ,  ", place: " UCL " }, "Law, UCL"],
    [{ level: "masters", place: "UCL", year: "2027" }, ""],
  ];
  for (const [s, want] of LINES) test(want || "nothing without a subject", () => expect(studyLine(study(s))).toBe(want));

  test("the years offered are this one and the next four", () => expect(finishYears(NOW)).toEqual(["2026", "2027", "2028", "2029", "2030"]));

  test("a line that fits passes; a missing subject, a wrong year or a long line says which field", () => {
    expect(studyProblem(study({ subject: "Physics", year: "2027" }), NOW)).toBeNull();
    expect(studyProblem(study({ subject: " , " }), NOW)?.field).toBe("subject");
    for (const year of ["25", "20255", "abcd", "1900", "2040"]) expect(studyProblem(study({ subject: "Physics", year }), NOW)?.field, year).toBe("year");
    expect(studyProblem(study({ subject: "Physics", year: "2027", finished: true }), NOW)?.field).toBe("year");
    expect(studyProblem(study({ subject: "Physics", year: "1998", finished: true }), NOW)).toBeNull();
    const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");
    expect(studyProblem(study({ subject: words(TILE_LIMITS.lineWords) }), NOW)).toBeNull();
    expect(studyProblem(study({ subject: words(TILE_LIMITS.lineWords + 1) }), NOW)?.field).toBe("subject");
    expect(studyProblem(study({ subject: words(6), place: words(9) }), NOW)?.field).toBe("place");
  });
});

test.describe("What is suggested, no browser", () => {
  test("the lists are in order, spelt once, and short enough for one line with a level", () => {
    for (const { list, also } of [SUBJECTS, PLACES]) {
      const plain = (s: string) => s.toLowerCase().replace(/['’]/g, "");
      expect([...list].sort((a, b) => (plain(a) < plain(b) ? -1 : 1))).toEqual([...list]);
      expect(new Set(list).size).toBe(list.length);
      for (const known of Object.keys(also)) expect(list).toContain(known);
    }
    const longest = (list: readonly string[]) => [...list].sort((a, b) => b.length - a.length)[0]!;
    expect(studyProblem(study({ level: "masters", subject: longest(SUBJECTS.list), place: "", year: "2027" }), NOW)).toBeNull();
    expect(studyProblem(study({ level: "phd", subject: "Physics", place: longest(PLACES.list), year: "2027" }), NOW)).toBeNull();
  });

  test("words are matched from their start, whole starts first, with the short names people use", () => {
    expect(suggest(SUBJECTS, "p")).toEqual([]);
    expect(suggest(SUBJECTS, "phys")).toEqual(["Physics", "Physiotherapy"]);
    expect(suggest(SUBJECTS, "engin")[0]).toBe("Engineering");
    expect(suggest(SUBJECTS, "engin")).toHaveLength(3);
    expect(suggest(SUBJECTS, "maths")).toEqual(["Mathematics"]);
    expect(suggest(SUBJECTS, "ppe")).toEqual(["Philosophy, Politics and Economics"]);
    expect(suggest(PLACES, "ucl")[0]).toBe("University College London");
    expect(suggest(PLACES, "kings")[0]).toBe("King’s College London");
    expect(suggest(PLACES, "edinb")).toEqual(["Edinburgh Napier University", "University of Edinburgh"]);
    expect(suggest(PLACES, "UCLan")).toEqual(["University of Lancashire"]);
    expect(suggest(SUBJECTS, "hysics")).toEqual([]);
    expect(suggest(SUBJECTS, "Physics")).toEqual([]);
    expect(suggest(SUBJECTS, "???")).toEqual([]);
  });
});

test.describe("Where they're heading, no browser", () => {
  test("a typed job wins, a choice is lower case, and not sure is nothing", () => {
    expect(aimFrom({ heading: "data", job: "" })).toBe("data");
    expect(aimFrom({ heading: "data", job: "  Climate   data analyst " })).toBe("Climate data analyst");
    expect(aimFrom({ heading: "unsure", job: "" })).toBe("");
    expect(aimFrom({ heading: null, job: "" })).toBe("");
    expect(aimFrom({ heading: null, job: "long ".repeat(60) }).length).toBeLessThanOrEqual(AIM_MAX_CHARS);
  });
});

test.describe("Files and folders, no browser", () => {
  const f = (path: string) => ({ name: path.split("/").pop()!, webkitRelativePath: path });

  test("hidden files and kinds we can't read are left out, and PDFs come first", () => {
    const got = worthReading(["Work/notes.docx", "Work/.DS_Store", "Work/.git/config", "Work/fig3.png", "Work/analysis.py", "Work/slides.pptx", "Work/report.pdf", "__MACOSX/report.pdf", "Work/~$notes.docx", "Work/README"].map(f));
    expect(got.take.map((x) => x.name)).toEqual(["report.pdf", "notes.docx", "slides.pptx"]);
    expect(got.left).toEqual(["fig3.png", "analysis.py", "README"]);
    expect(got.hidden).toBe(4);
  });

  test("a file chosen by itself is always taken, so its row can say what is wrong", () => {
    expect(worthReading([f("photo.png")]).take).toHaveLength(1);
    expect(worthReading([f("thing.xyz")]).take).toHaveLength(1);
  });

  test("of 34 files, 20 are kept: PDFs, then Word, then PowerPoint, each by most words", () => {
    const files = Array.from({ length: 34 }, (_, i) => ({ id: `f${i}`, name: `f${i}.${i < 8 ? "txt" : i < 16 ? "pptx" : i < 26 ? "docx" : "pdf"}`, words: 100 + i }));
    const { keep, over, thin } = keptFiles(files);
    expect(keep).toHaveLength(FILES_MAX);
    expect(over).toHaveLength(14);
    expect(thin).toEqual([]);
    const kinds = (list: typeof files) => list.map((x) => x.name.split(".")[1]);
    expect(kinds(keep).filter((k) => k === "pdf")).toHaveLength(8);
    expect(kinds(keep).filter((k) => k === "docx")).toHaveLength(10);
    // Two PowerPoints fit: the two with the most words. The order they came in stays.
    expect(keep.filter((x) => x.name.endsWith("pptx")).map((x) => x.id)).toEqual(["f14", "f15"]);
    expect(keep.map((x) => x.id)).toEqual([...files.filter((x) => keep.includes(x)).map((x) => x.id)]);
  });

  test("a file of a few words is left out beside others, but not by itself, and a spreadsheet stays", () => {
    const file = (id: string, name: string, words: number) => ({ id, name, words });
    expect(keptFiles([file("a", "report.pdf", 900), file("b", "README.txt", 6), file("c", "results.csv", 8)]).thin.map((x) => x.id)).toEqual(["b"]);
    expect(keptFiles([file("b", "README.txt", 6)]).keep).toHaveLength(1);
    expect(keptFiles([])).toEqual({ keep: [], thin: [], over: [] });
  });

  test("the lines beside the list", () => {
    expect(leftOutLine({ left: ["fig3.png", "analysis.py"], hidden: 1, over: 0, given: 9 })).toBe("Left out 3: fig3.png, analysis.py and 1 hidden file. We read PDF, Word, PowerPoint and spreadsheets.");
    expect(leftOutLine({ left: ["a.py", "b.py", "c.py", "d.py", "e.py"], hidden: 0, over: 0, given: 9 })).toBe("Left out 5: a.py, b.py, c.py and 2 more. We read PDF, Word, PowerPoint and spreadsheets.");
    expect(leftOutLine({ left: [], hidden: 0, over: 14, given: 34 })).toContain("That’s 34 files. One project takes 20");
    expect(leftOutLine({ left: [], hidden: 0, over: 0, given: 3 })).toBeNull();
    expect(countsLine({ words: 6240, pages: 14, visuals: 2 })).toBe("14 pages, 6,240 words");
    expect(countsLine({ words: 1, pages: 0, visuals: 0 })).toBe("1 word");
    expect(shortName("Dissertation final version for hand in.pdf")).toHaveLength(30);
    expect(shortName("Dissertation final version for hand in.pdf")).toMatch(/\.pdf$/);
    expect(shortName("report.pdf")).toBe("report.pdf");
  });

  test("a file we can't use says what to do, and never to paste text", () => {
    expect(whyUnread("a.pdf", "This PDF is password protected. Remove it or paste the text.")).toContain("Save a copy without one");
    expect(whyUnread("a.pdf", "We couldn't read that file.")).toBe("We couldn’t open this PDF. Export it again and add the new copy.");
    expect(whyUnread("a.pages", "x")).toContain("Export To");
    expect(whyUnread("a.xyz", "x")).toBe("We can’t read this kind of file. Try a PDF, Word or PowerPoint.");
    for (const name of ["a.pdf", "a.docx", "a.pages", "a.heic", "a.xyz"]) expect(whyUnread(name, "or paste the text")).not.toContain("paste");
  });
});

test.describe("Which app's browser, no browser", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
  const pixel = "Mozilla/5.0 (Linux; Android 15; Pixel 9";
  const CASES: [string, string | null][] = [
    [`${iphone} Mobile/22F76 Instagram 390.0.0.28.85 (iPhone17,1; iOS 18_5)`, "Instagram"],
    [`${iphone} Mobile/22F76 [FBAN/FBIOS;FBAV/520.0.0.38.101]`, "Facebook"],
    [`${iphone} Mobile/22F76 musical_ly_39.8.0 BytedanceWebview/d8a21c6`, "TikTok"],
    [`${iphone} Mobile/22F76 [LinkedInApp]/9.31.1`, "LinkedIn"],
    [`${iphone} Mobile/22F76 Snapchat/13.42`, "Snapchat"],
    [`${iphone} Mobile/22F76`, "another app"],
    [`${pixel}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/137.0.0.0 Mobile Safari/537.36`, "another app"],
    [`${iphone} Version/18.5 Mobile/15E148 Safari/604.1`, null],
    [`${iphone} CriOS/137.0.7151.79 Mobile/15E148 Safari/604.1`, null],
    [`${pixel}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Mobile Safari/537.36`, null],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36", null],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15", null],
    ["", null],
  ];
  test("the app is named, or said to be one; an ordinary browser isn't", () => {
    for (const [ua, want] of CASES) expect(inAppBrowser(ua), ua).toBe(want);
  });
});
