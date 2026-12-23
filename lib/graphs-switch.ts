/**
 * THE SWITCH for the graph engine (decision 0046). The runtime variable EXHBT_GRAPHS is "on" and a new draft
 * asks Haiku to point at a graph in the person's own data; unset, or set to anything else, drafts, graphs and
 * pages are as they were. Not in wrangler.jsonc or next.config.ts, so nothing is baked in at build: it is read
 * on each request and changes without a deploy. Pinned by e2e/graphs-switch.spec.ts.
 *
 * It decides what is made, never what is shown. A project that already holds a graph recipe draws it either
 * way, so turning this off can't break a page.
 */
export const graphsOn = (variable: string | undefined = process.env.EXHBT_GRAPHS): boolean => variable === "on";
