import { sameWord, wordsOf } from "./alike";
import { again } from "./retell";
import { Ties } from "./forms/kit";
import type { Vouched } from "./forms/types";

/**
 * The lines that stand with a graph as they were written: the one on the test, how it was drawn, and a sentence of the write-up a press shows. Their numbers are plain
 * letters, so an edit would leave the old ones standing under a picture that no longer has them. A line whose number has changed is worked out again where it is
 * certain which number it gives, and let go where it isn't. Either way the person is told, since the words are theirs.
 */
export type LineAgain = {
  /** The line as it can stand now. Null when it can't. */ line: string | null;
  /** "8.2" and "9.1", for each number that was changed. */ moved: [string, string][];
  /** Numbers that might be the ones that changed, too common to be sure of: "22". */ doubt: string[];
};
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a)),
  body = (s: string) => wordsOf(s).filter((w) => !w.small && w.n === undefined),
  /** 8.2 and 211 are few people's numbers by chance. 22 is anybody's. */
  telling = (t: string) => t.replace(/[^\d]/g, "").replace(/^0+|0+$/g, "").length >= 3 || /\d\.\d/.test(t);

/** A word that the number before it counts, and not "3 of 42" or "3 in every 10". */
const COUNTED = /^ (?!(?:of|in|out|and|or|to|per|from|for|by|on|at|with|is|was|had|have|has|were|are)\b)[a-z]{3,}/i;

export function lineAgain(line: string, was: readonly Vouched[], now: readonly Vouched[]): LineAgain {
  const next = new Map(now.map((v) => [v.key, v])),
    ties = new Ties(was, ""),
    b = ties.tie(line),
    mine = body(line),
    moved: [string, string][] = [],
    doubt: string[] = [];
  let gone = false;
  const out = b.words.replace(/\{(F\d+)\}/g, (_, id: string, at: number) => {
    const f = ties.facts.find((x) => x.id === id)!,
      old = was.find((v) => v.key === f.key)!,
      v = next.get(f.key!);
    if (v && near(v.value, old.value)) return f.text;
    const text = v ? again(f.text, v.value, old.value) : null;
    if (text === f.text) return f.text;
    // Another number of the picture reads the same and hasn't changed: it may be that one the line gives.
    const still = was.some(
        (q) =>
          q !== old && next.get(q.key) && near(next.get(q.key)!.value, q.value) && again(f.text, q.value, q.value) === f.text && q.unit === old.unit,
      ),
      spoken = body(old.says).some((w) => mine.some((m) => m.w === w.w || sameWord(m, w) >= 0.8));
    if (!spoken && (still || !telling(f.text))) {
      doubt.push(f.text);
      return f.text;
    }
    // "Two parts of one link" can't go on as "One parts": the words after it were written for the number it was.
    const counted =
      !/\d\.\d/.test(f.text + (text ?? "")) &&
      near(old.value, 1) !== near(v?.value ?? old.value, 1) &&
      COUNTED.test(b.words.slice(at + id.length + 2));
    if (still || text === null || counted) {
      gone = true;
      moved.push([f.text, text ?? ""]);
      return f.text;
    }
    moved.push([f.text, text]);
    return text;
  });
  return { line: gone ? null : out, moved, doubt };
}
