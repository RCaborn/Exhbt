import "server-only";
import { storySwitch, tilesSwitch } from "./pages-switch-server";
import { tryingOut } from "./try-first-server";

/*
 * Stories (decision 0053), and tiles with the pages for a job (0050, 0049). Each decides what is made and offered, never
 * what is shown, so what an admin makes stays on their page, for their visitors too. What everyone gets is
 * ./pages-switch-server.ts's to say; these are the same, and on for an admin trying it in this browser (decision 0054).
 */

export const storyHere = async (): Promise<boolean> => (await storySwitch()) || (await tryingOut("story"));
export const tilesHere = async (): Promise<boolean> => (await tilesSwitch()) || (await tryingOut("tiles"));
