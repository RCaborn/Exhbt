/** Made-up tables for the form `build`, tidy and messy, from many subjects. None is anybody's project. Shared by form-build.mts and the pictures. */
type Case = {
  file: string;
  rows: (string | number)[][];
  report: string;
  title: string;
  strong?: string[];
  measure?: string;
  rowIs?: string;
  rowsAre?: string;
};
export const CASES: Record<string, Case> = {
  // A list with headings between its rows, subtotals, and brackets for a loss.
  hall: {
    file: "hall.csv",
    rows: [
      ["Village hall accounts", "", "", ""],
      ["\u00a3", "2023", "2024", "Change"],
      ["Income", "", "", ""],
      ["Hall hire", "18,200", "15,900", "(2,300)"],
      ["Grants", "12,000", "9,000", "(3,000)"],
      ["Events", "4,150", "6,480", "2,330"],
      ["Total income", "34,350", "31,380", "(2,970)"],
      ["Costs", "", "", ""],
      ["Caretaker", "14,400", "15,300", "900"],
      ["Heating", "6,200", "9,850", "3,650"],
      ["Insurance", "2,100", "2,260", "160"],
      ["Total costs", "22,700", "27,410", "4,710"],
      ["Surplus", "11,650", "3,970", "(7,680)"],
    ],
    report:
      "# Where the hall's surplus went\n\nThe surplus fell from \u00a311,650 to \u00a33,970. Heating cost \u00a33,650 more and grants were \u00a33,000 lower.",
    title: "Heating and lost grants took \u00a36,650 from the surplus",
    strong: ["Heating", "Grants"],
    rowIs: "line",
    rowsAre: "lines",
  },
  // A population between two counts, signs in the file, and an order of its own.
  town: {
    file: "town.csv",
    rows: [
      ["Component", "People"],
      ["Population, 2011", "82,400"],
      ["Births", "+9,150"],
      ["Deaths", "\u22127,820"],
      ["Moved in", "+14,300"],
      ["Moved out", "\u22128,630"],
      ["Population, 2021", "89,400"],
    ],
    report: "# Why the town grew\n\nThe town grew by 7,000 people in ten years. Nearly all of it came from people moving in, 14,300 of them.",
    title: "Moving in added 14,300 people, more than births did",
    strong: ["Moved in"],
    rowIs: "component",
    rowsAre: "components",
  },
  // Energy through a house, none of the signs typed.
  heat: {
    file: "heat.csv",
    rows: [
      ["Stage", "kWh a year"],
      ["Gas burned", 14200],
      ["Lost up the flue", 1850],
      ["Lost through walls", 4300],
      ["Lost through the roof", 2100],
      ["Lost through windows", 1900],
      ["Draughts", 1450],
      ["Heat left for hot water", 2600],
    ],
    report: "# Where the heat goes\n\nOf 14,200 kWh burned, only 2,600 kWh was left for hot water. The walls lost the most, 4,300 kWh.",
    title: "The walls lost more heat than the roof and windows together",
    strong: ["Lost through walls"],
    measure: "Energy, kWh a year",
    rowIs: "loss",
    rowsAre: "losses",
  },
  // Sales down to profit, with totals on the way.
  shop: {
    file: "shop.csv",
    rows: [
      ["Item", "\u00a3000"],
      ["Sales", 512],
      ["Cost of goods", -318],
      ["Gross profit", 194],
      ["Wages", -96],
      ["Rent", -41],
      ["Marketing", -12],
      ["Operating profit", 45],
      ["Interest", -6],
      ["Tax", -8],
      ["Net profit", 31],
    ],
    report: "# What a bike shop keeps\n\nOut of \u00a3512,000 of sales the shop kept \u00a331,000. Goods cost \u00a3318,000 and wages \u00a396,000.",
    title: "The shop kept \u00a331,000 of \u00a3512,000 in sales",
    rowIs: "item",
    rowsAre: "items",
  },
  // A chain with the level it leaves after each step.
  fibre: {
    file: "link.csv",
    rows: [
      ["Component", "Gain or loss, dB", "Level, dBm"],
      ["Transmitter", "", 3],
      ["First connector", -0.5, 2.5],
      ["8 km of fibre", -2.8, -0.3],
      ["Splice", -0.1, -0.4],
      ["Amplifier", 12, 11.6],
      ["24 km of fibre", -8.4, 3.2],
      ["Splitter", -10.5, -7.3],
      ["Last connector", -0.5, -7.8],
    ],
    report:
      "# Is there enough light left?\n\nThe receiver needs \u221220 dBm. The splitter took 10.5 dB, the largest loss on the link, and \u22127.8 dBm reached the far end.",
    title: "The splitter lost 10.5 dB, more than 24 km of fibre",
    strong: ["Splitter"],
    measure: "Level, dBm",
    rowIs: "component",
    rowsAre: "components",
  },
  // Two years with a total, and totals that dwarf the steps.
  jobs: {
    file: "jobs.csv",
    rows: [
      ["Sector", "Jobs in 2019", "Jobs in 2024"],
      ["Retail", 41200, 36900],
      ["Health and care", 52300, 58100],
      ["Hospitality", 23800, 24900],
      ["Manufacturing", 38600, 35200],
      ["Education", 29700, 30600],
      ["Construction", 18900, 20300],
      ["Total", 204500, 206000],
    ],
    report: "# Jobs in one city\n\nThe city had 1,500 more jobs in 2024 than in 2019. Health and care added 5,800 while retail lost 4,300.",
    title: "Health and care gained the 5,800 jobs that hid retail's losses",
    strong: ["Health and care"],
    measure: "Jobs",
    rowIs: "sector",
    rowsAre: "sectors",
  },
  // A long list with favourable and adverse beside it.
  ward: {
    file: "ward.csv",
    rows: [
      ["Budget line", "Plan", "Actual", "Variance", "F/A"],
      ["Contract income", 2400000, 2400000, 0, "F"],
      ["Training income", 60000, 48000, 12000, "A"],
      ["Total income", 2460000, 2448000, 12000, "A"],
      ["Nurses", 1240000, 1198000, 42000, "F"],
      ["Agency nurses", 90000, 236000, 146000, "A"],
      ["Doctors", 410000, 418000, 8000, "A"],
      ["Drugs", 180000, 201000, 21000, "A"],
      ["Dressings", 46000, 44500, 1500, "F"],
      ["Laundry", 22000, 23100, 1100, "A"],
      ["Meals", 71000, 69800, 1200, "F"],
      ["Cleaning", 64000, 65500, 1500, "A"],
      ["Equipment", 38000, 52000, 14000, "A"],
      ["Training", 25000, 9000, 16000, "F"],
      ["Travel", 9000, 7400, 1600, "F"],
      ["Printing", 4000, 4600, 600, "A"],
      ["Total costs", 2199000, 2328900, 129900, "A"],
      ["Surplus", 261000, 119100, 141900, "A"],
    ],
    report:
      "# Why the ward missed its plan\n\nThe ward planned a surplus of \u00a3261,000 and ended the year with \u00a3119,100. Agency nurses cost \u00a3146,000 more than planned.",
    title: "Agency nurses took \u00a3146,000 of the ward's surplus",
    strong: ["Agency nurses"],
    rowIs: "budget line",
    rowsAre: "budget lines",
  },
  // Only the effects are in the table: the two totals are the write-up's.
  trip: {
    file: "notes.csv",
    rows: [
      ["What changed", "Effect on profit, \u00a3"],
      ["Fewer coaches sold", -3150],
      ["Cheaper insurance", 420],
      ["Fuel", -1280],
      ["Extra day trips", 1990],
      ["Driver overtime", -760],
    ],
    report: "# The summer season\n\nWe budgeted for a profit of \u00a39,400. The season made \u00a36,620.",
    title: "Empty coaches cost the season \u00a33,150",
    strong: ["Fewer coaches sold"],
    rowIs: "change",
    rowsAre: "changes",
  },
  // Animals over a year, with nothing over the names and no sign on what left.
  herd: {
    file: "herd.csv",
    rows: [
      ["", "Cattle"],
      ["At the start of the year", 214],
      ["Calves born", 96],
      ["Bought", 18],
      ["Sold", 104],
      ["Died", 9],
      ["At the end of the year", 215],
    ],
    report: "# The herd over a year\n\nThe farm started the year with 214 cattle and ended it with 215, although 104 were sold.",
    title: "Calves replaced almost every animal the farm sold",
    strong: ["Calves born", "Sold"],
    measure: "Cattle",
    rowIs: "change",
    rowsAre: "changes",
  },

  // Water put into the pipes and what was billed, with one word in two for a loss.
  water: {
    file: "water.csv",
    rows: [
      ["Flow", "Ml a day"],
      ["Put into supply", 412],
      ["Leaks in the mains", 61],
      ["Leaks in customers' pipes", 22],
      ["Firefighting and flushing", 6],
      ["Meter errors", 11],
      ["Billed to customers", 312],
    ],
    report: "# Where the water goes\n\nOf 412 Ml a day put into supply only 312 was billed.",
    title: "Leaking mains lost 61 Ml of water a day",
    strong: ["Leaks in the mains"],
    measure: "Water, Ml a day",
    rowIs: "flow",
    rowsAre: "flows",
  },
  // Signs typed in, and a unit no list of units holds.
  carbon: {
    file: "carbon.csv",
    rows: [
      ["Measure", "tCO2e"],
      ["Baseline 2019", 1840],
      ["LED lighting", -160],
      ["Heat pumps", -520],
      ["Fewer flights", -310],
      ["New building", 240],
      ["Footprint 2024", 1090],
    ],
    report: "# A college's footprint\n\nThe footprint fell from 1,840 to 1,090 tCO2e.",
    title: "Heat pumps cut more than flights did",
    strong: ["Heat pumps"],
    rowIs: "measure",
    rowsAre: "measures",
  },
  // One year against the next, with a total of what came in and one of what went out.
  club: {
    file: "club.csv",
    rows: [
      ["Heading", "2022/23 (\u00a3)", "2023/24 (\u00a3)"],
      ["Subscriptions", 8400, 9100],
      ["Match fees", 3100, 2650],
      ["Bar", 5200, 6900],
      ["Total income", 16700, 18650],
      ["Pitch hire", 6200, 7900],
      ["Referees", 1900, 2050],
      ["Kit", 2400, 800],
      ["Total expenditure", 10500, 10750],
      ["Surplus", 6200, 7900],
    ],
    report: "# The club's money\n\nThe surplus rose from \u00a36,200 to \u00a37,900.",
    title: "Bar sales did most to lift the club's surplus",
    strong: ["Bar"],
    rowIs: "heading",
    rowsAre: "headings",
  },
  // Adverse and favourable stuck to the number.
  stand: {
    file: "stand.csv",
    rows: [
      ["", "Budget", "Actual", "Variance"],
      ["Sales", "50,000", "47,500", "2,500 A"],
      ["Materials", "18,000", "19,200", "1,200 A"],
      ["Labour", "14,000", "12,600", "1,400 F"],
      ["Overheads", "9,000", "9,300", "300 A"],
      ["Profit", "9,000", "6,400", "2,600 A"],
    ],
    report: "# A term's trading\n\nProfit was \u00a32,600 below budget.",
    title: "Lost sales explain most of the profit shortfall",
    strong: ["Sales"],
    rowIs: "line",
    rowsAre: "lines",
  },

  // What was tried at each end beside what came of it, and the base in the write-up.
  solar: {
    file: "npv.csv",
    rows: [
      ["Assumption", "Low value", "High value", "NPV at low (\u00a3)", "NPV at high (\u00a3)"],
      ["Electricity price", "18p", "34p", -2100, 9800],
      ["Panel output", "3,100 kWh", "3,900 kWh", 1450, 5600],
      ["Installation cost", "\u00a35,200", "\u00a37,400", 4700, 2500],
      ["Discount rate", "3%", "8%", 5300, 1900],
      ["Panel life", "20 years", "30 years", 2200, 4600],
      ["Cleaning", "\u00a30", "\u00a360", 4100, 3050],
    ],
    report:
      "# Do solar panels pay?\n\nIn the base case the panels have a net present value of \u00a33,600. I moved each assumption to its low and high value and left the others alone. Only the electricity price could make them lose money.",
    title: "Only the electricity price could make the panels lose money",
    strong: ["Electricity price"],
    rowIs: "assumption",
    rowsAre: "assumptions",
  },
  // The same thing long, a line for each end.
  drug: {
    file: "sensitivity.csv",
    rows: [
      ["Input", "Change", "Cost per year of life (\u00a3)"],
      ["Base case", "0%", 18400],
      ["Drug price", "-20%", 14900],
      ["Drug price", "+20%", 21900],
      ["Hospital days", "-20%", 19750],
      ["Hospital days", "+20%", 17050],
      ["Survival gain", "-20%", 23000],
      ["Survival gain", "+20%", 15300],
      ["Clinic visits", "-20%", 18150],
      ["Clinic visits", "+20%", 18650],
    ],
    report:
      "# Is the drug worth its price?\n\nSensitivity analysis: each input was moved by 20% either way. The base case came to \u00a318,400. Survival gain mattered most.",
    title: "Survival gain moved the cost by \u00a37,700, more than price did",
    strong: ["Survival gain"],
    rowIs: "input",
    rowsAre: "inputs",
  },
  // Several steps each way, and a base column.
  tank: {
    file: "tank.xlsx.csv",
    rows: [
      ["Parameter", "-20%", "-10%", "Base", "+10%", "+20%"],
      ["Inflow rate", 31.2, 35.1, 39, 42.9, 46.8],
      ["Pipe roughness", 40.6, 39.8, 39, 38.3, 37.7],
      ["Tank height", 36.4, 37.7, 39, 40.2, 41.3],
      ["Valve opening", 34.9, 37.1, 39, 40.7, 42.2],
    ],
    report:
      "# What sets the outlet pressure?\n\nA sensitivity run of the model, changing one parameter at a time. The outlet pressure is 39.0 kPa in the base case.",
    title: "Inflow rate matters twice as much as any other setting",
    strong: ["Inflow rate"],
    measure: "Outlet pressure, kPa",
    rowIs: "setting",
    rowsAre: "settings",
  },
  // The base between the two ends, and the high one lower for a cost.
  hotel: {
    file: "hotel.csv",
    rows: [
      ["Driver", "Low case", "Base case", "High case"],
      ["Occupancy", 41.2, 58, 71.5],
      ["Rent", 50.1, 58, 66.4],
      ["Build cost", 63.8, 58, 49.2],
      ["Interest rate", 61, 58, 54.1],
    ],
    report: "# A hotel's forecast\n\nThe model gives a profit of \u00a358m in the base case. The tornado diagram shows what moves it.",
    title: "Occupancy moves profit more than build cost",
    strong: ["Occupancy"],
    measure: "Profit, \u00a3m",
    rowIs: "driver",
    rowsAre: "drivers",
  },
  // Changes from the plan alone.
  bridge: {
    file: "swing.csv",
    rows: [
      ["Risk", "Change in cost, best case (\u00a3000)", "Change in cost, worst case (\u00a3000)"],
      ["Steel price", -140, 320],
      ["Ground conditions", -40, 410],
      ["Weather days", -60, 150],
      ["Traffic control", -25, 70],
      ["Labour rates", -90, 130],
    ],
    report: "# What could move the price of the footbridge\n\nA tornado chart of the five risks. Ground conditions could add \u00a3410,000.",
    title: "Ground conditions could add \u00a3410,000",
    strong: ["Ground conditions"],
    rowIs: "risk",
    rowsAre: "risks",
  },
  // Money still to be made or lost, twelve of them.
  farm: {
    file: "farm.csv",
    rows: [
      ["Variable", "Pessimistic", "Optimistic"],
      ["Milk price", -38000, 71000],
      ["Feed cost", -21000, 44000],
      ["Yield per cow", -9000, 40000],
      ["Herd size", 4000, 29000],
      ["Interest rate", 6000, 24500],
      ["Vet bills", 11000, 20000],
      ["Fertiliser", 9000, 22500],
      ["Diesel", 12500, 19000],
      ["Labour", 2000, 27000],
      ["Rent", 13000, 18500],
      ["Calf price", 14100, 18900],
      ["Insurance", 15400, 16900],
    ],
    report:
      "# What decides a dairy farm's profit\n\nThe central forecast is a profit of \u00a316,000. In the sensitivity test the milk price moved it from a loss of \u00a338,000 to a profit of \u00a371,000.",
    title: "Milk price alone moves the farm's profit by \u00a3109,000",
    strong: ["Milk price"],
    measure: "Profit, \u00a3",
    rowIs: "variable",
    rowsAre: "variables",
  },
  // Typed into the write-up as a table.
  heatpump: {
    file: "",
    rows: [],
    report:
      "# Payback on a heat pump\n\nThe central case pays back in 11.0 years.\n\n| Assumption | Payback, low (years) | Payback, high (years) |\n|---|---|---|\n| Gas price | 7.9 | 15.8 |\n| Efficiency | 9.1 | 13.9 |\n| Grant | 9.6 | 12.4 |\n| Electricity price | 9.0 | 13.2 |\n\nThe sensitivity to the gas price is the largest.",
    title: "The gas price decides when a heat pump pays back",
    strong: ["Gas price"],
    rowIs: "assumption",
    rowsAre: "assumptions",
  },

  // Sold, spent and taken.
  candles: {
    file: "candles.csv",
    rows: [
      ["Candles sold", "Fixed cost (\u00a3)", "Variable cost (\u00a3)", "Total cost (\u00a3)", "Revenue (\u00a3)"],
      ...[0, 50, 100, 150, 200, 250, 300, 350, 400].map((n) => [n, 780, n * 3.4, 780 + n * 3.4, n * 8]),
    ],
    report: "# Would a candle stall pay?\n\nThe stall breaks even at 170 candles. At 400 it would make \u00a31,060.",
    title: "The stall needs to sell 170 candles to break even",
    measure: "Money, \u00a3",
  },
  // The three numbers both lines come from.
  pizza: {
    file: "costs.csv",
    rows: [
      ["Cost", "Amount"],
      ["Fixed costs a month", "\u00a34,650"],
      ["Variable cost per pizza", "\u00a33.10"],
      ["Selling price per pizza", "\u00a39.50"],
    ],
    report: "# How many pizzas?\n\nThe van would break even at 727 pizzas a month.",
    title: "A pizza van breaks even at 727 pizzas a month",
  },
  // An economist's own letters over the columns.
  letters: {
    file: "tctr.csv",
    rows: [
      ["Q", "TC (\u00a3)", "TR (\u00a3)", "Profit (\u00a3)"],
      [0, 300, 0, -300],
      [20, 420, 240, -180],
      [40, 540, 480, -60],
      [60, 660, 720, 60],
      [80, 780, 960, 180],
    ],
    report: "# Costs\n\nBreak-even is at 50 units.",
    title: "The product breaks even at 50 units",
  },
  // Two choices over the years.
  van: {
    file: "van.csv",
    rows: [
      ["Year", "Diesel van, total cost", "Electric van, total cost"],
      [0, 21000, 32500],
      [1, 25900, 34400],
      [2, 30900, 36400],
      [3, 36000, 38500],
      [4, 41200, 40600],
      [5, 46500, 42800],
      [6, 52000, 45100],
      [7, 57600, 47500],
    ],
    report: "# Diesel or electric?\n\nThe electric van costs \u00a311,500 more to buy. It pays for itself after 3.8 years.",
    title: "An electric van pays for itself within four years",
    measure: "Total cost, \u00a3",
  },
  // Visits, with a pass that costs the same however many there are.
  gym: {
    file: "gym.csv",
    rows: [
      ["Visits a year", "Pay as you go (\u00a3)", "Membership (\u00a3)"],
      ...Array.from({ length: 13 }, (_, k) => [k * 10, k * 10 * 6.5, 312 + k * 5]),
    ],
    report: "# Is a membership cheaper?\n\nMembership is cheaper beyond 52 visits a year, once a week.",
    title: "Membership is cheaper once you go every week",
    measure: "Cost, \u00a3",
  },
  // Many rows, one for each unit.
  prints: {
    file: "prints.csv",
    rows: [["prints", "total_cost", "income"], ...Array.from({ length: 121 }, (_, k) => [k, (260 + k * 2.15).toFixed(2), (k * 7).toFixed(2)])],
    report: "# Selling prints at the degree show\n\nWe needed to sell 54 prints to break even and sold 96.",
    title: "Selling 54 prints covered the cost of the show",
    measure: "Money, \u00a3",
  },
  // Miles, with gaps in the steps.
  tyres: {
    file: "tyres.csv",
    rows: [
      ["Miles driven", "Cumulative cost, budget tyres (\u00a3)", "Cumulative cost, premium tyres (\u00a3)"],
      [0, 210, 380],
      [5000, 260, 395],
      [12000, 330, 416],
      [18000, 600, 434],
      [30000, 720, 470],
      [36000, 990, 868],
    ],
    report: "# Budget or premium tyres?\n\nThe two cost the same after about 14,000 miles, when the budget set has to be replaced.",
    title: "Premium tyres work out cheaper after 14,000 miles",
    measure: "Cost, \u00a3",
  },
};
/** Tables that look like one of the three and are none of them. */
export const NOT: Record<string, { file: string; rows: (string | number)[][]; report: string }> = {
  parts: {
    file: "waste.csv",
    rows: [
      ["Waste", "Tonnes"],
      ["Food", 41],
      ["Paper", 28],
      ["Plastic", 19],
      ["Glass", 12],
      ["Total", 100],
    ],
    report: "Food was 41 of the 100 tonnes.",
  },
  scores: {
    file: "scores.csv",
    rows: [
      ["Pupil", "Before", "After"],
      ["A", 41, 55],
      ["B", 38, 47],
      ["C", 62, 60],
      ["D", 50, 63],
      ["Mean", 47.75, 56.25],
    ],
    report: "Scores rose from 47.75 to 56.25 on average.",
  },
  nototal: {
    file: "regions.csv",
    rows: [
      ["Region", "2022", "2023"],
      ["North", 120, 141],
      ["South", 98, 90],
      ["East", 77, 80],
      ["West", 101, 119],
    ],
    report: "Sales rose in the north.",
  },
  estimates: {
    file: "effects.csv",
    rows: [
      ["Factor", "Estimate", "95% CI low", "95% CI high"],
      ["Age", 0.4, 0.1, 0.7],
      ["Income", -0.2, -0.5, 0.1],
      ["Region", 0.1, -0.1, 0.3],
    ],
    report: "A sensitivity analysis gave the same answer.",
  },
  temps: {
    file: "temps.csv",
    rows: [
      ["Month", "Low", "High"],
      ["January", 1, 7],
      ["April", 4, 13],
      ["July", 12, 22],
      ["October", 7, 15],
    ],
    report: "July was the warmest, at 22.",
  },
  monthly: {
    file: "monthly.csv",
    rows: [
      ["Month", "Costs", "Revenue"],
      [1, 900, 700],
      [2, 950, 1020],
      [3, 910, 880],
      [4, 990, 1300],
    ],
    report: "Revenue passed costs in month 4.",
  },
  twoyears: {
    file: "heights.csv",
    rows: [
      ["Tree", "Height 2020, m", "Height 2024, m"],
      ["Oak", 4.1, 6.2],
      ["Ash", 5.0, 6.9],
      ["Beech", 3.2, 4.4],
      ["Lime", 6.1, 7.7],
    ],
    report: "All four trees grew.",
  },
  daily: {
    file: "steps.csv",
    rows: [
      ["Date", "Change", "Balance"],
      ["2024-01-01", 0, 500],
      ["2024-01-02", -20, 480],
      ["2024-01-03", 35, 515],
      ["2024-01-04", -60, 455],
      ["2024-01-05", 10, 465],
    ],
    report: "The balance fell in the first week.",
  },
  growth: {
    file: "plants.csv",
    rows: [
      ["Week", "Plant A height, cm", "Plant B height, cm"],
      [1, 4, 2],
      [2, 6, 5],
      [3, 8, 9],
      [4, 9, 13],
    ],
    report: "Plant B grew faster.",
  },
  share: {
    file: "share.csv",
    rows: [
      ["Answer", "2019", "2024"],
      ["Agree", "41%", "52%"],
      ["Neither", "33%", "28%"],
      ["Disagree", "26%", "20%"],
      ["Total", "100%", "100%"],
    ],
    report: "More people agreed in 2024.",
  },
  prices: {
    file: "prices.csv",
    rows: [
      ["Product", "Cost price", "Selling price"],
      ["Mug", 2.1, 6],
      ["Card", 0.4, 2.5],
      ["Print", 3.2, 12],
      ["Badge", 0.3, 1.5],
    ],
    report: "The print made the most on each sale.",
  },
  apart: {
    file: "apart.csv",
    rows: [
      ["Units", "Total cost", "Revenue"],
      [0, 500, 0],
      [100, 700, 300],
      [200, 900, 600],
      [300, 1100, 900],
    ],
    report: "The business never broke even.",
  },
  twice: {
    file: "twice.csv",
    rows: [
      ["Units", "Total cost", "Revenue"],
      [0, 100, 0],
      [100, 200, 260],
      [200, 520, 400],
      [300, 700, 900],
    ],
    report: "It is not clear where it breaks even.",
  },
  quartiles: {
    file: "wait.csv",
    rows: [
      ["Clinic", "Lower quartile", "Upper quartile"],
      ["Elm", 11, 25],
      ["Oak", 9, 31],
      ["Ash", 14, 22],
      ["Fir", 8, 19],
    ],
    report: "Waits varied most at Oak. The input data were checked.",
  },
  bestworst: {
    file: "days.csv",
    rows: [
      ["Shop", "Worst day (\u00a3)", "Best day (\u00a3)"],
      ["North", 210, 940],
      ["South", 180, 1120],
      ["East", 340, 760],
    ],
    report: "South had the best day.",
  },
  steps: {
    file: "flow.csv",
    rows: [
      ["Stage", "Applicants"],
      ["Applied", 420],
      ["Interviewed", 160],
      ["Offered", 55],
      ["Accepted", 41],
    ],
    report: "Only 41 of 420 accepted.",
  },
  match: {
    file: "goals.csv",
    rows: [
      ["Team", "Goals for", "Goals against", "Difference"],
      ["Reds", 41, 30, 11],
      ["Blues", 38, 44, -6],
      ["Greens", 22, 27, -5],
    ],
    report: "Reds scored most.",
  },
  wholefirst: {
    file: "waste2.csv",
    rows: [
      ["Waste", "Tonnes"],
      ["Total", 100],
      ["Food", 41],
      ["Paper", 28],
      ["Plastic", 19],
      ["Glass", 12],
    ],
    report: "Food was 41 of the 100 tonnes.",
  },
  stockparts: {
    file: "stock.csv",
    rows: [
      ["Books", "Copies"],
      ["All stock", 900],
      ["Fiction", 420],
      ["History", 210],
      ["Science", 150],
      ["Travel", 120],
    ],
    report: "Fiction was the largest part of 900 books.",
  },
};
