import "server-only";
import { affiliatesSwitch, graphsSwitch, linesSwitch, openedSwitch, refreshSwitch, storySwitch, tilesSwitch } from "./pages-switch-server";
import { tryingOut } from "./try-first-server";

/*
 * Stories (decision 0053), tiles with the pages for a job (0050, 0049), new graphs (0046), "Refresh your page" (0055),
 * job links that show when they've been opened (0059), affiliates (0062) and the lines for a job (0067).
 * Each decides what is made and offered, never what is shown, so what an admin makes stays on their page, for their
 * visitors too. What everyone gets is ./pages-switch-server.ts's to say; these are the same, and on for an admin trying it
 * in this browser (decision 0054).
 */

export const storyHere = async (): Promise<boolean> => (await storySwitch()) || (await tryingOut("story"));
export const tilesHere = async (): Promise<boolean> => (await tilesSwitch()) || (await tryingOut("tiles"));
export const graphsHere = async (): Promise<boolean> => (await graphsSwitch()) || (await tryingOut("graphs"));
export const refreshHere = async (): Promise<boolean> => (await refreshSwitch()) || (await tryingOut("refresh"));
/** What a student sees of it. Whose links are counted is ./opened/server.ts's to say: an admin's always are. */
export const openedHere = async (): Promise<boolean> => (await openedSwitch()) || (await tryingOut("opened"));
/** What somebody signed in sees of it. What is saved and earned waits for the switch itself (./affiliates.ts). */
export const affiliatesHere = async (): Promise<boolean> => (await affiliatesSwitch()) || (await tryingOut("affiliates"));
/** The lines for a job: drawn, asked for and saved. */
export const linesHere = async (): Promise<boolean> => (await linesSwitch()) || (await tryingOut("lines"));
