import { test } from "@playwright/test";
import { LIST } from "../lib/graphs/forms/all";
import { paperOf } from "../lib/graphs/paper";
import { type Copied } from "../lib/graphs/plan";
import { drawn, got, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import { type Checked } from "../components/graphs/draw";
import "../components/graphs/draw/scene";

/** Shares with every case a mark: strips, the same cases judged twice, and lots that fail together. All of these tables are made up. */
test("the cases form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    pick = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)]!;
  const cell = (s: string | number) => {
    const t = String(s),
      n = t.replace(/[%£,]/g, "");
    return { v: Number(n), dp: (n.split(".")[1] ?? "").length, text: t };
  };
  const plan = (o: Partial<Copied> & { title: string }, across: string[], rows: [string, ...(string | number)[]][]): Copied =>
    ({
      kind: "shares",
      measure: "",
      rowIs: "group",
      rowsAre: "groups",
      strong: [],
      across: across.map((name) => ({ name })),
      rows: rows.map(([name, ...v]) => ({ name, cells: v.map(cell) })),
      from: { kind: "typed" },
      ...o,
    }) as Copied;
  const from = (id: string, p: Copied, m: Awaited<ReturnType<typeof material>>): Checked | null =>
    got(LIST.find((f) => f.id === id)!.fromCopied!(p, paperOf(m).paper));
  /** k yeses among n, spread about. */
  const some = (n: number, k: number) => {
    const v = Array.from({ length: n }, (_, i) => i < k);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [v[i], v[j]] = [v[j]!, v[i]!];
    }
    return v;
  };
  const pics: Record<string, Checked> = {};
  const keep = (id: string, g: Checked | null, o: Parameters<typeof keeps>[2] = {}) => {
    if (g) pics[id] = g;
    keeps(id, g, o);
  };

  {
    // Library: who came back after which reminder. Tidy, percentages copied with their counts.
    const G = [
        ["Letter", 90, 21],
        ["Email", 90, 33],
        ["Text message", 90, 58],
      ] as const,
      rows = G.flatMap(([g, n, k]) => some(n, k).map((y) => [g, y ? "Returned" : "Still out"])).map((r, i) => [i + 1, ...r]);
    const m = await material(
      "overdue.csv",
      [["Loan", "Reminder", "Outcome"], ...rows],
      "# Overdue books\n\nI sent 270 reminders. After a letter 21 of 90 books were returned, after an email 33 of 90 and after a text message 58 of 90.\n",
    );
    const g = from(
      "cases",
      plan(
        { title: "Text messages brought back the most overdue books, 58 of 90", strong: ["Text message"], rowIs: "reminder", rowsAre: "reminders" },
        ["Returned", "Books"],
        [
          ["Letter", 21, 90],
          ["Email", 33, 90],
          ["Text message", 58, 90],
        ],
      ),
      m,
    );
    keep("library", g, { edit: { part: "yes", row: G[0][1] + G[1][1] + rows.slice(180).findIndex((r) => r[2] === "Returned"), to: 0 } });
    is("library: each book is a mark", g?.data?.rows === 270);
    is(
      "library: numbers that don't come back give nothing",
      from(
        "cases",
        plan(
          { title: "x" },
          ["Returned", "Books"],
          [
            ["Letter", 25, 90],
            ["Email", 33, 90],
            ["Text message", 58, 90],
          ],
        ),
        m,
      ) === null,
    );
  }
  {
    // Biology: seeds at four temperatures, by offer, with blanks and mixed letters. Groups of different sizes.
    const G = [
        ["5 °C", 60, 9],
        ["12 °C", 75, 41],
        ["20 °C", 96, 80],
        ["30 °C", 48, 20],
      ] as const,
      rows = G.flatMap(([g, n, k]) => some(n, k).map((y, i) => [g, i === 3 && g === "20 °C" ? "" : y ? pick(["Yes", "yes", "Y"]) : "No"])).map(
        (r, i) => [`s${i + 1}`, ...r],
      );
    const m = await material(
      "cress.csv",
      [["Seed", "Temperature", "Germinated"], ...rows],
      "# Cress\n\nSeeds were kept at four temperatures for a week.\n",
    );
    keep("cress", drawn("cases", m, { title: "Cress came up best at 20 °C", strong: ["20 °C"], rowIs: "temperature", rowsAre: "temperatures" }), {
      spare: ["edit"] /* the title gives no number, and one seed more leaves it true */,
    });
  }
  {
    // Law: a survey with nothing to tell the groups apart, and no name in the title.
    const G = [
        ["First year", 70, 36],
        ["Second year", 81, 41],
        ["Third year", 64, 33],
      ] as const,
      rows = G.flatMap(([g, n, k]) => some(n, k).map((y) => [g, y ? "Agree" : "Disagree"])).map((r, i) => [i + 1, ...r]);
    const m = await material(
      "jury.csv",
      [["Reply", "Year of study", "Juries should give reasons"], ...rows],
      "# Juries\n\nIn the first year 36 of 70 agreed, in the second 41 of 81 and in the third 33 of 64.\n",
    );
    const g = from(
      "cases",
      plan(
        { title: "Year of study made no difference to views on juries", rowIs: "year", rowsAre: "years" },
        ["Agree", "Replies"],
        [
          ["First year", 36, 70],
          ["Second year", 41, 81],
          ["Third year", 33, 64],
        ],
      ),
      m,
    );
    keep("juries", g, { spare: ["edit"] /* no number in the title */ });
    is("juries: nothing is singled out", !g?.recipe.strongs?.length);
  }
  {
    // Ecology: two people naming the same bird calls, against the recording's own answer.
    const B = ["Robin", "Wren", "Blackbird", "Dunnock"],
      rows: (string | number)[][] = [];
    const make = (g: string, both: number, won: number, lost: number, none: number) => {
      for (const [n, a, b] of [
        [both, 1, 1],
        [won, 0, 1],
        [lost, 1, 0],
        [none, 0, 0],
      ] as const)
        for (let i = 0; i < n; i++) {
          const t = pick(B),
            off = () => pick(B.filter((x) => x !== t));
          rows.push([rows.length + 1, g, t, a ? t : off(), b ? t : off()]);
        }
    };
    make("Dawn", 30, 14, 3, 13);
    make("Dusk", 41, 5, 6, 8);
    const m = await material(
      "calls.csv",
      [["Clip", "Time of day", "True bird", "App v1", "App v2"], ...rows],
      "# Bird calls\n\nAt dawn version 1 named 33 of 60 clips and version 2 named 44 of 60. At dusk it was 47 and 46 of 60.\n",
    );
    keep(
      "birds",
      from(
        "cases",
        plan(
          {
            kind: "pairs",
            title: "Version 2 named 44 of 60 dawn calls, up from 33",
            strong: ["Dawn"],
            rowIs: "time of day",
            rowsAre: "times",
            unit: undefined,
          },
          ["Version 1", "Version 2"],
          [
            ["Dawn", 33, 44],
            ["Dusk", 47, 46],
          ],
        ),
        m,
      ),
      { edit: { part: "yes", row: 0, to: 0 } },
    );
    const t = from(
      "cases",
      plan(
        {
          kind: "pairs",
          title: "Version 2 named 73.3% of dawn calls, up from 55.0%",
          strong: ["Dawn"],
          unit: "%",
          rowIs: "version",
          rowsAre: "versions",
        },
        ["Dawn", "Dusk"],
        [
          ["Version 1", "55.0", "78.3"],
          ["Version 2", "73.3", "76.7"],
        ],
      ),
      m,
    );
    is(
      "birds: the table on its side is the same picture",
      t?.recipe.set?.as === "twice" && t.data!.cols[0]!.levels!.join() === "Dawn,Dusk",
      JSON.stringify(t?.recipe.set),
    );
    is("birds: a clip is in one group of four", t?.data?.rows === 120);
  }
  {
    // Health: the same people before and after a course, small, messy and in one group.
    const v: [string, string][] = [
        ...Array(11).fill(["No", "Yes"]),
        ...Array(9).fill(["Yes", "Yes"]),
        ...Array(2).fill(["Yes", "No"]),
        ...Array(6).fill(["No", "No"]),
        ["", "Yes"],
      ] as [string, string][],
      rows = v.map((x, i) => [`P${i + 1}`, ...x]);
    const m = await material(
      "cpr.csv",
      [["Person", "Could do CPR before", "Could do CPR after"], ...rows],
      "# CPR\n\nBefore the course 11 of 28 people could do it and after it 20 of 28 could.\n",
    );
    keep(
      "cpr",
      from(
        "cases",
        plan(
          { kind: "pairs", title: "People who could do CPR rose from 11 to 20 of 28", rowIs: "figure", rowsAre: "figures" },
          ["Before", "After"],
          [["Could do CPR", 11, 20]],
        ),
        m,
      ),
      { edit: { part: "yes", row: 0, to: 0 } },
    );
    is("cpr: a form offers it from the table too", LIST.find((f) => f.id === "cases")!.offers(m.tables[0]!, m)[0]?.set?.as === "twice");
  }
  {
    // Food: a box of eggs is spoiled by one cracked egg. No name for the places in a box.
    const rows: (string | number)[][] = [];
    let box = 0;
    const make = (g: string, n: number, bad: number) => {
      for (let b = 0; b < n; b++) {
        box++;
        const c = b < bad ? 1 + (b % 3 ? 1 : 0) : 0;
        some(6, c).forEach((y) => rows.push([box, g, y ? "cracked" : "whole"]));
      }
    };
    make("Card trays", 24, 5);
    make("Plastic trays", 24, 13);
    const m = await material(
      "eggs.csv",
      [["Box", "Tray", "Egg"], ...rows],
      "# Eggs\n\nOne cracked egg spoils a box. With card trays 5 of 24 boxes were spoiled, with plastic trays 13 of 24.\n",
    );
    keep(
      "eggs",
      from(
        "cases",
        plan(
          { title: "Card trays spoiled 5 of 24 boxes, plastic trays 13", strong: ["Card trays"], rowIs: "tray", rowsAre: "trays" },
          ["Spoiled", "Boxes"],
          [
            ["Card trays", 5, 24],
            ["Plastic trays", 13, 24],
          ],
        ),
        m,
      ),
      { edit: { part: "yes", row: rows.findIndex((r) => r[2] === "cracked"), to: 0 } },
    );
  }
  {
    // Pottery: firings of five shelves, most cracks on one shelf, with a pot that was never put in.
    const S = ["Top", "Upper", "Middle", "Lower", "Floor"],
      rows: string[][] = [];
    for (let f = 0; f < 36; f++) {
      const g = f < 18 ? "Fast firing" : "Slow firing",
        bad = f < 12 ? (f % 3 ? "Top" : "Upper") : f >= 18 && f < 21 ? "Top" : "";
      for (const s of S) rows.push([`F${f + 1}`, g, s, f === 30 && s === "Floor" ? "not run" : s === bad ? "cracked" : "sound"]);
    }
    const m = await material(
      "kiln.csv",
      [["Firing", "Schedule", "Shelf", "Pot"], ...rows],
      "# Kiln\n\nOne cracked pot fails a firing. On the fast schedule 12 of 18 firings failed and on the slow one 3 of 18 did.\n",
    );
    const g = from(
      "cases",
      plan(
        { title: "Slow firing failed 3 of 18 times, against 12 of 18", strong: ["Slow firing"], rowIs: "schedule", rowsAre: "schedules" },
        ["Failed", "Firings"],
        [
          ["Fast firing", 12, 18],
          ["Slow firing", 3, 18],
        ],
      ),
      m,
    );
    keep("kiln", g, { edit: { part: "yes", row: rows.findIndex((r) => r[1] === "Slow firing" && r[3] === "cracked"), to: 0 } });
    is(
      "kiln: the shelf is named",
      JSON.stringify(
        g && LIST.find((f) => f.id === "cases")!.speak(new (await import("../components/graphs/draw/scene")).Graph(g.recipe, g.data!)),
      ).includes("3 of 3 cracked in top"),
    );
  }
  {
    // Nothing of this kind: two columns that ask different things, and a plain list.
    const m = await material(
      "shops.csv",
      [
        ["Shop", "Has parking", "Sells bread", "Rent"],
        ...Array.from({ length: 30 }, (_, i) => [`S${i}`, i % 3 ? "Yes" : "No", i % 2 ? "Yes" : "No", 400 + i * 7]),
      ],
      "# Shops\n\nThirty shops.\n",
    );
    is(
      "shops: nothing is offered",
      LIST.find((f) => f.id === "cases")!.offers(m.tables[0]!, m).length === 0,
      JSON.stringify(LIST.find((f) => f.id === "cases")!.offers(m.tables[0]!, m)),
    );
  }
  {
    // Library: a share that is one side of a time of day. The hours themselves say more than a strip would.
    const T = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`,
      rows = Array.from({ length: 260 }, (_, i) => [i + 1, i % 2 ? "Staff" : "Student", T(i % 2 ? 9 + rnd() * 5 : 10 + rnd() * 8)]),
      n = (g: string) => rows.filter((r) => r[1] === g).length,
      k = (g: string) => rows.filter((r) => r[1] === g && Number(String(r[2]).slice(0, 2)) < 12).length;
    const m = await material(
        "loans.csv",
        [["Loan", "Who", "Time"], ...rows],
        `# Loans\n\nStaff made ${k("Staff")} of their ${n("Staff")} loans before noon, students ${k("Student")} of ${n("Student")}.\n`,
      ),
      p = plan(
        { title: "Staff borrowed before noon, students after", rowIs: "group" },
        ["Before noon", "All loans"],
        [
          ["Staff", k("Staff"), n("Staff")],
          ["Student", k("Student"), n("Student")],
        ],
      );
    is(
      "loans: the readings behind the share are found, on a side of a line",
      !!paperOf(m).paper.found?.(p).b?.yes,
      JSON.stringify(paperOf(m).paper.found?.(p).b ?? null)?.slice(0, 200),
    );
    is("loans: a share along a measured scale is left to the scale", from("cases", p, m) === null);
  }
  {
    // One item or two is a count, and no answer.
    const m = await material(
      "baskets.csv",
      [["Basket", "Shop", "Items"], ...Array.from({ length: 60 }, (_, i) => [i + 1, ["North", "South", "East"][i % 3], 1 + (i % 2)])],
      "# Baskets\n\nSixty baskets.\n",
    );
    is("baskets: one or two of a thing is no yes or no", LIST.find((f) => f.id === "cases")!.offers(m.tables[0]!, m).length === 0);
  }
});
