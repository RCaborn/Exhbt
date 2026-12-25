import { book, csv, file, serial, type Put } from "./book";

/**
 * Made-up projects as messy as students' files really are, each with the answer a careful reader would send back,
 * and titles its numbers deny. None of them is one of the forty-eight sample projects.
 */
type File1 = { name: string; bytes: Uint8Array };
type Row = [string, ...string[]];
export type Ans = ReturnType<typeof ans>;
export type Case = {
  id: string;
  files: (File1 | Promise<File1>)[];
  a: Ans;
  /** Names that have to be told as not shown. Without it, nothing may be. */
  left?: string[];
  /** Names the table gives in place of one that is nowhere in the material. */
  mended?: string[];
  /** Titles the numbers deny. */
  lies: string[];
  /** Other titles that are as true as its own. */
  truths?: string[];
  /** Notes that aren't true of the point they stand by: the words, the row and the place across. */
  wrong?: [string, string, string?][];
};
type More = {
  across?: string[];
  along?: string;
  row: string;
  strong?: string[];
  limit?: [string, string, "values" | "across"];
  title: string;
  note?: [string, string, string?];
  tested?: string;
  finding?: string;
};
export const ans = (kind: string, measure: string, rows: Row[], o: More) => ({
  finding: o.finding ?? o.title,
  kind,
  measure,
  across: o.across ?? [],
  acrossName: o.along ?? "",
  rows: rows.map(([name, ...values]) => ({ name, values })),
  rowIs: o.row.split("/")[0]!,
  rowsAre: o.row.split("/")[1] ?? "",
  strong: o.strong ?? [],
  limit: { value: o.limit?.[0] ?? "", name: o.limit?.[1] ?? "", on: o.limit?.[2] ?? "" },
  title: o.title,
  note: { text: o.note?.[0] ?? "", on: o.note?.[1] ?? "", at: o.note?.[2] ?? "" },
  tested: o.tested ?? "",
  file: { table: "", form: "", x: "", y: [] as string[], by: "" },
});
export const md = (t: string) => file("report.md", t),
  f1 = (v: number, f = "0.0"): Put => ({ v, f });

export const MESSY: Case[] = [
  {
    id: "two heading rows, the upper one merged",
    files: [
      md(
        "# Sunflowers\n\nI grew sunflowers in loam and in sand for six weeks and watered half of each. Dry sand stunted them most: 31 cm on average, against 88 cm in wet loam.",
      ),
      book("sunflowers final.xlsx", [
        {
          name: "Sheet1",
          rows: [
            ["Mean height, cm, week 6"],
            [null, "Loam", null, "Sand", null],
            ["Bed", "Watered", "Dry", "Watered", "Dry"],
            ["South", f1(88), f1(64), f1(71), f1(31)],
            ["North", f1(80), f1(59), f1(60), f1(27)],
          ],
          merged: ["B2:C2", "D2:E2"],
        },
      ]),
    ],
    a: ans(
      "pairs",
      "Mean height, cm",
      [
        ["Loam", "88.0", "64.0"],
        ["Sand", "71.0", "31.0"],
      ],
      {
        across: ["Watered", "Dry"],
        row: "soil/soils",
        strong: ["Sand"],
        title: "Drying out hurt sunflowers in sand more than in loam",
        note: ["Shortest plants of all", "Sand", "Dry"],
        tested: "South bed, six weeks, two soils, watered and dry",
      },
    ),
    left: ["North"],
    lies: [
      "Drying out hurt sunflowers in loam more than in sand",
      "Sunflowers in sand grew taller than in loam",
      "Dry sand gave the tallest sunflowers",
    ],
    wrong: [["Tallest plants of all", "Sand", "Dry"]],
  },
  {
    id: "codes explained on another sheet",
    files: [
      md("Which flour makes the tallest loaf? I baked three loaves with each of four flours and measured the height."),
      book("bread.xlsx", [
        {
          name: "Data",
          rows: [
            ["Flour", "Mean rise (mm)", "n"],
            [1, 92, 3],
            [2, 71, 3],
            [3, 104, 3],
            [4, 58, 3],
          ],
        },
        {
          name: "Key",
          rows: [
            ["Code", "Flour"],
            [1, "Plain white"],
            [2, "Wholemeal"],
            [3, "Strong white"],
            [4, "Rye"],
          ],
        },
      ]),
    ],
    a: ans(
      "dots",
      "Mean rise, mm",
      [
        ["Plain white", "92"],
        ["Wholemeal", "71"],
        ["Strong white", "104"],
        ["Rye", "58"],
      ],
      {
        row: "flour/flours",
        strong: ["Strong white"],
        title: "Strong white flour made the tallest loaf, at 104 mm",
        tested: "Three loaves with each of four flours",
      },
    ),
    lies: [
      "Rye flour made the tallest loaf",
      "Plain white flour rose more than strong white",
      "Strong white flour made the tallest loaf, at 92 mm",
      "Wholemeal rose less than rye",
    ],
  },
  {
    id: "codes explained in the write-up",
    files: [
      md(
        "## Method\nGroup A had the worked example first and Group B went straight to the questions. Both sat the same quiz.\n\n## Results\nGroup A averaged 14.2 out of 20 and Group B 11.6.",
      ),
      csv("quiz.csv", [
        ["Group", "Pupils", "Mean score"],
        ["A", 24, 14.2],
        ["B", 25, 11.6],
      ]),
    ],
    a: ans(
      "dots",
      "Mean quiz score, out of 20",
      [
        ["Worked example first", "14.2"],
        ["Straight to questions", "11.6"],
      ],
      {
        row: "group/groups",
        title: "Seeing a worked example first raised quiz scores by 2.6 marks",
        tested: "49 pupils in two groups sat the same quiz",
      },
    ),
    left: ["Pupils"],
    lies: ["Going straight to the questions raised quiz scores", "Pupils who saw a worked example first scored 11.6"],
  },
  {
    id: "months along the top, one closed",
    files: [
      md("The library lost visitors at Mill Road while Station Road held up. Mill Road was closed in December for repairs."),
      csv("visits.csv", [
        ["Branch", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb"],
        ["Mill Road", 2140, 1985, 1760, "closed", 1420, 1310],
        ["Station Road", 1890, 1905, 1870, 1650, 1880, 1912],
      ]),
    ],
    a: ans(
      "lines",
      "Visits",
      [
        ["Mill Road", "2140", "1985", "1760", "", "1420", "1310"],
        ["Station Road", "1890", "1905", "1870", "1650", "1880", "1912"],
      ],
      {
        across: ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"],
        along: "Month",
        row: "branch/branches",
        strong: ["Mill Road"],
        title: "Mill Road lost visitors every month while Station Road held steady",
        note: ["Down from 2,140 in September", "Mill Road", "Feb"],
        tested: "Door counts at two branches, September to February",
      },
    ),
    lies: [
      "Station Road lost visitors every month while Mill Road held steady",
      "Mill Road visits rose from September to February",
      "Mill Road overtook Station Road in January",
    ],
    wrong: [["The busiest month of all", "Mill Road", "Feb"]],
  },
  {
    id: "names over a block of rows",
    files: [
      md("Lichen covers more of the north side of a trunk."),
      csv("lichen.csv", [
        ["Tree", "Side", "Cover %"],
        ["Ash", "", ""],
        ["", "North", 46],
        ["", "South", 19],
        ["Oak", "", ""],
        ["", "North", 38],
        ["", "South", 22],
        ["Beech", "", ""],
        ["", "North", 12],
        ["", "South", 9],
      ]),
    ],
    a: ans(
      "pairs",
      "Lichen cover, %",
      [
        ["Ash", "46", "19"],
        ["Oak", "38", "22"],
        ["Beech", "12", "9"],
      ],
      {
        across: ["North side", "South side"],
        row: "tree/trees",
        title: "Lichen covered more of the north side on all three trees",
        note: ["More than twice the south side", "Ash", "North side"],
        tested: "Three trees, both sides of each trunk",
      },
    ),
    lies: [
      "Lichen covered more of the south side on all three trees",
      "Lichen covered more of the north side on only one of three trees",
      "Beech had the most lichen of the three",
    ],
  },
  {
    id: "subtotals between the rows",
    files: [
      md("Food was the biggest cost."),
      csv("costs.csv", [
        ["Item", "Spent £"],
        ["Venue", "£420"],
        ["Staff", "£310"],
        ["Subtotal fixed", "£730"],
        ["Food", "£655"],
        ["Drink", "£240"],
        ["Subtotal variable", "£895"],
        ["Grand total", "£1,625"],
      ]),
    ],
    a: ans(
      "dots",
      "Spent, £",
      [
        ["Venue", "£420"],
        ["Staff", "£310"],
        ["Food", "£655"],
        ["Drink", "£240"],
      ],
      { row: "cost/costs", strong: ["Food"], title: "Food cost the most, more than the venue", tested: "Receipts from one event" },
    ),
    lies: ["The venue cost the most, more than food", "Drink cost more than staff", "Staff cost less than drink"],
  },
  {
    id: "notes typed into the cells",
    files: [
      md("Paper planes flew furthest with a sharp nose."),
      csv("planes.csv", [
        ["Design", "Best flight (m)", "comments"],
        ["Sharp nose", "12.4 (windy)", "test again?"],
        ["Blunt nose", "8.1*", "*hit the wall"],
        ["Wide wing", "9.6 ?", ""],
        ["Glider", "11.0", "best of 5"],
      ]),
    ],
    a: ans(
      "dots",
      "Best flight, m",
      [
        ["Sharp nose", "12.4"],
        ["Blunt nose", "8.1"],
        ["Wide wing", "9.6"],
        ["Glider", "11.0"],
      ],
      {
        row: "design/designs",
        strong: ["Sharp nose"],
        title: "The sharp-nosed plane flew furthest, at 12.4 m",
        tested: "Best of five flights for four designs",
      },
    ),
    lies: [
      "The blunt-nosed plane flew furthest",
      "The glider flew further than the sharp-nosed plane",
      "The sharp-nosed plane flew furthest, at 11.0 m",
    ],
  },
  {
    id: "losses in brackets",
    files: [
      md("The cake stall kept the fair afloat. Numbers in brackets are losses."),
      csv("stalls.csv", [
        ["Stall", "Taken", "Spent", "Made"],
        ["Cakes", "412", "96", "316"],
        ["Tombola", "150", "171", "(21)"],
        ["Face paint", "88", "142", "(54)"],
        ["Books", "203", "20", "183"],
      ]),
    ],
    a: ans(
      "dots",
      "Profit, £",
      [
        ["Cakes", "316"],
        ["Tombola", "(21)"],
        ["Face paint", "(54)"],
        ["Books", "183"],
      ],
      {
        row: "stall/stalls",
        strong: ["Cakes"],
        title: "Cakes made the most money and two stalls made a loss",
        note: ["The biggest loss", "Face paint"],
        tested: "Takings less costs for four stalls",
      },
    ),
    left: ["Taken and Spent"],
    lies: [
      "Books made the most money and two stalls made a loss",
      "Three stalls made a loss",
      "Face paint made more money than books",
      "No stall made a loss",
    ],
    wrong: [["The biggest loss", "Tombola"]],
  },
  {
    id: "dates with no year",
    files: [
      md("The pond warmed through spring. I took its temperature every fortnight at noon."),
      csv("pond.csv", [
        ["Date", "Temp C", "Weather"],
        ["3 Mar", 6.1, "sun"],
        ["17 Mar", 7.4, "cloud"],
        ["31 Mar", 9.0, "sun"],
        ["14 Apr", 8.7, "rain"],
        ["28 Apr", 11.9, "sun"],
        ["12 May", 14.2, "sun"],
      ]),
    ],
    a: ans("lines", "Water temperature, °C", [["Pond", "6.1", "7.4", "9.0", "8.7", "11.9", "14.2"]], {
      across: ["3 Mar", "17 Mar", "31 Mar", "14 Apr", "28 Apr", "12 May"],
      along: "Date",
      row: "pond/ponds",
      title: "The pond warmed from 6.1 °C in March to 14.2 °C in May",
      note: ["A cool fortnight of rain", "Pond", "14 Apr"],
      tested: "Six readings at noon, a fortnight apart",
    }),
    lies: ["The pond cooled from March to May", "The pond warmed from 11.9 °C in March to 14.2 °C in May", "The pond was warmest in March"],
  },
  {
    id: "two tables side by side on one sheet",
    files: [
      md("Boys and girls gave different reasons for skipping breakfast. No time came top for both."),
      book("breakfast.xlsx", [
        {
          name: "Survey",
          rows: [
            ["Boys", null, null, "Girls", null],
            ["Reason", "Votes", null, "Reason", "Votes"],
            ["No time", 31, null, "No time", 27],
            ["Not hungry", 12, null, "Not hungry", 25],
            ["Nothing in", 7, null, "Nothing in", 4],
          ],
        },
      ]),
    ],
    a: ans(
      "pairs",
      "Votes",
      [
        ["No time", "31", "27"],
        ["Not hungry", "12", "25"],
        ["Nothing in", "7", "4"],
      ],
      {
        across: ["Boys", "Girls"],
        row: "reason/reasons",
        strong: ["Not hungry"],
        title: "Twice as many girls as boys skipped breakfast because they weren't hungry",
        tested: "Votes from a Year 9 survey",
      },
    ),
    lies: [
      "Twice as many boys as girls skipped breakfast because they weren't hungry",
      "More girls than boys had no time",
      "Nothing in was the top reason for both",
    ],
  },
  {
    id: "one number said twice, for two things",
    files: [
      md(
        "We asked two year groups whether they had cycled to school that week. In Year 9, 12 of 30 had. In Year 11, 12 of 48 had. So the same number of pupils cycled, but it was a smaller share of the older year.",
      ),
    ],
    a: ans(
      "shares",
      "Pupils who cycled to school",
      [
        ["Year 9", "12", "30"],
        ["Year 11", "12", "48"],
      ],
      {
        across: ["Cycled", "Pupils asked"],
        row: "year group/year groups",
        title: "A smaller share of Year 11 than Year 9 cycled to school",
        tested: "78 pupils in two year groups",
      },
    ),
    lies: ["A smaller share of Year 9 than Year 11 cycled to school", "More than half of Year 9 cycled to school"],
  },
  {
    id: "a row of units under the headings",
    files: [
      md("Copper gave the biggest temperature rise."),
      csv("metals.csv", [
        ["Metal", "Mass", "Time", "Rise"],
        ["", "g", "s", "°C"],
        ["Copper", 50.2, 120, 18.4],
        ["Iron", 50.1, 120, 15.7],
        ["Aluminium", 49.9, 120, 8.2],
      ]),
    ],
    a: ans(
      "dots",
      "Temperature rise, °C",
      [
        ["Copper", "18.4"],
        ["Iron", "15.7"],
        ["Aluminium", "8.2"],
      ],
      {
        row: "metal/metals",
        strong: ["Copper"],
        title: "Copper warmed more than twice as much as aluminium",
        tested: "Equal masses heated for 120 s",
      },
    ),
    lies: ["Aluminium warmed more than twice as much as copper", "Iron warmed the most", "Copper warmed three times as much as iron"],
  },
  {
    id: "semicolons and decimal commas",
    files: [
      md("The heavier the ball the bigger the crater."),
      file("craters.csv", "Ball;Mass (g);Crater width (cm)\nMarble;5,4;3,1\nGolf ball;45,9;6,8\nSteel ball;110,3;9,4"),
    ],
    a: ans(
      "dots",
      "Crater width, cm",
      [
        ["Marble", "3,1"],
        ["Golf ball", "6,8"],
        ["Steel ball", "9,4"],
      ],
      { row: "ball/balls", strong: ["Steel ball"], title: "The heaviest ball left the widest crater", tested: "Three balls dropped into sand" },
    ),
    left: ["Mass (g)"],
    lies: ["The steel ball left the narrowest crater", "The marble left a wider crater than the golf ball"],
  },
  {
    id: "a table on its side",
    files: [
      md("The new route is quicker than the old one at every time of day."),
      csv("route.csv", [
        ["", "Morning", "Midday", "Evening"],
        ["Old route min", 41, 28, 44],
        ["New route min", 33, 26, 35],
        ["Runs", 6, 6, 6],
      ]),
    ],
    a: ans(
      "pairs",
      "Journey time, minutes",
      [
        ["Morning", "41", "33"],
        ["Midday", "28", "26"],
        ["Evening", "44", "35"],
      ],
      {
        across: ["Old route", "New route"],
        row: "time of day/times of day",
        strong: ["Evening"],
        title: "The new route was quicker at every time of day",
        note: ["Nine minutes quicker", "Evening", "New route"],
        tested: "Six runs at each time of day",
      },
    ),
    left: ["Runs"],
    lies: [
      "The old route was quicker at every time of day",
      "The new route was slower than the old one in the evening",
      "The new route saved most time at midday",
    ],
  },
  {
    id: "percentages kept as fractions",
    files: [
      md("Seeds in the dark came up as well as seeds in the light."),
      book("cress.xlsx", [
        {
          name: "Sheet1",
          rows: [
            ["Place", "Sown", "Up", "Germination"],
            ["Windowsill", 50, 46, f1(0.92, "0%")],
            ["Cupboard", 50, 45, f1(0.9, "0%")],
            ["Fridge", 50, 11, f1(0.22, "0%")],
          ],
        },
      ]),
    ],
    a: ans(
      "dots",
      "Germination, %",
      [
        ["Windowsill", "92%"],
        ["Cupboard", "90%"],
        ["Fridge", "22%"],
      ],
      {
        row: "place/places",
        strong: ["Fridge"],
        title: "Cress came up as well in a cupboard as on a windowsill",
        tested: "50 seeds in each of three places",
      },
    ),
    lies: ["Cress came up better in the fridge than in the cupboard", "Fewer seeds came up on the windowsill than in the fridge"],
  },
  {
    id: "numbers written as words",
    files: [
      md(
        "I asked people outside the shop whether they had seen the new sign. Before we moved it, three of the twenty people had noticed it. After, fourteen of the twenty had.",
      ),
    ],
    a: ans(
      "shares",
      "People who noticed the sign",
      [
        ["Before the move", "three", "twenty"],
        ["After the move", "fourteen", "twenty"],
      ],
      {
        across: ["Noticed it", "People asked"],
        row: "place/places",
        title: "Moving the sign meant 14 of 20 people noticed it, up from three",
        tested: "Twenty people asked before and after",
      },
    ),
    lies: ["Moving the sign meant 3 of 20 people noticed it, down from 14", "Fewer people noticed the sign after the move"],
  },
  {
    id: "a spread after each average",
    files: [
      md(
        "Caffeine made the daphnia's heart beat faster.\n\n| Dose | Beats per minute (mean ± SD) | n |\n|---|---|---|\n| None | 182 ± 14 | 8 |\n| 0.1% | 214 ± 19 | 8 |\n| 0.5% | 251 ± 22 | 7 |",
      ),
    ],
    a: ans(
      "dots",
      "Heart rate, beats per minute",
      [
        ["None", "182"],
        ["0.1%", "214"],
        ["0.5%", "251"],
      ],
      {
        row: "dose/doses",
        title: "Heart rate rose with each stronger dose of caffeine",
        note: ["One animal died and isn't counted", "0.5%"],
        tested: "Eight daphnia at each dose",
      },
    ),
    lies: ["Heart rate fell with each stronger dose of caffeine", "Heart rate was highest with no caffeine"],
  },
  {
    id: "last year's sheet beside this year's",
    files: [
      md("Takings at the school shop were up on Fridays in 2024."),
      book("shop.xlsx", [
        {
          name: "2023",
          rows: [
            ["Day", "Takings"],
            ["Mon", 41],
            ["Tue", 38],
            ["Wed", 45],
            ["Thu", 40],
            ["Fri", 52],
          ],
        },
        {
          name: "2024",
          rows: [
            ["Day", "Takings"],
            ["Mon", 44],
            ["Tue", 36],
            ["Wed", 47],
            ["Thu", 43],
            ["Fri", 79],
          ],
        },
      ]),
    ],
    a: ans(
      "pairs",
      "Takings, £",
      [
        ["Mon", "41", "44"],
        ["Tue", "38", "36"],
        ["Wed", "45", "47"],
        ["Thu", "40", "43"],
        ["Fri", "52", "79"],
      ],
      {
        across: ["2023", "2024"],
        row: "day/days",
        strong: ["Fri"],
        title: "Friday takings jumped from £52 to £79",
        note: ["Pizza day started in 2024", "Fri", "2024"],
        tested: "Average takings by day, two years",
      },
    ),
    lies: ["Friday takings dropped from £79 to £52", "Monday takings jumped from £52 to £79", "Takings fell on every day"],
  },
  {
    id: "each trial beside its average",
    files: [
      md("Thicker insulation kept the water hotter."),
      csv("insulation.csv", [
        ["Layers", "Trial 1", "Trial 2", "Trial 3", "Mean"],
        ["0", 41, 43, 42, 42],
        ["1", 50, 49, 54, 51],
        ["2", 57, 58, 56, 57],
        ["3", 60, 62, 61, 61],
      ]),
    ],
    a: ans(
      "dots",
      "Mean temperature after 20 minutes, °C",
      [
        ["No layers", "42"],
        ["1 layer", "51"],
        ["2 layers", "57"],
        ["3 layers", "61"],
      ],
      { row: "cup/cups", title: "Each extra layer kept the water hotter, by less each time", tested: "Three trials with nought to three layers" },
    ),
    lies: ["Each extra layer let the water cool more", "One layer kept the water hotter than three"],
  },
  {
    id: "the heading typed again halfway down",
    files: [
      md("Shaded plots lost less water."),
      csv("soil.csv", [
        ["Plot", "Water lost (ml)"],
        ["Shade A", 41],
        ["Shade B", 38],
        ["Plot", "Water lost (ml)"],
        ["Open A", 96],
        ["Open B", 104],
      ]),
    ],
    a: ans(
      "dots",
      "Water lost, ml",
      [
        ["Shade A", "41"],
        ["Shade B", "38"],
        ["Open A", "96"],
        ["Open B", "104"],
      ],
      { row: "plot/plots", title: "Open plots lost more than twice as much water as shaded ones", tested: "Four plots over one dry week" },
    ),
    lies: ["Both shaded plots lost more water than the open ones", "Shade A lost the most water"],
  },
  {
    id: "nought and one for no and yes",
    files: [
      md("Tutored: 1 = had a tutor, 0 = no tutor. Pupils with a tutor gained 9.5 marks and those without gained 6.0."),
      csv("gains.csv", [
        ["tutored", "pupils", "gain"],
        [0, 31, "6.0"],
        [1, 18, "9.5"],
      ]),
    ],
    a: ans(
      "dots",
      "Average gain, marks",
      [
        ["No tutor", "6.0"],
        ["Had a tutor", "9.5"],
      ],
      {
        row: "group/groups",
        strong: ["Had a tutor"],
        title: "Pupils with a tutor gained 3.5 more marks than those without",
        tested: "49 pupils, two tests a term apart",
      },
    ),
    left: ["pupils"],
    lies: ["Pupils without a tutor gained more marks", "Pupils with a tutor gained 6.0 marks"],
  },
  {
    id: "money in thousands beside money in pounds",
    files: [md("The appeal took most of its money at the concert: £1.2k, against £950 from the raffle and £410 online.")],
    a: ans(
      "dots",
      "Raised, £",
      [
        ["Concert", "£1.2k"],
        ["Raffle", "£950"],
        ["Online", "£410"],
      ],
      {
        row: "event/events",
        strong: ["Concert"],
        title: "The concert raised more than the raffle or the online appeal",
        tested: "Money raised three ways",
      },
    ),
    lies: ["The raffle raised more than the concert", "Online raised the most"],
  },
  {
    id: "counts too small to give",
    files: [
      md("Most of the reports of flooding came from one ward."),
      csv("floods.csv", [
        ["Ward", "Reports 2024"],
        ["Castle", 61],
        ["Priory", 14],
        ["Hillside", "<5"],
        ["Marsh Lane", 22],
      ]),
    ],
    a: ans(
      "dots",
      "Reports of flooding",
      [
        ["Castle", "61"],
        ["Priory", "14"],
        ["Hillside", "<5"],
        ["Marsh Lane", "22"],
      ],
      {
        row: "ward/wards",
        strong: ["Castle"],
        title: "Castle ward sent in more flood reports than the other three together",
        tested: "Council reports for four wards in 2024",
      },
    ),
    lies: ["Hillside ward sent in the most flood reports", "Priory sent in more flood reports than Marsh Lane"],
  },
  {
    id: "years with a footnote mark",
    files: [
      md("Membership has halved since 2019.\n\n*2020 is estimated."),
      csv("members.csv", [
        ["", "2019", "2020*", "2021", "2022", "2023", "2024"],
        ["Members", 412, 350, 301, 268, 224, 205],
      ]),
    ],
    a: ans("lines", "Members", [["Members", "412", "350", "301", "268", "224", "205"]], {
      across: ["2019", "2020", "2021", "2022", "2023", "2024"],
      along: "Year",
      row: "club/clubs",
      title: "Membership halved between 2019 and 2024",
      note: ["Estimated that year", "Members", "2020"],
      tested: "Six years of membership lists",
    }),
    lies: ["Membership doubled between 2019 and 2024", "Membership was highest in 2024", "Membership rose every year"],
  },
  {
    id: "half terms with short names",
    files: [
      md("Lateness peaked before Christmas in Year 8 and stayed flat in Year 10."),
      csv("late.csv", [
        ["Year", "Aut 1", "Aut 2", "Spr 1", "Spr 2", "Sum 1", "Sum 2"],
        [8, 14, 33, 21, 18, 15, 16],
        [10, 12, 13, 11, 12, 13, 12],
      ]),
    ],
    a: ans(
      "lines",
      "Late marks",
      [
        ["Year 8", "14", "33", "21", "18", "15", "16"],
        ["Year 10", "12", "13", "11", "12", "13", "12"],
      ],
      {
        across: ["Aut 1", "Aut 2", "Spr 1", "Spr 2", "Sum 1", "Sum 2"],
        along: "Half term",
        row: "year group/year groups",
        strong: ["Year 8"],
        title: "Year 8 lateness peaked before Christmas, then fell back",
        note: ["The dark mornings", "Year 8", "Aut 2"],
        tested: "Late marks in six half terms",
      },
    ),
    lies: [
      "Year 10 lateness peaked before Christmas, then fell back",
      "Year 8 lateness was lowest before Christmas",
      "Year 10 was late more often than Year 8",
    ],
  },
  {
    id: "age bands with both kinds of dash",
    files: [
      md("Older people were likelier to have written a will: 41 of 60 people aged 65 or over had, against 6 of 58 aged 18–34."),
      csv("wills.csv", [
        ["Age", "Has a will", "Asked"],
        ["18-34", 6, 58],
        ["35-64", 29, 71],
        ["65+", 41, 60],
      ]),
    ],
    a: ans(
      "shares",
      "People with a will",
      [
        ["18–34", "6", "58"],
        ["35–64", "29", "71"],
        ["65 or over", "41", "60"],
      ],
      {
        across: ["Has a will", "Asked"],
        row: "age group/age groups",
        strong: ["65 or over"],
        title: "Two in three people aged 65 or over had written a will",
        tested: "189 people asked in three age groups",
      },
    ),
    lies: [
      "Two in three people aged 18–34 had written a will",
      "People aged 18–34 were the likeliest to have written a will",
      "Fewer people aged 65 or over had a will than those aged 35–64",
    ],
  },
  {
    id: "answers on a five-step scale",
    files: [
      md(
        "Most people agreed the park felt safe in the day and few did at night.\n\n| | Strongly agree | Agree | Neither | Disagree | Strongly disagree |\n|---|---|---|---|---|---|\n| Safe by day | 38 | 31 | 9 | 4 | 2 |\n| Safe after dark | 5 | 12 | 14 | 30 | 23 |",
      ),
    ],
    a: ans(
      "lines",
      "People",
      [
        ["Safe by day", "38", "31", "9", "4", "2"],
        ["Safe after dark", "5", "12", "14", "30", "23"],
      ],
      {
        across: ["Strongly agree", "Agree", "Neither", "Disagree", "Strongly disagree"],
        along: "Answer",
        row: "question/questions",
        title: "Most people felt safe in the park by day and few after dark",
        tested: "84 people asked in the park",
      },
    ),
    lies: [],
  },
  {
    id: "letters for footnotes in the write-up's own table",
    files: [
      md(
        "Table 2. Water use\n\n| House | Litres a day^a | People |\n|---|---|---|\n| Terrace | 312^b | 3 |\n| Flat | 148 | 1 |\n| Semi | 405 | 4 |\n| Detached | 596^c | 5 |\n\na. Read from the meter. b. Two readings missed. c. Garden watered twice.\n\nBigger households used more water.",
      ),
    ],
    a: ans(
      "cloud",
      "Water use against people",
      [
        ["Terrace", "3", "312"],
        ["Flat", "1", "148"],
        ["Semi", "4", "405"],
        ["Detached", "5", "596"],
      ],
      {
        across: ["People", "Water use, litres a day"],
        row: "house/houses",
        title: "Homes with more people used more water",
        tested: "Meter readings from four homes",
      },
    ),
    lies: ["Homes with more people used less water", "The flat used the most water"],
  },
  {
    id: "a notebook's printed averages",
    files: [
      md("Listening to music made no odds to typing speed, but talk radio slowed people down."),
      file(
        "typing.ipynb",
        JSON.stringify({
          cells: [
            {
              cell_type: "code",
              source: ["df.groupby('condition').wpm.agg(['mean','count']).round(1)"],
              outputs: [
                {
                  output_type: "execute_result",
                  data: {
                    "text/plain": [
                      "            mean  count\n",
                      "condition              \n",
                      "music       52.3     20\n",
                      "silence     52.9     20\n",
                      "talk        44.8     20",
                    ],
                  },
                },
              ],
            },
          ],
          metadata: {},
          nbformat: 4,
          nbformat_minor: 5,
        }),
      ),
    ],
    a: ans(
      "dots",
      "Mean typing speed, words a minute",
      [
        ["Silence", "52.9"],
        ["Music", "52.3"],
        ["Talk radio", "44.8"],
      ],
      {
        row: "sound/sounds",
        strong: ["Talk radio"],
        title: "Talk radio slowed typing and music didn't",
        tested: "20 people typed in three conditions",
      },
    ),
    lies: ["Music slowed typing and talk radio didn't", "Talk radio made people type faster than silence", "Typing was slowest in silence"],
  },
  {
    id: "names spelt one way in the file and another in the write-up",
    files: [
      md("Lavender drew the most bees, then borage. Marigolds drew hardly any."),
      csv("bees.csv", [
        ["plant", "bees in 10 min"],
        ["lavander", 34],
        ["Borage ", 27],
        ["marygold", 3],
        ["foxglove", 15],
      ]),
    ],
    a: ans(
      "dots",
      "Bees in 10 minutes",
      [
        ["Lavender", "34"],
        ["Borage", "27"],
        ["Marigold", "3"],
        ["Foxglove", "15"],
      ],
      {
        row: "plant/plants",
        strong: ["Lavender"],
        title: "Lavender drew the most bees, 34 in ten minutes",
        tested: "Ten minutes watching each of four plants",
      },
    ),
    lies: ["Marigold drew the most bees", "Foxglove drew more bees than borage", "Lavender drew the most bees, 27 in ten minutes"],
  },
  {
    id: "names a reader would know, for names in brackets",
    files: [
      md("T1 (no shade), T2 (50% net) and T3 (80% net) were grown side by side for the trial. Lettuce under the 50% net weighed the most."),
      csv("lettuce.csv", [
        ["Treatment", "Fresh weight g"],
        ["T1 (no shade)", 118],
        ["T2 (50% net)", 164],
        ["T3 (80% net)", 97],
      ]),
    ],
    a: ans(
      "dots",
      "Fresh weight, g",
      [
        ["Full sun", "118"],
        ["Half shade", "164"],
        ["Deep shade", "97"],
      ],
      { row: "bed/beds", strong: ["Half shade"], title: "Lettuce grew heaviest in half shade", tested: "Three beds side by side" },
    ),
    mended: ["T1 (no shade)"],
    lies: ["Lettuce grew heaviest in deep shade", "Full sun gave lighter lettuce than deep shade"],
  },
  {
    id: "very small numbers in powers of ten",
    files: [
      md("The coated wire let the least current leak."),
      csv("leak.csv", [
        ["Coating", "Leakage (A)"],
        ["None", "3.2E-05"],
        ["Varnish", "4.1E-06"],
        ["Epoxy", "7.5E-07"],
      ]),
    ],
    a: ans(
      "dots",
      "Leakage current, A",
      [
        ["None", "3.2E-05"],
        ["Varnish", "4.1E-06"],
        ["Epoxy", "7.5E-07"],
      ],
      { row: "coating/coatings", strong: ["Epoxy"], title: "Epoxy let the least current leak", tested: "Three coatings at the same voltage" },
    ),
    lies: ["Varnish let the least current leak", "Epoxy leaked more than bare wire"],
  },
  {
    id: "temperatures below nothing, with a true minus sign",
    files: [
      md(
        "Salt kept the road wet at −4 °C while the plain road froze.\n\n| Road | Freezing point, °C |\n|---|---|\n| Plain | 0 |\n| Rock salt | −7 |\n| Brine | −11 |",
      ),
    ],
    a: ans(
      "dots",
      "Freezing point, °C",
      [
        ["Plain", "0"],
        ["Rock salt", "−7"],
        ["Brine", "−11"],
      ],
      {
        row: "treatment/treatments",
        strong: ["Brine"],
        title: "Brine kept water from freezing down to −11 °C",
        tested: "Three samples cooled in a freezer",
      },
    ),
    lies: ["Rock salt kept water from freezing down to −11 °C", "Plain water froze at a lower temperature than brine"],
  },
  {
    id: "finishing places",
    files: [
      md("Our crew moved up from 6th to 2nd over the season."),
      csv("regatta.csv", [
        ["Race", "Our place", "Boats"],
        ["1", "6th", 9],
        ["2", "5th", 9],
        ["3", "5th", 8],
        ["4", "3rd", 9],
        ["5", "2nd", 9],
      ]),
    ],
    a: ans("lines", "Finishing place", [["Our crew", "6th", "5th", "5th", "3rd", "2nd"]], {
      across: ["1", "2", "3", "4", "5"],
      along: "Race",
      row: "crew/crews",
      title: "Our crew climbed from 6th to 2nd over five races",
      note: ["First race with the new cox", "Our crew", "4"],
      tested: "Five races in one season",
    }),
    left: ["Boats"],
    lies: ["Our crew slipped from 2nd to 6th over five races", "Our crew won the last race"],
  },
  {
    id: "pence beside pounds",
    files: [
      md("Own brand is cheaper for all four basics."),
      csv("basket.csv", [
        ["Item", "Own brand", "Big brand"],
        ["Beans", "39p", "£1.40"],
        ["Bread", "75p", "£1.35"],
        ["Rice", "£1.10", "£2.60"],
        ["Tea", "£1.25", "£3.10"],
      ]),
    ],
    a: ans(
      "pairs",
      "Price, £",
      [
        ["Beans", "39p", "£1.40"],
        ["Bread", "75p", "£1.35"],
        ["Rice", "£1.10", "£2.60"],
        ["Tea", "£1.25", "£3.10"],
      ],
      {
        across: ["Own brand", "Big brand"],
        row: "item/items",
        strong: ["Tea"],
        title: "Own brand was cheaper for all four basics",
        note: ["The biggest gap", "Tea", "Big brand"],
        tested: "Shelf prices for four basics",
      },
    ),
    lies: [
      "Big brand was cheaper for all four basics",
      "Own brand was cheaper for only two of four basics",
      "Own brand bread cost more than big brand bread",
    ],
  },
  {
    id: "a title line, a blank line and an average at the foot",
    files: [
      md("Goalkeepers reacted quickest."),
      csv("reaction.csv", [
        ["Reaction times, summer camp, DRAFT"],
        [""],
        ["Position", "Mean (ms)"],
        ["Goalkeeper", 212],
        ["Defender", 247],
        ["Midfield", 239],
        ["Forward", 226],
        ["Average", 231],
      ]),
    ],
    a: ans(
      "dots",
      "Mean reaction time, ms",
      [
        ["Goalkeeper", "212"],
        ["Defender", "247"],
        ["Midfield", "239"],
        ["Forward", "226"],
      ],
      {
        row: "position/positions",
        strong: ["Goalkeeper"],
        title: "Goalkeepers reacted quickest, in 212 ms",
        tested: "Four playing positions at one summer camp",
      },
    ),
    lies: ["Defenders reacted quickest", "Goalkeepers reacted quickest, in 226 ms", "Forwards reacted slower than midfielders"],
  },
  {
    id: "two measures for eight towns",
    files: [
      md("Towns further from the sea had colder winters."),
      csv("towns.csv", [
        ["Town", "Miles from sea", "Jan low"],
        ["Whitby", 0, 2.9],
        ["Malton", 19, 1.4],
        ["York", 38, 0.9],
        ["Selby", 44, 0.8],
        ["Leeds", 60, 0.2],
        ["Bradford", 66, "-0.3"],
        ["Skipton", 48, "-0.1"],
        ["Filey", 0, 2.7],
      ]),
    ],
    a: ans(
      "cloud",
      "Winter cold against distance from the sea",
      [
        ["Whitby", "0", "2.9"],
        ["Malton", "19", "1.4"],
        ["York", "38", "0.9"],
        ["Selby", "44", "0.8"],
        ["Leeds", "60", "0.2"],
        ["Bradford", "66", "-0.3"],
        ["Skipton", "48", "-0.1"],
        ["Filey", "0", "2.7"],
      ],
      {
        across: ["Miles from the sea", "January low, °C"],
        row: "town/towns",
        title: "Towns further from the sea had colder January nights",
        note: ["Coldest of the eight", "Bradford"],
        tested: "Average January lows in eight towns",
      },
    ),
    lies: ["Towns further from the sea had warmer January nights", "Whitby had the coldest January nights"],
    wrong: [["Coldest of the eight", "Whitby"]],
  },
  {
    id: "dates in an essay",
    files: [
      md(
        "The Peasants' Revolt had long roots. The Black Death reached England in June 1348. The Statute of Labourers froze wages in 1351. The third poll tax was voted in November 1380. The revolt broke out in May 1381 and Tyler was killed on 15 June 1381.",
      ),
    ],
    a: ans(
      "dates",
      "When it happened",
      [
        ["Black Death reaches England", "June 1348"],
        ["Statute of Labourers", "1351"],
        ["Third poll tax", "November 1380"],
        ["Revolt breaks out", "May 1381"],
        ["Tyler killed", "15 June 1381"],
      ],
      {
        row: "event/events",
        strong: ["Third poll tax"],
        title: "The revolt came six months after the third poll tax",
        tested: "Five dates from the chronicles and statutes",
      },
    ),
    lies: [
      "The revolt came before the third poll tax",
      "The Statute of Labourers came after the revolt",
      "Tyler was killed before the revolt broke out",
    ],
  },
  {
    id: "two tables, one over the other, with the same names",
    files: [
      md("Practice helped the left hand more than the right."),
      csv("hands.csv", [
        ["Before practice"],
        ["Hand", "Hits out of 50"],
        ["Left", 18],
        ["Right", 37],
        [""],
        ["After practice"],
        ["Hand", "Hits out of 50"],
        ["Left", 31],
        ["Right", 41],
      ]),
    ],
    a: ans(
      "pairs",
      "Hits out of 50",
      [
        ["Left hand", "18", "31"],
        ["Right hand", "37", "41"],
      ],
      {
        across: ["Before practice", "After practice"],
        row: "hand/hands",
        strong: ["Left hand"],
        title: "Practice helped the left hand more than the right",
        note: ["Thirteen more hits", "Left hand", "After practice"],
        tested: "50 throws with each hand, before and after",
      },
    ),
    lies: [
      "Practice helped the right hand more than the left",
      "The left hand hit less often after practice",
      "The left hand beat the right after practice",
    ],
  },
];
void serial;
