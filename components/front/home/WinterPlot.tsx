import { comes } from "@/components/graphs/meets";
import { WINTER_DAYS } from "@/lib/front/example-data";
import { WINTER_ENDS } from "@/lib/front/example-story";
import { graphVars } from "@/lib/graph-vars";
import { DEFAULT_THEME } from "@/lib/portfolio-themes";
import { DayHand } from "./WinterDay";
import { WeekHand } from "./WinterWeek";
import "./winter.css";

const CAP = 1000; // hundredths of a per cent: the top of the graph
const DAYS = WINTER_DAYS.heat.length;
const TICKS = [31, 61, 92, 123, 151]; // the first of each month after October
const x = (i: number) => i * 10 + 5;
const y = (v: number) => CAP - Math.min(v, CAP);
const each = (l: readonly number[], f: (i: number, v: number) => string) => l.map((v, i) => f(i, v)).join("");
const mean = (l: readonly number[]) => (l.reduce((a, b) => a + b, 0) / l.length / 100).toFixed(1);

/** How far into the graph the project's line narrows to the average's own, in pixels. */
const NARROWS = 24;

/**
 * How far off each forecast was on each of the 182 days: one drawing, stretched to its box, with its words beside it. The days
 * over the top are drawn at it, and it says how many there are. The project's line runs into the average it ended on, as the
 * story draws it (`told`, decision 0053) or as today's steps do.
 *
 *   told     inside a StoryLine
 *   reads    a day is named under a hand (WinterDay.tsx). Left out, there is Home's week to drag, which needs its Winter
 */
export function WinterPlot({ told = false, reads = false }: { told?: boolean; reads?: boolean }) {
  const { calendar, heat } = WINTER_DAYS;
  const [was, now] = [mean(calendar), mean(heat)];
  const over = calendar.filter((v, i) => Math.max(v, heat[i]!) > CAP).length;
  const most = (Math.max(...calendar, ...heat) / 100).toFixed(1);
  const less = (Number(was) - Number(now)).toFixed(1);
  const dots = (l: readonly number[]) => each(l, (i, v) => `M${x(i)} ${y(v)}h0`);
  const drawing = (
    <>
      {told && <span dangerouslySetInnerHTML={{ __html: comes({ x: NARROWS, y: CAP / 100 - Number(now), w: NARROWS, h: CAP / 100 }) }} />}
      <svg viewBox={`0 0 ${DAYS * 10} ${CAP}`} preserveAspectRatio="none" aria-hidden focusable="false">
        <path className="front-winter-stem" d={each(calendar, (i, v) => `M${x(i)} ${y(heat[i]!)}V${y(v)}`)} />
        <path className="front-winter-was" d={dots(calendar)} />
        <path className="front-winter-edge" d={dots(heat)} />
        <path className="front-winter-now" d={dots(heat)} />
      </svg>
    </>
  );
  return (
    <figure className="front-winter" data-told={told || undefined} style={{ "--was": Number(was) / 10, "--now": Number(now) / 10, "--front-many": graphVars(DEFAULT_THEME)["--g-soft"] } as React.CSSProperties}>
      {reads ? (
        <DayHand days={{ from: WINTER_DAYS.from, calendar, heat }} top={CAP}>
          {drawing}
        </DayHand>
      ) : (
        <WeekHand>{drawing}</WeekHand>
      )}
      <div className="front-winter-words" aria-hidden>
        <span data-at="top">
          <span>{over} days</span> <span>over {CAP / 100}%</span>
        </span>
        <span data-at="was">
          <span>Calendar only</span> <b>{was}%</b>
        </span>
        <span data-at="less">{less} points</span>
        <span data-at="now">
          <b>
            <mark>{now}%</mark>
          </b>
          <span>With heat&nbsp;loss</span>
        </span>
      </div>
      <div className="front-winter-days" aria-hidden>
        {TICKS.map((t) => (
          <i key={t} style={{ left: `${((t / DAYS) * 100).toFixed(2)}%` }} />
        ))}
        <span>{WINTER_ENDS[0]}</span>
        <span>{DAYS} days</span>
        <span>{WINTER_ENDS[1]}</span>
      </div>
      <figcaption className="sr-only">
        Forecast error on each of {DAYS} days, {WINTER_ENDS.join(" to ")}. The average was {was}% for “Calendar only” and {now}% for “With heat loss”, {less} points lower. {over} days went over{" "}
        {CAP / 100}%, the highest {most}%.
      </figcaption>
    </figure>
  );
}
