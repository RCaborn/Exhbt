import { test } from "@playwright/test";
import { material, seen, type Rows, whole } from "./fixtures/graphs/cases/r14-h-kit";
import { is } from "./graphs";

test("r14-h-rows", async () => {
  /* People who ticked nothing are people who were asked. */
  const PICK = [
    [1, 0, 0],
    [0, 0, 0],
    [1, 1, 0],
    [0, 1, 0],
    [0, 0, 1],
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 1],
  ] as const;
  const survey = (heads: string[], id: (i: number) => string | number, mark: string, off = ""): Rows => [
    heads,
    ...Array.from({ length: 32 }, (_, i) => [id(i), ...PICK[i % 8]!.map((v) => (v ? mark : off))]),
  ];
  for (const [what, rows, cols] of [
    ["snacks with an x", survey(["id", "Fruit", "Crisps", "Nuts"], (i) => i + 1, "x"), ["Fruit", "Crisps", "Nuts"]],
    ["languages with a 1", survey(["Person", "French", "Urdu", "Welsh"], (i) => i + 1, "1"), ["French", "Urdu", "Welsh"]],
    [
      "symptoms with a yes",
      survey(["Ref", "Cough", "Fever", "Rash"], (i) => `R${String(i + 1).padStart(2, "0")}`, "Yes"),
      ["Cough", "Fever", "Rash"],
    ],
    ["repairs with a tick", survey(["bike", "Brakes", "Tyres", "Lights"], (i) => 101 + i, "\u2713"), ["Brakes", "Tyres", "Lights"]],
  ] as const) {
    const m = await material("s.csv", rows as Rows, "# A survey\n\nI asked 32 and let them tick more than one."),
      t = m.tables[0]!;
    is(`${what}: all 32 are there`, t.n === 32, t.n);
    for (const c of cols) {
      const q = t.cols.find((k) => k.name === c);
      is(
        `${what}: ${c} is yes or no for each of them`,
        !!q && q.raw.filter((v) => v === "No").length + q.raw.filter((v) => v === "Yes").length === 32,
        q?.type,
      );
    }
  }
  /* A row with nothing but its number says nothing where the others are readings, or where the rows don't count on through it. */
  const holes = (heads: string[], f: (i: number, k: number) => string | number, id: (i: number) => string | number = (i) => i + 1): Rows => [
    heads,
    ...Array.from({ length: 16 }, (_, i) => [id(i), ...(i % 5 === 4 ? ["", "", ""] : [f(i, 0), f(i, 1), f(i, 2)])]),
  ];
  for (const [what, rows] of [
    ["readings", holes(["id", "a", "b", "c"], (i, k) => 4 + ((i * (k + 3)) % 7))],
    ["answers in words", holes(["id", "Food", "Staff", "Price"], (i, k) => ["Good", "Fair", "Poor"][(i + k) % 3]!)],
    [
      "names and no count",
      holes(
        ["Place", "Shop", "School", "Park"],
        (i, k) => ((i + k) % 3 ? "x" : ""),
        (i) => ["Ash", "Elm", "Oak", "Yew"][i % 4]! + "ton " + "abcd"[i >> 2]!,
      ),
    ],
    [
      "a count with gaps",
      holes(
        ["id", "p", "q", "r"],
        (i, k) => ((i + k) % 3 ? "x" : ""),
        (i) => i * 3 + 1,
      ),
    ],
  ] as const) {
    const m = await material("s.csv", rows as Rows, "# Notes\n\nSome rows are blank.");
    is(`${what}: the empty rows are still left out`, m.tables[0]!.n === 13, m.tables[0]!.n);
  }

  /* A name that stands down many rows says what kind they are, and never becomes a row of a small table. */
  const answer = (names: string[], values: string[], title: string, measure: string) => ({
    kind: "dots",
    finding: title,
    title,
    measure,
    across: [],
    rows: names.map((name, i) => ({ name, values: [values[i]!] })),
    file: { table: "", form: "", x: "", y: [], by: "" },
  });
  const diary = (heads: string[], kinds: [string, string], base: number): Rows => [
    heads,
    ...Array.from({ length: 24 }, (_, i) => [i + 1, (i % 2) + 1, Number((base + ((i * 7) % 10) / 10).toFixed(1)), kinds[i % 3 ? 0 : 1]]),
  ];
  for (const [what, rows, names, vals, title, measure, kinds] of [
    [
      "naps",
      diary(["id", "grp", "hours", "rested"], ["rested", "tired"], 6),
      ["Group 1, day shift", "Group 2, night shift"],
      ["6.4", "6.5"],
      "The two shifts slept about as long",
      "Average sleep, hours",
      ["Tired", "Rested"],
    ],
    [
      "loaves",
      diary(["no", "oven", "rise_cm", "crust"], ["pale", "dark"], 8),
      ["Oven 1, gas", "Oven 2, electric"],
      ["8.4", "8.5"],
      "Loaves rose as high in either oven",
      "Average rise, cm",
      ["Pale", "Dark"],
    ],
    [
      "runs",
      diary(["id", "team", "pace", "felt"], ["easy", "hard"], 5),
      ["Team 1, juniors", "Team 2, seniors"],
      ["5.4", "5.5"],
      "Both teams ran at about the same pace",
      "Average pace, min a km",
      ["Easy", "Hard"],
    ],
    [
      "calls",
      diary(["id", "line", "wait", "ended"], ["solved", "dropped"], 3),
      ["Line 1, sales", "Line 2, help"],
      ["3.4", "3.5"],
      "Both lines kept callers waiting as long",
      "Average wait, minutes",
      ["Solved", "Dropped"],
    ],
  ] as const) {
    const d = await whole(
        "d.csv",
        rows as Rows,
        `# ${what}\n\n${names[0]} came to ${vals[0]} on average and ${names[1]} to ${vals[1]}.`,
        answer([...names], [...vals], title, measure),
      ),
      w = [d.plain, d.every].map((g) => (g ? seen(g) : "")).join(" ");
    is(`${what}: is drawn`, !!w.trim(), d.show);
    for (const k of kinds) is(`${what}: "${k}" is no row of it`, !d.plain || !new RegExp(`\\b${k}\\b`).test(seen(d.plain)), w);
  }
  /* A small table's own rows are still filled in. */
  for (const [what, head, names, title] of [
    ["parks", "Visits", ["Ash Park", "Elm Park", "Oak Park", "Yew Park", "Fir Park"], "Ash Park had more visits than Elm Park"],
    ["ovens", "Loaves", ["Gas", "Electric", "Wood", "Steam", "Stone"], "Gas made more loaves than electric"],
    ["clubs", "Members", ["Chess", "Drama", "Judo", "Choir", "Film"], "Chess had more members than drama"],
    ["roads", "Crashes", ["High Street", "Mill Lane", "Station Road", "Park Row", "Hill Rise"], "High Street had more crashes than Mill Lane"],
  ] as const) {
    const rows: Rows = [["Name", head], ...names.map((n, i) => [n, 90 - i * 11])],
      d = await whole("t.csv", rows, `# ${what}\n\n${title}.`, answer([names[0], names[1]], ["90", "79"], title, head)),
      w = d.plain ? seen(d.plain) : "";
    is(
      `${what}: the other three stand beside the two`,
      names.every((n) => w.toLowerCase().includes(n.toLowerCase())),
      w || d.show,
    );
  }
});
