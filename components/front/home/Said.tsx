import type { CSSProperties } from "react";
import { storyVars } from "@/components/exhbt/story-look";
import { ExampleLine } from "@/components/front/Alex";
import { StoryPlace } from "@/components/front/StoryPlace";
import { CV_PROJECT_LINE, demoOwner } from "@/lib/exhbt";
import { WINTER_DAYS } from "@/lib/front/example-data";
import { FIRST_WEEK, hoursOf, linesOf } from "@/lib/front/week";
import { WINTER_HOURS } from "@/lib/front/winter-hours";
import { graphVars } from "@/lib/graph-vars";
import { frontGraphs, frontStory } from "@/lib/front/preview";
import { DEFAULT_THEME } from "@/lib/portfolio-themes";
import { WeekStrip, Winter } from "./WinterWeek";
import { WinterPlot } from "./WinterPlot";
import "./said.css";

/** The line a CV would give the project. Made up, waits for Alex's yes (decision 0038). */
const LINE = "Next-day forecasts of power demand.";

/**
 * "A CV says it." and "An exhbt shows it.": one line of a CV, and the project it stands for, joined by the line that runs
 * through the project's steps. With graphs on, the winter it forecast is under the steps, with a week to drag. `graphs` and
 * `told` are the switches, which only /dev/front/home says for itself.
 */
export function Said({ graphs = frontGraphs(), told = frontStory() }: { graphs?: boolean; told?: boolean }) {
  const g = graphVars(DEFAULT_THEME);
  const days = { from: WINTER_DAYS.from, calendar: WINTER_DAYS.calendar, heat: WINTER_DAYS.heat };
  const story = (
    <>
      <StoryPlace told={told} graph={graphs ? <WinterPlot told={told} /> : undefined} />
      {graphs && <WeekStrip first={linesOf(hoursOf(WINTER_HOURS), FIRST_WEEK)} />}
    </>
  );
  return (
    <section className="front-wrap front-said" data-told={told || undefined} style={{ "--front-many": g["--g-soft"], ...(told && storyVars(DEFAULT_THEME)) } as CSSProperties}>
      <h2 className="front-h2">A CV says it.</h2>
      <div className="front-cv" aria-hidden data-nosnippet="">
        <p className="front-cv-name">{demoOwner.name}</p>
        <div>
          <p className="front-cv-head">Education</p>
          <p>{demoOwner.course}</p>
        </div>
        <div className="front-cv-projects">
          <p className="front-cv-head">Projects</p>
          <p>{CV_PROJECT_LINE}</p>
          <p className="front-cv-line">
            <mark>{LINE}</mark>
            <i />
          </p>
        </div>
      </div>
      <h2 className="front-h2">An exhbt shows it.</h2>
      {/* No box of its own: the story and the week stand in the section's columns. */}
      <div className="contents" data-nosnippet="">
        {graphs ? <Winter days={days}>{story}</Winter> : story}
      </div>
      <div className="front-said-fact">
        <ExampleLine />
      </div>
    </section>
  );
}
