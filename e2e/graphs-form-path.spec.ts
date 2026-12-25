import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { formOf } from "../lib/graphs/forms/all";
import { drawn, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { csv, file } from "./fixtures/graphs/cases/book";
import { besideNames, figure } from "../components/graphs/draw/figure";
import { is } from "./graphs";
import { readAll } from "../lib/graphs/read-all";
import { type Checked } from "../components/graphs/draw";

/** Named things with arrows between them: a table of paths, two regressions side by side, output pasted out of three programs, sentences, whole models and amounts that flow. */
test("the path form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const out: Record<string, Checked> = {};
  /* The names in the boxes are the picture's rows, which don't count towards the forty words, so they are counted here without them. */
  const only = process.env.ONLY?.split(","),
    quick = !!process.env.QUICK,
    T = (g: Checked | null): string => (g ? fill(g.recipe.title, g.recipe) : ""),
    keep = (n: string, g: Checked | null, o?: Parameters<typeof keeps>[2]) => {
      if (only && !only.includes(n)) return;
      if (g) out[n] = g;
      if (quick) is(`${n}: is drawn`, !!g);
      else {
        keeps(n, g, { ...o, spare: [...(o?.spare ?? []), "words"] });
        if (g) {
          const w = Math.max(
            ...[340, 720].map((x) =>
              besideNames(
                figure(g, [x], { id: "v" })
                  .html.replace(/<ul>[\s\S]*?<\/ul>/g, " ")
                  .replace(/<div class="gx-sr">[\s\S]*$/, " ")
                  .replace(/ aria-label="[^"]*"/g, ""),
              ),
            ),
          );
          is(`${n}: forty words in view beside the names in the boxes`, w <= 40, String(w));
        }
      }
    };
  type Rows = (string | number)[][];

  /* ---------------- one thing through another ---------------- */

  /* 1. a finished table in the write-up, arrows in the names of its rows, and nothing else to draw */
  const mentor = await material(
      "staff.csv",
      [["id", "team"], ...Array.from({ length: 30 }, (_, i) => [i + 1, i % 2 ? "North" : "South"])],
      `# Does mentoring sell?

I asked 212 shop workers how often they met a mentor, how confident they felt and what they sold. All coefficients are standardised.

| Path | β | 95% CI | p |
|---|---|---|---|
| Mentoring → Confidence | 0.42 | 0.30 to 0.54 | <0.001 |
| Confidence → Sales | 0.35 | 0.22 to 0.48 | <0.001 |
| Mentoring → Sales (direct) | 0.21 | 0.08 to 0.34 | 0.002 |
| Indirect effect | 0.15 | 0.09 to 0.22 | <0.001 |
| Total effect | 0.36 | 0.24 to 0.48 | <0.001 |

Mentored staff sold more, and part of that came through confidence.`,
    ),
    g1 = drawn("path", mentor, {
      title: "Confidence carried 0.15 of the 0.36 link between mentoring and sales",
      strong: ["Through confidence"],
      rowIs: "path",
      rowsAre: "paths",
    });
  keep("mentor", g1);

  /* 2. ends in columns of their own, each number in its own units, notes on top and long minus signs */
  const soil = await readAll([
      file(
        "paths.csv",
        `Path model run 3,,,,\nCoefficients are unstandardised,,,,\nPredictor,Outcome,Estimate,SE,p value\nRainfall,Soil moisture,0.18,0.03,<.001\nSoil moisture,Barley yield,0.094,0.02,<.001\nRainfall,Barley yield,\u22120.004,0.006,0.51\n`,
      ),
      file(
        "report.md",
        "# Rain and barley\n\nI fitted a path model to 64 plots to see whether rainfall works through soil moisture. The indirect effect of rainfall on barley yield through soil moisture was 0.017 (95% CI 0.010 to 0.025).",
      ),
    ]),
    g2 = drawn("path", soil, {
      title: "Rain raised barley yield through soil moisture, by 0.017 tonnes a millimetre",
      strong: ["Soil moisture"],
      rowIs: "path",
      rowsAre: "paths",
    });
  keep("soil", g2);

  /* 3. two regressions side by side, stars for the tests */
  const noise = await material(
      "survey.csv",
      [["id", "area"], ...Array.from({ length: 24 }, (_, i) => [i + 1, i % 3 ? "Near" : "Far"])],
      `# Living by the road

Traffic noise may harm wellbeing through annoyance. 340 residents took part. Standardised coefficients:

| Predictor | Annoyance | Wellbeing |
|---|---|---|
| Traffic noise | 0.48*** | −0.05 |
| Annoyance |  | −0.41*** |
| R² | 0.23 | 0.19 |

*** p < 0.001`,
    ),
    g3 = drawn("path", noise, {
      title: "Most of the harm from traffic noise runs through annoyance",
      strong: ["Annoyance"],
      rowIs: "path",
      rowsAre: "paths",
    });
  keep("noise", g3, { edit: { part: "est", row: 0, to: 0.01 } });
  is(
    "noise: the way through is worked out, and it says so",
    !!g3 && /multiplied/.test(JSON.stringify(g3.recipe.notes)) && seen(g3).includes("\u22120.20"),
    g3 ? seen(g3) : "",
  );
  is("noise: one without a star among stars could be nothing", !!g3 && seen(g3).includes("could be nothing"));

  /* 4. lavaan's summary in a block of code, short names */
  const lav = await material(
      "answers.csv",
      [["id", "age"], ...Array.from({ length: 40 }, (_, i) => [i + 1, 18 + (i % 9)])],
      `# Money worries and marks

Money worries, sense of belonging and exam marks were measured for 268 students. Does belonging mediate the link between money worries and exam marks?

\`\`\`
lavaan 0.6-17 ended normally after 1 iteration

Regressions:
                   Estimate  Std.Err  z-value  P(>|z|)   Std.lv  Std.all
  belonging ~
    worries   (a)    -0.310    0.052   -5.962    0.000   -0.310   -0.342
  marks ~
    belonging (b)     4.120    0.811    5.080    0.000    4.120    0.297
    worries  (cp)    -1.905    0.735   -2.592    0.010   -1.905   -0.152

Defined Parameters:
                   Estimate  Std.Err  z-value  P(>|z|)   Std.lv  Std.all
    indirect         -1.277    0.329   -3.881    0.000   -1.277   -0.102
    total            -3.182    0.745   -4.271    0.000   -3.182   -0.254
\`\`\`

The standardised indirect effect was −0.10, which is two fifths of the total.`,
    ),
    g4 = drawn("path", lav, {
      title: "Belonging carried 40% of the link between money worries and marks",
      strong: ["Belonging"],
      rowIs: "path",
      rowsAre: "paths",
    });
  keep("lavaan", g4);

  /* 5. PROCESS, left beside the write-up as text */
  const proc = await readAll([
      file(
        "output.txt",
        `Run MATRIX procedure:

***************** PROCESS Procedure for SPSS Version 4.2 *****************
Model  : 4
    Y  : recall
    X  : music
    M  : focus

Sample
Size:  96

**************************************************************************
OUTCOME VARIABLE:
 focus

Model Summary
          R       R-sq        MSE          F        df1        df2          p
      .4310      .1858     1.2010    21.4500     1.0000    94.0000      .0000

Model
              coeff         se          t          p       LLCI       ULCI
constant     5.1020      .3010    16.9500      .0000     4.5040     5.7000
music        -.5120      .1105    -4.6335      .0000     -.7314     -.2926

**************************************************************************
OUTCOME VARIABLE:
 recall

Model
              coeff         se          t          p       LLCI       ULCI
constant     3.2200      .6100     5.2787      .0000     2.0090     4.4310
music        -.1080      .1190     -.9076      .3664     -.3443      .1283
focus         .6240      .0980     6.3673      .0000      .4294      .8186

****************** DIRECT AND INDIRECT EFFECTS OF X ON Y *****************

Direct effect of X on Y
     Effect         se          t          p       LLCI       ULCI
     -.1080      .1190     -.9076      .3664     -.3443      .1283

Indirect effect(s) of X on Y:
           Effect     BootSE   BootLLCI   BootULCI
focus      -.3195      .0820     -.4900     -.1690

Level of confidence for all confidence intervals in output:
  95.0000
`,
      ),
      csv("scores.csv", [["id", "group"], ...Array.from({ length: 20 }, (_, i) => [i + 1, i % 2 ? "Music" : "Quiet"])]),
      file("report.md", "# Loud music and recall\n\n96 students took part. Louder music hurt recall through focus."),
    ]),
    g5 = drawn("path", proc, { title: "Music hurt recall through focus, with little left over", strong: ["Focus"], rowIs: "path", rowsAre: "paths" });
  keep("process", g5, { edit: { part: "high", row: 3, to: 0.05 } });

  /* 6. sentences alone, in other words */
  const said = await material(
      "diary.csv",
      [["walker", "weeks"], ...Array.from({ length: 25 }, (_, i) => [i + 1, 4 + (i % 6)])],
      `# Dogs, walking and mood

I wanted to know whether walking explains the link between owning a dog and mood. 150 adults filled in the survey, and all figures are standardised.

Owning a dog was linked to more walking (β = 0.44, 95% CI 0.31 to 0.57). Walking was linked to mood (β = 0.29, 95% CI 0.15 to 0.43). The effect of owning a dog on mood through walking was 0.13 (95% CI 0.06 to 0.21). The direct effect of owning a dog on mood was 0.02 (95% CI −0.13 to 0.17), so it could be zero.`,
    ),
    g6 = drawn("path", said, { title: "Owning a dog lifts mood through walking", strong: ["Walking"], rowIs: "path", rowsAre: "paths" });
  keep("dogs", g6, { edit: { part: "low", row: 3, to: -0.05 } });

  /* 7. one after another: two boxes between */
  const serial = await material(
      "paths.csv",
      [
        ["From", "To", "Std. estimate", "95% CI"],
        ["Sunlight", "Outdoor play", 0.51, "[0.40, 0.62]"],
        ["Outdoor play", "Sleep length", 0.38, "[0.26, 0.50]"],
        ["Sleep length", "Reading score", 0.27, "[0.15, 0.39]"],
        ["Sunlight", "Reading score", 0.06, "[-0.07, 0.19]"],
      ],
      "# Light, play and reading\n\nA serial mediation: sunlight, then outdoor play, then sleep, then reading, in 230 pupils. The indirect effect Sunlight → Outdoor play → Sleep length → Reading score was 0.05 (95% CI 0.02 to 0.09).",
    ),
    g7 = drawn("path", serial, {
      title: "Light helps reading by way of play and sleep",
      strong: ["Outdoor play", "Sleep length"],
      rowIs: "path",
      rowsAre: "paths",
    });
  keep("serial", g7, { edit: { part: "low", row: 4, to: -0.02 } });

  /* 8. two ways through, side by side */
  const two = await material(
      "model.csv",
      [
        ["predictor", "outcome", "beta", "p"],
        ["Flexible hours", "Stress", -0.33, 0.001],
        ["Flexible hours", "Family time", 0.46, 0.0001],
        ["Stress", "Job satisfaction", -0.39, 0.0001],
        ["Family time", "Job satisfaction", 0.18, 0.02],
        ["Flexible hours", "Job satisfaction", 0.09, 0.21],
      ],
      "# Flexible hours\n\nA path model of 305 office workers, standardised. The indirect effect of flexible hours on job satisfaction through stress was 0.13 and through family time was 0.08.",
    ),
    g8 = drawn("path", two, {
      title: "More of the link with job satisfaction runs through stress than family time",
      strong: ["Stress"],
      rowIs: "path",
      rowsAre: "paths",
    });
  keep("flexible", g8, { edit: { part: "est", row: 5, to: 0.02 } });

  /* 9. a whole model of nine boxes */
  const sem = await material(
      "sem.csv",
      [
        ["Predictor", "Outcome", "Std. β", "p"],
        ["Parents' reading", "Books at home", 0.52, "<.001"],
        ["Parents' reading", "Library visits", 0.31, "<.001"],
        ["Books at home", "Reading for fun", 0.36, "<.001"],
        ["Library visits", "Reading for fun", 0.28, ".002"],
        ["Teacher support", "Confidence", 0.41, "<.001"],
        ["Reading for fun", "Vocabulary", 0.47, "<.001"],
        ["Confidence", "Vocabulary", 0.12, ".09"],
        ["Vocabulary", "Exam mark", 0.55, "<.001"],
        ["Confidence", "Exam mark", 0.22, ".004"],
        ["Screen time", "Reading for fun", -0.24, ".003"],
      ],
      "# What leads to a good English mark\n\nStructural equation model, 412 pupils. All paths are standardised.",
    ),
    g9 = drawn("path", sem, {
      title: "Vocabulary has the strongest link with the exam mark, at 0.55",
      strong: ["Vocabulary"],
      rowIs: "path",
      rowsAre: "paths",
    });
  keep("reading", g9);

  /* ---------------- amounts that go from one box to the next ---------------- */

  /* 10. a food web */
  const web = await material(
      "web.csv",
      [
        ["Eaten", "Eaten by", "Energy (kJ/m2/yr)"],
        ["Algae", "Limpets", 940],
        ["Algae", "Mussels", 1310],
        ["Plankton", "Mussels", 860],
        ["Limpets", "Crabs", 88],
        ["Mussels", "Crabs", 146],
        ["Mussels", "Dog whelks", 71],
        ["Crabs", "Gulls", 21],
        ["Dog whelks", "Gulls", 7],
      ],
      "# Energy on a rocky shore\n\nI estimated how much energy passes from each species to the next.",
    ),
    g10 = drawn("path", web, { title: "Only 28 kJ reaches the gulls, from 3,110 at the bottom", strong: ["Gulls"], rowIs: "link", rowsAre: "links" });
  keep("shore", g10);

  /* 11. heat through a house */
  const house = await readAll([
      file(
        "heat.csv",
        `Heat balance for a terrace\nkWh a year,,\nfrom,to,kWh\nGas boiler,Rooms,9800\nSun,Rooms,1900\nPeople,Rooms,1100\nRooms,Walls,4700\nRooms,Windows,2600\nRooms,Roof,2300\nRooms,Draughts,3200\n`,
      ),
      file("report.md", "# Where the heat goes\n\nHeat comes in on the left and leaves on the right."),
    ]),
    g11 = drawn("path", house, { title: "The walls lose the most heat, 4,700 kWh a year", strong: ["Walls"], rowIs: "flow", rowsAre: "flows" });
  keep("house", g11);

  /* 12. a charity's money */
  const money = await material(
      "money.csv",
      [
        ["Source", "Destination", "Amount (£)"],
        ["Donations", "Charity", 41200],
        ["Grants", "Charity", 28500],
        ["Shop", "Charity", 12300],
        ["Charity", "Food parcels", 46800],
        ["Charity", "Advice", 21100],
        ["Charity", "Running costs", 14100],
      ],
      "# Where the money went\n\nOne year of a food bank's accounts.",
    ),
    g12 = drawn("path", money, {
      title: "Food parcels took £46,800, more than half of the money",
      strong: ["Food parcels"],
      rowIs: "payment",
      rowsAre: "payments",
    });
  keep("charity", g12);

  /* 13. nitrogen on a farm, longer names and a step missed out */
  const farm = await material(
      "nitrogen.csv",
      [
        ["from", "to", "kg N per ha"],
        ["Fertiliser", "Soil", 140],
        ["Manure", "Soil", 60],
        ["Soil", "Grass", 128],
        ["Grass", "Cows", 97],
        ["Cows", "Milk and meat", 24],
        ["Cows", "Manure store", 58],
        ["Soil", "Lost to rivers", 46],
        ["Soil", "Lost to air", 21],
      ],
      "# Nitrogen on one dairy farm\n\nEach figure is a year's flow.",
    ),
    g13 = drawn("path", farm, {
      title: "Milk and meat hold 24 kg of the 200 kg of nitrogen put on the soil",
      strong: ["Milk and meat"],
      rowIs: "flow",
      rowsAre: "flows",
    });
  keep("nitrogen", g13);

  /* ---------------- decision trees ---------------- */

  /* 14. rpart's own printing, beside the customers it was grown on */
  const churn = await readAll([
      csv("customers.csv", [["id", "plan"], ...Array.from({ length: 30 }, (_, i) => [i + 1, i % 2 ? "Monthly" : "Yearly"])]),
      file(
        "tree.txt",
        `n= 1200

node), split, n, loss, yval, (yprob)
      * denotes terminal node

1) root 1200 318 Stayed (0.7350000 0.2650000)
  2) plan=Yearly 560 44 Stayed (0.9214286 0.0785714) *
  3) plan=Monthly 640 274 Stayed (0.5718750 0.4281250)
    6) months>=12 270 62 Stayed (0.7703704 0.2296296) *
    7) months< 12 370 158 Left (0.4270270 0.5729730)
     14) calls< 2 180 66 Stayed (0.6333333 0.3666667) *
     15) calls>=2 190 44 Left (0.2315789 0.7684211) *
`,
      ),
      file("report.md", "# Who leaves a phone network\n\nI grew a decision tree on 1,200 customers."),
    ]),
    g14 = drawn("path", churn, {
      title: "77% of new monthly customers who rang twice or more left",
      strong: ["2 or more"],
      rowIs: "customer",
      rowsAre: "customers",
    });
  keep("churn", g14);

  /* 15. scikit-learn's export_text */
  const loans = await material(
      "loans.csv",
      [["id", "age"], ...Array.from({ length: 30 }, (_, i) => [i + 1, 20 + i])],
      `# Which loans go bad

A decision tree on 800 loans.

\`\`\`
|--- debt_ratio <= 0.45
|   |--- late_payments <= 1.50
|   |   |--- weights: [410.00, 14.00] class: repaid
|   |--- late_payments >  1.50
|   |   |--- weights: [96.00, 30.00] class: repaid
|--- debt_ratio >  0.45
|   |--- income <= 28.00
|   |   |--- weights: [38.00, 92.00] class: defaulted
|   |--- income >  28.00
|   |   |--- weights: [84.00, 36.00] class: repaid
\`\`\``,
    ),
    g15 = drawn("path", loans, {
      title: "High debt on a low income is where 71% of loans go bad",
      strong: ["Up to 28"],
      rowIs: "loan",
      rowsAre: "loans",
    });
  keep("loans", g15);

  /* 16. a row for each rule in the write-up */
  const triage = await material(
      "visits.csv",
      [["id", "day"], ...Array.from({ length: 30 }, (_, i) => [i + 1, i % 7])],
      `# Who is admitted

| Rule | Patients | Admitted |
|---|---|---|
| age >= 70 and fever = yes | 140 | 98 |
| age >= 70 and fever = no | 210 | 63 |
| age < 70 and breathless = yes | 160 | 72 |
| age < 70 and breathless = no | 690 | 41 |`,
    ),
    g16 = drawn("path", triage, {
      title: "Seven in ten patients over 70 with a fever were admitted",
      strong: ["Fever"],
      rowIs: "patient",
      rowsAre: "patients",
    });
  keep("triage", g16);

  /* 17. nodes and what they hang from, shares and not counts */
  const seeds = await material(
      "tree.csv",
      [
        ["node", "parent", "split", "n", "% germinated"],
        [1, "", "all seeds", 480, 61],
        [2, 1, "soaked = yes", 240, 82],
        [3, 1, "soaked = no", 240, 40],
        [4, 2, "temp >= 18", 150, 92],
        [5, 2, "temp < 18", 90, 65.6],
        [6, 3, "temp >= 18", 130, 55.4],
        [7, 3, "temp < 18", 110, 21.8],
      ],
      "# What makes a seed grow\n\nA classification tree on 480 seeds.",
    ),
    g17 = drawn("path", seeds, {
      title: "Soaked and kept at 18 degrees or more, 92% of seeds germinated",
      strong: ["18 or more"],
      rowIs: "seed",
      rowsAre: "seeds",
    });
  keep("seeds", g17);

  /* 18. a column for each question, blank where nothing more was asked */
  const gym = await material(
      "gym.csv",
      [
        ["Joined in", "Visits a week", "Has a trainer", "Members", "Quit"],
        ["January", "Under 1", "", 210, 151],
        ["January", "1 or more", "No", 160, 61],
        ["January", "1 or more", "Yes", 90, 14],
        ["Other months", "", "", 340, 58],
      ],
      "# Who quits the gym\n\nThe decision tree splits first on when people joined.",
    ),
    g18 = drawn("path", gym, {
      title: "72% of January joiners who came less than once a week quit",
      strong: ["Under 1"],
      rowIs: "member",
      rowsAre: "members",
    });
  keep("gym", g18);

  /* 19. choices, chances and money */
  const stall = await material(
      "choices.csv",
      [
        ["Option", "Weather", "Probability", "Profit (£)"],
        ["Ice cream van", "Hot", 0.3, 4200],
        ["Ice cream van", "Mild", 0.5, 900],
        ["Ice cream van", "Wet", 0.2, -1500],
        ["Coffee cart", "Hot", 0.3, 800],
        ["Coffee cart", "Mild", 0.5, 1700],
        ["Coffee cart", "Wet", 0.2, 1900],
        ["Stay at home", "Any", 1, 0],
      ],
      "# Which stall to take to the fair\n\nA decision tree with three choices.",
    ),
    g19 = drawn("path", stall, {
      title: "The coffee cart is the best choice, worth £1,470 on average",
      strong: ["Coffee cart"],
      rowIs: "outcome",
      rowsAre: "outcomes",
    });
  keep("stall", g19);

  /* ---------------- what must not be offered ---------------- */

  const none = async (name: string, m: ReturnType<typeof material> | ReturnType<typeof readAll>): Promise<void> => {
    const q = await m,
      got = q.tables.flatMap((t) => formOf("path")!.offers(t, q));
    is(`near miss: ${name}`, !got.length, got.map((o) => o.says).join(" | "));
  };
  const people: Rows = [["id", "phone", "sleep"], ...Array.from({ length: 30 }, (_, i) => [i + 1, (i * 7) % 11, (i * 5) % 9])];
  await none(
    "answers with no arrows given",
    material("answers.csv", people, "# Phones and sleep\n\nI asked 30 people about phones and sleep. People who used phones more slept worse."),
  );
  await none(
    "one regression, one outcome",
    material(
      "a.csv",
      people,
      "# What predicts sleep\n\n| Predictor | B | SE | p |\n|---|---|---|---|\n| Phone use | -0.31 | 0.08 | <.001 |\n| Age | 0.04 | 0.02 | .06 |\n| Caffeine | -0.22 | 0.07 | .002 |\n\nPhone use predicted worse sleep through the week.",
    ),
  );
  await none(
    "a list of correlations",
    material("a.csv", people, "# Correlations\n\nPhone use was correlated with sleep (r = −0.41), and age was correlated with sleep (r = 0.12)."),
  );
  await none(
    "a grid of correlations",
    material(
      "a.csv",
      people,
      "# Correlations\n\n| | Phone use | Sleep | Mood |\n|---|---|---|---|\n| Phone use | 1 | −0.41 | −0.30 |\n| Sleep | −0.41 | 1 | 0.52 |\n| Mood | −0.30 | 0.52 | 1 |\n\nWe talked it through.",
    ),
  );
  await none(
    "trips between towns, both ways",
    material(
      "trips.csv",
      [
        ["From", "To", "Trips"],
        ["Leeds", "York", 210],
        ["York", "Leeds", 190],
        ["Leeds", "Hull", 80],
        ["Hull", "York", 44],
        ["York", "Hull", 51],
      ],
      "# Trips\n\nCommuting between three cities.",
    ),
  );
  await none(
    "only from one side to the other",
    material(
      "moves.csv",
      [
        ["Source", "Target", "Tonnes"],
        ["Wheat", "Bread", 40],
        ["Wheat", "Feed", 60],
        ["Oats", "Feed", 35],
        ["Oats", "Porridge", 12],
        ["Barley", "Beer", 22],
      ],
      "# Grain\n\nWhat grain becomes.",
    ),
  );
  await none(
    "distances between places",
    material(
      "road.csv",
      [
        ["From junction", "To junction", "Metres"],
        ["A", "B", 210],
        ["B", "C", 90],
        ["A", "C", 160],
        ["C", "D", 120],
      ],
      "# Streets\n\nHow far apart the junctions are.",
    ),
  );
  await none(
    "before and after, in sentences",
    material(
      "a.csv",
      people,
      "# A walk a day\n\nWalking went from 4.2 to 6.8 km. Mood rose from 5.1 to 6.4, and sleep improved by 0.6 hours. We put the group through six weeks of training.",
    ),
  );
  await none(
    "a circle of causes",
    material(
      "loop.csv",
      [
        ["Predictor", "Outcome", "beta"],
        ["Stress", "Sleep", -0.4],
        ["Sleep", "Mood", 0.5],
        ["Mood", "Stress", -0.3],
      ],
      "# Round and round\n\nPath model.",
    ),
  );
  await none(
    "a list of friends",
    material(
      "f.csv",
      [
        ["From", "To"],
        ["Ann", "Bea"],
        ["Bea", "Cal"],
        ["Cal", "Dee"],
        ["Ann", "Dee"],
      ],
      "# Friends",
    ),
  );

  await none(
    "a grouped summary, every question asked of everybody",
    material(
      "s.csv",
      [
        ["Sex", "Age group", "Patients", "Admitted"],
        ["Men", "Under 40", 120, 14],
        ["Men", "40 or more", 180, 51],
        ["Women", "Under 40", 130, 12],
        ["Women", "40 or more", 170, 38],
      ],
      "# Admissions\n\nBy sex and age.",
    ),
  );
  await none(
    "chances that don't add up",
    material(
      "c.csv",
      [
        ["Option", "Outcome", "Probability", "Profit (£)"],
        ["A", "Good", 0.3, 400],
        ["A", "Bad", 0.3, -20],
        ["B", "Good", 0.5, 300],
        ["B", "Bad", 0.5, 10],
      ],
      "# Two choices\n\nWhich is better.",
    ),
  );
  await none(
    "a family tree",
    material(
      "t.csv",
      [
        ["Node", "Parent", "Label", "Born"],
        [1, "", "Ada", 1901],
        [2, 1, "Ben", 1925],
        [3, 1, "Cis", 1928],
        [4, 2, "Dot", 1950],
        [5, 2, "Eve", 1953],
      ],
      "# My family\n\nWho came from whom.",
    ),
  );

  /* ---------------- titles ---------------- */

  const fits = (name: string, m: Awaited<ReturnType<typeof readAll>>, title: string, ok: boolean): void => {
    const g = drawn("path", m, { title, strong: [], rowIs: "path", rowsAre: "paths" }),
      got = !!g && T(g) === title;
    is(`title ${ok ? "holds" : "is refused"}: ${title}`, got === ok, g ? T(g) : "not drawn");
  };
  if (!only) {
    for (const t of [
      "Mentoring is linked to sales through confidence, at 0.15",
      "Confidence explains 42% of the link between mentoring and sales",
      "58% of the link between mentoring and sales is direct",
      "The link through confidence is somewhere from 0.09 to 0.22",
      "The strongest link is from mentoring to confidence, at 0.42",
      "More than half of the link from mentoring to sales is direct",
    ])
      fits("mentor", mentor, t, true);
    for (const t of [
      "Most of the link between mentoring and sales runs through confidence",
      "Confidence explains 60% of the link between mentoring and sales",
      "Mentoring is linked to sales through confidence, at 0.25",
      "Confidence doesn't explain the link between mentoring and sales",
    ])
      fits("mentor", mentor, t, false);
    for (const t of [
      "Crabs pass 21 kJ on to the gulls",
      "Gulls get 28 kJ, and 21 of it comes from crabs",
      "Mussels are the crabs' biggest meal, at 146 kJ",
      "Mussels take in 2,170 kJ and pass on 217",
      "Only 10% of what mussels take in is passed on",
      "75% of what reaches the gulls comes from crabs",
    ])
      fits("shore", web, t, true);
    for (const t of ["Gulls get 48 kJ", "Limpets are the crabs' biggest meal", "Only 20% of what mussels take in is passed on"])
      fits("shore", web, t, false);
    for (const t of [
      "26% of 1,200 customers left",
      "146 of the 190 who rang twice or more in their first year left",
      "Customers on a yearly plan are the least likely to leave, at 8%",
      "Monthly customers make up 86% of those who left",
      "Of new monthly customers, 57% left",
      "Leaving was 10 times as likely in the worst group as in the best",
    ])
      fits("churn", churn, t, true);
    for (const t of ["40% of 1,200 customers left", "Customers on a yearly plan are the most likely to leave", "9 in 10 monthly customers left"])
      fits("churn", churn, t, false);
    for (const t of [
      "The ice cream van would make £1,410 on average",
      "The coffee cart beats the van by £60 on average",
      "A hot day with the van is worth £4,200",
    ])
      fits("stall", stall, t, true);
    for (const t of ["The ice cream van is the best choice", "The coffee cart is worth £2,470 on average"]) fits("stall", stall, t, false);
  }
});
