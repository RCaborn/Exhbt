/** What a title says in each of its halves, and which of two groups it means when they are one thing and the lack of it. Both are read off the title's own words. */
const TURN =
  /\s*(?:;|,? (?:but|while|whereas|yet|though|although)\b|, (?:and )?(?=(?:the )?\p{L}+['\u2019]s\b)| as (?=(?:the )?\p{L}+['\u2019]s \p{L}+$))\s*/iu;

/** The halves of a title that says two things: "Hens laid less; the ducks' eggs got bigger". One, where it says one. */
export const halvesOf = (title: string): string[] =>
  title.split(TURN).filter((q) => q.trim().split(/\s+/).length > 2 || /['\u2019]s\s+\p{L}/u.test(q));

/** What a title names, asked of each half by itself: a name said in full in one half doesn't hide a name said in part in the other. Null where the halves don't come to exactly two names. */
export function byHalves(names: readonly string[], title: string, find: (names: readonly string[], words: string) => string[]): string[] | null {
  const H = halvesOf(title);
  if (H.length !== 2 || names.length < 3) return null;
  const each = H.map((h) => {
    const said = find(names, h);
    // "Chapter 1" beside "Chapter 3" differs by its number alone, which is said in full or not at all.
    return said.length
      ? said
      : names.filter(
          (n) =>
            /\d/.test(n) &&
            new RegExp(`(?<![\\p{L}\\p{N}])${n.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}]|[.,]\\d)`, "iu").test(h),
        );
  });
  return each.every((q) => q.length === 1) && each[0]![0] !== each[1]![0] ? [each[0]![0]!, each[1]![0]!] : null;
}

const LACK = /^(?:no|without|not|non|un-?)\b[ -]*|[ -]*\b(?:off|absent|free|removed|out)$/i,
  HAVE = /\b(?:on|with|in|present|added)\b/gi,
  /** The title speaks of taking it away or going without it. */
  LESS =
    /\b(?:without|no|not|never|off|lack(?:ed|ing)?|less|fewer|remov\w*|skip\w*|stopp?\w*|dropp\w*|tak(?:e|en|ing) (?:away|out)|(?:left|leav(?:e|ing)) out|cutting|missing|absen\w+|withdraw\w*|bare|free|untreated|unless|until|before)\b/i,
  /** What stands after these is what the other was held against: "Quiet beat music", "faster than dough with a starter". "More than doubled" is a size. */ THAN =
    /\b(?:than(?! (?:usual|before|expected|half|halv\w*|doubl\w*|tripl\w*|twice|\d|a (?:third|quarter)|one|two|three)\b)|beats?|outdid|outscored|outperformed|against|versus|vs|over|unlike|compared (?:with|to))\b(?: \p{L}+){0,3}? (?=\p{L}*$)/iu,
  stem = (w: string) => w.toLowerCase().replace(/(?:ing|ed|es|s|e)$/, ""),
  words = (s: string) => (s.match(/[\p{L}]{3,}/gu) ?? []).map(stem);
/** "No music", "Fan off". */
export const goneWithout = (name: string): boolean => LACK.test(name.trim());
/**
 * Two groups that are a thing and the lack of it, such as "No music" and "Music": a title that says what the thing did is about the group that had it. Null where the
 * groups are any other two, or the title speaks of going without. Where it holds something else up against the thing, "Silence beat music", it is about the group that
 * went without.
 */
export function hadIt(names: readonly string[], title: string): string | null {
  if (names.length !== 2 || LESS.test(title)) return null;
  const bare = names.map((n) => LACK.test(n.trim()));
  if (bare[0] === bare[1]) return null;
  const lack = names[bare[0] ? 0 : 1]!,
    have = names[bare[0] ? 1 : 0]!,
    W = words(lack.trim().replace(LACK, " ")),
    its = words(have.replace(HAVE, " ")),
    T = words(title);
  // One thing, there in one group and gone in the other: "No jacket" beside "Boots" is two things.
  if (!W.length || !W.every((w) => its.includes(w)) || !W.some((w) => T.includes(w))) return null;
  const at = [...title.matchAll(/\p{L}{3,}/gu)].filter((m) => W.includes(stem(m[0]))).map((m) => m.index);
  return at.length && at.every((i) => i > 0 && THAN.test(title.slice(0, i))) ? lack : have;
}
