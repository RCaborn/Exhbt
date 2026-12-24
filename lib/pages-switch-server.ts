import "server-only";
import { cookies } from "next/headers";
import { storyOn } from "./story-switch";
import { tilesOn } from "./tiles-switch";

/*
 * What everyone gets of stories (decision 0053), and of tiles with the pages for a job (0050, 0049): the runtime variables.
 * /api/health asks these, and so does the page an admin tries things from. This file can't reach what an admin is trying
 * (./pages-here-server.ts), so whatever is drawn for everyone may import it (e2e/try-first-rules.spec.ts).
 */

/** Holds the parts one browser has on for everyone, in development only: "story", "tiles" or "story.tiles" (app/dev/pages). */
export const PAGES_COOKIE = "exhbt-dev-pages";
const standIn = async (part: "story" | "tiles"): Promise<boolean> => process.env.NODE_ENV !== "production" && ((await cookies()).get(PAGES_COOKIE)?.value ?? "").split(".").includes(part);

export const storySwitch = async (): Promise<boolean> => storyOn() || (await standIn("story"));
export const tilesSwitch = async (): Promise<boolean> => tilesOn() || (await standIn("tiles"));
