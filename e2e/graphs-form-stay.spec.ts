import { test } from "@playwright/test";
import { type Checked } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";
import { stay } from "../lib/graphs/forms/stay";
import { drawn, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import "../lib/graphs/forms";

test("the stay form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  /** Who is left as time passes, from files of many shapes. All of it made up here. `OUT=folder` draws them all into it. */
  const G: Record<string, Checked | null> = {},
    facts = (g: Checked | null) => (g?.recipe.facts ?? []).map((f) => `${f.key}=${Math.round(f.value * 100) / 100}`).join(", "),
    report = (t: string) => `# Work\n\n${t}`;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    pad = (n: number) => String(n).padStart(2, "0"),
    dated = (d: number) => {
      const t = new Date(d * 864e5);
      return `${pad(t.getUTCDate())}/${pad(t.getUTCMonth() + 1)}/${t.getUTCFullYear()}`;
    };

  // 1. Tenancies as dates, a blank for whoever is still there, a note on top.
  const T0 = Date.UTC(2021, 0, 4) / 864e5,
    stop = Date.UTC(2024, 5, 30) / 864e5;
  const homes = await material(
    "tenancies.csv",
    [
      ["Tenancies let since 2021"],
      ["Correct at 30 June 2024"],
      ["Tenancy ref", "Moved in", "Moved out", "Floor"],
      ...Array.from({ length: 48 }, (_, i) => {
        const a = T0 + Math.round(rnd() * 500),
          floor = i % 2 ? "Ground" : "Upper",
          b = a + Math.round(120 + (i % 2 ? 1500 : 760) * rnd());
        return [`R${i + 101}`, dated(a), b > stop ? "" : dated(b), floor];
      }),
    ] as (string | number)[][],
    report("Ground floor tenants stayed longer than those upstairs."),
  );
  G.homes = drawn("stay", homes, { title: "Ground floor tenants stayed longer", strong: ["Ground"], rowIs: "tenancy", rowsAre: "tenancies" });
  keeps("homes", G.homes, { spare: ["edit"] });

  // 2. "30+" for what was still running when the test stopped.
  const cells = await material(
    "batteries.csv",
    [
      ["Brand", "Hours lasted"],
      ...["Volta", "Ampere"].flatMap((b, k) =>
        Array.from({ length: 14 }, () => {
          const h = Math.round((k ? 12 : 19) + 16 * rnd());
          return [b, h > 30 ? "30+" : h];
        }),
      ),
    ],
    report("Volta batteries lasted longer than Ampere."),
  );
  G.cells = drawn("stay", cells, { title: "Volta batteries lasted longer", strong: ["Volta"], rowIs: "battery", rowsAre: "batteries" });
  keeps("cells", G.cells, { spare: ["edit"] });

  // 3. A finished table, a column for each group, as counts.
  const seedlings = await material(
    "seedlings.csv",
    [
      ["Week", "Shaded", "Full sun"],
      [0, 40, 40],
      [2, 39, 36],
      [4, 38, 30],
      [6, 36, 22],
      [8, 35, 17],
      [10, 34, 12],
    ],
    report("By week 10 there were 34 of the shaded seedlings alive and 12 of those in full sun."),
  );
  G.seedlings = drawn("stay", seedlings, {
    title: "By week 10, 12 of 40 seedlings in full sun were alive",
    strong: ["Full sun"],
    rowIs: "seedling",
    rowsAre: "seedlings",
    measure: "Seedlings alive",
  });
  keeps("seedlings", G.seedlings);

  // 4. Long, with the group in a column of its own, as shares.
  const students = await material(
    "retention.csv",
    [
      ["Course", "Term", "Still enrolled (%)"],
      ...[
        ["Nursing", [100, 96, 93, 91, 90, 88]],
        ["Physics", [100, 91, 85, 80, 77, 75]],
        ["Computing", [100, 88, 79, 71, 66, 62]],
      ].flatMap(([c, v]) => (v as number[]).map((x, i) => [c as string, i, x])),
    ],
    report("After five terms 62% of computing students were still enrolled, against 88% in nursing."),
  );
  G.students = drawn("stay", students, {
    title: "After five terms, 62% of computing students were still enrolled",
    strong: ["Computing"],
    rowIs: "student",
    rowsAre: "students",
  });
  keeps("students", G.students);

  // 5. Cohorts down the side and months along the top.
  const app = await material(
    "cohorts.csv",
    [
      ["Joined", "Month 0", "Month 1", "Month 2", "Month 3", "Month 4"],
      ["January", "100%", "62%", "51%", "44%", "41%"],
      ["February", "100%", "66%", "58%", "52%", ""],
      ["March", "100%", "71%", "64%", "", ""],
    ],
    report("Of those who joined in January, 41% were still using it after four months."),
  );
  G.app = drawn("stay", app, {
    title: "Of those who joined in January, 41% were left after 4 months",
    strong: ["January"],
    rowIs: "user",
    rowsAre: "users",
  });
  keeps("app", G.app);

  // 6. Codes with a key under the table, and people in no order.
  const trial = await material(
    "trial.csv",
    [
      ["pid", "arm", "months", "status"],
      ...Array.from({ length: 60 }, (_, i) => {
        const a = 1 + (i % 2),
          t = Math.max(1, Math.round((a === 1 ? 26 : 15) * -Math.log(rnd()) + 2));
        return [i + 1, a, Math.min(t, 36), t > 36 ? 0 : 1];
      }),
      ["arm: 1 = new drug, 2 = usual care. status: 1 = relapsed, 0 = censored", "", "", ""],
    ] as (string | number)[][],
    report(
      "Patients on the new drug went longer without a relapse. In the file arm 1 is the new drug and arm 2 is usual care; status 1 means relapsed and 0 means censored.",
    ),
  );
  G.trial = drawn("stay", trial, {
    title: "Patients on the new drug went longer without a relapse",
    strong: ["new drug"],
    rowIs: "patient",
    rowsAre: "patients",
    tested: "A log-rank test gave p = 0.02.",
  });
  keeps("trial", G.trial, { spare: ["edit"] });

  // 7. One group, everybody followed to the end.
  const jars = await material(
    "bulbs.csv",
    [["Bulb", "Days to failure"], ...Array.from({ length: 36 }, (_, i) => [`B${i + 1}`, Math.round(200 + 700 * rnd())])],
    report("Every bulb was left on until it failed."),
  );
  G.bulbs = drawn("stay", jars, { title: "Every bulb had failed within 900 days", strong: [], rowIs: "bulb", rowsAre: "bulbs" });
  keeps("bulbs", G.bulbs, { spare: ["edit", "means"] });

  // 8. Five groups, words for what happened.
  const firms = await material(
    "start-ups.csv",
    [
      ["Firm", "Sector", "Years followed", "Outcome"],
      ...Array.from({ length: 150 }, (_, i) => {
        const s = ["Food", "Software", "Retail", "Health", "Building"][i % 5]!,
          t = 0.5 + -Math.log(rnd()) * [3, 7, 4, 9, 6][i % 5]!;
        return [`F${i + 1}`, s, Math.min(8, Math.round(t * 10) / 10), t > 8 ? "Still trading" : "Closed"];
      }),
    ],
    report("Health firms lasted longest and food firms closed soonest."),
  );
  G.firms = drawn("stay", firms, { title: "Food firms closed soonest", strong: ["Food"], rowIs: "firm", rowsAre: "firms" });
  keeps("firms", G.firms, { spare: ["edit"] });

  // 9. A great many people.
  const staff = await material(
    "staff.csv",
    [
      ["Employee", "Route", "Weeks employed", "Left"],
      ...Array.from({ length: 900 }, (_, i) => {
        const a = i % 3 === 0,
          t = Math.ceil(-Math.log(rnd()) * (a ? 160 : 90));
        return [`E${i + 1}`, a ? "Apprentice" : "Direct hire", Math.min(t, 104), t > 104 ? "No" : "Yes"];
      }),
    ],
    report("Apprentices stayed longer than direct hires."),
  );
  G.staff = drawn("stay", staff, {
    title: "Apprentices stayed longer than direct hires",
    strong: ["Apprentice"],
    rowIs: "employee",
    rowsAre: "employees",
  });
  keeps("staff", G.staff, { spare: ["edit"] });

  // What the numbers are.
  is("seedlings: the counts are the file's", /12/.test(seen(G.seedlings!)), facts(G.seedlings));
  is("students: the title's share is tied", /=62/.test(facts(G.students)), facts(G.students));
  is("app: the title's share is tied", /=41/.test(facts(G.app)), facts(G.app));
  is("trial: the codes are read as words", /New drug|new drug/.test(seen(G.trial!)) && !/\barm 1\b/.test(seen(G.trial!)), seen(G.trial!));

  // Worked by hand: six people, times 1, 2, 2+, 3, 4+, 5. Left: 5/6, 4/6, 4/9, and 0 after 5.
  const six = await material(
      "six.csv",
      [
        ["Person", "Weeks", "Left"],
        ["A", 1, "yes"],
        ["B", 2, "yes"],
        ["C", 2, "no"],
        ["D", 3, "yes"],
        ["E", 4, "no"],
        ["F", 5, "yes"],
        ["G", 6, "no"],
        ["H", 6, "no"],
      ],
      report("Eight people."),
    ),
    six1 = drawn("stay", six, { title: "Most were there after 3 weeks", strong: [], rowIs: "person", rowsAre: "people" });
  {
    const { read } = await import("../lib/graphs/forms");
    const V = six1 ? stay.facts(read(six1)) : [];
    const want = 100 * (7 / 8) * (6 / 7) * (4 / 5);
    is(
      "six: 60% after three weeks",
      V.some((v) => Math.abs(v.value - want) < 0.06),
      V.map((v) => `${v.key}=${v.value}`)
        .join(", ")
        .slice(0, 400),
    );
  }

  // What isn't one of these.
  const none = async (name: string, rows: (string | number)[][]) => {
    const m = await material("t.csv", rows, report("A table."));
    is(
      `${name}: nothing is offered`,
      m.tables.every((t) => !stay.offers(t, m).length),
      JSON.stringify(m.tables.flatMap((t) => stay.offers(t, m))),
    );
  };
  await none("sales by month", [
    ["Month", "North", "South"],
    [1, 100, 90],
    [2, 104, 88],
    [3, 98, 92],
    [4, 120, 95],
  ]);
  await none("a race", [["Runner", "Club", "Minutes"], ...Array.from({ length: 12 }, (_, i) => [`R${i}`, i % 2 ? "A" : "B", 40 + i])]);
  await none("a cooling cup", [
    ["Minutes", "Mug", "Flask"],
    [0, 90, 90],
    [10, 70, 86],
    [20, 55, 82],
    [30, 44, 79],
  ]);
  await none("a pass mark", [["Pupil", "Hours revised", "Passed"], ...Array.from({ length: 12 }, (_, i) => [`P${i}`, i, i > 5 ? "yes" : "no"])]);

  const wrong = async (m: Awaited<ReturnType<typeof material>>, title: string, strong: string[]) => {
    const t = m.tables[0]!,
      q = stay.fromFile(stay.offers(t, m)[0]!, { title, strong }, m);
    return q && "g" in q ? fill(q.g.recipe.title, q.g.recipe) : JSON.stringify(q);
  };
  {
    const a = await wrong(homes, "Upper floor tenants stayed longer", ["Upper"]);
    is("longer and they didn't", a !== "Upper floor tenants stayed longer", a);
  }

  /* An answer that calls its rows by the group: the picture still counts the people. */
  {
    const m = await material(
        "loans.csv",
        [
          ["Reader ID", "Branch", "Weeks kept", "Returned"],
          ...Array.from({ length: 40 }, (_, i) => [`R${i + 1}`, i % 2 ? "Hill" : "Quay", 3 + ((i * 7) % 20) + (i % 2 ? 6 : 0), i % 5 ? "yes" : "no"]),
        ],
        "# Loans\n\nBooks from the Hill branch were kept longer.",
      ),
      g = drawn("stay", m, { title: "Hill books were kept longer", strong: ["Hill"], rowIs: "branch", rowsAre: "branches" })!;
    is("rows called by their group are counted as who they are", /40 readers/.test(seen(g)) && !/40 branches/.test(seen(g)), seen(g));
  }
});
