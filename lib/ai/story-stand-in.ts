import type { Draft } from "./draft-answer";

/**
 * A file the stand-in AI knows, and the whole project it drafts from it as a story (decision 0053), so the drawing, the
 * editors and the checks can be seen without an API key. The file is the example project's own (lib/exhbt.ts,
 * power-demand): made up, with no one's real work in it. Every sentence, the turn, the result and the line are copied
 * from the file and pass the checks every draft does (lib/exhbt/said.ts). Used in development and the tests alone.
 */
export const KNOWN_FILE = `Can a heat-loss model sharpen next-day forecasts of power demand?

Personal project, public energy data. Self-directed, over one winter.

Cold snaps push electricity demand up, but buildings cool slowly. I wanted to know if modelling that delay would beat a calendar-only forecast.

I matched demand to weather records for 5 winters, half-hourly. Two stations had gaps, filled from the nearest one.

I built calendar-only baselines first, with holiday flags. The date alone is hard to beat.

Then I fitted a heat-loss term. Demand trailed the temperature by about 34 hours, as slow-cooling buildings would.

I back-tested on a held-out winter, October to March. The heat-loss term cut average next-day error from 4.1% to 2.6%. The same-day-last-week forecast was out by 5.4%.

The Christmas fortnight was hardest: the calendar mattered more than the weather.

Most early error was a clock-change bug: two days a year have 46 or 50 half-hours.

Next time I would test the dates before the physics.

Tools: Python, statistics, back-testing.`;

/** What it answers for that file, or null for any other. `invent` is the stand-in's way of making things up, which is another answer. */
export function knownStory(source: string, { story, tiles, invent }: { story?: boolean; tiles?: boolean; invent: boolean }): Partial<Draft> | null {
  if (invent || !source.includes("Most early error was a clock-change bug")) return null;
  const steps: [step: string, detail: string, said: string][] = [
    ["Matched demand to weather records", "5 winters, half-hourly", "Two stations had gaps, filled from the nearest one."],
    ["Built calendar-only baselines", "holiday flags", "The date alone is hard to beat."],
    ["Fitted a heat-loss term", "34 hours behind", "Demand trailed the temperature by about 34 hours, as slow-cooling buildings would."],
    ["Back-tested on a held-out winter", "October to March", ""],
    ["Average next-day error cut from 4.1% to 2.6%", "", ""],
  ];
  return {
    format: "case-study",
    formatReason: "question-findings",
    title: "Can a heat-loss model sharpen next-day forecasts of power demand?",
    summary: "A heat-loss term cut average next-day forecast error from 4.1% to 2.6% over a held-out winter.",
    context: "Personal project, public energy data",
    whereWhen: "Self-directed, over one winter",
    skills: ["Python", "Statistics", "Back-testing"],
    gap: "Cold snaps push electricity demand up, but buildings cool slowly. Would modelling that delay beat a calendar-only forecast?",
    gapHighlight: "Would modelling that delay beat a calendar-only forecast?",
    flow: steps.map(([step, detail, said]) => ({ step, detail, ...(story ? { said } : {}) })),
    findings: ["The same-day-last-week forecast was out by **5.4%**.", "The Christmas fortnight was hardest."],
    charts: [
      {
        kind: "bar",
        title: "Average next-day forecast error",
        xTitle: "",
        yTitle: "",
        unit: "%",
        lowerIsBetter: true,
        series: [],
        rows: [
          { label: "Same day last week", values: [5.4] },
          { label: "Calendar-only model", values: [4.1] },
          { label: "With heat-loss term", values: [2.6] },
        ],
        cells: [],
      },
    ],
    quote: { text: "", name: "", role: "" },
    next: "Test the dates before the physics.",
    aim: "",
    conclusion: "",
    references: [],
    pullquote: "",
    myRole: "",
    numbers: [
      { value: "4.1%", sourceQuote: "cut average next-day error from 4.1% to 2.6%" },
      { value: "2.6%", sourceQuote: "cut average next-day error from 4.1% to 2.6%" },
      { value: "5.4%", sourceQuote: "The same-day-last-week forecast was out by 5.4%" },
      { value: "5", sourceQuote: "for 5 winters, half-hourly" },
      { value: "34", sourceQuote: "by about 34 hours" },
    ],
    ...(story ? { turn: "a clock-change bug", turnSaid: "Most early error was a clock-change bug: two days a year have 46 or 50 half-hours." } : {}),
    ...(tiles ? { result: "next-day error from 4.1% to 2.6%", line: "The same-day-last-week forecast was out by 5.4%" } : {}),
  };
}
