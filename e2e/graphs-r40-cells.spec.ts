import { test } from "@playwright/test";
import { is as says } from "./graphs";
import { headed, readCsv } from "../lib/graphs/read";
import { toTable } from "../lib/graphs/table";

/**
 * Round 40, cells: a day whose year was left out once, thousands parted by a dot beside decimal commas, and decimal commas in a file that isn't parted by semicolons. Each
 * beside what looks like it and is something else. Every file here is made up.
 */
test("round 40, cells", async () => {
  const is = (name: string, ok: boolean, got?: unknown) => says(name, ok, typeof got === "string" ? got : JSON.stringify(got)),
    table = (rows: string[][]) => toTable(headed(rows, { kind: "sheet", file: "a.xlsx" })[0]!, "T1", [])!,
    days = (l: string[]) => table([["day", "sold"], ...l.map((d, i) => [d, String(3 + ((i * 7) % 5))])]).cols[0]!;

  {
    const c = days(["02/04/2026", "05/04/2026", "11 Apr", "14/04/2026", "19/4", "22/04/2026", "3 May", "09/05/2026", "12/05/2026"]);
    is(
      "a day without its year, among days of one year",
      c.type === "date" && c.gaps === 0 && c.raw[2] === "11 Apr" && c.num![4] === c.num![3]! + 5,
      c,
    );
    const two = days(["02/12/2025", "05/12/2025", "11 Dec", "14/01/2026", "19/01/2026", "22/01/2026", "29/01/2026", "30/01/2026"]);
    is("among days of two years nobody can say which", two.gaps === 1, two);
    const far = days(["02/04/2026", "05/04/2026", "11 Nov", "14/04/2026", "19/04/2026", "22/04/2026", "29/04/2026"]);
    const next = days([
      "02/11/2026",
      "05/11/2026",
      "11 Nov",
      "14/11/2026",
      "19/11/2026",
      "20/11/2026",
      "24/11/2026",
      "19/12/2026",
      "22/12/2026",
      "28/12/2026",
      "3 Jan",
    ]);
    is("and one that may be in the next year leaves them all as they were typed", next.gaps === 2, next);
    is("nor for a day outside the time that the others cover", far.gaps === 1, far);
  }
  {
    const t = toTable(
      readCsv(["town;people;area", "Ulm;126.405;118,7", "Trier;112.195;117,1", "Jena;98.306;114,8", "Kiel;1.246.243;118,7"].join("\n"), "a.csv")[0]!,
      "T1",
      [],
    )!;
    is(
      "a dot parts thousands where a comma parts decimals",
      [...t.cols[1]!.num!].join() === "126405,112195,98306,1246243" && t.cols[2]!.num![0] === 118.7,
      t.cols[1],
    );
    const u = toTable(
      readCsv(["town;height;area", "Ulm;126.405;118.7", "Trier;112.195;117.1", "Jena;98.306;114.8", "Kiel;46.243;118.7"].join("\n"), "a.csv")[0]!,
      "T1",
      [],
    )!;
    is("and is a decimal point in a file that has those", u.cols[1]!.num![0] === 126.405, u.cols[1]);
    const v = toTable(
      readCsv(["pot;mass;area", "a;0.405;118,7", "b;0.195;117,1", "c;1.306;114,8", "d;0.243;118,7"].join("\n"), "a.csv")[0]!,
      "T1",
      [],
    )!;
    is("0.405 is less than one whatever stands beside it", v.cols[1]!.num?.[0] !== 405, v.cols[1]);
  }
  {
    const t = table([["tube", "temp"], ...["23,5", "24,1", "22,8", "25", "24,6"].map((s, i) => [`T${i}`, s])]);
    is("decimal commas typed into a sheet", t.cols[1]!.type === "number" && t.cols[1]!.num![0] === 23.5, t.cols[1]);
    const s = table([["core", "EC"], ...["0,98", "1,58", "tr", "0,86", "0,40", "1,16"].map((s, i) => [`C${i}`, s])]);
    is("two decimals, some of them under one", s.cols[1]!.type === "number" && s.cols[1]!.num![4] === 0.4, s.cols[1]);
    const u = table([["who", "ticked", "age"], ...["1,3", "2,4", "1,2", "3", "2,3", "1,4", "1", "3,4"].map((s, i) => [`P${i}`, s, String(20 + i)])]);
    is("two answers ticked are no decimal", u.cols[1]!.type !== "number" || !u.cols[1]!.num!.includes(1.3), u.cols[1]);
    const w = table([["town", "people"], ...["12,405", "9,150", "31,220", "800"].map((s, i) => [`T${i}`, s])]);
    is("a comma before three digits parts thousands, as ever", w.cols[1]!.num![0] === 12405, w.cols[1]);
  }
  {
    const stamps = (l: string[]) => days(l);
    const c = stamps(["2025/03/01 9:11:02 am GMT", "2025/03/01 1:11:02 pm GMT", "2025/03/02 12:14:02 am GMT+1", "2025/03/02 12:20:02 pm GMT"]);
    is("the time an online form writes, afternoon after morning", c.type === "date" && [...c.num!].every((v, i, l) => !i || v > l[i - 1]!), c);
    const iso = stamps(["2025-03-01 09:11", "2025-03-01T13:11:02Z", "2025-03-02 00:14:02", "2025-03-04"]);
    is("and by the clock of 24 hours as ever", iso.type === "date" && Math.abs((iso.num![1]! % 1) * 24 - 13.18) < 0.01 && iso.gaps === 0, iso);
    const parts = table([
      ["part", "kg"],
      ["2025/31/01", "3"],
      ["2025/44/02", "4"],
      ["2025/71/03", "5"],
      ["2025/18/09", "5"],
    ]).cols[0]!;
    is("numbers of parts with two strokes are no days", parts.type !== "date", parts);
  }
  {
    const c = days(["2019", "2020", "2021", "2022*"]);
    is("a year with a note to it", c.type === "date" && c.gaps === 0 && c.raw[3] === "2022*", c);
    const d = days(["2019", "2020", "2021", "after 2022"]);
    is("words with a year are none", d.type !== "date" || d.gaps === 1, d);
  }
  {
    const ages = (l: string[]) =>
      table([["who", "age", "score"], ...Array.from({ length: 24 }, (_, i) => [`P${i}`, l[(i * 5) % l.length]!, String(i % 7)])]).cols[1]!;
    is(
      "one age typed in four ways",
      ages(["18-24", "18-24", "18 - 24", "25-34", "18\u201324", "18 to 24", "25-34"]).levels?.length === 2,
      ages(["18-24", "18-24", "18 - 24", "25-34", "18\u201324", "18 to 24", "25-34"]).levels,
    );
    is("two ages that differ by a year are two", ages(["18-24", "18-25", "25-34"]).levels?.length === 3);
  }
});
