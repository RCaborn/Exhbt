/** Named things on two scales as people hand them in: made up, from many subjects, tidy and not. And tables with two columns of numbers that are no such thing. */
type Row = (string | number)[];
export type Case = {
  rows: Row[];
  report: string;
  title: string;
  strong?: string[];
  rowIs?: string;
  rowsAre?: string;
  note?: { text: string; on: string };
};
const N = <T,>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));

export const TABLES: Record<string, Case> = {
  festival: {
    rows: [
      ["ID", "Risk", "Likelihood (1-5)", "Impact (1-5)", "Score", "Owner"],
      ["R1", "Heavy rain floods the field", 4, 4, 16, "Site"],
      ["R2", "Main act pulls out", 2, 5, 10, "Booking"],
      ["R3", "Power fails on the stage", 2, 4, 8, "Tech"],
      ["R4", "Too few stewards turn up", 4, 3, 12, "Crew"],
      ["R5", "Bar runs out of change", 3, 2, 6, "Bar"],
      ["R6", "Neighbours complain of noise", 5, 2, 10, "Council"],
      ["R7", "Crowd crush at the gate", 1, 5, 5, "Safety"],
      ["R8", "Ticket scanners go down", 4, 4, 16, "Tech"],
      ["R9", "Food stall fails its check", 2, 3, 6, "Food"],
      ["R10", "Lost child", 4, 4, 16, "Safety"],
      ["R11", "Litter left on the green", 5, 1, 5, "Crew"],
      ["R12", "Shuttle bus breaks down", 3, 3, 9, "Travel"],
    ],
    report:
      "# Planning a one-day festival\n\nI scored twelve risks for likelihood and impact from 1 to 5 and multiplied the two. Anything scoring 12 or more got a plan of its own.",
    title: "Four risks scored 12 or more, and rain was one",
  },
  kitchen: {
    rows: [
      ["Hazard", "Probability", "Severity"],
      ["Wet floor", "Likely", "Moderate"],
      ["Hot oil", "Possible", "Major"],
      ["Knife left in the sink", "Likely", "Major"],
      ["Gas left on", "Rare", "Catastrophic"],
      ["Heavy pans on a high shelf", "Unlikely", "Moderate"],
      ["Slicer without its guard", "Unlikely", "Major"],
      ["Blocked fire door", "Likely", "Major"],
      ["Paper cuts", "Almost certain", "Insignificant"],
      ["Allergen on a shared board", "Possible", "Catastrophic"],
      ["Tired staff on a double shift", "Almost certain", "Moderate"],
    ],
    report: "# A safer kitchen\n\nI walked the kitchen with the head chef and rated ten hazards.",
    title: "Knives in the sink and a blocked door were likely and serious",
    strong: ["Knife left in the sink", "Blocked fire door"],
    rowIs: "hazard",
    rowsAre: "hazards",
  },
  museum: {
    rows: [
      ["Visitor survey, spring", "", ""],
      ["Averages of 212 answers, 1 (not at all) to 5 (very)", "", ""],
      ["", "", ""],
      ["Attribute", "Importance", "Performance"],
      ["Clear signs", 4.6, 2.9],
      ["Friendly staff", 4.4, 4.5],
      ["Clean toilets", 4.7, 3.1],
      ["Café", 3.2, 3.9],
      ["Gift shop", 2.4, 4.1],
      ["Seats to rest on", 4.2, 2.6],
      ["Things for children", 3.9, 4.2],
      ["Audio guide", 2.8, 3.0],
      ["Opening hours", 3.6, 3.4],
      ["Labels by the objects", 4.3, 4.0],
    ],
    report:
      "# What visitors want from the museum\n\n212 visitors rated ten things for importance and for performance. The lines on my grid are the averages.",
    title: "Signs, toilets and seats matter most and are done badly",
    strong: ["Clear signs", "Clean toilets", "Seats to rest on"],
  },
  bypass: {
    rows: [
      ["Stakeholder", "Power", "Interest"],
      ["County council", 9, 8],
      ["Residents' group", 4, 9],
      ["Bus company", 5, 6],
      ["Highways agency", 10, 4],
      ["Local paper", 3, 7],
      ["Farmers on the route", 6, 9],
      ["Shop owners", 4, 6],
      ["MP", 8, 3],
      ["School parents", 2, 8],
      ["Wildlife trust", 5, 9],
      ["Haulage firms", 3, 3],
    ],
    report: "# Who decides the bypass\n\nI scored eleven stakeholders from 1 to 10 for power and for interest.",
    title: "Two of the eleven stakeholders are powerful and interested",
  },
  bakery: {
    rows: [
      ["Product line", "Relative market share", "Market growth (%)", "Sales (£k)"],
      ["Sourdough", 1.8, 14.2, 210],
      ["White sliced", 2.4, -1.5, 340],
      ["Croissants", 0.7, 11.8, 96],
      ["Birthday cakes", 1.3, 3.1, 120],
      ["Gluten-free loaves", 0.4, 18.6, 41],
      ["Scones", 0.6, 0.4, 38],
      ["Vegan brownies", 0.9, 16.1, 77],
      ["Meat pies", 0.5, -3.2, 52],
    ],
    report: "# Where a bakery should put its money\n\nI placed eight lines by market growth and relative share.",
    title: "Gluten-free loaves grew fastest from a small share",
    strong: ["Gluten-free loaves"],
    rowIs: "line",
    rowsAre: "lines",
  },
  library: {
    rows: [
      ["Idea", "Scale", "Score"],
      ...(
        [
          ["Later opening", 8, 9],
          ["Self-service desk", 7, 6],
          ["New carpet", 5, 2],
          ["Quiet floor", 2, 8],
          ["Longer loans", 1, 7],
          ["Phone chargers", 2, 6],
          ["Film nights", 4, 4],
          ["Move the shelves", 6, 3],
          ["Better search page", 9, 8],
          ["Plants", 1, 3],
        ] as const
      ).flatMap(([n, e, v]): Row[] => [
        [n, "Effort", e],
        [n, "Impact", v],
      ]),
    ],
    report: "# Ten ideas for the library\n\nThe team scored ten ideas out of 10 for effort and for impact.",
    title: "Three ideas give a big gain for little effort",
  },
  answers: {
    rows: [
      ["respondent", "feature", "how_important", "how_satisfied"],
      ...N(24, (r) =>
        (["Battery life", "Weight", "Screen", "Price", "Keyboard", "Camera", "Speakers"] as const).map(
          (f, k): Row => [
            r + 1,
            f,
            Math.max(1, Math.min(7, [6, 4, 6, 6, 5, 3, 3][k]! + ((r * 7 + k * 3) % 3) - 1)),
            Math.max(1, Math.min(7, [3, 5, 6, 3, 5, 5, 4][k]! + ((r * 5 + k) % 3) - 1)),
          ],
        ),
      ).flat(),
    ],
    report: "# Choosing a laptop\n\n24 students rated seven features from 1 to 7 for how important each is and how satisfied they are.",
    title: "Battery life and price are important but disappointing",
    strong: ["Battery life", "Price"],
  },
  charity: {
    rows: [
      ["", "Newsletter", "Phone line", "Drop-in", "Website", "Food parcels", "Training days", "Fundraising run"],
      ["Cost (1-5)", 1, 3, 4, 2, 5, 4, 3],
      ["Benefit (1-5)", 3, 5, 5, 4, 5, 2, 2],
    ],
    report: "# What our charity should keep\n\nTrustees scored seven services for cost and benefit from 1 to 5.",
    title: "The website gives high benefit at a low cost",
    strong: ["Website"],
    rowIs: "service",
    rowsAre: "services",
  },
  bridge: {
    rows: [
      ["Ref", "Risk description", "Likelihood", "Impact", "Likelihood after", "Impact after", "Rating"],
      ...(
        [
          ["Ground softer than surveyed", 4, 5],
          ["Steel arrives late", 3, 4],
          ["Crane out of use", 2, 4],
          ["River floods the works", 3, 5],
          ["Welder off sick", 3, 2],
          ["Design change by client", 4, 3],
          ["Utility pipe struck", 2, 5],
          ["Road closure refused", 2, 3],
          ["Theft from the site", 3, 2],
          ["Concrete fails its test", 2, 4],
          ["Price of steel rises", 4, 4],
          ["Protest at the gate", 1, 2],
          ["Bat roost found", 2, 3],
          ["Diver injured", 1, 5],
          ["Noise complaint", 5, 1],
          ["Barge hits the pier", 1, 5],
          ["Survey drone lost", 2, 1],
          ["Permit runs out", 2, 2],
          ["Bolt batch recalled", 1, 4],
          ["Site hut catches fire", 1, 4],
        ] as const
      ).map(
        ([n, l, i], k): Row => [
          `B${String(k + 1).padStart(2, "0")}`,
          n,
          l,
          i,
          Math.max(1, l - 1),
          i,
          l * i >= 15 ? "High" : l * i >= 6 ? "Medium" : "Low",
        ],
      ),
    ],
    report:
      "# Keeping a footbridge on time\n\nThe register holds 20 risks. Each was scored 1 to 5 for likelihood and impact, before and after controls.",
    title: "Three of the 20 risks are high",
  },
  flood: {
    rows: [
      ["Threat", "Chance in a year (%)", "Loss (£)"],
      ["Burst pipe in the archive", 12, 18000],
      ["River over the wall", 2, 95000],
      ["Roof leak in heavy rain", 22, 6500],
      ["Fire in the wiring", 1.5, 120000],
      ["Theft of a small object", 6, 4200],
      ["Damp in the store", 30, 9000],
      ["Moth in the textiles", 18, 14500],
      ["Power cut over a weekend", 25, 1200],
    ],
    report: "# What could harm a small archive\n\nI asked three archives how often each thing happens and what it cost.",
    title: "Fire and the river are serious but unlikely",
    rowIs: "threat",
    rowsAre: "threats",
  },
  hospital: {
    rows: [
      ["Hazard", "Likelihood", "Impact"],
      ...(
        [
          ["Patient falls out of bed at night on a side ward", "High", "High"],
          ["Wrong dose copied from an old drug chart", "Medium", "High"],
          ["Visitor slips on a freshly mopped corridor", "High", "Medium"],
          ["Lift out of order during visiting hours", "Low", "Medium"],
          ["Alarm not heard behind a closed door", "Medium", "High"],
          ["Notes left on a trolley in a public area", "High", "Low"],
          ["Late meal trays for people with diabetes", "Medium", "Medium"],
          ["Oxygen cylinder found empty when needed", "Low", "High"],
        ] as const
      ).map((r): Row => [...r]),
    ],
    report: "# Night shift on a medical ward\n\nI rated eight hazards as low, medium or high.",
    title: "Falls at night are likely and serious",
  },
  courses: {
    rows: [
      ["Aspect", "Importance (1-10)", "Satisfaction (1-10)"],
      ...(
        [
          ["Teaching", 9.4, 8.1],
          ["Feedback on essays", 9.1, 4.9],
          ["Contact hours", 8.2, 6.0],
          ["Library", 7.9, 8.8],
          ["Timetable", 7.7, 5.2],
          ["Course fees", 9.0, 3.4],
          ["Lecture recordings", 8.0, 7.3],
          ["Group work", 5.6, 5.9],
          ["Lab kit", 6.9, 7.0],
          ["Study space", 8.4, 5.5],
          ["Careers advice", 7.2, 5.0],
          ["Clubs", 5.9, 8.4],
          ["Food on campus", 6.1, 4.4],
          ["Wi-Fi", 8.8, 7.8],
          ["Marks back on time", 8.7, 4.2],
          ["Field trips", 5.2, 7.7],
          ["Reading lists", 6.4, 7.2],
          ["Personal tutor", 7.8, 6.6],
          ["Mental health support", 8.3, 4.6],
          ["Accommodation", 7.4, 5.8],
        ] as const
      ).map((r): Row => [...r]),
    ],
    report:
      "# What students rate and what they get\n\n180 students scored twenty aspects of their course. I split the chart at the average of each scale.",
    title: "Fees, late marks and feedback matter and are disappointing",
  },
  tasks: {
    rows: [
      ["Week 6 list, scored on Monday", "", "", ""],
      ["No.", "Job", "How urgent? (1-5)", "How important? (1-5)"],
      [1, "Book the hall", 5, 4],
      [2, "Order the costumes", 4, 5],
      [3, "Design the programme", 2, 3],
      [4, "Learn the second act", 2, 5],
      [5, "Answer the group chat", 5, 1],
      [6, "Fix the squeaky step", 1, 2],
      [7, "Thank last year's sponsors", "", 4],
      [8, "Print the tickets", 4, 4],
      [9, "Choose the interval music", 1, 1],
    ],
    report: "# Putting on a play\n\nWe scored each job from 1 to 5.",
    title: "Learning the second act is important but can wait",
    strong: ["Learn the second act"],
    rowIs: "job",
    rowsAre: "jobs",
  },
  topics: {
    rows: [
      ["Topic", "Importance to residents", "Importance to the council"],
      ["Damp homes", 4.8, 3.1],
      ["Bin days", 4.1, 2.2],
      ["Parking", 3.9, 4.4],
      ["New trees", 2.7, 3.6],
      ["Street lights", 4.4, 4.1],
      ["Council tax", 4.6, 4.7],
      ["Play areas", 3.4, 2.4],
      ["Office moves", 1.4, 3.9],
      ["Bus shelters", 3.7, 2.8],
    ],
    report: "# What matters on our estate\n\nResidents and officers each scored nine topics from 1 to 5.",
    title: "Bin days matter more to residents than to the council",
    strong: ["Bin days"],
  },
  designs: {
    rows: [
      ["Concept", "Feasibility /10", "Desirability /10"],
      ["Folding crate", 8, 7],
      ["Solar bag", 3, 9],
      ["Clip-on light", 9, 8],
      ["Smart lock", 4, 6],
      ["Woven pannier", 7, 4],
      ["Heated grips", 5, 7],
      ["Phone cradle", 9, 5],
      ["Rain cape", 6, 8],
    ],
    report: "# Something better for people who cycle\n\nI scored eight concepts for how feasible and how desirable they are.",
    title: "A clip-on light is easy to make and widely wanted",
    strong: ["Clip-on light"],
  },
};
/** The numbers stand in the write-up alone. */
export const WRITTEN = {
  report: `# Revising with less time\n\nI scored seven jobs from 1 to 5 before the exams. Three were both urgent and important.\n\n| Task | Urgency | Importance |\n| --- | --- | --- |\n| Past papers | 4 | 5 |\n| Rewrite notes | 2 | 2 |\n| Chemistry essay | 5 | 5 |\n| Tidy the desk | 4 | 1 |\n| Learn the formulas | 4 | 4 |\n| Group project | 2 | 4 |\n| Reply to emails | 5 | 2 |\n`,
  title: "Three of the seven tasks are urgent and important",
};

const T = (heads: string[], n: number, f: (i: number) => Row): Row[] => [heads, ...N(n, f)];
export const NOT: Record<string, Row[]> = {
  "two measures of the same thing": T(["Runner", "Height (cm)", "Weight (kg)"], 9, (i) => [`Runner ${i + 1}`, 160 + i * 3, 55 + ((i * 7) % 20)]),
  "interest rates and power use": T(["Country", "Interest rate (%)", "Power use (kWh)"], 9, (i) => [
    `Land ${i + 1}`,
    1 + i * 0.4,
    3000 + ((i * 700) % 2900),
  ]),
  "cost and benefit in pounds": T(["Scheme", "Cost (£)", "Benefit (£)"], 8, (i) => [`Scheme ${i + 1}`, 12000 + i * 900, 9000 + ((i * 3100) % 20000)]),
  "a score and a number of people": T(["Course", "Satisfaction (1-5)", "Students"], 8, (i) => [`Course ${i + 1}`, 3 + (i % 3), 20 + i * 11]),
  "importance alone": T(["Feature", "Importance"], 8, (i) => [`Feature ${i + 1}`, 1 + (i % 5)]),
  "growth over years": T(["Year", "Market share (%)", "Growth (%)"], 9, (i) => [2010 + i, 20 + i, 3 + (i % 4)]),
  "the same place for all": T(["Risk", "Likelihood", "Impact"], 6, (i) => [`Risk ${i + 1}`, 3, 1 + (i % 4)]),
  "three risks": T(["Risk", "Likelihood", "Impact"], 3, (i) => [`Risk ${i + 1}`, 2 + i, 4 - i]),
  "each person's answers with nothing named": T(["Person", "Importance", "Satisfaction"], 80, (i) => [i + 1, 1 + (i % 5), 1 + ((i * 3) % 5)]),
  "how often against how long": T(["Fault", "Frequency", "Downtime (min)"], 8, (i) => [`Fault ${i + 1}`, 3 + i, 12 + ((i * 9) % 40)]),
};
