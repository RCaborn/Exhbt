/**
 * THE SWITCH for job links that show when they've been opened (decision 0059). The runtime variable EXHBT_OPENED is "on" and
 * every student with job links gets it; unset, or set to anything else, only an admin's own links are counted. Not in
 * wrangler.jsonc or next.config.ts, so nothing is baked in at build: it is read on each request and changes without a deploy.
 * Turned off and on again it leaves a gap the words don't know of: the decision says which rows to delete first.
 */
export const openedOn = (variable: string | undefined = process.env.EXHBT_OPENED): boolean => variable === "on";
