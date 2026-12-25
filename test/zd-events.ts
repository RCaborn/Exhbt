import type { Set1, Cell } from "./zd-ranked";
import { dice } from "./zd-ranked";
/** Eruptions from BC to now, some of them only about known, in no order. */
export const vesuvius = (): Set1 => [
  "eruptions.csv",
  [
    ["Year", "Eruption", "Column height, km"],
    ["1631", "Great eruption of 1631", 21],
    ["AD 79", "Pompeii eruption", 33],
    ["c. 1780 BC", "Avellino eruption", 36],
    ["AD 472", "Pollena eruption", 20],
    ["1906", "Eruption of 1906", 13],
    ["1944", "Last eruption", 5],
    ["217 BC", "Eruption seen from Rome", 8],
  ],
  "# How often a volcano erupts\n\nA timeline of the seven eruptions with a known date. After the Pompeii eruption of AD 79 the next big one came in AD 472, 393 years later. The last was in 1944.",
];
/** A building put up over centuries, dates as finely as anybody knows them, and one with none. */
export const abbey = (): Set1 => [
  "abbey phases.csv",
  [
    ["Phases of the abbey, from the survey"],
    ["What was built", "Date", "Source"],
    ["Choir", "late 12th century", "Style of the stone"],
    ["Lady chapel", "1248", "Charter"],
    ["West front", "c. 1310", "Mason's mark"],
    ["Tower", "1450s", "Accounts"],
    ["Cloister glass", "undated", ""],
    ["Great west window", "early 16th century", "Style of the glass"],
    ["Roof taken down", "March 1539", "Letter"],
  ],
  "# Building an abbey\n\nThe timeline runs from the late 12th century to March 1539. The tower came in the 1450s, about 140 years after the west front of 1310. Nothing was added in the 16th century but one window.",
];
/** One season, dates to the day. */
export const strikes = (): Set1 => [
  "strikes.csv",
  [
    ["date", "event", "days_lost"],
    ["12/09/2023", "Bin crews walk out", 3],
    ["26/09/2023", "Bus drivers strike", 2],
    ["03/10/2023", "Second bus strike", 2],
    ["09/10/2023", "Teachers strike", 1],
    ["17/02/2024", "Library staff strike", 1],
    ["23/02/2024", "Bin crews walk out again", 5],
  ],
  "# Strikes in one city\n\nSix strikes in one winter. No strike came for 131 days between the teachers on 9 October and the library staff on 17 February, while talks went on.",
];
/** Two sorts in a yes or no, and more columns than anyone needs. */
export const rockets = (): Set1 => [
  "launches.csv",
  [
    ["No", "Launch", "Launch date", "Reached orbit", "Pad", "Payload"],
    [1, "Test one", "2006-03-24", "No", "Omelek", "FalconSAT"],
    [2, "Test two", "2007-03-21", "No", "Omelek", "Demo"],
    [3, "Test three", "2008-08-03", "No", "Omelek", "Trailblazer"],
    [4, "Test four", "2008-09-28", "Yes", "Omelek", "Dummy mass"],
    [5, "First customer", "2009-07-14", "Yes", "Omelek", "RazakSAT"],
    [6, "New rocket", "2010-06-04", "Yes", "Cape", "Mock-up"],
    [7, "First capsule", "2010-12-08", "Yes", "Cape", "Capsule"],
  ],
  "# How a small rocket learned to fly\n\nThe launches in order. The first three all failed to reach orbit. Every launch since September 2008 reached orbit, four in a row.",
];
/** The table in the write-up and nowhere else. */
export const votes = (): Set1 => [
  "pupils.csv",
  [
    ["class", "size"],
    ["7A", 28],
    ["7B", 27],
  ],
  "# Who could vote\n\nEvery reform from 1832 to 1969 let more people vote. Fifty years is the longest gap, from 1832 to... no reform for 35 years after 1832.\n\n| Year | Reform | Who gained the vote |\n|---|---|---|\n| 1832 | Great Reform Act | Middle-class men |\n| 1867 | Second Reform Act | Working men in towns |\n| 1884 | Third Reform Act | Working men in the country |\n| 1918 | Representation of the People Act | All men and women over 30 |\n| 1928 | Equal Franchise Act | All women over 21 |\n| 1969 | Representation of the People Act | Everyone over 18 |\n",
];
/** Eighty-four floods in parish books, in two sorts. */
export const floods = (): Set1 => {
  const r = dice(5),
    rows: Cell[][] = [];
  for (let i = 0; i < 84; i++) {
    const y = r() < 0.55 ? 1840 + Math.floor(r() * 45) : 1700 + Math.floor(r() * 220);
    rows.push([
      y,
      `${["Mill Lane", "Church Row", "The green", "Bridge Street", "Low Farm", "Quay side", "The forge"][i % 7]} under water, ${["spring", "winter", "autumn", "summer"][i % 4]} of ${y}`,
      y > 1839 && y < 1885 ? (r() < 0.8 ? "Bridge damaged" : "No damage") : r() < 0.2 ? "Bridge damaged" : "No damage",
    ]);
  }
  const n = rows.filter((q) => Number(q[0]) >= 1840 && Number(q[0]) < 1885).length;
  return [
    "floods.csv",
    [["Year", "Flood", "Bridge"], ...rows],
    `# Floods in the parish books\n\nThe books record 84 floods as events with a year. ${n} of the 84 floods came between 1840 and 1884, when the mill weir stood.`,
  ];
};
/** Reactor events with a word for each sort that isn't more or less. */
export const law = (): Set1 => [
  "cases.csv",
  [
    ["Judgment", "Decided", "For"],
    ["Marsh v Dell", 1957, "Employer"],
    ["Reed v Holt Mills", 1961, "Employer"],
    ["Ellis v County Council", 1978, "Worker"],
    ["Quill v Transport Board", 1979, "Worker"],
    ["Farrow v Docks Co", 1991, "Employer"],
    ["Hart v Holt Mills", 2002, "Worker"],
    ["Olu v Care Trust", 2011, "Worker"],
    ["Penn v Courier Ltd", 2018, "Worker"],
    ["Sato v Rides Ltd", 2021, "Worker"],
  ],
  "# Who wins when a worker sues\n\nA timeline of nine rulings on unsafe work. Every ruling since 2002 went for the worker. In 1957 and 1961 the employer won.",
];
/** Four in one year, names of one word and of fifteen, and a long wait at the end. */
export const trams = (): Set1 => [
  "tram.csv",
  [
    ["Year", "Event", "Effect"],
    ["1851", "A long glasshouse opens in the park and closes again within the same summer season", "Up"],
    ["1914", "War", "Down"],
    ["1914", "The first paid women conductors are taken on by the tramway company", "Up"],
    ["1914", "Fares rise", "Down"],
    ["1914", "Night cars stop", "Down"],
    ["1915", "Sunday cars stop", "Down"],
    ["1919", "Cars run again", "Up"],
    ["1926", "General strike", "Down"],
    ["1927", "A new line to the hospital", "Up"],
    ["1928", "Line to the docks", "Up"],
    ["1961", "The last tram runs", "Down"],
  ],
  "# Trams\n\nA timeline of eleven events. In 1914 alone there were four events. The last tram ran in 1961, 33 years after the line to the docks in 1928.",
];
