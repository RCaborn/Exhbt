import { test } from "@playwright/test";
import { readAll } from "../lib/graphs/read-all";
import { book, file } from "./fixtures/graphs/cases/book";
import { material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** Several answers made into one score, with a skipped one and with two things changed at once. All of these projects are made up. */
test("several answers made into one score, with a skipped one and with two things changed at once", async () => {
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    pick = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1)),
    avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  type Row = { g: string; a: (number | "")[] };
  const score = (r: Row, turned: number[] = [], top = 0): number =>
    avg(r.a.flatMap((x, k) => (x === "" ? [] : [turned.includes(k) ? top + 1 - x : x])));
  const people = (n: number, items: number, hi: number, groups: string[], shift: number[], holes: [number, number][]): Row[] =>
    Array.from({ length: n }, (_, i) => {
      const g = i % groups.length;
      return {
        g: groups[g]!,
        a: Array.from({ length: items }, (_, k) =>
          holes.some(([p, q]) => p === i && q === k) ? ("" as const) : Math.min(hi, Math.max(1, pick(1, hi - 2) + shift[g]!)),
        ),
      };
    });
  const made = (m: Awaited<ReturnType<typeof material>>) => m.tables.flatMap((t) => t.cols.filter((c) => c.made && /answers/.test(c.made)))[0];
  const of = (R: Row[], g: string, f = (r: Row) => score(r)): string => avg(R.filter((r) => r.g === g).map(f)).toFixed(2);

  // 1. A museum's four questions, two visitors who skipped one, and a write-up that says what was done.
  {
    const R = people(
        48,
        4,
        7,
        ["Audio guide", "Wall text"],
        [2, 0],
        [
          [5, 2],
          [18, 0],
        ],
      ),
      m = await material(
        "museum.csv",
        [["Visitor", "Told by", "ENJ1", "ENJ2", "ENJ3", "ENJ4"], ...R.map((r, i) => [i + 1, r.g, ...r.a])],
        `# Museum\n\nI averaged four questions into an enjoyment score. Two visitors skipped a question, so their score is the average of the other three. The enjoyment score was ${of(R, "Audio guide")} with the audio guide and ${of(R, "Wall text")} with wall text.\n`,
      ),
      c = made(m);
    is("museum: the score is worked out", !!c, m.tables[0]!.cols.map((q) => q.name).join(", "));
    is("museum: nobody who skipped one is lost", !!c && c.gaps === 0, `${c?.gaps}`);
    is("museum: how it was dealt with is said", /or of those answered where one was skipped/.test(c?.made ?? ""), c?.made);
  }
  // 2. The same skipping, left out of the score by a write-up whose numbers say so.
  {
    const R = people(
        48,
        3,
        5,
        ["Morning", "Evening"],
        [2, 0],
        [
          [4, 1],
          [9, 0],
          [12, 2],
          [21, 1],
        ],
      ),
      full = R.filter((r) => !r.a.includes("")),
      m = await material(
        "choir.csv",
        [["Singer", "Session", "MOOD1", "MOOD2", "MOOD3"], ...R.map((r, i) => [i + 1, r.g, ...r.a])],
        `# Choir\n\nThe mood score is the average of three questions. The mood score was ${of(full, "Morning")} in the morning and ${of(full, "Evening")} in the evening.\n`,
      ),
      c = made(m);
    is("choir: with no word on it the numbers decide", !!c && c.gaps === 4, `${c?.gaps} ${c?.made}`);
  }
  // 3. Two things changed at once, each set of people with an average of its own, and a codebook for the codes.
  {
    const R = people(80, 3, 7, ["11", "12", "21", "22"], [2, 0, 0, 2], [[7, 1]]),
      s = (g: string) => of(R, g),
      m = await readAll([
        await book("seats.xlsx", [
          {
            name: "Data",
            rows: [
              ["id", "seat", "sound", "CMF1", "CMF2", "CMF3"],
              ...R.map((r, i) => [i + 1, Number(r.g[0]), Number(r.g[1]), ...r.a.map((x) => (x === "" ? null : x))]),
            ],
          },
          {
            name: "Key",
            rows: [
              ["column", "codes"],
              ["seat", "1 = wooden bench; 2 = padded chair"],
              ["sound", "1 = quiet carriage; 2 = music playing"],
            ],
          },
        ]),
        file(
          "report.md",
          `# Seats\n\nThree questions were averaged into a comfort score; one person skipped one, so theirs is the average of the other two. On the bench the comfort score was ${s("11")} when quiet and ${s("12")} with music. On the padded chair it was ${s("21")} when quiet and ${s("22")} with music.\n`,
        ),
      ]),
      c = made(m);
    is("seats: four sets of people give the score back", !!c && c.gaps === 0, m.tables[0]!.cols.map((q) => q.name).join(", "));
    is(
      "seats: both things are remembered",
      ["seat", "sound"].every((k) => c?.work?.by.some((q) => q.col === k)),
      JSON.stringify(c?.work?.by),
    );
  }
  // 4. One turned round, and one skipped.
  {
    const R = people(
        60,
        4,
        5,
        ["Garden", "Car park"],
        [2, 0],
        [
          [3, 3],
          [10, 0],
        ],
      ).map((r) => ({ ...r, a: r.a.map((x, k) => (k === 2 && x !== "" ? 6 - x : x)) })),
      s = (g: string) => of(R, g, (r) => score(r, [2], 5)),
      m = await material(
        "view.csv",
        [["Worker", "Window over", "CALM1", "CALM2", "CALM3", "CALM4"], ...R.map((r, i) => [i + 1, r.g, ...r.a])],
        `# A view at work\n\nQuestion 3 was reverse scored on the 1 to 5 scale. The calm score is the mean of the items they answered. It was ${s("Garden")} for the garden and ${s("Car park")} for the car park.\n`,
      ),
      c = made(m);
    is("view: a turned item and a skipped one together", !!c && c.gaps === 0 && /turned round/.test(c.made ?? ""), `${c?.gaps} ${c?.made}`);
  }
  /* Near misses. */
  const R = people(
      48,
      4,
      7,
      ["Audio guide", "Wall text"],
      [2, 0],
      [
        [5, 2],
        [18, 0],
      ],
    ),
    rows = R.map((r, i) => [i + 1, r.g, ...r.a]);
  for (const [name, head, said] of [
    [
      "numbers the answers don't give",
      ["ENJ1", "ENJ2", "ENJ3", "ENJ4"],
      "I averaged four questions into an enjoyment score. The enjoyment score was 6.91 with the audio guide and 1.37 with wall text.",
    ],
    [
      "questions that were never put together",
      ["ENJ1", "ENJ2", "ENJ3", "ENJ4"],
      "Visitors were asked four questions, looked at one by one. Two skipped a question.",
    ],
    [
      "columns that are four different things",
      ["Enjoyment", "Noise", "Light", "Crowding"],
      `I looked at each question by itself. The enjoyment score was ${of(R, "Audio guide")} and ${of(R, "Wall text")}.`,
    ],
    [
      "one lucky number",
      ["ENJ1", "ENJ2", "ENJ3", "ENJ4"],
      "The enjoyment score is still to be worked out for the 48 visitors, and the shop took 9.99 a head.",
    ],
  ] as const) {
    const m = await material("museum.csv", [["Visitor", "Told by", ...head], ...rows], `# Museum\n\n${said}\n`);
    is(`near miss: ${name}`, !made(m), made(m)?.made);
  }
});
