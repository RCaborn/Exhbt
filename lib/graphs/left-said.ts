import { listed } from "./asked-plan";
import { number, plural } from "@/components/graphs/draw/text";

/** What a picture made from a long file goes without: the things nobody drew, the rows that were left out on purpose, and the blanks that an average passes over. */
export type LeftOut = {
  /** How many rows the file has, without the things in `things` and its own rows of totals. */ of: number;
  /** What one row is, in the student's own word: "hut". */ noun?: string;
  /** Whole groups that nobody drew, by name, out of how many, and what one of them is. */ things?: { names: string[]; of: number; one: string };
  /** Rows left out on purpose. */ rows: number;
  /** Which one it was, where one row was and has a name. */ name?: string;
  /** The number that one of them was left out for, with its unit: "600 min". */ value?: string;
  /** Rows and readings with nothing in them, where the picture can't show the gap. */ blank: number;
};
const upper = (t: string): string => t.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
/** "Not drawn: the bus stop and the phone call.", up to three of them by name, and else how many: "Not drawn: 5 of 8 rooms." */
export function notDrawn(names: readonly string[], of: number, one = ""): string[] {
  if (!names.length) return [];
  return [
    `Not drawn: ${names.length < (one ? 4 : 6) && names.every((n) => n.split(/\s+/).length < 7) ? listed(names) : `${number(names.length)} of ${number(of)}${one ? ` ${plural(one, of)}` : ""}`}.`,
  ];
}
/**
 * That in as few words as a page has room for: "Hut 24 left out.", "8 of 60 quarters left out.", "One reading left out: 600 min.". Why they were waits behind the press,
 * where asked-file.ts says it in full.
 */
export function leftInView(q: LeftOut): string[] {
  const n = q.rows + q.blank;
  return [
    ...(q.things ? notDrawn(q.things.names, q.things.of, q.things.one) : []),
    ...(!n
      ? []
      : n === 1 && q.value
        ? [`One reading left out: ${q.value}.`]
        : n === 1 && q.name
          ? [`${upper(q.name)} left out.`]
          : [`${number(n)} of ${number(q.of)} ${plural(q.noun ?? "row", q.of)} left out${q.value ? `, one of them at ${q.value}` : ""}.`]),
  ];
}
/** One of those lines, among a picture's notes. */
export const LEFT_IN_VIEW = /^(?:One reading left out: |Not drawn: |[\d,]+ of [\d,]+ .* left out|\S+(?: \S+){0,5} left out\.$)/;
