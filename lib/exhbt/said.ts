import { materialWords } from "./emphasis";

/**
 * What the person's file says, found word for word, for a story's sentences and turn (decision 0053). The AI copies them
 * out; this finds each in the material and answers with the words as they stand there, or null. Pure, and pinned by
 * e2e/story-draft.spec.ts.
 *
 * Finding the words isn't enough, because a run of words can be true to the letter and say what the file doesn't:
 * "a fault in the sensor" out of "it was never a fault in the sensor", or "5" out of "5 per cent". So a run
 * stays inside one sentence, starts and ends on whole words, and is refused where what is left out would change it.
 * One lost to this is typed by the student. One kept wrongly would be a claim they never made.
 */

type Token = { raw: string; bare: string };

const straight = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\u00a0/g, " ");
/** A word without the punctuation round it. "4.1%" and "£3m" keep their signs, because they are part of the figure. */
const bare = (w: string) => w.toLowerCase().replace(/^[^\p{L}\p{N}£$€%+−-]+|(?<![^\p{L}\p{N}%+])[^\p{L}\p{N}%+]+$/gu, "").replace(/^-+(?=\p{L})/u, "");
const tokens = (s: string): Token[] => straight(s).split(/\s+/).map((raw) => ({ raw, bare: bare(raw) })).filter((t) => /[\p{L}\p{N}]/u.test(t.bare));

/** A sentence ends at a stop with a space or a line's end after it, not at the point in "4.1" nor after "e.g.". */
const ENDS = /[.!?]["')\]]*$/;
const SHORT = /^(e\.g|i\.e|etc|dr|mr|mrs|ms|prof|vs|no|fig|st|approx|al)\.$/i;

const ITEM = /^\s*(?:[-*•▪◦]|\d+[.)])\s/;
/** A heading on a line of its own: a few words, no mark at its end, and a new sentence under it. */
const heading = (line: string, next: string) => tokens(line).length <= 8 && !/[.,;:!?\-–]\s*$/.test(line) && /^\s*["'(]*[\p{Lu}\d]/u.test(line) && /^\s*["'(]*\p{Lu}/u.test(next);

/** The material in blocks no sentence runs across: a blank line, a list's next item, a heading and a file's name all end one. */
function blocks(source: string): string[] {
  const out: string[][] = [[]];
  const lines = straight(source).split(/\r?\n/);
  lines.forEach((line, i) => {
    if (!line.trim() || ITEM.test(line) || line.startsWith("File: ")) out.push([]);
    out.at(-1)!.push(line);
    if (line.startsWith("File: ") || heading(line, lines[i + 1] ?? "")) out.push([]);
  });
  return out.map((b) => b.join("\n")).filter((b) => b.trim());
}

/** Each block's sentences, in order. A block is a run of the person's own prose with nothing between its sentences. */
function sentenceBlocks(source: string): Token[][][] {
  return blocks(source).map((block) => {
    const out: Token[][] = [];
    let now: Token[] = [];
    for (const t of tokens(block)) {
      now.push(t);
      if (ENDS.test(t.raw) && !SHORT.test(t.raw.replace(/^[("']+/, ""))) {
        out.push(now);
        now = [];
      }
    }
    if (now.length) out.push(now);
    return out;
  });
}

/** The material with its own emphasis marks taken out, so none is copied, and then as it was given. */
const readings = (source: string) => new Set([materialWords(source), source]);

/** Words that turn a sentence round or make it a wish, a plan or a guess. */
const TURNS = /^(not|no|never|none|neither|nor|without|cannot|failed|fails|unable|if|whether|unless|would|could|might|should|hope[ds]?|hoping|aim(ed|s|ing)?|expect(ed|s|ing)?|hypothes[ie]s|hypothesi[sz]ed|plan(ned|s)?|target(ed|s)?|goal|supposed|assum(e|ed|ing)|almost|nearly|barely|hardly|\p{L}+n't)$/u;
/** Nothing may end on one of these: the rest of it has been left out. */
const DANGLES = new Set(["a", "an", "the", "of", "to", "from", "by", "in", "on", "at", "for", "with", "than", "and", "or", "but", "as", "was", "were", "is", "are", "that", "which", "between", "into"]);
/** After a figure, only one of these can follow outside the run: anything else may be its unit, or the rest of a range. */
const AFTER_FIGURE = new Set(["in", "on", "at", "over", "after", "before", "for", "when", "while", "with", "across", "during", "and", "but", "which", "because", "once", "within", "against", "by", "from", "compared"]);

/** A number written as a word. "Half" may be half of anything, so what follows it counts as its unit, as it does for a figure. */
const NUMBER_WORD = /^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|dozen|half|halves|thirds?|quarters?|fifths?|sixths?|tenths?)$/;

const endsClause = (t: Token) => /[,;:.!?)\]]["')]*$/.test(t.raw);
const isFigure = (t: Token | undefined) => t !== undefined && (/\d%?$/.test(t.bare) || NUMBER_WORD.test(t.bare.split("-").at(-1)!));

function* runs(source: string, words: string): Generator<{ sentence: Token[]; at: number; n: number }> {
  const want = tokens(words);
  if (!want.length) return;
  for (const text of readings(source)) {
    for (const sentence of sentenceBlocks(text).flat()) {
      for (let at = 0; at + want.length <= sentence.length; at++) {
        if (want.every((w, i) => w.bare === sentence[at + i]!.bare)) yield { sentence, at, n: want.length };
      }
    }
  }
}

const asIs = (run: Token[]) => run.map((t) => t.raw).join(" ").trim();
/** Starting with a capital. A name that starts small and has a capital in it ("iPhone") is left. */
const capital = (s: string) => (/^\p{Ll}[^\s\p{Lu}]*(?=\s|$)/u.test(s) ? s[0]!.toUpperCase() + s.slice(1) : s);
/** Out of a sentence, a run loses the marks at its two ends: brackets, quotation marks, a comma or a stop. */
const trimmed = (s: string) => s.replace(/^["'([]+/, "").replace(/["')\].,;:!?]+$/, "").trim();

/**
 * A whole sentence of the person's own, at most `max` words, with the words as they are in the file, or null. Two that
 * stand together in the file may stay together. A part of a sentence isn't one: the student's words are never cut.
 */
export function sentenceSaid(source: string, words: string, max: number): string | null {
  const want = tokens(words);
  if (want.length < 3 || want.length > max) return null;
  for (const text of readings(source)) {
    for (const block of sentenceBlocks(text)) {
      for (let first = 0; first < block.length; first++) {
        // A label before the sentence ("Notes:") isn't part of it.
        const label = block[first]!.findIndex((t, i) => i < 3 && t.raw.endsWith(":")) + 1;
        for (const skip of new Set([label, 0])) {
          const run = block[first]!.slice(skip);
          for (let next = first + 1; run.length < want.length && next < block.length; next++) run.push(...block[next]!);
          if (run.length === want.length && want.every((w, i) => w.bare === run[i]!.bare)) return capital(asIs(run));
        }
      }
    }
  }
  return null;
}

/** Does the run end where it can: not on a word that leads on, and not inside a figure, its unit or a range? */
function whole(sentence: Token[], at: number, n: number): boolean {
  const last = sentence[at + n - 1]!;
  const next = sentence[at + n];
  if (DANGLES.has(last.bare)) return false;
  // "One in five" is one figure.
  return !next || endsClause(last) || !isFigure(last) || (AFTER_FIGURE.has(next.bare) && !(next.bare === "in" && isFigure(sentence[at + n + 1])));
}

/** Whether the words stand in quotation marks, so that somebody said them. A mark may open in the sentence before, or close in the one after. */
function spoken(sentence: readonly Token[], at: number): boolean {
  const raw = (ws: readonly Token[]) => ws.map((w) => w.raw).join(" ");
  const before = raw(sentence.slice(0, at)) + (/^["\u201c]*/.exec(sentence[at]!.raw)?.[0] ?? "");
  const of = (s: string, mark: RegExp) => (s.match(mark) ?? []).length;
  const all = raw(sentence);
  const open = of(before, /"/g) % 2 === 1 || of(before, /\u201c/g) > of(before, /\u201d/g);
  return open || (!/["\u201c]/.test(before) && (of(all, /"/g) % 2 === 1 || of(all, /\u201d/g) > of(all, /\u201c/g)));
}

/** It says that something was a surprise, and not what. */
const UNSAID = /^(?:this|that|it|which|these|those|i|we|the results?)\b.*\b(?:expect\w*|surpris\w*)\b/i;

/**
 * What changed the work, in a few of the person's own words. It names a thing ("A clock-change bug"), so only a word
 * close to it can turn it round: "it wasn't a clock-change bug", "a clock-change bug was not the cause". A remark somebody
 * made, or words that only say it was a surprise, tell a stranger nothing, so they are no turn.
 */
export function turnSaid(source: string, words: string, max: number): string | null {
  for (const { sentence, at, n } of runs(source, words)) {
    if (n > max) continue;
    if (/\?["')]*$/.test(sentence.at(-1)!.raw)) continue;
    const before = sentence.slice(Math.max(0, at - 3), at);
    const after = endsClause(sentence[at + n - 1]!) ? [] : sentence.slice(at + n, at + n + 3);
    if (before.some((t) => TURNS.test(t.bare) && !endsClause(t)) || after.some((t) => TURNS.test(t.bare))) continue;
    if (!whole(sentence, at, n) || spoken(sentence, at)) continue;
    const s = capital(trimmed(asIs(sentence.slice(at, at + n))));
    if (s && !UNSAID.test(s)) return s;
  }
  return null;
}
