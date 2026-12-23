import type { ReactNode } from "react";
import { RichText } from "@/components/exhbt/RichText";
import type { Story } from "@/lib/exhbt/story";
import type { PortfolioTheme } from "@/lib/portfolio-themes";

/**
 * The line that runs through a project's steps and into its graph (decision 0053). One component draws it everywhere:
 * the project's page, a Full tile, and a Full tile on a page for a job. This is a plain stand-in, with the words in
 * their order and nothing drawn, so the pages round it can be built. Nothing on the site uses it yet.
 */
export type StoryLineProps = {
  /** What it says: storyOf() in lib/exhbt/story.ts. What comes next is the page's to draw, not the line's. */
  story: Pick<Story, "steps" | "finding">;
  /** The line's colour comes from lib/graph-vars.ts, so it matches the graph's own line. */
  theme: PortfolioTheme;
  /** The list's name, for a screen reader. The page passes the flowchart's own title. */
  label: string;
  /** "page" opens at a press and names what was found; a "tile" prints each step's lead alone, and its heading says the rest. */
  size?: "page" | "tile";
  heading?: "h2" | "h3";
  /** The graph the line runs into, already drawn. With none, the line stops at what was found. */
  graph?: ReactNode;
  /** Where the line comes in: how high over the graph's foot, and how far along it stops (its far edge when absent). CSS lengths, from the engine. */
  meets?: { at: string; stop?: string };
  /** A page for a job: the step that answers the advert, by its words. */
  marked?: string;
};

export function StoryLine({ story, label, size = "page", heading: Heading = "h2", graph, marked }: StoryLineProps) {
  const { steps, finding } = story;
  const page = size === "page";
  return (
    <div data-story={size}>
      <ol aria-label={label}>
        {steps.map((s) => (
          <li key={s.at} data-marked={marked === s.lead || undefined}>
            {page ? <Opens lead={s.lead} beside={s.beside} more={s.more} /> : s.lead}
            {page && s.turn && (
              <div data-turn>
                <span className="sr-only">Where it turned: </span>
                <Opens lead={s.turn.words} more={s.turn.said.length ? [<RichText key="said" value={s.turn.said} />] : []} />
              </div>
            )}
          </li>
        ))}
      </ol>
      {page && finding && (
        <>
          <Heading>{finding.lead}</Heading>
          {finding.more.map((m, i) => (
            <p key={i}>{m}</p>
          ))}
        </>
      )}
      {graph}
    </div>
  );
}

/** A line that opens, or the same line with nothing to press. */
function Opens({ lead, beside = "", more }: { lead: string; beside?: string; more: ReactNode[] }) {
  const line = (
    <>
      {lead}
      {beside && ` ${beside}`}
    </>
  );
  if (more.length === 0) return <p>{line}</p>;
  return (
    <details>
      <summary>{line}</summary>
      {more.map((m, i) => (
        <p key={i}>{m}</p>
      ))}
    </details>
  );
}
