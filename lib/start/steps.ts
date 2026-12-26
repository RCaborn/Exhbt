/** The start's steps (./state.ts), in a file of their own so that whoever only needs their names (lib/our-pages.ts) isn't sent the rest. */
export const QUESTIONS = ["name", "heading", "studying", "work", "link"] as const;
export type Question = (typeof QUESTIONS)[number];
/** Where they are. `account` is the sign-up in the sheet. */
export type Step = Question | "account" | "build" | "done";
export const STEPS: readonly Step[] = [...QUESTIONS, "account", "build", "done"];
