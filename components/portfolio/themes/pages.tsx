import "@/lib/graphs/forms/all";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { tilesFor, withGraphs } from "@/lib/tiles/load";
import { JobLinkView, type JobPageProps } from "../JobLinkView";
import { Opened } from "../opened/Opened";
import { PortfolioHome, type HomeProps } from "../PortfolioHome";
import { drawTile } from "../tiles/tile-graph";
import { HomeWithWall } from "./HomeWall";
import { ThemedHome } from "./ThemedHome";
import { ThemedJob } from "./ThemedJob";

/*
 * A person's pages in whichever look they have (decision 0047), drawn on the server: a new theme lays its own page out,
 * and an earlier look's page is what it was. Code that runs in the browser takes the same from ./pages-lazy.tsx, so a
 * page on an earlier look never downloads the new themes (e2e/themes-weight.spec.ts).
 *
 * In a new theme, a person who has hung their projects by size has them as a wall of tiles, and so has a job link made
 * with tiles on (decision 0050). What a tile needs besides is read here, and its graph drawn here, so the page arrives whole.
 */

export function HomePage(props: HomeProps & { theme: PortfolioTheme }) {
  if (!props.theme.parts) return <PortfolioHome {...props} />;
  return props.person.hang && props.projects.length > 0 ? <HungHome {...props} /> : <ThemedHome {...props} />;
}

async function HungHome(props: HomeProps & { theme: PortfolioTheme }) {
  return <HomeWithWall {...props} wall={{ tiles: await tilesFor(props.projects), draw: drawTile }} />;
}

/**
 * The public page of a counted job link also carries what tells us it was opened (decision 0059). The owner's preview
 * (`embedded`) and the editor's own drawing (./pages-lazy.tsx) never do, though they show the employer's line.
 */
export function JobLinkPage(props: JobPageProps) {
  if (!props.data.counted || props.embedded) return <JobPage {...props} />;
  return (
    <>
      <JobPage {...props} />
      <Opened />
    </>
  );
}

function JobPage(props: JobPageProps) {
  if (!props.data.theme.parts) return <JobLinkView {...props} />;
  return props.data.about ? <TiledJobPage {...props} /> : <ThemedJob {...props} />;
}

async function TiledJobPage({ data, ...props }: JobPageProps) {
  const tiles = new Map((await withGraphs(data.items.flatMap((it) => (it.tile ? [it.tile] : [])))).map((t) => [t.project.id, t]));
  return <ThemedJob {...props} data={{ ...data, items: data.items.map((it) => (tiles.has(it.id) ? { ...it, tile: tiles.get(it.id) } : it)) }} draw={drawTile} />;
}
