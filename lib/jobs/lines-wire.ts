import type { JobCard } from "./lines";

/** What the browser and the server say to each other about the lines for a job (POST /api/job-links/[id]/lines). Pure. */

/** The most times a person may have lines written in a day. */
export const GOES_A_DAY = 10;

/**
 * Why there are none. `no advert`: the link was made without one. `goes`: that was the day's last. `failures`: too many calls have
 * failed today. `ai`: this one did, and another may be made. `plan`: no job links with it. `session`: logged out.
 */
export type NoLines = "no advert" | "goes" | "failures" | "ai" | "plan" | "session";

/** `kept`: these were stored already, so no AI was asked (`{ first: true }` was sent). */
export type LinesAnswer = { ok: true; cards: JobCard[]; kept?: true } | { ok: false; reason: NoLines };
