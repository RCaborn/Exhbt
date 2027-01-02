import "server-only";
import { graphsOn } from "./graphs-switch";
import { told } from "./pages-told";
import { refreshOn } from "./refresh-switch";
import { storyOn } from "./story-switch";
import { tilesOn } from "./tiles-switch";

export { affiliatesSwitch } from "./affiliates-switch-server";
export { linesSwitch } from "./lines-switch-server";
export { openedSwitch } from "./opened-switch-server";
export { PAGES_COOKIE } from "./pages-told";

/*
 * What everyone gets of stories (decision 0053), of tiles with the pages for a job (0050, 0049), of new graphs (0046) and of
 * "Refresh your page" (0055), of job links that show when they've been opened (0059), of affiliates (0062) and of the lines for a job (0067): the runtime variables.
 * /api/health asks these, and so does the page an admin tries things from. This file can't reach what an admin is trying
 * (./pages-here-server.ts), so whatever is drawn for everyone may import it (e2e/try-first-rules.spec.ts).
 */

export const storySwitch = (): Promise<boolean> => told("story", storyOn);
export const tilesSwitch = (): Promise<boolean> => told("tiles", tilesOn);
export const graphsSwitch = (): Promise<boolean> => told("graphs", graphsOn);
export const refreshSwitch = (): Promise<boolean> => told("refresh", refreshOn);
