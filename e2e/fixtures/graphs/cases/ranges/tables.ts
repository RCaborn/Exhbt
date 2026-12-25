/** Made-up tables of estimates with their ranges, as people's software and spreadsheets really write them. Used by test/form-ranges.mts and nowhere else. */
export type Try = {
  rows: (string | number)[][];
  report: string;
  title: string;
  strong?: string[];
  measure?: string;
  rowIs?: string;
  rowsAre?: string;
};
let seed = 7;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647,
  bell = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2831853 * rnd());

export const TABLES: Record<string, Try> = {
  /* R's broom::tidy, a linear model in minutes, with its intercept */
  broom: {
    rows: [
      ["term", "estimate", "std.error", "statistic", "p.value", "conf.low", "conf.high"],
      ["(Intercept)", 271.4, 9.82, 27.6, 0, 252, 290.8],
      ["long_runs", -14.2, 3.61, -3.93, 0.0001, -21.3, -7.08],
      ["strength_class", -3.8, 3.3, -1.15, 0.251, -10.3, 2.71],
      ["new_shoes", 1.9, 2.94, 0.65, 0.519, -3.9, 7.7],
      ["hot_day", 11.6, 4.02, 2.89, 0.004, 3.67, 19.5],
    ],
    report:
      "# Slower or faster\n\nI fitted a linear model to 164 finishing times. Runners who kept up their long runs finished 14 minutes sooner (95% CI 7 to 21). A hot day cost 12 minutes. Strength classes and new shoes made no difference I could see.",
    title: "Keeping up long runs cut 14 minutes off a marathon",
    strong: ["long_runs"],
    measure: "Change in finishing time, minutes",
    rowIs: "thing",
    rowsAre: "things",
  },
  /* a review's studies, the range inside the cell, with the pooled row at the foot */
  review: {
    rows: [
      ["Study", "Patients", "Risk ratio (95% CI)", "Weight (%)"],
      ["Abara 2009", 212, "0.71 (0.48 to 1.05)", 11.8],
      ["Lindqvist 2011", 88, "0.93 (0.51 to 1.69)", 5.6],
      ["Moreau 2013", 640, "0.62 (0.49 to 0.79)", 24.1],
      ["Okoro 2015", 154, "1.12 (0.70 to 1.79)", 8.4],
      ["Pavlis 2018", 1204, "0.78 (0.66 to 0.92)", 33.9],
      ["Whitlock 2021", 305, "0.69 (0.50 to 0.96)", 16.2],
      ["Overall", 2603, "0.74 (0.65 to 0.84)", 100],
    ],
    report:
      "# Do reminder texts stop missed appointments?\n\nI pooled six trials with 2,603 patients. Across all six, a reminder text cut the risk of a missed appointment by 26% (risk ratio 0.74, 95% CI 0.65 to 0.84).",
    title: "Reminder texts cut the risk of a missed appointment by 26%",
    measure: "Risk of missing an appointment",
    rowIs: "trial",
    rowsAre: "trials",
  },
  /* SPSS without the box for confidence limits ticked: the range has to be worked out */
  spss: {
    rows: [
      ["Variables in the Equation", "", "", "", "", "", ""],
      ["", "B", "S.E.", "Wald", "df", "Sig.", "Exp(B)"],
      ["Balcony(1)", 0.182, 0.241, 0.57, 1, 0.45, 1.2],
      ["Breakfast(1)", 1.046, 0.262, 15.94, 1, 0, 2.846],
      ["Wifi_faults(1)", -0.734, 0.301, 5.95, 1, 0.015, 0.48],
      ["Near_station(1)", 0.339, 0.25, 1.84, 1, 0.175, 1.404],
      ["Constant", -0.911, 0.22, 17.1, 1, 0, 0.402],
    ],
    report: "# Which guests book again?\n\nA logistic regression on 388 bookings. Guests who had breakfast had 2.8 times the odds of booking again.",
    title: "Breakfast went with 2.8 times the odds of booking again",
    strong: ["Breakfast(1)"],
    measure: "Odds of booking again",
  },
  /* a Cox model from R's coxph */
  cox: {
    rows: [
      ["", "coef", "exp(coef)", "se(coef)", "z", "Pr(>|z|)", "lower .95", "upper .95"],
      ["Dusty shed", 0.94, 2.56, 0.21, 4.47, 0, 1.7, 3.86],
      ["Greased monthly", -0.65, 0.522, 0.19, -3.42, 0.001, 0.36, 0.757],
      ["Night shift", 0.11, 1.116, 0.2, 0.55, 0.58, 0.754, 1.65],
    ],
    report:
      "# How long a bearing lasts\n\nOver 18 months I followed 126 bearings. In a dusty shed the hazard of failing was 2.6 times higher (95% CI 1.7 to 3.9). Monthly grease halved it.",
    title: "Bearings in a dusty shed failed at 2.6 times the rate",
    strong: ["Dusty shed"],
    measure: "Hazard of failing",
  },
  /* averages with a plus or minus, and no line of no difference */
  plus: {
    rows: [
      ["Species", "Caught", "Mean wing length (mm)", "95% CI (±)"],
      ["Blackcap", 31, 74.2, 0.9],
      ["Garden warbler", 12, 78.9, 1.6],
      ["Chiffchaff", 44, 58.8, 0.7],
      ["Willow warbler", 19, 66.1, 1.1],
      ["Whitethroat", 23, 69.4, 1],
    ],
    report: "# Ringing warblers\n\nGarden warblers had the longest wings, 78.9 mm on average (95% CI 77.3 to 80.5).",
    title: "Garden warblers had the longest wings, 78.9 mm on average",
    measure: "Average wing length, mm",
    rowIs: "species",
    rowsAre: "species",
  },
  /* forty of them, where names can't all be printed */
  many: {
    rows: [
      ["Route", "Minutes late against the timetable", "Lower 95% limit", "Upper 95% limit"],
      ...Array.from({ length: 44 }, (_, i) => {
        const v = i === 16 ? 7.9 : 1.1 + bell() * 1.9,
          w = 0.8 + rnd() * 1.6;
        return [`Route ${7 + i * 3}`, v.toFixed(1), (v - w).toFixed(1), (v + w).toFixed(1)];
      }),
    ],
    report: "# Which buses run late\n\nI timed 44 routes for a month. Route 55 was the worst, 7.9 minutes late on average.",
    title: "Route 55 ran 7.9 minutes late, further behind than any other",
    strong: ["Route 55"],
    measure: "Minutes late",
    rowIs: "route",
    rowsAre: "routes",
  },
  /* the range in a column of its own as words, sub-headings, and a group the rest are compared with */
  groups: {
    rows: [
      ["Table 3. Adjusted odds ratios for renting an allotment (n = 902)", "", "", ""],
      ["Characteristic", "aOR", "95% CI", "p"],
      ["Age", "", "", ""],
      ["18 to 34", "1.00", "ref", ""],
      ["35 to 54", 1.62, "1.08–2.43", 0.02],
      ["55 and over", 3.35, "2.21–5.08", "<0.001"],
      ["Home", "", "", ""],
      ["Has a garden", "1.00", "ref", ""],
      ["No garden", 1.94, "1.37–2.75", "<0.001"],
      ["Children at home", 1.21, "0.86–1.70", 0.28],
    ],
    report: "# Who rents an allotment?\n\nPeople of 55 and over had 3.4 times the odds of renting one, against those under 35 (95% CI 2.2 to 5.1).",
    title: "Over-55s had 3.4 times the odds of renting an allotment",
    strong: ["55 and over"],
    measure: "Odds of renting an allotment",
    rowIs: "group",
    rowsAre: "groups",
  },
  /* Stata, with its last heading empty */
  stata: {
    rows: [
      ["price", "Coef.", "Std. Err.", "t", "P>|t|", "[95% Conf.", "Interval]"],
      ["bedrooms", 21.4, 5.9, 3.63, 0, 9.8, 33],
      ["garden", 8.2, 6.6, 1.24, 0.215, -4.8, 21.2],
      ["main_road", -17.9, 5.1, -3.51, 0.001, -27.9, -7.9],
      ["flood_zone", -30.6, 9.4, -3.26, 0.001, -49.1, -12.1],
      ["_cons", 142, 14, 10.1, 0, 114.4, 169.6],
    ],
    report: "# What moves a house price\n\nBeing in a flood zone took £31,000 off the price (95% CI £12,000 to £49,000), more than a main road did.",
    title: "A flood zone took £31,000 off a house's price",
    strong: ["flood_zone"],
    measure: "Change in price, £ thousand",
  },
  /* a review of 24 studies, whose names can't all be printed, one of them so small that it could be almost anything */
  long: {
    rows: [
      ["Author", "Year", "n", "SMD", "95% CI lower", "95% CI upper"],
      ...[
        "Ames",
        "Birch",
        "Birch",
        "Chao",
        "Dunn",
        "Eze",
        "Faro",
        "Gale",
        "Hale",
        "Ito",
        "Jory",
        "Kerr",
        "Lunt",
        "Mori",
        "Nash",
        "Orme",
        "Pike",
        "Quin",
        "Rhee",
        "Shaw",
        "Toth",
        "Udall",
        "Vane",
        "West",
      ].map((a, i) => {
        const n = i === 4 ? 9 : Math.round(20 + rnd() * rnd() * 400),
          se = (2 / Math.sqrt(n)) * (i === 4 ? 2.6 : 1),
          v = -0.31 + bell() * se * 0.8 + bell() * 0.1;
        return [a, 1998 + i, n, v.toFixed(2), (v - 1.96 * se).toFixed(2), (v + 1.96 * se).toFixed(2)];
      }),
      ["Overall", "", 3011, "-0.31", "-0.40", "-0.22"],
    ],
    report:
      "# Does gardening help low mood?\n\nAcross 24 studies gardening lowered depression scores by 0.31 standard deviations (95% CI 0.22 to 0.40).",
    title: "Across 24 studies, gardening lowered depression scores",
    measure: "Difference in depression score",
    rowIs: "study",
    rowsAre: "studies",
  },
  /* plus or minus inside the cell, for shares in per cent, and two groups to each name */
  poll: {
    rows: [
      ["Question", "Group", "Said yes (95% CI)"],
      ["Closes on Sundays", "Traders", "31% ± 6"],
      ["Closes on Sundays", "Shoppers", "54% ± 4"],
      ["Car-free street", "Traders", "44% ± 6"],
      ["Car-free street", "Shoppers", "71% ± 4"],
    ],
    report: "# Two sides of the market\n\nI asked 260 traders and 610 shoppers. A car-free street had 71% of shoppers behind it and 44% of traders.",
    title: "71% of shoppers wanted a car-free street, and 44% of traders",
    strong: ["Car-free street, Shoppers", "Car-free street, Traders"],
    measure: "Said yes",
    rowIs: "answer",
    rowsAre: "answers",
  },
};
/** Tables that look a little like it and aren't. */
export const NOT: Record<string, (string | number)[][]> = {
  temps: [
    ["Town", "Mean", "Low", "High"],
    ["Ayr", 9, 2, 31],
    ["Ely", 11, 1, 29],
    ["Rye", 10, 3, 33],
  ],
  ages: [
    ["Ward", "Age, median (range)"],
    ["Elm", "54 (18 to 91)"],
    ["Oak", "61 (22 to 88)"],
    ["Ash", "47 (19 to 79)"],
  ],
  spread: [
    ["Oven", "Mean", "SD", "n"],
    ["A", 182, 4.1, 12],
    ["B", 188, 6.3, 12],
    ["C", 179, 3.9, 12],
  ],
  prices: [
    ["Shop", "Price", "Sold"],
    ["A", 3, 40],
    ["B", 4, 31],
    ["C", 5, 22],
  ],
  shares: [
    ["Stock", "Close", "Low", "High"],
    ["AB", 101, 99, 104],
    ["CD", 88, 80, 90],
    ["EF", 45, 41, 47],
  ],
};
