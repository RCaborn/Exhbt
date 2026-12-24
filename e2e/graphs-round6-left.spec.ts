import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { is as check } from "./graphs";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { layout, type Checked } from "../components/graphs/draw";
import { countWords, figure } from "../components/graphs/draw/figure";
import { fill, guess } from "../components/graphs/draw/text";
import { readLook } from "../components/graphs/draw/look";
import { join } from "node:path";

/**
 * Six things that were left, each held to what a reader sees: the finished title, the words on the picture, and the lines round it.
 * Every project here is made up for this file. Each rule has cases that must change and cases that must not.
 */
test("a worked-out number stands on the picture, a doubt is said once, and marks go by their shape", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 700));
  const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any;
  const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };
  const answer = (a: any) => ({
    kind: "dots",
    rowIs: "",
    rowsAre: "",
    across: [],
    acrossName: "",
    strong: [],
    limit: { value: "", name: "", on: "" },
    note: { text: "", on: "", at: "" },
    tested: "",
    file: none,
    ...a,
  });
  const graph = async (files: any[], a: any) => {
    const { paper } = await planOf(files);
    return graphOf(paper.m, paper, answer(a));
  };

  /* ---- what is on a picture ---- */
  const SIZES = [340, 720] as const;
  const clean = (t: string) =>
    t
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&rsquo;/g, "\u2019")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  type Word = { text: string; x: number; y: number; w: number; h: number; size: number; scale: boolean; quiet: boolean };
  /** Every word drawn, with the room it takes. */
  function words(g: Checked, w: number, o: any = {}): Word[] {
    const m = guess(readLook().wide),
      l = layout(g, w, o),
      get = (s: string, n: string) => new RegExp(`\\s${n}="([^"]*)"`).exec(s)?.[1] ?? "";
    return [...l.svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].map((q) => {
      const a = q[1]!,
        c = get(a, "class"),
        text = clean(q[2]!),
        size = Number(get(a, "font-size")),
        wide = m(text, size, /gx-f\b/.test(c) ? "f" : /gx-b\b/.test(c) ? "b" : "r"),
        x = Number(get(a, "x")),
        to = get(a, "text-anchor");
      return {
        text,
        size,
        w: wide,
        h: size * 0.74,
        x: to === "end" ? x - wide : to === "middle" ? x - wide / 2 : x,
        y: Number(get(a, "y")) - size * 0.74,
        scale: /gx-tk/.test(c),
        quiet: /gx-mute/.test(c),
      };
    });
  }
  const seen = (g: Checked, w: number, o: any = {}) =>
    words(g, w, o)
      .filter((q) => !q.scale)
      .map((q) => q.text)
      .join(" | ");
  const title = (g?: Checked) => (g ? fill(g.recipe.title, g.recipe) : "");
  /** Words that lie on each other or run past an edge. */
  const clash = (g: Checked, w: number): string[] => {
    const l = words(g, w),
      h = layout(g, w).height;
    return [
      ...l.flatMap((a, i) =>
        l
          .slice(i + 1)
          .flatMap((b) => (a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1 ? [`${a.text} on ${b.text}`] : [])),
      ),
      ...l.flatMap((a) => (a.x < -1.5 || a.x + a.w > w + 1.5 || a.y < -1.5 || a.y + a.h > h + 1.5 ? [`${a.text} runs out`] : [])),
    ];
  };
  const both = (what: string, good: (w: number) => boolean, got: (w: number) => unknown) => {
    for (const w of SIZES) is(`${what}, ${w} wide`, good(w), got(w));
  };
  /** The parts of a figure that are words round the picture: over it, under it, and behind the press. */
  const part = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => clean(m[1]!)).filter(Boolean);
  function page(g: Checked, o: any = {}) {
    const { html, drawings } = figure(g, SIZES, o),
      last = drawings[SIZES.length - 1]!,
      minis = drawings.slice(SIZES.length).filter((_, k) => k % 2 === 1);
    const over = part(html, /<p class="gx-each">([\s\S]*?)<\/p>/g).join(" "),
      under = part(html, /<figcaption[^>]*>([\s\S]*?)<details/g).join(" "),
      press = part(html, /<li>([\s\S]*?)<\/li>/g),
      tested = part(html, /<p data-tested>([\s\S]*?)<\/p>/g).join(" ");
    const head = clean(/<h3[\s\S]*?<\/h3>/.exec(html)?.[0] ?? ""),
      count = countWords(`${head} ${over} ${under} ${[last, ...minis].map((d) => d.svg).join(" ")} How the data was read`);
    return { html, head, over, under, tested, press, count, told: clean(/aria-label="([^"]*)"/.exec(html)?.[1] ?? ""), drawings };
  }

  /* ---- a recipe by hand, for a drawing on its own ---- */
  const rec = (over: any) => ({
    v: 1,
    table: "T1",
    names: { row: "thing" },
    title: "",
    minis: [],
    facts: [],
    stated: [],
    from: { kind: "csv", file: "made.csv" },
    origin: "ai",
    misses: [],
    ...over,
  });
  const lev = (name: string, levels: string[], v: number[] = levels.map((_, i) => i)) => ({ name, type: "group", levels, v });
  const num = (name: string, v: (number | null)[], more: any = {}) => ({ name, type: "number", dp: 0, v, ...more });
  const made = (recipe: any, ...cols: any[]): Checked =>
    ({
      recipe: rec({ ...recipe, names: { row: "thing", ...Object.fromEntries(cols.map((c) => [c.name, c.name])), ...recipe.names } }),
      data: { rows: cols[0].v.length, cols },
    }) as any;

  /* ---- small projects, typed as a student types them ---- */
  type Case = {
    title: string;
    measure: string;
    rowIs?: string;
    rowsAre?: string;
    strong?: string[];
    note?: [string, string, string];
    tested?: string;
    more?: string;
  };
  const rest = (o: Case) => ({
    title: o.title,
    measure: o.measure,
    rowIs: o.rowIs ?? "place",
    rowsAre: o.rowsAre ?? `${o.rowIs ?? "place"}s`,
    strong: o.strong ?? [],
    tested: o.tested ?? "",
    ...(o.note ? { note: { text: o.note[0], on: o.note[1], at: o.note[2] } } : {}),
  });
  const doc = (o: Case, table: string) =>
    file(
      "report.md",
      `# What I found\n\n${o.more ?? "I took every number myself and checked each one twice."}\n\n${table}\n\n${o.title}.${o.note ? ` ${o.note[0]}.` : ""}${o.tested ? ` ${o.tested}.` : ""}\n`,
    );
  const plain = (d: Awaited<ReturnType<typeof graph>>, what: string): Checked => {
    if (!d.plain) throw new Error(`no graph: ${what} ${JSON.stringify({ ...d, plain: undefined, every: undefined }).slice(0, 700)}`);
    return d.plain;
  };
  /** Lines: a table with the steps down it and a column for each line. */
  async function lines(o: Case & { across: string; steps: string[]; rows: Record<string, string> }): Promise<Checked> {
    const rows = Object.entries(o.rows).map(([name, v]) => ({ name, values: v.split(" ").map((x) => (x === "-" ? "" : x)) })),
      one = rows.length < 2,
      d = await graph(
        [
          doc(
            o,
            `| ${o.across} | ${rows.map((r) => (one ? o.measure : r.name)).join(" | ")} |\n|${"---|".repeat(rows.length + 1)}\n${o.steps.map((t, j) => `| ${t} | ${rows.map((r) => r.values[j]).join(" | ")} |`).join("\n")}\n\nThe table gives ${o.measure} by ${o.across}, for each ${o.rowIs ?? "place"}.`,
          ),
        ],
        { kind: "lines", across: o.steps, acrossName: o.across, rows, ...rest(o) },
      );
    return plain(d, o.title);
  }
  /** One number a row, or two. */
  async function table(o: Case & { across?: [string, string]; rows: Record<string, string> }): Promise<Checked> {
    const rows = Object.entries(o.rows).map(([name, v]) => ({ name, values: v.split(" ").map((x) => (x === "-" ? "" : x)) })),
      heads = o.across ?? [o.measure],
      is1 = o.rowIs ?? "place",
      d = await graph(
        [
          doc(
            o,
            `| ${is1.charAt(0).toUpperCase()}${is1.slice(1)} | ${heads.join(" | ")} |\n|${"---|".repeat(heads.length + 1)}\n${rows.map((r) => `| ${r.name} | ${r.values.join(" | ")} |`).join("\n")}\n\nThe table gives ${o.measure} for each ${is1}.`,
          ),
        ],
        { kind: o.across ? "pairs" : "dots", across: o.across ?? [], rows, ...rest(o) },
      );
    return plain(d, o.title);
  }
  /** So many readings round a middle, spread evenly, whose average is the middle to the last figure. */
  const round = (mid: number, spread: number, n: number, dp = 1) =>
    Array.from({ length: n }, (_, i) => {
      const k = ((i * 7) % n) - (n - 1) / 2;
      return (mid + (k / ((n - 1) / 2)) * spread).toFixed(dp);
    });
  /** Every reading in a file of its own, and the averages typed in the write-up. */
  async function readings(o: Case & { heading: string; groups: Record<string, string[]>; averages: Record<string, string>; pairs?: boolean }) {
    const by = o.rowIs ?? "group",
      list = Object.entries(o.groups).flatMap(([g, v]) => v.map((x) => [g, x] as const)),
      csv = `no,${by},${o.heading}\n${list.map(([g, x], i) => `${i + 1},${g},${x}`).join("\n")}\n`;
    return graph(
      [
        doc(
          o,
          `| ${by.charAt(0).toUpperCase()}${by.slice(1)} | ${o.measure} |\n|---|---|\n${Object.entries(o.averages)
            .map(([g, v]) => `| ${g} | ${v} |`)
            .join("\n")}`,
        ),
        file("readings.csv", csv),
      ],
      { kind: "dots", rows: Object.entries(o.averages).map(([name, v]) => ({ name, values: [v] })), ...rest(o) },
    );
  }

  /* ================ 1. a number the title works out stands on the picture ================ */
  const DAYS = ["0", "1", "2", "4", "6", "7"];
  {
    /** The words a picture has for it, once and nowhere on anything else. */
    const says = (what: string, g: Checked, t: string) => {
      both(
        `1 must: ${what}: ${t}`,
        (w) =>
          seen(g, w)
            .split(" | ")
            .filter((q) => q === t).length === 1,
        (w) => `${title(g)} || ${seen(g, w)}`,
      );
      both(
        `1 must: ${what}: on top of nothing`,
        (w) => !clash(g, w).length,
        (w) => clash(g, w),
      );
      both(
        `1 must: ${what}: small`,
        (w) => {
          const l = words(g, w),
            q = l.find((v) => v.text === t);
          return !q || q.size <= 15;
        },
        (w) => seen(g, w),
      );
      const p = page(g);
      is(`1 must: ${what}: at most forty words`, p.count <= 40, `${p.count}: ${p.head} | ${p.over} | ${p.under}`);
    };
    const not = (what: string, g: Checked, re: RegExp) =>
        both(
          `1 must not: ${what}`,
          (w) =>
            !seen(g, w)
              .split(" | ")
              .some((q) => re.test(q)),
          (w) => `${title(g)} || ${seen(g, w)}`,
        ),
      WORKED = /\d(?:%| per cent)? (?:less|more|fewer)\b|\d(?:%| per cent) of \D?\d|\btimes \D?\d/;
    /** The number stands nearest the second of the two, never the first. */
    const beside = (what: string, g: Checked, t: string, second: string, first: string) =>
      both(
        `1 must: ${what}: it stands by ${second}`,
        (w) => {
          const l = words(g, w),
            q = l.find((v) => v.text === t),
            at = (n: string) =>
              l
                .filter((v) => !v.scale && v.text.startsWith(n))
                .map((v) => Math.hypot(Math.max(0, v.x - q!.x - q!.w, q!.x - v.x - v.w), Math.max(0, v.y - q!.y - q!.h, q!.y - v.y - v.h))),
            a = q ? Math.min(...at(second)) : Infinity,
            b = q ? Math.min(Infinity, ...at(first)) : 0;
          return a < 45 && a < b;
        },
        (w) =>
          words(g, w)
            .map((v) => `${v.text} ${Math.round(v.x)},${Math.round(v.y)}`)
            .join(" | "),
      );

    const butt = { measure: "Water in the butt, cm", across: "Day", steps: DAYS, rowIs: "butt" };
    const fell = await lines({ ...butt, title: "The water butt lost 35% of its water in a dry week", rows: { Butt: "80 77 73 66 57 52" } });
    says("a line that fell", fell, "35% less");
    beside("a line that fell", fell, "35% less", "52", "80");
    const rose = await lines({
      measure: "Height of the beans, cm",
      across: "Week",
      steps: ["1", "2", "3", "4", "5"],
      rowIs: "bean",
      title: "Beans under the lamp grew 140% in a month",
      rows: { Beans: "5.0 7.1 9.2 10.6 12.0" },
    });
    says("a line that rose", rose, "140% more");
    beside("a line that rose", rose, "140% more", "12.0", "5.0");
    const heaps = await lines({
      measure: "Weight of the heap, kg",
      across: "Week",
      steps: ["0", "2", "4", "6"],
      rowIs: "heap",
      title: "The covered heap lost 30% of its weight",
      strong: ["Covered"],
      rows: { Covered: "20.0 18.1 15.8 14.0", Open: "20.0 16.4 13.1 11.0" },
    });
    says("one line of two", heaps, "30% less");
    beside("one line of two", heaps, "30% less", "14.0", "20.0");
    const wheel = await table({
      measure: "Spin energy, J",
      rowIs: "wheel",
      title: "The heavy wheel handed on 82% of its spin",
      across: ["Put in", "Handed on"],
      strong: ["Heavy wheel"],
      rows: { "Heavy wheel": "6.50 5.33", "Light wheel": "4.10 2.62" },
    });
    says("a row's two readings", wheel, "82% of 6.50");
    beside("a row's two readings", wheel, "82% of 6.50", "5.33", "6.50");
    const cloth = await table({
      measure: "Cloth wasted, m",
      rowIs: "blade",
      rowsAre: "blades",
      title: "Blunt blades wasted 24% more cloth",
      strong: ["Blunt"],
      rows: { Sharp: "25.0", Blunt: "31.0" },
    });
    says("two rows", cloth, "24% more");
    beside("two rows", cloth, "24% more", "31.0", "25.0");
    const pipes = await table({
      measure: "Heat lost in an hour, kJ",
      rowIs: "pipe",
      title: "Lagged pipes lost 40 per cent less heat",
      strong: ["Lagged"],
      rows: { Bare: "150", Lagged: "90" },
    });
    says("typed as per cent", pipes, "40 per cent less");
    const knots = await table({
      measure: "Time to tie the knot, s",
      rowIs: "glove",
      title: "Thick gloves slowed the knot by 14 s",
      strong: ["Thick gloves"],
      rows: { "Bare hands": "36", "Thick gloves": "50" },
    });
    says("a change in the measure's own unit", knots, "14 s more");
    beside("a change in the measure's own unit", knots, "14 s more", "50", "36");
    const flow = await table({
      measure: "Water carried, litres a minute",
      rowIs: "pipe",
      title: "The wide pipe carried 2.5 times as much water",
      strong: ["Wide pipe"],
      rows: { "Narrow pipe": "4.0", "Wide pipe": "10.0" },
    });
    says("so many times", flow, "2.5 times 4.0");
    const oven = await table({
      measure: "Gas used, kWh",
      rowIs: "oven",
      title: "The old oven burned 25% more gas",
      strong: ["Old oven"],
      rows: { "Old oven": "50", "New oven": "40" },
    });
    says("the second of the two is the one the title is about, wherever it stands", oven, "25% more");
    beside("the one the title is about", oven, "25% more", "50", "40");
    const three = await table({
      measure: "Rainfall let through, mm",
      rowIs: "cover",
      title: "Felt let through 45% less rain",
      strong: ["Felt"],
      rows: { Bare: "40", Hessian: "31", Felt: "22" },
    });
    says("one row of three says less than which", three, "45% less than 40");

    // Every reading: two averages drawn over their own readings, and two level lines through the days.
    const crews = await readings({
      measure: "Mean crates packed in an hour",
      heading: "crates an hour",
      rowIs: "crew",
      title: "The night crew packed 12% more crates an hour",
      strong: ["Night"],
      groups: { Day: round(50, 9, 24), Night: round(56, 9, 26) },
      averages: { Day: "50.0", Night: "56.0" },
    });
    is("1: the crews have both pictures", !!crews.every && !!crews.plain && crews.every.recipe.form === "marks", {
      misses: crews.misses,
      every: crews.every?.recipe.form,
    });
    if (crews.every) {
      says("two averages", crews.every, "12% more");
      beside("two averages", crews.every, "12% more", "56.0", "50.0");
    }
    if (crews.plain) says("the same two as rows", crews.plain, "12% more");
    const visits = [...round(50, 13, 27, 0), ...round(70, 15, 31, 0)],
      sign = await graph(
        [
          file(
            "report.md",
            `# The new sign\n\nI counted visits to the stall on 58 days. The sign went up on day 28.\n\n| Part of the count | Mean visits a day |\n|---|---|\n| Before the sign (days 1 to 27) | 50.0 |\n| With the sign (days 28 to 58) | 70.0 |\n\nVisits rose 40% once the sign went up.\n`,
          ),
          file("visits.csv", `day,visits\n${visits.map((v, i) => `${i + 1},${v}`).join("\n")}\n`),
        ],
        {
          title: "Visits rose 40% once the sign went up",
          measure: "Mean visits a day",
          rowIs: "part of the count",
          rowsAre: "parts of the count",
          rows: [
            { name: "Before the sign (days 1 to 27)", values: ["50.0"] },
            { name: "With the sign (days 28 to 58)", values: ["70.0"] },
          ],
        },
      );
    is("1: the days are drawn in order, with two level lines", sign.every?.recipe.form === "time", { form: sign.every?.recipe.form, misses: sign.misses });
    if (sign.every) {
      says("two level lines", sign.every, "40% more");
      beside("two level lines", sign.every, "40% more", "70", "50");
    }

    // Two measures over the same weeks are two lines that share their rows: the words stand by the line they are about, once.
    {
      const week = lev("Week", ["1", "2", "3", "4", "5", "6"]),
        old = num("Old boiler", [52, 49, 51, 48, 49, 50], { unit: "kWh" }),
        fresh = num("New boiler", [47, 46, 45, 43, 41, 40], { unit: "kWh" }),
        base = {
          form: "run",
          small: "run",
          x: "Week",
          y: ["Old boiler", "New boiler"],
          title: "The new boiler used 20% less gas than the old one by week six",
        };
      for (const strong of ["New boiler", "Old boiler"]) {
        const g = made({ ...base, strong }, week, old, fresh);
        says(`two measures, ${strong} picked out`, g, "20% less");
        beside(`two measures, ${strong} picked out`, g, "20% less", "New boiler", "Old boiler");
      }
    }
    // The page has room for forty words. This one goes before any other that would be in view without it.
    {
      const say = "we weighed every load twice on two sets of scales and wrote down the lower of each pair before anyone saw the other"
          .split(" ")
          .map((w) => w.replace("two", "both")),
        at = (n: number) =>
          made(
            {
              form: "marks",
              small: "names",
              by: "Load",
              y: ["Coal"],
              strong: "Wet day",
              title: "Wet days took 25% more coal than dry ones",
              tested: n ? `${say.slice(0, n).join(" ")} here` : "",
            },
            lev("Load", ["Dry day", "Wet day"]),
            num("Coal", [40, 50], { unit: "kg" }),
          );
      const all = Array.from({ length: say.length + 1 }, (_, n) => ({ n, g: at(n), p: page(at(n)) })),
        has = (q: (typeof all)[number]) =>
          q.p.drawings.slice(0, SIZES.length).every((d) => clean(d.svg.replace(/<\/text>/g, " | </text>")).includes("25% more")),
        whole = (q: (typeof all)[number]) => !q.n || q.p.tested.endsWith("here.");
      is("1 must: with words to spare the label is there", has(all[0]!), all[0]!.p.count);
      is(
        "1 must not: never over forty words",
        all.every((q) => q.p.count <= 40),
        all.map((q) => q.p.count),
      );
      is(
        "1 must not: where it would push another line out, it goes and the line stays",
        all.some((q) => q.n && !has(q) && whole(q) && q.p.count === 40),
        all.map((q) => `${q.n} ${q.p.count} ${has(q)} ${q.p.tested}`),
      );
      is(
        "1 must not: a line is never lost to it",
        all.every((q) => q.p.tested === page(q.g, { sums: false }).tested),
        all.map((q) => `${q.n} ${q.p.count} ${has(q)} ${whole(q)}`),
      );
    }

    not(
      "the title gives both numbers itself",
      await lines({ ...butt, title: "The water butt fell 35%, from 80 cm to 52 cm", rows: { Butt: "80 77 73 66 57 52" } }),
      WORKED,
    );
    not(
      "two pairs would fit",
      await table({
        measure: "Gas used, kWh",
        rowIs: "kettle",
        title: "Lids cut the gas a kettle used by 25%",
        across: ["No lid", "With a lid"],
        rows: { Copper: "20.0 15.0", Steel: "40.0 30.0" },
      }),
      WORKED,
    );
    not(
      "nothing on the scale is no amount of it",
      await table({
        measure: "Temperature in the shed, °C",
        rowIs: "shed",
        title: "The painted shed was 20% warmer",
        strong: ["Painted"],
        rows: { Bare: "15.0", Painted: "18.0" },
      }),
      WORKED,
    );
    not(
      "the scale is in per cent itself",
      await table({
        measure: "Damp in the wall, %",
        rowIs: "wall",
        title: "The north wall was 20% damper",
        strong: ["North"],
        rows: { South: "15%", North: "18%" },
      }),
      WORKED,
    );
    {
      const g = await lines({
        ...butt,
        title: "The water butt lost 35% of its water in a dry week",
        note: ["35% down after the tap was left on", "Butt", "7"],
        rows: { Butt: "80 77 73 66 57 52" },
      });
      both(
        "1 must not: the note has it already: said once",
        (w) => (seen(g, w).match(/35%/g) ?? []).length === 1,
        (w) => seen(g, w),
      );
    }
    not(
      "a share of people is no share of what is drawn",
      await lines({ ...butt, title: "Only 35% of pupils saw the water butt run low", rows: { Butt: "80 77 73 66 57 52" } }),
      WORKED,
    );
    not(
      "the per cent is what a row is called",
      await table({
        measure: "Time to freeze, minutes",
        rowIs: "mix",
        rowsAre: "mixes",
        title: "The 20% sugar mix froze last",
        strong: ["20% sugar"],
        rows: { "10% sugar": "50", "20% sugar": "60" },
      }),
      WORKED,
    );
    not(
      "no two numbers come to it",
      await lines({ ...butt, title: "The water butt lost 50% of its water in a dry week", rows: { Butt: "80 77 73 66 57 52" } }),
      WORKED,
    );
    not(
      "a rise is never printed as a fall",
      await table({
        measure: "Cloth wasted, m",
        rowIs: "blade",
        rowsAre: "blades",
        title: "Sharp blades wasted 24% more cloth",
        strong: ["Sharp"],
        rows: { Sharp: "25.0", Blunt: "31.0" },
      }),
      WORKED,
    );
    not(
      "a title with no number",
      await table({
        measure: "Cloth wasted, m",
        rowIs: "blade",
        rowsAre: "blades",
        title: "Blunt blades wasted more cloth",
        strong: ["Blunt"],
        rows: { Sharp: "25.0", Blunt: "31.0" },
      }),
      WORKED,
    );
    // A cloud drawn as averages over its readings keeps to the same two rules: left out when told to be, and counted with the words in view.
    {
      const jars = [1, 2, 3, 4].flatMap((k) => Array.from({ length: 6 }, (_, i) => [k, 12 + 8 * k + ((i * 5) % 6)] as const)),
        avg = (k: number) => {
          const v = jars.filter((q) => q[0] === k).map((q) => q[1]);
          return v.reduce((x, y) => x + y, 0) / v.length;
        };
      const g = made(
        {
          form: "cloud",
          x: "Week",
          y: ["Slugs"],
          centre: "mean",
          title: "Slugs in a trap rose 107% in four weeks",
          facts: [1, 2, 3, 4].map((k) => ({ id: `F${k}`, kind: "mean", cols: ["Slugs"], where: `Week = ${k}`, value: avg(k), text: `${avg(k)}`, n: 6 })),
          names: { row: "trap", rows: "traps" },
        },
        { name: "Week", type: "number", dp: 0, v: jars.map((q) => q[0]) },
        num(
          "Slugs",
          jars.map((q) => q[1]),
          { dp: 0 },
        ),
      );
      const on = (o: any = {}) => layout(g, 720, o);
      is(
        "1 must: averages over their readings: 107% more",
        clean(on().svg.replace(/<\/text>/g, " | </text>")).includes("107% more") && on().scene.hopes.includes("107% more"),
        { hopes: on().scene.hopes, on: seen(g, 720) },
      );
      is(
        "1 must not: averages over their readings, and no words left",
        !clean(on({ sums: false }).svg).includes("107% more") && !on({ sums: false }).scene.hopes.length,
        seen(g, 720, { sums: false }),
      );
    }
    // Many rows, and a title about all of them: one that happens to have changed by as much isn't what it is about.
    not(
      "a title about all of them, and a row that happens to fit",
      await table({
        measure: "Lap time, s",
        rowIs: "runner",
        title: "Runners were 10% faster in spikes",
        across: ["Trainers", "Spikes"],
        rows: { Asha: "80.0 72.0", Ben: "91.0 85.2", Cato: "77.0 70.6", Dev: "84.0 77.1", Ede: "88.0 81.9", Fay: "79.0 75.4" },
      }),
      WORKED,
    );
  }

  /* ================ 2. what a mark is called ================ */
  {
    const GRADE = /\bmarks? (?:each|for each)\b|\b(?:each|every|one|two) marks?\b/i,
      look = (soft: string, strong = soft) => ({ look: { ...readLook(), soft, strong } as any });
    const spread1 = (n: number, a: number, b: number) => Array.from({ length: n }, (_, i) => a + (((i * 7) % n) * (b - a)) / n),
      jogs = [...spread1(22, 41, 63), ...spread1(18, 52, 78)].map(Math.round),
      clubs = jogs.map((_, i) => (i < 22 ? 0 : 1));
    const joggers = (over: any = {}) =>
      made(
        {
          form: "marks",
          y: ["Lap time"],
          by: "Club",
          centre: "mean",
          title: "Hill joggers took longer over a lap",
          strong: "Hill",
          facts: [],
          ...over,
          names: { row: "jogger", ...over.names },
        },
        lev("Club", ["Flat", "Hill"], clubs),
        num("Lap time", jogs, { unit: "s" }),
      );
    const says = (what: string, g: Checked, t: string, o: any = {}) => {
      const p = page(g, o),
        l = layout(g, 720, o);
      is(`2 must: ${what}: ${t}`, p.over === t, { over: p.over, press: p.press });
      is(
        `2 must: ${what}: a screen reader hears the same`,
        clean(/aria-label="([^"]*)"/.exec(l.svg)?.[1] ?? "").endsWith(t),
        clean(/aria-label="([^"]*)"/.exec(l.svg)?.[1] ?? ""),
      );
      is(
        `2 must: ${what}: nothing that reads as a grade`,
        !GRADE.test(clean(p.html.replace(/<h3[\s\S]*?<\/h3>/, " ").replace(/></g, "> <"))),
        GRADE.exec(clean(p.html))?.[0],
      );
    };
    says("dots in two groups", joggers(), "40 joggers, one dot each.");
    says("open circles, and filled ones for the picked group", joggers(), "40 joggers, one circle each.", look("ring", "disc"));
    says("two shapes that aren't alike", joggers(), "40 joggers, one cross or diamond each.", look("cross", "diamond"));
    says("only one of the two shapes is drawn", joggers({ strong: "" }), "40 joggers, one cross each.", look("cross", "diamond"));
    says("strokes and squares", joggers(), "40 joggers, one stroke or square each.", look("stroke", "square"));
    says("triangles", joggers(), "40 joggers, one triangle each.", look("tri"));
    says("slanted strokes", joggers(), "40 joggers, one stroke each.", look("slash"));
    const nights = Array.from({ length: 30 }, (_, i) => i),
      sleep = () =>
        made(
          { form: "time", x: "Night", y: ["Asleep", "In bed"], title: "Time in bed stayed ahead of time asleep", names: { row: "night" } },
          { name: "Night", type: "number", dp: 0, v: nights },
          num(
            "Asleep",
            nights.map((i) => 380 + ((i * 11) % 40)),
            { unit: "min" },
          ),
          num(
            "In bed",
            nights.map((i) => 440 + ((i * 7) % 35)),
            { unit: "min" },
          ),
        );
    says("two readings a night", sleep(), "30 nights, two dots each.");
    says("two readings a night, two shapes", sleep(), "30 nights, a cross and a diamond each.", look("cross", "diamond"));
    const wide = spread1(36, 10, 60),
      cloud = made(
        { form: "cloud", x: "Depth", y: ["Light"], title: "Light fell with depth", names: { row: "dive" } },
        num("Depth", wide.map(Math.round), { unit: "m" }),
        num(
          "Light",
          wide.map((v, i) => Math.round(90 - v + (i % 5))),
          { unit: "%" },
        ),
      );
    says("a cloud of points", cloud, "36 dives, one dot each.");
    says("several readings of one thing", joggers({ holds: "12 joggers", names: { row: "lap" } }), "40 laps from 12 joggers, one dot each.");
    {
      const g = joggers({ notes: ['Each mark is one jogger\u2019s average "lap", the mean of 6.'], names: { row: "average", rows: "averages" } }),
        p = page(g),
        q = page(g, look("cross"));
      is(
        "2 must: what each was worked out from, behind the press",
        p.press.some((t) => t.startsWith("Each dot is one jogger\u2019s average")) &&
          q.press.some((t) => t.startsWith("Each cross is one jogger\u2019s average")),
        { default: p.press, crosses: q.press },
      );
    }
    {
      const g = joggers({ notes: ["The file counts how many gave each answer. Each mark is one of them."] }),
        p = page(g),
        q = page(g, look("ring", "disc"));
      is(
        "2 must: and where that is the second thing a line says",
        p.press.some((t) => t.endsWith("Each dot is one of them.")) && q.press.some((t) => t.endsWith("Each circle is one of them.")),
        { default: p.press, rings: q.press },
      );
    }
    is(
      "2 must: the page's own script tells a screen reader nothing of marks",
      !/Arrow keys read[^`]*\bmarks?\b/i.test(readFileSync(join(process.cwd(), "components/graphs/draw/feel.ts"), "utf8")),
    );
    // The line that says which are the readings and which their averages is about the same marks.
    {
      const shelf = [1, 2, 3, 4].flatMap((k) => Array.from({ length: 6 }, (_, i) => [k, 12 + 8 * k + ((i * 5) % 6)] as const)),
        avg = (k: number) => {
          const v = shelf.filter((q) => q[0] === k).map((q) => q[1]);
          return v.reduce((x, y) => x + y, 0) / v.length;
        };
      const g = made(
          {
            form: "cloud",
            x: "Shelf",
            y: ["Damp"],
            centre: "mean",
            title: "Lower shelves were damper",
            facts: [1, 2, 3, 4].map((k) => ({ id: `F${k}`, kind: "mean", cols: ["Damp"], where: `Shelf = ${k}`, value: avg(k), text: `${avg(k)}%`, n: 6 })),
            names: { row: "box", rows: "boxes" },
          },
          { name: "Shelf", type: "number", dp: 0, v: shelf.map((q) => q[0]) },
          num(
            "Damp",
            shelf.map((q) => q[1]),
            { unit: "%" },
          ),
        ),
        at = (o: any = {}) => layout(g, 720, o).said.join(". ");
      is(
        "2 must not: small dots stay small dots",
        at().includes("Dots are the 24 boxes, bars their averages") || at().includes("Small dots are the 24 boxes, large ones their averages"),
        at(),
      );
      is(
        "2 must: where they are drawn as crosses they are called crosses",
        /\b[Cc]rosses(?: and diamonds)? are the 24 boxes, (?:bars|large ones) their averages/.test(at(look("cross", "diamond"))) &&
          !/dots/i.test(at(look("cross", "diamond"))),
        at(look("cross", "diamond")),
      );
      is("2 must not: with that line in view no other says how many", page(g).over === "" && page(g, look("cross", "diamond")).over === "", [
        page(g).over,
        page(g, look("cross", "diamond")).over,
      ]);
    }

    const keeps = (what: string, g: Checked, t: string, o: any = {}) => {
      const p = page(g, o),
        l = clean(/aria-label="([^"]*)"/.exec(layout(g, 720, o).svg)?.[1] ?? "");
      is(`2 must not: ${what}: ${t}`, l.endsWith(t) && (!p.over || t.startsWith(p.over.replace(/( shown)?\.$/, ""))), { over: p.over, label: l });
    };
    keeps(
      "lines are lines",
      await lines({
        measure: "Weight of the heap, kg",
        across: "Week",
        steps: ["0", "2", "4", "6"],
        rowIs: "heap",
        title: "The covered heap kept more of its weight",
        strong: ["Covered"],
        rows: { Covered: "20.0 18.1 15.8 14.0", Open: "20.0 16.4 13.1 11.0" },
      }),
      "2 heaps, one line each.",
    );
    keeps(
      "two dots joined are a line",
      await table({
        measure: "Spin energy, J",
        rowIs: "wheel",
        title: "The heavy wheel handed on most of its spin",
        across: ["Put in", "Handed on"],
        strong: ["Heavy wheel"],
        rows: { "Heavy wheel": "6.50 5.33", "Light wheel": "4.10 2.62" },
      }),
      "2 wheels, one line each.",
    );
    const day0 = 20000,
      days = (n: number) =>
        made(
          { form: "calendar", x: "Date", y: ["Steps"], title: "Weekend walks were the long ones", names: { row: "day" } },
          { name: "Date", type: "date", v: Array.from({ length: n }, (_, i) => day0 + i) },
          num(
            "Steps",
            Array.from({ length: n }, (_, i) => 4000 + ((i * 137) % 900) + (i % 7 > 4 ? 3000 : 0)),
          ),
        );
    keeps("a stem a day is a line", days(60), "60 days, one line each.");
    keeps("a stem a day is a line in every theme", days(60), "60 days, one line each.", look("cross", "diamond"));
    const lots = spread1(2400, 10, 90).map(Math.round);
    keeps(
      "thousands: only how many",
      made({ form: "marks", y: ["Wait"], title: "Most waits were short", names: { row: "wait" } }, num("Wait", lots, { unit: "min" })),
      "2,400 waits.",
    );
    keeps(
      "spreads count them all",
      made({ form: "spreads", y: ["Wait"], title: "Most waits were short", names: { row: "wait" } }, num("Wait", lots.slice(0, 900), { unit: "min" })),
      "900 waits, all of them counted.",
    );
    keeps("rows that are marks themselves", joggers({ names: { row: "mark" } }), "40 marks, one dot each.");
    {
      const g = joggers({ title: "Every mark above 60 came from the hill club" }),
        p = page(g);
      is("2 must not: a title keeps its own words", p.head === "Every mark above 60 came from the hill club", p.head);
    }
  }

  /* ================ 3. a doubt is said once ================ */
  {
    /** The words of the title, on the picture and round it that say it could all be chance. */
    const LUCKY = /\b(?:chance|luck|fluke|coincidence)\b/gi,
      NOTE = "Basil was watered by hand every morning";
    const basil = (title: string, tested: string, over: any = {}) =>
      made(
        { form: "marks", small: "names", by: "Lamp", y: ["Height"], strong: "Red", title, tested, ...over },
        lev("Lamp", ["White", "Red"]),
        num("Height", [14, 17], { unit: "cm" }),
      );
    const view = (g: Checked) => {
        const p = page(g);
        return { ...p, on: seen(g, 720), times: `${p.head} ${seen(g, 720)} ${p.over} ${p.under}`.match(LUCKY)?.length ?? 0 };
      },
      MAYBE = "Basil grew taller under red light, maybe by chance";
    /** The title has the doubt. `left` is what stays of the line under the graph, and `gone` waits behind the press. */
    const once = (what: string, g: Checked, left: string, gone: string) => {
        const v = view(g);
        is(`3 must: ${what}: said once in view`, v.times === 1, [v.head, v.on, v.under]);
        is(`3 must: ${what}: under the graph stands "${left}"`, v.tested === left, v.tested);
        is(`3 must: ${what}: the rest waits behind the press`, v.press.includes(gone), v.press);
      },
      stays = (what: string, g: Checked, line: string) => {
        const v = view(g);
        is(`3 must not: ${what}`, v.tested === line, { under: v.under, press: v.press });
      };
    once("the line says nothing else", basil(MAYBE, "The gap could be chance"), "", "The gap could be chance.");
    once(
      "luck, and how many there were",
      basil("Basil grew 3 cm taller under red light, but it could be luck", "24 pots on two shelves. The gap could be down to luck."),
      "24 pots on two shelves.",
      "The gap could be down to luck.",
    );
    once(
      "how many there were, in the same sentence",
      basil(MAYBE, "24 pots on two shelves; the gap could be chance"),
      "24 pots on two shelves.",
      "The gap could be chance.",
    );
    once(
      "the doubt stands between two other things",
      basil(MAYBE, "24 pots on two shelves; the gap could be chance. Each was measured twice"),
      "24 pots on two shelves. Each was measured twice.",
      "The gap could be chance.",
    );
    once(
      "the doubt comes first in the line",
      basil("Basil grew taller under red light, perhaps by chance", "The difference might well be chance. 24 pots on two shelves"),
      "24 pots on two shelves.",
      "The difference might well be chance.",
    );
    once(
      "it names the gap the title names",
      basil("The height lead of red light grew, maybe just by chance", "12 pots a lamp. The height lead could easily be chance"),
      "12 pots a lamp.",
      "The height lead could easily be chance.",
    );
    once(
      "\u201cwe tested\u201d",
      basil("Basil grew taller under red light, maybe only by chance", "We tested 24 pots on two shelves. This could just be chance"),
      "24 pots on two shelves.",
      "This could just be chance.",
    );
    once(
      "chance can\u2019t be ruled out",
      basil("Basil grew taller under red light, and it might be chance", "24 pots on two shelves. We can\u2019t rule out chance."),
      "24 pots on two shelves.",
      "We can\u2019t rule out chance.",
    );
    // The words over and on the graph leave room for one of the two, and the doubt used to win it.
    {
      const g = made(
          {
            form: "marks",
            small: "names",
            by: "Bed",
            y: ["Weight"],
            strong: "Raked and mulched",
            title: "Beans weighed most in the bed that was raked and mulched, maybe by chance",
            tested: "48 bean rows, 8 in each bed. The gap could be chance.",
          },
          lev("Bed", ["Left bare", "Raked once", "Raked twice", "Old straw", "New straw", "Raked and mulched"]),
          num("Weight", [2, 5, 4, 6, 7, 12], { unit: "kg" }),
        ),
        v = view(g);
      is(
        "3 must: with room for one of the two, how many there were is worth more than the doubt again",
        v.count <= 40 && v.times === 1 && v.tested === "48 bean rows, 8 in each bed.",
        { tested: v.tested, count: v.count, press: v.press },
      );
    }
    // The picture's own words, and a note that says no more than the doubt.
    const two = (over: any) => {
      const h = Array.from({ length: 40 }, (_, i) => 20 + ((i * 7) % 11) + (i < 20 ? 0 : 1));
      return made(
        {
          form: "marks",
          y: ["Height"],
          by: "Lamp",
          centre: "mean",
          unclear: true,
          title: "Lamps made no difference to basil",
          facts: [],
          names: { row: "pot" },
          ...over,
        },
        lev(
          "Lamp",
          ["White", "Red"],
          h.map((_, i) => (i < 20 ? 0 : 1)),
        ),
        num("Height", h, { unit: "cm" }),
      );
    };
    {
      const v = view(two({ tested: "40 pots, 20 a lamp; the gap could be chance" }));
      is(
        "3 must: the line about the test says it, so the picture\u2019s own words don\u2019t",
        v.times === 1 && v.tested === "40 pots, 20 a lamp; the gap could be chance.",
        [v.on, v.under],
      );
      const n = view(two({ tested: "40 pots, 20 a lamp" }));
      is("3 must not: where nothing else says it, the picture does", n.times === 1 && /A gap this size/.test(n.on), [n.on, n.under]);
    }
    {
      const at = (title: string, text: string) => view(basil(title, "24 pots on two shelves", { note: text, facts: [], mark: undefined }));
      const v = at(MAYBE, "This gap could be chance");
      is("3 must: a note on the picture that says only the doubt again", v.times === 1, [v.head, v.on, v.press]);
      const n = at(MAYBE, "Could be the heat of the lamp");
      is("3 must not: a note with a reason of its own", /heat of the lamp/.test(n.on), n.on);
    }

    stays("a title with no doubt in it", basil("Basil grew taller under red light", "24 pots; the gap could be chance"), "24 pots; the gap could be chance.");
    stays("a test and its number", basil(MAYBE, "The gap could be chance on a t test, p = 0.31"), "The gap could be chance on a t test, p = 0.31.");
    stays(
      "a test and what it found, in one sentence",
      basil(MAYBE, "T test on 24 pots; the gap could be chance"),
      "T test on 24 pots; the gap could be chance.",
    );
    stays(
      "how likely it is",
      basil(MAYBE, "24 pots. A gap this big comes up by chance one time in four"),
      "24 pots. A gap this big comes up by chance one time in four.",
    );
    stays("another gap", basil(MAYBE, "24 pots. The watering gap could be chance"), "24 pots. The watering gap could be chance.");
    stays(
      "a test with its name in a sentence of its own",
      basil(MAYBE, "Welch\u2019s t test. The gap could be chance"),
      "Welch\u2019s t test. The gap could be chance.",
    );
    stays("a title that says it isn\u2019t clear, and not why", basil("No clear gain from red light", "The gap could be chance"), "The gap could be chance.");
    stays(
      "a doubt about something else",
      basil("Basil grew taller under red light, perhaps because of the heat", "The gap could be chance"),
      "The gap could be chance.",
    );
    stays(
      "luck is what the title is about",
      made(
        { form: "marks", small: "names", by: "Player", y: ["Wins"], title: "New players won by luck in 3 rounds of 10", tested: "The gap could be chance" },
        lev("Player", ["New", "Old"]),
        num("Wins", [3, 7]),
      ),
      "The gap could be chance.",
    );
    stays(
      "chance is ruled out in the title",
      basil("Basil grew taller under red light, and it can hardly be chance", "24 pots; the gap could be chance"),
      "24 pots; the gap could be chance.",
    );
    stays("a line with no doubt in it", basil(MAYBE, NOTE), `${NOTE}.`);
  }

  /* ================ 4. our own doubt, and a title that claims ================ */
  {
    const DOUBT = "A gap this size could be chance",
      ask = (t: string) => `Your numbers say this gap could be chance. Is \u201c${t}\u201d still what you found?`,
      CHANCE = /could be chance/i;
    /** A file of single readings, and the averages of them that the write-up gives. */
    type Study = Case & { by: string; averages: Record<string, string>; head: string; rows: (string | number)[][]; answer?: any };
    const sheet = (o: Study) => file("readings.csv", `${o.head}\n${o.rows.map((r) => r.join(",")).join("\n")}\n`),
      study = (o: Study) =>
        graph(
          [
            doc(
              o,
              `| ${o.by} | ${o.measure} |\n|---|---|\n${Object.entries(o.averages)
                .map(([k, v]) => `| ${k} | ${v} |`)
                .join("\n")}`,
            ),
            sheet(o),
          ],
          o.answer ?? { kind: "dots", rows: Object.entries(o.averages).map(([name, v]) => ({ name, values: [v] })), ...rest(o) },
        );
    type Got = Awaited<ReturnType<typeof graph>>;
    const on = (d: Got) => (d.every ? SIZES.map((w) => seen(d.every!, w)).join(" || ") : ""),
      about = (d: Got) => ({ form: d.every?.recipe.form, title: title(d.every), on: on(d), asks: d.questions, first: d.first, misses: d.misses });
    const drawn = (what: string, d: Got) =>
      is(`4: ${what}: every reading is drawn`, !!d.every && ["marks", "time", "cloud"].includes(d.every.recipe.form), about(d));
    /** The picture keeps out of it, the title stands as it was typed, and the person is asked before anything else. */
    const asked = (what: string, d: Got, t: string) => {
      drawn(what, d);
      is(`4 must: ${what}: nothing on the picture argues with its title`, !CHANCE.test(on(d)), about(d));
      is(`4 must: ${what}: the title is the person\u2019s own`, title(d.every) === t, title(d.every));
      is(`4 must: ${what}: they are asked first`, d.questions[0] === ask(t) && d.first === ask(t), about(d));
      is(`4 must: ${what}: once`, d.questions.filter((q) => CHANCE.test(q)).length === 1, d.questions);
    };
    /** Our own sum can't be trusted here: nothing is said of chance, on the picture or to the person. */
    const silent = (what: string, d: Got) => {
      drawn(what, d);
      is(`4 must: ${what}: the picture says nothing of chance`, !CHANCE.test(on(d)), about(d));
      is(`4 must: ${what}: nobody is asked`, !d.questions.some((q) => CHANCE.test(q)) && !d.first, about(d));
    };
    const low = round(50, 15, 20),
      high = round(53, 15, 20),
      jump = { by: "Surface", rowIs: "surface", measure: "Mean jump height, cm", averages: { Grass: "50.0", Mat: "53.0" }, strong: ["Mat"] },
      date = (i: number) => new Date(Date.UTC(2026, 1, 2 + i)).toISOString().slice(0, 10);
    const plainRows = [...low.map((v) => ["Grass", v]), ...high.map((v) => ["Mat", v])];

    // Separate people, animals and orders: the sum holds, so the person is asked.
    asked(
      "forty people who jumped once",
      await study({ ...jump, title: "The rubber mat lifted jumps by 3 cm", head: "Surface,Jump height (cm)", rows: plainRows }),
      "The rubber mat lifted jumps by 3 cm",
    );
    asked(
      "a title that names neither group",
      await study({ ...jump, strong: [], title: "Something soft underfoot gave higher jumps", head: "Surface,Jump height (cm)", rows: plainRows }),
      "Something soft underfoot gave higher jumps",
    );
    asked(
      "each has a name, and a day of their own",
      await study({
        ...jump,
        title: "People jumped higher off the mat than off grass",
        head: "Jumper,Tested on,Surface,Jump height (cm)",
        rows: plainRows.map((r, i) => [`Jumper ${String.fromCharCode(65 + (i % 26))}${i}`, date(i), ...r]),
      }),
      "People jumped higher off the mat than off grass",
    );
    asked(
      "a second half that says something else",
      await study({
        by: "Lid",
        rowIs: "lid",
        measure: "Mean temperature after an hour, \u00b0C",
        averages: { Foil: "61.0", Cork: "63.0" },
        strong: ["Cork"],
        title: "Cork kept tea warmer than foil, but leaked",
        head: "Lid,Temperature after an hour (\u00b0C)",
        rows: [...round(61, 9, 18).map((v) => ["Foil", v]), ...round(63, 9, 20).map((v) => ["Cork", v])],
      }),
      "Cork kept tea warmer than foil, but leaked",
    );
    {
      const spend = [...round(8, 5, 90, 2), ...round(8.48, 5, 96, 2)];
      asked(
        "many separate shops a day, before and after",
        await study({
          by: "Part",
          rowIs: "part",
          measure: "Mean spend, \u00a3",
          averages: { "Before the music": "8.00", "With the music": "8.48" },
          strong: ["With the music"],
          title: "Music at the till lifted the average spend by 6%",
          more: "I wrote down 186 shops over 20 days. The music went on for the last 10.",
          head: "Shop,Date,Part,Spend (\u00a3)",
          rows: spend.map((v, i) => [
            i + 1,
            date(i < 90 ? Math.floor((i * i) / 900) : 10 + Math.floor((i - 90) ** 2 / 1000)),
            i < 90 ? "Before the music" : "With the music",
            v,
          ]),
        }),
        "Music at the till lifted the average spend by 6%",
      );
    }
    asked(
      "three kinds, and no two of them clearly apart",
      await study({
        by: "Light",
        rowIs: "light",
        measure: "Mean height of the cress, mm",
        averages: { White: "41.0", Blue: "43.0", Red: "42.0" },
        strong: ["Blue"],
        title: "Cress grew tallest under blue light",
        head: "Light,Height (mm)",
        rows: [...round(41, 12, 16).map((v) => ["White", v]), ...round(43, 12, 16).map((v) => ["Blue", v]), ...round(42, 12, 16).map((v) => ["Red", v])],
      }),
      "Cress grew tallest under blue light",
    );
    {
      const d = await study({
        ...jump,
        averages: { Grass: "50.0", Mat: "53.1" },
        title: "Jumps were 6.2% higher off the mat",
        head: "Surface,Jump height (cm)",
        rows: [...low.map((v) => ["Grass", v]), ...round(53.1, 15, 20).map((v) => ["Mat", v])],
        answer: {
          title: "Jumps were 6.2% higher off the mat",
          measure: "Jump height, cm",
          rows: [],
          file: { table: "T1", form: "marks", x: "", y: ["Jump height (cm)"], by: "Surface", groups: [], mark: "" },
        },
      });
      asked("a view of the file, and no rows copied", d, "Jumps were 6.2% higher off the mat");
    }

    // What the write-up says of another study, of both groups together, of another measure or of the weather changes nothing.
    const mat = "The rubber mat lifted jumps by 3 cm",
      sheet40 = { ...jump, title: mat, tested: "40 people, 20 on each", head: "Surface,Jump height (cm)", rows: plainRows };
    asked(
      "a wish for another study",
      await study({ ...sheet40, more: "Next time I would test each person on both surfaces. A future study could use a repeated measures design." }),
      mat,
    );
    asked(
      "both groups treated alike",
      await study({
        ...sheet40,
        more: "Everyone in both groups wore the same shoes. The same tape measure was used for both surfaces. The room was about as warm in both.",
      }),
      mat,
    );
    asked("a cut-off that nothing is said to have passed", await study({ ...sheet40, more: "I set the cut-off at p < 0.05." }), mat);
    asked(
      "a test that passed on something else",
      await study({ ...sheet40, more: "Comfort was rated higher off the mat, t(38) = 9.2, p < .001. For the jumps the test gave t(38) = 1.1, p = 0.29." }),
      mat,
    );
    asked("rain that was significant", await study({ ...sheet40, more: "There was significant rain the night before." }), mat);
    asked(
      "ages in whole numbers",
      await study({ ...sheet40, head: "Age,Surface,Jump height (cm)", rows: plainRows.map((r, i) => [18 + ((i * i) % 9), ...r]) }),
      mat,
    );

    // The same sum where it says nothing: readings that hang together.
    const own = (i: number) => `J${i + 1}`,
      soft = "Something soft underfoot gave higher jumps";
    silent(
      "the same people jumped off both",
      await study({ ...jump, strong: [], title: soft, head: "Jumper,Surface,Jump height (cm)", rows: plainRows.map((r, i) => [own(i % 20), ...r]) }),
    );
    silent(
      "a column for each surface, and a row for each person",
      await study({ ...jump, strong: [], title: soft, head: "Jumper,Grass (cm),Mat (cm)", rows: low.map((v, i) => [own(i), v, high[i]!]) }),
    );
    silent(
      "five jumps each",
      await study({ ...jump, strong: [], title: soft, head: "Jumper,Surface,Jump height (cm)", rows: plainRows.map((r, i) => [own(Math.floor(i / 5)), ...r]) }),
    );
    silent(
      "every bed had both, four pots of each",
      await study({
        by: "Feed",
        rowIs: "feed",
        measure: "Mean weight, g",
        averages: { Water: "50.0", Nettle: "53.0" },
        strong: [],
        title: "Pots grew heavier on the home-made feed",
        head: "Bed,Feed,Weight (g)",
        rows: [...low.map((v, i) => [`Bed ${"ABCDE"[i % 5]}`, "Water", v]), ...high.map((v, i) => [`Bed ${"ABCDE"[i % 5]}`, "Nettle", v])],
      }),
    );
    const stall = {
      by: "Part",
      rowIs: "part",
      measure: "Mean visits a day",
      averages: { "Before the sign": "50.0", "With the sign": "53.0" },
      more: "I counted for 40 days. The sign went up on 22 February 2026.",
      title: "The sign by the road brought more visits",
    };
    silent(
      "one day after another",
      await study({
        ...stall,
        strong: ["With the sign"],
        head: "Date,Part,Visits",
        rows: [...low.map((v, i) => [date(i), "Before the sign", v]), ...high.map((v, i) => [date(i + 20), "With the sign", v])],
      }),
    );
    silent(
      "one day after another, with nothing to say which part",
      await study({ ...stall, strong: [], head: "Date,Visits", rows: [...round(50, 15, 20, 0), ...round(53, 15, 20, 0)].map((v, i) => [date(i), v]) }),
    );
    silent(
      "the write-up tested it better than we can",
      await study({
        ...jump,
        strong: [],
        title: soft,
        tested: "Welch\u2019s t test on 40 jumps; the gap is unlikely to be chance",
        head: "Surface,Jump height (cm)",
        rows: plainRows,
      }),
    );
    silent(
      "the write-up says each did both",
      await study({ ...jump, strong: [], title: soft, tested: "20 people, each jumped off both", head: "Surface,Jump height (cm)", rows: plainRows }),
    );

    for (const [what, more] of [
      ["each of them on both, told in the write-up", "Each person jumped off both surfaces, in a random order."],
      ["everyone did both", "Everyone tried both, on two days."],
      ["a design with a name", "A repeated measures design was used."],
      ["the same people twice", "The same 20 people jumped twice, once on grass and once on the mat."],
      ["a paired test", "I compared them with a paired t test."],
      ["a test of their own that passed", "An independent t test gave t(38) = 2.3, p = 0.027."],
      [
        "a test that passed on this measure, and one that didn\u2019t on another",
        "Jump height was higher off the mat, p < .05. Comfort was no different, t(38) = 0.4, p = 0.69.",
      ],
    ] as const)
      silent(what, await study({ ...sheet40, strong: [], title: soft, more }));
    for (const p of ["t(38) = 2.3, p < 0.05", "p<.05", "P-value 0.03", "p = 2e-4", "t test, p \u2264 0.01"])
      silent(`the line about the test says ${p}`, await study({ ...sheet40, strong: [], title: soft, tested: `40 people, ${p}` }));
    silent(
      "pupils by number, in both",
      await study({ ...sheet40, strong: [], title: soft, head: "Pupil,Surface,Jump height (cm)", rows: plainRows.map((r, i) => [101 + (i % 20), ...r]) }),
    );
    silent(
      "pupils by number, five jumps each",
      await study({
        ...sheet40,
        strong: [],
        title: soft,
        head: "Pupil,Surface,Jump height (cm)",
        rows: plainRows.map((r, i) => [101 + Math.floor(i / 5), ...r]),
      }),
    );

    // And where there is nothing to ask.
    const keeps = (what: string, d: Got, printed: boolean) => {
      drawn(what, d);
      is(
        `4 must not: ${what}: ${printed ? "the picture says it" : "the picture says nothing of it"}`,
        on(d)
          .split(" || ")
          .every((t) => t.replace(/ \| /g, " ").includes(DOUBT) === printed),
        about(d),
      );
      is(`4 must not: ${what}: nobody is asked about chance`, !d.questions.some((q) => /^Your numbers/.test(q)), about(d));
    };
    keeps(
      "a title that says there is no clear gain",
      await study({ ...jump, title: "No clear gain from the rubber mat", head: "Surface,Jump height (cm)", rows: plainRows }),
      false,
    );
    keeps(
      "a title that says it made no difference",
      await study({ ...jump, strong: [], title: "The rubber mat made no difference to jumps", head: "Surface,Jump height (cm)", rows: plainRows }),
      true,
    );
    keeps(
      "a title that says they were level",
      await study({ ...jump, strong: [], title: "Grass and the mat gave much the same jumps", head: "Surface,Jump height (cm)", rows: plainRows }),
      true,
    );
    keeps(
      "a title that says maybe by chance",
      await study({ ...jump, title: "The mat lifted jumps by 3 cm, maybe by chance", head: "Surface,Jump height (cm)", rows: plainRows }),
      false,
    );
    keeps(
      "a gap well outside the scatter",
      await study({
        ...jump,
        averages: { Grass: "50.0", Mat: "63.0" },
        title: "The rubber mat lifted jumps by 13 cm",
        head: "Surface,Jump height (cm)",
        rows: [...low.map((v) => ["Grass", v]), ...round(63, 15, 20).map((v) => ["Mat", v])],
      }),
      false,
    );
    keeps(
      "no difference, with a column that only sorts people",
      await study({
        ...jump,
        strong: [],
        title: "The rubber mat made no difference to jumps",
        head: "Surface,Shoes,Jump height (cm)",
        rows: plainRows.map((r, i) => [r[0]!, i % 3 ? "Trainers" : i % 2 ? "Boots" : "None", r[1]!]),
      }),
      true,
    );
    silent(
      "no difference, and the same people in both",
      await study({
        ...jump,
        strong: [],
        title: "The rubber mat made no difference to jumps",
        head: "Jumper,Surface,Jump height (cm)",
        rows: plainRows.map((r, i) => [own(i % 20), ...r]),
      }),
    );
    {
      const d = await study({
        ...jump,
        title: "The mat lifted jumps by 3 cm",
        tested: "40 people, 20 on each; the gap could be chance",
        head: "Surface,Jump height (cm)",
        rows: plainRows,
      });
      drawn("the write-up has the doubt itself", d);
      is(
        "4 must not: the write-up has the doubt itself: the title is given it, and nobody is asked twice",
        title(d.every) === "The mat lifted jumps by 3 cm, maybe by chance" && !d.questions.some((q) => /^Your numbers/.test(q)) && !on(d).includes(DOUBT),
        about(d),
      );
    }
    {
      const t = "The rubber mat lifted the average jump of all forty people by 3 cm",
        d = await study({ ...jump, title: t, tested: "40 people, 20 on each; the gap could be chance", head: "Surface,Jump height (cm)", rows: plainRows });
      drawn("the write-up\u2019s doubt has no room in the title", d);
      is(
        "4 must not: the write-up\u2019s doubt has no room in the title: one question, about the write-up\u2019s own",
        d.questions.filter((q) => CHANCE.test(q)).length === 1 && /^Your write-up says/.test(d.first ?? "") && !on(d).includes(DOUBT),
        about(d),
      );
    }
  }
});
