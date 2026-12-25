import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { is as check } from "./graphs";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { layout, type Checked } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";

/** How a line graph shows its finding: its shades, its two ends, where the weight goes, a scale from zero, and a time nobody recorded. Made-up projects of our own, read off the finished picture. */
test("how a line graph shows its finding", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : (typeof got === "string" ? got : (JSON.stringify(got) ?? "")).slice(0, 700));
  const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any;
  const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };

  /* ---------------- a small project, and its picture as a reader sees it ---------------- */
  type Case = {
    title: string;
    measure: string;
    steps: string[];
    across?: string;
    rowIs?: string;
    rows: Record<string, string>;
    strong?: string[];
    note?: [text: string, on: string, at: string];
    more?: string;
    limit?: any;
  };
  async function made(o: Case, twist: (r: any) => void = () => {}): Promise<Checked> {
    const rowIs = o.rowIs ?? "place",
      rows = Object.entries(o.rows).map(([name, v]) => ({ name, values: v.split(" ").map((x) => (x === "-" ? "" : x)) }));
    // Time runs down the table, as most people type it, with a column for each line.
    const doc = `# What I found\n\n${o.more ?? "I took every number myself and checked each one twice."}\n\n| ${o.across ?? "Week"} | ${rows.map((r) => (rows.length > 1 ? r.name : o.measure)).join(" | ")} |\n|${"---|".repeat(rows.length + 1)}\n${o.steps.map((t, j) => `| ${t} | ${rows.map((r) => r.values[j]).join(" | ")} |`).join("\n")}\n\nThe table gives ${o.measure} by ${o.across ?? "week"}, for each ${rowIs}.\n\n${o.title}.${o.note ? ` ${o.note[0]}.` : ""}\n`;
    const { paper } = await planOf([file("report.md", doc)]);
    const d = graphOf(paper.m, paper, {
      kind: "lines",
      rowIs,
      rowsAre: `${rowIs}s`,
      across: o.steps,
      acrossName: o.across ?? "Week",
      strong: o.strong ?? [],
      limit: o.limit ?? { value: "", name: "", on: "" },
      note: o.note ? { text: o.note[0], on: o.note[1], at: o.note[2] } : { text: "", on: "", at: "" },
      tested: "",
      file: none,
      measure: o.measure,
      title: o.title,
      rows,
    });
    if (!d.plain) throw new Error(`no graph: ${o.title} ${JSON.stringify({ ...d, plain: undefined }).slice(0, 900)}`);
    const g = { ...d.plain, recipe: structuredClone(d.plain.recipe) };
    twist(g.recipe);
    return g;
  }
  type Word = { t: string; x: number; y: number; z: number; bold: boolean; large: boolean; quiet: boolean; scale: boolean };
  type Stroke = { shade: string; dashed: boolean; d: string; layer: string };
  type Dots = { shade: string; w: number; at: [number, number][] };
  type Pic = { title: string; words: Word[]; lines: Stroke[]; dots: Dots[]; said: string[]; w: number; h: number; all: string };
  function seen(g: Checked, w: number): Pic {
    const l = layout(g, w),
      svg = l.svg,
      at = new Map(
        [...svg.matchAll(/<path id="([^"]+)" d="([^"]+)"\/>/g)].map((m) => [
          m[1]!,
          [...m[2]!.matchAll(/M([-\d.]+) ([-\d.]+)h/g)].map((q): [number, number] => [Number(q[1]), Number(q[2])]),
        ]),
      );
    const attr = (s: string, n: string) => new RegExp(`\\s${n}="([^"]*)"`).exec(s)?.[1] ?? "",
      text = (s: string) =>
        s
          .replace(/<[^>]+>/g, "")
          .replace(/&amp;/g, "&")
          .replace(/&#39;|&apos;/g, "'");
    const words = [...svg.matchAll(/<text([^>]*)>([\s\S]*?)<\/text>/g)].map((m) => {
      const c = attr(m[1]!, "class");
      return {
        t: text(m[2]!),
        x: Number(attr(m[1]!, "x")),
        y: Number(attr(m[1]!, "y")),
        z: Number(attr(m[1]!, "font-size")),
        bold: /gx-[bf]\b/.test(c),
        large: /gx-f\b/.test(c),
        quiet: /gx-mute/.test(c),
        scale: /gx-tk/.test(c),
      };
    });
    const layers = svg.split(/<g data-layer="/).slice(1),
      lines = layers.flatMap((s) => {
        const layer = s.slice(0, s.indexOf('"'));
        return [...s.matchAll(/<path class="([^"]*\bgx-s-(strong|soft|quiet)\b[^"]*)" d="([^"]+)"/g)].map((m) => ({
          shade: m[2]!,
          dashed: /gx-gap/.test(m[1]!),
          d: m[3]!,
          layer,
        }));
      });
    const dots = [...svg.matchAll(/<use href="#([^"]+)" class="gx-m gx-dot gx-(strong|soft|quiet)[^"]*" style="--w:([\d.]+)px"/g)].map((m) => ({
      shade: m[2]!,
      w: Number(m[3]),
      at: at.get(m[1]!) ?? [],
    }));
    return {
      title: fill(g.recipe.title, g.recipe),
      words,
      lines,
      dots,
      said: l.said,
      w,
      h: l.height,
      all: [...words.map((q) => q.t), ...l.said].join(" | "),
    };
  }
  const both = (g: Checked): [Pic, Pic] => [seen(g, 720), seen(g, 340)];
  const of = (p: Pic) =>
    `${p.w}: ${p.words.map((q) => `${q.t}${q.large ? "*" : q.bold ? "+" : ""}`).join(" | ")} || ${p.lines.map((l) => `${l.shade}${l.dashed ? "~" : ""}`).join(",")} || ${p.dots.map((d) => `${d.shade} ${d.w}x${d.at.length}`).join(",")} || ${p.said.join("; ")}`;
  /** The word that prints this number, never one of the scale's. */
  const num = (p: Pic, t: string) => p.words.find((q) => !q.scale && (q.t === t || q.t.startsWith(`${t} `) || q.t === `${t}%`));
  /** Whether every one of these numbers can be read off the picture. */
  const has = (p: Pic, ...t: string[]) => t.every((n) => !!num(p, n));
  /** The full lines, left out the dashed ones: their shades from the darkest. */
  const shades = (p: Pic) =>
    p.lines
      .filter((l) => !l.dashed)
      .map((l) => l.shade)
      .sort()
      .join(" ");
  /** The shade of the line that ends beside this name. */
  function shadeOf(p: Pic, name: string): string | undefined {
    const n = p.words.find((q) => !q.scale && name.startsWith(q.t) && q.x > p.w * 0.5);
    if (!n) return undefined;
    const lines = p.lines.filter((l) => !l.dashed);
    const ends = lines.map((l) => {
        const q = [...l.d.matchAll(/([-\d.]+) ([-\d.]+)/g)].at(-1)!;
        return { shade: l.shade, y: Number(q[2]) };
      }),
      names = p.words.filter((q) => !q.scale && q.x === n.x && !/^[\d£\u2212-]/.test(q.t)).sort((a, b) => a.y - b.y),
      order = ends.sort((a, b) => a.y - b.y);
    return names.length === order.length ? order[names.indexOf(n)]?.shade : order.sort((a, b) => Math.abs(a.y - n.y) - Math.abs(b.y - n.y))[0]?.shade;
  }
  /** The large dark dots: the ones the picture picks out. */
  const picked = (p: Pic): [number, number][] => {
    const w = Math.min(...p.dots.map((d) => d.w));
    return p.dots
      .filter((d) => d.shade === "strong" && d.w > w + 0.5)
      .flatMap((d) => d.at)
      .sort((a, b) => a[0] - b[0]);
  };
  /** Every dot of the picture from left to right, for a line on its own. */
  const every = (p: Pic) => [...new Map(p.dots.flatMap((d) => d.at).map((q) => [q.join(), q])).values()].sort((a, b) => a[0] - b[0]);
  /** Which of a single line's points are picked out, counted from the left. */
  const pickedAt = (p: Pic): string => {
    const l = every(p);
    return picked(p)
      .map((q) => l.findIndex((o) => o[0] === q[0] && o[1] === q[1]))
      .join(",");
  };

  /* ---------------- 1. two lines are never the same shade ---------------- */
  const YEARS = ["2016", "2018", "2020", "2022", "2024"];
  {
    const otters = {
      title: "Otters came back to the Tamble but not to the Wick",
      measure: "Otter signs found in a day",
      rowIs: "river",
      steps: YEARS,
      across: "Year",
      rows: { Wick: "9 8 6 5 4", Tamble: "2 3 6 8 11" },
    };
    for (const p of both(await made(otters))) {
      is(`1 must: two lines that cross are in two shades, at ${p.w}`, shades(p) === "soft strong", of(p));
      is(`1 must: the one the title names first is dark, at ${p.w}`, shadeOf(p, "Tamble") === "strong" && shadeOf(p, "Wick") === "soft", of(p));
    }
    const p = seen(await made(otters), 720),
      ends = ["11", "4"].map((t) => num(p, t));
    is("1 must not: both last numbers stay the same size", !!ends[0] && !!ends[1] && ends[0].z === ends[1].z, of(p));
    is(
      "1 must not: both names stay the same weight",
      p.words.filter((q) => /^(?:Tamble|Wick)$/.test(q.t)).every((q) => q.bold && !q.quiet),
      of(p),
    );
  }
  for (const [what, o, dark] of [
    [
      "the second row is named first",
      {
        title: "Evening visits caught up with morning visits",
        measure: "Visits to the library",
        rowIs: "time of day",
        steps: ["1", "2", "3", "4", "5"],
        rows: { "Morning visits": "41 40 38 37 36", "Evening visits": "12 19 25 31 37" },
      },
      "Evening visits",
    ],
    [
      "neither is named, and the note is about one",
      {
        title: "Both kettles took longer every month",
        measure: "Time to boil, s",
        rowIs: "kettle",
        steps: ["1", "2", "3", "4", "5", "6"],
        across: "Month",
        rows: { Steel: "151 154 158 163 166 171", Glass: "149 153 160 161 169 174" },
        note: ["Descaled with vinegar here", "Glass", "4"],
      },
      "Glass",
    ],
    [
      "neither is named, and nothing else tells them apart",
      {
        title: "Both ponds cleared up over the spring",
        measure: "Depth a white disc could be seen, cm",
        rowIs: "pond",
        steps: ["1", "2", "3", "4"],
        rows: { "North pond": "22 30 41 55", "South pond": "18 33 39 60" },
      },
      "North pond",
    ],
    [
      "one is named only as what the other is held against",
      {
        title: "Beads lost less than the shop's gel lost",
        measure: "Water lost, g",
        rowIs: "cover",
        steps: ["1", "2", "3", "4", "5"],
        rows: { "Shop's gel": "3 7 12 18 25", Beads: "2 4 6 9 11" },
      },
      "Beads",
    ],
  ] as [string, Case, string][])
    for (const p of both(await made(o))) is(`1 must: ${what}, at ${p.w}`, shades(p) === "soft strong" && shadeOf(p, dark) === "strong", of(p));
  {
    const o: Case = {
      title: "Willow and hazel both grew faster than oak",
      measure: "Height, cm",
      rowIs: "tree",
      steps: YEARS,
      across: "Year",
      rows: { Oak: "20 31 40 52 61", Hazel: "22 48 81 109 141", Willow: "25 60 102 151 204" },
      strong: ["Willow", "Hazel"],
    };
    for (const p of both(await made(o)))
      is(
        `1 must: two of three are picked out, and each has its own shade, at ${p.w}`,
        shades(p) === "quiet soft strong" && shadeOf(p, "Willow") === "strong" && shadeOf(p, "Hazel") === "soft",
        of(p),
      );
    const two = await made(
      {
        title: "Longer roots held more soil, though less than the netting",
        measure: "Soil held, g",
        rowIs: "kind",
        steps: ["10", "20", "30", "40"],
        across: "Root length, mm",
        rows: { "My roots": "31 44 58 71", Netting: "52 71 93 118" },
      },
      (r) => {
        r.strongs = ["My roots", "Netting"];
        delete r.strong;
      },
    );
    for (const p of both(two))
      is(
        `1 must: both of two picked out by name are in two shades, at ${p.w}`,
        shades(p) === "soft strong" && shadeOf(p, "My roots") === "strong",
        of(p),
      );
    const cross: Case = {
      title: "Hall fell behind while Annexe and Library filled up",
      measure: "People at noon",
      rowIs: "room",
      steps: ["Mon", "Tue", "Wed", "Thu", "Fri"],
      across: "Day",
      rows: { Library: "10 14 22 27 33", Annexe: "15 19 18 26 30", Hall: "31 27 21 16 12" },
    };
    for (const p of both(await made(cross)))
      is(
        `1 must: three lines cross, and the first one named is dark, at ${p.w}`,
        shadeOf(p, "Hall") === "strong" && p.lines.filter((l) => l.shade === "strong").length === 1,
        of(p),
      );
  }
  for (const [what, o, want] of [
    [
      "one of two is picked out: the other stays grey",
      {
        title: "Tarn water warmed fastest",
        measure: "Warmth gained, J",
        rowIs: "water",
        steps: ["1", "2", "3", "4"],
        rows: { Tarn: "3 8 14 21", Tap: "3 6 10 14" },
        strong: ["Tarn"],
      },
      "quiet strong",
    ],
    [
      "a line on its own stays light",
      {
        title: "The queue was longest at noon",
        measure: "People in the queue",
        rowIs: "queue",
        steps: ["10:00", "11:00", "12:00", "13:00", "14:00"],
        across: "Time",
        rows: { Canteen: "4 11 26 19 7" },
      },
      "soft",
    ],
    [
      "three lines that never meet and nobody picked out",
      {
        title: "All three beds dried out by Friday",
        measure: "Moisture reading",
        rowIs: "bed",
        steps: ["Mon", "Tue", "Wed", "Thu", "Fri"],
        across: "Day",
        rows: { Clay: "90 84 77 71 66", Loam: "60 52 45 39 33", Sand: "31 22 15 9 4" },
      },
      "soft soft soft",
    ],
    [
      "one of four is picked out",
      {
        title: "Rye outgrew the other three",
        measure: "Height, mm",
        rowIs: "seed",
        steps: ["7", "14", "21", "28"],
        across: "Day",
        rows: { Oats: "20 41 66 80", Rye: "22 51 84 120", Wheat: "19 44 61 79", Barley: "18 39 70 88" },
        strong: ["Rye"],
      },
      "quiet quiet quiet strong",
    ],
  ] as [string, Case, string][])
    for (const p of both(await made(o))) is(`1 must not: ${what}, at ${p.w}`, shades(p) === want, of(p));

  /* ---------------- 2. both ends are printed ---------------- */
  const TEN = ["40", "80", "120", "160", "200", "240", "280", "320", "360", "400"];
  for (const [what, o, first, last] of [
    [
      "ten points that thin out with distance",
      {
        title: "Lichen thins out with distance from the wood",
        measure: "Lichen cover, %",
        rowIs: "cover",
        steps: TEN,
        across: "Distance from the wood, m",
        rows: { "Lichen cover": "71 66 62 55 57 43 38 31 22 17" },
      },
      "71",
      "17",
    ],
    [
      "twelve months that grew",
      {
        title: "Reed cover grew all year",
        measure: "Reed cover, m²",
        rowIs: "bed",
        steps: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
        across: "Month",
        rows: { "Reed cover": "14 15 19 26 38 51 63 72 78 81 83 84" },
      },
      "14",
      "84",
    ],
    [
      "a line that doubled",
      {
        title: "Algae cover doubled over nine weeks",
        measure: "Algae cover, cm²",
        rowIs: "tank",
        steps: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
        rows: { "Algae cover": "31 34 37 41 46 50 54 58 62" },
      },
      "31",
      "62",
    ],
    [
      "the one picked out of two",
      {
        title: "Slate roofs cooled more slowly after sunset",
        measure: "Heat left, kJ",
        rowIs: "roof",
        steps: ["0", "30", "60", "90", "120"],
        across: "Minutes after sunset",
        rows: { Slate: "88 79 71 64 58", Tin: "83 60 41 27 16" },
        strong: ["Slate"],
      },
      "88",
      "58",
    ],
    [
      "the one picked out of four",
      {
        title: "Bus 9 got later every month",
        measure: "Minutes late",
        rowIs: "route",
        steps: ["1", "2", "3", "4", "5", "6"],
        across: "Month",
        rows: {
          "Bus 3": "2.1 2.3 2.0 2.4 2.2 2.3",
          "Bus 5": "3.0 2.8 3.1 2.9 3.2 3.0",
          "Bus 9": "2.6 3.9 5.2 6.8 8.1 9.7",
          "Bus 12": "1.2 1.4 1.1 1.3 1.2 1.5",
        },
        strong: ["Bus 9"],
      },
      "2.6",
      "9.7",
    ],
    [
      "people who stopped doing it",
      {
        title: "Cyclists stopped avoiding the bridge but not the tunnel",
        measure: "Share of cyclists, %",
        rowIs: "way",
        steps: YEARS,
        across: "Year",
        rows: { Bridge: "3.1 8.4 15.2 21.7 26.3", Tunnel: "9.2 8.8 9.6 9.1 8.7" },
      },
      "3.1",
      "26.3",
    ],
    [
      "less of it every month, beside another line",
      {
        title: "The new pump used less power every month",
        measure: "Power used, kWh",
        rowIs: "pump",
        steps: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
        across: "Month",
        rows: { "Old pump": "412 418 409 421 415 419", "New pump": "405 371 342 318 297 281" },
        strong: ["New pump"],
      },
      "405",
      "281",
    ],
    [
      "each week quieter than the last",
      {
        title: "Every week was quieter than the last on Mill Street",
        measure: "Noise events a night",
        rowIs: "street",
        steps: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
        rows: { "Mill Street": "46 44 42 39 33 30 24 19 15 11" },
      },
      "46",
      "11",
    ],
    // On one line the verb doesn't matter: nobody can list them all.
    [
      "mills that shut",
      {
        title: "Mills shut after the canal came",
        measure: "Mills at work",
        rowIs: "valley",
        steps: ["1800", "1810", "1820", "1830", "1840", "1850", "1860", "1870", "1880", "1890"],
        across: "Year",
        rows: { Mills: "24 23 21 22 17 12 9 8 7 6" },
      },
      "24",
      "6",
    ],
    [
      "dye that bled out",
      {
        title: "The dye bled out of the wool",
        measure: "Colour left, %",
        rowIs: "wool",
        steps: ["1", "2", "3", "4", "5", "6", "7", "8"],
        across: "Wash",
        rows: { Colour: "96 88 81 77 64 52 47 41" },
      },
      "96",
      "41",
    ],
    [
      "volunteers who drifted away",
      {
        title: "Volunteers drifted away after Easter",
        measure: "Volunteers",
        rowIs: "shop",
        steps: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
        rows: { Volunteers: "31 32 28 27 22 19 15 14 11" },
      },
      "31",
      "11",
    ],
    [
      "moss that took over",
      {
        title: "Moss took over the north roof",
        measure: "Roof covered, %",
        rowIs: "roof",
        steps: ["2016", "2017", "2018", "2019", "2020", "2021", "2022", "2023"],
        across: "Year",
        rows: { Moss: "4 9 15 22 34 41 55 63" },
      },
      "4",
      "63",
    ],
    [
      "a queue that built",
      {
        title: "The queue built through the morning",
        measure: "People waiting",
        rowIs: "door",
        steps: ["8:00", "8:30", "9:00", "9:30", "10:00", "10:30", "11:00", "11:30"],
        across: "Time",
        rows: { Queue: "3 5 9 14 18 27 33 38" },
      },
      "3",
      "38",
    ],
    [
      "a scheme that paid off",
      {
        title: "Free breakfasts paid off by the summer",
        measure: "Pupils on time, %",
        rowIs: "school",
        steps: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun"],
        across: "Month",
        rows: { "On time": "71 72 70 75 79 83 86 88 91" },
      },
      "71",
      "91",
    ],
    [
      "a line that got quieter",
      {
        title: "Nights got quieter as the works moved east",
        measure: "Noise events a night",
        rowIs: "street",
        steps: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
        rows: { "Mill Street": "46 44 45 39 33 30 24 19 15 11" },
      },
      "46",
      "11",
    ],
  ] as [string, Case, string, string][])
    for (const p of both(await made(o))) is(`2 must: ${what}: its first and last numbers, at ${p.w}`, has(p, first, last), of(p));
  {
    const gap = await made({
      title: "Swifts fell away over ten summers",
      measure: "Swifts counted",
      rowIs: "site",
      steps: ["2015", "2016", "2017", "2018", "2019", "2020", "2021", "2022", "2023", "2024"],
      across: "Year",
      rows: { Swifts: "- 96 91 84 85 70 61 52 47 40" },
    });
    for (const p of both(gap)) is(`2 must: a blank first step, and the first number there is, at ${p.w}`, has(p, "96", "40"), of(p));
    const twice = seen(
      await made({
        title: "Swifts fell from 96 to 40 over nine summers",
        measure: "Swifts counted",
        rowIs: "site",
        steps: ["2016", "2017", "2018", "2019", "2020", "2021", "2022", "2023", "2024"],
        across: "Year",
        rows: { Swifts: "96 91 84 85 70 61 52 47 40" },
      }),
      340,
    );
    is(
      "2 must not: a number at an end is printed once",
      ["96", "40"].every((t) => twice.words.filter((q) => !q.scale && q.t === t).length === 1),
      of(twice),
    );
  }
  for (const [what, o, not] of [
    [
      "a peak on a phone",
      {
        title: "Visits peaked in June",
        measure: "Visits",
        rowIs: "site",
        steps: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct"],
        across: "Month",
        rows: { Visits: "212 230 268 301 344 407 381 322 263 219" },
        note: ["Open evenings began", "Visits", "Jun"],
      },
      ["212", "219"],
    ],
    [
      "one that stayed under a limit",
      {
        title: "Only the cork lid stayed under the limit",
        measure: "Water lost, ml",
        rowIs: "lid",
        steps: ["1", "2", "3", "4"],
        rows: { Cork: "2.3 4.4 6.2 7.9", Foil: "3.6 9.8 15.5 21.4", Cloth: "5.1 14.2 24.9 33.3" },
        strong: ["Cork"],
        limit: { value: "8", name: "Limit", on: "values" },
        more: "The limit was 8 ml.",
      },
      ["2.3"],
    ],
    [
      "a title about something else that fell",
      {
        title: "Seats per person fell as the town grew",
        measure: "Seats in the hall",
        rowIs: "hall",
        steps: ["1950", "1955", "1960", "1965", "1970", "1975", "1980", "1985", "1990", "1995"],
        across: "Year",
        rows: { Seats: "120 124 131 131 140 142 151 160 166 171" },
      },
      ["120"],
    ],
    [
      "a line that came back to where it began",
      {
        title: "Visits swung with the weather",
        measure: "Visits",
        rowIs: "park",
        steps: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
        rows: { Visits: "212 340 188 402 251 377 169 398 305 236" },
      },
      ["212"],
    ],
    [
      "the highest of ten",
      {
        title: "The river was highest in March",
        measure: "River level, m",
        rowIs: "river",
        steps: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"],
        across: "Month",
        rows: { Level: "0.61 0.74 0.88 1.02 1.31 1.77 1.20 0.93 0.71 0.58" },
      },
      ["0.61", "0.58"],
    ],
    [
      "two lines held side by side at every lap",
      {
        title: "Every lap was slower with the pack on",
        measure: "Lap time, s",
        rowIs: "kit",
        steps: ["1", "2", "3", "4"],
        across: "Lap",
        rows: { "Pack on": "91 94 97 103", "No pack": "82 83 85 84" },
        strong: ["Pack on"],
      },
      ["91"],
    ],
    [
      "two lines held side by side at one step",
      {
        title: "At 60 people the new boiler was still warm enough",
        measure: "Heat left, kJ",
        rowIs: "boiler",
        steps: ["20", "40", "60", "80"],
        across: "People",
        rows: { "New boiler": "91 85 78 66", "Old boiler": "82 63 41 20" },
        strong: ["New boiler"],
      },
      ["91"],
    ],
  ] as [string, Case, string[]][])
    for (const p of both(await made(o)).slice(what === "one that stayed under a limit" || what.startsWith("two lines") ? 0 : 1))
      is(
        `2 must not: ${what}: no end is added, at ${p.w}`,
        // Code's own title may give both ends of the run, and what the title says is printed on the line.
        not.every((t) => !has(p, t) || new RegExp(`\\b${t}\\b`).test(p.title)),
        of(p),
      );

  /* ---------------- 3. an exception doesn't take the weight from the finding ---------------- */
  for (const [what, o, at] of [
    [
      "ten points, one small rise",
      {
        title: "Lichen thins out with distance from the wood",
        measure: "Lichen cover, %",
        rowIs: "cover",
        steps: TEN,
        across: "Distance from the wood, m",
        rows: { "Lichen cover": "71 66 62 55 57 43 38 31 22 17" },
        note: ["A fallen oak shades this one", "Lichen cover", "200"],
      },
      4,
    ],
    [
      "eight points, one small dip",
      {
        title: "Moss grew thicker up the wall",
        measure: "Moss depth, mm",
        rowIs: "wall",
        steps: ["10", "20", "30", "40", "50", "60", "70", "80"],
        across: "Height, cm",
        rows: { "Moss depth": "2.1 2.9 3.6 3.2 4.8 5.9 7.1 8.4" },
        note: ["A drainpipe drips here", "Moss depth", "40"],
      },
      3,
    ],
    [
      "six points, one small rise",
      {
        title: "Pupils spent less time on the bus each term",
        measure: "Time on the bus, min",
        rowIs: "route",
        steps: ["1", "2", "3", "4", "5", "6"],
        across: "Term",
        rows: { "Time on the bus": "47 44 45 38 33 29" },
        note: ["Road closed for three weeks", "Time on the bus", "3"],
      },
      2,
    ],
    [
      "twelve points, one small dip",
      {
        title: "Loans climbed through the year",
        measure: "Books lent",
        rowIs: "library",
        steps: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
        across: "Month",
        rows: { "Books lent": "204 221 240 251 266 281 290 254 322 341 356 371" },
        note: ["Closed for a fortnight", "Books lent", "Aug"],
      },
      7,
    ],
    [
      "seven points, a flat stretch",
      {
        title: "The dune shrank from north to south",
        measure: "Dune height, m",
        rowIs: "dune",
        steps: ["A", "B", "C", "D", "E", "F", "G"],
        across: "Site",
        rows: { "Dune height": "6.2 5.5 5.7 4.4 3.3 2.6 1.8" },
        note: ["Marram grass was planted here", "Dune height", "C"],
      },
      2,
    ],
    [
      "eight decades, fewer each time",
      {
        title: "Fewer apprentices finished each decade",
        measure: "Apprentices who finished",
        rowIs: "trade",
        steps: ["1700s", "1710s", "1720s", "1730s", "1740s", "1750s", "1760s", "1770s"],
        across: "Decade",
        rows: { Apprentices: "142 131 118 121 96 81 70 58" },
        note: ["Guild rules eased", "Apprentices", "1730s"],
      },
      3,
    ],
    [
      "a loss that grew",
      {
        title: "The glacier lost more each year",
        measure: "Ice lost, m",
        rowIs: "glacier",
        steps: ["2015", "2016", "2017", "2018", "2019", "2020", "2021"],
        across: "Year",
        rows: { "Ice lost": "12 19 27 24 38 46 57" },
        note: ["Snow fell in June", "Ice lost", "2018"],
      },
      3,
    ],
    [
      "eight decades, one of them up",
      {
        title: "Mills shut after the canal came",
        measure: "Mills at work",
        rowIs: "valley",
        steps: ["1800", "1810", "1820", "1830", "1840", "1850", "1860", "1870"],
        across: "Year",
        rows: { Mills: "24 23 21 22 17 12 9 6" },
        note: ["A new mill opened", "Mills", "1830"],
      },
      3,
    ],
    [
      "eight washes, one that did nothing",
      {
        title: "The dye bled out of the wool",
        measure: "Colour left, %",
        rowIs: "wool",
        steps: ["1", "2", "3", "4", "5", "6", "7", "8"],
        across: "Wash",
        rows: { Colour: "96 88 81 83 64 52 47 41" },
        note: ["Rinsed cold by mistake", "Colour", "4"],
      },
      3,
    ],
    [
      "nine months, one slip",
      {
        title: "Free breakfasts paid off by the summer",
        measure: "Pupils on time, %",
        rowIs: "school",
        steps: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun"],
        across: "Month",
        rows: { "On time": "71 74 70 75 79 83 86 88 91" },
        note: ["Buses stopped for snow", "On time", "Dec"],
      },
      2,
    ],
    [
      "nine points, one odd week",
      {
        title: "Wait times fell over nine weeks",
        measure: "Wait, min",
        rowIs: "clinic",
        steps: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
        rows: { Wait: "52 50 46 41 43 36 30 27 21" },
        note: ["Two nurses were off", "Wait", "5"],
      },
      4,
    ],
  ] as [string, Case, number][])
    for (const p of both(await made(o))) {
      const v = Object.values(o.rows)[0]!.split(" "),
        n = v.length - 1,
        mine = num(p, v[at]!),
        ends = [num(p, v[0]!), num(p, v[n]!)],
        note = p.words.find((q) => o.note![0].startsWith(q.t) && q.t.length > 3);
      is(`3 must: ${what}: the two ends are the points picked out, at ${p.w}`, pickedAt(p) === `0,${n}`, `${pickedAt(p)} ${of(p)}`);
      is(`3 must: ${what}: the ends have the bold numbers, at ${p.w}`, ends.every((q) => !!q?.bold) && ends[0]!.z === ends[1]!.z, of(p));
      is(
        `3 must: ${what}: the note's own number is an ordinary one, at ${p.w}`,
        !!mine && !mine.bold && mine.z <= Math.min(ends[0]?.z ?? 0, 16),
        of(p),
      );
      is(
        `3 must: ${what}: the note stands beside its point in ordinary weight, at ${p.w}`,
        !!note && !note.bold && Math.abs(note.x - every(p)[at]![0]) < p.w * 0.34,
        of(p),
      );
    }
  for (const [what, o, want] of [
    [
      "a peak the title is about",
      {
        title: "Visits peaked in June",
        measure: "Visits",
        rowIs: "site",
        steps: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct"],
        across: "Month",
        rows: { Visits: "212 230 268 301 344 407 381 322 263 219" },
        note: ["Open evenings began", "Visits", "Jun"],
      },
      "5",
    ],
    [
      "the highest one",
      {
        title: "The river was highest in March",
        measure: "River level, m",
        rowIs: "river",
        steps: ["Dec", "Jan", "Feb", "Mar", "Apr", "May"],
        across: "Month",
        rows: { Level: "0.88 1.02 1.31 1.77 1.20 0.93" },
        note: ["Snow melted that week", "Level", "Mar"],
      },
      "3",
    ],
    [
      "up and then down, with the note at the turn",
      {
        title: "Pulse rose in the sprint and then fell",
        measure: "Pulse, beats a minute",
        rowIs: "runner",
        steps: ["0", "1", "2", "3", "4", "5"],
        across: "Minute",
        rows: { Pulse: "72 118 164 141 109 81" },
        note: ["End of the sprint", "Pulse", "2"],
      },
      "2",
    ],
    [
      "the step the title names",
      {
        title: "Complaints fell after the new rota in week 4",
        measure: "Complaints",
        rowIs: "ward",
        steps: ["1", "2", "3", "4", "5", "6", "7"],
        rows: { Complaints: "31 33 30 29 18 14 11" },
        note: ["New rota began", "Complaints", "4"],
      },
      "3",
    ],
    [
      "two steps the title gives numbers for",
      {
        title: "Sales rose from 40 to 95 while the fair was on",
        measure: "Sales",
        rowIs: "stall",
        steps: ["1", "2", "3", "4", "5", "6"],
        across: "Day",
        rows: { Sales: "22 40 71 95 61 30" },
      },
      "1,3",
    ],
    [
      "the step the title names, where the note is about another",
      {
        title: "The stall broke even in week 5",
        measure: "Running total, £",
        rowIs: "stall",
        steps: ["1", "2", "3", "4", "5", "6", "7"],
        rows: { Total: "-310 -240 -290 -120 35 180 260" },
        note: ["The van broke down", "Total", "3"],
      },
      "4",
    ],
    // The line ends well away from where it began in each of these, and the title is still about something on the way.
    [
      "one step counted off",
      {
        title: "The third lap decided the race",
        measure: "Seconds ahead",
        rowIs: "boat",
        steps: ["1", "2", "3", "4", "5", "6", "7"],
        across: "Lap",
        rows: { Ahead: "1.2 1.0 6.8 6.1 5.9 6.4 7.0" },
        note: ["Their mast broke", "Ahead", "3"],
      },
      "2",
    ],
    [
      "one week told of by its weather",
      {
        title: "One wet week cost the stall its profit",
        measure: "Money left, £",
        rowIs: "stall",
        steps: ["1", "2", "3", "4", "5", "6", "7"],
        rows: { Left: "84 91 88 31 36 33 29" },
        note: ["Rain on both market days", "Left", "4"],
      },
      "3",
    ],
    [
      "a dip",
      {
        title: "Sales dipped when the road shut",
        measure: "Sales, £",
        rowIs: "shop",
        steps: ["1", "2", "3", "4", "5", "6", "7"],
        rows: { Sales: "512 490 468 331 410 398 385" },
        note: ["Road shut for repairs", "Sales", "4"],
      },
      "3",
    ],
    [
      "the odd one out",
      {
        title: "Week five was the odd one out",
        measure: "Waste, kg",
        rowIs: "kitchen",
        steps: ["1", "2", "3", "4", "5", "6", "7"],
        rows: { Waste: "41 38 35 33 44 26 21" },
        note: ["Fridge broke down", "Waste", "5"],
      },
      "4",
    ],
    [
      "a stretch of the way",
      {
        title: "The first two weeks did most of the good",
        measure: "Pain score",
        rowIs: "group",
        steps: ["0", "1", "2", "3", "4", "5", "6"],
        rows: { Pain: "6.8 4.9 3.1 3.3 2.9 2.7 2.6" },
        note: ["Exercises changed", "Pain", "2"],
      },
      "2",
    ],
    [
      "since a year on the way",
      {
        title: "The waiting list has begun to shorten since 2021",
        measure: "People waiting",
        rowIs: "list",
        steps: ["2015", "2016", "2017", "2018", "2019", "2020", "2021", "2022"],
        across: "Year",
        rows: { Waiting: "120 150 185 260 340 380 410 365" },
        note: ["Longest the list has been", "Waiting", "2021"],
      },
      "6",
    ],
    [
      "after a year that is no step of its own",
      {
        title: "New rules shook the market after 1995",
        measure: "Stalls let",
        rowIs: "market",
        steps: ["1980", "1984", "1988", "1992", "1996", "2000", "2004"],
        across: "Year",
        rows: { Stalls: "61 60 63 62 38 41 37" },
        note: ["Rents went up", "Stalls", "1996"],
      },
      "4",
    ],
    [
      "until a time",
      {
        title: "The kiln held its heat until midnight",
        measure: "Heat left, %",
        rowIs: "kiln",
        steps: ["20", "21", "22", "23", "24", "25", "26"],
        across: "Hour",
        rows: { Heat: "98 97 98 95 93 60 41" },
        note: ["Door opened", "Heat", "24"],
      },
      "4",
    ],
    [
      "the only one over",
      {
        title: "Only week 5 went over the limit",
        measure: "Waste, kg",
        rowIs: "kitchen",
        steps: ["1", "2", "3", "4", "5", "6"],
        rows: { Waste: "21 24 22 27 41 25" },
        note: ["Fridge broke down", "Waste", "5"],
      },
      "4",
    ],
  ] as [string, Case, string][])
    for (const p of both(await made(o))) is(`3 must not: ${what} keeps the weight, at ${p.w}`, pickedAt(p) === want, `${pickedAt(p)} ${of(p)}`);

  /* ---------------- 4. a share in the words, and a scale from zero ---------------- */
  /** The lowest number printed on the scale, or, where the numbers stand at their points, the start the page gives. */
  const from = (p: Pic): number => {
    // The lowest row of small words is what runs along the bottom, and everything over it at the left is the scale.
    const low = Math.max(...p.words.filter((q) => q.scale).map((q) => q.y)),
      s = p.words
        .filter((q) => q.scale && q.x < p.w * 0.2 && q.y < low - 4)
        .map((q) => Number(q.t.replace(/[^\d.\u2212-]/g, "").replace("\u2212", "-")))
        .filter((v) => !Number.isNaN(v)),
      said = /(?:scale|It) starts at (?:\u00a3)?([\d.,]+)/.exec(p.said.join(". "))?.[1];
    return said
      ? Number(said.replace(/,/g, ""))
      : p.said.some((t) => /starts above zero/.test(t))
        ? Math.min(...s)
        : s.length > 2
          ? Math.min(...s)
          : 0;
  };
  for (const [what, o] of [
    [
      "a third",
      {
        title: "Hens laid a third less by December",
        measure: "Eggs a day",
        rowIs: "flock",
        steps: ["Aug", "Sep", "Oct", "Nov", "Dec"],
        across: "Month",
        rows: { "Red hens": "90 84 77 68 60", "White hens": "71 70 68 69 67" },
        strong: ["Red hens"],
      },
    ],
    [
      "halved",
      {
        title: "Trips by car halved in five years",
        measure: "Trips by car",
        rowIs: "street",
        steps: YEARS,
        across: "Year",
        rows: { "Mill Street": "820 741 655 530 410", "Park Road": "760 755 770 748 751" },
        strong: ["Mill Street"],
      },
    ],
    [
      "doubled",
      {
        title: "The wet bed's worms doubled in six weeks",
        measure: "Worms in a spadeful",
        rowIs: "bed",
        steps: ["1", "2", "3", "4", "5", "6"],
        rows: { "Wet bed": "51 58 70 83 94 102", "Dry bed": "49 50 52 51 53 52" },
        strong: ["Wet bed"],
      },
    ],
    [
      "40% up",
      {
        title: "Footfall went up 40% once the path was lit",
        measure: "People a night",
        rowIs: "path",
        steps: ["1", "2", "3", "4", "5"],
        rows: { "Lit path": "100 104 121 133 140", "Dark path": "98 97 99 96 98" },
        strong: ["Lit path"],
      },
    ],
  ] as [string, Case][])
    for (const p of both(await made(o)))
      is(`4 must: ${what}: the scale is from zero, at ${p.w}`, from(p) === 0 && !p.said.some((t) => /starts/.test(t)), `${from(p)} ${of(p)}`);
  for (const [what, o] of [
    // Round 6c: from nothing nobody could see a share this small, so the scale stays cut and the picture says so.
    [
      "a share in numbers",
      {
        title: "Open jars lost 12% of their honey's water in a month",
        measure: "Water in the honey, g",
        rowIs: "jar",
        steps: ["0", "1", "2", "3", "4"],
        rows: { Sealed: "75 74.8 74.5 74.4 74.1", Open: "75 72.6 70.1 68.2 66" },
        strong: ["Open"],
      },
    ],
    [
      "a quarter, in the note",
      {
        title: "Lamp A faded faster than lamp B",
        measure: "Light, lux",
        rowIs: "lamp",
        steps: ["0", "100", "200", "300"],
        across: "Hours lit",
        rows: { "Lamp A": "400 371 334 300", "Lamp B": "398 392 389 381" },
        strong: ["Lamp A"],
        note: ["Down by a quarter after 300 hours", "Lamp A", "300"],
      },
    ],
    [
      "a line on its own that fell by a fifth",
      {
        title: "Tyre pressure fell by a fifth in six weeks",
        measure: "Pressure, kPa",
        rowIs: "tyre",
        steps: ["0", "1", "2", "3", "4", "5", "6"],
        rows: { Pressure: "250 243 235 226 217 208 200" },
      },
    ],
    [
      "no share in the words",
      {
        title: "Open jars lost water faster than sealed ones",
        measure: "Water in the honey, g",
        rowIs: "jar",
        steps: ["0", "1", "2", "3", "4"],
        rows: { Sealed: "75 74.8 74.5 74.4 74.1", Open: "75 72.6 70.1 68.2 66" },
        strong: ["Open"],
      },
    ],
    [
      "degrees Celsius",
      {
        title: "The shed's temperature dropped by a third overnight",
        measure: "Temperature, °C",
        rowIs: "room",
        steps: ["1", "2", "3", "4"],
        across: "Hour",
        rows: { Shed: "18 16 14 12", House: "20 19.5 19 18.6" },
        strong: ["Shed"],
      },
    ],
    [
      "half of the people, and not half as much",
      {
        title: "Half the class typed faster every week",
        measure: "Words a minute",
        rowIs: "group",
        steps: ["1", "2", "3", "4", "5"],
        rows: { Drills: "41 43 46 48 50", "No drills": "42 42 43 43 44" },
        strong: ["Drills"],
      },
    ],
    [
      "how often, and not how much",
      {
        title: "Watering twice a week kept soil wetter",
        measure: "Soil moisture reading",
        rowIs: "bed",
        steps: ["1", "2", "3", "4"],
        rows: { "Twice a week": "61 60 62 59", "Once a week": "60 57 53 50" },
        strong: ["Twice a week"],
      },
    ],
    [
      "a scale that starts at 1",
      {
        title: "Mood rose by a fifth over the term",
        measure: "Mood score, 1 to 7",
        rowIs: "class",
        steps: ["1", "2", "3", "4"],
        rows: { "Class A": "4.0 4.2 4.5 4.8", "Class B": "4.1 4.1 4.0 4.2" },
        strong: ["Class A"],
      },
    ],
    [
      "a year is no amount",
      {
        title: "Half the parishes had a school by the later date",
        measure: "Median year of opening",
        rowIs: "county",
        steps: ["1", "2", "3", "4"],
        across: "Round",
        rows: { Dorset: "1841 1849 1858 1866", Devon: "1838 1840 1847 1851" },
        strong: ["Dorset"],
      },
    ],
  ] as [string, Case][]) {
    const g = await made(o);
    for (const p of both(g)) is(`4 must not: ${what}: the scale stays where it was, at ${p.w}`, from(p) > 0, `${from(p)} ${of(p)}`);
  }

  /* ---------------- 5. a time nobody recorded ---------------- */
  /** Whether some two neighbouring steps have no line between them. */
  const broken = (p: Pic): boolean => {
    const x = [...new Set(p.dots.flatMap((d) => d.at.map((q) => q[0])))].sort((a, b) => a - b),
      runs = p.lines.flatMap((l) => l.d.split(/(?=M)/)).map((d) => [...d.matchAll(/([-\d.]+) [-\d.]+/g)].map((q) => Number(q[1])));
    return x.slice(1).some((b, i) => !runs.some((r) => Math.min(...r) < b - 1 && Math.max(...r) > x[i]! + 1));
  };
  const parish = (steps: string[], over: Partial<Case> = {}): Case => ({
    title: "Farm fires became rarer",
    measure: "Farm fires",
    rowIs: "parish",
    steps,
    across: "Period",
    rows: {
      Upton: "31 26 18 11 7".split(" ").slice(0, steps.length).join(" "),
      Netherby: "22 21 15 13 12".split(" ").slice(0, steps.length).join(" "),
    },
    strong: ["Upton"],
    ...over,
  });
  for (const [what, o, says] of [
    ["years, written short", parish(["1650–79", "1680–99", "1730–59", "1760–89"]), /between 1699 and 1730\b/],
    ["years, written in full", parish(["1801 to 1810", "1811 to 1820", "1831 to 1840", "1841 to 1850"]), /between 1820 and 1831\b/],
    ["school years", parish(["2015/16", "2016/17", "2017/18", "2020/21", "2021/22"]), /between 2017\/18 and 2020\/21/],
    ["weeks", parish(["Weeks 1–4", "Weeks 5–8", "Weeks 13–16", "Weeks 17–20"]), /between weeks? 8 and (?:week )?13\b/i],
    ["quarters of a year", parish(["Jan–Mar", "Apr–Jun", "Oct–Dec"]), /between June? and Oct(?:ober)?\b/],
    ["days of a month", parish(["1–7 May", "8–14 May", "22–28 May", "29 May–4 June"], { across: "Dates" }), /between 14 May and 22 May\b/],
    [
      "school weeks, with a holiday between",
      parish(["6–10 May", "13–17 May", "3–7 June", "10–14 June"], { across: "Dates" }),
      /between 17 May and 3 June\b/,
    ],
    [
      "quarters of two years",
      parish(["Jul–Sep 2023", "Oct–Dec 2023", "Apr–Jun 2024", "Jul–Sep 2024"], { across: "Quarter" }),
      /between December 2023 and April 2024\b/,
    ],
    [
      "a line on its own",
      parish(["1650–79", "1680–99", "1730–59", "1760–89"], { rows: { Upton: "31 26 18 11" }, strong: [] }),
      /between 1699 and 1730\b/,
    ],
  ] as [string, Case, RegExp][])
    for (const p of both(await made(o))) {
      // A blank is a break in the line and no words (ASKED.md, rule 2).
      is(`5 must: ${what}: no line is dashed over the gap, at ${p.w}`, !p.lines.some((l) => l.dashed), of(p));
      is(`5 must: ${what}: no line runs across the gap, at ${p.w}`, broken(p), of(p));
      is(`5 must: ${what}: the page has no words for it, at ${p.w}`, !says.test([...p.said, ...p.words.map((q) => q.t)].join(" | ")), of(p));
    }
  /** Where the steps stand, from the left, and how many of them have their name under them. */
  const stand = (p: Pic): number[] => [...new Set(p.dots.flatMap((d) => d.at.map((q) => Math.round(q[0]))))].sort((a, b) => a - b),
    named = (p: Pic): number => {
      const low = Math.max(...p.words.filter((q) => q.scale).map((q) => q.y)),
        row = p.words.filter((q) => q.scale && q.y > low - 24);
      return new Set(row.filter((q) => q.x > 0).map((q) => Math.round(q.x))).size;
    };
  {
    // The stretch is as long as what is missing, as long as no step loses its name by it.
    for (const p of both(await made(parish(["1650–79", "1680–99", "1730–59", "1760–89", "1790–1819"])))) {
      const x = stand(p),
        r = (x[2]! - x[1]!) / (x[1]! - x[0]!);
      is(`5 must: 55 years take about twice the room of 25, at ${p.w}`, r > 1.9 && r < 2.5, `${x} ${of(p)}`);
    }
    const mills: Case = {
      title: "Mills on the river shut once the canal came",
      measure: "Mills at work",
      rowIs: "river",
      steps: ["1801 to 1810", "1811 to 1820", "1851 to 1860", "1861 to 1870", "1871 to 1880"],
      across: "Years",
      rows: { Mills: "24 26 17 11 6" },
    };
    for (const p of both(await made(mills))) is(`5 must not: every step keeps its name under it, at ${p.w}`, named(p) === 5, `${named(p)} ${of(p)}`);
    for (const p of both(await made(parish(["1650–79", "1680–99", "1700–59", "1760–89"])))) {
      const x = stand(p),
        d = x.slice(1).map((v, i) => v - x[i]!);
      is(`5 must not: ranges of other lengths that follow on stay evenly apart, at ${p.w}`, Math.max(...d) - Math.min(...d) <= 1, `${x} ${of(p)}`);
    }
    for (const p of both(
      await made(parish(["1650–79", "1680–99", "1730–59", "1760–89"], { note: ["Book lost from 1700 to 1729", "Upton", "1730–59"] })),
    ))
      is(
        `5 must not: the note is there and nothing else is said of the gap, at ${p.w}`,
        /Book lost/.test(p.all) && !p.lines.some((l) => l.dashed) && !p.said.some((t) => /between 1699/.test(t)),
        of(p),
      );
  }
  for (const [what, o] of [
    ["ranges that follow on", parish(["1650–79", "1680–99", "1700–29", "1730–59"])],
    ["weeks of a month that follow on", parish(["1–7 May", "8–14 May", "15–21 May", "22–28 May"], { across: "Dates" })],
    ["school weeks, with no figures at a weekend", parish(["6–10 May", "13–17 May", "20–24 May"], { across: "Dates" })],
    ["quarters that follow on over a new year", parish(["Jul–Sep 2023", "Oct–Dec 2023", "Jan–Mar 2024", "Apr–Jun 2024"], { across: "Quarter" })],
    ["ranges that share a year", parish(["1650–1700", "1700–1750", "1750–1800"])],
    ["distances", parish(["0–150 m", "200–550 m", "600–900 m"], { across: "Distance along the lane" })],
    ["money", parish(["£0 to £99", "£150 to £299", "£300 to £499"], { across: "Rent" })],
    ["single years", parish(["1650", "1680", "1730", "1760"], { across: "Year" })],
    ["two years or one school year, nobody can say", parish(["2011–12", "2013–14", "2015–16"])],
    // Ages are picked on purpose as often as not (ROUND6C, mend 6), so none is ever called missing.
    ["ages picked apart", parish(["18–24", "25–34", "45–54", "55–64"], { across: "Age", title: "Older people reported fewer farm fires" })],
    ["an open last age", parish(["18–24", "25–34", "35–44", "45 and over"], { across: "Age", title: "Older people reported fewer farm fires" })],
    ["school years that follow on", parish(["2015/16", "2016/17", "2017/18", "2018/19"])],
  ] as [string, Case][])
    for (const p of both(await made(o)))
      is(`5 must not: ${what}, at ${p.w}`, !p.lines.some((l) => l.dashed) && !/between|nothing/i.test(p.said.join(" ")), of(p));
});
