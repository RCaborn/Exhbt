import { test } from "@playwright/test";
import { spans } from "../lib/graphs/forms/spans";
import { drawn, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import { recounted } from "../lib/graphs/recount";
import { type Checked } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";

test("the spans form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const day = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) / 864e5;
  /** Things with a start and an end, from files of many shapes. All of it made up here. `SHOW=1` draws them all into the folder named in `OUT`. */
  const G: Record<string, Checked | null> = {},
    facts = (g: Checked | null) => (g?.recipe.facts ?? []).map((f) => `${f.key}=${Math.round(f.value * 100) / 100}`).join(", "),
    said = (g: Checked | null) => (g ? `${fill(g.recipe.title, g.recipe)} | ${(g.recipe.notes ?? []).join(" ")}` : "nothing");
  const report = (t: string) => `# Work\n\n${t}`;

  // 1. A theatre's programme of work, planned and what happened, other headings, a note on top, one job not finished and one with no dates.
  const stage = await material(
    "get-in.csv",
    [
      ["Autumn musical, production schedule"],
      ["Up to 14 October 2024"],
      ["Job", "Baseline start", "Baseline end", "Real start", "Real end", "Crew"],
      ["Set build", "02/09/2024", "20/09/2024", "03/09/2024", "25/09/2024", 6],
      ["Lighting plot", "09/09/2024", "13/09/2024", "09/09/2024", "12/09/2024", 2],
      ["Costumes", "09/09/2024", "27/09/2024", "16/09/2024", "07/10/2024", 4],
      ["Get-in", "30/09/2024", "02/10/2024", "08/10/2024", "10/10/2024", 9],
      ["Technical rehearsals", "03/10/2024", "08/10/2024", "11/10/2024", "", 14],
      ["Dress rehearsal", "09/10/2024", "10/10/2024", "", "", 20],
    ] as (string | number)[][],
    report("Costumes finished 10 days late, and the get-in started 8 days behind."),
  );
  G.stage = drawn("spans", stage, { title: "Costumes finished 10 days late", strong: ["Costumes"], rowIs: "job", rowsAre: "jobs" });
  keeps("stage", G.stage, { edit: { part: "b1", row: 2, to: day(2024, 10, 14) } });
  is("stage: the late days are the title's", facts(G.stage) === "end:Costumes=10", facts(G.stage));
  is("stage: the unfinished run to the day the file says", /14 Oct 2024, the day the file was brought up to date/.test(said(G.stage)), said(G.stage));
  is("stage: what has no dates of its own says so", /undated|Dress rehearsal/.test(seen(G.stage!)), seen(G.stage!));

  // 2. Reigns, as years in two columns.
  const reigns = await material(
    "dynasty.csv",
    [
      ["Emperor", "From", "To"],
      ["Taizu", 960, 976],
      ["Taizong", 976, 997],
      ["Zhenzong", 997, 1022],
      ["Renzong", 1022, 1063],
      ["Yingzong", 1063, 1067],
      ["Shenzong", 1067, 1085],
      ["Zhezong", 1085, 1100],
      ["Huizong", 1100, 1126],
    ],
    report("Renzong ruled for 41 years."),
  );
  G.reigns = drawn("spans", reigns, { title: "Renzong ruled longest, for 41 years", strong: ["Renzong"], rowIs: "reign", rowsAre: "reigns" });
  keeps("reigns", G.reigns);
  is("reigns: counted in years", facts(G.reigns) === "long:Renzong=41", facts(G.reigns));

  // 3. Both ends in one cell, one still going.
  const office = await material(
    "council.csv",
    [
      ["Leader", "In office", "Party"],
      ["Ruth Alder", "1998–2003", "Red"],
      ["Colm Baines", "2003–2011", "Blue"],
      ["Ida Croft", "2011–2014", "Red"],
      ["Sam Dale", "2014–2022", "Blue"],
      ["Joy Eames", "2022–present", "Green"],
    ],
    report("Only Baines and Dale lasted 8 years."),
  );
  G.office = drawn("spans", office, {
    title: "Colm Baines led the council for 8 years",
    strong: ["Colm Baines"],
    rowIs: "leader",
    rowsAre: "leaders",
  });
  keeps("office", G.office);
  is("office: the last one is still going", /still going/i.test(seen(G.office!)), seen(G.office!));

  // 4. A start and a length, in working days, out of order.
  const job = await material(
    "survey.csv",
    [
      ["ID", "Task", "Start date", "Working days"],
      [3, "Digitise trenches", "2025-03-10", 12],
      [1, "Desk study", "2025-02-03", 10],
      [2, "Trial trenches", "2025-02-17", 15],
      [5, "Report", "2025-04-07", 14],
      [4, "Finds washing", "2025-03-10", 20],
    ],
    report("Washing the finds took 20 working days."),
  );
  G.job = drawn("spans", job, {
    title: "Washing the finds took longest, 20 working days",
    strong: ["Finds washing"],
    rowIs: "task",
    rowsAre: "tasks",
  });
  keeps("job", G.job, { edit: { part: "a1", row: 4, to: day(2025, 4, 11) } });
  is("job: working days are counted as the file has them", facts(G.job) === "work:Finds washing=20", facts(G.job));

  // 5. Ranges of temperature, one with a gap.
  const vats = await material(
    "yeasts.csv",
    [
      ["Yeast", "Min temp (°C)", "Max temp (°C)", "Style"],
      ["Kveik", 25, 40, "Farmhouse"],
      ["Ale", 16, 24, "Ale"],
      ["Lager", 7, 13, "Lager"],
      ["Saison", 18, 35, "Farmhouse"],
      ["Kolsch", 13, 21, "Ale"],
      ["Wild", "", 30, "Sour"],
    ],
    report("Saison yeast works from 18 to 35 °C, the widest of the five."),
  );
  G.vats = drawn("spans", vats, {
    title: "Saison yeast works across the widest range, 18 to 35 °C",
    strong: ["Saison"],
    rowIs: "yeast",
    rowsAre: "yeasts",
    measure: "Temperature",
  });
  keeps("vats", G.vats);
  is("vats: the one without a low end is named", /Wild has no start or no end/.test(said(G.vats)), said(G.vats));

  // 6. Seasons as months, over the turn of a year.
  const crops = await material(
    "allotment.csv",
    [
      ["Crop", "Sown", "Harvested"],
      ["Garlic", "Nov", "Jul"],
      ["Peas", "Mar", "Jun"],
      ["Kale", "May", "Feb"],
      ["Beetroot", "Apr", "Sep"],
      ["Radish", "Apr", "May"],
    ],
    report("Kale holds its bed for 10 months."),
  );
  G.crops = drawn("spans", crops, { title: "Kale holds its bed for 10 months", strong: ["Kale"], rowIs: "crop", rowsAre: "crops" });
  keeps("crops", G.crops);
  is("crops: both end months are counted", facts(G.crops) === "long:Kale=10", facts(G.crops));

  // 7. Shifts by the clock, some over midnight, with the number of patients.
  const ward = await material(
    "rota.csv",
    [
      ["Shift", "Starts", "Ends", "Nurses"],
      ["Early", "07:00", "15:00", 8],
      ["Late", "13:30", "21:30", 7],
      ["Twilight", "17:00", "01:00", 3],
      ["Night", "20:45", "07:15", 5],
    ],
    report("The night shift runs for 10.5 hours."),
  );
  G.ward = drawn("spans", ward, { title: "The night shift is the longest, 10.5 hours", strong: ["Night"], rowIs: "shift", rowsAre: "shifts" });
  keeps("ward", G.ward);
  is("ward: a night runs past twelve", facts(G.ward) === "long:Night=10.5", facts(G.ward));

  // 8. The same name more than once: one line, with a gap between.
  const boats = await material(
    "harbour.csv",
    [
      ["Vessel", "Arrived", "Departed"],
      ["Kestrel", "2024-06-01", "2024-06-09"],
      ["Mary Ann", "2024-06-03", "2024-06-05"],
      ["Kestrel", "2024-06-15", "2024-06-29"],
      ["Petrel", "2024-06-08", "2024-06-20"],
      ["Mary Ann", "2024-06-18", "2024-06-21"],
      ["Osprey", "2024-06-11", "2024-06-12"],
    ],
    report("The Kestrel lay up twice."),
  );
  G.boats = drawn("spans", boats, { title: "The Kestrel took the berth twice in June", strong: ["Kestrel"], rowIs: "stay", rowsAre: "stays" });
  keeps("boats", G.boats, { spare: ["edit"] });

  // 9. Two sets that aren't a plan.
  const bloom = await material(
    "phenology.csv",
    [
      ["Species", "1990 start", "1990 end", "2020 start", "2020 end"],
      ["Snowdrop", 31, 74, 19, 60],
      ["Primrose", 70, 128, 55, 119],
      ["Bluebell", 112, 150, 98, 139],
      ["Hawthorn", 128, 160, 113, 141],
    ],
    report("In 2020 hawthorn started 15 days earlier than in 1990."),
  );
  G.bloom = drawn("spans", bloom, {
    title: "Hawthorn started 15 days earlier in 2020",
    strong: ["Hawthorn"],
    rowIs: "species",
    rowsAre: "species",
    measure: "Day of the year",
  });
  keeps("bloom", G.bloom);
  is("bloom: the start is the title's", /^start:Hawthorn=-15/.test(facts(G.bloom)), facts(G.bloom));

  // 10. Pay in pounds, from and to.
  const pay = await material(
    "pay.csv",
    [
      ["Role", "Lowest salary (£)", "Highest salary (£)"],
      ["Porter", 23600, 25100],
      ["Nurse", 29900, 36400],
      ["Radiographer", 37300, 44900],
      ["Pharmacist", 46100, 62200],
      ["Consultant", 105500, 139800],
    ],
    report("A consultant's pay runs from £105,500 to £139,800."),
  );
  G.pay = drawn("spans", pay, {
    title: "A consultant's pay has the widest range, £105,500 to £139,800",
    strong: ["Consultant"],
    rowIs: "role",
    rowsAre: "roles",
  });
  keeps("pay", G.pay);

  // 11. Many rows: thin lines, the title's own named.
  const quakes = await material(
    "strikes.csv",
    [
      ["Dispute", "Began", "Ended"],
      ...Array.from({ length: 70 }, (_, i) => [
        `Dispute ${i + 1}`,
        `${1950 + i}-03-0${(i % 8) + 1}`,
        `${1950 + i + (i === 34 ? 3 : 0)}-${String(5 + ((i * 7) % 7)).padStart(2, "0")}-1${i % 9}`,
      ]),
    ],
    report("One went on for three years."),
  );
  G.many = drawn("spans", quakes, { title: "Dispute 35 went on into a fourth year", strong: ["Dispute 35"], rowIs: "dispute", rowsAre: "disputes" });
  keeps("many", G.many, { spare: ["edit"] });

  // 12. Words for when, with months and years only.
  const films = await material(
    "roles.csv",
    [
      ["Post", "Employer", "Started", "Left"],
      ["Trainee", "Kelso Mill", "Sep 2009", "Aug 2011"],
      ["Weaver", "Kelso Mill", "Sep 2011", "Mar 2016"],
      ["Designer", "Tay Textiles", "Apr 2016", "Dec 2023"],
      ["Lead", "Own studio", "Jan 2024", "present"],
    ],
    report("The longest post was at Tay Textiles."),
  );
  G.posts = drawn("spans", films, { title: "The longest post was designer", strong: ["Designer"], rowIs: "post", rowsAre: "posts" });
  keeps("posts", G.posts, { spare: ["edit"] });

  // What moves when a cell is typed over.
  {
    const g = G.stage!,
      i = g.data!.cols.findIndex((c) => c.name === "b1"),
      c = g.data!.cols[i]!;
    const next = recounted({
      ...g,
      data: { ...g.data!, cols: g.data!.cols.map((q) => (q === c ? { ...c, v: c.v!.map((v, k) => (k === 2 && v !== null ? v + 3 : v)) } : q)) },
    } as Checked);
    is("a later finish makes the title later", /13 days late/.test(fill(next.recipe.title, next.recipe)), fill(next.recipe.title, next.recipe));
  }

  // What isn't one of these.
  const none = async (name: string, rows: (string | number)[][], text = "A table.") => {
    const m = await material("t.csv", rows, report(text));
    is(
      `${name}: nothing is offered`,
      m.tables.every((t) => !spans.offers(t, m).length),
      JSON.stringify(m.tables.flatMap((t) => spans.offers(t, m))),
    );
  };
  await none("a confidence interval", [
    ["Drug", "Lower 95% CI", "Upper 95% CI"],
    ["A", 0.4, 0.9],
    ["B", 0.7, 1.2],
    ["C", 0.5, 0.8],
  ]);
  await none("scores from one test to the next", [
    ["Pupil", "Before", "After"],
    ["A", 12, 18],
    ["B", 9, 15],
    ["C", 14, 13],
  ]);
  await none("a date and a count", [
    ["Site", "Opened", "Visits"],
    ["A", "2020-01-04", 120],
    ["B", "2021-02-05", 90],
    ["C", "2022-03-01", 45],
  ]);
  await none("ends that come first", [
    ["Job", "Start", "End"],
    ["A", "2024-05-04", "2024-01-02"],
    ["B", "2024-06-04", "2024-02-02"],
    ["C", "2024-07-04", "2024-03-02"],
  ]);
  await none("ages in bands", [
    ["Age band", "People"],
    ["18–24", 40],
    ["25–34", 60],
    ["35–44", 55],
  ]);
  await none("money from one place to another", [
    ["From", "To", "Trips"],
    ["Leeds", "York", 40],
    ["York", "Hull", 22],
    ["Hull", "Leeds", 9],
  ]);

  // A title that says what isn't so is asked about.
  const wrong = async (m: Awaited<ReturnType<typeof material>>, title: string, strong: string[]) => {
    const t = m.tables[0]!,
      q = spans.fromFile(spans.offers(t, m)[0]!, { title, strong }, m);
    return q && "g" in q ? fill(q.g.recipe.title, q.g.recipe) + JSON.stringify((q.g.recipe as { misses?: unknown }).misses ?? "") : JSON.stringify(q);
  };
  {
    const a = await wrong(stage, "The lighting plot finished late", ["Lighting plot"]);
    is("late and it wasn't", !/^The lighting plot finished late/.test(a), a);
    const b = await wrong(reigns, "Yingzong ruled longest", ["Yingzong"]);
    is("longest and it wasn't", !/^Yingzong ruled longest/.test(b), b);
  }
});
