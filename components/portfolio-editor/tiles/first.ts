import type { PortfolioData } from "@/app/(app)/portfolio/load";
import type { BuilderState } from "@/app/(app)/portfolio/steps";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import type { TileShows } from "@/lib/tiles/hang";
import { shownProjects } from "../home-props";
import { firstWall, pageWith } from "./shape";

/*
 * A page's first arrangement (decision 0050): dealt once, when the person picks a new theme or first asks for a size,
 * and stored with it. From then on every size on the page is theirs.
 */

/** What a project has to show, before its tile is on the page. */
export function hasOf(data: PortfolioData, id: string): readonly TileShows[] {
  return data.builder.projects.find((p) => p.id === id)?.tile?.has ?? ["words"];
}

/** How many steps it tells. */
export const stepsOf = (data: PortfolioData, id: string): number => data.builder.projects.find((p) => p.id === id)?.tile?.work.steps.length ?? 0;

/** Whether tiles are offered on this page and nothing is hung yet. Absent, they aren't offered (load.ts). */
export const unhung = (s: BuilderState): boolean => s.arrangement.hang === null;

/** The page with its first arrangement, or as it is: already hung, nothing to hang, or not offered. */
export function hungFirst(s: BuilderState, data: PortfolioData): BuilderState {
  const { projects } = data.builder;
  const a = s.arrangement;
  const shown = shownProjects(a.order, a.hidden, projects).map((p) => p.id);
  if (!unhung(s) || !shown.length) return s;
  return pageWith(s, projects.map((p) => p.id), firstWall(shown, { has: (id) => hasOf(data, id), steps: (id) => stepsOf(data, id), job: false }, a.featured));
}

/** The page in this look, exactly as putting it on saves it: a new theme hangs the projects as tiles, where they are offered and nothing is hung yet. */
export function wear(s: BuilderState, t: PortfolioTheme, data: PortfolioData): BuilderState {
  const worn = { ...s, arrangement: { ...s.arrangement, themeId: t.id } };
  return t.parts ? hungFirst(worn, data) : worn;
}
