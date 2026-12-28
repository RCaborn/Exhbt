import { test } from "@playwright/test";
import { is as says } from "./graphs";
import { readAll } from "../lib/graphs/read-all";
import { paperOf } from "../lib/graphs/paper";
import { book, file, type Put } from "./fixtures/graphs/cases/book";

/**
 * Round 40, several tables in one sheet: one under another in a CSV, and a second list to the right. Each is a table with a name of its own. Two that are read together stay
 * together. Every file here is made up.
 */
test("round 40, several tables in one sheet", async () => {
  const is = (name: string, ok: boolean, got?: unknown) => says(name, ok, typeof got === "string" ? got : JSON.stringify(got)),
    rows = (n: number, ...f: ((i: number) => Put)[]): Put[][] => Array.from({ length: n }, (_, i) => f.map((g) => g(i))),
    csv = async (l: Put[][]) => readAll([file("ponds.csv", l.map((r) => r.join(",")).join("\n"))]),
    sheet = async (l: Put[][]) => readAll([await book("trays.xlsx", [{ name: "Sheet1", rows: l }])]),
    own = (m: Awaited<ReturnType<typeof readAll>>) =>
      m.tables
        .filter((t) => !t.made && !t.joined)
        .map(
          (t) =>
            `${t.n}: ${t.cols
              .filter((c) => !c.made)
              .map((c) => c.name)
              .join(", ")}`,
        ),
    beside = (a: Put[][], b: Put[][], w: number): Put[][] =>
      Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [
        ...Array.from({ length: w }, (_, c) => a[i]?.[c] ?? null),
        null,
        ...(b[i] ?? []),
      ]);

  /* One under another. */
  {
    const pond = (k: number) =>
        rows(
          12,
          (i) => i + 1,
          (i) => 8 + ((i * 7 + k) % 11),
          (i) => 3 + ((i * 5 + k) % 9),
          (i) => 1 + ((i + k) % 6),
        ),
      m = await csv([
        ["North pond"],
        ["visit", "newts", "frogs", "toads"],
        ...pond(0),
        [],
        ["South pond"],
        ["visit", "newts", "frogs", "toads"],
        ...pond(4),
      ]);
    is("two ponds in one CSV are two tables", own(m).length === 2 && own(m).every((s) => s === "12: visit, newts, frogs, toads"), own(m));
    const both = m.tables.find((t) => t.joined);
    is("and one table that says which pond each visit was to", both?.n === 24 && both.cols[0]!.levels?.join() === "North,South", both?.cols[0]);
    is(
      "a planner can point at each",
      /Table T1, 12 rows, from ponds\.csv, North pond/.test(paperOf(m, { marks: true }).user) &&
        /Table T2, 12 rows, from ponds\.csv, South pond/.test(paperOf(m, { marks: true }).user),
      paperOf(m, { marks: true }).user.slice(0, 300),
    );
    // The opposite: a blank row half way down one table.
    const one = await csv([["visit", "newts", "frogs", "toads"], ...pond(0), [], ...pond(4).map((r) => [Number(r[0]) + 12, ...r.slice(1)])]);
    is("a blank row in a table doesn't cut it", own(one).join() === "24: visit, newts, frogs, toads", own(one));
  }
  /* One beside another. */
  {
    const trays = [
        ["tray", "sown", "up"],
        ...rows(
          14,
          (i) => i + 1,
          () => 30,
          (i) => 6 + ((i * 5) % 17),
        ),
      ],
      m = await sheet(
        beside(
          trays,
          [
            ["day", "rain mm"],
            ...rows(
              7,
              (i) => i + 1,
              (i) => (i * 3.7) % 11,
            ),
          ],
          3,
        ),
      );
    is("a week's weather beside fourteen trays is a table of its own", own(m).join("; ") === "14: tray, sown, up; 7: day, rain mm", own(m));
    const key = await sheet(
      beside(
        [
          ["tray", "feed", "up"],
          ...rows(
            14,
            (i) => i + 1,
            (i) => (i % 3) + 1,
            (i) => 6 + ((i * 5) % 17),
          ),
        ],
        [
          ["code", "means"],
          [1, "none"],
          [2, "seaweed"],
          [3, "worm tea"],
        ],
        3,
      ),
    );
    is("and a key beside them says what the codes are", own(key)[0] === "14: tray, feed, up", own(key));
    // The opposites: as many rows on both sides, the same headings twice, and a column of remarks past an empty one.
    const same = await sheet(
      beside(
        trays,
        [
          ["height", "leaves"],
          ...rows(
            14,
            (i) => 10 + i,
            (i) => 3 + (i % 5),
          ),
        ],
        3,
      ),
    );
    is("columns past a blank one with a number for every tray are the trays'", own(same).length === 1 && same.tables[0]!.n === 14, own(same));
    const twice = await sheet(
      beside(
        [
          ["go", "flow"],
          ...rows(
            14,
            (i) => i + 1,
            (i) => 2 + (i % 5) / 7,
          ),
        ],
        [
          ["go", "flow"],
          ...rows(
            9,
            (i) => i + 1,
            (i) => 3 + (i % 4) / 7,
          ),
        ],
        2,
      ),
    );
    is("the same headings twice are read side by side, as they were", own(twice).length === 1, own(twice));
    const notes = await sheet(
      beside(
        trays,
        [
          ["by", "remark"],
          ...rows(
            9,
            (i) => (i === 2 ? "Jo" : null),
            (i) => (i === 2 ? "knocked over" : i === 8 ? "late" : null),
          ),
        ],
        3,
      ),
    );
    is("remarks beside some trays stay beside them", own(notes).length === 1, own(notes));
  }
});
