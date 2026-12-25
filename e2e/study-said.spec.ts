import { expect, test } from "@playwright/test";
import { lowerFirst, onlyStudies, studyOf, studySaid } from "../lib/study-said";

// What the top of a page says somebody studies, from a line under About me (decision 0050). No page is opened.

const APRIL = new Date(2026, 3, 9);
const DECEMBER = new Date(2026, 11, 25);

test("a year still to come is the one they finish in, and any other line stands as it was typed", () => {
  const said: [line: string, says: string][] = [
    ["Computer science, 2029", "Computer science, finishing 2029"],
    ["BSc Data Science, University of Leeds 2026", "BSc Data Science, University of Leeds, finishing 2026"],
    ["A levels in chemistry, biology and maths, 2027", "A levels in chemistry, biology and maths, finishing 2027"],
    ["MA Local and Regional History (part-time), 2027", "MA Local and Regional History (part-time), finishing 2027"],
    // Finished, or with no year.
    ["Physics MPhys, University of Example, 2025", "Physics MPhys, University of Example, 2025"],
    ["Adult nursing", "Adult nursing"],
    ["2029", "2029"],
    // The year has words of its own, or there is more than one.
    ["Geography, 2024 to 2027", "Geography, 2024 to 2027"],
    ["Geography, 2024\u20132027", "Geography, 2024\u20132027"],
    ["Geography, graduating July 2027", "Geography, graduating July 2027"],
    ["Law, starting September 2027", "Law, starting September 2027"],
    ["Class of 2028", "Class of 2028"],
    ["BSc Biology 2024, MSc Ecology 2027", "BSc Biology 2024, MSc Ecology 2027"],
    ["  Economics,  2027 ", "Economics, finishing 2027"],
  ];
  for (const [line, says] of said) expect(studySaid(line, APRIL), line).toBe(says);
});

test("whoever finished last summer isn't said to be finishing", () => {
  // Until 25 Dec 2026 this year was still to come until New Year, so every graduate of the summer was "finishing 2026".
  const line = "BSc Data Science, University of Leeds, 2026";
  expect(studySaid(line, new Date(2026, 5, 30))).toBe("BSc Data Science, University of Leeds, finishing 2026");
  expect(studySaid(line, new Date(2026, 6, 1))).toBe(line);
  expect(studySaid(line, DECEMBER)).toBe(line);
  expect(studySaid("BSc Data Science, 2027", DECEMBER)).toBe("BSc Data Science, finishing 2027");
});

test("one line of study is said, and none when About me is off the page", () => {
  const education = { lines: ["", "MSc Ecology, 2027", "BSc Biology, 2024"] };
  expect(studyOf({ education }, ["work", "about"], DECEMBER)).toBe("MSc Ecology, finishing 2027");
  expect(studyOf({ education }, ["work"], DECEMBER)).toBeNull();
  expect(studyOf({}, ["about"], DECEMBER)).toBeNull();
});

test("the line said is what they study now, in whatever order they list it", () => {
  const says = (...lines: string[]) => studyOf({ education: { lines } }, ["about"], DECEMBER);
  expect(says("A levels, Leeds Sixth Form, 2023", "BSc Economics, 2027")).toBe("BSc Economics, finishing 2027");
  expect(says("GCSEs, 2014 to 2019", "MEng Civil Engineering, 2024 to 2028", "A levels, 2021")).toBe("MEng Civil Engineering, 2024 to 2028");
  // The first of two with the same year, and the first line where it has none.
  expect(says("MSc Finance, 2027", "French, level B2, 2027")).toBe("MSc Finance, finishing 2027");
  expect(says("Adult nursing, second year", "A levels, 2024")).toBe("Adult nursing, second year");
});

test("About me goes only when one study line is all it holds", () => {
  const lines = ["Economics, 2027"];
  expect(onlyStudies({ education: { lines: [...lines, " "] } })).toBe(true);
  expect(onlyStudies({ education: { lines: [...lines, "A levels, 2024"] } })).toBe(false);
  expect(onlyStudies({ education: { lines, tools: "Stata" } })).toBe(false);
  expect(onlyStudies({ education: { lines }, about: { text: "I like maps." } })).toBe(false);
  expect(onlyStudies({ education: { lines: [""] } })).toBe(false);
});

test("what they're looking for reads on after the words before it", () => {
  expect(lowerFirst("A software engineering placement year")).toBe("a software engineering placement year");
  expect(lowerFirst("An apprenticeship")).toBe("an apprenticeship");
  expect(lowerFirst("Lab technician work")).toBe("lab technician work");
  expect(lowerFirst("NHS data roles")).toBe("NHS data roles");
  for (const s of ["A level tutoring", "A Level tutoring", "A-Level tutoring"]) expect(lowerFirst(s)).toBe(s);
});
