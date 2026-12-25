import { squash } from "./num";
import { wordsOf } from "./alike";
import { cap } from "./laid";

/** What a dated event did: two sorts of event told apart by a word at the end of each name, or a few words of its own beside the ones picked out. */
export type Sorted = { names: Map<string, string>; /** The sort on top first. */ sorts: [string, string]; of: Map<string, 0 | 1> };
const UP = /^(?:more|higher|stronger|gain|gained|win|won|for|yes|up|increase[ds]?|rise|rose|added|open(?:ed)?|pro|positive|success|passed)\b/i,
  DOWN = /^(?:less|fewer|lower|weaker|loss|lost|against|no|down|decrease[ds]?|cut|fall|fell|removed|closed|anti|negative|failure|failed)\b/i,
  ALONE = /^(?:more|less|fewer|higher|lower|stronger|weaker|positive|negative)$/i;

/** "Rent Act 1957, less" and "Rent Act 1965, more": the word that ends every name is a sort, and what there is more or less of stands in the measure, or over those words in the table. */
export function sortsOf(
  names: readonly string[],
  measure: string,
  title: string,
  text: string,
  grids: readonly { cells: string[][] }[],
): Sorted | null {
  const cut = names.map((n) => /^(.*\S)\s*(?:,|:|\u2013|\()\s*([A-Za-z][A-Za-z ]{0,22}?)\)?$/.exec(squash(n)));
  if (names.length < 4 || cut.some((c) => !c)) return null;
  const low = cut.map((c) => c![2]!.toLowerCase()),
    two = [...new Set(low)],
    own = cut.map((c) => c![1]!);
  if (two.length !== 2 || new Set(own).size !== own.length || two.some((w) => low.filter((x) => x === w).length < 2)) return null;
  const [a, b] = (UP.test(two[1]!) && !UP.test(two[0]!)) || (DOWN.test(two[0]!) && !DOWN.test(two[1]!)) ? [two[1]!, two[0]!] : [two[0]!, two[1]!];
  // "More" of what?
  const said = (t: string) => new RegExp(`\\b(?:${a}|${b}) (?:or|and|/) (?:${a}|${b}) ([a-z]{3,20})\\b`, "i").exec(t)?.[1],
    over = (): string | undefined => {
      for (const g of grids)
        for (const [r, row] of g.cells.entries())
          for (const [c, h] of row.entries()) {
            const under = g.cells
              .slice(r + 1)
              .map((q) => squash(q[c] ?? "").toLowerCase())
              .filter(Boolean);
            if (/^[A-Za-z][a-z ]{2,24}$/.test(squash(h)) && under.length >= 4 && under.every((u) => u === a || u === b))
              return squash(h).toLowerCase();
          }
      return undefined;
    };
  const bare = ALONE.test(a) || ALONE.test(b),
    of = bare ? (said(measure) ?? said(title) ?? over() ?? said(text)) : undefined;
  if (bare && !of) return null;
  return {
    names: new Map(names.map((n, i) => [n, own[i]!])),
    sorts: [cap(of ? `${a} ${of}` : a), cap(of ? `${b} ${of}` : b)],
    of: new Map(own.map((n, i) => [n, low[i] === a ? 0 : 1])),
  };
}

const FEW = 5,
  IDLE = /^(?:of|in|on|to|for|at|by|from|with|was|were|is|are|had|has|and|or|but|that|which|the|a|an|as|than|too|also)$/i,
  STEM = (w: string) =>
    w
      .toLowerCase()
      .replace(/(?:'s|ing|ed|es|s|e)$/, "")
      .slice(0, 6);
/** The answer's own few words for an event, where every one that says something is in the write-up. */
export function didOf(said: string, text: string): { did?: string; why?: string } {
  const t = squash(said).replace(/[.;,]+$/, "");
  if (!t) return {};
  const w = t.split(" ");
  if (w.length > FEW) return { why: `\u201c${t}\u201d is over five words` };
  const held = new Set((text.match(/[A-Za-z\u00c0-\u024f'\u2019-]+/g) ?? []).map((x) => STEM(x.replace(/\u2019/g, "'")))),
    off = w.filter((x) => /[A-Za-z]{4}/.test(x) && !IDLE.test(x) && !held.has(STEM(x.replace(/[^\p{L}'-]/gu, ""))));
  return off.length ? { why: `the write-up never says \u201c${off[0]}\u201d` } : { did: t.charAt(0).toLowerCase() === t.charAt(0) ? cap(t) : t };
}
/** "1879 ruling made a law necessary; 1882 fire made it possible": the title says what each of them did. */
export function didThere(name: string, when: string, others: readonly string[], title: string): string | undefined {
  const mine = wordsOf(name)
      .filter((w) => !w.small && w.n === undefined)
      .map((w) => w.w)
      .filter((w) => !others.some((o) => wordsOf(o).some((x) => x.w === w))),
    year = /\b\d{4}\b/.exec(when)?.[0];
  for (const c of squash(title).split(/\s*[;:]\s*|,\s*(?:(?:and|but|while|then)\s+)?|\s+(?:and|but|while|then)\s+/)) {
    const w = c.split(" "),
      at = w.findLastIndex((x) => mine.includes(wordsOf(x)[0]?.w ?? "") || x === year);
    if (at < 0) continue;
    const rest = w.slice(at + 1);
    if (rest.length >= 2 && rest.length <= FEW && !IDLE.test(rest[0]!) && !/\d/.test(rest.join(" "))) return cap(rest.join(" "));
  }
  return undefined;
}
