import type { Recipe } from "@/lib/graphs/recipe";

/*
 * A graph's title and note as a person edits them: plain words, with each number that is tied to its source as one
 * piece that can't be typed over (decision 0046). Stored with the number's place, "{F1}", so the number itself is
 * always the one the rows or the write-up give. Pure, so a test can type into it without a page.
 */

/** A number in the words: where it starts and ends in the text, and which of the graph's numbers it is. */
export type Tied = { id: string; from: number; to: number };
export type Words = { text: string; tied: Tied[] };
export type Typed = { words: Words; /** Where the caret goes. */ caret: number; /** Why nothing changed. */ refused?: boolean };

/** How each of the graph's numbers prints in its words. */
export const printed = (r: Recipe): Map<string, string> => new Map([...r.facts, ...r.stated].map((q) => [q.id, q.say ?? q.text]));

/** The stored words, "Firmness fell to {F1}", as they read. */
export function wordsOf(stored: string, r: Recipe): Words {
  const say = printed(r), tied: Tied[] = [];
  let text = "", at = 0;
  for (const m of stored.matchAll(/\{([FSN]\d+)\}/g)) {
    text += stored.slice(at, m.index);
    const t = say.get(m[1]!) ?? "";
    if (t) tied.push({ id: m[1]!, from: text.length, to: text.length + t.length });
    text += t;
    at = m.index + m[0].length;
  }
  return { text: text + stored.slice(at), tied };
}

/** Back to how they are stored. A brace somebody typed would be read as a number's place, so it goes. */
export function storedOf({ text, tied }: Words): string {
  const bare = (s: string) => s.replace(/[{}]/g, "");
  let out = "", at = 0;
  for (const t of tied) {
    out += `${bare(text.slice(at, t.from))}{${t.id}}`;
    at = t.to;
  }
  return out + bare(text.slice(at));
}

/** Whether something typed beside a number would make it read as another one: "2" after "15", "-" before it, ".5" after it. */
const spoils = (w: Words): boolean => w.tied.some((t) => /^(?:\d|[.,]\d)/.test(w.text.slice(t.to)) || /(?:\d[.,]?|[-\u2212+£$€.])$/.test(w.text.slice(0, t.from)));

/**
 * What the words become after one change in the field, however it was made (typed, pasted, cut, dictated). `caret` is
 * where the field left the caret, which says where the change ends. A change inside a number is refused. Taking away any
 * part of a number takes all of it. A letter typed against one gets a space.
 */
export function retyped(was: Words, now: string, caret: number): Typed {
  if (now === was.text) return { words: was, caret };
  const tail = now.slice(caret), end0 = was.text.endsWith(tail) ? was.text.length - tail.length : null;
  // A change the caret doesn't explain (a spelling put right from a menu): the longest match from each end.
  let end = end0 ?? was.text.length, stop = end0 === null ? now.length : caret;
  while (end0 === null && end > 0 && stop > 0 && was.text[end - 1] === now[stop - 1]) {
    end--;
    stop--;
  }
  let from = 0;
  while (from < end && from < stop && was.text[from] === now[from]) from++;
  let put = now.slice(from, stop).replace(/\s*\n\s*/g, " ");
  if (end === from && was.tied.some((t) => t.from < from && from < t.to)) return { words: was, caret: was.tied.find((t) => t.from < from && from < t.to)!.to, refused: true };
  const hit = end > from ? was.tied.filter((t) => t.from < end && from < t.to) : [];
  // Typed over: the old number would be gone and a loose one in its place, which is what a tied number is for.
  if (hit.length && put && /\d/.test(put) && !was.tied.every((t) => hit.includes(t) && end - from >= was.text.length)) return { words: was, caret: hit.at(-1)!.to, refused: true };
  from = Math.min(from, ...hit.map((t) => t.from));
  end = Math.max(end, ...hit.map((t) => t.to));
  const left = was.tied.filter((t) => !hit.includes(t));
  if (/^\p{L}/u.test(put) && left.some((t) => t.to === from)) put = ` ${put}`;
  if (/\p{L}$/u.test(put) && left.some((t) => t.from === end)) put = `${put} `;
  const by = put.length - (end - from);
  const words = { text: was.text.slice(0, from) + put + was.text.slice(end), tied: left.map((t) => (t.from >= end ? { ...t, from: t.from + by, to: t.to + by } : t)) };
  // A space taken out from between two numbers would join them.
  if (spoils(words) && !spoils(was)) return { words: was, caret: from, refused: true };
  return { words, caret: from + put.length };
}

/** The words with one of the graph's numbers put in at the caret, or at the end when that is inside a number. */
export function putIn(was: Words, id: string, say: string, caret = was.text.length): Typed {
  const at = was.tied.some((t) => t.from < caret && caret < t.to) ? was.text.length : Math.min(caret, was.text.length);
  const before = was.text.slice(0, at), after = was.text.slice(at), pad = /\S$/.test(before) ? " " : "", gap = /^[\p{L}\d]/u.test(after) ? " " : "";
  const from = at + pad.length, to = from + say.length, by = pad.length + say.length + gap.length;
  const tied = [...was.tied.map((t) => (t.from >= at ? { ...t, from: t.from + by, to: t.to + by } : t)), { id, from, to }].sort((a, b) => a.from - b.from);
  return { words: { text: before + pad + say + gap + after, tied }, caret: to };
}

/** What is asked where no graph could be made and the engine had no question of its own: its FOUND_ASK (lib/graphs/graph5.ts), here so the sheet doesn't load the engine for one line. */
export const FOUND_QUESTION = "What did you find, in one sentence with its number?";
