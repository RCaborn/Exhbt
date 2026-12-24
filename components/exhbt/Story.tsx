import { Figure } from "@/components/portfolio/exhbt-parts";
import type { PageCtx, ProjectDress } from "@/components/portfolio/page-ctx";
import { LayoutMain, readOnlyItems } from "@/components/portfolio/LayoutMain";
import { RichText } from "@/components/exhbt/RichText";
import { hasWords, type ExhbtDoc, type SectionOf } from "@/lib/exhbt/blocks";
import { FORMAT_COPY, titleShown, type Format } from "@/lib/exhbt/formats";
import type { PageItem } from "@/lib/exhbt/layouts";
import { storyOf } from "@/lib/exhbt/story";
import { DEFAULT_THEME } from "@/lib/portfolio-themes";
import { StoryLine } from "./StoryLine";

/**
 * The main column of a project that tells its story (decision 0053), below the context line: the steps on one line, what
 * was found, the graph the line runs into, the other findings behind one press, what comes next and the skills. Every
 * other section follows in the person's order, drawn as it always is, and one they put before their steps stays before.
 *
 * It decides which of the project's sections the story takes in, and nothing else. Nothing stored is left out: a word that
 * isn't in view opens at a press, and all of it is open on paper.
 */

/** Layouts led by their pictures, or by a figure in a place of its own. The line stops at what was found. */
const STOPS: readonly Format[] = ["gallery", "event", "research"];

type Kind = "graph" | "findings" | "reflection";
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
  const reflection = first(later, "reflection");
  const taken = new Set<PageItem | undefined>([graph, findings, reflection]);
  const rest = later.filter((it) => !taken.has(it));

  const also = findings && alsoOf(findings.s, copy.findings, format);
  const plain = graph && (
    <div className="st-fig">
      <Figure s={graph.s} imageUrls={ctx.imageUrls} ctx={ctx} at={graph.index} />
    </div>
  );
  const after = (foot: React.ReactNode) =>
    (also || foot) && (
      <Also label={also?.label ?? "How the graph was read"}>
        {also?.list}
        {foot}
      </Also>
    );
  const line = graph && dress?.line?.(graph.s, { after, plain });
  const story = storyOf(flow.steps, { axis: line?.edges, reflection: reflection?.s.text });
  const skills = doc.skills.filter((s) => s.trim());
  const nextTitle = titleShown(reflection?.s.title, "");
  const goes = story.next.length > 0;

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
          graph={
            <>
              {line ? line.node : plain}
              {!line && after(null)}
            </>
          }
        >
          {goes && (
            <p className="st-next" data-part="next">
              <i aria-hidden />
              <b aria-hidden />
              {nextTitle ? <strong>{nextTitle}</strong> : <span className="sr-only">{copy.reflection}: </span>}
              <RichText value={story.next} />
            </p>
          )}
          {skills.length > 0 && (
            <ul aria-label={copy.skills} className="st-skills">
              {skills.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          )}
        </StoryLine>
      </div>
      {rest.length > 0 && <LayoutMain doc={doc} ctx={ctx} items={rest} follows />}
    </>
  );
}

/** The rest of the findings, and what the press that opens them says. */
function alsoOf(s: SectionOf<"findings">, word: string, format: Format) {
  const said = s.items.filter(hasWords);
  // The last box was a finding too, so these are counted as more of them. A layout led by its pictures keeps its own word, and so does a person.
  const counted = format === "case-study" || format === "research" || format === "essay";
  const label = titleShown(s.title, "") || (counted ? `${said.length} more ${said.length === 1 ? "finding" : "findings"}` : word);
  return {
    label,
    list: (
      <ul>
        {said.map((f, i) => (
          <li key={i}>
            <RichText value={f} />
          </li>
        ))}
      </ul>
    ),
  };
}

/** Everything else there is to read about the result, behind one press. */
function Also({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details className="st-also">
      <summary>
        <span className="st-w">
          {label}
          <i aria-hidden className="st-chev" />
        </span>
      </summary>
      <div className="st-d">{children}</div>
    </details>
  );
}
