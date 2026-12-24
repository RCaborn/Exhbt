import type { CSSProperties, ReactNode } from "react";
import type { Story } from "@/lib/exhbt/story";
import type { Checked } from "@/components/graphs/draw";
import type { Meets } from "@/components/graphs/meets";
import type { Sketch } from "@/components/graphs/draw/sketch";
import type { Chart } from "@/lib/exhbt/charts";
import type { HomeProject } from "@/lib/portfolio-home";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import type { NewThemeId } from "@/lib/portfolio-themes-new-types";
import type { TilePair, TileType, TileWork } from "@/lib/tiles/fit";
import type { Hang, TileShows, TileSize } from "@/lib/tiles/hang";
import type { Spot, WideSpot } from "@/lib/tiles/lay";

/*
 * What the wall and its tiles are given (decision 0050), for the page, a page for a job, and the editor round both.
 * Types only: no "use client", no values, safe to import anywhere.
 */

/** One of the eight new themes. An earlier look has no wall. */
export type WallTheme = PortfolioTheme & { id: NewThemeId };

/** A project as a tile draws it. */
export type TileProject = {
  /** Its address, its picture and its chart, as the page has them today. */
  project: HomeProject;
  /** The words a tile prints, each "" when the project hasn't got it. */
  work: TileWork;
  /** What it has to show, best first. Every project has "words", last. */
  has: readonly TileShows[];
  /** For the line on a Full tile. */
  story?: Pick<Story, "steps" | "finding">;
  /** Its graph from the engine, in the theme: checked again before anything is drawn (components/graphs/Graph.tsx). Without one, the tile shows today's chart. */
  graph?: { recipe: unknown; rows?: unknown };
  /** The small drawing kept with its graph, for a Medium tile when the rows aren't to hand. */
  sketch?: Sketch;
  /** Today's chart, for a project whose graph the engine hasn't drawn. */
  chart?: Chart;
};

/** Where a tile's graph stands, which is all its drawing is worked out from. */
export type GraphPlace = Pick<TileProps, "size" | "wide" | "theme"> & {
  tile: TileProject;
  type: TileType;
  pair?: TilePair | null;
  /** The wall it is on now, where that is known: the one drawing it shows is made, and not the other three (./Soon.tsx). */
  only?: ViewName;
};
/** Draws a tile's graph now (./tile-graph.ts). The server passes it; without it the browser fetches the drawing's code once a tile needs it. */
export type DrawTile = (at: GraphPlace) => TileGraphic | null;
/** One drawing of a graph: `at` says which wall it is for. Its size, and where the project's line comes into it, are in its own pixels. `tall`: the height it was laid out to, when it kept to one. */
export type GraphView = { at: ViewName; svg: string; w: number; h: number; tall?: number; meets: Meets | null };
/** A phone's wall, a wide phone's, a small laptop's and a laptop's. */
export type ViewName = "s" | "m" | "l" | "xl";
export type TileGraphic = {
  views: GraphView[];
  /** What it shows, for a screen reader. "" where the tile's own words say it. */
  said: string;
  /** The rows it was drawn from, for the script that answers a hand. None when there are too many to send. */
  data: Checked | null;
};

/** The advert's phrase on a tile, on a page for a job. `id` is the project's. */
export type TileMatch = TilePair & { id: string };

export type TileProps = {
  tile: TileProject;
  size: TileSize;
  /** Its place on a laptop, twelve columns, and on a phone, two. */
  wide: Spot;
  phone: Spot;
  shows: TileShows;
  pair?: TilePair | null;
  theme: WallTheme;
  heading: "h2" | "h3";
  /** Nothing in it can be pressed or reached: the editor's own controls stand over it. */
  inert?: boolean;
  draw?: DrawTile;
};

/** One tile as the editor is told of it, with what its frame needs to stand in the wall. */
export type WallSlot = { id: string; index: number; count: number; title: string; size: TileSize; shows: TileShows; wide: WideSpot; phone: Spot; className: string; style: CSSProperties };
/** The editor's seam, as home-ctx.ts and job-ctx.ts have theirs. No public page passes it. */
export type WallEdit = {
  /** A tile as its own <li data-card>, the item that is moved: `children` is the tile as the page draws it. */
  tile(slot: WallSlot, children: ReactNode): ReactNode;
  /** After the last tile, inside the list (as <li>s): what only the owner sees there. */
  owner(): ReactNode;
};

export type WallProps = {
  /** The projects in the page's order. */
  tiles: readonly TileProject[];
  /** What the student chose. A project it doesn't name is Medium and shows the best thing it has. */
  hang: Hang;
  theme: WallTheme;
  /** The wall's name for a screen reader, and the level of its tiles' headings under it. */
  label: string;
  heading?: "h2" | "h3";
  /** A page for a job: place decides a size until the student does, and each printed match is on its tile. */
  job?: { matches: readonly TileMatch[] };
  edit?: WallEdit;
  /** Given by a page drawn on the server (themes/pages.tsx), so its graphs are in the page as it arrives. */
  draw?: DrawTile;
};
