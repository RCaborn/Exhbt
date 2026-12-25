import { Figure } from "@/components/portfolio/exhbt-parts";
import type { PageCtx, ProjectDress } from "@/components/portfolio/page-ctx";
import { LayoutMain, readOnlyItems } from "@/components/portfolio/LayoutMain";
import { RichText } from "@/components/exhbt/RichText";
import { tiedRuns } from "@/lib/exhbt/tied";
import { hasWords, type ExhbtDoc, type SectionOf } from "@/lib/exhbt/blocks";
import { FORMAT_COPY, titleShown, type Format } from "@/lib/exhbt/formats";
import type { PageItem } from "@/lib/exhbt/layouts";
import { storyOf } from "@/lib/exhbt/story";
import { DEFAULT_THEME } from "@/lib/portfolio-themes";
import { Also, Findings, Part, Skills, StoryLine } from "./StoryLine";

/**
 * The main column of a project that tells its story (decision 0053), below the context line: the steps on one line, what
 * was found, the graph the line runs into, then the other findings, the conclusion, what comes next and the skills, each
 * under its own name. Every other section follows in the person's order, drawn as it always is, and one they put before
 * their steps stays before.
 *
 * It decides which of the project's sections the story takes in, and nothing else. Nothing that is evidence waits for a
 * press: only the person's own sentence behind a step does, and how the graph was read, which is how it was made.
 */

/** Layouts led by their pictures, where a graph has a place of its own. The line stops at what was found. */
const STOPS: readonly Format[] = ["gallery", "event"];

/** Layouts whose last box is one finding among others. */
const COUNTED: readonly Format[] = ["case-study", "research", "essay"];
const CONCLUSION = "Conclusion";

type Kind = "graph" | "findings" | "conclusion" | "reflection";
type Of<K extends Kind> = PageItem & { s: SectionOf<K> };
const first = <K extends Kind>(items: PageItem[], kind: K) => items.find((it) => it.kind === kind) as Of<K> | undefined;

export function Story({ doc, ctx, dress }: { doc: ExhbtDoc; ctx: PageCtx; dress?: ProjectDress }) {
  const { format, Sub } = ctx;
  const copy = FORMAT_COPY[format];
  const items = readOnlyItems(doc, ctx.imageUrls);
  const at = items.findIndex((it) => it.kind === "flow");
  const flow = items[at];
  if (flow?.kind !== "flow") return null; // ProjectView draws a story only where there are steps to tell.

  const later = items.slice(at + 1);
  const graph = STOPS.includes(format) ? undefined : first(later, "graph");
  const findings = first(later, "findings");
  const conclusion = first(later, "conclusion");
  const reflection = first(later, "reflection");
  const taken = new Set<PageItem | undefined>([graph, findings, conclusion, reflection]);
  const rest = later.filter((it) => !taken.has(it));

  const plain = graph && (
    <div className="st-fig">
      <Figure s={graph.s} imageUrls={ctx.imageUrls} ctx={ctx} at={graph.index} />
    </div>
  );
  const after = (foot: React.ReactNode) => foot && <Also label="How the graph was read">{foot}</Also>;
  const line = graph && dress?.line?.(graph.s, { after, plain });
  const story = storyOf(flow.steps, { axis: line?.edges, reflection: reflection?.s.text });
  const skills = doc.skills.filter((s) => s.trim());
  const goes = story.next.length > 0;
  const others = findings?.s.items.filter(hasWords) ?? [];
  const means = conclusion && hasWords(conclusion.s.text) ? conclusion.s : undefined;
  // The last box was a finding too, so these are more of them. A layout led by its pictures keeps its own word.
  const more = story.finding && COUNTED.includes(format) ? (others.length === 1 ? "One more finding" : "More findings") : copy.findings;

  return (
    <>
      {at > 0 && <LayoutMain doc={doc} ctx={ctx} items={items.slice(0, at)} />}
      <div data-part="story" className="xp-section">
        {titleShown(flow.title, "") && (
          <Sub className="st-name xp-label">{flow.title!.trim()}</Sub>
        )}
        <StoryLine
          story={story}
          theme={dress?.theme ?? DEFAULT_THEME}
          label={titleShown(flow.title, "") || copy.flow}
          heading={Sub}
          goes={goes}
          graph={line ? line.node : plain}
        >
          {others.length > 0 && (
            <Part kind="also" label={titleShown(findings!.s.title, more)} word={more} heading={Sub}>
              <Findings said={others} />
            </Part>
          )}
          {means && (
            <Part kind="means" label={titleShown(means.title, CONCLUSION)} word={CONCLUSION} heading={Sub}>
              <p>
                <RichText value={tiedRuns(means.text)} />
              </p>
            </Part>
          )}
          {goes && (
            <Part kind="next" label={titleShown(reflection!.s.title, copy.reflection)} word={copy.reflection} heading={Sub}>
              <p>
                <RichText value={tiedRuns(story.next)} />
              </p>
            </Part>
          )}
          {skills.length > 0 && (
            <Part kind="skills" label={copy.skills} word={copy.skills} heading={Sub}>
              <Skills skills={skills} />
            </Part>
          )}
        </StoryLine>
      </div>
      {rest.length > 0 && <LayoutMain doc={doc} ctx={ctx} items={rest} follows />}
    </>
  );
}
