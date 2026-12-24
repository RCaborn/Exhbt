import "server-only";
import { graphsOn } from "./graphs-switch";
import { storyOn } from "./story-switch";
import { tilesOn } from "./tiles-switch";
import { tryingOut } from "./try-first-server";

/*
 * What the person asking gets of stories (decision 0053), of tiles with the pages for a job (0050, 0049) and of new graphs (0046): what
 * everyone gets, and on for an admin trying it in this browser (decision 0054). Each decides what is made and offered,
 * never what is shown, so what an admin makes stays on their page, for their visitors too.
 */
export const storyHere = async (): Promise<boolean> => storyOn() || (await tryingOut("story"));
export const tilesHere = async (): Promise<boolean> => tilesOn() || (await tryingOut("tiles"));
export const graphsHere = async (): Promise<boolean> => graphsOn() || (await tryingOut("graphs"));
