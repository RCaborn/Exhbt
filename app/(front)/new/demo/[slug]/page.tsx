import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { projectDress } from "@/components/exhbt/project-dress";
import { ExampleFrame } from "@/components/front/ExampleFrame";
import { chosenLook, eightLooks } from "@/components/front/looks";
import { lookQuery } from "@/components/front/LookRow";
import { ProjectPager } from "@/components/portfolio/ProjectNav";
import { ProjectView } from "@/components/portfolio/ProjectView";
import { printStyle } from "@/components/portfolio/themeFonts";
import { demoNotes, demoOwner } from "@/lib/exhbt";
import { exampleMetadata, exampleOf, exampleOrder, exampleProject, isExample } from "@/lib/front/example-project";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ look?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return exampleMetadata((await params).slug);
}

/**
 * One project opened from the example, in the look the visitor picked there, as a person's look follows onto theirs (decision
 * 0018). The parts are the ones a person's own project page is drawn by, in the same column
 * (app/(portfolio)/p/[username]/[slug]). Its story, its graph and what is left out: lib/front/example-project.ts.
 *
 * It reads ?look= from the address, so it is drawn each time it is asked for, as /demo is, and may read the request. Today's
 * page (app/(marketing)/demo/[slug]) is kept, and must go on reading nothing of it.
 */
export default async function NewDemoProject({ params, searchParams }: Props) {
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
      <div className="mx-auto max-w-[64rem] px-4 pt-8 pb-10 sm:px-8 sm:pt-12">
        <ProjectView
          doc={doc}
          owner={{ name: demoOwner.name, photoUrl: null, shape: theme.photo, bio: demoOwner.headline, homeHref: `/demo${query}` }}
          checkedOn={order[i]!.checkedOn}
          checksNote={demoNotes.ticks}
          sidebarLabels="plain"
          dress={projectDress(theme, files)}
        />
        <ProjectPager base="/demo" query={query} prev={order[i - 1]} next={order[i + 1]} />
      </div>
    </ExampleFrame>
  );
}
