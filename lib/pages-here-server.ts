import "server-only";
import { cookies } from "next/headers";
import { storyOn } from "./story-switch";
import { tilesOn } from "./tiles-switch";
import { tryingOut } from "./try-first-server";

/*
 * Stories (decision 0053), and tiles with the pages for a job (0050, 0049). Each decides what is made and offered, never
 * what is shown, so what an admin makes stays on their page, for their visitors too.
 *   storySwitch, tilesSwitch   what everyone gets: the runtime variables. The page an admin tries things from asks these.
 *   storyHere, tilesHere       the same, and on for an admin trying it in this browser (decision 0054). Everything else asks these.
 */

/** Holds the parts one browser has on for everyone, in development only: "story", "tiles" or "story.tiles" (app/dev/pages). */
export const PAGES_COOKIE = "exhbt-dev-pages";
const standIn = async (part: "story" | "tiles"): Promise<boolean> => process.env.NODE_ENV !== "production" && ((await cookies()).get(PAGES_COOKIE)?.value ?? "").split(".").includes(part);

export const storySwitch = async (): Promise<boolean> => storyOn() || (await standIn("story"));
export const tilesSwitch = async (): Promise<boolean> => tilesOn() || (await standIn("tiles"));

export const storyHere = async (): Promise<boolean> => (await storySwitch()) || (await tryingOut("story"));
export const tilesHere = async (): Promise<boolean> => (await tilesSwitch()) || (await tryingOut("tiles"));
