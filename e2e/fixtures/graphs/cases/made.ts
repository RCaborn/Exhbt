/** Made-up graphs for the drawing's own page and tests: the small tables a report holds, and the readings behind them. Every project here is invented. */
import type { Checked } from "@/components/graphs/draw";
import { mean, median } from "@/components/graphs/draw/scale";
import { match } from "@/components/graphs/draw/slice";
import { number, unit } from "@/components/graphs/draw/text";
import { PlotDataSchema, RecipeSchema, type Fact, type PlotData, type Recipe, type Stated } from "@/lib/graphs/recipe";
import { fromRows, type Ans } from "./made-rows";

/* ---------------- building blocks ---------------- */

/** The same run of random numbers every time. */
export function dice(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: <T,>(l: readonly T[]): T => l[Math.floor(next() * l.length)]!,
    some: (p: number) => next() < p,
    bell: () => (next() + next() + next() + next() - 2) * 1.22,
  };
}
export type Dice = ReturnType<typeof dice>;
type C = PlotData["cols"][number];
export const num = (name: string, v: (number | null)[], dp = 0, u?: string): C => ({
  name,
  type: "number",
  ...(u ? { unit: u } : {}),
  dp,
  v: v.map((q) => (q === null ? null : Math.round(q * 10 ** dp))),
});
export const group = (name: string, v: string[], levels = [...new Set(v)]): C => ({
  name,
  type: "group",
  levels,
  v: v.map((q) => {
    const k = levels.indexOf(q);
    return k < 0 ? null : k;
  }),
});
export const order = (name: string, v: number[]): C => ({ name, type: "order", dp: 0, v });
export const dates = (name: string, v: string[]): C => ({ name, type: "date", v: v.map((t) => Date.parse(t) / 864e5) });
export const label = (name: string, text: string[]): C => ({ name, type: "label", text });
export const rows = (...cols: C[]): PlotData => PlotDataSchema.parse({ rows: (cols[0]!.v ?? cols[0]!.text)!.length, cols });
/** One fact, worked out from the rows its slice names, or with the text the report gives it. */
export function fact(
  d: PlotData,
  id: string,
  kind: Fact["kind"],
  col: string,
  where = "",
  o: { dp?: number; extra?: string[]; text?: string } = {},
): Fact {
  const c = d.cols.find((q) => q.name === col)!,
    m = match(d, where);
  if (!m) throw new Error(`can't read slice: ${where}`);
  const v = (c.v ?? []).filter((q, i): q is number => q !== null && m[i]).map((q) => (c.levels ? q : q / 10 ** (c.dp ?? 0))),
    hits = m.filter(Boolean).length,
    dp = o.dp ?? c.dp ?? 0,
    at95 = () => {
      const q = [...v].sort((a, b) => a - b),
        k = 0.95 * (q.length - 1),
        j = Math.floor(k);
      return q[j]! + (k - j) * ((q[j + 1] ?? q[j]!) - q[j]!);
    };
  const val =
    kind === "median"
      ? median(v)
      : kind === "mean"
        ? mean(v)
        : kind === "count" || kind === "top"
          ? hits
          : kind === "p95"
            ? at95()
            : kind === "max"
              ? Math.max(...v)
              : kind === "min" || kind === "value"
                ? Math.min(...v)
                : NaN;
  if (Number.isNaN(val)) throw new Error(`no sum for ${kind}`);
  return {
    id,
    kind,
    table: "T1",
    cols: [col, ...(o.extra ?? [])],
    where,
    value: val,
    text: o.text ?? (kind === "count" || kind === "top" ? number(val) : unit(number(val, dp), c.unit)),
    from: "all",
  };
}
export const gap = (id: string, cols: string[], value: number, text: string, parts?: [string, string], where = ""): Fact => ({
  id,
  kind: "diff",
  table: "T1",
  cols,
  where,
  value,
  text,
  from: "all",
  ...(parts ? { parts } : {}),
});
export const says = (id: string, text: string, value: number, u?: string, name?: string): Stated => ({
  id,
  text,
  value,
  quote: "",
  ...(u ? { unit: u } : {}),
  ...(name ? { name } : {}),
});
export const recipe = (r: Partial<Recipe> & Pick<Recipe, "form" | "title" | "names">): Recipe =>
  RecipeSchema.parse({
    v: 1,
    table: "T1",
    y: [],
    minis: [],
    facts: [],
    stated: [],
    origin: "ai",
    misses: [],
    from: { kind: "csv", file: "readings.csv" },
    ...r,
  });

/* ---------------- the small tables, as a report holds them ---------------- */

const T = (
  title: string,
  kind: string,
  measure: string,
  list: [string, ...string[]][],
  o: Partial<Omit<Ans, "note" | "limit">> & { note?: [string, string?, string?]; limit?: [string, string, ("across" | "up")?] } = {},
): Ans => ({
  finding: title,
  title,
  kind,
  measure,
  across: o.across ?? [],
  acrossName: o.acrossName ?? "",
  rows: list.map(([name, ...values]) => ({ name, values })),
  rowIs: o.rowIs ?? "row",
  from: "",
  strong: o.strong ?? [],
  limit: { value: o.limit?.[0] ?? "", name: o.limit?.[1] ?? "", ...(o.limit?.[2] ? { on: o.limit[2] } : {}) },
  note: { text: o.note?.[0] ?? "", on: o.note?.[1] ?? "", at: o.note?.[2] ?? "" },
  tested: o.tested ?? "",
});
const SHOPS =
  "Harrow Road Community Cycle Workshop and Café|The Old Fire Station Bicycle Repair Co-operative|Lowther Street|Pedal & Post, University Quarter|Canalside Cycles (weekend hatch only)|Fettle|Northgate Wheelwrights and Frame Builders|St Aidan's Church Hall Saturday Repair Bench|Spoke|Brackenbury Lane Trade Counter|Two Rivers Leisure Centre Bike Hub|Kirkgate Market, Stall 44|The Velodrome Service Desk, Lower Concourse|Marsh Farm|Chapel Allerton Tool Library and Repair Café|Eastfield Retail Park Superstore|Gearbox|Riverside Rentals and Repairs|Sutton Bridge Garage (bikes on Tuesdays)|Hillcrest School Bike Club|Queens Road|Ravenscourt Upholstery and Cycle Restoration|The Shed|Tanyard Lane Recycling Centre Reuse Shop|Blackthorn Outdoor Adventure Store|Mill Lane|Oakwell Hospital Staff Cycle Scheme|Parade Cycles|Station Approach Left Luggage and Bike Repairs|Wharf Street".split(
    "|",
  );
const PLOTS = [
  "Rhubarb end",
  "By the gate",
  "Mrs Oduya's",
  "The orchard",
  "Scout troop",
  "Pond side",
  "North fence",
  "Old greenhouse",
  "Plot 14",
  "Compost corner",
  "Primary school",
  "Bee garden",
];
export const SMALL: Record<string, Ans> = {
  // Hard on purpose: thirty rows with long names, twelve lines, a value of nothing, all values alike, one a thousand times the rest, two words.
  s01: T(
    "Fettle fixed a puncture in 9 minutes; the slowest took 78",
    "dots",
    "Median time to fix a puncture, minutes",
    SHOPS.map((n, i) => [n, String(i === 5 ? 9 : i === 19 ? 78 : 14 + ((i * 29) % 53))]),
    {
      rowIs: "workshop",
      strong: ["Fettle"],
      note: ["No booking, one stand kept free", "Fettle"],
      tested: "Three punctures at each of 30 workshops.",
    },
  ),
  s02: T(
    "Only the bee garden kept picking into October",
    "lines",
    "Weight picked, kg",
    PLOTS.map((n, k) => [
      n,
      ...[0, 1, 2, 3, 4, 5].map((j) =>
        (k === 11 ? 3 + j * 2.1 : 2 + ((k * 7) % 11) + (j < 3 ? j * 2.6 : (5 - j) * 2.3) - (j === 5 ? k * 0.17 : 0)).toFixed(1),
      ),
    ]),
    {
      across: ["May", "Jun", "Jul", "Aug", "Sep", "Oct"],
      acrossName: "Month",
      rowIs: "plot",
      strong: ["Bee garden"],
      note: ["Autumn raspberries", "Bee garden", "Oct"],
    },
  ),
  s03: T(
    "Nobody returned a cup to the library hatch",
    "dots",
    "Cups returned in a week",
    [
      ["Main canteen", "212"],
      ["Sports hall", "64"],
      ["Library hatch", "0"],
      ["Night bus stop", "7"],
    ],
    { rowIs: "drop-off point", strong: ["Library hatch"], note: ["The hatch closes at five", "Library hatch"] },
  ),
  s04: T(
    "Every bench carried the same load",
    "dots",
    "Load before it creaked, kg",
    [
      ["Ash", "120"],
      ["Beech", "120"],
      ["Oak", "120"],
      ["Pine", "120"],
      ["Larch", "120"],
    ],
    { rowIs: "wood" },
  ),
  s05: T(
    "One spring gave 4,120 litres; the rest gave under 9",
    "dots",
    "Water in an hour, litres",
    [
      ["Upper spring", "3.1"],
      ["Chapel well", "8.6"],
      ["Quarry foot", "4,120"],
      ["Beck head", "5.0"],
    ],
    { rowIs: "spring", strong: ["Quarry foot"], note: ["Fed by the old mine", "Quarry foot"] },
  ),
  s06: T(
    "Owls won",
    "dots",
    "Goals",
    [
      ["Owls", "31"],
      ["Kestrels", "22"],
    ],
    { rowIs: "team", strong: ["Owls"] },
  ),
  s07: T(
    "Cork cut two rooms to under 35 dB",
    "pairs",
    "Noise from next door, dB",
    [
      ["Rehearsal room", "52", "34"],
      ["Green room", "47", "33"],
      ["Office", "41", "38"],
      ["Store", "39", "39"],
    ],
    {
      across: ["Bare wall", "Cork"],
      rowIs: "room",
      strong: ["Rehearsal room", "Green room"],
      limit: ["35", "Quiet enough to record"],
      note: ["Lost 18 dB", "Rehearsal room", "Cork"],
    },
  ),
  s08: T(
    "Yield peaked at 16 hours of light, not the 12 on the packet",
    "lines",
    "Weight of leaves, g",
    [
      ["Basil", "11.2", "19.8", "27.5", "24.1"],
      ["Mint", "9.0", "14.4", "18.2", "17.9"],
    ],
    {
      across: ["8", "12", "16", "20"],
      acrossName: "Hours of light a day",
      rowIs: "herb",
      strong: ["Basil", "Mint"],
      limit: ["12", "Packet advice", "across"],
      note: ["Best of the eight trays", "Basil", "16"],
    },
  ),
  s09: T(
    "Colonies on the damp cloth reached 940,000 in a day",
    "lines",
    "Bacteria on a square centimetre",
    [
      ["Damp cloth", "40", "900", "31,000", "940,000"],
      ["Dry cloth", "35", "60", "110", "240"],
      ["Paper towel", "20", "25", "22", "30"],
    ],
    { across: ["0", "8", "16", "24"], acrossName: "Hours after wiping", rowIs: "cloth", strong: ["Damp cloth"] },
  ),
  s10: T(
    "Small islands hold far fewer kinds of snail",
    "cloud",
    "Kinds of snail",
    [
      ["Inner Holm", "0.2", "3"],
      ["Skerry", "0.9", "6"],
      ["Lamb Isle", "4", "9"],
      ["Grass Holm", "18", "14"],
      ["Stronsa", "95", "22"],
      ["Mainland", "640", "31"],
      ["Ruskholm", "1.6", "11"],
    ],
    { across: ["Area, km²", "Kinds of snail"], rowIs: "island", strong: ["Ruskholm"], note: ["Never grazed", "Ruskholm"] },
  ),
  s11: T(
    "Kestrel sightings fell to 4 in August",
    "lines",
    "Sightings in a week",
    [
      ["Heath", "12", "15", "", "18", "4", "9"],
      ["Common", "8", "", "", "11", "7", "6"],
      ["Quarry", "5", "6", "", "9", "9", "10"],
    ],
    {
      across: ["Apr", "May", "Jun", "Jul", "Aug", "Sep"],
      acrossName: "Month",
      rowIs: "site",
      strong: ["Heath"],
      note: ["Heath fires closed the path", "Heath", "Aug"],
    },
  ),
  s12: T(
    "Two of five glues held past the end of the scale",
    "dots",
    "Pull before it gave, N",
    [
      ["Bone glue", "480"],
      ["PVA", "600+"],
      ["Epoxy", "600+"],
      ["Hot melt", "95.5"],
      ["Rice paste", "<0.1"],
    ],
    { rowIs: "glue", strong: ["PVA", "Epoxy"], limit: ["600", "End of the scale"] },
  ),
  s13: T(
    "Only the late bus gained riders",
    "dots",
    "Change in riders in a year, %",
    [
      ["Early", "−12.4"],
      ["Midday", "−3.0"],
      ["School run", "−1.8"],
      ["Late", "6.5"],
    ],
    { rowIs: "service", strong: ["Late"], note: ["The new night shift uses it", "Late"] },
  ),
  s14: T(
    "Rents fell most in the old town",
    "dots",
    "Fall in rent, %",
    [
      ["Old town", "−9.1"],
      ["Harbour", "−4.0"],
      ["New estate", "−1.8"],
    ],
    { rowIs: "area", strong: ["Old town"] },
  ),
  s15: T(
    "The new boat finished first in three of the last four races",
    "lines",
    "Finishing place",
    [
      ["Wren", "9", "7", "6", "1", "3", "1", "1"],
      ["Dunlin", "2", "3", "1", "4", "1", "5", "2"],
    ],
    { across: ["1", "2", "3", "4", "5", "6", "7"], acrossName: "Race", rowIs: "boat", strong: ["Wren"], limit: ["3.5", "New keel fitted", "across"] },
  ),
  s16: T(
    "Texts brought back 3 in 100 lapsed members; posters almost none",
    "shares",
    "Came back",
    [
      ["Text", "96", "3,204"],
      ["Email", "71", "6,480"],
      ["Letter", "22", "1,130"],
      ["Poster", "4", "5,012"],
    ],
    { across: ["Came back", "Members reached"], rowIs: "message", strong: ["Text"], note: ["Costs 4p each", "Text"] },
  ),
  s17: T(
    "Nine of 12 testers finished with the big buttons",
    "shares",
    "Finished",
    [
      ["Small buttons", "3", "12"],
      ["Big buttons", "9", "12"],
      ["Voice", "6", "11"],
    ],
    { across: ["Finished the form", "Testers"], rowIs: "design", strong: ["Big buttons"], note: ["Median age 71", "Big buttons"] },
  ),
  s18: T(
    "Trained guides were asked back by 88% of schools",
    "shares",
    "Asked back",
    [
      ["Trained", "211", "240"],
      ["Untrained", "96", "188"],
    ],
    { across: ["Asked back", "Visits"], rowIs: "guide", strong: ["Trained"] },
  ),
  s19: T(
    "The new index cut the slowest searches from 2,310 to 480 ms",
    "pairs",
    "Search time, ms",
    [
      ["p50", "41", "39"],
      ["p90", "620", "151"],
      ["p99", "2,310", "480"],
    ],
    { across: ["Old index", "New index"], rowIs: "percentile", strong: ["p99"] },
  ),
  s20: T(
    "The tank at the foot of the hill overflowed twice",
    "lines",
    "Water level, cm",
    [
      ["T1 Header tank", "80", "82", "85", "84", "90", "88"],
      ["T2 Orchard tank", "60", "71", "77", "80", "96", "90"],
      ["T3 Yard tank by the milking parlour", "42", "58", "101", "88", "118", "97"],
      ["T4 Hilltop", "30", "33", "31", "36", "40", "38"],
    ],
    {
      across: ["1 Nov", "8 Nov", "15 Nov", "22 Nov", "29 Nov", "6 Dec"],
      acrossName: "Date",
      rowIs: "tank",
      strong: ["T3 Yard tank by the milking parlour"],
      limit: ["100", "Rim"],
      note: ["Pump failed overnight", "T3 Yard tank by the milking parlour", "29 Nov"],
    },
  ),
  s21: T(
    "Cheaper seats sold faster, except in the gods",
    "cloud",
    "Days to sell out",
    [
      ["Stalls", "42", "19"],
      ["Circle", "35", "15"],
      ["Upper circle", "24", "8"],
      ["Boxes", "60", "31"],
      ["Gods", "12", "27"],
      ["Standing", "8", "2"],
    ],
    { across: ["Price, £", "Days to sell out"], rowIs: "part of the house", strong: ["Gods"], note: ["Half the stage is hidden", "Gods"] },
  ),
  s22: T(
    "Kiln 2 cooled twice as fast once the damper was mended",
    "lines",
    "Temperature, °C",
    [
      ["Before the repair", "1,240", "1,105", "980", "870"],
      ["After", "1,240", "960", "715", "540"],
    ],
    {
      across: ["0", "2", "4", "6"],
      acrossName: "Hours after firing",
      rowIs: "run",
      strong: ["After"],
      note: ["540 °C after six hours", "After", "6"],
    },
  ),
  s23: T(
    "Reading the recipe aloud halved the mistakes of people who had never cooked it",
    "dots",
    "Mistakes made while cooking a dish for the first time, average of three judges",
    [
      ["Read the recipe silently, as printed on the card", "6.4"],
      ["Had the recipe read aloud by a partner standing beside them", "3.1"],
    ],
    {
      rowIs: "way of cooking",
      strong: ["Had the recipe read aloud by a partner standing beside them"],
      note: [
        "Half as many, though these cooks also took eleven minutes longer over the same dish",
        "Had the recipe read aloud by a partner standing beside them",
      ],
    },
  ),
  s24: T(
    "Twelve of 14 choristers held the note longer after eight weeks",
    "pairs",
    "Longest held note, seconds",
    ["Asha", "Ben", "Carys", "Dev", "Ewa", "Finlay", "Grace", "Hamza", "Isla", "Jude", "Kemi", "Lowri", "Mo", "Nell"].map((n, i) => [
      n,
      (11 + ((i * 5) % 9) * 1.1).toFixed(1),
      (11 + ((i * 5) % 9) * 1.1 + (i === 3 || i === 9 ? -1.2 : 1.4 + ((i * 3) % 7) * 0.6)).toFixed(1),
    ]),
    { across: ["Week 0", "Week 8"], rowIs: "singer", note: ["Had a cold in week 8", "Dev", "Week 8"] },
  ),
  s25: T("Moth counts halved between 1998 and 2023", "lines", "Moths in the trap, a night", [["Moths", "212", "187", "190", "143", "118", "104"]], {
    across: ["1998", "2003", "2008", "2013", "2018", "2023"],
    acrossName: "Year",
    rowIs: "year",
    strong: ["Moths"],
    note: ["Street lamps went to LED", "Moths", "2013"],
  }),
  s26: T(
    "Two trays ran out before noon",
    "dots",
    "Portions left at 2 pm",
    [
      ["Chilli", "0"],
      ["Daal", "0"],
      ["Lasagne", "14"],
      ["Pie", "31"],
    ],
    { rowIs: "tray", strong: ["Chilli", "Daal"] },
  ),
  s27: T(
    "Reeds and willow stayed under the lead limit all summer",
    "lines",
    "Lead in the outflow, µg/l",
    [
      ["Bare bed", "31", "33", "36", "41", "44"],
      ["Gravel", "24", "25", "25", "27", "30"],
      ["Moss", "18", "16", "15", "17", "16"],
      ["Watercress", "15", "13", "12", "13", "14"],
      ["Sedge", "14", "11", "11", "12", "11"],
      ["Reeds", "13", "9", "7", "6", "5"],
      ["Willow", "12", "9", "8", "6", "6"],
      ["Iris", "17", "14", "12", "12", "11"],
    ],
    {
      across: ["May", "Jun", "Jul", "Aug", "Sep"],
      acrossName: "Month",
      rowIs: "bed",
      strong: ["Reeds", "Willow"],
      limit: ["10", "Limit"],
      note: ["Roots reached the liner", "Reeds", "Jul"],
    },
  ),
  s28: T(
    "Four of five clocks ran true again after cleaning",
    "pairs",
    "Seconds lost in a day",
    [
      ["Hall", "94", "3"],
      ["Tower", "210", "12"],
      ["Parlour", "41", "2"],
      ["Study", "17", "1"],
      ["Kitchen", "33", ""],
    ],
    { across: ["Before", "After"], rowIs: "clock", strong: ["Tower"], note: ["Spring snapped in the clean", "Kitchen"] },
  ),
};

/* ---------------- the readings behind them ---------------- */

const spread = (q: Dice, n: number, at: number, by: number, lo = 0) => Array.from({ length: n }, () => Math.max(lo, at + q.bell() * by));
const each = <A,>(n: number, f: (i: number) => A) => Array.from({ length: n }, (_, i) => f(i));
const day = (from: string, i: number) => new Date(Date.parse(from) + i * 864e5).toISOString().slice(0, 10);
export function deep(): Record<string, Checked> {
  const out: Record<string, Checked> = {},
    q = dice(41),
    put = (id: string, r: Recipe, d: PlotData) => {
      out[id] = { recipe: r, data: d };
    };
  {
    // Levels of one column: every reading a dot, each group's average its tick.
    const L = ["Bare soil", "Straw", "Leaf mulch"],
      w = [spread(q, 24, 9, 3), spread(q, 24, 12, 3.4), spread(q, 24, 19, 4.2)],
      d = rows(
        num("Worms", w.flat()),
        group(
          "Mulch",
          w.flatMap((v, k) => v.map(() => L[k]!)),
          L,
        ),
      );
    put(
      "d01",
      recipe({
        form: "marks",
        y: ["Worms"],
        by: "Mulch",
        centre: "mean",
        title: "Leaf mulch held twice the worms of bare soil",
        strong: "Leaf mulch",
        mark: "F3",
        note: "Twice as many as bare soil",
        noteOn: "Mulch = Leaf mulch",
        names: { Worms: "Worms in a square", Mulch: "Mulch", row: "square" },
        facts: L.map((l, k) => fact(d, `F${k + 1}`, "mean", "Worms", `Mulch = ${l}`, { dp: 1 })),
        tested: "24 squares under each mulch, dug in one week.",
      }),
      d,
    );
    put(
      "d02",
      recipe({
        form: "marks",
        y: ["Worms"],
        by: "Mulch",
        centre: "mean",
        title: "Straw and leaf mulch both beat bare soil",
        strongs: ["Straw", "Leaf mulch"],
        mark: "F3",
        names: { Worms: "Worms in a square", Mulch: "Mulch", row: "square" },
        facts: L.map((l, k) => fact(d, `F${k + 1}`, "mean", "Worms", `Mulch = ${l}`, { dp: 1 })),
      }),
      d,
    );
  }
  {
    // Eight groups with long names and few readings each.
    const L = [
        "Ferry terminal",
        "Harbour Road northbound",
        "University library",
        "St Giles",
        "Hospital main entrance",
        "Retail park",
        "Station",
        "Cemetery gates",
      ],
      v = L.map((_, k) => spread(q, 9 + (k % 3), 3 + ((k * 5) % 11), 1.6 + (k % 3), 0)),
      d = rows(
        num("Wait", v.flat(), 1, "min"),
        group(
          "Stop",
          v.flatMap((l, k) => l.map(() => L[k]!)),
          L,
        ),
      );
    put(
      "d03",
      recipe({
        form: "marks",
        y: ["Wait"],
        by: "Stop",
        centre: "mean",
        title: "The library stop had the longest average wait",
        strong: "University library",
        mark: "F3",
        names: { Wait: "Wait for a bus", Stop: "Stop", row: "wait" },
        facts: L.map((l, k) => fact(d, `F${k + 1}`, "mean", "Wait", `Stop = ${l}`, { dp: 1 })),
        tested: "76 waits timed at eight stops.",
      }),
      d,
    );
  }
  {
    // An ordered scale along the bottom: every reading, the averages joined through them.
    const X = [0, 4, 8, 12, 16],
      h = X.map((x) => spread(q, 10, 4 + 11 * (1 - Math.exp(-x / 4)), 1.4)),
      d = rows(
        num("Height", h.flat(), 1, "cm"),
        num(
          "Light",
          h.flatMap((v, k) => v.map(() => X[k]!)),
          0,
          "h",
        ),
      );
    put(
      "d04",
      recipe({
        form: "cloud",
        x: "Light",
        y: ["Height"],
        centre: "mean",
        title: "Seedlings barely gained after 12 hours of light",
        mark: "F4",
        note: "Four more hours added little",
        noteOn: "Light = 12",
        names: { Height: "Height after three weeks, cm", Light: "Hours of light a day", row: "seedling" },
        facts: X.map((x, k) => fact(d, `F${k + 1}`, "mean", "Height", `Light = ${x}`, { dp: 1, extra: ["Light"] })),
      }),
      d,
    );
    const G = ["Tap water", "Weak tea"],
      g = G.flatMap((_, s) => X.map((x) => spread(q, 8, 4 + (s ? 13 : 9) * (1 - Math.exp(-x / 6)), 1.1))),
      d2 = rows(
        num("Height", g.flat(), 1, "cm"),
        num(
          "Light",
          g.flatMap((v, k) => v.map(() => X[k % 5]!)),
          0,
          "h",
        ),
        group(
          "Watered with",
          g.flatMap((v, k) => v.map(() => G[Math.floor(k / 5)]!)),
          G,
        ),
      );
    put(
      "d05",
      recipe({
        form: "cloud",
        x: "Light",
        y: ["Height"],
        by: "Watered with",
        centre: "mean",
        title: "Weak tea grew taller seedlings wherever there was light",
        strong: "Weak tea",
        mark: "F10",
        names: { Height: "Height after three weeks, cm", Light: "Hours of light a day", "Watered with": "Watered with", row: "seedling" },
        facts: G.flatMap((s, i) =>
          X.map((x, k) => fact(d2, `F${i * 5 + k + 1}`, "mean", "Height", `Watered with = ${s} and Light = ${x}`, { dp: 1, extra: ["Light"] })),
        ),
      }),
      d2,
    );
    const V = ["Cress", "Radish", "Lettuce", "Rocket"],
      f = V.flatMap((_, s) => X.map((x) => spread(q, 5, 3 + (4 + s * 3.2) * (1 - Math.exp(-x / 7)), 0.8))),
      d3 = rows(
        num("Height", f.flat(), 1, "cm"),
        num(
          "Light",
          f.flatMap((v, k) => v.map(() => X[k % 5]!)),
          0,
          "h",
        ),
        group(
          "Plant",
          f.flatMap((v, k) => v.map(() => V[Math.floor(k / 5)]!)),
          V,
        ),
      );
    put(
      "d27",
      recipe({
        form: "cloud",
        x: "Light",
        y: ["Height"],
        by: "Plant",
        centre: "mean",
        title: "Rocket and lettuce pulled away once they had eight hours of light",
        strongs: ["Rocket", "Lettuce"],
        mark: "F18",
        note: "Twice the height of cress",
        noteOn: "Plant = Rocket and Light = 8",
        names: { Height: "Height, cm", Light: "Hours of light a day", Plant: "Plant", row: "seedling" },
        facts: V.flatMap((s, i) =>
          X.map((x, k) => fact(d3, `F${i * 5 + k + 1}`, "mean", "Height", `Plant = ${s} and Light = ${x}`, { dp: 1, extra: ["Light"] })),
        ),
      }),
      d3,
    );
    put(
      "d06",
      recipe({
        form: "cloud",
        x: "Light",
        y: ["Height"],
        by: "Plant",
        centre: "mean",
        title: "Rocket needed the most light and grew the tallest",
        strong: "Rocket",
        mark: "F1",
        names: { Height: "Height, cm", Light: "Hours of light a day", Plant: "Plant", row: "seedling" },
        facts: [fact(d3, "F1", "mean", "Height", "Plant = Rocket and Light = 16", { dp: 1, extra: ["Light"] })],
      }),
      d3,
    );
  }
  {
    // Stretches of a number column: every reading, each stretch's average a level line over it.
    const n = 30,
      v = each(n, (i) => (i < 10 ? 58 : i < 20 ? 82 : 74) + q.bell() * 9),
      d = rows(
        num("On time", v, 0, "%"),
        order(
          "Week",
          each(n, (i) => i + 1),
        ),
      ),
      S = [
        [1, 10],
        [11, 20],
        [21, 30],
      ],
      F = S.map(([a, b], k) => fact(d, `F${k + 1}`, "mean", "On time", `Week >= ${a} and Week <= ${b}`, { dp: 0 }));
    put(
      "d07",
      recipe({
        form: "time",
        x: "Week",
        y: ["On time"],
        centre: "mean",
        title: "Trains ran on time more often after the new timetable, then slipped",
        mark: "F2",
        steps: ["F1", "F2", "F3"],
        guide: { kind: "level", at: "S1", axis: "x", name: "New timetable" },
        names: { "On time": "Trains on time, %", Week: "Week", row: "week" },
        facts: F,
        stated: [says("S1", "week 11", 10.5)],
        tested: "30 weeks of one line.",
      }),
      d,
    );
    // Many readings at each step.
    const m = 240,
      xs = each(m, (i) => 1 + (i % 24)),
      w = xs.map((x) => (x <= 8 ? 21 : x <= 16 ? 34 : 27) + q.bell() * 6),
      d2 = rows(num("Depth", w, 1, "cm"), num("Metre", xs, 0, "m")),
      F2 = [
        [1, 8],
        [9, 16],
        [17, 24],
      ].map(([a, b], k) => fact(d2, `F${k + 1}`, "mean", "Depth", `Metre >= ${a} and Metre <= ${b}`, { dp: 1, extra: ["Metre"] }));
    put(
      "d08",
      recipe({
        form: "time",
        x: "Metre",
        y: ["Depth"],
        centre: "mean",
        title: "The stream was deepest between 9 and 16 metres",
        mark: "F2",
        steps: ["F1", "F2", "F3"],
        names: { Depth: "Depth of water, cm", Metre: "Distance from the bridge, m", row: "reading" },
        facts: F2,
      }),
      d2,
    );
  }
  {
    // Two columns of one thing.
    const n = 42,
      a = spread(q, n, 64, 11),
      b0 = a.map((v) => v + q.bell() * 7),
      b = b0.map((v) => Math.round(v - 6 - (mean(b0) - mean(a)))),
      d = rows(num("With the crib sheet", b, 0, "s"), num("From memory", a, 0, "s")),
      up = b.filter((v, i) => v < a[i]!).length;
    put(
      "d09",
      recipe({
        form: "cloud",
        x: "From memory",
        y: ["With the crib sheet"],
        title: "A crib sheet saved bell ringers six seconds a round",
        mark: "F1",
        note: "{F1} of 42 were quicker with it",
        guide: { kind: "same", name: "No quicker" },
        names: { "With the crib sheet": "With the crib sheet, s", "From memory": "From memory, s", row: "ringer" },
        facts: [
          {
            ...fact(d, "F1", "count", "With the crib sheet", "With the crib sheet < From memory", { extra: ["From memory"] }),
            value: up,
            text: String(up),
          },
          gap("F2", ["With the crib sheet", "From memory"], mean(b) - mean(a), `\u2212${number(mean(a) - mean(b), 0)} s`),
        ],
      }),
      d,
    );
    const L = ["From memory", "With the crib sheet"],
      d2 = rows(num("Time", [...a, ...b], 0, "s"), group("Way", [...a.map(() => L[0]!), ...b.map(() => L[1]!)], L));
    put(
      "d10",
      recipe({
        form: "marks",
        y: ["Time"],
        by: "Way",
        centre: "mean",
        title: "A crib sheet saved bell ringers six seconds a round",
        strong: L[1],
        mark: "F3",
        names: { Time: "Time for a round", Way: "Way", row: "round" },
        facts: [
          fact(d2, "F1", "mean", "Time", `Way = ${L[0]}`, { dp: 1 }),
          fact(d2, "F2", "mean", "Time", `Way = ${L[1]}`, { dp: 1 }),
          gap("F3", ["Time", "Way"], mean(b) - mean(a), `${number(mean(a) - mean(b), 1)} s`, ["F1", "F2"]),
        ],
        tested: "42 ringers, a round each way.",
      }),
      d2,
    );
  }
  {
    // Statistics of the same readings: how they spread, the copied ones marked.
    const n = 900,
      v = each(n * 2, (i) => Math.exp((i < n ? 3.4 : 3.3) + q.bell() * 0.5) + (q.some(0.06) ? (i < n ? 420 : 160) * (0.7 + q.next()) : 0)),
      L = ["Paper form", "Tablet"],
      d = rows(
        num("Seconds", v, 0, "s"),
        group(
          "Form",
          v.map((_, i) => L[i < n ? 0 : 1]!),
          L,
        ),
      );
    put(
      "d11",
      recipe({
        form: "spreads",
        y: ["Seconds"],
        by: "Form",
        log: ["x"],
        title: "The slowest sign-ins got quicker on the tablet; the usual one didn't",
        mark: "F2",
        strong: "Tablet",
        names: { Seconds: "Time to sign in, s", Form: "Form", row: "visitor" },
        facts: [fact(d, "F1", "p95", "Seconds", "Form = Paper form", { dp: 0 }), fact(d, "F2", "p95", "Seconds", "Form = Tablet", { dp: 0 })],
        tested: "1,800 visitors over nine days.",
      }),
      d,
    );
  }
  {
    // Part of a whole: each one a dot.
    const d = rows(group("Bait", ["Peanut butter", "Oats", "Seed", "Empty"]), num("Caught", [41, 28, 17, 2]), num("Traps set", [60, 60, 60, 20]));
    put(
      "d12",
      recipe({
        form: "shares",
        x: "Bait",
        y: ["Caught", "Traps set"],
        title: "Peanut butter filled two traps in three",
        strong: "Peanut butter",
        mark: "F1",
        noteOn: "Peanut butter",
        note: "Mostly wood mice",
        names: { Caught: "Traps that caught something", "Traps set": "Traps set", Bait: "Bait", row: "trap" },
        facts: [
          {
            id: "F1",
            kind: "share",
            table: "T1",
            cols: ["Caught", "Traps set"],
            where: "Bait = Peanut butter",
            value: (100 * 41) / 60,
            text: "68%",
            of: 60,
            from: "all",
          },
        ],
      }),
      d,
    );
    // Totals by stage through time: each week's own share, the stages' as level lines.
    const n = 20,
      of = each(n, () => q.int(30, 60)),
      got = of.map((o, i) => Math.round(o * Math.min(0.98, (i < 8 ? 0.42 : i < 14 ? 0.71 : 0.63) + q.bell() * 0.06))),
      e = rows(
        num("Sorted right", got),
        num("Bags checked", of),
        order(
          "Week",
          each(n, (i) => i + 1),
        ),
      ),
      share = (id: string, a: number, b: number): Fact => {
        const s = (v: number[]) => v.slice(a - 1, b).reduce((p, t) => p + t, 0);
        return {
          id,
          kind: "share",
          table: "T1",
          cols: ["Sorted right", "Bags checked"],
          where: `Week >= ${a} and Week <= ${b}`,
          value: (100 * s(got)) / s(of),
          text: `${((100 * s(got)) / s(of)).toFixed(0)}%`,
          of: s(of),
          from: "all",
        };
      };
    put(
      "d13",
      recipe({
        form: "shares",
        x: "Week",
        y: ["Sorted right", "Bags checked"],
        title: "Coloured lids raised correct sorting, and most of it lasted",
        mark: "F2",
        steps: ["F1", "F2", "F3"],
        names: { "Sorted right": "Bags sorted right", "Bags checked": "Bags checked", Week: "Week", share: "Bags sorted right, %", row: "week" },
        guide: { kind: "level", at: "S1", axis: "x", name: "Coloured lids" },
        facts: [share("F1", 1, 8), share("F2", 9, 14), share("F3", 15, 20)],
        stated: [says("S1", "week 9", 8.5)],
        tested: "Bags opened on one bin round a week, for 20 weeks.",
      }),
      e,
    );
  }
  {
    // Days, with a level for each stretch.
    const n = 63,
      v = each(n, (i) => 210 + (i % 7 > 4 ? 150 : 0) + (i > 30 ? 60 : 0) + q.bell() * 40),
      d = rows(
        num("Visitors", v),
        dates(
          "Date",
          each(n, (i) => day("2025-04-01", i)),
        ),
      ),
      F = [fact(d, "F1", "mean", "Visitors", "Date < 2025-05-02", { dp: 0 }), fact(d, "F2", "mean", "Visitors", "Date >= 2025-05-02", { dp: 0 })];
    put(
      "d14",
      recipe({
        form: "calendar",
        x: "Date",
        y: ["Visitors"],
        title: "The free Friday brought more visitors on every kind of day",
        mark: "F2",
        steps: ["F1", "F2"],
        guide: { kind: "level", at: "S1", axis: "x", name: "Free Fridays start" },
        names: { Visitors: "Visitors a day", Date: "Date", row: "day" },
        facts: F,
        stated: [says("S1", "2 May", Date.parse("2025-05-02") / 864e5)],
      }),
      d,
    );
  }
  {
    // Dated things by kind, and a short list of events.
    const K = ["Letters", "Photographs", "Maps"],
      y = each(46, (i) => `${1898 + Math.floor(Math.abs(q.bell()) * 9) + (i % 5) * 4}-01-01`),
      d = rows(
        dates("Year", y),
        group(
          "Kind",
          y.map((_, i) => K[i % 7 < 3 ? 0 : i % 7 < 6 ? 1 : 2]!),
          K,
        ),
      ),
      c = match(d, "Year >= 1914-01-01")!.filter(Boolean).length;
    put(
      "d15",
      recipe({
        form: "dated",
        x: "Year",
        by: "Kind",
        title: "Most of the box dates from before the war",
        mark: "F1",
        note: `{F1} of 46 are later than 1913`,
        names: { Year: "Year", Kind: "Kind", row: "item" },
        facts: [fact(d, "F1", "count", "Year", "Year >= 1914-01-01")],
      }),
      d,
    );
    void c;
    const E = [
        ["1921-03-01", "Club founded"],
        ["1934-06-02", "First regatta"],
        ["1940-09-14", "Boathouse bombed"],
        ["1951-05-05", "New boathouse"],
        ["1972-04-08", "Women's crew"],
        ["1998-07-19", "Fire"],
        ["2003-10-01", "Reopened"],
      ],
      e = rows(
        dates(
          "Date",
          E.map((t) => t[0]!),
        ),
        label(
          "Event",
          E.map((t) => t[1]!),
        ),
      );
    put(
      "d16",
      recipe({
        form: "dated",
        x: "Date",
        title: "The boathouse was lost twice in sixty years",
        strongs: ["Boathouse bombed", "Fire"],
        names: { Date: "Date", row: "event" },
        facts: [fact(e, "F1", "count", "Date", "Date = 1940-09-14 or Date = 1998-07-19".split(" or ")[0]!)],
      }),
      e,
    );
  }
  {
    // The far end, a result of no difference, a straight line, and two groups with an upright limit.
    const v = each(320, () => Math.exp(2.6 + q.bell() * 1.05)),
      d = rows(num("Days", v, 0, "days")),
      k = v.filter((t) => Math.round(t) > 60).length;
    put(
      "d17",
      recipe({
        form: "tail",
        y: ["Days"],
        title: "A few loans came back more than two months late",
        mark: "F1",
        note: "{F1} loans over 60 days",
        names: { Days: "Days late", row: "loan" },
        facts: [{ ...fact(d, "F1", "count", "Days", "Days > 60"), text: String(k) }],
      }),
      d,
    );
    const L = ["Quiet carriage", "Ordinary carriage"],
      n = spread(q, 60, 7.1, 1.1).concat(spread(q, 60, 7.0, 1.2)),
      e = rows(
        num("Score", n, 1),
        group(
          "Carriage",
          n.map((_, i) => L[i < 60 ? 0 : 1]!),
          L,
        ),
      );
    put(
      "d18",
      recipe({
        form: "nothing",
        y: ["Score"],
        by: "Carriage",
        centre: "mean",
        title: "The quiet carriage made no clear difference to how rested people felt",
        mark: "F3",
        note: "{F3} points apart",
        unclear: true,
        names: { Score: "How rested, out of 10", Carriage: "Carriage", row: "passenger" },
        facts: [
          fact(e, "F1", "mean", "Score", `Carriage = ${L[0]}`, { dp: 2 }),
          fact(e, "F2", "mean", "Score", `Carriage = ${L[1]}`, { dp: 2 }),
          gap("F3", ["Score", "Carriage"], mean(n.slice(0, 60)) - mean(n.slice(60)), Math.abs(mean(n.slice(0, 60)) - mean(n.slice(60))).toFixed(2), [
            "F1",
            "F2",
          ]),
        ],
      }),
      e,
    );
    const x = each(34, () => 2 + q.next() * 26),
      h = x.map((t) => 14 + t * 1.7 + q.bell() * 6),
      f = rows(num("Height", [...h, 12], 0, "m"), num("Girth", [...x, 27], 1, "m"), label("Tree", [...x.map((_, i) => `Tree ${i + 1}`), "Old Tom"]));
    put(
      "d19",
      recipe({
        form: "cloud",
        x: "Girth",
        y: ["Height"],
        title: "Thicker trunks meant taller trees, except for Old Tom",
        mark: "F1",
        note: "Struck by lightning in 1987",
        noteOn: "Tree = Old Tom",
        guide: { kind: "fit" },
        names: { Height: "Height, m", Girth: "Girth at chest height, m", row: "tree" },
        facts: [fact(f, "F1", "min", "Height", "Girth = 27", { extra: ["Girth"] })],
      }),
      f,
    );
    const m = 180,
      a = each(m, () => q.next() * 40),
      s = each(m, (i) => (i % 2 ? "Morning" : "Evening")),
      z = a.map((t, i) => 92 - t * (i % 2 ? 0.5 : 1.1) + q.bell() * 6),
      g = rows(num("Heard", z, 0, "%"), num("Distance", a, 0, "m"), group("Session", s, ["Morning", "Evening"]));
    put(
      "d20",
      recipe({
        form: "cloud",
        x: "Distance",
        y: ["Heard"],
        by: "Session",
        title: "Past 25 metres the evening audience lost the thread",
        strong: "Evening",
        mark: "F1",
        guide: { kind: "level", at: "S1", axis: "x", name: "Last speaker" },
        names: { Heard: "Words heard right, %", Distance: "Distance from the stage, m", Session: "Session", row: "listener" },
        facts: [fact(g, "F1", "mean", "Heard", "Session = Evening and Distance > 25", { dp: 0, extra: ["Distance"] })],
        stated: [says("S1", "25 m", 25)],
      }),
      g,
    );
  }
  {
    // Two groups through time, two measures through time, one column with a limit, thousands of rows, stated numbers.
    const Q = each(12, (i) => day("2022-01-01", i * 91)),
      G = ["No garden", "Garden"],
      c = Q.flatMap((t, i) => each(14, (j) => ({ t, g: G[j % 2]!, v: 31 + (j % 2 ? i * 0.9 : i * 0.2) + q.bell() * 4 }))),
      rise =
        mean(c.filter((r) => r.g === G[1] && r.t === Q[11]).map((r) => r.v)) - mean(c.filter((r) => r.g === G[1] && r.t === Q[0]).map((r) => r.v)),
      d = rows(
        num(
          "Bees",
          c.map((r) => r.v),
        ),
        dates(
          "Quarter",
          c.map((r) => r.t),
        ),
        group(
          "Street",
          c.map((r) => r.g),
          G,
        ),
      );
    put(
      "d21",
      recipe({
        form: "time",
        x: "Quarter",
        y: ["Bees"],
        by: "Street",
        centre: "mean",
        title: "Streets with a pocket garden gained bees; the others barely did",
        strong: "Garden",
        mark: "F1",
        note: "{F1} more than in 2022",
        names: { Bees: "Bees in ten minutes", Quarter: "Quarter", Street: "Street", row: "count" },
        facts: [gap("F1", ["Bees", "Street", "Quarter"], rise, `${number(rise, 0)} bees`, undefined, "Street = Garden")],
      }),
      d,
    );
    const w = each(26, (i) => i + 1),
      p = w.map((t) => 40 + t * 1.2 + q.bell() * 7),
      o = p.map((t, i) => t - 6 - i * 0.4 + q.bell() * 3),
      e = rows(order("Week", w), num("Baked", p), num("Sold", o));
    put(
      "d22",
      recipe({
        form: "time",
        x: "Week",
        y: ["Baked", "Sold"],
        title: "The gap between loaves baked and sold kept growing",
        mark: "F1",
        names: { Baked: "Loaves baked", Sold: "Loaves sold", Week: "Week", measure: "Loaves a day", row: "week" },
        facts: [fact(e, "F1", "max", "Sold", "")],
      }),
      e,
    );
    const v = spread(q, 70, 47, 9),
      f = rows(num("Noise", v, 1, "dB")),
      over = v.filter((t) => t > 55).length;
    put(
      "d23",
      recipe({
        form: "marks",
        y: ["Noise"],
        title: "Most nights stayed under the council's 55 dB",
        mark: "F1",
        note: `{F1} nights went over`,
        guide: { kind: "level", at: "S1", axis: "x", name: "Council limit 55" },
        names: { Noise: "Loudest five minutes, dB", row: "night" },
        facts: [{ ...fact(f, "F1", "count", "Noise", "Noise > 55"), text: String(over) }],
        stated: [says("S1", "55 dB", 55, "dB")],
      }),
      f,
    );
    const m = 4200,
      a = each(m, () => q.next() * 100),
      b = a.map((t) => 30 + t * 0.3 + q.bell() * 12),
      g = rows(num("Score", b, 0), num("Hours", a, 0, "h"));
    put(
      "d24",
      recipe({
        form: "cloud",
        x: "Hours",
        y: ["Score"],
        title: "More hours on the simulator went with higher scores",
        mark: "F1",
        guide: { kind: "fit" },
        names: { Score: "Test score", Hours: "Hours on the simulator", row: "driver" },
        facts: [{ id: "F1", kind: "slope", table: "T1", cols: ["Score", "Hours"], value: 3, text: "3.0", step: 10, from: "all" }],
      }),
      g,
    );
    out.d25 = {
      recipe: recipe({
        form: "few",
        y: ["S1", "S2"],
        title: "Moving the stop saved four minutes a trip",
        mark: "S2",
        names: { S1: "Old stop", S2: "New stop", scale: "Minutes from door to platform", row: "trip" },
        stated: [says("S1", "11.2 min", 11.2, "min"), says("S2", "7.1 min", 7.1, "min")],
      }),
    };
    out.d26 = {
      recipe: recipe({
        form: "few",
        y: ["S1", "S2", "S3"],
        title: "Only the glass prism matched the book value",
        mark: "S3",
        names: { S1: "Water", S2: "Perspex", S3: "Glass", scale: "Refractive index", row: "block" },
        guide: { kind: "level", at: "S4", axis: "x", name: "Book value 1.52" },
        stated: [
          { ...says("S1", "1.36", 1.36), pm: 0.02 },
          { ...says("S2", "1.47", 1.47), pm: 0.03 },
          { ...says("S3", "1.52", 1.52), pm: 0.02 },
          says("S4", "1.52", 1.52),
        ],
      }),
    };
  }
  return out;
}
/** Every made-up graph by its number: small tables first, then the readings. */
export const made = (): Record<string, Checked> => ({ ...Object.fromEntries(Object.entries(SMALL).map(([k, a]) => [k, fromRows(a)!])), ...deep() });
