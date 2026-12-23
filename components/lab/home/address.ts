import { nameState as stateOf, type NameState } from "@/lib/link-suggest";

export type { NameState };

/** The longest name Home's field keeps. */
export const NAME_MAX = 40;

/** Where the name typed into Home's field stands (lib/link-suggest.ts). */
export const nameState = (typed: string): NameState => stateOf(typed, NAME_MAX);

/** A number of looks as a word, so the count is read from the list of looks rather than typed. */
const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export const inWords = (n: number) => WORDS[n] ?? String(n);
