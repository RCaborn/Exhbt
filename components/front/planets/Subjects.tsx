import type { CSSProperties } from "react";
import { CSS } from "@/components/graphs/css";
import { layout, readLook } from "@/components/graphs/draw";
import { checked } from "@/components/graphs/drawn";
import { SUBJECTS } from "@/lib/front/subjects";
import { graphPairs, graphVars } from "@/lib/graph-vars";
import { DEFAULT_THEME } from "@/lib/portfolio-themes";

/** The three drawings, kept for as long as the server runs. A phone's column and a laptop's third are both nearest to 320 wide. */
let drawn: readonly { svg: string; said: string[] }[] | undefined;
const draw = () =>
  (drawn ??= SUBJECTS.map(({ subject, recipe, rows }) => {
    const graph = checked(recipe, rows), vars = graphVars(DEFAULT_THEME);
    // The rows are ours and in this repo, so this is a mistake in them, and a test's to find (e2e/front-planets-rules.spec.ts).
    if (!graph) throw new Error(`The ${subject} graph doesn't agree with its rows`);
    return layout(graph, 320, { look: readLook((n) => vars[n as `--g-${string}`]), words: true, id: `s${subject.toLowerCase()}` });
  }));

/**
 * Three projects from other subjects, straight under Home's planets (decision 0060), so a visitor who isn't a physicist sees
 * that this is for them. The graph engine draws them on the server and no script goes with them. The page they are on is shown
 * to everybody only once students can make these graphs too (lib/planets-switch.ts), so nothing here asks again.
 */
export function Subjects() {
  const { more, paper } = graphPairs(DEFAULT_THEME);
  const vars = { ...graphVars(DEFAULT_THEME), "--g-strong-more": more.strong, "--g-soft-more": more.soft, "--g-strong-paper": paper.strong, "--g-soft-paper": paper.soft } as CSSProperties;
  return (
    <section className="front-wrap front-subjects" aria-labelledby="front-subjects">
      <style href="exhbt-graph" precedence="medium">
        {CSS}
      </style>
      <h2 className="front-h2" id="front-subjects">
        Three more, from other subjects.
      </h2>
      <ul>
        {SUBJECTS.map(({ subject, work, recipe }, i) => (
          <li key={subject}>
            <p className="front-subjects-of">
              <b>{subject}</b>, {work}
            </p>
            <h3>{recipe.title}</h3>
            <div className="graph front-graph" style={vars}>
              <div dangerouslySetInnerHTML={{ __html: draw()[i]!.svg }} />
              {draw()[i]!.said.length > 0 && <p className="front-graph-lines">{draw()[i]!.said.map((s) => `${s}.`).join(" ")}</p>}
            </div>
          </li>
        ))}
      </ul>
      <p className="front-fact">These three projects are made up.</p>
    </section>
  );
}
