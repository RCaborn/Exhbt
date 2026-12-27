import { z } from "zod";

/** The shape of the plan that answers ASKED_RULES. Empty means none, as everywhere: "" for a string, [] for a list. */
export const ASKED_KINDS = ["lines", "dots", "pairs", "sides", "whole", "shares", "cloud", "dates", "none"] as const;
export const AskedSchema = z.object({
  /** The write-up's own sentence that answers what the project was set up to ask, and what a picture has to hold to tell it. Haiku writes both down before it plans: code reads neither. */
  result: z.string(),
  needs: z.array(z.string()),
  finding: z.string(),
  proof: z.string(),
  kind: z.enum(ASKED_KINDS),
  title: z.string(),
  measure: z.string(),
  file: z.object({
    table: z.string(),
    /** The columns measured: none to count rows, several where each thing compared has a column of its own. */
    y: z.array(z.string()),
    /** The column that stands under the line of a rate, and what the rate is multiplied by. */
    over: z.string(),
    times: z.string(),
    x: z.string(),
    by: z.string(),
    how: z.enum(["", "each", "average", "median", "sum", "count", "share"]),
    values: z.array(z.string()),
    step: z.string(),
    /** What a reader calls the values of x and by that are codes or short forms. */
    called: z.array(z.object({ value: z.string(), name: z.string() })),
    leaveOut: z.array(z.object({ column: z.string(), values: z.array(z.string()) })),
    /** What one row of the file is, in the write-up's own word: "student", "lesson", "decision". */
    rowIs: z.string(),
  }),
  rows: z.array(z.object({ name: z.string(), values: z.array(z.string()) })),
  across: z.array(z.string()),
  acrossName: z.string(),
  scale: z.string(),
  limit: z.object({ low: z.string(), high: z.string(), name: z.string(), on: z.string() }),
  strong: z.array(z.string()),
  note: z.object({ text: z.string(), on: z.string(), at: z.string() }),
  oneIs: z.string(),
  tested: z.string(),
  /** The codes of special pictures from the list it was sent, "O2". */
  also: z.array(z.string()),
});
export type AskedPlan = z.infer<typeof AskedSchema>;

/** Why a plan can't be drawn, in one plain line that goes back to Haiku. */
export type Cant = { cant: string };
export const isCant = (q: object): q is Cant => "cant" in q;

/** "Item out of stock, not flagged" and "item out of stock (not flagged)" are one name. */
export const bare = (s: string): string =>
  s
    .toLowerCase()
    // "Oct" and "October" are one month.
    .replace(/\b(jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)(?:t|uary|ruary|ch|il|e|y|ust|tember|ober|ember)\b/g, "$1")
    .replace(/[^\p{L}\p{N}%.+-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
const figuresIn = (s: string): string => (bare(s).match(/\d+(?:\.\d+)?/g) ?? []).join(" ");
/** The one of these names that somebody means: the same name, or else the only one that holds theirs or is held in it, or else the only one with the same numbers ("55+" for "Aged 55 or over"). -1 where that is none or several. */
export function meant(names: readonly string[], said: string): number {
  const q = bare(said),
    all = names.map(bare),
    same = all.indexOf(q);
  if (!q || same >= 0) return same;
  const within = (a: string, b: string) => !!a && ` ${b} `.includes(` ${a} `),
    that = (fits: (n: string, i: number) => boolean): number[] => all.flatMap((n, i) => (fits(n, i) ? [i] : [])),
    near = that((n) => within(q, n) || within(n, q)),
    // Its numbers tell a name only where no words do: of two that hold it, neither is meant more than the other.
    like = near.length || !figuresIn(said) ? near : that((_, i) => figuresIn(names[i]!) === figuresIn(said));
  return like.length === 1 ? like[0]! : -1;
}
/** Lines that each have a name of their own, and how many there may be where the finding is about one or two of them and the rest are faint, there to compare with. */
const NAMED = 8,
  FAINT = 40;
export const mostLines = (names: readonly string[], strong: readonly string[]): number => (strong.some((s) => meant(names, s) >= 0) ? FAINT : NAMED);
export const tooMany = (names: readonly string[], strong: readonly string[]): string =>
  mostLines(names, strong) === FAINT
    ? `${FAINT} at most`
    : `${NAMED} at most, or ${FAINT} where strong names the one or two that the finding is about`;
/** "A, B and C", with the rest of a long list counted. */
export const listed = (l: readonly string[], most = 5): string => {
  const a = l.length > most + 1 ? [...l.slice(0, most), `${l.length - most} more`] : [...l];
  return a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a.at(-1)}` : (a[0] ?? "");
};
