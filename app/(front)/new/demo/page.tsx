import "@/components/front/example.css";
import type { ReactNode } from "react";
import { ExampleGraph } from "@/components/front/ExampleGraph";
import { Frame } from "@/components/front/Frame";
import { eightLooks } from "@/components/front/looks";
import { LookRow } from "@/components/front/LookRow";
import { PortfolioHome } from "@/components/portfolio/PortfolioHome";
import { lookAttrs, themeStyle } from "@/components/portfolio/themeFonts";
import { ThemedHome } from "@/components/portfolio/themes/ThemedHome";
import { SiteLink } from "@/components/site/SiteLink";
import { demoExhbts, demoNotes, demoPortfolio } from "@/lib/exhbt";
import { actionHref } from "@/lib/front/action";
import { barsOf, EXAMPLES, foundTitle, type ExampleKey } from "@/lib/front/example-graphs";
import { frontGraphs } from "@/lib/front/preview";
import { homeProject, type HomeProject } from "@/lib/portfolio-home";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { arrangeTiles } from "@/lib/portfolio-tiles";
import { marketingMetadata, marketingUrl } from "@/lib/seo";

export const metadata = marketingMetadata("demo");

/** The new themes put the wide tiles first and last, so the drawing's order there swaps the two in the middle. */
const THEMED: readonly ExampleKey[] = ["small-planets", "galaxy-distances", "power-demand", "volunteer-rota"];

/** The widths a tile's graph is drawn at: its room on a phone, and on a laptop by how much of the row the look gives it. */
function widthsIn(theme: PortfolioTheme, i: number): readonly (320 | 480 | 700 | 1000)[] {
  if (!theme.parts) return [320, 480];
  const { wide } = arrangeTiles(theme.parts.vars, EXAMPLES.length)[i]!;
  return wide.span < 9 ? [320, 480] : wide.words === "left" || wide.words === "right" ? [320, 700] : [320, 700, 1000];
}

/** Alex's projects as a person's page takes them: what each found, what it was, and its page at /demo/<slug>, as today. */
function projectsIn(theme: PortfolioTheme): HomeProject[] {
  return (theme.parts ? THEMED : EXAMPLES).map((key, i) => {
    const { slug, doc } = demoExhbts.find((e) => e.slug === key)!;
    const drawn: ReactNode = frontGraphs() ? <ExampleGraph of={key} theme={theme} widths={widthsIn(theme, i)} /> : undefined;
    return { ...homeProject(slug, doc, `/demo/${slug}`), title: foundTitle(key), summary: doc.context, figure: { kind: "chart", chart: barsOf(key) }, drawn };
  });
}

/**
 * The example (decision 0051): what is real and what is made up, then Alex's page, drawn by the real portfolio home in the
 * look the address asks for (?look=night), and the row of looks. A look nobody is offered now, or none, is the first.
 */
export default async function NewDemo({ searchParams }: { searchParams: Promise<{ look?: string | string[] }> }) {
  const [{ look }, looks, action] = await Promise.all([searchParams, eightLooks(), actionHref()]);
  const theme = looks.find((t) => t.id === look) ?? looks[0]!;
  // Two of the earlier looks list the work with no graphs, so there the first project has the band, as on today's page.
  const listed = !theme.parts && theme.treatment.work !== "cards";
  const attrs = lookAttrs(theme);
  // Not HomePage (components/portfolio/themes/pages.tsx): it draws job pages and walls of tiles too, and would send their scripts here.
  const HomePage = theme.parts ? ThemedHome : PortfolioHome;
  return (
    <Frame at="/demo">
      <aside aria-label="About this example" className="front-example-bar">
        <p>
          Example exhbt. Alex McNeil and the physics degree are real. Everything else is made up to show what an employer sees. The address is only an example.
        </p>
        <SiteLink href={action}>Get your own</SiteLink>
      </aside>
      <div className="front-example">
        <LookRow looks={looks} chosen={theme} overDark={"data-dark" in attrs} />
        {/* The example is kept out of search snippets (decision 0038). */}
        <div className="front-example-page" data-nosnippet="" {...attrs} style={themeStyle(theme)}>
          <HomePage
            person={demoPortfolio.person}
            theme={theme}
            projects={projectsIn(theme)}
            featuredId={null}
            sections={listed ? ["featured", "work"] : ["work"]}
            tiles={demoPortfolio.tiles}
            pageUrl={marketingUrl("/demo")}
            checksNote={demoNotes.featuredTicks}
          />
          {theme.parts && (
            <div className="front-example-end">
              <div>
                <h2>Get in touch</h2>
                <p>On a live page, this is where an employer writes to Alex.</p>
              </div>
              <p>Alex is real. The projects and their numbers are made up.</p>
            </div>
          )}
        </div>
      </div>
    </Frame>
  );
}
