/*
 * The page frame's numbers, each in one place (decision 0033), kept apart from Page.tsx so that file exports only components.
 * The left edge is the header's (components/site/shell.css): the same gutter, 1rem on a phone and 2rem from 40rem, plus
 * whatever the window has beyond the 78rem line, so a page's first letter sits under the logo. Then the two measures.
 */
export const EDGE = "[padding-inline:max(1rem,calc((100%-78rem)/2+1rem))] sm:[padding-inline:max(2rem,calc((100%-78rem)/2+2rem))]";
export const MEASURE = { form: "max-w-[44rem]", list: "max-w-[64rem]" } as const;
/** The outer classes of a layout that has to sit on the same edge (the admin's bar). */
export const pageEdge = `${EDGE} pt-10`;
