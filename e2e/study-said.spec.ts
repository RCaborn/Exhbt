import { expect, test } from "@playwright/test";
import { lowerFirst, onlyStudies, studyOf, studySaid } from "../lib/study-said";

// What the top of a page says somebody studies, from the first line under About me (decision 0050). No page is opened.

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
  for (const [line, says] of said) expect(studySaid(line, 2026), line).toBe(says);
});

test("the first study alone is said, and not when About me is off the page", () => {
  const education = { lines: ["", "MSc Ecology, 2027", "BSc Biology, 2024"] };
  expect(studyOf({ education }, ["work", "about"], 2026)).toBe("MSc Ecology, finishing 2027");
  expect(studyOf({ education }, ["work"], 2026)).toBeNull();
  expect(studyOf({}, ["about"], 2026)).toBeNull();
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
  expect(lowerFirst("A level tutoring")).toBe("A level tutoring");
});
