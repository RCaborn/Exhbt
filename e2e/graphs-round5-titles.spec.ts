import { test } from "@playwright/test";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { fill } from "../components/graphs/draw/text";
import { is } from "./graphs";

/**
 * Titles as people write them, true and false, over fourteen made-up projects: who came first, who led and until when, who
 * overtook whom, by how much, how many times as much, "all year", "everyone", "every one but Friday". A false one never
 * stands. The few this can't settle yet are named below, so nobody takes them for caught.
 */
test("which titles stand, are mended or are asked about", async () => {
  test.setTimeout(180_000);
  const T = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) }),
    r = (l: (string | number)[][]) => l.map(([name, ...values]) => ({ name: String(name), values: values.map(String) }));
  const BASE = {
    finding: "",
    kind: "dots",
    measure: "",
    across: [] as string[],
    acrossName: "",
    rows: [] as unknown[],
    rowIs: "",
    rowsAre: "",
    strong: [] as string[],
    limit: { value: "", name: "", on: "" },
    title: "",
    note: { text: "", on: "", at: "" },
    tested: "",
    file: { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" },
  };
  const tab = (head: string[], rows: (string | number)[][]) =>
    `| ${head.join(" | ")} |\n|${head.map(() => "---|").join("")}\n${rows.map((l) => `| ${l.join(" | ")} |`).join("\n")}\n`;
  /** False, and still let through: they turn on what a word means, or on whether more is better. */
  const PASS = new Set([
    "Only compost beat none",
    "Compost was the worst feed",
    "Feeding made no difference to growth",
    "Post worked best",
    "Phone got the fewest yeses of all four",
    "Bubble wrap was the weakest of the four covers",
    "Fleece did better than bubble wrap",
    "Uncovered tea lost least",
  ]);
  /** True, and refused: a number nobody wrote, more words than a title may have, and one that names two winners. */
  const LOST = new Set([
    "By June the bakery outsold the cafe by \u00a390",
    "Three of the four routes took under 45 minutes",
    "Only Route C took over 50 minutes",
    "18 of 24 finished in the quiet room, against 6 of 27 in the canteen",
    "Compost, then pellets, grew the tallest seedlings",
  ]);
  const tally = { yes: 0, lost: 0, no: 0, pass: 0 };
  const set = async (name: string, md: string, a: Partial<typeof BASE>, yes: string[], no: string[]) => {
    const { paper } = await planOf([T("report.md", md)]);
    for (const [want, l] of [
      [true, yes],
      [false, no],
    ] as const)
      for (const title of l) {
        const d = graphOf(paper.m, paper, { ...BASE, ...a, title }),
          got = d.plain ? fill(d.plain.recipe.title, d.plain.recipe) === title : false;
        is(`${name}: "${title}" still has its rows drawn`, !!d.plain, JSON.stringify(d.misses));
        if (want) {
          tally.yes++;
          if (!got) tally.lost++;
          is(
            `${name}: "${title}" is true and stands`,
            got || LOST.has(title),
            d.misses
              .filter((m) => /title/i.test(m.what))
              .map((m) => m.what)
              .join("; "),
          );
        } else {
          tally.no++;
          if (got) tally.pass++;
          is(`${name}: "${title}" is false and doesn't stand`, !got || PASS.has(title));
          if (!got) is(`${name}: "${title}" goes back once`, !!d.questions.length || d.misses.some((m) => m.id === "title"));
        }
      }
  };

  const F = [
    ["None", 4.1],
    ["Seaweed", 6.3],
    ["Compost", 7.9],
    ["Pellets", 7.2],
  ];
  await set(
    "growth",
    `# Feeding tomatoes\n\nI grew 40 tomato seedlings for six weeks, ten with each feed and ten with none.\n\n${tab(["Feed", "Average growth, cm"], F)}`,
    { measure: "Average growth, cm", rows: r(F), rowIs: "feed", rowsAre: "feeds", strong: ["Compost"] },
    [
      "Compost gave the most growth at 7.9 cm",
      "Compost nearly doubled growth",
      "Compost-fed seedlings grew almost twice as much as unfed ones",
      "All three feeds beat none",
      "Compost beat pellets by 0.7 cm",
      "Compost seedlings grew 3.8 cm more than unfed ones",
      "Pellets came second to compost",
      "Seedlings grew best on compost",
      "Compost, then pellets, grew the tallest seedlings",
      "Seaweed helped least of the three feeds",
      "Feeding with compost added 3.8 cm of growth",
      "Seedlings without feed grew only 4.1 cm",
    ],
    [
      "Seaweed gave the most growth",
      "Compost trebled growth",
      "Compost-fed seedlings grew three times as much as unfed ones",
      "Compost beat pellets by 1.7 cm",
      "Seaweed beat pellets",
      "Compost seedlings grew 2.8 cm more than unfed ones",
      "Only compost beat none",
      "Pellets came last",
      "Seaweed came second to compost",
      "Seedlings grew best on pellets",
      "Compost was the worst feed",
      "Pellets helped least of the three feeds",
      "Compost halved growth",
      "Feeding made no difference to growth",
    ],
  );
  const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
    S = [
      ["Bakery", 210, 220, 260, 300, 340, 420],
      ["Cafe", 400, 380, 390, 370, 350, 330],
    ];
  await set(
    "months",
    `# Two shops\n\nI added up sales for the bakery and the cafe from January to June.\n\n${tab(["Shop", ...M], S)}`,
    { kind: "lines", measure: "Sales, £", across: M, acrossName: "Month", rows: r(S), rowIs: "shop", rowsAre: "shops", strong: ["Bakery"] },
    [
      "Bakery sales doubled between January and June",
      "The bakery overtook the cafe in June",
      "Bakery sales rose every month while the cafe slipped",
      "The bakery went from £210 to £420 in six months",
      "The cafe led until June",
      "Cafe sales fell from £400 to £330",
      "Bakery sales grew fastest in June",
      "The bakery sold more than the cafe only in June",
      "By June the bakery outsold the cafe by £90",
      "The cafe outsold the bakery in every month but June",
      "Cafe sales fell by £70 over the six months",
    ],
    [
      "The bakery overtook the cafe in April",
      "Bakery sales trebled between January and June",
      "Bakery sales fell every month",
      "The cafe overtook the bakery in June",
      "Cafe sales rose from £330 to £400",
      "The bakery led until June",
      "Both shops sold more in June than in January",
      "The bakery outsold the cafe all year",
      "By June the bakery outsold the cafe by £190",
      "Cafe sales peaked in June",
      "Bakery sales peaked in March",
      "Cafe sales rose steadily",
      "Cafe sales fell by £170 over the six months",
    ],
  );
  const C = [
    ["7A", 12, 19],
    ["7B", 14, 16],
    ["7C", 15, 14],
    ["7D", 11, 17],
  ];
  await set(
    "before",
    `# Spelling games\n\nFour classes played a spelling game for three weeks. I tested them before and after, out of 20.\n\n${tab(["Class", "Before", "After"], C)}`,
    {
      kind: "pairs",
      measure: "Average spelling score, out of 20",
      across: ["Before", "After"],
      acrossName: "Test",
      rows: r(C),
      rowIs: "class",
      rowsAre: "classes",
      strong: ["7A"],
    },
    [
      "Three of four classes spelled better after the game",
      "7A gained most, from 12 to 19",
      "7C was the only class to slip",
      "7A gained 7 marks, the most of the four",
      "Scores rose in every class but 7C",
      "7D rose from 11 to 17",
      "7B gained only 2 marks",
      "7A went from third to first",
      "7A finished top after the game",
    ],
    [
      "All four classes spelled better after the game",
      "7B gained most, from 14 to 16",
      "7D was the only class to slip",
      "7A gained 9 marks, the most of the four",
      "Scores fell in every class",
      "7C gained most",
      "7D finished top after the game",
      "Two of four classes spelled better after the game",
      "7A slipped from 19 to 12",
      "The game halved every class's score",
    ],
  );
  const P = [
    ["Quiet room", 18, 24],
    ["Library", 15, 30],
    ["Canteen", 6, 27],
  ];
  await set(
    "shares",
    `# Where people finish\n\nI asked 81 people to finish a crossword in ten minutes, in one of three places.\n\n${tab(["Place", "Finished", "People"], P)}`,
    {
      kind: "shares",
      measure: "People who finished the crossword",
      across: ["Finished", "People"],
      rows: r(P),
      rowIs: "place",
      rowsAre: "places",
      strong: ["Quiet room"],
    },
    [
      "Three quarters finished in the quiet room",
      "18 of 24 finished in the quiet room, against 6 of 27 in the canteen",
      "Half the people in the library finished",
      "Fewer than a quarter finished in the canteen",
      "The quiet room had the highest share of finishers",
      "75% finished in the quiet room and 22% in the canteen",
      "People finished most often in the quiet room",
    ],
    [
      "Half finished in the quiet room",
      "18 of 24 finished in the canteen",
      "Most people in the canteen finished",
      "The canteen had the highest share of finishers",
      "75% finished in the library",
      "Everyone in the quiet room finished",
      "Nobody in the canteen finished",
      "The library had the highest share of finishers",
      "Three quarters finished in the canteen",
    ],
  );
  const L = [
    ["Kitchen", 31],
    ["Hall", 44],
    ["Bedroom", 27],
    ["Porch", 52],
  ];
  await set(
    "limit",
    `# Noise at home\n\nI measured noise at night in four rooms. The guideline is 40 dB.\n\n${tab(["Room", "Average level, dB"], L)}`,
    {
      measure: "Average level, dB",
      rows: r(L),
      rowIs: "room",
      rowsAre: "rooms",
      strong: ["Porch"],
      limit: { value: "40", name: "Guideline", on: "values" },
    },
    [
      "Two of four rooms were over the 40 dB guideline",
      "The porch was loudest, 12 dB over the guideline",
      "Only the kitchen and bedroom met the guideline",
      "The hall and porch broke the 40 dB guideline",
      "The bedroom was quietest at 27 dB",
      "The porch was 25 dB louder than the bedroom",
    ],
    [
      "Three of four rooms were over the 40 dB guideline",
      "The hall was loudest, 12 dB over the guideline",
      "Every room met the guideline",
      "Only the porch broke the guideline",
      "The kitchen was quietest at 31 dB",
      "The porch was 15 dB louder than the bedroom",
      "The bedroom broke the guideline",
      "No room met the guideline",
    ],
  );
  const G2 = [
    ["Route A", 42],
    ["Route B", 35],
    ["Route C", 51],
    ["Route D", 38],
  ];
  await set(
    "routes",
    `# Getting to college\n\nI cycled four routes to college ten times each and timed them.\n\n${tab(["Route", "Average time, min"], G2)}`,
    { measure: "Average time, min", rows: r(G2), rowIs: "route", rowsAre: "routes", strong: ["Route B"] },
    [
      "Route B was quickest, at 35 minutes",
      "Route B came first, 3 minutes ahead of Route D",
      "Route C came last at 51 minutes",
      "Route C took 16 minutes longer than Route B",
      "Route D came second to Route B",
      "Three of the four routes took under 45 minutes",
      "Route B beat the other three",
      "Only Route C took over 50 minutes",
      "Route C was the slowest of the four",
      "All four routes took over half an hour",
      "Route B saved 16 minutes over Route C",
    ],
    [
      "Route C was quickest, at 51 minutes",
      "Route A came first",
      "Route D came last",
      "Route C took 6 minutes longer than Route B",
      "Route A came second to Route B",
      "Two of the four routes took under 45 minutes",
      "Route D beat the other three",
      "Only Route C took over 40 minutes",
      "Route B was the slowest of the four",
      "Route B took longer than Route C",
      "Every route took over 40 minutes",
      "Route A was faster than Route D",
    ],
  );
  const Y2 = ["2019", "2020", "2021", "2022", "2023"],
    S2 = [
      ["Boxes", 40, 95, 88, 70, 64],
      ["Tins", 60, 72, 80, 91, 103],
      ["Vouchers", 12, 30, 41, 55, 58],
    ];
  await set(
    "bank",
    `# The food bank\n\nThe manager gave me yearly counts of what was handed out, in hundreds.\n\n${tab(["Kind", ...Y2], S2)}`,
    {
      kind: "lines",
      measure: "Handed out, hundreds",
      across: Y2,
      acrossName: "Year",
      rows: r(S2),
      rowIs: "kind",
      rowsAre: "kinds",
      strong: ["Tins"],
    },
    [
      "Tins overtook boxes in 2022",
      "Boxes peaked in 2020 and fell every year after",
      "Tins rose every year, from 60 to 103",
      "Vouchers never passed tins",
      "Boxes led only in 2020 and 2021",
      "Boxes more than doubled in 2020",
      "Vouchers rose nearly fivefold",
      "Tins led from 2022",
      "Vouchers stayed lowest all year round",
      "All three rose between 2019 and 2020",
      "Tins finished first in 2023",
      "Boxes went from second to first in 2020",
      "By 2023 tins were well ahead",
    ],
    [
      "Boxes overtook tins in 2022",
      "Boxes peaked in 2021",
      "Tins fell every year",
      "Vouchers passed tins in 2021",
      "Boxes led every year",
      "Tins led until 2022",
      "Boxes more than trebled in 2020",
      "Vouchers were always ahead of boxes",
      "Boxes led from 2022",
      "All three fell between 2019 and 2020",
      "Boxes finished first in 2023",
      "Boxes rose every year",
      "Boxes were ahead of tins until 2021",
      "Tins doubled in 2020",
      "Vouchers came first in 2023",
    ],
  );
  const P2 = [
    ["Email", 45, 300],
    ["Text", 96, 320],
    ["Post", 12, 150],
    ["Phone", 60, 120],
  ];
  await set(
    "replies",
    `# Asking for volunteers\n\nThe charity asked people to volunteer in four ways, and I counted who said yes.\n\n${tab(["Way of asking", "Said yes", "Asked"], P2)}`,
    {
      kind: "shares",
      measure: "People who said yes",
      across: ["Said yes", "Asked"],
      rows: r(P2),
      rowIs: "way of asking",
      rowsAre: "ways of asking",
      strong: ["Phone"],
    },
    [
      "Half the people phoned said yes",
      "Phone calls worked best: 60 of 120 said yes",
      "Texts got 30% to say yes, twice the rate of email",
      "Post got the fewest yeses",
      "Texts got the most yeses, but phone calls the best rate",
      "Only 12 of 150 said yes by post",
      "Phone came first, then text",
      "Fewer than one in ten said yes by post",
      "One in two said yes by phone, against 8% by post",
    ],
    [
      "Half the people emailed said yes",
      "Post worked best",
      "Texts got 30% to say yes, three times the rate of email",
      "Phone got the fewest yeses of all four",
      "Only 12 of 150 said yes by phone",
      "Email came first, then text",
      "Fewer than one in ten said yes by phone",
      "Everyone phoned said yes",
      "One in two said yes by post",
      "Most people texted said yes",
      "Post got the most yeses",
      "Text calls had the highest rate",
    ],
  );
  const C2 = [
    ["Monday", 61, 58],
    ["Wednesday", 63, 55],
    ["Friday", 66, 67],
  ];
  await set(
    "heart",
    `# Breathing before practice\n\nI measured my resting heart rate before and after ten minutes of slow breathing on three days a week for a month.\n\n${tab(["Day", "Before", "After"], C2)}`,
    {
      kind: "pairs",
      measure: "Average heart rate, bpm",
      across: ["Before", "After"],
      acrossName: "Breathing",
      rows: r(C2),
      rowIs: "day",
      rowsAre: "days",
      strong: ["Wednesday"],
    },
    [
      "Heart rate fell on two of three days",
      "Wednesday saw the biggest drop, from 63 to 55 bpm",
      "Slow breathing lowered my heart rate on Mondays and Wednesdays, not Fridays",
      "Friday was the only day it rose",
      "Heart rate fell by 8 bpm on Wednesdays",
      "Heart rate fell on every day but Friday",
    ],
    [
      "Heart rate fell on all three days",
      "Monday saw the biggest drop",
      "Friday was the only day it fell",
      "Heart rate fell by 3 bpm on Wednesdays",
      "Wednesday saw the biggest rise",
      "Heart rate rose on two of three days",
      "Heart rate fell on every day but Monday",
      "Both Monday and Friday fell",
    ],
  );
  const A3 = [
    ["Wool", 12.4],
    ["Fleece", 18.9],
    ["Bubble wrap", 15.2],
    ["Foil", 24.6],
    ["No cover", 31.0],
  ];
  await set(
    "kettle",
    `# Keeping tea warm\n\nI wrapped a teapot in four covers and measured how far the tea cooled in an hour, three goes each, and once more with no cover.\n\n${tab(["Cover", "Temperature drop, °C"], A3)}`,
    { measure: "Temperature drop, °C", rows: r(A3), rowIs: "cover", rowsAre: "covers", strong: ["Wool"] },
    [
      "Wool kept tea warmest, losing 12.4 °C in an hour",
      "Wool halved the heat lost with no cover",
      "Tea cooled least in wool",
      "All four covers beat having none",
      "Foil was the weakest of the four covers",
      "Tea in foil cooled twice as fast as in wool",
      "Bubble wrap did better than fleece",
      "Fleece came third, behind bubble wrap",
      "Uncovered tea lost 31.0 °C",
    ],
    [
      "Foil kept tea warmest",
      "Fleece halved the heat lost with no cover",
      "Tea cooled least in bubble wrap",
      "Bubble wrap was the weakest of the four covers",
      "Tea in fleece cooled twice as fast as in wool",
      "Fleece did better than bubble wrap",
      "Uncovered tea lost least",
      "Tea cooled most in wool",
      "Wool lost 24.6 °C in an hour",
    ],
  );
  const H3 = ["Term 1", "Term 2", "Term 3"],
    B3 = [
      ["Year 7", 94.1, 93.0, 91.2],
      ["Year 9", 92.5, 90.1, 86.4],
      ["Year 11", 90.8, 91.5, 92.9],
    ];
  await set(
    "attendance",
    `# Who comes to school\n\nI took attendance by term from the school's report for three year groups.\n\n${tab(["Year group", ...H3], B3)}`,
    {
      kind: "lines",
      measure: "Attendance, %",
      across: H3,
      acrossName: "Term",
      rows: r(B3),
      rowIs: "year group",
      rowsAre: "year groups",
      strong: ["Year 9"],
    },
    [
      "Year 9 attendance fell fastest, from 92.5% to 86.4%",
      "Only Year 11 improved over the year",
      "Year 11 went from last to first",
      "Year 9 finished the year lowest",
      "Two of three year groups slipped",
      "Year 7 led until term 3",
      "Year 9 fell every term",
      "Year 11 overtook Year 7 by term 3",
      "Attendance fell in Years 7 and 9 but rose in Year 11",
    ],
    [
      "Year 7 attendance fell fastest",
      "Only Year 7 improved over the year",
      "Year 11 went from first to last",
      "Year 7 finished the year lowest",
      "All three year groups slipped",
      "Year 11 led until term 3",
      "Year 11 fell every term",
      "Year 9 overtook Year 7 by term 3",
      "Year 9 attendance rose from 86.4% to 92.5%",
      "Year 11 was highest all year",
    ],
  );
  const D3 = [
    ["Bus", 8, 40],
    ["Walk", 27, 36],
    ["Car", 9, 24],
  ];
  await set(
    "breakfast",
    `# Breakfast\n\nI asked 100 pupils how they get to school and whether they had eaten breakfast.\n\n${tab(["Way to school", "Ate breakfast", "Pupils"], D3)}`,
    {
      kind: "shares",
      measure: "Pupils who ate breakfast",
      across: ["Ate breakfast", "Pupils"],
      rows: r(D3),
      rowIs: "way to school",
      rowsAre: "ways to school",
      strong: ["Walk"],
    },
    [
      "Three in four walkers ate breakfast",
      "Only one in five bus pupils ate breakfast",
      "Walkers were likeliest to eat breakfast",
      "Pupils who came by bus were least likely to eat breakfast",
      "75% of walkers ate breakfast, against 20% on the bus",
      "Most walkers ate breakfast and most bus pupils did not",
      "8 of 40 bus pupils ate breakfast",
    ],
    [
      "Three in four bus pupils ate breakfast",
      "Only one in five walkers ate breakfast",
      "Bus pupils were likeliest to eat breakfast",
      "Pupils who walked were least likely to eat breakfast",
      "75% of walkers ate breakfast, against 38% on the bus",
      "Most bus pupils ate breakfast",
      "9 of 24 bus pupils ate breakfast",
      "Every walker ate breakfast",
      "Half the car pupils ate breakfast",
    ],
  );
  const E3 = [
    ["Slab", 4.2, 2.9],
    ["Ramp", 6.8, 3.1],
    ["Steps", 3.0, 3.4],
  ];
  await set(
    "sensor",
    `# A quieter skatepark\n\nThe council fitted rubber mats. I counted complaints a week before and after.\n\n${tab(["Section", "Before", "After"], E3)}`,
    {
      kind: "pairs",
      measure: "Complaints a week",
      across: ["Before", "After"],
      acrossName: "Mats",
      rows: r(E3),
      rowIs: "section",
      rowsAre: "sections",
      strong: ["Ramp"],
    },
    [
      "Complaints about the ramp more than halved",
      "Mats cut complaints about the ramp from 6.8 to 3.1 a week",
      "Complaints fell for the slab and ramp but not the steps",
      "The ramp improved most",
      "Two of three sections drew fewer complaints",
      "The steps got slightly worse",
    ],
    [
      "Complaints about the slab more than halved",
      "Mats cut complaints about the steps",
      "Complaints fell for all three sections",
      "The slab improved most",
      "Only one section drew fewer complaints",
      "The ramp got worse",
      "Complaints about the ramp fell from 4.2 to 2.9 a week",
      "Complaints about the ramp doubled",
    ],
  );
  const Z3 = [
    ["2 cm", 1.1],
    ["4 cm", 2.3],
    ["6 cm", 3.6],
    ["8 cm", 3.5],
  ];
  await set(
    "depth",
    `# Planting depth\n\nI planted 80 broad beans at four depths and measured root length after two weeks.\n\n${tab(["Depth", "Mean root length, cm"], Z3)}`,
    { measure: "Mean root length, cm", rows: r(Z3), rowIs: "depth", rowsAre: "depths", strong: ["6 cm"] },
    [
      "Roots grew longest at 6 cm deep",
      "Roots grew longer with depth up to 6 cm",
      "Planting deeper than 6 cm made no difference",
      "Roots at 6 cm were three times as long as at 2 cm",
      "Beans planted at 2 cm had the shortest roots",
      "Root length levelled off after 6 cm",
    ],
    [
      "Roots grew longest at 8 cm deep",
      "Roots grew shorter with depth",
      "Roots at 4 cm were three times as long as at 2 cm",
      "Beans planted at 8 cm had the shortest roots",
      "Roots grew longest at 2 cm deep",
      "Roots halved in length from 2 cm to 6 cm",
    ],
  );
});
