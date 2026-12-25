import type { Checked } from "@/components/graphs/draw";
import { fill } from "@/components/graphs/draw/text";
import { dealt, handOf, rare, type Hand, type Luck } from "./luck";
import { askAgain, offAfter, tooMany, tooSmall } from "./luck-told";
import type { PlotData } from "./recipe";

/**
 * "Could it be luck?" after an edit: worked out again from the rows as they now stand. An editor's page carries this file, so it brings none of the engine's
 * readers with it: whether the question may be asked at all was settled from the file (luckily.ts), and an edit can only take it away.
 */

/* ---------------- how many readings ---------------- */
export const LEAST = { labels: 5, signs: 6, partners: 8, shares: 10 } as const,
  MOST = 5000,
  /** The middle of a few changes hardly moves when half of them are turned round: of nine that all fell, 32 of the 512 ways do as well. No middle of fewer than ten can come under 1 in 20. */
  MIDDLE = 10,
  least = (l: Pick<Luck, "way" | "as">): number => (l.way === "signs" && l.as !== "mean" ? MIDDLE : LEAST[l.way]);

export const rowsIn = (g: Checked): PlotData | undefined => g.data ?? (g.recipe.data && "in" in g.recipe.data ? g.recipe.data.in : undefined);
export const sizes = (h: Hand): number[] =>
  h.way === "labels" ? [h.a.length, h.b.length] : h.way === "signs" ? [h.d.length] : h.way === "partners" ? [h.x.length] : [h.a[1], h.b[1]];

/* ---------------- a title that is about one gap ---------------- */
/** A title of two halves that say two things: only one of them would be dealt. */
const HALVES =
  /[;:]\s|,?\s(?:but|while|whereas|although|though|yet|except|unless|until|once|apart from|then|not)\s|\bonly\b|,\s(?:and|with|especially|mostly|mainly|most|least)\s/i;
/** What stands furthest out of several, a peak, a limit, a part of the readings, a run or a shape: none of it is the gap between two groups. */
const OTHER =
    /\b(?:peak(?:s|ed)?|(?:high|low|great|small|larg|bigg|fast|slow|quick|long|short|tall|warm|cool|cold|hott|strong|weak|heavi|light|rich|poor|cheap|dear|old|young|clos|wid|deep|loud|quiet)est|best|worst|most|fewest|least|limits?|targets?|threshold|under|within|past the|above the|below the|spread|vari(?:ed|able|ation)|consistent|steadi(?:er|ly)|steady|per cent of|half of|cluster(?:s|ed)?|pattern|shape|curved?|flatten(?:s|ed)|plateau|level(?:led)? off|everywhere|nowhere|twice as|too|enough)\b/i,
  /** "Most dogs", "the most of 16": how many of the pairs went that way, which the middle change is about too. */ MOST_OF =
    /\bmost (?=[a-z]+s\b|of\b|people\b|children\b)/gi,
  UNSURE = /\b(?:not clearly|no clear|did not|didn['\u2019]t|does not|could not|barely|hardly|hint|perhaps|maybe|may|might|seem(?:s|ed)?|unclear)\b/i;
/** "Ten of 12", "all seven": how many of the things the title speaks of. */
const WORDS =
    "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" "),
  asNumber = (w: string): number => (/^\d+$/.test(w) ? Number(w) : WORDS.indexOf(w.toLowerCase()) + 1),
  COUNT = `(\\d+|${WORDS.join("|")})`,
  OUT_OF = new RegExp(`\\b(?:of|all)\\s+(?:the\\s+|its\\s+|our\\s+)?${COUNT}\\b(?!\\s?(?:%|per cent))`, "gi");
/** The title speaks of every pair that is drawn, or of so many of them. */
export const ofThemAll = (title: string, n: number): boolean => [...title.matchAll(OUT_OF)].every((m) => asNumber(m[1]!) === n);

/** One claim, and none about a peak, a limit, a share or a shape. */
export const single = (t: string): boolean => !OTHER.test(t) && !UNSURE.test(t),
  oneThing = (t: string): boolean => !HALVES.test(t) && single(t),
  mostOf = (t: string): string => t.replace(MOST_OF, "");
/** A new title is taken at its word only where it plainly says that one side is more or less than the other. */
const MORE =
    /\b(?:more|less|fewer|than|better|worse|(?!other|either|neither|whether|after|under|never|number|over|per|her|their)[a-z]{2,}er|rose|rise|fell|cut|grew|shrank|beat|won|lost|gained|slowed|sped|lifted|lowered|raised|dropped|helped|improved|went with|goes with)\b/i,
  NONE = /\b(?:no|not|never|nothing|none|neither|same|unchanged|without|equal(?:ly)?)\b|n['\u2019]t\b/i,
  worded = (t: string): string =>
    t
      .replace(/\{[^{}]*\}/g, "#")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

/** The question stays the one the file allowed. Where it can't be asked any more, the gap has turned round, or luck now does as well more than 1 time in 20, readers aren't shown it. It is never switched on here: the student may have switched it off. */
export function luckAgain(was: Checked, g: Checked): { g: Checked; told?: string } {
  const l = g.recipe.luck,
    data = rowsIn(g);
  if (!l || !data || !l.shown) return { g };
  const off = (told: string) => ({ g: { ...g, recipe: { ...g.recipe, luck: { ...l, shown: false } } }, told }),
    title = fill(g.recipe.title, g.recipe),
    hand = handOf(l, data),
    n = hand ? sizes(hand) : [0],
    changed = worded(g.recipe.title) !== worded(was.recipe.title),
    t = l.way === "signs" ? mostOf(title) : title;
  if (!hand || (changed && !(oneThing(t) && MORE.test(t) && !NONE.test(t))) || (l.way === "signs" && !ofThemAll(title, n[0]!)))
    return off(offAfter("The graph no longer claims the gap that it was about"));
  if (Math.min(...n) < least(l)) return off(tooSmall(l.way, Math.min(...n), least(l)));
  if (n.reduce((a, b) => a + b, 0) > MOST) return off(tooMany(MOST));
  const d = dealt(hand),
    old = rowsIn(was),
    before = old && handOf(l, old);
  if (before && dealt(before).real * d.real < 0) return off(offAfter("The gap now goes the other way from the one it was about"));
  const { apart, ...rest } = l;
  return rare(d) && d.real
    ? apart && old && old.rows !== data.rows
      ? { g: { ...g, recipe: { ...g.recipe, luck: rest } }, told: askAgain }
      : { g }
    : off(
        offAfter(
          `${d.every ? `${d.as} of the ${d.dealt.length} ways to deal the readings out again now do` : `When the readings are dealt out again at random, ${d.as} of 1,000 deals now do`} as well as what you found, so luck alone could do this`,
        ),
      );
}
