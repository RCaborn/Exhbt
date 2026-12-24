import { WINTER_DAYS } from "@/lib/front/example-data";
import { WeekHand } from "./WinterWeek";

const CAP = 1000; // hundredths of a per cent: the top of the graph
const DAYS = WINTER_DAYS.heat.length;
const TICKS = [31, 61, 92, 123, 151]; // the first of each month after October
const x = (i: number) => i * 10 + 5;
const y = (v: number) => CAP - Math.min(v, CAP);
const each = (l: readonly number[], f: (i: number, v: number) => string) => l.map((v, i) => f(i, v)).join("");
const mean = (l: readonly number[]) => (l.reduce((a, b) => a + b, 0) / l.length / 100).toFixed(1);

/**
 * How far off each forecast was on each of the 182 days: one drawing, stretched to its box, with its words beside it. The
 * line from the CV runs into the average it ends on. The days over the top are drawn at it, and it says how many there are.
 */
export function WinterPlot() {
  const { calendar, heat } = WINTER_DAYS;
  const [was, now] = [mean(calendar), mean(heat)];
  const over = calendar.filter((v, i) => Math.max(v, heat[i]!) > CAP).length;
  const most = (Math.max(...calendar, ...heat) / 100).toFixed(1);
  const less = (Number(was) - Number(now)).toFixed(1);
  const dots = (l: readonly number[]) => each(l, (i, v) => `M${x(i)} ${y(v)}h0`);
  return (
    <figure className="front-winter" style={{ "--was": Number(was) / 10, "--now": Number(now) / 10 } as React.CSSProperties}>
      <WeekHand>
        <svg viewBox={`0 0 ${DAYS * 10} ${CAP}`} preserveAspectRatio="none" aria-hidden focusable="false">
          <path className="front-winter-stem" d={each(calendar, (i, v) => `M${x(i)} ${y(heat[i]!)}V${y(v)}`)} />
          <path className="front-winter-was" d={dots(calendar)} />
          <path className="front-winter-edge" d={dots(heat)} />
          <path className="front-winter-now" d={dots(heat)} />
        </svg>
      </WeekHand>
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
          <span>With heat loss</span>
        </span>
      </div>
      <div className="front-winter-days" aria-hidden>
        {TICKS.map((t) => (
          <i key={t} style={{ left: `${((t / DAYS) * 100).toFixed(2)}%` }} />
        ))}
        <span>October</span>
        <span>{DAYS} days</span>
        <span>March</span>
      </div>
      <figcaption className="sr-only">
        Forecast error on each of {DAYS} days, October to March. The average was {was}% for “Calendar only” and {now}% for “With heat loss”, {less} points lower. {over} days went over{" "}
        {CAP / 100}%, the highest {most}%.
      </figcaption>
    </figure>
  );
}
