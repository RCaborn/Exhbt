import type { ReactNode } from "react";
import type { TileProps } from "./tile-ctx";

/**
 * What draws a tile whose graph's code hasn't come: ./Soon.tsx puts itself here, and ../themes/themed.ts, which only a
 * browser fetches, imports it. Wall.tsx may not name it: a page is sent every browser file its server code names, drawn
 * or not, and that one brings the graphs' drawing code to every visitor, whatever their look (e2e/tiles-draw.spec.ts).
 */
export const waits: { Tile?: (props: TileProps) => ReactNode } = {};
