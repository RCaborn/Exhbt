/**
 * THE SWITCH for project tiles and the page for a job made of them (decisions 0050 and 0049). The runtime
 * variable EXHBT_TILES is "on" and the editor offers sizes, and a new job link asks which of the advert's words
 * each project answers; unset, or set to anything else, editors, job links and pages are as they were (an admin can
 * try it first: tilesHere, lib/pages-here-server.ts). Not in
 * wrangler.jsonc or next.config.ts, so nothing is baked in at build: it is read on each request and changes
 * without a deploy. Pinned by e2e/pages-switches.spec.ts.
 *
 * It decides what is made and offered, never what is shown. A page with sizes stored (`hang`,
 * lib/portfolio-layout.ts) and a job link with matches stored are drawn from them either way, so turning this
 * off can't break a page.
 */
export const tilesOn = (variable: string | undefined = process.env.EXHBT_TILES): boolean => variable === "on";
