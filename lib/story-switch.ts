/**
 * THE SWITCH for projects that tell their story (decision 0053). The runtime variable EXHBT_STORY is "on" and a
 * new draft is written as a story, and the editors offer the drawing and its two boxes; unset, or set to
 * anything else, drafts, editors and pages are as they were (an admin can try it first: storyHere,
 * lib/pages-here-server.ts). Not in wrangler.jsonc or next.config.ts, so nothing is baked in at build: it is read on
 * each request and changes without a deploy. Pinned by e2e/pages-switches.spec.ts.
 *
 * It decides what is made and offered, never what is shown. A project stored as a story is drawn as one either
 * way (tellsStory, lib/exhbt/blocks.ts), so turning this off can't break a page.
 */
export const storyOn = (variable: string | undefined = process.env.EXHBT_STORY): boolean => variable === "on";
