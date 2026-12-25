import { test } from "@playwright/test";
import { drawn, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { formOf } from "../lib/graphs/forms";
import { means } from "../lib/graphs/means";
import { is } from "./graphs";
import "../lib/graphs/forms/all";

/**
 * What going through every kind of graph turned up, one small made-up project for each mend. Each was drawn wrongly, or not at all, before it.
 * tsx test/form-sweep.mts
 */
test("the sweep form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const CASES: {
    name: string;
    id: string;
    file: string;
    rows: (string | number)[][];
    report: string;
    told: { title: string } & Record<string, unknown>;
    shows: string[];
    what: string;
  }[] = [
    {
      name: "commute-flows",
      id: "grid",
      file: "flows.csv",
      rows: [
        ["Before", "After", "Staff"],
        ["Car", "Car", 78],
        ["Car", "Tram", 58],
        ["Car", "Bike", 6],
        ["Bus", "Bus", 51],
        ["Bus", "Tram", 44],
        ["Bus", "Car", 3],
        ["Bike", "Bike", 38],
        ["Bike", "Tram", 9],
        ["Walk", "Walk", 12],
        ["Walk", "Tram", 1],
      ],
      report:
        "# How people changed the way they travel\n\nI asked 300 staff how they got to work before and after the new tram. Of the 142 who had driven, 58 moved to the tram.\n",
      told: { title: "Most drivers who switched moved to the new tram", measure: "Staff", rowsAre: "staff", strong: ["Tram", "Car"] },
      shows: ["142", "58", "78"],
      what: "the moves from each way to each other",
    },
    {
      name: "plant-ph",
      id: "spans",
      file: "ph.csv",
      rows: [
        ["Plant", "Lowest pH", "Highest pH"],
        ["Heather", "3.5", "6.5"],
        ["Bilberry", "3.8", "5.5"],
        ["Bracken", "3.9", "7.6"],
        ["Gorse", "4.5", "7.5"],
        ["Clover", "6.0", "7.5"],
        ["Yarrow", "4.7", "8.0"],
        ["Foxglove", "4.5", "8.3"],
        ["Red fescue", "4.6", "8.2"],
        ["Oxeye daisy", "5.2", "8.0"],
        ["Kidney vetch", "6.5", "8.5"],
      ],
      report:
        "# Which plants could live on the spoil heap\n\nThe heap's soil is pH 4.1. Of ten plants I looked up, only heather, bilberry and bracken can grow at pH 4.1.\n",
      told: {
        title: "Only heather, bilberry and bracken can grow on the spoil heap",
        measure: "Soil acidity, pH, lower is more acid",
        rowIs: "plant",
        rowsAre: "plants",
        strong: ["Heather", "Bilberry", "Bracken"],
        limit: { value: "4.1", name: "the heap's soil", on: "values" },
      },
      shows: ["4.1", "soil", "Heather", "Bilberry", "Bracken"],
      what: "the third name and the mark they are held against",
    },
    {
      name: "bulb-life",
      id: "stay",
      file: "bulbs.csv",
      rows: [
        ["Hours", "Make A still lit (%)", "Make B still lit (%)"],
        [0, 100, 100],
        [250, 100, "92.5"],
        [500, "97.5", 80],
        [750, 95, "62.5"],
        [1000, 90, 45],
        [1250, 85, "32.5"],
        [1500, "77.5", 20],
        [1750, 70, "12.5"],
        [2000, "62.5", 5],
      ],
      report: "# How long the bulbs lasted\n\nI ran 40 bulbs of each make. After 1,000 hours 90% of make A were still lit and 45% of make B.\n",
      told: {
        title: "Make A bulbs lasted far longer than make B",
        measure: "Bulbs still lit, %",
        rowIs: "bulb",
        rowsAre: "bulbs",
        strong: ["Make A"],
      },
      shows: ["Make A", "Make B", "63%"],
      what: "each line by its own name",
    },
    {
      name: "course-survey",
      id: "scale",
      file: "survey.csv",
      rows: [
        ["Statement", "Strongly disagree", "Disagree", "Neither", "Agree", "Strongly agree"],
        ["My gaps are longer now", 8, 15, 21, 62, 42],
        ["I can plan part-time work", 21, 38, 33, 41, 15],
        ["It is fair to commuters", 47, 44, 27, 22, 8],
        ["I know where to find it", 4, 9, 14, 71, 50],
      ],
      report:
        "# What students think of the new timetable\n\n148 students answered. Seven in ten agreed the new timetable gave them longer gaps, and only a fifth agreed it was fair to commuters.\n",
      told: {
        title: "Few students thought the new timetable fair to commuters",
        measure: "Students",
        rowIs: "statement",
        rowsAre: "statements",
        strong: ["It is fair to commuters"],
      },
      shows: ["148 students", "61%", "20%"],
      what: "who answered",
    },
    {
      name: "co-occurrence",
      id: "grid",
      file: "pairs.csv",
      rows: [
        ["", "Oak", "Ash", "Hazel", "Holly", "Birch", "Rowan"],
        ["Oak", "", 12, 33, 41, 9, 7],
        ["Ash", 12, "", 28, 14, 3, 2],
        ["Hazel", 33, 28, "", 19, 6, 4],
        ["Holly", 41, 14, 19, "", 5, 8],
        ["Birch", 9, 3, 6, 5, "", 17],
        ["Rowan", 7, 2, 4, 8, 17, ""],
      ],
      report:
        "# Trees that grow together\n\nI noted which trees stood within 5 m of each other in 80 plots. Oak and holly stood together in 41 plots, more than any other pair.\n",
      told: {
        title: "Oak and holly stood together more than any other pair",
        measure: "Plots where both stood",
        rowIs: "tree",
        rowsAre: "trees",
        strong: ["Oak", "Holly"],
      },
      shows: ["41", "Oak", "Holly"],
      what: "the pair, once",
    },
    {
      name: "shore-zones",
      id: "curve",
      file: "transect.csv",
      rows: [
        [
          "Distance from low tide (m)",
          "Channelled wrack (% cover)",
          "Spiral wrack (% cover)",
          "Bladder wrack (% cover)",
          "Serrated wrack (% cover)",
          "Kelp (% cover)",
        ],
        [0, 0, 0, 0, 1, 69],
        [5, 0, 0, 0, 20, 59],
        [10, 0, 0, 0, 59, 11],
        [15, 0, 0, 7, 76, 0],
        [20, 0, 0, 33, 43, 0],
        [25, 0, 0, 69, 9, 0],
        [30, 0, 2, 73, 0, 0],
        [35, 0, 37, 41, 0, 0],
        [40, 11, 77, 11, 0, 0],
        [45, 59, 37, 0, 0, 0],
        [50, 69, 2, 0, 0, 0],
      ],
      report:
        "# Zones on a rocky shore\n\nI laid a 50 m tape up the shore and estimated the cover of each seaweed every 5 m. Each seaweed has its own band, with kelp at the bottom and channelled wrack at the top.\n",
      told: { title: "Each seaweed keeps to its own band of the shore", measure: "Cover, %", rowIs: "seaweed", rowsAre: "seaweeds" },
      shows: ["Kelp", "Spiral wrack"],
      what: "each name over its own peak",
    },
    {
      name: "titration",
      id: "curve",
      file: "titration.csv",
      rows: [
        ["Volume of NaOH added (cm3)", "pH"],
        [0.5, 3.09],
        [2, 3.7],
        [5, 4.16],
        [8, 4.43],
        [11, 4.66],
        [14, 4.86],
        [17, 5.09],
        [20, 5.36],
        [22, 5.62],
        [23, 5.82],
        [24, 6.13],
        [24.5, 6.43],
        [24.8, 6.81],
        [25, 9.6],
        [25.2, 10.64],
        [25.5, 11.01],
        [26, 11.3],
        [27, 11.59],
        [29, 11.87],
        [32, 12.09],
        [36, 12.26],
        [40, 12.36],
      ],
      report: "# Titrating vinegar\n\nThe pH jumped at 25 cm³ of sodium hydroxide, which is the end point. Before that it barely moved.\n",
      told: { title: "The pH jumped once 25 cm³ of alkali had gone in", measure: "pH", limit: { value: "25 cm³", name: "end point", on: "across" } },
      shows: ["25 cm³"],
      what: "the point the title is about",
    },
    {
      name: "low-pass filter",
      id: "curve",
      file: "filter.csv",
      rows: [
        ["Frequency (Hz)", "Gain (dB)", "Phase (deg)"],
        [1, -0.0, -0.4],
        [2, -0.0, -0.7],
        [5, -0.0, -1.8],
        [10, -0.0, -3.6],
        [20, -0.1, -7.1],
        [50, -0.4, -17.4],
        [100, -1.4, -32.0],
        [200, -4.1, -51.3],
        [500, -10.3, -72.3],
        [1000, -16.0, -80.9],
        [2000, -22.0, -85.4],
        [5000, -29.9, -88.2],
        [10000, -35.9, -89.1],
      ],
      report:
        "# A low-pass filter\n\nI built an RC filter and measured gain and phase from 1 Hz to 10 kHz. It lets low notes through and cuts everything above about 160 Hz.\n",
      told: { title: "The filter cuts everything above about 160 Hz", measure: "Gain, dB" },
      shows: ["160 Hz"],
      what: "the place the title turns on",
    },
    {
      name: "enzyme",
      id: "curve",
      file: "enzyme.csv",
      rows: [
        ["Substrate (mM)", "Rate (umol/min)"],
        [0.5, 7.0],
        [1, 11.3],
        [2, 19.4],
        [3, 23.1],
        [5, 30.0],
        [8, 34.0],
        [12, 38.6],
        [20, 41.3],
        [30, 43.7],
      ],
      report:
        "# How fast the enzyme works\n\nThe rate levelled off near 48 µmol/min. Half of that was reached at 3.1 mM of substrate, which is Km.\n",
      told: { title: "The enzyme reaches half its top rate at 3.1 mM", measure: "Rate, µmol/min" },
      shows: ["3.1 mM"],
      what: "the write-up's half way and not another worked out from the readings",
    },
    {
      name: "training",
      id: "curve",
      file: "training.csv",
      rows: [
        ["Epoch", "Training loss", "Validation loss"],
        [1, 1.727, 1.918],
        [2, 1.508, 1.671],
        [3, 1.318, 1.462],
        [4, 1.153, 1.285],
        [5, 1.01, 1.136],
        [6, 0.886, 1.009],
        [7, 0.779, 0.902],
        [8, 0.686, 0.811],
        [9, 0.605, 0.734],
        [10, 0.535, 0.669],
        [11, 0.475, 0.614],
        [12, 0.422, 0.567],
        [13, 0.377, 0.528],
        [14, 0.337, 0.494],
        [15, 0.303, 0.479],
        [16, 0.273, 0.468],
        [17, 0.248, 0.461],
        [18, 0.225, 0.457],
        [19, 0.206, 0.455],
        [20, 0.189, 0.456],
        [21, 0.175, 0.458],
        [22, 0.162, 0.463],
        [23, 0.151, 0.468],
        [24, 0.142, 0.475],
        [25, 0.133, 0.482],
        [26, 0.126, 0.491],
        [27, 0.12, 0.5],
        [28, 0.115, 0.51],
        [29, 0.11, 0.52],
        [30, 0.106, 0.531],
        [31, 0.103, 0.542],
        [32, 0.1, 0.553],
        [33, 0.097, 0.565],
        [34, 0.095, 0.577],
        [35, 0.093, 0.589],
        [36, 0.091, 0.601],
        [37, 0.09, 0.613],
        [38, 0.088, 0.625],
        [39, 0.087, 0.638],
        [40, 0.086, 0.65],
      ],
      report:
        "# When to stop training\n\nI trained an image model for 40 epochs. Validation loss stopped falling at epoch 14 and then rose, while training loss kept falling, so the model was learning its photos by heart.\n",
      told: { title: "The model began learning its photos by heart after epoch 14", measure: "Loss", strong: ["Validation loss"] },
      shows: ["epoch 14", "Validation loss"],
      what: "the pass the title turns on",
    },
  ];
  for (const c of CASES) {
    const g = drawn(c.id, await material(c.file, c.rows, c.report), c.told);
    is(`${c.name}: it is drawn under its title`, !!g);
    if (!g) continue;
    {
      const f = means(g, { title: c.told.title, finding: `${c.told.title}.`, measure: String(c.told.measure ?? ""), text: c.report });
      is(`${c.name}: the picture is about what the title is about`, !f.length, JSON.stringify(f));
    }
    for (const w of [720, 340]) {
      const t = seen(g, w);
      for (const s of c.shows) is(`${c.name} at ${w}: ${c.what} (${s})`, t.includes(s), t);
    }
  }
  // A plate read at every centimetre both ways is a field, and eleven animals are eleven things: no curve runs along either.
  const PLATE: (string | number)[][] = [
    ["x (cm)", "y (cm)", "Temperature (C)"],
    ...Array.from({ length: 99 }, (_, k): (string | number)[] => {
      const X = k % 11,
        Y = Math.floor(k / 11);
      return [X, Y, Math.round(200 + 700 * Math.exp(-((X - 6) ** 2 + (Y - 3) ** 2) / 9)) / 10];
    }),
  ];
  const MAMMALS: (string | number)[][] = [
    ["Animal", "Body mass (kg)", "Resting heat (W)"],
    ["Shrew", 0.005, 0.03],
    ["Mouse", 0.025, 0.12],
    ["Rat", 0.3, 1.2],
    ["Rabbit", 2.5, 8],
    ["Fox", 5.5, 15],
    ["Goat", 30, 60],
    ["Human", 68, 95],
    ["Pig", 120, 140],
    ["Horse", 500, 410],
    ["Cow", 600, 470],
    ["Elephant", 4000, 1900],
  ];
  for (const [name, file, rows, text] of [
    ["a plate", "plate.csv", PLATE, "I measured the temperature every centimetre across a plate."],
    ["mammals", "mammals.csv", MAMMALS, "Heat output rises with body mass, but more slowly."],
  ] as const) {
    const m = await material(file, rows, text),
      o = formOf("curve")!.offers(m.tables[0]!, m);
    is(`${name} is no curve`, !o.length, JSON.stringify(o[0]?.says));
  }
  // The same shore under a title about something the write-up never ties to it.
  {
    const c = CASES.find((x) => x.name === "shore-zones")!,
      title = "Commuters liked the cheaper ferry",
      g = drawn(c.id, await material(c.file, c.rows, c.report), { ...c.told, title });
    is("a title about something else is not borne out", !g || means(g, { title, finding: `${title}.`, text: c.report }).some((f) => f.rule === "M5"));
  }
});
