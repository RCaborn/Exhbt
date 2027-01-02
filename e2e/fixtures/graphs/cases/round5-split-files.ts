import type { Copied } from "@/lib/graphs/plan";
import type { InFile } from "@/lib/graphs/read";
import { book, serial, type Put } from "./book";
import { rng, type Rng } from "./round5-random";

/** Made-up projects whose finding is a share taken at a line: a number, a time of day or a date the write-up names. Each is laid out one of the ways students lay theirs out. */
const enc = new TextEncoder();
export const T = (name: string, text: string): InFile => ({ name, bytes: enc.encode(text) }),
  report = (words: string): InFile => T("report.md", `# Report\n\n${words}\n`);
export const gauss = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()),
  int = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1)),
  two = (n: number) => String(n).padStart(2, "0");
const hm = (min: number) => {
    const m = ((Math.round(min) % 1440) + 1440) % 1440;
    return `${two(Math.floor(m / 60))}:${two(m % 60)}`;
  },
  ms = (s: number) => `${Math.floor(Math.round(s) / 60)}:${two(Math.round(s) % 60)}`,
  uk = (iso: string) => iso.split("-").reverse().join("/"),
  dayN = (iso: string, n: number) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);

/** Counts out of counts, as the write-up gives them. */
export const parts = (g: {
  part: string;
  whole: string;
  measure: string;
  title: string;
  rowIs?: string;
  rows: [string, number, number][];
  note?: Copied["note"];
  tested?: string;
  limit?: Copied["limit"];
  strong?: string[];
}): Copied => ({
  kind: "shares",
  measure: g.measure,
  across: [{ name: g.part }, { name: g.whole }],
  rows: g.rows.map(([name, a, b]) => ({
    name,
    cells: [
      { v: a, dp: 0, text: String(a) },
      { v: b, dp: 0, text: String(b) },
    ],
  })),
  rowIs: g.rowIs ?? "",
  rowsAre: "",
  strong: g.strong ?? [],
  title: g.title,
  ...(g.note ? { note: g.note } : {}),
  ...(g.tested ? { tested: g.tested } : {}),
  ...(g.limit ? { limit: g.limit } : {}),
  from: { kind: "document" } as unknown as Copied["from"],
  leftOut: [],
});
/** Percentages alone. */
export const percents = (g: {
  measure: string;
  title: string;
  rowIs?: string;
  rows: [string, string[]][];
  across?: string[];
  note?: Copied["note"];
  limit?: Copied["limit"];
  strong?: string[];
}): Copied => ({
  kind: g.across && g.across.length > 1 ? "pairs" : "dots",
  measure: g.measure,
  unit: "%",
  across: (g.across ?? []).map((name) => ({ name })),
  rows: g.rows.map(([name, v]) => ({ name, cells: v.map((t) => ({ v: Number(t), dp: t.split(".")[1]?.length ?? 0, text: `${t}%` })) })),
  rowIs: g.rowIs ?? "",
  rowsAre: "",
  strong: g.strong ?? [],
  title: g.title,
  ...(g.note ? { note: g.note } : {}),
  ...(g.limit ? { limit: g.limit } : {}),
  from: { kind: "document" } as unknown as Copied["from"],
  leftOut: [],
});

export type Want = {
  of: string;
  op: string;
  v: number;
  n: number;
  name: RegExp;
  share: RegExp;
  notes?: RegExp;
  none?: RegExp;
  ticks?: RegExp;
  row?: string;
};
export type Case = {
  id: string;
  name: string;
  files: InFile[];
  c: Copied;
  want: Want;
  /** Rows as [group, value], for the decoys. */ at: [string, number][];
  /** The words that name the line, and what is left when nobody names it. */ vague: [RegExp, string];
};
const tally = (at: [string, number][], groups: string[], yes: (v: number) => boolean): [string, number, number][] =>
  groups.map((g) => {
    const v = at.filter((q) => q[0] === g).map((q) => q[1]);
    return [g, v.filter(yes).length, v.length];
  });

/** The same projects with other readings in them, for each seed. */
export async function cases(seed = 0): Promise<Case[]> {
  const out: Case[] = [];
  {
    // Trains: a CSV with the due and the actual time beside the minutes late, and cancelled trains.
    const r = rng(11 + 1000 * seed),
      G = ["Morning", "Evening"],
      rows = Array.from({ length: 84 }, (_, i) => {
        const g = i % 2,
          due = (g ? 1020 : 420) + 8 * (i >> 1),
          late = Math.max(-1, Math.round((g ? 5.5 : 2.4) + (g ? 6 : 3) * gauss(r)));
        return { g: G[g]!, due, late, off: i % 21 === 5 };
      }),
      text = `Date,Peak,Due,Arrived,Minutes late,Platform\n${rows.map((q, i) => `${uk(dayN("2025-02-03", i % 5))},${q.g},${hm(q.due)},${q.off ? "cancelled" : hm(q.due + q.late)},${q.off ? "cancelled" : q.late},${int(r, 1, 4)}`).join("\n")}\n`,
      at = rows.filter((q) => !q.off).map((q): [string, number] => [q.g, q.late]),
      t = tally(at, G, (v) => v > 5);
    out.push({
      id: "trains",
      name: "trains more than 5 minutes late",
      files: [
        T("trains.csv", text),
        report(
          `I watched trains at one station for a week. ${t[1]![1]} of the ${t[1]![2]} evening trains were more than 5 minutes late, against ${t[0]![1]} of the ${t[0]![2]} morning trains. Cancelled trains aren't counted.`,
        ),
      ],
      at,
      vague: [/more than 5 minutes late/gi, "late"],
      c: parts({
        part: "More than 5 minutes late",
        whole: "Trains",
        measure: "Trains more than 5 minutes late",
        title: "Evening trains ran late more often than morning ones",
        rowIs: "peak",
        rows: t,
      }),
      want: {
        of: "Minutes late",
        op: ">",
        v: 5,
        n: at.length,
        name: /^5 minutes late$/,
        share: /^more than 5 minutes late$/,
        notes: /cancelled/,
        row: "train",
      },
    });
  }
  {
    // Marks: a spreadsheet with a title over it, the heading on two rows, pupils who were absent, and a row of averages.
    const r = rng(12 + 1000 * seed),
      G = ["Flash cards", "Rereading"],
      rows = Array.from({ length: 50 }, (_, i) => ({
        g: G[i % 2]!,
        v: i % 25 === 9 ? null : Math.max(18, Math.min(98, Math.round((i % 2 ? 63 : 72) + 12 * gauss(r)))),
      })),
      put: Put[][] = [
        ["Year 10 biology test, May", null, null, null],
        [null, null, null, null],
        ["Pupil", "How they", "Mark", "Hours"],
        [null, "revised", "/100", "slept"],
        ...rows.map((q, i): Put[] => [`P${two(i + 1)}`, q.g, q.v ?? "abs", int(r, 5, 9)]),
        ["Average", null, Math.round(rows.reduce((a, q) => a + (q.v ?? 0), 0) / 48), null],
      ],
      at = rows.flatMap((q): [string, number][] => (q.v === null ? [] : [[q.g, q.v]])),
      t = tally(at, G, (v) => v >= 70);
    out.push({
      id: "marks",
      name: "marks of 70 or more",
      files: [
        await book("biology test.xlsx", [{ name: "Marks", rows: put, merged: ["A1:D1"] }]),
        report(
          `Of the ${t[0]![2]} pupils who used flash cards ${t[0]![1]} got 70 or more. Of the ${t[1]![2]} who reread their notes ${t[1]![1]} did. Two pupils were absent.`,
        ),
      ],
      at,
      vague: [/(?:got |with )?70(?: marks)?(?: or more)?/gi, "a good mark"],
      c: parts({
        part: "Got 70 or more",
        whole: "Pupils",
        measure: "Pupils with 70 marks or more",
        title: "Flash cards got more pupils to 70 marks",
        rowIs: "way of revising",
        rows: t,
      }),
      want: { of: "Mark", op: ">=", v: 70, n: at.length, name: /^70( marks)?$/, share: /^got 70 or more$/, notes: /abs/, row: "pupil" },
    });
  }
  {
    // Ages: a CSV with a row of units under its headings, blank lines between the days.
    const r = rng(13 + 1000 * seed),
      G = ["Saturday", "Weekday"],
      rows = Array.from({ length: 96 }, (_, i) => ({
        g: G[i < 52 ? 0 : 1]!,
        v: i < 52 ? (r() < 0.42 ? int(r, 6, 17) : int(r, 18, 61)) : r() < 0.13 ? int(r, 11, 17) : int(r, 18, 70),
      })),
      text = `day,age,stayed\n,years,min\n${rows.map((q, i) => `${q.g},${q.v},${int(r, 12, 95)}${i === 51 ? "\n,," : ""}`).join("\n")}\n`,
      at = rows.map((q): [string, number] => [q.g, q.v]),
      t = tally(at, G, (v) => v < 18);
    out.push({
      id: "ages",
      name: "visitors under 18",
      files: [
        T("climbing wall.csv", text),
        report(
          `The climbing wall is busiest with young people at the weekend: ${t[0]![1]} of ${t[0]![2]} visitors on Saturday were under 18, and ${t[1]![1]} of ${t[1]![2]} on a weekday.`,
        ),
      ],
      at,
      vague: [/under 18/gi, "young"],
      c: parts({
        part: "Under 18",
        whole: "Visitors",
        measure: "Visitors under 18",
        title: "Saturday brings the younger climbers",
        rowIs: "day",
        rows: t,
        strong: ["Saturday"],
      }),
      want: { of: "age", op: "<", v: 18, n: at.length, name: /^18$/, share: /^under 18$/, row: "visitor" },
    });
  }
  {
    // Replies: the file is in minutes, the write-up in hours; two sheets of the same workbook, one for each way in.
    const r = rng(14 + 1000 * seed),
      G = ["Web form", "Email"],
      one = (k: number, n: number) => Array.from({ length: n }, () => Math.round(Math.exp((k ? 7.5 : 6.6) + 0.8 * gauss(r)))),
      a = one(0, 41),
      b = one(1, 37),
      sheet = (v: number[]): Put[][] => [
        ["Ticket", "Sent", "Reply time (min)"],
        ...v.map((q, i): Put[] => [`T${i + 1}`, { v: serial("2025-01-06") + (i % 20), f: "dd/mm/yyyy" }, q]),
      ],
      at = [...a.map((v): [string, number] => [G[0]!, v]), ...b.map((v): [string, number] => [G[1]!, v])],
      t = tally(at, G, (v) => v <= 1440);
    out.push({
      id: "replies",
      name: "replies within 24 hours, the file in minutes",
      files: [
        await book("tickets.xlsx", [
          { name: "Web form", rows: sheet(a) },
          { name: "Email", rows: sheet(b) },
        ]),
        report(`${t[0]![1]} of ${t[0]![2]} tickets sent by the web form had a reply within 24 hours. By email it was ${t[1]![1]} of ${t[1]![2]}.`),
      ],
      at,
      vague: [/within (?:24 hours|a day)/gi, "soon"],
      c: parts({
        part: "Reply within 24 hours",
        whole: "Tickets",
        measure: "Tickets with a reply within 24 hours",
        title: "The web form gets an answer within a day more often",
        rowIs: "way in",
        rows: t,
      }),
      want: { of: "Reply time (min)", op: "<=", v: 1440, n: at.length, name: /^24 hours$/, share: /^reply within 24 hours$/ },
    });
  }
  {
    // Seeds: the day each came up, by day 7, notes over the table and a semicolon between cells.
    const r = rng(15 + 1000 * seed),
      G = ["Soaked", "Dry"],
      rows = Array.from({ length: 60 }, (_, i) => ({ g: G[i % 2]!, v: Math.max(3, Math.round((i % 2 ? 8.6 : 6.2) + 1.7 * gauss(r))) })),
      text = `Sunflower seeds on the window sill\nSown 2 April\n\nPot;Seeds were;Day it came up;Height on day 14 (cm)\n${rows.map((q, i) => `${i + 1};${q.g};${q.v};${(3 + 9 * r()).toFixed(1)}`).join("\n")}\n`,
      at = rows.map((q): [string, number] => [q.g, q.v]),
      t = tally(at, G, (v) => v <= 7);
    out.push({
      id: "seeds",
      name: "up by day 7",
      files: [
        T("sunflowers.csv", text),
        report(`All 60 seeds came up. By day 7 ${t[0]![1]} of the ${t[0]![2]} soaked seeds were up, and ${t[1]![1]} of the ${t[1]![2]} dry ones.`),
      ],
      at,
      vague: [/(?:by|on) day (?:7|14)/gi, "early"],
      c: parts({
        part: "Up by day 7",
        whole: "Seeds",
        measure: "Seeds up by day 7",
        title: "Soaking brought the seeds up sooner",
        rowIs: "seeds",
        rows: t,
      }),
      want: { of: "Day it came up", op: "<=", v: 7, n: at.length, name: /^Day 7$/, share: /^up by day 7$/, row: "seed" },
    });
  }
  {
    // Speeds: over a limit the write-up names, and the site down the side.
    const r = rng(16 + 1000 * seed),
      G = ["Before the sign", "After the sign"],
      rows = Array.from({ length: 120 }, (_, i) => ({ g: G[i < 64 ? 0 : 1]!, v: Math.round((i < 64 ? 40.5 : 36.4) + 5.4 * gauss(r)) })),
      text = `Road survey\nLimit here is 40 mph\nSurvey,Speed (mph),Vehicle\n${rows.map((q) => `${q.g},${q.v},${["car", "van", "lorry"][int(r, 0, 2)]}`).join("\n")}\n`,
      at = rows.map((q): [string, number] => [q.g, q.v]),
      t = tally(at, G, (v) => v > 40);
    out.push({
      id: "speeds",
      name: "over the limit of 40",
      files: [
        T("speeds.csv", text),
        report(
          `The limit on this road is 40 mph. Before the sign ${t[0]![1]} of ${t[0]![2]} vehicles were over the limit. After it went up it was ${t[1]![1]} of ${t[1]![2]}.`,
        ),
      ],
      at,
      vague: [/(?:over|broke) the limit|(?:the |speed )?limit (?:on this road |here )?is 40 mph\.?|40 mph|speed limit/gi, "too fast"],
      c: parts({
        part: "Over the limit",
        whole: "Vehicles",
        measure: "Vehicles over the limit",
        title: "Fewer drivers broke the limit once the sign was up",
        rowIs: "survey",
        rows: t,
        limit: { v: 40, text: "40 mph", name: "speed limit", on: "values" },
      }),
      want: { of: "Speed (mph)", op: ">", v: 40, n: at.length, name: /limit.*40 mph/i, share: /^over the limit$/, row: "vehicle" },
    });
  }
  {
    // Running times typed as minutes and seconds, three clubs, some who didn't finish.
    const r = rng(17 + 1000 * seed),
      G = ["Harriers", "Striders", "Juniors"],
      rows = Array.from({ length: 72 }, (_, i) => ({ g: G[i % 3]!, v: i % 24 === 11 ? null : Math.round(1150 + 70 * (i % 3) + 110 * gauss(r)) })),
      text = `Place,Runner,Club,Time (mm:ss)\n${rows.map((q, i) => `${i + 1},R${100 + i},${q.g},${q.v === null ? "DNF" : ms(q.v)}`).join("\n")}\n`,
      at = rows.flatMap((q): [string, number][] => (q.v === null ? [] : [[q.g, q.v / 60]])),
      t = tally(at, G, (v) => v < 20);
    out.push({
      id: "runners",
      name: "under 20 minutes, typed as mm:ss",
      files: [
        T("5k.csv", text),
        report(
          `Harriers had ${t[0]![1]} of ${t[0]![2]} runners under 20 minutes, Striders ${t[1]![1]} of ${t[1]![2]} and Juniors ${t[2]![1]} of ${t[2]![2]}.`,
        ),
      ],
      at,
      vague: [/(?:in )?under 20 minutes/gi, "quick"],
      c: parts({
        part: "Under 20 minutes",
        whole: "Runners",
        measure: "Runners who finished in under 20 minutes",
        title: "Harriers had the most runners under 20 minutes",
        rowIs: "club",
        rows: t,
        strong: ["Harriers"],
      }),
      want: { of: "Time (mm:ss)", op: "<", v: 20, n: at.length, name: /^20 minutes$/, share: /^under 20 minutes$/, notes: /DNF/, row: "runner" },
    });
  }
  {
    // Arrivals at school before 9 am, a clock in the cells, seconds and all, a tab between them.
    const r = rng(18 + 1000 * seed),
      G = ["Walk", "Bus", "Car"],
      rows = Array.from({ length: 90 }, (_, i) => ({ g: G[i % 3]!, v: Math.round([525, 541, 533][i % 3]! + 9 * gauss(r)) })),
      text = `Name code\tHow they came\tArrived\n${rows.map((q, i) => `N${i + 1}\t${q.g}\t${hm(q.v)}:${two(int(r, 0, 59))}`).join("\n")}\n`,
      at = rows.map((q): [string, number] => [q.g, q.v / 60]),
      t = tally(at, G, (v) => v < 9);
    out.push({
      id: "arrivals",
      name: "in before 9 am",
      files: [
        T("arrivals.tsv", text),
        report(
          `I stood at the gate one morning. Of ${t[0]![2]} pupils who walked, ${t[0]![1]} were in before 9 am. By bus it was ${t[1]![1]} of ${t[1]![2]}, and by car ${t[2]![1]} of ${t[2]![2]}.`,
        ),
      ],
      at,
      vague: [/before 9 am/gi, "on time"],
      c: parts({
        part: "In before 9 am",
        whole: "Pupils",
        measure: "Pupils in before 9 am",
        title: "Pupils who walked were the most likely to be on time",
        rowIs: "way to school",
        rows: t,
        strong: ["Walk"],
      }),
      want: { of: "Arrived", op: "<", v: 9, n: at.length, name: /^9 am$/i, share: /^in before 9 am$/, row: "pupil" },
    });
  }
  {
    // Forms handed in by a date, days and months the British way round, and some that never came.
    const r = rng(19 + 1000 * seed),
      G = ["Text reminder", "No reminder"],
      rows = Array.from({ length: 70 }, (_, i) => ({
        g: G[i % 2]!,
        d: i % 23 === 8 ? null : dayN("2025-02-17", Math.max(0, Math.round((i % 2 ? 15 : 10) + 5 * gauss(r)))),
      })),
      text = `Family,Reminder,Form back\n${rows.map((q, i) => `F${i + 1},${q.g},${q.d ? uk(q.d) : "not back"}`).join("\n")}\n`,
      num = (d: string) => Date.parse(d) / 864e5,
      at = rows.flatMap((q): [string, number][] => (q.d ? [[q.g, num(q.d)]] : [])),
      t = tally(at, G, (v) => v <= num("2025-03-03"));
    out.push({
      id: "forms",
      name: "back by 3 March",
      files: [
        T("trip forms.csv", text),
        report(
          `Forms were due on 3 March. With a text reminder ${t[0]![1]} of the ${t[0]![2]} forms that came back were back by 3 March; without one it was ${t[1]![1]} of ${t[1]![2]}.`,
        ),
      ],
      at,
      vague: [/(?:by|on) 3 March/gi, "on time"],
      c: parts({
        part: "Back by 3 March",
        whole: "Forms back",
        measure: "Forms back by 3 March",
        title: "A text reminder brought the forms back on time",
        rowIs: "family",
        rows: t,
      }),
      want: { of: "Form back", op: "<=", v: num("2025-03-03"), n: at.length, name: /^3 March$/, share: /^back by 3 March$/, notes: /not back/ },
    });
  }
  {
    // Bats over a pond, the date and the time in one cell, and a night that runs past midnight.
    const r = rng(20 + 1000 * seed),
      G = ["Pipistrelle", "Noctule", "Daubenton's"],
      rows = Array.from({ length: 132 }, (_, i) => ({
        g: G[i % 3]!,
        v: Math.max(1170, Math.min(1740, Math.round([1400, 1290, 1480][i % 3]! + 85 * gauss(r)))),
        night: i % 6,
      })).sort((a, b) => a.night - b.night || a.v - b.v),
      text = `Pass,Recorded,Species\n${rows.map((q, i) => `${i + 1},${uk(dayN("2025-06-02", q.night + (q.v >= 1440 ? 1 : 0)))} ${hm(q.v)},${q.g}`).join("\n")}\n`,
      at = rows.map((q): [string, number] => [q.g, q.v / 60]),
      t = tally(at, G, (v) => v < 24);
    out.push({
      id: "bats",
      name: "bats before midnight, dates and times in one cell",
      files: [
        T("bat passes.csv", text),
        report(
          `Noctules are early: ${t[1]![1]} of ${t[1]![2]} passes came before midnight. For pipistrelles it was ${t[0]![1]} of ${t[0]![2]} and for Daubenton's bats ${t[2]![1]} of ${t[2]![2]}.`,
        ),
      ],
      at,
      vague: [/before midnight/gi, "early"],
      c: parts({
        part: "Before midnight",
        whole: "Passes",
        measure: "Bat passes before midnight",
        title: "Noctules fly before midnight",
        rowIs: "species",
        rows: t,
        strong: ["Noctule"],
      }),
      want: { of: "Recorded", op: "<", v: 24, n: at.length, name: /^Midnight$/, share: /^before midnight$/, row: "pass" },
    });
  }
  {
    // Calls answered in time, percentages and nothing else.
    const r = rng(21 + 1000 * seed),
      G = ["Weekday", "Weekend"],
      rows = Array.from({ length: 140 }, (_, i) => ({
        g: G[i % 7 < 5 ? 0 : 1]!,
        v: Math.max(1, Math.round(Math.exp((i % 7 < 5 ? 2.2 : 2.9) + 0.6 * gauss(r)))),
      })),
      text = `call,when,wait_seconds,length_min\n${rows.map((q, i) => `${i + 1},${q.g},${q.v},${int(r, 1, 14)}`).join("\n")}\n`,
      at = rows.map((q): [string, number] => [q.g, q.v]),
      t = tally(at, G, (v) => v <= 10),
      p = t.map((q): [string, string[]] => [q[0], [((100 * q[1]) / q[2]).toFixed(0)]]);
    out.push({
      id: "calls",
      name: "calls answered within 10 seconds, percentages alone",
      files: [
        T("calls.csv", text),
        report(`On weekdays ${p[0]![1][0]}% of calls were answered within 10 seconds. At the weekend it was ${p[1]![1][0]}%.`),
      ],
      at,
      vague: [/within 10 seconds/gi, "quickly"],
      c: percents({ measure: "Calls answered within 10 seconds", title: "Weekend callers waited longer", rows: p }),
      want: { of: "wait_seconds", op: "<=", v: 10, n: at.length, name: /^10 seconds$/, share: /^within 10 seconds$/, row: "call" },
    });
  }
  {
    // The part has a name of its own, "Late", and one sentence says what that means. The count sentence gives no number.
    const r = rng(22 + 1000 * seed),
      G = ["Route 5", "Route 12"],
      rows = Array.from({ length: 78 }, (_, i) => ({ g: G[i % 2]!, v: Math.round((i % 2 ? 4.6 : 2.2) + 3.4 * gauss(r)) })),
      text = `Bus,Route,Delay (min),Weather\n${rows.map((q, i) => `B${i + 1},${q.g},${q.v},${["dry", "wet"][int(r, 0, 1)]}`).join("\n")}\n`,
      at = rows.map((q): [string, number] => [q.g, q.v]),
      t = tally(at, G, (v) => v > 3);
    out.push({
      id: "buses",
      name: "late, and one sentence says what late means",
      files: [
        T("buses.csv", text),
        report(
          `I counted a bus as late when it was more than 3 minutes behind the timetable. On route 5 ${t[0]![1]} of ${t[0]![2]} buses were late, and on route 12 ${t[1]![1]} of ${t[1]![2]}.`,
        ),
      ],
      at,
      vague: [/when it was more than 3 minutes behind the timetable/gi, "when the timetable said so"],
      c: parts({ part: "Late", whole: "Buses", measure: "Late buses", title: "Route 12 runs late more often", rowIs: "route", rows: t }),
      want: { of: "Delay (min)", op: ">", v: 3, n: at.length, name: /^3 minutes/, share: /^late$/, row: "bus" },
    });
  }
  {
    // Sound over a level, decimals, five places.
    const r = rng(23 + 1000 * seed),
      G = ["Road side", "Playground", "Library", "Canteen", "Corridor"],
      rows = Array.from({ length: 150 }, (_, i) => ({ g: G[i % 5]!, v: Number(([66, 63, 46, 68, 58][i % 5]! + 6 * gauss(r)).toFixed(1)) })),
      text = `place,reading,level (dB)\n${rows.map((q, i) => `${q.g},${Math.floor(i / 5) + 1},${q.v}`).join("\n")}\n`,
      at = rows.map((q): [string, number] => [q.g, q.v]),
      t = tally(at, G, (v) => v > 60);
    out.push({
      id: "sound",
      name: "readings above 60 dB in five places",
      files: [
        T("sound.csv", text),
        report(`Above 60 dB it is hard to hold a conversation. ${t.map((q) => `${q[0]}: ${q[1]} of ${q[2]} readings above 60 dB`).join(". ")}.`),
      ],
      at,
      vague: [/above 60 dB/gi, "too loud"],
      c: parts({
        part: "Above 60 dB",
        whole: "Readings",
        measure: "Readings above 60 dB",
        title: "The canteen is too loud to talk in",
        rowIs: "place",
        rows: t,
        strong: ["Canteen"],
      }),
      want: { of: "level (dB)", op: ">", v: 60, n: at.length, name: /^60 dB$/, share: /^above 60 dB$/, row: "reading" },
    });
  }
  {
    // Rain gauges and fridges: below zero, a minus on the scale, and one group alone.
    const r = rng(24 + 1000 * seed),
      v = Array.from({ length: 62 }, () => Number((1.6 + 3.1 * gauss(r)).toFixed(1))),
      text = `Night,Lowest temperature (°C),Cloud\n${v.map((q, i) => `${uk(dayN("2024-12-01", i))},${q},${["clear", "part", "full"][int(r, 0, 2)]}`).join("\n")}\n`,
      at = v.map((q): [string, number] => ["December and January", q]),
      n = v.filter((q) => q < 0).length;
    out.push({
      id: "frost",
      name: "nights below 0 °C, one group alone",
      files: [T("garden thermometer.csv", text), report(`The thermometer went below 0 °C on ${n} of the 62 nights I measured.`)],
      at,
      vague: [/below 0 °C/gi, "freezing"],
      c: parts({
        part: "Below 0 °C",
        whole: "Nights",
        measure: "Nights below 0 °C",
        title: "The garden froze on a third of nights",
        rows: [["December and January", n, 62]],
      }),
      want: { of: "Lowest temperature (°C)", op: "<", v: 0, n: 62, name: /^0 ?°C$/, share: /^below 0 ?°C$/, row: "night" },
    });
  }
  {
    // Several measures in one file, the file's own yes/no beside them, and two of the readings blank.
    const r = rng(25 + 1000 * seed),
      G = ["Site A", "Site B"],
      rows = Array.from({ length: 88 }, (_, i) => ({
        g: G[i % 2]!,
        v: i % 44 === 7 ? null : Number(((i % 2 ? 6.7 : 7.3) + 0.45 * gauss(r)).toFixed(1)),
      })),
      text = `Sample,Site,pH,Temp (°C),Dissolved oxygen (mg/l),Rained?\n${rows.map((q, i) => `${i + 1},${q.g},${q.v ?? ""},${(9 + 4 * r()).toFixed(1)},${(7 + 3 * r()).toFixed(1)},${["Y", "N"][int(r, 0, 1)]}`).join("\n")}\n`,
      at = rows.flatMap((q): [string, number][] => (q.v === null ? [] : [[q.g, q.v]])),
      t = tally(at, G, (v) => v < 7);
    out.push({
      id: "stream",
      name: "pH below 7 among five measures",
      files: [
        T("stream.csv", text),
        report(
          `Site B is the more acidic. ${t[1]![1]} of its ${t[1]![2]} samples had a pH below 7, against ${t[0]![1]} of ${t[0]![2]} at site A. Two samples have no pH.`,
        ),
      ],
      at,
      vague: [/(?:a )?pH below 7/gi, "too acidic"],
      c: parts({
        part: "pH below 7",
        whole: "Samples",
        measure: "Samples with a pH below 7",
        title: "Site B's water is more often acidic",
        rowIs: "site",
        rows: t,
      }),
      want: { of: "pH", op: "<", v: 7, n: at.length, name: /7/, share: /^pH below 7$/, notes: /2 samples with no pH/, row: "sample" },
    });
  }
  return out;
}
