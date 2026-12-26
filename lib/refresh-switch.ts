/**
 * THE SWITCH for "Refresh your page" (decision 0055). The runtime variable EXHBT_REFRESH is "on" and somebody whose page
 * is older than an update is offered it; unset, or set to anything else, every page and every answer of the server is as
 * it was. Not in wrangler.jsonc or next.config.ts, so nothing is baked in at build: it is read on each request and changes
 * without a deploy. Pinned by e2e/refresh-rules.spec.ts.
 *
 * It decides what is offered, never what is shown or kept. A page that has been refreshed stays as its owner left it, and
 * the note that says so is read and kept either way (lib/refresh-note.ts).
 */
export const refreshOn = (variable: string | undefined = process.env.EXHBT_REFRESH): boolean => variable === "on";
