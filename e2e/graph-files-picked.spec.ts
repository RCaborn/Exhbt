import { expect, test } from "@playwright/test";
import { fromSeveral } from "../components/exhbt-editor/figures/graph/edit";
import { few, MOST_FILES, readOf } from "../components/exhbt-editor/figures/graph/picked";

// Files picked for one graph: more than are read together, and names with a comma in them. No page is opened.

const files = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `day ${i + 1}.csv` }));

test("more files than are read together are named, so nobody takes the graph for all of them", () => {
  expect(MOST_FILES).toBe(8);
  // Eight or fewer: all read, nothing said.
  expect(readOf(files(8))).toEqual({ read: files(8), said: "" });
  expect(readOf([])).toEqual({ read: [], said: "" });
  // Nine: the first eight in the order they were picked, and the ninth by name.
  const nine = readOf(files(9));
  expect(nine.read.map((f) => f.name)).toEqual(files(8).map((f) => f.name));
  expect(nine.said).toBe("Up to eight files are read together, so day 9.csv was left out.");
  expect(readOf(files(10)).said).toBe("Up to eight files are read together, so day 9.csv and day 10.csv were left out.");
  // Many: the first two by name and how many more, as everywhere else.
  expect(readOf(files(14)).said).toBe("Up to eight files are read together, so day 9.csv, day 10.csv and 4 more were left out.");
  expect(few(["a", "b", "c"])).toBe("a and b and c");
});

test("two files with a comma in their names are still two files, and one file with an and in its name is one", () => {
  const csv = (file: string) => ({ kind: "csv" as const, file });
  for (const f of ["Results, May.csv and Results, June.csv", "Results, May.csv, Results, June.csv and Results, July.csv", "Results, May.csv and 3 more", "before.csv and after.csv", "a.csv, b.csv and c.csv"]) expect(fromSeveral(csv(f)), f).toBe(true);
  for (const f of ["salt and pepper.csv", "Tom, Dick and Harry.csv", "version 1.2 and final.csv", "results.csv", "May, June and 3 more"]) expect(fromSeveral(csv(f)), f).toBe(false);
});
