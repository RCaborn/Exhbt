/**
 * Made-up graphs by the hundred for the drawing's own test: every form, with the names, numbers and notes that break
 * drawings. The same seed gives the same graph. Nothing here comes from a real project or from the sample ones.
 */
import type { Checked } from "@/components/graphs/draw";
import type { Fact, Recipe } from "@/lib/graphs/recipe";
import { dates, dice, fact, gap, group, label, num, order, recipe, rows, says, type Dice } from "./made";
import { fromRows, type Ans } from "./made-rows";
import { number } from "@/components/graphs/draw/text";

const SHORT =
  "Oak Ash Elm Birch Rowan Hazel Alder Willow Holly Yew Lime Maple Larch Pine Beech Cherry Plum Pear Apple Quince Medlar Walnut Fig Bay Box Elder Poplar Aspen Hornbeam Sycamore".split(
    " ",
  );
const LONG = [
  "Old library annexe, upper floor",
  "Harbour Road northbound platform",
  "Community radio, evening shift",
  "Second-hand bikes with new tyres",
  "Allotments behind the leisure centre",
  "Unheated greenhouse by the canal",
  "Sixth-form study room (west wing)",
  "Museum store, temporary shelving",
  "Volunteers trained before Easter",
  "Night bus from the hospital",
  "Small kiln with the cracked door",
  "Reclaimed brick in lime mortar",
  "Peat-free compost with grit",
  "Recycled paper, uncoated side",
  "Low-fat milk left on the counter",
  "Swimmers who trained twice a day",
  "Choir practice in the old chapel",
  "Rooftop weather station number two",
  "Ground-floor flats facing the road",
  "Printed leaflets through the door",
  "Posters in the student union",
  "Oat flour with a pinch of salt",
  "Bamboo frame with steel joints",
  "Battery kept in the fridge",
  "Class taught outdoors all term",
  "Route past the railway bridge",
  "Shops open later than eight",
  "Tickets bought on the day",
  "Letters signed by the mayor",
  "Gravel path after heavy rain",
];
const SCALES = [
  ["0%", "1%", "2%", "5%", "10%"],
  ["20 s", "40 s", "60 s"],
  ["p50", "p75", "p90", "p95", "p99"],
  ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
  ["No salt", "5 g", "10 g", "20 g"],
  ["16 to 24", "25 to 44", "45 to 64", "65 and over"],
];
const MEASURES = [
  "Time to dry, minutes",
  "Weight lost, %",
  "Cost a month, £",
  "Growth, cm",
  "Score out of 40",
  "Temperature at noon, °C",
  "Energy used, kWh",
  "Visitors a day",
  "Strength, MPa",
  "Reaction time, ms",
  "Nitrate in the outflow pipe below the weir, mg/l",
  "Pupils who could name the river their town stands on, %",
];
const NOTES = [
  "",
  "",
  "Twice the next best",
  "The only one over the limit",
  "Fell after the first frost",
  "Nobody expected this one to win",
  "Repaired on the second day of testing",
  "Broken",
  "Best of all, and the cheapest to run",
];
const TESTED = ["", "", "Six of each, weighed on the same scales.", "Two visits a week for a whole term.", "120 people, asked twice."];
const LIMITS = ["Limit", "Safe limit", "Target", "Level the council promised in 2019", "Last year"];

const pickNames = (d: Dice, n: number): string[] => {
  const scale = SCALES.find((s) => s.length === n);
  if (scale && d.some(0.3)) return [...scale];
  const from = d.some(0.4) ? LONG : d.some(0.3) ? SHORT.map((t, i) => (i % 2 ? t : LONG[i]!)) : SHORT,
    at = d.int(0, from.length - 1);
  return Array.from({ length: n }, (_, i) => from[(at + i) % from.length]!);
};
const title = (d: Dice, a: string, b?: string) =>
  b
    ? d.pick([
        `${a} and ${b.charAt(0).toLowerCase()}${b.slice(1)} did better than the rest`,
        `${a} beat ${b.charAt(0).toLowerCase()}${b.slice(1)}, and both beat the rest`,
      ])
    : d.pick([
        `${a} won`,
        `${a} came out ahead of every other one tested`,
        `Only ${a.charAt(0).toLowerCase()}${a.slice(1)} stayed on the right side of the line all year`,
        "Costs fell; quality didn't",
        "Strength rose from 31 MPa at 7 days to 46 MPa at the 28-day test",
        "The cheapest one lasted longest, and by some way",
      ]);

/** Numbers as a source writes them, of one of the kinds that have broken a drawing. */
function values(d: Dice, n: number): string[] {
  const kind = d.pick(["plain", "plain", "plain", "alike", "zero", "both", "losses", "huge", "tiny", "close", "thousands", "decimals", "bounds"]),
    f = (v: number, dp: number) => v.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const one = d.int(2, 90),
    dp = d.int(0, 1);
  return Array.from({ length: n }, (_, i) => {
    if (kind === "alike") return f(one, dp);
    if (kind === "zero") return i % 3 ? f(d.next() * 40, dp) : "0";
    if (kind === "both") return f(d.bell() * 20, dp).replace("-", "\u2212");
    if (kind === "losses") return `\u2212${f(1 + d.next() * 30, dp)}`;
    if (kind === "huge") return i === n - 1 ? f(1000 * d.int(2, 9), 0) : f(d.int(1, 9), 0);
    if (kind === "tiny") return f(0.002 + d.next() * 0.09, 3);
    if (kind === "close") return f(97 + d.next() * 2, 1);
    if (kind === "thousands") return f(1000 + d.next() * 90000, 0);
    if (kind === "decimals") return d.some(0.5) ? f(d.next() * 40, 1) : f(d.next() * 9, 2);
    if (kind === "bounds") return i === 0 ? "600+" : i === n - 1 ? "<0.1" : f(d.next() * 600, 1);
    return f(5 + d.next() * 95, dp);
  });
}
const middle = (v: string[]) => {
  const n = v.map((t) => Number(t.replace(/[\u2212]/g, "-").replace(/[,+<]/g, ""))).sort((a, b) => a - b);
  return n[Math.floor(n.length * 0.7)]!;
};
const limitOf = (d: Dice, v: string[]) =>
  d.some(0.35)
    ? { value: number(middle(v), v.some((t) => t.includes(".")) ? 1 : 0), name: d.pick(LIMITS), on: "values" }
    : { value: "", name: "", on: "" };
const strongOf = (d: Dice, names: string[]) => {
  const n = d.pick([0, 1, 1, 1, 2]),
    a = d.int(0, names.length - 1),
    b = (a + d.int(1, Math.max(1, names.length - 1))) % names.length;
  return n === 0 ? [] : n === 1 || a === b ? [names[a]!] : [names[a]!, names[b]!];
};
const words = (d: Dice, names: string[], strong: string[]) => {
  const on = strong[0] ?? d.pick(names),
    text = d.pick(NOTES);
  return { title: title(d, strong[0] ?? d.pick(names), strong[1]), note: { text, on: text ? on : "", at: "" }, tested: d.pick(TESTED) };
};
const ans = (a: Partial<Ans> & Pick<Ans, "kind" | "measure" | "rows">): Ans => ({
  finding: "",
  across: [],
  acrossName: "",
  rowIs: "one",
  from: "",
  strong: [],
  limit: { value: "", name: "" },
  title: "One of them won",
  note: { text: "", on: "", at: "" },
  tested: "",
  ...a,
});

const SMALL: Record<string, (d: Dice) => Ans> = {
  dots: (d) => {
    const n = d.pick([2, 3, 4, 5, 6, 8, 11, 16, 23, 30]),
      names = pickNames(d, n),
      v = values(d, n),
      strong = strongOf(d, names);
    return ans({
      kind: "dots",
      measure: d.pick(MEASURES),
      rows: names.map((name, i) => ({ name, values: [v[i]!] })),
      strong,
      limit: limitOf(d, v),
      ...words(d, names, strong),
    });
  },
  pairs: (d) => {
    const n = d.pick([1, 2, 3, 4, 6, 9, 14]),
      names = pickNames(d, n),
      a = values(d, n),
      b = values(d, n),
      strong = strongOf(d, names),
      across = d.pick([
        ["Before", "After"],
        ["2023", "2024"],
        ["By hand", "With the new machine"],
        ["Morning", "Evening"],
      ]),
      w = words(d, names, strong);
    return ans({
      kind: "pairs",
      measure: d.pick(MEASURES),
      across,
      rows: names.map((name, i) => ({ name, values: [d.some(0.04) && n > 3 ? "" : a[i]!, b[i]!] })),
      strong,
      limit: limitOf(d, a),
      ...w,
      note: { ...w.note, at: w.note.text ? d.pick(across) : "" },
    });
  },
  lines: (d) => {
    const lines = d.pick([1, 1, 2, 3, 4, 6, 9, 12]),
      [across, name] = d.pick<[string[], string]>([
        [["1", "2", "3", "4", "5", "6"], "Week"],
        [["2016", "2017", "2018", "2019", "2020", "2021", "2022", "2023"], "Year"],
        [["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"], "Month"],
        [["16", "64", "256", "1024", "4096"], "Records kept"],
        [["0", "5", "15", "60"], "Minutes after the bell"],
        [["Before", "During", "After"], "When"],
        [["1", "2"], "Visit"],
        [Array.from({ length: 24 }, (_, i) => String(i + 1)), "Day of the trial"],
        [["Second lab", "First exam", "Mock paper", "Final exam"], "Test"],
      ]);
    const names = pickNames(d, lines),
      strong = strongOf(d, names),
      all = names.map(() => values(d, across.length)),
      w = words(d, names, strong),
      holes = d.some(0.25),
      lim = d.some(0.3),
      even = across.every((t) => /^\d+$/.test(t));
    return ans({
      kind: "lines",
      measure: d.pick([...MEASURES, "Finishing place"]),
      across,
      acrossName: name,
      rows: names.map((name, i) => ({ name, values: all[i]!.map((v, j) => (holes && j && j < across.length - 1 && d.some(0.12) ? "" : v)) })),
      strong,
      ...w,
      note: { ...w.note, at: w.note.text ? d.pick(across) : "" },
      limit: lim
        ? even && d.some(0.5)
          ? { value: across[Math.floor(across.length / 2)]!, name: d.pick(LIMITS), on: "across" }
          : { value: number(middle(all[0]!), 0), name: d.pick(LIMITS), on: "values" }
        : { value: "", name: "" },
    });
  },
  shares: (d) => {
    const n = d.pick([2, 3, 4, 6, 9, 12]),
      names = pickNames(d, n),
      strong = strongOf(d, names),
      size = d.pick([9, 24, 30, 60, 400, 4000]),
      low = d.some(0.3) ? 0.04 : 0.9,
      v = names.map(() => {
        const of = Math.max(3, Math.round(size * (0.7 + d.next() * 0.3)));
        return [String(d.int(0, Math.round(of * low))), String(of)];
      });
    return ans({
      kind: "shares",
      measure: "Share",
      across: d.pick([
        ["Late", "Sailings"],
        ["Finished the course", "People who started"],
        ["Correct", "Pictures shown to them"],
      ]),
      rows: names.map((name, i) => ({ name, values: v[i]! })),
      strong,
      ...words(d, names, strong),
    });
  },
  cloud: (d) => {
    const n = d.pick([6, 9, 14, 30]),
      names = pickNames(d, n),
      a = values(d, n),
      b = values(d, n),
      strong = strongOf(d, names);
    return ans({
      kind: "cloud",
      measure: "",
      across: d.pick([
        ["Rent a month, £", "Walk to campus, minutes"],
        ["Height, cm", "Grip, N"],
        ["Rain in the week before, mm", "Eels counted at the weir"],
      ]),
      rows: names.map((name, i) => ({ name, values: [a[i]!, b[i]!] })),
      strong,
      ...words(d, names, strong),
    });
  },
};

const day = (from: string, i: number) => new Date(Date.parse(from) + i * 864e5).toISOString().slice(0, 10),
  each = <T,>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));
/** A run of readings round a level: even, skewed, flat or in whole steps. */
const readings = (d: Dice, n: number, at: number, by: number) => {
  const k = d.pick(["bell", "bell", "skew", "steps", "alike"]);
  return each(n, () =>
    k === "alike" ? at : k === "skew" ? at * Math.exp(d.bell() * 0.9) : k === "steps" ? Math.round(at + d.bell() * 2) : at + d.bell() * by,
  );
};
const nouns = (d: Dice) =>
  d.pick([
    ["Wait", "Wait for a lift, s", "wait"],
    ["Mass", "Mass of one pear, g", "pear"],
    ["Score", "Score out of 100", "pupil"],
    ["Noise", "Loudest minute in the hour, dB", "reading"],
  ] as const);

const DEEP: Record<string, (d: Dice) => Checked> = {
  marks: (d) => {
    const k = d.pick([1, 2, 3, 5, 8]),
      names = pickNames(d, k),
      [y, said, row] = nouns(d),
      v = names.map(() => readings(d, d.pick([4, 9, 30, 90]), 20 + d.next() * 60, 4 + d.next() * 8)),
      D = rows(
        num(y, v.flat(), 1),
        group(
          "Set",
          v.flatMap((q, i) => q.map(() => names[i]!)),
          names,
        ),
      ),
      strong = strongOf(d, names).slice(0, k === 1 ? 1 : 2),
      w = words(d, names, strong),
      F = names.map((n, i) => fact(D, `F${i + 1}`, "mean", y, `Set = ${n}`, { dp: 1 })),
      on = names.indexOf(strong[0] ?? w.note.on);
    return {
      recipe: recipe({
        form: "marks",
        y: [y],
        ...(k > 1 ? { by: "Set" } : {}),
        centre: "mean",
        title: w.title,
        ...(strong.length ? { strongs: strong } : { strong: "" }),
        ...(on >= 0 ? { mark: F[on]!.id } : {}),
        ...(w.note.text && on >= 0 ? { note: w.note.text, noteOn: `Set = ${names[on]}` } : {}),
        ...(w.tested ? { tested: w.tested } : {}),
        names: { [y]: said, Set: "Set", row },
        facts: k > 1 ? F : [fact(D, "F1", "mean", y, "", { dp: 1 })],
        ...(d.some(0.3) ? { guide: { kind: "level", at: "S1", axis: "x", name: d.pick(LIMITS) }, stated: [says("S1", "50", 50)] } : {}),
      }),
      data: D,
    };
  },
  nothing: (d) => {
    const names = pickNames(d, d.pick([2, 2, 3])),
      [y, said, row] = nouns(d),
      v = names.map(() => readings(d, d.pick([8, 40, 120]), 60, 9)),
      D = rows(
        num(y, v.flat(), 1),
        group(
          "Set",
          v.flatMap((q, i) => q.map(() => names[i]!)),
          names,
        ),
      ),
      F = names.slice(0, 2).map((n, i) => fact(D, `F${i + 1}`, "mean", y, `Set = ${n}`, { dp: 2 })),
      diff = F[0]!.value! - F[1]!.value!;
    return {
      recipe: recipe({
        form: "nothing",
        y: [y],
        by: "Set",
        centre: "mean",
        title: `${names[0]} and ${names[1]!.charAt(0).toLowerCase()}${names[1]!.slice(1)} came out about the same`,
        mark: "F3",
        note: d.pick(["{F3} apart", "{F3} apart, less than one step of the scale"]),
        unclear: true,
        names: { [y]: said, Set: "Set", row },
        facts: [...F, gap("F3", [y, "Set"], diff, Math.abs(diff).toFixed(2), ["F1", "F2"])],
      }),
      data: D,
    };
  },
  tail: (d) => {
    const n = d.pick([60, 320, 2400]),
      v = each(n, () => Math.exp(2.4 + d.bell() * d.pick([0.6, 1, 1.3]))),
      D = rows(num("Days", v, 0, "days")),
      cut = [...v].map(Math.round).sort((a, b) => a - b)[Math.floor(n * 0.96)]!,
      f = fact(D, "F1", "count", "Days", `Days > ${cut}`);
    return {
      recipe: recipe({
        form: "tail",
        y: ["Days"],
        title: "A few came back far later than the rest",
        ...(f.value ? { mark: "F1", note: `{F1} over ${cut} days` } : {}),
        names: { Days: "Days late", row: "loan" },
        facts: f.value ? [f] : [],
      }),
      data: D,
    };
  },
  dated: (d) => {
    const named = d.some(0.5),
      n = named ? d.int(3, 14) : d.pick([12, 40, 110]),
      from = d.int(1500, 1950),
      t = each(n, () => `${from + Math.floor(d.next() * d.pick([6, 60, 60]))}-${String(d.int(1, 12)).padStart(2, "0")}-01`),
      names = pickNames(d, n > 30 ? 30 : n),
      K = ["Letters", "Photographs", "Maps of the coast"],
      D = named
        ? rows(dates("Date", t), label("Event", names))
        : rows(
            dates("Date", t),
            group(
              "Kind",
              t.map(() => d.pick(K)),
              K,
            ),
          ),
      strong = strongOf(d, names);
    const after = `${from + 30}-01-01`,
      f = fact(D, "F1", "count", "Date", `Date >= ${after}`);
    return {
      recipe: recipe({
        form: "dated",
        x: "Date",
        ...(named ? {} : { by: "Kind" }),
        title: named ? title(d, strong[0] ?? names[0]!) : `Most of them were made before ${from + 30}`,
        ...(named ? (strong.length ? { strongs: strong } : { strong: "" }) : {}),
        ...(!named && f.value ? { mark: "F1", note: `{F1} of ${n} are from ${from + 30} on` } : {}),
        names: { Date: "Date", Kind: "Kind", row: named ? "event" : "item" },
        facts: !named && f.value ? [f] : [],
      }),
      data: D,
    };
  },
  time: (d) => {
    const n = d.pick([12, 30, 60, 240, 900]),
      kind = d.pick(["order", "date"]),
      v = each(n, (i) => 40 + (i > n / 2 ? 14 : 0) + d.bell() * 9),
      cut = Math.floor(n / 2),
      D = rows(
        num("Late", v, 1, d.pick(["%", "min", "cm"])),
        kind === "order"
          ? order(
              "Week",
              each(n, (i) => i + 1),
            )
          : dates(
              "Week",
              each(n, (i) => day("2021-02-01", i * 3)),
            ),
      ),
      at = (i: number) => (kind === "order" ? String(i + 1) : day("2021-02-01", i * 3));
    const parts = d.some(0.7)
        ? [
            [0, cut - 1],
            [cut, n - 1],
          ]
        : [],
      F: Fact[] = parts.map(([a, b], k) => fact(D, `F${k + 1}`, "mean", "Late", `Week >= ${at(a!)} and Week <= ${at(b!)}`, { dp: 1 })),
      top = fact(D, "F9", "max", "Late", "");
    return {
      recipe: recipe({
        form: "time",
        x: "Week",
        y: ["Late"],
        centre: "mean",
        title: d.pick([
          "Trains ran late more often once the clocks changed",
          "It got worse after the summer, and stayed that way for the rest of the year",
          "Late trains doubled",
        ]),
        mark: F.length ? "F2" : "F9",
        ...(F.length ? { steps: F.map((f) => f.id) } : {}),
        ...(d.some(0.5) ? { note: d.pick(NOTES.slice(2)) } : {}),
        ...(d.some(0.5)
          ? {
              guide: {
                kind: "level",
                at: "S1",
                axis: "x",
                name: d.pick(["New timetable", "Clocks change", "The week the bridge on the main road closed"]),
              },
              stated: [says("S1", at(cut), kind === "order" ? cut + 0.5 : Date.parse(at(cut)) / 864e5)],
            }
          : d.some(0.3)
            ? { guide: { kind: "level", at: "S1", axis: "y", name: d.pick(LIMITS) }, stated: [says("S1", "50", 50)] }
            : {}),
        names: { Late: d.pick(["Trains running late", "Minutes lost on the line each week"]), Week: kind === "order" ? "Week" : "Date", row: "week" },
        facts: [...F, top],
      }),
      data: D,
    };
  },
  // Readings by the clock, over one day or several.
  hours: (d) => {
    const days = d.pick([1, 3, 9]),
      every = d.pick([0.5, 1, 3]),
      n = Math.max(12, Math.round((days * 24) / every)),
      from = Date.parse("2022-06-14T00:00:00Z") / 864e5,
      t = each(n, (i) => from + (i * every) / 24),
      v = t.map((q) => 14 + 6 * Math.sin((q % 1) * 6.28 - 2) + d.bell() * 0.8),
      stamp = (q: number) => new Date(Math.round(q * 1440) * 6e4).toISOString().slice(0, 16).replace("T", " "),
      D = rows(
        num("Temp", v, 1, "°C"),
        dates(
          "Time",
          t.map((q) => `${stamp(q).replace(" ", "T")}:00Z`),
        ),
      ),
      f = fact(D, "F1", "max", "Temp", "", { dp: 1 });
    return {
      recipe: recipe({
        form: "time",
        x: "Time",
        y: ["Temp"],
        title: d.pick(["The north bed was warmest late in the morning", "The bed warmed by day and cooled by night"]),
        mark: "F1",
        ...(d.some(0.6) ? { note: d.pick(["{F1} at the warmest", "Warmest: {F1}"]) } : {}),
        ...(d.some(0.4) ? { guide: { kind: "level", at: "S1", axis: "y", name: d.pick(LIMITS) }, stated: [says("S1", "18", 18)] } : {}),
        names: { Temp: "Temperature of the soil, °C", Time: "Time", row: "reading" },
        facts: [f],
      }),
      data: D,
    };
  },
  sides: (d) => {
    const Q = each(d.pick([4, 9, 16]), (i) => day("2020-01-01", i * 91)),
      G = pickNames(d, 2),
      c = Q.flatMap((t, i) => each(d.pick([2, 8]) * 2, (j) => ({ t, g: G[j % 2]!, v: 30 + (j % 2 ? i * 1.4 : 0) + d.bell() * 5 }))),
      D = rows(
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
    return {
      recipe: recipe({
        form: "time",
        x: "Quarter",
        y: ["Bees"],
        by: "Street",
        centre: "mean",
        title: title(d, G[1]!),
        strong: G[1]!,
        mark: "F1",
        ...(d.some(0.6) ? { note: "{F1} at the highest count" } : {}),
        names: { Bees: "Bees in ten minutes", Quarter: "Quarter", Street: "Street", row: "count" },
        facts: [fact(D, "F1", "max", "Bees", `Street = ${G[1]}`)],
      }),
      data: D,
    };
  },
  cloud: (d) => {
    const n = d.pick([10, 30, 120, 900]),
      k = d.pick([0, 0, 2, 3]),
      G = pickNames(d, Math.max(2, k)),
      x = each(n, () => d.next() * 60),
      y = x.map((t) => 10 + t * d.pick([0.9, 1.1]) + d.bell() * 9),
      names = each(n, (i) => (i < 30 ? LONG[i]! : `Plot ${i + 1}`)),
      hot = d.int(0, n - 1),
      D = rows(
        num("Height", y, 1, "cm"),
        num("Light", x, 1, "h"),
        label("Plot", names),
        ...(k
          ? [
              group(
                "Soil",
                x.map(() => d.pick(G)),
                G,
              ),
            ]
          : []),
      ),
      one = d.some(0.5),
      text = d.pick(NOTES.slice(2)),
      guide = d.pick(["fit", "fit", "same", "none"]);
    return {
      recipe: recipe({
        form: "cloud",
        x: "Light",
        y: ["Height"],
        ...(k ? { by: "Soil", strong: G[0]! } : {}),
        title: d.pick(["More light went with taller plants", "Plants in more light grew taller, but one row did not", "Light helped"]),
        mark: "F1",
        ...(one ? { note: text, noteOn: `Plot = ${names[hot]}` } : d.some(0.5) ? { note: "{F1} at the tallest" } : {}),
        ...(guide === "none" ? {} : { guide: guide === "fit" ? { kind: "fit" } : { kind: "same", name: "Same on both" } }),
        names: { Height: "Height after three weeks", Light: "Hours of light", Soil: "Soil", row: "plant" },
        facts: [fact(D, "F1", "max", "Height", "", { extra: ["Light"] })],
      }),
      data: D,
    };
  },
  columns: (d) => {
    const X = d.pick([
        [0, 4, 8, 12, 16],
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        [10, 20, 40, 80, 160, 320],
        [5, 6, 7],
      ]),
      k = d.pick([1, 2, 3, 5]),
      G = pickNames(d, k),
      per = d.pick([3, 8, 20]),
      cells = G.flatMap((g, s) => X.map((x, j) => ({ g, x, v: readings(d, per, 6 + (j + 1) * (1 + s) * 1.4, 1.5) }))),
      D = rows(
        num(
          "Height",
          cells.flatMap((c) => c.v),
          1,
          "cm",
        ),
        num(
          "Light",
          cells.flatMap((c) => c.v.map(() => c.x)),
          0,
          "h",
        ),
        group(
          "Plant",
          cells.flatMap((c) => c.v.map(() => c.g)),
          G,
        ),
      ),
      strong = strongOf(d, G),
      g = strong[0] ?? G[0]!,
      at = d.pick(X),
      where = (c: { g: string; x: number }) => (k > 1 ? `Plant = ${c.g} and Light = ${c.x}` : `Light = ${c.x}`),
      F = cells.map((c, i) => fact(D, `F${i + 1}`, "mean", "Height", where(c), { dp: 1, extra: ["Light"] })),
      i = cells.findIndex((c) => c.g === g && c.x === at),
      text = d.pick(NOTES),
      kept = [F[i]!, ...F.filter((_, j) => j !== i)].slice(0, 24);
    // A quarter of them give no averages, only the tallest plant.
    if (d.some(0.25))
      return {
        recipe: recipe({
          form: "cloud",
          x: "Light",
          y: ["Height"],
          ...(k > 1 ? { by: "Plant", ...(strong.length ? { strongs: strong } : { strong: "" }) } : {}),
          title: title(d, g, strong[1]),
          mark: "F1",
          ...(text ? { note: text } : {}),
          names: { Height: "Height after three weeks, cm", Light: "Hours of light a day", Plant: "Plant", row: "seedling" },
          facts: [fact(D, "F1", "max", "Height", k > 1 ? `Plant = ${g}` : "", { extra: ["Light"] })],
        }),
        data: D,
      };
    return {
      recipe: recipe({
        form: "cloud",
        x: "Light",
        y: ["Height"],
        ...(k > 1 ? { by: "Plant", ...(strong.length ? { strongs: strong } : { strong: "" }) } : {}),
        centre: "mean",
        title: title(d, g, strong[1]),
        mark: `F${i + 1}`,
        ...(text ? { note: text, noteOn: where(cells[i]!) } : {}),
        names: { Height: "Height after three weeks, cm", Light: "Hours of light a day", Plant: "Plant", row: "seedling" },
        facts: kept,
      }),
      data: D,
    };
  },
  calendar: (d) => {
    const n = d.pick([20, 60, 200]),
      v = each(n, (i) => Math.max(0, 200 + (i % 7 > 4 ? 150 : 0) + (i > n / 2 ? 60 : 0) + d.bell() * 40)),
      cut = day("2025-04-01", Math.floor(n / 2)),
      D = rows(
        num("Visitors", v),
        dates(
          "Date",
          each(n, (i) => day("2025-04-01", i)),
        ),
      ),
      F = [fact(D, "F1", "mean", "Visitors", `Date < ${cut}`, { dp: 0 }), fact(D, "F2", "mean", "Visitors", `Date >= ${cut}`, { dp: 0 })];
    return {
      recipe: recipe({
        form: "calendar",
        x: "Date",
        y: ["Visitors"],
        title: "The free Friday brought more visitors on every kind of day",
        mark: "F2",
        steps: ["F1", "F2"],
        ...(d.some(0.5) ? { note: d.pick(NOTES.slice(2)) } : {}),
        guide: { kind: "level", at: "S1", axis: "x", name: d.pick(["Free Fridays start", "The new wing opened to the public"]) },
        names: { Visitors: "Visitors a day", Date: "Date", row: "day" },
        facts: F,
        stated: [says("S1", cut, Date.parse(cut) / 864e5)],
      }),
      data: D,
    };
  },
  cases: (d) => {
    const names = pickNames(d, d.pick([2, 3, 5])),
      c = names.flatMap((n) => {
        const p = d.next();
        return each(d.pick([8, 26, 90]), () => ({ n, y: d.some(p) ? "Yes" : "No" }));
      }),
      D = rows(
        group(
          "Finished",
          c.map((q) => q.y),
          ["No", "Yes"],
        ),
        group(
          "Set",
          c.map((q) => q.n),
          names,
        ),
      ),
      strong = strongOf(d, names),
      w = words(d, names, strong),
      on = strong[0] ?? w.note.on;
    return {
      recipe: recipe({
        form: "shares",
        x: "Set",
        y: ["Finished"],
        title: w.title,
        ...(strong.length ? { strongs: strong } : { strong: "" }),
        ...(w.note.text ? { note: w.note.text, noteOn: `Set = ${on}` } : {}),
        names: { Finished: "Finished the course", Set: "Set", row: "person" },
        facts: [],
      }),
      data: D,
    };
  },
  weeks: (d) => {
    const n = d.pick([12, 20, 40]),
      cut = Math.floor(n / 2),
      of = each(n, () => d.int(30, 60)),
      got = of.map((o, i) => Math.round(o * Math.max(0, Math.min(1, (i < cut ? 0.4 : 0.7) + d.bell() * 0.07)))),
      D = rows(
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
    return {
      recipe: recipe({
        form: "shares",
        x: "Week",
        y: ["Sorted right", "Bags checked"],
        title: "Coloured lids raised correct sorting, and most of it lasted",
        mark: "F2",
        steps: ["F1", "F2"],
        ...(d.some(0.4) ? { note: d.pick(NOTES.slice(2)) } : {}),
        names: { "Sorted right": "Bags sorted right", "Bags checked": "Bags checked", Week: "Week", share: "Bags sorted right, %", row: "week" },
        guide: { kind: "level", at: "S1", axis: "x", name: d.pick(["Coloured lids", "The week the new lids came"]) },
        facts: [share("F1", 1, cut), share("F2", cut + 1, n)],
        stated: [says("S1", `week ${cut + 1}`, cut + 0.5)],
      }),
      data: D,
    };
  },
  spreads: (d) => {
    const L = pickNames(d, d.pick([2, 2, 3])),
      n = d.pick([90, 400, 1200]),
      log = d.some(0.4),
      by = d.pick([1, 6, 25]),
      v = L.flatMap((g, k) => each(n, () => ({ g, v: log ? Math.exp(3 + k * 0.3 + d.bell() * 0.7) : 60 + k * by + d.bell() * 12 }))),
      D = rows(
        num(
          "Seconds",
          v.map((q) => q.v),
          0,
          "s",
        ),
        group(
          "Form",
          v.map((q) => q.g),
          L,
        ),
      ),
      kind = d.pick(["p95", "p95", "mean", "median"] as const),
      F = L.map((g, k) => fact(D, `F${k + 1}`, kind, "Seconds", `Form = ${g}`, { dp: 0 })),
      last = L.length - 1,
      apart = F[last]!.value! - F[0]!.value!,
      two = d.some(0.35),
      text = d.pick([...NOTES, "95% of visitors were quicker than this"]);
    return {
      recipe: recipe({
        form: "spreads",
        y: ["Seconds"],
        by: "Form",
        ...(log ? { log: ["x"] as ("x" | "y")[] } : {}),
        title: title(d, L.at(-1)!),
        mark: two ? "F9" : `F${L.length}`,
        ...(d.some(0.8) ? { strong: L.at(-1)! } : { strongs: L.slice(-2) }),
        ...(two ? { note: `{F9} ${apart > 0 ? "slower" : "quicker"}` } : text ? { note: text } : {}),
        names: { Seconds: "Time to sign in, s", Form: "Form", row: "visitor" },
        facts: [...F, gap("F9", ["Seconds", "Form"], apart, `${Math.abs(apart).toFixed(0)} s`, [`F${last + 1}`, "F1"])],
      }),
      data: D,
    };
  },
  few: (d) => {
    const n = d.int(2, 7),
      names = pickNames(d, n),
      v = each(n, () => 1 + d.next() * 90),
      pm = d.some(0.4),
      S = v.map((t, i) => ({
        ...says(`S${i + 1}`, `${t.toFixed(1)} mm`, Number(t.toFixed(1)), "mm"),
        ...(pm ? { pm: 1 + Math.round(d.next() * 4) } : {}),
      })),
      hot = d.int(1, n);
    return {
      recipe: recipe({
        form: "few",
        y: S.map((s) => s.id),
        title: title(d, names[hot - 1]!),
        mark: `S${hot}`,
        names: { ...Object.fromEntries(names.map((t, i) => [`S${i + 1}`, t])), scale: "Gap left at the join", row: "join" },
        ...(d.some(0.4) ? { guide: { kind: "level", at: `S${n + 1}`, axis: "x", name: d.pick(LIMITS) } } : {}),
        stated: [...S, says(`S${n + 1}`, "40 mm", 40, "mm")],
      }),
    } as Checked;
  },
  // Level lines over parts of a run, each part under a name of its own that its scale doesn't say.
  stretches: (d) => {
    const n = d.pick([18, 36, 60, 200]),
      k = d.pick([2, 3, 4]),
      ends = each(k + 1, (i) => Math.round((n * i) / k)),
      lift = each(k, () => d.next() * 22),
      part = (i: number) => ends.findIndex((e, j) => j > 0 && i < e) - 1,
      dated = d.some(0.4),
      date1 = (i: number) => day("2023-02-01", i),
      v = each(n, (i) => 40 + lift[part(i)]! + d.bell() * d.pick([2, 7])),
      D = rows(
        num("Slept", v, 1, d.pick(["h", "min", ""])),
        dated
          ? dates("Night", each(n, date1))
          : order(
              "Night",
              each(n, (i) => i + 1),
            ),
      ),
      at = (i: number) => (dated ? date1(i) : String(i + 1)),
      F = lift.map((_, j) => fact(D, `F${j + 1}`, "mean", "Slept", `Night >= ${at(ends[j]!)} and Night <= ${at(ends[j + 1]! - 1)}`, { dp: 1 })),
      P = ["Usual routine", "Phone left in the kitchen", "No coffee after noon", "Blackout curtains up"],
      on = d.int(0, k - 1),
      text = d.pick(NOTES);
    return {
      recipe: recipe({
        form: "time",
        x: "Night",
        y: ["Slept"],
        centre: "mean",
        title: d.pick(["Sleep rose once the phone left the bedroom", "The change held"]),
        steps: F.map((f) => f.id),
        ...(d.some(0.6) ? { mark: F[on]!.id } : {}),
        ...(text ? { note: text, noteOn: F[on]!.where } : {}),
        names: {
          Slept: "Time asleep",
          Night: "Night",
          row: "night",
          ...Object.fromEntries(F.flatMap((f, j) => (d.some(0.8) ? [[f.id, P[j]!]] : []))),
        },
        facts: F,
      }),
      data: D,
    };
  },
  // Columns of readings a year or a week apart, for one thing or several.
  dates: (d) => {
    const yearly = d.some(0.5),
      m = d.pick([3, 4, 6, 9]),
      T = each(m, (i) => (yearly ? `${2015 + i}-01-01` : day("2024-05-12", i * 7))),
      k = d.pick([1, 2, 2, 3, 5]),
      G = pickNames(d, k),
      per = d.pick([3, 9, 24]),
      cells = G.flatMap((g, s) => T.map((t, j) => ({ g, t, v: readings(d, per, 8 + j * (1 + s * 0.4) + s, 2) }))),
      D = rows(
        num(
          "Count",
          cells.flatMap((c) => c.v),
          0,
        ),
        dates(
          "When",
          cells.flatMap((c) => c.v.map(() => c.t)),
        ),
        group(
          "Slope",
          cells.flatMap((c) => c.v.map(() => c.g)),
          G,
        ),
      ),
      strong = d.some(0.4) ? [] : strongOf(d, G),
      g = strong[0] ?? G[0]!,
      where = (c: { g: string; t: string }) => (k > 1 ? `Slope = ${c.g} and When = ${c.t}` : `When = ${c.t}`),
      F = cells.map((c, i) => fact(D, `F${i + 1}`, "mean", "Count", where(c), { dp: 1, extra: ["When"] })).slice(0, 24),
      i = Math.max(
        0,
        cells.findIndex((c) => c.g === g && c.t === T[m - 1]),
      ),
      text = d.pick(NOTES),
      says1 = strong.length > 0 && i < F.length;
    return {
      recipe: recipe({
        form: "cloud",
        x: "When",
        y: ["Count"],
        ...(k > 1 ? { by: "Slope", ...(strong.length ? { strongs: strong } : { strong: "" }) } : {}),
        centre: "mean",
        title: title(d, g, strong[1]),
        ...(says1 ? { mark: F[i]!.id, ...(text ? { note: text, noteOn: where(cells[i]!) } : {}) } : {}),
        names: { Count: "Orchids in a plot", When: yearly ? "Year" : "Date", Slope: "Slope", row: "plot" },
        facts: F,
      }),
      data: D,
    };
  },
  // Columns on a scale where less is more.
  stars: (d) => {
    const X = [0.1, 0.3, 0.5, 0.7, 0.9].slice(0, d.pick([3, 5])),
      cells = X.map((x) => ({ x, v: readings(d, d.pick([4, 12, 40]), 11 + 0.5 * Math.sin(2 * Math.PI * x), 0.06) })),
      D = rows(
        num(
          "Mag",
          cells.flatMap((c) => c.v),
          2,
        ),
        num(
          "Phase",
          cells.flatMap((c) => c.v.map(() => c.x)),
          1,
        ),
      ),
      F = X.map((x, i) => fact(D, `F${i + 1}`, "mean", "Mag", `Phase = ${x}`, { dp: 2, extra: ["Phase"] })),
      on = d.int(0, X.length - 1),
      text = d.pick(NOTES);
    return {
      recipe: recipe({
        form: "cloud",
        x: "Phase",
        y: ["Mag"],
        flip: true,
        centre: "mean",
        title: "The star was brightest late in its cycle",
        ...(d.some(0.7) ? { mark: F[on]!.id, ...(text ? { note: text, noteOn: `Phase = ${X[on]}` } : {}) } : {}),
        names: { Mag: "Magnitude", Phase: "Part of the cycle", row: "night" },
        facts: F,
      }),
      data: D,
    };
  },
  // A star's brightness night after night, bright at the top, and the same with a window, open on the finding as the chooser leaves it or somewhere else.
  curve: (d) => {
    const n = d.pick([24, 90, 300, 1500]),
      dated = d.some(0.5),
      period = d.pick([4.3, 11, 40]),
      v = each(n, (i) => 9.4 + 0.6 * Math.sin((2 * Math.PI * i) / period) + d.bell() * 0.07),
      date1 = (i: number) => day("2021-09-01", i),
      D = rows(
        num("Mag", v, 2),
        dated
          ? dates("Night", each(n, date1))
          : order(
              "Night",
              each(n, (i) => i + 1),
            ),
      ),
      f = fact(D, "F1", "min", "Mag", "", { dp: 2 }),
      a = d.some(0.75) ? Math.max(0, Math.min(n - 121, v.indexOf(Math.min(...v)) - 60)) : Math.floor(n / 3),
      at = (i: number) => (dated ? Date.parse(date1(i)) / 864e5 : i + 1);
    return {
      recipe: recipe({
        form: "time",
        x: "Night",
        y: ["Mag"],
        flip: true,
        title: d.pick(["The star brightens and fades every eleven nights", "It was brightest in the first month"]),
        mark: "F1",
        ...(d.some(0.7) ? { note: d.pick(["{F1} at its brightest", "Brightest: {F1}"]) } : {}),
        ...(n >= 400 ? { window: [at(a), at(a + 120)] as [number, number] } : {}),
        names: { Mag: d.pick(["Magnitude", "Brightness of the star, magnitude"]), Night: "Night", row: "night" },
        facts: [f],
      }),
      data: D,
    };
  },
  // Stars by colour and magnitude, as every textbook draws them.
  field: (d) => {
    const n = d.pick([20, 140, 700]),
      k = d.pick([0, 2]),
      G = ["Main sequence", "Giants"],
      of = each(n, () => (k && d.some(0.25) ? 1 : 0)),
      x = of.map((g) => (g ? 0.9 + d.next() * 0.7 : -0.1 + d.next() * 1.7)),
      y = x.map((t, i) => (of[i] ? 0.5 + d.bell() * 0.8 : 1 + 5.4 * t + d.bell() * 0.6)),
      D = rows(
        num("Mag", y, 2),
        num("Colour", x, 2),
        ...(k
          ? [
              group(
                "Kind",
                of.map((g) => G[g]!),
                G,
              ),
            ]
          : []),
      ),
      f = fact(D, "F1", "min", "Mag", "", { dp: 2, extra: ["Colour"] });
    return {
      recipe: recipe({
        form: "cloud",
        x: "Colour",
        y: ["Mag"],
        flip: true,
        ...(k ? { by: "Kind", strong: "Giants" } : {}),
        title: "The brightest stars were the bluest, apart from the giants",
        mark: "F1",
        ...(d.some(0.7) ? { note: "{F1}, the brightest of them" } : {}),
        ...(d.some(0.4) ? { guide: { kind: "fit", ...(k ? { where: "Kind = Main sequence" } : {}) } } : {}),
        names: { Mag: "Absolute magnitude", Colour: "Colour, blue minus visual", Kind: "Kind", row: "star" },
        facts: [f],
      }),
      data: D,
    };
  },
};
export const KINDS = [...Object.keys(SMALL).map((k) => `small ${k}`), ...Object.keys(DEEP).map((k) => `deep ${k}`)];

/** One made-up graph of a kind. Null where the rows can't make one. */
export function roll(kind: string, seed: number): Checked | null {
  const [size, name] = kind.split(" ") as [string, string],
    d = dice(seed * 7919 + kind.length * 104729 + name.charCodeAt(0) * 31 + name.charCodeAt(1));
  return size === "small" ? fromRows(SMALL[name]!(d)) : DEEP[name]!(d);
}
export type { Recipe };
