import type { CSSProperties } from "react";
import { ESSAY_DATES } from "@/lib/front/example-data";

const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const FIRST = day(ESSAY_DATES[0]!.day), LAST = day(ESSAY_DATES.at(-1)!.day);
/** Where a day lies between the first date and the last, in per cent. */
const place = (iso: string) => Math.round(((day(iso) - FIRST) / (LAST - FIRST)) * 1000) / 10;

/** The dates the title is about. The commission has two, and one name does for both. */
const LOUD = ["Fire", "Commission reports", "Election"];
const QUIET = "Commission appointed";

/** The least room between two names down a phone's line, in per cent of it: a little over one line of type. */
const APART = 6.4;

const spoken = (d: (typeof ESSAY_DATES)[number]) => (d.year ? d.day.slice(0, 4) : new Date(day(d.day)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }));

/** An essay's dates on a line, to scale: down a phone, across a laptop. */
export function Dates() {
  const named = ESSAY_DATES.filter((d) => d.what !== QUIET);
  // Names stay beside their dates where there is room, and move up the line to keep clear of the next one where there isn't.
  const names = named.map((d) => place(d.day));
  for (let i = names.length - 2; i >= 0; i--) names[i] = Math.min(names[i]!, names[i + 1]! - APART);
  let step = 0;
  const [, census, cut] = ESSAY_DATES;
  return (
    <div className="front-dates">
      {["1867", "1870", "1875", "1880", "1884"].map((y) => (
        <span key={y} className="front-dates-year" data-last={y === "1884" || undefined} style={{ "--p": `${y === "1884" ? 100 : place(`${y}-01-01`)}%` } as CSSProperties} aria-hidden>
          {y}
        </span>
      ))}
      <span className="front-dates-gap" style={{ "--p": `${(place(census!.day) + place(cut!.day)) / 2}%`, "--from": `${place(census!.day)}%` } as CSSProperties} aria-hidden>
        5-year gap
      </span>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden focusable="false">
        <path d={named.map((d, i) => `M0 ${place(d.day)}H25L75 ${Math.round(names[i]! * 10) / 10}H100`).join("")} />
        <path d={`M55 ${place(census!.day) + 2}V${place(cut!.day) - 2}`} />
      </svg>
      <ol>
        {named.map((d, i) => {
          const loud = LOUD.includes(d.what);
          // Across a laptop the last four are close together, so each name hangs lower than the one before it.
          const low = loud || i === named.length - 1 ? ++step : 0;
          return (
            <li key={d.what} data-loud={loud || undefined} style={{ "--p": `${place(d.day)}%`, "--name": `${Math.round(names[i]! * 10) / 10}%`, "--low": low } as CSSProperties}>
              {d.what === "Commission reports" ? "Commission" : d.what}
              <span className="sr-only">, {spoken(d)}</span>
            </li>
          );
        })}
      </ol>
      {ESSAY_DATES.map((d) => (
        <i key={d.what} data-loud={LOUD.includes(d.what) || undefined} style={{ "--p": `${place(d.day)}%` } as CSSProperties} />
      ))}
    </div>
  );
}
