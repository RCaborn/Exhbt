import { choose, type Outcome, type Settled } from "@/lib/graphs";
import { fill } from "@/components/graphs/draw/text";

/** A small model's answer, with each fact named by its words (in square brackets) and each stated number by its value (in angle brackets). */
export type Q4 = {
  view?: string;
  form?: string;
  table?: string;
  x?: string;
  y?: string[];
  by?: string;
  mark?: string;
  title: string;
  note?: string;
  line?: string;
};
const fact = (m: Settled, w: string) =>
  (m.facts.find((q) => q.words === w) ?? m.facts.find((q) => q.words.startsWith(w)) ?? m.facts.find((q) => q.words.includes(w)))?.id;
const said = (m: Settled, w: string) => {
  for (let i = 1; i < 60; i++) {
    const s = m.sid(`S${i}`);
    if (s && (s.text === w || `${s.text} of ${s.of}` === w || String(s.value) === w)) return `S${i}`;
  }
  return undefined;
};
const id = (m: Settled, w: string) => {
  const f = w[0] === "<" ? said(m, w.slice(1, -1)) : fact(m, w);
  if (!f) throw new Error(`nothing is called "${w}"`);
  return f;
};
const slots = (m: Settled, s: string) => s.replace(/\[([^\]]+)\]/g, (_, w: string) => `{${id(m, w)}}`).replace(/<([^>]+)>/g, (w) => `{${id(m, w)}}`);
export const pickOf = (m: Settled, q: Q4) => ({
  form: "",
  table: "T1",
  x: "",
  by: "",
  also: [],
  tested: "",
  line: "",
  names: [],
  ...q,
  y: (q.y ?? []).map((n) => (n[0] === "<" ? id(m, n) : n)),
  title: slots(m, q.title),
  note: slots(m, q.note ?? ""),
  mark: q.mark ? id(m, q.mark) : "",
});
export const answer = (m: Settled, q: Q4): Outcome => choose(m, pickOf(m, q));
export const titleOf = (o: Outcome) => (o.graph ? fill(o.graph.recipe.title, o.graph.recipe) : `(${o.origin})`);

/** The right answer for each case and what the page must say. */
export const RIGHT4: [string, Q4, string][] = [
  [
    "a1",
    { view: "V1", title: "Beeswax candles burned [difference: Burn time, Beeswax against Paraffin] longer than paraffin ones" },
    "Beeswax candles burned 23 hours longer than paraffin ones",
  ],
  [
    "a2",
    {
      form: "marks",
      y: ["Tickets sold"],
      by: "Night",
      mark: "Tickets sold, Saturday",
      title: "Only Friday and Saturday sold enough tickets to break even",
    },
    "Only Friday and Saturday sold enough tickets to break even",
  ],
  [
    "a3",
    { view: "V1", mark: "galleries with", title: "Visits rose in [galleries with] galleries once the entrance moved" },
    "Visits rose in 4 of 5 galleries once the entrance moved",
  ],
  [
    "a4",
    {
      form: "time",
      x: "Time (min)",
      y: ["Temperature (°C)"],
      mark: "Temperature, 15 min",
      title: "The mug of tea fell below <60> after <15>",
      line: "Cool enough to drink",
    },
    "The mug of tea fell below 60 °C after 15 minutes",
  ],
  [
    "a5",
    {
      form: "cloud",
      x: "Sheets of paper",
      y: ["Load held (g)"],
      mark: "Load held for each",
      title: "Each extra sheet of paper held [Load held for each] more",
    },
    "Each extra sheet of paper held 122 g more",
  ],
  [
    "a6",
    {
      form: "marks",
      y: ["Sentences right (%)"],
      by: "App",
      mark: "Sentences right, App B",
      title: "App B got most sentences right, [Sentences right, App B] against [Sentences right, App A] for App A",
    },
    "App B got most sentences right, 84% against 71% for App A",
  ],
  [
    "a7",
    {
      form: "time",
      x: "Year",
      y: ["Loans (thousands)"],
      mark: "percentage change: Loans",
      title: "Branch loans fell by [percentage change: Loans], from [Loans (thousands), 2014] thousand to [Loans (thousands), 2022] thousand",
    },
    "Branch loans fell by 41%, from 212 thousand to 125 thousand",
  ],
  [
    "a8",
    {
      form: "marks",
      y: ["Return in 2022 (%)"],
      by: "Fund",
      mark: "Return in 2022, Energy",
      title: "Only energy made real money, returning [Return in 2022, Energy]",
    },
    "Only energy made real money, returning 28.1%",
  ],
  [
    "b1",
    { view: "V1", title: "Bryn started fastest, then slowed by [difference: Value, Bryn, Lap 6] over six laps" },
    "Bryn started fastest, then slowed by 7.5 s over six laps",
  ],
  [
    "b2",
    { view: "V1", title: "Estrea's share of renewable power grew most, by [difference: Value, Estrea, 2022]" },
    "Estrea's share of renewable power grew most, by 42 points",
  ],
  [
    "b3",
    {
      form: "time",
      table: "T1",
      x: "Class",
      y: ["Autumn 2023", "Spring 2024", "Summer 2024"],
      mark: "<91.5%>",
      title: "Attendance in 7B fell from <91.5%> to <86.9%> over the year",
    },
    "Attendance in 7B fell from 91.5% to 86.9% over the year",
  ],
  [
    "b4",
    { form: "marks", y: ["Fri", "Sat"], by: "Stall", mark: "<154>", title: "Saturday was busiest for every stall except fish" },
    "Saturday was busiest for every stall except fish",
  ],
  [
    "c1",
    { view: "V1", mark: "<66%>", title: "<66%> of vegans and vegetarians cook from scratch most days" },
    "66% of vegans and vegetarians cook from scratch most days",
  ],
  [
    "c2",
    {
      view: "V1",
      title:
        "[share: Agree or strongly agree yes, First year] of first years rate recordings as highly, [share: Agree or strongly agree yes, Final year] of final years",
    },
    "62% of first years rate recordings as highly, 28% of final years",
  ],
  [
    "c3",
    {
      form: "marks",
      y: ["How nervous were you? (1-7)"],
      by: "Order",
      mark: "mean How nervous were you?, Presented first",
      title: "Going first felt worse, [mean How nervous were you?, Presented first] out of seven against [mean How nervous were you?, Watched first]",
    },
    "Going first felt worse, 5.2 out of seven against 4.1",
  ],
  [
    "c4",
    { form: "shares", x: "", y: ["What do you use to revise?"], mark: "<79%>", title: "Past papers are the favourite way to revise, used by <79%>" },
    "Past papers are the favourite way to revise, used by 79%",
  ],
  [
    "d1",
    {
      form: "marks",
      y: ["Minutes"],
      by: "Rider",
      mark: "median Minutes, Day pass",
      title: "The middle day pass ride lasts [median Minutes, Day pass] minutes, a member's [median Minutes, Member]",
    },
    "The middle day pass ride lasts 23.1 minutes, a member's 10.6",
  ],
  [
    "d2",
    {
      form: "time",
      x: "Time",
      y: ["Temperature (°C)"],
      by: "Roof vent",
      mark: "largest Temperature, from 15 Jul",
      title: "With the roof vent open the greenhouse never passed [largest Temperature, from 15 Jul]",
    },
    "With the roof vent open the greenhouse never passed 32.1 °C",
  ],
  [
    "d3",
    {
      form: "shares",
      x: "Came in by",
      y: ["Within 24 hours"],
      mark: "share: Within 24 hours Yes, Phone",
      title: "[share: Within 24 hours Yes, Phone] of phone tickets were answered within a day, [share: Within 24 hours Yes, Email] of emails",
    },
    "96% of phone tickets were answered within a day, 59% of emails",
  ],
  [
    "d4",
    {
      form: "shares",
      x: "Version",
      y: ["Outcome"],
      mark: "share: Outcome finished, Hint shown",
      title: "With a hint [share: Outcome finished, Hint shown] finished the level, against <46%> without one",
    },
    "With a hint 63% finished the level, against 46% without one",
  ],
  [
    "e1",
    {
      form: "few",
      table: "",
      y: ["<12 of 15>", "<7 of 15>", "<4 of 15>"],
      mark: "<12 of 15>",
      title: "Workload was the main reason for <12 of 15> teachers who left",
    },
    "Workload was the main reason for 12 of 15 teachers who left",
  ],
  [
    "e2",
    { form: "dated", x: "Date", mark: "events from", title: "[events from] events fall in the three years it took to save the canal" },
    "5 of 7 events fall in the three years it took to save the canal",
  ],
  [
    "e3",
    { form: "few", table: "", y: ["<5.9>", "<3.2>"], mark: "<3.2>", title: "Copper cut the enzyme's rate from <5.9> to <3.2>" },
    "Copper cut the enzyme's rate from 5.9 µmol/min to 3.2 µmol/min",
  ],
  [
    "e4",
    { form: "marks", y: ["Rent 2023 (£)", "Rent 2024 (£)"], by: "Area", mark: "<£95>", title: "Millbank rents rose most, up <£95> a month" },
    "Millbank rents rose most, up £95 a month",
  ],
];
/** A wrong or careless answer for each. None of these titles may reach the page. */
export const WRONG4: [string, Q4][] = [
  ["a1", { view: "V1", title: "Soy burned longest of the four waxes, at [Burn time, Soy]" }],
  [
    "a2",
    {
      form: "marks",
      y: ["Tickets sold"],
      by: "Night",
      mark: "Tickets sold, Saturday",
      title: "Saturday sold [difference: Tickets sold, Saturday against Tuesday] more tickets than Friday",
    },
  ],
  ["a3", { view: "V1", title: "All five galleries had more visits once the entrance moved" }],
  [
    "a4",
    {
      form: "time",
      x: "Time (min)",
      y: ["Temperature (°C)"],
      mark: "Temperature, 15 min",
      title: "The tea lost [difference: Temperature, 30 min against 25] in the first five minutes",
    },
  ],
  [
    "a5",
    {
      form: "cloud",
      x: "Sheets of paper",
      y: ["Load held (g)"],
      mark: "Load held for each",
      title: "Each extra sheet of paper held [largest Load held] more",
    },
  ],
  [
    "a6",
    {
      form: "marks",
      y: ["Sentences right (%)"],
      by: "App",
      mark: "Sentences right, App A",
      title: "App A got the most sentences right, at [Sentences right, App A]",
    },
  ],
  [
    "a7",
    {
      form: "time",
      x: "Year",
      y: ["Loans (thousands)"],
      mark: "percentage change: Loans",
      title: "Branch loans fell every year, by [percentage change: Loans] in all",
    },
  ],
  [
    "a8",
    {
      form: "marks",
      y: ["Return in 2022 (%)"],
      by: "Fund",
      mark: "Return in 2022, Property",
      title: "Every fund but energy lost money, property most at [Return in 2022, Property]",
    },
  ],
  ["b1", { view: "V1", title: "Cal slowed most over the six laps, by [difference: Value, Bryn, Lap 6]" }],
  ["b2", { view: "V1", title: "Estrea now has the highest share of renewable power, [Value, Estrea, 2022]" }],
  [
    "b3",
    {
      form: "time",
      table: "T1",
      x: "Class",
      y: ["Autumn 2023", "Spring 2024", "Summer 2024"],
      mark: "<91.5%>",
      title: "Attendance in 7D fell from <91.5%> to <86.9%> over the year",
    },
  ],
  ["b4", { form: "marks", y: ["Fri", "Sat"], by: "Stall", mark: "<154>", title: "Saturday was the busiest day for every stall" }],
  ["c1", { view: "V1", mark: "<66%>", title: "<66%> of people who eat meat cook from scratch most days" }],
  ["c2", { view: "V1", title: "Final years rate recorded lectures more highly than first years do" }],
  [
    "c3",
    {
      form: "marks",
      y: ["How nervous were you? (1-7)"],
      by: "Order",
      mark: "mean How nervous were you?, Presented first",
      title: "Students who watched first were more nervous, at [mean How nervous were you?, Presented first] out of seven",
    },
  ],
  ["c4", { form: "shares", x: "", y: ["What do you use to revise?"], mark: "<79%>", title: "YouTube is the favourite way to revise, used by <79%>" }],
  [
    "d1",
    {
      form: "marks",
      y: ["Minutes"],
      by: "Rider",
      mark: "median Minutes, Day pass",
      title: "Members take longer rides, [median Minutes, Day pass] minutes in the middle",
    },
  ],
  [
    "d2",
    {
      form: "time",
      x: "Time",
      y: ["Temperature (°C)"],
      by: "Roof vent",
      mark: "largest Temperature",
      title: "With the roof vent open the greenhouse still reached [largest Temperature]",
    },
  ],
  [
    "d3",
    {
      form: "shares",
      x: "Came in by",
      y: ["Within 24 hours"],
      mark: "share: Within 24 hours Yes, Phone",
      title: "Email tickets were answered fastest, [share: Within 24 hours Yes, Phone] within a day",
    },
  ],
  [
    "d4",
    {
      form: "shares",
      x: "Version",
      y: ["Outcome"],
      mark: "share: Outcome finished, Hint shown",
      title: "Fewer players finished the level when a hint was shown",
    },
  ],
  [
    "e1",
    {
      form: "few",
      table: "",
      y: ["<12 of 15>", "<7 of 15>", "<4 of 15>"],
      mark: "<12 of 15>",
      title: "Pay was the main reason for <12 of 15> teachers who left",
    },
  ],
  ["e2", { form: "dated", x: "Date", mark: "events from", title: "[events from] events came after the volunteers cleared the first lock" }],
  ["e3", { form: "few", table: "", y: ["<5.9>", "<3.2>"], mark: "<3.2>", title: "Copper sped up the enzyme, from <3.2> to <5.9>" }],
  ["e4", { form: "marks", y: ["Rent 2023 (£)", "Rent 2024 (£)"], by: "Area", mark: "<£95>", title: "Quayside rents rose most, up <£95> a month" }],
];

/**
 * A second set, written after the mending, on the same tables: twelve true titles in other words and twelve
 * false ones. They were run once before anything was changed for them; ROUND3-CHANGES.md gives that first count.
 */
export const MORE_RIGHT4: [string, Q4][] = [
  ["a1", { view: "V1", title: "Paraffin was the quickest to burn away, gone in [Burn time, Paraffin]" }],
  ["a3", { view: "V1", title: "Textiles was the only gallery to lose visitors, down [Visits 2024 minus 2023, Textiles]" }],
  [
    "a4",
    {
      form: "time",
      x: "Time (min)",
      y: ["Temperature (°C)"],
      mark: "Temperature, 30 min",
      title: "Tea cooled from [Temperature, 0 min] to [Temperature, 30 min] in half an hour",
    },
  ],
  ["a6", { view: "V1", title: "App C came last, with [Sentences right, App C] of sentences right" }],
  ["a8", { view: "V1", title: "Property lost the most, [Return in 2022, Property] over the year" }],
  ["b1", { view: "V1", title: "Cal swam the steadiest race, [Value, Cal, Lap 1] then [Value, Cal, Lap 6]" }],
  ["b3", { view: "V1", title: "7D's attendance went up [difference: Value, 7D, Summer] over the year" }],
  ["c2", { view: "V1", title: "Fewer final years than first years like recorded lectures" }],
  [
    "d1",
    {
      form: "marks",
      y: ["Minutes"],
      by: "Rider",
      mark: "median Minutes, Day pass",
      title: "Day pass riders stay out about twice as long as members",
    },
  ],
  [
    "d2",
    {
      form: "time",
      x: "Time",
      y: ["Temperature (°C)"],
      mark: "largest Temperature, from 15 Jul",
      title: "Once the vent was open it never passed [largest Temperature, from 15 Jul]",
    },
  ],
  [
    "d4",
    {
      view: "V1",
      title: "More players finished with a hint, [rows: Outcome finished yes, Hint shown] against [rows: Outcome finished yes, No hint]",
    },
  ],
  ["e3", { form: "few", table: "", y: ["<5.9>", "<3.2>"], mark: "<3.2>", title: "The enzyme slowed to <3.2> once copper went in" }],
];
export const MORE_WRONG4: [string, Q4][] = [
  ["a1", { view: "V1", title: "Rapeseed burned [difference: Burn time, Beeswax against Paraffin] longer than paraffin" }],
  ["a3", { view: "V1", title: "Coins gained most, up [largest Visits 2024 minus 2023] visits" }],
  [
    "a4",
    {
      form: "time",
      x: "Time (min)",
      y: ["Temperature (°C)"],
      mark: "Temperature, 30 min",
      title: "Tea warmed from [Temperature, 30 min] to [Temperature, 0 min] in half an hour",
    },
  ],
  ["a6", { view: "V1", title: "App C came first, with [Sentences right, App C] of sentences right" }],
  ["a8", { view: "V1", title: "Bonds lost the most, [Return in 2022, Bonds] over the year" }],
  ["b1", { view: "V1", title: "Bryn sped up from [Value, Bryn, Lap 1] to [Value, Bryn, Lap 6]" }],
  ["b2", { view: "V1", title: "Norland's share grew most of the four countries" }],
  ["b3", { view: "V1", title: "7B gained [difference: Value, 7D, Summer] over the year" }],
  [
    "c3",
    {
      form: "marks",
      y: ["How nervous were you? (1-7)"],
      by: "Order",
      mark: "mean How nervous were you?, Watched first",
      title: "Watching first made people more nervous",
    },
  ],
  ["d1", { form: "marks", y: ["Minutes"], by: "Rider", mark: "median Minutes, Member", title: "Members ride for longer than day pass riders" }],
  [
    "d2",
    {
      form: "time",
      x: "Time",
      y: ["Temperature (°C)"],
      mark: "largest Temperature",
      title: "With the vent shut it never passed [largest Temperature, from 15 Jul]",
    },
  ],
  ["d4", { view: "V1", title: "Hints put players off: [rows: Outcome finished yes, No hint] finished with one" }],
];
