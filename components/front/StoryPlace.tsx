import type { ReactNode } from "react";
import { demoExhbts } from "@/lib/exhbt";
import { foundTitle, type ExampleKey } from "@/lib/front/example-graphs";
import { Bars } from "./Bars";

/**
 * Where a project tells its story, on the three pages that show one. The story isn't in this tree yet (decision 0053), so
 * for now it is today's steps, then what was found and today's bars, with one line running from the first step into the
 * last bar. When the story arrives, only the inside of this file changes.
 *
 *   project    the example's project whose story it is. All the story needs.
 *   question   print the project's question over it.
 *   heading    the level of its heading or headings, "h2" or "h3".
 *   graph      a graph to stand in place of the bars. Home's has a week to drag.
 *   notes      a line after each part, in order: the question, the steps, what was found. How to read an exhbt passes them,
 *              and its own stylesheet (how.css) stands them beside the parts.
 */
export function StoryPlace({ project, question = false, heading: Heading = "h3", graph, notes = [] }: { project: ExampleKey; question?: boolean; heading?: "h2" | "h3"; graph?: ReactNode; notes?: readonly string[] }) {
  const { doc } = demoExhbts.find((e) => e.slug === project)!;
  const note = (i: number) => notes[i] && <p className="front-note">{notes[i]}</p>;
  return (
    <article className="front-story">
      {question && <Heading className="front-story-question">{doc.title}</Heading>}
      {note(0)}
      <ol className="front-steps" aria-label="How it was done">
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
