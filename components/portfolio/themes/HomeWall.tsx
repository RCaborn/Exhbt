import type { HomeProject } from "@/lib/portfolio-home";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import type { HomeProps } from "../PortfolioHome";
import type { TileProject, WallTheme } from "../tiles/tile-ctx";
import { Wall } from "../tiles/Wall";
import { ThemedHome } from "./ThemedHome";

type Props = HomeProps & { theme: PortfolioTheme };

/**
 * All their projects as a wall of tiles, in their order (decision 0050). ./ThemedHome.tsx is handed this and doesn't import
 * it, so a page that never hangs projects, like the example at /demo, isn't sent a tile's scripts (e2e/front-pass.spec.ts
 * weighs that page).
 */
export function HomeWall({ person, theme, projects, wall, edit }: Props) {
  return (
    <section data-section="work" id="work" aria-labelledby="work-h" className="nh-w hg-on">
      <h2 id="work-h" className="sr-only">
        My work
      </h2>
      <Wall tiles={projects.map((project) => ({ ...plainTile(project), ...wall?.tiles[project.id], project }))} hang={person.hang!} theme={theme as WallTheme} label="My work" edit={edit?.wall && { tile: edit.wall.tile, owner: () => edit.owner("work-end") }} draw={wall?.draw} />
    </section>
  );
}
/** A project as a tile when no more is known of it than its card says. */
const plainTile = (project: HomeProject): TileProject => ({
  project,
  work: { number: "", label: "", result: "", title: project.title, line: "", steps: [] },
  has: [...(project.figure.kind === "chart" ? (["graph"] as const) : project.figure.kind === "image" && project.imageUrl ? (["picture"] as const) : []), "words"],
  ...(project.figure.kind === "chart" ? { chart: project.figure.chart } : {}),
});

/** The home page with its wall at hand: for a page whose projects are hung, and for the editors, where they may be at any moment. */
export function HomeWithWall(props: Props) {
  return <ThemedHome {...props} HomeWall={HomeWall} />;
}
