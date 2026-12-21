import type { Metadata } from "next";
import { PortfolioHome } from "@/components/portfolio/PortfolioHome";
import { DemoBar } from "@/components/site/DemoBar";
import { demoHomeProjects, demoNotes, demoPortfolio } from "@/lib/exhbt";
import { marketingMetadata, marketingUrl } from "@/lib/seo";

export const metadata: Metadata = marketingMetadata("demo");

/**
 * The example portfolio (lib/exhbt.ts), drawn by the real portfolio home (`PortfolioHome`, decision 0016) in the
 * default look, with a bar above it saying what is real and what is made up, and a note above the best piece of
 * work's tick. Its exhbts open at /demo/<slug>, drawn by the real exhbt page.
 */
export default function DemoPortfolio() {
  return (
    <>
      <DemoBar>
        <span className="font-semibold">Example portfolio.</span> Alex McNeil and the physics degree are real. Everything
        else is made up to show what an employer sees. The address is only an example.
      </DemoBar>
      <PortfolioHome
        person={demoPortfolio.person}
        projects={demoHomeProjects()}
        featuredId={null}
        sections={demoPortfolio.sections}
        tiles={demoPortfolio.tiles}
        pageUrl={marketingUrl("/demo")}
        checksNote={demoNotes.featuredTicks}
      />
    </>
  );
}
