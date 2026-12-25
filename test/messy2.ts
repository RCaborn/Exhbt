import { book, csv, file, serial } from "./book";
import { ans, md, type Case } from "./messy";

/** The second half of the made-up projects, written after the rules had been set on the first. */
export const MESSY2: Case[] = [
  {
    id: "a pupil who was away for the second test",
    files: [
      md("Seven of us did a plank before and after four weeks of core training. Ollie was ill for the second one."),
      csv("plank.csv", [
        ["Name", "Week 0 (s)", "Week 4 (s)"],
        ["Asha", 41, 66],
        ["Ben", 72, 95],
        ["Cai", 35, 58],
        ["Dee", 90, 88],
        ["Ollie", 54, "abs"],
        ["Priya", 61, 83],
        ["Sam", 48, 70],
      ]),
    ],
    a: ans(
      "pairs",
      "Plank time, seconds",
      [
        ["Asha", "41", "66"],
        ["Ben", "72", "95"],
        ["Cai", "35", "58"],
        ["Dee", "90", "88"],
        ["Ollie", "54", ""],
        ["Priya", "61", "83"],
        ["Sam", "48", "70"],
      ],
      {
        across: ["Week 0", "Week 4"],
        row: "person/people",
        title: "Five of six people held a plank longer after four weeks",
        note: ["The only one to slip", "Dee", "Week 4"],
        tested: "Six people timed before and after core training",
      },
    ),
    lies: [
      "All six people held a plank longer after four weeks",
      "Two of six people held a plank longer after four weeks",
      "Dee gained the most from core training",
    ],
    wrong: [["The only one to slip", "Ben", "Week 4"]],
  },
  {
    id: "rounded in the write-up, full in the file",
    files: [
      md("Compost beds held about 31% water and plain soil about 18%."),
      csv("moisture.csv", [
        ["bed", "moisture_pct"],
        ["compost", 31.27],
        ["plain soil", 17.94],
        ["sand mix", 9.61],
      ]),
    ],
    a: ans(
      "dots",
      "Water held, %",
      [
        ["Compost", "31.27"],
        ["Plain soil", "17.94"],
        ["Sand mix", "9.61"],
      ],
      { row: "bed/beds", strong: ["Compost"], title: "Compost held the most water of three beds", tested: "One reading from each of three beds" },
    ),
    lies: ["Sand mix held the most water of three beds", "Plain soil held more water than compost"],
  },
  {
    id: "a tally by weekday with the days cut short",
    files: [
      md("The clinic's no-shows bunch at the start of the week."),
      csv("noshow.csv", [
        ["", "M", "Tu", "W", "Th", "F"],
        ["Booked", 40, 42, 38, 41, 39],
        ["Missed", 11, 7, 4, 3, 5],
      ]),
    ],
    a: ans(
      "shares",
      "Missed appointments",
      [
        ["Monday", "11", "40"],
        ["Tuesday", "7", "42"],
        ["Wednesday", "4", "38"],
        ["Thursday", "3", "41"],
        ["Friday", "5", "39"],
      ],
      {
        across: ["Missed", "Booked"],
        row: "day/days",
        strong: ["Monday"],
        title: "Patients missed more Monday appointments than any other day's",
        tested: "200 bookings in one week",
      },
    ),
    lies: [
      "Patients missed more Friday appointments than any other day's",
      "Most Monday appointments were missed",
      "Thursday had more missed appointments than Tuesday",
    ],
  },
  {
    id: "doses that go up ten times a step",
    files: [
      md("Growth stopped at the highest dose of copper."),
      csv("copper.csv", [
        ["Copper (mg/l)", "Root length (mm)"],
        ["0.01", 48],
        ["0.1", 47],
        ["1", 39],
        ["10", 12],
        ["100", 0],
      ]),
    ],
    a: ans("lines", "Root length, mm", [["Roots", "48", "47", "39", "12", "0"]], {
      across: ["0.01", "0.1", "1", "10", "100"],
      along: "Copper, mg/l",
      row: "root/roots",
      title: "Roots stopped growing at 100 mg/l of copper",
      note: ["Growth falls away from here", "Roots", "1"],
      tested: "Five strengths of copper solution",
    }),
    lies: ["Roots grew longer with more copper", "Roots were longest at 100 mg/l of copper"],
  },
  {
    id: "accents, an ampersand and a comma in the names",
    files: [
      md("Café Nérò sold the most, ahead of Bread & Butter."),
      csv("cafes.csv", [
        ["Café", "Coffees, Sat"],
        ["Café Nérò", 312],
        ["Bread & Butter", 268],
        ["Tea, Cake & Co", 141],
      ]),
    ],
    a: ans(
      "dots",
      "Coffees sold on Saturday",
      [
        ["Café Nérò", "312"],
        ["Bread &amp; Butter", "268"],
        ["Tea, Cake & Co", "141"],
      ],
      { row: "café/cafés", strong: ["Café Nérò"], title: "Café Nérò sold the most coffees on Saturday", tested: "Three cafés on one Saturday" },
    ),
    lies: ["Tea, Cake & Co sold the most coffees on Saturday", "Bread & Butter outsold Café Nérò"],
  },
  {
    id: "who, when and what typed over the table",
    files: [
      md("Shade cooled the pavement by 14 degrees."),
      csv("pavement.csv", [
        ["Name:", "K. Osei", ""],
        ["Date:", "12/07/2024", ""],
        ["Kit:", "infra-red thermometer", ""],
        ["", "", ""],
        ["Spot", "Surface temp (°C)", "Air temp (°C)"],
        ["Full sun", 47.2, 26.1],
        ["Tree shade", 33.1, 25.8],
        ["Awning", 35.6, 25.9],
      ]),
    ],
    a: ans(
      "dots",
      "Surface temperature, °C",
      [
        ["Full sun", "47.2"],
        ["Tree shade", "33.1"],
        ["Awning", "35.6"],
      ],
      {
        row: "spot/spots",
        strong: ["Tree shade"],
        title: "Pavement under a tree was 14 degrees cooler than in full sun",
        tested: "Three spots measured on one July day",
      },
    ),
    left: ["Air temp (°C)"],
    lies: ["Pavement under a tree was 14 degrees hotter than in full sun", "Pavement under the awning was the coolest"],
  },
  {
    id: "every shop added up in the middle",
    files: [
      md("Leith sells the most of our three shops."),
      csv("shops.csv", [
        ["Shop", "Sales"],
        ["Leith", "£8,410"],
        ["All shops", "£19,260"],
        ["Morningside", "£6,120"],
        ["Portobello", "£4,730"],
      ]),
    ],
    a: ans(
      "dots",
      "Sales, £",
      [
        ["Leith", "£8,410"],
        ["Morningside", "£6,120"],
        ["Portobello", "£4,730"],
      ],
      {
        row: "shop/shops",
        strong: ["Leith"],
        title: "Leith sold more than either of the other two shops",
        tested: "One month's sales in three shops",
      },
    ),
    lies: ["Portobello sold more than Morningside", "Morningside sold the most of the three shops"],
  },
  {
    id: "dates kept as Excel's own numbers",
    files: [
      md("The candle lost wax steadily."),
      book("candle.xlsx", [
        {
          name: "Sheet1",
          rows: [
            ["Date", "Mass g"],
            [{ v: serial("2024-11-04"), f: "dd/mm/yyyy" }, 210],
            [{ v: serial("2024-11-05"), f: "dd/mm/yyyy" }, 188],
            [{ v: serial("2024-11-07"), f: "dd/mm/yyyy" }, 151],
            [{ v: serial("2024-11-11"), f: "dd/mm/yyyy" }, 74],
          ],
        },
      ]),
    ],
    a: ans("lines", "Candle mass, g", [["Candle", "210", "188", "151", "74"]], {
      across: ["04/11/2024", "05/11/2024", "07/11/2024", "11/11/2024"],
      along: "Date",
      row: "candle/candles",
      title: "The candle lost 136 g in a week",
      tested: "One candle weighed four times",
    }),
    lies: ["The candle gained 136 g in a week", "The candle was lightest on the first day"],
  },
  {
    id: "changes in percentage points with plus signs",
    files: [
      md(
        "Turnout rose most where the polling station stayed open late.\n\n| Ward | 2019 | 2023 | Change |\n|---|---|---|---|\n| Abbey | 31.2% | 38.9% | +7.7 pp |\n| Central | 29.8% | 30.1% | +0.3 pp |\n| Riverside | 36.0% | 34.4% | −1.6 pp |",
      ),
    ],
    a: ans(
      "pairs",
      "Turnout, %",
      [
        ["Abbey", "31.2%", "38.9%"],
        ["Central", "29.8%", "30.1%"],
        ["Riverside", "36.0%", "34.4%"],
      ],
      {
        across: ["2019", "2023"],
        row: "ward/wards",
        strong: ["Abbey"],
        title: "Turnout rose most in Abbey, where the station opened late",
        tested: "Council election turnout in three wards",
      },
    ),
    lies: ["Turnout rose most in Riverside", "Turnout fell in Abbey", "Turnout rose in all three wards"],
  },
  {
    id: "one line for each group and week",
    files: [
      md("The interval group got fitter faster than the steady group."),
      csv("fitness_summary.csv", [
        ["group", "week", "mean_vo2"],
        ["interval", 0, 38.1],
        ["interval", 4, 41.0],
        ["interval", 8, 44.6],
        ["steady", 0, 38.4],
        ["steady", 4, 39.5],
        ["steady", 8, 40.7],
      ]),
    ],
    a: ans(
      "lines",
      "Mean VO₂ max, ml/kg/min",
      [
        ["Interval", "38.1", "41.0", "44.6"],
        ["Steady", "38.4", "39.5", "40.7"],
      ],
      {
        across: ["0", "4", "8"],
        along: "Week",
        row: "group/groups",
        strong: ["Interval"],
        title: "Interval training raised fitness more than steady running",
        note: ["Up from 38.1", "Interval", "8"],
        tested: "Two groups tested at weeks 0, 4 and 8",
      },
    ),
    lies: [
      "Steady running raised fitness more than interval training",
      "Interval training lowered fitness",
      "The steady group finished fitter than the interval group",
    ],
  },
  {
    id: "points of the compass by one letter",
    files: [
      md("The north wall is the coldest."),
      csv("walls.csv", [
        ["Wall", "U-value"],
        ["N", 2.1],
        ["E", 1.7],
        ["S", 1.2],
        ["W", 1.6],
      ]),
    ],
    a: ans(
      "dots",
      "Heat lost through the wall, U-value",
      [
        ["North wall", "2.1"],
        ["East wall", "1.7"],
        ["South wall", "1.2"],
        ["West wall", "1.6"],
      ],
      { row: "wall/walls", strong: ["North wall"], title: "The north wall lost the most heat", tested: "One sensor on each of four walls" },
    ),
    lies: ["The south wall lost the most heat", "The west wall lost more heat than the east wall"],
  },
  {
    id: "notes that start with a hash",
    files: [
      md("Bread left out grew mould first in the bathroom."),
      file("mould.csv", "# mould experiment, group 4\n# day = first day mould was seen\nroom,day\nbathroom,4\nkitchen,6\nbedroom,9\nfridge,21\n"),
    ],
    a: ans(
      "dots",
      "First day mould was seen",
      [
        ["Bathroom", "4"],
        ["Kitchen", "6"],
        ["Bedroom", "9"],
        ["Fridge", "21"],
      ],
      {
        row: "room/rooms",
        strong: ["Bathroom"],
        title: "Bread went mouldy soonest in the bathroom, on day 4",
        tested: "Four slices checked every day",
      },
    ),
    lies: ["Bread went mouldy soonest in the fridge", "Bread lasted longest in the bathroom", "Bread went mouldy in the bedroom before the kitchen"],
  },
  {
    id: "one number that fits two names",
    files: [md("The oak and the ash both had 14 galls on the branch we counted, the willow 5 and the elm 9.")],
    a: ans(
      "dots",
      "Galls on one branch",
      [
        ["Oak", "14"],
        ["Ash", "14"],
        ["Willow", "5"],
        ["Elm", "9"],
      ],
      { row: "tree/trees", title: "Oak and ash had more galls than willow or elm", tested: "One branch counted on each of four trees" },
    ),
    lies: ["Willow had more galls than oak", "Elm had the most galls"],
  },
  {
    id: "bus times from the write-up alone",
    files: [
      md(
        "I timed the 36 for two weeks. On school days it took 24 minutes on average to reach the station, and in half term it took 17. The timetable allows 20 minutes.",
      ),
    ],
    a: ans(
      "dots",
      "Average journey to the station, minutes",
      [
        ["School days", "24"],
        ["Half term", "17"],
      ],
      {
        row: "week/weeks",
        strong: ["School days"],
        limit: ["20", "Timetable", "values"],
        title: "The 36 bus only missed its 20-minute timetable on school days",
        tested: "The 36 bus timed for two weeks",
      },
    ),
    lies: [
      "The 36 bus only missed its 20-minute timetable in half term",
      "The 36 bus met its 20-minute timetable on school days",
      "The 36 bus took longer in half term",
    ],
  },
  {
    id: "names that hold their own numbers",
    files: [
      md("Room 12 is the stuffiest."),
      csv("co2.csv", [
        ["Room", "CO2 ppm"],
        ["Room 4", 910],
        ["Room 7", 1240],
        ["Room 12", 1985],
        ["Hall", 640],
      ]),
    ],
    a: ans(
      "dots",
      "Carbon dioxide, ppm",
      [
        ["Room 4", "910"],
        ["Room 7", "1240"],
        ["Room 12", "1985"],
        ["Hall", "640"],
      ],
      {
        row: "room/rooms",
        strong: ["Room 12"],
        limit: ["1500", "Guideline", "values"],
        title: "Room 12 was the stuffiest of four rooms",
        tested: "One reading at the end of a lesson",
      },
    ),
    lies: ["Room 4 was the stuffiest of four rooms", "The hall was stuffier than Room 7"],
  },
  {
    id: "a limit the write-up gives",
    files: [
      md("The guideline for a classroom is 1,500 ppm of carbon dioxide at most. Two of our five rooms went over it."),
      csv("rooms.csv", [
        ["Room", "Peak CO2 (ppm)"],
        ["Art", 1210],
        ["Music", 1730],
        ["Maths 1", 1480],
        ["Maths 2", 2050],
        ["Library", 820],
      ]),
    ],
    a: ans(
      "dots",
      "Peak carbon dioxide, ppm",
      [
        ["Art", "1210"],
        ["Music", "1730"],
        ["Maths 1", "1480"],
        ["Maths 2", "2050"],
        ["Library", "820"],
      ],
      {
        row: "room/rooms",
        limit: ["1,500", "Classroom guideline", "values"],
        title: "Two of five rooms went over the 1,500 ppm guideline",
        note: ["The worst room", "Maths 2"],
        tested: "Peak reading over one day in five rooms",
      },
    ),
    lies: [
      "Three of five rooms went over the 1,500 ppm guideline",
      "Every room stayed under the 1,500 ppm guideline",
      "Maths 1 went over the 1,500 ppm guideline",
    ],
  },
  {
    id: "a heading over two lines of the sheet",
    files: [
      md("The drained field had more worms."),
      csv("worms.csv", [
        ["Field", "Worms", "Worms"],
        ["", "in spring", "in autumn"],
        ["Drained", 23, 31],
        ["Undrained", 9, 14],
      ]),
    ],
    a: ans(
      "pairs",
      "Worms in one pit",
      [
        ["Drained", "23", "31"],
        ["Undrained", "9", "14"],
      ],
      {
        across: ["Spring", "Autumn"],
        row: "field/fields",
        strong: ["Drained"],
        title: "The drained field had at least twice as many worms",
        tested: "One pit dug in each field, twice",
      },
    ),
    lies: ["The undrained field had at least twice as many worms", "Both fields had fewer worms in autumn"],
  },
  {
    id: "the same names in two tables, for two things",
    files: [
      md(
        "Walkers were quickest door to door but cyclists went furthest.\n\n**Table 1. Minutes door to door**\n\n| How | Minutes |\n|---|---|\n| Walk | 14 |\n| Cycle | 19 |\n| Bus | 33 |\n\n**Table 2. Miles travelled**\n\n| How | Miles |\n|---|---|\n| Walk | 0.7 |\n| Cycle | 3.4 |\n| Bus | 2.9 |",
      ),
    ],
    a: ans(
      "dots",
      "Time door to door, minutes",
      [
        ["Walk", "14"],
        ["Cycle", "19"],
        ["Bus", "33"],
      ],
      { row: "way/ways", strong: ["Walk"], title: "Walkers got to school quickest, in 14 minutes", tested: "Three ways of getting to one school" },
    ),
    lies: ["Bus users got to school quickest", "Walkers got to school quickest, in 19 minutes", "Cycling took longer than the bus"],
  },
  {
    id: "a number and its share in one cell",
    files: [
      md(
        "Cats were rehomed faster than dogs.\n\n| Animal | Taken in | Rehomed in a month |\n|---|---|---|\n| Cats | 54 | 41 (76%) |\n| Dogs | 38 | 17 (45%) |\n| Rabbits | 12 | 5 (42%) |",
      ),
    ],
    a: ans(
      "shares",
      "Animals rehomed in a month",
      [
        ["Cats", "41", "54"],
        ["Dogs", "17", "38"],
        ["Rabbits", "5", "12"],
      ],
      {
        across: ["Rehomed", "Taken in"],
        row: "animal/animals",
        strong: ["Cats"],
        title: "Three in four cats found a home within a month",
        tested: "104 animals taken in at one shelter",
      },
    ),
    lies: [
      "Three in four dogs found a home within a month",
      "Dogs were likelier to find a home than cats",
      "Most rabbits found a home within a month",
    ],
  },
  {
    id: "a table of three years with the newest first",
    files: [
      md("Hedgehog sightings have fallen every year since 2021."),
      csv("hedgehogs.csv", [
        ["Year", "Sightings"],
        ["2024", 38],
        ["2023", 52],
        ["2022", 71],
        ["2021", 96],
      ]),
    ],
    a: ans("lines", "Hedgehog sightings", [["Sightings", "96", "71", "52", "38"]], {
      across: ["2021", "2022", "2023", "2024"],
      along: "Year",
      row: "village/villages",
      title: "Hedgehog sightings fell every year from 2021 to 2024",
      tested: "One village's sightings log",
    }),
    lies: ["Hedgehog sightings rose every year from 2021 to 2024", "Hedgehog sightings were highest in 2024"],
  },
  {
    id: "marks lost, where less is better",
    files: [
      md("Typing with two fingers was slower but no less accurate."),
      csv("errors.csv", [
        ["Style", "Errors per 100 words", "Words per minute"],
        ["Two fingers", 3.1, 27],
        ["Touch typing", 3.0, 51],
        ["Thumbs on a phone", 6.4, 34],
      ]),
    ],
    a: ans(
      "dots",
      "Errors in 100 words",
      [
        ["Two fingers", "3.1"],
        ["Touch typing", "3.0"],
        ["Thumbs on a phone", "6.4"],
      ],
      {
        row: "style/styles",
        strong: ["Thumbs on a phone"],
        title: "Typing on a phone doubled the number of errors",
        tested: "Three typing styles, 100 words each",
      },
    ),
    left: ["Words per minute"],
    lies: ["Typing on a phone halved the number of errors", "Two-finger typing made the most errors"],
  },
  {
    id: "two sheets that split one comparison",
    files: [
      md("The new filter took out more grit than the old one at each flow rate."),
      book("filters.xlsx", [
        {
          name: "Old filter",
          rows: [
            ["Flow l/min", "Grit out %"],
            [2, 81],
            [4, 74],
            [6, 62],
          ],
        },
        {
          name: "New filter",
          rows: [
            ["Flow l/min", "Grit out %"],
            [2, 90],
            [4, 88],
            [6, 85],
          ],
        },
      ]),
    ],
    a: ans(
      "lines",
      "Grit removed, %",
      [
        ["Old filter", "81", "74", "62"],
        ["New filter", "90", "88", "85"],
      ],
      {
        across: ["2", "4", "6"],
        along: "Flow, l/min",
        row: "filter/filters",
        strong: ["New filter"],
        title: "The new filter held up at higher flows and the old one didn't",
        note: ["Down only five points", "New filter", "6"],
        tested: "Two filters at three flow rates",
      },
    ),
    lies: ["The old filter took out more grit than the new one", "The new filter got better at higher flows"],
  },
  {
    id: "a decade of figures with one missing",
    files: [
      md("Apprenticeship starts have halved in ten years. The 2020 count was never published."),
      csv("starts.csv", [
        ["Year", "Starts"],
        ["2014", "4,310"],
        ["2016", "3,905"],
        ["2018", "3,120"],
        ["2020", "n/a"],
        ["2022", "2,480"],
        ["2024", "2,150"],
      ]),
    ],
    a: ans("lines", "Apprenticeship starts", [["Starts", "4,310", "3,905", "3,120", "", "2,480", "2,150"]], {
      across: ["2014", "2016", "2018", "2020", "2022", "2024"],
      along: "Year",
      row: "county/counties",
      title: "Apprenticeship starts halved between 2014 and 2024",
      tested: "County figures for every second year",
    }),
    lies: ["Apprenticeship starts doubled between 2014 and 2024", "Apprenticeship starts recovered in 2024"],
  },
  {
    id: "prices with thousands gone from the heading",
    files: [
      md("Houses near the new station gained £42,000 in two years."),
      csv("houses.csv", [
        ["Area", "2022 (£000s)", "2024 (£000s)"],
        ["Near the station", 214, 256],
        ["Rest of town", 201, 209],
      ]),
    ],
    a: ans(
      "pairs",
      "Average price, £000s",
      [
        ["Near the station", "214", "256"],
        ["Rest of town", "201", "209"],
      ],
      {
        across: ["2022", "2024"],
        row: "area/areas",
        strong: ["Near the station"],
        title: "House prices near the station rose five times as much",
        tested: "Average prices in two areas, 2022 and 2024",
      },
    ),
    lies: ["House prices near the station fell", "House prices in the rest of town rose most"],
  },
  {
    id: "eight people named only by code",
    files: [
      md("Reaction times slowed for everyone after a night awake."),
      csv("awake.csv", [
        ["ID", "Rested ms", "Awake ms"],
        ["P1", 241, 288],
        ["P2", 262, 301],
        ["P3", 233, 279],
        ["P4", 270, 342],
        ["P5", 255, 290],
        ["P6", 248, 266],
        ["P7", 239, 297],
        ["P8", 281, 330],
      ]),
    ],
    a: ans(
      "pairs",
      "Reaction time, ms",
      [
        ["P1", "241", "288"],
        ["P2", "262", "301"],
        ["P3", "233", "279"],
        ["P4", "270", "342"],
        ["P5", "255", "290"],
        ["P6", "248", "266"],
        ["P7", "239", "297"],
        ["P8", "281", "330"],
      ],
      {
        across: ["Rested", "After a night awake"],
        row: "person/people",
        title: "All eight people reacted slower after a night awake",
        note: ["The biggest slowdown", "P4", "After a night awake"],
        tested: "Eight people tested rested and after a night awake",
      },
    ),
    lies: ["All eight people reacted faster after a night awake", "Only five of eight people reacted slower after a night awake"],
    wrong: [["The biggest slowdown", "P6", "After a night awake"]],
  },
  {
    id: "a poll that adds to a hundred",
    files: [md("Which day should the club meet? 100 people voted: 46 for Tuesday, 31 for Thursday, 23 for Sunday.")],
    a: ans(
      "shares",
      "Votes",
      [
        ["Tuesday", "46", "100"],
        ["Thursday", "31", "100"],
        ["Sunday", "23", "100"],
      ],
      {
        across: ["Votes", "Voters"],
        row: "day/days",
        strong: ["Tuesday"],
        title: "Tuesday was the favourite, but under half chose it",
        tested: "100 votes for three days",
      },
    ),
    lies: ["Sunday was the favourite", "Most people chose Tuesday", "Thursday got more votes than Tuesday"],
  },
  {
    id: "headings in capitals with underscores",
    files: [
      md("Fewer cars came through once the filter went in."),
      csv("TRAFFIC_COUNTS.csv", [
        ["SITE_NAME", "BEFORE_AVG", "AFTER_AVG"],
        ["CHURCH_ST", 812, 403],
        ["MILL_LN", 640, 377],
        ["BYPASS", 2210, 2655],
      ]),
    ],
    a: ans(
      "pairs",
      "Vehicles a day",
      [
        ["Church Street", "812", "403"],
        ["Mill Lane", "640", "377"],
        ["Bypass", "2210", "2655"],
      ],
      {
        across: ["Before", "After"],
        row: "road/roads",
        title: "Traffic fell on two side streets and rose on the bypass",
        note: ["Down by half", "Church Street", "After"],
        tested: "Daily counts at three sites, before and after",
      },
    ),
    lies: ["Traffic rose on two side streets and fell on the bypass", "Traffic fell at all three sites"],
    wrong: [["Down by half", "Bypass", "After"]],
  },
  {
    id: "an experiment with a control in the list",
    files: [
      md("Only the vinegar cleaned the coin better than plain water."),
      csv("coins.csv", [
        ["Liquid", "Shine score /10"],
        ["Water (control)", 3],
        ["Cola", 3],
        ["Vinegar", 8],
        ["Milk", 2],
      ]),
    ],
    a: ans(
      "dots",
      "Shine score, out of 10",
      [
        ["Water", "3"],
        ["Cola", "3"],
        ["Vinegar", "8"],
        ["Milk", "2"],
      ],
      {
        row: "liquid/liquids",
        strong: ["Vinegar"],
        title: "Only vinegar cleaned the coin better than plain water",
        tested: "Four liquids, one coin each, an hour's soak",
      },
    ),
    lies: [
      "Only milk cleaned the coin better than plain water",
      "Cola cleaned the coin better than vinegar",
      "Three liquids cleaned the coin better than plain water",
    ],
  },
  {
    id: "averages of a file with one row a reading",
    files: [
      md("Average pulse was 71 before, 124 straight after and 88 five minutes later."),
      csv("pulse.csv", [
        ["student", "when", "pulse"],
        ...Array.from({ length: 30 }, (_, i) => [
          `S${i + 1}`,
          ["before", "straight after", "five min later"][i % 3]!,
          [71, 124, 88][i % 3]! + [-6, 4, 2, -3, 3, 0, 5, -5, 1, -1][Math.floor(i / 3)]!,
        ]),
      ]),
    ],
    a: ans("lines", "Average pulse, beats a minute", [["Average pulse", "71", "124", "88"]], {
      across: ["Before", "Straight after", "Five minutes later"],
      along: "When",
      row: "class/classes",
      title: "Pulses were still 17 beats up five minutes after exercise",
      note: ["The peak", "Average pulse", "Straight after"],
      tested: "Ten students, three readings",
    }),
    lies: ["Pulses were back to normal five minutes after exercise", "Pulses were highest before exercise"],
    wrong: [["The peak", "Average pulse", "Before"]],
  },
  {
    id: "a slip in the write-up beside the right number in the file",
    files: [
      md("The red filter let 61% of the light through."),
      csv("filters.csv", [
        ["Filter", "Light through (%)"],
        ["Red", 61],
        ["Green", 48],
        ["Blue", 35],
      ]),
    ],
    a: ans(
      "dots",
      "Light let through, %",
      [
        ["Red", "61"],
        ["Green", "48"],
        ["Blue", "35"],
      ],
      {
        row: "filter/filters",
        strong: ["Red"],
        title: "The red filter let the most light through, 61%",
        tested: "Three filters in front of one lamp",
      },
    ),
    lies: [
      "The blue filter let the most light through",
      "The red filter let the most light through, 48%",
      "The green filter let less light through than the blue",
    ],
  },
  {
    id: "a fall written as a plus and a minus",
    files: [
      md(
        "| Crop | Change in yield (%) |\n|---|---|\n| Wheat | -4.1 |\n| Barley | +1.8 |\n| Oats | -0.6 |\n\nYields of wheat dropped most in the dry year.",
      ),
    ],
    a: ans(
      "dots",
      "Change in yield, %",
      [
        ["Wheat", "-4.1"],
        ["Barley", "+1.8"],
        ["Oats", "-0.6"],
      ],
      {
        row: "crop/crops",
        strong: ["Wheat"],
        title: "Wheat yields dropped most in the dry year",
        tested: "Three crops, a dry year against the one before",
      },
    ),
    lies: ["Barley yields dropped most in the dry year", "Yields of all three crops dropped", "Wheat yields rose in the dry year"],
  },
  {
    id: "minutes and seconds",
    files: [
      md("Everyone ran the mile faster in the second month."),
      csv("mile.csv", [
        ["Runner", "Month 1", "Month 2"],
        ["Ana", "7:42", "7:10"],
        ["Bo", "8:05", "7:58"],
        ["Cy", "9:30", "8:49"],
      ]),
    ],
    a: ans(
      "pairs",
      "Mile time, minutes and seconds",
      [
        ["Ana", "7:42", "7:10"],
        ["Bo", "8:05", "7:58"],
        ["Cy", "9:30", "8:49"],
      ],
      {
        across: ["Month 1", "Month 2"],
        row: "runner/runners",
        title: "All three runners ran a faster mile in the second month",
        note: ["41 seconds quicker", "Cy", "Month 2"],
        tested: "Three runners timed a month apart",
      },
    ),
    lies: ["All three runners ran a slower mile in the second month", "Ana ran the slowest mile"],
  },
  {
    id: "a dates list with one that isn't in the write-up's order",
    files: [
      md(
        "Women won the vote in stages. In 1918 those over 30 with property could vote. The Equal Franchise Act of 1928 gave it to all women over 21. Before that, the NUWSS had been formed in 1897 and the WSPU in 1903.",
      ),
    ],
    a: ans(
      "dates",
      "When it happened",
      [
        ["NUWSS formed", "1897"],
        ["WSPU formed", "1903"],
        ["Vote for some women over 30", "1918"],
        ["Vote for all women over 21", "1928"],
      ],
      { row: "event/events", title: "It took 31 years from the NUWSS to an equal vote", tested: "Four dates from the Acts and society records" },
    ),
    lies: ["It took 21 years from the NUWSS to an equal vote", "All women over 21 could vote before the WSPU formed"],
  },
];
