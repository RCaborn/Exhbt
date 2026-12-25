/**
 * Twenty-six made-up projects, one for each rule the judge of round four wrote down (its own example made whole), each with
 * the answer a small model gave that broke the page. `<text` in an answer is the stated number that starts so, `f:words` the
 * fact whose words hold that.
 */
type Answer = Partial<{
  form: string;
  table: string;
  x: string;
  y: string[];
  by: string;
  mark: string;
  also: string[];
  title: string;
  note: string;
  tested: string;
  line: string;
  names: string[];
}>;
export type Case9 = { id: string; rule: string; files: [string, string][]; answer: Answer };
const one = (id: string, rule: string, report: string, answer: Answer, ...files: [string, string][]): Case9 => ({
  id,
  rule,
  files: [...files, ["report.md", report]],
  answer,
});
const csv = (head: string, ...rows: string[]) => `${head}\n${rows.join("\n")}\n`;

const queue = (() => {
  let s = 7;
  const d = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648,
    out: string[] = [];
  for (const [day, k] of [
    ["Monday", 17],
    ["Tuesday", 5],
  ] as const)
    for (let i = 0; i < 1500; i++) {
      const long = d() < 0.015;
      out.push(`${day},${(long ? 45 + d() * 12 : Math.min(-Math.log(1 - d()) * k, day === "Monday" ? 58 : 50)).toFixed(1)}`);
    }
  return out;
})();
const p90 = (day: string) => {
  const v = queue
    .filter((r) => r.startsWith(day))
    .map((r) => Number(r.split(",")[1]))
    .sort((a, b) => a - b);
  return Math.round(v[Math.floor(v.length * 0.9)]!);
};

export const CASES9: Case9[] = [
  one(
    "starred",
    "a reading marked as not used",
    "# Seedlings in the shade\n\n## Summary\n\nSeedlings in shade grew shortest: three seedlings, average 12.3 cm. In half light they averaged 18.0 cm and in full sun 24.3 cm.\n\n## Method\n\nI measured each seedling after 21 days. One shade reading, 31 cm, came from the wrong tray and is not used.\n",
    {
      form: "marks",
      table: "T1",
      y: ["Height (cm)"],
      by: "Light",
      mark: "<12.3",
      title: "Seedlings in shade grew shortest",
      names: ["Height, cm", "Light", "seedling"],
    },
    [
      "seedlings.csv",
      csv(
        "Light,Height (cm),Comment",
        "Shade,12,",
        "Shade,13,",
        "Shade,12,",
        'Shade,31*,"* wrong tray, not used"',
        "Half,17,",
        "Half,18,",
        "Half,19,",
        "Half,18,",
        "Full,24,",
        "Full,25,",
        "Full,24,",
        "Full,24,",
      ),
    ],
  ),
  one(
    "cells-for-columns",
    "both columns of a pair",
    "# New boxes for three hives\n\nWe moved three hives into new boxes and weighed the honey from each, in kg.\n\n| Hive | Old box | New box |\n|---|---|---|\n| North | 14 | 22 |\n| South | 30 | 31 |\n| East | 28 | 29 |\n\nNorth gained most, from 14 kg to 22 kg.\n",
    {
      form: "marks",
      table: "T1",
      y: ["14", "22"],
      by: "North",
      mark: "<22",
      title: "The new box lifted honey at North from {<14} to {<22}",
      note: "up from {<14}",
      names: ["Old box", "New box", "hive"],
    },
  ),
  one(
    "missing-side",
    "the title's second side",
    "# What makes hens grow?\n\n| Feed | Weight gain (g a day) |\n|---|---|\n| Oats | 5.1 |\n| Barley | 3.0 |\n\nOats beat barley by 2.1 g a day. Keeping the shed warm added 0.9 g a day, so the feed mattered more than the warmth did.\n",
    {
      form: "few",
      table: "S",
      y: ["<5.1", "<3.0"],
      mark: "<5.1",
      title: "Feed mattered more than warmth did",
      names: ["Oats", "Barley", "Weight gain, g a day"],
    },
  ),
  one(
    "fall-is-good",
    "the smallest change that counts",
    "# Does rowing lower the resting pulse?\n\n## Summary\n\nSeven of nine rowers had a lower pulse after eight weeks. A lower pulse is better, and I trust a change of 4 or more, because the same person read twice differs by up to 3. Four rowers changed by more than that.\n\n## Method\n\nChange in resting pulse, beats a minute, week 8 less week 0.\n",
    {
      form: "marks",
      table: "T1",
      y: ["Change in resting pulse (bpm)"],
      by: "",
      mark: "",
      title: "Most rowers had a lower pulse after eight weeks",
      line: "Smallest trusted change",
      names: ["Change in resting pulse, bpm", "rower"],
    },
    ["pulse.csv", csv("Rower,Change in resting pulse (bpm)", ...[-8, -6, -5, -4, -3, -2, -1, 1, 4].map((v, i) => `R${i + 1},${v}`))],
  ),
  one(
    "named-for-another",
    "a name that fits another number",
    "# How many loaves an hour?\n\nThe leaflet promises 20 minutes a loaf, so 3 an hour. At my real average of 22 minutes it would be 2.7 an hour. With breakdowns it comes to 2.1 an hour.\n",
    {
      form: "few",
      table: "S",
      y: ["<3", "<2.1"],
      mark: "<2.1",
      title: "Breakdowns cost the bakery loaves every hour",
      tested: "compared with no breakdowns at the same average",
      names: ["No breakdowns", "Measured", "Loaves an hour"],
    },
  ),
  one(
    "after-itself",
    "most came after",
    "# Letters about the strike\n\nI found seven letters in the archive. The strike notice went up on 2 May 1912. Four of the seven letters are from May 1912 or later.\n",
    {
      form: "dated",
      table: "T1",
      x: "Date",
      y: [],
      by: "",
      mark: "",
      title: "Most letters came after the May 1912 strike notice",
      names: ["Date", "letter"],
    },
    ["letters.csv", csv("Letter,Date", "A,1901", "B,1904", "C,1909", "D,2 May 1912", "E,1913", "F,1914", "G,1915")],
  ),
  one(
    "wrong-noun",
    "what each mark is",
    "# Who swims furthest?\n\n| Age band | Members | Average lengths swum |\n|---|---|---|\n| Under 20 | 14 | 22 |\n| 20 to 40 | 31 | 30 |\n| Over 40 | 9 | 18 |\n\nMembers aged 20 to 40 swam furthest, 30 lengths on average.\n",
    {
      form: "marks",
      table: "T1",
      y: ["Average lengths swum"],
      by: "Age band",
      mark: "<30",
      title: "Swimmers aged 20 to 40 went furthest",
      names: ["Lengths swum", "Age band", "swimmer"],
    },
  ),
  one(
    "number-elsewhere",
    "a stated number no mark has",
    "# The pond in March\n\nIn March the four stakes stood in 40, 55, 62 and 71 cm of water. The deepest stake was in only 18 cm by August, though I kept no table for that month.\n",
    {
      form: "marks",
      table: "T1",
      y: ["Depth in March (cm)"],
      by: "Stake",
      mark: "<18",
      title: "The pond was deepest at the fourth stake in March",
      note: "{<18} by August",
      names: ["Depth in March, cm", "Stake", "stake"],
    },
    ["pond.csv", csv("Stake,Depth in March (cm)", "First,40", "Second,55", "Third,62", "Fourth,71")],
  ),
  one(
    "joined-groups",
    "every group of the split stays",
    "# Do dogs with gardens get fewer walks?\n\n## Summary\n\nOwners with no garden were most likely to walk the dog every day, 80% of them. Only 26% of those with a large garden or bigger did.\n\n## Method\n\nI asked 120 owners at the park gate.\n",
    {
      form: "shares",
      table: "T1",
      x: "Garden",
      y: ["Walks daily"],
      by: "",
      mark: "<26",
      title: "The bigger the garden, the fewer dogs were walked daily",
      names: ["Garden", "Walked daily", "owner"],
    },
    [
      "dogs.csv",
      csv(
        "Owner,Garden,Walks daily",
        ...[
          ["None", 20, 25],
          ["Small", 15, 25],
          ["Medium", 9, 20],
          ["Large", 9, 30],
          ["Huge", 4, 20],
        ]
          .flatMap(([g, y, n]) => Array.from({ length: n as number }, (_, i) => [g, i < (y as number) ? "yes" : "no"]))
          .map(([g, w], i) => `${i + 1},${g},${w}`),
      ),
    ],
  ),
  one(
    "mend-the-number",
    "a true title with a number from elsewhere",
    "# Which kiln is hotter?\n\n## Summary\n\nKiln B overtook Kiln A in 2022.\n\nTable 1. Pots fired\n\n| Kiln | Pots |\n|---|---|\n| Kiln A | 412 |\n| Kiln B | 388 |\n\nTable 2. Failure-free rate, %\n\n| Year | Name | Rate |\n|---|---|---|\n| 2019 | Kiln A | 71 |\n| 2019 | Kiln B | 60 |\n| 2020 | Kiln A | 72 |\n| 2020 | Kiln B | 66 |\n| 2021 | Kiln A | 73 |\n| 2021 | Kiln B | 72 |\n| 2022 | Kiln A | 72 |\n| 2022 | Kiln B | 79 |\n| 2023 | Kiln A | 73 |\n| 2023 | Kiln B | 84 |\n",
    {
      form: "time",
      table: "T2",
      x: "Year",
      y: ["Rate"],
      by: "Name",
      mark: "",
      title: "Kiln B overtook Kiln A, reaching {<388}",
      names: ["Year", "Rate", "Kiln", "reading"],
    },
  ),
  one(
    "key-goes-last",
    "the line that explains the marks",
    `# A second desk at the surgery\n\n## Summary\n\nThe new desk cut the longest queues: nine in ten people waited under ${p90("Monday")} minutes on Monday, and under ${p90("Tuesday")} minutes on Tuesday, after it opened.\n\n## Method\n\nThe door system logged 1,500 waits on each day.\n`,
    {
      form: "spreads",
      table: "T1",
      y: ["Wait (min)"],
      by: "Day",
      mark: "f:95th percentile",
      title: `The new desk cut the longest queues`,
      names: ["Wait, minutes", "Day", "person"],
    },
    ["waits.csv", csv("Day,Wait (min)", ...queue)],
  ),
  one(
    "same-names",
    "two lines with one name",
    "# Four kinds of visitor\n\nEvening visitors to North Hall rose from 40 to 71 over the four months, and overtook the morning.\n",
    {
      form: "time",
      table: "T1",
      x: "Month",
      y: ["Visitors"],
      by: "Kind",
      mark: "",
      title: "Evening visitors to North Hall rose most",
      names: ["Month", "Visitors", "Kind", "count"],
    },
    [
      "halls.csv",
      csv(
        "Kind,Jan,Feb,Mar,Apr",
        '"Evening visitors, North Hall",40,52,63,71',
        '"Evening visitors, South Hall",22,24,23,26',
        '"Morning visitors, North Hall",55,54,56,55',
        '"Morning visitors, South Hall",31,33,30,34',
      ),
    ],
  ),
  one(
    "nameless-line",
    "a line with a name that isn't its own",
    "# Who misses school?\n\nThe committee's goal is an absence rate of 8% or less. The two clubs changed places in 2022, when Chess went over the goal at 9%.\n",
    {
      form: "time",
      table: "T1",
      x: "Year",
      y: ["Absence rate (%)"],
      by: "Club",
      mark: "",
      title: "Chess missed more sessions than Drama from 2022",
      line: "The clubs change places",
      names: ["Year", "Absence rate, %", "Club", "reading"],
    },
    [
      "absence.csv",
      csv(
        "Year,Club,Absence rate (%)",
        "2019,Chess,4",
        "2019,Drama,10",
        "2020,Chess,5",
        "2020,Drama,9",
        "2021,Chess,7",
        "2021,Drama,8",
        "2022,Chess,9",
        "2022,Drama,6",
        "2023,Chess,11",
        "2023,Drama,5",
      ),
    ],
  ),
  one(
    "missing-limit",
    "a limit in the write-up",
    "# How loud is the market?\n\nI measured five stalls at noon. The rule is 85 dB, about 0.36 Pa. Two stalls broke it: the smithy at 88 dB and the juice bar at 91 dB.\n",
    {
      form: "marks",
      table: "T1",
      y: ["Noise (dB)"],
      by: "Stall",
      mark: "",
      title: "Two stalls broke the noise rule",
      names: ["Noise, dB", "Stall", "stall"],
    },
    ["noise.csv", csv("Stall,Noise (dB)", "Books,71", "Cheese,78", "Toys,83", "Smithy,88", "Juice,91")],
  ),
  one(
    "no-comparison",
    "cause where nobody was compared",
    "# Does the course work?\n\n## Summary\n\nNine gardeners weighed their crop before and after a course. Eight of the nine grew more after it.\n\n## Limits\n\nThere was nobody who skipped the course to compare with, and the second summer was wetter.\n",
    {
      form: "marks",
      table: "T1",
      y: ["Before (kg)", "After (kg)"],
      by: "Gardener",
      mark: "",
      title: "The course made our gardeners grow more",
      names: ["Before", "After", "Gardener", "gardener"],
    },
    [
      "crop.csv",
      csv(
        "Gardener,Before (kg),After (kg)",
        "Ann,11,15",
        "Bea,9,12",
        "Cal,14,16",
        "Dot,8,13",
        "Eve,12,11",
        "Flo,10,14",
        "Gus,13,17",
        "Hal,7,9",
        "Ivy,15,18",
      ),
    ],
  ),
  one(
    "scrap-note",
    "a note that hangs",
    "# How high does a kite fly?\n\nEach extra metre a second of wind lifted the kite by 4 m. The line is fitted without the torn kite, which flew at only 9 m.\n",
    {
      form: "cloud",
      table: "T1",
      x: "Wind (m/s)",
      y: ["Height (m)"],
      by: "",
      mark: "f:torn",
      title: "Every kite but the torn one flew higher in more wind",
      note: "without the torn kite",
      names: ["Wind, m/s", "Height, m", "kite"],
    },
    [
      "kites.csv",
      csv(
        "Kite,Wind (m/s),Height (m)",
        "Red,2,10.2",
        "Blue,3,14.1",
        "Box,3.5,15.8",
        "Delta,4,18.2",
        "Swan,4.5,19.9",
        "Fish,5,22.1",
        "Ghost,5.5,23.7",
        "Torn,6,9",
        "Owl,6.5,28.2",
        "Star,7,30.0",
        "Moth,7.5,31.8",
      ),
    ],
  ),
  one(
    "bare-letter",
    "a scale with no name",
    "# Which tray sprouts best?\n\nTable 1. Seeds that sprouted by soil, %\n\n| Soil | P | Q |\n|---|---|---|\n| Peat | 62 | 58 |\n| Sand | 41 | 39 |\n| Loam | 88 | 84 |\n| Clay | 35 | 30 |\n\nP and Q are the two trays. Loam sprouted best in both.\n",
    { form: "marks", table: "T1", y: ["P"], by: "Soil", mark: "<88", title: "Loam sprouted best", names: ["P", "Soil", "soil"] },
  ),
  one(
    "rows-unsaid",
    "every row left out is said",
    "# Can you hold a plank for longer?\n\n## Summary\n\nEight pupils were timed in May and June, and seven held on for longer in June.\n\n## Method\n\nTen pupils started. T7 was struck out for cheating.\n",
    {
      form: "marks",
      table: "T1",
      y: ["May (s)", "June (s)"],
      by: "Pupil",
      mark: "",
      title: "Most pupils held a plank for longer in June",
      tested: "ten pupils timed in May and again in June",
      names: ["May", "June", "Pupil", "pupil"],
    },
    [
      "plank.csv",
      csv(
        "Pupil,May (s),June (s)",
        "T1,41,52",
        "T2,60,66",
        "T3,35,49",
        "T4,72,70",
        "T5,55,61",
        "T6,48,",
        "T7,90,20",
        "T8,39,47",
        "T9,66,75",
        "T10,51,58",
      ),
    ],
  ),
  one(
    "months-across",
    "a column for each month",
    "# Two ponds warming\n\nTemperature in °C at noon on the first of each month.\n\n| Pond | Apr | May | Jun | Jul |\n|---|---|---|---|---|\n| Mill | 3 | 4 | 7 | 9 |\n| Farm | 2 | 2 | 3 | 3 |\n\nMill pond warmed most, reaching 9 °C by July.\n",
    {
      form: "marks",
      table: "T1",
      y: ["Jul"],
      by: "Pond",
      mark: "<9",
      also: [],
      title: "Mill pond warmed most by July",
      names: ["July", "Pond", "pond"],
    },
  ),
  one(
    "scale-start",
    "where the scale starts",
    "# Who reacts first?\n\nThe gap between the flash and the press was shortest for gamers, 4.40 s on average.\n",
    {
      form: "marks",
      table: "T1",
      y: ["Gap (s)"],
      by: "Group",
      mark: "",
      title: "Gamers pressed soonest after the flash",
      names: ["Gap, s", "Group", "person"],
    },
    [
      "gaps.csv",
      csv(
        "Group,Gap (s)",
        ...[4.25, 4.31, 4.4, 4.48, 4.56].map((v) => `Gamers,${v}`),
        ...[4.62, 4.71, 4.83, 4.94, 5.02].map((v) => `Drivers,${v}`),
        ...[4.88, 4.97, 5.13, 5.26, 5.4].map((v) => `Others,${v}`),
      ),
    ],
  ),
  one(
    "cut-test",
    "a Tested line cut to a scrap",
    "# Does digging help?\n\nUndug beds gave 4.2 kg a plot and dug beds 3.6 kg. Plots were drawn at random, eight dug and eight undug, and the yield was weighed on one day by the same person using one scale.\n",
    {
      form: "marks",
      table: "T1",
      y: ["Yield (kg)"],
      by: "Bed",
      mark: "",
      title: "Undug beds gave more than dug ones",
      tested: "Randomly drawn plots, yield compared between dug and undug beds, all weighed on one day by the same person using one scale",
      names: ["Yield, kg", "Bed", "plot"],
    },
    [
      "beds.csv",
      csv(
        "Bed,Yield (kg)",
        ...[3.9, 4.0, 4.1, 4.2, 4.2, 4.3, 4.4, 4.5].map((v) => `Undug,${v.toFixed(1)}`),
        ...[3.3, 3.4, 3.5, 3.6, 3.6, 3.7, 3.8, 3.9].map((v) => `Dug,${v.toFixed(1)}`),
      ),
    ],
  ),
  one(
    "whiskers",
    "what the whiskers are",
    "# Which pot holds more?\n\nClay pots held 210 ± 12 ml and glazed pots 260 ± 9 ml (standard deviation).\n",
    {
      form: "few",
      table: "S",
      y: ["<210", "<260"],
      mark: "<260",
      title: "Glazed pots held more than clay ones",
      names: ["Clay pots", "Glazed pots", "Water held, ml"],
    },
  ),
  one(
    "zero-through-names",
    "the line at zero and the names",
    "# How long does the trip take?\n\nWalking took 12 minutes, cycling 30 and the tram 21.\n",
    {
      form: "marks",
      table: "T1",
      y: ["Minutes"],
      by: "Way",
      mark: "<30",
      title: "Cycling to the library took longest",
      names: ["Minutes", "Way", "way"],
    },
    ["trip.csv", csv("Way,Minutes", "Walking,12", "Cycling to the library,30", "Tram,21")],
  ),
  one(
    "total-row",
    "the file's own shorthand",
    "# Eels at six weirs\n\nThe lowest weir had the most eels, 48.\n",
    { form: "marks", table: "T1", y: ["Eels"], by: "Weir", mark: "<48", title: "The lowest weir had the most eels", names: ["Eels", "Weir", "weir"] },
    ["eels.csv", csv("Weir,Eels", "Lowest,48", "Mill,31", "Church,22", "Ford,19", "Bridge,12", "Top,5", "ALL,137")],
  ),
  one(
    "unit-in-names",
    "a unit in the row names",
    "# How hot should the oven be?\n\nBread rose highest at 200 °C, 9.5 cm on average.\n",
    {
      form: "marks",
      table: "T1",
      y: ["Rise (cm)"],
      by: "Oven setting (°C)",
      mark: "",
      title: "Bread rose highest in the hottest oven",
      names: ["Rise, cm", "Oven setting", "loaf"],
    },
    [
      "bread.csv",
      csv("Oven setting (°C),Rise (cm)", "160,6.1", "160,6.4", "160,6.6", "180,7.7", "180,8.1", "180,8.3", "200,9.3", "200,9.5", "200,9.7"),
    ],
  ),
  one(
    "said-twice",
    "the number printed twice",
    "# Should the club move to Thursday?\n\n| Answer | Votes |\n|---|---|\n| Yes | 19 |\n| No | 6 |\n| Unsure | 2 |\n\n19 of 27 votes cast were for Thursday.\n",
    {
      form: "marks",
      table: "T1",
      y: ["Votes"],
      by: "Answer",
      mark: "<19",
      title: "Most members want to move to Thursday",
      note: "{<19 of 27} of 27 votes cast",
      names: ["Votes", "Answer", "answer"],
    },
  ),
];
