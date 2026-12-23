import type { ExhbtDoc, FlowStep, RichText, Section } from "../../lib/exhbt/blocks";
import { byCode, readAll, settle } from "../../lib/graphs";
import { filesOf } from "../graphs";

/*
 * Projects that tell their story (decision 0053), each written from its own report in e2e/fixtures/graphs/samples, with the
 * graph code makes from its files. Between them they have every way the line can end: on a level over time, on a level
 * by the week, on the last of some dates, on a row of people, and on the words alone.
 */

const t = (s: string): RichText => [{ t: s }];
type Doc = Omit<Partial<ExhbtDoc>, "sections"> & { sections: unknown[]; flow: FlowStep[] };
const made = (d: Doc) => ({ schemaVersion: 2, story: true, context: "Degree project", whereWhen: "Second year, 2025", evidence: { kind: "link", label: "The report", href: "https://example.com/report" }, ...d }) as unknown as ExhbtDoc;

const found = (...items: string[]) => ({ id: "found", kind: "findings", items: items.map(t) });
const next = (s: string) => ({ id: "next", kind: "reflection", text: t(s) });
export const CHART = { kind: "beforeAfter", title: "Average forecast error", beforeLabel: "Calendar only", afterLabel: "With heat loss", lowerIsBetter: true, unit: "%", rows: [{ label: "Error", before: 4.1, after: 2.6 }] };

/** A sample's graph, as a project stores it: the recipe with its rows inside. */
export async function graphOf(dir: string): Promise<Section> {
  const g = byCode(settle(await readAll(filesOf(dir)))).graph!;
  return { id: "graph", kind: "graph", chart: CHART, recipe: { ...g.recipe, data: { in: g.data } } } as unknown as Section;
}

export const POWER: FlowStep[] = [
  { step: "Matched demand to weather records", detail: "5 winters, half-hourly" },
  { step: "Built calendar-only baselines", detail: "holiday flags" },
  { step: "Fitted a heat-loss term", detail: "34-hour thermal lag" },
  { step: "Back-tested on a held-out winter", turn: "A clock-change bug" },
  { step: "Error down from 4.1% to 2.6%" },
];
const POWER_TITLE = "Can a heat-loss model sharpen next-day forecasts of power demand?";
const POWER_WHY = t("Cold snaps push electricity demand up, but buildings cool slowly. Could modelling that delay beat a forecast made from the calendar?");
const POWER_NEXT = next("Most early error was a clock-change bug: two days a year have 46 or 50 half-hours. Next, test the dates before the physics.");
const POWER_FOUND = found("The gain is largest on the coldest ten days.", "Holiday flags matter less than the thermal lag.", "Errors cluster after sudden thaws.");
const POWER_SKILLS = ["Python", "Statistics", "Forecasting", "Physical modelling", "Back-testing"];

/** Every one of them, by its slug. */
export async function stories(): Promise<Record<string, ExhbtDoc>> {
  const [card, poster, act, signs] = await Promise.all(["08-marketing-loyalty-card", "07-nursing-handwashing", "09-history-schools-act", "10-design-charity-shop-signs"].map(graphOf));
  return {
    /** Levels over time: the line lands on the heatwave's. */
    card: made({
      title: "Did a stamp card bring a café more sales?",
      gap: t("The owner wanted more repeat visits without cutting prices. Would a free ninth drink do it?"),
      flow: [
        { step: "Typed up the till each evening", detail: "88 days of takings" },
        { step: "Launched the card", detail: "on 3 July" },
        { step: "Compared before and after", detail: "up 12.6%", turn: "Then I checked the weather", turnSaid: "Fourteen of the card's 45 days fell in a heatwave." },
        { step: "Took the hot days out", detail: "up 4.6%", said: "That's about £21 a day." },
        { step: "The heat sold more than the card did" },
      ],
      sections: [found("The card may have added £21 a day.", "What people spent each time hardly moved.", "By the last week a third of sales had a stamp."), card, next("Next, run it against a second café.")],
      skills: ["Spreadsheets", "Survey design", "Presenting to a client"],
    }),
    /** Levels by the week. The first box after the turn is long, so the details open instead of sitting beside. */
    poster: made({
      title: "Did a poster change how often nurses washed their hands?",
      gap: t("I kept seeing hand hygiene missed when the ward got busy."),
      flow: [
        { step: "Watched two wards", detail: "for 26 weeks", said: "One hour on each ward, once a week.", mine: true },
        { step: "Counted every chance to wash", detail: "2,337 of them", mine: true },
        { step: "Put a poster over each sink", detail: "in week 11", turn: "The gain slipped" },
        { step: "Split the weeks after it in two" },
        { step: "Up from 58.9% to 74.2%" },
      ],
      sections: [found("The first eight weeks reached 81.3%.", "Larch started lower and gained more."), poster, next("The gain slipped after eight weeks. Next, change the poster every month.")],
      skills: ["Audit", "Working with staff"],
    }),
    /** Dates, in the essay's layout. Seven steps, and a line that ends on the last date. */
    act: made({
      format: "essay",
      title: "Why did the Schools Act pass in 1884?",
      gap: t("The case for it had been made for seventeen years."),
      flow: [
        { step: "The grant cut", said: "Two schools in five lost their grant in a year." },
        { step: "The Lowe ruling", turn: "Yet no bill came", turnSaid: "Two rulings in ten years, and nothing changed in the House." },
        { step: "The mill fire", said: "The inquest named the locked schoolroom door." },
        { step: "The commission", said: "It heard 41 witnesses in a month." },
        { step: "The election", said: "Both parties promised a bill." },
        { step: "The fire, the commission and the election" },
      ],
      sections: [act, found("Long gaps in the 1870s, then a rush after the fire.")],
      skills: ["Archive research", "Argument"],
    }),
    /** People as circles: the line runs through the five who found it. */
    signs: made({
      title: "Finding the way in: new signs for a charity shop",
      gap: t("People tried the door when the shop was shut."),
      flow: [
        { step: "Took notices away", said: "One at a time, until the window made sense." },
        { step: "Sketched ideas", turn: "I crossed most of them out", turnSaid: "My tutor asked which would work with the lights off." },
        { step: "Hours by the handle", said: "People look there when they are about to push a door." },
        { step: "Timed six people per window" },
        { step: "Five of the six went straight to the door" },
      ],
      sections: [signs, found("The old window managed one of six.", "The client needed fewer signs."), next("Next, run the test on paper mock-ups first.")],
      skills: ["Signage", "User testing", "Typography"],
    }),
    /** A plain chart, which has no line of its own: the project's stops on the words. */
    power: made({ title: POWER_TITLE, gap: POWER_WHY, flow: POWER, sections: [POWER_FOUND, { id: "graph", kind: "graph", chart: CHART }, POWER_NEXT], skills: POWER_SKILLS }),
    /** No graph, no findings and nothing next. */
    bare: made({ title: POWER_TITLE, gap: POWER_WHY, flow: POWER.map((s) => ({ step: s.step })), sections: [], skills: [] }),
    /** Six long steps with everything they can hold, for one sheet of paper. */
    long: made({
      title: "Can a heat-loss model sharpen next-day forecasts of electricity demand?",
      gap: POWER_WHY,
      flow: [
        { step: "Matched half-hourly demand to weather records", detail: "five winters, 43,824 half-hours", said: "Two stations had gaps, which I filled from the nearest one that had a reading for that hour." },
        { step: "Built calendar-only baselines to beat", detail: "holidays and weekday flags", said: "Everything I tried later had to do better than these." },
        { step: "Fitted a heat-loss term to the buildings", detail: "34-hour thermal lag", said: "The lag was longer than I expected, so I checked it on two regions." },
        { step: "Back-tested on a winter it hadn't seen", detail: "October to March", turn: "A clock-change bug", turnSaid: "Most early error came from two days a year that have 46 or 50 half-hours." },
        { step: "Checked where the biggest misses fell", detail: "7 days over 10%" },
        { step: "Average error for the next day's demand fell from 4.1% to 2.6%" },
      ],
      sections: [POWER_FOUND, card, next("Next, test the dates before the physics.")],
      skills: POWER_SKILLS,
    }),
  };
}

/** The same story in another layout, with what that layout leads with. */
export const inLayout = (doc: ExhbtDoc, format: string): ExhbtDoc => {
  const picture = (id: string, more = {}) => ({ id, kind: "image", fileId: `file-${id}`, alt: "A plain grey picture", w: 1200, h: 800, ...more });
  const pictures = format === "before-after" ? [picture("one", { stage: "before" }), picture("two", { stage: "after" })] : ["gallery", "build", "event"].includes(format) ? [picture("one"), picture("two")] : [];
  return { ...doc, format, myRole: "I ran the tests", sections: [...pictures, ...doc.sections] } as unknown as ExhbtDoc;
};
