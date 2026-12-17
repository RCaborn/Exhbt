import type { Metadata } from "next";
import { PortfolioHome } from "@/components/portfolio/PortfolioHome";
import { DemoBar } from "@/components/site/DemoBar";
import { demoHomeProjects, demoOwner, demoPortfolio } from "@/lib/exhbt";
import { marketingMetadata, marketingUrl } from "@/lib/seo";

export const metadata: Metadata = marketingMetadata("demo");

/**
 * The demo portfolio: Amara's home page drawn by the real portfolio home (`PortfolioHome`,
 * decision 0016) in the default look, with a bar above it saying it's made up. Her exhbts open at
 * /demo/<slug>, drawn by the real exhbt page.
 */
export default function DemoPortfolio() {
  return (
    <>
      <DemoBar>
        <span className="font-semibold">Example portfolio.</span> {demoOwner.name}, the address and the projects are made
        up.
      </DemoBar>
      <PortfolioHome
        person={demoPortfolio.person}
        projects={demoHomeProjects()}
        featuredId={null}
        sections={demoPortfolio.sections}
        tiles={demoPortfolio.tiles}
        pageUrl={marketingUrl("/demo")}
      />
    </>
  );
}
