import { graphsOn } from "@/lib/graphs-switch";
import { storyOn } from "@/lib/story-switch";

/**
 * Whether the new public pages (decision 0051) are the founders' preview: this is the live site and EXHBT_HOME isn't on, so
 * only an admin's pass opens them (0054). They are then drawn finished, with the graph engine's graphs, a project told as its
 * story and the eight new themes, whatever EXHBT_GRAPHS, EXHBT_STORY and EXHBT_THEMES say. Once EXHBT_HOME is on they follow
 * those three, so a visitor is never shown a graph, a story or a look that students can't have yet. A test server follows its
 * own switches. It reads no request, so a page that strangers get a finished copy of (0064) can ask it too.
 */
export const foundersPreview = ({ home = process.env.EXHBT_HOME, production = process.env.NODE_ENV === "production" }: { home?: string; production?: boolean } = {}): boolean => production && home !== "on";

/** Whether these pages draw the example's graphs with the graph engine (0046). Today's bars stand in their place until then. */
export const frontGraphs = (): boolean => foundersPreview() || graphsOn();

/**
 * Whether they tell the example's forecasting project as its story (0053). Its line runs into the day-by-day graph, so it
 * waits for both switches. Until then its steps stand there, and the graph or today's bars.
 */
export const frontStory = (): boolean => foundersPreview() || (storyOn() && graphsOn());

/**
 * Whether the example's four project pages are told as a story, as a student's new project is: once stories are on, with
 * the graph engine or without it. A line of steps runs into today's bars as well.
 */
export const frontTells = (): boolean => foundersPreview() || storyOn();
