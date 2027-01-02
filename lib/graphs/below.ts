import { has } from "./col";
import { cellNumber, squash, withUnit } from "./num";
import type { Col, Table } from "./table";
import type { Sentence } from "./text";

/*
 * "<0.05" is a reading that the meter could only say was under something. It is no blank and no number either. Some people count it as half the limit, some as the
 * limit, as nought or as the limit over the square root of two, and some leave it out. Which it was is in the write-up or nowhere: code never picks one.
 */
export type As = "half" | "limit" | "nought" | "root";

/** "<2" in a column of numbers: a reading that is only known to be under something. It has no place of its own on a scale. */
export function bound(c: string): { way: "less" | "more"; than: string } | null {
  const q =
    /^\s*(?:([<\u2264]|less than|under|below|fewer than)|([>\u2265]|more than|over|above))\s*([\u2212-]?\d[\d,]*(?:\.\d+)?)\s*\S{0,6}\s*$/i.exec(c);
  return q ? { way: q[1] ? "less" : "more", than: q[3]! } : null;
}
const VERB =
    "(?:count|treat|tak|took|enter|set|put|us|replac|record|substitut|giv|gave|assum|scor|includ|read|valu|swapp|chang|cod|calculat|averag|write|wrote|written)\\p{L}*",
  /** The meter's own limit. A legal one is another thing, and "recorded as below the limit" gives no value. */ LIMIT =
    "(?:(?:(?:the|its|their|that|this|a)\\s+)?(?:(?!(?:below|under|beneath|above|over|less|lower|more|legal|safe|safety|guideline|permitted|allowed|recommended|speed|time|age)\\b)[\\p{L}\\u2019'-]+\\s+){0,2}?(?:limit|lod|loq|cut-?off|threshold|minimum|maximum)\\b)",
  /** All that may stand between "counted" and "as zero": the readings, by any of their names. "I set the meter to zero" is said of something else. */ THEM = `(?:\\s+(?:${[
    "all|each|every|any\\p{L}*|everything|whatever|what|both|such|the|these|those|them|it|they|that|ones?|of|in|my|our|was|were|is|are|simply|just|always|then|instead",
    "two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[<\\u2264]? ?\\d+(?:[.,]\\d+)?|[\\p{L}\\u00b5]{1,4}/\\S{1,4}",
    "readings?|samples?|values?|results?|cells?|measurements?|figures?|numbers?|rows?|concentrations?|non-?detects?|blanks?",
    "below|under|beneath|above|over|less|lower|more|than|detection|reporting|limits?|lod|loq|\\p{L}+['\\u2019]s",
  ].join("|")}))*?`,
  AS = `\\b${VERB}${THEM},?\\s+(?:as|to|by|with|at)\\s+(?:being |equal to |exactly |if (?:it|they) (?:was|were) )?(?:at )?`,
  /** What they were counted as. The longer words go first: "the limit divided by the square root of two" is no count at the limit. */
  WAYS: readonly (readonly [As, RegExp])[] = [
    ["root", /(?:square )?root (?:of )?(?:two|2)\b|\u221a ?\(?2|\bsqrt ?\(? ?2/iu],
    [
      "half",
      // "Half of the readings were below it" counts readings, and "in half the visits" counts visits.
      new RegExp(
        `(?:${AS}|\\b(?:us|tak|took|put|enter|gave|giv|substitut)\\p{L}*${THEM}\\s+)(?:half (?:of )?(?:(?:that|this|it|its)\\b(?: value\\b|(?! \\p{L}+s\\b))|the value\\b|${LIMIT}|\\d+(?:[.,]\\d+)?(?! ?%| \\p{L}+s\\b))|${LIMIT} ?(?:/|divided by|over) ?(?:2|two)\\b)`,
        "iu",
      ),
    ],
    ["nought", new RegExp(`${AS}(?:a )?(?:zeros?|nought|nil|0(?![\\d.,]*\\d))(?![\\p{L}])`, "iu")],
    ["limit", new RegExp(`${AS}${LIMIT}(?! ?/| (?:divided|over))`, "iu")],
  ],
  /** Which readings a sentence is about. */ ABOUT = new RegExp(
    `[<>\\u2264\\u2265] ?\\d|\\b(?:below|under|beneath|less than|lower than|above|over|beyond|more than|off)\\s+(?:${LIMIT}|\\d|what the\\b|the (?:bottom|top|range|scale)\\b)|\\bnon-?detects?\\b|\\b(?:un|not )detect(?:ed|able)\\b|\\bdetection limit\\b`,
    "iu",
  ),
  /** What could be done, or what others do, isn't what was done. */ NOT_DONE =
    /\b(?:would|could|might|should|next time|some (?:people|labs?|studies|papers)|often|usually)\b/i,
  /** "The meter was set to zero" and "were not counted as zero" count nothing. */ DENIED =
    /\b(?:meter|probe|balance|scales?|instrument|machine|sensor|device|baseline)\s+(?:(?:was|is|were)\s+)?$|\b(?:not|never|nor|n['\u2019]t|rather than|instead of|better than|than)\s+(?:[\p{L}]+\s+){0,2}$/iu;

/** How one sentence says such readings were counted, with its number read against the limit: "as 0.025" is half of 0.05. Null where it says nothing of that. */
function wayIn(s: string, limit: number): As | "out" | null {
  if (NOT_DONE.test(s) || !new RegExp(`\\b${VERB}`, "iu").test(s))
    return /\b(?:left|taken|took) (?:\p{L}+ )?out\b|\bexclu|\bignor|\bdropped\b/iu.test(s) ? "out" : null;
  for (const [as, re] of WAYS) {
    const m = re.exec(s);
    if (m && !DENIED.test(s.slice(0, m.index))) return as;
  }
  for (const m of s.matchAll(new RegExp(`${AS}(\\d{1,3}(?:,\\d{3})+|\\d+(?:[.,]\\d+)?)(?![\\d%]|[.,]\\d)`, "giu"))) {
    if (DENIED.test(s.slice(0, m.index))) continue;
    // "2,000" is two thousand, and "0,05" a twentieth.
    const text = /^[1-9]\d{0,2}(?:,\d{3})+$/.test(m[1]!) ? m[1]!.replace(/,/g, "") : m[1]!.replace(",", "."),
      dp = (text.split(".")[1] ?? "").length,
      v = Number(text),
      got = (
        [
          ["half", 0.5],
          ["limit", 1],
          ["root", Math.SQRT1_2],
        ] as const
      ).filter(([, k]) => Math.abs(limit * k - v) <= 0.5001 * 10 ** -dp && v > 0);
    if (got.length === 1) return got[0]![0];
  }
  return /\b(?:left|taken|took) (?:\p{L}+ )?out\b|\bexclu|\bignor|\bdropped\b/iu.test(s) ? "out" : null;
}
const FEW = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"],
  COUNTED =
    /(?<![\w.,<>])(\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (?:of (?:the|my|our|these) )?(?:\d+ )?(?:\p{L}+ ){0,2}(?:readings?|samples?|values?|results?|cells?|rows?|measurements?|figures?|numbers?)\b/iu;
const numberIn = (than: string): number => cellNumber(than, /,\d{1,2}$/.test(than))?.v ?? NaN,
  words = (t: string): string[] => t.toLowerCase().match(/\p{L}{3,}/gu) ?? [],
  bounded = (c: Col): boolean => c.type === "number" && !!c.num && !c.made && c.raw.some((r, i) => Number.isNaN(c.num![i]!) && !!bound(r));

/** The readings under a limit take the value that the write-up says it gave them, and only where it says so in one way. Else they stay without one. */
export function countBelow(t: Table, said: readonly Sentence[]): void {
  const all = t.cols.filter(bounded),
    own = said.filter((s) => s.under !== "table"),
    total = all.reduce((a, c) => a + c.raw.filter((r, i) => Number.isNaN(c.num![i]!) && !!bound(r)).length, 0);
  for (const c of all) {
    const at = c.raw.flatMap((r, i) => (Number.isNaN(c.num![i]!) && bound(r) ? [{ i, ...bound(r)! }] : [])),
      limits = new Set(at.map((q) => numberIn(q.than))),
      one = [...limits][0]!,
      ways = new Set<As | "out">();
    own.forEach((s, k) => {
      if (!ABOUT.test(s.text)) return;
      const next = own[k + 1],
        // "Seven were below the limit of 0.05. I counted them as half that."
        on = next && next.under === s.under && /\b(?:them|these|those|it|they|such)\b/i.test(next.text) && !ABOUT.test(next.text) ? next.text : "",
        // A sentence with another limit is about another column, and so is one that names another of these.
        its = [
          ...s.text.matchAll(
            /(?:\b(?:below|under|above|over|than|limit(?: \p{L}+)? of|limit \(|lod of|loq of)\s*|[<>\u2264\u2265] ?)(\d+(?:[.,]\d+)?)/giu,
          ),
        ].map((m) => numberIn(m[1]!)),
        near = words(s.text),
        names = (q: Col) => words(q.name.replace(/\([^)]*\)/g, " ")).some((w) => near.includes(w));
      if (its.length && !its.some((v) => limits.has(v))) return;
      // "Three readings under the limit" are not these seven, unless the column or all of them together have three.
      const told = COUNTED.exec(s.text),
        n = told ? Number(told[1]) || FEW.indexOf(told[1]!.toLowerCase()) : at.length;
      if (n > 0 && n !== at.length && n !== total) return;
      if (!its.length && all.length > 1 && all.some((q) => q !== c && names(q)) && !names(c)) return;
      const way = wayIn(s.text, one) ?? (on ? wayIn(on, one) : null);
      if (way) ways.add(way);
    });
    const [as] = ways;
    if (ways.size !== 1 || !as || as === "out") continue;
    // Over the top of a scale there is only the limit to count.
    if (at.some((q) => q.way === "more") && as !== "limit") continue;
    for (const q of at) {
      const v = numberIn(q.than);
      if (Number.isNaN(v)) continue;
      c.num![q.i] = as === "half" ? v / 2 : as === "nought" ? 0 : as === "root" ? v * Math.SQRT1_2 : v;
      c.gaps--;
    }
    c.below = as;
  }
}
/** What a page says of them: "7 readings below 0.05 count as half of it." or "7 readings below 0.05 left out." */
export function belowSaid(c: Col, rows: readonly number[], noun = "reading", nouns = "readings"): string[] {
  if (c.type !== "number" || !c.num) return [];
  return (["less", "more"] as const).flatMap((way) => {
    const at = rows.flatMap((i) => {
      const b = bound(c.raw[i] ?? "");
      return b?.way === way && (c.below || !has(c, i)) ? [numberIn(b.than)] : [];
    });
    if (!at.length) return [];
    const one = new Set(at).size === 1,
      n = at.length,
      lim = one ? withUnit(at[0]!.toLocaleString("en-GB", { maximumFractionDigits: 12 }), c.unit) : `the ${way === "less" ? "" : "top "}limit`,
      who = `${n.toLocaleString("en-GB")} ${n === 1 ? noun : nouns} ${way === "less" ? "below" : "above"} ${lim}`,
      it = n === 1 ? "counts" : "count";
    if (!c.below) return [`${who} left out.`];
    const as = one ? withUnit(at[0]!.toLocaleString("en-GB", { maximumFractionDigits: 12 }), c.unit) : "the limit itself";
    return [
      `${who} ${it} as ${c.below === "half" ? "half of it" : c.below === "nought" ? "0" : c.below === "root" ? `${one ? as : "it"} divided by \u221a2` : as}.`,
    ];
  });
}
/** Whether a cell without a number is a reading under or over a limit, and no blank. */
export const isBelow = (c: Col, i: number): boolean => c.type === "number" && !has(c, i) && !!bound(squash(c.raw[i] ?? ""));
