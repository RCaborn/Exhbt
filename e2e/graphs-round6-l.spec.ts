import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { is as check } from "./graphs";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { layout, type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { cell, fill } from "../components/graphs/draw/text";
import { holes } from "../components/graphs/draw/tells";

/** Lines, once more: what a second reader found wrong with round six. Made-up projects of our own, on other subjects than theirs, read off the finished picture. */
test("lines, once more", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : (typeof got === "string" ? got : (JSON.stringify(got) ?? "")).slice(0, 700));
  const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any;
  const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };

  /* ---------------- a small project, and its pictures as a reader sees them ---------------- */
  type Case = {
    title: string;
    measure: string;
    steps: string[];
    across?: string;
    rowIs?: string;
    rows: Record<string, string>;
    strong?: string[];
    note?: [text: string, on: string, at: string];
    tested?: string;
    limit?: any;
    more?: string;
    /** The steps the answer copied, by their places: the file has them all, so the second picture is a run. */ copied?: number[];
    /** The file has eight readings behind every number, so the second picture is lines over their readings. */ readings?: boolean;
    /** The table has a row for each line, and this in its corner. */ corner?: string;
    /** The answer has no name for the steps. */ unnamed?: boolean;
  };
  type Two = { plain: Checked; every?: Checked };
  async function made(o: Case): Promise<Two> {
    const rowIs = o.rowIs ?? "place",
      rows = Object.entries(o.rows).map(([name, v]) => ({ name, values: v.split(" ").map((x) => (x === "-" ? "" : x)) })),
      head = o.across ?? "Week",
      bar = (n: number) => `|${"---|".repeat(n)}`;
    const table =
      o.corner !== undefined
        ? `| ${[o.corner, ...o.steps].join(" | ")} |\n${bar(o.steps.length + 1)}\n${rows.map((r) => `| ${[r.name, ...r.values].join(" | ")} |`).join("\n")}`
        : `| ${[head, ...rows.map((r) => (rows.length > 1 ? r.name : o.measure))].join(" | ")} |\n${bar(rows.length + 1)}\n${o.steps.map((t, j) => `| ${[t, ...rows.map((r) => r.values[j])].join(" | ")} |`).join("\n")}`;
    const doc = `# What I found\n\n${o.more ?? "I took every number myself and checked each one twice."}\n\n${table}\n\nThe table gives ${o.measure} by ${head}, for each ${rowIs}.\n\n${o.title}.${o.note ? ` ${o.note[0]}.` : ""}${o.tested ? ` ${o.tested}.` : ""}\n`;
    const at = o.copied ?? o.steps.map((_, j) => j),
      files = [
        file(
          "report.md",
          o.copied
            ? doc.replace(
                table,
                `| ${[head, ...rows.map((r) => (rows.length > 1 ? r.name : o.measure))].join(" | ")} |\n${bar(rows.length + 1)}\n${at.map((j) => `| ${[o.steps[j], ...rows.map((r) => r.values[j])].join(" | ")} |`).join("\n")}`,
              )
            : doc,
        ),
        ...(o.copied
          ? [
              file(
                "notes.csv",
                [
                  [head, ...rows.map((r) => (rows.length > 1 ? r.name : o.measure.replace(/,/g, "")))],
                  ...o.steps.map((t, j) => [t, ...rows.map((r) => r.values[j]!)]),
                ]
                  .map((l) => l.join(","))
                  .join("\n"),
              ),
            ]
          : []),
      ];
    if (o.readings)
      files.push(
        file(
          "readings.csv",
          [
            [head, rowIs, o.measure.replace(/,.*/, "")].join(","),
            ...o.steps.flatMap((t, j) => rows.flatMap((r) => [-3, -2, -1, 0, 0, 1, 2, 3].map((d) => [t, r.name, Number(r.values[j]) + d].join(",")))),
          ].join("\n"),
        ),
      );
    const { paper } = await planOf(files);
    const d = graphOf(paper.m, paper, {
      kind: "lines",
      rowIs,
      rowsAre: `${rowIs}s`,
      across: at.map((j) => o.steps[j]!),
      acrossName: o.unnamed ? "" : head,
      strong: o.strong ?? [],
      limit: o.limit ?? { value: "", name: "", on: "" },
      note: o.note ? { text: o.note[0], on: o.note[1], at: o.note[2] } : { text: "", on: "", at: "" },
      tested: o.tested ?? "",
      file: none,
      measure: o.measure,
      title: o.title,
      rows: rows.map((r) => ({ name: r.name, values: at.map((j) => r.values[j]!) })),
    });
    if (!d.plain) throw new Error(`no graph: ${o.title} ${JSON.stringify({ ...d, plain: undefined }).slice(0, 900)}`);
    if ((o.copied || o.readings) && !d.every) throw new Error(`no second picture: ${o.title} ${JSON.stringify(d.misses).slice(0, 600)}`);
    return { plain: d.plain, ...(d.every ? { every: d.every } : {}) };
  }
  type Word = { t: string; x: number; y: number; z: number; bold: boolean; large: boolean; scale: boolean };
  type Pic = {
    title: string;
    words: Word[];
    lines: { shade: string; dashed: boolean; pts: [number, number][]; /** How far each unbroken piece runs. */ runs: number[][] }[];
    dots: { shade: string; w: number; at: [number, number][] }[];
    said: string[];
    w: number;
    h: number;
    view: string;
    hits: ReturnType<typeof layout>["hits"];
    html: string;
  };
  const undone = (s: string) =>
    s
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&#39;|&apos;/g, "'")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  function seen(g: Checked, w: number): Pic {
    const l = layout(g, w),
      svg = l.svg,
      at = new Map(
        [...svg.matchAll(/<path id="([^"]+)" d="([^"]+)"\/>/g)].map((m) => [
          m[1]!,
          [...m[2]!.matchAll(/M([-\d.]+) ([-\d.]+)h/g)].map((q): [number, number] => [Number(q[1]), Number(q[2])]),
        ]),
      ),
      attr = (s: string, n: string) => new RegExp(`\\s${n}="([^"]*)"`).exec(s)?.[1] ?? "";
    const words = [...svg.matchAll(/<text([^>]*)>([\s\S]*?)<\/text>/g)].map((m) => {
      const c = attr(m[1]!, "class");
      return {
        t: undone(m[2]!),
        x: Number(attr(m[1]!, "x")),
        y: Number(attr(m[1]!, "y")),
        z: Number(attr(m[1]!, "font-size")),
        bold: /gx-[bf]\b/.test(c),
        large: /gx-f\b/.test(c),
        scale: /gx-tk/.test(c),
      };
    });
    const lines = [...svg.matchAll(/<path class="([^"]*\bgx-s-(strong|soft|quiet)\b[^"]*)" d="([^"]+)"/g)].map((m) => ({
      shade: m[2]!,
      dashed: /gx-gap/.test(m[1]!),
      pts: [...m[3]!.matchAll(/([-\d.]+) ([-\d.]+)/g)].map((q): [number, number] => [Number(q[1]), Number(q[2])]),
      runs: m[3]!.split(/(?=M)/).map((d) => [...d.matchAll(/([-\d.]+) [-\d.]+/g)].map((q) => Number(q[1]))),
    }));
    const dots = [...svg.matchAll(/<use href="#([^"]+)" class="gx-m gx-dot gx-(strong|soft|quiet)[^"]*" style="--w:([\d.]+)px"/g)].map((m) => ({
        shade: m[2]!,
        w: Number(m[3]),
        at: at.get(m[1]!) ?? [],
      })),
      html = figure(g, [w]).html;
    // What is in view: the drawing's words and the lines under it, without what waits behind the press.
    return {
      title: fill(g.recipe.title, g.recipe),
      words,
      lines,
      dots,
      said: l.said,
      w,
      h: l.height,
      hits: l.hits,
      html,
      view: undone(
        html
          .replace(/<details[\s\S]*?<\/details>/g, " ")
          .replace(/<div class="gx-sr">[\s\S]*$/, " ")
          .replace(/aria-label="[^"]*"/g, ""),
      ),
    };
  }
  const both = (g: Checked): [Pic, Pic] => [seen(g, 720), seen(g, 340)],
    all = (t: Two): Pic[] => [t.plain, ...(t.every ? [t.every] : [])].flatMap(both);
  const of = (p: Pic) =>
    `${p.w}: ${p.title} : ${p.words.map((q) => `${q.t}${q.large ? "*" : q.bold ? "+" : ""}`).join(" | ")} || ${p.lines.map((l) => `${l.shade}${l.dashed ? "~" : ""}`).join(",")} || ${p.said.join("; ")}`;
  const num = (p: Pic, t: string) => p.words.find((q) => !q.scale && (q.t === t || q.t.startsWith(`${t} `) || q.t === `${t}%`));
  /** What a press reads for the marks of one shade, each once. */
  const reads = (p: Pic, shade: string) => [
    ...new Set(
      p.hits!.shade.flatMap((s, k) => {
        const h = p.hits!.read(k);
        return s === shade ? [`${h.title} ${h.rows.map((r) => r.text).join(", ")}`] : [];
      }),
    ),
  ];
  /** The lines drawn dark, by name. */
  const dark = (p: Pic, names: string[]) => {
    const at = p.lines.filter((l) => l.shade === "strong").flatMap((l) => l.pts),
      own = p.hits!.x.flatMap((x, k) =>
        at.some((q) => Math.abs(q[0] - x) < 0.2 && Math.abs(q[1] - p.hits!.y[k]!) < 0.2)
          ? [
              p
                .hits!.read(k)
                .rows.map((r) => r.text)
                .join(", "),
            ]
          : [],
      );
    return names.filter((n) => own.some((t) => t.includes(n) && own.filter((o) => o.includes(n)).length > own.length / 2));
  };
  /** The lowest number of the upright scale, or where the page says it starts. */
  const from = (p: Pic): number => {
    const low = Math.max(...p.words.filter((q) => q.scale).map((q) => q.y)),
      s = p.words
        .filter((q) => q.scale && q.x < p.w * 0.2 && q.y < low - 4)
        .map((q) => Number(q.t.replace(/[^\d.\u2212-]/g, "").replace("\u2212", "-")))
        .filter((v) => !Number.isNaN(v)),
      said = /(?:scale|It) starts at (?:\u00a3)?([\d.,]+)/.exec(p.said.join(". "))?.[1];
    return said ? Number(said.replace(/,/g, "")) : p.said.some((t) => /starts above zero/.test(t)) ? 0.001 : s.length > 2 ? Math.min(...s) : 0;
  };
  /** How much of the picture's height its steepest line takes. */
  const tall = (p: Pic) =>
    Math.max(
      ...p.lines.map((l) => {
        const y = l.pts.map((q) => q[1]);
        return (Math.max(...y) - Math.min(...y)) / p.h;
      }),
    );
  const dots = (p: Pic) => [...new Map(p.dots.flatMap((d) => d.at).map((q) => [q.join(), q])).values()].sort((a, b) => a[0] - b[0]);
  /** The large dark dots of a single line, by their places from the left. */
  const pickedAt = (p: Pic) => {
    const w = Math.min(...p.dots.map((d) => d.w)),
      l = dots(p);
    return p.dots
      .filter((d) => d.shade === "strong" && d.w > w + 0.5)
      .flatMap((d) => d.at)
      .sort((a, b) => a[0] - b[0])
      .map((q) => l.findIndex((o) => o[0] === q[0] && o[1] === q[1]))
      .join(",");
  };
  const YEARS = ["2016", "2018", "2020", "2022", "2024"];

  /* ---------------- 10. no scale is called "$1" ---------------- */
  for (const [what, o, name] of [
    [
      "steps that are headings, with the rows in the corner",
      {
        title: "The clay pot dried out first",
        measure: "Moisture reading",
        rowIs: "pot",
        corner: "Pot",
        steps: ["0", "12", "24", "36"],
        rows: { Clay: "81 60 38 21", Plastic: "80 74 66 59" },
        unnamed: true,
        strong: ["Clay"],
      },
      "",
    ],
    [
      "a corner that names both",
      {
        title: "The clay pot dried out first",
        measure: "Moisture reading",
        rowIs: "pot",
        corner: "Pot / hours",
        steps: ["0", "12", "24", "36"],
        rows: { Clay: "81 60 38 21", Plastic: "80 74 66 59" },
        unnamed: true,
        strong: ["Clay"],
      },
      "Hours",
    ],
    [
      "steps down the table, under their own heading",
      {
        title: "Longer ramps rolled the ball further",
        measure: "Distance rolled, cm",
        across: "Ramp length, cm",
        steps: ["20", "40", "60", "80"],
        rows: { Ball: "31 58 90 117" },
        unnamed: true,
      },
      "Ramp length, cm",
    ],
    [
      "ages with nothing over them but the rows",
      {
        title: "Older cyclists wore helmets more often",
        measure: "Wore a helmet, %",
        rowIs: "route",
        corner: "Route",
        steps: ["18–24", "25–34", "35–44"],
        rows: { Canal: "41 52 66", Hill: "44 50 61" },
        unnamed: true,
      },
      "",
    ],
  ] as [string, Case, string][])
    for (const p of all(await made(o))) {
      is(`10 must: ${what}: no "$1", at ${p.w}`, !/\$1/.test(p.html), of(p));
      is(
        `10 must: ${what}: the scale is called ${name || "nothing"}, at ${p.w}`,
        name ? p.view.includes(name) : !/\b(?:Hours|Pot|Route)\b/.test(p.words.map((q) => q.t).join(" | ")),
        of(p),
      );
    }
  for (const [what, o, name] of [
    [
      "a name the answer gives",
      {
        title: "The clay pot dried out first",
        measure: "Moisture reading",
        rowIs: "pot",
        corner: "Pot",
        across: "Hours since watering",
        steps: ["0", "12", "24", "36"],
        rows: { Clay: "81 60 38 21", Plastic: "80 74 66 59" },
        strong: ["Clay"],
      },
      /Hours since watering/,
    ],
    [
      "money in the name",
      { title: "Dearer tickets sold less", measure: "Tickets sold", across: "Price ($)", steps: ["1", "2", "3", "4"], rows: { Sold: "90 71 52 30" } },
      /Price, \$|Price \(\$\)|Price/,
    ],
    [
      "months that name themselves",
      {
        title: "Loans rose all spring",
        measure: "Books lent",
        across: "Month",
        steps: ["Jan", "Feb", "Mar", "Apr"],
        rows: { Lent: "204 231 266 290" },
      },
      /Jan.*Apr/,
    ],
    [
      "a unit with a stroke in the corner is no pair of names",
      {
        title: "Faster water moved bigger stones",
        measure: "Stone width, mm",
        rowIs: "bed",
        corner: "Speed km/hour",
        steps: ["1", "2", "3", "4"],
        rows: { Gravel: "4 9 15 22", Sand: "1 2 4 5" },
        unnamed: true,
        strong: ["Gravel"],
      },
      /^(?!.*\bHour\b)/,
    ],
  ] as [string, Case, RegExp][])
    for (const p of all(await made(o)))
      is(`10 must not: ${what}, at ${p.w}`, name.test(p.view) && !/\$1(?!\d)/.test(p.view.replace(/Price.*?\$/, "")), of(p));

  /* ---------------- 1. from nothing only for a large share ---------------- */
  for (const [what, o] of [
    [
      "12% of it",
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
      "a fifth, on a line of its own",
      {
        title: "Tyre pressure fell by a fifth in six weeks",
        measure: "Pressure, kPa",
        rowIs: "tyre",
        steps: ["0", "1", "2", "3", "4", "5", "6"],
        rows: { Pressure: "250 243 235 226 217 208 200" },
      },
    ],
    [
      "a third up, on an index",
      {
        title: "Bus fares rose by a third in Elm Vale",
        measure: "Bus fares, 2016 = 100",
        rowIs: "town",
        across: "Year",
        steps: YEARS,
        rows: { "Elm Vale": "100 108 117 126 133", Carsby: "100 102 105 107 110" },
        strong: ["Elm Vale"],
      },
    ],
    [
      "a third up, beside a line far higher",
      {
        title: "Night buses carried a third more by the end",
        measure: "Passengers",
        rowIs: "bus",
        steps: ["1", "2", "3", "4"],
        rows: { "Night buses": "420 465 512 560", "Day buses": "900 899 901 900" },
        strong: ["Night buses"],
      },
    ],
  ] as [string, Case][])
    for (const p of all(await made(o))) {
      is(`1 must: ${what}: the scale stays cut, at ${p.w}`, from(p) > 0, `${from(p)} ${of(p)}`);
      is(`1 must: ${what}: the picture says where it starts, at ${p.w}`, /scale starts (?:at \S*\d|above)/.test(p.view), p.view);
      if (!/far higher/.test(what)) is(`1 must: ${what}: the line climbs a fifth of the picture or more, at ${p.w}`, tall(p) > 0.2, `${tall(p)}`);
    }
  for (const [what, o] of [
    [
      "halved",
      {
        title: "Trips by car halved in eight years",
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
      "a third less",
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
    [
      "halved, from 100% each",
      {
        title: "The thin mug's heat halved in forty minutes",
        measure: "Heat left, %",
        rowIs: "mug",
        across: "Minutes",
        steps: ["0", "10", "20", "30", "40"],
        rows: { "Thin mug": "100 84 71 59 50", "Thick mug": "100 93 88 81 76" },
        strong: ["Thin mug"],
      },
    ],
  ] as [string, Case][])
    for (const p of all(await made(o)))
      is(`1 must not: ${what}: the scale is still from zero, at ${p.w}`, from(p) === 0 && !/scale starts/.test(p.view), `${from(p)} ${of(p)}`);
  for (const p of all(
    await made({
      title: "The shed's temperature halved overnight",
      measure: "Temperature, °C",
      rowIs: "room",
      steps: ["1", "2", "3", "4"],
      across: "Hour",
      rows: { Shed: "18 15 12 9", House: "20 19.5 19 18.6" },
      strong: ["Shed"],
    }),
  ))
    is(`1 must not: degrees Celsius are never taken to zero for a share, at ${p.w}`, from(p) > 0, `${from(p)} ${of(p)}`);

  /* ---------------- 2. where a scale without numbers starts stays in view ---------------- */
  const long = (over: Partial<Case> = {}): Case => ({
    title: "Pupils spent fewer evenings with a book as they grew older",
    measure: "Evenings with a book, share of all evenings, %",
    rowIs: "pupils",
    across: "School year, by the class register",
    steps: ["Year 7", "Year 8", "Year 9", "Year 10", "Year 11"],
    rows: { Reading: "41.2 40.1 36.5 31.8 27.4" },
    strong: ["Reading"],
    limit: { value: "35.2", name: "Average for every school year asked", on: "values" },
    more: "The average for every school year asked was 35.2.",
    note: ["Close to the class below them", "Reading", "Year 8"],
    tested: "310 pupils kept a diary for two school weeks in the spring",
    ...over,
  });
  for (const [what, o, gone] of [
    ["a limit, a note and a test", long(), /Close to|310 pupils/],
    [
      "no limit",
      long({
        limit: undefined,
        title: "Older pupils spent fewer of their evenings at home with any book",
        measure: "Evenings with a book, share of all evenings that pupils wrote down for us, %",
        across: "School year when we asked them, by the class register",
        note: ["Library open late for this class all year", "Reading", "Year 8"],
      }),
      /Library open|310 pupils/,
    ],
    ["a note on the last point", long({ note: ["Exams began in this school year", "Reading", "Year 11"] }), /Exams|310 pupils/],
    [
      "money",
      long({
        title: "The club spent less on food for each of its members",
        measure: "Spent on food for each member, £",
        across: "Year of the club's own accounts",
        steps: ["2018", "2019", "2020", "2021", "2022"],
        rows: { Food: "61.4 58.2 55.9 49.7 44.8" },
        strong: ["Food"],
        limit: { value: "52", name: "What the treasurer set aside", on: "values" },
        more: "What the treasurer set aside was 52.",
        note: ["Kitchen shut from March to June that year", "Food", "2020"],
      }),
      /Kitchen|310 pupils/,
    ],
  ] as [string, Case, RegExp][])
    for (const p of all(await made(o)))
      if (!p.words.some((q) => q.scale && q.x < 30 && q.y < p.h * 0.6))
        (is(
          `2 must: ${what}: where the scale starts is in view and something else is not, at ${p.w}`,
          /scale starts (?:at \S*\d|above)/.test(p.view) && !(o.note && p.view.includes(o.note[0]) && /310 pupils/.test(p.view)),
          p.view,
        ),
          is(
            `2 must: ${what}: the note waits behind the press if it isn't in view, at ${p.w}`,
            p.view.includes(o.note![0]) ||
              p.html
                .replace(/<[^>]+>/g, " ")
                .toLowerCase()
                .includes(o.note![0].toLowerCase()),
            p.view,
          ));
      else is(`2 must: ${what} is drawn with no upright scale, at ${p.w}`, p.w === 340, of(p));
  void 0;
  for (const [what, o, has] of [
    [
      "few words: the note and the scale are both there",
      {
        title: "Pupils read less each year",
        measure: "Evenings with a book, %",
        rowIs: "pupils",
        across: "Year",
        steps: ["7", "8", "9", "10"],
        rows: { Reading: "41 40 36 31" },
        note: ["New library", "Reading", "8"],
      },
      /New library.*scale starts|scale starts.*New library/i,
    ],
    [
      "a scale from zero says nothing",
      {
        title: "Pupils read less each year",
        measure: "Evenings with a book, %",
        rowIs: "pupils",
        across: "Year",
        steps: ["7", "8", "9", "10"],
        rows: { Reading: "41 33 21 9" },
        note: ["New library", "Reading", "8"],
      },
      /^(?!.*scale starts).*New library/i,
    ],
    [
      "two lines have their upright scale",
      {
        title: "Girls read more than boys in every year",
        measure: "Evenings with a book, %",
        rowIs: "group",
        across: "Year",
        steps: ["7", "8", "9", "10"],
        rows: { Girls: "44 43 39 34", Boys: "38 36 33 29" },
        strong: ["Girls"],
      },
      /Girls/,
    ],
  ] as [string, Case, RegExp][])
    for (const p of all(await made(o))) is(`2 must not: ${what}, at ${p.w}`, has.test(p.view), p.view);

  /* ---------------- 3, 4 and 5. which line is the dark one ---------------- */
  const MONTHS = ["Sep", "Oct", "Nov", "Dec", "Jan"];
  /** The last number of each line, as large as the other's or not. */
  const alike2 = (p: Pic, a: string, b: string) => {
    const [m, n] = [num(p, a), num(p, b)];
    return !!m && !!n && m.z === n.z && m.bold === n.bold;
  };
  for (const [what, o, want] of [
    [
      "the title names the other one first",
      {
        title: "While the pool emptied, the climbing wall kept its members",
        measure: "Members",
        rowIs: "room",
        across: "Month",
        steps: MONTHS,
        rows: { Pool: "88 80 71 60 52", "Climbing wall": "84 83 85 84 83" },
        strong: ["Climbing wall"],
      },
      "Climbing wall",
    ],
    [
      "the title names only the other one",
      {
        title: "Without the ferry nobody lost a day's trade",
        measure: "Takings, £",
        rowIs: "route",
        across: "Month",
        steps: MONTHS,
        rows: { Ferry: "910 700 540 420 380", Bridge: "870 880 905 891 902" },
        strong: ["Bridge"],
      },
      "Bridge",
    ],
    [
      "the answer picks out neither, and the title names the second of them first",
      {
        title: "Rye overtook barley by the winter",
        measure: "Height, mm",
        rowIs: "seed",
        across: "Month",
        steps: MONTHS,
        rows: { Barley: "20 31 40 52 61", Rye: "14 28 44 60 77" },
      },
      "Rye",
    ],
    [
      "three lines, and the title names another before it",
      {
        title: "As the hall emptied, the library filled up",
        measure: "People at noon",
        rowIs: "room",
        across: "Month",
        steps: MONTHS,
        rows: { Hall: "61 50 41 30 22", Library: "20 33 41 52 63", Annexe: "30 31 29 32 30" },
        strong: ["Library"],
      },
      "Library",
    ],
  ] as [string, Case, string][])
    for (const p of all(await made(o)))
      is(`3 must: ${what}: ${want} is dark, at ${p.w}`, dark(p, Object.keys(o.rows)).join() === want, `${dark(p, Object.keys(o.rows))} ${of(p)}`);
  for (const [what, o, not] of [
    [
      '"every other" is no row called Other',
      {
        title: "Buses beat every other way to school all winter",
        measure: "Pupils",
        rowIs: "way",
        across: "Month",
        steps: MONTHS,
        rows: { Other: "30 36 31 40 33", Buses: "38 41 44 47 52", Walking: "33 29 28 22 20" },
      },
      "Other",
    ],
    [
      '"all year" is no row called All',
      {
        title: "Quiet rooms were used all year",
        measure: "Bookings",
        rowIs: "room",
        across: "Month",
        steps: MONTHS,
        rows: { All: "80 84 79 83 88", "Quiet rooms": "41 44 45 47 52" },
      },
      "All",
    ],
    [
      '"the rest of the week" is no row called The rest',
      {
        title: "Fridays stayed busier than the rest of the week",
        measure: "Visits",
        rowIs: "day",
        across: "Month",
        steps: MONTHS,
        rows: { "The rest": "40 41 38 44 42", Fridays: "61 60 66 63 70" },
      },
      "The rest",
    ],
    [
      '"none" is no row called None',
      {
        title: "Of the feeds, bone meal beat none",
        measure: "Height, cm",
        rowIs: "feed",
        across: "Month",
        steps: MONTHS,
        rows: { None: "10 15 21 26 33", "Bone meal": "10 14 20 24 31" },
      },
      "None",
    ],
  ] as [string, Case, string][])
    for (const p of all(await made(o)))
      is(`3 must: ${what}, at ${p.w}`, !dark(p, Object.keys(o.rows)).includes(not), `${dark(p, Object.keys(o.rows))} ${of(p)}`);
  for (const [what, o, want] of [
    [
      "the answer names Other itself",
      {
        title: "Other snacks caught up with crisps",
        measure: "Sold",
        rowIs: "snack",
        across: "Month",
        steps: MONTHS,
        rows: { Crisps: "60 58 55 51 50", Other: "20 28 35 44 49" },
        strong: ["Other"],
      },
      "Other",
    ],
    [
      "the answer and the title agree",
      {
        title: "Oak shed its leaves before beech",
        measure: "Leaves left, %",
        rowIs: "tree",
        across: "Month",
        steps: MONTHS,
        rows: { Beech: "98 91 70 41 12", Oak: "96 80 44 15 3" },
        strong: ["Oak"],
      },
      "Oak",
    ],
    [
      "the answer names both, and the title one of them first",
      {
        title: "Oak shed its leaves before beech",
        measure: "Leaves left, %",
        rowIs: "tree",
        across: "Month",
        steps: MONTHS,
        rows: { Beech: "98 91 70 41 12", Oak: "96 80 44 15 3" },
        strong: ["Beech", "Oak"],
      },
      "Oak",
    ],
    [
      "every line but one: the one held against is not the dark one",
      {
        title: "Beads lost less than the shop's gel lost",
        measure: "Water lost, g",
        rowIs: "cover",
        across: "Month",
        steps: MONTHS,
        rows: { "Shop's gel": "3 7 12 18 25", Beads: "2 4 6 9 11" },
      },
      "Beads",
    ],
  ] as [string, Case, string][])
    for (const p of all(await made(o)))
      is(`3 must not: ${what}: ${want} is dark, at ${p.w}`, dark(p, Object.keys(o.rows)).join() === want, `${dark(p, Object.keys(o.rows))} ${of(p)}`);

  // Nothing picks one of two: two shades, both told alike, and the same line dark in both pictures.
  const run2 = (over: Partial<Case>): Case => ({
    title: "The gap in height closed over the winter",
    measure: "Height, cm",
    rowIs: "group",
    across: "Month",
    steps: ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
    rows: { Peas: "31 36 40 46 51 55 62", Beans: "20 27 34 42 48 54 60" },
    copied: [0, 3, 6],
    ...over,
  });
  for (const [what, o, a, b] of [
    ["a gap that closed", run2({}), "62", "60"],
    [
      "rose as much in the one without",
      run2({
        title: "Takings rose as much without a new sign",
        measure: "Takings, £",
        rows: { Marlow: "410 422 431 440 446 455 463", Esk: "402 409 419 431 440 447 452" },
      }),
      "£463",
      "£452",
    ],
    [
      "both of them slowed",
      run2({
        title: "Two clocks lost time all winter",
        measure: "Minutes slow",
        rowIs: "clock",
        rows: { Tower: "1 3 4 6 9 11 14", Station: "2 3 5 7 8 10 12" },
      }),
      "14",
      "12",
    ],
    [
      "both the answer's",
      run2({
        title: "Everybody read more by the spring",
        measure: "Books",
        rowIs: "class",
        rows: { "Class A": "4 5 7 8 11 12 15", "Class B": "3 5 6 9 10 13 14" },
        strong: ["Class A", "Class B"],
      }),
      "15",
      "14",
    ],
  ] as [string, Case, string, string][]) {
    const t = await made(o),
      names = Object.keys(o.rows),
      l = all(t);
    is(
      `4 must: ${what}: both pictures choose the same line`,
      new Set(l.map((p) => dark(p, names).join())).size === 1 && l.length === 4,
      l.map((p) => dark(p, names).join()).join(" / "),
    );
    for (const p of l) {
      const n = p.words.filter((q) => names.includes(q.t));
      is(`4 must: ${what}: both numbers are alike, at ${p.w}`, alike2(p, a, b), of(p));
      is(`4 must: ${what}: both names are alike, at ${p.w}`, n.length === 2 && n[0]!.bold === n[1]!.bold && n[0]!.z === n[1]!.z, of(p));
      for (const j of o.copied!.slice(0, -1)) {
        const t = Object.values(o.rows).map((v) => num(p, `${o.measure.endsWith("£") ? "£" : ""}${v.split(" ")[j]}`));
        is(
          `4 must: ${what}: the numbers at step ${j} are alike too, at ${p.w}`,
          !t[0] || !t[1] || (t[0].z === t[1].z && t[0].bold === t[1].bold),
          of(p),
        );
      }
      is(
        `4 must: ${what}: two shades and no grey, at ${p.w}`,
        new Set(p.lines.map((q) => q.shade)).size === 2 && !p.lines.some((q) => q.shade === "quiet"),
        of(p),
      );
    }
  }
  // The same with every reading behind the lines, where the second of two used to lead whatever was said.
  const five = (over: Partial<Case>): Case => ({
    title: "The gap in height closed over the winter",
    measure: "Height, cm",
    rowIs: "group",
    across: "Week",
    steps: ["1", "2", "3", "4", "5"],
    rows: { Peas: "31 36 40 46 51", Beans: "20 27 34 42 48" },
    readings: true,
    ...over,
  });
  for (const [what, o, want] of [
    ["a gap that closed", five({}), "Peas"],
    [
      "rose as much in the one without",
      five({
        title: "Takings rose as much without a new sign",
        measure: "Takings, £",
        rows: { Marlow: "410 422 431 440 446", Esk: "402 409 419 431 440" },
      }),
      "Marlow",
    ],
    [
      "two that slowed",
      five({
        title: "Two clocks lost time all winter",
        measure: "Minutes slow",
        rowIs: "clock",
        rows: { Tower: "11 13 14 16 19", Station: "8 9 12 15 17" },
      }),
      "Tower",
    ],
    [
      "both read more",
      five({
        title: "Everybody read more by the winter",
        measure: "Books read",
        rowIs: "class",
        rows: { "Class A": "14 15 17 18 21", "Class B": "12 14 15 18 19" },
      }),
      "Class A",
    ],
  ] as [string, Case, string][]) {
    const l = all(await made(o));
    is(
      `4 must: ${what}, over its readings: the same line is dark in both pictures`,
      l.length === 4 && l.every((p) => dark(p, Object.keys(o.rows)).join() === want),
      l.map((p) => dark(p, Object.keys(o.rows)).join()).join(" / "),
    );
    for (const p of l) {
      const n = p.words.filter((q) => Object.keys(o.rows).includes(q.t));
      is(
        `4 must: ${what}, over its readings: both are told alike, at ${p.w}`,
        n.length === 2 && n[0]!.bold === n[1]!.bold && n[0]!.z === n[1]!.z,
        of(p),
      );
    }
  }
  for (const [what, o, want] of [
    ["the title names one", run2({ title: "Beans grew the most over the winter" }), "Beans"],
    ["the answer names one", run2({ strong: ["Beans"] }), "Beans"],
    ["the note is about one, and nothing else is", run2({ note: ["Cut back by frost", "Beans", "Dec"] }), "Beans"],
    ["the title names both", run2({ title: "Beans grew more than peas did" }), "Beans"],
  ] as [string, Case, string][]) {
    const l = all(await made(o));
    for (const p of l)
      is(
        `4 must not: ${what}: ${want} is dark in both pictures, at ${p.w}`,
        dark(p, Object.keys(o.rows)).join() === want,
        `${dark(p, Object.keys(o.rows))} ${of(p)}`,
      );
  }

  for (const [what, o, want] of [
    [
      "the note is about the other",
      run2({
        title: "Beans grew three times as tall",
        note: ["Peas were cut back by frost", "Peas", "Dec"],
        rows: { Peas: "31 36 40 46 51 55 62", Beans: "20 27 34 42 48 54 60" },
      }),
      "Beans",
    ],
    [
      "the answer names both of them",
      run2({
        title: "Day trips sold best in the spring",
        measure: "Tickets",
        rowIs: "ticket",
        rows: { "Season tickets": "91 80 74 66 60 58 57", "Day trips": "12 15 20 28 39 52 71" },
        strong: ["Season tickets", "Day trips"],
        note: ["Price went up", "Season tickets", "Dec"],
      }),
      "Day trips",
    ],
    [
      "the title names both, the note's one second",
      run2({
        title: "Scones took over from flapjacks",
        measure: "Sold",
        rowIs: "cake",
        rows: { Flapjacks: "60 58 55 51 50 48 44", Scones: "61 64 65 68 70 77 86" },
        note: ["Oats ran out", "Flapjacks", "Dec"],
      }),
      "Scones",
    ],
    [
      "the note is on the last step",
      run2({
        title: "Bikes took over from boats in the spring",
        measure: "Hires",
        rowIs: "thing",
        rows: { Boats: "44 40 31 12 9 14 22", Bikes: "21 24 28 30 34 41 55" },
        note: ["Two boats were being mended", "Boats", "Mar"],
      }),
      "Bikes",
    ],
  ] as [string, Case, string][])
    for (const p of all(await made(o)))
      is(
        `5 must: ${what}: the title's line leads, at ${p.w}`,
        dark(p, Object.keys(o.rows)).join() === want,
        `${dark(p, Object.keys(o.rows))} ${of(p)}`,
      );

  /* ---------------- 6. a gap only where the other steps join ---------------- */
  for (const [what, steps, axis] of [
    ["one school year in five", ["1996/97", "2001/02", "2006/07", "2011/12"], "School year"],
    ["every other school year", ["2015/16", "2017/18", "2019/20"], "Tax year"],
    ["one survey a decade and the last", ["1981–82", "1991–92", "2001–02", "2009–10"], "Season"],
    ["decades typed two ways", ["1840-1850", "1851-1860", "1860-1870", "1871-1880"], "Years"],
    ["August between terms", ["Sept–Dec", "Jan–Mar", "Apr–Jul", "Sept–Dec"].map((s, i) => `${s} ${i ? (i === 3 ? 2022 : 2022) : 2021}`), "Term"],
    ["a summer term that ended in July", ["17 Apr–26 May 2023", "5 June–21 Jul 2023", "4 Sept–20 Oct 2023"], "Half term"],
    ["a week off between half terms", ["4 Sept–20 Oct", "30 Oct–15 Dec"], "Half term"],
    [
      "two half terms and Christmas",
      ["5 Sept 2022–21 Oct 2022", "31 Oct 2022–16 Dec 2022", "3 Jan 2023–10 Feb 2023", "20 Feb 2023–31 Mar 2023"],
      "Half term",
    ],
    ["ages chosen apart", ["8–9", "12–13", "16–17"], "Age"],
    ["ages that mostly join", ["18–24", "25–34", "45–54", "55–64"], "Age"],
    ["fortnights a month apart", ["Weeks 2–3", "Weeks 6–7", "Weeks 10–11"], "Weeks"],
  ] as [string, string[], string][])
    is(`6 must: ${what}: nothing is missing`, holes(steps, axis).list.length === 0, JSON.stringify(holes(steps, axis)));
  for (const [what, steps, axis, from, to] of [
    ["decades", ["1970s", "1980s", "2000s"], "Decade", "the 1980s", "the 2000s"],
    ["quarters", ["Q1", "Q2", "Q4"], "Quarter", "Q2", "Q4"],
    ["quarters of two years", ["Q3 2021", "Q4 2021", "Q1 2022", "Q3 2022"], "Quarter", "Q1 2022", "Q3 2022"],
    ["quarters, the year first", ["2021 Q3", "2021 Q4", "2022 Q2", "2022 Q3"], "Quarter", "2021 Q4", "2022 Q2"],
  ] as [string, string[], string, string, string][]) {
    const l = holes(steps, axis).list;
    is(`6 must: ${what}: the missing one is said`, l.length === 1 && l[0]!.from === from && l[0]!.to === to, JSON.stringify(l));
  }
  for (const [what, steps, axis, n] of [
    ["a school year that really is missing", ["2016/17", "2017/18", "2019/20", "2020/21"], "School year", 1],
    ["one that joins and one that doesn't", ["2016/17", "2017/18", "2019/20"], "School year", 1],
    ["a tax year missing", ["2018/19", "2019/20", "2021/22", "2022/23", "2023/24"], "Tax year", 1],
    ["years of a register", ["1700–24", "1725–49", "1765–89", "1790–1814"], "Years", 1],
    ["weeks", ["Weeks 1–4", "Weeks 5–8", "Weeks 13–16"], "Weeks", 1],
    ["a quarter written as months", ["Jan–Mar", "Apr–Jun", "Oct–Dec"], "Months", 1],
    ["weeks of the calendar", ["6–10 May", "13–17 May", "3–7 June", "10–14 June"], "Week", 1],
    ["all joined, quarters", ["Q1", "Q2", "Q3", "Q4"], "Quarter", 0],
    ["all joined, decades", ["1970s", "1980s", "1990s"], "Decade", 0],
    ["wars and the time between", ["1914–18", "1919–38", "1939–45"], "Years", 0],
    ["working weeks", ["3–7 June", "10–14 June", "17–21 June"], "Week", 0],
  ] as [string, string[], string, number][])
    is(`6 must not: ${what}: ${n} missing, as before`, holes(steps, axis).list.length === n, JSON.stringify(holes(steps, axis)));
  // In the picture a time nobody recorded is a break in the line: no dashes, no sentence (ASKED.md, rule 2).
  for (const [what, o, gap] of [
    [
      "one survey in five years",
      {
        title: "More homes had a second car",
        measure: "Homes with two cars",
        across: "Year",
        steps: ["1996/97", "2001/02", "2006/07", "2011/12"],
        rows: { Homes: "21 26 30 33" },
      },
      false,
    ],
    [
      "August",
      {
        title: "Library loans rose every term",
        measure: "Loans",
        across: "Term",
        steps: ["Sep–Dec 2021", "Jan–Mar 2022", "Apr–Jul 2022", "Sep–Dec 2022"],
        rows: { Loans: "210 240 255 290" },
      },
      false,
    ],
    [
      "decades",
      {
        title: "Allotments came back after 2000",
        measure: "Plots let",
        across: "Decade",
        steps: ["1960s", "1970s", "1980s", "2000s"],
        rows: { Plots: "88 71 60 93" },
      },
      true,
    ],
    [
      "quarters",
      { title: "Repairs fell through the year", measure: "Repairs", across: "Quarter", steps: ["Q1", "Q2", "Q4"], rows: { Repairs: "64 52 31" } },
      true,
    ],
    [
      "a school year",
      {
        title: "Trips came back slowly",
        measure: "School trips",
        across: "School year",
        steps: ["2016/17", "2017/18", "2019/20", "2020/21"],
        rows: { Trips: "18 20 11 14" },
      },
      true,
    ],
  ] as [string, Case, boolean][])
    for (const p of all(await made(o))) {
      const t = p.said.join(" ");
      is(
        `6 must: ${what}: ${gap ? "the line breaks, with no dashes and no words" : "the line runs on"}, at ${p.w}`,
        !/No figures between|is dashed/.test(t) && !p.lines.some((l) => l.dashed) && broken(p) === gap,
        `${t} ${of(p)}`,
      );
    }

  /** Whether some two neighbouring steps have no line between them. */
  function broken(p: Pic): boolean {
    const x = [...new Set(p.dots.flatMap((d) => d.at.map((q) => q[0])))].sort((a, b) => a - b),
      runs = p.lines.flatMap((l) => l.runs);
    return x.slice(1).some((b, i) => !runs.some((r) => Math.min(...r) < b - 1 && Math.max(...r) > x[i]! + 1));
  }

  /* ---------------- 7. the step the title names ---------------- */
  const lone = (title: string, measure: string, across: string, steps: string, values: string, over: Partial<Case> = {}): Case => ({
    title,
    measure,
    across,
    steps: steps.split("|"),
    rows: { [measure.replace(/,.*/, "")]: values },
    ...over,
  });
  const HOURS = "09:00|10:00|11:00|12:00|13:00|14:00";
  for (const [what, o, k] of [
    ["at pH 6", lone("Bread mould grew most at pH 6", "Mould cover, cm²", "pH", "4|5|6|7|8", "3 8 14 9 5"), 2],
    ["at a pH of 5", lone("Catalase made foam at a pH of 5", "Foam height, mm", "pH", "3|4|5|6|7", "4 11 26 31 40"), 2],
    ["at k = 3", lone("The model fitted well enough at k = 3", "Error", "k", "1|2|3|4|5", "40 22 9 8 7"), 2],
    ["at noon", lone("The car park was full at noon", "Cars", "Time", HOURS, "21 40 66 80 78 71"), 3],
    ["at midnight", lone("The street was still loud at midnight", "Noise, dB", "Time", "21:00|22:00|23:00|00:00|01:00", "66 64 63 61 48"), 3],
    [
      "the first kilometre",
      lone("The first kilometre cost me nothing", "Pulse, beats a minute", "Split", "km1|km2|km3|km4|km5", "131 142 150 157 163"),
      0,
    ],
    ["the third lap", lone("My knee went on the third lap", "Lap time, s", "Lap", "1|2|3|4|5", "71 72 90 84 80"), 2],
    ["ages 20 to 29", lone("Donors aged 20 to 29 gave plenty", "Donations", "Age", "10–19|20–29|30–39|40–49", "14 52 41 30"), 1],
  ] as [string, Case, number][])
    for (const p of all(await made(o)))
      is(`7 must: ${what}: that step is the one marked, at ${p.w}`, pickedAt(p) === String(k), `${pickedAt(p)} ${of(p)}`);
  for (const [what, o, k] of [
    [
      "a number that is no step of a scale called pH",
      lone("Mould covered 50 cm² of bread by pH 7", "Mould cover, cm²", "pH", "4|5|6|7", "90 70 60 50"),
      "3",
    ],
    [
      "what it started from",
      lone("Pulse rose from the first kilometre on", "Pulse, beats a minute", "Split", "km1|km2|km3|km4|km5", "131 142 150 157 163"),
      "0,4",
    ],
    ["a word that only looks like the axis", lone("Kites flew higher all afternoon", "Height, m", "k", "1|2|3|4", "11 14 19 25"), "0,3"],
    ["for the first time", lone("Bees came back for the first time", "Bees", "Year", "2019|2020|2021|2022", "2 5 9 16"), "0,3"],
    ["after midnight", lone("The street went quiet after midnight", "Noise, dB", "Time", "22:00|23:00|00:00|01:00|02:00", "64 63 61 48 39"), "0,4"],
    ["a week named in full, as before", lone("The seedlings caught up in week 3", "Height, mm", "Week", "1|2|3|4", "4 9 21 24"), "2"],
  ] as [string, Case, string][])
    for (const p of all(await made(o))) is(`7 must not: ${what}, at ${p.w}`, pickedAt(p) === k, `${pickedAt(p)} ${of(p)}`);

  /* ---------------- 8. a superlative on a line of its own ---------------- */
  const LAPS = "1|2|3|4|5|6";
  /** Both ends are told in one size and one weight, or not told, and no point is larger than its neighbours. */
  const calm = (p: Pic, a: string, b: string) => {
    const [m, n] = [num(p, a), num(p, b)];
    return (
      pickedAt(p) === "" &&
      !p.words.some((q) => q.large && !q.scale && q.t !== p.title) &&
      ((!m && !n) || (!!m && !!n && m.z === n.z && m.bold === n.bold))
    );
  };
  for (const [what, o, k] of [
    ["the fastest of a time", lone("My fastest lap beat the school record", "Lap time, s", "Lap", LAPS, "74 71 68 70 73 75"), 2],
    ["the slowest of a time", lone("The slowest lap came as the rain fell", "Lap time, s", "Lap", LAPS, "74 71 79 70 73 72"), 2],
    ["the fastest of a speed", lone("The fastest run was with the wind", "Speed, m/s", "Run", LAPS, "4 6 9 7 5 5.5"), 2],
    ["the lowest", lone("Pond oxygen was lowest under the ice", "Oxygen, mg/l", "Week", LAPS, "9 7 5 3 6 8"), 3],
    ["a peak", lone("Sneezing peaked with the grass pollen", "Sneezes", "Week", LAPS, "3 8 21 14 9 5"), 2],
    ["the busiest", lone("The busiest night had live music", "Customers", "Night", LAPS, "31 40 38 77 52 45"), 3],
    ["the hottest", lone("The compost was hottest once it was turned", "Temperature, °C", "Day", LAPS, "18 31 44 61 50 39"), 3],
  ] as [string, Case, number][])
    for (const p of all(await made(o)))
      is(`8 must: ${what}: its own point is marked, at ${p.w}`, pickedAt(p) === String(k), `${pickedAt(p)} ${of(p)}`);
  for (const [what, o, a, b] of [
    ["best", lone("My best lap was not on race day", "Lap time, s", "Lap", LAPS, "74 71 68 70 73 75"), "74 s", "75 s"],
    ["grew fastest", lone("The bean grew fastest in full sun", "Height, cm", "Week", LAPS, "2 5 11 21 26 28"), "2 cm", "28 cm"],
    ["the highest twice", lone("Sales were highest on market days", "Sales", "Day", LAPS, "30 41 62 40 62 35"), "30", "35"],
    ["the hottest day, of sales", lone("Ices sold out on the hottest day", "Ices sold", "Day", LAPS, "30 41 62 40 55 35"), "30", "35"],
    ["one it was not", lone("Not the quietest week for the neighbours", "Noise, dB", "Week", LAPS, "61 64 58 66 63 60"), "61 dB", "60 dB"],
  ] as [string, Case, string, string][])
    for (const p of all(await made(o)))
      is(`8 must: ${what} settles no point: nothing is marked and both ends are alike, at ${p.w}`, calm(p, a, b), `${pickedAt(p)} ${of(p)}`);
  for (const [what, o, k] of [
    ["no superlative", lone("Visits swung with the weather", "Visits", "Week", LAPS, "31 44 28 50 36 41"), "5"],
    ["a superlative and its step", lone("Pond oxygen was lowest in week 4", "Oxygen, mg/l", "Week", LAPS, "9 7 5 3 6 8"), "3"],
    ["at least", lone("The kettle lost heat for at least an hour", "Temperature, °C", "Reading", LAPS, "95 81 70 62 55 50"), "0,5"],
    ["most of them", lone("Most seeds had sprouted by the end", "Seeds up", "Day", LAPS, "0 2 9 15 18 19"), "0,5"],
    ["after its peak", lone("Sneezing fell away after its peak", "Sneezes", "Week", LAPS, "3 8 21 14 9 5"), "5"],
    ["words that end the same", lone("Interest in the forest walk grew", "Walkers", "Week", LAPS, "3 8 11 14 19 25"), "0,5"],
  ] as [string, Case, string][])
    for (const p of all(await made(o))) is(`8 must not: ${what}, at ${p.w}`, pickedAt(p) === k, `${pickedAt(p)} ${of(p)}`);

  /* ---------------- 12. two numbers at the start that would touch ---------------- */
  const starts = (rows: Record<string, string>, over: Partial<Case> = {}): Case => ({
    title: `${Object.keys(rows)[1]} dropped further`,
    measure: "Score",
    rowIs: "group",
    across: "Round",
    steps: ["1", "2", "3", "4"],
    rows,
    strong: [Object.keys(rows)[1]!],
    ...over,
  });
  const first3 = (o: Case) => Object.values(o.rows).map((v) => v.split(" ")[0]!),
    upper = (p: Pic, o: Case): boolean | null => {
      const [a, b] = first3(o),
        [m, n] = [num(p, a!), num(p, b!)];
      return !m && !n ? null : !!m && !!n && Number(a) > Number(b) === m.y < n.y && Math.abs(m.y - n.y) > 6;
    };
  for (const [what, o] of [
    ["the other line a little higher", starts({ Larch: "91.2 83.5 76.9 71", Pine: "90.8 74.1 61.3 51.2" })],
    ["the other line a little lower", starts({ Larch: "60 58 57 55", Pine: "61 50 41 30" })],
    ["counts", starts({ Morning: "412 400 391 380", Evening: "418 350 290 240" }, { measure: "Calls" })],
    ["shares", starts({ Rural: "72 70 69 66", Urban: "73 64 52 41" }, { measure: "On time, %" })],
    ["both rising", starts({ Clay: "11 14 16 18", Loam: "10.5 21 33 44" }, { title: "Loam grew more", measure: "Height, cm" })],
  ] as [string, Case][])
    for (const p of all(await made(o))) is(`12 must: ${what}: the higher stands above, or neither is told, at ${p.w}`, upper(p, o) !== false, of(p));
  // On a phone the steeper line runs through the only place for the lower number, so neither is printed there.
  for (const p of all(await made(starts({ Larch: "91.2 83.5 76.9 71", Pine: "90.8 74.1 61.3 51.2" }))))
    if (p.w > 500)
      is(
        `12 must: where there is room, both are told, at ${p.w}`,
        upper(p, starts({ Larch: "91.2 83.5 76.9 71", Pine: "90.8 74.1 61.3 51.2" })) === true,
        of(p),
      );
  for (const [what, o, n] of [
    ["far apart", starts({ Larch: "91 83 76 71", Pine: "60 45 32 21" }), 2],
    ["the same number, told once", starts({ Larch: "90 83 76 71", Pine: "90 74 61 51" }), 1],
    ["a line on its own", starts({ Pine: "90 74 61 51" }, { title: "Pine dropped all the way", strong: [] }), 1],
    ["the two of them cross later", starts({ Larch: "40 45 52 60", Pine: "88 70 51 33" }), 2],
  ] as [string, Case, number][])
    for (const p of all(await made(o)))
      is(
        `12 must not: ${what}: ${n} still told at the start, at ${p.w}`,
        new Set(first3(o)).size === Object.keys(o.rows).length
          ? first3(o).filter((t) => num(p, t)).length >= Math.min(n, p.w > 500 ? n : 1)
          : p.words.filter((q) => !q.scale && q.t.startsWith(first3(o)[0]!)).length === 1,
        of(p),
      );

  /* ---------------- 11. a date is read back as finely as it was typed ---------------- */
  for (const [what, says, want] of [
    ["a year among days", ["1836", "4 May 1851", "1902"], ["1836", "4 May 1851", "1902"]],
    ["a month among days", ["March 2024", "22 April 2024", "June 2024"], ["March 2024", "22 Apr 2024", "June 2024"]],
    ["a short month", ["Sept 1911", "3 Oct 1911", "Dec 1912"], ["Sept 1911", "3 Oct 1911", "Dec 1912"]],
    ["a year, a month and a day", ["1790", "Aug 1801", "12 Aug 1804"], ["1790", "Aug 1801", "12 Aug 1804"]],
    ["the first of a month typed so", ["1 March 2024", "22 April 2024", "1 June 2024"], ["1 Mar 2024", "22 Apr 2024", "1 June 2024"]],
    ["all of them years", ["1836", "1851", "1902"], ["1836", "1851", "1902"]],
    ["all of them months", ["March 2024", "April 2024", "June 2024"], ["Mar 2024", "Apr 2024", "June 2024"]],
    ["days typed as numbers", ["01/03/2024", "22/04/2024", "01/06/2024"], ["1 Mar 2024", "22 Apr 2024", "1 June 2024"]],
  ] as [string, string[], string[]][]) {
    const at = (t: string) =>
        Date.parse(
          `${/^\d{4}$/.test(t) ? `1 Jan ${t}` : /^\d\d\//.test(t) ? t.split("/").reverse().join("-") : /^\d/.test(t) ? t : `1 ${t.replace("Sept ", "Sep ")}`} UTC`.replace(
            /^(\d{4}-\d\d-\d\d) UTC$/,
            "$1",
          ),
        ) / 864e5,
      col = { name: "When", type: "date" as const, v: says.map(at), say: says };
    is(
      `11 ${says.some((t) => !/^\d{1,2}[ /]/.test(t)) && says.some((t) => /^\d{1,2} /.test(t)) ? "must" : "must not"}: ${what}`,
      says.every((_, i) => cell(col, i) === want[i]),
      says.map((_, i) => cell(col, i)).join(" | "),
    );
  }

  /* ---------------- 9. steps that are each so many times the last ---------------- */
  const apart1 = (p: Pic) => {
    const x = [...new Set(dots(p).map((q) => Math.round(q[0])))].sort((a, b) => a - b),
      d = x.slice(1).map((v, i) => v - x[i]!);
    return { n: x.length, even: d.length > 0 && Math.max(...d) - Math.min(...d) <= 2 };
  };
  for (const [what, o, says] of [
    [
      "tens from nothing",
      lone("More feed grew more algae", "Algae, mg", "Feed, mg/l", "0|1|10|100", "2 5 9 17"),
      /each step after 1 is 10 times the last/,
    ],
    [
      "tens from a tenth, and nothing",
      lone("Copper slowed the water fleas", "Heartbeats a minute", "Copper, mg/l", "0|0.1|1|10", "240 221 180 96"),
      /each step after 0\.1 is 10 times the last/,
    ],
    [
      "doubles from nothing",
      lone("More salt meant fewer seeds up", "Seeds up", "Salt, g/l", "0|1|2|4|8|16|32", "20 20 19 16 11 5 1"),
      /each step after 1 doubles/,
    ],
    [
      "fives from nothing",
      lone("Longer soaking softened the beans", "Force, N", "Soak, ml", "0|2|10|50|250", "40 36 28 19 12"),
      /each step after 2 is 5 times the last/,
    ],
    ["doubles", lone("The code slowed as the list grew", "Run time, ms", "Rows", "1|2|4|8|16|32", "3 4 6 9 16 30"), /each step doubles/],
  ] as [string, Case, RegExp][])
    for (const p of all(await made(o))) {
      is(`9 must: ${what}: the steps stand evenly apart, at ${p.w}`, apart1(p).even && apart1(p).n === o.steps.length, of(p));
      is(
        `9 must: ${what}: every step has its name, at ${p.w}`,
        o.steps.every((t) => p.words.some((q) => q.scale && q.t === t)),
        of(p),
      );
      is(`9 must: ${what}: the page says so, at ${p.w}`, says.test(p.said.join(" ")), `${p.said.join(" ")} ${of(p)}`);
    }
  for (const [what, o] of [
    ["uneven days", lone("The mortar got harder", "Strength, MPa", "Days", "1|3|7|14|28", "4 9 15 20 24")],
    ["1, 2, 4 and 8 have room as they are", lone("The dough rose for hours", "Height, cm", "Hours", "1|2|4|8", "4 6 9 11")],
    ["nothing, then 1, 2 and 4", lone("More yeast made more froth", "Froth, cm", "Yeast, g", "0|1|2|4", "0 3 5 9")],
    ["close steps that go up by adding", lone("Loans fell as fines rose", "Loans", "Fine, p", "0|5|10|100", "90 80 74 31")],
    ["years", lone("The village shrank", "People", "Year", "1801|1811|1851|1901", "410 400 340 220")],
  ] as [string, Case][])
    for (const p of all(await made(o)))
      is(
        `9 must not: ${what}: the steps stay where their numbers put them, at ${p.w}`,
        !apart1(p).even && !/Along the bottom/.test(p.said.join(" ")),
        of(p),
      );
});
