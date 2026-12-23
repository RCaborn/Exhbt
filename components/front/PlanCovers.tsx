import type { CSSProperties, ReactNode } from "react";
import { Lock } from "lucide-react";
import type { ExampleKey } from "@/lib/front/example-graphs";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { Address } from "./Alex";
import { SmallPage } from "./SmallPage";

/*
 * What each plan gives, as a picture over its name on Pricing: a page only you can see, a page at its address and a page for
 * each job. Free's and Max's can be pressed. They are a checkbox and three radios, so they work before any script has
 * loaded and send none. The page needs <SmallGraphs /> before them.
 */

/** The ground behind a page: between that look's own ground and its line, or for a white look a little of its own colour. */
const behind = ({ palette: p }: PortfolioTheme) =>
  ({ "--shot-ground": p.ground === "#ffffff" ? `color-mix(in srgb, ${p.ground} 88%, ${p.avatar})` : `color-mix(in srgb, ${p.ground}, ${p.line})` }) as CSSProperties;

function Shot({ look, className = "", dark, children }: { look?: PortfolioTheme; className?: string; dark?: boolean; children: ReactNode }) {
  return (
    <div className={`front-shot ${className}`.trim()} style={look && behind(look)} data-over-dark={dark || undefined}>
      {children}
    </div>
  );
}

/** Free: the page is under glass. A press slides the glass down, and another puts it back. */
export function FreeCover({ look }: { look: PortfolioTheme }) {
  return (
    <Shot>
      <SmallPage theme={look} />
      <input type="checkbox" id="front-cover" className="front-cover-in sr-only" aria-label="Only you can see it" defaultChecked />
      <label htmlFor="front-cover" className="front-cover glass-clear">
        <Lock aria-hidden />
        {/* These words go while the glass is down, so the box has them as its own name too. */}
        <span>Only you can see it</span>
      </label>
    </Shot>
  );
}

/** Premium: the glass is off, and holds the address. */
export function PremiumCover({ look }: { look: PortfolioTheme }) {
  return (
    <Shot look={look} className="front-shot-premium">
      <SmallPage theme={look} order={["power-demand", "small-planets", "galaxy-distances", "volunteer-rota"]} />
      <Address className="front-shot-pill" />
    </Shot>
  );
}

const JOBS: readonly { job: string; order: readonly ExampleKey[] }[] = [
  { job: "Graduate data scientist", order: ["small-planets", "galaxy-distances", "power-demand", "volunteer-rota"] },
  { job: "Energy analyst", order: ["power-demand", "small-planets", "galaxy-distances", "volunteer-rota"] },
  { job: "Volunteer coordinator", order: ["volunteer-rota", "power-demand", "small-planets", "galaxy-distances"] },
];

/** Max: the same page put in order for three jobs. A press anywhere brings the next one to the front. */
export function MaxCover({ look }: { look: PortfolioTheme }) {
  return (
    <Shot look={look} className="front-shot-max" dark>
      <div role="radiogroup" aria-label="A page for each job" className="front-fan">
        {JOBS.map(({ job }, i) => (
          <input key={job} type="radio" name="front-job" id={`front-job-${i}`} className="sr-only" aria-label={job} defaultChecked={i === 0} />
        ))}
        <div className="front-fan-pages">
          {JOBS.map(({ job, order }) => (
            <SmallPage key={job} theme={look} order={order} />
          ))}
        </div>
        {/* Each lies over the whole picture while the job before it is at the front. */}
        {JOBS.map(({ job }, i) => (
          <label key={job} htmlFor={`front-job-${i}`} className="front-fan-next" />
        ))}
        <div className="front-shot-pill glass-bar glass-behind glass-pill" aria-hidden>
          {JOBS.map(({ job }) => (
            <span key={job}>{job}</span>
          ))}
        </div>
      </div>
    </Shot>
  );
}
