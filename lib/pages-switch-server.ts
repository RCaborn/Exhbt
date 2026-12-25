import "server-only";
import { cookies } from "next/headers";
import { graphsOn } from "./graphs-switch";
import { openedOn } from "./opened-switch";
import { refreshOn } from "./refresh-switch";
import { storyOn } from "./story-switch";
import { tilesOn } from "./tiles-switch";

/*
 * What everyone gets of stories (decision 0053), of tiles with the pages for a job (0050, 0049), of new graphs (0046) and of
 * "Refresh your page" (0055) and of job links that show when they've been opened (0059): the runtime variables.
 * /api/health asks these, and so does the page an admin tries things from. This file can't reach what an admin is trying
 * (./pages-here-server.ts), so whatever is drawn for everyone may import it (e2e/try-first-rules.spec.ts).
 */

/**
 * Which of the parts are on for everyone, as far as one browser is told, in development only: any of "story", "tiles",
 * "graphs", "refresh" and "opened", joined by full stops, or "off" for none (app/dev/pages). It wins over the variables, as the other
 * parts' cookies do.
 */
export const PAGES_COOKIE = "exhbt-dev-pages";
async function told(part: "story" | "tiles" | "graphs" | "refresh" | "opened", said: () => boolean): Promise<boolean> {
  const here = process.env.NODE_ENV === "production" ? undefined : (await cookies()).get(PAGES_COOKIE)?.value;
  return here === undefined ? said() : here.split(".").includes(part);
}

export const storySwitch = (): Promise<boolean> => told("story", storyOn);
export const tilesSwitch = (): Promise<boolean> => told("tiles", tilesOn);
export const graphsSwitch = (): Promise<boolean> => told("graphs", graphsOn);
export const refreshSwitch = (): Promise<boolean> => told("refresh", refreshOn);
export const openedSwitch = (): Promise<boolean> => told("opened", openedOn);
