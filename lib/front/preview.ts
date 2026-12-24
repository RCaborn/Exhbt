import { graphsOn } from "@/lib/graphs-switch";

/**
 * Whether the new public pages (decision 0051) are the founders' preview: this is the live site and EXHBT_HOME isn't on, so
 * only an admin's pass opens them (0054). They are then drawn finished, with the graph engine's graphs and the eight new
 * themes, whatever EXHBT_GRAPHS and EXHBT_THEMES say. Once EXHBT_HOME is on they follow those two, so a visitor is never
 * shown a graph or a look that students can't have yet. A test server follows its own switches. It reads no request, so a
 * page that is kept can ask it too.
 */
export const foundersPreview = ({ home = process.env.EXHBT_HOME, production = process.env.NODE_ENV === "production" }: { home?: string; production?: boolean } = {}): boolean => production && home !== "on";

/** Whether these pages draw the example's graphs with the graph engine (0046). Today's bars stand in their place until then. */
export const frontGraphs = (): boolean => foundersPreview() || graphsOn();
