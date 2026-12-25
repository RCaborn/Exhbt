import { notFound } from "next/navigation";
import { ProjectPager } from "@/components/portfolio/ProjectNav";
import type { ProjectDress } from "@/components/portfolio/page-ctx";
import { ProjectView } from "@/components/portfolio/ProjectView";
import { printStyle } from "@/components/portfolio/themeFonts";
import type { GraphFiles } from "@/components/exhbt/project-dress";
import { demoNotes, demoOwner } from "@/lib/exhbt";
import { exampleOf, exampleOrder, exampleProject, isExample } from "@/lib/front/example-project";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { ExampleFrame } from "./ExampleFrame";
import { chosenLook, eightLooks } from "./looks";
import { lookQuery } from "./LookRow";

/** What an address of the example's projects is given: which project, and the look asked for. */
export type ExampleProps = { params: Promise<{ slug: string }>; searchParams: Promise<{ look?: string | string[] }> };

/**
 * One project opened from the example, in the look the visitor picked there, as a person's look follows onto theirs (decision
 * 0018). The parts are the ones a person's own project page is drawn by, in the same column
 * (app/(portfolio)/p/[username]/[slug]). Its story, its graph and what is left out: lib/front/example-project.ts.
 *
 * It reads ?look= from the address, so it is drawn each time it is asked for, as /demo is, and may read the request. Today's
 * page (app/(marketing)/demo/[slug]) is kept, and must go on reading nothing of it.
 *
 * `dress` is what the look brings (project-dress.tsx). The two pages that use this pass it, so that the one a visitor is sent
 * while graphs are off (newPageAt, lib/home-switch.ts) carries none of the graph engine's script.
 */
export async function ExampleProject({ params, searchParams, dress }: ExampleProps & { dress: (theme: PortfolioTheme, files: GraphFiles) => ProjectDress }) {
  const [{ slug }, { look }, looks] = await Promise.all([params, searchParams, eightLooks()]);
  if (!isExample(slug)) notFound();
  const theme = chosenLook(looks, look);
  const query = lookQuery(looks, theme.id);
  const { doc, files } = exampleProject(slug);
  const order = exampleOrder(theme).map(exampleOf), i = order.findIndex((e) => e.slug === slug);
  const paper = printStyle(theme);
  return (
    <ExampleFrame
      path={`/demo/${slug}`}
      says="Example project. Alex McNeil is real, but this project, its numbers and its checks are made up, so there’s no file to open."
      looks={looks}
      theme={theme}
    >
      {paper && <style>{paper}</style>}
      {/* On paper it takes the page's full width, as a person's own does (main#main, app/globals.css). */}
      <div className="mx-auto max-w-[64rem] px-4 pt-8 pb-10 sm:px-8 sm:pt-12 print:max-w-none print:p-0">
        <ProjectView
          doc={doc}
          owner={{ name: demoOwner.name, photoUrl: null, shape: theme.photo, bio: demoOwner.headline, homeHref: `/demo${query}` }}
          checkedOn={order[i]!.checkedOn}
          checksNote={demoNotes.ticks}
          sidebarLabels="plain"
          dress={dress(theme, files)}
        />
        <ProjectPager base="/demo" query={query} prev={order[i - 1]} next={order[i + 1]} />
      </div>
    </ExampleFrame>
  );
}
