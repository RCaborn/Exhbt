import { chanceSaid, rowsNamed } from "./chance";
import type { Checked } from "@/components/graphs/draw";
import { fill } from "@/components/graphs/draw/text";
import { wordsOf } from "./alike";
import type { Sentence } from "./text";

/**
 * What the student's own test says of the graph's claim: its p-value as they typed it, or their word that the gap could be chance, or that it
 * hardly could. A write-up has several tests in it. The one that counts is in the sentence nearest the title's own words, with the two sentences before it
 * where they have no test of their own. Where several are as near, all of them are kept, and all have to agree with the deals.
 */
export type Test = {
  /** On which side of 1 in 20 it falls. */ says: "could" | "hardly";
  /** The p-value and its sign, where one is given: "= 0.014", "< 0.001". */ op?: "=" | "<" | ">";
  p?: number;
  /** The same as it was typed, for the student: "p = 0.014". */ said: string;
  /** Where in its sentence it ends. */ at?: number;
};

const P =
    /(?<![a-z])p(?:[ -]?values?)?\s*(<=|>=|<|=|>|\u2264|\u2265|was|is|of|under|below|over|above)\s*(?:about |around |only )?(0?\.\d+|\d(?:\.\d+)?\s?(?:e-\d+|[\u00d7x]\s?10\s?[\u207b^-]\s?\S+))/gi,
  /** The cut-off that was chosen, and no result. */
  CUT =
    /\b(?:cut-?off|threshold|alpha|set (?:at|to)|significance level|level of significance|we (?:would|will) (?:take|use)|with p\s*<\s*0?\.05 as)\b/i,
  /** "95% CI \u22120.064 to \u22120.009", "interval runs from \u22120.6 to 1.9". */
  RANGE =
    /(?:\bCI\b|\binterval\b)[^.;()[\]]{0,60}?[([]?\s*([-\u2212+]?\d[\d.]*)\s?(?:[a-z%\u00b0]{1,12}\s?)?(?:to|,|;|\u2013)\s*([-\u2212+]?\d[\d.]*)/i,
  /** "My t-test on the scores came to 0.31, well over the 0.05 line": a result with no letter p to it. */
  UNNAMED =
    /\b(?:t-?test|u-?test|test|anova|chi-?squared?|mann-?whitney|wilcoxon|fisher(?:['\u2019]s)?(?: exact)?|excel)\b[^.;]{0,50}?\b(?:came (?:out )?(?:to|at|as)|gave(?: me| us)?|was|is|said|returned|got)\s+(?:about |around |only )?(0?\.\d+)(?!\d)/i,
  /** "A Mann-Whitney test on this wasn't conclusive." */
  UNSETTLED =
    /\b(?:test|anova|wilcoxon|mann-?whitney|chi-?squared?|p-?value)\b[^.;]{0,50}?(?:\binconclusive\b|(?:\bnot|n['\u2019]t) (?:quite |really )?(?:conclusive|enough|reach|pass|come (?:out|through)|back|support|show|find|pick|work|convinc\w+))\b/i,
  NAMED = /\b(?:t-?test|u-?test|anova|chi|mann|wilcoxon|fisher)/i,
  /** "The gap could easily be a coincidence." */
  FLUKE = /\b(?:could|might|may)\b(?! not)[^.;]{0,30}?\b(?:coincidence|fluke|luck|by chance|down to chance|just chance|due to chance)\b/i,
  LINE = /\b0?\.05\b|\b5\s?(?:%|per ?cent)|\bsignif|\bchance\b|\bluck\b|\bcut-?off\b|\b1 in 20\b/i,
  num = (s: string): number => Number(s.replace("\u2212", "-").replace(/\.$/, ""));
/** Every test a sentence gives. */
export function testsIn(s: string): Test[] {
  const out: Test[] = [];
  for (const m of s.matchAll(P)) {
    const w = m[1]!.toLowerCase(),
      op = /^(?:<|<=|\u2264|under|below)$/.test(w) ? "<" : /^(?:>|>=|\u2265|over|above)$/.test(w) ? ">" : "=",
      p = /[\u00d7x]/.test(m[2]!) ? 1e-6 : Number(m[2]!.replace(/\s/g, "")),
      said = m[0].replace(/\s+/g, " ").trim();
    if (!(p >= 0 && p <= 1) || (CUT.test(s) && p >= 0.01 && op !== "=")) continue;
    // "p < 0.1" and "p > 0.01" say nothing of which side of 1 in 20 it fell.
    if ((op === "<" && p > 0.05) || (op === ">" && p < 0.05)) continue;
    out.push({ says: op === ">" || (op === "=" && p >= 0.05) ? "could" : "hardly", op, p, said, at: m.index + m[0].length });
  }
  if (out.length) return out;
  const u = UNNAMED.exec(s);
  if (u && (LINE.test(s) || (Number(u[1]) >= 0.05 && NAMED.test(u[0]))))
    return [
      {
        says: Number(u[1]) >= 0.05 ? "could" : "hardly",
        op: "=",
        p: Number(u[1]),
        said: u[0].replace(/\s+/g, " ").trim(),
        at: u.index + u[0].length,
      },
    ];
  if (UNSETTLED.test(s)) return [{ says: "could", said: "a test that didn\u2019t settle it" }];
  const r = RANGE.exec(s);
  if (
    r &&
    Number.isFinite(num(r[1]!)) &&
    Number.isFinite(num(r[2]!)) &&
    /\b(?:differ|chang|gap|gain|effect|slope|correlat|per|includes?|zero|mean of the)/i.test(s)
  ) {
    const [lo, hi] = [num(r[1]!), num(r[2]!)];
    if (lo < hi) return [{ says: lo <= 0 && hi >= 0 ? "could" : "hardly", said: `a range from ${r[1]} to ${r[2]}` }];
  }
  return [];
}
const content = (s: string): string[] => [
  ...new Set(
    wordsOf(s)
      .filter((w) => !w.small && w.n === undefined && w.w.length > 3 && !/^(?:signif|differ|test|result|mean|average|value|chance|unlike)/.test(w.w))
      .map((w) => w.w.slice(0, 5)),
  ),
];
export function testsSaid(g: Checked, names: string[], sentences: Sentence[]): Test[] {
  const r = g.recipe,
    title = fill(r.title, r),
    about = {
      measure: [r.names.scale, ...r.y.map((y) => r.names[y] ?? y)].filter(Boolean).join("; "),
      rowIs: r.names.row ?? "",
      rowsAre: r.names.rows ?? "",
      rows: names.map((name) => ({ name })),
    },
    mine = new Set(content([title, title, about.measure, ...names].join(" "))),
    // What was measured counts for more than the rest: "the jump" and "the sprint" had a test each.
    own = new Set(content(title)),
    l = sentences.filter((s) => s.under !== "table"),
    tests = l.map((s) => testsIn(s.text)),
    figures = [...new Set([...r.facts, ...r.stated].filter((f) => r.title.includes(`{${f.id}}`)).map((f) => f.text.replace(/[^\d.]/g, "")))].filter(
      (t) => t.length > 1,
    ),
    score = (w: string[]) => w.filter((x) => mine.has(x)).length + w.filter((x) => own.has(x)).length,
    // What each test is about is what its sentence says up to it, from the test before it on, and the two sentences before where they have none of their own.
    hits = l.flatMap((s, k) =>
      tests[k]!.map((t, i) => {
        let from = k;
        while (!i && from > 0 && k - from < 2 && !tests[from - 1]!.length && l[from - 1]!.under === s.under) from--;
        const text = s.text.slice(i ? (tests[k]![i - 1]!.at ?? 0) : 0, t.at),
          here = content(text),
          back = content(
            l
              .slice(from, k)
              .map((q) => q.text)
              .join(" "),
          ).filter((w) => !here.includes(w));
        return {
          t,
          n: 2 * score(here) + score(back) + (figures.some((f) => new RegExp(`(?<![\\d.])${f.replace(".", "\\.")}(?!\\d)`).test(text)) ? 6 : 0),
        };
      }),
    ),
    top = Math.max(0, ...hits.map((h) => h.n)),
    // The only test in a write-up is of what it found, whatever words are round it.
    best = top > 1 ? hits.filter((h) => h.n >= 0.85 * top).map((h) => h.t) : hits.length === 1 ? [hits[0]!.t] : [],
    out: Test[] = [...best];
  // The student's own words on the graph, and what the engine has already put under the title.
  const line = r.tested ? chanceSaid(fill(r.tested, r), title, about) : "";
  if (line) out.push({ says: line, said: fill(r.tested!, r) });
  const fluke = l.find((s) => FLUKE.test(s.text));
  if (fluke && !best.length) out.push({ says: "could", said: "that it could be chance" });
  if (r.chance || r.unclear) out.push({ says: "could", said: "that the gap could be chance" });
  // With no number anywhere, the write-up's word for it.
  if (!best.length)
    for (const s of l) {
      const w = content(s.text).filter((x) => own.has(x)).length >= 2 || rowsNamed(s.text, names).size === 2 ? chanceSaid(s.text, title, about) : "";
      if (w) out.push({ says: w, said: `\u201c${s.text.length > 90 ? `${s.text.slice(0, 88).replace(/\s\S*$/, "")}\u2026` : s.text}\u201d` });
    }
  return out;
}
