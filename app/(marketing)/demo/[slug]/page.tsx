import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoBar } from "@/components/site/DemoBar";
import { ProjectPager } from "@/components/portfolio/ProjectNav";
import { ProjectView } from "@/components/portfolio/ProjectView";
import { demoExhbts, demoNotes, demoOwner } from "@/lib/exhbt";
import { marketingMetadata } from "@/lib/seo";

/** Made once and kept a minute, as What is an exhbt is, so its button follows the start's switch with no build. */
export const revalidate = 60;

export function generateStaticParams() {
  return demoExhbts.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const e = demoExhbts.find((x) => x.slug === slug);
  if (!e) return { title: "Page not found" };
  // Under the demo's entry (lib/seo.ts), so it is kept out of search as /demo is; the description still says, in search
  // results and link previews, what is real and what is made up.
  return marketingMetadata("demo", {
    title: `${e.doc.title} (example)`,
    description: `Example: Alex McNeil is real; the project and numbers are made up. ${e.doc.summary}`,
    path: `/demo/${e.slug}`,
  });
}

/**
 * One exhbt opened from the demo portfolio, drawn by the real exhbt page (ProjectView, decision 0022)
 * in the frame a live one sits in: a white column, the previous and next below. The work itself
 * isn't attached, because the project is made up, so there's no "See the work" button. Its ticks are
 * made up too, and the note above them says so.
 */
export default async function DemoExhbt({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const i = demoExhbts.findIndex((x) => x.slug === slug);
  if (i < 0) notFound();
  const e = demoExhbts[i]!;
  return (
    <>
      <DemoBar>
        <span className="font-semibold">Example project.</span> Alex McNeil is real, but this project, its numbers and its
        checks are made up, so there&rsquo;s no file to open.
      </DemoBar>
      <div className="mx-auto max-w-[64rem] px-4 pt-8 pb-16 sm:px-8 sm:pt-12">
        <ProjectView
          doc={e.doc}
          owner={{ name: demoOwner.name, photoUrl: null, bio: demoOwner.headline, homeHref: "/demo" }}
          checkedOn={e.checkedOn}
          checksNote={demoNotes.ticks}
          sidebarLabels="plain"
          headingLevel="h1"
        />
        <ProjectPager base="/demo" prev={demoExhbts[i - 1]} next={demoExhbts[i + 1]} />
      </div>
    </>
  );
}
