import "server-only";
import { cookies } from "next/headers";
import { graphsOn } from "./graphs-switch";
import { refreshOn } from "./refresh-switch";
import { storyOn } from "./story-switch";
import { tilesOn } from "./tiles-switch";

/*
 * What everyone gets of stories (decision 0053), of tiles with the pages for a job (0050, 0049), of new graphs (0046) and of
 * "Refresh your page" (0055): the runtime variables.
 * /api/health asks these, and so does the page an admin tries things from. This file can't reach what an admin is trying
 * (./pages-here-server.ts), so whatever is drawn for everyone may import it (e2e/try-first-rules.spec.ts).
 */

/** Holds the parts one browser has on for everyone, in development only: any of "story", "tiles", "graphs" and "refresh", joined by full stops (app/dev/pages). */
export const PAGES_COOKIE = "exhbt-dev-pages";
const standIn = async (part: "story" | "tiles" | "graphs" | "refresh"): Promise<boolean> => process.env.NODE_ENV !== "production" && ((await cookies()).get(PAGES_COOKIE)?.value ?? "").split(".").includes(part);

export const storySwitch = async (): Promise<boolean> => storyOn() || (await standIn("story"));
export const tilesSwitch = async (): Promise<boolean> => tilesOn() || (await standIn("tiles"));
export const graphsSwitch = async (): Promise<boolean> => graphsOn() || (await standIn("graphs"));
export const refreshSwitch = async (): Promise<boolean> => refreshOn() || (await standIn("refresh"));
