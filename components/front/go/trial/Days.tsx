import { Address, ExampleLine } from "@/components/front/Alex";
import { planLooks } from "@/components/front/looks";
import { SmallGraphs, SmallPage } from "@/components/front/SmallPage";
import { TRIAL_DAYS, TRIAL_PLAN } from "@/lib/entitlements";
import { NOT_FOUND, NOT_FOUND_WHY } from "@/lib/not-found-words";
import { DAY_AFTER, onDay, STILL_YOURS } from "@/lib/trial-words";
import { DayPick } from "./DayPick";
import "./trial.css";

const ID = "go-days";
const AFTER = "after";
const DAYS = Array.from({ length: TRIAL_DAYS }, (_, i) => String(i + 1));
/** What stands for the chosen day is shown, and for the others isn't. */
const SHOWS = [...DAYS, AFTER].map((d) => `#${ID}:has([value="${d}"]:checked) [data-day~="${d}"]`).join(",") + "{display:block}";

/**
 * /go/trial's picture: what an employer who opens the address sees on each day of the trial, and on the day after, when the page no
 * longer opens for them. The days are radio buttons and the stylesheet does the showing, so it needs no script and nothing moves.
 * They are counted and not dated, because strangers share a finished copy of the page (lib/edge-copies.ts).
 */
export async function Days() {
  const look = (await planLooks())[TRIAL_PLAN];
  return (
    <section className="front-wrap go-days" id={ID} aria-labelledby="go-days-title">
      <style dangerouslySetInnerHTML={{ __html: SHOWS }} />
      <SmallGraphs />
      <div className="go-days-say">
        <h2 id="go-days-title" className="front-h2">
          What an employer sees, day by day
        </h2>
        <DayPick days={[...DAYS.map((id) => ({ id, label: `Day ${id}` })), { id: AFTER, label: "After", says: "After the trial" }]} />
      </div>
      <div className="go-days-see">
        <div className="go-days-pic" data-nosnippet="">
          <Address on="white" />
          <div data-day={DAYS.join(" ")}>
            <SmallPage theme={look} order={["power-demand", "small-planets", "galaxy-distances", "volunteer-rota"]} />
          </div>
          <div data-day={AFTER} className="go-days-gone">
            <p>{NOT_FOUND}</p>
            <p>{NOT_FOUND_WHY}</p>
          </div>
        </div>
        <ExampleLine />
      </div>
      <div className="go-days-line" aria-live="polite">
        {DAYS.map((d) => (
          <p key={d} data-day={d}>
            {onDay(Number(d))}
          </p>
        ))}
        <div data-day={AFTER}>
          <p>{DAY_AFTER}</p>
          <p>{STILL_YOURS}</p>
        </div>
      </div>
    </section>
  );
}
