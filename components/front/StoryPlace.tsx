import type { ReactNode } from "react";
import { RichText } from "@/components/exhbt/RichText";
import { Findings, Part, Skills, StoryLine } from "@/components/exhbt/StoryLine";
import { demoExhbts } from "@/lib/exhbt";
import { FORMAT_COPY } from "@/lib/exhbt/formats";
import { foundTitle, type ExampleKey } from "@/lib/front/example-graphs";
import { POWER } from "@/lib/front/example-story";
import { frontStory } from "@/lib/front/preview";
import { DEFAULT_THEME } from "@/lib/portfolio-themes";
import { Bars } from "./Bars";
import { WinterPlot } from "./home/WinterPlot";
import "./story.css";

const HOW = "How it was done";

/** The question, with a word like "next-day" kept whole at the end of a line. */
const unbroken = (title: string) => title.split(/(\S+-\S+)/).map((w, i) => (i % 2 ? <span key={i}>{w}</span> : w));

/**
 * Where the three new pages show one project: the example's power forecast. Told (frontStory), it is the project's own story
 * (decision 0053), drawn by the parts a student's page is drawn by, with its line running into the winter it forecast.
 *
 *   graph      the graph it runs into. Left out, a day of the winter is named under a hand. Home's has a week to drag.
 *   whole      the project's question over it, and what comes after what was found: the other findings, what's next and the
 *              skills. Home shows the steps and the graph alone.
 *   marked     the step to put the highlighter on, by its words.
 *   heading    the level of its heading or headings, "h2" or "h3".
 *   notes      a line after each part: the question, the steps, what was found, and all that follows the graph. How to read an exhbt passes them,
 *              and its own stylesheet (how.css) stands them beside the parts.
 *
 * Until stories and graphs are on for everyone, today's steps and bars stand here instead (Steps).
 */
export function StoryPlace({ told = frontStory(), graph, whole = false, marked, heading = "h3", notes = [] }: { told?: boolean; graph?: ReactNode; whole?: boolean; marked?: string; heading?: "h2" | "h3"; notes?: readonly ReactNode[] }) {
  if (!told) return <Steps project="power-demand" graph={graph} question={whole} heading={heading} notes={notes} />;
  const copy = FORMAT_COPY["case-study"], Heading = heading;
  const note = (i: number) => notes[i] && <p className="front-note">{notes[i]}</p>;
  return (
    <article className="front-story">
      {whole && <Heading className="front-story-question">{unbroken(POWER.title)}</Heading>}
      {note(0)}
      {whole && (
        <p className="front-story-why">
          <RichText value={POWER.why} highlight />
        </p>
      )}
      <StoryLine
        story={POWER}
        theme={DEFAULT_THEME}
        label={HOW}
        heading={heading}
        marked={marked}
        goes={whole}
        below={note(1)}
        graph={
          <>
            {graph ?? <WinterPlot told reads />}
            {/* The story's own class, so the dots run on past the note. */}
            {notes[2] && <div className="st-also">{note(2)}</div>}
          </>
        }
      >
        {whole && (
          <>
            <Part kind="also" label="More findings" word="More findings" heading={heading}>
              <Findings said={POWER.also} />
            </Part>
            <Part kind="next" label={copy.reflection} word={copy.reflection} heading={heading}>
              <p>
                <RichText value={POWER.next} />
              </p>
            </Part>
            <Part kind="skills" label={copy.skills} word={copy.skills} heading={heading}>
              <Skills skills={POWER.skills} />
            </Part>
            {note(3)}
          </>
        )}
      </StoryLine>
    </article>
  );
}

/** Today's steps of a project, then what was found and today's bars, with one line running from the first step into the last bar. */
export function Steps({ project, question = false, heading: Heading = "h3", graph, notes = [] }: { project: ExampleKey; question?: boolean; heading?: "h2" | "h3"; graph?: ReactNode; notes?: readonly ReactNode[] }) {
  const { doc } = demoExhbts.find((e) => e.slug === project)!;
  const note = (i: number) => notes[i] && <p className="front-note">{notes[i]}</p>;
  return (
    <article className="front-story">
      {question && <Heading className="front-story-question">{unbroken(doc.title)}</Heading>}
      {note(0)}
      <ol className="front-steps" aria-label={HOW}>
        {doc.flow.slice(0, -1).map((s) => (
          <li key={s.step}>
            {s.step}
            {s.detail && <span>{s.detail}</span>}
          </li>
        ))}
      </ol>
      {note(1)}
      <div className="front-land">
        <Heading className="front-found">{foundTitle(project)}</Heading>
        {graph ?? <Bars of={project} />}
      </div>
      {note(2)}
    </article>
  );
}
